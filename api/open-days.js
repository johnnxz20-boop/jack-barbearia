// GET /api/open-days — próximos 6 dias de atendimento (sextas e sábados).
import { handlers, json, methodNotAllowed } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, 'GET');
  const result = await handlers.openDays();
  return json(res, result.status, result.body);
}
