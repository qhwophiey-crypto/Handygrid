import { createContext } from 'react';
import type { IMessage } from '@stomp/stompjs';
import type { ConnectionStatus } from '../types/portal';

export type StompMessageCallback = (message: IMessage) => void;

export interface RealtimeContextValue {
  status: ConnectionStatus;
  connect: () => void;
  disconnect: () => void;
  subscribe: (destination: string, callback: StompMessageCallback) => () => void;
  publish: (destination: string, body: unknown) => boolean;
}

export const RealtimeContext = createContext<RealtimeContextValue | null>(null);
