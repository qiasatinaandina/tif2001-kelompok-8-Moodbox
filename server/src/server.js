// Harus paling awal: menyalakan Sentry (dan memuat .env lewat instrument.js)
require('./instrument');
require('dotenv').config({ quiet: true });

const REQUIRED_ENV = ['DATABASE_URL', 'JWT_SECRET'];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error(`Server tidak dapat berjalan. Variabel .env belum diisi: ${missing.join(', ')}`);
  process.exit(1);
}

const app = require('./app');
const pool = require('./config/db');

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server berjalan di port ${PORT}`);
});

// Render mengirim SIGTERM saat deploy baru menggantikan instance lama
function shutdown(signal) {
  console.log(`${signal} diterima, menutup server...`);
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  // Paksa berhenti jika ada request yang menggantung
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
