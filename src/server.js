const { createServer } = require('node:http');
const app = require('./app');
const prisma = require('./utils/prisma');
const { initSocket } = require('./socket');

const port = process.env.PORT || process.env.SERVER_PORT || 3000;

prisma.$queryRaw`SELECT 1`
  .then(() => {
    console.log('Database connected');
    const httpServer = createServer(app);
    // Controllers reach sockets via req.app.get('io')
    app.set('io', initSocket(httpServer));
    httpServer.listen(port, () => console.log(`Listening on http://localhost:${port}`));
  })
  .catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });
