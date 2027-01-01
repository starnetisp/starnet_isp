from pydantic import BaseModel, EmailStr
from typing import Optional


class ISPSettingsUpdate(BaseModel):
    company_name:       Optional[str] = None
    company_tagline:    Optional[str] = None
    company_address:    Optional[str] = None
    company_phone:      Optional[str] = None
    company_email:      Optional[str] = None
    company_website:    Optional[str] = None
    tax_id:             Optional[str] = None
    trade_license:      Optional[str] = None
    invoice_prefix:     Optional[str] = None
    invoice_due_days:   Optional[int] = None
    late_fee_pct:       Optional[float] = None
    currency:           Optional[str] = None
    currency_symbol:    Optional[str] = None
    timezone:           Optional[str] = None
    date_format:        Optional[str] = None
    fiscal_year_start:  Optional[str] = None
    sms_enabled:        Optional[bool] = None
    sms_api_key:        Optional[str] = None
    sms_sender_id:      Optional[str] = None
    sms_provider:       Optional[str] = None
    sms_api_url:        Optional[str] = None


class ISPSettingsResponse(BaseModel):
    id:                 int
    company_name:       str
    company_tagline:    Optional[str]
    company_address:    Optional[str]
    company_phone:      Optional[str]
    company_email:      Optional[str]
    company_website:    Optional[str]
    tax_id:             Optional[str]
    trade_license:      Optional[str]
    invoice_prefix:     str
    invoice_due_days:   int
    late_fee_pct:       float
    currency:           str
    currency_symbol:    str
    timezone:           str
    date_format:        str
    fiscal_year_start:  str
    sms_enabled:        bool
    sms_api_key:        Optional[str]
    sms_sender_id:      Optional[str]
    sms_provider:       Optional[str]
    sms_api_url:        Optional[str]

    class Config:
        from_attributes = True
