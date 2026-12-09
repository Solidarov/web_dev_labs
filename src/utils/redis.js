require('dotenv/config');
const Redis = require('ioredis');

// commandTimeout also covers commands queued while Redis is unreachable, so cache calls fail fast
module.exports = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  commandTimeout: 2000,
});
