const { prisma, unique, makeUser } = require('./setup');
// Uploads go to a temp dir, and a tiny size limit makes the 413 case cheap to test
process.env.UPLOAD_DIR = require('node:path').join(
  require('node:os').tmpdir(),
  'booking-test-uploads',
);
process.env.MAX_FILE_SIZE = '1024';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const express = require('express');
const app = require('../src/app');
const { limiter } = require('../src/utils/rateLimit');
const eventBus = require('../src/utils/eventBus');
const redis = require('../src/utils/redis');
const { handlers, queue } = require('../src/utils/queue');

const makeAdmin = () => makeUser('admin');

test('POST /bookings validates, creates and returns the resource; GET lists it', async () => {
  const { user, auth } = await makeUser();
  const resource = await prisma.resource.create({ data: { name: `Room ${unique()}` } });
  const post = (body) => request(app).post('/bookings').set('Authorization', auth).send(body);
  assert.strictEqual((await post({})).status, 400);
  const reversed = await post({
    resourceId: resource.id,
    startTime: '2030-01-01T11:00:00.000Z',
    endTime: '2030-01-01T10:00:00.000Z',
  });
  assert.strictEqual(reversed.status, 400);

  const res = await post({
    userId: '00000000-0000-4000-8000-000000000000',
    resourceId: resource.id,
    startTime: '2030-01-01T10:00:00.000Z',
    endTime: '2030-01-01T11:00:00.000Z',
  });
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.userId, user.id);
  const named = { id: resource.id, name: resource.name };
  assert.deepStrictEqual(res.body.resource, named);
  // The user is reduced to id and name: no email, password or role
  const owner = { id: user.id, name: user.name };
  assert.deepStrictEqual(res.body.user, owner);
  // Both names are eager loaded in lists and single gets too
  const list = await request(app).get('/bookings').set('Authorization', auth);
  assert.deepStrictEqual(list.body.data[0].resource, named);
  assert.deepStrictEqual(list.body.data[0].user, owner);
  const one = await request(app).get(`/bookings/${res.body.id}`).set('Authorization', auth);
  assert.deepStrictEqual(one.body.user, owner);
});

test('user CRUD: create, read, update, delete, duplicate and missing', async () => {
  const { auth } = await makeAdmin();
  const as = (req) => req.set('Authorization', auth);
  const email = `c-${unique()}@test.com`;
  const created = await as(request(app).post('/users')).send({
    email,
    name: 'Crud',
    password: 'password123',
    bio: 'hi',
  });
  assert.strictEqual(created.status, 201);
  assert.strictEqual(created.body.profile.bio, 'hi');
  const { id } = created.body;

  assert.strictEqual((await as(request(app).get(`/users/${id}`))).status, 200);
  const updated = await as(request(app).patch(`/users/${id}`)).send({ name: 'Renamed' });
  assert.strictEqual(updated.body.name, 'Renamed');
  const dup = await as(request(app).post('/users')).send({
    email,
    name: 'Dup',
    password: 'password123',
  });
  assert.strictEqual(dup.status, 409);
  assert.strictEqual((await as(request(app).delete(`/users/${id}`))).status, 204);
  assert.strictEqual((await as(request(app).get(`/users/${id}`))).status, 404);
  assert.strictEqual((await as(request(app).get('/users/not-a-uuid'))).status, 400);
  assert.strictEqual((await request(app).get('/nope')).status, 404);

  // Notifications are deleted with their user
  const { user } = await makeUser();
  await prisma.notification.create({ data: { userId: user.id, message: 'bye' } });
  assert.strictEqual((await as(request(app).delete(`/users/${user.id}`))).status, 204);
  assert.strictEqual(await prisma.notification.count({ where: { userId: user.id } }), 0);
});

test('POST /users: admin sets a hashed password, role is an enum, user:created is emitted', async () => {
  const admin = await makeAdmin();
  const { auth: userAuth } = await makeUser();
  const email = `p-${unique()}@test.com`;
  const body = { email, name: 'With password', password: 'password123' };
  const post = (who, extra = {}) => {
    const req = request(app).post('/users');
    if (who) req.set('Authorization', who);
    return req.send({ ...body, ...extra });
  };

  // Guests and regular users cannot create users
  assert.strictEqual((await post()).status, 401);
  assert.strictEqual((await post(userAuth)).status, 403);
  assert.strictEqual(await prisma.user.count({ where: { email } }), 0);

  // Missing or short password, unknown role: 400, nothing created
  assert.strictEqual((await post(admin.auth, { password: undefined })).status, 400);
  const short = await post(admin.auth, { password: '1234567' });
  assert.strictEqual(short.status, 400);
  assert.strictEqual(short.body.error, 'Validation failed');
  assert.strictEqual((await post(admin.auth, { role: 'superuser' })).status, 400);
  assert.strictEqual(await prisma.user.count({ where: { email } }), 0);

  let event;
  const listener = (e) => e.model === 'user' && e.data.email === email && (event = e);
  eventBus.on('entityChanged', listener);
  const created = await post(admin.auth);
  eventBus.off('entityChanged', listener);
  assert.strictEqual(created.status, 201);
  assert.strictEqual(created.body.password, undefined);
  assert.strictEqual(created.body.role, 'user');
  assert.strictEqual(event.action, 'created');
  assert.strictEqual(event.by, admin.user.id);
  assert.strictEqual(event.data.password, undefined);

  // Stored hashed, and the new user can log in with it
  const stored = await prisma.user.findUnique({ where: { email }, omit: { password: false } });
  assert.notStrictEqual(stored.password, 'password123');
  const login = await request(app).post('/auth/login').send({ email, password: 'password123' });
  assert.strictEqual(login.status, 200);

  const patch = (data) =>
    request(app).patch(`/users/${created.body.id}`).set('Authorization', admin.auth).send(data);
  assert.strictEqual((await patch({ role: 'superuser' })).status, 400);
  assert.strictEqual((await patch({ role: 'admin' })).body.role, 'admin');
});

