from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional
from datetime import date, datetime, timezone
from database import get_db
from models.invoice import Invoice
from models.customer import Customer
from models.payment import Payment
from models.discount_history import DiscountHistory
from models.activity_log import ActivityLog
from models.user import User
from schemas.invoice import InvoiceCreate, InvoiceUpdate, InvoiceResponse, InvoiceListResponse, PaymentRequest, BulkGenerateRequest
from schemas.discount_history import DiscountHistoryResponse, DiscountHistoryListResponse
from dependencies import require_permission

router = APIRouter(prefix="/invoices", tags=["Invoices"])


def last_invoice_sequence(db: Session) -> int:
    """Highest number used so far. Counting rows would reuse a number after a deletion."""
    from sqlalchemy import text as _sql
    # Serialize with a Postgres advisory lock to prevent duplicate numbers under concurrency.
    if db.get_bind().dialect.name == "postgresql":
        db.execute(_sql("SELECT pg_advisory_xact_lock(7654321)"))
    highest = 0
    for (number,) in db.query(Invoice.invoice_number).all():
        tail = (number or "").rsplit("-", 1)[-1]
        if tail.isdigit():
            highest = max(highest, int(tail))
    return highest


def invoice_number_for(db: Session, sequence: int) -> str:
    from models.settings import ISPSettings
    cfg = db.query(ISPSettings).filter(ISPSettings.id == 1).first()
    prefix = (cfg.invoice_prefix if cfg else None) or "INV"
    return f"{prefix}-{date.today().year}-{str(sequence).zfill(4)}"


def generate_invoice_number(db: Session) -> str:
    return invoice_number_for(db, last_invoice_sequence(db) + 1)


def credit_applied(invoice: Invoice) -> float:
    """Advance money that was used up by this invoice."""
    payable = invoice.amount - (invoice.discount or 0) + (invoice.late_fee or 0)
    return max(0.0, round(payable - invoice.final_amount, 2))


def remove_invoice_links(db: Session, invoice_ids: list) -> None:
    """Rows that point at an invoice; Postgres refuses the delete while they exist."""
    from models.collection import CollectionAssignment
    if not invoice_ids:
        return
    for model in (DiscountHistory, CollectionAssignment):
        db.query(model).filter(model.invoice_id.in_(invoice_ids)).delete(synchronize_session=False)


def _auto_mark_overdue(db: Session) -> None:
    """Mark unpaid invoices past due_date as overdue.
    Uses a DB conditional UPDATE as a cross-process atomic lock — only one worker runs per day."""
    from models.settings import ISPSettings
    from sqlalchemy import text as _sql

    today = date.today()
    try:
        updated = db.execute(
            _sql(
                "UPDATE isp_settings SET overdue_last_run = :today "
                "WHERE id = 1 AND (overdue_last_run IS NULL OR overdue_last_run < :today)"
            ),
            {"today": today},
        ).rowcount
        if updated == 0:
            return  # Another worker already claimed today's run
        db.commit()  # Persist the claim before doing any work
    except Exception:
        try:
            db.rollback()
        except Exception:
            pass
        return

    cfg = db.query(ISPSettings).filter(ISPSettings.id == 1).first()
    late_fee_pct = (cfg.late_fee_pct if cfg else None) or 0.0

    newly_overdue = db.query(Invoice).filter(
        Invoice.status.in_(["unpaid", "partial"]),
        Invoice.due_date < today,
    ).all()

    for inv in newly_overdue:
        inv.status = "overdue"
        if late_fee_pct > 0 and (inv.late_fee or 0) == 0 and not (inv.paid_amount or 0):
            fee = round(inv.amount * late_fee_pct / 100, 2)
            # add the fee on top of final_amount so applied advance credit is kept
            inv.late_fee = fee
            inv.final_amount = round(inv.final_amount + fee, 2)

    if newly_overdue:
        db.commit()


