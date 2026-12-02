const pool = require('../config/db');

async function getDashboardMetrics(req, res, next) {
  try {
    const [packageResult, categoryResult, bookingResult, statusResult] =
      await Promise.all([
        pool.query(`
          SELECT
            COUNT(*)::int AS total_packages,
            COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_packages
          FROM public.packages
        `),
        pool.query(`
          SELECT COUNT(*)::int AS total_categories
          FROM public.categories
        `),
        pool.query(`
          SELECT COUNT(*)::int AS total_bookings
          FROM public.bookings
        `),
        pool.query(`
          SELECT status, COUNT(*)::int AS total
          FROM public.bookings
          GROUP BY status
          ORDER BY status
        `),
      ]);

    res.json({
      success: true,
      data: {
        total_packages: packageResult.rows[0].total_packages,
        active_packages: packageResult.rows[0].active_packages,
        total_categories: categoryResult.rows[0].total_categories,
        total_bookings: bookingResult.rows[0].total_bookings,
        bookings_by_status: statusResult.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboardMetrics };