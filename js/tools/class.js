// Ruido, Semáforo, Símbolos de trabajo y Marcador.
import * as store from '../store.js';
import { t } from '../i18n.js';
import { sound } from '../sound.js';
import { esc, ic, el, onTap, switchEl } from '../ui.js';
import { icon } from '../icons.js';
import { changed, TEAM_COLORS } from './random.js';

const LIGHTS = ['#22A55B', '#F5C211', '#E5484D'];

/** Semáforo dibujado: state 0 verde, 1 amarillo, 2 rojo. */
function lightHtml(state, horizontal) {
  const order = horizontal ? [0, 1, 2] : [2, 1, 0];
  return `<div class="tl" style="display:flex;flex-direction:${horizontal ? 'row' : 'column'};gap:4%;padding:4%;border-radius:40px;background:#1C2A31;height:100%;aspect-ratio:${horizontal ? '3.4/1' : '1/3.4'};max-width:100%;max-height:100%">
    ${order.map((i) => `<button data-light="${i}" aria-label="${['verde', 'amarillo', 'rojo'][i]}" style="flex:1;border:0;border-radius:50%;aspect-ratio:1;background:${LIGHTS[i]};opacity:${i === state ? 1 : .16};box-shadow:${i === state ? `0 0 40px ${LIGHTS[i]}` : 'none'}"></button>`).join('')}
  </div>`;
}

// ---------------- Ruido ----------------
export function noise(root) {
  let stream = null, raf = 0, level = 0, alert = true, overSince = 0, lastAlert = 0, actx = null, analyser = null, buf = null, error = null;

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const C = window.AudioContext || window.webkitAudioContext;
      actx = new C();
      const src = actx.createMediaStreamSource(stream);
      analyser = actx.createAnalyser(); analyser.fftSize = 2048;
      buf = new Float32Array(analyser.fftSize);
      src.connect(analyser);
      error = null; render(); loop();
    } catch (e) {
      error = t('No se pudo usar el micrófono. Revisa el permiso del navegador.', 'Could not use the microphone. Check the browser permission.');
      render();
    }
  }

  function loop() {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const db = 20 * Math.log10(Math.sqrt(sum / buf.length) || 1e-9);
    const v = Math.min(1, Math.max(0, (db + 60) / 55)); // −60 dB → 0, −5 dB → 1
    level = level * 0.85 + v * 0.15;
    const limit = store.get().noiseLimit;
    const st = level >= limit ? 2 : level >= limit * 0.75 ? 1 : 0;
    const bar = root.querySelector('[data-bar]');
    if (bar) { bar.style.width = (level * 100).toFixed(1) + '%'; bar.style.background = LIGHTS[st]; }
    root.querySelectorAll('[data-light]').forEach((b) => {
      const on = +b.dataset.light === st;
      b.style.opacity = on ? 1 : .16; b.style.boxShadow = on ? `0 0 40px ${LIGHTS[st]}` : 'none';
    });
    const now = performance.now();
    if (level >= limit) {
      if (!overSince) overSince = now;
      if (now - overSince > 1500 && now - lastAlert > 6000) { lastAlert = now; if (alert) sound.play('noise', true); }
    } else overSince = 0;
    raf = requestAnimationFrame(loop);
  }

  function render() {
    const limit = store.get().noiseLimit;
    if (!stream) {
      root.innerHTML = `<div class="tool" style="align-items:center;justify-content:center;text-align:center">
        <p style="max-width:560px;margin:0">${esc(t('El medidor usa el micrófono del panel. El sonido no se graba ni se guarda.', 'The meter uses the panel microphone. Sound is not recorded or stored.'))}</p>
        ${error ? `<p class="small" style="color:var(--danger);margin:0">${esc(error)}</p>` : ''}
        <button class="btn big" data-start>${esc(t('Activar micrófono', 'Turn on microphone'))}</button></div>`;
      root.querySelector('[data-start]').addEventListener('click', start);
      return;
    }
    root.innerHTML = `<div class="tool">
      <div class="grow" style="display:flex;align-items:center;justify-content:center">${lightHtml(0, true)}</div>
      <div style="position:relative;height:36px;border-radius:18px;background:var(--alt);overflow:hidden">
        <div data-bar style="height:100%;width:0;background:${LIGHTS[0]};transition:background .3s"></div>
        <div data-mark style="position:absolute;top:0;bottom:0;width:4px;background:var(--ink);left:calc(${limit * 100}% - 2px)"></div>
      </div>
      <div class="row nowrap"><b>${esc(t('Límite', 'Limit'))}</b>
        <input type="range" min="0.2" max="0.95" step="0.01" value="${limit}" class="grow" aria-label="${esc(t('Límite de ruido', 'Noise limit'))}">
        <b>${esc(t('Aviso sonoro', 'Sound alert'))}</b><span data-sw></span></div></div>`;
    const range = root.querySelector('input[type=range]');
    range.addEventListener('input', () => {
      root.querySelector('[data-mark]').style.left = `calc(${range.value * 100}% - 2px)`;
      store.update(() => ({ noiseLimit: +range.value }));
    });
    root.querySelector('[data-sw]').replaceWith(switchEl(alert, (v) => { alert = v; }, t('Aviso sonoro', 'Sound alert')));
  }

  render();
  return {
    refresh: (s, prev) => { if (changed(s, prev, 'language')) render(); },
    destroy: () => { cancelAnimationFrame(raf); stream?.getTracks().forEach((tr) => tr.stop()); actx?.close(); },
  };
}