const register = (overrides = {}) =>
  request(app)
    .post('/auth/register')
    .send({ email: `a-${unique()}@test.com`, name: 'Auth', password: 'password123', ...overrides });

test('POST /auth/register creates a user with tokens, ignores role, hides password', async () => {
  const res = await register({ role: 'admin' });
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.user.role, 'user');
  assert.strictEqual(res.body.user.password, undefined);
  assert.ok(res.body.accessToken && res.body.refreshToken);

  const dup = await register({ email: res.body.user.email });
  assert.strictEqual(dup.status, 409);
  assert.strictEqual((await register({ password: 'short' })).status, 400);
  assert.strictEqual((await register({ email: 'not-an-email' })).status, 400);
});

test('POST /auth/login returns tokens or 401 on bad credentials', async () => {
  const { email } = (await register()).body.user;
  const ok = await request(app).post('/auth/login').send({ email, password: 'password123' });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual(ok.body.user.password, undefined);
  assert.ok(ok.body.accessToken && ok.body.refreshToken);

  const bad = await request(app).post('/auth/login').send({ email, password: 'wrongpass1' });
  assert.strictEqual(bad.status, 401);
  assert.deepStrictEqual(bad.body, { error: 'Invalid credentials' });
  const unknown = await request(app)
    .post('/auth/login')
    .send({ email: `none-${unique()}@test.com`, password: 'password123' });
  assert.strictEqual(unknown.status, 401);
});

test('GET /auth/me requires a valid bearer token', async () => {
  const { user, accessToken } = (await register()).body;
  const me = await request(app).get('/auth/me').set('Authorization', `Bearer ${accessToken}`);
  assert.strictEqual(me.status, 200);
  assert.strictEqual(me.body.id, user.id);
  assert.strictEqual(me.body.password, undefined);

  assert.strictEqual((await request(app).get('/auth/me')).status, 401);
  const garbage = await request(app).get('/auth/me').set('Authorization', 'Bearer garbage');
  assert.strictEqual(garbage.status, 401);
  assert.deepStrictEqual(garbage.body, { error: 'Unauthorized' });
});

test('POST /auth/refresh rotates tokens and rejects reuse', async () => {
  const { refreshToken } = (await register()).body;
  const first = await request(app).post('/auth/refresh').send({ refreshToken });
  assert.strictEqual(first.status, 200);
  assert.ok(first.body.accessToken);
  assert.notStrictEqual(first.body.refreshToken, refreshToken);

  const reused = await request(app).post('/auth/refresh').send({ refreshToken });
  assert.strictEqual(reused.status, 401);
  assert.deepStrictEqual(reused.body, { error: 'Invalid refresh token' });
  const next = await request(app)
    .post('/auth/refresh')
    .send({ refreshToken: first.body.refreshToken });
  assert.strictEqual(next.status, 200);
});

test('POST /auth/logout revokes the refresh token', async () => {
  const { refreshToken } = (await register()).body;
  assert.strictEqual((await request(app).post('/auth/logout').send({ refreshToken })).status, 204);
  assert.strictEqual((await request(app).post('/auth/refresh').send({ refreshToken })).status, 401);
  const unknown = await request(app).post('/auth/logout').send({ refreshToken: 'unknown' });
  assert.strictEqual(unknown.status, 204);
});

test('PATCH /auth/password checks current password and revokes refresh tokens', async () => {
  const { user, accessToken, refreshToken } = (await register()).body;
  const auth = `Bearer ${accessToken}`;
  const wrong = await request(app)
    .patch('/auth/password')
    .set('Authorization', auth)
    .send({ currentPassword: 'wrongpass1', newPassword: 'newpassword1' });
  assert.strictEqual(wrong.status, 401);

  const ok = await request(app)
    .patch('/auth/password')
    .set('Authorization', auth)
    .send({ currentPassword: 'password123', newPassword: 'newpassword1' });
  assert.strictEqual(ok.status, 200);
  assert.deepStrictEqual(ok.body, { message: 'Password changed' });

  const login = await request(app)
    .post('/auth/login')
    .send({ email: user.email, password: 'newpassword1' });
  assert.strictEqual(login.status, 200);
  assert.strictEqual((await request(app).post('/auth/refresh').send({ refreshToken })).status, 401);
});

