const jwt = require('jsonwebtoken');
function makeToken(payload = { id: 1, role: 'admin' }) {
  // SESUAIKAN payload dengan yang dibaca middleware verifyToken
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
}

module.exports = { makeToken };
