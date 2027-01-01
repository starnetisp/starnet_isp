from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.package import Package
from models.user import User
from schemas.package import PackageCreate, PackageUpdate, PackageResponse
from dependencies import require_permission

router = APIRouter(prefix="/packages", tags=["Packages"])


@router.get("", response_model=list[PackageResponse])
async def list_packages(
    current_user: User = Depends(require_permission("packages", "view")),
    db: Session = Depends(get_db),
):
    return db.query(Package).filter(Package.is_active == True).order_by(Package.monthly_fee).all()


@router.post("", response_model=PackageResponse, status_code=201)
async def create_package(
    data: PackageCreate,
    current_user: User = Depends(require_permission("packages", "create")),
    db: Session = Depends(get_db),
):
    package = Package(**data.model_dump())
    db.add(package)
    db.commit()
    db.refresh(package)
    return package


@router.get("/{package_id}", response_model=PackageResponse)
async def get_package(
    package_id: int,
    current_user: User = Depends(require_permission("packages", "view")),
    db: Session = Depends(get_db),
):
    package = db.query(Package).filter(Package.id == package_id).first()
    if not package:
        raise HTTPException(status_code=404, detail="Package not found")
    return package


@router.put("/{package_id}", response_model=PackageResponse)
async def update_package(
    package_id: int,
    data: PackageUpdate,
    current_user: User = Depends(require_permission("packages", "update")),
    db: Session = Depends(get_db),
):
    package = db.query(Package).filter(Package.id == package_id).first()
    if not package:
        raise HTTPException(status_code=404, detail="Package not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(package, key, value)
    db.commit()
    db.refresh(package)
    return package


@router.delete("/{package_id}")
async def delete_package(
    package_id: int,
    current_user: User = Depends(require_permission("packages", "delete")),
    db: Session = Depends(get_db),
):
    package = db.query(Package).filter(Package.id == package_id).first()
    if not package:
        raise HTTPException(status_code=404, detail="Package not found")
    package.is_active = False
    db.commit()
    return {"message": "Package deactivated"}
