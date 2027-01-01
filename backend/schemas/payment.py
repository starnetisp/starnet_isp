from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime


class PaymentResponse(BaseModel):
    id: int
    invoice_id: int
    customer_id: int
    amount: float
    payment_date: date
    payment_method: str
    transaction_id: Optional[str] = None
    received_by: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    invoice_number: Optional[str] = None
    customer_name: Optional[str] = None
    customer_ref: Optional[str] = None

    model_config = {"from_attributes": True}


class PaymentListResponse(BaseModel):
    total: int
    items: list[PaymentResponse]
