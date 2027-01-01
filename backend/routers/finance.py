from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from datetime import date

from database import get_db
from models.finance import FundAccount, Income, Expense, FundTransaction
from models.activity_log import ActivityLog
from models.customer import Customer
from models.user import User
from schemas.finance import (
    FundAccountCreate, FundAccountUpdate, FundAccountResponse,
    IncomeCreate, IncomeUpdate, IncomeResponse,
    ExpenseCreate, ExpenseUpdate, ExpenseResponse,
    FundTransactionResponse, FinanceSummary,
)
from dependencies import require_permission

router = APIRouter(prefix="/finance", tags=["Finance"])


# ── Fund Accounts ─────────────────────────────────────────────────────────────

@router.get("/accounts", response_model=list)
def list_accounts(
    current_user: User = Depends(require_permission("finance", "view")),
    db: Session = Depends(get_db),
):
    accounts = db.query(FundAccount).order_by(FundAccount.name).all()
    return [FundAccountResponse.model_validate(a) for a in accounts]


@router.post("/accounts", response_model=FundAccountResponse, status_code=201)
def create_account(
    data: FundAccountCreate,
    current_user: User = Depends(require_permission("finance", "create")),
    db: Session = Depends(get_db),
):
    account = FundAccount(**data.model_dump())
    db.add(account)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="CREATE", entity="FundAccount",
        description=f"Created fund account '{data.name}'",
    ))
    db.commit()
    db.refresh(account)
    return FundAccountResponse.model_validate(account)


@router.put("/accounts/{account_id}", response_model=FundAccountResponse)
def update_account(
    account_id: int,
    data: FundAccountUpdate,
    current_user: User = Depends(require_permission("finance", "update")),
    db: Session = Depends(get_db),
):
    account = db.query(FundAccount).filter(FundAccount.id == account_id).first()
    if not account:
        raise HTTPException(404, "Account not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(account, field, value)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="UPDATE", entity="FundAccount", entity_id=account_id,
        description=f"Updated fund account '{account.name}'",
    ))
    db.commit()
    db.refresh(account)
    return FundAccountResponse.model_validate(account)


@router.delete("/accounts/{account_id}", status_code=204)
def delete_account(
    account_id: int,
    current_user: User = Depends(require_permission("finance", "delete")),
    db: Session = Depends(get_db),
):
    account = db.query(FundAccount).filter(FundAccount.id == account_id).first()
    if not account:
        raise HTTPException(404, "Account not found")
    if account.balance != 0:
        raise HTTPException(400, "Cannot delete account with non-zero balance")
    db.delete(account)
    db.commit()


def _system_entry(income: Income) -> bool:
    """Written by a payment: it is undone from the Payments page, together with the invoice."""
    return income.category == "subscription" and (income.description or "").startswith(("Invoice ", "Collected: "))


def _move_money(db: Session, account_id, amount: float, note: str, income: Income, user: User):
    """Adjust a fund balance and write the matching ledger line."""
    account = db.query(FundAccount).filter(FundAccount.id == account_id).with_for_update().first() if account_id else None
    if not account or not amount:
        return
    account.balance = round((account.balance or 0.0) + amount, 2)
    db.add(FundTransaction(
        account_id=account.id, transaction_type="credit" if amount > 0 else "debit", amount=abs(amount),
        balance_after=account.balance, description=note, reference_type="income", reference_id=income.id,
        transaction_date=date.today(), created_by=user.id, created_by_name=user.name,
    ))


# ── Income ────────────────────────────────────────────────────────────────────

@router.get("/income", response_model=dict)
def list_income(
    skip: int = 0,
    limit: int = 50,
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    current_user: User = Depends(require_permission("finance", "view")),
    db: Session = Depends(get_db),
):
    q = db.query(Income)
    if category:
        q = q.filter(Income.category == category)
    if status:
        q = q.filter(Income.status == status)
    if from_date:
        q = q.filter(Income.income_date >= from_date)
    if to_date:
        q = q.filter(Income.income_date <= to_date)
    total = q.count()
    items = q.order_by(Income.income_date.desc()).offset(skip).limit(limit).all()
    return {"total": total, "items": [IncomeResponse.model_validate(i) for i in items]}


