import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('./docs/', import.meta.url);
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = new URL(path === '/' ? 'index.html' : '.' + path, root);
    if (!file.href.startsWith(root.href)) return res.writeHead(404).end();
    const bytes = await readFile(file);
    res.writeHead(200, {
      'Content-Type': mime[extname(file.pathname)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4180, '127.0.0.1', () => console.log('http://127.0.0.1:4180/'));
