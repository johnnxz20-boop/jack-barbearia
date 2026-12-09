// Adaptador Netlify Functions -> lib/handlers.js (as mesmas regras da Vercel).
// Cada função em netlify/functions/*.mjs é só uma linha fina que chama
// netlifyHandler() com a rota e o método. O front continua chamando
// /api/* e o netlify.toml redireciona para /.netlify/functions/*.
//
// Banco: em produção usa o Postgres (Neon) via POSTGRES_URL, igual à Vercel.
// Sem POSTGRES_URL, devolve 500 com mensagem clara — nunca cai em silêncio
// para um banco efêmero em produção. Para testes locais, defina
// LOCAL_JSON_STORE=1 para usar o banco em arquivo JSON (data/bookings.local.json),
// igual ao servidor local (scripts/dev.mjs).

import path from 'node:path';
import { createHandlers } from './handlers.js';

function dummyStore() {
  const err = () => {
    throw new Error('Banco não configurado. Defina POSTGRES_URL nas variáveis de ambiente da Netlify.');
  };
  return {
    getBookedTimes: err,
    createBooking: err,
    listBookings: err,
    deleteBooking: err,
    verifyAdmin: err,
  };
}

async function getStore() {
  if (process.env.POSTGRES_URL || process.env.DATABASE_URL) {
    const { postgresStore } = await import('./postgres-store.js');
    return postgresStore;
  }
  if (process.env.LOCAL_JSON_STORE === '1') {
    const { createJsonStore } = await import('./json-store.js');
    const file = process.env.LOCAL_DB_FILE
      || path.join(process.cwd(), 'data', 'bookings.local.json');
    return createJsonStore(file, process.env.ADMIN_PASSWORD_HASH || '');
  }
  return null;
}

let cached = null;

async function getHandlers() {
  if (cached) return cached;
  const store = await getStore();
  cached = { store, handlers: createHandlers(store ?? dummyStore()) };
  return cached;
}

export function jsonResponse(status, body) {
  return {
    statusCode: status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

export function parseBody(event) {
  if (!event.body) return {};
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function clientIp(event) {
  const headers = event.headers || {};
  return (headers['x-forwarded-for'] || headers['x-nf-client-connection-ip'] || '')
    .split(',')[0].trim() || 'unknown';
}

/**
 * Cria o handler de uma Netlify Function.
 * @param {string} route - nome do handler em lib/handlers.js
 * @param {string} method - 'GET' ou 'POST'
 * @param {(event: object) => any} getArgs - extrai os argumentos do evento
 */
export function netlifyHandler(route, method, getArgs) {
  return async (event) => {
    try {
      if ((event.httpMethod || 'GET').toUpperCase() !== method) {
        return jsonResponse(405, { error: `Use ${method}.` });
      }
      const { store, handlers } = await getHandlers();
      // open-days não precisa do banco; as demais rotas precisam.
      if (route !== 'openDays' && !store) {
        return jsonResponse(500, {
          error: 'Banco não configurado. Defina POSTGRES_URL nas variáveis de ambiente da Netlify.',
        });
      }
      const result = await handlers[route](getArgs(event), clientIp(event));
      return jsonResponse(result.status, result.body);
    } catch (err) {
      console.error(err);
      return jsonResponse(500, { error: 'Erro interno do servidor.' });
    }
  };
}
