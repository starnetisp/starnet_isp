from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime


class CustomerBasic(BaseModel):
    id: int
    customer_id: str
    name: str
    phone: str
    address: str
    area: Optional[str] = None
    email: Optional[str] = None  # used by the "send message" window

    model_config = {"from_attributes": True}


class PaymentInfo(BaseModel):
    id: int
    amount: float
    payment_date: date
    payment_method: str
    transaction_id: Optional[str] = None
    received_by: Optional[str] = None

    model_config = {"from_attributes": True}


class InvoiceBase(BaseModel):
    customer_id: int
    amount: float
    discount: float = 0.0
    issue_date: date
    due_date: date
    month_year: str
    notes: Optional[str] = None
    late_fee: float = 0.0


class InvoiceCreate(InvoiceBase):
    model_config = {"allow_inf_nan": False}


class InvoiceUpdate(BaseModel):
    model_config = {"allow_inf_nan": False}
    amount: Optional[float] = None
    discount: Optional[float] = None
    late_fee: Optional[float] = None
    due_date: Optional[date] = None
    status: Optional[str] = None
    notes: Optional[str] = None
    reason: Optional[str] = None


class InvoiceResponse(InvoiceBase):
    id: int
    invoice_number: str
    final_amount: float
    paid_amount: float = 0.0
    paid_date: Optional[date] = None
    status: str
    customer: Optional[CustomerBasic] = None
    payment: Optional[PaymentInfo] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class InvoiceListResponse(BaseModel):
    total: int
    items: list[InvoiceResponse]


class PaymentRequest(BaseModel):
    model_config = {"allow_inf_nan": False}
    amount: float
    payment_date: date
    payment_method: str = "cash"
    transaction_id: Optional[str] = None
    received_by: Optional[str] = None
    notes: Optional[str] = None


class BulkGenerateRequest(BaseModel):
    month_year: str
    customer_ids: Optional[list[int]] = None
