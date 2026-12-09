// GET /api/bookings — agenda a partir de hoje, SEM o nome dos clientes.
import { netlifyHandler } from '../../lib/netlify-adapter.mjs';

export const handler = netlifyHandler('listBookings', 'GET', () => undefined);
