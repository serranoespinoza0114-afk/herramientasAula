// Datos de la app, guardados en el navegador del panel (localStorage).
// Fase 2: este módulo se sincroniza con Firebase sin cambiar el resto de la app.
const KEY = 'asi-aprendemos-datos-v1';
export const ALL = 'Todas';

export const DEFAULTS = () => ({
  institution: { name: 'Liceo de ejemplo', room: 'Aula 12', primary: '#12706A', accent: '#F5C211', timeZone: 'America/Costa_Rica' },
  students: [],
  events: [],
  questions: [],
  favorites: [
    { name: 'Simulaciones PhET', url: 'https://phet.colorado.edu/es/simulations/browse' },
    { name: 'YouTube', url: 'https://www.youtube.com' },
  ],
  teams: [1, 2, 3, 4].map((n) => ({ name: `Equipo ${n}`, points: 0 })),
  agenda: [{ name: 'Bienvenida', minutes: 5 }, { name: 'Explicación', minutes: 15 }, { name: 'Práctica en parejas', minutes: 20 }, { name: 'Cierre', minutes: 5 }],
  savedScreens: [
    { name: 'Inicio de clase', tools: ['clock', 'agenda', 'symbols'] },
    { name: 'Trabajo en grupos', tools: ['teams', 'noise', 'clock'] },
    { name: 'Prueba corta', tools: ['clock', 'traffic'] },
    { name: 'Repaso con concurso', tools: ['quiz', 'score'] },
  ],
  selectedSection: null,
  language: 'es',
  clockStyle: 'clasico',
  adminPin: '1234',
  calendarOpen: true,
  noiseLimit: 0.6,
  timerMusic: true,
  uiSounds: true,
  seeded: false,
});

let state = DEFAULTS();
const listeners = new Set();

export const get = () => state;
export const on = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function update(fn) {
  const prev = state;
  state = { ...state, ...fn(state) };
  save();
  for (const l of listeners) l(state, prev);
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('No se pudo guardar', e); }
}

export async function load() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
  state = { ...DEFAULTS(), ...(saved || {}) };
  state.institution = { ...DEFAULTS().institution, ...(state.institution || {}) };
  if (!state.seeded) {
    const [events, questions] = await Promise.all([loadJson('data/calendario_2027.json'), loadJson('data/preguntas_ejemplo.json')]);
    state.events = events || [];
    state.questions = questions || [];
    state.seeded = true;
    save();
  }
  return state;
}

export async function loadJson(path) {
  try { const r = await fetch(path); return r.ok ? await r.json() : null; } catch { return null; }
}

const natural = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
export const sections = (s = state) => [...new Set(s.students.map((x) => x.section))].sort(natural.compare);
export const naturalCompare = natural.compare;
