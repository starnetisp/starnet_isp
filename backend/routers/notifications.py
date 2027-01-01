from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
import httpx
import re
from database import get_db
from models.sms_log import SMSLog
from models.sms_template import SMSTemplate
from models.customer import Customer
from models.invoice import Invoice
from models.settings import ISPSettings
from models.user import User
from models.activity_log import ActivityLog
from dependencies import require_permission
from pydantic import BaseModel

router = APIRouter(prefix="/notifications", tags=["Notifications"])


# ── Pydantic schemas ─────────────────────────────────────────────────────────

class SMSSendRequest(BaseModel):
    customer_id: int
    message: str = ""
    sms_type: str = "manual"
    invoice_id: Optional[int] = None
    template_id: Optional[int] = None
    language: str = "en"


class SMSBulkRequest(BaseModel):
    message: str = ""
    sms_type: str = "bulk"
    customer_ids: Optional[list[int]] = None
    template_id: Optional[int] = None
    language: str = "en"


class SMSTemplateCreate(BaseModel):
    name: str
    sms_type: str
    message_en: str
    message_bn: Optional[str] = None
    is_active: bool = True


class SMSTemplateUpdate(BaseModel):
    name: Optional[str] = None
    sms_type: Optional[str] = None
    message_en: Optional[str] = None
    message_bn: Optional[str] = None
    is_active: Optional[bool] = None


# ── Internal helpers ─────────────────────────────────────────────────────────

def _check_sms_success(status_code: int, body: str) -> bool:
    """Robust success detection — negative patterns take priority over positive."""
    if status_code != 200:
        return False
    b = body.lower()
    if re.search(r'\b(fail|error|invalid|denied|reject|not\s+ok|unsuccess|wrong)\b', b):
        return False
    return bool(re.search(r'\b(success|sent|ok|accept|submit|queue|1001|deliver)\b', b))


def _render_template(template_text: str, customer: Customer, invoice: Optional[Invoice], cfg: ISPSettings) -> str:
    """Substitute {variable} placeholders with real values."""
    balance = 0.0
    if invoice and invoice.status != "paid":
        balance = max(0.0, (invoice.final_amount or 0) - (invoice.paid_amount or 0))
    replacements = {
        "{name}": customer.name or "",
        "{customer_id}": customer.customer_id or "",
        "{month}": invoice.month_year if invoice else "",
        "{balance}": f"{balance:.2f}" if invoice else "",
        "{company_phone}": (cfg.company_phone if cfg else None) or "",
        "{invoice_number}": invoice.invoice_number if invoice else "",
        "{amount}": f"{invoice.final_amount:.2f}" if invoice else "",
        "{paid_amount}": f"{invoice.paid_amount:.2f}" if invoice else "",
        "{due_date}": str(invoice.due_date) if invoice else "",
        "{status}": invoice.status if invoice else "",
        "{company_name}": (cfg.company_name if cfg else None) or "StarNet",
        "{phone}": customer.phone or "",
    }
    msg = template_text
    for k, v in replacements.items():
        msg = msg.replace(k, v)
    # drop a "Contact:" style line whose value is not filled in yet
    return "\n".join(line for line in msg.split("\n") if not line.rstrip().endswith(":"))


def _get_message(
    db: Session,
    sms_type: str,
    language: str,
    template_id: Optional[int],
    customer: Customer,
    invoice: Optional[Invoice],
    cfg: ISPSettings,
    fallback_message: str,
) -> str:
    """Resolve final SMS text: explicit template > auto-select by sms_type > fallback."""
    tmpl = None
    if template_id:
        tmpl = db.query(SMSTemplate).filter(SMSTemplate.id == template_id).first()
    if not tmpl:
        tmpl = db.query(SMSTemplate).filter(
            SMSTemplate.sms_type == sms_type,
            SMSTemplate.is_active == True,
        ).order_by(SMSTemplate.id.asc()).first()

    if tmpl:
        raw = (tmpl.message_bn if language == "bn" and tmpl.message_bn else tmpl.message_en)
        return _render_template(raw, customer, invoice, cfg)

    return fallback_message or f"Dear {customer.name or 'Customer'}, {sms_type.replace('_', ' ')}. - {cfg.company_name or 'StarNet'}"


