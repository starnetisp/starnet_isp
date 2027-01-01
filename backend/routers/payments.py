import logging
from datetime import date
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional
from database import get_db
from models.payment import Payment
from models.invoice import Invoice
from models.customer import Customer
from models.user import User
from models.activity_log import ActivityLog
from models.collection import CollectionAssignment
from schemas.payment import PaymentListResponse, PaymentResponse
from dependencies import require_permission

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.get("", response_model=PaymentListResponse)
async def list_payments(
    customer_id: Optional[int] = Query(None),
    payment_method: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 100,
    sort_by: Optional[str] = Query(None),
    sort_dir: Optional[str] = Query("desc"),
    current_user: User = Depends(require_permission("payments", "view")),
    db: Session = Depends(get_db),
):
    query = db.query(Payment).join(Customer, Payment.customer_id == Customer.id, isouter=True).join(Invoice, Payment.invoice_id == Invoice.id, isouter=True)
    if customer_id:
        query = query.filter(Payment.customer_id == customer_id)
    if payment_method:
        query = query.filter(Payment.payment_method == payment_method)
    if search:
        query = query.filter(
            or_(
                Customer.name.ilike(f"%{search}%"),
                Invoice.invoice_number.ilike(f"%{search}%"),
                Payment.transaction_id.ilike(f"%{search}%"),
            )
        )

    total = query.count()
    sort_col_map = {
        'amount': Payment.amount,
        'payment_date': Payment.payment_date,
        'payment_method': Payment.payment_method,
        'created_at': Payment.created_at,
    }
    col = sort_col_map.get(sort_by or 'payment_date', Payment.payment_date)
    order = col.asc() if sort_dir == 'asc' else col.desc()
    payments_list = query.order_by(order).offset(skip).limit(limit).all()

    items = []
    for p in payments_list:
        item_data = {
            "id": p.id,
            "invoice_id": p.invoice_id,
            "customer_id": p.customer_id,
            "amount": p.amount,
            "payment_date": p.payment_date,
            "payment_method": p.payment_method,
            "transaction_id": p.transaction_id,
            "received_by": p.received_by,
            "notes": p.notes,
            "created_at": p.created_at,
            "invoice_number": p.invoice.invoice_number if p.invoice else None,
            "customer_name": p.customer.name if p.customer else None,
            "customer_ref": p.customer.customer_id if p.customer else None,
        }
        items.append(PaymentResponse(**item_data))

    return PaymentListResponse(total=total, items=items)


@router.delete("/{payment_id}")
async def reverse_payment(
    payment_id: int,
    current_user: User = Depends(require_permission("payments", "delete")),
    db: Session = Depends(get_db),
):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    invoice = db.query(Invoice).filter(Invoice.id == payment.invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    try:
        invoice.paid_amount = round(max(0, (invoice.paid_amount or 0.0) - payment.amount), 2)

        if invoice.paid_amount >= invoice.final_amount - 0.01:
            invoice.status = "paid"
        else:
            invoice.paid_date = None
            if invoice.due_date < date.today():
                invoice.status = "overdue"
            else:
                invoice.status = "partial" if invoice.paid_amount > 0 else "unpaid"

        from models.finance import Income, FundAccount
        income_to_delete = db.query(Income).filter(
            Income.description.in_([f"Invoice {invoice.invoice_number}", f"Collected: {invoice.invoice_number}"]),
            Income.category == "subscription",
            Income.amount == payment.amount,
        ).first()
        if income_to_delete:
            if income_to_delete.fund_account_id:
                fa = db.query(FundAccount).filter(FundAccount.id == income_to_delete.fund_account_id).first()
                if fa:
                    fa.balance = round((fa.balance or 0.0) - payment.amount, 2)
            db.delete(income_to_delete)

        # a field collection that is undone goes back to the collector's list
        db.query(CollectionAssignment).filter(
            CollectionAssignment.invoice_id == invoice.id,
            CollectionAssignment.status == "collected",
        ).update({"status": "pending", "collected_amount": None, "collection_date": None}, synchronize_session=False)

        db.add(ActivityLog(
            action="REVERSE", entity="Invoice", entity_id=invoice.id,
            description=f"Payment reversal: -{payment.amount} from {invoice.invoice_number}",
            user_id=current_user.id, user_name=current_user.name,
        ))

        db.delete(payment)
        db.commit()

        return {"message": "Payment reversed", "invoice_status": invoice.status, "paid_amount": invoice.paid_amount}
    except Exception:
        db.rollback()
        logging.getLogger("starnet").exception("Payment reversal failed")
        raise HTTPException(status_code=500, detail="Payment could not be reversed")
