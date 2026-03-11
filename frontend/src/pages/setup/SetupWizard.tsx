// Setup Wizard Page
// Guide users through bank account + statement mapping setup
import { createSignal, For } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { createQuery, useQueryClient } from "@tanstack/solid-query";
import {
  getBankAccounts,
  createBankAccount,
  updateBankAccount,
  deleteBankAccount,
} from "../../lib/api";
import { Button, Input, Select, Card, Modal, Badge, toastSuccess, toastError } from "../../components/ui";
import type { BankAccount } from "../../schemas";

type BankAccountFormData = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchCode?: string;
  currency: string;
  statementFormat?: string;
};

type Step = "welcome" | "bank-accounts" | "statement-mapping" | "complete";

export default function SetupWizard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = createSignal<Step>("welcome");
  const [isModalOpen, setIsModalOpen] = createSignal(false);
  const [editingAccount, setEditingAccount] = createSignal<BankAccount | null>(null);
  const [formData, setFormData] = createSignal<BankAccountFormData>({
    bankName: "",
    accountName: "",
    accountNumber: "",
    branchCode: "",
    currency: "ZAR",
    statementFormat: "",
  });
  const [formErrors, setFormErrors] = createSignal<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  // Fetch bank accounts
  const bankAccountsQuery = createQuery(() => ({
    queryKey: ["bank-accounts"],
    queryFn: getBankAccounts,
  }));

  const bankAccounts = () => bankAccountsQuery.data?.bankAccounts || [];

  // South African banks
  const saBanks = [
    { value: "absa", label: "Absa Bank" },
    { value: "capitec", label: "Capitec Bank" },
    { value: "fbn", label: "First National Bank (FNB)" },
    { value: "nedbank", label: "Nedbank" },
    { value: "standard-bank", label: "Standard Bank" },
    { value: "investec", label: "Investec" },
    { value: "bidvest", label: "Bidvest Bank" },
    { value: "other", label: "Other" },
  ];

  const currencyOptions = [
    { value: "ZAR", label: "ZAR - South African Rand" },
    { value: "USD", label: "USD - US Dollar" },
    { value: "EUR", label: "EUR - Euro" },
    { value: "GBP", label: "GBP - British Pound" },
  ];

  // Open create/edit modal
  const openCreateModal = () => {
    setEditingAccount(null);
    setFormData({
      bankName: "",
      accountName: "",
      accountNumber: "",
      branchCode: "",
      currency: "ZAR",
      statementFormat: "",
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (account: BankAccount) => {
    setEditingAccount(account);
    setFormData({
      bankName: account.bankName,
      accountName: account.accountName,
      accountNumber: account.accountNumber,
      branchCode: account.branchCode || "",
      currency: account.currency,
      statementFormat: account.statementFormat || "",
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData().bankName.trim()) {
      errors.bankName = "Bank name is required";
    }

    if (!formData().accountName.trim()) {
      errors.accountName = "Account name is required";
    }

    if (!formData().accountNumber.trim() || formData().accountNumber.length < 4) {
      errors.accountNumber = "Valid account number is required (min 4 digits)";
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
      const accountData = {
        bankName: formData().bankName.trim(),
        accountName: formData().accountName.trim(),
        accountNumber: formData().accountNumber.trim(),
        branchCode: formData().branchCode?.trim() || undefined,
        currency: formData().currency,
        statementFormat: formData().statementFormat || undefined,
      };

      if (editingAccount()) {
        await updateBankAccount(editingAccount()!.id, accountData);
        toastSuccess("Bank account updated successfully");
      } else {
        await createBankAccount(accountData);
        toastSuccess("Bank account created successfully");
      }

      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["bank-accounts"] });
    } catch (error: any) {
      toastError(error.message || "Failed to save bank account");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle delete
  const handleDelete = async (account: BankAccount) => {
    if (!confirm(`Are you sure you want to delete ${account.accountName}?`)) return;

    setIsSubmitting(true);

    try {
      await deleteBankAccount(account.id);
      toastSuccess("Bank account deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["bank-accounts"] });
    } catch (error: any) {
      toastError(error.message || "Failed to delete bank account");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Navigation
  const nextStep = () => {
    const steps: Step[] = ["welcome", "bank-accounts", "statement-mapping", "complete"];
    const currentIndex = steps.indexOf(currentStep());
    if (currentIndex < steps.length - 1) {
      setCurrentStep(steps[currentIndex + 1]);
    }
  };

  const prevStep = () => {
    const steps: Step[] = ["welcome", "bank-accounts", "statement-mapping", "complete"];
    const currentIndex = steps.indexOf(currentStep());
    if (currentIndex > 0) {
      setCurrentStep(steps[currentIndex - 1]);
    }
  };

  const getBankLabel = (value: string) => {
    return saBanks.find((b) => b.value === value)?.label || value;
  };

  return (
    <div class="setup-wizard">
      <div class="page-header">
        <h1 class="page-title">Setup Wizard</h1>
      </div>

      {/* Progress Steps */}
      <div class="wizard-progress">
        <div class={`step ${currentStep() === "welcome" ? "active" : ""} ${["bank-accounts", "statement-mapping", "complete"].includes(currentStep()) ? "completed" : ""}`}>
          <div class="step-number">1</div>
          <div class="step-label">Welcome</div>
        </div>
        <div class={`step ${currentStep() === "bank-accounts" ? "active" : ""} ${["statement-mapping", "complete"].includes(currentStep()) ? "completed" : ""}`}>
          <div class="step-number">2</div>
          <div class="step-label">Bank Accounts</div>
        </div>
        <div class={`step ${currentStep() === "statement-mapping" ? "active" : ""} ${["complete"].includes(currentStep()) ? "completed" : ""}`}>
          <div class="step-number">3</div>
          <div class="step-label">Statement Mapping</div>
        </div>
        <div class={`step ${currentStep() === "complete" ? "active" : ""}`}>
          <div class="step-number">4</div>
          <div class="step-label">Complete</div>
        </div>
      </div>

      {/* Step Content */}
      <Card>
        <div class="card-body">
          {/* Step 1: Welcome */}
          {currentStep() === "welcome" && (
            <div class="wizard-step">
              <div class="wizard-header">
                <h2>Welcome to ReconcileZA</h2>
                <p>Let's get your reconciliation workspace set up in a few simple steps.</p>
              </div>

              <div class="wizard-features">
                <div class="feature-card">
                  <div class="feature-icon">🏦</div>
                  <h3>Connect Bank Accounts</h3>
                  <p>Add your business bank accounts to import transactions</p>
                </div>
                <div class="feature-card">
                  <div class="feature-icon">📊</div>
                  <h3>Map Statement Formats</h3>
                  <p>Configure how your bank statements should be parsed</p>
                </div>
                <div class="feature-icon">🔗</div>
                <h3>Auto-Match Transactions</h3>
                <p>Our engine will match transactions to invoices automatically</p>
              </div>

              <div class="wizard-actions">
                <Button variant="primary" size="lg" onClick={nextStep}>
                  Get Started →
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Bank Accounts */}
          {currentStep() === "bank-accounts" && (
            <div class="wizard-step">
              <div class="wizard-header">
                <h2>Connect Your Bank Accounts</h2>
                <p>Add the bank accounts you want to reconcile transactions for.</p>
              </div>

              <div class="bank-accounts-list">
                {bankAccountsQuery.isFetching ? (
                  <div class="loading">Loading bank accounts...</div>
                ) : bankAccounts().length === 0 ? (
                  <div class="empty-state">
                    <p>No bank accounts added yet.</p>
                    <Button variant="primary" onClick={openCreateModal}>
                      + Add Your First Bank Account
                    </Button>
                  </div>
                ) : (
                  <>
                    <div class="accounts-grid">
                      <For each={bankAccounts()}>
                        {(account) => (
                          <div class="account-card">
                            <div class="account-header">
                              <div class="account-icon">🏦</div>
                              <div class="account-info">
                                <h3>{getBankLabel(account.bankName)}</h3>
                                <p class="account-number">•••• {account.accountNumber.slice(-4)}</p>
                              </div>
                              <Badge variant={account.isActive ? "success" : "muted"}>
                                {account.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </div>
                            <div class="account-details">
                              <div class="detail-row">
                                <span class="label">Account Name:</span>
                                <span class="value">{account.accountName}</span>
                              </div>
                              {account.branchCode && (
                                <div class="detail-row">
                                  <span class="label">Branch Code:</span>
                                  <span class="value">{account.branchCode}</span>
                                </div>
                              )}
                              <div class="detail-row">
                                <span class="label">Currency:</span>
                                <span class="value">{account.currency}</span>
                              </div>
                            </div>
                            <div class="account-actions">
                              <Button variant="ghost" size="sm" onClick={() => openEditModal(account)}>
                                Edit
                              </Button>
                              <Button variant="danger" size="sm" onClick={() => handleDelete(account)}>
                                Delete
                              </Button>
                            </div>
                          </div>
                        )}
                      </For>
                    </div>
                    <Button variant="secondary" onClick={openCreateModal}>
                      + Add Another Bank Account
                    </Button>
                  </>
                )}
              </div>

              <div class="wizard-actions">
                <Button variant="secondary" onClick={prevStep}>
                  ← Back
                </Button>
                <Button
                  variant="primary"
                  onClick={nextStep}
                  disabled={bankAccounts().length === 0}
                >
                  Continue →
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Statement Mapping */}
          {currentStep() === "statement-mapping" && (
            <div class="wizard-step">
              <div class="wizard-header">
                <h2>Statement Format Mapping</h2>
                <p>Configure how your bank statements should be parsed when imported.</p>
              </div>

              <div class="mapping-info">
                <Card padding="sm" style="background: var(--color-info-bg); border: 1px solid var(--color-info);">
                  <p class="text-sm" style="color: #1e40af;">
                    <strong>💡 Tip:</strong> You can configure statement mappings later when you import your first statement.
                    ReconcileZA supports CSV and OFX formats from all major South African banks.
                  </p>
                </Card>
              </div>

              <div class="supported-formats">
                <h3>Supported Formats</h3>
                <div class="formats-grid">
                  <div class="format-card">
                    <div class="format-icon">📄</div>
                    <h4>CSV</h4>
                    <p>Comma-separated values</p>
                  </div>
                  <div class="format-card">
                    <div class="format-icon">📋</div>
                    <h4>OFX</h4>
                    <p>Open Financial Exchange</p>
                  </div>
                  <div class="format-card">
                    <div class="format-icon">📊</div>
                    <h4>Excel</h4>
                    <p>XLS/XLSX (coming soon)</p>
                  </div>
                </div>
              </div>

              <div class="wizard-actions">
                <Button variant="secondary" onClick={prevStep}>
                  ← Back
                </Button>
                <Button variant="primary" onClick={nextStep}>
                  Continue →
                </Button>
              </div>
            </div>
          )}

          {/* Step 4: Complete */}
          {currentStep() === "complete" && (
            <div class="wizard-step">
              <div class="wizard-header">
                <div class="complete-icon">✅</div>
                <h2>You're All Set!</h2>
                <p>Your workspace is ready. Start importing transactions and reconciling payments.</p>
              </div>

              <div class="next-steps">
                <h3>What's Next?</h3>
                <ul class="steps-list">
                  <li>
                    <span class="step-bullet">📥</span>
                    <div>
                      <strong>Import Bank Statements</strong>
                      <p>Upload your first bank statement to start reconciling</p>
                    </div>
                  </li>
                  <li>
                    <span class="step-bullet">📄</span>
                    <div>
                      <strong>Add Invoices</strong>
                      <p>Create or import invoices to match against transactions</p>
                    </div>
                  </li>
                  <li>
                    <span class="step-bullet">🔍</span>
                    <div>
                      <strong>Review Matches</strong>
                      <p>Review auto-matched transactions and handle exceptions</p>
                    </div>
                  </li>
                </ul>
              </div>

              <div class="wizard-actions">
                <Button variant="primary" size="lg" onClick={() => navigate("/imports")}>
                  📥 Go to Imports
                </Button>
                <Button variant="secondary" size="lg" onClick={() => navigate("/dashboard")}>
                  📊 Go to Dashboard
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isModalOpen()}
        onClose={() => setIsModalOpen(false)}
        title={editingAccount() ? "Edit Bank Account" : "Add Bank Account"}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSubmit} loading={isSubmitting()}>
              {editingAccount() ? "Update" : "Add"} Account
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} style="display: flex; flex-direction: column; gap: 16px;">
          <Select
            label="Bank *"
            options={[
              { value: "", label: "Select a bank", disabled: true },
              ...saBanks,
            ]}
            value={formData().bankName}
            onChange={(e) => setFormData({ ...formData(), bankName: e.currentTarget.value })}
            error={formErrors().bankName}
          />

          <Input
            label="Account Name *"
            value={formData().accountName}
            onInput={(e) => setFormData({ ...formData(), accountName: e.currentTarget.value })}
            error={formErrors().accountName}
            placeholder="Main Business Account"
          />

          <Input
            label="Account Number *"
            type="text"
            value={formData().accountNumber}
            onInput={(e) => setFormData({ ...formData(), accountNumber: e.currentTarget.value })}
            error={formErrors().accountNumber}
            placeholder="123456789"
          />

          <Input
            label="Branch Code"
            type="text"
            value={formData().branchCode || ""}
            onInput={(e) => setFormData({ ...formData(), branchCode: e.currentTarget.value })}
            placeholder="632005 (optional)"
          />

          <Select
            label="Currency"
            options={currencyOptions}
            value={formData().currency}
            onChange={(e) => setFormData({ ...formData(), currency: e.currentTarget.value })}
          />
        </form>
      </Modal>
    </div>
  );
}
