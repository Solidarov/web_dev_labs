require('dotenv/config');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('../generated/prisma');

// Pool size per server instance; keep instances x DB_POOL_MAX under the DB's connection limit
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.DB_POOL_MAX) || 10,
});

// Finds slow queries: with SLOW_QUERY_MS set, logs SQL that took at least that long (0 = every query)
const slowMs = process.env.SLOW_QUERY_MS;
const prisma = new PrismaClient({
  adapter,
  omit: { user: { password: true } },
  ...(slowMs && { log: [{ emit: 'event', level: 'query' }] }),
});
if (slowMs)
  prisma.$on(
    'query',
    (e) => e.duration >= Number(slowMs) && console.log(`[${e.duration.toFixed(1)} ms] ${e.query}`),
  );

module.exports = prisma;
