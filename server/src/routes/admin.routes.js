const { Router } = require('express');
const verifyToken = require('../middlewares/verifyToken');
const { requireAdmin } = require('../middlewares/requireAdmin');
const { getStats, sentryTest, dbStatus } = require('../controllers/admin.controller');

const router = Router();

router.use(verifyToken, requireAdmin);
router.get('/stats', getStats);
router.get('/db-status', dbStatus);
router.get('/sentry-test', sentryTest);

module.exports = router;
