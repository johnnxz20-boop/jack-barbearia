// GET /api/availability?date=YYYY-MM-DD
import { handlers, json, methodNotAllowed } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, 'GET');
  const result = await handlers.availability({ date: req.query.date });
  return json(res, result.status, result.body);
}
