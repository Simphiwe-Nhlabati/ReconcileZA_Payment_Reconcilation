# ReconcileZA - Full Stack Integration Guide

## Overview

ReconcileZA is a South African SME-focused fintech application for near real-time payment reconciliation.

**Frontend**: Solid.js + Vite  
**Backend**: Python + Nexios (ASGI)  
**Database**: PostgreSQL  
**Real-time**: WebSockets

---

## Quick Start

### 1. Start PostgreSQL

```bash
# Using Docker
docker run -d \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=reconcileza \
  -p 5432:5432 \
  postgres:15
```

### 2. Start Backend

```bash
cd backend

# Install dependencies (if not done)
uv sync

# Start with auto-reload
uv run nexios run --reload
# OR
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Backend will be available at:
- API: http://localhost:8000/api/v1
- Docs: http://localhost:8000/docs
- WebSocket: ws://localhost:8000/ws

### 3. Start Frontend

```bash
cd frontend

# Install dependencies (if not done)
bun install

# Start development server
bun run dev
```

Frontend will be available at: http://localhost:5173

---

## API Integration

### Environment Variables

**Frontend** (`.env`):
```env
VITE_API_URL=http://localhost:8000/api/v1
VITE_WS_URL=ws://localhost:8000/ws
```

**Backend** (`.env`):
```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/reconcileza
SECRET_KEY=your-super-secret-key-min-32-characters-long
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Authentication Flow

1. **Signup** - Creates company + admin user
   ```typescript
   POST /api/v1/auth/signup
   Body: { email, password, name, companyName }
   Response: { user, token, refreshToken }
   ```

2. **Login** - Get access token
   ```typescript
   POST /api/v1/auth/login
   Body: { email, password }
   Response: { user, token, refreshToken }
   ```

3. **Auto-auth** - Token stored in localStorage, automatically included in requests

### Key API Endpoints

| Feature | Method | Endpoint | Description |
|---------|--------|----------|-------------|
| **Auth** |
| Login | POST | `/auth/login` | User login |
| Signup | POST | `/auth/signup` | Create account |
| Logout | POST | `/auth/logout` | User logout |
| Me | GET | `/auth/me` | Current user |
| **Company** |
| List Companies | GET | `/companies` | Get companies |
| Update Company | PUT | `/companies/{id}` | Update company |
| **Bank Accounts** |
| List | GET | `/bank-accounts` | Get accounts |
| Create | POST | `/bank-accounts` | Add account |
| Update | PUT | `/bank-accounts/{id}` | Update account |
| Delete | DELETE | `/bank-accounts/{id}` | Delete account |
| **Customers** |
| List | GET | `/customers?page=1&pageSize=10` | List customers |
| Create | POST | `/customers` | Add customer |
| Update | PUT | `/customers/{id}` | Update customer |
| Delete | DELETE | `/customers/{id}` | Delete customer |
| **Invoices** |
| List | GET | `/invoices?page=1&status=sent` | List invoices |
| Create | POST | `/invoices` | Create invoice |
| Import CSV | POST | `/invoices/import` | Import from CSV |
| **Transactions** |
| List | GET | `/transactions?bankAccountId=xxx` | List transactions |
| Import | POST | `/transactions/import` | Upload statement |
| **Review Queue** |
| List | GET | `/review-queue` | Get review items |
| Match | POST | `/matches` | Manual match |
| Unmatch | POST | `/matches/{id}/unmatch` | Unmatch |
| **Reports** |
| Dashboard Stats | GET | `/dashboard/stats` | KPIs |
| Reconciliation | GET | `/reports/reconciliation` | Report |
| Export | GET | `/reports/export` | CSV export |
| Audit Logs | GET | `/audit-logs` | Audit trail |

### WebSocket Events

Connect to: `ws://localhost:8000/ws?token=<access_token>`

**Events received**:
- `import_completed` - Statement import finished
- `match_created` - New match created
- `review_required` - Item needs review
- `alert` - Anomaly detected
- `invoice_updated` - Invoice changed
- `customer_updated` - Customer changed

---

## Testing the Integration

### 1. Test Authentication

```bash
# Signup
curl -X POST http://localhost:8000/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "password123",
    "name": "Admin User",
    "companyName": "Test Company"
  }'
```

### 2. Test Protected Endpoint

```bash
# Get current user
curl http://localhost:8000/api/v1/auth/me \
  -H "Authorization: Bearer <your-token>"
```

### 3. Test WebSocket

```javascript
const ws = new WebSocket('ws://localhost:8000/ws?token=YOUR_TOKEN');
ws.onmessage = (event) => console.log('Event:', JSON.parse(event.data));
```

---

## Troubleshooting

### CORS Errors

**Backend**: Ensure CORS origins include frontend URL
```env
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Connection Refused

1. Check backend is running: `curl http://localhost:8000/health`
2. Check PostgreSQL is running: `docker ps | grep postgres`

### Authentication Issues

1. Clear localStorage
2. Re-login
3. Check token expiration (30 minutes default)

### Database Errors

```bash
# Reset database (development only!)
docker stop postgres && docker rm postgres
docker run -d \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=reconcileza \
  -p 5432:5432 \
  postgres:15
```

---

## Development Workflow

1. **Backend changes**: Auto-reload enabled with `--reload`
2. **Frontend changes**: Vite HMR (Hot Module Replacement)
3. **Database changes**: Models auto-create on startup (dev mode)

---

## Production Deployment

### Backend

```bash
# Production server
uv run uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
```

### Frontend

```bash
# Build for production
bun run build

# Serve static files
bun run preview
```

### Environment Variables (Production)

**Backend**:
- Change `SECRET_KEY`
- Set `DEBUG=false`
- Configure production database URL
- Set proper `CORS_ORIGINS`

**Frontend**:
- Update `VITE_API_URL` to production API
- Update `VITE_WS_URL` to production WebSocket

---

## License

Proprietary - ReconcileZA
