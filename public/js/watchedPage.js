'use strict';
(() => {
  const grid = document.getElementById('watchedGrid');
  const status = document.getElementById('watchedStatus');
  const count = document.getElementById('watchedCount');
  if (!grid || !status) return;

  function make(tag, cls, content) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (content !== undefined) el.textContent = String(content);
    return el;
  }
  async function getJson(url, options) {
    const response = await fetch(url, { cache: 'no-store', ...options });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.error || 'Request failed.');
      error.status = response.status;
      throw error;
    }
    return body;
  }
  function card(movie) {
    const item = make('article', 'watched-item');
    const link = make('a', 'watched-link');
    link.href = `/movie.html?id=${encodeURIComponent(movie.movie_id)}`;
    if (typeof movie.poster_path === 'string' && /^https?:\/\//.test(movie.poster_path)) {
      const poster = make('img', 'watched-poster');
      poster.src = movie.poster_path;
      poster.alt = `${movie.title} poster`;
      poster.loading = 'lazy';
      poster.onerror = () => { poster.replaceWith(make('div', 'watched-placeholder', 'No poster')); };
      link.append(poster);
    } else {
      link.append(make('div', 'watched-placeholder', 'No poster'));
    }
    const info = make('div', 'watched-info');
    info.append(make('h2', '', movie.title), make('p', '', movie.release_year || 'Unknown year'));
    link.append(info);
    const remove = make('button', 'watched-remove', 'Remove from watched');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      remove.disabled = true;
      try {
        await getJson(`/api/watched/${movie.movie_id}`, { method: 'DELETE' });
        await load();
      } catch (error) {
        status.textContent = error.message;
        remove.disabled = false;
      }
    });
    item.append(link, remove);
    return item;
  }
  async function load() {
    status.textContent = 'Loading watched movies…';
    try {
      const data = await getJson('/api/watched');
      const movies = data.movies || [];
      grid.replaceChildren(...movies.map(card));
      count.textContent = `${movies.length} watched ${movies.length === 1 ? 'movie' : 'movies'}`;
      status.textContent = movies.length ? '' : 'You have not marked any movies as watched. Browse movies and use the Watched checkbox.';
    } catch (error) {
      if (error.status === 401) {
        status.replaceChildren('Please ', Object.assign(document.createElement('a'), { href: '/login.html', textContent: 'log in' }), ' to see your watched movies.');
      } else status.textContent = error.message || 'Unable to load watched movies.';
      grid.replaceChildren();
    }
  }
  load();
})();
