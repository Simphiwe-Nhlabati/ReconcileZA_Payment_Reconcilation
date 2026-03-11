// Customers Page
// Customer management with list, create, edit functionality
import { createSignal, createMemo } from "solid-js";
import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { getCustomers, createCustomer, updateCustomer, deleteCustomer } from "../../lib/api";
import { Button, Input, Textarea, Card, Table, Modal, Badge } from "../../components/ui";
import { toastSuccess, toastError } from "../../components/ui/Toast";
import type { Customer, CreateCustomerRequest } from "../../schemas";

type CustomerFormData = {
  name: string;
  email?: string;
  phone?: string;
  registrationNumber?: string;
  tags: string;
  notes?: string;
};

export default function Customers() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = createSignal("");
  const [page, setPage] = createSignal(1);
  const [pageSize] = createSignal(10);
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = createSignal(false);
  const [editingCustomer, setEditingCustomer] = createSignal<Customer | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = createSignal(false);
  const [customerToDelete, setCustomerToDelete] = createSignal<Customer | null>(null);
  
  // Form state
  const [formData, setFormData] = createSignal<CustomerFormData>({
    name: "",
    email: "",
    phone: "",
    registrationNumber: "",
    tags: "",
    notes: "",
  });
  const [formErrors, setFormErrors] = createSignal<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  // Fetch customers
  const customersQuery = createQuery(() => ({
    queryKey: ["customers", { page: page(), pageSize: pageSize(), search: searchTerm() }],
    queryFn: () => getCustomers({ 
      page: page(), 
      pageSize: pageSize(), 
      search: searchTerm() || undefined 
    }),
  }));

  const customers = createMemo(() => (customersQuery.data as any)?.customers || []);
  const pagination = createMemo(() => (customersQuery.data as any)?.pagination || { page: 1, pageSize: 10, total: 0, totalPages: 0 });

  // Open create modal
  const openCreateModal = () => {
    setEditingCustomer(null);
    setFormData({
      name: "",
      email: "",
      phone: "",
      registrationNumber: "",
      tags: "",
      notes: "",
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  // Open edit modal
  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormData({
      name: customer.name,
      email: customer.email || "",
      phone: customer.phone || "",
      registrationNumber: customer.registrationNumber || "",
      tags: customer.tags?.join(", ") || "",
      notes: customer.notes || "",
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  // Open delete confirmation
  const openDeleteModal = (customer: Customer) => {
    setCustomerToDelete(customer);
    setIsDeleteModalOpen(true);
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData().name.trim()) {
      errors.name = "Customer name is required";
    }

    if (formData().email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData().email!)) {
      errors.email = "Invalid email format";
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
      const tagsArray = formData()
        .tags
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const customerData: CreateCustomerRequest = {
        name: formData().name.trim(),
        email: formData().email?.trim() || undefined,
        phone: formData().phone?.trim() || undefined,
        registrationNumber: formData().registrationNumber?.trim() || undefined,
        tags: tagsArray,
        notes: formData().notes?.trim() || undefined,
      };

      if (editingCustomer()) {
        await updateCustomer(editingCustomer()!.id, customerData);
        toastSuccess("Customer updated successfully");
      } else {
        await createCustomer(customerData);
        toastSuccess("Customer created successfully");
      }

      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    } catch (error: any) {
      toastError(error.message || "Failed to save customer");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (!customerToDelete()) return;

    setIsSubmitting(true);

    try {
      await deleteCustomer(customerToDelete()!.id);
      toastSuccess("Customer deleted successfully");
      setIsDeleteModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    } catch (error: any) {
      toastError(error.message || "Failed to delete customer");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Table columns
  const columns = [
    { 
      key: "name", 
      header: "Customer",
      cell: (customer: Customer) => (
        <div>
          <div class="font-semibold">{customer.name}</div>
          {customer.registrationNumber && (
            <div class="text-sm text-muted">{customer.registrationNumber}</div>
          )}
        </div>
      ),
    },
    { 
      key: "email", 
      header: "Contact",
      cell: (customer: Customer) => (
        <div>
          {customer.email && <div>{customer.email}</div>}
          {customer.phone && <div class="text-sm text-muted">{customer.phone}</div>}
        </div>
      ),
    },
    {
      key: "tags",
      header: "Tags",
      cell: (customer: Customer) => (
        <div style="display: flex; gap: 4px; flex-wrap: wrap;">
          {customer.tags?.slice(0, 3).map((tag) => (
            <Badge variant="muted" size="sm">{tag}</Badge>
          ))}
          {customer.tags && customer.tags.length > 3 && (
            <Badge variant="muted" size="sm">+{customer.tags.length - 3}</Badge>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (customer: Customer) => (
        <Badge variant={customer.isActive ? "success" : "muted"} size="sm">
          {customer.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (customer: Customer) => (
        <div style="display: flex; gap: 8px;">
          <Button variant="ghost" size="sm" onClick={() => openEditModal(customer)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => openDeleteModal(customer)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div class="customers-page">
      <div class="page-header">
        <h1 class="page-title">Customers</h1>
        <div class="page-actions">
          <Button variant="primary" onClick={openCreateModal}>
            + Add Customer
          </Button>
        </div>
      </div>

      <Card padding="none">
        <div class="card-header">
          <h2 class="card-title">All Customers</h2>
          <Input
            placeholder="Search customers..."
            value={searchTerm()}
            onInput={(e) => {
              setSearchTerm(e.currentTarget.value);
              setPage(1);
            }}
            style="width: 280px;"
          />
        </div>
        <div class="card-body" style="padding: 0;">
          <Table
            data={customers()}
            columns={columns}
            loading={customersQuery.isFetching}
            emptyMessage="No customers found. Add your first customer to get started."
            rowKey={(customer) => customer.id}
          />
        </div>
        {pagination().totalPages > 1 && (
          <div class="card-footer">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span class="text-sm text-muted">
                Showing {(pagination().page - 1) * pagination().pageSize + 1} to{" "}
                {Math.min(pagination().page * pagination().pageSize, pagination().total)} of{" "}
                {pagination().total} customers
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
        title={editingCustomer() ? "Edit Customer" : "Add Customer"}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSubmit} loading={isSubmitting()}>
              {editingCustomer() ? "Update" : "Create"} Customer
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} style="display: flex; flex-direction: column; gap: 16px;">
          <Input
            label="Customer Name *"
            value={formData().name}
            onInput={(e) => setFormData({ ...formData(), name: e.currentTarget.value })}
            error={formErrors().name}
            placeholder="Acme (Pty) Ltd"
          />

          <Input
            label="Email"
            type="email"
            value={formData().email}
            onInput={(e) => setFormData({ ...formData(), email: e.currentTarget.value })}
            error={formErrors().email}
            placeholder="contact@acme.co.za"
          />

          <Input
            label="Phone"
            type="tel"
            value={formData().phone}
            onInput={(e) => setFormData({ ...formData(), phone: e.currentTarget.value })}
            placeholder="+27 11 123 4567"
          />

          <Input
            label="Registration Number"
            value={formData().registrationNumber}
            onInput={(e) => setFormData({ ...formData(), registrationNumber: e.currentTarget.value })}
            placeholder="2024/123456/07"
          />

          <Input
            label="Tags (comma-separated)"
            value={formData().tags}
            onInput={(e) => setFormData({ ...formData(), tags: e.currentTarget.value })}
            placeholder="retail, wholesale, vip"
            hint="Add tags to categorize customers"
          />

          <Textarea
            label="Notes"
            value={formData().notes}
            onInput={(e) => setFormData({ ...formData(), notes: e.currentTarget.value })}
            placeholder="Additional notes about this customer..."
            rows={3}
          />
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen()}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Customer"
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
          Are you sure you want to delete <strong>{customerToDelete()?.name}</strong>?
        </p>
        <p class="text-muted text-sm mt-4">
          This action cannot be undone. Any invoices linked to this customer will be affected.
        </p>
      </Modal>
    </div>
  );
}
