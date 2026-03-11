// Invoices Page
// Invoice management with list, create, edit, and CSV import functionality
import { createSignal, createMemo, For } from "solid-js";
import { createQuery, useQueryClient } from "@tanstack/solid-query";
import {
  getInvoices,
  getCustomers,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  importInvoicesCSV
} from "../../lib/api";
import { Button, Input, Select, Card, Table, Modal, Badge, Textarea, toastSuccess, toastError } from "../../components/ui";
import type { Invoice, Customer, InvoiceStatus } from "../../schemas";

type LineItem = {
  id?: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
};

type InvoiceFormData = {
  customerId: string;
  number: string;
  issueDate: string;
  dueDate: string;
  lineItems: LineItem[];
  taxCents: number;
  reference?: string;
  notes?: string;
};

export default function Invoices() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = createSignal("");
  const [statusFilter, setStatusFilter] = createSignal<string>("all");
  const [page, setPage] = createSignal(1);
  const [pageSize] = createSignal(10);
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = createSignal(false);
  const [editingInvoice, setEditingInvoice] = createSignal<Invoice | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = createSignal(false);
  const [invoiceToDelete, setInvoiceToDelete] = createSignal<Invoice | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = createSignal(false);
  const [importFile, setImportFile] = createSignal<File | null>(null);
  
  // Form state
  const [formData, setFormData] = createSignal<InvoiceFormData>({
    customerId: "",
    number: "",
    issueDate: new Date().toISOString().split("T")[0],
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    lineItems: [{ description: "", quantity: 1, unitPriceCents: 0 }],
    taxCents: 0,
    reference: "",
    notes: "",
  });
  const [formErrors, setFormErrors] = createSignal<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  // Fetch invoices
  const invoicesQuery = createQuery(() => ({
    queryKey: ["invoices", { 
      page: page(), 
      pageSize: pageSize(), 
      search: searchTerm(),
      status: statusFilter() !== "all" ? statusFilter() : undefined
    }],
    queryFn: () => getInvoices({ 
      page: page(), 
      pageSize: pageSize(), 
      search: searchTerm() || undefined,
      status: statusFilter() !== "all" ? statusFilter() as InvoiceStatus : undefined,
    }),
  }));

  // Fetch customers for dropdown
  const customersQuery = createQuery(() => ({
    queryKey: ["customers"],
    queryFn: () => getCustomers({ pageSize: 1000 }),
  }));

  const invoices = createMemo(() => (invoicesQuery.data as any)?.invoices || []);
  const customers = createMemo(() => (customersQuery.data as any)?.customers || []);
  const pagination = createMemo(() => (invoicesQuery.data as any)?.pagination || { page: 1, pageSize: 10, total: 0, totalPages: 0 });

  // Calculate totals
  const calculateSubtotal = () => {
    return formData().lineItems.reduce((sum, item) => {
      return sum + (item.quantity * item.unitPriceCents);
    }, 0);
  };

  const calculateTotal = () => {
    return calculateSubtotal() + formData().taxCents;
  };

  // Status options for filter
  const statusOptions = [
    { value: "all", label: "All Statuses" },
    { value: "draft", label: "Draft" },
    { value: "sent", label: "Sent" },
    { value: "partially_paid", label: "Partially Paid" },
    { value: "paid", label: "Paid" },
    { value: "overdue", label: "Overdue" },
  ];

  // Open create modal
  const openCreateModal = () => {
    setEditingInvoice(null);
    setFormData({
      customerId: "",
      number: `INV-${Date.now()}`,
      issueDate: new Date().toISOString().split("T")[0],
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      lineItems: [{ description: "", quantity: 1, unitPriceCents: 0 }],
      taxCents: 0,
      reference: "",
      notes: "",
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  // Open edit modal
  const openEditModal = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setFormData({
      customerId: invoice.customerId,
      number: invoice.number,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      lineItems: invoice.lineItems.map((item) => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
      })),
      taxCents: invoice.taxCents,
      reference: invoice.reference || "",
      notes: invoice.notes || "",
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  // Open delete confirmation
  const openDeleteModal = (invoice: Invoice) => {
    setInvoiceToDelete(invoice);
    setIsDeleteModalOpen(true);
  };

  // Add line item
  const addLineItem = () => {
    setFormData({
      ...formData(),
      lineItems: [...formData().lineItems, { description: "", quantity: 1, unitPriceCents: 0 }],
    });
  };

  // Remove line item
  const removeLineItem = (index: number) => {
    if (formData().lineItems.length <= 1) return;
    const newItems = formData().lineItems.filter((_, i) => i !== index);
    setFormData({ ...formData(), lineItems: newItems });
  };

  // Update line item
  const updateLineItem = (index: number, field: keyof LineItem, value: any) => {
    const newItems = [...formData().lineItems];
    newItems[index] = { ...newItems[index], [field]: value };
    setFormData({ ...formData(), lineItems: newItems });
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData().customerId) {
      errors.customerId = "Customer is required";
    }

    if (!formData().number.trim()) {
      errors.number = "Invoice number is required";
    }

    if (!formData().issueDate) {
      errors.issueDate = "Issue date is required";
    }

    if (!formData().dueDate) {
      errors.dueDate = "Due date is required";
    }

    const hasValidItems = formData().lineItems.some(
      (item) => item.description.trim() && item.quantity > 0 && item.unitPriceCents >= 0
    );

    if (!hasValidItems) {
      errors.lineItems = "At least one valid line item is required";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      const lineItems = formData().lineItems.map((item) => ({
        description: item.description.trim(),
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        totalCents: item.quantity * item.unitPriceCents,
      }));

      const invoiceData = {
        customerId: formData().customerId,
        number: formData().number.trim(),
        issueDate: formData().issueDate,
        dueDate: formData().dueDate,
        lineItems,
        taxCents: formData().taxCents,
        reference: formData().reference?.trim() || undefined,
        notes: formData().notes?.trim() || undefined,
      };

      if (editingInvoice()) {
        await updateInvoice(editingInvoice()!.id, invoiceData);
        toastSuccess("Invoice updated successfully");
      } else {
        await createInvoice(invoiceData);
        toastSuccess("Invoice created successfully");
      }

      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
    } catch (error: any) {
      toastError(error.message || "Failed to save invoice");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (!invoiceToDelete()) return;

    setIsSubmitting(true);

    try {
      await deleteInvoice(invoiceToDelete()!.id);
      toastSuccess("Invoice deleted successfully");
      setIsDeleteModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
    } catch (error: any) {
      toastError(error.message || "Failed to delete invoice");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle CSV import
  const handleImport = async () => {
    const file = importFile();
    if (!file) {
      toastError("Please select a file");
      return;
    }

    setIsSubmitting(true);

    try {
      await importInvoicesCSV(file);
      toastSuccess("Invoices imported successfully");
      setIsImportModalOpen(false);
      setImportFile(null);
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
    } catch (error: any) {
      toastError(error.message || "Failed to import invoices");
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

  // Get status badge variant
  const getStatusVariant = (status: InvoiceStatus) => {
    switch (status) {
      case "paid":
        return "success";
      case "partially_paid":
        return "warning";
      case "overdue":
        return "error";
      case "sent":
        return "info";
      default:
        return "muted";
    }
  };

  // Table columns
  const columns = [
    { 
      key: "number", 
      header: "Invoice",
      cell: (invoice: Invoice) => (
        <div>
          <div class="font-semibold">{invoice.number}</div>
          <div class="text-sm text-muted">{formatDate(invoice.issueDate)}</div>
        </div>
      ),
    },
    { 
      key: "customer", 
      header: "Customer",
      cell: (invoice: any) => (invoice as any).customerName || "Unknown",
    },
    {
      key: "amount",
      header: "Amount",
      cell: (invoice: Invoice) => (
        <div class="font-semibold">{formatCurrency(invoice.totalCents)}</div>
      ),
    },
    {
      key: "paid",
      header: "Paid",
      cell: (invoice: Invoice) => (
        <div class={invoice.amountPaidCents > 0 ? "amount-positive" : "text-muted"}>
          {formatCurrency(invoice.amountPaidCents)}
        </div>
      ),
    },
    {
      key: "outstanding",
      header: "Outstanding",
      cell: (invoice: Invoice) => (
        <div class={invoice.amountOutstandingCents > 0 ? "amount-negative" : "text-muted"}>
          {formatCurrency(invoice.amountOutstandingCents)}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (invoice: Invoice) => (
        <Badge variant={getStatusVariant(invoice.status)} size="sm">
          {invoice.status.replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (invoice: Invoice) => (
        <div style="display: flex; gap: 8px;">
          <Button variant="ghost" size="sm" onClick={() => openEditModal(invoice)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => openDeleteModal(invoice)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div class="invoices-page">
      <div class="page-header">
        <h1 class="page-title">Invoices</h1>
        <div class="page-actions">
          <Button variant="secondary" onClick={() => setIsImportModalOpen(true)}>
            📥 Import CSV
          </Button>
          <Button variant="primary" onClick={openCreateModal}>
            + Create Invoice
          </Button>
        </div>
      </div>

      <Card padding="none">
        <div class="card-header">
          <h2 class="card-title">All Invoices</h2>
          <div style="display: flex; gap: 8px;">
            <Select
              options={statusOptions}
              value={statusFilter()}
              onChange={(e) => {
                setStatusFilter(e.currentTarget.value);
                setPage(1);
              }}
              style="width: 160px;"
            />
            <Input
              placeholder="Search invoices..."
              value={searchTerm()}
              onInput={(e) => {
                setSearchTerm(e.currentTarget.value);
                setPage(1);
              }}
              style="width: 240px;"
            />
          </div>
        </div>
        <div class="card-body" style="padding: 0;">
          <Table
            data={invoices()}
            columns={columns}
            loading={invoicesQuery.isFetching}
            emptyMessage="No invoices found. Create your first invoice to get started."
            rowKey={(invoice) => invoice.id}
          />
        </div>
        {pagination().totalPages > 1 && (
          <div class="card-footer">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span class="text-sm text-muted">
                Showing {(pagination().page - 1) * pagination().pageSize + 1} to{" "}
                {Math.min(pagination().page * pagination().pageSize, pagination().total)} of{" "}
                {pagination().total} invoices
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

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isModalOpen()}
        onClose={() => setIsModalOpen(false)}
        title={editingInvoice() ? "Edit Invoice" : "Create Invoice"}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSubmit} loading={isSubmitting()}>
              {editingInvoice() ? "Update" : "Create"} Invoice
            </Button>
          </>
        }
      >
        <div style="display: flex; flex-direction: column; gap: 20px;">
          {/* Header Fields */}
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <Select
              label="Customer *"
              options={[
                { value: "", label: "Select customer", disabled: true },
                ...customers().map((c: Customer) => ({ value: c.id, label: c.name })),
              ]}
              value={formData().customerId}
              onChange={(e) => setFormData({ ...formData(), customerId: e.currentTarget.value })}
              error={formErrors().customerId}
            />

            <Input
              label="Invoice Number *"
              value={formData().number}
              onInput={(e) => setFormData({ ...formData(), number: e.currentTarget.value })}
              error={formErrors().number}
              placeholder="INV-2024-001"
            />

            <Input
              label="Issue Date *"
              type="date"
              value={formData().issueDate}
              onInput={(e) => setFormData({ ...formData(), issueDate: e.currentTarget.value })}
              error={formErrors().issueDate}
            />

            <Input
              label="Due Date *"
              type="date"
              value={formData().dueDate}
              onInput={(e) => setFormData({ ...formData(), dueDate: e.currentTarget.value })}
              error={formErrors().dueDate}
            />

            <Input
              label="Reference"
              value={formData().reference || ""}
              onInput={(e) => setFormData({ ...formData(), reference: e.currentTarget.value })}
              placeholder="PO number or reference"
            />

            <Input
              label="Tax Amount (cents)"
              type="number"
              value={formData().taxCents}
              onInput={(e) => setFormData({ ...formData(), taxCents: parseInt(e.currentTarget.value) || 0 })}
              placeholder="0"
              hint="Enter tax in cents (e.g., 1500 for R15.00)"
            />
          </div>

          {/* Line Items */}
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <label class="input-label">Line Items</label>
              <Button variant="secondary" size="sm" onClick={addLineItem}>
                + Add Item
              </Button>
            </div>
            {formErrors().lineItems && (
              <div class="input-error" style="margin-bottom: 8px;">{formErrors().lineItems}</div>
            )}
            <div style="display: flex; flex-direction: column; gap: 8px;">
              <For each={formData().lineItems}>
                {(item, index) => (
                  <div style="display: grid; grid-template-columns: 3fr 1fr 1fr auto; gap: 8px; align-items: center;">
                    <Input
                      placeholder="Description"
                      value={item.description}
                      onInput={(e) => updateLineItem(index(), "description", e.currentTarget.value)}
                    />
                    <Input
                      type="number"
                      placeholder="Qty"
                      value={item.quantity}
                      onInput={(e) => updateLineItem(index(), "quantity", parseInt(e.currentTarget.value) || 0)}
                    />
                    <Input
                      type="number"
                      placeholder="Price (cents)"
                      value={item.unitPriceCents}
                      onInput={(e) => updateLineItem(index(), "unitPriceCents", parseInt(e.currentTarget.value) || 0)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLineItem(index())}
                      disabled={formData().lineItems.length <= 1}
                    >
                      ✕
                    </Button>
                  </div>
                )}
              </For>
            </div>
          </div>

          {/* Notes */}
          <Textarea
            label="Notes"
            value={formData().notes || ""}
            onInput={(e) => setFormData({ ...formData(), notes: e.currentTarget.value })}
            placeholder="Additional notes or payment terms..."
            rows={2}
          />

          {/* Totals Summary */}
          <Card padding="sm" style="background: var(--color-gray-50);">
            <div style="display: flex; flex-direction: column; gap: 4px;">
              <div style="display: flex; justify-content: space-between;">
                <span class="text-muted">Subtotal:</span>
                <span class="font-semibold">{formatCurrency(calculateSubtotal())}</span>
              </div>
              <div style="display: flex; justify-content: space-between;">
                <span class="text-muted">Tax:</span>
                <span class="font-semibold">{formatCurrency(formData().taxCents)}</span>
              </div>
              <div style="display: flex; justify-content: space-between; border-top: 1px solid var(--color-gray-200); padding-top: 8px; margin-top: 4px;">
                <span class="font-bold">Total:</span>
                <span class="font-bold">{formatCurrency(calculateTotal())}</span>
              </div>
            </div>
          </Card>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen()}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Invoice"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={isSubmitting()}>
              Delete
            </Button>
          </>
        }
      >
        <p>
          Are you sure you want to delete invoice <strong>{invoiceToDelete()?.number}</strong>?
        </p>
        <p class="text-muted text-sm mt-4">
          This action cannot be undone.
        </p>
      </Modal>

      {/* Import Modal */}
      <Modal
        isOpen={isImportModalOpen()}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Invoices from CSV"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsImportModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleImport} loading={isSubmitting()} disabled={!importFile()}>
              Import
            </Button>
          </>
        }
      >
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div>
            <label class="input-label">Select CSV File</label>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              style="margin-top: 8px; width: 100%;"
            />
          </div>
          <Card padding="sm" style="background: var(--color-info-bg); border: 1px solid var(--color-info);">
            <p class="text-sm" style="color: #1e40af;">
              <strong>CSV Format Requirements:</strong>
            </p>
            <ul class="text-sm text-muted" style="margin-top: 8px; padding-left: 16px;">
              <li>Required columns: number, customer_id, issue_date, due_date</li>
              <li>Optional columns: reference, notes, line_items (JSON)</li>
              <li>Dates should be in YYYY-MM-DD format</li>
              <li>Amounts should be in cents (e.g., 10000 for R100.00)</li>
            </ul>
          </Card>
        </div>
      </Modal>
    </div>
  );
}
