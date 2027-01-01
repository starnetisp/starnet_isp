from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from contextlib import asynccontextmanager
import os
import time
from dotenv import load_dotenv

load_dotenv()

# The business runs on Bangladesh time, the server on UTC: without this, money taken
# between midnight and 6 am is booked on the previous day.
if hasattr(time, "tzset"):  # Linux server; Windows would misread an IANA name in TZ
    os.environ["TZ"] = os.getenv("APP_TIMEZONE", "Asia/Dhaka")
    time.tzset()

import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(name)s %(levelname)s %(message)s",
)
logger = logging.getLogger("starnet")

from sqlalchemy import text
from database import engine, Base, ensure_schema, lock_public_tables
import models.role
import models.user
from models.role import Role
from models.user import User
import models.package
import models.customer
import models.invoice
import models.payment
import models.discount_history
import models.activity_log
import models.login_log
import models.settings
import models.partner
import models.finance
import models.sms_log
import models.collection
import models.revoked_token
import models.sms_template

from routers import auth, customers, packages, invoices, payments, dashboard
from routers import iam, settings, partners, finance, backup
from routers import notifications, collector, reports


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    try:
        lock_public_tables()
    except Exception as exc:
        logger.error(f"Row level security could not be enabled: {exc}")
    logger.info("StarNet Business OS API Started")
    logger.info("Database tables created/verified")
    try:
        from database import SessionLocal
        from models.user import User
        from models.role import Role, Permission
        db = SessionLocal()

        if db.query(User).count() == 0:
            logger.info("No users found — bootstrapping IAM (non-destructive)...")
            from seed import seed_iam
            seed_iam(db)
            logger.info("IAM bootstrap completed")
        else:
            logger.info("Database has users — skipping full seed")
            # Ensure all permissions/roles are up to date
            if db.query(Permission).count() == 0:
                logger.info("No permissions found — seeding IAM defaults...")
                from seed import seed_iam
                seed_iam(db)
            else:
                # Sync any new resources (partners, finance, backup)
                from seed import RESOURCES, ACTIONS, ACTION_LABELS, RESOURCE_LABELS
                for resource in RESOURCES:
                    for action in ACTIONS:
                        existing = db.query(Permission).filter_by(resource=resource, action=action).first()
                        if not existing:
                            p = Permission(
                                resource=resource,
                                action=action,
                                display_name=f"{ACTION_LABELS[action]} {RESOURCE_LABELS[resource]}",
                            )
                            db.add(p)
                db.commit()

        # Ensure ISP settings row exists
        from models.settings import ISPSettings
        if db.query(ISPSettings).count() == 0:
            db.add(ISPSettings(id=1, company_name="StarNet"))
            db.commit()
            logger.info("Default ISP settings created")

        # Seed default SMS templates if none exist
        from routers.notifications import seed_default_sms_templates
        seed_default_sms_templates(db)
        logger.info("SMS templates verified")

        # Ensure master admin 'admin' always exists and is fully synced from env var
        admin_password = os.getenv("ADMIN_PASSWORD")
        admin_user = db.query(User).filter(User.username == "admin").first()
        if admin_password:
            from passlib.context import CryptContext
            _pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
            sa_role = db.query(Role).filter(Role.name == "super_admin").first()
            if not admin_user:
                admin_user = User(
                    username="admin",
                    hashed_password=_pwd.hash(admin_password),
                    name="Administrator",
                    role="super_admin",
                    is_active=True,
                )
                db.add(admin_user)
                db.commit()
                db.refresh(admin_user)
                if sa_role:
                    admin_user.iam_roles = [sa_role]
                    db.commit()
                logger.info("Production admin 'admin' created")
            else:
                # Sync password, role, and IAM role on every deploy
                if not _pwd.verify(admin_password, admin_user.hashed_password):
                    admin_user.hashed_password = _pwd.hash(admin_password)
                admin_user.is_active = True
                admin_user.role = "super_admin"
                if sa_role and sa_role not in admin_user.iam_roles:
                    admin_user.iam_roles = [sa_role]
                db.commit()
                logger.info("Production admin 'admin' synced from ADMIN_PASSWORD")
        else:
            if not admin_user:
                logger.warning(
                    "ADMIN_PASSWORD env var not set — skipping admin bootstrap. "
                    "Set ADMIN_PASSWORD to create the master admin account on first deploy."
                )

        # Demo data cleanup disabled by default — only runs when ALLOW_DEMO_CLEANUP=true
        if os.getenv("ALLOW_DEMO_CLEANUP") == "true":
            try:
                result = db.execute(text("SELECT demo_data_cleared FROM isp_settings WHERE id = 1")).fetchone()
                if result and not result[0]:
                    from models.payment import Payment
                    from models.invoice import Invoice
                    from models.customer import Customer
                    from models.partner import Partner
                    from models.activity_log import ActivityLog
                    from models.login_log import LoginLog
                    db.query(Payment).delete()
                    db.query(Invoice).delete()
                    db.query(Customer).delete()
                    db.query(Partner).delete()
                    db.query(ActivityLog).delete()
                    db.query(LoginLog).delete()
                    db.commit()
                    db.execute(text("UPDATE isp_settings SET demo_data_cleared = TRUE WHERE id = 1"))
                    db.commit()
                    logger.info("Demo data cleared from DB")
            except Exception as cleanup_exc:
                logger.warning(f"Demo data cleanup skipped: {cleanup_exc}")

        db.close()
    except Exception as e:
        logger.error(f"Startup check failed: {e}")
    yield
    logger.info("StarNet Business OS API Stopped")


_docs_enabled = os.getenv("ENABLE_DOCS") == "true"
app = FastAPI(
    title="StarNet Business OS API",
    description="ISP Billing & Management System by ABO Enterprise | © 2026 StarNet. All Rights Reserved.",
    version="2.0.1",
    lifespan=lifespan,
    docs_url="/docs" if _docs_enabled else None,
    redoc_url="/redoc" if _docs_enabled else None,
    openapi_url="/openapi.json" if _docs_enabled else None,
)

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
_origins = list({FRONTEND_URL, "http://localhost:3000", "http://localhost:3001"})
_extra = os.getenv("EXTRA_CORS_ORIGINS", "")
if _extra:
    _origins.extend([o.strip() for o in _extra.split(",") if o.strip()])

@app.exception_handler(RequestValidationError)
async def invalid_request(_: Request, exc: RequestValidationError):
    errors = [{k: e[k] for k in ("type", "loc", "msg") if k in e} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": jsonable_encoder(errors)})


app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(auth.router,      prefix="/api/v1")
app.include_router(customers.router, prefix="/api/v1")
app.include_router(packages.router,  prefix="/api/v1")
app.include_router(invoices.router,  prefix="/api/v1")
app.include_router(payments.router,  prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(iam.router,       prefix="/api/v1")
app.include_router(settings.router,  prefix="/api/v1")
app.include_router(partners.router,       prefix="/api/v1")
app.include_router(finance.router,        prefix="/api/v1")
app.include_router(backup.router,         prefix="/api/v1")
app.include_router(notifications.router,  prefix="/api/v1")
app.include_router(collector.router,      prefix="/api/v1")
app.include_router(reports.router,        prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "name": "StarNet Business OS API",
        "status": "online",
        "version": "2.0.1",
        "health": "/health",
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.get("/api/v1/health")
async def api_health():
    return {"status": "ok", "api_version": "v1", "powered_by": "ABO Enterprise"}


@app.get("/api/v1/health/db")
def db_health():
    """Touches the database, so a scheduled ping keeps the free Supabase project active."""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
