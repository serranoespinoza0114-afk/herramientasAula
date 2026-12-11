// Calendario: filtros por sección, panel lateral plegable, campana y tarjetas de eventos.
import * as store from './store.js';
import { parts } from './time.js';
import { t, getLang, locale } from './i18n.js';
import { esc, ic, el, dialog, onTap } from './ui.js';
import { sound } from './sound.js';

export const today = () => parts(store.get().institution.timeZone).iso;
export const visible = (e, section) => e.section === store.ALL || e.section?.toLowerCase() === 'todas' || e.section === section;
export const covers = (e, iso) => iso >= e.start && iso <= (e.end || e.start);
export const eventsOn = (iso, s = store.get()) => s.events.filter((e) => visible(e, s.selectedSection) && covers(e, iso));
export const upcoming = (iso, n, s = store.get()) => s.events.filter((e) => visible(e, s.selectedSection) && e.start > iso).sort((a, b) => a.start.localeCompare(b.start)).slice(0, n);
export function countdown(iso, s = store.get()) {
  const e = s.events.filter((x) => x.countdown && visible(x, s.selectedSection) && x.start > iso).sort((a, b) => a.start.localeCompare(b.start))[0];
  return e ? { e, days: Math.round((Date.parse(e.start) - Date.parse(iso)) / 86400000) } : null;
}
const IMAGES = new Set(['evento', 'feriado', 'vacaciones', 'examen', 'graduacion', 'acto_civico', 'proyecto', 'feria_cientifica', 'deporte', 'cultura', 'reunion', 'entrega_notas', 'bienvenida', 'fiesta', 'faroles', 'capacitacion', 'lecciones_suspendidas', 'matricula', 'efemeride', 'dia_indigena', 'antorcha', 'dia_maestro', 'dia_nino', 'dia_libro', 'dia_arbol']);
export const imageFor = (key) => `img/cal/${IMAGES.has(key) ? key : 'evento'}.svg`;

const fmt = (iso, opts) => new Date(iso + 'T12:00:00Z').toLocaleDateString(locale(), { timeZone: 'UTC', ...opts });
export const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
export const longDate = (iso) => cap(fmt(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
export const shortMonth = (iso) => fmt(iso, { month: 'short' }).replace('.', '').toUpperCase();

export function typeColor(type = '') {
  const k = type.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  return { feriado: '#E5484D', efemeride: '#D97706', evaluacion: '#6D4BC2', vacaciones: '#0891B2', reunion: '#4F46E5',
    'lecciones suspendidas': '#64748B', 'capacitacion docente': '#0F766E', 'actividad institucional': '#12706A' }[k] || '#475569';
}

export const eventCard = (e) => `
  <article class="ev-card">
    <img src="${imageFor(e.image)}" alt="">
    <div class="in"><b>${esc(e.title)}</b>${e.description ? `<p>${esc(e.description)}</p>` : ''}</div>
  </article>`;

export function renderPanel() {
  const s = store.get();
  const aside = document.getElementById('cal');
  const iso = today();
  const cd = countdown(iso);
  aside.classList.toggle('closed', !s.calendarOpen);
  if (!s.calendarOpen) {
    aside.innerHTML = `<div class="cal-mini">
      <button class="ibtn tint" style="width:64px;height:64px" aria-label="${esc(t('Mostrar calendario', 'Show calendar'))}" data-toggle>${ic('chevron_left')}</button>
      <span class="ico l" style="color:var(--p)">${''}</span>
      ${cd ? `<b>${cd.days}</b><span class="small muted">${esc(t('días', 'days'))}</span>` : ''}
    </div>`;
    aside.querySelector('.ico.l').innerHTML = ic('tool_calendario');
  } else {
    const todays = eventsOn(iso);
    const ups = upcoming(iso, 4);
    aside.innerHTML = `
      <button class="cal-tab" data-toggle aria-label="${esc(t('Ocultar calendario', 'Hide calendar'))}">${ic('chevron_right')}</button>
      <div class="cal-in">
        <div class="cal-head"><h2>${esc(t('Hoy', 'Today'))}</h2>
          <span class="chip">${esc(s.selectedSection ? t(`Todas + ${s.selectedSection}`, `All + ${s.selectedSection}`) : t('Institución', 'School'))}</span></div>
        ${todays.length ? todays.slice(0, 2).map(eventCard).join('') : `<p class="muted" style="margin:0">${esc(t('No hay eventos hoy.', 'No events today.'))}</p>`}
        ${cd ? `<div class="countdown"><b>${cd.days}</b><span>${esc(cd.days === 1 ? t('día para ', 'day until ') : t('días para ', 'days until '))}${esc(cd.e.title)}</span></div>` : ''}
        <div>
          <div style="font:700 20px var(--display);margin-bottom:8px">${esc(t('Próximos eventos', 'Upcoming events'))}</div>
          ${ups.map((e) => `<div class="up"><div class="date"><b>${+e.start.slice(8)}</b><small>${esc(shortMonth(e.start))}</small></div>
            <div class="tx"><b>${esc(e.title)}</b><span>${esc([e.type, e.section !== store.ALL ? e.section : ''].filter(Boolean).join(' · '))}</span></div></div>`).join('')}
        </div>
      </div>`;
  }
  onTap(aside.querySelector('[data-toggle]'), () => store.update((x) => ({ calendarOpen: !x.calendarOpen })));
}

export function todayDialog() {
  const evs = eventsOn(today());
  dialog(t('Eventos de hoy', 'Today\'s events'),
    evs.length ? `<div class="col scroll" style="max-height:680px">${evs.map(eventCard).join('')}</div>` : `<p class="muted">${esc(t('No hay eventos hoy.', 'No events today.'))}</p>`,
    [{ label: t('Cerrar', 'Close'), kind: 'sec' }]);
}
