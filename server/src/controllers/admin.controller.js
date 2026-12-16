const pool = require('../config/db');
const { expirePending } = require('../services/booking.service');
const { wibToday, addDays, dayRange, toInstant, generateSlotTimes } = require('../utils/dateWib');

// GET /api/v1/admin/stats  -> semua angka dihitung langsung dari database
async function getStats(req, res, next) {
  try {
    await expirePending();
    const today = wibToday();
    const { start, end } = dayRange(today);
    const weekStart = toInstant(addDays(today, -6), '00:00');

    const [todayQ, roomsQ, overallQ, topQ, dailyQ] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
           COUNT(*) FILTER (WHERE status = 'paid')::int AS paid,
           COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
           COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
           COUNT(*) FILTER (WHERE source = 'walkin' AND status <> 'cancelled')::int AS walkin,
           COALESCE(SUM(total) FILTER (WHERE status IN ('paid', 'completed')), 0)::int AS revenue
         FROM bookings
         WHERE start_at >= $1 AND start_at < $2`,
        [start, end]
      ),
      pool.query('SELECT COUNT(*)::int AS total FROM rooms WHERE is_active = TRUE'),
      pool.query(
        `SELECT
           COUNT(*)::int AS total_bookings,
           COALESCE(SUM(total) FILTER (WHERE status IN ('paid', 'completed')), 0)::int AS total_revenue
         FROM bookings
         WHERE status <> 'cancelled'`
      ),
      pool.query(
        `SELECT p.id, p.name, COUNT(*)::int AS bookings,
                COALESCE(SUM(b.total), 0)::int AS revenue
         FROM bookings b
         JOIN packages p ON p.id = b.package_id
         WHERE b.status IN ('paid', 'completed')
         GROUP BY p.id, p.name
         ORDER BY bookings DESC, revenue DESC
         LIMIT 5`
      ),
      pool.query(
        `SELECT to_char(start_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS bookings,
                COALESCE(SUM(total) FILTER (WHERE status IN ('paid', 'completed')), 0)::int AS revenue
         FROM bookings
         WHERE start_at >= $1 AND status <> 'cancelled'
         GROUP BY 1
         ORDER BY 1`,
        [weekStart]
      ),
    ]);

    const t = todayQ.rows[0];
    const totalSlots = roomsQ.rows[0].total * generateSlotTimes().length;
    const occupied = t.pending + t.paid + t.completed;
    const percent = totalSlots ? Math.round((occupied / totalSlots) * 1000) / 10 : 0;

    const byDay = new Map(dailyQ.rows.map((r) => [r.day, r]));
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const day = addDays(today, i - 6);
      const row = byDay.get(day);
      return {
        day,
        bookings: row ? row.bookings : 0,
        revenue: row ? row.revenue : 0,
      };
    });

    res.json({
      success: true,
      data: {
        today: {
          date: today,
          revenue: t.revenue,
          orders: {
            total: t.total,
            pending: t.pending,
            paid: t.paid,
            completed: t.completed,
            cancelled: t.cancelled,
            walkin: t.walkin,
          },
          occupancy: { occupied, total_slots: totalSlots, percent },
        },
        overall: overallQ.rows[0],
        top_packages: topQ.rows,
        last_7_days: last7Days,
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/v1/admin/sentry-test  -> sengaja error 500 untuk bukti Sentry
function sentryTest() {
  throw new Error('Sentry test error dari backend Moodbox');
}
// GET /api/v1/admin/db-status  -> bukti pool stabil (khusus admin)
async function dbStatus(req, res, next) {
  try {
    const { rows } = await pool.query(
      'SELECT count(*)::int AS connections FROM pg_stat_activity WHERE datname = current_database()'
    );
    res.json({
      success: true,
      data: {
        pool: {
          total: pool.totalCount,
          idle: pool.idleCount,
          waiting: pool.waitingCount,
          max: pool.options.max,
        },
        database_connections: rows[0].connections,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getStats, sentryTest, dbStatus };
