// POST /api/verify-password { password } -> { ok }
// A senha é comparada com o hash (bcrypt) SÓ no servidor.
import { netlifyHandler, parseBody } from '../../lib/netlify-adapter.mjs';

export const handler = netlifyHandler('verifyPassword', 'POST', parseBody);
