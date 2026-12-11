// Utilidades de interfaz: escape de texto, elementos, diálogos y controles.
import { icon } from './icons.js';
import { t } from './i18n.js';
import { sound } from './sound.js';

/** Escapa texto que viene de archivos o del usuario antes de ponerlo en HTML. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const ic = (name, cls = '') => `<span class="ico ${cls}">${icon(name)}</span>`;

export function el(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

/** Botón: on(el, 'click', fn) con sonido de ajuste por defecto. */
export function onTap(node, fn, kind = 'setting') {
  node.addEventListener('click', (e) => { if (kind) sound.play(kind); fn(e); });
}

const layer = () => document.getElementById('layer');

/** Diálogo modal. buttons: [{ label, kind: 'sec'|'danger'|'', onClick(close) , disabled }] */
export function dialog(title, body, buttons = [], width = 760) {
  const back = el(`<div class="backdrop"><div class="dialog" role="dialog" aria-modal="true" style="width:${width}px"><h2>${esc(title)}</h2><div class="dlg-body col"></div><div class="actions"></div></div></div>`);
  const bodyEl = back.querySelector('.dlg-body');
  if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.append(body);
  const close = () => back.remove();
  const acts = back.querySelector('.actions');
  for (const b of buttons) {
    const btn = el(`<button class="btn ${b.kind || ''}">${esc(b.label)}</button>`);
    btn.disabled = !!b.disabled;
    onTap(btn, () => b.onClick ? b.onClick(close, btn) : close(), b.sound === undefined ? 'setting' : b.sound);
    acts.append(btn);
  }
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  layer().append(back);
  return { close, body: bodyEl, root: back };
}

export function toast(msg, ms = 2600) {
  const n = el(`<div class="toast" role="status">${esc(msg)}</div>`);
  layer().append(n);
  setTimeout(() => n.remove(), ms);
}

/** Control numérico con botones − y +. */
export function stepper(value, min, max, onChange, suffix = '') {
  const node = el(`<div class="stepper"><button class="ibtn tint" aria-label="−">${ic('minus')}</button><output>${value}${esc(suffix)}</output><button class="ibtn tint" aria-label="+">${ic('plus')}</button></div>`);
  const [minus, plus] = node.querySelectorAll('button');
  const out = node.querySelector('output');
  let v = value;
  const set = (n) => { v = Math.min(max, Math.max(min, n)); out.textContent = v + suffix; onChange(v); };
  onTap(minus, () => set(v - 1)); onTap(plus, () => set(v + 1));
  return node;
}

export function switchEl(checked, onChange, label) {
  const n = el(`<button class="switch" role="switch" aria-checked="${checked}" aria-label="${esc(label)}"></button>`);
  onTap(n, () => { const v = n.getAttribute('aria-checked') !== 'true'; n.setAttribute('aria-checked', v); onChange(v); });
  return n;
}

/** Ajusta el tamaño del texto para que llene su caja sin desbordarla. */
export function fit(node, max = 180, min = 18) {
  if (!node || !node.parentElement) return;
  const box = node.parentElement;
  let lo = min, hi = max;
  const cs = getComputedStyle(box);
  const W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
  const H = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 4;
  if (W <= 0 || H <= 0) return;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    node.style.fontSize = mid + 'px';
    if (node.scrollWidth <= W + 1 && node.offsetHeight <= H) lo = mid; else hi = mid;
  }
  node.style.fontSize = Math.floor(lo) + 'px';
}

export const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
export const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** Lista de estudiantes de la sección elegida, o números si no hay lista. */
export function roster(state, count) {
  const s = state.students.filter((x) => state.selectedSection && x.section === state.selectedSection);
  return s.length ? s.map((x) => [x.name, x.firstLastName].filter(Boolean).join(' ')) : Array.from({ length: count }, (_, i) => String(i + 1));
}
export const hasRoster = (state) => !!state.selectedSection && state.students.some((x) => x.section === state.selectedSection);

export const fmtTime = (sec) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
};

export { t };
