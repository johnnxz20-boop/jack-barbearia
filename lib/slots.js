// Regras fixas da Jack Barbearia — compartilhadas pelo front, pela API e pelo
// servidor local de testes. Não há preço aqui: valores são confirmados no
// WhatsApp, como no site original.

export const WHATSAPP_NUMBER = '5516981932880'; // (16) 98193-2880
export const WHATSAPP_DISPLAY = '(16) 98193-2880';

// Serviços (mesmos nomes e descrições do site público).
export const SERVICES = [
  { id: 'Corte', desc: 'Corte social ou na tesoura/máquina, do seu jeito.' },
  { id: 'Degradê', desc: 'Fade limpo e bem marcado, acabamento na navalha.' },
  { id: 'Barba', desc: 'Barba desenhada e alinhada, com toalha quente.' },
  { id: 'Corte + Barba', desc: 'O combo completo pra sair renovado.' },
  { id: 'Sobrancelha', desc: 'Design e alinhamento da sobrancelha.' },
  { id: 'Nevou', desc: 'Descoloração platinada, o famoso nevou bem branquinho.' },
  { id: 'Alisamento', desc: 'Alisamento capilar pra deixar o fio liso, alinhado e sem frizz.' },
  { id: 'Luzes', desc: 'Luzes pra iluminar o visual, com mechas bem marcadas.' },
];

export const SERVICE_IDS = SERVICES.map((s) => s.id);

// Horários fixos: sexta 09:00–19:30, sábado 08:00–18:00, slots de 30 min.
// O último slot começa 30 min antes do fechamento.
export const OPENING = {
  5: { start: '09:00', end: '19:30', label: 'Sexta-feira' }, // 5 = sexta
  6: { start: '08:00', end: '18:00', label: 'Sábado' }, // 6 = sábado
};

export const WEEKDAY_LABEL = { 5: 'Sexta-feira', 6: 'Sábado' };

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function toHHMM(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/** Slots de 30 min de um dia da semana (5 = sexta, 6 = sábado). */
export function slotsForWeekday(dow) {
  const rule = OPENING[dow];
  if (!rule) return [];
  const slots = [];
  for (let t = toMinutes(rule.start); t + 30 <= toMinutes(rule.end); t += 30) {
    slots.push(toHHMM(t));
  }
  return slots;
}

/** Data local em YYYY-MM-DD (sem depender de fuso UTC). */
export function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateBR(key) {
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

/** Próximos N dias de atendimento (sextas e sábados), a partir de hoje. */
export function nextOpenDays(count = 6) {
  const days = [];
  const d = new Date();
  while (days.length < count) {
    const dow = d.getDay();
    if (OPENING[dow]) {
      days.push({ date: dateKey(d), weekday: dow, label: WEEKDAY_LABEL[dow] });
    }
    d.setDate(d.getDate() + 1);
  }
  return days;
}

/** Valida um pedido de reserva. Devolve string de erro ou null. */
export function validateBooking({ date, time, service, clientName }) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Escolha um dia válido.';
  const parsed = parseDateKey(date);
  if (Number.isNaN(parsed.getTime())) return 'Escolha um dia válido.';
  const dow = parsed.getDay();
  if (!OPENING[dow]) return 'Atendemos só às sextas e aos sábados.';
  const today = dateKey(new Date());
  if (date < today) return 'Escolha um dia futuro.';
  if (!slotsForWeekday(dow).includes(time)) return 'Escolha um horário válido.';
  if (!SERVICE_IDS.includes(service)) return 'Escolha um serviço válido.';
  const name = (clientName || '').trim();
  if (!name) return 'Digite seu nome para confirmar o agendamento.';
  if (name.length > 60) return 'O nome deve ter no máximo 60 caracteres.';
  return null;
}

/** Mensagem exata de confirmação do WhatsApp (igual à do site público). */
export function whatsappMessage({ service, date, time, clientName }) {
  const parsed = parseDateKey(date);
  const dayLabel = WEEKDAY_LABEL[parsed.getDay()];
  return `Olá! Meu nome é ${clientName.trim()}. Quero confirmar meu agendamento: ${service} — ${dayLabel}, ${formatDateBR(date)}, às ${time}.`;
}

export function whatsappUrl(booking) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappMessage(booking))}`;
}
