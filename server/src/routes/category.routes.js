const { Router } = require('express');
const verifyToken = require('../middlewares/verifyToken');
const { requireAdmin } = require('../middlewares/requireAdmin');
const { listCategories } = require('../controllers/category.controller');

const router = Router();

router.get('/', verifyToken, requireAdmin, listCategories);

module.exports = router;
