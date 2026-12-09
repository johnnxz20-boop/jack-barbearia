// POST /api/book { date, time, service, clientName }
// Reserva o horário no banco (trava UNIQUE(date, time)) e devolve o link
// do WhatsApp com a mensagem de confirmação.
import { netlifyHandler, parseBody } from '../../lib/netlify-adapter.mjs';

export const handler = netlifyHandler('book', 'POST', parseBody);