test('resources: public read, admin-only write', async () => {
  const { auth: userAuth } = await makeUser();
  const { auth: adminAuth } = await makeAdmin();
  const body = { name: 'Guarded room' };
  const anon = await request(app).post('/resources').send(body);
  assert.strictEqual(anon.status, 401);
  const asUser = await request(app).post('/resources').set('Authorization', userAuth).send(body);
  assert.strictEqual(asUser.status, 403);
  // Guards run before validation: an invalid body without a token is still 401
  assert.strictEqual((await request(app).post('/resources').send({})).status, 401);
  const asAdmin = await request(app).post('/resources').set('Authorization', adminAuth).send(body);
  assert.strictEqual(asAdmin.status, 201);
  assert.strictEqual((await request(app).get('/resources')).status, 200);
  assert.strictEqual((await request(app).get(`/resources/${asAdmin.body.id}`)).status, 200);
});

test('users: admin only', async () => {
  const { auth: userAuth } = await makeUser();
  const { auth: adminAuth } = await makeAdmin();
  assert.strictEqual((await request(app).get('/users')).status, 401);
  assert.strictEqual((await request(app).get('/users').set('Authorization', userAuth)).status, 403);
  assert.strictEqual(
    (await request(app).get('/users').set('Authorization', adminAuth)).status,
    200,
  );
});

test('bookings: owner-scoped for users, full access for admins', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const admin = await makeAdmin();
  const resource = await prisma.resource.create({ data: { name: 'Room 3' } });
  const book = (who, extra = {}) =>
    request(app)
      .post('/bookings')
      .set('Authorization', who.auth)
      .send({
        resourceId: resource.id,
        startTime: '2030-02-01T10:00:00.000Z',
        endTime: '2030-02-01T11:00:00.000Z',
        ...extra,
      });

  assert.strictEqual((await request(app).get('/bookings')).status, 401);

  // userId comes from the token, even if another one is sent
  const own = await book(a, { userId: b.user.id });
  assert.strictEqual(own.status, 201);
  assert.strictEqual(own.body.userId, a.user.id);
  const other = await book(b);
  const otherUrl = `/bookings/${other.body.id}`;

  // A cannot see or change B's booking: 404, not 403
  const asA = (req) => req.set('Authorization', a.auth);
  assert.strictEqual((await asA(request(app).get(otherUrl))).status, 404);
  const patch = await asA(request(app).patch(otherUrl)).send({ endTime: '2030-02-01T12:00:00Z' });
  assert.strictEqual(patch.status, 404);
  assert.strictEqual((await asA(request(app).delete(otherUrl))).status, 404);

  const list = await asA(request(app).get('/bookings'));
  assert.strictEqual(list.status, 200);
  assert.ok(list.body.data.length > 0);
  assert.ok(list.body.data.every((x) => x.userId === a.user.id));

  // A cannot reassign their own booking to B
  const moved = await asA(request(app).patch(`/bookings/${own.body.id}`)).send({
    userId: b.user.id,
  });
  assert.strictEqual(moved.status, 200);
  assert.strictEqual(moved.body.userId, a.user.id);

  // Admin sees everything and may book for another user
  const asAdmin = (req) => req.set('Authorization', admin.auth);
  assert.strictEqual((await asAdmin(request(app).get(otherUrl))).status, 200);
  const all = await asAdmin(request(app).get(`/bookings?userId=${b.user.id}`));
  assert.ok(all.body.data.some((x) => x.id === other.body.id));
  const forB = await book(admin, { userId: b.user.id });
  assert.strictEqual(forB.body.userId, b.user.id);
  assert.strictEqual((await book(admin)).body.userId, admin.user.id);
  assert.strictEqual((await asAdmin(request(app).delete(otherUrl))).status, 204);
});

