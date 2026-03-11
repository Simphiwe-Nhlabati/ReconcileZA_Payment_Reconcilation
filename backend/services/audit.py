"""Audit logging service."""
from datetime import datetime
from typing import Any, Dict, Optional
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]

from ..models.audit_log import AuditLog
from ..models.user import User
from ..models.enums import AuditAction


class AuditService:
    """Service for audit logging."""
    
    @staticmethod
    async def log_action(
        db: AsyncSession,
        user: User,
        action: AuditAction | str,
        entity_type: str,
        entity_id: UUID,
        details: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        request_id: Optional[str] = None,
    ):
        """Log an audit action."""
        if isinstance(action, str):
            try:
                action = AuditAction(action)
            except ValueError:
                action = AuditAction.SETTINGS_UPDATED  # Default fallback
        
        audit_log = AuditLog(
            company_id=user.company_id,
            user_id=user.id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
            ip_address=ip_address,
            user_agent=user_agent,
            request_id=request_id,
        )
        
        db.add(audit_log)
        await db.commit()
