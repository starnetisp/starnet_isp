from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from datetime import date, timedelta
from database import get_db
from models.invoice import Invoice
from models.payment import Payment
from models.customer import Customer
from models.collection import CollectionAssignment
from models.user import User
from dependencies import require_permission

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/daily-summary")
async def daily_summary(
    report_date: Optional[date] = Query(default=None, alias="date"),
    current_user: User = Depends(require_permission("reports", "view")),
    db: Session = Depends(get_db),
):
    target = report_date or date.today()

    payments = db.query(Payment).filter(Payment.payment_date == target).all()
    invoices_issued = db.query(Invoice).filter(Invoice.issue_date == target).all()

    by_method: dict = {}
    total_collected = 0.0
    for p in payments:
        by_method[p.payment_method] = round(by_method.get(p.payment_method, 0.0) + p.amount, 2)
        total_collected += p.amount

    return {
        "date": target.isoformat(),
        "total_collected": round(total_collected, 2),
        "collections_by_method": by_method,
        "payment_count": len(payments),
        "payments": [
            {
                "id": p.id,
                "customer_id": p.customer_id,
                "invoice_id": p.invoice_id,
                "amount": p.amount,
                "payment_method": p.payment_method,
                "transaction_id": p.transaction_id,
                "received_by": p.received_by,
            }
            for p in payments
        ],
        "invoices_issued": len(invoices_issued),
        "invoices_issued_amount": round(sum(i.final_amount for i in invoices_issued), 2),
    }


@router.get("/monthly-statement")
async def monthly_statement(
    month_year: Optional[str] = Query(default=None),
    current_user: User = Depends(require_permission("reports", "view")),
    db: Session = Depends(get_db),
):
    if not month_year:
        today = date.today()
        month_year = f"{today.year}-{str(today.month).zfill(2)}"

    invoices = db.query(Invoice).filter(Invoice.month_year == month_year).all()

    paid = [i for i in invoices if i.status == "paid"]
    partial = [i for i in invoices if i.status == "partial"]
    unpaid = [i for i in invoices if i.status == "unpaid"]
    overdue = [i for i in invoices if i.status == "overdue"]
    cancelled = [i for i in invoices if i.status == "cancelled"]

    total_invoiced = sum(i.final_amount for i in invoices)
    total_collected = sum(i.paid_amount or 0 for i in invoices)
    total_dues = sum(
        i.final_amount - (i.paid_amount or 0)
        for i in invoices if i.status not in ("paid", "cancelled")
    )

    try:
        year, month = map(int, month_year.split("-"))
        month_start = date(year, month, 1)
        month_end = date(year, month + 1, 1) - timedelta(days=1) if month < 12 else date(year + 1, 1, 1) - timedelta(days=1)
        payments_received = db.query(func.sum(Payment.amount)).filter(
            Payment.payment_date >= month_start,
            Payment.payment_date <= month_end,
        ).scalar() or 0.0
    except Exception:
        payments_received = 0.0
        month_start = month_end = date.today()

    total_expenses = 0.0
    try:
        from models.finance import Expense
        total_expenses = db.query(func.sum(Expense.amount)).filter(
            Expense.expense_date >= month_start,
            Expense.expense_date <= month_end,
            Expense.status == "approved",
        ).scalar() or 0.0
    except Exception:
        pass

    return {
        "month_year": month_year,
        "invoices_issued": len(invoices),
        "invoices_amount": round(total_invoiced, 2),
        "collected": round(total_collected, 2),
        "dues": round(total_dues, 2),
        "payments_received": round(payments_received, 2),
        "paid_count": len(paid),
        "partial_count": len(partial),
        "unpaid_count": len(unpaid),
        "overdue_count": len(overdue),
        "cancelled_count": len(cancelled),
        "total_expenses": round(total_expenses, 2),
        "net_cash_flow": round(payments_received - total_expenses, 2),
    }


