// Testes das Netlify Functions (mesmas regras da Vercel, outro adaptador).
// Uso:  npm run netlify:test
// Usa o banco em arquivo JSON (LOCAL_JSON_STORE=1), nunca o Neon.
// Verifica: open-days, disponibilidade, reserva, trava de horário duplicado
// (409), agenda sem nomes, senha errada (401) e cancelamento liberando o
// horário, além de método errado (405) e banco não configurado (500).

import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import bcrypt from 'bcryptjs';
import { nextOpenDays } from '../lib/slots.js';

process.env.LOCAL_JSON_STORE = '1';
const dir = await mkdtemp(join(tmpdir(), 'jack-barbearia-netlify-test-'));
process.env.LOCAL_DB_FILE = join(dir, 'bookings.json');
process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash('senha-de-teste-123', 10);

const { handler: openDays } = await import('../netlify/functions/open-days.mjs');
const { handler: availability } = await import('../netlify/functions/availability.mjs');
const { handler: book } = await import('../netlify/functions/book.mjs');
const { handler: bookings } = await import('../netlify/functions/bookings.mjs');
const { handler: verifyPassword } = await import('../netlify/functions/verify-password.mjs');
const { handler: cancel } = await import('../netlify/functions/cancel.mjs');

const get = (queryStringParameters = {}) => ({
  httpMethod: 'GET', queryStringParameters, headers: {}, body: null,
});
const post = (body) => ({
  httpMethod: 'POST', queryStringParameters: {}, headers: {}, body: JSON.stringify(body),
});
const parse = (res) => JSON.parse(res.body);

const friday = nextOpenDays(6).find((d) => d.weekday === 5);
assert.ok(friday, 'deve haver uma sexta nos próximos dias');
const date = friday.date;

// 1. open-days: 6 dias, só sextas e sábados.
let res = await openDays(get());
assert.equal(res.statusCode, 200);
assert.equal(parse(res).days.length, 6);
assert.ok(parse(res).days.every((d) => [5, 6].includes(d.weekday)));

// 2. Método errado: POST em open-days dá 405.
res = await openDays(post({}));
assert.equal(res.statusCode, 405);

// 3. Disponibilidade inicial: 21 slots na sexta, todos livres.
res = await availability(get({ date }));
assert.equal(res.statusCode, 200);
assert.equal(parse(res).slots.length, 21, 'sexta tem 21 slots (09:00–19:00)');
assert.ok(parse(res).slots.every((s) => s.available));

// 4. Reserva válida: 201 + link do WhatsApp com nome e serviço.
res = await book(post({ date, time: '10:00', service: 'Nevou', clientName: 'Maria Teste' }));
assert.equal(res.statusCode, 201);
assert.ok(parse(res).whatsappUrl.startsWith('https://wa.me/5516981932880?text='));
assert.ok(decodeURIComponent(parse(res).whatsappUrl).includes('Maria Teste'));
const bookingId = parse(res).booking.id;

// 5. O horário fica indisponível para todo mundo.
res = await availability(get({ date }));
assert.equal(parse(res).slots.find((s) => s.time === '10:00').available, false);
assert.equal(parse(res).slots.find((s) => s.time === '10:30').available, true);

// 6. Segunda reserva no mesmo horário é rejeitada (409).
res = await book(post({ date, time: '10:00', service: 'Corte', clientName: 'Outro Cliente' }));
assert.equal(res.statusCode, 409);

// 7. A agenda NÃO devolve o nome dos clientes.
res = await bookings(get());
assert.equal(res.statusCode, 200);
assert.equal(parse(res).bookings.length, 1);
assert.equal(parse(res).bookings[0].service, 'Nevou');
assert.equal('clientName' in parse(res).bookings[0], false);
assert.equal('client_name' in parse(res).bookings[0], false);

// 8. Senha errada não cancela (401) e não libera o horário.
res = await cancel(post({ id: bookingId, password: 'senha-errada' }));
assert.equal(res.statusCode, 401);
res = await availability(get({ date }));
assert.equal(parse(res).slots.find((s) => s.time === '10:00').available, false);

// 9. Senha certa libera e cancela, liberando o horário.
res = await verifyPassword(post({ password: 'senha-de-teste-123' }));
assert.equal(parse(res).ok, true);
res = await cancel(post({ id: bookingId, password: 'senha-de-teste-123' }));
assert.equal(res.statusCode, 200);
res = await availability(get({ date }));
assert.equal(parse(res).slots.find((s) => s.time === '10:00').available, true);

// 10. Sem banco configurado, a reserva dá 500 (processo separado, sem env).
const cleanEnv = { ...process.env };
delete cleanEnv.LOCAL_JSON_STORE;
delete cleanEnv.LOCAL_DB_FILE;
delete cleanEnv.ADMIN_PASSWORD_HASH;
delete cleanEnv.POSTGRES_URL;
delete cleanEnv.DATABASE_URL;
const noDb = spawnSync(process.execPath, ['--input-type=module', '-e', `
  const { handler } = await import('./netlify/functions/book.mjs');
  const res = await handler({ httpMethod: 'POST', queryStringParameters: {}, headers: {}, body: JSON.stringify({ date: '${date}', time: '10:00', service: 'Corte', clientName: 'Teste' }) });
  console.log(res.statusCode);
`], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8', env: cleanEnv });
assert.equal(noDb.stdout.trim(), '500', `sem POSTGRES_URL, book deve dar 500 (saiu: ${noDb.stdout.trim()} ${noDb.stderr})`);

await rm(dir, { recursive: true, force: true });
console.log('✅ Testes das Netlify Functions passaram (10 verificações).');
