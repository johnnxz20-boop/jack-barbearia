-- Schema do banco (Postgres / Neon). Rode uma vez no SQL Editor do Neon.
-- A trava UNIQUE(date, time) é o que impede dois clientes de pegarem o
-- mesmo horário, mesmo que cliquem ao mesmo tempo.

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  date DATE NOT NULL,
  time VARCHAR(5) NOT NULL,
  service VARCHAR(50) NOT NULL DEFAULT 'Corte',
  client_name VARCHAR(60) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (date, time)
);

CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings (date);
