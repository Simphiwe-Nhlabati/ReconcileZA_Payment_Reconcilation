// Imports Page
// Bank statement upload and transaction import results
import { createSignal, createMemo } from "solid-js";
import { createQuery, useQueryClient } from "@tanstack/solid-query";
import {
  getBankAccounts,
  getTransactions,
  importTransactions,
} from "../../lib/api";
import { Button, Input, Select, Card, Table, Modal, Badge, toastSuccess, toastError } from "../../components/ui";
import type { BankAccount, BankTransaction } from "../../schemas";

export default function Imports() {
  const queryClient = useQueryClient();
  const [selectedBankAccount, setSelectedBankAccount] = createSignal<string>("");
  const [searchTerm, setSearchTerm] = createSignal("");
  const [isReconciledFilter, setIsReconciledFilter] = createSignal<string>("all");
  const [page, setPage] = createSignal(1);
  const [pageSize] = createSignal(20);

  // Import modal state
  const [isImportModalOpen, setIsImportModalOpen] = createSignal(false);
  const [importFile, setImportFile] = createSignal<File | null>(null);
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [importProgress, setImportProgress] = createSignal<{
    status: "uploading" | "processing" | "complete";
    message: string;
  } | null>(null);

  // Fetch bank accounts
  const bankAccountsQuery = createQuery(() => ({
    queryKey: ["bank-accounts"],
    queryFn: getBankAccounts,
  }));

  const bankAccounts = createMemo(() => bankAccountsQuery.data?.bankAccounts || []);

  // Fetch transactions
  const transactionsQuery = createQuery(() => ({
    queryKey: ["transactions", {
      page: page(),
      pageSize: pageSize(),
      bankAccountId: selectedBankAccount() || undefined,
      isReconciled: isReconciledFilter() !== "all" ? isReconciledFilter() === "reconciled" : undefined,
      search: searchTerm(),
    }],
    queryFn: () => getTransactions({
      page: page(),
      pageSize: pageSize(),
      bankAccountId: selectedBankAccount() || undefined,
      isReconciled: isReconciledFilter() !== "all" ? isReconciledFilter() === "reconciled" : undefined,
    }),
  }));

  const transactions = createMemo(() => (transactionsQuery.data as any)?.transactions || []);
  const pagination = createMemo(() => (transactionsQuery.data as any)?.pagination || { page: 1, pageSize: 20, total: 0, totalPages: 0 });

  // Handle file import
  const handleImport = async () => {
    const file = importFile();
    const bankAccountId = selectedBankAccount();

    if (!file) {
      toastError("Please select a file");
      return;
    }

    if (!bankAccountId) {
      toastError("Please select a bank account");
      return;
    }

    setIsSubmitting(true);
    setImportProgress({ status: "uploading", message: "Uploading file..." });

    try {
      // Simulate progress updates
      setTimeout(() => {
        setImportProgress({ status: "processing", message: "Processing transactions..." });
      }, 1000);

      const result = await importTransactions(file, bankAccountId);
      
      setImportProgress({ status: "complete", message: "Import completed successfully!" });
      
      setTimeout(() => {
        setIsImportModalOpen(false);
        setImportFile(null);
        setImportProgress(null);
        toastSuccess(`Successfully imported ${result.transactionCount || 0} transactions`);
        queryClient.invalidateQueries({ queryKey: ["transactions"] });
      }, 1000);
    } catch (error: any) {
      toastError(error.message || "Failed to import transactions");
      setImportProgress(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format currency
  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat("en-ZA", {
      style: "currency",
      currency: "ZAR",
    }).format(cents / 100);
  };

  // Format date
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-ZA", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Get account name by ID
  const getAccountName = (accountId: string) => {
    return bankAccounts().find((a: BankAccount) => a.id === accountId)?.accountName || "Unknown";
  };

  // Table columns
  const columns = [
    {
      key: "transactionDate",
      header: "Date",
      cell: (tx: BankTransaction) => formatDate(tx.transactionDate),
    },
    {
      key: "description",
      header: "Description",
      cell: (tx: BankTransaction) => (
        <div>
          <div class="font-semibold">{tx.description}</div>
          {tx.reference && <div class="text-sm text-muted">Ref: {tx.reference}</div>}
        </div>
      ),
    },
    {
      key: "account",
      header: "Account",
      cell: (tx: BankTransaction) => getAccountName(tx.bankAccountId),
    },
    {
      key: "amount",
      header: "Amount",
      cell: (tx: BankTransaction) => (
        <div class={tx.amountCents >= 0 ? "amount-positive" : "amount-negative"}>
          {tx.amountCents >= 0 ? "+" : "-"}{formatCurrency(Math.abs(tx.amountCents))}
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      cell: (tx: BankTransaction) => (
        <Badge variant={tx.type === "credit" ? "success" : "muted"} size="sm">
          {tx.type === "credit" ? "Credit" : "Debit"}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (tx: BankTransaction) => (
        <Badge variant={tx.isReconciled ? "success" : "warning"} size="sm">
          {tx.isReconciled ? "Reconciled" : "Unreconciled"}
        </Badge>
      ),
    },
  ];

  // Filter options
  const reconciledOptions = [
    { value: "all", label: "All Transactions" },
    { value: "reconciled", label: "Reconciled" },
    { value: "unreconciled", label: "Unreconciled" },
  ];

  return (
    <div class="imports-page">
      <div class="page-header">
        <h1 class="page-title">Imports</h1>
        <div class="page-actions">
          <Button
            variant="primary"
            onClick={() => setIsImportModalOpen(true)}
            disabled={bankAccounts().length === 0}
          >
            📥 Import Statement
          </Button>
        </div>
      </div>

      {/* Bank Account Selector */}
      <Card padding="sm" style="margin-bottom: 16px;">
        <div style="display: flex; gap: 16px; align-items: center;">
          <Select
            label="Filter by Account:"
            options={[
              { value: "", label: "All Accounts" },
              ...bankAccounts().map((a: BankAccount) => ({ value: a.id, label: a.accountName })),
            ]}
            value={selectedBankAccount()}
            onChange={(e) => {
              setSelectedBankAccount(e.currentTarget.value);
              setPage(1);
            }}
            style="width: 280px;"
          />
          <Select
            options={reconciledOptions}
            value={isReconciledFilter()}
            onChange={(e) => {
              setIsReconciledFilter(e.currentTarget.value);
              setPage(1);
            }}
            style="width: 200px;"
          />
          <Input
            placeholder="Search by description or reference..."
            value={searchTerm()}
            onInput={(e) => {
              setSearchTerm(e.currentTarget.value);
              setPage(1);
            }}
            style="width: 300px;"
          />
        </div>
      </Card>

      {/* Transactions Table */}
      <Card padding="none">
        <div class="card-header">
          <h2 class="card-title">Transactions</h2>
          <span class="text-sm text-muted">
            {pagination().total} transactions found
          </span>
        </div>
        <div class="card-body" style="padding: 0;">
          <Table
            data={transactions()}
            columns={columns}
            loading={transactionsQuery.isFetching}
            emptyMessage={
              bankAccounts().length === 0
                ? "No bank accounts configured. Please add a bank account first."
                : "No transactions found. Import your first bank statement to get started."
            }
            rowKey={(tx) => tx.id}
          />
        </div>
        {pagination().totalPages > 1 && (
          <div class="card-footer">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span class="text-sm text-muted">
                Showing {(pagination().page - 1) * pagination().pageSize + 1} to{" "}
                {Math.min(pagination().page * pagination().pageSize, pagination().total)} of{" "}
                {pagination().total} transactions
              </span>
              <div style="display: flex; gap: 8px;">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page() === 1}
                  onClick={() => setPage(page() - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page() === pagination().totalPages}
                  onClick={() => setPage(page() + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Import Modal */}
      <Modal
        isOpen={isImportModalOpen()}
        onClose={() => {
          if (!isSubmitting()) {
            setIsImportModalOpen(false);
            setImportFile(null);
            setImportProgress(null);
          }
        }}
        title="Import Bank Statement"
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setIsImportModalOpen(false)}
              disabled={isSubmitting()}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleImport}
              loading={isSubmitting()}
              disabled={!importFile() || !selectedBankAccount()}
            >
              Import
            </Button>
          </>
        }
      >
        <div style="display: flex; flex-direction: column; gap: 16px;">
          {/* Bank Account Selection */}
          <div>
            <label class="input-label">Select Bank Account *</label>
            <Select
              options={[
                { value: "", label: "Select an account", disabled: true },
                ...bankAccounts().map((a: BankAccount) => ({ value: a.id, label: a.accountName })),
              ]}
              value={selectedBankAccount()}
              onChange={(e) => setSelectedBankAccount(e.currentTarget.value)}
              style="margin-top: 8px;"
            />
          </div>

          {/* File Upload */}
          <div>
            <label class="input-label">Select Statement File *</label>
            <input
              type="file"
              accept=".csv,.ofx"
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              disabled={isSubmitting()}
              style="margin-top: 8px; width: 100%;"
            />
            <p class="input-hint" style="margin-top: 4px;">
              Supported formats: CSV, OFX
            </p>
          </div>

          {/* Progress Indicator */}
          {importProgress() && (
            <Card padding="sm" style="background: var(--color-info-bg); border: 1px solid var(--color-info);">
              <div style="display: flex; align-items: center; gap: 12px;">
                <div class="loading"></div>
                <div>
                  <div class="font-semibold">{importProgress()!.message}</div>
                  <div class="text-sm text-muted">Please wait while we process your statement...</div>
                </div>
              </div>
            </Card>
          )}

          {/* Import Guidelines */}
          <Card padding="sm" style="background: var(--color-gray-50);">
            <p class="text-sm font-semibold" style="margin-bottom: 8px;">
              📋 Import Guidelines:
            </p>
            <ul class="text-sm text-muted" style="padding-left: 16px; line-height: 1.8;">
              <li>Ensure your statement file is in CSV or OFX format</li>
              <li>CSV files should have headers: Date, Description, Amount, Reference (optional)</li>
              <li>Dates should be in a recognizable format (YYYY-MM-DD recommended)</li>
              <li>Amounts: positive for credits, negative for debits</li>
              <li>Maximum file size: 10MB</li>
            </ul>
          </Card>
        </div>
      </Modal>
    </div>
  );
}
