from fastapi import HTTPException, Header, Depends
from sqlalchemy.orm import Session
from typing import Optional, Set
from database import get_db
from models.user import User
from models.role import Permission


def get_user_from_token(authorization: Optional[str], db: Session) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1]
    from routers.auth import get_current_user
    return get_current_user(token, db)


def get_user_permissions(db: Session, user: User) -> Set[str]:
    """Return set of 'resource:action' strings. Super admin gets wildcard."""
    if user.role == "super_admin":
        return {"*"}
    perms: Set[str] = set()
    for role in user.iam_roles:
        for perm in role.permissions:
            perms.add(f"{perm.resource}:{perm.action}")
    return perms


def require_permission(resource: str, action: str):
    """Dependency factory: checks that the current user holds resource:action."""
    def dependency(
        authorization: Optional[str] = Header(None),
        db: Session = Depends(get_db),
    ) -> User:
        user = get_user_from_token(authorization, db)
        if user.is_suspended:
            raise HTTPException(status_code=403, detail="Account suspended")
        perms = get_user_permissions(db, user)
        if "*" in perms or f"{resource}:{action}" in perms:
            return user
        # Fallback: legacy role-based shortcuts
        if user.role in ("admin", "super_admin"):
            return user
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    return dependency


def require_auth(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
) -> User:
    """Dependency: any authenticated, non-suspended user."""
    user = get_user_from_token(authorization, db)
    if user.is_suspended:
        raise HTTPException(status_code=403, detail="Account suspended")
    return user


def require_admin():
    """Dependency: user must be admin or super_admin (or have IAM permissions)."""
    def dependency(
        authorization: Optional[str] = Header(None),
        db: Session = Depends(get_db),
    ) -> User:
        user = get_user_from_token(authorization, db)
        if user.is_suspended:
            raise HTTPException(status_code=403, detail="Account suspended")
        if user.role in ("admin", "super_admin"):
            return user
        perms = get_user_permissions(db, user)
        if "*" in perms or "users:view" in perms:
            return user
        raise HTTPException(status_code=403, detail="Admin access required")
    return dependency