async def _send_sms(recipient: str, message: str, cfg: ISPSettings) -> tuple[bool, str]:
    """Send SMS via configured provider. Returns (success, provider_response)."""
    if not cfg or not cfg.sms_enabled or not cfg.sms_api_url:
        return False, "SMS not configured"
    if not cfg.sms_api_key:
        return False, "SMS API key missing"

    params = {
        "api_key": cfg.sms_api_key,
        "senderid": cfg.sms_sender_id or "StarNet",
        "number": recipient.strip().replace(" ", ""),
        "message": message,
    }
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(cfg.sms_api_url, params=params)
            body = resp.text[:500]
            return _check_sms_success(resp.status_code, body), body
    except Exception as exc:
        return False, str(exc)[:500]


async def _auto_sms_payment_confirm(
    invoice: Invoice, customer: Customer, cfg: ISPSettings,
    db: Session, sent_by_id: int, sent_by_name: str,
) -> None:
    """Fire payment confirmation SMS silently after payment is recorded."""
    if not cfg or not cfg.sms_enabled or not customer.phone:
        return
    fallback = (
        f"Dear {customer.name}, we received your payment of ৳{invoice.paid_amount:.2f} "
        f"for invoice {invoice.invoice_number}. Thank you! - {cfg.company_name or 'StarNet'}"
    )
    msg = _get_message(
        db=db, sms_type="payment_confirm", language="en",
        template_id=None, customer=customer, invoice=invoice, cfg=cfg,
        fallback_message=fallback,
    )
    success, response = await _send_sms(customer.phone, msg, cfg)
    db.add(SMSLog(
        recipient=customer.phone,
        message=msg,
        sms_type="payment_confirm",
        status="sent" if success else "failed",
        provider_response=response if success else None,
        error_message=None if success else response,
        customer_id=customer.id,
        invoice_id=invoice.id,
        sent_by_id=sent_by_id,
        sent_by_name=sent_by_name,
    ))


DEFAULT_TEMPLATES = {
    "bill_notice": (
        "Bill Notice",
        "Dear {name},\nYour internet bill for {month} is BDT {amount}.\nInvoice: {invoice_number}\nPlease pay by {due_date}.\nHelp line: {company_phone}\nThank you, {company_name}",
        "প্রিয় {name},\nআপনার {month} মাসের ইন্টারনেট বিল ৳{amount} তৈরি হয়েছে।\nইনভয়েস: {invoice_number}\nপরিশোধের শেষ তারিখ: {due_date}\nপ্রয়োজনে কল করুন: {company_phone}\nধন্যবাদ, {company_name}",
    ),
    "due_reminder": (
        "Due Reminder",
        "Dear {name},\nBDT {balance} is due on your internet bill (invoice {invoice_number}, due date {due_date}).\nPlease pay soon to keep your connection running. If you have already paid, kindly let us know.\nContact: {company_phone}\nThank you, {company_name}",
        "সম্মানিত {name},\nআপনার ইন্টারনেট বিলের ৳{balance} বকেয়া আছে (ইনভয়েস {invoice_number}, শেষ তারিখ {due_date})।\nনিরবচ্ছিন্ন সেবা পেতে অনুগ্রহ করে দ্রুত পরিশোধ করুন। ইতিমধ্যে পরিশোধ করে থাকলে আমাদের জানান।\nযোগাযোগ: {company_phone}\nধন্যবাদ, {company_name}",
    ),
    "payment_confirm": (
        "Payment Confirmation",
        "Dear {name},\nWe have received your payment of BDT {paid_amount}.\nInvoice: {invoice_number} ({month})\nBalance now: BDT {balance}\nThank you for staying with us.\n{company_name}, {company_phone}",
        "প্রিয় {name},\nআপনার ৳{paid_amount} পেমেন্ট আমরা পেয়েছি।\nইনভয়েস: {invoice_number} ({month})\nবর্তমান বকেয়া: ৳{balance}\nআমাদের সাথে থাকার জন্য আন্তরিক ধন্যবাদ।\n{company_name}, {company_phone}",
    ),
}

