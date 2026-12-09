const { createServer } = require('node:http');
const app = require('./app');
const prisma = require('./utils/prisma');
const { initSocket } = require('./socket');
const { startWorker, closeQueue } = require('./utils/queue');

const port = process.env.PORT || process.env.SERVER_PORT || 3000;

// A missing or example JWT secret would let anyone forge admin tokens
if (
  process.env.NODE_ENV === 'production' &&
  [undefined, '', 'change-me'].includes(process.env.JWT_SECRET)
) {
  console.error('JWT_SECRET must be set to a strong secret in production');
  process.exit(1);
}

prisma.$queryRaw`SELECT 1`
  .then(() => {
    console.log('Database connected');
    const httpServer = createServer(app);
    // Controllers reach sockets via req.app.get('io')
    const io = initSocket(httpServer);
    app.set('io', io);
    httpServer.listen(port, () => console.log(`Listening on http://localhost:${port}`));
    // Hosting platforms send SIGTERM on redeploy: finish running jobs, then close connections
    process.once('SIGTERM', async () => {
      await closeQueue();
      io.close();
      await prisma.$disconnect();
      process.exit(0);
    });
    return startWorker();
  })
  .catch((err) => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
