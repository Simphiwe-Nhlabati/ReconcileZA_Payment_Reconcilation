# Frontend-Backend API Integration

## Overview

This document shows how the ReconcileZA frontend integrates with the backend APIs.

---

## Configuration

### Frontend Environment (`.env`)
```env
VITE_API_URL=http://localhost:8000/api/v1
VITE_WS_URL=ws://localhost:8000/ws
```

### Backend Environment (`.env`)
```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/reconcileza
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```

---

## API Client Structure

**Location**: `frontend/src/lib/api.ts`

The API client handles:
- Base URL configuration
- JWT token management
- Automatic auth header injection
- 401 handling (auto-logout)
- Error handling

### Key Functions

```typescript
// Generic request handler
async function apiRequest<T>(endpoint: string, options: RequestInit): Promise<T>

// Auth functions
login(credentials) → LoginResponse
signup(data) → LoginResponse
logout() → void
getCurrentUser() → User

// Resource functions
getCompanies() → { companies: [] }
getBankAccounts() → { bankAccounts: [] }
getCustomers(params) → { customers: [], pagination: {} }
getInvoices(params) → { invoices: [], pagination: {} }
getTransactions(params) → { transactions: [], pagination: {} }
getReviewQueue(params) → { items: [], pagination: {} }

// Mutation functions
createCustomer(data) → Customer
updateCustomer(id, data) → Customer
deleteCustomer(id) → void

createInvoice(data) → Invoice
importInvoicesCSV(file) → ImportResponse

importTransactions(file, bankAccountId) → ImportResponse

createMatch(data) → Match
unmatchTransaction(matchId, reason) → void

// Reports
getDashboardStats() → DashboardStats
getReconciliationReport(params) → Report
exportReconciliationData(params) → Blob
getAuditLogs(params) → { auditLogs: [], pagination: {} }
```

---

## Page-by-Page Integration

### 1. Authentication Pages

**Files**: `src/pages/auth/Login.tsx`, `src/pages/auth/Signup.tsx`

**APIs Used**:
```typescript
POST /api/v1/auth/login
POST /api/v1/auth/signup
```

**Flow**:
1. User enters credentials
2. Call `login()` or `signup()`
3. Store token + user in localStorage
4. Redirect to `/dashboard`

---

### 2. Dashboard

**File**: `src/pages/dashboard/Dashboard.tsx`

**APIs Used**:
```typescript
GET /api/v1/dashboard/stats         // KPIs
GET /api/v1/transactions?page=1&pageSize=5  // Recent transactions
GET /api/v1/invoices?page=1&pageSize=5      // Recent invoices
WS  /ws                              // Real-time updates
```

**WebSocket Events**:
- `import_completed` - Show notification
- `match_created` - Update activity feed
- `review_required` - Update badge count

---

### 3. Setup Wizard

**File**: `src/pages/setup/SetupWizard.tsx`

**APIs Used**:
```typescript
GET  /api/v1/bank-accounts           // List accounts
POST /api/v1/bank-accounts           // Create account
PUT  /api/v1/bank-accounts/{id}      // Update account
DELETE /api/v1/bank-accounts/{id}    // Delete account
POST /api/v1/bank-accounts/{id}/statement-format  // Configure mapping
```

---

### 4. Customers

**File**: `src/pages/customers/Customers.tsx`

**APIs Used**:
```typescript
GET    /api/v1/customers?page=1&pageSize=10&search=xxx
POST   /api/v1/customers
PUT    /api/v1/customers/{id}
DELETE /api/v1/customers/{id}
```

**Query Key**: `["customers", { page, pageSize, search }]`

---

### 5. Invoices

**File**: `src/pages/invoices/Invoices.tsx`

**APIs Used**:
```typescript
GET    /api/v1/invoices?page=1&status=sent&customerId=xxx
GET    /api/v1/customers?pageSize=1000  // For dropdown
POST   /api/v1/invoices
PUT    /api/v1/invoices/{id}
DELETE /api/v1/invoices/{id}
POST   /api/v1/invoices/import          // CSV import
```

**Query Keys**: 
- `["invoices", { page, status, customerId }]`
- `["customers"]`

---

### 6. Imports

**File**: `src/pages/imports/Imports.tsx`

**APIs Used**:
```typescript
GET  /api/v1/bank-accounts              // For dropdown
GET  /api/v1/transactions?bankAccountId=xxx&isReconciled=false
POST /api/v1/transactions/import        // File upload
WS   /ws                                // Real-time progress
```

