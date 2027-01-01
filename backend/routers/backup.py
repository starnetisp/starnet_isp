from fastapi import APIRouter, Depends, HTTPException, Body
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from datetime import datetime
from typing import Any, Dict

from database import get_db
from models.user import User
from models.customer import Customer
from models.package import Package
from models.invoice import Invoice
from models.payment import Payment
from models.partner import Partner
from models.finance import Income, Expense, FundAccount
from models.role import Role, Permission
from models.activity_log import ActivityLog
from dependencies import require_permission

router = APIRouter(prefix="/backup", tags=["Backup"])


def _serialize(obj) -> dict:
    result = {}
    for col in obj.__table__.columns:
        val = getattr(obj, col.name)
        if hasattr(val, "isoformat"):
            val = val.isoformat()
        result[col.name] = val
    return result


@router.get("/export")
def export_backup(
    current_user: User = Depends(require_permission("backup", "create")),
    db: Session = Depends(get_db),
):
    """Export full database as structured JSON backup."""
    if current_user.role not in ("super_admin", "admin"):
        raise HTTPException(403, "Only admins can perform backups")

    backup = {
        "meta": {
            "app": "StarNet Business OS",
            "version": "2.0.0",
            "exported_at": datetime.utcnow().isoformat(),
            "exported_by": current_user.name,
        },
        "customers": [_serialize(r) for r in db.query(Customer).all()],
        "packages": [_serialize(r) for r in db.query(Package).all()],
        "invoices": [_serialize(r) for r in db.query(Invoice).all()],
        "payments": [_serialize(r) for r in db.query(Payment).all()],
        "partners": [_serialize(r) for r in db.query(Partner).all()],
        "incomes": [_serialize(r) for r in db.query(Income).all()],
        "expenses": [_serialize(r) for r in db.query(Expense).all()],
        "fund_accounts": [_serialize(r) for r in db.query(FundAccount).all()],
        "roles": [_serialize(r) for r in db.query(Role).all()],
        "permissions": [_serialize(r) for r in db.query(Permission).all()],
        "activity_logs": [_serialize(r) for r in db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(1000).all()],
    }

    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="BACKUP", entity="System",
        description=f"Database backup exported by {current_user.name}",
    ))
    db.commit()

    return JSONResponse(
        content=backup,
        headers={
            "Content-Disposition": f'attachment; filename="starnet-backup-{datetime.utcnow().strftime("%Y%m%d-%H%M%S")}.json"',
        },
    )