@router.get("/due-aging")
async def due_aging(
    as_of: Optional[date] = Query(default=None),
    current_user: User = Depends(require_permission("reports", "view")),
    db: Session = Depends(get_db),
):
    target = as_of or date.today()

    due_invoices = (
        db.query(Invoice, Customer.name, Customer.area)
        .join(Customer, Invoice.customer_id == Customer.id)
        .filter(Invoice.status.in_(["unpaid", "overdue", "partial"]))
        .all()
    )

    buckets: dict = {
        "0_30": {"count": 0, "amount": 0.0, "invoices": []},
        "31_60": {"count": 0, "amount": 0.0, "invoices": []},
        "61_90": {"count": 0, "amount": 0.0, "invoices": []},
        "over_90": {"count": 0, "amount": 0.0, "invoices": []},
    }

    for inv, cust_name, cust_area in due_invoices:
        days_overdue = (target - inv.due_date).days
        remaining = round(inv.final_amount - (inv.paid_amount or 0.0), 2)
        entry = {
            "id": inv.id,
            "invoice_number": inv.invoice_number,
            "customer_id": inv.customer_id,
            "customer_name": cust_name,
            "area": cust_area,
            "final_amount": inv.final_amount,
            "remaining": remaining,
            "due_date": inv.due_date.isoformat(),
            "days_overdue": max(0, days_overdue),
            "status": inv.status,
        }

        if days_overdue <= 30:
            bkey = "0_30"
        elif days_overdue <= 60:
            bkey = "31_60"
        elif days_overdue <= 90:
            bkey = "61_90"
        else:
            bkey = "over_90"

        buckets[bkey]["count"] += 1
        buckets[bkey]["amount"] = round(buckets[bkey]["amount"] + remaining, 2)
        buckets[bkey]["invoices"].append(entry)

    return {
        "as_of": target.isoformat(),
        "buckets": buckets,
        "total_due": round(sum(b["amount"] for b in buckets.values()), 2),
        "total_count": sum(b["count"] for b in buckets.values()),
    }


@router.get("/area-collection")
async def area_collection(
    month_year: Optional[str] = Query(default=None),
    current_user: User = Depends(require_permission("reports", "view")),
    db: Session = Depends(get_db),
):
    if not month_year:
        today = date.today()
        month_year = f"{today.year}-{str(today.month).zfill(2)}"

    rows = (
        db.query(Invoice, Customer.area)
        .join(Customer, Invoice.customer_id == Customer.id)
        .filter(Invoice.month_year == month_year)
        .all()
    )

    area_map: dict = {}
    for inv, area in rows:
        key = area or "Unknown"
        if key not in area_map:
            area_map[key] = {
                "area": key, "total": 0, "collected": 0, "partial": 0, "due": 0,
                "collected_amount": 0.0, "due_amount": 0.0,
            }
        area_map[key]["total"] += 1
        if inv.status == "paid":
            area_map[key]["collected"] += 1
            area_map[key]["collected_amount"] = round(
                area_map[key]["collected_amount"] + (inv.paid_amount or inv.final_amount), 2
            )
        elif inv.status == "partial":
            area_map[key]["partial"] += 1
            paid = inv.paid_amount or 0
            area_map[key]["collected_amount"] = round(area_map[key]["collected_amount"] + paid, 2)
            area_map[key]["due_amount"] = round(area_map[key]["due_amount"] + inv.final_amount - paid, 2)
        elif inv.status != "cancelled":
            paid = inv.paid_amount or 0
            area_map[key]["due"] += 1
            area_map[key]["collected_amount"] = round(area_map[key]["collected_amount"] + paid, 2)
            area_map[key]["due_amount"] = round(area_map[key]["due_amount"] + inv.final_amount - paid, 2)

    return {
        "month_year": month_year,
        "areas": sorted(area_map.values(), key=lambda x: x["total"], reverse=True),
    }


@router.get("/collector-performance")
async def collector_performance(
    from_date: Optional[date] = Query(default=None),
    to_date: Optional[date] = Query(default=None),
    current_user: User = Depends(require_permission("reports", "view")),
    db: Session = Depends(get_db),
):
    today = date.today()
    start = from_date or date(today.year, today.month, 1)
    end = to_date or today

    assignments = db.query(CollectionAssignment).filter(
        CollectionAssignment.assigned_date >= start,
        CollectionAssignment.assigned_date <= end,
    ).all()

    perf_map: dict = {}
    for a in assignments:
        key = a.collector_id
        if key not in perf_map:
            perf_map[key] = {
                "collector_id": a.collector_id,
                "collector_name": a.collector_name or f"Collector #{a.collector_id}",
                "assigned": 0, "collected": 0, "failed": 0, "pending": 0, "visited": 0,
                "total_amount": 0.0,
            }
        perf_map[key]["assigned"] += 1
        if a.status == "collected":
            perf_map[key]["collected"] += 1
            perf_map[key]["total_amount"] = round(perf_map[key]["total_amount"] + (a.collected_amount or 0), 2)
        elif a.status == "failed":
            perf_map[key]["failed"] += 1
        elif a.status == "visited":
            perf_map[key]["visited"] += 1
        else:
            perf_map[key]["pending"] += 1

    for p in perf_map.values():
        p["success_rate"] = round(p["collected"] / p["assigned"] * 100, 1) if p["assigned"] > 0 else 0.0

    return {
        "from_date": start.isoformat(),
        "to_date": end.isoformat(),
        "collectors": sorted(perf_map.values(), key=lambda x: x["total_amount"], reverse=True),
    }


