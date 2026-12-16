const cors = require('cors');
const helmet = require('helmet');

// Daftar origin dari CORS_ORIGIN (dipisah koma), tanpa garis miring di akhir
function parseOrigins(value) {
  return String(value || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function buildCorsOptions(env = process.env) {
  const allowed = parseOrigins(env.CORS_ORIGIN);

  if (allowed.length === 0) {
    // Produksi tanpa daftar origin: tolak semua akses lintas-origin (tanpa wildcard)
    // Pengembangan lokal: izinkan agar mudah diuji
    return env.NODE_ENV === 'production' ? { origin: false } : { origin: true };
  }

  return {
    origin(origin, callback) {
      // Tanpa header Origin = bukan browser (curl, health check, server ke server)
      if (!origin) return callback(null, true);
      return callback(null, allowed.includes(origin));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  };
}

function applySecurity(app, env = process.env) {
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // server berada di belakang proxy Render
  app.use(helmet());
  app.use(cors(buildCorsOptions(env)));
}

module.exports = { parseOrigins, buildCorsOptions, applySecurity };
