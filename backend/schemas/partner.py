from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime


class OwnershipHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    old_pct: float
    new_pct: float
    reason: Optional[str] = None
    changed_by_name: Optional[str] = None
    changed_at: datetime


class PartnerCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    nid: Optional[str] = None
    ownership_pct: float = 0.0
    investment_amount: float = 0.0
    status: str = "active"
    notes: Optional[str] = None


class PartnerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    nid: Optional[str] = None
    investment_amount: Optional[float] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class OwnershipUpdate(BaseModel):
    new_ownership_pct: float
    reason: Optional[str] = None


class PartnerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    nid: Optional[str] = None
    ownership_pct: float
    investment_amount: float
    status: str
    notes: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    ownership_history: List[OwnershipHistoryResponse] = []
