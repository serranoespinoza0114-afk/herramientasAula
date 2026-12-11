// Hora de internet. Un navegador no puede consultar NTP directamente, así que se toma
// la hora del servidor web (encabezado Date) y se compensa el tiempo de ida y vuelta.
// Sin conexión, se usa la última diferencia guardada.
const KEY = 'asi-aprendemos-hora';
let offset = 0;
let status = 'panel'; // 'internet' | 'guardada' | 'panel'
const subs = new Set();

export const now = () => Date.now() + offset;
export const getStatus = () => status;
export const onStatus = (fn) => subs.add(fn);

async function sample() {
  const t0 = Date.now();
  const res = await fetch(`./?hora=${t0}`, { method: 'HEAD', cache: 'no-store' });
  const t1 = Date.now();
  const date = res.headers.get('date');
  if (!date) throw new Error('sin encabezado Date');
  const server = Date.parse(date);
  // El encabezado tiene precisión de 1 s: se suma medio segundo como valor esperado.
  return { offset: server + 500 - (t0 + (t1 - t0) / 2), rtt: t1 - t0 };
}

async function sync() {
  try {
    const samples = [];
    for (let i = 0; i < 3; i++) samples.push(await sample());
    samples.sort((a, b) => a.rtt - b.rtt);
    offset = samples[0].offset;
    status = 'internet';
    localStorage.setItem(KEY, String(offset));
  } catch {
    // se mantiene la diferencia anterior
  }
  subs.forEach((f) => f(status));
}

export function start() {
  const saved = Number(localStorage.getItem(KEY));
  if (Number.isFinite(saved) && localStorage.getItem(KEY) !== null) { offset = saved; status = 'guardada'; }
  sync();
  setInterval(sync, 60 * 60 * 1000);
  addEventListener('online', sync);
}

/** Partes de la fecha y hora en la zona horaria de la institución. */
export function parts(tz, ms = now()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second, iso: `${p.year}-${p.month}-${p.day}` };
}
