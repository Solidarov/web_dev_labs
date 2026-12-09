require('dotenv/config');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const userRoutes = require('./routes/userRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const resourceRoutes = require('./routes/resourceRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const authRoutes = require('./routes/authRoutes');
const logRoutes = require('./routes/logRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const swaggerUi = require('swagger-ui-express');
const buildSpec = require('./utils/openapi');
const errorHandler = require('./utils/errorHandler');
const { globalLimiter } = require('./utils/rateLimit');
const actionLog = require('./utils/actionLog');
const monitoring = require('./utils/monitoring');
require('./utils/mailer'); // registers the email listeners on eventBus
require('./utils/notify'); // registers the notification triggers on eventBus

const app = express();
// Render (like most PaaS) sits behind one proxy: use the client IP from X-Forwarded-For for rate limits
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(monitoring.requestMetrics);
// Before the rate limiter, so frequent health checks and scrapes never get 429
app.use(monitoring.router);
app.use(globalLimiter);
app.use(actionLog);
app.use(express.json());
const resources = {
  users: userRoutes,
  bookings: bookingRoutes,
  resources: resourceRoutes,
  categories: categoryRoutes,
  notifications: notificationRoutes,
};

Object.entries(resources).forEach(([name, router]) => app.use(`/${name}`, router));
app.use('/auth', authRoutes);
app.use('/logs', logRoutes);

const spec = buildSpec(resources);
app.get('/docs.json', (req, res) => res.json(spec));
app.use(['/docs', '/api-docs'], swaggerUi.serve, swaggerUi.setup(spec));
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler);

module.exports = app;
