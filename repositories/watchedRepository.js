'use strict';
const pool = require('../db');

async function list(userId) {
  const [rows] = await pool.execute(`
    SELECT m.movie_id, m.tmdb_id, m.title, m.release_year,
           m.poster_path, m.description, w.watched_at
    FROM watched_movies w
    INNER JOIN movies m ON m.movie_id = w.movie_id
    WHERE w.user_id = ?
    ORDER BY w.watched_at DESC, m.title ASC`, [userId]);
  return rows;
}

async function listIds(userId) {
  const [rows] = await pool.execute(`
    SELECT w.movie_id, m.tmdb_id
    FROM watched_movies w
    INNER JOIN movies m ON m.movie_id = w.movie_id
    WHERE w.user_id = ?`, [userId]);
  return rows;
}

async function add(userId, movieId) {
  await pool.execute(`
    INSERT INTO watched_movies (user_id, movie_id)
    VALUES (?, ?)
    ON DUPLICATE KEY UPDATE movie_id = VALUES(movie_id)`, [userId, movieId]);
}

async function remove(userId, movieId) {
  const [result] = await pool.execute(
    'DELETE FROM watched_movies WHERE user_id = ? AND movie_id = ?',
    [userId, movieId]);
  return result.affectedRows > 0;
}

module.exports = { list, listIds, add, remove };
