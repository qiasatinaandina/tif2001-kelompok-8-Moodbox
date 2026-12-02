const { Router } = require('express');
const { listRooms, getSlots } = require('../controllers/room.controller');

const router = Router();

router.get('/', listRooms);
router.get('/:id/slots', getSlots);

module.exports = router;
