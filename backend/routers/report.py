"""Reports and Dashboard router."""
from nexios import NexiosApp, Depend  # type: ignore[import]
from nexios.http import Request, Response, HTTPException  # type: ignore[import]
from sqlalchemy import select, func, and_  # type: ignore[import]
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from datetime import datetime, timedelta
from uuid import UUID
import csv
import io

from ..db import get_db
from ..models.user import User
from ..models.invoice import Invoice
from ..models.transaction import BankTransaction
from ..models.match import Match
from ..models.audit_log import AuditLog
from ..models.enums import InvoiceStatus, MatchStatus, AuditAction
from ..schemas.report import (
    DashboardStatsResponse,
    ReconciliationSummary,
    ReconciliationReportRequest,
    ReconciliationReportResponse,
    AuditLogResponse,
    AuditLogFilter,
    AuditLogListResponse,
    PaginationResponse,
)
from ..middleware.auth import require_auth


router = NexiosApp()


@router.get("/dashboard/stats")
async def get_dashboard_stats(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Get dashboard statistics."""
    company_id = user.company_id
    
    # Total invoices
    invoice_count = await db.execute(
        select(func.count()).where(Invoice.company_id == company_id)
    )
    total_invoices = invoice_count.scalar() or 0
    
    # Invoices by status
    paid_count = await db.execute(
        select(func.count()).where(
            Invoice.company_id == company_id,
            Invoice.status == InvoiceStatus.PAID
        )
    )
    paid_count = paid_count.scalar() or 0
    
    partially_paid = await db.execute(
        select(func.count()).where(
            Invoice.company_id == company_id,
            Invoice.status == InvoiceStatus.PARTIALLY_PAID
        )
    )
    partially_paid_count = partially_paid.scalar() or 0
    
    overdue = await db.execute(
        select(func.count()).where(
            Invoice.company_id == company_id,
            Invoice.status == InvoiceStatus.OVERDUE
        )
    )
    overdue_count = overdue.scalar() or 0
    
    # Total customers
    customer_count = await db.execute(
        select(func.count()).where(Invoice.company_id == company_id)
    )
    total_customers = customer_count.scalar() or 0
    
    # Transactions
    tx_count = await db.execute(
        select(func.count()).where(BankTransaction.company_id == company_id)
    )
    total_transactions = tx_count.scalar() or 0
    
    reconciled_count = await db.execute(
        select(func.count()).where(
            BankTransaction.company_id == company_id,
            BankTransaction.is_reconciled == True
        )
    )
    reconciled_count = reconciled_count.scalar() or 0
    
    # Pending review
    from ..models.match import ReviewQueueItem
    pending_review = await db.execute(
        select(func.count()).where(
            ReviewQueueItem.company_id == company_id,
            ReviewQueueItem.resolved == False
        )
    )
    pending_review_count = pending_review.scalar() or 0
    
    # Outstanding amount
    outstanding_result = await db.execute(
        select(func.sum(Invoice.amount_outstanding_cents)).where(
            Invoice.company_id == company_id,
            Invoice.status.in_([InvoiceStatus.SENT, InvoiceStatus.PARTIALLY_PAID])
        )
    )
    total_outstanding = outstanding_result.scalar() or 0
    
    # Total revenue (paid invoices)
    revenue_result = await db.execute(
        select(func.sum(Invoice.total_cents)).where(
            Invoice.company_id == company_id,
            Invoice.status == InvoiceStatus.PAID
        )
    )
    total_revenue = revenue_result.scalar() or 0
    
    return response.json(DashboardStatsResponse(
        totalInvoices=total_invoices,
        totalCustomers=total_customers,
        totalTransactions=total_transactions,
        reconciledCount=reconciled_count,
        pendingReview=pending_review_count,
        overdueCount=overdue_count,
        paidCount=paid_count,
        partiallyPaidCount=partially_paid_count,
        totalOutstandingCents=total_outstanding,
        totalRevenueCents=total_revenue,
    ))


@router.get("/reports/reconciliation")
async def get_reconciliation_report(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Get reconciliation report."""
    start_date_str = request.query_params.get('startDate')
    end_date_str = request.query_params.get('endDate')
    period = request.query_params.get('period', 'monthly')
    
    # Parse dates
    if start_date_str:
        start_date = datetime.fromisoformat(start_date_str)
    else:
        start_date = datetime.utcnow() - timedelta(days=30)
    
    if end_date_str:
        end_date = datetime.fromisoformat(end_date_str)
    else:
        end_date = datetime.utcnow()
    
    summaries = []
    
    # Generate summaries based on period
    if period == 'daily':
        delta = timedelta(days=1)
        current = start_date
        while current <= end_date:
            next_day = current + delta
            summary = await get_summary_for_period(db, user.company_id, current, next_day)
            summaries.append(summary)
            current = next_day
    elif period == 'weekly':
        delta = timedelta(weeks=1)
        current = start_date
        while current <= end_date:
            next_week = current + delta
            summary = await get_summary_for_period(db, user.company_id, current, next_week)
            summaries.append(summary)
            current = next_week
    else:  # monthly
        current = start_date.replace(day=1)
        while current <= end_date:
            if current.month == 12:
                next_month = current.replace(year=current.year + 1, month=1)
            else:
                next_month = current.replace(month=current.month + 1)
            summary = await get_summary_for_period(db, user.company_id, current, next_month)
            summaries.append(summary)
            current = next_month
    
    return response.json(ReconciliationReportResponse(
        summaries=summaries,
    ))


async def get_summary_for_period(
    db: AsyncSession,
    company_id: UUID,
    start: datetime,
    end: datetime
) -> ReconciliationSummary:
    """Get reconciliation summary for a period."""
    # Total transactions
    total_tx = await db.execute(
        select(func.count()).where(
            BankTransaction.company_id == company_id,
            BankTransaction.transaction_date >= start,
            BankTransaction.transaction_date < end
        )
    )
    total_transactions = total_tx.scalar() or 0
    
    # Reconciled transactions
    reconciled_tx = await db.execute(
        select(func.count()).where(
            BankTransaction.company_id == company_id,
            BankTransaction.is_reconciled == True,
            BankTransaction.transaction_date >= start,
            BankTransaction.transaction_date < end
        )
    )
    reconciled_transactions = reconciled_tx.scalar() or 0
    
    # Total amount
    total_amount = await db.execute(
        select(func.sum(BankTransaction.amount_cents)).where(
            BankTransaction.company_id == company_id,
            BankTransaction.transaction_date >= start,
            BankTransaction.transaction_date < end
        )
    )
    total_amount_cents = total_amount.scalar() or 0
    
    # Reconciled amount
    reconciled_amount = await db.execute(
        select(func.sum(BankTransaction.amount_cents)).where(
            BankTransaction.company_id == company_id,
            BankTransaction.is_reconciled == True,
            BankTransaction.transaction_date >= start,
            BankTransaction.transaction_date < end
        )
    )
    reconciled_amount_cents = reconciled_amount.scalar() or 0
    
    return ReconciliationSummary(
        period=start.isoformat(),
        totalTransactions=total_transactions,
        reconciledTransactions=reconciled_transactions,
        unmatchedTransactions=total_transactions - reconciled_transactions,
        totalAmountCents=total_amount_cents,
        reconciledAmountCents=reconciled_amount_cents,
        discrepancies=0,  # Would calculate based on anomalies
    )


@router.get("/reports/export")
async def export_reconciliation_data(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Export reconciliation data as CSV."""
    start_date_str = request.query_params.get('startDate')
    end_date_str = request.query_params.get('endDate')
    
    # Parse dates
    if start_date_str:
        start_date = datetime.fromisoformat(start_date_str)
    else:
        start_date = datetime.utcnow() - timedelta(days=30)
    
    if end_date_str:
        end_date = datetime.fromisoformat(end_date_str)
    else:
        end_date = datetime.utcnow()
    
    # Get reconciled transactions
    result = await db.execute(
        select(BankTransaction, Match)
        .join(Match, Match.bank_transaction_id == BankTransaction.id)
        .where(
            BankTransaction.company_id == user.company_id,
            BankTransaction.is_reconciled == True,
            BankTransaction.transaction_date >= start_date,
            BankTransaction.transaction_date <= end_date
        )
    )
    
    rows = result.all()
    
    # Generate CSV
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow([
        'Transaction Date', 'Description', 'Reference', 'Amount',
        'Invoice Number', 'Invoice Status', 'Match Date'
    ])
    
    # Data rows
    for tx, match in rows:
        writer.writerow([
            tx.transaction_date.strftime('%Y-%m-%d'),
            tx.description,
            tx.reference or '',
            tx.amount_cents / 100,
            match.invoice_id,
            'Reconciled',
            match.matched_at.strftime('%Y-%m-%d') if match.matched_at else '',
        ])
    
    csv_content = output.getvalue()
    
    # Return as file download
    response.headers['Content-Type'] = 'text/csv'
    response.headers['Content-Disposition'] = f'attachment; filename=reconciliation-{start_date.strftime("%Y%m%d")}-{end_date.strftime("%Y%m%d")}.csv'
    
    return response.Content(csv_content.encode('utf-8'))


@router.get("/audit-logs")
async def list_audit_logs(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """List audit logs."""
    page = int(request.query_params.get('page', 1))
    page_size = int(request.query_params.get('pageSize', 20))
    action = request.query_params.get('action')
    start_date_str = request.query_params.get('startDate')
    end_date_str = request.query_params.get('endDate')
    
    query = select(AuditLog).where(AuditLog.company_id == user.company_id)
    
    if action:
        query = query.where(AuditLog.action == action)
    if start_date_str:
        query = query.where(AuditLog.created_at >= datetime.fromisoformat(start_date_str))
    if end_date_str:
        query = query.where(AuditLog.created_at <= datetime.fromisoformat(end_date_str))
    
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    offset = (page - 1) * page_size
    query = query.order_by(AuditLog.created_at.desc()).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    logs = result.scalars().all()
    
    total_pages = (total + page_size - 1) // page_size
    
    return response.json(AuditLogListResponse(
        auditLogs=[AuditLogResponse.model_validate(log) for log in logs],
        pagination=PaginationResponse(
            page=page,
            pageSize=page_size,
            total=total,
            totalPages=total_pages,
        )
    ))
