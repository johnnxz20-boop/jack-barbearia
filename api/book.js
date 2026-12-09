// POST /api/book { date, time, service, clientName }
// Reserva o horário no banco (trava UNIQUE(date, time)) e devolve o link
// do WhatsApp com a mensagem de confirmação.
import { handlers, json, methodNotAllowed, readBody } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
  const body = await readBody(req);
  const result = await handlers.book(body);
  return json(res, result.status, result.body);
}
