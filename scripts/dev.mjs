// Servidor local para testar tudo de graça, sem Vercel e sem Neon.
// Usa o mesmo código da API (lib/handlers.js) com um banco em arquivo JSON
// (data/bookings.local.json). Uso:  npm run dev   e abrir http://localhost:3000
// Para testar o cancelamento com senha, gere um hash e rode:
//   ADMIN_PASSWORD_HASH='<hash>' npm run dev

import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHandlers } from '../lib/handlers.js';
import { createJsonStore } from '../lib/json-store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const dbFile = path.join(root, 'data', 'bookings.local.json');

const store = createJsonStore(dbFile, process.env.ADMIN_PASSWORD_HASH || '');
const handlers = createHandlers(store);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function send(res, status, body, contentType = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
  if (Buffer.isBuffer(body) || typeof body === 'string') return res.end(body);
  return res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const ip = req.socket.remoteAddress || 'local';

    if (url.pathname === '/api/open-days' && req.method === 'GET') {
      const r = await handlers.openDays();
      return send(res, r.status, r.body);
    }
    if (url.pathname === '/api/availability' && req.method === 'GET') {
      const r = await handlers.availability({ date: url.searchParams.get('date') });
      return send(res, r.status, r.body);
    }
    if (url.pathname === '/api/book' && req.method === 'POST') {
      const r = await handlers.book(await readBody(req));
      return send(res, r.status, r.body);
    }
    if (url.pathname === '/api/bookings' && req.method === 'GET') {
      const r = await handlers.listBookings();
      return send(res, r.status, r.body);
    }
    if (url.pathname === '/api/verify-password' && req.method === 'POST') {
      const r = await handlers.verifyPassword(await readBody(req), ip);
      return send(res, r.status, r.body);
    }
    if (url.pathname === '/api/cancel' && req.method === 'POST') {
      const r = await handlers.cancel(await readBody(req), ip);
      return send(res, r.status, r.body);
    }

    // Arquivos estáticos (public/)
    let filePath = path.join(publicDir, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
    if (!filePath.startsWith(publicDir)) return send(res, 403, { error: 'Acesso negado.' });
    try {
      const data = await fs.readFile(filePath);
      return send(res, 200, data, MIME[path.extname(filePath)] || 'application/octet-stream');
    } catch {
      return send(res, 404, { error: 'Não encontrado.' }, 'text/plain; charset=utf-8');
    }
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: 'Erro interno do servidor.' });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Jack Barbearia (modo local) em http://localhost:${PORT}`);
  console.log(`Banco local: ${dbFile}`);
  console.log(
    process.env.ADMIN_PASSWORD_HASH
      ? 'Cancelamento com senha: ATIVO (hash via ADMIN_PASSWORD_HASH).'
      : 'Cancelamento com senha: DESATIVADO (defina ADMIN_PASSWORD_HASH para testar).',
  );
});
