const express = require('express');
const Sentry = require('@sentry/node');
const pool = require('./config/db');
const { applySecurity } = require('./config/security');

const authRoutes = require('./routes/authRoutes');
const packageRoutes = require('./routes/package.routes');
const categoryRoutes = require('./routes/category.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const roomRoutes = require('./routes/room.routes');
const bookingRoutes = require('./routes/booking.routes');
const adminRoutes = require('./routes/admin.routes');

const { errorHandler, isClientError } = require('./middlewares/errorHandler');

const app = express();

// Helmet (security headers) dan CORS ketat dari CORS_ORIGIN
applySecurity(app);
app.use(express.json({ limit: '100kb' }));

// Health check
app.get('/api/v1/health', (req, res) => {
  return res.status(200).json({ status: 'ok' });
});

// Database health check
app.get('/api/v1/health/db', async (req, res) => {
  // RENDER_GIT_COMMIT diisi otomatis oleh Render, dipakai untuk memverifikasi deploy
 const commitSha =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.RENDER_GIT_COMMIT;

const version = commitSha ? commitSha.slice(0, 7) : 'local';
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

    return res.status(503).json({ status: 'error', db: 'down', version });
  }
});

// Authentication dan package
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/packages', packageRoutes);

// Categories dan dashboard
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);

// Rooms, bookings, dan admin
app.use('/api/v1/rooms', roomRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/admin', adminRoutes);

// Sentry setelah semua route, sebelum error handler; input salah dari klien tidak dilaporkan
Sentry.setupExpressErrorHandler(app, {
  shouldHandleError: (error) => !isClientError(error),
});

// Error handler aplikasi harus paling akhir
app.use(errorHandler);

module.exports = app;
