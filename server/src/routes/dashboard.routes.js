const { Router } = require('express');
const verifyToken = require('../middlewares/verifyToken');
const { requireAdmin } = require('../middlewares/requireAdmin');
const {
  getDashboardMetrics,
} = require('../controllers/dashboard.controller');

const router = Router();

router.get('/metrics', verifyToken, requireAdmin, getDashboardMetrics);

module.exports = router;