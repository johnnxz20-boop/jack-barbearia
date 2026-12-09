// GET /api/open-days — próximos 6 dias de atendimento (sextas e sábados).
import { netlifyHandler } from '../../lib/netlify-adapter.mjs';

export const handler = netlifyHandler('openDays', 'GET', () => undefined);
