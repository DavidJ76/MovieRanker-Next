'use strict';
/**
 * Run from the MovieRanker project root after extracting this zip there:
 *   node install-watched-feature.js
 * This only edits server.js, public HTML, and .gitignore. All new feature
 * modules are separate files. Existing files are backed up before edits.
 */
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const backupDir = path.join(root, '.watched-backups', new Date().toISOString().replace(/[:.]/g, '-'));
const edits = new Map();

function read(file) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) throw new Error(`Missing ${file}. Open a terminal in the MovieRanker project root.`);
  return fs.readFileSync(full, 'utf8');
}
function plan(file, content) {
  const before = read(file);
  if (before !== content) edits.set(file, { before, after: content });
}

function prepare() {
  const newFiles = [
    'routes/watched.js', 'services/watchedService.js', 'repositories/watchedRepository.js',
    'public/js/watched.js', 'public/js/watchedPage.js', 'public/css/watched.css',
    'public/watched.html', 'migrations/create-watched-table.js'
  ];
  for (const file of newFiles) read(file);  // Must extract the full ZIP first.

  let server = read('server.js');
  if (!server.includes("require('./routes/watched')")) {
    const anchor = "const tmdbRoutes = require('./routes/tmdb');";
    if (!server.includes(anchor)) throw new Error('Could not locate backend route imports in server.js. No changes made.');
    server = server.replace(anchor, anchor + "\nconst watchedRoutes = require('./routes/watched');");
  }
  if (!server.includes("app.use('/api/watched', watchedRoutes)")) {
    const anchor = "app.use('/api/tmdb', tmdbRoutes);";
    if (!server.includes(anchor)) throw new Error('Could not locate Express route registrations. No changes made.');
    server = server.replace(anchor, anchor + "\napp.use('/api/watched', watchedRoutes);");
  }
  plan('server.js', server);

  const htmlFiles = fs.readdirSync(path.join(root, 'public'))
    .filter(name => name.endsWith('.html') && name !== 'watched.html');
  for (const filename of htmlFiles) {
    const file = `public/${filename}`;
    let html = read(file);
    // Add the link to every existing navbar that has site-links.
    const nav = /(<nav\b[^>]*class=["'][^"']*site-links[^"']*["'][^>]*>)([\s\S]*?)(<\/nav>)/i;
    if (nav.test(html) && !/href=["']\/watched\.html["']/.test(html)) {
      html = html.replace(nav, (_match, start, middle, end) =>
        start + middle + '        <a href="/watched.html">Watched</a>\n      ' + end);
    }
    if (['index.html', 'movie.html'].includes(filename)) {
      if (!html.includes('/css/watched.css')) {
        if (!html.includes('</head>')) throw new Error(`${file} has no closing head tag.`);
        html = html.replace('</head>', '  <link rel="stylesheet" href="/css/watched.css">\n</head>');
      }
      if (!html.includes('/js/watched.js')) {
        if (!html.includes('</body>')) throw new Error(`${file} has no closing body tag.`);
        html = html.replace('</body>', '  <script defer src="/js/watched.js"></script>\n</body>');
      }
    }
    plan(file, html);
  }
  let ignore = read('.gitignore');
  if (!ignore.includes('.watched-backups/')) ignore += '\n.watched-backups/\n';
  plan('.gitignore', ignore);
}

try {
  prepare(); // Only start writing if all file changes can be planned.
  fs.mkdirSync(backupDir, { recursive: true });
  for (const [file, change] of edits) {
    const backup = path.join(backupDir, file);
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    fs.writeFileSync(backup, change.before);
  }
  for (const [file, change] of edits) fs.writeFileSync(path.join(root, file), change.after);
  console.log(`Watched feature installed! Updated ${edits.size} existing file(s).`);
  console.log('Existing originals backed up to:', backupDir);
  console.log('NEXT: node migrations/create-watched-table.js');
  console.log('THEN: npm test && node server.js (or your normal start command).');
} catch (error) {
  console.error('Feature installation cancelled:', error.message);
  process.exitCode = 1;
}
