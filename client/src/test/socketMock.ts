// Stands in for services/socket in tests: a tiny event emitter instead of a network connection
type Handler = (...args: unknown[]) => void;

const handlers = new Map<string, Set<Handler>>();
const anyHandlers = new Set<Handler>();

export const socket = {
  auth: {},
  on: (event: string, handler: Handler) =>
    handlers.set(event, (handlers.get(event) ?? new Set()).add(handler)),
  // Like the real socket, `off(event)` without a handler removes every listener of the event
  off: (event: string, handler?: Handler) =>
    handler ? handlers.get(event)?.delete(handler) : handlers.delete(event),
  onAny: (handler: Handler) => anyHandlers.add(handler),
  offAny: (handler: Handler) => anyHandlers.delete(handler),
  // What the app sends to the server
  emit: vi.fn(),
};

export const connectSocket = vi.fn((token: string) => {
  socket.auth = { token };
});
export const disconnectSocket = vi.fn();

// The server sends an event to this client
export function serverEmit(event: string, payload?: unknown) {
  handlers.get(event)?.forEach((handler) => handler(payload));
  anyHandlers.forEach((handler) => handler(event, payload));
}

export function listenerCount(event: string) {
  return event === '*' ? anyHandlers.size : (handlers.get(event)?.size ?? 0);
}
