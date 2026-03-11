"""Authentication middleware for Nexios."""
from nexios.auth.middleware import AuthenticationMiddleware  # type: ignore[import]
from nexios.auth.backends.jwt import JWTAuthBackend  # type: ignore[import]
from nexios.dependecies import Context  # type: ignore[import]
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from sqlalchemy import select  # type: ignore[import]
from typing import Optional
import uuid

from ..models.user import User
from ..services.auth import verify_token, decode_token
from ..db import get_db


class ReconcileZAAuthBackend(JWTAuthBackend):
    """Custom JWT auth backend for ReconcileZA."""
    
    async def authenticate(self, request, token: str) -> Optional[User]:
        """Authenticate a JWT token and return the user."""
        # First verify the token
        payload = verify_token(token, "access")
        if not payload:
            return None
        
        # Get DB session from context or create new one
        try:
            ctx = Context()
            request_ctx = ctx.request
            db: AsyncSession = request_ctx.state.get("db")
            
            if not db:
                # Fallback: create new session
                async for db in get_db():
                    break
            
            # Get user from database
            result = await db.execute(
                select(User).where(User.id == uuid.UUID(payload.sub))
            )
            user = result.scalar_one_or_none()
            
            if user and user.is_active:
                # Update last login
                from datetime import datetime
                user.last_login_at = datetime.utcnow()
                await db.commit()
                return user
            
        except Exception as e:
            print(f"Auth error: {e}")
            pass
        
        return None


# Create auth middleware instance
auth_middleware = AuthenticationMiddleware(
    backend=ReconcileZAAuthBackend(),
    user_model=User
)


def get_current_user(ctx=Context()) -> Optional[User]:
    """Dependency to get current authenticated user."""
    request = ctx.request
    return getattr(request, 'user', None)


def require_auth(ctx=Context()) -> User:
    """Dependency that requires authentication."""
    user = get_current_user(ctx)
    if not user:
        from nexios.http import HTTPException
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


def require_role(*allowed_roles):
    """Dependency that requires a specific role."""
    def role_checker(ctx=Context()) -> User:
        user = require_auth(ctx)
        if user.role.value not in allowed_roles:
            from nexios.http import HTTPException
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return role_checker


def get_current_company(ctx=Context()) -> uuid.UUID:
    """Dependency to get current user's company ID."""
    user = require_auth(ctx)
    return user.company_id
