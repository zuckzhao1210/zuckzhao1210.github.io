import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('./_site/', import.meta.url);
const mime = {
  '.html': 'text/html',
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = new URL('.' + path + (path.endsWith('/') ? 'index.html' : ''), root);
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
}).listen(Number(process.env.PORT || 4180), '127.0.0.1', () =>
  console.log('http://127.0.0.1:' + (process.env.PORT || 4180) + '/')
);
