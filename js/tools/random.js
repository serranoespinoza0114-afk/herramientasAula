// Selector, Equipos y Preguntas.
import * as store from '../store.js';
import { t } from '../i18n.js';
import { sound } from '../sound.js';
import { esc, ic, el, onTap, stepper, fit, shuffle, pick, roster, hasRoster } from '../ui.js';

export const changed = (s, prev, ...keys) => keys.some((k) => s[k] !== prev[k]);
export const TEAM_COLORS = ['#12706A', '#B8452A', '#1F4E8C', '#9A6A12', '#6D4BC2', '#0E7490', '#9D174D', '#3F6212'];

/** Aviso cuando no hay lista: se usan números del 1 al N. */
function noListRow(count, onCount) {
  const s = store.get();
  if (hasRoster(s)) return null;
  const row = el(`<div class="row nowrap"><p class="small muted grow" style="margin:0">${esc(s.selectedSection
    ? t('La sección no tiene lista: se usan números.', 'This section has no list: using numbers.')
    : t('Sin sección elegida: se usan números.', 'No section chosen: using numbers.'))}</p><span class="small muted">${esc(t('Estudiantes', 'Students'))}</span></div>`);
  row.append(stepper(count, 2, 60, onCount));
  return row;
}

// ---------------- Selector ----------------
export function selector(root) {
  let count = 30, used = [], absent = new Set(), shown = null, spinning = false, showAbsent = false, timer = null;

  function render() {
    const names = roster(store.get(), count);
    const avail = names.filter((n) => !absent.has(n) && !used.includes(n));
    root.innerHTML = `<div class="tool">
      <div data-nolist></div>
      <div class="stage-box"><div class="fit" data-name></div></div>
      <div class="row" style="justify-content:space-between">
        <b class="muted">${esc(t(`Quedan ${avail.length} de ${names.length - absent.size}`, `${avail.length} of ${names.length - absent.size} left`))}</b></div>
      <div class="row">
        <button class="btn big" data-pick ${avail.length && !spinning ? '' : 'disabled'}>${ic('shuffle')}${esc(t('Elegir', 'Pick'))}</button>
        <button class="btn big sec" data-reset>${ic('reset')}${esc(t('Reiniciar', 'Reset'))}</button>
        ${hasRoster(store.get()) ? `<button class="btn big sec" data-abs>${esc(t(`Ausentes (${absent.size})`, `Absent (${absent.size})`))}</button>` : ''}
      </div>
      ${showAbsent ? `<div class="row scroll" data-list style="max-height:220px"></div>` : ''}
    </div>`;
    const nl = noListRow(count, (v) => { count = v; used = []; render(); });
    if (nl) root.querySelector('[data-nolist]').replaceWith(nl); else root.querySelector('[data-nolist]').remove();
    const nameEl = root.querySelector('[data-name]');
    nameEl.textContent = shown ?? t('¿Quién sigue?', 'Who\'s next?');
    requestAnimationFrame(() => fit(nameEl, 200));
    root.querySelector('[data-pick]').addEventListener('click', () => spin(names));
    onTap(root.querySelector('[data-reset]'), () => { used = []; shown = null; render(); });
    const ab = root.querySelector('[data-abs]');
    if (ab) onTap(ab, () => { showAbsent = !showAbsent; render(); });
    const list = root.querySelector('[data-list]');
    if (list) for (const n of names) {
      const b = el(`<button class="pill" aria-pressed="${absent.has(n)}">${esc(n)}</button>`);
      onTap(b, () => { absent.has(n) ? absent.delete(n) : absent.add(n); render(); });
      list.append(b);
    }
  }

  function spin(names) {
    const pool = names.filter((n) => !absent.has(n) && !used.includes(n));
    if (!pool.length || spinning) return;
    spinning = true;
    const present = names.filter((n) => !absent.has(n));
    let i = 0;
    const nameEl = root.querySelector('[data-name]');
    root.querySelector('[data-pick]').disabled = true;
    const step = () => {
      if (i < 16) {
        nameEl.textContent = pick(present); nameEl.style.opacity = .55; fit(nameEl, 200);
        sound.play('tick'); i++;
        timer = setTimeout(step, 50 + i * 12);
      } else {
        shown = pick(pool); used.push(shown); spinning = false;
        sound.play('pick'); render();
      }
    };
    step();
  }

  render();
  return {
    refresh: (s, prev) => { if (changed(s, prev, 'language', 'selectedSection', 'students')) { if (changed(s, prev, 'selectedSection', 'students')) { used = []; absent = new Set(); shown = null; } render(); } },
    resize: () => fit(root.querySelector('[data-name]'), 200),
    destroy: () => clearTimeout(timer),
  };
}

