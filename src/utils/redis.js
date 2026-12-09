require('dotenv/config');
const Redis = require('ioredis');

// commandTimeout also covers commands queued while Redis is unreachable, so cache calls fail fast
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  commandTimeout: 2000,
});
// One line per failed (re)connect instead of ioredis' "Unhandled error event" stack traces
redis.on('error', (err) => console.error('Redis error:', err.message));

module.exports = redis;
