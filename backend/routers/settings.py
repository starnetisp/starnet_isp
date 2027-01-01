from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.settings import ISPSettings
from models.user import User
from schemas.settings import ISPSettingsUpdate, ISPSettingsResponse
from dependencies import require_permission, require_auth

router = APIRouter(prefix="/settings", tags=["Settings"])


def _get_or_create(db: Session) -> ISPSettings:
    obj = db.query(ISPSettings).filter(ISPSettings.id == 1).first()
    if not obj:
        obj = ISPSettings(id=1)
        db.add(obj)
        db.commit()
        db.refresh(obj)
    return obj


@router.get("", response_model=ISPSettingsResponse)
def get_settings(
    current_user: User = Depends(require_auth),
    db: Session = Depends(get_db),
):
    return _get_or_create(db)


@router.put("", response_model=ISPSettingsResponse)
def update_settings(
    data: ISPSettingsUpdate,
    db: Session = Depends(get_db),
    _: object = Depends(require_permission("settings", "update")),
):
    obj = _get_or_create(db)
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj
