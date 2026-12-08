// Membaca angka dari env, dengan nilai default dan batas aman
function toInt(value, fallback, min, max) {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

function buildPoolConfig(env = process.env) {
  return {
    connectionString: env.DATABASE_URL,
    // Session pooler paket gratis jatahnya terbatas, jadi jaga kecil
    max: toInt(env.DB_POOL_MAX, 5, 1, 20),
    // Tutup koneksi idle lebih dulu sebelum diputus oleh pooler
    idleTimeoutMillis: toInt(env.DB_IDLE_TIMEOUT_MS, 30000, 1000, 600000),
    // Gagal cepat jika tidak bisa terhubung, bukan menggantung
    connectionTimeoutMillis: toInt(env.DB_CONNECT_TIMEOUT_MS, 10000, 1000, 60000),
    // Batas waktu satu query di sisi aplikasi
    query_timeout: toInt(env.DB_QUERY_TIMEOUT_MS, 15000, 1000, 120000),
    keepAlive: true,
  };
}

module.exports = { buildPoolConfig };
