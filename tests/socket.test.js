const { prisma, unique, makeUser, onCleanup } = require('./setup');
process.env.WS_RATE_LIMIT = '10';

const { test } = require('node:test');
const assert = require('node:assert');
const { createServer } = require('node:http');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { io: connect } = require('socket.io-client');
const app = require('../src/app');
const { signAccessToken, hashPassword } = require('../src/utils/auth');
const { initSocket } = require('../src/socket');

const httpServer = createServer(app);
const io = initSocket(httpServer);
let url;
const clients = [];

onCleanup(async () => {
  clients.forEach((c) => c.close());
  await new Promise((resolve) => io.close(resolve));
});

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
  const { user, auth } = await makeUser(role);
  const socket = await client(signAccessToken(user));
  await once(socket, 'connect');
  return { user, socket, auth };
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

test('sockets without a valid token are rejected', async () => {
  for (const token of [undefined, 'not-a-jwt']) {
    const [err] = await once(await client(token), 'connect_error');
    assert.strictEqual(err.message, 'unauthorized');
  }
  const { user } = await makeUser();
  const expired = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: -10,
  });
  const [err] = await once(await client(expired), 'connect_error');
  assert.strictEqual(err.message, 'unauthorized');
});

test('socket is disconnected with auth:expired when its token expires', async () => {
  const { user } = await makeUser();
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
  const { user: other } = await makeUser();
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

test('room events reach only their members', async () => {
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

test('abuse limits: too many events, too many sockets per user', async () => {
  const { socket } = await connected();
  const room = `resource:${crypto.randomUUID()}`;
  const wsError = once(socket, 'ws:error');
  const acks = await Promise.all(
    Array.from({ length: 11 }, () => socket.emitWithAck('room:join', room)),
  );
  assert.deepStrictEqual(acks.at(-1), { error: 'Too many events' });
  assert.deepStrictEqual((await wsError)[0], { error: 'Too many events' });

  const { user } = await makeUser();
  const token = signAccessToken(user);
  for (let i = 0; i < 5; i++) await once(await client(token), 'connect');
  const [err] = await once(await client(token), 'connect_error');
  assert.strictEqual(err.message, 'too many connections');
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

test('booking events: full booking to owner and admins, only the slot to the resource room', async () => {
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
  // The booker's name goes to the owner and admins only
  const name = { id: owner.user.id, name: owner.user.name };
  assert.deepStrictEqual(own.data.user, name);
  assert.deepStrictEqual(admins.data.user, name);
  await assertNotReceived(outsider.socket, 'booking:created', `user:${outsider.user.id}`);

  const { body } = await book(owner.auth, resource.id);
  const isUpdated = (d) => d.id === body.id;

  const updated = waitFor(owner.socket, 'booking:updated', isUpdated);
  await request(app)
    .patch(`/bookings/${body.id}`)
    .set('Authorization', owner.auth)
    .send({ endTime: '2030-01-01T12:00:00.000Z' })
    .expect(200);
  assert.strictEqual((await updated).data.endTime, '2030-01-01T12:00:00.000Z');

  const deleted = waitFor(owner.socket, 'booking:deleted', isUpdated);
  await request(app).delete(`/bookings/${body.id}`).set('Authorization', owner.auth).expect(204);
  await deleted;
});

test('user:created reaches admins only, without the password', async () => {
  const admin = await connected('admin');
  const regular = await connected();
  const email = `ws-${unique()}@test.com`;
  const received = waitFor(admin.socket, 'user:created', (d) => d.email === email);
  await request(app)
    .post('/users')
    .set('Authorization', admin.auth)
    .send({ email, name: 'New', password: 'password123' })
    .expect(201);
  const { data } = await received;
  assert.strictEqual(data.password, undefined);
  await assertNotReceived(regular.socket, 'user:created', `user:${regular.user.id}`);
});

test('self-registration sends user:created to admins only, without the password', async () => {
  const admin = await connected('admin');
  const regular = await connected();
  const email = `ws-${unique()}@test.com`;
  const received = waitFor(admin.socket, 'user:created', (d) => d.email === email);
  await request(app)
    .post('/auth/register')
    .send({ email, name: 'Self', password: 'password123' })
    .expect(201);
  const { data } = await received;
  assert.strictEqual(data.password, undefined);
  await assertNotReceived(regular.socket, 'user:created', `user:${regular.user.id}`);
});

test('events:sync replays only the missed events the socket may see; validates since', async () => {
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

  for (const since of [-1, 'abc', 1.5, undefined])
    assert.deepStrictEqual(await client.socket.emitWithAck('events:sync', since), {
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
  const { user } = await makeUser();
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

test('presence:list returns online users only; /metrics counts open sockets', async () => {
  const online = await connected();
  const gone = await connected();
  gone.socket.disconnect();
  await tick();
  const { users } = await online.socket.emitWithAck('presence:list');
  assert.ok(users.includes(online.user.id));
  assert.ok(!users.includes(gone.user.id));
  const metrics = await request(app).get('/metrics');
  assert.ok(Number(metrics.text.match(/^ws_connections (\d+)/m)[1]) >= 1);
});

// Waits until a stored event matches (publishing happens after the HTTP response)
const storedEvent = async (where) => {
  for (;;) {
    const event = await prisma.event.findFirst({ where });
    if (event) return event;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};

test('booking notifications: confirmation to the owner, high priority only when an admin acts', async () => {
  const owner = await connected();
  const resource = await makeResource();
  const received = waitFor(owner.socket, 'notification', (n) => n.type === 'booking');
  await book(owner.auth, resource.id).expect(201);
  const { seq, data } = await received;
  assert.strictEqual(typeof seq, 'number');
  assert.strictEqual(data.userId, owner.user.id);
  assert.strictEqual(data.message, 'Booking confirmed');
  assert.strictEqual(data.priority, 'normal');

  const { body: own } = await book(owner.auth, (await makeResource()).id);
  const deleted = waitFor(owner.socket, 'booking:deleted', (d) => d.id === own.id);
  await request(app).delete(`/bookings/${own.id}`).set('Authorization', owner.auth).expect(204);
  await deleted;
  await tick();
  const high = await prisma.notification.count({
    where: { userId: owner.user.id, priority: 'high' },
  });
  assert.strictEqual(high, 0);

  const admin = await connected('admin');
  const { body } = await book(owner.auth, (await makeResource()).id);
  const cancelled = waitFor(owner.socket, 'notification', (n) => n.priority === 'high');
  await request(app).delete(`/bookings/${body.id}`).set('Authorization', admin.auth).expect(204);
  const { data: high2 } = await cancelled;
  assert.strictEqual(high2.type, 'booking');
  assert.match(high2.message, /cancelled by an administrator/);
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