test('list: pagination, search, sorting, limit clamp and filters', async () => {
  const prefix = `cat-${unique()}`;
  for (const suffix of ['a', 'b', 'c'])
    await prisma.category.create({ data: { name: `${prefix}-${suffix}` } });
  const list = (qs) => request(app).get(`/categories?q=${prefix.toUpperCase()}&${qs}`);

  const page1 = await list('limit=2&page=1');
  assert.strictEqual(page1.status, 200);
  assert.strictEqual(page1.body.data.length, 2);
  assert.deepStrictEqual(page1.body.meta, { page: 1, limit: 2, total: 3, totalPages: 2 });
  const page2 = await list('limit=2&page=2');
  assert.strictEqual(page2.body.data.length, 1);

  const desc = await list('sort=name&order=desc');
  assert.deepStrictEqual(
    desc.body.data.map((x) => x.name),
    ['c', 'b', 'a'].map((x) => `${prefix}-${x}`),
  );
  assert.strictEqual((await list('limit=1000')).body.meta.limit, 100);
  assert.strictEqual((await list('page=abc')).body.meta.page, 1);

  const badSort = await request(app).get('/categories?sort=id; drop');
  assert.strictEqual(badSort.status, 400);
  assert.deepStrictEqual(badSort.body, { error: 'Invalid query' });
  assert.strictEqual((await request(app).get('/categories?order=up')).status, 400);

  const admin = await makeAdmin();
  const users = (qs) =>
    request(app).get(`/users?q=${admin.user.email}&${qs}`).set('Authorization', admin.auth);
  assert.strictEqual((await users('role=admin')).body.meta.total, 1);
  assert.strictEqual((await users('role=user')).body.meta.total, 0);

  const category = await prisma.category.create({ data: { name: `cat-${unique()}` } });
  const inCategory = await prisma.resource.create({
    data: { name: 'Filtered', categories: { connect: [{ id: category.id }] } },
  });
  await prisma.resource.create({ data: { name: 'Filtered' } });
  const res = await request(app).get(`/resources?categoryId=${category.id}`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(
    res.body.data.map((x) => x.id),
    [inCategory.id],
  );
  assert.strictEqual((await request(app).get('/resources?categoryId=nope')).status, 400);
});

test('list filters: bookings by resource and time, scoped for non-admins', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const admin = await makeAdmin();
  const resource = await prisma.resource.create({ data: { name: 'Room 4' } });
  const other = await prisma.resource.create({ data: { name: 'Room 5' } });
  const book = (resourceId, day) =>
    prisma.booking.create({
      data: {
        userId: a.user.id,
        resourceId,
        startTime: new Date(`2031-01-0${day}T10:00:00Z`),
        endTime: new Date(`2031-01-0${day}T11:00:00Z`),
      },
    });
  const first = await book(resource.id, 1);
  const second = await book(resource.id, 2);
  await book(other.id, 1);
  const get = (who, qs) => request(app).get(`/bookings?${qs}`).set('Authorization', who.auth);
  const ids = async (who, qs) => (await get(who, qs)).body.data.map((x) => x.id);

  const r = `resourceId=${resource.id}`;
  assert.deepStrictEqual(await ids(admin, r), [first.id, second.id]);
  assert.deepStrictEqual(await ids(admin, `${r}&order=desc`), [second.id, first.id]);
  assert.deepStrictEqual(await ids(admin, `${r}&from=2031-01-02T00:00:00Z`), [second.id]);
  assert.deepStrictEqual(await ids(a, `${r}&to=2031-01-01T12:00:00Z`), [first.id]);

  // The userId filter cannot widen a non-admin's scope
  assert.deepStrictEqual(await ids(b, `userId=${a.user.id}`), []);

  const bad = await get(admin, 'resourceId=not-a-uuid');
  assert.strictEqual(bad.status, 400);
  assert.deepStrictEqual(bad.body, { error: 'Invalid query' });
  assert.strictEqual((await get(admin, 'from=garbage')).status, 400);
});

test('booking attachments: upload, download, replace, delete, guards', async () => {
  const owner = await makeUser();
  const stranger = await makeUser();
  const resource = await prisma.resource.create({ data: { name: 'Room 6' } });
  const booking = await request(app)
    .post('/bookings')
    .set('Authorization', owner.auth)
    .send({
      resourceId: resource.id,
      startTime: '2032-01-01T10:00:00.000Z',
      endTime: '2032-01-01T11:00:00.000Z',
      attachments: [{ id: 'x', filename: '../../.env' }],
    });
  assert.strictEqual(booking.status, 201);
  // Client-supplied attachment metadata is ignored
  assert.strictEqual(booking.body.attachments, null);

  const url = `/bookings/${booking.body.id}/attachments`;
  const as = (who, req) => req.set('Authorization', who.auth);
  const png = (name = 'a.png') => ({ filename: name, contentType: 'image/png' });

  const uploaded = await as(owner, request(app).post(url))
    .attach('files', Buffer.from('first'), png('a.PNG'))
    .attach('files', Buffer.from('%PDF-1'), { filename: 'b.pdf', contentType: 'application/pdf' });
  assert.strictEqual(uploaded.status, 201);
  assert.strictEqual(uploaded.body.length, 2);
  const [first] = uploaded.body;
  assert.strictEqual(first.originalName, 'a.PNG');
  assert.match(first.filename, /^[0-9a-f-]{36}\.png$/);
  const fileUrl = `${url}/${first.id}`;

  const download = await as(owner, request(app).get(fileUrl)).buffer();
  assert.strictEqual(download.status, 200);
  assert.strictEqual(download.body.toString(), 'first');

  const replaced = await as(owner, request(app).patch(fileUrl)).attach(
    'file',
    Buffer.from('second'),
    png(),
  );
  assert.strictEqual(replaced.status, 200);
  assert.strictEqual(replaced.body.id, first.id);
  assert.ok(!fs.existsSync(path.join(process.env.UPLOAD_DIR, first.filename)));
  const again = await as(owner, request(app).get(fileUrl)).buffer();
  assert.strictEqual(again.body.toString(), 'second');

  // Errors: wrong type, too large, no files, foreign booking, no token, bad fileId
  const text = await as(owner, request(app).post(url)).attach('files', Buffer.from('hi'), {
    filename: 'a.txt',
    contentType: 'text/plain',
  });
  assert.strictEqual(text.status, 400);
  assert.deepStrictEqual(text.body, { error: 'Unsupported file type' });
  const big = await as(owner, request(app).post(url)).attach('files', Buffer.alloc(2048), png());
  assert.strictEqual(big.status, 413);
  assert.deepStrictEqual(big.body, { error: 'File too large' });
  assert.strictEqual((await as(owner, request(app).post(url))).status, 400);
  const foreign = await as(stranger, request(app).post(url)).attach(
    'files',
    Buffer.from('x'),
    png(),
  );
  assert.strictEqual(foreign.status, 404);
  assert.strictEqual((await as(stranger, request(app).get(fileUrl))).status, 404);
  assert.strictEqual((await request(app).get(fileUrl)).status, 401);
  assert.strictEqual((await as(owner, request(app).get(`${url}/nope`))).status, 400);

  assert.strictEqual((await as(owner, request(app).delete(fileUrl))).status, 204);
  assert.strictEqual((await as(owner, request(app).get(fileUrl))).status, 404);
  const left = await prisma.booking.findUnique({ where: { id: booking.body.id } });
  assert.strictEqual(left.attachments.length, 1);
});

