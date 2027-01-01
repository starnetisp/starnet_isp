from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Partner(Base):
    __tablename__ = "partners"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    phone = Column(String(30), nullable=True)
    email = Column(String(150), nullable=True)
    address = Column(Text, nullable=True)
    nid = Column(String(50), nullable=True)
    ownership_pct = Column(Float, default=0.0)
    investment_amount = Column(Float, default=0.0)
    status = Column(String(20), default="active")   # active, inactive
    notes = Column(Text, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    ownership_history = relationship("OwnershipHistory", back_populates="partner", cascade="all, delete-orphan")


class OwnershipHistory(Base):
    __tablename__ = "ownership_history"

    id = Column(Integer, primary_key=True, index=True)
    partner_id = Column(Integer, ForeignKey("partners.id", ondelete="CASCADE"), nullable=False)
    old_pct = Column(Float, nullable=False)
    new_pct = Column(Float, nullable=False)
    reason = Column(Text, nullable=True)
    changed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    changed_by_name = Column(String(150), nullable=True)
    changed_at = Column(DateTime(timezone=True), server_default=func.now())

    partner = relationship("Partner", back_populates="ownership_history")
