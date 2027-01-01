from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List
from datetime import date, datetime


class FundAccountCreate(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    name: str
    account_type: str = "cash"
    bank_name: Optional[str] = None
    account_number: Optional[str] = None
    balance: float = 0.0
    notes: Optional[str] = None


class FundAccountUpdate(BaseModel):
    name: Optional[str] = None
    account_type: Optional[str] = None
    bank_name: Optional[str] = None
    account_number: Optional[str] = None
    is_active: Optional[bool] = None
    notes: Optional[str] = None


class FundAccountResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    account_type: str
    bank_name: Optional[str] = None
    account_number: Optional[str] = None
    balance: float
    is_active: bool
    notes: Optional[str] = None
    created_at: datetime


class IncomeCreate(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    category: str
    amount: float = Field(gt=0)
    description: Optional[str] = None
    income_date: date
    fund_account_id: Optional[int] = None
    reference: Optional[str] = None


class IncomeUpdate(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    category: Optional[str] = None
    amount: Optional[float] = Field(None, gt=0)
    description: Optional[str] = None
    income_date: Optional[date] = None
    fund_account_id: Optional[int] = None
    reference: Optional[str] = None
    status: Optional[str] = None


class IncomeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    category: str
    amount: float
    description: Optional[str] = None
    income_date: date
    fund_account_id: Optional[int] = None
    reference: Optional[str] = None
    status: str
    approved_by_name: Optional[str] = None
    created_by_name: Optional[str] = None
    created_at: datetime


class ExpenseCreate(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    category: str
    amount: float = Field(gt=0)
    description: Optional[str] = None
    expense_date: date
    fund_account_id: Optional[int] = None
    reference: Optional[str] = None
    receipt_number: Optional[str] = None


class ExpenseUpdate(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    category: Optional[str] = None
    amount: Optional[float] = Field(None, gt=0)
    description: Optional[str] = None
    expense_date: Optional[date] = None
    fund_account_id: Optional[int] = None
    reference: Optional[str] = None
    receipt_number: Optional[str] = None
    status: Optional[str] = None


class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    category: str
    amount: float
    description: Optional[str] = None
    expense_date: date
    fund_account_id: Optional[int] = None
    reference: Optional[str] = None
    receipt_number: Optional[str] = None
    status: str
    approved_by_name: Optional[str] = None
    created_by_name: Optional[str] = None
    created_at: datetime


class FundTransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    account_id: int
    transaction_type: str
    amount: float
    balance_after: float
    description: Optional[str] = None
    reference_type: Optional[str] = None
    reference_id: Optional[int] = None
    transaction_date: date
    created_by_name: Optional[str] = None
    created_at: datetime


class FinanceSummary(BaseModel):
    total_income: float
    total_expense: float
    net_profit: float
    subscription_revenue: float
    pending_expenses: float
    approved_expenses: float
    fund_account_balances: List[FundAccountResponse]