test('security headers: helmet and CORS for the allowed origin', async () => {
  const origin = process.env.CORS_ORIGIN;
  const res = await request(app).get('/resources').set('Origin', origin);
  assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
  assert.ok(res.headers['content-security-policy']);
  assert.strictEqual(res.headers['access-control-allow-origin'], origin);
});

test('rate limit: headers on auth routes, 429 with error body over the limit', async () => {
  const login = await request(app).post('/auth/login').send({});
  assert.ok(login.headers['ratelimit-policy']);
  assert.ok(login.headers['ratelimit']);

  const mini = express();
  mini.use(limiter(1));
  mini.get('/', (req, res) => res.json({ ok: true }));
  assert.strictEqual((await request(mini).get('/')).status, 200);
  const limited = await request(mini).get('/');
  assert.strictEqual(limited.status, 429);
  assert.deepStrictEqual(limited.body, { error: 'Too many requests' });
});

test('action log: write requests are logged, GET /logs is admin only', async () => {
  const { user, auth } = await makeUser();
  const admin = await makeAdmin();
  const resource = await prisma.resource.create({ data: { name: 'Room 7' } });
  const booking = await request(app).post('/bookings?x=1').set('Authorization', auth).send({
    resourceId: resource.id,
    startTime: '2033-01-01T10:00:00.000Z',
    endTime: '2033-01-01T11:00:00.000Z',
  });
  assert.strictEqual(booking.status, 201);

  const logs = (who, qs) => request(app).get(`/logs?${qs}`).set('Authorization', who.auth);
  // The log is written after the response, so poll briefly
  let entry;
  for (let i = 0; i < 20 && !entry; i++) {
    const res = await logs(admin, `userId=${user.id}&order=desc`);
    assert.strictEqual(res.status, 200);
    entry = res.body.data.find((x) => x.method === 'POST' && x.path === '/bookings');
    if (!entry) await new Promise((r) => setTimeout(r, 50));
  }
  assert.ok(entry);
  assert.strictEqual(entry.status, 201);
  assert.deepStrictEqual(Object.keys(entry).sort(), [
    'createdAt',
    'id',
    'method',
    'path',
    'status',
    'userId',
  ]);

  assert.strictEqual((await logs({ auth }, '')).status, 403);
  assert.strictEqual((await request(app).get('/logs')).status, 401);
  const bad = await logs(admin, 'userId=nope');
  assert.strictEqual(bad.status, 400);
  assert.deepStrictEqual(bad.body, { error: 'Invalid query' });
});

// Sends forgot-password and returns the response plus the token emitted for that email (if any)
const forgot = async (email) => {
  let token;
  const listener = (e) => e.email === email && (token = e.token);
  eventBus.on('passwordResetRequested', listener);
  const res = await request(app).post('/auth/forgot-password').send({ email });
  eventBus.off('passwordResetRequested', listener);
  return { res, token };
};

test('POST /auth/forgot-password answers 202 for any email, emits only for known users', async () => {
  const message = { message: 'If the email exists, a reset link has been sent' };
  const unknown = await forgot(`nobody-${unique()}@test.com`);
  assert.strictEqual(unknown.res.status, 202);
  assert.deepStrictEqual(unknown.res.body, message);
  assert.strictEqual(unknown.token, undefined);

  const email = (await register()).body.user.email;
  const known = await forgot(email);
  assert.strictEqual(known.res.status, 202);
  assert.deepStrictEqual(known.res.body, message);
  assert.ok(known.token);

  assert.strictEqual((await forgot('not-an-email')).res.status, 400);
});

