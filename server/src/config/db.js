require('dotenv').config();
const { Pool } = require('pg');
const { buildPoolConfig } = require('./poolConfig');

const pool = new Pool(buildPoolConfig());

// Tanpa handler ini, error pada koneksi idle (misalnya diputus pooler)
// dianggap uncaught exception dan menjatuhkan seluruh proses Node
pool.on('error', (err) => {
  console.error('Pool idle client error:', err.message);
});

module.exports = pool;
