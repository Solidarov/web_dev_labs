// Shared by every test file; require it first so the env is set before any src module loads
require('dotenv/config');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6380';
process.env.JWT_SECRET ??= 'test-secret';
process.env.LOG_REQUESTS = 'false';
// High limits so the suite never hits 429; the limiter itself is tested on a mini app
process.env.RATE_LIMIT = '10000';
process.env.AUTH_RATE_LIMIT = '10000';
process.env.CORS_ORIGIN ??= 'http://localhost:5173';
// Never send real email: an empty SMTP_HOST makes the mailer use nodemailer's jsonTransport
process.env.SMTP_HOST = '';

const { after } = require('node:test');
const prisma = require('../src/utils/prisma');
const redis = require('../src/utils/redis');
const { closeQueue } = require('../src/utils/queue');
const { signAccessToken } = require('../src/utils/auth');

// Files register their own cleanup here; it runs before the shared connections close
const cleanups = [];
after(async () => {
  for (const cleanup of cleanups) await cleanup();
  await closeQueue();
  await Promise.all([prisma.$disconnect(), redis.quit()]);
});

const unique = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Creates a user directly in the DB and returns it with a ready Authorization header
const makeUser = async (role = 'user') => {
  const user = await prisma.user.create({
    data: { email: `${role}-${unique()}@test.com`, name: role, role },
  });
  return { user, auth: `Bearer ${signAccessToken(user)}` };
};

module.exports = { prisma, unique, makeUser, onCleanup: (fn) => cleanups.push(fn) };
