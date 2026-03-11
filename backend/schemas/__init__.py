"""Schemas package - all Pydantic schemas."""
from .auth import (
    LoginRequest,
    LoginResponse,
    SignupRequest,
    SignupResponse,
    RefreshTokenRequest,
    UserResponse,
    TokenPayload,
)

from .company import (
    CompanyBase,
    CompanyCreate,
    CompanyUpdate,
    CompanyResponse,
    CompanyListResponse,
    BankAccountBase,
    BankAccountCreate,
    BankAccountUpdate,
    BankAccountResponse,
    BankAccountListResponse,
    StatementFormatBase,
    StatementFormatCreate,
    StatementFormatResponse,
)

from .customer import (
    CustomerBase,
    CustomerCreate,
    CustomerUpdate,
    CustomerResponse,
    CustomerListResponse,
    PaginationResponse,
)

from .invoice import (
    InvoiceLineItemBase,
    InvoiceLineItemCreate,
    InvoiceLineItemResponse,
    InvoiceBase,
    InvoiceCreate,
    InvoiceUpdate,
    InvoiceResponse,
    InvoiceListResponse,
    InvoiceImportResponse,
)

from .transaction import (
    BankTransactionBase,
    BankTransactionCreate,
    BankTransactionResponse,
    BankTransactionListResponse,
    TransactionImportResponse,
    TransactionImportRequest,
    TransactionFilter,
)

from .match import (
    MatchBase,
    MatchCreate,
    MatchUpdate,
    MatchResponse,
    ReviewQueueItemResponse,
    ReviewQueueFilter,
    ReviewQueueListResponse,
    UnmatchRequest,
)

from .report import (
    AuditLogBase,
    AuditLogResponse,
    AuditLogFilter,
    AuditLogListResponse,
    ReconciliationSummary,
    ReconciliationReportRequest,
    ReconciliationReportResponse,
    DashboardStatsResponse,
)

__all__ = [
    # Auth
    "LoginRequest",
    "LoginResponse",
    "SignupRequest",
    "SignupResponse",
    "RefreshTokenRequest",
    "UserResponse",
    "TokenPayload",
    # Company
    "CompanyBase",
    "CompanyCreate",
    "CompanyUpdate",
    "CompanyResponse",
    "CompanyListResponse",
    "BankAccountBase",
    "BankAccountCreate",
    "BankAccountUpdate",
    "BankAccountResponse",
    "BankAccountListResponse",
    "StatementFormatBase",
    "StatementFormatCreate",
    "StatementFormatResponse",
    # Customer
    "CustomerBase",
    "CustomerCreate",
    "CustomerUpdate",
    "CustomerResponse",
    "CustomerListResponse",
    "PaginationResponse",
    # Invoice
    "InvoiceLineItemBase",
    "InvoiceLineItemCreate",
    "InvoiceLineItemResponse",
    "InvoiceBase",
    "InvoiceCreate",
    "InvoiceUpdate",
    "InvoiceResponse",
    "InvoiceListResponse",
    "InvoiceImportResponse",
    # Transaction
    "BankTransactionBase",
    "BankTransactionCreate",
    "BankTransactionResponse",
    "BankTransactionListResponse",
    "TransactionImportResponse",
    "TransactionImportRequest",
    "TransactionFilter",
    # Match
    "MatchBase",
    "MatchCreate",
    "MatchUpdate",
    "MatchResponse",
    "ReviewQueueItemResponse",
    "ReviewQueueFilter",
    "ReviewQueueListResponse",
    "UnmatchRequest",
    # Report
    "AuditLogBase",
    "AuditLogResponse",
    "AuditLogFilter",
    "AuditLogListResponse",
    "ReconciliationSummary",
    "ReconciliationReportRequest",
    "ReconciliationReportResponse",
    "DashboardStatsResponse",
]
