from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./starnet.db")
# Render provides postgres:// — SQLAlchemy 2.x requires postgresql://
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

if DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
else:
    connect_args = {"connect_timeout": 30}

engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True, pool_recycle=3600)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def lock_public_tables() -> None:
    """Row Level Security with no policies: the API keys can read nothing, the owner (this app) is unaffected."""
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as conn:
        tables = conn.execute(text(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public' "
            "AND tableowner = current_user AND NOT rowsecurity"
        )).scalars().all()
        for name in tables:
            quoted = '"' + name.replace('"', '""') + '"'
            conn.execute(text(f"ALTER TABLE public.{quoted} ENABLE ROW LEVEL SECURITY"))


def ensure_schema() -> None:
    """Patch existing tables with columns added after initial deploy (create_all won't alter)."""
    dialect = engine.dialect.name
    if dialect not in ("postgresql", "sqlite"):
        return

    user_columns = [
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN DEFAULT FALSE",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_by INTEGER",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ",
        "ALTER TABLE isp_settings ADD COLUMN IF NOT EXISTS demo_data_cleared BOOLEAN DEFAULT FALSE",
        # Late fee automation
        "ALTER TABLE invoices ADD COLUMN IF NOT EXISTS late_fee FLOAT DEFAULT 0.0",
        # Partial payment tracking
        "ALTER TABLE invoices ADD COLUMN IF NOT EXISTS paid_amount FLOAT DEFAULT 0.0",
        # SMS provider config
        "ALTER TABLE isp_settings ADD COLUMN IF NOT EXISTS sms_provider VARCHAR(50)",
        "ALTER TABLE isp_settings ADD COLUMN IF NOT EXISTS sms_api_url VARCHAR(500)",
        # Customer discounts & advance payments
        "ALTER TABLE customers ADD COLUMN IF NOT EXISTS default_discount FLOAT DEFAULT 0.0",
        "ALTER TABLE customers ADD COLUMN IF NOT EXISTS credit_balance FLOAT DEFAULT 0.0",
        # DB-backed overdue run tracker (replaces per-process global)
        "ALTER TABLE isp_settings ADD COLUMN IF NOT EXISTS overdue_last_run DATE",
    ]
    if dialect == "sqlite":
        user_columns = [
            "ALTER TABLE users ADD COLUMN email VARCHAR(255)",
            "ALTER TABLE users ADD COLUMN phone VARCHAR(20)",
            "ALTER TABLE users ADD COLUMN is_suspended BOOLEAN DEFAULT 0",
            "ALTER TABLE users ADD COLUMN suspended_at DATETIME",
            "ALTER TABLE users ADD COLUMN suspended_by INTEGER",
            "ALTER TABLE users ADD COLUMN last_login DATETIME",
            "ALTER TABLE isp_settings ADD COLUMN demo_data_cleared BOOLEAN DEFAULT 0",
            "ALTER TABLE invoices ADD COLUMN late_fee FLOAT DEFAULT 0.0",
            "ALTER TABLE invoices ADD COLUMN paid_amount FLOAT DEFAULT 0.0",
            "ALTER TABLE isp_settings ADD COLUMN sms_provider VARCHAR(50)",
            "ALTER TABLE isp_settings ADD COLUMN sms_api_url VARCHAR(500)",
            "ALTER TABLE customers ADD COLUMN default_discount FLOAT DEFAULT 0.0",
            "ALTER TABLE customers ADD COLUMN credit_balance FLOAT DEFAULT 0.0",
            "ALTER TABLE isp_settings ADD COLUMN overdue_last_run DATE",
        ]

    with engine.begin() as conn:
        for stmt in user_columns:
            try:
                conn.execute(text(stmt))
            except Exception as exc:
                # SQLite: ignore duplicate column; PostgreSQL uses IF NOT EXISTS
                if dialect == "sqlite" and "duplicate column" in str(exc).lower():
                    continue
                raise

        # Create discount_history table if it doesn't exist
        if dialect == "postgresql":
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS discount_history (
                    id SERIAL PRIMARY KEY,
                    invoice_id INTEGER NOT NULL REFERENCES invoices(id),
                    old_discount FLOAT DEFAULT 0.0,
                    new_discount FLOAT DEFAULT 0.0,
                    changed_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    changed_by_name VARCHAR(100),
                    reason VARCHAR(255),
                    changed_at TIMESTAMPTZ NOT NULL,
                    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
                )
            """))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_discount_history_invoice_id ON discount_history(invoice_id)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_discount_history_changed_at ON discount_history(changed_at)"))
        elif dialect == "sqlite":
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS discount_history (
                    id INTEGER PRIMARY KEY,
                    invoice_id INTEGER NOT NULL,
                    old_discount FLOAT DEFAULT 0.0,
                    new_discount FLOAT DEFAULT 0.0,
                    changed_by_id INTEGER,
                    changed_by_name VARCHAR(100),
                    reason VARCHAR(255),
                    changed_at DATETIME NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(invoice_id) REFERENCES invoices(id),
                    FOREIGN KEY(changed_by_id) REFERENCES users(id)
                )
            """))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_discount_history_invoice_id ON discount_history(invoice_id)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_discount_history_changed_at ON discount_history(changed_at)"))


        # SMS Templates table
        if dialect == "postgresql":
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS sms_templates (
                    id SERIAL PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    sms_type VARCHAR(50) NOT NULL,
                    message_en TEXT NOT NULL,
                    message_bn TEXT,
                    is_active BOOLEAN DEFAULT TRUE,
                    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMPTZ
                )
            """))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_sms_templates_type ON sms_templates(sms_type)"))
        elif dialect == "sqlite":
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS sms_templates (
                    id INTEGER PRIMARY KEY,
                    name VARCHAR(100) NOT NULL,
                    sms_type VARCHAR(50) NOT NULL,
                    message_en TEXT NOT NULL,
                    message_bn TEXT,
                    is_active BOOLEAN DEFAULT 1,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME
                )
            """))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_sms_templates_type ON sms_templates(sms_type)"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
