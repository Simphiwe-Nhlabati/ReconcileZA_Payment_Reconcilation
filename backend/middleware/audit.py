"""Audit logging middleware."""
import uuid
from datetime import datetime
from typing import Callable, Awaitable
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]

from ..models.audit_log import AuditLog
from ..models.enums import AuditAction


class AuditMiddleware:
    """Middleware for audit logging."""
    
    def __init__(self, app):
        self.app = app
    
    async def __call__(self, request, response, call_next: Callable[[], Awaitable[None]]):
        """Process request and log audit events."""
        # Generate request ID
        request_id = str(uuid.uuid4())
        request.state.request_id = request_id
        
        # Process request
        await call_next()
        
        # Log audit event for sensitive operations
        if request.method in ["POST", "PUT", "DELETE", "PATCH"]:
            await self.log_audit_event(request, request_id)
    
    async def log_audit_event(self, request, request_id: str):
        """Log an audit event for the request."""
        try:
            # Get user from request
            user = getattr(request, 'user', None)
            if not user:
                return
            
            # Get DB session
            db: AsyncSession = request.state.get('db')
            if not db:
                return
            
            # Determine action from path
            action = self.get_action_from_path(request.url.path)
            if not action:
                return
            
            # Create audit log entry
            audit_log = AuditLog(
                company_id=user.company_id,
                user_id=user.id,
                action=action,
                entity_type=self.get_entity_type_from_path(request.url.path),
                entity_id=self.get_entity_id_from_path(request.url.path) or uuid.uuid4(),
                ip_address=request.client.host if request.client else None,
                user_agent=request.headers.get('user-agent'),
                request_id=request_id,
            )
            
            db.add(audit_log)
            await db.commit()
            
        except Exception as e:
            # Don't fail the request if audit logging fails
            print(f"Audit logging error: {e}")
    
    def get_action_from_path(self, path: str) -> AuditAction | None:
        """Map path to audit action."""
        path_lower = path.lower()
        
        if '/invoices' in path_lower:
            if 'import' in path_lower:
                return AuditAction.TRANSACTION_IMPORTED
            return AuditAction.INVOICE_CREATED  # Simplified
        elif '/customers' in path_lower:
            return AuditAction.CUSTOMER_CREATED  # Simplified
        elif '/matches' in path_lower:
            if 'unmatch' in path_lower:
                return AuditAction.MANUAL_UNMATCH
            return AuditAction.MANUAL_MATCH
        elif '/transactions' in path_lower:
            return AuditAction.TRANSACTION_IMPORTED
        
        return None
    
    def get_entity_type_from_path(self, path: str) -> str:
        """Get entity type from path."""
        if '/invoices' in path:
            return 'invoice'
        elif '/customers' in path:
            return 'customer'
        elif '/matches' in path:
            return 'match'
        elif '/transactions' in path:
            return 'transaction'
        elif '/bank-accounts' in path:
            return 'bank_account'
        return 'unknown'
    
    def get_entity_id_from_path(self, path: str) -> uuid.UUID | None:
        """Extract entity ID from path."""
        parts = path.strip('/').split('/')
        # Look for UUID in path
        for part in parts:
            try:
                return uuid.UUID(part)
            except ValueError:
                continue
        return None
