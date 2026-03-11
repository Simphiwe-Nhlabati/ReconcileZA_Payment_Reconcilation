"""Company and Bank Account router."""
from nexios import NexiosApp, Depend, Context  # type: ignore[import]
from nexios.http import Request, Response, HTTPException  # type: ignore[import]
from sqlalchemy import select, func  # type: ignore[import]
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from uuid import UUID

from ..db import get_db
from ..models.user import User
from ..models.company import Company
from ..models.bank_account import BankAccount, StatementFormat
from ..schemas.company import (
    CompanyResponse,
    CompanyUpdate,
    CompanyListResponse,
    BankAccountCreate,
    BankAccountUpdate,
    BankAccountResponse,
    BankAccountListResponse,
    StatementFormatCreate,
    StatementFormatResponse,
)
from ..middleware.auth import get_current_user, require_auth, get_current_company


router = NexiosApp()


# ============================================
# Company Routes
# ============================================

@router.get("/companies")
async def list_companies(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """List companies (for multi-workspace users)."""
    result = await db.execute(
        select(Company).where(Company.id == user.company_id)
    )
    companies = result.scalars().all()
    
    return response.json(CompanyListResponse(
        companies=[CompanyResponse.model_validate(c) for c in companies]
    ))


@router.get("/companies/{company_id}")
async def get_company(request: Request, response: Response, company_id: UUID, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Get a specific company."""
    # Ensure user has access to this company
    if company_id != user.company_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    result = await db.execute(
        select(Company).where(Company.id == company_id)
    )
    company = result.scalar_one_or_none()
    
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    return response.json(CompanyResponse.model_validate(company))


@router.put("/companies/{company_id}")
async def update_company(request: Request, response: Response, company_id: UUID, data: CompanyUpdate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Update a company."""
    # Ensure user has access to this company
    if company_id != user.company_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    result = await db.execute(
        select(Company).where(Company.id == company_id)
    )
    company = result.scalar_one_or_none()
    
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Update fields
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(company, field, value)
    
    await db.commit()
    await db.refresh(company)
    
    return response.json(CompanyResponse.model_validate(company))


# ============================================
# Bank Account Routes
# ============================================

@router.get("/bank-accounts")
async def list_bank_accounts(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """List bank accounts for current company."""
    result = await db.execute(
        select(BankAccount)
        .where(BankAccount.company_id == user.company_id)
        .order_by(BankAccount.created_at.desc())
    )
    accounts = result.scalars().all()
    
    return response.json(BankAccountListResponse(
        bankAccounts=[BankAccountResponse.model_validate(a) for a in accounts]
    ))


@router.post("/bank-accounts")
async def create_bank_account(request: Request, response: Response, data: BankAccountCreate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Create a new bank account."""
    bank_account = BankAccount(
        company_id=user.company_id,
        **data.model_dump()
    )
    
    db.add(bank_account)
    await db.commit()
    await db.refresh(bank_account)
    
    return response.json(BankAccountResponse.model_validate(bank_account))


@router.get("/bank-accounts/{account_id}")
async def get_bank_account(request: Request, response: Response, account_id: UUID, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Get a specific bank account."""
    result = await db.execute(
        select(BankAccount)
        .where(BankAccount.id == account_id)
        .where(BankAccount.company_id == user.company_id)
    )
    account = result.scalar_one_or_none()
    
    if not account:
        raise HTTPException(status_code=404, detail="Bank account not found")
    
    return response.json(BankAccountResponse.model_validate(account))


@router.put("/bank-accounts/{account_id}")
async def update_bank_account(request: Request, response: Response, account_id: UUID, data: BankAccountUpdate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Update a bank account."""
    result = await db.execute(
        select(BankAccount)
        .where(BankAccount.id == account_id)
        .where(BankAccount.company_id == user.company_id)
    )
    account = result.scalar_one_or_none()
    
    if not account:
        raise HTTPException(status_code=404, detail="Bank account not found")
    
    # Update fields
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(account, field, value)
    
    await db.commit()
    await db.refresh(account)
    
    return response.json(BankAccountResponse.model_validate(account))


@router.delete("/bank-accounts/{account_id}")
async def delete_bank_account(request: Request, response: Response, account_id: UUID, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Delete a bank account."""
    result = await db.execute(
        select(BankAccount)
        .where(BankAccount.id == account_id)
        .where(BankAccount.company_id == user.company_id)
    )
    account = result.scalar_one_or_none()
    
    if not account:
        raise HTTPException(status_code=404, detail="Bank account not found")
    
    await db.delete(account)
    await db.commit()
    
    return response.json({"message": "Bank account deleted successfully"})


# ============================================
# Statement Format Routes
# ============================================

@router.post("/bank-accounts/{account_id}/statement-format")
async def create_statement_format(request: Request, response: Response, account_id: UUID, data: StatementFormatCreate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Create statement format for a bank account."""
    # Verify account belongs to user's company
    result = await db.execute(
        select(BankAccount)
        .where(BankAccount.id == account_id)
        .where(BankAccount.company_id == user.company_id)
    )
    account = result.scalar_one_or_none()
    
    if not account:
        raise HTTPException(status_code=404, detail="Bank account not found")
    
    # Check if format already exists
    existing = await db.execute(
        select(StatementFormat).where(StatementFormat.bank_account_id == account_id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Statement format already exists for this account")
    
    statement_format = StatementFormat(
        bank_account_id=account_id,
        **data.model_dump(exclude={'bankAccountId'})
    )
    
    db.add(statement_format)
    
    # Link to bank account
    account.statement_format_id = statement_format.id
    await db.commit()
    await db.refresh(statement_format)
    
    return response.json(StatementFormatResponse.model_validate(statement_format))
