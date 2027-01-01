from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


class PermissionBase(BaseModel):
    resource: str
    action: str
    display_name: str
    description: Optional[str] = None


class PermissionResponse(PermissionBase):
    id: int
    model_config = {"from_attributes": True}


class RoleBase(BaseModel):
    name: str
    display_name: str
    description: Optional[str] = None


class RoleCreate(RoleBase):
    permission_ids: List[int] = []


class RoleUpdate(BaseModel):
    display_name: Optional[str] = None
    description: Optional[str] = None
    permission_ids: Optional[List[int]] = None


class RoleResponse(RoleBase):
    id: int
    is_system: bool
    created_at: datetime
    permissions: List[PermissionResponse] = []
    user_count: int = 0
    model_config = {"from_attributes": True}


class RoleSimple(BaseModel):
    id: int
    name: str
    display_name: str
    model_config = {"from_attributes": True}


class IAMUserCreate(BaseModel):
    username: str
    password: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str = "staff"
    role_ids: List[int] = []


class IAMUserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[str] = None
    role_ids: Optional[List[int]] = None


class ResetPasswordRequest(BaseModel):
    new_password: str


class SuspendRequest(BaseModel):
    reason: Optional[str] = None


class IAMUserResponse(BaseModel):
    id: int
    username: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str
    is_active: bool
    is_suspended: bool
    last_login: Optional[datetime] = None
    created_at: datetime
    iam_roles: List[RoleSimple] = []
    model_config = {"from_attributes": True}


class LoginLogResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    username: str
    success: bool
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    failure_reason: Optional[str] = None
    created_at: datetime
    model_config = {"from_attributes": True}


class ActivityLogResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    user_name: Optional[str] = None
    action: str
    entity: Optional[str] = None
    entity_id: Optional[int] = None
    description: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime
    model_config = {"from_attributes": True}


class PaginatedResponse(BaseModel):
    total: int
    items: list
