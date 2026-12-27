import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import api from '../netlify/functions/api.mjs';
process.env.GSK_WEB_PASSWORD ||= 'test-web';
process.env.GSK_API_PASSWORD ||= 'test-api';
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:8888');
  if (url.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await api(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), { ip: 'local' });
    res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(await r.text());
  }
  try {
    const file = await readFile(new URL('../public' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''), import.meta.url));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(file);
  } catch { res.writeHead(404); res.end(); }
}).listen(8888);
