// Así aprendemos · herramientas de clase para pantallas interactivas.
import * as store from './store.js';
import * as time from './time.js';
import { setLang, t, getLang } from './i18n.js';
import { sound } from './sound.js';
import { esc, ic, el, dialog, onTap, $, toast } from './ui.js';
import { fitStage } from './scale.js';
import { TOOLS, TOOL_ORDER } from './tools/index.js';
import { openTool, openLayout, refreshAll, openKeys } from './windows.js';
import { renderPanel, todayDialog, eventsOn, today, longDate } from './calendar.js';
import { pinDialog } from './admin.js';

// ---------- Colores de la institución ----------
const hex = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * k));
const lum = (h) => { const [r, g, b] = hex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export function brand(inst = store.get().institution) {
  const strong = lum(inst.primary) > 0.3 ? mix(inst.primary, '#000000', 0.35) : inst.primary;
  return { strong, deep: mix(strong, '#000000', 0.35), tint: mix(strong, '#FFFFFF', 0.88), acc: inst.accent, onAcc: lum(inst.accent) > 0.4 ? '#13262F' : '#FFFFFF' };
}

function applyBrand() {
  const b = brand();
  const r = document.documentElement.style;
  r.setProperty('--p', b.strong); r.setProperty('--deep', b.deep); r.setProperty('--tint', b.tint);
  r.setProperty('--acc', b.acc); r.setProperty('--on-acc', b.onAcc);
  document.querySelector('meta[name=theme-color]').content = b.strong;
  drawBackground(b);
}

// Fondo de formas: mismo diseño que el fondo 4K, con los colores de la institución.
const SHAPES = [
  ['M2140 0 C2240 300 2500 420 2900 470 C3300 520 3330 800 3260 1000 C3180 1300 2800 1500 2400 1720 C2000 1950 1760 2160 1720 2160 L3840 2160 L3840 0 Z', 1, .14],
  ['M1720 2160 C1800 1850 2050 1620 2350 1630 C2650 1640 2800 1720 2980 1720 C3200 1720 3400 1500 3840 1370 L3840 2160 Z', 1, .26],
  ['M2450 0 C2560 230 2760 300 3000 320 C3200 337 3330 400 3380 520 C3400 580 3410 640 3420 700 L3840 700 L3840 0 Z', 0, .62],
  ['M2890 0 C2950 220 3150 290 3280 360 C3360 420 3370 560 3380 700 C3400 850 3480 940 3560 980 L3840 980 L3840 0 Z', 1, .50],
  ['M3840 560 C3640 600 3520 800 3550 1000 C3580 1200 3660 1350 3620 1550 C3580 1720 3400 1830 3120 1880 L3840 1880 Z', 0, .40],
  ['M2150 2160 C2250 1960 2450 1830 2700 1835 C2900 1840 3020 1880 3120 1905 L3120 2160 Z', 1, .50],
  ['M2760 2160 C2850 1900 3050 1830 3300 1790 C3520 1755 3650 1390 3840 1370 L3840 2160 Z', 0, .68],
];
function drawBackground(b) {
  const base = '#F4F7F6';
  $('#bg').innerHTML = `<svg viewBox="0 0 3840 2160" preserveAspectRatio="xMaxYMax slice"><rect width="3840" height="2160" fill="${base}"/>${
    SHAPES.map(([d, p, k]) => `<path d="${d}" fill="${mix(base, p ? b.strong : b.acc, k)}"/>`).join('')}</svg>`;
}

// ---------- Barra superior ----------
function renderTop() {
  const s = store.get();
  const count = eventsOn(today()).length;
  $('#top').innerHTML = `
    <div class="top-side">
      <img class="brand-mark" src="img/logo-marca.svg" alt="">
      <div><div class="brand-name">Así aprendemos</div><div class="brand-sub">${esc(s.institution.name)} · ${esc(s.institution.room)}</div></div>
    </div>
    <div class="clock-big" aria-live="off"><div class="t" id="clockT"></div><div class="d" id="clockD"></div></div>
    <div class="top-side right">
      <button class="top-pill" id="secBtn">${ic('users', 'm')}<span>${esc(s.selectedSection ? t(`Sección ${s.selectedSection}`, `Section ${s.selectedSection}`) : t('Elegir sección', 'Choose section'))}</span>${ic('chevron_down', 's')}</button>
      <button class="top-btn" id="bellBtn" aria-label="${esc(t(`Eventos de hoy: ${count}`, `Today's events: ${count}`))}">${ic('bell', 'l')}${count ? `<span class="badge">${count}</span>` : ''}</button>
      <button class="top-btn" id="langBtn" aria-label="${esc(t('Idioma', 'Language'))}">${ic('globe', 'm')}<span>${getLang() === 'en' ? 'EN' : 'ES'}</span></button>
      <button class="top-btn" id="admBtn" aria-label="${esc(t('Administración', 'Admin'))}">${ic('gear', 'l')}</button>
    </div>`;
  onTap($('#secBtn'), sectionPicker);
  onTap($('#bellBtn'), todayDialog, 'notify');
  onTap($('#langBtn'), () => store.update((x) => ({ language: x.language === 'en' ? 'es' : 'en' })));
  onTap($('#admBtn'), pinDialog);
  tickClock();
}

function tickClock() {
  const s = store.get();
  const p = time.parts(s.institution.timeZone);
  const T = $('#clockT'), D = $('#clockD');
  if (!T) return;
  const h = getLang() === 'en' ? ((p.h % 12) || 12) : String(p.h).padStart(2, '0');
  T.textContent = `${h}:${String(p.mi).padStart(2, '0')}`;
  const note = time.getStatus() === 'panel' ? ` <em>· ${esc(t('hora del panel', 'panel time'))}</em>` : '';
  D.innerHTML = esc(longDate(p.iso)) + note;
}

// ---------- Inicio ----------
function renderHome() {
  const s = store.get();
  $('#home').innerHTML = `
    <div><h1 class="h1">${esc(t('Herramientas', 'Tools'))}</h1>
      <p class="lead">${esc(t('Toca una herramienta para abrirla en una ventana. Puedes abrir varias a la vez.', 'Tap a tool to open it in a window. You can open several at once.'))}</p></div>
    <div class="grid">${TOOL_ORDER.map((k) => { const x = TOOLS[k]; return `
      <button class="tile" data-tool="${k}"><span class="tico">${ic(x.icon)}</span>
        <span><b>${esc(t(x.es, x.en))}</b><span>${esc(t(x.dEs, x.dEn))}</span></span></button>`; }).join('')}</div>
    <div class="saved"><span class="lbl">${esc(t('Pantallas guardadas', 'Saved screens'))}</span>
      ${s.savedScreens.map((x, i) => `<button class="pill" data-screen="${i}">${esc(x.name)}</button>`).join('')}
      <button class="pill add" id="saveScreen">${ic('plus', 's')}${esc(t('Guardar actual', 'Save current'))}</button></div>`;
  $('#home').querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => openTool(b.dataset.tool)));
  $('#home').querySelectorAll('[data-screen]').forEach((b) => b.addEventListener('click', () => openLayout(store.get().savedScreens[+b.dataset.screen].tools)));
  onTap($('#saveScreen'), saveScreenDialog);
}

function sectionPicker() {
  const s = store.get();
  const secs = store.sections(s);
  const body = el(`<div class="row"></div>`);
  if (!secs.length) body.innerHTML = `<p class="muted">${esc(t('Todavía no hay listas cargadas. Cárgalas en Administración con el machote de Excel.', 'No class lists yet. Load them in Admin with the Excel template.'))}</p>`;
  const d = dialog(t('Elegir sección', 'Choose section'), body, [{ label: t('Cerrar', 'Close'), kind: 'sec' }], 860);
  if (!secs.length) return;
  const add = (label, value) => {
    const b = el(`<button class="pill" aria-pressed="${s.selectedSection === value}">${esc(label)}</button>`);
    onTap(b, () => { store.update(() => ({ selectedSection: value })); d.close(); });
    body.append(b);
  };
  add(t('Ninguna', 'None'), null);
  secs.forEach((x) => add(`${x}  (${s.students.filter((st) => st.section === x).length})`, x));
}

function saveScreenDialog() {
  const keys = openKeys();
  if (!keys.length) {
    dialog(t('Guardar pantalla', 'Save screen'), `<p class="muted">${esc(t('Abre primero las herramientas que quieres guardar juntas.', 'First open the tools you want to save together.'))}</p>`, [{ label: t('Cerrar', 'Close'), kind: 'sec' }]);
    return;
  }
  const body = el(`<div class="col"><p class="muted" style="margin:0">${esc(t('Se guardarán: ', 'Will save: ') + keys.map((k) => t(TOOLS[k].es, TOOLS[k].en)).join(', '))}</p>
    <label class="field">${esc(t('Nombre', 'Name'))}<input type="text" maxlength="40"></label></div>`);
  const input = body.querySelector('input');
  dialog(t('Guardar pantalla', 'Save screen'), body, [
    { label: t('Cancelar', 'Cancel'), kind: 'sec' },
    { label: t('Guardar', 'Save'), sound: 'confirm', onClick: (close) => {
      const name = input.value.trim();
      if (!name) { input.focus(); return; }
      store.update((x) => ({ savedScreens: [...x.savedScreens, { name, tools: keys }] }));
      close();
    } },
  ]);
  setTimeout(() => input.focus(), 50);
}

// ---------- Arranque ----------
function renderAll() {
  setLang(store.get().language);
  sound.setEnabled(store.get().uiSounds);
  applyBrand();
  renderTop();
  renderHome();
  renderPanel();
}

async function boot() {
  fitStage();
  addEventListener('resize', fitStage);
  await store.load();
  time.start();
  renderAll();
  store.on((s, prev) => {
    setLang(s.language);
    sound.setEnabled(s.uiSounds);
    if (s.institution !== prev.institution) applyBrand();
    const changed = (k) => s[k] !== prev[k];
    if (['language', 'institution', 'selectedSection', 'events', 'savedScreens', 'calendarOpen', 'students'].some(changed)) {
      renderTop(); renderHome(); renderPanel();
    }
    refreshAll(s, prev);
  });
  time.onStatus(tickClock);
  // Reloj: actualiza cada segundo, alineado al cambio de segundo
  const loop = () => { tickClock(); setTimeout(loop, 1000 - (time.now() % 1000) + 5); };
  loop();
  // El calendario cambia de día a medianoche
  let lastDay = today();
  setInterval(() => { const d = today(); if (d !== lastDay) { lastDay = d; renderTop(); renderPanel(); } }, 30000);
  // El audio se activa con el primer toque
  addEventListener('pointerdown', () => sound.unlock(), { once: true });
  sound.loadCustom();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot().catch((e) => { console.error(e); toast('Error al iniciar: ' + e.message, 8000); });
