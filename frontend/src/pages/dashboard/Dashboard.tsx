// Dashboard Page
import { createSignal, createEffect, onCleanup } from "solid-js";
import { createQuery } from "@tanstack/solid-query";
import { getDashboardStats, getTransactions, getInvoices } from "../../lib/api";
import { wsService, type WebSocketEvent } from "../../services/websocket";
import { A } from "@solidjs/router";

export default function Dashboard() {
  const [activityFeed, setActivityFeed] = createSignal<WebSocketEvent[]>([]);

  // Fetch dashboard stats
  const statsQuery = createQuery(() => ({
    queryKey: ["dashboard", "stats"],
    queryFn: getDashboardStats,
    refetchInterval: 30000, // Refresh every 30s
  }));

  // Fetch recent transactions
  const transactionsQuery = createQuery(() => ({
    queryKey: ["transactions", { page: 1, pageSize: 5 }],
    queryFn: () => getTransactions({ page: 1, pageSize: 5 }),
  }));

  // Fetch recent invoices
  const invoicesQuery = createQuery(() => ({
    queryKey: ["invoices", { page: 1, pageSize: 5 }],
    queryFn: () => getInvoices({ page: 1, pageSize: 5 }),
  }));

  // Listen to WebSocket events for real-time activity
  createEffect(() => {
    const unsubscribe = wsService.subscribe((event) => {
      setActivityFeed((prev) => [event, ...prev.slice(0, 9)]);
    });

    onCleanup(() => unsubscribe());
  });

  const stats = () => statsQuery.data;
  const transactions = () => (transactionsQuery.data as any)?.transactions || [];
  const invoices = () => (invoicesQuery.data as any)?.invoices || [];

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat("en-ZA", {
      style: "currency",
      currency: "ZAR",
    }).format(cents / 100);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-ZA", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusClass = (status: string) => {
    const statusMap: Record<string, string> = {
      matched: "status-success",
      paid: "status-success",
      partially_paid: "status-warning",
      pending: "status-warning",
      unmatched: "status-error",
      overdue: "status-error",
      draft: "status-muted",
    };
    return statusMap[status] || "status-muted";
  };

  return (
    <div class="dashboard">
      <div class="page-header">
        <h1 class="page-title">Dashboard</h1>
        <div class="page-actions">
          <A href="/imports" class="btn btn-primary">
            📥 Import Transactions
          </A>
        </div>
      </div>

      {/* KPI Cards */}
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon">💰</div>
          <div class="kpi-content">
            <div class="kpi-label">Total Invoices</div>
            <div class="kpi-value">{(stats() as any)?.totalInvoices || 0}</div>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon">✅</div>
          <div class="kpi-content">
            <div class="kpi-label">Reconciled</div>
            <div class="kpi-value">{(stats() as any)?.reconciledCount || 0}</div>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon">⏳</div>
          <div class="kpi-content">
            <div class="kpi-label">Pending Review</div>
            <div class="kpi-value">{(stats() as any)?.pendingReview || 0}</div>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon">⚠️</div>
          <div class="kpi-content">
            <div class="kpi-label">Overdue</div>
            <div class="kpi-value">{(stats() as any)?.overdueCount || 0}</div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div class="dashboard-grid">
        {/* Recent Transactions */}
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Recent Transactions</h2>
            <A href="/imports" class="card-link">
              View All →
            </A>
          </div>
          <div class="card-body">
            {transactionsQuery.isFetching ? (
              <div class="loading">Loading...</div>
            ) : transactions().length === 0 ? (
              <div class="empty-state">
                <p>No transactions yet</p>
                <A href="/imports" class="btn btn-secondary">
                  Import your first statement
                </A>
              </div>
            ) : (
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Reference</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions().map((tx: any) => (
                    <tr>
                      <td>{formatDate(tx.transactionDate)}</td>
                      <td>{tx.description}</td>
                      <td>{tx.reference || "-"}</td>
                      <td class={tx.amountCents >= 0 ? "amount-positive" : "amount-negative"}>
                        {formatCurrency(Math.abs(tx.amountCents))}
                      </td>
                      <td>
                        <span class={`status-badge ${getStatusClass(tx.isReconciled ? "matched" : "unmatched")}`}>
                          {tx.isReconciled ? "Matched" : "Unmatched"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Recent Invoices */}
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Recent Invoices</h2>
            <A href="/invoices" class="card-link">
              View All →
            </A>
          </div>
          <div class="card-body">
            {invoicesQuery.isFetching ? (
              <div class="loading">Loading...</div>
            ) : invoices().length === 0 ? (
              <div class="empty-state">
                <p>No invoices yet</p>
                <A href="/invoices" class="btn btn-secondary">
                  Create your first invoice
                </A>
              </div>
            ) : (
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices().map((invoice: any) => (
                    <tr>
                      <td>{invoice.number}</td>
                      <td>{invoice.customerName}</td>
                      <td>{formatCurrency(invoice.totalCents)}</td>
                      <td>
                        <span class={`status-badge ${getStatusClass(invoice.status)}`}>
                          {invoice.status.replace("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Real-time Activity Feed */}
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">🔔 Live Activity Feed</h2>
          <span class={`connection-status ${wsService.isConnected() ? "connected" : "disconnected"}`}>
            ● {wsService.isConnected() ? "Connected" : "Disconnected"}
          </span>
        </div>
        <div class="card-body">
          {activityFeed().length === 0 ? (
            <div class="empty-state">
              <p>Waiting for real-time events...</p>
            </div>
          ) : (
            <ul class="activity-feed">
              {activityFeed().map((event) => (
                <li class="activity-item">
                  <span class="activity-icon">
                    {event.type === "import_completed" && "✅"}
                    {event.type === "match_created" && "🔗"}
                    {event.type === "review_required" && "🔍"}
                    {event.type === "alert" && "⚠️"}
                  </span>
                  <span class="activity-message">
                    {event.type === "import_completed" &&
                      `Import completed: ${event.data.transactionCount} transactions`}
                    {event.type === "match_created" && "Match created between transaction and invoice"}
                    {event.type === "review_required" && `Review required: ${event.data.reason}`}
                    {event.type === "alert" && event.data.message}
                  </span>
                  <span class="activity-time">Just now</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
