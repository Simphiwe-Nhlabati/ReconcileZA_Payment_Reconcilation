"""Match and Review Queue models."""
import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Enum, Integer, Text, Numeric, Float  # type: ignore[import]
from sqlalchemy.orm import Mapped, mapped_column, relationship  # type: ignore[import]
from sqlalchemy.dialects.postgresql import UUID  # type: ignore[import]

from .enums import MatchStatus, MatchType, ReviewReason, Priority
from ..db import Base


class Match(Base):
    """Match model - links bank transactions to invoices."""
    __tablename__ = "matches"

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
    bank_transaction_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("bank_transactions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        unique=True  # One-to-one for now (can be extended for split allocations)
    )
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("invoices.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    status: Mapped[MatchStatus] = mapped_column(
        Enum(MatchStatus),
        default=MatchStatus.MATCHED,
        nullable=False,
        index=True
    )
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)  # 0.0 to 1.0
    matched_amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    remaining_amount_cents: Mapped[int | None] = mapped_column(Integer, nullable=True)
    match_type: Mapped[MatchType] = mapped_column(
        Enum(MatchType),
        default=MatchType.AUTO,
        nullable=False
    )
    matched_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    matched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False
    )

    # Relationships
    company = relationship("Company", back_populates="matches")
    bank_transaction = relationship("BankTransaction", back_populates="matches")
    invoice = relationship("Invoice", back_populates="matches")

    def __repr__(self) -> str:
        return f"<Match {self.id}>"


class ReviewQueueItem(Base):
    """Review Queue Item model - transactions requiring manual review."""
    __tablename__ = "review_queue"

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
    bank_transaction_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("bank_transactions.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True
    )
    reason: Mapped[ReviewReason] = mapped_column(
        Enum(ReviewReason),
        nullable=False,
        index=True
    )
    priority: Mapped[Priority] = mapped_column(
        Enum(Priority),
        default=Priority.MEDIUM,
        nullable=False,
        index=True
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    resolved: Mapped[bool] = mapped_column(default=False, nullable=False, index=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    flagged_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False
    )

    def __repr__(self) -> str:
        return f"<ReviewQueueItem {self.id}>"
