const { Queue, Worker } = require('bullmq');
const redis = require('./redis');
const prisma = require('./prisma');
const withTimeout = require('./timeout');

// BullMQ needs maxRetriesPerRequest: null and no commandTimeout for the worker's blocking commands
const connection = redis.duplicate({ maxRetriesPerRequest: null, commandTimeout: undefined });
const queue = new Queue('jobs', {
  connection,
  defaultJobOptions: { removeOnComplete: true, removeOnFail: 100 },
});

// Job name -> handler; modules that own a job register it here (e.g. mailer: resetEmail)
const handlers = {
  cleanupEvents: async () => {
    const hours = Number(process.env.EVENT_RETENTION_HOURS) || 24;
    const { count } = await prisma.event.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - hours * 3600000) } },
    });
    return { deleted: count };
  },
};

// That connection waits for Redis forever, so callers get a bounded wait instead
const enqueue = (name, data, opts) => withTimeout(queue.add(name, data, opts));

let worker;

// Runs in the server process; also schedules the hourly event cleanup
const startWorker = async () => {
  worker = new Worker(
    'jobs',
    async (job) => {
      if (!handlers[job.name]) throw new Error(`Unknown job: ${job.name}`);
      return handlers[job.name](job.data);
    },
    { connection },
  );
  worker.on('failed', (job, err) => console.error(`Job ${job?.name} failed:`, err.message));
  worker.on('error', console.error);
  await queue.upsertJobScheduler('cleanupEvents', { every: 3600000 }, { name: 'cleanupEvents' });
  return worker;
};

const closeQueue = async () => {
  await worker?.close();
  await queue.close();
  await connection.quit();
};

module.exports = { queue, handlers, enqueue, startWorker, closeQueue };
