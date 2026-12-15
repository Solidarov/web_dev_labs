import { useEffect, useEffectEvent } from 'react';
import { socket } from '@/services/socket';

// Listens while the component is mounted. Only this handler is removed (by reference),
// so other components listening to the same event keep their subscriptions
export function useSocketEvent<T>(event: string, handler: (payload: T) => void) {
  // Always calls the latest handler without subscribing again on every render
  const onEvent = useEffectEvent(handler);

  useEffect(() => {
    const listener = (payload: T) => onEvent(payload);
    socket.on(event, listener);
    return () => {
      socket.off(event, listener);
    };
  }, [event]);
}
