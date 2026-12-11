// Concurso de repaso: tablero categorías × puntos, con puntaje por equipo.
import * as store from '../store.js';
import { t } from '../i18n.js';
import { sound } from '../sound.js';
import { esc, ic, el, onTap, fit } from '../ui.js';
import { changed } from './random.js';

export function quiz(root) {
  let used = new Set(), open = null, showAnswer = false;

  const board = () => {
    const groups = new Map();
    for (const q of store.get().questions) { if (!groups.has(q.category)) groups.set(q.category, []); groups.get(q.category).push(q); }
    return [...groups.entries()].slice(0, 5).map(([c, qs]) => [c, qs.slice(0, 5)]);
  };

  function render() {
    const s = store.get();
    const b = board();
    if (!b.length) {
      root.innerHTML = `<div class="tool" style="align-items:center;justify-content:center"><p class="muted">${esc(t('No hay preguntas. Cárgalas en Administración con el machote de preguntas.', 'No questions yet. Load them in Admin with the questions template.'))}</p></div>`;
      return;
    }
    if (open) {
      const [c, r] = open; const q = b[c][1][r]; const pts = (r + 1) * 100;
      root.innerHTML = `<div class="tool">
        <div style="font:700 22px var(--display);color:var(--p)">${esc(b[c][0])} · ${pts}</div>
        <div class="stage-box" style="flex-direction:column;gap:16px">
          <div class="grow" style="width:100%;display:flex;align-items:center;justify-content:center;min-height:0"><div class="fit" data-q style="color:var(--ink)"></div></div>
          ${showAnswer && q.answer ? `<div style="font:800 40px var(--display);color:var(--deep)">${esc(q.answer)}</div>` : ''}
        </div>
        ${showAnswer && s.teams.length ? `<div class="row nowrap" style="overflow-x:auto"><b>${esc(t(`Sumar ${pts} a:`, `Give ${pts} to:`))}</b>
          ${s.teams.map((tm, i) => `<button class="btn acc" data-team="${i}" style="height:60px">${esc(tm.name)}</button>`).join('')}</div>` : ''}
        <div class="row">
          <button class="btn" data-ans>${ic('eye')}${esc(showAnswer ? t('Ocultar respuesta', 'Hide answer') : t('Mostrar respuesta', 'Show answer'))}</button>
          <button class="btn sec" data-none>${esc(t('Nadie acertó', 'No one got it'))}</button>
          <button class="btn sec" data-back>${esc(t('Volver al tablero', 'Back to board'))}</button>
        </div></div>`;
      const qEl = root.querySelector('[data-q]'); qEl.textContent = q.text; requestAnimationFrame(() => fit(qEl, 72));
      const done = () => { used.add(`${c}-${r}`); open = null; showAnswer = false; render(); };
      onTap(root.querySelector('[data-ans]'), () => { showAnswer = !showAnswer; render(); });
      onTap(root.querySelector('[data-none]'), done, 'deny');
      onTap(root.querySelector('[data-back]'), () => { open = null; showAnswer = false; render(); });
      root.querySelectorAll('[data-team]').forEach((btn) => onTap(btn, () => {
        const i = +btn.dataset.team;
        done();
        store.update((x) => ({ teams: x.teams.map((tm, j) => (j === i ? { ...tm, points: tm.points + pts } : tm)) }));
      }, 'confirm'));
      return;
    }
    root.innerHTML = `<div class="tool">
      <div class="grow" style="display:grid;grid-template-columns:repeat(${b.length},minmax(0,1fr));grid-template-rows:auto repeat(5,minmax(0,1fr));gap:10px;grid-auto-flow:column">
        ${b.map(([cat, qs], c) => `<div style="border-radius:16px;background:var(--p);color:#fff;padding:12px;text-align:center;font:700 20px/1.15 var(--display)">${esc(cat)}</div>
          ${[0, 1, 2, 3, 4].map((r) => { const ok = r < qs.length; const done = used.has(`${c}-${r}`);
            return `<button data-cell="${c}-${r}" ${ok && !done ? '' : 'disabled'} style="border:0;border-radius:16px;background:${ok && !done ? 'var(--tint)' : 'var(--alt)'};font:800 34px var(--display);color:${done ? 'var(--line)' : 'var(--deep)'}">${ok ? (r + 1) * 100 : ''}</button>`; }).join('')}`).join('')}
      </div>
      <div class="row nowrap"><b class="grow">${s.teams.map((tm) => `${esc(tm.name)}: ${tm.points}`).join('&nbsp;&nbsp;&nbsp;')}</b>
        <button class="btn sec" data-new>${ic('reset')}${esc(t('Nuevo juego', 'New game'))}</button></div></div>`;
    root.querySelectorAll('[data-cell]').forEach((btn) => onTap(btn, () => { open = btn.dataset.cell.split('-').map(Number); render(); }, 'open'));
    onTap(root.querySelector('[data-new]'), () => { used = new Set(); render(); });
  }
  render();
  return {
    refresh: (s, prev) => { if (changed(s, prev, 'language', 'questions', 'teams')) { if (changed(s, prev, 'questions')) { used = new Set(); open = null; } render(); } },
    resize: () => fit(root.querySelector('[data-q]'), 72),
  };
}
