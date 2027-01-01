from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, datetime


class PackageBasic(BaseModel):
    id: int
    name: str
    speed: str
    monthly_fee: float

    model_config = {"from_attributes": True}


class CustomerBase(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    address: str
    area: Optional[str] = None
    package_id: Optional[int] = None
    connection_type: str = "Fiber"
    monthly_fee: float
    default_discount: float = 0.0
    status: str = "active"
    joined_date: Optional[date] = None
    notes: Optional[str] = None


class CustomerCreate(CustomerBase):
    monthly_fee: float = Field(ge=0)
    default_discount: float = Field(0.0, ge=0)


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    area: Optional[str] = None
    package_id: Optional[int] = None
    connection_type: Optional[str] = None
    monthly_fee: Optional[float] = Field(None, ge=0)
    default_discount: Optional[float] = Field(None, ge=0)
    status: Optional[str] = None
    joined_date: Optional[date] = None
    notes: Optional[str] = None


class CustomerResponse(CustomerBase):
    id: int
    customer_id: str
    package: Optional[PackageBasic] = None
    credit_balance: float = 0.0
    created_at: datetime

    model_config = {"from_attributes": True}


class CustomerListResponse(BaseModel):
    total: int
    items: list[CustomerResponse]


class PaymentSummary(BaseModel):
    id: int
    amount: float
    payment_date: date
    payment_method: str
    transaction_id: Optional[str] = None
    received_by: Optional[str] = None

    model_config = {"from_attributes": True}


class InvoiceSummary(BaseModel):
    id: int
    invoice_number: str
    customer_id: int
    month_year: str
    amount: float
    discount: float
    final_amount: float
    status: str
    issue_date: date
    due_date: date
    paid_date: Optional[date] = None
    notes: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class CustomerDetailResponse(BaseModel):
    customer: CustomerResponse
    updated_at: Optional[datetime] = None
    total_paid: float
    current_due: float
    recent_payments: list[PaymentSummary]
    recent_invoices: list[InvoiceSummary]
