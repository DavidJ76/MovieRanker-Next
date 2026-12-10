'use strict';
// Run once for EACH database (local MySQL and AWS MySQL).
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const pool = require('../db');

async function columnType(table, column) {
  const [rows] = await pool.execute(`
    SELECT COLUMN_TYPE FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`, [table, column]);
  if (rows.length !== 1) throw new Error(`Missing ${table}.${column}`);
  const type = rows[0].COLUMN_TYPE;
  // TYPE comes from the server's own schema; restrict to MySQL integer types.
  if (!/^(?:tinyint|smallint|mediumint|int|bigint)(?:\(\d+\))?(?: unsigned)?$/i.test(type)) {
    throw new Error(`Unexpected database key type for ${table}.${column}: ${type}`);
  }
  return type;
}

async function main() {
  try {
    const userType = await columnType('users', 'user_id');
    const movieType = await columnType('movies', 'movie_id');
    await pool.query(`CREATE TABLE IF NOT EXISTS watched_movies (
      user_id ${userType} NOT NULL,
      movie_id ${movieType} NOT NULL,
      watched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, movie_id),
      INDEX idx_watched_user_date (user_id, watched_at),
      CONSTRAINT fk_watched_user FOREIGN KEY (user_id)
        REFERENCES users(user_id) ON DELETE CASCADE,
      CONSTRAINT fk_watched_movie FOREIGN KEY (movie_id)
        REFERENCES movies(movie_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    console.log('watched_movies table is ready. Existing users, ratings and movies were not changed.');
  } finally {
    await pool.end();
  }
}
main().catch(error => { console.error('Migration failed:', error.message); process.exitCode = 1; });
