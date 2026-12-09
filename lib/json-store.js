// Banco local de testes: um arquivo JSON (data/bookings.local.json).
// Usado SOMENTE pelo servidor local (scripts/dev.mjs) e pelos testes
// (scripts/test.mjs). Em produção a Netlify/Vercel usa lib/postgres-store.js.

import { promises as fs } from 'node:fs';
import bcrypt from 'bcryptjs';

export function createJsonStore(filePath, adminPasswordHash = '') {
  async function load() {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const data = JSON.parse(raw);
      return Array.isArray(data.bookings) ? data : { bookings: [], nextId: 1 };
    } catch {
      return { bookings: [], nextId: 1 };
    }
  }

  async function save(data) {
    await fs.mkdir(new URL('.', `file://${filePath}`).pathname, { recursive: true }).catch(() => {});
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  return {
    async getBookedTimes(date) {
      const data = await load();
      return data.bookings.filter((b) => b.date === date).map((b) => b.time);
    },

    async createBooking({ date, time, service, clientName }) {
      const data = await load();
      if (data.bookings.some((b) => b.date === date && b.time === time)) return null;
      const booking = {
        id: data.nextId++,
        date,
        time,
        service,
        clientName,
        created_at: new Date().toISOString(),
      };
      data.bookings.push(booking);
      await save(data);
      return { id: booking.id, date, time, service };
    },

    async listBookings() {
      const data = await load();
      return data.bookings
        .filter((b) => b.date >= todayKey())
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
        .slice(0, 100)
        .map((b) => ({ id: b.id, date: b.date, time: b.time, service: b.service }));
    },

    async deleteBooking(id) {
      const data = await load();
      const before = data.bookings.length;
      data.bookings = data.bookings.filter((b) => String(b.id) !== String(id));
      if (data.bookings.length === before) return false;
      await save(data);
      return true;
    },

    async verifyAdmin(password) {
      if (!adminPasswordHash || !password) return false;
      try {
        return await bcrypt.compare(password, adminPasswordHash);
      } catch {
        return false;
      }
    },
  };
}
