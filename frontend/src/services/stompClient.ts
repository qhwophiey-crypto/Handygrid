import { Client } from '@stomp/stompjs';
import type { IFrame, StompHeaders } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = import.meta.env.VITE_WS_URL ?? 'http://localhost:8080/ws';

export interface StompClientHandlers {
  onConnect?: (frame: IFrame) => void;
  onDisconnect?: () => void;
  onStompError?: (frame: IFrame) => void;
  onWebSocketError?: (event: Event) => void;
}

export function createStompClient(handlers: StompClientHandlers = {}): Client {
  const token = localStorage.getItem('auth_token');
  const connectHeaders: StompHeaders = token
    ? { Authorization: `Bearer ${token}` }
    : {};

  return new Client({
    webSocketFactory: () => new SockJS(WS_URL),
    connectHeaders,
    reconnectDelay: 5000,
    heartbeatIncoming: 4000,
    heartbeatOutgoing: 4000,
    debug: () => {
      // Keep STOMP debug logs silent in production/dev unless explicitly enabled.
    },
    onConnect: (frame) => {
      handlers.onConnect?.(frame);
    },
    onDisconnect: () => {
      handlers.onDisconnect?.();
    },
    onWebSocketClose: () => {
      handlers.onDisconnect?.();
    },
    onStompError: (frame) => {
      handlers.onStompError?.(frame);
    },
    onWebSocketError: (event) => {
      handlers.onWebSocketError?.(event);
    },
  });
}
