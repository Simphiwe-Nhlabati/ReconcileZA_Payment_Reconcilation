"""Customer schemas."""
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from datetime import datetime
from typing import Optional
from uuid import UUID


class CustomerBase(BaseModel):
    """Customer base schema."""
    name: str = Field(..., min_length=1, max_length=255)
    email: Optional[EmailStr] = Field(None, max_length=255)
    phone: Optional[str] = Field(None, max_length=50)
    registrationNumber: Optional[str] = Field(None, max_length=100)
    tags: list[str] = Field(default_factory=list)
    notes: Optional[str] = Field(None)


class CustomerCreate(CustomerBase):
    """Customer create schema."""
    pass


class CustomerUpdate(BaseModel):
    """Customer update schema."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    email: Optional[EmailStr] = Field(None, max_length=255)
    phone: Optional[str] = Field(None, max_length=50)
    registrationNumber: Optional[str] = Field(None, max_length=100)
    tags: Optional[list[str]] = None
    notes: Optional[str] = None
    isActive: Optional[bool] = None


class CustomerResponse(CustomerBase):
    """Customer response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    companyId: UUID
    isActive: bool
    createdAt: datetime
    updatedAt: datetime


class CustomerListResponse(BaseModel):
    """Customer list response with pagination."""
    customers: list[CustomerResponse]
    pagination: "PaginationResponse"


class PaginationResponse(BaseModel):
    """Pagination response schema."""
    page: int
    pageSize: int
    total: int
    totalPages: int