@router.post("/restore", response_model=dict)
def restore_backup(
    payload: Dict[str, Any] = Body(...),
    current_user: User = Depends(require_permission("backup", "create")),
    db: Session = Depends(get_db),
):
    """
    Restore business data from a JSON backup file.

    SAFE RESTORE POLICY (live-system safe):
    - Restores: packages, customers, invoices with their payments, partners, fund_accounts, incomes, expenses
    - Skips: users, roles, permissions (auth layer — never overwrite)
    - Invoices are matched by invoice number; an existing invoice and its payments are left untouched
    - Existing records (matched by name / number) are SKIPPED — no data is overwritten
    - Only super_admin may perform restore
    """
    if current_user.role != "super_admin":
        raise HTTPException(403, "Only super_admin can perform a restore")

    meta = payload.get("meta", {})
    if meta.get("app") != "StarNet Business OS":
        raise HTTPException(400, "Invalid backup file — not a StarNet Business OS backup")

    stats = {
        "packages_restored": 0,
        "customers_restored": 0,
        "invoices_restored": 0,
        "payments_restored": 0,
        "partners_restored": 0,
        "fund_accounts_restored": 0,
        "incomes_restored": 0,
        "expenses_restored": 0,
        "skipped": 0,
        "errors": [],
    }

    def _safe_date(val):
        if not val:
            return None
        try:
            from datetime import date
            if isinstance(val, str):
                return date.fromisoformat(val[:10])
            return val
        except Exception:
            return None

    def _safe_dt(val):
        if not val:
            return None
        try:
            if isinstance(val, str):
                return datetime.fromisoformat(val.replace("Z", "+00:00"))
            return val
        except Exception:
            return None

    # 1. Packages — restore missing ones only (new ids are mapped, so id sequences stay correct)
    package_ids: Dict[Any, int] = {}
    for row in payload.get("packages", []):
        try:
            pkg = db.query(Package).filter_by(name=row["name"]).first()
            if pkg:
                stats["skipped"] += 1
            else:
                pkg = Package(
                    name=row["name"],
                    speed=row.get("speed", ""),
                    monthly_fee=float(row.get("monthly_fee", 0)),
                    description=row.get("description"),
                    is_active=row.get("is_active", True),
                )
                db.add(pkg)
                db.flush()
                stats["packages_restored"] += 1
            package_ids[row.get("id")] = pkg.id
        except Exception as e:
            stats["errors"].append(f"package {row.get('id')}: {e}")
    db.flush()

    # 2. Customers — restore missing ones (match by customer_id string)
    for row in payload.get("customers", []):
        try:
            exists = db.query(Customer).filter_by(customer_id=row.get("customer_id")).first()
            if exists:
                stats["skipped"] += 1
                continue
            c = Customer(
                customer_id=row["customer_id"],
                name=row["name"],
                phone=row.get("phone", ""),
                email=row.get("email"),
                address=row.get("address", ""),
                area=row.get("area"),
                package_id=package_ids.get(row.get("package_id")),
                connection_type=row.get("connection_type", "Fiber"),
                monthly_fee=float(row.get("monthly_fee", 0)),
                default_discount=float(row.get("default_discount") or 0),
                credit_balance=float(row.get("credit_balance") or 0),
                status=row.get("status", "active"),
                joined_date=_safe_date(row.get("joined_date")),
                notes=row.get("notes"),
            )
            db.add(c)
            stats["customers_restored"] += 1
        except Exception as e:
            stats["errors"].append(f"customer {row.get('customer_id')}: {e}")
    db.flush()

    # 2b. Invoices and their payments — needed to rebuild dues after data loss
    customer_ids: Dict[Any, int] = {}
    for row in payload.get("customers", []):
        found = db.query(Customer.id).filter_by(customer_id=row.get("customer_id")).first()
        if found:
            customer_ids[row.get("id")] = found[0]

    new_invoices: Dict[Any, Invoice] = {}
    for row in payload.get("invoices", []):
        try:
            if db.query(Invoice.id).filter_by(invoice_number=row.get("invoice_number")).first():
                stats["skipped"] += 1
                continue
            owner = customer_ids.get(row.get("customer_id"))
            if not owner:
                stats["errors"].append(f"invoice {row.get('invoice_number')}: customer not in backup")
                continue
            invoice = Invoice(
                invoice_number=row["invoice_number"],
                customer_id=owner,
                amount=float(row.get("amount") or 0),
                discount=float(row.get("discount") or 0),
                late_fee=float(row.get("late_fee") or 0),
                final_amount=float(row.get("final_amount") or 0),
                paid_amount=float(row.get("paid_amount") or 0),
                issue_date=_safe_date(row.get("issue_date")),
                due_date=_safe_date(row.get("due_date")),
                paid_date=_safe_date(row.get("paid_date")),
                month_year=row.get("month_year"),
                status=row.get("status", "unpaid"),
                notes=row.get("notes"),
            )
            db.add(invoice)
            db.flush()
            new_invoices[row.get("id")] = invoice
            stats["invoices_restored"] += 1
        except Exception as e:
            stats["errors"].append(f"invoice {row.get('invoice_number')}: {e}")

    # payments only for invoices just recreated, so a second restore can never count money twice
    for row in payload.get("payments", []):
        invoice = new_invoices.get(row.get("invoice_id"))
        if not invoice:
            continue
        try:
            db.add(Payment(
                invoice_id=invoice.id,
                customer_id=invoice.customer_id,
                amount=float(row.get("amount") or 0),
                payment_date=_safe_date(row.get("payment_date")) or datetime.utcnow().date(),
                payment_method=row.get("payment_method", "cash"),
                transaction_id=row.get("transaction_id"),
                received_by=row.get("received_by"),
                notes=row.get("notes"),
            ))
            stats["payments_restored"] += 1
        except Exception as e:
            stats["errors"].append(f"payment {row.get('id')}: {e}")
    db.flush()

    # 3. Partners — restore missing ones (match by name)
    for row in payload.get("partners", []):
        try:
            exists = db.query(Partner).filter_by(name=row.get("name")).first()
            if exists:
                stats["skipped"] += 1
                continue
            p = Partner(
                name=row["name"],
                phone=row.get("phone"),
                email=row.get("email"),
                address=row.get("address"),
                nid=row.get("nid"),
                ownership_pct=float(row.get("ownership_pct", 0)),
                investment_amount=float(row.get("investment_amount", 0)),
                status=row.get("status", "active"),
                notes=row.get("notes"),
            )
            db.add(p)
            stats["partners_restored"] += 1
        except Exception as e:
            stats["errors"].append(f"partner {row.get('name')}: {e}")
    db.flush()

    # 4. Fund accounts — restore missing ones (match by name)
    for row in payload.get("fund_accounts", []):
        try:
            exists = db.query(FundAccount).filter_by(name=row.get("name")).first()
            if exists:
                stats["skipped"] += 1
                continue
            fa = FundAccount(
                name=row["name"],
                account_type=row.get("account_type", "cash"),
                bank_name=row.get("bank_name"),
                account_number=row.get("account_number"),
                balance=float(row.get("balance", 0)),
                is_active=row.get("is_active", True),
                notes=row.get("notes"),
            )
            db.add(fa)
            stats["fund_accounts_restored"] += 1
        except Exception as e:
            stats["errors"].append(f"fund_account {row.get('name')}: {e}")
    db.flush()

    db.autoflush = False

    # 5. Incomes — restore by reference
    for row in payload.get("incomes", []):
        try:
            # no reference: the same date, amount, category and note is the same entry
            same = {"reference": row["reference"]} if row.get("reference") else {
                "income_date": _safe_date(row.get("income_date")), "amount": float(row.get("amount", 0)),
                "category": row.get("category", "other"), "description": row.get("description"),
            }
            if db.query(Income.id).filter_by(**same).first():
                stats["skipped"] += 1
                continue
            inc = Income(
                category=row.get("category", "other"),
                amount=float(row.get("amount", 0)),
                description=row.get("description"),
                income_date=_safe_date(row.get("income_date")) or datetime.utcnow().date(),
                reference=row.get("reference"),
                status=row.get("status", "approved"),
            )
            db.add(inc)
            stats["incomes_restored"] += 1
        except Exception as e:
            stats["errors"].append(f"income {row.get('id')}: {e}")
    db.flush()

    # 6. Expenses — restore by receipt_number or reference
    for row in payload.get("expenses", []):
        try:
            ref = row.get("receipt_number") or row.get("reference")
            if ref:
                exists = db.query(Expense.id).filter((Expense.receipt_number == ref) | (Expense.reference == ref)).first()
            else:
                exists = db.query(Expense.id).filter_by(
                    expense_date=_safe_date(row.get("expense_date")), amount=float(row.get("amount", 0)),
                    category=row.get("category", "other"), description=row.get("description"),
                ).first()
            if exists:
                stats["skipped"] += 1
                continue
            exp = Expense(
                category=row.get("category", "other"),
                amount=float(row.get("amount", 0)),
                description=row.get("description"),
                expense_date=_safe_date(row.get("expense_date")) or datetime.utcnow().date(),
                reference=row.get("reference"),
                receipt_number=row.get("receipt_number"),
                status=row.get("status", "pending"),
            )
            db.add(exp)
            stats["expenses_restored"] += 1
        except Exception as e:
            stats["errors"].append(f"expense {row.get('id')}: {e}")

    db.commit()

    total_restored = sum([
        stats["packages_restored"], stats["customers_restored"],
        stats["partners_restored"], stats["fund_accounts_restored"],
        stats["incomes_restored"], stats["expenses_restored"],
        stats["invoices_restored"], stats["payments_restored"],
    ])

    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="RESTORE", entity="System",
        description=(
            f"Backup restore by {current_user.name}: "
            f"{total_restored} records imported, {stats['skipped']} skipped. "
            f"Source: {meta.get('exported_at', 'unknown')}"
        ),
    ))
    db.commit()

    return {
        "success": True,
        "total_restored": total_restored,
        "stats": stats,
        "source_backup": {
            "exported_at": meta.get("exported_at"),
            "exported_by": meta.get("exported_by"),
        },
        "note": "Users and roles are never restored; existing records are never overwritten.",
    }


@router.get("/logs", response_model=dict)
def backup_logs(
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(require_permission("backup", "view")),
    db: Session = Depends(get_db),
):
    """Return history of backup and restore events."""
    q = db.query(ActivityLog).filter(
        ActivityLog.action.in_(["BACKUP", "RESTORE"])
    )
    total = q.count()
    logs = q.order_by(ActivityLog.created_at.desc()).offset(skip).limit(limit).all()
    return {
        "total": total,
        "items": [
            {
                "id": l.id,
                "action": l.action,
                "description": l.description,
                "user_name": l.user_name,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ],
    }