@router.get("", response_model=InvoiceListResponse)
async def list_invoices(
    status: Optional[str] = Query(None),
    status_in: Optional[str] = Query(None),
    customer_id: Optional[int] = Query(None),
    month_year: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    area: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 100,
    sort_by: Optional[str] = Query(None),
    sort_dir: Optional[str] = Query("desc"),
    current_user: User = Depends(require_permission("billing", "view")),
    db: Session = Depends(get_db),
):
    # Auto-transition unpaid invoices past due_date to overdue
    _auto_mark_overdue(db)

    query = db.query(Invoice).join(Customer)
    if status_in:
        statuses = [s.strip() for s in status_in.split(',') if s.strip()]
        query = query.filter(Invoice.status.in_(statuses))
    elif status:
        query = query.filter(Invoice.status == status)
    if customer_id:
        query = query.filter(Invoice.customer_id == customer_id)
    if month_year:
        query = query.filter(Invoice.month_year == month_year)
    if area:
        query = query.filter(Customer.area == area)
    if search:
        query = query.filter(
            or_(
                Invoice.invoice_number.ilike(f"%{search}%"),
                Customer.name.ilike(f"%{search}%"),
                Customer.customer_id.ilike(f"%{search}%"),
            )
        )

    total = query.count()
    sort_col_map = {
        'invoice_number': Invoice.invoice_number,
        'final_amount': Invoice.final_amount,
        'due_date': Invoice.due_date,
        'status': Invoice.status,
        'month_year': Invoice.month_year,
        'created_at': Invoice.created_at,
    }
    col = sort_col_map.get(sort_by or 'created_at', Invoice.created_at)
    order = col.asc() if sort_dir == 'asc' else col.desc()
    items = query.order_by(order).offset(skip).limit(limit).all()
    return InvoiceListResponse(total=total, items=items)


@router.post("", response_model=InvoiceResponse, status_code=201)
async def create_invoice(
    data: InvoiceCreate,
    current_user: User = Depends(require_permission("billing", "create")),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == data.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    if data.amount < 0 or data.discount < 0 or data.discount > data.amount:
        raise HTTPException(status_code=400, detail="Invalid amount or discount")
    existing = db.query(Invoice.invoice_number).filter(
        Invoice.customer_id == customer.id, Invoice.month_year == data.month_year, Invoice.status != "cancelled",
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"{customer.name} already has invoice {existing[0]} for {data.month_year}")
    payable = round(data.amount - data.discount + (data.late_fee or 0), 2)
    credit_used = round(min(float(customer.credit_balance or 0), payable), 2)
    final_amount = round(payable - credit_used, 2)
    if credit_used > 0:
        customer.credit_balance = round(float(customer.credit_balance or 0) - credit_used, 2)

    invoice = Invoice(
        **data.model_dump(),
        invoice_number=generate_invoice_number(db),
        final_amount=final_amount,
        status="unpaid",
    )
    if final_amount <= 0:
        invoice.status = "paid"
        invoice.paid_date = date.today()
    db.add(invoice)
    db.commit()
    db.refresh(invoice)

    credit_note = f", credit applied ৳{credit_used}" if credit_used > 0 else ""
    db.add(ActivityLog(
        action="CREATE", entity="Invoice", entity_id=invoice.id,
        description=f"Invoice {invoice.invoice_number} created for {customer.name}{credit_note}",
        user_id=current_user.id, user_name=current_user.name,
    ))
    db.commit()
    return invoice


@router.post("/bulk-generate", status_code=201)
async def bulk_generate_invoices(
    data: BulkGenerateRequest,
    current_user: User = Depends(require_permission("billing", "create")),
    db: Session = Depends(get_db),
):
    from models.settings import ISPSettings
    from datetime import timedelta
    cfg = db.query(ISPSettings).filter(ISPSettings.id == 1).first()
    due_days = (cfg.invoice_due_days if cfg else None) or 15

    try:
        year, month = map(int, data.month_year.split("-"))
    except ValueError:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="Invalid month_year format. Use YYYY-MM")

    if not 1 <= month <= 12:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="Invalid month_year format. Use YYYY-MM")
    issue_date = date(year, month, 1)
    due_date = issue_date + timedelta(days=due_days)

    customer_query = db.query(Customer).filter(Customer.status == "active")
    if data.customer_ids:
        customer_query = customer_query.filter(Customer.id.in_(data.customer_ids))
    customers = customer_query.all()

    created = 0
    skipped = 0
    sequence = last_invoice_sequence(db)  # read once, not once per customer

    for customer in customers:
        existing = db.query(Invoice).filter(
            Invoice.customer_id == customer.id,
            Invoice.month_year == data.month_year,
        ).first()
        if existing:
            skipped += 1
            continue

        amount = float(customer.monthly_fee or 0)
        discount = min(float(getattr(customer, 'default_discount', 0.0) or 0.0), amount)
        credit_used = round(min(float(customer.credit_balance or 0), amount - discount), 2)
        final_amount = round(amount - discount - credit_used, 2)
        if credit_used > 0:
            customer.credit_balance = round(float(customer.credit_balance or 0) - credit_used, 2)
        invoice = Invoice(
            customer_id=customer.id,
            invoice_number=invoice_number_for(db, sequence + created + 1),
            amount=amount,
            discount=discount,
            final_amount=final_amount,
            issue_date=issue_date,
            due_date=due_date,
            month_year=data.month_year,
            status="paid" if final_amount <= 0 else "unpaid",
            paid_date=date.today() if final_amount <= 0 else None,
        )
        db.add(invoice)
        db.flush()
        created += 1

    if created > 0:
        db.add(ActivityLog(
            action="CREATE", entity="Invoice", entity_id=0,
            description=f"Bulk generated {created} invoices for {data.month_year}",
            user_id=current_user.id, user_name=current_user.name,
        ))
    db.commit()
    return {"created": created, "skipped": skipped, "month_year": data.month_year}