// ---------------- Equipos ----------------
export function teams(root) {
  let count = 30, byTeams = true, n = 4, groups = [];

  function make() {
    const names = shuffle(roster(store.get(), count));
    const k = byTeams ? Math.min(n, names.length) : Math.max(1, Math.ceil(names.length / n));
    groups = Array.from({ length: k }, (_, i) => names.filter((_, j) => j % k === i));
    sound.play('pick');
    render();
  }

  function render() {
    root.innerHTML = `<div class="tool">
      <div data-nolist></div>
      <div class="row">
        <button class="pill" data-m="t" aria-pressed="${byTeams}">${esc(t('Número de equipos', 'Number of teams'))}</button>
        <button class="pill" data-m="m" aria-pressed="${!byTeams}">${esc(t('Integrantes por equipo', 'Members per team'))}</button>
        <span data-step></span>
        <button class="btn" data-make>${ic('shuffle')}${esc(t('Formar equipos', 'Make teams'))}</button>
      </div>
      <div class="grow scroll" data-out style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px;align-content:start"></div>
    </div>`;
    const nl = noListRow(count, (v) => { count = v; });
    if (nl) root.querySelector('[data-nolist]').replaceWith(nl); else root.querySelector('[data-nolist]').remove();
    root.querySelector('[data-step]').replaceWith(stepper(n, 2, 12, (v) => { n = v; }));
    root.querySelectorAll('[data-m]').forEach((b) => onTap(b, () => { byTeams = b.dataset.m === 't'; render(); }));
    root.querySelector('[data-make]').addEventListener('click', make);
    const out = root.querySelector('[data-out]');
    if (!groups.length) {
      out.style.display = 'flex'; out.style.alignItems = 'center'; out.style.justifyContent = 'center';
      out.innerHTML = `<p class="muted">${esc(t('Elige cómo formar los equipos y toca «Formar equipos».', 'Choose how to group and tap “Make teams”.'))}</p>`;
    } else {
      out.innerHTML = groups.map((g, i) => { const c = TEAM_COLORS[i % TEAM_COLORS.length]; return `
        <div style="border-radius:20px;padding:18px;background:${c}1A">
          <div style="font:700 22px var(--display);color:${c};margin-bottom:6px">${esc(t(`Equipo ${i + 1}`, `Team ${i + 1}`))}</div>
          ${g.map((m) => `<div style="font:600 19px/28px var(--body)">${esc(m)}</div>`).join('')}</div>`; }).join('');
    }
  }
  render();
  return { refresh: (s, prev) => { if (changed(s, prev, 'language', 'selectedSection', 'students')) { if (changed(s, prev, 'selectedSection', 'students')) groups = []; render(); } } };
}

// ---------------- Preguntas ----------------
export function questions(root) {
  let category = null, asked = new Set(), current = null, showAnswer = false, who = null;

  function next() {
    const qs = store.get().questions;
    const pool = qs.map((_, i) => i).filter((i) => category === null || qs[i].category === category);
    let options = pool.filter((i) => !asked.has(i));
    if (!options.length) { pool.forEach((i) => asked.delete(i)); options = pool; }
    if (!options.length) return;
    current = pick(options); asked.add(current); showAnswer = false; who = null;
    sound.play('pick'); render();
  }

  function render() {
    const s = store.get();
    const qs = s.questions;
    if (!qs.length) { root.innerHTML = `<div class="tool"><p class="muted">${esc(t('No hay preguntas. Cárgalas en Administración.', 'No questions yet. Load them in Admin.'))}</p></div>`; return; }
    const cats = [...new Set(qs.map((q) => q.category))];
    const q = current !== null ? qs[current] : null;
    root.innerHTML = `<div class="tool">
      <div class="row" data-cats></div>
      <div class="stage-box" style="flex-direction:column;gap:12px;align-items:stretch">
        ${q ? `<div style="font:700 22px var(--display);color:var(--p);text-align:left">${esc(q.category)}</div>` : ''}
        <div class="grow" style="display:flex;align-items:center;justify-content:center;min-height:0"><div class="fit" data-q style="color:var(--ink)"></div></div>
        ${q && showAnswer && q.answer ? `<div style="font:800 32px var(--display);color:var(--deep)">${esc(t('Respuesta: ', 'Answer: ') + q.answer)}</div>` : ''}
        ${who ? `<div style="font:700 24px var(--display)">${esc(t('Responde: ', 'Answers: ') + who)}</div>` : ''}
      </div>
      <div class="row">
        <button class="btn big" data-next>${ic('dice')}${esc(t('Otra pregunta', 'Next question'))}</button>
        <button class="btn big sec" data-ans ${q ? '' : 'disabled'}>${ic('eye')}${esc(showAnswer ? t('Ocultar respuesta', 'Hide answer') : t('Mostrar respuesta', 'Show answer'))}</button>
        ${hasRoster(s) ? `<button class="btn big sec" data-who>${ic('users')}${esc(t('¿Quién responde?', 'Who answers?'))}</button>` : ''}
      </div></div>`;
    const catsEl = root.querySelector('[data-cats]');
    for (const c of [null, ...cats]) {
      const b = el(`<button class="pill" aria-pressed="${category === c}">${esc(c ?? t('Todas', 'All'))}</button>`);
      onTap(b, () => { category = c; render(); });
      catsEl.append(b);
    }
    const qEl = root.querySelector('[data-q]');
    qEl.textContent = q ? q.text : t('Toca «Otra pregunta»', 'Tap “Next question”');
    requestAnimationFrame(() => fit(qEl, 72));
    root.querySelector('[data-next]').addEventListener('click', next);
    onTap(root.querySelector('[data-ans]'), () => { showAnswer = !showAnswer; render(); });
    const w = root.querySelector('[data-who]');
    if (w) w.addEventListener('click', () => { who = pick(roster(store.get(), 0)); sound.play('pick'); render(); });
  }
  render();
  return {
    refresh: (s, prev) => { if (changed(s, prev, 'language', 'questions', 'selectedSection', 'students')) { if (changed(s, prev, 'questions')) { current = null; asked = new Set(); } render(); } },
    resize: () => fit(root.querySelector('[data-q]'), 72),
  };
}
