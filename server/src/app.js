const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const { env } = require('./config/env');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Builds the Express app without starting it. server.js starts it on a port;
// the tests hand it straight to Supertest, so no port is needed.
function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));
  if (env.nodeEnv !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Feature routers are mounted here as we build them:
  // app.use('/api/auth', authRoutes);
  // app.use('/api/books', bookRoutes);
  // app.use('/api/cart', cartRoutes);
  // app.use('/api/orders', orderRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
