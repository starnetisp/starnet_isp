import logging
from fastapi import APIRouter, Depends, HTTPException, Query

logger = logging.getLogger("starnet")
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from datetime import date
from database import get_db
from models.collection import CollectionAssignment
from models.invoice import Invoice
from models.payment import Payment
from models.customer import Customer
from models.user import User
from models.activity_log import ActivityLog
from dependencies import require_permission
from pydantic import BaseModel, ConfigDict

router = APIRouter(prefix="/collections", tags=["Collector Workflow"])


class AssignmentCreate(BaseModel):
    collector_id: int
    collector_name: Optional[str] = None
    invoice_id: int
    assigned_date: date
    due_date: Optional[date] = None
    notes: Optional[str] = None


class AssignmentUpdate(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    status: Optional[str] = None          # pending, visited, collected, failed
    collected_amount: Optional[float] = None
    collection_date: Optional[date] = None
    notes: Optional[str] = None


def _assign_dict(a: CollectionAssignment) -> dict:
    return {
        "id": a.id,
        "collector_id": a.collector_id,
        "collector_name": a.collector_name,
        "invoice_id": a.invoice_id,
        "invoice_number": a.invoice.invoice_number if a.invoice else None,
        "invoice_amount": a.invoice.final_amount if a.invoice else None,
        "customer_id": a.customer_id,
        "customer_name": a.customer.name if a.customer else None,
        "customer_phone": a.customer.phone if a.customer else None,
        "customer_area": a.customer.area if a.customer else None,
        "customer_ref": a.customer.customer_id if a.customer else None,
        "assigned_by_name": a.assigned_by_name,
        "assigned_date": a.assigned_date.isoformat() if a.assigned_date else None,
        "due_date": a.due_date.isoformat() if a.due_date else None,
        "status": a.status,
        "collected_amount": a.collected_amount,
        "collection_date": a.collection_date.isoformat() if a.collection_date else None,
        "notes": a.notes,
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


@router.get("")
async def list_assignments(
    collector_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    assigned_date: Optional[date] = Query(None),
    skip: int = 0,
    limit: int = 200,
    current_user: User = Depends(require_permission("collections", "view")),
    db: Session = Depends(get_db),
):
    query = db.query(CollectionAssignment)

    # Bill collectors see only their own assignments
    if current_user.role == "bill_collector":
        query = query.filter(CollectionAssignment.collector_id == current_user.id)
    elif collector_id:
        query = query.filter(CollectionAssignment.collector_id == collector_id)

    if status:
        query = query.filter(CollectionAssignment.status == status)
    if assigned_date:
        query = query.filter(CollectionAssignment.assigned_date == assigned_date)

    total = query.count()
    items = query.order_by(CollectionAssignment.assigned_date.desc(), CollectionAssignment.created_at.desc()).offset(skip).limit(limit).all()
    return {"total": total, "items": [_assign_dict(a) for a in items], "skip": skip, "limit": limit}


@router.post("", status_code=201)
async def create_assignment(
    data: AssignmentCreate,
    current_user: User = Depends(require_permission("collections", "create")),
    db: Session = Depends(get_db),
):
    invoice = db.query(Invoice).filter(Invoice.id == data.invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if invoice.status == "paid":
        raise HTTPException(status_code=400, detail="Invoice is already paid")

    collector = db.query(User).filter(User.id == data.collector_id).first()
    if not collector:
        raise HTTPException(status_code=404, detail="Collector not found")
    if not collector.is_active:
        raise HTTPException(status_code=400, detail="This account is deactivated; choose another collector")

    # Allow only one active assignment per invoice
    existing = db.query(CollectionAssignment).filter(
        CollectionAssignment.invoice_id == data.invoice_id,
        CollectionAssignment.status.in_(["pending", "visited"]),
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="Invoice already has an active assignment")

    assignment = CollectionAssignment(
        collector_id=data.collector_id,
        collector_name=data.collector_name or collector.name,
        invoice_id=data.invoice_id,
        customer_id=invoice.customer_id,
        assigned_by_id=current_user.id,
        assigned_by_name=current_user.name,
        assigned_date=data.assigned_date,
        due_date=data.due_date,
        notes=data.notes,
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)

    db.add(ActivityLog(
        action="CREATE", entity="Collection", entity_id=assignment.id,
        description=f"Invoice {invoice.invoice_number} assigned to {collector.name}",
        user_id=current_user.id, user_name=current_user.name,
    ))
    db.commit()
    return _assign_dict(assignment)


@router.put("/{assignment_id}")
async def update_assignment(
    assignment_id: int,
    data: AssignmentUpdate,
    current_user: User = Depends(require_permission("collections", "update")),
    db: Session = Depends(get_db),
):
    assignment = db.query(CollectionAssignment).filter(CollectionAssignment.id == assignment_id).first()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    # Bill collectors can only update their own assignments
    if current_user.role == "bill_collector" and assignment.collector_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    update_data = data.model_dump(exclude_unset=True)
    status = update_data.get("status")
    if status is not None and status not in ("pending", "visited", "collected", "failed"):
        raise HTTPException(status_code=400, detail="Unknown status")

    # a collection is recorded once; to undo it, reverse the payment
    if assignment.status == "collected":
        if (status and status != "collected") or "collected_amount" in update_data:
            raise HTTPException(status_code=400, detail="Already collected. Reverse the payment to change it.")
        if "notes" in update_data:
            assignment.notes = update_data["notes"]
    else:
        pay_amount = None
        if status == "collected":
            invoice = db.query(Invoice).filter(Invoice.id == assignment.invoice_id).with_for_update().first()
            if not invoice or invoice.status in ("paid", "cancelled"):
                raise HTTPException(status_code=400, detail="This invoice needs no payment")
            remaining = round(invoice.final_amount - (invoice.paid_amount or 0.0), 2)
            given = update_data.get("collected_amount", assignment.collected_amount)
            pay_amount = remaining if given is None else round(given, 2)
            if not 0 < pay_amount <= remaining + 0.01:
                raise HTTPException(status_code=400, detail=f"Amount must be between 0 and the ৳{remaining} still due")

        for key, value in update_data.items():
            setattr(assignment, key, value)

        # Auto-create Payment + Income when marked as collected
        if pay_amount is not None:
            coll_date = assignment.collection_date or date.today()
            assignment.collected_amount = pay_amount
            assignment.collection_date = coll_date
            db.add(Payment(
                invoice_id=invoice.id,
                customer_id=invoice.customer_id,
                amount=pay_amount,
                payment_date=coll_date,
                payment_method="cash",
                received_by=assignment.collector_name,
                notes=f"Collected by {assignment.collector_name}",
            ))
            invoice.paid_amount = round((invoice.paid_amount or 0.0) + pay_amount, 2)
            if invoice.paid_amount >= invoice.final_amount - 0.01:
                invoice.status = "paid"
                invoice.paid_date = coll_date
            else:
                invoice.status = "partial"
            from models.finance import Income, FundAccount
            fa = db.query(FundAccount).filter(FundAccount.is_active == True).first()
            db.add(Income(
                category="subscription",
                description=f"Collected: {invoice.invoice_number}",
                amount=pay_amount,
                income_date=coll_date,
                fund_account_id=fa.id if fa else None,
                status="approved",
                created_by=current_user.id,
                created_by_name=assignment.collector_name,
            ))
            if fa:
                fa.balance = round((fa.balance or 0.0) + pay_amount, 2)

    db.commit()
    db.refresh(assignment)

    db.add(ActivityLog(
        action="UPDATE", entity="Collection", entity_id=assignment.id,
        description=f"Collection assignment #{assignment_id} → {assignment.status}",
        user_id=current_user.id, user_name=current_user.name,
    ))
    db.commit()
    return _assign_dict(assignment)


@router.get("/summary/daily")
async def daily_summary(
    summary_date: date = Query(default=None),
    collector_id: Optional[int] = Query(None),
    current_user: User = Depends(require_permission("collections", "view")),
    db: Session = Depends(get_db),
):
    target = summary_date or date.today()
    query = db.query(CollectionAssignment).filter(CollectionAssignment.assigned_date == target)

    if current_user.role == "bill_collector":
        query = query.filter(CollectionAssignment.collector_id == current_user.id)
    elif collector_id:
        query = query.filter(CollectionAssignment.collector_id == collector_id)

    assignments = query.all()
    total = len(assignments)
    collected = sum(1 for a in assignments if a.status == "collected")
    pending = sum(1 for a in assignments if a.status == "pending")
    visited = sum(1 for a in assignments if a.status == "visited")
    failed = sum(1 for a in assignments if a.status == "failed")
    total_collected = sum(a.collected_amount or 0 for a in assignments if a.status == "collected")

    return {
        "date": target.isoformat(),
        "total": total,
        "collected": collected,
        "pending": pending,
        "visited": visited,
        "failed": failed,
        "total_collected_amount": total_collected,
    }
