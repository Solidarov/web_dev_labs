const redis = require('./redis');

const ttl = Number(process.env.CACHE_TTL) || 60;
// One version for all cached lists: resource lists embed categories, so any change invalidates both
const VERSION_KEY = 'cache:version';

// Cache errors never break a request: they are logged and treated as a miss
const logError = (err) => console.error('Cache error:', err.message);

const normalize = (query) =>
  new URLSearchParams(Object.entries(query).sort(([a], [b]) => a.localeCompare(b))).toString();

const getList = async (model, query) => {
  try {
    const version = (await redis.get(VERSION_KEY)) ?? 0;
    const key = `cache:list:${model}:v${version}:${normalize(query)}`;
    return { key, hit: await redis.get(key) };
  } catch (err) {
    logError(err);
    return {};
  }
};

const setList = (key, body) =>
  key && redis.set(key, JSON.stringify(body), 'EX', ttl).catch(logError);

// Old keys are never read again after the version changes and expire by TTL
const invalidate = () => redis.incr(VERSION_KEY).catch(logError);

module.exports = { getList, setList, invalidate };