test('POST /auth/reset-password sets a new password once and revokes refresh tokens', async () => {
  const { user, refreshToken } = (await register()).body;
  const first = (await forgot(user.email)).token;
  const { token } = await forgot(user.email);
  const reset = (t, password = 'newpassword1') =>
    request(app).post('/auth/reset-password').send({ token: t, password });
  const invalid = { error: 'Invalid or expired token' };

  // A newer request invalidates the previous token
  const old = await reset(first);
  assert.strictEqual(old.status, 400);
  assert.deepStrictEqual(old.body, invalid);
  assert.strictEqual((await reset(token, 'short')).status, 400);

  const ok = await reset(token);
  assert.strictEqual(ok.status, 200);
  assert.deepStrictEqual(ok.body, { message: 'Password has been reset' });

  const login = (password) =>
    request(app).post('/auth/login').send({ email: user.email, password });
  assert.strictEqual((await login('newpassword1')).status, 200);
  assert.strictEqual((await login('password123')).status, 401);
  assert.strictEqual((await request(app).post('/auth/refresh').send({ refreshToken })).status, 401);

  assert.deepStrictEqual((await reset(token)).body, invalid);
  assert.strictEqual((await reset('garbage')).status, 400);
  // A refresh token is not accepted as a reset token
  const other = (await register()).body.refreshToken;
  assert.strictEqual((await reset(other)).status, 400);
});

test('GET /docs.json documents the generated crud routes, guards and list parameters', async () => {
  const res = await request(app).get('/docs.json');
  assert.strictEqual(res.status, 200);
  const { paths } = res.body;
  assert.ok(paths['/users'].post.requestBody);
  assert.ok(paths['/bookings/{id}'].patch);
  assert.strictEqual(
    paths['/bookings'].post.requestBody.content['application/json'].schema.properties.startTime
      .format,
    'date-time',
  );
  assert.ok(paths['/resources'].post.security);
  assert.ok(paths['/resources'].post.responses[403]);
  assert.strictEqual(paths['/resources'].get.security, undefined);
  assert.ok(paths['/users/{id}'].get.security);

  const names = (path) => paths[path].get.parameters.map((p) => p.name);
  assert.deepStrictEqual(names('/bookings'), [
    'page',
    'limit',
    'sort',
    'order',
    'resourceId',
    'userId',
    'from',
    'to',
  ]);
  assert.ok(names('/categories').includes('q'));
  assert.deepStrictEqual(paths['/users'].get.parameters[2].schema.enum, [
    'createdAt',
    'name',
    'email',
  ]);
  assert.ok(paths['/users'].get.responses[400]);
});

test('Swagger UI is served; hand-written routes are documented', async () => {
  assert.strictEqual((await request(app).get('/docs/')).status, 200);
  const ui = await request(app).get('/api-docs/');
  assert.strictEqual(ui.status, 200);
  assert.match(ui.text, /swagger-ui/);

  const { components, paths } = (await request(app).get('/docs.json')).body;
  assert.ok(components.securitySchemes.bearerAuth);
  assert.ok(paths['/auth/register'].post.requestBody);
  assert.ok(paths['/auth/me'].get.security);
  assert.ok(paths['/auth/forgot-password'].post.responses[202]);
  assert.ok(paths['/auth/forgot-password'].post.responses[429]);
  assert.ok(paths['/auth/reset-password'].post.requestBody);
  const upload = paths['/bookings/{id}/attachments'].post;
  assert.ok(upload.security && upload.responses[413]);
  assert.ok(upload.requestBody.content['multipart/form-data']);
  assert.ok(paths['/bookings/{id}/attachments/{fileId}'].delete);
  assert.ok(paths['/logs'].get.security && paths['/logs'].get.responses[403]);
  const batch = paths['/notifications'].post;
  assert.ok(batch.responses[202] && !batch.responses[201] && batch.security);
});

test('GET /docs.json has examples and the shared Error schema on every operation', async () => {
  const { components, paths } = (await request(app).get('/docs.json')).body;
  assert.ok(components.schemas.Error.properties.error);
  for (const [path, ops] of Object.entries(paths))
    for (const [method, op] of Object.entries(ops)) {
      if (!op.responses) continue; // path-level parameters
      const where = `${method} ${path}`;
      const body = op.requestBody?.content['application/json'];
      if (body) assert.ok(body.schema.example, `request example: ${where}`);
      for (const [code, res] of Object.entries(op.responses)) {
        const json = res.content?.['application/json'];
        if (code >= 400) {
          assert.strictEqual(json.schema.$ref, '#/components/schemas/Error', `${code} ${where}`);
          assert.ok(json.example || json.examples, `${code} example: ${where}`);
        } else if (json) assert.ok(json.example, `${code} example: ${where}`);
      }
    }
});

// Two notifications for `user` and one for someone else
const makeNotifications = async (user) => {
  const other = await makeUser();
  const [mine, , foreign] = await prisma.notification.createManyAndReturn({
    data: [
      { userId: user.id, message: 'first', type: 'booking' },
      { userId: user.id, message: 'second', priority: 'high' },
      { userId: other.user.id, message: 'not yours' },
    ],
  });
  return { mine, foreign };
};

