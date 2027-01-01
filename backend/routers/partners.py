from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List

from database import get_db
from models.partner import Partner, OwnershipHistory
from models.activity_log import ActivityLog
from models.user import User
from schemas.partner import PartnerCreate, PartnerUpdate, OwnershipUpdate, PartnerResponse
from dependencies import require_permission

router = APIRouter(prefix="/partners", tags=["Partners"])


def _check_share(db: Session, pct: float, partner_id: int = 0) -> None:
    """Active partners together can never own more than 100%."""
    if not 0 <= pct <= 100:
        raise HTTPException(400, "Ownership must be between 0 and 100%")
    others = sum(r[0] or 0 for r in db.query(Partner.ownership_pct).filter(
        Partner.status == "active", Partner.id != partner_id).all())
    if others + pct > 100.0001:
        raise HTTPException(400, f"Total ownership cannot exceed 100%. Others hold: {others:.1f}%")


@router.get("", response_model=dict)
def list_partners(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(require_permission("partners", "view")),
    db: Session = Depends(get_db),
):
    q = db.query(Partner)
    if search:
        q = q.filter(Partner.name.ilike(f"%{search}%") | Partner.phone.ilike(f"%{search}%"))
    if status:
        q = q.filter(Partner.status == status)
    total = q.count()
    items = q.order_by(Partner.created_at.desc()).offset(skip).limit(limit).all()
    return {"total": total, "items": [PartnerResponse.model_validate(p) for p in items]}


@router.post("", response_model=PartnerResponse, status_code=201)
def create_partner(
    data: PartnerCreate,
    current_user: User = Depends(require_permission("partners", "create")),
    db: Session = Depends(get_db),
):
    _check_share(db, data.ownership_pct if data.status == "active" else 0)

    partner = Partner(
        name=data.name, phone=data.phone, email=data.email,
        address=data.address, nid=data.nid,
        ownership_pct=data.ownership_pct,
        investment_amount=data.investment_amount,
        status=data.status, notes=data.notes,
        created_by=current_user.id,
    )
    db.add(partner)
    db.flush()
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="CREATE", entity="Partner", entity_id=partner.id,
        description=f"Created partner '{data.name}' with {data.ownership_pct}% ownership",
    ))
    db.commit()
    db.refresh(partner)
    return PartnerResponse.model_validate(partner)


@router.get("/{partner_id}", response_model=PartnerResponse)
def get_partner(
    partner_id: int,
    current_user: User = Depends(require_permission("partners", "view")),
    db: Session = Depends(get_db),
):
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(404, "Partner not found")
    return PartnerResponse.model_validate(partner)


@router.put("/{partner_id}", response_model=PartnerResponse)
def update_partner(
    partner_id: int,
    data: PartnerUpdate,
    current_user: User = Depends(require_permission("partners", "update")),
    db: Session = Depends(get_db),
):
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(404, "Partner not found")

    if data.status == "active" and partner.status != "active":
        _check_share(db, partner.ownership_pct, partner.id)
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(partner, field, value)

    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="UPDATE", entity="Partner", entity_id=partner.id,
        description=f"Updated partner '{partner.name}'",
    ))
    db.commit()
    db.refresh(partner)
    return PartnerResponse.model_validate(partner)


@router.delete("/{partner_id}", status_code=204)
def delete_partner(
    partner_id: int,
    current_user: User = Depends(require_permission("partners", "delete")),
    db: Session = Depends(get_db),
):
    if current_user.role not in ("super_admin", "admin"):
        raise HTTPException(403, "Only admins can delete partners")
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(404, "Partner not found")
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="DELETE", entity="Partner", entity_id=partner.id,
        description=f"Deleted partner '{partner.name}'",
    ))
    db.delete(partner)
    db.commit()


@router.post("/{partner_id}/ownership", response_model=PartnerResponse)
def update_ownership(
    partner_id: int,
    data: OwnershipUpdate,
    current_user: User = Depends(require_permission("partners", "update")),
    db: Session = Depends(get_db),
):
    if current_user.role not in ("super_admin", "admin"):
        raise HTTPException(403, "Only admins can update ownership")

    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(404, "Partner not found")

    _check_share(db, data.new_ownership_pct, partner.id)

    history = OwnershipHistory(
        partner_id=partner.id,
        old_pct=partner.ownership_pct,
        new_pct=data.new_ownership_pct,
        reason=data.reason,
        changed_by=current_user.id,
        changed_by_name=current_user.name,
    )
    db.add(history)
    old_pct = partner.ownership_pct
    partner.ownership_pct = data.new_ownership_pct

    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="OWNERSHIP_CHANGE", entity="Partner", entity_id=partner.id,
        description=f"Ownership changed for '{partner.name}': {old_pct}% → {data.new_ownership_pct}%",
    ))
    db.commit()
    db.refresh(partner)
    return PartnerResponse.model_validate(partner)


@router.post("/{partner_id}/activate", response_model=PartnerResponse)
def activate_partner(
    partner_id: int,
    current_user: User = Depends(require_permission("partners", "update")),
    db: Session = Depends(get_db),
):
    if current_user.role not in ("super_admin", "admin"):
        raise HTTPException(403, "Only admins can change partner status")
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(404, "Partner not found")
    _check_share(db, partner.ownership_pct, partner.id)
    partner.status = "active"
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="ACTIVATE", entity="Partner", entity_id=partner.id,
        description=f"Activated partner '{partner.name}'",
    ))
    db.commit()
    db.refresh(partner)
    return PartnerResponse.model_validate(partner)


@router.post("/{partner_id}/deactivate", response_model=PartnerResponse)
def deactivate_partner(
    partner_id: int,
    current_user: User = Depends(require_permission("partners", "update")),
    db: Session = Depends(get_db),
):
    if current_user.role not in ("super_admin", "admin"):
        raise HTTPException(403, "Only admins can change partner status")
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(404, "Partner not found")
    partner.status = "inactive"
    db.add(ActivityLog(
        user_id=current_user.id, user_name=current_user.name,
        action="DEACTIVATE", entity="Partner", entity_id=partner.id,
        description=f"Deactivated partner '{partner.name}'",
    ))
    db.commit()
    db.refresh(partner)
    return PartnerResponse.model_validate(partner)
