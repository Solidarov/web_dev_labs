import { io } from 'socket.io-client';

// One connection for the whole app. Our API has no `/api` prefix, so the REST address is also
// the Socket.io address (a path there would be a namespace). The server accepts only websocket
export const socket = io(import.meta.env.VITE_API_URL, {
  autoConnect: false,
  transports: ['websocket'],
});

// The token goes in `auth`, never in the URL. A new token means a new connection
export function connectSocket(token: string) {
  if (socket.active) socket.disconnect();
  socket.auth = { token };
  socket.connect();
}

export function disconnectSocket() {
  socket.disconnect();
}
