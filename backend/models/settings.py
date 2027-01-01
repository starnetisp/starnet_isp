from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Date, Text
from sqlalchemy.sql import func
from database import Base


class ISPSettings(Base):
    __tablename__ = "isp_settings"

    id = Column(Integer, primary_key=True, default=1)
    # Company info
    company_name        = Column(String(200), default="StarNet")
    company_tagline     = Column(String(255), nullable=True)
    company_address     = Column(Text, nullable=True)
    company_phone       = Column(String(50), nullable=True)
    company_email       = Column(String(100), nullable=True)
    company_website     = Column(String(200), nullable=True)
    tax_id              = Column(String(100), nullable=True)
    trade_license       = Column(String(100), nullable=True)
    # Billing config
    invoice_prefix      = Column(String(20), default="INV")
    invoice_due_days    = Column(Integer, default=7)
    late_fee_pct        = Column(Float, default=0.0)
    currency            = Column(String(10), default="BDT")
    currency_symbol     = Column(String(5), default="৳")
    # System
    timezone            = Column(String(50), default="Asia/Dhaka")
    date_format         = Column(String(30), default="DD/MM/YYYY")
    fiscal_year_start   = Column(String(10), default="01-01")  # MM-DD
    # Notifications
    sms_enabled         = Column(Boolean, default=False)
    sms_api_key         = Column(String(255), nullable=True)
    sms_sender_id       = Column(String(50), nullable=True)
    sms_provider        = Column(String(50), nullable=True)   # e.g. "muthofun", "greenweb"
    sms_api_url         = Column(String(500), nullable=True)

    demo_data_cleared = Column(Boolean, default=False)
    overdue_last_run  = Column(Date, nullable=True)

    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
