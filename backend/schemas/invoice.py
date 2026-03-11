"""Invoice schemas."""
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional
from uuid import UUID

from ..models.enums import InvoiceStatus


# Line Item Schemas
class InvoiceLineItemBase(BaseModel):
    """Invoice Line Item base schema."""
    description: str = Field(..., min_length=1)
    quantity: int = Field(..., gt=0)
    unitPriceCents: int = Field(..., ge=0)


class InvoiceLineItemCreate(InvoiceLineItemBase):
    """Invoice Line Item create schema."""
    pass


class InvoiceLineItemResponse(InvoiceLineItemBase):
    """Invoice Line Item response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    invoiceId: UUID
    totalCents: int
    createdAt: datetime


# Invoice Schemas
class InvoiceBase(BaseModel):
    """Invoice base schema."""
    number: str = Field(..., min_length=1, max_length=100)
    issueDate: datetime
    dueDate: datetime
    reference: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = None
    taxCents: int = Field(default=0, ge=0)


class InvoiceCreate(InvoiceBase):
    """Invoice create schema."""
    customerId: UUID
    lineItems: list[InvoiceLineItemCreate]


class InvoiceUpdate(BaseModel):
    """Invoice update schema."""
    number: Optional[str] = Field(None, min_length=1, max_length=100)
    customerId: Optional[UUID] = None
    issueDate: Optional[datetime] = None
    dueDate: Optional[datetime] = None
    status: Optional[InvoiceStatus] = None
    reference: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = None
    taxCents: Optional[int] = Field(None, ge=0)


class InvoiceResponse(InvoiceBase):
    """Invoice response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    companyId: UUID
    customerId: UUID
    customerName: Optional[str] = None
    status: InvoiceStatus
    subtotalCents: int
    taxCents: int
    totalCents: int
    amountPaidCents: int
    amountOutstandingCents: int
    pdfUrl: Optional[str] = None
    lineItems: list[InvoiceLineItemResponse] = []
    createdAt: datetime
    updatedAt: datetime


class InvoiceListResponse(BaseModel):
    """Invoice list response with pagination."""
    invoices: list[InvoiceResponse]
    pagination: "PaginationResponse"


# Import CSV Schema
class InvoiceImportResponse(BaseModel):
    """Invoice import response schema."""
    imported: int
    failed: int
    errors: list[str] = []
