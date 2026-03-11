// API Client for ReconcileZA
// Handles HTTP requests with auth token management

import type {
  LoginRequest,
  LoginResponse,
  SignupRequest,
  User,
} from "../schemas";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1";
const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws";

// Token storage keys
const ACCESS_TOKEN_KEY = "reconcileza_access_token";
const REFRESH_TOKEN_KEY = "reconcileza_refresh_token";
const USER_KEY = "reconcileza_user";

/**
 * Get stored access token
 */
export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

/**
 * Store auth tokens
 */
export function setAuthTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

/**
 * Store user data
 */
export function setUser(user: User): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

/**
 * Get stored user data
 */
export function getUser(): User | null {
  const userStr = localStorage.getItem(USER_KEY);
  if (!userStr) return null;
  try {
    return JSON.parse(userStr) as User;
  } catch {
    return null;
  }
}

/**
 * Clear all auth data
 */
export function clearAuth(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  return getAccessToken() !== null;
}

/**
 * Generic API request handler
 */
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getAccessToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...options.headers as Record<string, string>,
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));

    if (response.status === 401) {
      // Token expired - clear auth and redirect to login
      clearAuth();
      window.location.href = "/login";
    }

    throw new Error(
      errorData.message || errorData.detail || `API Error: ${response.status} ${response.statusText}`
    );
  }

  // Handle empty responses
  const text = await response.text();
  if (!text) return {} as T;
  
  return JSON.parse(text);
}

// ============================================
// Authentication APIs
// ============================================

export async function login(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await apiRequest<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
  
  if (response.token) {
    setAuthTokens(response.token, response.refreshToken);
    setUser(response.user);
  }
  
  return response;
}

export async function signup(data: SignupRequest): Promise<LoginResponse> {
  const response = await apiRequest<LoginResponse>("/auth/signup", {
    method: "POST",
    body: JSON.stringify(data),
  });
  
  if (response.token) {
    setAuthTokens(response.token, response.refreshToken);
    setUser(response.user);
  }
  
  return response;
}

export async function logout(): Promise<void> {
  try {
    await apiRequest("/auth/logout", { method: "POST" });
  } finally {
    clearAuth();
  }
}

export async function getCurrentUser(): Promise<User> {
  return apiRequest<User>("/auth/me");
}

// ============================================
// Company APIs
// ============================================

export async function getCompanies() {
  return apiRequest<{ companies: any[] }>("/companies");
}

export async function getCompany(companyId: string) {
  return apiRequest<any>(`/companies/${companyId}`);
}

