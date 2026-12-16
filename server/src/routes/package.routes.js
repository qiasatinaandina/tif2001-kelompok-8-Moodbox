const { Router } = require('express');
const verifyToken = require('../middlewares/verifyToken');
const { requireAdmin } = require('../middlewares/requireAdmin');
const { upload } = require('../middlewares/upload');
const AppError = require('../utils/AppError');
const {
  listPackages,
  getPackage,
  createPackage,
  updatePackage,
  deletePackage,
} = require('../controllers/package.controller');

const router = Router();

// id paket harus bilangan bulat positif (mencegah error database akibat input aneh)
router.param('id', (req, res, next, id) => {
  if (!/^\d{1,9}$/.test(id)) return next(new AppError(400, 'id tidak valid'));
  return next();
});

router.get('/', listPackages);
router.get('/:id', getPackage);
router.post('/', verifyToken, requireAdmin, upload.single('image'), createPackage);
router.put('/:id', verifyToken, requireAdmin, upload.single('image'), updatePackage);
router.delete('/:id', verifyToken, requireAdmin, deletePackage);

module.exports = router;
