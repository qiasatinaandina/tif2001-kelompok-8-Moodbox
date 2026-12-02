const Sentry = require('@sentry/node');
const roomRoutes = require('./routes/room.routes');
const bookingRoutes = require('./routes/booking.routes');
const adminRoutes = require('./routes/admin.routes');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const packageRoutes = require('./routes/package.routes');
const { errorHandler } = require('./middlewares/errorHandler');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Jika CORS_ORIGIN kosong (mode dev), semua origin diizinkan
app.use(cors(allowedOrigins.length > 0 ? { origin: allowedOrigins } : {}));
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.get('/api/v1/health', (req, res) => {
  return res.status(200).json({ status: 'ok' });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/packages', packageRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/packages', packageRoutes);
app.use('/api/v1/rooms', roomRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/admin', adminRoutes);

// Sentry setelah semua route, sebelum error handler lain
Sentry.setupExpressErrorHandler(app);
app.use(errorHandler);

module.exports = app;
// Error handler harus paling akhir, setelah semua route
app.use(errorHandler);
