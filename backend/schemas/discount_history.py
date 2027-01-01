from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class DiscountHistoryBase(BaseModel):
    invoice_id: int
    old_discount: float
    new_discount: float
    changed_by_name: Optional[str] = None
    reason: Optional[str] = None
    changed_at: datetime


class DiscountHistoryCreate(DiscountHistoryBase):
    changed_by_id: Optional[int] = None


class DiscountHistoryResponse(DiscountHistoryBase):
    id: int
    changed_by_id: Optional[int] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class DiscountHistoryListResponse(BaseModel):
    total: int
    items: list[DiscountHistoryResponse]
