from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, distinct
from datetime import date, datetime, timezone, timedelta
from typing import Optional
from database import get_db
from models.customer import Customer
from models.invoice import Invoice
from models.payment import Payment
from models.activity_log import ActivityLog
from models.finance import Income, Expense
from models.user import User
from dependencies import require_auth, require_permission, get_user_permissions
from routers.invoices import _auto_mark_overdue

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def _sees_accounts(db: Session, user: User) -> bool:
    perms = get_user_permissions(db, user)
    return user.role in ("admin", "super_admin") or "*" in perms or "finance:view" in perms


@router.get("/stats")
async def get_stats(
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    current_user: User = Depends(require_auth),
    db: Session = Depends(get_db),
):
    # Bangladesh calendar day: the server clock is UTC
    today = datetime.now(timezone(timedelta(hours=6))).date()
    current_month = today.strftime("%Y-%m")

    _auto_mark_overdue(db)

    total_customers = db.query(Customer).count()
    active_customers = db.query(Customer).filter(Customer.status == "active").count()
    inactive_customers = db.query(Customer).filter(Customer.status == "inactive").count()
    suspended_customers = db.query(Customer).filter(Customer.status == "suspended").count()

    unpaid_invoices = db.query(Invoice).filter(Invoice.status == "unpaid").count()
    overdue_invoices = db.query(Invoice).filter(Invoice.status == "overdue").count()
    overdue_customers = db.query(func.count(distinct(Invoice.customer_id))).filter(Invoice.status == "overdue").scalar() or 0
    paid_invoices_total = db.query(Invoice).filter(Invoice.status == "paid").count()

    pending_amount = db.query(func.sum(Invoice.final_amount - func.coalesce(Invoice.paid_amount, 0))).filter(
        Invoice.status.in_(["unpaid", "overdue", "partial"])
    ).scalar() or 0.0

    # Date-range aware revenue — if from/to provided, scope to that range
    rev_query = db.query(func.sum(Payment.amount)).join(Invoice, Payment.invoice_id == Invoice.id)
    if from_date:
        rev_query = rev_query.filter(Payment.payment_date >= from_date)
    if to_date:
        rev_query = rev_query.filter(Payment.payment_date <= to_date)
    if not from_date and not to_date:
        rev_query = rev_query.filter(Invoice.month_year == current_month)
    monthly_revenue = rev_query.scalar() or 0.0

    paid_q = db.query(func.count(Payment.id)).join(Invoice, Payment.invoice_id == Invoice.id)
    if from_date:
        paid_q = paid_q.filter(Payment.payment_date >= from_date)
    if to_date:
        paid_q = paid_q.filter(Payment.payment_date <= to_date)
    if not from_date and not to_date:
        paid_q = paid_q.filter(Invoice.month_year == current_month)
    paid_this_month = paid_q.scalar() or 0

    total_revenue = db.query(func.sum(Payment.amount)).scalar() or 0.0

    coll_q = db.query(func.sum(Payment.amount)).filter(Payment.payment_date == today)
    today_collection = coll_q.scalar() or 0.0

    total_income = db.query(func.sum(Income.amount)).filter(Income.status == "approved").scalar() or 0.0
    total_expense = db.query(func.sum(Expense.amount)).filter(Expense.status == "approved").scalar() or 0.0
    net_profit = total_income - total_expense

    if not _sees_accounts(db, current_user):
        total_revenue = total_income = total_expense = net_profit = 0.0

    return {
        "total_customers": total_customers,
        "active_customers": active_customers,
        "inactive_customers": inactive_customers,
        "suspended_customers": suspended_customers,
        "monthly_revenue": round(monthly_revenue, 2),
        "total_revenue": round(total_revenue, 2),
        "unpaid_invoices": unpaid_invoices,
        "overdue_invoices": overdue_invoices,
        "overdue_customers": overdue_customers,
        "paid_invoices_total": paid_invoices_total,
        "paid_this_month": paid_this_month,
        "pending_amount": round(pending_amount, 2),
        "today_collection": round(today_collection, 2),
        "total_income": round(total_income, 2),
        "total_expense": round(total_expense, 2),
        "net_profit": round(net_profit, 2),
    }


@router.get("/revenue-chart")
async def get_revenue_chart(
    current_user: User = Depends(require_permission("finance", "view")),
    db: Session = Depends(get_db),
):
    results = (
        db.query(
            Invoice.month_year,
            func.sum(Payment.amount).label("revenue"),
            func.count(Payment.id).label("payments"),
            func.count(Invoice.id).label("invoices"),
        )
        .outerjoin(Payment, Invoice.id == Payment.invoice_id)
        .group_by(Invoice.month_year)
        .order_by(Invoice.month_year.desc())
        .limit(12)
        .all()
    )

    return {
        "monthly_revenue": [
            {
                "month": r.month_year,
                "revenue": round(r.revenue or 0.0, 2),
                "payments": r.payments or 0,
                "invoices": r.invoices or 0,
            }
            for r in reversed(results)
        ]
    }


@router.get("/activity-logs")
async def get_activity_logs(
    limit: int = 20,
    current_user: User = Depends(require_permission("activity_logs", "view")),
    db: Session = Depends(get_db),
):
    logs = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "action": l.action,
            "entity": l.entity,
            "entity_id": l.entity_id,
            "description": l.description,
            "user_name": l.user_name,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]
