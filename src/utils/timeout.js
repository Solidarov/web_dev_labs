// A hung dependency (e.g. Redis down) must fail fast instead of hanging the request.
// The TIMEOUT code is mapped to 503 by errorHandler.
module.exports = (promise, ms = 2000) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(reject, ms, Object.assign(new Error('Timed out'), { code: 'TIMEOUT' })).unref(),
    ),
  ]);