@router.get("/{invoice_id}", response_model=InvoiceResponse)
async def get_invoice(
    invoice_id: int,
    current_user: User = Depends(require_permission("billing", "view")),
    db: Session = Depends(get_db),
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return invoice


@router.put("/{invoice_id}", response_model=InvoiceResponse)
async def update_invoice(
    invoice_id: int,
    data: InvoiceUpdate,
    current_user: User = Depends(require_permission("billing", "update")),
    db: Session = Depends(get_db),
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    update_data = data.model_dump(exclude_unset=True)
    reason = update_data.pop("reason", None)
    paid = invoice.paid_amount or 0.0
    customer = db.query(Customer).filter(Customer.id == invoice.customer_id).first()

    # "paid" only ever comes from money received; the one manual change allowed is cancelling
    status = update_data.pop("status", None)
    if status and status != invoice.status:
        if status != "cancelled" or paid > 0 or invoice.status == "paid":
            raise HTTPException(status_code=400, detail="Only an unpaid invoice can be cancelled; payments set the other states")
        customer.credit_balance = round(float(customer.credit_balance or 0) + credit_applied(invoice), 2)
        invoice.final_amount = round(invoice.amount - (invoice.discount or 0) + (invoice.late_fee or 0), 2)
        invoice.status = "cancelled"

    # Track discount changes for history
    old_discount = invoice.discount

    if {"amount", "discount", "late_fee"} & update_data.keys():
        # a bill settled purely by advance credit can still be corrected; one with money received cannot
        if invoice.status == "cancelled" or (invoice.status == "paid" and paid > 0):
            raise HTTPException(status_code=400, detail="A paid or cancelled invoice cannot be re-priced")
        amount = update_data.get("amount", invoice.amount)
        discount = update_data.get("discount", invoice.discount)
        late_fee = update_data.get("late_fee", invoice.late_fee or 0)
        if None in (amount, discount, late_fee) or amount < 0 or discount < 0 or discount > amount or late_fee < 0:
            raise HTTPException(status_code=400, detail="Invalid amount, discount or late fee")
        used = credit_applied(invoice)
        payable = round(amount - discount + late_fee, 2)
        keep = round(min(used, payable), 2)
        final = round(payable - keep, 2)
        if final < paid - 0.01:
            raise HTTPException(status_code=400, detail=f"৳{paid} is already paid; the total cannot go below it")
        if used > keep:  # the part of the advance no longer needed goes back to the customer
            customer.credit_balance = round(float(customer.credit_balance or 0) + used - keep, 2)
        update_data["final_amount"] = final
        if final - paid <= 0.01:
            invoice.status = "paid"
            invoice.paid_date = date.today()
        elif invoice.status == "paid":
            invoice.status = "unpaid"
            invoice.paid_date = None

    new_due = update_data.get("due_date")
    if new_due and invoice.status == "overdue" and new_due >= date.today():
        invoice.status = "partial" if paid > 0 else "unpaid"

    for key, value in update_data.items():
        setattr(invoice, key, value)

    # Create discount history record if discount changed
    if "discount" in update_data and old_discount != update_data["discount"]:
        history = DiscountHistory(
            invoice_id=invoice.id,
            old_discount=old_discount,
            new_discount=update_data["discount"],
            changed_by_id=current_user.id,
            changed_by_name=current_user.name,
            changed_at=datetime.now(timezone.utc),
            reason=reason,
        )
        db.add(history)

    db.commit()
    db.refresh(invoice)
    return invoice


@router.post("/{invoice_id}/pay", response_model=InvoiceResponse)
async def pay_invoice(
    invoice_id: int,
    data: PaymentRequest,
    current_user: User = Depends(require_permission("payments", "create")),
    db: Session = Depends(get_db),
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).with_for_update().first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if invoice.status == "paid":
        raise HTTPException(status_code=400, detail="Invoice already paid")
    if invoice.status == "cancelled":
        raise HTTPException(status_code=400, detail="Invoice is cancelled")

    remaining = round(invoice.final_amount - (invoice.paid_amount or 0.0), 2)
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be positive")
    if data.amount > remaining + 0.01:
        raise HTTPException(status_code=400, detail=f"Amount ৳{data.amount} exceeds remaining balance ৳{remaining}")

    payment = Payment(
        invoice_id=invoice.id,
        customer_id=invoice.customer_id,
        amount=data.amount,
        payment_date=data.payment_date,
        payment_method=data.payment_method,
        transaction_id=data.transaction_id,
        received_by=data.received_by,
        notes=data.notes,
    )
    db.add(payment)

    invoice.paid_amount = round((invoice.paid_amount or 0.0) + data.amount, 2)
    if invoice.paid_amount >= invoice.final_amount - 0.01:
        invoice.status = "paid"
        invoice.paid_date = data.payment_date
    else:
        invoice.status = "partial"

    # Auto-create Finance Income record (silent — never blocks payment)
    try:
        from models.finance import Income, FundAccount
        fa = db.query(FundAccount).filter(FundAccount.is_active == True).first()
        db.add(Income(
            category="subscription",
            description=f"Invoice {invoice.invoice_number}",
            amount=data.amount,
            income_date=data.payment_date,
            fund_account_id=fa.id if fa else None,
            status="approved",
            created_by=current_user.id,
            created_by_name=current_user.name,
        ))
        if fa:
            fa.balance = (fa.balance or 0.0) + data.amount
    except Exception:
        pass

    db.add(ActivityLog(
        action="PAYMENT", entity="Invoice", entity_id=invoice.id,
        description=f"Payment ৳{data.amount} recorded for {invoice.invoice_number} via {data.payment_method}",
        user_id=current_user.id, user_name=current_user.name,
    ))
    db.commit()
    db.refresh(invoice)

    # Auto-send payment confirmation SMS (silent — never blocks payment)
    try:
        from models.settings import ISPSettings
        _customer = db.query(Customer).filter(Customer.id == invoice.customer_id).first()
        _cfg = db.query(ISPSettings).filter(ISPSettings.id == 1).first()
        if _customer and _cfg:
            from routers.notifications import _auto_sms_payment_confirm
            await _auto_sms_payment_confirm(invoice, _customer, _cfg, db, current_user.id, current_user.name)
            db.commit()
    except Exception:
        pass

    return invoice


@router.get("/{invoice_id}/discount-history", response_model=DiscountHistoryListResponse)
async def get_discount_history(
    invoice_id: int,
    current_user: User = Depends(require_permission("billing", "view")),
    db: Session = Depends(get_db),
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    history = db.query(DiscountHistory).filter(
        DiscountHistory.invoice_id == invoice_id
    ).order_by(DiscountHistory.changed_at.desc()).all()

    return DiscountHistoryListResponse(total=len(history), items=history)


@router.delete("/{invoice_id}")
async def delete_invoice(
    invoice_id: int,
    current_user: User = Depends(require_permission("billing", "delete")),
    db: Session = Depends(get_db),
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if invoice.status == "paid":
        raise HTTPException(status_code=400, detail="Cannot delete a paid invoice")
    if db.query(Payment).filter(Payment.invoice_id == invoice_id).first():
        raise HTTPException(status_code=400, detail="Cannot delete invoice with payment records")
    used = 0.0 if invoice.status == "cancelled" else credit_applied(invoice)
    if used > 0 and invoice.customer:
        invoice.customer.credit_balance = round(float(invoice.customer.credit_balance or 0) + used, 2)
    db.add(ActivityLog(
        action="DELETE", entity="Invoice", entity_id=invoice.id,
        description=f"Invoice {invoice.invoice_number} deleted" + (f", advance ৳{used} returned" if used else ""),
        user_id=current_user.id, user_name=current_user.name,
    ))
    remove_invoice_links(db, [invoice.id])
    db.delete(invoice)
    db.commit()
    return {"message": "Invoice deleted"}