**File Upload**:
```typescript
const formData = new FormData();
formData.append("file", file);
formData.append("bankAccountId", bankAccountId);

fetch(`${API_BASE_URL}/transactions/import`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}` },
  body: formData,
});
```

---

### 7. Review Queue

**File**: `src/pages/review/ReviewQueue.tsx`

**APIs Used**:
```typescript
GET  /api/v1/review-queue?page=1&reason=unmatched
GET  /api/v1/invoices?pageSize=1000     // For matching dropdown
POST /api/v1/matches                    // Manual match
POST /api/v1/matches/{id}/unmatch       // Unmatch
```

**Match Creation**:
```typescript
createMatch({
  bankTransactionId: string,
  invoiceId: string,
  amountCents: number,
  notes?: string
});
```

---

### 8. Reports

**File**: `src/pages/reports/Reports.tsx`

**APIs Used**:
```typescript
GET  /api/v1/dashboard/stats
GET  /api/v1/reports/reconciliation?period=monthly&startDate=xxx&endDate=xxx
GET  /api/v1/reports/export?format=csv&startDate=xxx&endDate=xxx
```

**Export Flow**:
1. Call `exportReconciliationData(params)`
2. Get Blob response
3. Create download link
4. Trigger download

---

### 9. Audit Log

**File**: `src/pages/audit/AuditLog.tsx`

**APIs Used**:
```typescript
GET  /api/v1/audit-logs?page=1&action=invoice_created&startDate=xxx
```

---

## WebSocket Integration

**Service**: `src/services/websocket.ts`

### Connection

```typescript
wsService.connect();  // Called on authenticated route load
```

### Subscription

```typescript
const unsubscribe = wsService.subscribe((event) => {
  // Handle event
  switch(event.type) {
    case "import_completed":
      // Update UI
      break;
    case "match_created":
      // Invalidate query
      break;
  }
});

// Cleanup
onCleanup(() => unsubscribe());
```

### Event Types

| Event | Data | Frontend Action |
|-------|------|-----------------|
| `import_completed` | `{ importId, transactionCount, status }` | Show toast, invalidate transaction queries |
| `match_created` | `{ matchId, invoiceId }` | Invalidate review queue, show notification |
| `review_required` | `{ queueItemId, reason, priority }` | Update review queue badge |
| `alert` | `{ type, severity, message }` | Show alert toast |
| `invoice_updated` | `{ invoiceId, action }` | Invalidate invoice queries |

---

## Data Flow Example: Import Statement

1. **User Action**: Upload CSV file in Imports page
2. **Frontend**:
   ```typescript
   const result = await importTransactions(file, bankAccountId);
   ```
3. **Backend**:
   - Parse CSV
   - Create transactions
   - Run matching engine
   - Save to database
4. **Backend → Frontend** (WebSocket):
   ```json
   {
     "type": "import_completed",
     "data": {
       "importId": "uuid",
       "transactionCount": 150,
       "status": "success"
     }
   }
   ```
5. **Frontend**:
   - Show toast notification
   - Invalidate `["transactions"]` query
   - Dashboard updates automatically

---

## Error Handling

### API Errors

```typescript
try {
  await createInvoice(data);
} catch (error: any) {
  toastError(error.message || "Failed to create invoice");
}
```

### 401 Unauthorized

Automatically handled in `apiRequest()`:
- Clear localStorage
- Redirect to `/login`

### Validation Errors

Backend returns:
```json
{
  "detail": "Email already registered"
}
```

Frontend displays in form error state.

---

## Query Caching (TanStack Query)

### Query Keys

```typescript
// Lists
["customers", { page, pageSize, search }]
["invoices", { page, status, customerId }]
["transactions", { page, bankAccountId }]

// Single items
["customer", customerId]
["invoice", invoiceId]

// Stats
["dashboard", "stats"]
```

### Invalidation

```typescript
const queryClient = useQueryClient();

// After mutation
await createCustomer(data);
queryClient.invalidateQueries({ queryKey: ["customers"] });
```

---

## Security

### Token Storage

- Access token: `localStorage`
- Refresh token: `localStorage`
- User data: `localStorage` (JSON string)

### Auto-logout

- 401 responses trigger logout
- Token expiry: 30 minutes
- Redirect to `/login`

### CORS

Backend configured for:
```env
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```

---

## Testing

### Manual Testing

1. Start backend: `uv run nexios run --reload`
2. Start frontend: `bun run dev`
3. Open http://localhost:5173
4. Signup → Create account
5. Navigate through all pages
6. Check Network tab for API calls

### API Testing

```bash
# Test backend directly
curl http://localhost:8000/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Troubleshooting

### Issue: CORS errors

**Solution**: Check backend `.env` has correct `CORS_ORIGINS`

### Issue: 401 on every request

**Solution**: 
1. Check token in localStorage
2. Re-login
3. Check backend SECRET_KEY matches

### Issue: WebSocket not connecting

**Solution**:
1. Check token is valid
2. Verify WS URL: `ws://localhost:8000/ws`
3. Check backend logs for connection

---

## Next Steps

1. **Add request logging** for debugging
2. **Implement retry logic** for failed requests
3. **Add loading states** for all mutations
4. **Optimize query prefetching**
5. **Add offline support** with service workers
