const { randomInt } = require('node:crypto');

// Semua perhitungan jam memakai WIB (UTC+7), sesuai jam operasional studio
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const SLOT_MINUTES = 30; // 25 menit sesi + 5 menit sanitasi
const OPEN_HOUR = 10;
const CLOSE_HOUR = 21;
const MAX_DAYS_AHEAD = 30;

// 'YYYY-MM-DD' untuk hari ini di WIB
function wibToday(now = new Date()) {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ['10:00', '10:30', ..., '20:30']
function generateSlotTimes() {
  const times = [];
  for (
    let minutes = OPEN_HOUR * 60;
    minutes + SLOT_MINUTES <= CLOSE_HOUR * 60;
    minutes += SLOT_MINUTES
  ) {
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    times.push(`${hh}:${mm}`);
  }
  return times;
}

// Tanggal + jam WIB -> Date
function toInstant(dateStr, timeStr) {
  return new Date(`${dateStr}T${timeStr}:00+07:00`);
}

// Date -> 'HH:mm' WIB
function toWibTime(date) {
  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(11, 16);
}

function isValidDateStr(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// Dari hari ini sampai 30 hari ke depan
function isBookableDate(dateStr, now = new Date()) {
  if (!isValidDateStr(dateStr)) return false;
  const today = wibToday(now);
  return dateStr >= today && dateStr <= addDays(today, MAX_DAYS_AHEAD);
}

function dayRange(dateStr) {
  return {
    start: toInstant(dateStr, '00:00'),
    end: toInstant(addDays(dateStr, 1), '00:00'),
  };
}

function buildBookingCode(dateStr, rand = randomInt(1000, 10000)) {
  return `MDBX-${dateStr.replace(/-/g, '')}-${rand}`;
}

module.exports = {
  SLOT_MINUTES,
  wibToday,
  addDays,
  generateSlotTimes,
  toInstant,
  toWibTime,
  isValidDateStr,
  isBookableDate,
  dayRange,
  buildBookingCode,
};