// ---------------- Semáforo manual ----------------
export function traffic(root) {
  let state = 0;
  function render() {
    const labels = [t('Trabajen', 'Work'), t('Casi terminamos', 'Almost done'), t('Alto', 'Stop')];
    root.innerHTML = `<div class="tool" style="align-items:center">
      <div class="grow" style="display:flex;justify-content:center;width:100%">${lightHtml(state, false)}</div>
      <div style="font:800 32px var(--display)">${esc(labels[state])}</div></div>`;
    root.querySelectorAll('[data-light]').forEach((b) => onTap(b, () => { state = +b.dataset.light; render(); }));
  }
  render();
  return { refresh: (s, prev) => { if (changed(s, prev, 'language')) render(); } };
}

// ---------------- Símbolos de trabajo ----------------
const SYMBOLS = [
  ['sym_silencio', 'Silencio', 'Silence', '#C0392B'],
  ['sym_susurro', 'Susurro', 'Whisper', '#B85A12'],
  ['sym_parejas', 'En parejas', 'In pairs', '#1F4E8C'],
  ['sym_grupo', 'En grupo', 'In groups', '#1F7A4D'],
  ['sym_mano', 'Levanta la mano', 'Raise your hand', '#6D4BC2'],
  ['sym_individual', 'Trabajo individual', 'Work alone', '#0E7490'],
];
export function symbols(root) {
  let sel = null;
  function render() {
    if (sel !== null) {
      const [icn, es, en, c] = SYMBOLS[sel];
      root.innerHTML = `<button class="tool" style="border:0;background:${c};color:#fff;align-items:center;justify-content:center;text-align:center" data-back>
        <span style="flex:1 1 0;min-height:0;width:100%;display:flex;justify-content:center"><span style="height:100%;aspect-ratio:1;max-width:100%">${icon(icn)}</span></span>
        <span style="font:800 48px var(--display)">${esc(t(es, en))}</span>
        <span class="small" style="opacity:.8">${esc(t('Toca para cambiar', 'Tap to change'))}</span></button>`;
      onTap(root.querySelector('[data-back]'), () => { sel = null; render(); });
      return;
    }
    root.innerHTML = `<div class="tool" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:16px;padding:20px">
      ${SYMBOLS.map(([icn, es, en, c], i) => `<button data-i="${i}" style="border:0;border-radius:24px;background:${c}1A;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px">
        <span style="width:96px;height:96px;border-radius:50%;background:${c};color:#fff;display:grid;place-items:center"><span style="width:60px;height:60px">${icon(icn)}</span></span>
        <span style="font:700 22px var(--display);text-align:center">${esc(t(es, en))}</span></button>`).join('')}</div>`;
    root.querySelectorAll('[data-i]').forEach((b) => onTap(b, () => { sel = +b.dataset.i; render(); }, 'confirm'));
  }
  render();
  return { refresh: (s, prev) => { if (changed(s, prev, 'language')) render(); } };
}

// ---------------- Marcador ----------------
export function score(root) {
  const set = (teams) => store.update(() => ({ teams }));
  function render() {
    const teams = store.get().teams;
    root.innerHTML = `<div class="tool">
      <div class="grow" style="display:flex;gap:16px;overflow-x:auto">
        ${teams.map((tm, i) => { const c = TEAM_COLORS[i % TEAM_COLORS.length]; return `
          <div style="flex:1 0 200px;border-radius:24px;background:${c}1A;padding:18px;display:flex;flex-direction:column;align-items:center;justify-content:space-between">
            <div style="font:700 22px var(--display);color:${c};text-align:center">${esc(tm.name)}</div>
            <div style="font:800 96px/1 var(--display);font-variant-numeric:tabular-nums">${tm.points}</div>
            <div class="row nowrap">
              <button class="ibtn" data-minus="${i}" style="width:72px;height:72px;background:#fff;color:${c}" aria-label="−">${ic('minus')}</button>
              <button class="ibtn" data-plus="${i}" style="width:72px;height:72px;background:${c};color:#fff" aria-label="+">${ic('plus')}</button>
            </div></div>`; }).join('')}
      </div>
      <div class="row">
        <button class="btn sec" data-add ${teams.length >= 8 ? 'disabled' : ''}>${ic('plus')}${esc(t('Agregar equipo', 'Add team'))}</button>
        <button class="btn sec" data-rem ${teams.length <= 2 ? 'disabled' : ''}>${ic('minus')}${esc(t('Quitar equipo', 'Remove team'))}</button>
        <button class="btn sec" data-zero>${ic('reset')}${esc(t('Poner en cero', 'Reset to zero'))}</button>
      </div></div>`;
    const bump = (i, d) => set(store.get().teams.map((x, j) => (j === i ? { ...x, points: x.points + d } : x)));
    root.querySelectorAll('[data-plus]').forEach((b) => onTap(b, () => bump(+b.dataset.plus, 1), 'confirm'));
    root.querySelectorAll('[data-minus]').forEach((b) => onTap(b, () => bump(+b.dataset.minus, -1)));
    onTap(root.querySelector('[data-add]'), () => set([...teams, { name: t(`Equipo ${teams.length + 1}`, `Team ${teams.length + 1}`), points: 0 }]));
    onTap(root.querySelector('[data-rem]'), () => set(teams.slice(0, -1)));
    onTap(root.querySelector('[data-zero]'), () => set(teams.map((x) => ({ ...x, points: 0 }))));
  }
  render();
  return { refresh: (s, prev) => { if (changed(s, prev, 'language', 'teams')) render(); } };
}
