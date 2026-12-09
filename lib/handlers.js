// Lógica da API, independente do banco.
// O `store` precisa implementar:
//   getBookedTimes(date) -> string[]           (horários já ocupados no dia)
//   createBooking({date,time,service,clientName}) -> booking | null
//       (null quando o horário já foi reservado — a trava é o UNIQUE(date,time))
//   listBookings() -> [{id,date,time,service}] (a partir de hoje, sem nomes)
//   deleteBooking(id) -> boolean
//   verifyAdmin(password) -> boolean           (comparado só no servidor)
//
// Nenhum handler devolve client_name: o nome só aparece na mensagem do
// WhatsApp, nunca na agenda nem na disponibilidade.

import {
  dateKey,
  formatDateBR,
  nextOpenDays,
  parseDateKey,
  slotsForWeekday,
  validateBooking,
  whatsappUrl,
  WEEKDAY_LABEL,
} from './slots.js';

// Anti-força-bruta simples (melhor esforço, por instância do servidor):
// no máximo 10 tentativas de senha a cada 5 minutos por IP.
const attempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 5 * 60 * 1000);
  attempts.set(ip, list);
  return list.length >= 10;
}
function registerAttempt(ip) {
  const list = attempts.get(ip) || [];
  list.push(Date.now());
  attempts.set(ip, list);
}

export function createHandlers(store) {
  return {
    // GET /api/availability?date=YYYY-MM-DD
    async availability({ date }) {
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return { status: 400, body: { error: 'Informe uma data válida (AAAA-MM-DD).' } };
      }
      const dow = parseDateKey(date).getDay();
      const slots = slotsForWeekday(dow);
      if (!slots.length) {
        return { status: 400, body: { error: 'Atendemos só às sextas e aos sábados.' } };
      }
      const booked = new Set(await store.getBookedTimes(date));
      return {
        status: 200,
        body: {
          date,
          dateBR: formatDateBR(date),
          dayLabel: WEEKDAY_LABEL[dow],
          slots: slots.map((time) => ({ time, available: !booked.has(time) })),
        },
      };
    },

    // GET /api/open-days
    async openDays() {
      return { status: 200, body: { days: nextOpenDays(6) } };
    },

    // POST /api/book { date, time, service, clientName }
    async book(payload) {
      const booking = {
        date: payload?.date,
        time: payload?.time,
        service: payload?.service,
        clientName: (payload?.clientName || '').trim(),
      };
      const error = validateBooking(booking);
      if (error) return { status: 400, body: { error } };

      const created = await store.createBooking(booking);
      if (!created) {
        // A trava UNIQUE(date, time) barrou a reserva duplicada.
        return { status: 409, body: { error: 'Esse horário acabou de ser reservado. Escolha outro, por favor.' } };
      }
      return {
        status: 201,
        body: {
          booking: { id: created.id, date: created.date, time: created.time, service: created.service },
          whatsappUrl: whatsappUrl(booking),
        },
      };
    },

    // GET /api/bookings — agenda, SEM o nome dos clientes.
    async listBookings() {
      const bookings = await store.listBookings();
      return { status: 200, body: { bookings } };
    },

    // POST /api/verify-password { password } -> { ok }
    async verifyPassword({ password }, ip) {
      if (tooManyAttempts(ip)) {
        return { status: 429, body: { ok: false, error: 'Muitas tentativas. Aguarde 5 minutos.' } };
      }
      const ok = await store.verifyAdmin(password || '');
      if (!ok) registerAttempt(ip);
      return { status: 200, body: { ok } };
    },

    // POST /api/cancel { id, password } — a senha é conferida de novo aqui.
    async cancel({ id, password }, ip) {
      if (tooManyAttempts(ip)) {
        return { status: 429, body: { ok: false, error: 'Muitas tentativas. Aguarde 5 minutos.' } };
      }
      if (!id) return { status: 400, body: { error: 'Informe o agendamento.' } };
      const ok = await store.verifyAdmin(password || '');
      if (!ok) {
        registerAttempt(ip);
        return { status: 401, body: { error: 'Senha incorreta.' } };
      }
      const deleted = await store.deleteBooking(id);
      if (!deleted) return { status: 404, body: { error: 'Agendamento não encontrado.' } };
      return { status: 200, body: { ok: true } };
    },
  };
}

// Usado pelo servidor local de testes (scripts/dev.mjs).
export { dateKey };
