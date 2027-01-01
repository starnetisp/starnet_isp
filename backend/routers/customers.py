import logging
import math
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from sqlalchemy.exc import IntegrityError
from typing import Optional
from datetime import date
from database import get_db
from models.customer import Customer
from models.package import Package
from models.payment import Payment
from models.invoice import Invoice as InvoiceModel
from models.activity_log import ActivityLog
from models.user import User
from schemas.customer import CustomerCreate, CustomerUpdate, CustomerResponse, CustomerListResponse, CustomerDetailResponse
from dependencies import require_permission
from routers.invoices import credit_applied, remove_invoice_links

router = APIRouter(prefix="/customers", tags=["Customers"])


def generate_customer_id(db: Session) -> str:
    # Use MAX of existing numeric suffixes so deletions and concurrent inserts don't cause collisions
    rows = db.query(Customer.customer_id).all()
    nums = []
    for (cid,) in rows:
        try:
            nums.append(int(cid.split('-')[-1]))
        except (ValueError, IndexError, AttributeError):
            pass
    next_num = (max(nums) + 1) if nums else 1
    return f"SN-{str(next_num).zfill(3)}"


def log_action(db, action, entity_id, description, user: User = None):
    db.add(ActivityLog(
        action=action, entity="Customer", entity_id=entity_id,
        description=description,
        user_id=user.id if user else None,
        user_name=user.name if user else None,
    ))


@router.get("", response_model=CustomerListResponse)
async def list_customers(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    package_id: Optional[int] = Query(None),
    area: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 100,
    sort_by: Optional[str] = Query(None),
    sort_dir: Optional[str] = Query("asc"),
    current_user: User = Depends(require_permission("customers", "view")),
    db: Session = Depends(get_db),
):
    query = db.query(Customer)
    if search:
        query = query.filter(
            or_(
                Customer.name.ilike(f"%{search}%"),
                Customer.phone.ilike(f"%{search}%"),
                Customer.customer_id.ilike(f"%{search}%"),
                Customer.area.ilike(f"%{search}%"),
            )
        )
    if status:
        query = query.filter(Customer.status == status)
    if package_id:
        query = query.filter(Customer.package_id == package_id)
    if area:
        query = query.filter(Customer.area == area)

    total = query.count()
    sort_col_map = {
        'name': Customer.name,
        'customer_id': Customer.customer_id,
        'area': Customer.area,
        'monthly_fee': Customer.monthly_fee,
        'status': Customer.status,
        'joined_date': Customer.joined_date,
    }
    col = sort_col_map.get(sort_by or 'name', Customer.name)
    order = col.asc() if sort_dir == 'asc' else col.desc()
    items = query.order_by(order).offset(skip).limit(limit).all()
    return CustomerListResponse(total=total, items=items)


@router.post("", response_model=CustomerResponse, status_code=201)
async def create_customer(
    data: CustomerCreate,
    current_user: User = Depends(require_permission("customers", "create")),
    db: Session = Depends(get_db),
):
    if data.package_id is not None:
        pkg = db.query(Package).filter(Package.id == data.package_id).first()
        if not pkg:
            raise HTTPException(status_code=404, detail="Package not found")

    customer = Customer(
        **data.model_dump(exclude={'joined_date'}),
        customer_id=generate_customer_id(db),
        joined_date=data.joined_date or date.today(),
    )
    db.add(customer)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Duplicate customer — already exists or ID conflict")
    db.refresh(customer)
    log_action(db, "CREATE", customer.id, f"Created customer {customer.name} ({customer.customer_id})", current_user)
    db.commit()
    return customer