# first words of the texts shipped before 2.0.0: still untouched copies are upgraded, edited ones are kept
_OLD_ENGLISH = {
    "bill_notice": "Dear {name}, your invoice {invoice_number} of BDT {amount} is due on {due_date}. Please pay on time. - {company_name}",
    "due_reminder": "Dear {name}, your invoice {invoice_number} of BDT {amount} is OVERDUE. Please pay immediately to avoid service interruption. - {company_name}",
    "payment_confirm": "Dear {name}, we received your payment of BDT {paid_amount} for invoice {invoice_number}. Thank you! - {company_name}",
}


def seed_default_sms_templates(db: Session) -> None:
    """Create the default messages on first start, and refresh old defaults nobody has edited."""
    existing = db.query(SMSTemplate).all()
    if not existing:
        for sms_type, (name, en, bn) in DEFAULT_TEMPLATES.items():
            db.add(SMSTemplate(name=name, sms_type=sms_type, message_en=en, message_bn=bn, is_active=True))
        db.commit()
        return
    changed = False
    for tmpl in existing:
        if tmpl.message_en == _OLD_ENGLISH.get(tmpl.sms_type):
            _, tmpl.message_en, tmpl.message_bn = DEFAULT_TEMPLATES[tmpl.sms_type]
            changed = True
    if changed:
        db.commit()


# ── SMS Templates CRUD ────────────────────────────────────────────────────────

@router.get("/sms/templates")
async def list_sms_templates(
    current_user: User = Depends(require_permission("sms", "view")),
    db: Session = Depends(get_db),
):
    templates = db.query(SMSTemplate).order_by(SMSTemplate.id.asc()).all()
    return [
        {
            "id": t.id, "name": t.name, "sms_type": t.sms_type,
            "message_en": t.message_en, "message_bn": t.message_bn,
            "is_active": t.is_active,
            "created_at": t.created_at.isoformat() if t.created_at else None,
        }
        for t in templates
    ]


@router.post("/sms/templates", status_code=201)
async def create_sms_template(
    data: SMSTemplateCreate,
    current_user: User = Depends(require_permission("sms", "create")),
    db: Session = Depends(get_db),
):
    tmpl = SMSTemplate(**data.model_dump())
    db.add(tmpl)
    db.commit()
    db.refresh(tmpl)
    return {
        "id": tmpl.id, "name": tmpl.name, "sms_type": tmpl.sms_type,
        "message_en": tmpl.message_en, "message_bn": tmpl.message_bn,
        "is_active": tmpl.is_active,
        "created_at": tmpl.created_at.isoformat() if tmpl.created_at else None,
    }


@router.put("/sms/templates/{template_id}")
async def update_sms_template(
    template_id: int,
    data: SMSTemplateUpdate,
    current_user: User = Depends(require_permission("sms", "update")),
    db: Session = Depends(get_db),
):
    tmpl = db.query(SMSTemplate).filter(SMSTemplate.id == template_id).first()
    if not tmpl:
        raise HTTPException(status_code=404, detail="Template not found")
    for k, v in data.model_dump(exclude_none=True).items():
        setattr(tmpl, k, v)
    db.commit()
    db.refresh(tmpl)
    return {
        "id": tmpl.id, "name": tmpl.name, "sms_type": tmpl.sms_type,
        "message_en": tmpl.message_en, "message_bn": tmpl.message_bn,
        "is_active": tmpl.is_active,
        "created_at": tmpl.created_at.isoformat() if tmpl.created_at else None,
    }


@router.delete("/sms/templates/{template_id}", status_code=204)
async def delete_sms_template(
    template_id: int,
    current_user: User = Depends(require_permission("sms", "delete")),
    db: Session = Depends(get_db),
):
    tmpl = db.query(SMSTemplate).filter(SMSTemplate.id == template_id).first()
    if not tmpl:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(tmpl)
    db.commit()


# ── SMS Send ──────────────────────────────────────────────────────────────────

