// Reports Page
// Reconciliation summaries, outstanding invoices, and export functionality
import { createSignal, createMemo } from "solid-js";
import { createQuery } from "@tanstack/solid-query";
import {
  getReconciliationReport,
  exportReconciliationData,
  getDashboardStats,
} from "../../lib/api";
import { Button, Input, Select, Card, Table, Badge, toastSuccess, toastError } from "../../components/ui";

type PeriodType = "daily" | "weekly" | "monthly";

type ReportSummary = {
  period: string;
  totalTransactions: number;
  reconciledTransactions: number;
  unmatchedTransactions: number;
  totalAmountCents: number;
  reconciledAmountCents: number;
  discrepancies: number;
};

export default function Reports() {
  const [periodType, setPeriodType] = createSignal<PeriodType>("monthly");
  const [startDate, setStartDate] = createSignal<string>(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
  const [endDate, setEndDate] = createSignal<string>(new Date().toISOString().split("T")[0]);
  const [isExporting, setIsExporting] = createSignal(false);
  const [exportFormat, setExportFormat] = createSignal<"csv" | "xlsx">("csv");

  // Fetch dashboard stats
  const statsQuery = createQuery(() => ({
    queryKey: ["dashboard", "stats"],
    queryFn: getDashboardStats,
  }));

  // Fetch reconciliation report
  const reportQuery = createQuery(() => ({
    queryKey: ["reports", "reconciliation", {
      startDate: startDate(),
      endDate: endDate(),
      period: periodType(),
    }],
    queryFn: () => getReconciliationReport({
      startDate: startDate(),
      endDate: endDate(),
      period: periodType(),
    }),
  }));

  const stats = () => statsQuery.data;
  const reportData = createMemo(() => (reportQuery.data as any)?.summaries || []);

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

  // Format period display
  const formatPeriod = (period: string, type: PeriodType) => {
    const date = new Date(period);
    switch (type) {
      case "daily":
        return date.toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" });
      case "weekly":
        return `Week of ${date.toLocaleDateString("en-ZA", { day: "numeric", month: "short" })}`;
      case "monthly":
        return date.toLocaleDateString("en-ZA", { month: "long", year: "numeric" });
      default:
        return period;
    }
  };

  // Calculate reconciliation rate
  const reconciliationRate = createMemo(() => {
    const total = reportData().reduce((sum: number, r: any) => sum + r.totalTransactions, 0);
    const reconciled = reportData().reduce((sum: number, r: any) => sum + r.reconciledTransactions, 0);
    if (total === 0) return 0;
    return Math.round((reconciled / total) * 100);
  });

  // Handle export
  const handleExport = async () => {
    setIsExporting(true);

    try {
      const blob = await exportReconciliationData({
        startDate: startDate(),
        endDate: endDate(),
        format: exportFormat(),
      });

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `reconciliation-report-${startDate()}-to-${endDate()}.${exportFormat()}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toastSuccess("Report exported successfully");
    } catch (error: any) {
      toastError(error.message || "Failed to export report");
    } finally {
      setIsExporting(false);
    }
  };

  // Period options
  const periodOptions = [
    { value: "daily", label: "Daily" },
    { value: "weekly", label: "Weekly" },
    { value: "monthly", label: "Monthly" },
  ];

  // Format options
  const formatOptions = [
    { value: "csv", label: "CSV" },
    { value: "xlsx", label: "Excel (XLSX)" },
  ];

  // Summary table columns
  const summaryColumns = [
    {
      key: "period",
      header: "Period",
      cell: (summary: ReportSummary) => formatPeriod(summary.period, periodType()),
    },
    {
      key: "totalTransactions",
      header: "Total Transactions",
      cell: (summary: ReportSummary) => summary.totalTransactions.toLocaleString(),
    },
    {
      key: "reconciledTransactions",
      header: "Reconciled",
      cell: (summary: ReportSummary) => (
        <span class="amount-positive">{summary.reconciledTransactions.toLocaleString()}</span>
      ),
    },
    {
      key: "unmatchedTransactions",
      header: "Unmatched",
      cell: (summary: ReportSummary) => (
        <span class="amount-negative">{summary.unmatchedTransactions.toLocaleString()}</span>
      ),
    },
    {
      key: "reconciliationRate",
      header: "Reconciliation Rate",
      cell: (summary: ReportSummary) => {
        const rate = summary.totalTransactions === 0
          ? 0
          : Math.round((summary.reconciledTransactions / summary.totalTransactions) * 100);
        return (
          <Badge variant={rate >= 90 ? "success" : rate >= 70 ? "warning" : "error"} size="sm">
            {rate}%
          </Badge>
        );
      },
    },
    {
      key: "totalAmount",
      header: "Total Amount",
      cell: (summary: ReportSummary) => formatCurrency(Math.abs(summary.totalAmountCents)),
    },
    {
      key: "reconciledAmount",
      header: "Reconciled Amount",
      cell: (summary: ReportSummary) => formatCurrency(Math.abs(summary.reconciledAmountCents)),
    },
    {
      key: "discrepancies",
      header: "Discrepancies",
      cell: (summary: ReportSummary) => (
        <Badge variant={summary.discrepancies > 0 ? "error" : "success"} size="sm">
          {summary.discrepancies}
        </Badge>
      ),
    },
  ];

  return (
    <div class="reports-page">
      <div class="page-header">
        <h1 class="page-title">Reports</h1>
        <div class="page-actions">
          <Select
            options={formatOptions}
            value={exportFormat()}
            onChange={(e) => setExportFormat(e.currentTarget.value as "csv" | "xlsx")}
            style="width: 140px;"
          />
          <Button
            variant="primary"
            onClick={handleExport}
            loading={isExporting()}
          >
            📥 Export Report
          </Button>
        </div>
      </div>

      {/* Date Range & Period Selector */}
      <Card padding="sm" style="margin-bottom: 16px;">
        <div style="display: flex; gap: 16px; align-items: center; flex-wrap: wrap;">
          <Select
            label="Period Type:"
            options={periodOptions}
            value={periodType()}
            onChange={(e) => setPeriodType(e.currentTarget.value as PeriodType)}
            style="width: 160px;"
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

      {/* KPI Summary Cards */}
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon">📊</div>
          <div class="kpi-content">
            <div class="kpi-label">Total Transactions</div>
            <div class="kpi-value">
              {reportData().reduce((sum: number, r: any) => sum + r.totalTransactions, 0).toLocaleString()}
            </div>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon">✅</div>
          <div class="kpi-content">
            <div class="kpi-label">Reconciled</div>
            <div class="kpi-value">
              {reportData().reduce((sum: number, r: any) => sum + r.reconciledTransactions, 0).toLocaleString()}
            </div>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon">⏳</div>
          <div class="kpi-content">
            <div class="kpi-label">Unmatched</div>
            <div class="kpi-value">
              {reportData().reduce((sum: number, r: any) => sum + r.unmatchedTransactions, 0).toLocaleString()}
            </div>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon">📈</div>
          <div class="kpi-content">
            <div class="kpi-label">Reconciliation Rate</div>
            <div class="kpi-value">{reconciliationRate()}%</div>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon">💰</div>
          <div class="kpi-content">
            <div class="kpi-label">Total Amount</div>
            <div class="kpi-value">
              {formatCurrency(
                Math.abs(reportData().reduce((sum: number, r: any) => sum + r.totalAmountCents, 0))
              )}
            </div>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon">⚠️</div>
          <div class="kpi-content">
            <div class="kpi-label">Discrepancies</div>
            <div class="kpi-value">
              {reportData().reduce((sum: number, r: any) => sum + r.discrepancies, 0).toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Report Table */}
      <Card padding="none">
        <div class="card-header">
          <h2 class="card-title">Reconciliation Summary</h2>
          <span class="text-sm text-muted">
            {formatDate(startDate())} - {formatDate(endDate())}
          </span>
        </div>
        <div class="card-body" style="padding: 0;">
          <Table
            data={reportData()}
            columns={summaryColumns}
            loading={reportQuery.isFetching}
            emptyMessage="No data available for the selected period."
            rowKey={(summary) => summary.period}
          />
        </div>
      </Card>

      {/* Outstanding Invoices Summary */}
      <Card padding="none" style="margin-top: 16px;">
        <div class="card-header">
          <h2 class="card-title">Outstanding Invoices Overview</h2>
        </div>
        <div class="card-body">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
            <div class="stat-box">
              <div class="stat-label">Total Invoices</div>
              <div class="stat-value">{(stats() as any)?.totalInvoices || 0}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Paid</div>
              <div class="stat-value amount-positive">{(stats() as any)?.paidCount || 0}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Partially Paid</div>
              <div class="stat-value amount-negative">{(stats() as any)?.partiallyPaidCount || 0}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Overdue</div>
              <div class="stat-value amount-negative">{(stats() as any)?.overdueCount || 0}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Outstanding Amount</div>
              <div class="stat-value amount-negative">
                {formatCurrency((stats() as any)?.totalOutstandingCents || 0)}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Export Options Info */}
      <Card padding="sm" style="margin-top: 16px; background: var(--color-info-bg); border: 1px solid var(--color-info);">
        <p class="text-sm font-semibold" style="margin-bottom: 8px; color: #1e40af;">
          📊 Export Options:
        </p>
        <ul class="text-sm text-muted" style="padding-left: 16px; line-height: 1.8; color: #1e40af;">
          <li><strong>CSV:</strong> Comma-separated values, compatible with Excel, Google Sheets, and accounting software</li>
          <li><strong>Excel (XLSX):</strong> Full-featured Excel format with formatting and multiple sheets</li>
          <li>Exports include: transaction details, matching information, reconciliation status, and audit trail</li>
        </ul>
      </Card>
    </div>
  );
}
