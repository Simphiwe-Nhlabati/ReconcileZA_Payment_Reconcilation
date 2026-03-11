"""Invoice router."""
from nexios import NexiosApp, Depend  # type: ignore[import]
from nexios.http import Request, Response, HTTPException  # type: ignore[import]
from sqlalchemy import select, func, or_  # type: ignore[import]
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]
from uuid import UUID
from datetime import datetime
import csv
import io

from ..db import get_db
from ..models.user import User
from ..models.customer import Customer
from ..models.invoice import Invoice, InvoiceLineItem
from ..models.enums import InvoiceStatus
from ..schemas.invoice import (
    InvoiceCreate,
    InvoiceUpdate,
    InvoiceResponse,
    InvoiceListResponse,
    InvoiceImportResponse,
    PaginationResponse,
)
from ..middleware.auth import require_auth
from ..services.audit import AuditService


router = NexiosApp()


@router.get("/invoices")
async def list_invoices(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """List invoices with pagination and filters."""
    page = int(request.query_params.get('page', 1))
    page_size = int(request.query_params.get('pageSize', 10))
    status = request.query_params.get('status')
    customer_id = request.query_params.get('customerId')
    search = request.query_params.get('search', '')
    
    query = select(Invoice).where(Invoice.company_id == user.company_id)
    
    if status:
        query = query.where(Invoice.status == status)
    if customer_id:
        query = query.where(Invoice.customer_id == customer_id)
    if search:
        query = query.where(
            or_(
                Invoice.number.ilike(f"%{search}%"),
                Invoice.reference.ilike(f"%{search}%"),
            )
        )
    
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    offset = (page - 1) * page_size
    query = query.order_by(Invoice.created_at.desc()).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    invoices = result.scalars().all()
    
    # Load customer names
    invoice_list = []
    for inv in invoices:
        inv_dict = InvoiceResponse.model_validate(inv)
        if inv.customer:
            inv_dict.customerName = inv.customer.name
        invoice_list.append(inv_dict)
    
    total_pages = (total + page_size - 1) // page_size
    
    return response.json(InvoiceListResponse(
        invoices=invoice_list,
        pagination=PaginationResponse(
            page=page,
            pageSize=page_size,
            total=total,
            totalPages=total_pages,
        )
    ))


@router.get("/invoices/{invoice_id}")
async def get_invoice(request: Request, response: Response, invoice_id: UUID, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Get a specific invoice."""
    result = await db.execute(
        select(Invoice)
        .where(Invoice.id == invoice_id)
        .where(Invoice.company_id == user.company_id)
    )
    invoice = result.scalar_one_or_none()
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    return response.json(InvoiceResponse.model_validate(invoice))


@router.post("/invoices")
async def create_invoice(request: Request, response: Response, data: InvoiceCreate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Create a new invoice."""
    # Verify customer exists and belongs to company
    customer_result = await db.execute(
        select(Customer).where(
            Customer.id == data.customerId,
            Customer.company_id == user.company_id
        )
    )
    customer = customer_result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # Calculate totals
    line_items_data = data.lineItems
    subtotal_cents = sum(item.quantity * item.unitPriceCents for item in line_items_data)
    total_cents = subtotal_cents + data.taxCents
    
    # Create invoice
    invoice = Invoice(
        company_id=user.company_id,
        customer_id=data.customerId,
        number=data.number,
        issue_date=data.issueDate,
        due_date=data.dueDate,
        reference=data.reference,
        notes=data.notes,
        subtotal_cents=subtotal_cents,
        tax_cents=data.taxCents,
        total_cents=total_cents,
        amount_outstanding_cents=total_cents,
        status=InvoiceStatus.DRAFT,
    )
    
    db.add(invoice)
    await db.flush()
    
    # Create line items
    for item_data in line_items_data:
        line_item = InvoiceLineItem(
            invoice_id=invoice.id,
            description=item_data.description,
            quantity=item_data.quantity,
            unit_price_cents=item_data.unitPriceCents,
            total_cents=item_data.quantity * item_data.unitPriceCents,
        )
        db.add(line_item)
    
    await db.commit()
    await db.refresh(invoice)
    
    # Audit log
    await AuditService.log_action(
        db=db,
        user=user,
        action="invoice_created",
        entity_type="invoice",
        entity_id=invoice.id,
        details={"number": invoice.number}
    )
    
    return response.json(InvoiceResponse.model_validate(invoice))


@router.put("/invoices/{invoice_id}")
async def update_invoice(request: Request, response: Response, invoice_id: UUID, data: InvoiceUpdate, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Update an invoice."""
    result = await db.execute(
        select(Invoice)
        .where(Invoice.id == invoice_id)
        .where(Invoice.company_id == user.company_id)
    )
    invoice = result.scalar_one_or_none()
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(invoice, field, value)
    
    await db.commit()
    await db.refresh(invoice)
    
    await AuditService.log_action(
        db=db,
        user=user,
        action="invoice_updated",
        entity_type="invoice",
        entity_id=invoice.id,
        details=update_data
    )
    
    return response.json(InvoiceResponse.model_validate(invoice))


@router.delete("/invoices/{invoice_id}")
async def delete_invoice(request: Request, response: Response, invoice_id: UUID, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Delete an invoice."""
    result = await db.execute(
        select(Invoice)
        .where(Invoice.id == invoice_id)
        .where(Invoice.company_id == user.company_id)
    )
    invoice = result.scalar_one_or_none()
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    await db.delete(invoice)
    await db.commit()
    
    await AuditService.log_action(
        db=db,
        user=user,
        action="invoice_deleted",
        entity_type="invoice",
        entity_id=invoice_id,
        details={"number": invoice.number}
    )
    
    return response.json({"message": "Invoice deleted successfully"})


@router.post("/invoices/import")
async def import_invoices(request: Request, response: Response, user: User = Depend(require_auth), db: AsyncSession = Depend(get_db)):
    """Import invoices from CSV."""
    try:
        form_data = await request.form
        file = form_data.get('file')
        
        if not file:
            raise HTTPException(status_code=400, detail="No file provided")
        
        content = await file.read()
        csv_content = content.decode('utf-8')
        
        imported = 0
        failed = 0
        errors = []
        
        reader = csv.DictReader(io.StringIO(csv_content))
        
        for row_num, row in enumerate(reader, start=2):
            try:
                # Required fields
                number = row.get('number')
                customer_id = row.get('customer_id')
                issue_date = row.get('issue_date')
                due_date = row.get('due_date')
                total_cents = int(row.get('total_cents', 0))
                
                if not all([number, customer_id, issue_date, due_date]):
                    errors.append(f"Row {row_num}: Missing required fields")
                    failed += 1
                    continue
                
                # Parse dates
                issue_dt = datetime.fromisoformat(issue_date)
                due_dt = datetime.fromisoformat(due_date)
                
                # Create invoice
                invoice = Invoice(
                    company_id=user.company_id,
                    customer_id=UUID(customer_id),
                    number=number,
                    issue_date=issue_dt,
                    due_date=due_dt,
                    subtotal_cents=total_cents,
                    tax_cents=0,
                    total_cents=total_cents,
                    amount_outstanding_cents=total_cents,
                    status=InvoiceStatus.SENT,
                    reference=row.get('reference'),
                    notes=row.get('notes'),
                )
                
                db.add(invoice)
                imported += 1
                
            except Exception as e:
                errors.append(f"Row {row_num}: {str(e)}")
                failed += 1
        
        await db.commit()
        
        return response.json(InvoiceImportResponse(
            imported=imported,
            failed=failed,
            errors=errors[:10],  # Limit errors
        ))
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Import failed: {str(e)}")