test('own notifications: list with filters, mark read, delete; foreign is 404', async () => {
  const { user, auth } = await makeUser();
  const { mine, foreign } = await makeNotifications(user);
  const as = (req) => req.set('Authorization', auth);
  const list = async (qs = '') =>
    (await as(request(app).get(`/notifications${qs}`))).body.data.map((n) => n.message);

  assert.deepStrictEqual((await list()).sort(), ['first', 'second']);
  assert.deepStrictEqual(await list('?priority=high'), ['second']);
  assert.strictEqual((await as(request(app).get('/notifications?type=spam'))).status, 400);
  assert.strictEqual((await request(app).get('/notifications')).status, 401);

  const patch = (id, body) => as(request(app).patch(`/notifications/${id}`)).send(body);
  const read = await patch(mine.id, { read: true });
  assert.strictEqual(read.status, 200);
  assert.strictEqual(read.body.read, true);
  assert.strictEqual((await patch(mine.id, { read: 'yes' })).status, 400);
  assert.strictEqual((await patch(foreign.id, { read: true })).status, 404);
  assert.deepStrictEqual(await list('?read=false'), ['second']);

  const del = (id) => as(request(app).delete(`/notifications/${id}`));
  assert.strictEqual((await del(mine.id)).status, 204);
  assert.strictEqual((await del(mine.id)).status, 404);
  assert.strictEqual((await del(foreign.id)).status, 404);
});

test('POST /notifications: admin-only validated batch send, job, 503 on queue timeout', async (t) => {
  const { auth: userAuth } = await makeUser();
  const { auth } = await makeAdmin();
  const a = await makeUser();
  const b = await makeUser();
  const post = (who, body) =>
    request(app).post('/notifications').set('Authorization', who).send(body);
  const body = { message: 'Hello', type: 'system', priority: 'low', userIds: [a.user.id] };

  const forbidden = await post(userAuth, body);
  assert.strictEqual(forbidden.status, 403);
  assert.deepStrictEqual(forbidden.body, { error: 'Forbidden' });
  assert.strictEqual((await post(auth, { message: 'Hello' })).status, 400);
  assert.strictEqual((await post(auth, { ...body, role: 'user' })).status, 400);
  assert.strictEqual((await post(auth, { ...body, priority: 'urgent' })).status, 400);
  const res = await post(auth, body);
  assert.strictEqual(res.status, 202);
  assert.strictEqual(res.body.message, 'Queued');
  assert.ok(res.body.jobId);

  // The job: existing given users only; a role without users sends nothing
  const missing = '00000000-0000-4000-8000-000000000000';
  const message = `Batch ${unique()}`;
  const job = { message, type: 'system', priority: 'low' };
  const sent = await handlers.batchNotify({ ...job, userIds: [a.user.id, b.user.id, missing] });
  assert.deepStrictEqual(sent, { sent: 2 });
  const rows = await prisma.notification.findMany({ where: { message } });
  assert.strictEqual(rows.length, 2);
  assert.ok(rows.every((n) => n.type === 'system' && n.priority === 'low'));
  assert.deepStrictEqual(await handlers.batchNotify({ ...job, role: `none-${unique()}` }), {
    sent: 0,
  });

  // A queue that does not answer gives 503 instead of a hung request
  t.mock.method(queue, 'add', () => new Promise(() => {}));
  const timedOut = await post(auth, body);
  assert.strictEqual(timedOut.status, 503);
  assert.deepStrictEqual(timedOut.body, { error: 'Service unavailable' });
});

test('resource list cache: hit, invalidation, key from known params, scoped lists uncached', async () => {
  const { auth } = await makeAdmin();
  const name = `cached-${unique()}`;
  const category = await request(app)
    .post('/categories')
    .set('Authorization', auth)
    .send({ name: `${name}-cat` });
  await request(app)
    .post('/resources')
    .set('Authorization', auth)
    .send({ name, categories: { connect: [{ id: category.body.id }] } });
  const list = () => request(app).get(`/resources?q=${name}`);

  const miss = await list();
  assert.strictEqual(miss.headers['x-cache'], 'MISS');
  const hit = await list();
  assert.strictEqual(hit.headers['x-cache'], 'HIT');
  assert.deepStrictEqual(hit.body, miss.body);

  // A new resource invalidates cached lists
  await request(app)
    .post('/resources')
    .set('Authorization', auth)
    .send({ name: `${name}-2` });
  const afterCreate = await list();
  assert.strictEqual(afterCreate.headers['x-cache'], 'MISS');
  assert.strictEqual(afterCreate.body.meta.total, 2);

  // A category rename invalidates resource lists too (they embed categories)
  await list();
  await request(app)
    .patch(`/categories/${category.body.id}`)
    .set('Authorization', auth)
    .send({ name: `${name}-renamed` });
  const afterRename = await list();
  assert.strictEqual(afterRename.headers['x-cache'], 'MISS');
  const resource = afterRename.body.data.find((r) => r.name === name);
  assert.strictEqual(resource.categories[0].name, `${name}-renamed`);

  // Only parsed parameters form the key: unknown ones still hit; q is length-limited
  const extra = await request(app).get(`/resources?q=${name}&x=${unique()}`);
  assert.strictEqual(extra.headers['x-cache'], 'HIT');
  assert.strictEqual((await request(app).get(`/resources?q=${'a'.repeat(101)}`)).status, 400);

  // Lists of user-scoped models are never cached
  const bookings = await request(app).get('/bookings').set('Authorization', auth);
  assert.strictEqual(bookings.status, 200);
  assert.strictEqual(bookings.headers['x-cache'], undefined);
});

