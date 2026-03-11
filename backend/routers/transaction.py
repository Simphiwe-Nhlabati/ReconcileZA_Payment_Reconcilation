"""Bank Transaction router."""
from nexios import NexiosApp, Depend  # type: ignore[import]
from nexios.http import Request, Response, HTTPException  # type: ignore[import]
from sqlalchemy import select, func, or_  # type: ignore[import]
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from uuid import UUID
from datetime import datetime

from ..db import get_db
from ..models.user import User
from ..models.transaction import BankTransaction
from ..models.bank_account import BankAccount
from ..schemas.transaction import (
    BankTransactionResponse,
    BankTransactionListResponse,
    TransactionImportResponse,
    TransactionFilter,
    PaginationResponse,
)
from ..middleware.auth import require_auth
from ..services.transaction_ingestion import TransactionIngestionService
from ..services.matching_engine import MatchingEngineService
from ..websocket.service import WebSocketEventService
import uuid


router = NexiosApp()


@router.get("/transactions")
async def list_transactions(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """List bank transactions with filters."""
    page = int(request.query_params.get('page', 1))
    page_size = int(request.query_params.get('pageSize', 20))
    bank_account_id = request.query_params.get('bankAccountId')
    is_reconciled = request.query_params.get('isReconciled')
    start_date = request.query_params.get('startDate')
    end_date = request.query_params.get('endDate')
    search = request.query_params.get('search', '')
    
    query = select(BankTransaction).where(BankTransaction.company_id == user.company_id)
    
    if bank_account_id:
        query = query.where(BankTransaction.bank_account_id == UUID(bank_account_id))
    if is_reconciled is not None:
        query = query.where(BankTransaction.is_reconciled == (is_reconciled.lower() == 'true'))
    if start_date:
        query = query.where(BankTransaction.transaction_date >= datetime.fromisoformat(start_date))
    if end_date:
        query = query.where(BankTransaction.transaction_date <= datetime.fromisoformat(end_date))
    if search:
        query = query.where(
            or_(
                BankTransaction.description.ilike(f"%{search}%"),
                BankTransaction.reference.ilike(f"%{search}%"),
            )
        )
    
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    offset = (page - 1) * page_size
    query = query.order_by(BankTransaction.transaction_date.desc()).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    transactions = result.scalars().all()
    
    total_pages = (total + page_size - 1) // page_size
    
    return response.json(BankTransactionListResponse(
        transactions=[BankTransactionResponse.model_validate(tx) for tx in transactions],
        pagination=PaginationResponse(
            page=page,
            pageSize=page_size,
            total=total,
            totalPages=total_pages,
        )
    ))


@router.post("/transactions/import")
async def import_transactions(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Import bank transactions from CSV/OFX file."""
    try:
        form_data = await request.form
        file = form_data.get('file')
        bank_account_id = form_data.get('bankAccountId')
        
        if not file:
            raise HTTPException(status_code=400, detail="No file provided")
        if not bank_account_id:
            raise HTTPException(status_code=400, detail="Bank account ID required")
        
        # Verify bank account belongs to user's company
        ba_result = await db.execute(
            select(BankAccount)
            .where(BankAccount.id == UUID(bank_account_id))
            .where(BankAccount.company_id == user.company_id)
        )
        bank_account = ba_result.scalar_one_or_none()
        
        if not bank_account:
            raise HTTPException(status_code=404, detail="Bank account not found")
        
        # Read file
        file_content = await file.read()
        filename = file.filename.lower()
        
        # Determine file type and import
        if filename.endswith('.csv'):
            success, duplicates, failed, errors = await TransactionIngestionService.ingest_from_csv(
                db=db,
                user=user,
                bank_account_id=UUID(bank_account_id),
                file_content=file_content,
            )
        elif filename.endswith('.ofx'):
            success, duplicates, failed, errors = await TransactionIngestionService.ingest_from_ofx(
                db=db,
                user=user,
                bank_account_id=UUID(bank_account_id),
                file_content=file_content,
            )
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format. Use CSV or OFX.")
        
        # Run matching engine
        match_stats = await MatchingEngineService.run_matching(
            db=db,
            company_id=user.company_id,
            user=user
        )
        
        # Send WebSocket event
        await WebSocketEventService.send_import_completed(
            company_id=str(user.company_id),
            import_id=str(uuid.uuid4()),
            bank_account_id=bank_account_id,
            transaction_count=success,
        )
        
        return response.json(TransactionImportResponse(
            transactionCount=success,
            duplicateCount=duplicates,
            failedCount=failed,
            errors=errors,
        ))
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
