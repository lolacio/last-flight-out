// local preview server: serves only the built game page
import http from 'node:http';
import { readFile } from 'node:fs/promises';
http.createServer(async (q, r) => {
  if (q.url.split('?')[0] !== '/') { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  r.end(await readFile(new URL('./LastFlight.html', import.meta.url)));
}).listen(8391, '127.0.0.1', () => console.log('http://localhost:8391'));
