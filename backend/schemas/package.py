from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class PackageBase(BaseModel):
    name: str
    speed: str
    monthly_fee: float
    description: Optional[str] = None
    is_active: bool = True


class PackageCreate(PackageBase):
    monthly_fee: float = Field(ge=0)


class PackageUpdate(BaseModel):
    name: Optional[str] = None
    speed: Optional[str] = None
    monthly_fee: Optional[float] = Field(None, ge=0)
    description: Optional[str] = None
    is_active: Optional[bool] = None


class PackageResponse(PackageBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