@router.post("/sms/send")
async def send_sms(
    data: SMSSendRequest,
    current_user: User = Depends(require_permission("sms", "create")),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(Customer.id == data.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    if not customer.phone:
        raise HTTPException(status_code=400, detail="Customer has no phone number")

    cfg = db.query(ISPSettings).filter(ISPSettings.id == 1).first()
    invoice = None
    if data.invoice_id:
        invoice = db.query(Invoice).filter(Invoice.id == data.invoice_id).first()

    message = _get_message(
        db=db, sms_type=data.sms_type, language=data.language,
        template_id=data.template_id, customer=customer, invoice=invoice, cfg=cfg,
        fallback_message=data.message,
    )

    success, response = await _send_sms(customer.phone, message, cfg)

    log = SMSLog(
        recipient=customer.phone,
        message=message,
        sms_type=data.sms_type,
        status="sent" if success else "failed",
        provider_response=response if success else None,
        error_message=None if success else response,
        customer_id=customer.id,
        invoice_id=data.invoice_id,
        sent_by_id=current_user.id,
        sent_by_name=current_user.name,
    )
    db.add(log)
    db.add(ActivityLog(
        action="SMS", entity="Customer", entity_id=customer.id,
        description=f"SMS ({data.sms_type}) to {customer.name} ({customer.phone}): {'sent' if success else 'failed'}",
        user_id=current_user.id, user_name=current_user.name,
    ))
    db.commit()
    db.refresh(log)
    return {"id": log.id, "status": log.status, "recipient": log.recipient}


@router.post("/sms/bulk")
async def send_bulk_sms(
    data: SMSBulkRequest,
    current_user: User = Depends(require_permission("sms", "create")),
    db: Session = Depends(get_db),
):
    cfg = db.query(ISPSettings).filter(ISPSettings.id == 1).first()

    if data.customer_ids:
        customers = db.query(Customer).filter(Customer.id.in_(data.customer_ids)).all()
    else:
        customers = db.query(Customer).filter(
            Customer.status == "active",
            Customer.phone.isnot(None),
        ).all()

    sent = failed = skipped = 0
    for c in customers:
        if not c.phone:
            skipped += 1
            continue

        message = _get_message(
            db=db, sms_type=data.sms_type, language=data.language,
            template_id=data.template_id, customer=c, invoice=None, cfg=cfg,
            fallback_message=data.message,
        )
        success, response = await _send_sms(c.phone, message, cfg)
        db.add(SMSLog(
            recipient=c.phone,
            message=message,
            sms_type=data.sms_type,
            status="sent" if success else "failed",
            provider_response=response if success else None,
            error_message=None if success else response,
            customer_id=c.id,
            sent_by_id=current_user.id,
            sent_by_name=current_user.name,
        ))
        if success:
            sent += 1
        else:
            failed += 1

    db.add(ActivityLog(
        action="SMS_BULK", entity="Customer", entity_id=None,
        description=f"Bulk SMS ({data.sms_type}): {sent} sent, {failed} failed, {skipped} skipped",
        user_id=current_user.id, user_name=current_user.name,
    ))
    db.commit()
    return {"sent": sent, "failed": failed, "skipped": skipped, "total": len(customers)}


@router.get("/sms/logs")
async def list_sms_logs(
    status: Optional[str] = Query(None),
    sms_type: Optional[str] = Query(None),
    customer_id: Optional[int] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_permission("sms", "view")),
    db: Session = Depends(get_db),
):
    query = db.query(SMSLog)
    if status:
        query = query.filter(SMSLog.status == status)
    if sms_type:
        query = query.filter(SMSLog.sms_type == sms_type)
    if customer_id:
        query = query.filter(SMSLog.customer_id == customer_id)

    total = query.count()
    items = query.order_by(SMSLog.created_at.desc()).offset(skip).limit(limit).all()

    return {
        "total": total,
        "items": [
            {
                "id": s.id,
                "recipient": s.recipient,
                "message": s.message,
                "sms_type": s.sms_type,
                "status": s.status,
                "customer_id": s.customer_id,
                "invoice_id": s.invoice_id,
                "sent_by_name": s.sent_by_name,
                "error_message": s.error_message,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in items
        ],
    }
