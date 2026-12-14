import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

export interface LiveMessageEvent {
  threadId: string;
  senderName: string;
  content: string;
  timestamp: string;
}

export class HandyGridStompService {
  private client: Client | null = null;

  connect(
    onStatusChange: (connected: boolean) => void,
    onMessage: (event: LiveMessageEvent) => void
  ): void {
    const wsEndpoint =
      (import.meta as unknown as { env?: Record<string, string> }).env
        ?.VITE_WS_URL || '/ws';

    // Only attempt live SockJS/STOMP connection when served over http(s)
    if (
      typeof window === 'undefined' ||
      window.location.protocol === 'file:'
    ) {
      onStatusChange(false);
      return;
    }

    try {
      this.client = new Client({
        webSocketFactory: () => new SockJS(wsEndpoint),
        reconnectDelay: 8000,
        onConnect: () => {
          onStatusChange(true);
          this.client?.subscribe('/user/queue/messages', (frame) => {
            try {
              const parsed = JSON.parse(frame.body) as LiveMessageEvent;
              onMessage(parsed);
            } catch {
              // Ignore malformed frames
            }
          });
        },
        onStompError: () => {
          onStatusChange(false);
        },
        onWebSocketClose: () => {
          onStatusChange(false);
        },
      });

      this.client.activate();
    } catch {
      onStatusChange(false);
    }
  }

  sendMessage(destination: string, payload: Record<string, unknown>): boolean {
    if (!this.client || !this.client.connected) {
      return false;
    }
    this.client.publish({
      destination,
      body: JSON.stringify(payload),
    });
    return true;
  }

  disconnect(): void {
    if (this.client) {
      void this.client.deactivate();
      this.client = null;
    }
  }
}
