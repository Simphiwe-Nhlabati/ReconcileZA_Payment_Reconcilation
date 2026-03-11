// WebSocket Service for ReconcileZA
// Handles real-time updates from the backend

import { getAccessToken } from "../lib/api";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws";

export type WebSocketEvent =
  | {
      type: "import_completed";
      data: {
        importId: string;
        bankAccountId: string;
        transactionCount: number;
        status: "success" | "partial" | "failed";
      };
    }
  | {
      type: "match_created";
      data: {
        matchId: string;
        bankTransactionId: string;
        invoiceId: string;
        status: "matched" | "partial";
      };
    }
  | {
      type: "review_required";
      data: {
        queueItemId: string;
        reason: "unmatched" | "low_confidence" | "duplicate" | "anomaly";
        priority: "low" | "medium" | "high";
      };
    }
  | {
      type: "alert";
      data: {
        alertId: string;
        type: "duplicate_reference" | "large_payment" | "suspicious_pattern";
        severity: "info" | "warning" | "critical";
        message: string;
      };
    }
  | {
      type: "invoice_updated";
      data: {
        invoiceId: string;
        action: "created" | "updated" | "deleted" | "status_changed";
      };
    }
  | {
      type: "customer_updated";
      data: {
        customerId: string;
        action: "created" | "updated" | "deleted";
      };
    };

type WebSocketListener = (event: WebSocketEvent) => void;

class WebSocketService {
  private ws: WebSocket | null = null;
  private listeners: Set<WebSocketListener> = new Set();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private shouldReconnect = true;
  private pingInterval: ReturnType<typeof setInterval> | null = null;

  /**
   * Connect to WebSocket server
   */
  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    const token = getAccessToken();
    if (!token) {
      console.warn("[WebSocket] No auth token, skipping connection");
      return;
    }

    try {
      this.ws = new WebSocket(`${WS_URL}?token=${token}`);

      this.ws.onopen = () => {
        console.log("[WebSocket] Connected");
        this.reconnectAttempts = 0;
        this.startPing();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as WebSocketEvent;
          this.notifyListeners(data);
        } catch (error) {
          console.error("[WebSocket] Failed to parse message:", error);
        }
      };

      this.ws.onclose = (event) => {
        console.log(
          `[WebSocket] Disconnected: ${event.code} ${event.reason}`
        );
        this.stopPing();
        
        if (this.shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.scheduleReconnect();
        }
      };

      this.ws.onerror = (error) => {
        console.error("[WebSocket] Error:", error);
      };
    } catch (error) {
      console.error("[WebSocket] Failed to connect:", error);
      this.scheduleReconnect();
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.shouldReconnect = false;
    this.stopPing();
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Subscribe to WebSocket events
   */
  subscribe(listener: WebSocketListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Send a message to the server
   */
  send(data: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    } else {
      console.warn("[WebSocket] Not connected, message not sent");
    }
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Schedule a reconnection attempt
   */
  private scheduleReconnect(): void {
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
    
    setTimeout(() => {
      if (this.shouldReconnect) {
        this.connect();
      }
    }, delay);
  }

  /**
   * Notify all listeners of an event
   */
  private notifyListeners(event: WebSocketEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (error) {
        console.error("[WebSocket] Listener error:", error);
      }
    });
  }

  /**
   * Start ping interval to keep connection alive
   */
  private startPing(): void {
    this.pingInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.send({ type: "ping" });
      }
    }, 30000); // Ping every 30 seconds
  }

  /**
   * Stop ping interval
   */
  private stopPing(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }
}

// Export singleton instance
export const wsService = new WebSocketService();
