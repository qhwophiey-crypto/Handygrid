import { useContext, useEffect, useRef } from 'react';
import type { IMessage } from '@stomp/stompjs';
import { RealtimeContext } from '../context/realtimeContext';

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error('useRealtime must be used within a RealtimeProvider');
  }
  return ctx;
}

export function useStompSubscription(
  destination: string,
  onMessage: (message: IMessage) => void,
) {
  const { subscribe } = useRealtime();
  const handlerRef = useRef(onMessage);

  useEffect(() => {
    handlerRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    return subscribe(destination, (message) => {
      handlerRef.current(message);
    });
  }, [destination, subscribe]);
}
