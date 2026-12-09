require('dotenv/config');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6380';
process.env.JWT_SECRET ??= 'test-secret';
process.env.LOG_REQUESTS = 'false';
process.env.WS_RATE_LIMIT = '10';
process.env.SMTP_HOST = '';

const { test, after } = require('node:test');
const assert = require('node:assert');
const { createServer } = require('node:http');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { io: connect } = require('socket.io-client');
const app = require('../src/app');
const prisma = require('../src/utils/prisma');
const redis = require('../src/utils/redis');
const { signAccessToken, hashPassword } = require('../src/utils/auth');
const { initSocket } = require('../src/socket');
const { closeQueue } = require('../src/utils/queue');

const httpServer = createServer(app);
const io = initSocket(httpServer);
let url;
const clients = [];

after(async () => {
  clients.forEach((c) => c.close());
  await new Promise((resolve) => io.close(resolve));
  await closeQueue();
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
  return { user, socket, auth: `Bearer ${signAccessToken(user)}` };
};

// Resolves with the first `name` event whose data matches `match` (ignores unrelated events)
const waitFor = (socket, name, match = () => true) =>
  new Promise((resolve) => {
    const handler = (event) => {
      if (!match(event.data)) return;
      socket.off(name, handler);
      resolve(event);
    };
    socket.on(name, handler);
  });

const book = (auth, resourceId) =>
  request(app).post('/bookings').set('Authorization', auth).send({
    resourceId,
    startTime: '2030-01-01T10:00:00.000Z',
    endTime: '2030-01-01T11:00:00.000Z',
  });

const makeResource = () => prisma.resource.create({ data: { name: `Room ${unique()}` } });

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

test('creating a resource is broadcast to every connected user', async () => {
  const admin = await connected('admin');
  const { socket } = await connected();
  const name = `Room ${unique()}`;
  const received = waitFor(socket, 'resource:created', (d) => d.name === name);
  const res = await request(app).post('/resources').set('Authorization', admin.auth).send({ name });
  assert.strictEqual(res.status, 201);
  const event = await received;
  assert.strictEqual(typeof event.seq, 'number');
  assert.strictEqual(event.data.id, res.body.id);
});

test('booking events reach the resource room, the owner and admins only', async () => {
  const watcher = await connected();
  const owner = await connected();
  const admin = await connected('admin');
  const outsider = await connected();
  const resource = await makeResource();
  await watcher.socket.emitWithAck('room:join', `resource:${resource.id}`);

  const isThis = (d) => d.resourceId === resource.id;
  const events = Promise.all(
    [watcher, owner, admin].map((c) => waitFor(c.socket, 'booking:created', isThis)),
  );
  const res = await book(owner.auth, resource.id);
  assert.strictEqual(res.status, 201);
  const [watched, own, admins] = await events;
  for (const event of [watched, own, admins]) assert.strictEqual(event.data.id, res.body.id);
  // The resource room only learns the slot; the owner and admins get the full booking
  assert.deepStrictEqual(Object.keys(watched.data).sort(), [
    'endTime',
    'id',
    'resourceId',
    'startTime',
  ]);
  assert.strictEqual(own.data.userId, owner.user.id);
  assert.strictEqual(admins.data.userId, owner.user.id);
  await assertNotReceived(outsider.socket, 'booking:created', `user:${outsider.user.id}`);
});

test('updating and deleting a booking are broadcast', async () => {
  const owner = await connected();
  const resource = await makeResource();
  const { body } = await book(owner.auth, resource.id);
  const isThis = (d) => d.id === body.id;

  const updated = waitFor(owner.socket, 'booking:updated', isThis);
  await request(app)
    .patch(`/bookings/${body.id}`)
    .set('Authorization', owner.auth)
    .send({ endTime: '2030-01-01T12:00:00.000Z' })
    .expect(200);
  assert.strictEqual((await updated).data.endTime, '2030-01-01T12:00:00.000Z');

  const deleted = waitFor(owner.socket, 'booking:deleted', isThis);
  await request(app).delete(`/bookings/${body.id}`).set('Authorization', owner.auth).expect(204);
  await deleted;
});

test('events:sync replays only the missed events the socket may see', async () => {
  const client = await connected();
  const owner = await connected();
  const stranger = await connected();
  const [watched, other] = await Promise.all([makeResource(), makeResource()]);
  const room = `resource:${watched.id}`;
  await client.socket.emitWithAck('room:join', room);
  const { _max } = await prisma.event.aggregate({ _max: { seq: true } });
  const lastSeq = _max.seq ?? 0;
  client.socket.disconnect();

  // Missed while offline: one booking in the watched room, one in a room the client is not in
  const seen = waitFor(owner.socket, 'booking:created', (d) => d.resourceId === watched.id);
  const unseen = waitFor(stranger.socket, 'booking:created', (d) => d.resourceId === other.id);
  const { body } = await book(owner.auth, watched.id);
  await book(stranger.auth, other.id);
  await Promise.all([seen, unseen]);

  client.socket.connect();
  await once(client.socket, 'connect');
  await client.socket.emitWithAck('room:join', room);
  const { events, hasMore } = await client.socket.emitWithAck('events:sync', lastSeq);
  assert.strictEqual(hasMore, false);
  assert.deepStrictEqual(
    events.map((e) => [e.name, e.data.id]),
    [['booking:created', body.id]],
  );
  assert.ok(events[0].seq > lastSeq);
  assert.strictEqual(events[0].data.userId, undefined, 'replay keeps the reduced payload');
});

test('events:sync rejects an invalid since', async () => {
  const { socket } = await connected();
  for (const since of [-1, 'abc', 1.5, undefined])
    assert.deepStrictEqual(await socket.emitWithAck('events:sync', since), {
      error: 'Invalid since',
    });
});

// Collects this user's presence events as seen by `socket`
const presenceOf = (socket, userId) => {
  const seen = [];
  socket.on('presence', (p) => p.userId === userId && seen.push(p.online));
  return seen;
};
const tick = () => new Promise((resolve) => setTimeout(resolve, 200));

test('presence: online on first socket, offline after the last one closes', async () => {
  const observer = await connected();
  const user = await makeUser();
  const seen = presenceOf(observer.socket, user.id);
  const open = async () => {
    const socket = await client(signAccessToken(user));
    await once(socket, 'connect');
    return socket;
  };

  const first = await open();
  await tick();
  assert.deepStrictEqual(seen, [true]);

  const second = await open();
  first.disconnect();
  await tick();
  assert.deepStrictEqual(seen, [true], 'second tab and closing one of two are silent');

  second.disconnect();
  await tick();
  assert.deepStrictEqual(seen, [true, false]);
});

test('presence:list returns online users only', async () => {
  const online = await connected();
  const gone = await connected();
  gone.socket.disconnect();
  await tick();
  const { users } = await online.socket.emitWithAck('presence:list');
  assert.ok(users.includes(online.user.id));
  assert.ok(!users.includes(gone.user.id));
});

// Waits until a stored event matches (publishing happens after the HTTP response)
const storedEvent = async (where) => {
  for (;;) {
    const event = await prisma.event.findFirst({ where });
    if (event) return event;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};

test('creating a booking sends the owner a live booking notification', async () => {
  const owner = await connected();
  const resource = await makeResource();
  const received = waitFor(owner.socket, 'notification', (n) => n.type === 'booking');
  await book(owner.auth, resource.id).expect(201);
  const { seq, data } = await received;
  assert.strictEqual(typeof seq, 'number');
  assert.strictEqual(data.userId, owner.user.id);
  assert.strictEqual(data.message, 'Booking confirmed');
  assert.strictEqual(data.priority, 'normal');
});

test('an admin cancelling a booking notifies the owner with high priority', async () => {
  const owner = await connected();
  const admin = await connected('admin');
  const { body } = await book(owner.auth, (await makeResource()).id);
  const received = waitFor(owner.socket, 'notification', (n) => n.priority === 'high');
  await request(app).delete(`/bookings/${body.id}`).set('Authorization', admin.auth).expect(204);
  const { data } = await received;
  assert.strictEqual(data.type, 'booking');
  assert.match(data.message, /cancelled by an administrator/);
});

test('owners changing their own booking get no high-priority notification', async () => {
  const owner = await connected();
  const { body } = await book(owner.auth, (await makeResource()).id);
  const deleted = waitFor(owner.socket, 'booking:deleted', (d) => d.id === body.id);
  await request(app).delete(`/bookings/${body.id}`).set('Authorization', owner.auth).expect(204);
  await deleted;
  await tick();
  const high = await prisma.notification.count({
    where: { userId: owner.user.id, priority: 'high' },
  });
  assert.strictEqual(high, 0);
});

test('changing the password disconnects the user and stores a security notification', async () => {
  const user = await prisma.user.create({
    data: {
      email: `ws-${unique()}@test.com`,
      name: 'pw',
      password: await hashPassword('password123'),
    },
  });
  const socket = await client(signAccessToken(user));
  await once(socket, 'connect');
  const { _max } = await prisma.event.aggregate({ _max: { seq: true } });
  const lastSeq = _max.seq ?? 0;
  const disconnected = once(socket, 'disconnect');
  await request(app)
    .patch('/auth/password')
    .set('Authorization', `Bearer ${signAccessToken(user)}`)
    .send({ currentPassword: 'password123', newPassword: 'newpassword1' })
    .expect(200);
  assert.strictEqual((await disconnected)[0], 'io server disconnect');

  await storedEvent({
    name: 'notification',
    seq: { gt: lastSeq },
    rooms: { has: `user:${user.id}` },
  });
  socket.connect();
  await once(socket, 'connect');
  const { events } = await socket.emitWithAck('events:sync', lastSeq);
  const security = events.find((e) => e.name === 'notification');
  assert.strictEqual(security.data.type, 'security');
  assert.strictEqual(security.data.priority, 'high');
});

test('a notification missed while offline is returned by events:sync', async () => {
  const owner = await connected();
  const { _max } = await prisma.event.aggregate({ _max: { seq: true } });
  const lastSeq = _max.seq ?? 0;
  owner.socket.disconnect();

  await book(owner.auth, (await makeResource()).id).expect(201);
  await storedEvent({
    name: 'notification',
    seq: { gt: lastSeq },
    rooms: { has: `user:${owner.user.id}` },
  });

  owner.socket.connect();
  await once(owner.socket, 'connect');
  const { events } = await owner.socket.emitWithAck('events:sync', lastSeq);
  const missed = events.find((e) => e.name === 'notification');
  assert.strictEqual(missed.data.userId, owner.user.id);
  assert.strictEqual(missed.data.message, 'Booking confirmed');
});

test('GET /metrics counts open socket connections', async () => {
  await connected();
  const res = await request(app).get('/metrics');
  const count = Number(res.text.match(/^ws_connections (\d+)/m)[1]);
  assert.ok(count >= 1);
});

test('a non-function ack from the client does not crash the server', async () => {
  const { socket } = await connected();
  socket.emit('room:join', 'x', 1);
  socket.emit('room:leave', `resource:${crypto.randomUUID()}`, 'not-a-function');
  socket.emit('events:sync', 'abc', 1);
  socket.emit('events:sync', 0, 1);
  socket.emit('presence:list', 1);
  await tick();
  assert.ok((await socket.emitWithAck('presence:list')).users);
});

test('a user may open at most 5 sockets', async () => {
  const user = await makeUser();
  const token = signAccessToken(user);
  for (let i = 0; i < 5; i++) await once(await client(token), 'connect');
  const [err] = await once(await client(token), 'connect_error');
  assert.strictEqual(err.message, 'too many connections');
});
