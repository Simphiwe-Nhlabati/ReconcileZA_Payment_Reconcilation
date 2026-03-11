// Review Queue Page
// Manual match/unmatch functionality for exceptions and unmatched transactions
import { createSignal, createMemo } from "solid-js";
import { createQuery, useQueryClient } from "@tanstack/solid-query";
import {
  getReviewQueue,
  getInvoices,
  createMatch,
  unmatchTransaction,
} from "../../lib/api";
import { Button, Input, Select, Card, Table, Modal, Badge, Textarea, toastSuccess, toastError } from "../../components/ui";
import type { ReviewQueueItem, Invoice } from "../../schemas";

type ReviewFormData = {
  invoiceId: string;
  amountCents: number;
  notes?: string;
};

export default function ReviewQueue() {
  const queryClient = useQueryClient();
  const [reasonFilter, setReasonFilter] = createSignal<string>("all");
  const [priorityFilter, setPriorityFilter] = createSignal<string>("all");
  const [searchTerm, setSearchTerm] = createSignal("");
  const [page, setPage] = createSignal(1);
  const [pageSize] = createSignal(10);

  // Modal states
  const [isMatchModalOpen, setIsMatchModalOpen] = createSignal(false);
  const [selectedItem, setSelectedItem] = createSignal<ReviewQueueItem | null>(null);
  const [isUnmatchModalOpen, setIsUnmatchModalOpen] = createSignal(false);
  const [itemToUnmatch, setItemToUnmatch] = createSignal<ReviewQueueItem | null>(null);
  const [unmatchReason, setUnmatchReason] = createSignal("");

  // Form state
  const [formData, setFormData] = createSignal<ReviewFormData>({
    invoiceId: "",
    amountCents: 0,
    notes: "",
  });
  const [formErrors, setFormErrors] = createSignal<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  // Fetch review queue
  const reviewQueueQuery = createQuery(() => ({
    queryKey: ["review-queue", {
      page: page(),
      pageSize: pageSize(),
      reason: reasonFilter() !== "all" ? reasonFilter() : undefined,
      priority: priorityFilter() !== "all" ? priorityFilter() : undefined,
    }],
    queryFn: () => getReviewQueue({
      page: page(),
      pageSize: pageSize(),
      reason: reasonFilter() !== "all" ? reasonFilter() : undefined,
      priority: priorityFilter() !== "all" ? priorityFilter() : undefined,
    }),
  }));

  const reviewItems = createMemo(() => (reviewQueueQuery.data as any)?.items || []);
  const pagination = createMemo(() => (reviewQueueQuery.data as any)?.pagination || { page: 1, pageSize: 10, total: 0, totalPages: 0 });

  // Fetch invoices for matching
  const invoicesQuery = createQuery(() => ({
    queryKey: ["invoices", { pageSize: 1000 }],
    queryFn: () => getInvoices({ pageSize: 1000 }),
  }));

  const invoices = createMemo(() => (invoicesQuery.data as any)?.invoices || []);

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

  // Get reason badge variant
  const getReasonVariant = (reason: string) => {
    switch (reason) {
      case "unmatched":
        return "warning";
      case "low_confidence":
        return "info";
      case "duplicate_reference":
        return "error";
      case "over_payment":
      case "under_payment":
      case "amount_mismatch":
        return "warning";
      default:
        return "muted";
    }
  };

  // Get priority badge variant
  const getPriorityVariant = (priority: string) => {
    switch (priority) {
      case "high":
        return "error";
      case "medium":
        return "warning";
      case "low":
        return "info";
      default:
        return "muted";
    }
  };

  // Open match modal
  const openMatchModal = (item: ReviewQueueItem) => {
    setSelectedItem(item);
    setFormData({
      invoiceId: "",
      amountCents: Math.abs(item.bankTransaction.amountCents),
      notes: "",
    });
    setFormErrors({});
    setIsMatchModalOpen(true);
  };

  // Open unmatch modal
  const openUnmatchModal = (item: ReviewQueueItem) => {
    setItemToUnmatch(item);
    setUnmatchReason("");
    setIsUnmatchModalOpen(true);
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData().invoiceId) {
      errors.invoiceId = "Please select an invoice";
    }

    if (formData().amountCents <= 0) {
      errors.amountCents = "Amount must be greater than 0";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle match creation
  const handleMatch = async (e: Event) => {
    e.preventDefault();

    if (!validateForm() || !selectedItem()) return;

    setIsSubmitting(true);

    try {
      await createMatch({
        bankTransactionId: selectedItem()!.bankTransaction.id,
        invoiceId: formData().invoiceId,
        amountCents: formData().amountCents,
        notes: formData().notes || undefined,
      });

      toastSuccess("Match created successfully");
      setIsMatchModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["review-queue"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    } catch (error: any) {
      toastError(error.message || "Failed to create match");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle unmatch
  const handleUnmatch = async () => {
    if (!itemToUnmatch()) return;

    setIsSubmitting(true);

    try {
      await unmatchTransaction(itemToUnmatch()!.id, unmatchReason() || undefined);
      toastSuccess("Transaction unmatched successfully");
      setIsUnmatchModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["review-queue"] });
    } catch (error: any) {
      toastError(error.message || "Failed to unmatch transaction");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter options
  const reasonOptions = [
    { value: "all", label: "All Reasons" },
    { value: "unmatched", label: "Unmatched" },
    { value: "low_confidence", label: "Low Confidence" },
    { value: "duplicate_reference", label: "Duplicate Reference" },
    { value: "over_payment", label: "Over Payment" },
    { value: "under_payment", label: "Under Payment" },
    { value: "amount_mismatch", label: "Amount Mismatch" },
  ];

  const priorityOptions = [
    { value: "all", label: "All Priorities" },
    { value: "high", label: "High" },
    { value: "medium", label: "Medium" },
    { value: "low", label: "Low" },
  ];

  // Table columns
  const columns = [
    {
      key: "transaction",
      header: "Transaction",
      cell: (item: ReviewQueueItem) => (
        <div>
          <div class="font-semibold">{item.bankTransaction.description}</div>
          <div class="text-sm text-muted">
            {formatDate(item.bankTransaction.transactionDate)}
            {item.bankTransaction.reference && ` • Ref: ${item.bankTransaction.reference}`}
          </div>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      cell: (item: ReviewQueueItem) => (
        <div class={item.bankTransaction.amountCents >= 0 ? "amount-positive" : "amount-negative"}>
          {item.bankTransaction.amountCents >= 0 ? "+" : "-"}
          {formatCurrency(Math.abs(item.bankTransaction.amountCents))}
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (item: ReviewQueueItem) => (
        <Badge variant={getReasonVariant(item.reason)} size="sm">
          {item.reason.replace(/_/g, " ")}
        </Badge>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      cell: (item: ReviewQueueItem) => (
        <Badge variant={getPriorityVariant(item.priority)} size="sm">
          {item.priority}
        </Badge>
      ),
    },
    {
      key: "flaggedAt",
      header: "Flagged",
      cell: (item: ReviewQueueItem) => formatDate(item.flaggedAt),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (item: ReviewQueueItem) => (
        <div style="display: flex; gap: 8px;">
          <Button variant="primary" size="sm" onClick={() => openMatchModal(item)}>
            ✓ Match
          </Button>
          <Button variant="ghost" size="sm" onClick={() => openUnmatchModal(item)}>
            ✕ Unmatch
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div class="review-queue-page">
      <div class="page-header">
        <h1 class="page-title">Review Queue</h1>
        <div class="page-actions">
          <Badge variant={reviewItems().length > 0 ? "warning" : "success"} size="md">
            {reviewItems().length} items requiring review
          </Badge>
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm" style="margin-bottom: 16px;">
        <div style="display: flex; gap: 16px; align-items: center; flex-wrap: wrap;">
          <Select
            label="Reason:"
            options={reasonOptions}
            value={reasonFilter()}
            onChange={(e) => {
              setReasonFilter(e.currentTarget.value);
              setPage(1);
            }}
            style="width: 200px;"
          />
          <Select
            label="Priority:"
            options={priorityOptions}
            value={priorityFilter()}
            onChange={(e) => {
              setPriorityFilter(e.currentTarget.value);
              setPage(1);
            }}
            style="width: 160px;"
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

      {/* Review Queue Table */}
      <Card padding="none">
        <div class="card-header">
          <h2 class="card-title">Items Requiring Review</h2>
          <span class="text-sm text-muted">
            {pagination().total} items found
          </span>
        </div>
        <div class="card-body" style="padding: 0;">
          <Table
            data={reviewItems()}
            columns={columns}
            loading={reviewQueueQuery.isFetching}
            emptyMessage="Great! All transactions have been processed. No items require review."
            rowKey={(item) => item.id}
          />
        </div>
        {pagination().totalPages > 1 && (
          <div class="card-footer">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span class="text-sm text-muted">
                Showing {(pagination().page - 1) * pagination().pageSize + 1} to{" "}
                {Math.min(pagination().page * pagination().pageSize, pagination().total)} of{" "}
                {pagination().total} items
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

      {/* Match Modal */}
      <Modal
        isOpen={isMatchModalOpen()}
        onClose={() => setIsMatchModalOpen(false)}
        title="Match Transaction"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsMatchModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleMatch} loading={isSubmitting()}>
              Create Match
            </Button>
          </>
        }
      >
        {selectedItem() && (
          <div style="display: flex; flex-direction: column; gap: 16px;">
            {/* Transaction Details */}
            <Card padding="sm" style="background: var(--color-gray-50);">
              <div class="text-sm font-semibold" style="margin-bottom: 8px;">
                Transaction Details
              </div>
              <div class="text-sm">
                <div style="margin-bottom: 4px;">
                  <span class="text-muted">Description:</span>{" "}
                  <span class="font-semibold">{selectedItem()!.bankTransaction.description}</span>
                </div>
                <div style="margin-bottom: 4px;">
                  <span class="text-muted">Date:</span>{" "}
                  {formatDate(selectedItem()!.bankTransaction.transactionDate)}
                </div>
                <div>
                  <span class="text-muted">Amount:</span>{" "}
                  <span class={selectedItem()!.bankTransaction.amountCents >= 0 ? "amount-positive" : "amount-negative"}>
                    {selectedItem()!.bankTransaction.amountCents >= 0 ? "+" : "-"}
                    {formatCurrency(Math.abs(selectedItem()!.bankTransaction.amountCents))}
                  </span>
                </div>
              </div>
            </Card>

            {/* Match Form */}
            <form onSubmit={handleMatch} style="display: flex; flex-direction: column; gap: 16px;">
              <Select
                label="Select Invoice *"
                options={[
                  { value: "", label: "Choose an invoice", disabled: true },
                  ...invoices().map((inv: Invoice) => ({
                    value: inv.id,
                    label: `${(inv as any).number} - ${(inv as any).customerName || "Unknown"} (${formatCurrency((inv as any).totalCents)})`,
                  })),
                ]}
                value={formData().invoiceId}
                onChange={(e) => setFormData({ ...formData(), invoiceId: e.currentTarget.value })}
                error={formErrors().invoiceId}
              />

              <Input
                label="Match Amount (cents) *"
                type="number"
                value={formData().amountCents}
                onInput={(e) => setFormData({ ...formData(), amountCents: parseInt(e.currentTarget.value) || 0 })}
                error={formErrors().amountCents}
                hint={`Transaction amount: ${formatCurrency(Math.abs(selectedItem()!.bankTransaction.amountCents))}`}
              />

              <Textarea
                label="Notes"
                value={formData().notes}
                onInput={(e) => setFormData({ ...formData(), notes: e.currentTarget.value })}
                placeholder="Add any notes about this match..."
                rows={3}
              />
            </form>
          </div>
        )}
      </Modal>

      {/* Unmatch Modal */}
      <Modal
        isOpen={isUnmatchModalOpen()}
        onClose={() => setIsUnmatchModalOpen(false)}
        title="Unmatch Transaction"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsUnmatchModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleUnmatch} loading={isSubmitting()}>
              Unmatch
            </Button>
          </>
        }
      >
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <p>
            Are you sure you want to unmatch this transaction? This will return it to the review queue.
          </p>
          <Textarea
            label="Reason for unmatching (optional)"
            value={unmatchReason()}
            onInput={(e) => setUnmatchReason(e.currentTarget.value)}
            placeholder="Explain why you're unmatching this transaction..."
            rows={3}
          />
        </div>
      </Modal>
    </div>
  );
}
