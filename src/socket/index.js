const { Server } = require('socket.io');
const client = require('prom-client');
const { createAdapter } = require('@socket.io/redis-adapter');
const { z } = require('zod');
const redis = require('../utils/redis');
const { verifyAccessToken } = require('../utils/auth');
const eventBus = require('../utils/eventBus');
const { reply, onEntityChanged, onNotification, sync } = require('./events');
const { trackPresence } = require('./presence');
const withTimeout = require('../utils/timeout');

const limit = Number(process.env.WS_RATE_LIMIT) || 30;
const windowMs = 10000;
// Per user, so one token cannot multiply the per-socket event limit
const MAX_SOCKETS_PER_USER = 5;

// Clients may only join/leave resource rooms; personal and role rooms are server-managed
const isResourceRoom = (room) =>
  typeof room === 'string' &&
  room.startsWith('resource:') &&
  z.uuid().safeParse(room.slice('resource:'.length)).success;

const roomHandler = (socket, action) => (room, ack) => {
  if (!isResourceRoom(room)) return reply(ack)({ error: 'Forbidden room' });
  socket[action](room);
  reply(ack)({ ok: true });
};

// Fixed-window counter per socket; over the limit the event is rejected, not handled
const rateLimit = () => {
  let count = 0;
  let windowStart = Date.now();
  return (packet, next) => {
    if (Date.now() - windowStart > windowMs) [count, windowStart] = [0, Date.now()];
    if (++count <= limit) return next();
    const ack = packet.at(-1);
    if (typeof ack === 'function') ack({ error: 'Too many events' });
    next(new Error('Too many events'));
  };
};

// Read from the latest server when /metrics is scraped (tests create several in one process)
let current;
new client.Gauge({
  name: 'ws_connections',
  help: 'Open WebSocket connections on this instance',
  collect() {
    this.set(current?.engine.clientsCount ?? 0);
  },
});

const initSocket = (httpServer) => {
  // The adapter publishes without catching errors: let its commands wait for Redis instead of
  // rejecting (an unhandled rejection would crash the process)
  const pub = redis.duplicate({ maxRetriesPerRequest: null, commandTimeout: undefined });
  const sub = pub.duplicate();
  // Outages are already logged by the shared client; this only silences the adapter's warning
  [pub, sub].forEach((c) => c.on('error', () => {}));
  const io = new Server(httpServer, {
    cors: { origin: process.env.CORS_ORIGIN },
    adapter: createAdapter(pub, sub),
    // No HTTP long-polling: it needs sticky sessions with several instances, which Render lacks
    transports: ['websocket'],
  });
  current = io;
  const listeners = Object.entries({
    entityChanged: onEntityChanged(io),
    notification: onNotification(io),
    // A password change ends the user's live sessions
    passwordChanged: (userId) => io.in(`user:${userId}`).disconnectSockets(true),
  });
  listeners.forEach(([event, listener]) => eventBus.on(event, listener));
  // io.close() closes the HTTP server; the adapter's Redis clients and listeners go with it
  httpServer.once('close', () => {
    listeners.forEach(([event, listener]) => eventBus.off(event, listener));
    Promise.all([pub.quit(), sub.quit()]).catch(() => {});
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token ?? socket.handshake.headers.token;
      socket.user = verifyAccessToken(token);
    } catch {
      return next(new Error('unauthorized'));
    }
    // If Redis is down the count is unknown: let the connection through rather than lock users out
    const open = await withTimeout(io.in(`user:${socket.user.id}`).fetchSockets()).catch(() => []);
    if (open.length >= MAX_SOCKETS_PER_USER) return next(new Error('too many connections'));
    next();
  });

  io.on('connection', (socket) => {
    const { id, role, exp } = socket.user;
    socket.join([`user:${id}`, 'all', ...(role === 'admin' ? ['admins'] : [])]);

    // The client must refresh its token and reconnect with the new auth.token
    const expiry = setTimeout(
      () => {
        socket.emit('auth:expired');
        socket.disconnect(true);
      },
      Math.min(exp * 1000 - Date.now(), 2 ** 31 - 1),
    );
    socket.on('disconnect', () => clearTimeout(expiry));

    socket.use(rateLimit());
    socket.on('error', (err) => socket.emit('ws:error', { error: err.message }));

    socket.on('room:join', roomHandler(socket, 'join'));
    socket.on('room:leave', roomHandler(socket, 'leave'));
    socket.on('events:sync', sync(socket));
    trackPresence(io, socket);
  });

  return io;
};

module.exports = { initSocket };