export async function updateCompany(companyId: string, data: any) {
  return apiRequest(`/companies/${companyId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

// ============================================
// Bank Account APIs
// ============================================

export async function getBankAccounts() {
  return apiRequest<{ bankAccounts: any[] }>("/bank-accounts");
}

export async function createBankAccount(data: any) {
  return apiRequest("/bank-accounts", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateBankAccount(id: string, data: any) {
  return apiRequest(`/bank-accounts/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteBankAccount(id: string) {
  return apiRequest(`/bank-accounts/${id}`, {
    method: "DELETE",
  });
}

// ============================================
// Customer APIs
// ============================================

export async function getCustomers(params?: {
  page?: number;
  pageSize?: number;
  search?: string;
}) {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", params.page.toString());
  if (params?.pageSize) queryParams.set("pageSize", params.pageSize.toString());
  if (params?.search) queryParams.set("search", params.search);

  const query = queryParams.toString();
  return apiRequest(`/customers${query ? `?${query}` : ""}`);
}

export async function getCustomer(id: string) {
  return apiRequest(`/customers/${id}`);
}

export async function createCustomer(data: any) {
  return apiRequest("/customers", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateCustomer(id: string, data: any) {
  return apiRequest(`/customers/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteCustomer(id: string) {
  return apiRequest(`/customers/${id}`, {
    method: "DELETE",
  });
}

// ============================================
// Invoice APIs
// ============================================

export async function getInvoices(params?: {
  page?: number;
  pageSize?: number;
  status?: string;
  customerId?: string;
  search?: string;
}) {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", params.page.toString());
  if (params?.pageSize) queryParams.set("pageSize", params.pageSize.toString());
  if (params?.status) queryParams.set("status", params.status);
  if (params?.customerId) queryParams.set("customerId", params.customerId);
  if (params?.search) queryParams.set("search", params.search);

  const query = queryParams.toString();
  return apiRequest(`/invoices${query ? `?${query}` : ""}`);
}

export async function getInvoice(id: string) {
  return apiRequest(`/invoices/${id}`);
}

export async function createInvoice(data: any) {
  return apiRequest("/invoices", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateInvoice(id: string, data: any) {
  return apiRequest(`/invoices/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteInvoice(id: string) {
  return apiRequest(`/invoices/${id}`, {
    method: "DELETE",
  });
}

export async function importInvoicesCSV(file: File): Promise<any> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/invoices/import`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getAccessToken()}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Upload failed: ${response.status}`);
  }

  return response.json();
}

// ============================================
// Bank Transaction APIs
// ============================================

export async function getTransactions(params?: {
  page?: number;
  pageSize?: number;
  bankAccountId?: string;
  isReconciled?: boolean;
  startDate?: string;
  endDate?: string;
}) {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", params.page.toString());
  if (params?.pageSize) queryParams.set("pageSize", params.pageSize.toString());
  if (params?.bankAccountId) queryParams.set("bankAccountId", params.bankAccountId);
  if (params?.isReconciled !== undefined) queryParams.set("isReconciled", params.isReconciled.toString());
  if (params?.startDate) queryParams.set("startDate", params.startDate);
  if (params?.endDate) queryParams.set("endDate", params.endDate);

  const query = queryParams.toString();
  return apiRequest(`/transactions${query ? `?${query}` : ""}`);
}

export async function importTransactions(file: File, bankAccountId: string): Promise<any> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("bankAccountId", bankAccountId);

  const response = await fetch(`${API_BASE_URL}/transactions/import`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getAccessToken()}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Upload failed: ${response.status}`);
  }

  return response.json();
}

// ============================================
// Matching & Review Queue APIs
// ============================================

export async function getReviewQueue(params?: {
  page?: number;
  pageSize?: number;
  reason?: string;
  priority?: string;
}) {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", params.page.toString());
  if (params?.pageSize) queryParams.set("pageSize", params.pageSize.toString());
  if (params?.reason) queryParams.set("reason", params.reason);
  if (params?.priority) queryParams.set("priority", params.priority);

  const query = queryParams.toString();
  return apiRequest(`/review-queue${query ? `?${query}` : ""}`);
}

export async function createMatch(data: {
  bankTransactionId: string;
  invoiceId: string;
  amountCents: number;
  notes?: string;
}) {
  return apiRequest("/matches", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateMatch(id: string, data: any) {
  return apiRequest(`/matches/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteMatch(id: string) {
  return apiRequest(`/matches/${id}`, {
    method: "DELETE",
  });
}

export async function unmatchTransaction(matchId: string, reason?: string) {
  return apiRequest(`/matches/${matchId}/unmatch`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

// ============================================
// Dashboard & Reports APIs
// ============================================

export async function getDashboardStats() {
  return apiRequest("/dashboard/stats");
}

export async function getReconciliationReport(params?: {
  startDate?: string;
  endDate?: string;
  period?: "daily" | "weekly" | "monthly";
}) {
  const queryParams = new URLSearchParams();
  if (params?.startDate) queryParams.set("startDate", params.startDate);
  if (params?.endDate) queryParams.set("endDate", params.endDate);
  if (params?.period) queryParams.set("period", params.period);

  const query = queryParams.toString();
  return apiRequest(`/reports/reconciliation${query ? `?${query}` : ""}`);
}

export async function exportReconciliationData(params?: {
  startDate?: string;
  endDate?: string;
  format?: "csv" | "xlsx";
}) {
  const queryParams = new URLSearchParams();
  if (params?.startDate) queryParams.set("startDate", params.startDate);
  if (params?.endDate) queryParams.set("endDate", params.endDate);
  if (params?.format) queryParams.set("format", params.format);

  const query = queryParams.toString();
  
  const response = await fetch(`${API_BASE_URL}/reports/export${query ? `?${query}` : ""}`, {
    headers: {
      Authorization: `Bearer ${getAccessToken()}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Export failed: ${response.status}`);
  }

  return response.blob();
}

// ============================================
// Audit Log APIs
// ============================================

export async function getAuditLogs(params?: {
  page?: number;
  pageSize?: number;
  action?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
}) {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", params.page.toString());
  if (params?.pageSize) queryParams.set("pageSize", params.pageSize.toString());
  if (params?.action) queryParams.set("action", params.action);
  if (params?.userId) queryParams.set("userId", params.userId);
  if (params?.startDate) queryParams.set("startDate", params.startDate);
  if (params?.endDate) queryParams.set("endDate", params.endDate);

  const query = queryParams.toString();
  return apiRequest(`/audit-logs${query ? `?${query}` : ""}`);
}
