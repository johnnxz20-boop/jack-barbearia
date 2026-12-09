// Banco de produção: Postgres (Neon, plano gratuito).
// Conexão via POSTGRES_URL ou DATABASE_URL (variável de ambiente na Netlify ou na Vercel).
// A senha de cancelamento NUNCA fica neste arquivo: ela é guardada como hash
// bcrypt na variável de ambiente ADMIN_PASSWORD_HASH (ver scripts/hash-password.mjs).

import pg from 'pg';
import bcrypt from 'bcryptjs';

const connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('Defina POSTGRES_URL (ou DATABASE_URL) nas variáveis de ambiente.');
}

const pool = new pg.Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 5,
});

let schemaReady = false;

async function ensureSchema() {
  if (schemaReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bookings (
      id SERIAL PRIMARY KEY,
      date DATE NOT NULL,
      time VARCHAR(5) NOT NULL,
      service VARCHAR(50) NOT NULL DEFAULT 'Corte',
      client_name VARCHAR(60) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (date, time)
    );
  `);
  schemaReady = true;
}

function toISODate(value) {
  // pg devolve DATE como objeto Date; normaliza para YYYY-MM-DD.
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export const postgresStore = {
  async getBookedTimes(date) {
    await ensureSchema();
    const { rows } = await pool.query('SELECT time FROM bookings WHERE date = $1', [date]);
    return rows.map((r) => r.time);
  },

  async createBooking({ date, time, service, clientName }) {
    await ensureSchema();
    const { rows } = await pool.query(
      `INSERT INTO bookings (date, time, service, client_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (date, time) DO NOTHING
       RETURNING id, date, time, service`,
      [date, time, service, clientName],
    );
    if (!rows.length) return null; // horário já reservado (trava única)
    const row = rows[0];
    return { id: row.id, date: toISODate(row.date), time: row.time, service: row.service };
  },

  async listBookings() {
    await ensureSchema();
    // Nunca devolve client_name: a agenda mostra só hora e serviço.
    const { rows } = await pool.query(
      `SELECT id, date, time, service FROM bookings
       WHERE date >= CURRENT_DATE ORDER BY date ASC, time ASC LIMIT 100`,
    );
    return rows.map((r) => ({ id: r.id, date: toISODate(r.date), time: r.time, service: r.service }));
  },

  async deleteBooking(id) {
    await ensureSchema();
    const { rowCount } = await pool.query('DELETE FROM bookings WHERE id = $1', [id]);
    return rowCount > 0;
  },

  async verifyAdmin(password) {
    const hash = process.env.ADMIN_PASSWORD_HASH;
    if (!hash || !password) return false;
    try {
      return await bcrypt.compare(password, hash);
    } catch {
      return false;
    }
  },
};
