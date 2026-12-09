require('dotenv/config');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('../generated/prisma');

// Pool size per server instance; keep instances x DB_POOL_MAX under the DB's connection limit
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.DB_POOL_MAX) || 10,
});

const logQueries = process.env.LOG_QUERIES === 'true';
const prisma = new PrismaClient({
  adapter,
  omit: { user: { password: true } },
  ...(logQueries && { log: [{ emit: 'event', level: 'query' }] }),
});

// Finds slow queries: logs SQL that took at least SLOW_QUERY_MS (0 = every query)
if (logQueries) {
  const slowMs = Number(process.env.SLOW_QUERY_MS) || 0;
  prisma.$on(
    'query',
    (e) => e.duration >= slowMs && console.log(`[${e.duration.toFixed(1)} ms] ${e.query}`),
  );
}

module.exports = prisma;
