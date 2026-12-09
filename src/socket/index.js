const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const { z } = require('zod');
const redis = require('../utils/redis');
const { verifyAccessToken } = require('../utils/auth');
const eventBus = require('../utils/eventBus');
const { onEntityChanged, onNotification, sync } = require('./events');
const { trackPresence } = require('./presence');
const { wsConnections } = require('../utils/monitoring');

const limit = Number(process.env.WS_RATE_LIMIT) || 30;
const windowMs = Number(process.env.WS_RATE_WINDOW_MS) || 10000;

// Clients may only join/leave resource rooms; personal and role rooms are server-managed
const isResourceRoom = (room) =>
  typeof room === 'string' &&
  room.startsWith('resource:') &&
  z.uuid().safeParse(room.slice('resource:'.length)).success;

const roomHandler = (socket, action) => (room, ack) => {
  if (!isResourceRoom(room)) return ack?.({ error: 'Forbidden room' });
  socket[action](room);
  ack?.({ ok: true });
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

const initSocket = (httpServer) => {
  const pub = redis.duplicate();
  const sub = pub.duplicate();
  const io = new Server(httpServer, {
    cors: { origin: process.env.CORS_ORIGIN },
    adapter: createAdapter(pub, sub),
  });
  const listeners = Object.entries({
    entityChanged: onEntityChanged(io),
    notification: onNotification(io),
  });
  listeners.forEach(([event, listener]) => eventBus.on(event, listener));
  // io.close() closes the HTTP server; the adapter's Redis clients and listeners go with it
  httpServer.once('close', () => {
    listeners.forEach(([event, listener]) => eventBus.off(event, listener));
    Promise.all([pub.quit(), sub.quit()]).catch(() => {});
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token ?? socket.handshake.headers.token;
      socket.user = verifyAccessToken(token);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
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
    wsConnections.inc();
    socket.on('disconnect', () => {
      clearTimeout(expiry);
      wsConnections.dec();
    });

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
