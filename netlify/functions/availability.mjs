// GET /api/availability?date=AAAA-MM-DD
import { netlifyHandler } from '../../lib/netlify-adapter.mjs';

export const handler = netlifyHandler(
  'availability',
  'GET',
  (event) => ({ date: event.queryStringParameters?.date }),
);
