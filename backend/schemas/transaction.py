"""Bank Transaction schemas."""
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional, Dict, Any
from uuid import UUID

from ..models.enums import TransactionType


class BankTransactionBase(BaseModel):
    """Bank Transaction base schema."""
    transactionDate: datetime
    valueDate: Optional[datetime] = None
    description: str = Field(..., max_length=500)
    reference: Optional[str] = Field(None, max_length=255)
    amountCents: int
    type: TransactionType


class BankTransactionCreate(BankTransactionBase):
    """Bank Transaction create schema."""
    bankAccountId: UUID
    rawPayload: Dict[str, Any] = Field(default_factory=dict)


class BankTransactionResponse(BankTransactionBase):
    """Bank Transaction response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    companyId: UUID
    bankAccountId: str
    balanceCents: Optional[int] = None
    isReconciled: bool
    isDuplicate: bool
    transactionHash: Optional[str] = None
    createdAt: datetime


class BankTransactionListResponse(BaseModel):
    """Bank Transaction list response with pagination."""
    transactions: list[BankTransactionResponse]
    pagination: "PaginationResponse"


# Import schemas
class TransactionImportResponse(BaseModel):
    """Transaction import response schema."""
    transactionCount: int
    duplicateCount: int
    failedCount: int
    errors: list[str] = []


class TransactionImportRequest(BaseModel):
    """Transaction import request schema."""
    bankAccountId: UUID


# Filter schemas
class TransactionFilter(BaseModel):
    """Transaction filter schema."""
    page: int = Field(default=1, ge=1)
    pageSize: int = Field(default=20, ge=1, le=100)
    bankAccountId: Optional[UUID] = None
    isReconciled: Optional[bool] = None
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    search: Optional[str] = None
