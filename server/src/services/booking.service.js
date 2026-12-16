const pool = require('../config/db');

const HOLD_MINUTES = 15; // booking pending dilepas otomatis jika tidak dibayar
const MIN_INTERVAL_MS = 30 * 1000; // jangan menulis ke database di setiap request baca

let lastRun = 0;

// Dengan force: true (dipakai saat membuat booking) pelepasan selalu dijalankan
async function expirePending({ force = false } = {}) {
  if (!force && Date.now() - lastRun < MIN_INTERVAL_MS) return;
  await pool.query(
    `UPDATE bookings SET status = 'cancelled', updated_at = now()
     WHERE status = 'pending'
       AND created_at < now() - make_interval(mins => $1::int)`,
    [HOLD_MINUTES]
  );
  lastRun = Date.now();
}

module.exports = { HOLD_MINUTES, expirePending };
