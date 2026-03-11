"""Bank Account and Statement Format models."""
import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Enum, Boolean, Text, JSON  # type: ignore[import]
from sqlalchemy.orm import Mapped, mapped_column, relationship  # type: ignore[import]
from sqlalchemy.dialects.postgresql import UUID  # type: ignore[import]

from .enums import StatementFormatType
from ..db import Base


class BankAccount(Base):
    """Bank Account model."""
    __tablename__ = "bank_accounts"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True
    )
    company_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    bank_name: Mapped[str] = mapped_column(String(255), nullable=False)
    account_name: Mapped[str] = mapped_column(String(255), nullable=False)
    account_number: Mapped[str] = mapped_column(String(50), nullable=False)
    branch_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    currency: Mapped[str] = mapped_column(String(3), default="ZAR", nullable=False)
    statement_format_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("statement_formats.id", ondelete="SET NULL"),
        nullable=True
    )
    is_active: Mapped[bool] = mapped_column(default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False
    )

    # Relationships
    company = relationship("Company", back_populates="bank_accounts")
    statement_format = relationship("StatementFormat", back_populates="bank_account")
    transactions = relationship("BankTransaction", back_populates="bank_account", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<BankAccount {self.account_name}>"


class StatementFormat(Base):
    """Statement Format mapping configuration."""
    __tablename__ = "statement_formats"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True
    )
    bank_account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("bank_accounts.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True
    )
    format_type: Mapped[StatementFormatType] = mapped_column(
        Enum(StatementFormatType),
        nullable=False
    )
    delimiter: Mapped[str | None] = mapped_column(String(10), nullable=True)
    date_column: Mapped[str] = mapped_column(String(100), nullable=False)
    description_column: Mapped[str] = mapped_column(String(100), nullable=False)
    amount_column: Mapped[str] = mapped_column(String(100), nullable=False)
    reference_column: Mapped[str | None] = mapped_column(String(100), nullable=True)
    balance_column: Mapped[str | None] = mapped_column(String(100), nullable=True)
    date_pattern: Mapped[str | None] = mapped_column(String(100), nullable=True)
    amount_pattern: Mapped[str | None] = mapped_column(String(100), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False
    )

    # Relationships
    bank_account = relationship("BankAccount", back_populates="statement_format")

    def __repr__(self) -> str:
        return f"<StatementFormat {self.format_type}>"
