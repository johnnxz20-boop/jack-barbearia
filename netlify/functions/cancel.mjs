// POST /api/cancel { id, password }
// A senha é conferida de novo no servidor antes de apagar a reserva.
import { netlifyHandler, parseBody } from '../../lib/netlify-adapter.mjs';

export const handler = netlifyHandler('cancel', 'POST', parseBody);