test('PATCH /resources categories: set replaces them, cached lists follow, bad ids are 400', async () => {
  const { auth } = await makeAdmin();
  const as = (req) => req.set('Authorization', auth);
  const name = `set-${unique()}`;
  const [a, b] = await Promise.all(
    ['a', 'b'].map((x) => prisma.category.create({ data: { name: `${name}-${x}` } })),
  );
  const created = await as(request(app).post('/resources')).send({
    name,
    categories: { connect: [{ id: a.id }, { id: b.id }] },
  });
  const url = `/resources/${created.body.id}`;
  const patch = (categories) => as(request(app).patch(url)).send({ categories });
  const listed = async () => (await request(app).get(`/resources?q=${name}`)).body.data[0];
  const ids = (r) => r.categories.map((c) => c.id).sort();
  assert.deepStrictEqual(ids(await listed()), [a.id, b.id].sort());

  const one = await patch({ set: [{ id: b.id }] });
  assert.strictEqual(one.status, 200);
  assert.deepStrictEqual(ids(one.body), [b.id]);
  assert.deepStrictEqual(ids(await listed()), [b.id]);

  // set: [] removes all categories; the cached list must not keep the old ones
  const none = await patch({ set: [] });
  assert.strictEqual(none.status, 200);
  assert.deepStrictEqual(none.body.categories, []);
  assert.deepStrictEqual((await listed()).categories, []);

  // Unknown category: Prisma's P2025 maps to 404 Not found, nothing changes
  const unknown = await patch({ set: [{ id: '00000000-0000-4000-8000-000000000000' }] });
  assert.strictEqual(unknown.status, 404);
  assert.deepStrictEqual(unknown.body, { error: 'Not found' });
  const bad = await patch({ set: [{ id: 'not-a-uuid' }] });
  assert.strictEqual(bad.status, 400);
  assert.strictEqual(bad.body.error, 'Validation failed');
  assert.strictEqual((await patch({})).status, 400);
  assert.deepStrictEqual((await listed()).categories, []);
});

test('resource description: 5000 characters accepted, 5001 rejected on create and update', async () => {
  const { auth } = await makeAdmin();
  const as = (req) => req.set('Authorization', auth);
  const max = 'a'.repeat(5000);
  const created = await as(request(app).post('/resources')).send({
    name: `Long ${unique()}`,
    description: max,
  });
  assert.strictEqual(created.status, 201);
  assert.strictEqual(created.body.description, max);

  const tooLong = `${max}a`;
  const post = await as(request(app).post('/resources')).send({
    name: `Long ${unique()}`,
    description: tooLong,
  });
  assert.strictEqual(post.status, 400);
  assert.strictEqual(post.body.error, 'Validation failed');
  const patch = await as(request(app).patch(`/resources/${created.body.id}`)).send({
    description: tooLong,
  });
  assert.strictEqual(patch.status, 400);
  assert.strictEqual(patch.body.error, 'Validation failed');
  const stored = await prisma.resource.findUnique({ where: { id: created.body.id } });
  assert.strictEqual(stored.description, max);
});

test('resource list falls back to the DB when redis fails', async (t) => {
  t.mock.method(redis, 'get', () => Promise.reject(new Error('redis down')));
  t.mock.method(console, 'error', () => {});
  const res = await request(app).get(`/resources?q=fallback-${unique()}`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body.data, []);
});

test('GET /health reports db and redis, 503 when one is down', async (t) => {
  const res = await request(app).get('/health');
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body, { status: 'ok', db: 'ok', redis: 'ok' });

  t.mock.method(redis, 'ping', () => Promise.reject(new Error('redis down')));
  const down = await request(app).get('/health');
  assert.strictEqual(down.status, 503);
  assert.strictEqual(down.body.redis, 'down');
  assert.strictEqual(down.body.db, 'ok');
  assert.ok(down.body.error);
});

test('GET /metrics: request, queue and default metrics; token and production lock', async () => {
  await request(app).get('/resources');
  await request(app).get(`/resources/${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}`);
  const res = await request(app).get('/metrics');
  assert.strictEqual(res.status, 200);
  assert.match(res.headers['content-type'], /text\/plain/);
  assert.match(res.text, /http_requests_total\{method="GET",route="\/resources",status="200"\}/);
  // Route patterns, never raw ids, as labels
  assert.match(res.text, /route="\/resources\/:id",status="404"/);
  assert.match(res.text, /http_request_duration_seconds_bucket/);
  assert.match(res.text, /queue_jobs\{state="waiting"\}/);
  assert.match(res.text, /process_cpu_user_seconds_total/);

  // METRICS_TOKEN locks it; in production it is locked even without a token
  process.env.METRICS_TOKEN = 'metrics-secret';
  const env = process.env.NODE_ENV;
  try {
    assert.strictEqual((await request(app).get('/metrics')).status, 401);
    const ok = await request(app).get('/metrics').set('Authorization', 'Bearer metrics-secret');
    assert.strictEqual(ok.status, 200);
    delete process.env.METRICS_TOKEN;
    process.env.NODE_ENV = 'production';
    assert.strictEqual((await request(app).get('/metrics')).status, 401);
  } finally {
    delete process.env.METRICS_TOKEN;
    process.env.NODE_ENV = env;
  }
});
