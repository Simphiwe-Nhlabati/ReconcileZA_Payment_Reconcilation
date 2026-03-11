"""Audit Log and Report schemas."""
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional, Dict, Any
from uuid import UUID

from ..models.enums import AuditAction


# Audit Log Schemas
class AuditLogBase(BaseModel):
    """Audit Log base schema."""
    action: AuditAction
    entityType: str
    entityId: UUID
    details: Optional[Dict[str, Any]] = None


class AuditLogResponse(AuditLogBase):
    """Audit Log response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    companyId: UUID
    userId: Optional[UUID] = None
    userName: Optional[str] = None
    userEmail: Optional[str] = None
    ipAddress: Optional[str] = None
    userAgent: Optional[str] = None
    requestId: Optional[str] = None
    createdAt: datetime


class AuditLogFilter(BaseModel):
    """Audit Log filter schema."""
    page: int = Field(default=1, ge=1)
    pageSize: int = Field(default=20, ge=1, le=100)
    action: Optional[AuditAction] = None
    userId: Optional[UUID] = None
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None


class AuditLogListResponse(BaseModel):
    """Audit Log list response with pagination."""
    auditLogs: list[AuditLogResponse]
    pagination: "PaginationResponse"


# Report Schemas
class ReconciliationSummary(BaseModel):
    """Reconciliation summary schema."""
    period: str
    totalTransactions: int
    reconciledTransactions: int
    unmatchedTransactions: int
    totalAmountCents: int
    reconciledAmountCents: int
    discrepancies: int


class ReconciliationReportRequest(BaseModel):
    """Reconciliation report request schema."""
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    period: str = Field(default="monthly", pattern="^(daily|weekly|monthly)$")


class ReconciliationReportResponse(BaseModel):
    """Reconciliation report response schema."""
    summaries: list[ReconciliationSummary]
    generatedAt: datetime = Field(default_factory=datetime.utcnow)


# Dashboard Stats Schema
class DashboardStatsResponse(BaseModel):
    """Dashboard statistics response schema."""
    totalInvoices: int
    totalCustomers: int
    totalTransactions: int
    reconciledCount: int
    pendingReview: int
    overdueCount: int
    paidCount: int
    partiallyPaidCount: int
    totalOutstandingCents: int
    totalRevenueCents: int


# Import PaginationResponse
from .customer import PaginationResponse
