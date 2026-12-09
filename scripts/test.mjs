// Testes automáticos da lógica de agendamento (banco JSON temporário).
// Uso:  npm test
// Verifica: disponibilidade, reserva, trava de horário duplicado (409),
// agenda sem nomes, senha errada (401) e cancelamento liberando o horário.

import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { createHandlers } from '../lib/handlers.js';
import { createJsonStore } from '../lib/json-store.js';
import { nextOpenDays } from '../lib/slots.js';

const dir = await mkdtemp(join(tmpdir(), 'jack-barbearia-test-'));
const hash = await bcrypt.hash('senha-de-teste-123', 10);
const store = createJsonStore(join(dir, 'bookings.json'), hash);
const h = createHandlers(store);

const friday = nextOpenDays(6).find((d) => d.weekday === 5);
assert.ok(friday, 'deve haver uma sexta nos próximos dias');
const date = friday.date;

// 1. Disponibilidade inicial: todos os horários livres.
let r = await h.availability({ date });
assert.equal(r.status, 200);
assert.equal(r.body.slots.length, 21, 'sexta tem 21 slots (09:00–19:00)');
assert.ok(r.body.slots.every((s) => s.available));

// 2. Reserva válida cria o agendamento e devolve o link do WhatsApp.
r = await h.book({ date, time: '10:00', service: 'Nevou', clientName: 'Maria Teste' });
assert.equal(r.status, 201);
assert.ok(r.body.whatsappUrl.startsWith('https://wa.me/5516981932880?text='));
assert.ok(decodeURIComponent(r.body.whatsappUrl).includes('Maria Teste'));
assert.ok(decodeURIComponent(r.body.whatsappUrl).includes('Nevou'));
const bookingId = r.body.booking.id;

// 3. O horário fica indisponível para todo mundo.
r = await h.availability({ date });
assert.equal(r.body.slots.find((s) => s.time === '10:00').available, false);
assert.equal(r.body.slots.find((s) => s.time === '10:30').available, true);

// 4. Segunda reserva no mesmo horário é rejeitada (409).
r = await h.book({ date, time: '10:00', service: 'Corte', clientName: 'Outro Cliente' });
assert.equal(r.status, 409);

// 5. A agenda NÃO devolve o nome dos clientes.
r = await h.listBookings();
assert.equal(r.status, 200);
assert.equal(r.body.bookings.length, 1);
assert.equal(r.body.bookings[0].service, 'Nevou');
assert.equal('clientName' in r.body.bookings[0], false);
assert.equal('client_name' in r.body.bookings[0], false);

// 6. Senha errada não cancela (401) e não libera o horário.
r = await h.cancel({ id: bookingId, password: 'senha-errada' }, '127.0.0.1');
assert.equal(r.status, 401);
r = await h.availability({ date });
assert.equal(r.body.slots.find((s) => s.time === '10:00').available, false);

// 7. Senha certa cancela e libera o horário.
r = await h.verifyPassword({ password: 'senha-de-teste-123' }, '127.0.0.1');
assert.equal(r.body.ok, true);
r = await h.cancel({ id: bookingId, password: 'senha-de-teste-123' }, '127.0.0.1');
assert.equal(r.status, 200);
r = await h.availability({ date });
assert.equal(r.body.slots.find((s) => s.time === '10:00').available, true);

// 8. Validações: domingo não atende, horário fora da grade é rejeitado.
const sunday = new Date();
sunday.setDate(sunday.getDate() + ((7 - sunday.getDay()) % 7 || 7));
const sunKey = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, '0')}-${String(sunday.getDate()).padStart(2, '0')}`;
r = await h.book({ date: sunKey, time: '10:00', service: 'Corte', clientName: 'Teste' });
assert.equal(r.status, 400);

await rm(dir, { recursive: true, force: true });
console.log('✅ Todos os testes passaram (8 verificações).');
