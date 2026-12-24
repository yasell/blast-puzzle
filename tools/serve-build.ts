/**
 * Serves the built game for a local check, the way GitHub Pages will serve it:
 *
 *   npm run build:web && npm run serve
 *
 * A static file server and nothing more. Caching is off, so a rebuild shows up on reload.
 */
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';

const ROOT = path.resolve('build', 'web-mobile');
const PORT = Number(process.env.PORT ?? 4173);
const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};

if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  console.error('There is no build to serve yet: run "npm run build:web" first');
  process.exit(1);
}

http
  .createServer((request, response) => {
    const requested = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = path.join(ROOT, requested.endsWith('/') ? `${requested}index.html` : requested);
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    fs.readFile(file, (error, content) => {
      if (error !== null) {
        response.writeHead(404).end('Not found');
        return;
      }
      response.writeHead(200, {
        'Content-Type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      response.end(content);
    });
  })
  .listen(PORT, () => {
    console.log(`Serving ${path.relative('.', ROOT)} at http://localhost:${PORT}`);
  });