@router.get("/package-summary")
async def package_summary(
    month_year: Optional[str] = Query(default=None),
    current_user: User = Depends(require_permission("reports", "view")),
    db: Session = Depends(get_db),
):
    from models.package import Package
    today = date.today()
    if not month_year:
        month_year = f"{today.year}-{str(today.month).zfill(2)}"

    packages = db.query(Package).all()
    result = []

    for pkg in packages:
        customers_on_pkg = db.query(Customer).filter(
            Customer.package_id == pkg.id,
            Customer.status == "active",
        ).all()

        invoices = db.query(Invoice).filter(
            Invoice.month_year == month_year,
            Invoice.customer_id.in_([c.id for c in customers_on_pkg]),
        ).all()

        total_invoiced = sum(i.final_amount for i in invoices)
        total_collected = sum(i.paid_amount or 0 for i in invoices)

        result.append({
            "package_id": pkg.id,
            "package_name": pkg.name,
            "speed": pkg.speed,
            "customer_count": len(customers_on_pkg),
            "monthly_fee": pkg.monthly_fee,
            "total_monthly_fees": round(pkg.monthly_fee * len(customers_on_pkg), 2),
            "invoices_count": len(invoices),
            "total_invoiced": round(total_invoiced, 2),
            "total_collected": round(total_collected, 2),
            "total_due": round(total_invoiced - total_collected, 2),
            "collection_rate": round(total_collected / total_invoiced * 100, 1) if total_invoiced > 0 else 0.0,
        })

    return {
        "month_year": month_year,
        "packages": sorted(result, key=lambda x: x["customer_count"], reverse=True),
    }


@router.get("/daily-closing")
async def daily_closing(
    date_param: Optional[date] = Query(default=None, alias="date"),
    current_user: User = Depends(require_permission("reports", "view")),
    db: Session = Depends(get_db),
):
    target_date = date_param or date.today()

    payments = db.query(Payment).filter(Payment.payment_date == target_date).all()
    payment_count = len(payments)

    from models.finance import Expense, FundAccount, Income
    expenses = db.query(Expense).filter(
        Expense.expense_date == target_date,
        Expense.status == "approved",
    ).all()
    total_out = sum(e.amount for e in expenses)

    def moved(model, column, *when):
        return db.query(func.sum(model.amount)).filter(model.fund_account_id.isnot(None), column, *when).scalar() or 0.0

    # balances are "as of now": take back what happened after the chosen day
    balance_now = db.query(func.sum(FundAccount.balance)).scalar() or 0.0
    closing = (balance_now
               - moved(Income, Income.income_date > target_date)
               + moved(Expense, Expense.expense_date > target_date, Expense.status == "approved"))
    received = db.query(func.sum(Income.amount)).filter(Income.income_date == target_date).scalar() or 0.0

    return {
        "date": target_date.isoformat(),
        "opening_balance": round(closing - received + total_out, 2),
        "cash_in": round(received, 2),
        "cash_out": round(total_out, 2),
        "closing_balance": round(closing, 2),
        "payment_count": payment_count,
        "expense_count": len(expenses),
        "net_change": round(received - total_out, 2),
    }


@router.get("/reconciliation")
async def reconciliation(
    from_date: Optional[date] = Query(default=None),
    to_date: Optional[date] = Query(default=None),
    current_user: User = Depends(require_permission("reports", "view")),
    db: Session = Depends(get_db),
):
    today = date.today()
    start = from_date or date(today.year, today.month, 1)
    end = to_date or today

    invoices = db.query(Invoice).filter(
        Invoice.issue_date >= start,
        Invoice.issue_date <= end,
    ).all()

    payments = db.query(Payment).filter(
        Payment.payment_date >= start,
        Payment.payment_date <= end,
    ).all()

    total_invoiced = sum(i.final_amount for i in invoices)
    total_collected = sum(p.amount for p in payments)
    variance = total_invoiced - total_collected

    return {
        "from_date": start.isoformat(),
        "to_date": end.isoformat(),
        "invoices_issued": len(invoices),
        "total_invoiced": round(total_invoiced, 2),
        "payments_received": len(payments),
        "total_collected": round(total_collected, 2),
        "variance": round(variance, 2),
        "collection_rate": round(total_collected / total_invoiced * 100, 1) if total_invoiced > 0 else 0.0,
    }
