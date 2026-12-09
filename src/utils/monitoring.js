const crypto = require('node:crypto');
const { Router } = require('express');
const client = require('prom-client');
const prisma = require('./prisma');
const redis = require('./redis');
const { queue } = require('./queue');
const withTimeout = require('./timeout');

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const labelNames = ['method', 'route', 'status'];
const requests = new client.Counter({
  name: 'http_requests_total',
  help: 'HTTP requests',
  labelNames,
  registers: [register],
});
const duration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration',
  labelNames,
  registers: [register],
});
const wsConnections = new client.Gauge({
  name: 'ws_connections',
  help: 'Open WebSocket connections on this instance',
  registers: [register],
});
const jobStates = ['waiting', 'active', 'completed', 'failed', 'delayed'];
new client.Gauge({
  name: 'queue_jobs',
  help: 'Background jobs by state',
  labelNames: ['state'],
  registers: [register],
  async collect() {
    // Skipped while Redis is down, so /metrics still answers
    const counts = await withTimeout(queue.getJobCounts(...jobStates)).catch(() => null);
    if (counts) jobStates.forEach((state) => this.set({ state }, counts[state]));
  },
});

// Counts and times every request; one JSON log line per request unless LOG_REQUESTS=false
const requestMetrics = (req, res, next) => {
  const end = duration.startTimer();
  res.on('finish', () => {
    // Route pattern (/bookings/:id), never the raw URL, to keep label cardinality low
    const route = req.route ? (req.baseUrl + req.route.path).replace(/(.)\/$/, '$1') : 'unmatched';
    const labels = { method: req.method, route, status: res.statusCode };
    requests.inc(labels);
    const durationMs = Math.round(end(labels) * 1000);
    if (process.env.LOG_REQUESTS !== 'false')
      console.log(
        JSON.stringify({
          time: new Date().toISOString(),
          method: req.method,
          path: req.originalUrl.split('?')[0],
          status: res.statusCode,
          durationMs,
          userId: req.user?.id ?? null,
        }),
      );
  });
  next();
};

// A hung dependency fails the check instead of hanging it
const check = (promise) =>
  withTimeout(promise).then(
    () => 'ok',
    () => 'down',
  );

const sameSecret = (a, b) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const router = Router();

router.get('/health', async (req, res) => {
  const [db, cache] = await Promise.all([check(prisma.$queryRaw`SELECT 1`), check(redis.ping())]);
  if (db === 'ok' && cache === 'ok') return res.json({ status: 'ok', db, redis: cache });
  res.status(503).json({ status: 'error', error: 'Service unavailable', db, redis: cache });
});

// Open locally; with METRICS_TOKEN set (required in production) scrapers send it as a Bearer token
router.get('/metrics', async (req, res, next) => {
  const token = process.env.METRICS_TOKEN;
  const locked = token || process.env.NODE_ENV === 'production';
  if (locked && !(token && sameSecret(req.headers.authorization ?? '', `Bearer ${token}`)))
    return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.type(register.contentType).send(await register.metrics());
  } catch (err) {
    next(err);
  }
});

module.exports = { requestMetrics, router, wsConnections };
