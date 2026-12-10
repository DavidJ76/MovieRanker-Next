'use strict';
const express = require('express');
const watched = require('../services/watchedService');
const router = express.Router();

router.use((req, res, next) => {
  if (!req.session?.userId) return res.status(401).json({ error: 'Log in to manage your watched movies.' });
  next();
});

router.get('/ids', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json({ movies: await watched.listIds(req.session.userId) });
  } catch (error) {
    console.error('Watched ID lookup:', error);
    res.status(500).json({ error: 'Unable to load watched status.' });
  }
});

router.get('/', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json({ movies: await watched.list(req.session.userId) });
  } catch (error) {
    console.error('Watched list:', error);
    res.status(500).json({ error: 'Unable to load watched movies.' });
  }
});

function validId(value) {
  const str = String(value);
  const num = Number(str);
  return /^[1-9]\d*$/.test(str) && Number.isSafeInteger(num) && num > 0;
}

router.put('/:movieId', async (req, res) => {
  if (!validId(req.params.movieId)) return res.status(400).json({ error: 'Invalid movie ID.' });
  try {
    const saved = await watched.markWatched(req.session.userId, Number(req.params.movieId));
    if (!saved) return res.status(404).json({ error: 'Movie not found in MovieRanker.' });
    res.json({ watched: true, movie_id: Number(req.params.movieId) });
  } catch (error) {
    console.error('Mark watched:', error);
    res.status(500).json({ error: 'Unable to mark movie as watched.' });
  }
});

router.delete('/:movieId', async (req, res) => {
  if (!validId(req.params.movieId)) return res.status(400).json({ error: 'Invalid movie ID.' });
  try {
    await watched.unmarkWatched(req.session.userId, Number(req.params.movieId));
    res.json({ watched: false, movie_id: Number(req.params.movieId) });
  } catch (error) {
    console.error('Unmark watched:', error);
    res.status(500).json({ error: 'Unable to unmark movie.' });
  }
});
module.exports = router;
