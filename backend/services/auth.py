"""Authentication service with JWT support."""
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from uuid import UUID

from ..db import settings
from ..schemas.auth import TokenPayload


# Argon2id password hasher with secure defaults
pwd_context = PasswordHasher(
    time_cost=3,        # Number of iterations
    memory_cost=65536,  # 64 MB memory
    parallelism=4,      # Parallel threads
    hash_len=32,        # Hash length
    salt_len=16,        # Salt length
    type=2              # argon2id
)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against an Argon2id hash."""
    try:
        pwd_context.verify(hashed_password, plain_password)
        return True
    except (VerifyMismatchError, VerificationError):
        return False


def get_password_hash(password: str) -> str:
    """Hash a password using Argon2id."""
    return pwd_context.hash(password)


def create_access_token(
    user_id: UUID,
    email: str,
    company_id: UUID,
    role: str,
    expires_delta: Optional[timedelta] = None
) -> str:
    """Create a JWT access token."""
    now = datetime.utcnow()
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    
    payload = TokenPayload(
        sub=str(user_id),
        email=email,
        company_id=str(company_id),
        role=role,
        exp=int(expire.timestamp()),
        iat=int(now.timestamp()),
        type="access"
    )
    
    return jwt.encode(payload.dict(), settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(
    user_id: UUID,
    expires_delta: Optional[timedelta] = None
) -> str:
    """Create a JWT refresh token."""
    now = datetime.utcnow()
    expire = now + (expires_delta or timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS))
    
    payload = TokenPayload(
        sub=str(user_id),
        email="",
        company_id="",
        role="",
        exp=int(expire.timestamp()),
        iat=int(now.timestamp()),
        type="refresh"
    )
    
    return jwt.encode(payload.dict(), settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> Optional[TokenPayload]:
    """Decode and validate a JWT token."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return TokenPayload(**payload)
    except JWTError:
        return None


def verify_token(token: str, token_type: str = "access") -> Optional[TokenPayload]:
    """Verify a token and check its type."""
    payload = decode_token(token)
    if payload and payload.type == token_type:
        return payload
    return None
