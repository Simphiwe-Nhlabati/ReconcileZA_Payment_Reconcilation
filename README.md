# ReconcileZA Backend

South African SME-focused fintech backend for near real-time payment reconciliation.

## Tech Stack

- **Framework**: Python + Nexios (ASGI)
- **Database**: PostgreSQL via asyncpg
- **ORM**: SQLAlchemy 2.x (async)
- **Auth**: JWT + RBAC
- **Real-time**: WebSockets

## Features

1. **Authentication & Multi-tenancy**
   - JWT-based authentication
   - Company workspace isolation
   - Role-based access control (Admin, Finance, Viewer)

2. **Company & Bank Account Setup**
   - Company profile management
   - Multiple bank accounts support
   - Statement format mapping (CSV/OFX)

3. **Customer Management**
   - POPIA-aware minimal PII storage
   - Tags and notes support

4. **Invoice Management**
   - Create/edit invoices with line items
   - CSV import support
   - Status tracking (Draft, Sent, Partially Paid, Paid, Overdue)

5. **Bank Transaction Ingestion**
   - CSV/OFX statement upload
   - Normalization to canonical schema
   - Duplicate protection with SHA-256 hashing

6. **Matching Engine**
   - Deterministic auto-matching
   - Confidence scoring
   - Partial payment support
   - Review queue for exceptions

7. **Real-Time Updates**
   - WebSocket-based live updates
   - Tenant-scoped channels

8. **Audit & Compliance**
   - Comprehensive audit logging
   - Request ID tracking
   - Tenant isolation enforcement

## Quick Start

### Prerequisites

- Python 3.10+
- PostgreSQL 14+
- uv (Python package manager)

### Installation

1. **Install dependencies**
   ```bash
   cd backend
   uv sync
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your settings
   ```

3. **Start PostgreSQL**
   ```bash
   # Using Docker
   docker run -d \
     -e POSTGRES_USER=postgres \
     -e POSTGRES_PASSWORD=postgres \
     -e POSTGRES_DB=reconcileza \
     -p 5432:5432 \
     postgres:15
   
   # Or use your local PostgreSQL installation
   ```

4. **Run migrations** (if using Alembic)
   ```bash
   uv run alembic upgrade head
   ```

5. **Start the server**
   ```bash
   # Development with auto-reload
   uv run nexios run --reload
   
   # Or with uvicorn directly
   uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

6. **Access the API**
   - API: http://localhost:8000/api/v1
   - Docs: http://localhost:8000/docs
   - Health: http://localhost:8000/health

## API Endpoints

### Authentication
- `POST /api/v1/auth/login` - Login
- `POST /api/v1/auth/signup` - Signup (creates company + user)
- `POST /api/v1/auth/logout` - Logout
- `POST /api/v1/auth/refresh` - Refresh access token
- `GET /api/v1/auth/me` - Get current user

### Company & Bank Accounts
- `GET /api/v1/companies` - List companies
- `GET /api/v1/companies/{id}` - Get company
- `PUT /api/v1/companies/{id}` - Update company
- `GET /api/v1/bank-accounts` - List bank accounts
- `POST /api/v1/bank-accounts` - Create bank account
- `PUT /api/v1/bank-accounts/{id}` - Update bank account
- `DELETE /api/v1/bank-accounts/{id}` - Delete bank account

### Customers
- `GET /api/v1/customers` - List customers
- `GET /api/v1/customers/{id}` - Get customer
- `POST /api/v1/customers` - Create customer
- `PUT /api/v1/customers/{id}` - Update customer
- `DELETE /api/v1/customers/{id}` - Delete customer

### Invoices
- `GET /api/v1/invoices` - List invoices
- `GET /api/v1/invoices/{id}` - Get invoice
- `POST /api/v1/invoices` - Create invoice
- `PUT /api/v1/invoices/{id}` - Update invoice
- `DELETE /api/v1/invoices/{id}` - Delete invoice
- `POST /api/v1/invoices/import` - Import invoices from CSV

### Transactions
- `GET /api/v1/transactions` - List transactions
- `POST /api/v1/transactions/import` - Import transactions from CSV/OFX

### Review Queue
- `GET /api/v1/review-queue` - List review queue items
- `POST /api/v1/matches` - Create manual match
- `POST /api/v1/matches/{id}/unmatch` - Unmatch transaction

### Reports
- `GET /api/v1/dashboard/stats` - Dashboard statistics
- `GET /api/v1/reports/reconciliation` - Reconciliation report
- `GET /api/v1/reports/export` - Export reconciled data (CSV)
- `GET /api/v1/audit-logs` - Audit logs

### WebSocket
- `WS /ws?token=<access_token>` - Real-time updates

## Project Structure

```
backend/
├── main.py                 # Application entry point
├── db/
│   ├── database.py         # Database configuration
│   └── __init__.py
├── models/
│   ├── user.py             # User, Company models
│   ├── bank_account.py     # BankAccount, StatementFormat
│   ├── customer.py         # Customer model
│   ├── invoice.py          # Invoice, InvoiceLineItem
│   ├── transaction.py      # BankTransaction model
│   ├── match.py            # Match, ReviewQueueItem
│   ├── audit_log.py        # AuditLog model
│   ├── enums.py            # Enum definitions
│   └── __init__.py
├── schemas/
│   ├── auth.py             # Auth schemas
│   ├── company.py          # Company/Bank schemas
│   ├── customer.py         # Customer schemas
│   ├── invoice.py          # Invoice schemas
│   ├── transaction.py      # Transaction schemas
│   ├── match.py            # Match/Review schemas
│   ├── report.py           # Report/Audit schemas
│   └── __init__.py
├── routers/
│   ├── auth.py             # Auth endpoints
│   ├── company.py          # Company/Bank endpoints
│   ├── customer.py         # Customer endpoints
│   ├── invoice.py          # Invoice endpoints
│   ├── transaction.py      # Transaction endpoints
│   ├── review.py           # Review queue endpoints
│   ├── report.py           # Reports/Dashboard endpoints
│   └── __init__.py
├── services/
│   ├── auth.py             # Auth service (JWT)
│   ├── audit.py            # Audit logging service
│   ├── transaction_ingestion.py  # CSV/OFX parsing
│   ├── matching_engine.py  # Matching logic
│   └── __init__.py
├── middleware/
│   ├── auth.py             # Auth middleware
│   ├── audit.py            # Audit middleware
│   └── __init__.py
├── websocket/
│   ├── service.py          # WebSocket service
│   └── __init__.py
├── tests/
├── .env
├── .env.example
├── pyproject.toml
└── README.md
```

## Development

### Running Tests

```bash
uv run pytest
```

### Code Style

```bash
# Format code
uv run black .

# Lint code
uv run ruff check .
```

## Security Considerations

1. **Change the SECRET_KEY** in production (min 32 characters)
2. **Use HTTPS** in production
3. **Enable CORS** only for trusted origins
4. **Rotate JWT keys** periodically
5. **Implement rate limiting** for auth endpoints
6. **Use connection pooling** for database

## License

Proprietary - ReconcileZA
