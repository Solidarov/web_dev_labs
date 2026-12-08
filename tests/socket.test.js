require('dotenv/config');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6380';
process.env.JWT_SECRET ??= 'test-secret';
process.env.WS_RATE_LIMIT = '10';
process.env.SMTP_HOST = '';

const { test, after } = require('node:test');
const assert = require('node:assert');
const { createServer } = require('node:http');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');
const { io: connect } = require('socket.io-client');
const app = require('../src/app');
const prisma = require('../src/utils/prisma');
const redis = require('../src/utils/redis');
const { signAccessToken } = require('../src/utils/auth');
const { initSocket } = require('../src/socket');

const httpServer = createServer(app);
const io = initSocket(httpServer);
let url;
const clients = [];

after(async () => {
  clients.forEach((c) => c.close());
  await new Promise((resolve) => io.close(resolve));
  await Promise.all([prisma.$disconnect(), redis.quit()]);
});

const unique = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const makeUser = (role = 'user') =>
  prisma.user.create({ data: { email: `ws-${unique()}@test.com`, name: role, role } });

const client = async (token) => {
  if (!url) {
    httpServer.listen(0);
    await once(httpServer, 'listening');
    url = `http://localhost:${httpServer.address().port}`;
  }
  const socket = connect(url, { auth: { token }, reconnection: false, transports: ['websocket'] });
  clients.push(socket);
  return socket;
};

// Connects a socket for a fresh user and waits until it is ready
const connected = async (role) => {
  const user = await makeUser(role);
  const socket = await client(signAccessToken(user));
  await once(socket, 'connect');
  return { user, socket };
};

// Events to one socket arrive in order: once `marker` arrives, an earlier event would have too
const assertNotReceived = async (socket, event, room) => {
  let got = false;
  socket.on(event, () => (got = true));
  const marker = once(socket, 'marker');
  io.to(room).emit('marker');
  await marker;
  assert.strictEqual(got, false);
};

test('socket without a token is rejected', async () => {
  const [err] = await once(await client(undefined), 'connect_error');
  assert.strictEqual(err.message, 'unauthorized');
});

test('socket with an invalid token is rejected', async () => {
  const [err] = await once(await client('not-a-jwt'), 'connect_error');
  assert.strictEqual(err.message, 'unauthorized');
});

test('socket with an expired token is rejected', async () => {
  const user = await makeUser();
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: -10,
  });
  const [err] = await once(await client(token), 'connect_error');
  assert.strictEqual(err.message, 'unauthorized');
});

test('socket is disconnected with auth:expired when its token expires', async () => {
  const user = await makeUser();
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: 2,
  });
  const socket = await client(token);
  const expired = once(socket, 'auth:expired');
  const disconnected = once(socket, 'disconnect');
  await expired;
  const [reason] = await disconnected;
  assert.strictEqual(reason, 'io server disconnect');
});

test('room:join accepts resource rooms and rejects others', async () => {
  const { socket } = await connected();
  const other = await makeUser();
  assert.deepStrictEqual(await socket.emitWithAck('room:join', `resource:${crypto.randomUUID()}`), {
    ok: true,
  });
  for (const room of [`user:${other.id}`, 'admins', 'resource:not-a-uuid', 42])
    assert.deepStrictEqual(await socket.emitWithAck('room:join', room), {
      error: 'Forbidden room',
    });
  assert.deepStrictEqual(await socket.emitWithAck('room:leave', 'all'), {
    error: 'Forbidden room',
  });
});

test('resource room events reach only joined sockets', async () => {
  const alice = await connected();
  const bob = await connected();
  const room = `resource:${crypto.randomUUID()}`;
  await alice.socket.emitWithAck('room:join', room);

  const got = once(alice.socket, 'booking:updated');
  io.to(room).emit('booking:updated', { id: 1 });
  assert.deepStrictEqual((await got)[0], { id: 1 });
  await assertNotReceived(bob.socket, 'booking:updated', `user:${bob.user.id}`);

  await alice.socket.emitWithAck('room:leave', room);
  await assertNotReceived(alice.socket, 'booking:updated', `user:${alice.user.id}`);
});

test('personal and admin rooms reach only their members', async () => {
  const alice = await connected();
  const admin = await connected('admin');

  const personal = once(alice.socket, 'notification');
  io.to(`user:${alice.user.id}`).emit('notification', { text: 'hi' });
  assert.deepStrictEqual((await personal)[0], { text: 'hi' });
  await assertNotReceived(admin.socket, 'notification', `user:${admin.user.id}`);

  const adminEvent = once(admin.socket, 'admin:event');
  io.to('admins').emit('admin:event');
  await adminEvent;
  await assertNotReceived(alice.socket, 'admin:event', `user:${alice.user.id}`);
});

test('too many events are rejected with an error', async () => {
  const { socket } = await connected();
  const room = `resource:${crypto.randomUUID()}`;
  const wsError = once(socket, 'ws:error');
  const acks = await Promise.all(
    Array.from({ length: 11 }, () => socket.emitWithAck('room:join', room)),
  );
  assert.deepStrictEqual(acks.at(-1), { error: 'Too many events' });
  assert.deepStrictEqual((await wsError)[0], { error: 'Too many events' });
});
