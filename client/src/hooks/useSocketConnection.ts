import { useEffect } from 'react';
import { useSocketEvent } from '@/hooks/useSocketEvent';
import { refreshSession } from '@/services/api';
import { connectSocket, disconnectSocket, socket } from '@/services/socket';
import { usePresenceStore } from '@/stores/presenceStore';
import { useAuthStore } from '@/stores/authStore';

// Called once, in Layout: the connection belongs to the app, not to a page.
// Login opens it, logout closes it, a new access token reconnects with that token
export function useSocketConnection() {
  const token = useAuthStore((state) => state.accessToken);

  useEffect(() => {
    if (!token) return;
    connectSocket(token);
    return () => {
      disconnectSocket();
      usePresenceStore.getState().clear();
    };
  }, [token]);

  // The server rejected the token. A successful refresh changes the token in the store, and the
  // effect above reconnects; a rejected refresh token ends the session, which closes the socket
  const refresh = () => {
    const { token: usedToken } = socket.auth as { token: string };
    refreshSession(usedToken).catch(() => {
      // Network error: the socket stays closed until the next token change
    });
  };
  useSocketEvent('auth:expired', refresh);
  // `too many connections` (a 6th tab) is ignored: that tab just works without live updates
  useSocketEvent<Error>('connect_error', (error) => {
    if (error.message === 'unauthorized') refresh();
  });
}
