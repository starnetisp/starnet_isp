from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Date, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(String(20), unique=True, index=True)
    name = Column(String(100), nullable=False, index=True)
    phone = Column(String(20), nullable=False)
    email = Column(String(100), nullable=True)
    address = Column(Text, nullable=False)
    area = Column(String(100), nullable=True)
    package_id = Column(Integer, ForeignKey("packages.id"), nullable=True)
    connection_type = Column(String(20), default="Fiber")
    monthly_fee = Column(Float, nullable=False, default=0.0)
    default_discount = Column(Float, default=0.0)
    credit_balance = Column(Float, default=0.0)
    status = Column(String(20), default="active")  # active, inactive, suspended
    joined_date = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    package = relationship("Package")
    invoices = relationship("Invoice", back_populates="customer", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="customer")