@router.get("/{customer_id}/details", response_model=CustomerDetailResponse)
async def get_customer_details(
    customer_id: int,
    current_user: User = Depends(require_permission("customers", "view")),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    total_paid = db.query(func.sum(Payment.amount)).filter(
        Payment.customer_id == customer_id
    ).scalar() or 0.0

    current_due = db.query(func.sum(InvoiceModel.final_amount - func.coalesce(InvoiceModel.paid_amount, 0))).filter(
        InvoiceModel.customer_id == customer_id,
        InvoiceModel.status.in_(["unpaid", "overdue", "partial"]),
    ).scalar() or 0.0

    recent_payments = (
        db.query(Payment)
        .filter(Payment.customer_id == customer_id)
        .order_by(Payment.payment_date.desc(), Payment.created_at.desc())
        .limit(5)
        .all()
    )

    recent_invoices = (
        db.query(InvoiceModel)
        .filter(InvoiceModel.customer_id == customer_id)
        .order_by(InvoiceModel.created_at.desc())
        .limit(8)
        .all()
    )

    return CustomerDetailResponse(
        customer=customer,
        updated_at=customer.updated_at,
        total_paid=total_paid,
        current_due=current_due,
        recent_payments=recent_payments,
        recent_invoices=recent_invoices,
    )


@router.get("/{customer_id}/statement")
async def get_customer_statement(
    customer_id: int,
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    current_user: User = Depends(require_permission("customers", "view")),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    inv_query = db.query(InvoiceModel).filter(InvoiceModel.customer_id == customer_id)
    pay_query = db.query(Payment).filter(Payment.customer_id == customer_id)

    if from_date:
        inv_query = inv_query.filter(InvoiceModel.issue_date >= from_date)
        pay_query = pay_query.filter(Payment.payment_date >= from_date)
    if to_date:
        inv_query = inv_query.filter(InvoiceModel.issue_date <= to_date)
        pay_query = pay_query.filter(Payment.payment_date <= to_date)

    invoices = inv_query.order_by(InvoiceModel.issue_date.desc()).all()
    payments = pay_query.order_by(Payment.payment_date.desc()).all()

    total_invoiced = sum(i.final_amount for i in invoices)
    total_paid_amt = sum(p.amount for p in payments)
    total_due = sum(
        i.final_amount - (i.paid_amount or 0)
        for i in invoices if i.status not in ("paid", "cancelled")
    )

    return {
        "customer": {
            "id": customer.id,
            "customer_id": customer.customer_id,
            "name": customer.name,
            "phone": customer.phone,
            "address": customer.address,
            "area": customer.area,
        },
        "from_date": from_date.isoformat() if from_date else None,
        "to_date": to_date.isoformat() if to_date else None,
        "invoices": [
            {
                "id": i.id,
                "invoice_number": i.invoice_number,
                "amount": i.amount,
                "final_amount": i.final_amount,
                "paid_amount": i.paid_amount or 0,
                "status": i.status,
                "issue_date": i.issue_date.isoformat(),
                "due_date": i.due_date.isoformat(),
                "paid_date": i.paid_date.isoformat() if i.paid_date else None,
                "month_year": i.month_year,
            }
            for i in invoices
        ],
        "payments": [
            {
                "id": p.id,
                "amount": p.amount,
                "payment_date": p.payment_date.isoformat(),
                "payment_method": p.payment_method,
                "transaction_id": p.transaction_id,
                "received_by": p.received_by,
            }
            for p in payments
        ],
        "total_invoiced": round(total_invoiced, 2),
        "total_paid": round(total_paid_amt, 2),
        "total_due": round(total_due, 2),
    }


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: int,
    current_user: User = Depends(require_permission("customers", "view")),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@router.put("/{customer_id}", response_model=CustomerResponse)
async def update_customer(
    customer_id: int,
    data: CustomerUpdate,
    current_user: User = Depends(require_permission("customers", "update")),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    update_data = data.model_dump(exclude_unset=True)
    if "package_id" in update_data and update_data["package_id"] is not None:
        pkg = db.query(Package).filter(Package.id == update_data["package_id"]).first()
        if not pkg:
            raise HTTPException(status_code=404, detail="Package not found")

    for key, value in update_data.items():
        setattr(customer, key, value)

    db.commit()
    db.refresh(customer)
    log_action(db, "UPDATE", customer.id, f"Updated customer {customer.name}", current_user)
    db.commit()
    return customer


@router.delete("/{customer_id}")
async def delete_customer(
    customer_id: int,
    current_user: User = Depends(require_permission("customers", "delete")),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    payment_count = db.query(Payment).filter(Payment.customer_id == customer_id).count()
    if payment_count > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete customer with {payment_count} payment record(s). Payment history must be preserved."
        )

    # money the customer paid in advance must not vanish with the record
    invoices = db.query(InvoiceModel).filter(InvoiceModel.customer_id == customer_id).all()
    held = (customer.credit_balance or 0) + sum(credit_applied(i) for i in invoices if i.status != "cancelled")
    if held > 0.005:
        raise HTTPException(status_code=400, detail=f"Cannot delete: ৳{round(held, 2)} of this customer's advance money is on record")

    name = customer.name
    remove_invoice_links(db, [i.id for i in invoices])
    db.delete(customer)
    db.commit()
    log_action(db, "DELETE", customer_id, f"Deleted customer {name}", current_user)
    db.commit()
    return {"message": "Customer deleted"}


@router.post("/{customer_id}/advance-payment", status_code=201)
async def record_advance_payment(
    customer_id: int,
    data: dict,
    current_user: User = Depends(require_permission("payments", "create")),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    try:
        amount = round(float(data.get("amount", 0)), 2)
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid amount")
    try:
        payment_date = date.fromisoformat(str(data.get("payment_date") or date.today()))
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payment date")
    notes = data.get("notes")

    if not math.isfinite(amount) or amount <= 0:
        raise HTTPException(status_code=400, detail="Advance amount must be positive")

    try:
        from models.finance import Income, FundAccount

        customer = db.query(Customer).filter(Customer.id == customer_id).with_for_update().first()
        fa = db.query(FundAccount).filter(FundAccount.is_active == True).first()
        if not fa:
            raise HTTPException(status_code=400, detail="No active fund account found")

        income = Income(
            category="advance_payment",
            description=f"Advance payment for {customer.name}",
            amount=amount,
            income_date=payment_date,
            fund_account_id=fa.id,
            status="approved",
            created_by=current_user.id,
            created_by_name=current_user.name,
        )
        db.add(income)

        customer.credit_balance = round((customer.credit_balance or 0.0) + amount, 2)
        fa.balance = round((fa.balance or 0.0) + amount, 2)

        log_action(db, "ADVANCE_PAYMENT", customer.id, f"Advance payment ৳{amount} recorded for {customer.name}", current_user)
        db.commit()
        db.refresh(customer)

        return {"customer_id": customer.id, "credit_balance": customer.credit_balance, "amount": amount}
    except HTTPException:
        raise
    except Exception:
        db.rollback()
        logging.getLogger("starnet").exception("Advance payment failed")
        raise HTTPException(status_code=500, detail="Advance payment could not be saved")
