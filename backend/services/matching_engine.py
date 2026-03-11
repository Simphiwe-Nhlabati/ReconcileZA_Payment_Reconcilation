"""Matching engine service - deterministic transaction matching."""
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional, Tuple
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from sqlalchemy import select, and_, or_  # type: ignore[import]
import re

from ..models.transaction import BankTransaction
from ..models.invoice import Invoice
from ..models.match import Match, ReviewQueueItem
from ..models.enums import MatchStatus, MatchType, ReviewReason, Priority
from ..models.enums import InvoiceStatus
from ..services.audit import AuditService
from ..models.user import User


class MatchingEngineService:
    """Deterministic matching engine for bank transactions and invoices."""
    
    # Matching thresholds
    AUTO_MATCH_THRESHOLD = 0.85
    REVIEW_THRESHOLD = 0.60
    
    # Date window for matching (days)
    DATE_WINDOW_DAYS = 7
    
    @classmethod
    async def run_matching(
        cls,
        db: AsyncSession,
        company_id: UUID,
        user: Optional[User] = None
    ) -> Dict[str, int]:
        """
        Run the matching engine for all unmatched transactions.
        Returns statistics about matches created.
        """
        # Get all unreconciled transactions
        tx_result = await db.execute(
            select(BankTransaction)
            .where(
                BankTransaction.company_id == company_id,
                BankTransaction.is_reconciled == False
            )
        )
        transactions = tx_result.scalars().all()
        
        # Get all outstanding invoices
        invoice_result = await db.execute(
            select(Invoice)
            .where(
                Invoice.company_id == company_id,
                Invoice.status.in_([InvoiceStatus.SENT, InvoiceStatus.PARTIALLY_PAID])
            )
        )
        invoices = invoice_result.scalars().all()
        
        stats = {
            'auto_matched': 0,
            'review_required': 0,
            'no_match': 0,
        }
        
        for tx in transactions:
            # Find best match
            best_match, confidence = await cls._find_best_match(tx, invoices)
            
            if confidence >= cls.AUTO_MATCH_THRESHOLD:
                # Auto-match
                await cls._create_match(
                    db=db,
                    transaction=tx,
                    invoice=best_match,
                    amount=abs(tx.amount_cents),
                    confidence=confidence,
                    match_type=MatchType.AUTO,
                    user=user
                )
                stats['auto_matched'] += 1
                
            elif confidence >= cls.REVIEW_THRESHOLD:
                # Add to review queue
                await cls._add_to_review_queue(
                    db=db,
                    transaction=tx,
                    reason=ReviewReason.LOW_CONFIDENCE,
                    priority=Priority.MEDIUM
                )
                stats['review_required'] += 1
                
            else:
                # No match found - add to review queue
                await cls._add_to_review_queue(
                    db=db,
                    transaction=tx,
                    reason=ReviewReason.UNMATCHED,
                    priority=Priority.LOW
                )
                stats['no_match'] += 1
        
        return stats
    
    @classmethod
    async def _find_best_match(
        cls,
        transaction: BankTransaction,
        invoices: List[Invoice]
    ) -> Tuple[Optional[Invoice], float]:
        """Find the best matching invoice for a transaction."""
        best_match = None
        best_confidence = 0.0
        
        tx_amount = abs(transaction.amount_cents)
        tx_date = transaction.transaction_date
        tx_reference = (transaction.reference or '').lower().strip()
        tx_description = (transaction.description or '').lower().strip()
        
        for invoice in invoices:
            # Skip if already fully paid
            if invoice.amount_outstanding_cents <= 0:
                continue
            
            confidence = 0.0
            
            # 1. Exact reference match (strongest signal)
            invoice_ref = (invoice.reference or '').lower().strip()
            invoice_num = (invoice.number or '').lower().strip()
            
            if tx_reference and invoice_ref:
                if tx_reference == invoice_ref:
                    confidence += 0.5
                elif invoice_num in tx_reference or tx_reference in invoice_num:
                    confidence += 0.4
            
            # 2. Check if invoice number appears in transaction description
            if invoice_num and invoice_num in tx_description:
                confidence += 0.4
            
            # 3. Amount match
            if invoice.amount_outstanding_cents == tx_amount:
                confidence += 0.3
            
            # 4. Date proximity match
            days_diff = abs((invoice.due_date - tx_date).days)
            if days_diff <= cls.DATE_WINDOW_DAYS:
                confidence += 0.1
            
            if confidence > best_confidence:
                best_confidence = confidence
                best_match = invoice
        
        return best_match, best_confidence
    
    @classmethod
    async def _create_match(
        cls,
        db: AsyncSession,
        transaction: BankTransaction,
        invoice: Invoice,
        amount: int,
        confidence: float,
        match_type: MatchType,
        user: Optional[User] = None
    ):
        """Create a match between transaction and invoice."""
        # Create match record
        match = Match(
            company_id=transaction.company_id,
            bank_transaction_id=transaction.id,
            invoice_id=invoice.id,
            status=MatchStatus.MATCHED,
            confidence_score=confidence,
            matched_amount_cents=amount,
            match_type=match_type,
            matched_by=user.id if user else None,
        )
        
        db.add(match)
        
        # Update transaction
        transaction.is_reconciled = True
        
        # Update invoice
        invoice.amount_paid_cents += amount
        invoice.amount_outstanding_cents -= amount
        
        if invoice.amount_outstanding_cents <= 0:
            invoice.status = InvoiceStatus.PAID
        elif invoice.amount_paid_cents > 0:
            invoice.status = InvoiceStatus.PARTIALLY_PAID
        
        await db.commit()
        
        # Audit log
        if user:
            await AuditService.log_action(
                db=db,
                user=user,
                action="match_created" if match_type == MatchType.MANUAL else "match_created",
                entity_type="match",
                entity_id=match.id,
                details={
                    "transaction_id": str(transaction.id),
                    "invoice_id": str(invoice.id),
                    "amount": amount,
                    "confidence": confidence,
                }
            )
    
    @classmethod
    async def _add_to_review_queue(
        cls,
        db: AsyncSession,
        transaction: BankTransaction,
        reason: ReviewReason,
        priority: Priority
    ):
        """Add a transaction to the review queue."""
        # Check if already in queue
        existing = await db.execute(
            select(ReviewQueueItem)
            .where(
                ReviewQueueItem.bank_transaction_id == transaction.id,
                ReviewQueueItem.resolved == False
            )
        )
        
        if existing.scalar_one_or_none():
            return  # Already in queue
        
        review_item = ReviewQueueItem(
            company_id=transaction.company_id,
            bank_transaction_id=transaction.id,
            reason=reason,
            priority=priority,
        )
        
        db.add(review_item)
        await db.commit()
    
    @classmethod
    async def unmatch(
        cls,
        db: AsyncSession,
        match_id: UUID,
        reason: Optional[str],
        user: User
    ):
        """Unmatch a transaction and invoice."""
        match_result = await db.execute(
            select(Match).where(Match.id == match_id)
        )
        match = match_result.scalar_one_or_none()
        
        if not match:
            raise ValueError("Match not found")
        
        # Get transaction and invoice
        tx_result = await db.execute(
            select(BankTransaction).where(BankTransaction.id == match.bank_transaction_id)
        )
        transaction = tx_result.scalar_one()
        
        inv_result = await db.execute(
            select(Invoice).where(Invoice.id == match.invoice_id)
        )
        invoice = inv_result.scalar_one()
        
        # Reverse the match
        transaction.is_reconciled = False
        invoice.amount_paid_cents -= match.matched_amount_cents
        invoice.amount_outstanding_cents += match.matched_amount_cents
        
        if invoice.amount_outstanding_cents == invoice.total_cents:
            invoice.status = InvoiceStatus.SENT
        else:
            invoice.status = InvoiceStatus.PARTIALLY_PAID
        
        # Delete match
        await db.delete(match)
        
        # Add to review queue
        await cls._add_to_review_queue(
            db=db,
            transaction=transaction,
            reason=ReviewReason.UNMATCHED,
            priority=Priority.MEDIUM
        )
        
        await db.commit()
        
        # Audit log
        await AuditService.log_action(
            db=db,
            user=user,
            action="manual_unmatch",
            entity_type="match",
            entity_id=match_id,
            details={"reason": reason}
        )
