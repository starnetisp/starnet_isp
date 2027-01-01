from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
from passlib.context import CryptContext
from database import get_db
from models.user import User
from models.activity_log import ActivityLog
from models.login_log import LoginLog
from models.revoked_token import RevokedToken
from schemas.auth import LoginRequest, TokenResponse, UserResponse
import hashlib
import hmac
import os
import uuid

router = APIRouter(prefix="/auth", tags=["Authentication"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

SECRET_KEY = os.getenv("JWT_SECRET")
if not SECRET_KEY:
    raise RuntimeError("JWT_SECRET environment variable is required — set it before starting the server")

ALGORITHM = "HS256"  # hardcoded — algorithm negotiation is a known attack vector
EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))

# Security: max failed attempts before account lock
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_WINDOW_MINUTES = 15


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def password_stamp(hashed: str) -> str:
    return hashlib.sha256((hashed or "").encode()).hexdigest()[:12]


def create_token(user_id: int, extra: dict | None = None) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=EXPIRE_MINUTES)
    jti = str(uuid.uuid4())
    payload = {"sub": str(user_id), "exp": expire, "jti": jti}
    if extra:
        payload.update(extra)
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def _make_master_user() -> User:
    """Synthetic in-memory super_admin — never persisted to DB."""
    # built through the constructor: User.__new__ skips SQLAlchemy's setup and every attribute fails
    u = User(
        id=None,  # no row in users, so records it creates carry only its name
        username=os.getenv("MASTER_USERNAME", "master"),
        name="Emergency Master",
        role="super_admin",
        is_active=True,
        is_suspended=False,
    )
    u.iam_roles = []
    return u


def get_current_user(token: str, db: Session) -> User:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
        jti = payload.get("jti")
    except (JWTError, ValueError, KeyError):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        raise HTTPException(status_code=401, detail="Session has been revoked — please log in again")
    # Break-glass token — bypass DB lookup entirely
    if payload.get("bg") is True and user_id == 0:
        return _make_master_user()
    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if "pv" in payload and payload["pv"] != password_stamp(user.hashed_password):
        raise HTTPException(status_code=401, detail="Password was changed — please log in again")
    return user


def _get_user_permissions(user: User) -> list[str]:
    if user.role == "super_admin":
        return ["*"]
    perms = set()
    try:
        for role in user.iam_roles:
            for perm in role.permissions:
                perms.add(f"{perm.resource}:{perm.action}")
    except Exception:
        pass
    return list(perms)


def _count_recent_failures(db: Session, username: str) -> int:
    """Count failed login attempts in the last LOCKOUT_WINDOW_MINUTES."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=LOCKOUT_WINDOW_MINUTES)
    return db.query(LoginLog).filter(
        LoginLog.username == username,
        LoginLog.success == False,
        LoginLog.created_at >= cutoff,
    ).count()


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else None
    ua = request.headers.get("user-agent", "")

    # Break-glass emergency access — checked purely against env vars, bypasses DB entirely
    _master_user = os.getenv("MASTER_USERNAME")
    _master_pass = os.getenv("MASTER_PASSWORD")
    try:  # the database being down is exactly when this account is needed
        locked = _count_recent_failures(db, data.username) >= MAX_FAILED_ATTEMPTS
    except Exception:
        db.rollback()
        locked = False
    if (not locked and _master_user and _master_pass and data.username == _master_user
            and hmac.compare_digest(data.password.encode(), _master_pass.encode())):
        _token = create_token(0, extra={"bg": True})
        _emergency_resp = UserResponse(
            id=0, username=_master_user, name="Emergency Master",
            role="super_admin", is_active=True,
        )
        try:
            db.add(LoginLog(
                user_id=None, username=_master_user, success=True,
                ip_address=ip, user_agent=ua[:500] if ua else None,
            ))
            db.commit()
        except Exception:
            pass  # DB may be the reason we're using break-glass
        return TokenResponse(access_token=_token, user=_emergency_resp, permissions=["*"])

    user = db.query(User).filter(User.username == data.username).first()

    # Check failed attempt count BEFORE verifying password (prevents user enumeration)
    recent_failures = _count_recent_failures(db, data.username)
    if recent_failures >= MAX_FAILED_ATTEMPTS:
        db.add(LoginLog(
            user_id=user.id if user else None,
            username=data.username,
            success=False,
            ip_address=ip,
            user_agent=ua[:500] if ua else None,
            failure_reason=f"Account locked — {recent_failures} failed attempts",
        ))
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Account temporarily locked due to {MAX_FAILED_ATTEMPTS} failed attempts. Try again in {LOCKOUT_WINDOW_MINUTES} minutes.",
        )

    if not user or not verify_password(data.password, user.hashed_password):
        db.add(LoginLog(
            user_id=user.id if user else None,
            username=data.username,
            success=False,
            ip_address=ip,
            user_agent=ua[:500] if ua else None,
            failure_reason="Invalid credentials",
        ))
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    if not user.is_active:
        db.add(LoginLog(
            user_id=user.id, username=data.username, success=False,
            ip_address=ip, user_agent=ua[:500] if ua else None,
            failure_reason="Account disabled",
        ))
        db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled")

    if user.is_suspended:
        db.add(LoginLog(
            user_id=user.id, username=data.username, success=False,
            ip_address=ip, user_agent=ua[:500] if ua else None,
            failure_reason="Account suspended",
        ))
        db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account suspended")

    token = create_token(user.id, extra={"pv": password_stamp(user.hashed_password)})
    user.last_login = datetime.now(timezone.utc)

    db.add(LoginLog(
        user_id=user.id, username=data.username, success=True,
        ip_address=ip, user_agent=ua[:500] if ua else None,
    ))
    db.add(ActivityLog(
        user_id=user.id,
        user_name=user.name,
        action="LOGIN",
        entity="User",
        entity_id=user.id,
        description=f"User '{user.username}' logged in from {ip or 'unknown IP'}",
        ip_address=ip,
    ))
    db.commit()

    permissions = _get_user_permissions(user)
    user_resp = UserResponse.model_validate(user)
    return TokenResponse(access_token=token, user=user_resp, permissions=permissions)


@router.post("/logout")
async def logout(
    request: Request,
    db: Session = Depends(get_db),
):
    """Revoke the token server-side and record the logout event."""
    auth = request.headers.get("authorization", "")
    if auth.startswith("Bearer "):
        try:
            raw_token = auth.split(" ", 1)[1]
            payload = jwt.decode(raw_token, SECRET_KEY, algorithms=[ALGORITHM])
            jti = payload.get("jti")
            exp = payload.get("exp")
            user_id = int(payload.get("sub", 0))

            # Add JTI to blocklist so the token is immediately invalid
            if jti:
                expires_at = datetime.fromtimestamp(exp, tz=timezone.utc) if exp else datetime.now(timezone.utc)
                if not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
                    db.add(RevokedToken(jti=jti, expires_at=expires_at))

            # Log the logout activity
            user = db.query(User).filter(User.id == user_id).first()
            if user:
                ip = request.client.host if request.client else None
                db.add(ActivityLog(
                    user_id=user.id, user_name=user.name,
                    action="LOGOUT", entity="User", entity_id=user.id,
                    description=f"User '{user.username}' logged out",
                    ip_address=ip,
                ))
            db.commit()

            # Prune expired revoked tokens opportunistically
            try:
                db.query(RevokedToken).filter(
                    RevokedToken.expires_at < datetime.now(timezone.utc)
                ).delete()
                db.commit()
            except Exception:
                db.rollback()
        except Exception:
            pass
    return {"message": "Logged out successfully"}
