const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { expirePending } = require('../services/booking.service');
const { parsePagination, buildMeta } = require('../utils/pagination');
const {
  BOOKING_STATUSES,
  canTransition,
  validateBookingInput,
  buildBookingFilter,
} = require('../utils/bookingInput');
const { SLOT_MINUTES, toInstant, buildBookingCode } = require('../utils/dateWib');

const BOOKING_SELECT = `
  SELECT b.*, p.name AS package_name, r.name AS room_name
  FROM bookings b
  JOIN packages p ON p.id = b.package_id
  JOIN rooms r ON r.id = b.room_id`;

// POST /api/v1/bookings
async function createBooking(req, res, next) {
  try {
    const { errors, values } = validateBookingInput(req.body);
    if (errors.length) throw new AppError(400, errors.join('; '));

    const isAdmin = req.user.role === 'admin';
    const startAt = toInstant(values.date, values.time);
    // Admin boleh input sesi yang sedang/sudah berjalan (walk-in)
    if (startAt <= new Date() && !isAdmin) {
      throw new AppError(400, 'Jam sesi sudah lewat');
    }
    const endAt = new Date(startAt.getTime() + SLOT_MINUTES * 60 * 1000);

    const pkg = await pool.query(
      'SELECT id, price FROM packages WHERE id = $1 AND is_active = TRUE',
      [values.package_id]
    );
    if (!pkg.rows.length) throw new AppError(404, 'Paket tidak ditemukan');

    const room = await pool.query('SELECT id FROM rooms WHERE id = $1 AND is_active = TRUE', [
      values.room_id,
    ]);
    if (!room.rows.length) throw new AppError(404, 'Ruangan tidak ditemukan');

    // Walk-in hanya dari admin dan dianggap sudah dibayar di kasir
    const source = isAdmin && req.body.source === 'walkin' ? 'walkin' : 'online';
    const status = source === 'walkin' ? 'paid' : 'pending';

    await expirePending({ force: true });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO bookings
             (code, user_id, package_id, room_id, customer_name, customer_phone,
              customer_email, notes, start_at, end_at, total, status, source)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           RETURNING *`,
          [
            buildBookingCode(values.date),
            req.user.id,
            values.package_id,
            values.room_id,
            values.customer_name,
            values.customer_phone,
            values.customer_email,
            values.notes,
            startAt,
            endAt,
            pkg.rows[0].price,
            status,
            source,
          ]
        );
        return res.status(201).json({ success: true, data: rows[0] });
      } catch (err) {
        if (err.code === '23505' && err.constraint === 'uq_booking_slot') {
          throw new AppError(409, 'Slot sudah dipesan, pilih jam lain');
        }
        if (err.code === '23505' && attempt < 2) continue; // kode bentrok, coba lagi
        throw err;
      }
    }
    throw new AppError(500, 'Gagal membuat kode booking');
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/bookings/me
async function myBookings(req, res, next) {
  try {
    await expirePending();
    const { rows } = await pool.query(
      `${BOOKING_SELECT} WHERE b.user_id = $1 ORDER BY b.start_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

// GET /api/v1/bookings/track/:code  (publik, tanpa data pribadi)
async function trackBooking(req, res, next) {
  try {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();
    if (!/^MDBX-\d{8}-\d{4}$/.test(code)) {
      throw new AppError(400, 'Format kode booking tidak valid');
    }
    await expirePending();
    const { rows } = await pool.query(
      `SELECT b.code, b.status, b.start_at, b.end_at,
              p.name AS package_name, r.name AS room_name
       FROM bookings b
       JOIN packages p ON p.id = b.package_id
       JOIN rooms r ON r.id = b.room_id
       WHERE b.code = $1`,
      [code]
    );
    if (!rows.length) throw new AppError(404, 'Booking tidak ditemukan');
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

// GET /api/v1/bookings?search=nadia&status=paid&date=2026-12-05&page=1&limit=10 (admin)
async function listBookings(req, res, next) {
  try {
    await expirePending();
    const { page, limit, offset } = parsePagination(req.query);
    const { clause, params } = buildBookingFilter(req.query);

    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS total FROM bookings b ${clause}`,
      params
    );
    const totalRows = countRes.rows[0].total;

    const { rows } = await pool.query(
      `${BOOKING_SELECT} ${clause}
       ORDER BY b.start_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    res.json({ success: true, data: rows, meta: buildMeta(totalRows, page, limit) });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/v1/bookings/:id/status  body: { "status": "paid" } (admin)
async function updateBookingStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'id tidak valid');

    const status = String(req.body.status || '').trim();
    if (!BOOKING_STATUSES.includes(status)) {
      throw new AppError(400, `status harus salah satu: ${BOOKING_STATUSES.join(', ')}`);
    }

    const current = await pool.query('SELECT status FROM bookings WHERE id = $1', [id]);
    if (!current.rows.length) throw new AppError(404, 'Booking tidak ditemukan');

    const from = current.rows[0].status;
    if (!canTransition(from, status)) {
      throw new AppError(409, `Status ${from} tidak bisa diubah ke ${status}`);
    }

    const { rows } = await pool.query(
      'UPDATE bookings SET status = $1, updated_at = now() WHERE id = $2 RETURNING *',
      [status, id]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createBooking,
  myBookings,
  trackBooking,
  listBookings,
  updateBookingStatus,
};
