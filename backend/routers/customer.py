"""Customer router."""
from nexios import NexiosApp, Depend  # type: ignore[import]
from nexios.http import Request, Response, HTTPException  # type: ignore[import]
from sqlalchemy import select, func, or_  # type: ignore[import]
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from uuid import UUID

from ..db import get_db
from ..models.user import User
from ..models.customer import Customer
from ..schemas.customer import (
    CustomerCreate,
    CustomerUpdate,
    CustomerResponse,
    CustomerListResponse,
    PaginationResponse,
)
from ..middleware.auth import require_auth
from ..services.audit import AuditService


router = NexiosApp()


@router.get("/customers")
async def list_customers(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """List customers with pagination and search."""
    # Get query params
    page = int(request.query_params.get('page', 1))
    page_size = int(request.query_params.get('pageSize', 10))
    search = request.query_params.get('search', '')
    
    # Base query
    query = select(Customer).where(Customer.company_id == user.company_id)
    
    # Apply search filter
    if search:
        search_filter = or_(
            Customer.name.ilike(f"%{search}%"),
            Customer.email.ilike(f"%{search}%"),
            Customer.registration_number.ilike(f"%{search}%"),
        )
        query = query.where(search_filter)
    
    # Get total count
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    # Apply pagination
    offset = (page - 1) * page_size
    query = query.order_by(Customer.name).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    customers = result.scalars().all()
    
    # Calculate pagination
    total_pages = (total + page_size - 1) // page_size
    
    return response.json(CustomerListResponse(
        customers=[CustomerResponse.model_validate(c) for c in customers],
        pagination=PaginationResponse(
            page=page,
            pageSize=page_size,
            total=total,
            totalPages=total_pages,
        )
    ))


@router.get("/customers/{customer_id}")
async def get_customer(request: Request, response: Response, customer_id: UUID, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Get a specific customer."""
    result = await db.execute(
        select(Customer)
        .where(Customer.id == customer_id)
        .where(Customer.company_id == user.company_id)
    )
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    return response.json(CustomerResponse.model_validate(customer))


@router.post("/customers")
async def create_customer(request: Request, response: Response, data: CustomerCreate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Create a new customer."""
    customer = Customer(
        company_id=user.company_id,
        **data.model_dump()
    )
    
    db.add(customer)
    await db.commit()
    await db.refresh(customer)
    
    # Audit log
    await AuditService.log_action(
        db=db,
        user=user,
        action="customer_created",
        entity_type="customer",
        entity_id=customer.id,
        details={"name": customer.name}
    )
    
    return response.json(CustomerResponse.model_validate(customer))


@router.put("/customers/{customer_id}")
async def update_customer(request: Request, response: Response, customer_id: UUID, data: CustomerUpdate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Update a customer."""
    result = await db.execute(
        select(Customer)
        .where(Customer.id == customer_id)
        .where(Customer.company_id == user.company_id)
    )
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # Update fields
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(customer, field, value)
    
    await db.commit()
    await db.refresh(customer)
    
    # Audit log
    await AuditService.log_action(
        db=db,
        user=user,
        action="customer_updated",
        entity_type="customer",
        entity_id=customer.id,
        details=update_data
    )
    
    return response.json(CustomerResponse.model_validate(customer))


@router.delete("/customers/{customer_id}")
async def delete_customer(request: Request, response: Response, customer_id: UUID, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Delete a customer."""
    result = await db.execute(
        select(Customer)
        .where(Customer.id == customer_id)
        .where(Customer.company_id == user.company_id)
    )
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # Check if customer has invoices
    from ..models.invoice import Invoice
    invoice_result = await db.execute(
        select(func.count()).where(Invoice.customer_id == customer_id)
    )
    invoice_count = invoice_result.scalar()
    
    if invoice_count > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete customer with {invoice_count} invoice(s). Delete or reassign invoices first."
        )
    
    await db.delete(customer)
    await db.commit()
    
    # Audit log
    await AuditService.log_action(
        db=db,
        user=user,
        action="customer_deleted",
        entity_type="customer",
        entity_id=customer_id,
        details={"name": customer.name}
    )
    
    return response.json({"message": "Customer deleted successfully"})
