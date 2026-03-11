// ReconcileZA - Domain Schemas
// Zod schemas for all domain models, following fintech-grade typing

import { z } from "zod";

// ============================================
// Authentication & Users
// ============================================

export const UserRoleSchema = z.enum(["admin", "finance", "viewer"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1),
  role: UserRoleSchema,
  companyId: z.string().uuid(),
  createdAt: z.string().datetime(),
  lastLoginAt: z.string().datetime().nullable(),
});
export type User = z.infer<typeof UserSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const LoginResponseSchema = z.object({
  user: UserSchema,
  token: z.string(),
  refreshToken: z.string(),
});
export type LoginResponse = z.infer<typeof LoginResponseSchema>;

export const SignupRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  companyName: z.string().min(1),
});
export type SignupRequest = z.infer<typeof SignupRequestSchema>;

// ============================================
// Company & Bank Accounts
// ============================================

export const CompanySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  registrationNumber: z.string().optional(),
  taxNumber: z.string().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Company = z.infer<typeof CompanySchema>;

export const BankAccountSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid(),
  bankName: z.string().min(1),
  accountName: z.string().min(1),
  accountNumber: z.string().min(4),
  branchCode: z.string().optional(),
  currency: z.string().default("ZAR"),
  statementFormat: z.string().optional(), // CSV mapping profile ID
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
});
export type BankAccount = z.infer<typeof BankAccountSchema>;

export const StatementFormatSchema = z.object({
  id: z.string().uuid(),
  bankAccountId: z.string().uuid(),
  formatType: z.enum(["csv", "ofx"]),
  delimiter: z.string().optional(),
  dateColumn: z.string(),
  descriptionColumn: z.string(),
  amountColumn: z.string(),
  referenceColumn: z.string().optional(),
  balanceColumn: z.string().optional(),
  datePattern: z.string().optional(),
  amountPattern: z.string().optional(),
});
export type StatementFormat = z.infer<typeof StatementFormatSchema>;

// ============================================
// Customers
// ============================================

export const CustomerSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid(),
  name: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  registrationNumber: z.string().optional(),
  tags: z.array(z.string()).default([]),
  notes: z.string().optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Customer = z.infer<typeof CustomerSchema>;

export const CreateCustomerRequestSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  registrationNumber: z.string().optional(),
  tags: z.array(z.string()).default([]),
  notes: z.string().optional(),
});
export type CreateCustomerRequest = z.infer<typeof CreateCustomerRequestSchema>;

// ============================================
// Invoices
// ============================================

export const InvoiceStatusSchema = z.enum([
  "draft",
  "sent",
  "partially_paid",
  "paid",
  "overdue",
]);
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;

export const InvoiceLineItemSchema = z.object({
  id: z.string().uuid(),
  description: z.string().min(1),
  quantity: z.number().positive(),
  unitPriceCents: z.number().int().nonnegative(),
  totalCents: z.number().int().nonnegative(),
});
export type InvoiceLineItem = z.infer<typeof InvoiceLineItemSchema>;

export const InvoiceSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid(),
  customerId: z.string().uuid(),
  number: z.string().min(1),
  status: InvoiceStatusSchema,
  issueDate: z.string().date(),
  dueDate: z.string().date(),
  lineItems: z.array(InvoiceLineItemSchema),
  subtotalCents: z.number().int().nonnegative(),
  taxCents: z.number().int().nonnegative().default(0),
  totalCents: z.number().int().nonnegative(),
  amountPaidCents: z.number().int().nonnegative().default(0),
  amountOutstandingCents: z.number().int().nonnegative(),
  reference: z.string().optional(),
  notes: z.string().optional(),
  pdfUrl: z.string().url().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Invoice = z.infer<typeof InvoiceSchema>;

export const CreateInvoiceRequestSchema = z.object({
  customerId: z.string().uuid(),
  number: z.string().min(1),
  issueDate: z.string().date(),
  dueDate: z.string().date(),
  lineItems: z.array(
    z.object({
      description: z.string().min(1),
      quantity: z.number().positive(),
      unitPriceCents: z.number().int().nonnegative(),
    })
  ),
  taxCents: z.number().int().nonnegative().default(0),
  reference: z.string().optional(),
  notes: z.string().optional(),
});
export type CreateInvoiceRequest = z.infer<typeof CreateInvoiceRequestSchema>;

