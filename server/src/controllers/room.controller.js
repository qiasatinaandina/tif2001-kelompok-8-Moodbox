const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { expirePending } = require('../services/booking.service');
const {
  SLOT_MINUTES,
  generateSlotTimes,
  isBookableDate,
  dayRange,
  toInstant,
  toWibTime,
} = require('../utils/dateWib');

// GET /api/v1/rooms
async function listRooms(req, res, next) {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, description, max_pax FROM rooms WHERE is_active = TRUE ORDER BY id'
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

// GET /api/v1/rooms/:id/slots?date=2026-12-05
async function getSlots(req, res, next) {
  try {
    const roomId = Number(req.params.id);
    const date = String(req.query.date || '').trim();
    if (!Number.isInteger(roomId) || roomId < 1) {
      throw new AppError(400, 'id ruangan tidak valid');
    }
    if (!isBookableDate(date)) {
      throw new AppError(400, 'date wajib YYYY-MM-DD (hari ini s.d. 30 hari ke depan)');
    }

    const room = await pool.query(
      'SELECT id, name, max_pax FROM rooms WHERE id = $1 AND is_active = TRUE',
      [roomId]
    );
    if (!room.rows.length) throw new AppError(404, 'Ruangan tidak ditemukan');

    await expirePending();
    const { start, end } = dayRange(date);
    const { rows } = await pool.query(
      `SELECT start_at FROM bookings
       WHERE room_id = $1 AND status <> 'cancelled'
         AND start_at >= $2 AND start_at < $3`,
      [roomId, start, end]
    );

    const taken = new Set(rows.map((r) => toWibTime(r.start_at)));
    const now = new Date();
    const slots = generateSlotTimes().map((time) => {
      const startAt = toInstant(date, time);
      let status = 'available';
      if (startAt <= now) status = 'past';
      else if (taken.has(time)) status = 'booked';
      const endAt = new Date(startAt.getTime() + SLOT_MINUTES * 60 * 1000);
      return { time, end: toWibTime(endAt), status };
    });

    res.json({ success: true, data: { room: room.rows[0], date, slots } });
  } catch (err) {
    next(err);
  }
}

module.exports = { listRooms, getSlots };
