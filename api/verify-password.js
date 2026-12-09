// POST /api/verify-password { password } -> { ok }
// A senha é comparada com o hash (bcrypt) SÓ no servidor.
import { handlers, json, methodNotAllowed, readBody, clientIp } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
  const body = await readBody(req);
  const result = await handlers.verifyPassword(body, clientIp(req));
  return json(res, result.status, result.body);
}
