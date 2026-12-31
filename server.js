// Tiny zero-dependency static server for local development.
// Usage: npm start  →  http://localhost:8080
const http = require('http');
const fs = require('fs');
const path = require('path');
const { handleTelescopeOrbits } = require('./lib/telescope-orbits');

const ROOT = __dirname;
const PORT = process.env.PORT || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/api/telescope-orbits') {
    handleTelescopeOrbits(req, res);
    return;
  }
  if (urlPath === '/index.html') {
    res.writeHead(301, { Location: '/' });
    res.end();
    return;
  }
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.join(ROOT, path.normalize(urlPath));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    const ext = path.extname(file).toLowerCase();
    // HTML must never be cached (so page updates show on reload);
    // assets get a short 5-minute cache so edits propagate quickly too.
    const cache = ext === '.html' ? 'no-cache, must-revalidate' : 'public, max-age=300';
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': cache
    });
    res.end(data);
  });
}).listen(PORT, () => console.log(`Solar System orrery → http://localhost:${PORT}`));
