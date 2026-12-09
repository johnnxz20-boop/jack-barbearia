// GET /api/bookings — agenda a partir de hoje, SEM o nome dos clientes.
import { handlers, json, methodNotAllowed } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, 'GET');
  const result = await handlers.listBookings();
  return json(res, result.status, result.body);
}
