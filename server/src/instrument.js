// Harus di-require PALING AWAL di server.js, sebelum modul lain
require('dotenv').config();
const Sentry = require('@sentry/node');

// Jika SENTRY_DSN kosong (lokal/CI), Sentry otomatis tidak aktif
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV || 'development',
  sendDefaultPii: false,
  tracesSampleRate: 0,
});
