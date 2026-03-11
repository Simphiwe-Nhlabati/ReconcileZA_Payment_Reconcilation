"""WebSocket service for real-time updates."""
from nexios.websockets import Channel  # type: ignore[import]
from typing import Dict, Set, Any
import json


class WebSocketEventService:
    """Service for broadcasting WebSocket events to clients."""
    
    # Channel prefix for tenant isolation
    CHANNEL_PREFIX = "company:"
    
    @staticmethod
    async def broadcast_to_company(
        company_id: str,
        event_type: str,
        data: Dict[str, Any]
    ):
        """Broadcast an event to all clients in a company workspace."""
        channel_name = f"{WebSocketEventService.CHANNEL_PREFIX}{company_id}"
        channel = Channel(channel_name)
        
        message = {
            "type": event_type,
            "data": data,
        }
        
        await channel.broadcast(json.dumps(message))
    
    @staticmethod
    async def send_import_completed(
        company_id: str,
        import_id: str,
        bank_account_id: str,
        transaction_count: int,
        status: str = "success"
    ):
        """Send import completed event."""
        await WebSocketEventService.broadcast_to_company(
            company_id=company_id,
            event_type="import_completed",
            data={
                "importId": import_id,
                "bankAccountId": bank_account_id,
                "transactionCount": transaction_count,
                "status": status,
            }
        )
    
    @staticmethod
    async def send_match_created(
        company_id: str,
        match_id: str,
        bank_transaction_id: str,
        invoice_id: str,
        status: str = "matched"
    ):
        """Send match created event."""
        await WebSocketEventService.broadcast_to_company(
            company_id=company_id,
            event_type="match_created",
            data={
                "matchId": match_id,
                "bankTransactionId": bank_transaction_id,
                "invoiceId": invoice_id,
                "status": status,
            }
        )
    
    @staticmethod
    async def send_review_required(
        company_id: str,
        queue_item_id: str,
        reason: str,
        priority: str = "medium"
    ):
        """Send review required event."""
        await WebSocketEventService.broadcast_to_company(
            company_id=company_id,
            event_type="review_required",
            data={
                "queueItemId": queue_item_id,
                "reason": reason,
                "priority": priority,
            }
        )
    
    @staticmethod
    async def send_alert(
        company_id: str,
        alert_id: str,
        alert_type: str,
        severity: str,
        message: str
    ):
        """Send alert event."""
        await WebSocketEventService.broadcast_to_company(
            company_id=company_id,
            event_type="alert",
            data={
                "alertId": alert_id,
                "type": alert_type,
                "severity": severity,
                "message": message,
            }
        )
    
    @staticmethod
    async def send_invoice_updated(
        company_id: str,
        invoice_id: str,
        action: str
    ):
        """Send invoice updated event."""
        await WebSocketEventService.broadcast_to_company(
            company_id=company_id,
            event_type="invoice_updated",
            data={
                "invoiceId": invoice_id,
                "action": action,
            }
        )
    
    @staticmethod
    async def send_customer_updated(
        company_id: str,
        customer_id: str,
        action: str
    ):
        """Send customer updated event."""
        await WebSocketEventService.broadcast_to_company(
            company_id=company_id,
            event_type="customer_updated",
            data={
                "customerId": customer_id,
                "action": action,
            }
        )


# WebSocket route handler
async def websocket_handler(websocket, company_id: str):
    """Handle WebSocket connections for a company."""
    channel = Channel(f"{WebSocketEventService.CHANNEL_PREFIX}{company_id}")
    await channel.connect(websocket)
    
    try:
        while True:
            # Handle incoming messages (ping/pong, commands)
            data = await websocket.receive_json()
            
            if data.get('type') == 'ping':
                await websocket.send_json({'type': 'pong'})
                
    except Exception as e:
        # Client disconnected
        await channel.disconnect(websocket)
