import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Client, StompSubscription } from '@stomp/stompjs';
import { createStompClient } from '../services/stompClient';
import {
  RealtimeContext,
  type StompMessageCallback,
} from './realtimeContext';
import type { ConnectionStatus } from '../types/portal';

interface SubscriptionEntry {
  destination: string;
  callback: StompMessageCallback;
  stompSub: StompSubscription | null;
}

const MAX_INITIAL_RETRIES = 3;

export const RealtimeProvider = ({ children }: { children: ReactNode }) => {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const clientRef = useRef<Client | null>(null);
  const subscriptionsRef = useRef<Map<symbol, SubscriptionEntry>>(new Map());
  const failedAttemptsRef = useRef(0);

  const attachSubscription = useCallback(
    (client: Client, entry: SubscriptionEntry) => {
      if (!client.connected || entry.stompSub) {
        return;
      }
      entry.stompSub = client.subscribe(entry.destination, entry.callback);
    },
    [],
  );

  const detachAllSubscriptions = useCallback(() => {
    subscriptionsRef.current.forEach((entry) => {
      entry.stompSub = null;
    });
  }, []);

  const activateClient = useCallback(() => {
    if (clientRef.current?.active) {
      return;
    }

    failedAttemptsRef.current = 0;
    setStatus('connecting');

    const client = createStompClient({
      onConnect: () => {
        failedAttemptsRef.current = 0;
        setStatus('connected');
        subscriptionsRef.current.forEach((entry) => {
          attachSubscription(client, entry);
        });
      },
      onDisconnect: () => {
        detachAllSubscriptions();
        setStatus((prev) => (prev === 'error' ? 'error' : 'disconnected'));
      },
      onStompError: () => {
        setStatus('error');
      },
      onWebSocketError: () => {
        failedAttemptsRef.current += 1;
        if (failedAttemptsRef.current >= MAX_INITIAL_RETRIES) {
          setStatus('disconnected');
          void client.deactivate();
        } else {
          setStatus('error');
        }
      },
    });

    clientRef.current = client;
    client.activate();
  }, [attachSubscription, detachAllSubscriptions]);

  const disconnect = useCallback(() => {
    const client = clientRef.current;
    if (client) {
      detachAllSubscriptions();
      void client.deactivate();
      clientRef.current = null;
    }
    setStatus('disconnected');
  }, [detachAllSubscriptions]);

  const connect = useCallback(() => {
    if (clientRef.current) {
      detachAllSubscriptions();
      void clientRef.current.deactivate();
      clientRef.current = null;
    }
    activateClient();
  }, [activateClient, detachAllSubscriptions]);

  const subscribe = useCallback(
    (destination: string, callback: StompMessageCallback) => {
      const id = Symbol(destination);
      const entry: SubscriptionEntry = {
        destination,
        callback,
        stompSub: null,
      };
      subscriptionsRef.current.set(id, entry);

      const client = clientRef.current;
      if (client?.connected) {
        attachSubscription(client, entry);
      }

      return () => {
        const existing = subscriptionsRef.current.get(id);
        if (existing?.stompSub) {
          existing.stompSub.unsubscribe();
        }
        subscriptionsRef.current.delete(id);
      };
    },
    [attachSubscription],
  );

  const publish = useCallback((destination: string, body: unknown) => {
    const client = clientRef.current;
    if (!client?.connected) {
      return false;
    }
    client.publish({
      destination,
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return true;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      activateClient();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      detachAllSubscriptions();
      if (clientRef.current) {
        void clientRef.current.deactivate();
        clientRef.current = null;
      }
    };
  }, [activateClient, detachAllSubscriptions]);

  const value = useMemo(
    () => ({
      status,
      connect,
      disconnect,
      subscribe,
      publish,
    }),
    [status, connect, disconnect, subscribe, publish],
  );

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  );
};
