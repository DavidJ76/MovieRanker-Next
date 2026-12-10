'use strict';
// Shared checked state for homepage cards and the individual movie page.
(() => {
  const localIds = new Set();
  const tmdbIds = new Set();
  const tmdbToLocal = new Map();
  let loggedIn = false;
  let ready = false;

  function validId(value) { return /^[1-9]\d*$/.test(String(value)) && Number.isSafeInteger(Number(value)); }
  function readMovieLink(link) {
    if (!link?.href) return null;
    const url = new URL(link.href, window.location.href);
    if (url.pathname !== '/movie.html') return null;
    const id = url.searchParams.get('id');
    const tmdb = url.searchParams.get('tmdb_id');
    if (validId(id)) return { movieId: Number(id) };
    if (validId(tmdb)) return { tmdbId: Number(tmdb) };
    return null;
  }
  function movieIsWatched(ref) {
    return ref.movieId ? localIds.has(ref.movieId) : tmdbIds.has(ref.tmdbId);
  }
  function displayButton(button, ref) {
    const checked = movieIsWatched(ref);
    button.setAttribute('aria-pressed', String(checked));
    button.textContent = checked ? '☑ Watched' : '☐ Watched';
    button.title = checked ? 'Remove from my watched movies' : 'Mark this movie as watched';
    const title = button.dataset.movieTitle || 'movie';
    button.setAttribute('aria-label', `${checked ? 'Unmark' : 'Mark'} ${title} as watched`);
  }
  function updateAllButtons() {
    document.querySelectorAll('.watched-toggle').forEach(button => {
      const movieId = Number(button.dataset.movieId);
      const tmdbId = Number(button.dataset.tmdbId);
      const ref = validId(movieId) ? { movieId } : validId(tmdbId) ? { tmdbId } : null;
      if (ref) displayButton(button, ref);
    });
  }
  async function jsonRequest(url, options) {
    const response = await fetch(url, { cache: 'no-store', ...options });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
    return body;
  }
  async function refreshState() {
    const response = await fetch('/api/watched/ids', { cache: 'no-store' });
    loggedIn = response.status !== 401;
    if (response.status === 401) {
      localIds.clear(); tmdbIds.clear(); tmdbToLocal.clear();
      ready = true; updateAllButtons(); return;
    }
    if (!response.ok) throw new Error('Could not load watched movies. Check database migration.');
    const data = await response.json();
    localIds.clear(); tmdbIds.clear(); tmdbToLocal.clear();
    for (const entry of data.movies || []) {
      if (validId(entry.movie_id)) localIds.add(Number(entry.movie_id));
      if (validId(entry.tmdb_id)) {
        tmdbIds.add(Number(entry.tmdb_id));
        tmdbToLocal.set(Number(entry.tmdb_id), Number(entry.movie_id));
      }
    }
    ready = true;
    updateAllButtons();
  }
  async function toggleWatched(ref, button) {
    if (!loggedIn) {
      window.location.assign('/login.html');
      return;
    }
    const previouslyWatched = movieIsWatched(ref);
    button.disabled = true;
    try {
      let localId = ref.movieId || tmdbToLocal.get(ref.tmdbId);
      if (!localId && ref.tmdbId && !previouslyWatched) {
        // TMDB results can be checked directly. Import the movie first, as for rating.
        const data = await jsonRequest('/api/tmdb/import', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tmdb_id: ref.tmdbId })
        });
        if (!validId(data.movie_id)) throw new Error('Invalid movie returned by movie import.');
        localId = Number(data.movie_id);
        tmdbToLocal.set(ref.tmdbId, localId);
      }
      if (!validId(localId)) throw new Error('Unable to identify the movie.');
      await jsonRequest(`/api/watched/${localId}`, { method: previouslyWatched ? 'DELETE' : 'PUT' });
      // Refresh from database to keep other cards for this movie synchronized.
      await refreshState();
    } catch (error) {
      alert(error.message || 'Could not update watched status.');
    } finally {
      button.disabled = false;
      displayButton(button, ref);
    }
  }
  function makeButton(ref, title, className = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `watched-toggle ${className}`.trim();
    button.dataset.movieTitle = title;
    if (ref.movieId) button.dataset.movieId = ref.movieId;
    if (ref.tmdbId) button.dataset.tmdbId = ref.tmdbId;
    displayButton(button, ref);
    button.addEventListener('click', () => toggleWatched(ref, button));
    return button;
  }

  function addHomeButtons() {
    const selectors = [
      '#trendingList > a.mr-trending-card',
      '#movieSearchResults > a.mr-trending-card',
      '#recommendationList > a.mr-trending-card',
      '#mrTop10 > a.mr-ranking-row'
    ];
    for (const link of document.querySelectorAll(selectors.join(','))) {
      const ref = readMovieLink(link);
      if (!ref) continue;
      const row = link.classList.contains('mr-ranking-row');
      const title = link.querySelector('.mr-trend-title, .mr-ranking-title')?.textContent || 'movie';
      const wrapper = document.createElement('div');
      wrapper.className = row ? 'watched-row-wrap' : 'watched-card-wrap';
      link.parentNode.insertBefore(wrapper, link);
      wrapper.append(link, makeButton(ref, title));
    }
  }

  function addMoviePageButton() {
    const titleBlock = document.querySelector('.movie-page .movie-title-block');
    if (!titleBlock) return;
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    const tmdb = params.get('tmdb_id');
    const ref = validId(id) ? { movieId: Number(id) } : validId(tmdb) ? { tmdbId: Number(tmdb) } : null;
    if (!ref) return;
    const button = makeButton(ref, 'this movie', 'movie-watch-toggle');
    titleBlock.appendChild(button);
  }
  async function initialize() {
    try {
      await refreshState();
      addMoviePageButton();
      addHomeButtons();
      if (document.body.classList.contains('mr-home')) {
        const observer = new MutationObserver(() => addHomeButtons());
        for (const id of ['trendingList', 'movieSearchResults', 'recommendationList', 'mrTop10']) {
          const el = document.getElementById(id);
          if (el) observer.observe(el, { childList: true });
        }
      }
      window.addEventListener('focus', () => { if (ready) refreshState().catch(console.error); });
    } catch (error) {
      console.error('Watched-movies feature:', error);
    }
  }
  initialize();
})();
