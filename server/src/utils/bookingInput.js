const { cleanText, cleanPhone, isValidPhone, isValidEmail } = require('./sanitize');
const { generateSlotTimes, isBookableDate, isValidDateStr, dayRange } = require('./dateWib');

const BOOKING_STATUSES = ['pending', 'paid', 'completed', 'cancelled'];

const STATUS_FLOW = {
  pending: ['paid', 'cancelled'],
  paid: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

function canTransition(from, to) {
  return (STATUS_FLOW[from] || []).includes(to);
}

function validateBookingInput(body) {
  const errors = [];
  const packageId = Number(body.package_id);
  const roomId = Number(body.room_id);
  if (!Number.isInteger(packageId) || packageId < 1) {
    errors.push('package_id tidak valid');
  }
  if (!Number.isInteger(roomId) || roomId < 1) {
    errors.push('room_id tidak valid');
  }

  const date = String(body.date || '').trim();
  if (!isBookableDate(date)) {
    errors.push('date harus YYYY-MM-DD, dari hari ini sampai 30 hari ke depan');
  }

  const time = String(body.time || '').trim();
  if (!generateSlotTimes().includes(time)) {
    errors.push('time tidak valid (contoh: 13:30)');
  }

  const customerName = cleanText(body.customer_name, 150);
  if (customerName.length < 3) {
    errors.push('customer_name minimal 3 karakter');
  }

  const customerPhone = cleanPhone(body.customer_phone);
  if (!isValidPhone(customerPhone)) {
    errors.push('customer_phone tidak valid (9-15 digit)');
  }

  const customerEmail = cleanText(body.customer_email, 150);
  if (customerEmail && !isValidEmail(customerEmail)) {
    errors.push('customer_email tidak valid');
  }

  const notes = cleanText(body.notes, 500);

  return {
    errors,
    values: {
      package_id: packageId,
      room_id: roomId,
      date,
      time,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail || null,
      notes: notes || null,
    },
  };
}

// Filter dinamis daftar booking (admin): search ILIKE, status, tanggal
function buildBookingFilter(query) {
  const where = [];
  const params = [];

  const search = cleanText(query.search, 100);
  if (search) {
    params.push(`%${search}%`);
    where.push(`(b.code ILIKE $${params.length} OR b.customer_name ILIKE $${params.length})`);
  }

  const status = String(query.status || '').trim();
  if (BOOKING_STATUSES.includes(status)) {
    params.push(status);
    where.push(`b.status = $${params.length}`);
  }

  const date = String(query.date || '').trim();
  if (isValidDateStr(date)) {
    const { start, end } = dayRange(date);
    params.push(start, end);
    where.push(`b.start_at >= $${params.length - 1} AND b.start_at < $${params.length}`);
  }

  return {
    clause: where.length ? `WHERE ${where.join(' AND ')}` : '',
    params,
  };
}

module.exports = {
  BOOKING_STATUSES,
  canTransition,
  validateBookingInput,
  buildBookingFilter,
};
