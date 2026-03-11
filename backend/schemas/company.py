"""Company and Bank Account schemas."""
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional
from uuid import UUID

from ..models.enums import StatementFormatType


# Company Schemas
class CompanyBase(BaseModel):
    """Company base schema."""
    name: str = Field(..., min_length=1, max_length=255)
    registrationNumber: Optional[str] = Field(None, max_length=100)
    taxNumber: Optional[str] = Field(None, max_length=50)


class CompanyCreate(CompanyBase):
    """Company create schema."""
    pass


class CompanyUpdate(BaseModel):
    """Company update schema."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    registrationNumber: Optional[str] = Field(None, max_length=100)
    taxNumber: Optional[str] = Field(None, max_length=50)


class CompanyResponse(CompanyBase):
    """Company response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    createdAt: datetime
    updatedAt: datetime


# Bank Account Schemas
class BankAccountBase(BaseModel):
    """Bank Account base schema."""
    bankName: str = Field(..., min_length=1, max_length=255)
    accountName: str = Field(..., min_length=1, max_length=255)
    accountNumber: str = Field(..., min_length=4, max_length=50)
    branchCode: Optional[str] = Field(None, max_length=20)
    currency: str = Field(default="ZAR", max_length=3)


class BankAccountCreate(BankAccountBase):
    """Bank Account create schema."""
    pass


class BankAccountUpdate(BaseModel):
    """Bank Account update schema."""
    bankName: Optional[str] = Field(None, min_length=1, max_length=255)
    accountName: Optional[str] = Field(None, min_length=1, max_length=255)
    branchCode: Optional[str] = Field(None, max_length=20)
    currency: Optional[str] = Field(None, max_length=3)
    isActive: Optional[bool] = None


class BankAccountResponse(BankAccountBase):
    """Bank Account response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    companyId: UUID
    statementFormatId: Optional[UUID] = None
    isActive: bool
    createdAt: datetime


# Statement Format Schemas
class StatementFormatBase(BaseModel):
    """Statement Format base schema."""
    formatType: StatementFormatType
    delimiter: Optional[str] = Field(None, max_length=10)
    dateColumn: str = Field(..., max_length=100)
    descriptionColumn: str = Field(..., max_length=100)
    amountColumn: str = Field(..., max_length=100)
    referenceColumn: Optional[str] = Field(None, max_length=100)
    balanceColumn: Optional[str] = Field(None, max_length=100)
    datePattern: Optional[str] = Field(None, max_length=100)
    amountPattern: Optional[str] = Field(None, max_length=100)


class StatementFormatCreate(StatementFormatBase):
    """Statement Format create schema."""
    bankAccountId: UUID


class StatementFormatResponse(StatementFormatBase):
    """Statement Format response schema."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    bankAccountId: UUID
    createdAt: datetime


# List Response Schemas
class CompanyListResponse(BaseModel):
    """Company list response schema."""
    companies: list[CompanyResponse]


class BankAccountListResponse(BaseModel):
    """Bank Account list response schema."""
    bankAccounts: list[BankAccountResponse]
