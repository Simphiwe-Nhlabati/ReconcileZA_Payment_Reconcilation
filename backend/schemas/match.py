"""Match and Review Queue schemas."""
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional
from uuid import UUID

from ..models.enums import MatchStatus, MatchType, ReviewReason, Priority


# Match Schemas
class MatchBase(BaseModel):
    """Match base schema."""
    matchedAmountCents: int = Field(..., gt=0)
    notes: Optional[str] = None


class MatchCreate(MatchBase):
    """Match create schema."""
    bankTransactionId: UUID
    invoiceId: UUID


class MatchUpdate(BaseModel):
    """Match update schema."""
    status: Optional[MatchStatus] = None
    matchedAmountCents: Optional[int] = Field(None, gt=0)
    notes: Optional[str] = None


class MatchResponse(MatchBase):
    """Match response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    companyId: UUID
    bankTransactionId: UUID
    invoiceId: UUID
    status: MatchStatus
    confidenceScore: Optional[float] = None
    remainingAmountCents: Optional[int] = None
    matchType: MatchType
    matchedBy: Optional[UUID] = None
    matchedAt: datetime
    createdAt: datetime


# Review Queue Schemas
class ReviewQueueItemResponse(BaseModel):
    """Review Queue Item response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    companyId: UUID
    bankTransaction: "BankTransactionResponse"
    reason: ReviewReason
    priority: Priority
    notes: Optional[str] = None
    resolved: bool
    resolvedAt: Optional[datetime] = None
    resolvedBy: Optional[UUID] = None
    flaggedAt: datetime


class ReviewQueueFilter(BaseModel):
    """Review Queue filter schema."""
    page: int = Field(default=1, ge=1)
    pageSize: int = Field(default=10, ge=1, le=100)
    reason: Optional[ReviewReason] = None
    priority: Optional[Priority] = None


class ReviewQueueListResponse(BaseModel):
    """Review Queue list response with pagination."""
    items: list[ReviewQueueItemResponse]
    pagination: "PaginationResponse"


# Unmatch schema
class UnmatchRequest(BaseModel):
    """Unmatch request schema."""
    reason: Optional[str] = None


# Import PaginationResponse to avoid circular imports
from .customer import PaginationResponse

# Forward reference for BankTransactionResponse
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from .transaction import BankTransactionResponse