@router.post("/income", response_model=IncomeResponse, status_code=201)
def create_income(
    data: IncomeCreate,
    current_user: User = Depends(require_permission("finance", "create")),
    db: Session = Depends(get_db),
):
    income = Income(
        **data.model_dump(),
        created_by=current_user.id,
        created_by_name=current_user.name,
        status="pending",
    )
    db.add(income)
    db.flush()
    # Update fund account balance if specified
    if data.fund_account_id:
        account = db.query(FundAccount).filter(FundAccount.id == data.fund_account_id).first()
        if account:
            account.balance += data.amount
            db.add(FundTransaction(
                account_id=account.id,
                transaction_type="credit",
                amount=data.amount,
                balance_after=account.balance,
                description=data.description or data.category,
                reference_type="income",
                reference_id=income.id,
                transaction_date=data.income_date,
                created_by=current_user.id,
                created_by_name=current_user.name,
            ))
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="CREATE", entity="Income", entity_id=income.id,
        description=f"Income recorded: {data.category} ৳{data.amount:,.2f}",
    ))
    db.commit()
    db.refresh(income)
    return IncomeResponse.model_validate(income)


@router.put("/income/{income_id}", response_model=IncomeResponse)
def update_income(
    income_id: int,
    data: IncomeUpdate,
    current_user: User = Depends(require_permission("finance", "update")),
    db: Session = Depends(get_db),
):
    income = db.query(Income).filter(Income.id == income_id).first()
    if not income:
        raise HTTPException(404, "Income record not found")
    changes = data.model_dump(exclude_none=True)
    if changes.pop("status", income.status) != income.status:
        raise HTTPException(400, "Use Approve to change the status")
    money = {"amount", "fund_account_id"} & changes.keys()
    if money:
        if _system_entry(income) or income.category == "advance_payment":
            raise HTTPException(400, "This entry was made by a payment and its amount cannot be edited")
        _move_money(db, income.fund_account_id, -income.amount, f"Correction of income #{income.id}", income, current_user)
    for field, value in changes.items():
        setattr(income, field, value)
    if money:
        _move_money(db, income.fund_account_id, income.amount, f"Correction of income #{income.id}", income, current_user)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="UPDATE", entity="Income", entity_id=income_id,
        description=f"Updated income record #{income_id}",
    ))
    db.commit()
    db.refresh(income)
    return IncomeResponse.model_validate(income)


@router.post("/income/{income_id}/approve", response_model=IncomeResponse)
def approve_income(
    income_id: int,
    current_user: User = Depends(require_permission("finance", "approve")),
    db: Session = Depends(get_db),
):
    income = db.query(Income).filter(Income.id == income_id).first()
    if not income:
        raise HTTPException(404, "Income record not found")
    if income.status == "approved":
        raise HTTPException(400, "Income already approved")
    income.status = "approved"
    income.approved_by = current_user.id
    income.approved_by_name = current_user.name
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="APPROVE", entity="Income", entity_id=income_id,
        description=f"Approved income record #{income_id}",
    ))
    db.commit()
    db.refresh(income)
    return IncomeResponse.model_validate(income)


@router.delete("/income/{income_id}", status_code=204)
def delete_income(
    income_id: int,
    current_user: User = Depends(require_permission("finance", "delete")),
    db: Session = Depends(get_db),
):
    income = db.query(Income).filter(Income.id == income_id).first()
    if not income:
        raise HTTPException(404, "Income record not found")
    if _system_entry(income):
        raise HTTPException(400, "This money came from an invoice payment. Reverse it on the Payments page.")
    if income.category == "advance_payment" and (income.description or "").startswith("Advance payment for "):
        name = income.description[len("Advance payment for "):]
        owners = db.query(Customer).filter(Customer.name == name).with_for_update().all()
        if len(owners) != 1 or (owners[0].credit_balance or 0) < income.amount:
            raise HTTPException(400, "This advance is already used, or the customer cannot be identified")
        owners[0].credit_balance = round(owners[0].credit_balance - income.amount, 2)
    _move_money(db, income.fund_account_id, -income.amount, f"Income #{income.id} deleted", income, current_user)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="DELETE", entity="Income", entity_id=income.id,
        description=f"Deleted income: {income.category} ৳{income.amount:,.2f}",
    ))
    db.delete(income)
    db.commit()


# ── Expenses ──────────────────────────────────────────────────────────────────

@router.get("/expenses", response_model=dict)
def list_expenses(
    skip: int = 0,
    limit: int = 50,
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    current_user: User = Depends(require_permission("finance", "view")),
    db: Session = Depends(get_db),
):
    q = db.query(Expense)
    if category:
        q = q.filter(Expense.category == category)
    if status:
        q = q.filter(Expense.status == status)
    if from_date:
        q = q.filter(Expense.expense_date >= from_date)
    if to_date:
        q = q.filter(Expense.expense_date <= to_date)
    total = q.count()
    items = q.order_by(Expense.expense_date.desc()).offset(skip).limit(limit).all()
    return {"total": total, "items": [ExpenseResponse.model_validate(e) for e in items]}


