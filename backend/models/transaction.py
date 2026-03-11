"""Bank Transaction model."""
import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Enum, Integer, JSON, Boolean, Index  # type: ignore[import]
from sqlalchemy.orm import Mapped, mapped_column, relationship  # type: ignore[import]
from sqlalchemy.dialects.postgresql import UUID  # type: ignore[import]

from .enums import TransactionType
from ..db import Base


class BankTransaction(Base):
    """Bank Transaction model - normalized from statement imports."""
    __tablename__ = "bank_transactions"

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
    bank_account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("bank_accounts.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    transaction_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    value_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    reference: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)  # positive=credit, negative=debit
    type: Mapped[TransactionType] = mapped_column(
        Enum(TransactionType),
        nullable=False
    )
    balance_cents: Mapped[int | None] = mapped_column(Integer, nullable=True)
    raw_payload: Mapped[dict] = mapped_column(JSON, nullable=False)  # Original import data
    is_reconciled: Mapped[bool] = mapped_column(default=False, nullable=False, index=True)
    is_duplicate: Mapped[bool] = mapped_column(default=False, nullable=False, index=True)
    transaction_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)  # SHA256 hash for dedup
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False
    )

    # Relationships
    company = relationship("Company", back_populates="transactions")
    bank_account = relationship("BankAccount", back_populates="transactions")
    matches = relationship("Match", back_populates="bank_transaction", cascade="all, delete-orphan")

    # Index for efficient querying
    __table_args__ = (
        Index('idx_bank_tx_company_date', 'company_id', 'transaction_date'),
        Index('idx_bank_tx_account_date', 'bank_account_id', 'transaction_date'),
    )

    def __repr__(self) -> str:
        return f"<BankTransaction {self.reference or self.description}>"
