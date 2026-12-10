const pool = require('../config/db');

const HOLD_MINUTES = 15; // booking pending dilepas otomatis jika tidak dibayar

async function expirePending() {
  await pool.query(
    `UPDATE bookings SET status = 'cancelled', updated_at = now()
     WHERE status = 'pending'
       AND created_at < now() - make_interval(mins => $1::int)`,
    [HOLD_MINUTES]
  );
}

module.exports = { HOLD_MINUTES, expirePending };
