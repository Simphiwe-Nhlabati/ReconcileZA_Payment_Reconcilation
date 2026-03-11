"""Authentication schemas."""
from pydantic import BaseModel, EmailStr, Field
from datetime import datetime
from typing import Optional
from uuid import UUID

from ..models.enums import UserRole


# Request Schemas
class LoginRequest(BaseModel):
    """Login request schema."""
    email: EmailStr
    password: str = Field(..., min_length=8)


class SignupRequest(BaseModel):
    """Signup request schema."""
    email: EmailStr
    password: str = Field(..., min_length=8)
    name: str = Field(..., min_length=1)
    companyName: str = Field(..., min_length=1)


class RefreshTokenRequest(BaseModel):
    """Refresh token request schema."""
    refreshToken: str


# Response Schemas
class UserResponse(BaseModel):
    """User response schema."""
    id: UUID
    email: str
    name: str
    role: UserRole
    companyId: UUID
    createdAt: datetime
    lastLoginAt: Optional[datetime] = None

    class Config:
        from_attributes = True


class LoginResponse(BaseModel):
    """Login response schema."""
    user: UserResponse
    token: str
    refreshToken: str


class SignupResponse(BaseModel):
    """Signup response schema (same as login)."""
    user: UserResponse
    token: str
    refreshToken: str


# Token payload for JWT
class TokenPayload(BaseModel):
    """JWT token payload."""
    sub: str  # User ID
    email: str
    company_id: str
    role: str
    exp: int  # Expiration time
    iat: int  # Issued at
    type: str = "access"  # Token type: access or refresh
