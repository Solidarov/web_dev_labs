import { useEffect, useRef } from 'react';
import { useSocketEvent } from '@/hooks/useSocketEvent';
import { queryClient } from '@/services/queryClient';
import { socket } from '@/services/socket';
import { usePresenceStore } from '@/stores/presenceStore';

// Which cached lists and details a `<model>:created/updated/deleted` event makes stale.
// Bookings show resource and user names, resources show category names
const keysByModel = new Map([
  ['resource', ['resources', 'bookings']],
  ['category', ['categories', 'resources']],
  ['booking', ['bookings']],
  ['user', ['users', 'bookings']],
]);

interface Presence {
  userId: string;
  online: boolean;
}

// Called once, in Layout. Events only mark queries stale: TanStack Query refetches what is
// on screen, so server data is never copied from events into the cache or a store
export function useLiveUpdates() {
  const hasConnected = useRef(false);

  useEffect(() => {
    const listener = (event: string) => {
      for (const key of keysByModel.get(event.split(':')[0]) ?? []) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    };
    socket.onAny(listener);
    return () => {
      socket.offAny(listener);
    };
  }, []);

  useSocketEvent('connect', () => {
    // Events sent while the socket was down are lost: after a reconnect, refetch what is on
    // screen. The first connection needs nothing, the pages have just loaded their data
    if (hasConnected.current) queryClient.invalidateQueries();
    hasConnected.current = true;
    socket.emit('presence:list', (response: { users?: string[] }) => {
      if (response.users) usePresenceStore.getState().setOnline(response.users);
    });
  });

  useSocketEvent<Presence>('presence', ({ userId, online }) =>
    usePresenceStore.getState().setStatus(userId, online),
  );
}
