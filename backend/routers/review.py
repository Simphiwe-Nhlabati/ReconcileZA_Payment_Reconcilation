"""Review Queue router."""
from nexios import NexiosApp, Depend  # type: ignore[import]
from nexios.http import Request, Response, HTTPException  # type: ignore[import]
from sqlalchemy import select, func  # type: ignore[import]
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from uuid import UUID

from ..db import get_db
from ..models.user import User
from ..models.match import ReviewQueueItem, Match
from ..models.transaction import BankTransaction
from ..schemas.match import (
    ReviewQueueItemResponse,
    ReviewQueueFilter,
    ReviewQueueListResponse,
    UnmatchRequest,
    MatchCreate,
    MatchResponse,
    PaginationResponse,
)
from ..middleware.auth import require_auth
from ..services.matching_engine import MatchingEngineService
from ..websocket.service import WebSocketEventService


router = NexiosApp()


@router.get("/review-queue")
async def list_review_queue(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """List review queue items."""
    page = int(request.query_params.get('page', 1))
    page_size = int(request.query_params.get('pageSize', 10))
    reason = request.query_params.get('reason')
    priority = request.query_params.get('priority')
    
    query = select(ReviewQueueItem).where(
        ReviewQueueItem.company_id == user.company_id,
        ReviewQueueItem.resolved == False
    )
    
    if reason:
        query = query.where(ReviewQueueItem.reason == reason)
    if priority:
        query = query.where(ReviewQueueItem.priority == priority)
    
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    offset = (page - 1) * page_size
    query = query.order_by(
        ReviewQueueItem.priority.desc(),
        ReviewQueueItem.flagged_at.desc()
    ).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    items = result.scalars().all()
    
    # Load bank transaction details
    item_list = []
    for item in items:
        item_dict = ReviewQueueItemResponse.model_validate(item)
        if item.bank_transaction:
            # Simplified - in production would load full transaction
            item_dict.bankTransaction = item.bank_transaction
        item_list.append(item_dict)
    
    total_pages = (total + page_size - 1) // page_size
    
    return response.json(ReviewQueueListResponse(
        items=item_list,
        pagination=PaginationResponse(
            page=page,
            pageSize=page_size,
            total=total,
            totalPages=total_pages,
        )
    ))


@router.post("/matches")
async def create_match(request: Request, response: Response, data: MatchCreate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Create a manual match between transaction and invoice."""
    from ..models.invoice import Invoice
    from ..models.enums import MatchStatus, MatchType
    
    # Verify transaction exists
    tx_result = await db.execute(
        select(BankTransaction)
        .where(BankTransaction.id == data.bankTransactionId)
        .where(BankTransaction.company_id == user.company_id)
    )
    transaction = tx_result.scalar_one_or_none()
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # Verify invoice exists
    inv_result = await db.execute(
        select(Invoice)
        .where(Invoice.id == data.invoiceId)
        .where(Invoice.company_id == user.company_id)
    )
    invoice = inv_result.scalar_one_or_none()
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    # Create match
    match = Match(
        company_id=user.company_id,
        bank_transaction_id=data.bankTransactionId,
        invoice_id=data.invoiceId,
        status=MatchStatus.MATCHED,
        matched_amount_cents=data.matchedAmountCents,
        match_type=MatchType.MANUAL,
        matched_by=user.id,
        notes=data.notes,
    )
    
    db.add(match)
    
    # Update transaction
    transaction.is_reconciled = True
    
    # Update invoice
    invoice.amount_paid_cents += data.matchedAmountCents
    invoice.amount_outstanding_cents -= data.matchedAmountCents
    
    if invoice.amount_outstanding_cents <= 0:
        invoice.status = "paid"
    elif invoice.amount_paid_cents > 0:
        invoice.status = "partially_paid"
    
    # Remove from review queue if present
    await db.execute(
        ReviewQueueItem.__table__.delete()
        .where(ReviewQueueItem.bank_transaction_id == data.bankTransactionId)
    )
    
    await db.commit()
    await db.refresh(match)
    
    # Send WebSocket event
    await WebSocketEventService.send_match_created(
        company_id=str(user.company_id),
        match_id=str(match.id),
        bank_transaction_id=str(data.bankTransactionId),
        invoice_id=str(data.invoiceId),
    )
    
    return response.json(MatchResponse.model_validate(match))


@router.post("/matches/{match_id}/unmatch")
async def unmatch_transaction(request: Request, response: Response, match_id: UUID, data: UnmatchRequest, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Unmatch a transaction."""
    await MatchingEngineService.unmatch(
        db=db,
        match_id=match_id,
        reason=data.reason,
        user=user
    )
    
    return response.json({"message": "Transaction unmatched successfully"})
