from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Date, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class FundAccount(Base):
    __tablename__ = "fund_accounts"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    account_type = Column(String(50), default="cash")   # cash, bank, mobile_banking
    bank_name = Column(String(150), nullable=True)
    account_number = Column(String(100), nullable=True)
    balance = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    transactions = relationship("FundTransaction", back_populates="account", cascade="all, delete-orphan")


class Income(Base):
    __tablename__ = "incomes"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String(100), nullable=False)   # subscription, connection_fee, other
    amount = Column(Float, nullable=False)
    description = Column(Text, nullable=True)
    income_date = Column(Date, nullable=False)
    fund_account_id = Column(Integer, ForeignKey("fund_accounts.id", ondelete="SET NULL"), nullable=True)
    reference = Column(String(100), nullable=True)
    status = Column(String(20), default="approved")   # pending, approved, rejected
    approved_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_by_name = Column(String(150), nullable=True)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_by_name = Column(String(150), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String(100), nullable=False)   # salary, equipment, rent, utilities, maintenance, other
    amount = Column(Float, nullable=False)
    description = Column(Text, nullable=True)
    expense_date = Column(Date, nullable=False)
    fund_account_id = Column(Integer, ForeignKey("fund_accounts.id", ondelete="SET NULL"), nullable=True)
    reference = Column(String(100), nullable=True)
    receipt_number = Column(String(100), nullable=True)
    status = Column(String(20), default="pending")   # pending, approved, rejected
    approved_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_by_name = Column(String(150), nullable=True)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_by_name = Column(String(150), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class FundTransaction(Base):
    __tablename__ = "fund_transactions"

    id = Column(Integer, primary_key=True, index=True)
    account_id = Column(Integer, ForeignKey("fund_accounts.id", ondelete="CASCADE"), nullable=False)
    transaction_type = Column(String(20), nullable=False)   # credit, debit
    amount = Column(Float, nullable=False)
    balance_after = Column(Float, nullable=False)
    description = Column(Text, nullable=True)
    reference_type = Column(String(50), nullable=True)   # income, expense, transfer, payment
    reference_id = Column(Integer, nullable=True)
    transaction_date = Column(Date, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_by_name = Column(String(150), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    account = relationship("FundAccount", back_populates="transactions")
