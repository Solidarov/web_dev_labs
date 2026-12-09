require('dotenv/config');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6380';
process.env.JWT_SECRET ??= 'test-secret';
process.env.LOG_REQUESTS = 'false';
process.env.RATE_LIMIT = '10000';
process.env.AUTH_RATE_LIMIT = '10000';
// Never send real email: an empty SMTP_HOST makes the mailer use nodemailer's jsonTransport
process.env.SMTP_HOST = '';
process.env.EVENT_RETENTION_HOURS = '24';

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/utils/prisma');
const redis = require('../src/utils/redis');
const { enqueue, startWorker, closeQueue } = require('../src/utils/queue');
const { signAccessToken } = require('../src/utils/auth');

let worker;
before(async () => (worker = await startWorker()));
after(async () => {
  await closeQueue();
  await Promise.all([prisma.$disconnect(), redis.quit()]);
});

const unique = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Resolves with the first completed job that matches
const completed = (match) =>
  new Promise((resolve) => {
    const handler = (job, result) => {
      if (!match(job)) return;
      worker.off('completed', handler);
      resolve({ job, result });
    };
    worker.on('completed', handler);
  });

test('forgot-password sends the reset email through the queue', async () => {
  const user = await prisma.user.create({
    data: { email: `q-${unique()}@test.com`, name: 'Queue' },
  });
  const done = completed((job) => job.name === 'resetEmail' && job.data.email === user.email);
  const res = await request(app).post('/auth/forgot-password').send({ email: user.email });
  assert.strictEqual(res.status, 202);
  const { job, result } = await done;
  const mail = JSON.parse(result.message);
  assert.deepStrictEqual(
    mail.to.map((t) => t.address),
    [user.email],
  );
  assert.match(mail.text, new RegExp(job.data.token));
});

test('cleanupEvents deletes events older than the retention and keeps recent ones', async () => {
  const name = `test:${unique()}`;
  const old = new Date(Date.now() - 25 * 3600000);
  await prisma.event.createMany({
    data: [
      { rooms: ['all'], name, payload: {}, createdAt: old },
      { rooms: ['all'], name, payload: {} },
    ],
  });
  const done = completed((job) => job.name === 'cleanupEvents');
  await enqueue('cleanupEvents');
  const { result } = await done;
  assert.ok(result.deleted >= 1);
  const left = await prisma.event.findMany({ where: { name } });
  assert.strictEqual(left.length, 1);
  assert.ok(left[0].createdAt > old);
});

test('admin batch send to a role is processed by the worker', async () => {
  const role = `role-${unique()}`;
  const users = await prisma.user.createManyAndReturn({
    data: [1, 2].map((i) => ({ email: `q${i}-${unique()}@test.com`, name: 'Batch', role })),
  });
  const admin = await prisma.user.create({
    data: { email: `qa-${unique()}@test.com`, name: 'Admin', role: 'admin' },
  });
  const done = completed((job) => job.name === 'batchNotify' && job.data.role === role);
  const res = await request(app)
    .post('/notifications')
    .set('Authorization', `Bearer ${signAccessToken(admin)}`)
    .send({ message: 'Maintenance tonight', priority: 'high', role });
  assert.strictEqual(res.status, 202);
  const { job, result } = await done;
  assert.strictEqual(String(job.id), String(res.body.jobId));
  assert.deepStrictEqual(result, { sent: 2 });
  const rows = await prisma.notification.findMany({
    where: { userId: { in: users.map((u) => u.id) } },
  });
  assert.strictEqual(rows.length, 2);
  assert.ok(rows.every((n) => n.priority === 'high' && n.type === 'system'));
});
