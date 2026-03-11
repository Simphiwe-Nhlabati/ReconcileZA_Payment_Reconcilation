"""Common enums and types for models."""
import enum


class UserRole(str, enum.Enum):
    """User role enumeration."""
    ADMIN = "admin"
    FINANCE = "finance"
    VIEWER = "viewer"


class InvoiceStatus(str, enum.Enum):
    """Invoice status enumeration."""
    DRAFT = "draft"
    SENT = "sent"
    PARTIALLY_PAID = "partially_paid"
    PAID = "paid"
    OVERDUE = "overdue"


class TransactionType(str, enum.Enum):
    """Bank transaction type enumeration."""
    CREDIT = "credit"
    DEBIT = "debit"


class MatchStatus(str, enum.Enum):
    """Match status enumeration."""
    MATCHED = "matched"
    PARTIAL = "partial"
    UNMATCHED = "unmatched"
    REVIEW_REQUIRED = "review_required"


class MatchType(str, enum.Enum):
    """Match type enumeration."""
    AUTO = "auto"
    MANUAL = "manual"


class ReviewReason(str, enum.Enum):
    """Review queue reason enumeration."""
    UNMATCHED = "unmatched"
    LOW_CONFIDENCE = "low_confidence"
    DUPLICATE_REFERENCE = "duplicate_reference"
    OVER_PAYMENT = "over_payment"
    UNDER_PAYMENT = "under_payment"
    AMOUNT_MISMATCH = "amount_mismatch"


class Priority(str, enum.Enum):
    """Priority enumeration."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class AuditAction(str, enum.Enum):
    """Audit action enumeration."""
    LOGIN = "login"
    LOGOUT = "logout"
    INVOICE_CREATED = "invoice_created"
    INVOICE_UPDATED = "invoice_updated"
    INVOICE_DELETED = "invoice_deleted"
    CUSTOMER_CREATED = "customer_created"
    CUSTOMER_UPDATED = "customer_updated"
    CUSTOMER_DELETED = "customer_deleted"
    TRANSACTION_IMPORTED = "transaction_imported"
    MATCH_CREATED = "match_created"
    MATCH_UPDATED = "match_updated"
    MATCH_DELETED = "match_deleted"
    MANUAL_MATCH = "manual_match"
    MANUAL_UNMATCH = "manual_unmatch"
    ROLE_CHANGED = "role_changed"
    SETTINGS_UPDATED = "settings_updated"


class StatementFormatType(str, enum.Enum):
    """Statement format type enumeration."""
    CSV = "csv"
    OFX = "ofx"
