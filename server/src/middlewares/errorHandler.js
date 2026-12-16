const multer = require('multer');

// Kode error PostgreSQL yang disebabkan input klien, bukan kerusakan server
const PG_CLIENT_ERRORS = {
  '22P02': [400, 'Format parameter tidak valid'],
  22003: [400, 'Nilai parameter di luar batas'],
  23502: [400, 'Ada field wajib yang kosong'],
  23503: [400, 'Data referensi tidak ditemukan (cek id yang dikirim)'],
  23505: [409, 'Data duplikat'],
  23514: [400, 'Data melanggar aturan validasi database'],
};

// Error karena input klien tidak perlu dilaporkan ke Sentry
function isClientError(err) {
  if (err instanceof multer.MulterError) return true;
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    return true;
  }
  if (PG_CLIENT_ERRORS[err.code]) return true;
  return Boolean(err.status) && err.status < 500;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || 'Terjadi kesalahan server';

  if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran file melebihi batas 2 MB' : err.message;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Format JSON tidak valid';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Ukuran body melebihi batas';
  } else if (PG_CLIENT_ERRORS[err.code]) {
    [status, message] = PG_CLIENT_ERRORS[err.code];
  }

  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    message: status >= 500 ? 'Terjadi kesalahan server' : message,
  });
}

module.exports = { errorHandler, isClientError };
