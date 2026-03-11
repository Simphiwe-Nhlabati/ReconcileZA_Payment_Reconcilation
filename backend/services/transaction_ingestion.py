"""Transaction ingestion service - CSV/OFX parsing."""
import csv
import io
import hashlib
from datetime import datetime
from typing import List, Dict, Any, Tuple
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession  # type: ignore[import]

from ..models.transaction import BankTransaction
from ..models.enums import TransactionType
from ..services.audit import AuditService
from ..models.user import User


class TransactionIngestionService:
    """Service for ingesting bank transactions from CSV/OFX."""
    
    @staticmethod
    async def ingest_from_csv(
        db: AsyncSession,
        user: User,
        bank_account_id: UUID,
        file_content: bytes,
        mapping: Dict[str, str] = None
    ) -> Tuple[int, int, int, List[str]]:
        """
        Ingest transactions from CSV file.
        Returns: (success_count, duplicate_count, failed_count, errors)
        """
        try:
            csv_content = file_content.decode('utf-8')
            reader = csv.DictReader(io.StringIO(csv_content))
            
            success_count = 0
            duplicate_count = 0
            failed_count = 0
            errors = []
            
            for row_num, row in enumerate(reader, start=2):
                try:
                    # Parse transaction data
                    tx_data = await TransactionIngestionService._parse_csv_row(
                        row, bank_account_id, user.company_id, mapping
                    )
                    
                    # Check for duplicate
                    if tx_data['transaction_hash']:
                        existing = await db.execute(
                            db.query(BankTransaction)
                            .filter(
                                BankTransaction.transaction_hash == tx_data['transaction_hash'],
                                BankTransaction.company_id == user.company_id
                            )
                        )
                        if existing.scalar_one_or_none():
                            duplicate_count += 1
                            continue
                    
                    # Create transaction
                    tx = BankTransaction(**tx_data)
                    db.add(tx)
                    success_count += 1
                    
                except Exception as e:
                    errors.append(f"Row {row_num}: {str(e)}")
                    failed_count += 1
            
            await db.commit()
            
            # Audit log
            await AuditService.log_action(
                db=db,
                user=user,
                action="transaction_imported",
                entity_type="bank_transaction",
                entity_id=bank_account_id,
                details={
                    "success_count": success_count,
                    "duplicate_count": duplicate_count,
                    "failed_count": failed_count,
                }
            )
            
            return success_count, duplicate_count, failed_count, errors[:10]
            
        except Exception as e:
            raise Exception(f"CSV import failed: {str(e)}")
    
    @staticmethod
    async def _parse_csv_row(
        row: Dict[str, str],
        bank_account_id: UUID,
        company_id: UUID,
        mapping: Dict[str, str] = None
    ) -> Dict[str, Any]:
        """Parse a CSV row into transaction data."""
        # Default column mappings (can be customized)
        if not mapping:
            mapping = {
                'date': 'date',
                'description': 'description',
                'amount': 'amount',
                'reference': 'reference',
            }
        
        # Parse date
        date_str = row.get(mapping.get('date', 'date'), '')
        try:
            transaction_date = datetime.strptime(date_str, '%Y-%m-%d')
        except ValueError:
            try:
                transaction_date = datetime.strptime(date_str, '%d/%m/%Y')
            except ValueError:
                raise ValueError(f"Invalid date format: {date_str}")
        
        # Parse amount
        amount_str = row.get(mapping.get('amount', 'amount'), '0')
        amount_str = amount_str.replace(',', '').replace(' ', '')
        try:
            amount_cents = int(float(amount_str) * 100)
        except ValueError:
            raise ValueError(f"Invalid amount: {amount_str}")
        
        # Determine transaction type
        tx_type = TransactionType.CREDIT if amount_cents >= 0 else TransactionType.DEBIT
        
        # Get description and reference
        description = row.get(mapping.get('description', 'description'), '')
        reference = row.get(mapping.get('reference', 'reference'), '')
        
        # Generate hash for deduplication
        hash_string = f"{transaction_date.isoformat()}|{amount_cents}|{reference or description}"
        transaction_hash = hashlib.sha256(hash_string.encode()).hexdigest()
        
        return {
            'company_id': company_id,
            'bank_account_id': bank_account_id,
            'transaction_date': transaction_date,
            'description': description[:500],  # Limit length
            'reference': reference[:255] if reference else None,
            'amount_cents': amount_cents,
            'type': tx_type,
            'raw_payload': row,
            'is_reconciled': False,
            'is_duplicate': False,
            'transaction_hash': transaction_hash,
        }
    
    @staticmethod
    async def ingest_from_ofx(
        db: AsyncSession,
        user: User,
        bank_account_id: UUID,
        file_content: bytes
    ) -> Tuple[int, int, int, List[str]]:
        """Ingest transactions from OFX file."""
        try:
            # OFX parsing would use ofxtools library
            # This is a simplified implementation
            from ofxtools import Client
            
            ofx_content = file_content.decode('utf-8')
            
            # Parse OFX (simplified - real implementation would be more robust)
            success_count = 0
            duplicate_count = 0
            failed_count = 0
            errors = []
            
            # Note: Full OFX parsing requires proper ofxtools implementation
            # This is a placeholder for the actual implementation
            
            return success_count, duplicate_count, failed_count, errors
            
        except ImportError:
            raise Exception("OFX support requires ofxtools library")
        except Exception as e:
            raise Exception(f"OFX import failed: {str(e)}")