// ============================================
// Bank Transactions
// ============================================

export const TransactionTypeSchema = z.enum(["credit", "debit"]);
export type TransactionType = z.infer<typeof TransactionTypeSchema>;

export const BankTransactionSchema = z.object({
  id: z.string().uuid(),
  bankAccountId: z.string().uuid(),
  companyId: z.string().uuid(),
  transactionDate: z.string().date(),
  valueDate: z.string().date().optional(),
  description: z.string(),
  reference: z.string().optional(),
  amountCents: z.number().int(), // positive for credit, negative for debit
  type: TransactionTypeSchema,
  balanceCents: z.number().int().optional(),
  rawPayload: z.record(z.string(), z.unknown()), // Original import data
  isReconciled: z.boolean().default(false),
  isDuplicate: z.boolean().default(false),
  createdAt: z.string().datetime(),
});
export type BankTransaction = z.infer<typeof BankTransactionSchema>;

// ============================================
// Matching & Reconciliation
// ============================================

export const MatchStatusSchema = z.enum([
  "matched",
  "partial",
  "unmatched",
  "review_required",
]);
export type MatchStatus = z.infer<typeof MatchStatusSchema>;

export const MatchSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid(),
  bankTransactionId: z.string().uuid(),
  invoiceId: z.string().uuid(),
  status: MatchStatusSchema,
  confidenceScore: z.number().min(0).max(1).optional(),
  matchedAmountCents: z.number().int().nonnegative(),
  remainingAmountCents: z.number().int().optional(),
  matchType: z.enum(["auto", "manual"]).default("auto"),
  matchedBy: z.string().uuid().optional(), // User ID
  matchedAt: z.string().datetime(),
  notes: z.string().optional(),
});
export type Match = z.infer<typeof MatchSchema>;

export const ReviewQueueItemSchema = z.object({
  id: z.string().uuid(),
  bankTransaction: BankTransactionSchema,
  suggestedMatches: z.array(InvoiceSchema).optional(),
  reason: z.enum([
    "unmatched",
    "low_confidence",
    "duplicate_reference",
    "over_payment",
    "under_payment",
    "amount_mismatch",
  ]),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  flaggedAt: z.string().datetime(),
});
export type ReviewQueueItem = z.infer<typeof ReviewQueueItemSchema>;

// ============================================
// Audit Log
// ============================================

export const AuditActionSchema = z.enum([
  "login",
  "logout",
  "invoice_created",
  "invoice_updated",
  "invoice_deleted",
  "customer_created",
  "customer_updated",
  "customer_deleted",
  "transaction_imported",
  "match_created",
  "match_updated",
  "match_deleted",
  "manual_match",
  "manual_unmatch",
  "role_changed",
  "settings_updated",
]);
export type AuditAction = z.infer<typeof AuditActionSchema>;

export const AuditLogSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid(),
  userId: z.string().uuid(),
  action: AuditActionSchema,
  entityType: z.string(),
  entityId: z.string().uuid(),
  details: z.record(z.string(), z.unknown()).optional(),
  ipAddress: z.string().optional(),
  userAgent: z.string().optional(),
  createdAt: z.string().datetime(),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;

// ============================================
// Reports
// ============================================

export const ReconciliationSummarySchema = z.object({
  period: z.string(),
  totalTransactions: z.number().int().nonnegative(),
  reconciledTransactions: z.number().int().nonnegative(),
  unmatchedTransactions: z.number().int().nonnegative(),
  totalAmountCents: z.number().int(),
  reconciledAmountCents: z.number().int(),
  discrepancies: z.number().int().nonnegative(),
});
export type ReconciliationSummary = z.infer<typeof ReconciliationSummarySchema>;

// ============================================
// API Response Wrappers
// ============================================

export const PaginatedResponseSchema = <T extends z.ZodType>(schema: T) =>
  z.object({
    data: z.array(schema),
    pagination: z.object({
      page: z.number().int().positive(),
      pageSize: z.number().int().positive(),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
    }),
  });

export const ApiResponseSchema = <T extends z.ZodType>(schema: T) =>
  z.object({
    success: z.boolean(),
    data: schema.optional(),
    error: z
      .object({
        code: z.string(),
        message: z.string(),
        details: z.record(z.string(), z.unknown()).optional(),
      })
      .optional(),
  });
