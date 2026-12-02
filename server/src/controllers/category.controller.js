const pool = require('../config/db');

async function listCategories(req, res, next) {
  try {
    const { rows } = await pool.query(
      'SELECT id, name FROM categories ORDER BY id ASC'
    );

    res.json({
      success: true,
      data: rows,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listCategories };
