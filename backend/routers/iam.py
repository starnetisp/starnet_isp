from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from typing import Optional, List
from datetime import datetime

from database import get_db
from models.user import User
from models.role import Role, Permission, role_permissions_table, user_roles_table
from models.activity_log import ActivityLog
from models.login_log import LoginLog
from schemas.iam import (
    IAMUserCreate, IAMUserUpdate, IAMUserResponse,
    RoleCreate, RoleUpdate, RoleResponse,
    PermissionResponse,
    ResetPasswordRequest, SuspendRequest,
    LoginLogResponse, ActivityLogResponse,
)
from dependencies import require_admin, require_permission, get_user_permissions
from passlib.context import CryptContext

router = APIRouter(prefix="/iam", tags=["IAM"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

RESOURCES = [
    "users", "roles", "permissions",
    "customers", "billing", "payments",
    "packages", "reports", "activity_logs",
]
ACTIONS = ["view", "create", "update", "delete", "export", "approve"]


# ── Users ─────────────────────────────────────────────────────────────────────

PRIVILEGED_ROLES = ("admin", "super_admin")


def _guard_privilege(db: Session, actor: User, target: User = None, new_role: str = None, role_ids=None) -> None:
    """Only a super admin may grant privileged roles or manage privileged accounts."""
    if actor.role == "super_admin":
        return
    if target is not None and target.id != actor.id and target.role in PRIVILEGED_ROLES:
        raise HTTPException(403, "Only a super admin can manage this account")
    if new_role in PRIVILEGED_ROLES and (target is None or new_role != target.role):
        raise HTTPException(403, "Only a super admin can grant this role")
    if role_ids:
        names = [r.name for r in db.query(Role).filter(Role.id.in_(role_ids)).all()]
        if any(n in PRIVILEGED_ROLES for n in names):
            raise HTTPException(403, "Only a super admin can grant this role")


@router.get("/users", response_model=dict)
async def list_users(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(require_permission("users", "view")),
    db: Session = Depends(get_db),
):
    q = db.query(User)
    if search:
        q = q.filter(
            (User.name.ilike(f"%{search}%")) |
            (User.username.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%"))
        )
    if status == "active":
        q = q.filter(User.is_active == True, User.is_suspended == False)
    elif status == "inactive":
        q = q.filter(User.is_active == False)
    elif status == "suspended":
        q = q.filter(User.is_suspended == True)

    total = q.count()
    users = q.order_by(User.created_at.desc()).offset(skip).limit(limit).all()
    return {
        "total": total,
        "items": [IAMUserResponse.model_validate(u) for u in users],
    }


@router.post("/users", response_model=IAMUserResponse, status_code=201)
async def create_user(
    data: IAMUserCreate,
    current_user: User = Depends(require_permission("users", "create")),
    db: Session = Depends(get_db),
):
    _guard_privilege(db, current_user, new_role=data.role, role_ids=data.role_ids)
    if len(data.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    if db.query(User).filter(User.username == data.username).first():
        raise HTTPException(400, "Username already exists")

    user = User(
        username=data.username,
        hashed_password=pwd_context.hash(data.password),
        name=data.name,
        email=data.email,
        phone=data.phone,
        role=data.role,
    )
    db.add(user)
    db.flush()

    if data.role_ids:
        roles = db.query(Role).filter(Role.id.in_(data.role_ids)).all()
        user.iam_roles = roles

    db.add(ActivityLog(
        user_id=current_user.id,
        user_name=current_user.name,
        action="CREATE",
        entity="User",
        entity_id=user.id,
        description=f"Created user '{data.username}'",
    ))
    db.commit()
    db.refresh(user)
    return IAMUserResponse.model_validate(user)


@router.get("/users/{user_id}", response_model=IAMUserResponse)
async def get_user(
    user_id: int,
    current_user: User = Depends(require_permission("users", "view")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    return IAMUserResponse.model_validate(user)


@router.put("/users/{user_id}", response_model=IAMUserResponse)
async def update_user(
    user_id: int,
    data: IAMUserUpdate,
    current_user: User = Depends(require_permission("users", "update")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    _guard_privilege(db, current_user, user, new_role=data.role, role_ids=data.role_ids)
    if user.id == current_user.id and current_user.role != "super_admin":
        if (data.role not in (None, user.role)
                or (data.role_ids is not None and set(data.role_ids) != {r.id for r in user.iam_roles})):
            raise HTTPException(403, "You cannot change your own role")

    if data.name is not None:
        user.name = data.name
    if data.email is not None:
        user.email = data.email
    if data.phone is not None:
        user.phone = data.phone
    if data.role is not None:
        user.role = data.role
    if data.role_ids is not None:
        roles = db.query(Role).filter(Role.id.in_(data.role_ids)).all()
        user.iam_roles = roles

    db.add(ActivityLog(
        user_id=current_user.id,
        user_name=current_user.name,
        action="UPDATE",
        entity="User",
        entity_id=user.id,
        description=f"Updated user '{user.username}'",
    ))
    db.commit()
    db.refresh(user)
    return IAMUserResponse.model_validate(user)


@router.delete("/users/{user_id}", status_code=204)
async def delete_user(
    user_id: int,
    current_user: User = Depends(require_permission("users", "delete")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    _guard_privilege(db, current_user, user)
    if user.id == current_user.id:
        raise HTTPException(400, "Cannot delete your own account")
    db.add(ActivityLog(
        user_id=current_user.id,
        user_name=current_user.name,
        action="DELETE",
        entity="User",
        entity_id=user.id,
        description=f"Deleted user '{user.username}'",
    ))
    # their past actions stay in the log under their name
    db.query(ActivityLog).filter(ActivityLog.user_id == user.id).update({"user_id": None}, synchronize_session=False)
    try:
        db.delete(user)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This user has collection records. Deactivate the account instead.")


@router.post("/users/{user_id}/activate")
async def activate_user(
    user_id: int,
    current_user: User = Depends(require_permission("users", "update")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    _guard_privilege(db, current_user, user)
    user.is_active = True
    user.is_suspended = False
    user.suspended_at = None
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="ACTIVATE", entity="User", entity_id=user.id,
        description=f"Activated user '{user.username}'",
    ))
    db.commit()
    return {"message": "User activated"}


@router.post("/users/{user_id}/deactivate")
async def deactivate_user(
    user_id: int,
    current_user: User = Depends(require_permission("users", "update")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    _guard_privilege(db, current_user, user)
    if user.id == current_user.id:
        raise HTTPException(400, "Cannot deactivate your own account")
    user.is_active = False
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="DEACTIVATE", entity="User", entity_id=user.id,
        description=f"Deactivated user '{user.username}'",
    ))
    db.commit()
    return {"message": "User deactivated"}


@router.post("/users/{user_id}/suspend")
async def suspend_user(
    user_id: int,
    data: SuspendRequest,
    current_user: User = Depends(require_permission("users", "update")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    _guard_privilege(db, current_user, user)
    if user.id == current_user.id:
        raise HTTPException(400, "Cannot suspend your own account")
    user.is_suspended = True
    user.suspended_at = datetime.utcnow()
    user.suspended_by = current_user.id
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="SUSPEND", entity="User", entity_id=user.id,
        description=f"Suspended user '{user.username}'" + (f": {data.reason}" if data.reason else ""),
    ))
    db.commit()
    return {"message": "User suspended"}


@router.post("/users/{user_id}/reset-password")
async def reset_password(
    user_id: int,
    data: ResetPasswordRequest,
    current_user: User = Depends(require_permission("users", "update")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "User not found")
    _guard_privilege(db, current_user, user)
    if len(data.new_password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    user.hashed_password = pwd_context.hash(data.new_password)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="RESET_PASSWORD", entity="User", entity_id=user.id,
        description=f"Reset password for user '{user.username}'",
    ))
    db.commit()
    return {"message": "Password reset successfully"}


# ── Roles ─────────────────────────────────────────────────────────────────────

@router.get("/roles", response_model=List[RoleResponse])
async def list_roles(
    current_user: User = Depends(require_permission("roles", "view")),
    db: Session = Depends(get_db),
):
    roles = db.query(Role).order_by(Role.is_system.desc(), Role.name).all()
    result = []
    for role in roles:
        r = RoleResponse.model_validate(role)
        r.user_count = len(role.users)
        result.append(r)
    return result


@router.post("/roles", response_model=RoleResponse, status_code=201)
async def create_role(
    data: RoleCreate,
    current_user: User = Depends(require_permission("roles", "create")),
    db: Session = Depends(get_db),
):
    if db.query(Role).filter(Role.name == data.name).first():
        raise HTTPException(400, "Role name already exists")

    role = Role(name=data.name, display_name=data.display_name, description=data.description)
    if data.permission_ids:
        perms = db.query(Permission).filter(Permission.id.in_(data.permission_ids)).all()
        role.permissions = perms
    db.add(role)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="CREATE", entity="Role",
        description=f"Created role '{data.name}'",
    ))
    db.commit()
    db.refresh(role)
    r = RoleResponse.model_validate(role)
    r.user_count = 0
    return r


@router.get("/roles/{role_id}", response_model=RoleResponse)
async def get_role(
    role_id: int,
    current_user: User = Depends(require_permission("roles", "view")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(404, "Role not found")
    r = RoleResponse.model_validate(role)
    r.user_count = len(role.users)
    return r


@router.put("/roles/{role_id}", response_model=RoleResponse)
async def update_role(
    role_id: int,
    data: RoleUpdate,
    current_user: User = Depends(require_permission("roles", "update")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(404, "Role not found")

    if role.name in PRIVILEGED_ROLES and current_user.role != "super_admin":
        raise HTTPException(403, "Only a super admin can change this role")

    if data.display_name is not None:
        role.display_name = data.display_name
    if data.description is not None:
        role.description = data.description
    if data.permission_ids is not None:
        perms = db.query(Permission).filter(Permission.id.in_(data.permission_ids)).all()
        role.permissions = perms

    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="UPDATE", entity="Role", entity_id=role.id,
        description=f"Updated role '{role.name}'",
    ))
    db.commit()
    db.refresh(role)
    r = RoleResponse.model_validate(role)
    r.user_count = len(role.users)
    return r


@router.delete("/roles/{role_id}", status_code=204)
async def delete_role(
    role_id: int,
    current_user: User = Depends(require_permission("roles", "delete")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(404, "Role not found")
    if role.is_system:
        raise HTTPException(400, "Cannot delete a system role")
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="DELETE", entity="Role", entity_id=role.id,
        description=f"Deleted role '{role.name}'",
    ))
    db.delete(role)
    db.commit()


@router.post("/roles/{role_id}/clone", response_model=RoleResponse, status_code=201)
async def clone_role(
    role_id: int,
    current_user: User = Depends(require_permission("roles", "create")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(404, "Role not found")

    new_name = f"{role.name}_copy"
    counter = 1
    while db.query(Role).filter(Role.name == new_name).first():
        new_name = f"{role.name}_copy{counter}"
        counter += 1

    new_role = Role(
        name=new_name,
        display_name=f"{role.display_name} (Copy)",
        description=role.description,
        is_system=False,
    )
    new_role.permissions = list(role.permissions)
    db.add(new_role)
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="CLONE", entity="Role",
        description=f"Cloned role '{role.name}' to '{new_name}'",
    ))
    db.commit()
    db.refresh(new_role)
    r = RoleResponse.model_validate(new_role)
    r.user_count = 0
    return r


# ── Permissions ───────────────────────────────────────────────────────────────

@router.get("/permissions", response_model=List[PermissionResponse])
async def list_permissions(
    current_user: User = Depends(require_permission("permissions", "view")),
    db: Session = Depends(get_db),
):
    return db.query(Permission).order_by(Permission.resource, Permission.action).all()


@router.get("/permissions/matrix")
async def get_permission_matrix(
    current_user: User = Depends(require_permission("permissions", "view")),
    db: Session = Depends(get_db),
):
    permissions = db.query(Permission).order_by(Permission.resource, Permission.action).all()
    matrix: dict = {}
    for perm in permissions:
        if perm.resource not in matrix:
            matrix[perm.resource] = {}
        matrix[perm.resource][perm.action] = {
            "id": perm.id,
            "display_name": perm.display_name,
        }
    return {"resources": RESOURCES, "actions": ACTIONS, "matrix": matrix}


# ── My permissions ─────────────────────────────────────────────────────────────

@router.get("/my-permissions")
async def my_permissions(
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db),
):
    perms = get_user_permissions(db, current_user)
    return {"permissions": list(perms), "role": current_user.role}


# ── Activity Logs ─────────────────────────────────────────────────────────────

@router.get("/activity-logs", response_model=dict)
async def list_activity_logs(
    search: Optional[str] = Query(None),
    action: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(require_permission("activity_logs", "view")),
    db: Session = Depends(get_db),
):
    q = db.query(ActivityLog)
    if search:
        q = q.filter(
            (ActivityLog.description.ilike(f"%{search}%")) |
            (ActivityLog.user_name.ilike(f"%{search}%")) |
            (ActivityLog.entity.ilike(f"%{search}%"))
        )
    if action:
        q = q.filter(ActivityLog.action == action.upper())

    total = q.count()
    logs = q.order_by(ActivityLog.created_at.desc()).offset(skip).limit(limit).all()
    return {
        "total": total,
        "items": [ActivityLogResponse.model_validate(log) for log in logs],
    }


# ── Login History ─────────────────────────────────────────────────────────────

@router.get("/login-history", response_model=dict)
async def list_login_history(
    search: Optional[str] = Query(None),
    success: Optional[bool] = Query(None),
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(require_permission("activity_logs", "view")),
    db: Session = Depends(get_db),
):
    q = db.query(LoginLog)
    if search:
        q = q.filter(LoginLog.username.ilike(f"%{search}%"))
    if success is not None:
        q = q.filter(LoginLog.success == success)

    total = q.count()
    logs = q.order_by(LoginLog.created_at.desc()).offset(skip).limit(limit).all()
    return {
        "total": total,
        "items": [LoginLogResponse.model_validate(log) for log in logs],
    }
