// Ventanas flotantes: se mueven, cambian de tamaño, se minimizan, se maximizan y se abren varias a la vez.
import { el, esc, ic, $ } from './ui.js';
import { t } from './i18n.js';
import { sound } from './sound.js';
import { TOOLS } from './tools/index.js';
import { getScale } from './scale.js';

const wins = [];
let nextId = 1;
let z = 10;

const area = () => $('#windows');
const dock = () => $('#dock');

export function openTool(key, rect = null) {
  const tool = TOOLS[key];
  if (!tool) return;
  sound.play('open');
  const A = area().getBoundingClientRect();
  const s = getScale();
  const aw = A.width / s, ah = A.height / s;
  const w = Math.min(tool.w, aw - 32), h = Math.min(tool.h, ah - 32);
  const n = wins.length % 5;
  const r = rect || {
    x: Math.max(8, Math.min(aw - w - 8, (aw - w) / 2 + n * 36 - 72)),
    y: Math.max(8, Math.min(ah - h - 8, (ah - h) / 2 + n * 36 - 72)),
    w, h,
  };
  const node = el(`
    <section class="win" role="dialog" aria-label="${esc(t(tool.es, tool.en))}">
      <div class="win-bar">
        ${ic(tool.icon)}<h3></h3>
        <button class="ibtn" data-a="min" aria-label="">${ic('minimize')}</button>
        <button class="ibtn" data-a="max" aria-label="">${ic('maximize')}</button>
        <button class="ibtn" data-a="close" aria-label="">${ic('close')}</button>
      </div>
      <div class="win-body"></div>
      <div class="win-resize" aria-hidden="true">${ic('resize')}</div>
    </section>`);
  const win = { id: nextId++, key, node, ...r, min: false, max: false, tool: null };
  wins.push(win);
  area().append(node);
  place(win); front(win); labels(win);
  win.tool = tool.mount(node.querySelector('.win-body'));

  node.addEventListener('pointerdown', () => front(win), true);
  node.querySelector('[data-a=close]').addEventListener('click', () => close(win));
  node.querySelector('[data-a=min]').addEventListener('click', () => { sound.play('close'); win.min = true; place(win); renderDock(); });
  node.querySelector('[data-a=max]').addEventListener('click', () => { sound.play('setting'); win.max = !win.max; place(win); win.tool?.resize?.(); });
  drag(node.querySelector('.win-bar'), win, (dx, dy) => {
    if (win.max) return;
    win.x = Math.min(aw - 160, Math.max(-win.w + 160, win.x + dx));
    win.y = Math.min(ah - 68, Math.max(0, win.y + dy));
  });
  drag(node.querySelector('.win-resize'), win, (dx, dy) => {
    win.w = Math.min(aw, Math.max(360, win.w + dx));
    win.h = Math.min(ah, Math.max(280, win.h + dy));
    win.tool?.resize?.();
  });
  return win;
}

function labels(win) {
  const tool = TOOLS[win.key];
  win.node.querySelector('h3').textContent = t(tool.es, tool.en);
  win.node.querySelector('[data-a=min]').setAttribute('aria-label', t('Minimizar', 'Minimize'));
  win.node.querySelector('[data-a=max]').setAttribute('aria-label', t('Maximizar', 'Maximize'));
  win.node.querySelector('[data-a=close]').setAttribute('aria-label', t('Cerrar', 'Close'));
}

function place(win) {
  const s = win.node.style;
  win.node.hidden = win.min;
  win.node.classList.toggle('max', win.max);
  if (win.max) { s.left = '0px'; s.top = '0px'; s.width = '100%'; s.height = '100%'; }
  else { s.left = win.x + 'px'; s.top = win.y + 'px'; s.width = win.w + 'px'; s.height = win.h + 'px'; }
}

function front(win) { win.node.style.zIndex = ++z; }

export function close(win, silent = false) {
  if (!silent) sound.play('close');
  win.tool?.destroy?.();
  win.node.remove();
  wins.splice(wins.indexOf(win), 1);
  renderDock();
}

export function closeAll() { [...wins].forEach((w) => close(w, true)); }
export const openKeys = () => [...new Set(wins.map((w) => w.key))];

/** Abre varias herramientas ordenadas en cuadrícula (pantallas guardadas). */
export function openLayout(keys) {
  closeAll();
  const valid = keys.filter((k) => TOOLS[k]);
  if (!valid.length) return;
  const A = area().getBoundingClientRect();
  const s = getScale();
  const aw = A.width / s, ah = A.height / s;
  const cols = valid.length <= 2 ? valid.length : 2;
  const rows = Math.ceil(valid.length / cols);
  const gw = (aw - 24 * (cols + 1)) / cols, gh = (ah - 24 * (rows + 1)) / rows;
  valid.forEach((k, i) => openTool(k, { x: 24 + (i % cols) * (gw + 24), y: 24 + Math.floor(i / cols) * (gh + 24), w: gw, h: gh }));
}

/** Cuando cambia el idioma o los datos, cada herramienta se vuelve a dibujar. */
export function refreshAll(s, prev) {
  wins.forEach((w) => { labels(w); w.tool?.refresh?.(s, prev); });
  renderDock();
}

function renderDock() {
  const d = dock();
  d.innerHTML = '';
  for (const w of wins.filter((x) => x.min)) {
    const tool = TOOLS[w.key];
    const b = el(`<button>${ic(tool.icon, 'm')}<span>${esc(t(tool.es, tool.en))}</span></button>`);
    b.addEventListener('click', () => { sound.play('open'); w.min = false; place(w); front(w); renderDock(); });
    d.append(b);
  }
}

/** Arrastre con el dedo o el mouse, corrigiendo la escala del escenario. */
function drag(handle, win, onMove) {
  handle.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    let lx = e.clientX, ly = e.clientY;
    const move = (ev) => {
      const s = getScale();
      onMove((ev.clientX - lx) / s, (ev.clientY - ly) / s);
      lx = ev.clientX; ly = ev.clientY;
      place(win);
    };
    const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });
}
