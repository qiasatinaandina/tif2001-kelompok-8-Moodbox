
const express = require('express');
const cors = require('cors');
const Sentry = require('@sentry/node');
const pool = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const packageRoutes = require('./routes/package.routes');
const categoryRoutes = require('./routes/category.routes');
const dashboardRoutes = require('./routes/dashboard.routes');

const roomRoutes = require('./routes/room.routes');
const bookingRoutes = require('./routes/booking.routes');
const adminRoutes = require('./routes/admin.routes');

const { errorHandler } = require('./middlewares/errorHandler');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors(allowedOrigins.length > 0 ? { origin: allowedOrigins } : {}));
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// Health check
app.get('/api/v1/health', (req, res) => {
  return res.status(200).json({ status: 'ok' });
});

// Database health check
app.get('/api/v1/health/db', async (req, res) => {
  const version = (process.env.RENDER_GIT_COMMIT || 'local').slice(0, 7);
  const startedAt = Date.now();

  try {
    await pool.query('SELECT 1');

    return res.status(200).json({
      status: 'ok',
      db: 'ok',
      latency_ms: Date.now() - startedAt,
      version,
    });
  } catch (err) {
    Sentry.captureException(err);

    return res.status(503).json({
      status: 'error',
      db: 'down',
      version,
    });
  }
});

// Authentication dan package
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/packages', packageRoutes);

// Meeting 12: categories dan dashboard
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);

// Backend terbaru: rooms, bookings, dan admin
app.use('/api/v1/rooms', roomRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/admin', adminRoutes);

// Sentry error handler harus setelah seluruh route
Sentry.setupExpressErrorHandler(app);

// Error handler aplikasi harus paling akhir
app.use(errorHandler);

module.exports = app;
