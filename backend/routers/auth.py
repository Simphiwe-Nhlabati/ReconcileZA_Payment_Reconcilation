"""Authentication router."""
from nexios import NexiosApp, Depend, Context  # type: ignore[import]
from nexios.http import Request, Response, HTTPException  # type: ignore[import]
from sqlalchemy import select  # type: ignore[import]
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from datetime import datetime
import uuid

from ..db import get_db, settings
from ..models.user import User, Company
from ..models.enums import UserRole
from ..schemas.auth import (
    LoginRequest,
    LoginResponse,
    SignupRequest,
    SignupResponse,
    UserResponse,
    RefreshTokenRequest,
)
from ..services.auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    verify_token,
)
from ..middleware.auth import get_current_user


router = NexiosApp()


@router.post("/login")
async def login(request: Request, response: Response, data: LoginRequest, db: AsyncSession = Depend(get_db)):
    """Login endpoint."""
    # Find user by email
    result = await db.execute(
        select(User).where(User.email == data.email.lower())
    )
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is inactive")
    
    # Update last login
    user.last_login_at = datetime.utcnow()
    await db.commit()
    
    # Generate tokens
    access_token = create_access_token(
        user_id=user.id,
        email=user.email,
        company_id=user.company_id,
        role=user.role.value
    )
    refresh_token = create_refresh_token(user_id=user.id)
    
    return response.json(LoginResponse(
        user=UserResponse(
            id=user.id,
            email=user.email,
            name=user.name,
            role=user.role,
            companyId=user.company_id,
            createdAt=user.created_at,
            lastLoginAt=user.last_login_at,
        ),
        token=access_token,
        refreshToken=refresh_token,
    ))


@router.post("/signup")
async def signup(request: Request, response: Response, data: SignupRequest, db: AsyncSession = Depend(get_db)):
    """Signup endpoint - creates company and user."""
    # Check if email already exists
    result = await db.execute(
        select(User).where(User.email == data.email.lower())
    )
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create company
    company = Company(
        name=data.companyName,
    )
    db.add(company)
    await db.flush()  # Get company ID
    
    # Create user
    user = User(
        company_id=company.id,
        email=data.email.lower(),
        name=data.name,
        password_hash=get_password_hash(data.password),
        role=UserRole.ADMIN,  # First user is admin
        is_active=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    await db.refresh(company)
    
    # Generate tokens
    access_token = create_access_token(
        user_id=user.id,
        email=user.email,
        company_id=company.id,
        role=user.role.value
    )
    refresh_token = create_refresh_token(user_id=user.id)
    
    return response.json(SignupResponse(
        user=UserResponse(
            id=user.id,
            email=user.email,
            name=user.name,
            role=user.role,
            companyId=company.id,
            createdAt=user.created_at,
            lastLoginAt=user.last_login_at,
        ),
        token=access_token,
        refreshToken=refresh_token,
    ))


@router.post("/logout")
async def logout(request: Request, response: Response, user: User = Depend(get_current_user)):
    """Logout endpoint."""
    # In a real app, you might invalidate the token or add it to a blacklist
    return response.json({"message": "Logged out successfully"})


@router.post("/refresh")
async def refresh_token(request: Request, response: Response, data: RefreshTokenRequest):
    """Refresh access token endpoint."""
    payload = verify_token(data.refreshToken, "refresh")
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    
    # Get fresh user data
    async for db in get_db():
        result = await db.execute(
            select(User).where(User.id == uuid.UUID(payload.sub))
        )
        user = result.scalar_one_or_none()
        
        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="User not found or inactive")
        
        # Generate new access token
        access_token = create_access_token(
            user_id=user.id,
            email=user.email,
            company_id=user.company_id,
            role=user.role.value
        )
        
        return response.json({
            "token": access_token,
            "user": UserResponse(
                id=user.id,
                email=user.email,
                name=user.name,
                role=user.role,
                companyId=user.company_id,
                createdAt=user.created_at,
                lastLoginAt=user.last_login_at,
            )
        })


@router.get("/me")
async def get_current_user_info(request: Request, response: Response, user: User = Depend(get_current_user)):
    """Get current user info."""
    return response.json(UserResponse(
        id=user.id,
        email=user.email,
        name=user.name,
        role=user.role,
        companyId=user.company_id,
        createdAt=user.created_at,
        lastLoginAt=user.last_login_at,
    ))
