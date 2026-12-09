// POST /api/cancel { id, password }
// A senha é conferida de novo no servidor antes de apagar a reserva.
import { handlers, json, methodNotAllowed, readBody, clientIp } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
  const body = await readBody(req);
  const result = await handlers.cancel(body, clientIp(req));
  return json(res, result.status, result.body);
}
