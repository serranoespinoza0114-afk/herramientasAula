// Calendario mensual con los eventos de la institución y de la sección elegida.
import * as store from '../store.js';
import { t, locale } from '../i18n.js';
import { esc, ic, el, onTap } from '../ui.js';
import { today, visible, covers, eventCard, longDate, typeColor, cap } from '../calendar.js';
import { changed } from './random.js';

export function calendar(root) {
  const t0 = today();
  let y = +t0.slice(0, 4), m = +t0.slice(5, 7), sel = t0;

  function render() {
    const s = store.get();
    const evs = s.events.filter((e) => visible(e, s.selectedSection));
    const now = today();
    const first = new Date(Date.UTC(y, m - 1, 1));
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const offset = (first.getUTCDay() + 6) % 7; // la semana inicia el lunes
    const weeks = Math.ceil((offset + days) / 7);
    const title = cap(first.toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }));
    const wd = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(locale(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase());
    let cells = '';
    for (let i = 0; i < weeks * 7; i++) {
      const d = i - offset + 1;
      if (d < 1 || d > days) { cells += '<div></div>'; continue; }
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const list = evs.filter((e) => covers(e, iso));
      cells += `<button data-day="${iso}" style="border:2px solid ${iso === now ? 'var(--p)' : 'transparent'};border-radius:14px;background:${iso === sel ? 'var(--tint)' : 'var(--alt)'};padding:8px;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;min-height:0">
        <b style="font-weight:600;color:${i % 7 >= 5 ? 'var(--muted)' : 'var(--ink)'}">${d}</b>
        <span style="display:flex;gap:4px">${list.slice(0, 4).map((e) => `<i style="width:10px;height:10px;border-radius:50%;background:${typeColor(e.type)}"></i>`).join('')}</span></button>`;
    }
    const dayEvs = evs.filter((e) => covers(e, sel));
    root.innerHTML = `<div class="tool" style="flex-direction:row;gap:24px">
      <div class="col" style="flex:1.3 1 0;min-width:0">
        <div class="row nowrap"><button class="ibtn" data-prev aria-label="${esc(t('Mes anterior', 'Previous month'))}">${ic('chevron_left')}</button>
          <div class="grow" style="text-align:center;font:800 28px var(--display);">${esc(title)}</div>
          <button class="ibtn" data-next aria-label="${esc(t('Mes siguiente', 'Next month'))}">${ic('chevron_right')}</button></div>
        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;text-align:center" class="small muted">${wd.map((w) => `<span>${esc(w)}</span>`).join('')}</div>
        <div class="grow" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:repeat(${weeks},minmax(0,1fr));gap:6px">${cells}</div>
      </div>
      <div class="col scroll" style="flex:1 1 0;min-width:0">
        <div style="font:700 22px var(--display)">${esc(longDate(sel))}</div>
        ${dayEvs.length ? dayEvs.map((e) => eventCard(e) + `<div class="row small muted"><i style="width:12px;height:12px;border-radius:50%;background:${typeColor(e.type)}"></i>${esc(e.type)}${e.section !== store.ALL ? ' · ' + esc(e.section) : ''}</div>`).join('')
          : `<p class="muted">${esc(t('Sin eventos este día.', 'No events this day.'))}</p>`}
      </div></div>`;
    onTap(root.querySelector('[data-prev]'), () => { m--; if (m < 1) { m = 12; y--; } render(); });
    onTap(root.querySelector('[data-next]'), () => { m++; if (m > 12) { m = 1; y++; } render(); });
    root.querySelectorAll('[data-day]').forEach((b) => onTap(b, () => { sel = b.dataset.day; render(); }));
  }
  render();
  return { refresh: (s, prev) => { if (changed(s, prev, 'language', 'events', 'selectedSection')) render(); } };
}
