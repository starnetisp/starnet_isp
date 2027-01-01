from sqlalchemy import Column, Integer, Float, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class DiscountHistory(Base):
    __tablename__ = "discount_history"

    id = Column(Integer, primary_key=True, index=True)
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=False, index=True)
    old_discount = Column(Float, default=0.0)
    new_discount = Column(Float, default=0.0)
    changed_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    changed_by_name = Column(String(100), nullable=True)
    reason = Column(String(255), nullable=True)
    changed_at = Column(DateTime(timezone=True), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    invoice = relationship("Invoice", foreign_keys=[invoice_id])
    changed_by = relationship("User", foreign_keys=[changed_by_id])
