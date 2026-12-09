// Helpers HTTP das funções serverless da Vercel.
import { createHandlers } from '../../lib/handlers.js';
import { postgresStore } from '../../lib/postgres-store.js';

export const handlers = createHandlers(postgresStore);

export function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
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

export function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
}

export function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed);
  json(res, 405, { error: `Use ${allowed}.` });
}
