const { Router } = require('express');
const verifyToken = require('../middlewares/verifyToken');
const { requireAdmin } = require('../middlewares/requireAdmin');
const {
  createBooking,
  myBookings,
  trackBooking,
  listBookings,
  updateBookingStatus,
} = require('../controllers/booking.controller');

const router = Router();

// Urutan penting: rute statis (/me, /track) sebelum rute berparameter
router.get('/track/:code', trackBooking);
router.get('/me', verifyToken, myBookings);
router.get('/', verifyToken, requireAdmin, listBookings);
router.post('/', verifyToken, createBooking);
router.patch('/:id/status', verifyToken, requireAdmin, updateBookingStatus);

module.exports = router;