@router.post("/expenses", response_model=ExpenseResponse, status_code=201)
def create_expense(
    data: ExpenseCreate,
    current_user: User = Depends(require_permission("finance", "create")),
    db: Session = Depends(get_db),
):
    expense = Expense(
        **data.model_dump(),
        created_by=current_user.id,
        created_by_name=current_user.name,
        status="pending",
    )
    db.add(expense)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="CREATE", entity="Expense",
        description=f"Expense recorded: {data.category} ৳{data.amount:,.2f}",
    ))
    db.commit()
    db.refresh(expense)
    return ExpenseResponse.model_validate(expense)


@router.put("/expenses/{expense_id}", response_model=ExpenseResponse)
def update_expense(
    expense_id: int,
    data: ExpenseUpdate,
    current_user: User = Depends(require_permission("finance", "update")),
    db: Session = Depends(get_db),
):
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(404, "Expense record not found")
    if expense.status == "approved":
        raise HTTPException(400, "Approved expense records cannot be modified")
    if data.status == "approved":
        raise HTTPException(400, "Use Approve to approve an expense")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(expense, field, value)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="UPDATE", entity="Expense", entity_id=expense_id,
        description=f"Updated expense record #{expense_id}",
    ))
    db.commit()
    db.refresh(expense)
    return ExpenseResponse.model_validate(expense)


@router.post("/expenses/{expense_id}/approve", response_model=ExpenseResponse)
def approve_expense(
    expense_id: int,
    current_user: User = Depends(require_permission("finance", "approve")),
    db: Session = Depends(get_db),
):
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(404, "Expense record not found")
    if expense.status == "approved":
        raise HTTPException(400, "Expense already approved")
    expense.status = "approved"
    expense.approved_by = current_user.id
    expense.approved_by_name = current_user.name
    # Deduct from fund account
    if expense.fund_account_id:
        account = db.query(FundAccount).filter(FundAccount.id == expense.fund_account_id).first()
        if account:
            if account.balance < expense.amount:
                raise HTTPException(400, f"Insufficient balance. Available: ৳{account.balance:,.2f}")
            account.balance -= expense.amount
            db.add(FundTransaction(
                account_id=account.id,
                transaction_type="debit",
                amount=expense.amount,
                balance_after=account.balance,
                description=expense.description or expense.category,
                reference_type="expense",
                reference_id=expense.id,
                transaction_date=expense.expense_date,
                created_by=current_user.id,
                created_by_name=current_user.name,
            ))
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="APPROVE", entity="Expense", entity_id=expense_id,
        description=f"Approved expense #{expense_id} ৳{expense.amount:,.2f}",
    ))
    db.commit()
    db.refresh(expense)
    return ExpenseResponse.model_validate(expense)


@router.delete("/expenses/{expense_id}", status_code=204)
def delete_expense(
    expense_id: int,
    current_user: User = Depends(require_permission("finance", "delete")),
    db: Session = Depends(get_db),
):
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(404, "Expense record not found")
    if expense.status == "approved":
        raise HTTPException(400, "Cannot delete an approved expense")
    db.delete(expense)
    db.commit()


# ── Fund Transactions ─────────────────────────────────────────────────────────

@router.get("/transactions", response_model=dict)
def list_transactions(
    account_id: Optional[int] = Query(None),
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(require_permission("finance", "view")),
    db: Session = Depends(get_db),
):
    q = db.query(FundTransaction)
    if account_id:
        q = q.filter(FundTransaction.account_id == account_id)
    total = q.count()
    items = q.order_by(FundTransaction.transaction_date.desc()).offset(skip).limit(limit).all()
    return {"total": total, "items": [FundTransactionResponse.model_validate(t) for t in items]}


# ── Summary ───────────────────────────────────────────────────────────────────

@router.get("/summary", response_model=FinanceSummary)
def get_summary(
    current_user: User = Depends(require_permission("finance", "view")),
    db: Session = Depends(get_db),
):
    total_income = db.query(func.sum(Income.amount)).filter(Income.status == "approved").scalar() or 0.0
    sub_revenue = db.query(func.sum(Income.amount)).filter(
        Income.status == "approved", Income.category == "subscription"
    ).scalar() or 0.0
    total_expense = db.query(func.sum(Expense.amount)).filter(Expense.status == "approved").scalar() or 0.0
    pending_expense = db.query(func.sum(Expense.amount)).filter(Expense.status == "pending").scalar() or 0.0

    accounts = db.query(FundAccount).filter(FundAccount.is_active == True).all()

    return FinanceSummary(
        total_income=total_income,
        total_expense=total_expense,
        net_profit=total_income - total_expense,
        subscription_revenue=sub_revenue,
        pending_expenses=pending_expense,
        approved_expenses=total_expense,
        fund_account_balances=[FundAccountResponse.model_validate(a) for a in accounts],
    )
