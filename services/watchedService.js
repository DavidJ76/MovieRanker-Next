'use strict';
const watchedRepository = require('../repositories/watchedRepository');
const movieRepository = require('../repositories/movieRepository');

async function markWatched(userId, movieId) {
  const exists = await movieRepository.exists(movieId);
  if (!exists) return false;
  await watchedRepository.add(userId, movieId);
  return true;
}

module.exports = {
  list: watchedRepository.list,
  listIds: watchedRepository.listIds,
  markWatched,
  unmarkWatched: watchedRepository.remove
};
