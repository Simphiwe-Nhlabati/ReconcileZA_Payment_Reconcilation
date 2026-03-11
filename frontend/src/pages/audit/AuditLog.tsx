// Audit Log Page
// View audit trail of all sensitive actions in the system
import { createSignal, createMemo } from "solid-js";
import { createQuery } from "@tanstack/solid-query";
import { getAuditLogs } from "../../lib/api";
import { Button, Input, Select, Card, Table, Badge } from "../../components/ui";
import type { AuditLog, AuditAction } from "../../schemas";

export default function AuditLog() {
  const [actionFilter, setActionFilter] = createSignal<string>("all");
  const [startDate, setStartDate] = createSignal<string>(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
  const [endDate, setEndDate] = createSignal<string>(new Date().toISOString().split("T")[0]);
  const [page, setPage] = createSignal(1);
  const [pageSize] = createSignal(20);

  // Fetch audit logs
  const auditLogsQuery = createQuery(() => ({
    queryKey: ["audit-logs", {
      page: page(),
      pageSize: pageSize(),
      action: actionFilter() !== "all" ? actionFilter() : undefined,
      startDate: startDate(),
      endDate: endDate(),
    }],
    queryFn: () => getAuditLogs({
      page: page(),
      pageSize: pageSize(),
      action: actionFilter() !== "all" ? actionFilter() as AuditAction : undefined,
      startDate: startDate(),
      endDate: endDate(),
    }),
  }));

  const auditLogs = createMemo(() => (auditLogsQuery.data as any)?.auditLogs || []);
  const pagination = createMemo(() => (auditLogsQuery.data as any)?.pagination || { page: 1, pageSize: 20, total: 0, totalPages: 0 });

  // Format date
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-ZA", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Get action badge variant
  const getActionVariant = (action: string) => {
    const createActions = ["invoice_created", "customer_created", "match_created"];
    const updateActions = ["invoice_updated", "customer_updated", "match_updated", "settings_updated"];
    const deleteActions = ["invoice_deleted", "customer_deleted", "match_deleted"];
    const authActions = ["login", "logout"];
    const matchActions = ["manual_match", "manual_unmatch"];

    if (createActions.includes(action)) return "success";
    if (updateActions.includes(action)) return "info";
    if (deleteActions.includes(action)) return "error";
    if (authActions.includes(action)) return "muted";
    if (matchActions.includes(action)) return "warning";
    return "muted";
  };

  // Get action icon
  const getActionIcon = (action: string) => {
    const iconMap: Record<string, string> = {
      login: "🔑",
      logout: "🚪",
      invoice_created: "📄",
      invoice_updated: "✏️",
      invoice_deleted: "🗑️",
      customer_created: "👥",
      customer_updated: "✏️",
      customer_deleted: "🗑️",
      transaction_imported: "📥",
      match_created: "🔗",
      match_updated: "✏️",
      match_deleted: "🗑️",
      manual_match: "🔗",
      manual_unmatch: "✂️",
      role_changed: "👤",
      settings_updated: "⚙️",
    };
    return iconMap[action] || "•";
  };

  // Format action display
  const formatAction = (action: string) => {
    return action
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Format entity type
  const formatEntityType = (type: string) => {
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Action filter options
  const actionOptions = [
    { value: "all", label: "All Actions" },
    { value: "login", label: "Login" },
    { value: "logout", label: "Logout" },
    { value: "invoice_created", label: "Invoice Created" },
    { value: "invoice_updated", label: "Invoice Updated" },
    { value: "invoice_deleted", label: "Invoice Deleted" },
    { value: "customer_created", label: "Customer Created" },
    { value: "customer_updated", label: "Customer Updated" },
    { value: "customer_deleted", label: "Customer Deleted" },
    { value: "transaction_imported", label: "Transaction Imported" },
    { value: "match_created", label: "Match Created" },
    { value: "match_updated", label: "Match Updated" },
    { value: "match_deleted", label: "Match Deleted" },
    { value: "manual_match", label: "Manual Match" },
    { value: "manual_unmatch", label: "Manual Unmatch" },
    { value: "role_changed", label: "Role Changed" },
    { value: "settings_updated", label: "Settings Updated" },
  ];

  // Table columns
  const columns = [
    {
      key: "timestamp",
      header: "Timestamp",
      cell: (log: AuditLog) => (
        <div>
          <div class="font-semibold">{formatDate(log.createdAt)}</div>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      cell: (log: AuditLog) => (
        <div style="display: flex; align-items: center; gap: 8px;">
          <span>{getActionIcon(log.action)}</span>
          <Badge variant={getActionVariant(log.action)} size="sm">
            {formatAction(log.action)}
          </Badge>
        </div>
      ),
    },
    {
      key: "entity",
      header: "Entity",
      cell: (log: AuditLog) => (
        <div>
          <div class="font-semibold">{formatEntityType(log.entityType)}</div>
          <div class="text-sm text-muted" style="font-family: var(--font-mono);">
            {log.entityId.slice(0, 8)}...
          </div>
        </div>
      ),
    },
    {
      key: "user",
      header: "User",
      cell: (log: AuditLog) => (
        <div>
          <div class="font-semibold">{(log as any).userName || "System"}</div>
          <div class="text-sm text-muted">{(log as any).userEmail || "-"}</div>
        </div>
      ),
    },
    {
      key: "details",
      header: "Details",
      cell: (log: AuditLog) => {
        const details = log.details;
        if (!details || Object.keys(details).length === 0) {
          return <span class="text-muted">-</span>;
        }

        const detailEntries = Object.entries(details).slice(0, 2);
        return (
          <div class="text-sm">
            {detailEntries.map(([key, value]) => (
              <div style="margin-bottom: 2px;">
                <span class="text-muted">{key}:</span>{" "}
                <span class="font-semibold" style="font-family: var(--font-mono);">
                  {String(value)}
                </span>
              </div>
            ))}
            {Object.keys(details).length > 2 && (
              <div class="text-muted">+{Object.keys(details).length - 2} more</div>
            )}
          </div>
        );
      },
    },
    {
      key: "ipAddress",
      header: "IP Address",
      cell: (log: AuditLog) => (
        <span class="text-muted" style="font-family: var(--font-mono);">
          {log.ipAddress || "-"}
        </span>
      ),
    },
  ];

  return (
    <div class="audit-log-page">
      <div class="page-header">
        <h1 class="page-title">Audit Log</h1>
        <div class="page-actions">
          <Badge variant="info" size="md">
            🔒 Compliance & Security
          </Badge>
        </div>
      </div>

      {/* Info Banner */}
      <Card padding="sm" style="margin-bottom: 16px; background: var(--color-info-bg); border: 1px solid var(--color-info);">
        <p class="text-sm" style="color: #1e40af;">
          <strong>📋 Audit Trail:</strong> This log records all sensitive actions performed in your workspace,
          including logins, data changes, matches, and configuration updates. Use this for compliance,
          security audits, and troubleshooting.
        </p>
      </Card>

      {/* Filters */}
      <Card padding="sm" style="margin-bottom: 16px;">
        <div style="display: flex; gap: 16px; align-items: center; flex-wrap: wrap;">
          <Select
            label="Action:"
            options={actionOptions}
            value={actionFilter()}
            onChange={(e) => {
              setActionFilter(e.currentTarget.value);
              setPage(1);
            }}
            style="width: 220px;"
          />
          <Input
            label="Start Date:"
            type="date"
            value={startDate()}
            onInput={(e) => setStartDate(e.currentTarget.value)}
            style="width: 180px;"
          />
          <Input
            label="End Date:"
            type="date"
            value={endDate()}
            onInput={(e) => setEndDate(e.currentTarget.value)}
            style="width: 180px;"
          />
        </div>
      </Card>

      {/* Audit Logs Table */}
      <Card padding="none">
        <div class="card-header">
          <h2 class="card-title">Audit Trail</h2>
          <span class="text-sm text-muted">
            {pagination().total} log entries found
          </span>
        </div>
        <div class="card-body" style="padding: 0;">
          <Table
            data={auditLogs()}
            columns={columns}
            loading={auditLogsQuery.isFetching}
            emptyMessage="No audit logs found for the selected filters."
            rowKey={(log) => log.id}
          />
        </div>
        {pagination().totalPages > 1 && (
          <div class="card-footer">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span class="text-sm text-muted">
                Showing {(pagination().page - 1) * pagination().pageSize + 1} to{" "}
                {Math.min(pagination().page * pagination().pageSize, pagination().total)} of{" "}
                {pagination().total} entries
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

      {/* Audit Info Footer */}
      <Card padding="sm" style="margin-top: 16px;">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
          <div>
            <div class="text-sm font-semibold" style="margin-bottom: 4px;">🔒 Data Retention</div>
            <div class="text-sm text-muted">Audit logs are retained for 7 years for compliance purposes</div>
          </div>
          <div>
            <div class="text-sm font-semibold" style="margin-bottom: 4px;">👁️ Access Control</div>
            <div class="text-sm text-muted">Only Admin and Finance roles can view audit logs</div>
          </div>
          <div>
            <div class="text-sm font-semibold" style="margin-bottom: 4px;">📊 Export</div>
            <div class="text-sm text-muted">Contact support to export full audit history</div>
          </div>
        </div>
      </Card>
    </div>
  );
}
