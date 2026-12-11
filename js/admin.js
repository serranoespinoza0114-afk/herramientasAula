// Administración con PIN: institución, listas, calendario, preguntas, favoritos y ajustes.
import * as store from './store.js';
import { t } from './i18n.js';
import { sound } from './sound.js';
import { esc, ic, el, dialog, onTap, toast, switchEl, $ } from './ui.js';
import { readSheet, parseDate } from './sheet.js';
import { normalizeUrl } from './tools/web.js';

export function pinDialog() {
  const body = el(`<div class="col">
    <p class="muted" style="margin:0">${esc(t('Escribe el PIN de administración. El PIN inicial es 1234: cámbialo en Ajustes.', 'Type the admin PIN. The initial PIN is 1234: change it in Settings.'))}</p>
    <input type="password" inputmode="numeric" maxlength="8" aria-label="PIN" autocomplete="off">
    <p class="small" style="color:var(--danger);margin:0" hidden data-err>${esc(t('PIN incorrecto.', 'Wrong PIN.'))}</p></div>`);
  const input = body.querySelector('input');
  const tryPin = (close) => {
    if (input.value === store.get().adminPin) { sound.play('confirm'); close(); openAdmin(); }
    else { sound.play('deny'); body.querySelector('[data-err]').hidden = false; input.select(); }
  };
  const d = dialog(t('Administración', 'Admin'), body, [
    { label: t('Cancelar', 'Cancel'), kind: 'sec' },
    { label: t('Entrar', 'Enter'), sound: null, onClick: tryPin },
  ], 560);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryPin(d.close); });
  setTimeout(() => input.focus(), 50);
}

let tab = 0;
let unsub = null;

export function openAdmin() {
  const root = $('#admin');
  root.hidden = false;
  const render = () => {
    const tabs = [
      [t('Institución', 'School'), 'home'], [t('Listas', 'Class lists'), 'users'], [t('Calendario', 'Calendar'), 'tool_calendario'],
      [t('Preguntas', 'Questions'), 'tool_preguntas'], [t('Favoritos web', 'Web favorites'), 'link'], [t('Ajustes', 'Settings'), 'gear'],
    ];
    root.innerHTML = `<nav class="adm-nav"><h2>${esc(t('Administración', 'Admin'))}</h2>
      ${tabs.map(([label, icn], i) => `<button class="tab" role="tab" aria-selected="${tab === i}" data-tab="${i}">${ic(icn, 'm')}${esc(label)}</button>`).join('')}
      <div style="flex:1"></div><button class="btn acc" data-close>${ic('chevron_left')}${esc(t('Volver a las herramientas', 'Back to tools'))}</button></nav>
      <div class="adm-main" data-main></div>`;
    root.querySelectorAll('[data-tab]').forEach((b) => onTap(b, () => { tab = +b.dataset.tab; render(); }));
    onTap(root.querySelector('[data-close]'), closeAdmin);
    const main = root.querySelector('[data-main]');
    [institution, lists, calendarTab, questions, favorites, settings][tab](main, render);
  };
  render();
  unsub?.();
  // Solo se vuelve a dibujar si cambia algo que no se está escribiendo en un campo
  unsub = store.on((s, prev) => { if (s.language !== prev.language || s.students !== prev.students || s.events !== prev.events || s.questions !== prev.questions || s.favorites !== prev.favorites) render(); });
}

function closeAdmin() { $('#admin').hidden = true; $('#admin').innerHTML = ''; unsub?.(); unsub = null; }

const h1 = (es, en, leadEs, leadEn) => `<h1>${esc(t(es, en))}</h1>${leadEs ? `<p class="muted" style="margin:0;max-width:1100px">${esc(t(leadEs, leadEn))}</p>` : ''}`;

// ---------------- Institución ----------------
const PRIMARY = ['#12706A', '#1F4E8C', '#1F3A93', '#7A1F2B', '#2E6B30', '#5B3A99', '#0E7490', '#374151'];
const ACCENT = ['#F5C211', '#E0A93B', '#E5484D', '#22C55E', '#38BDF8', '#F97316'];

function institution(main) {
  const inst = store.get().institution;
  const setInst = (patch) => store.update((x) => ({ institution: { ...x.institution, ...patch } }));
  main.innerHTML = h1('Identidad de la institución', 'School identity') + `
    <div class="card"><label class="field">${esc(t('Nombre de la institución', 'School name'))}<input type="text" data-k="name" value="${esc(inst.name)}"></label>
      <label class="field">${esc(t('Aula o ubicación del panel', 'Room or panel location'))}<input type="text" data-k="room" value="${esc(inst.room)}"></label></div>
    <div class="card"><b>${esc(t('Color principal', 'Main color'))}</b><div class="row" data-pal="primary"></div>
      <b>${esc(t('Color de acento (una sola cosa por pantalla)', 'Accent color (one thing per screen)'))}</b><div class="row" data-pal="accent"></div>
      <p class="small muted" style="margin:0">${esc(t('Si el color principal es muy claro, la app lo oscurece para que el texto blanco se lea.', 'If the main color is too light, the app darkens it so white text stays readable.'))}</p></div>`;
  main.querySelectorAll('input[data-k]').forEach((i) => i.addEventListener('change', () => setInst({ [i.dataset.k]: i.value.trim() })));
  for (const [key, list] of [['primary', PRIMARY], ['accent', ACCENT]]) {
    const row = main.querySelector(`[data-pal=${key}]`);
    const draw = () => {
      row.innerHTML = '';
      const cur = store.get().institution[key].toUpperCase();
      for (const c of list) {
        const b = el(`<button class="swatch" style="background:${c}" aria-pressed="${cur === c}" aria-label="${c}"></button>`);
        onTap(b, () => { setInst({ [key]: c }); draw(); });
        row.append(b);
      }
      const hexIn = el(`<input type="text" maxlength="7" style="width:160px" value="${esc(cur)}" aria-label="HEX">`);
      hexIn.addEventListener('change', () => { const v = hexIn.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) { setInst({ [key]: ('#' + v.replace('#', '')).toUpperCase() }); draw(); } });
      row.append(hexIn);
    };
    draw();
  }
}

// ---------------- Importación ----------------
function importButton(label, accept, parse) {
  const wrap = el(`<label class="btn">${ic('upload')}${esc(label)}<input type="file" accept="${accept}" hidden></label>`);
  wrap.querySelector('input').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { await parse(file); } catch (err) {
      sound.play('deny');
      dialog(t('No se pudo importar', 'Import failed'), `<p style="color:var(--danger)">${esc(err.message)}</p>`, [{ label: t('Cerrar', 'Close'), kind: 'sec' }]);
    }
  });
  return wrap;
}
const ACCEPT = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';
const templateLink = (file, label) => `<a class="btn sec" href="plantillas/${encodeURIComponent(file)}" download="${esc(file)}">${ic('download')}${esc(label)}</a>`;

function review(summary, warnings, onReplace, onAdd) {
  const buttons = [{ label: t('Cancelar', 'Cancel'), kind: 'sec' }];
  if (onAdd) buttons.push({ label: t('Agregar a lo existente', 'Add to existing'), kind: 'sec', sound: 'confirm', onClick: (c) => { onAdd(); c(); toast(t('Datos guardados', 'Data saved')); } });
  buttons.push({ label: t('Reemplazar todo', 'Replace all'), sound: 'confirm', onClick: (c) => { onReplace(); c(); toast(t('Datos guardados', 'Data saved')); } });
  dialog(t('Revisar antes de guardar', 'Review before saving'),
    `<div class="scroll" style="max-height:480px;white-space:pre-line">${esc(summary)}</div>${warnings.map((w) => `<p class="small" style="color:var(--warn);margin:0">• ${esc(w)}</p>`).join('')}`,
    buttons, 860);
}

// ---------------- Listas ----------------
function lists(main) {
  const s = store.get();
  const secs = store.sections(s);
  main.innerHTML = h1('Listas de estudiantes', 'Class lists',
    'Descarga el machote, complétalo en Excel o Google Sheets (una fila por estudiante, varias secciones en el mismo archivo) y cárgalo aquí. Al cargar una lista nueva se reemplazan todas las listas. Los datos se guardan solo en este panel.',
    'Download the template, fill it in Excel or Google Sheets (one row per student, several sections in one file) and load it here. Loading a new list replaces all lists. Data is stored only on this panel.')
    + `<div class="row" data-actions>${templateLink('Machote lista de estudiantes.xlsx', t('Descargar machote', 'Download template'))}</div>
    <div class="card">${secs.length ? `<b>${esc(t(`${s.students.length} estudiantes en ${secs.length} secciones`, `${s.students.length} students in ${secs.length} sections`))}</b>
      ${secs.map((x) => `<div class="list-row"><b style="width:160px">${esc(x)}</b><span class="grow muted">${s.students.filter((st) => st.section === x).length} ${esc(t('estudiantes', 'students'))}</span>
        <button class="ibtn" style="color:var(--danger)" data-del="${esc(x)}" aria-label="${esc(t('Borrar sección', 'Delete section'))} ${esc(x)}">${ic('trash')}</button></div>`).join('')}`
      : `<p class="muted" style="margin:0">${esc(t('Todavía no hay listas cargadas.', 'No lists loaded yet.'))}</p>`}</div>`;
  main.querySelector('[data-actions]').append(importButton(t('Cargar lista (.xlsx o .csv)', 'Load list (.xlsx or .csv)'), ACCEPT, async (file) => {
    const rows = await readSheet(file, ['seccion', 'nombre']);
    let skipped = 0;
    const items = [];
    for (const r of rows) {
      if (!r.seccion || !r.nombre) { skipped++; continue; }
      items.push({ section: r.seccion, number: parseInt(r.numero) || null, firstLastName: r.primer_apellido || '', secondLastName: r.segundo_apellido || '', name: r.nombre });
    }
    const key = (x) => [x.section, x.number, x.name, x.firstLastName, x.secondLastName].join('|');
    const unique = [...new Map(items.map((x) => [key(x), x])).values()]
      .sort((a, b) => store.naturalCompare(a.section, b.section) || (a.number ?? 1e9) - (b.number ?? 1e9) || a.firstLastName.localeCompare(b.firstLastName));
    const by = {}; unique.forEach((x) => { by[x.section] = (by[x.section] || 0) + 1; });
    const warnings = [];
    if (items.length !== unique.length) warnings.push(t(`${items.length - unique.length} filas repetidas se omitieron`, `${items.length - unique.length} duplicate rows were skipped`));
    if (skipped) warnings.push(t(`${skipped} filas sin sección o nombre se omitieron`, `${skipped} rows without section or name were skipped`));
    review(Object.entries(by).map(([k, v]) => `${k}: ${v} ${t('estudiantes', 'students')}`).join('\n'), warnings,
      () => store.update((x) => ({ students: unique, selectedSection: unique.some((st) => st.section === x.selectedSection) ? x.selectedSection : null })));
  }));
  main.querySelectorAll('[data-del]').forEach((b) => onTap(b, () => {
    const sec = b.dataset.del;
    dialog(t('Borrar sección', 'Delete section'), `<p>${esc(t(`Se borrará la lista de la sección ${sec}.`, `The list for section ${sec} will be deleted.`))}</p>`, [
      { label: t('Cancelar', 'Cancel'), kind: 'sec' },
      { label: t('Borrar', 'Delete'), kind: 'danger', onClick: (c) => { store.update((x) => ({ students: x.students.filter((st) => st.section !== sec), selectedSection: x.selectedSection === sec ? null : x.selectedSection })); c(); } },
    ]);
  }));
}

// ---------------- Calendario ----------------
function calendarTab(main) {
  const s = store.get();
  main.innerHTML = h1('Calendario institucional', 'School calendar',
    'El machote ya trae las fechas del curso lectivo 2027 del MEP, los feriados y las efemérides. Cada evento puede ser para «Todas» las secciones o para una sección específica.',
    'The template already includes the 2027 MEP school dates, holidays and commemorations. Each event can be for all sections or for one section.')
    + `<div class="row" data-actions>${templateLink('Machote calendario institucional.xlsx', t('Descargar machote', 'Download template'))}</div>
    <div class="card"><b>${esc(t(`${s.events.length} eventos cargados · ${s.events.filter((e) => e.section !== store.ALL).length} por sección`, `${s.events.length} events loaded · ${s.events.filter((e) => e.section !== store.ALL).length} by section`))}</b></div>`;
  const actions = main.querySelector('[data-actions]');
  actions.append(importButton(t('Cargar calendario', 'Load calendar'), ACCEPT, async (file) => {
    const rows = await readSheet(file, ['fecha_inicio', 'titulo']);
    let skipped = 0; const items = [];
    for (const r of rows) {
      const start = parseDate(r.fecha_inicio);
      if (!start || !r.titulo) { skipped++; continue; }
      const end = parseDate(r.fecha_fin);
      const yes = (r.cuenta_regresiva || '').toLowerCase();
      items.push({ section: r.seccion || store.ALL, start, end: end && end > start ? end : null, title: r.titulo, type: r.tipo || 'Otro', image: r.imagen || 'evento', description: r.descripcion || '', countdown: ['sí', 'si', 'yes', 'true'].includes(yes) });
    }
    items.sort((a, b) => a.start.localeCompare(b.start));
    const by = {}; items.forEach((x) => { by[x.section] = (by[x.section] || 0) + 1; });
    review(Object.entries(by).map(([k, v]) => `${k}: ${v} ${t('eventos', 'events')}`).join('\n'),
      skipped ? [t(`${skipped} filas con fecha o título inválidos se omitieron`, `${skipped} rows with invalid date or title were skipped`)] : [],
      () => store.update(() => ({ events: items })),
      () => store.update((x) => ({ events: [...x.events, ...items].sort((a, b) => a.start.localeCompare(b.start)) })));
  }));
  const restore = el(`<button class="btn sec">${ic('reset')}${esc(t('Restaurar calendario MEP 2027', 'Restore MEP 2027 calendar'))}</button>`);
  onTap(restore, () => dialog(t('Restaurar calendario', 'Restore calendar'), `<p>${esc(t('Se reemplazarán todos los eventos por el calendario MEP 2027 incluido en la app.', 'All events will be replaced by the built-in MEP 2027 calendar.'))}</p>`, [
    { label: t('Cancelar', 'Cancel'), kind: 'sec' },
    { label: t('Restaurar', 'Restore'), kind: 'danger', onClick: async (c) => { const ev = await store.loadJson('data/calendario_2027.json'); if (ev) store.update(() => ({ events: ev })); c(); } },
  ]));
  actions.append(restore);
}

// ---------------- Preguntas ----------------
function questions(main) {
  const s = store.get();
  main.innerHTML = h1('Banco de preguntas', 'Question bank',
    'Se usan en «Preguntas» y en el «Concurso» (hasta 5 categorías con 5 preguntas cada una).',
    'Used by “Questions” and the “Quiz game” (up to 5 categories with 5 questions each).')
    + `<div class="row" data-actions>${templateLink('Machote banco de preguntas.xlsx', t('Descargar machote', 'Download template'))}</div>
    <div class="card"><b>${esc(t('Agregar una pregunta', 'Add a question'))}</b>
      <div class="row nowrap"><input type="text" data-c placeholder="${esc(t('Categoría', 'Category'))}" style="width:260px"><input type="text" data-q class="grow" placeholder="${esc(t('Pregunta', 'Question'))}"></div>
      <div class="row nowrap"><input type="text" data-a class="grow" placeholder="${esc(t('Respuesta', 'Answer'))}"><button class="btn" data-add>${ic('plus')}${esc(t('Agregar', 'Add'))}</button></div></div>
    <div class="card"><b>${esc(t(`${s.questions.length} preguntas`, `${s.questions.length} questions`))}</b>
      ${s.questions.map((q, i) => `<div class="list-row"><span class="small muted" style="width:200px">${esc(q.category)}</span><span class="grow">${esc(q.text)}</span>
        <button class="ibtn" style="color:var(--danger)" data-del="${i}" aria-label="${esc(t('Borrar', 'Delete'))}">${ic('trash')}</button></div>`).join('')}</div>`;
  main.querySelector('[data-actions]').append(importButton(t('Cargar preguntas', 'Load questions'), ACCEPT, async (file) => {
    const rows = await readSheet(file, ['categoria', 'pregunta']);
    const items = rows.filter((r) => r.pregunta).map((r) => ({ category: r.categoria || 'General', text: r.pregunta, answer: r.respuesta || '' }));
    const by = {}; items.forEach((x) => { by[x.category] = (by[x.category] || 0) + 1; });
    review(Object.entries(by).map(([k, v]) => `${k}: ${v} ${t('preguntas', 'questions')}`).join('\n'), [],
      () => store.update(() => ({ questions: items })),
      () => store.update((x) => ({ questions: [...x.questions, ...items] })));
  }));
  onTap(main.querySelector('[data-add]'), () => {
    const c = main.querySelector('[data-c]').value.trim(), q = main.querySelector('[data-q]').value.trim(), a = main.querySelector('[data-a]').value.trim();
    if (!q) { sound.play('deny'); return; }
    store.update((x) => ({ questions: [...x.questions, { category: c || 'General', text: q, answer: a }] }));
  }, 'confirm');
  main.querySelectorAll('[data-del]').forEach((b) => onTap(b, () => store.update((x) => ({ questions: x.questions.filter((_, j) => j !== +b.dataset.del) }))));
}

// ---------------- Favoritos ----------------
function favorites(main) {
  const s = store.get();
  main.innerHTML = h1('Favoritos de la ventana web', 'Web window favorites', 'Enlaces recomendados para los docentes. Solo se permiten direcciones https.', 'Recommended links for teachers. Only https addresses are allowed.')
    + `<div class="card"><div class="row nowrap"><input type="text" data-n placeholder="${esc(t('Nombre', 'Name'))}" style="width:300px"><input type="url" data-u class="grow" placeholder="https://">
      <button class="btn" data-add>${ic('plus')}${esc(t('Agregar', 'Add'))}</button></div><p class="small" style="color:var(--danger);margin:0" hidden data-err>${esc(t('Dirección no válida: debe empezar con https://', 'Invalid address: it must start with https://'))}</p></div>
    <div class="card">${s.favorites.map((f, i) => `<div class="list-row"><b style="width:300px">${esc(f.name)}</b><span class="grow small muted">${esc(f.url)}</span>
      <button class="ibtn" style="color:var(--danger)" data-del="${i}" aria-label="${esc(t('Borrar', 'Delete'))}">${ic('trash')}</button></div>`).join('') || `<p class="muted" style="margin:0">${esc(t('Sin favoritos.', 'No favorites.'))}</p>`}</div>`;
  onTap(main.querySelector('[data-add]'), () => {
    const u = normalizeUrl(main.querySelector('[data-u]').value);
    if (!u) { main.querySelector('[data-err]').hidden = false; sound.play('deny'); return; }
    const n = main.querySelector('[data-n]').value.trim() || u;
    store.update((x) => ({ favorites: [...x.favorites, { name: n, url: u }] }));
    sound.play('confirm');
  }, null);
  main.querySelectorAll('[data-del]').forEach((b) => onTap(b, () => store.update((x) => ({ favorites: x.favorites.filter((_, j) => j !== +b.dataset.del) }))));
}

// ---------------- Ajustes ----------------
function settings(main) {
  const s = store.get();
  main.innerHTML = h1('Ajustes', 'Settings') + `
    <div class="card">
      <div class="row nowrap"><b class="grow">${esc(t('Sonidos de la interfaz', 'Interface sounds'))}</b><span data-sw1></span></div>
      <div class="row nowrap"><b class="grow">${esc(t('Música en el temporizador (acelera al final)', 'Timer music (speeds up at the end)'))}</b><span data-sw2></span></div>
    </div>
    <div class="card"><b>${esc(t('Cambiar PIN de administración', 'Change admin PIN'))}</b>
      <div class="row nowrap"><input type="password" inputmode="numeric" maxlength="8" style="width:360px" placeholder="${esc(t('Nuevo PIN (4 a 8 dígitos)', 'New PIN (4 to 8 digits)'))}" autocomplete="new-password">
      <button class="btn" data-pin>${esc(t('Guardar', 'Save'))}</button></div></div>
    <div class="card"><b>${esc(t('Datos de este panel', 'Data on this panel'))}</b>
      <p class="small muted" style="margin:0">${esc(t('Todo se guarda en el navegador de este panel. Puedes copiar la configuración a otro panel con un archivo de respaldo.', 'Everything is stored in this panel’s browser. You can copy the setup to another panel with a backup file.'))}</p>
      <div class="row"><button class="btn sec" data-export>${ic('download')}${esc(t('Descargar respaldo', 'Download backup'))}</button><span data-import></span></div></div>
    <p class="small muted">${esc(t('Versión 1.0 · La sincronización con Firebase llega en la fase 2.', 'Version 1.0 · Firebase sync comes in phase 2.'))}</p>`;
  main.querySelector('[data-sw1]').replaceWith(switchEl(s.uiSounds, (v) => store.update(() => ({ uiSounds: v })), t('Sonidos', 'Sounds')));
  main.querySelector('[data-sw2]').replaceWith(switchEl(s.timerMusic, (v) => store.update(() => ({ timerMusic: v })), t('Música', 'Music')));
  onTap(main.querySelector('[data-pin]'), () => {
    const v = main.querySelector('input[type=password]').value;
    if (!/^\d{4,8}$/.test(v)) { sound.play('deny'); toast(t('El PIN debe tener de 4 a 8 dígitos.', 'The PIN must have 4 to 8 digits.')); return; }
    store.update(() => ({ adminPin: v })); toast(t('PIN actualizado.', 'PIN updated.')); main.querySelector('input[type=password]').value = '';
  }, 'confirm');
  onTap(main.querySelector('[data-export]'), () => {
    const blob = new Blob([JSON.stringify(store.get(), null, 1)], { type: 'application/json' });
    const a = el(`<a download="respaldo-asi-aprendemos.json"></a>`); a.href = URL.createObjectURL(blob); a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  const imp = el(`<label class="btn sec">${ic('upload')}${esc(t('Cargar respaldo', 'Load backup'))}<input type="file" accept=".json,application/json" hidden></label>`);
  imp.querySelector('input').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.events)) throw new Error('archivo no válido');
      store.update(() => ({ ...data, seeded: true })); toast(t('Respaldo cargado.', 'Backup loaded.'));
    } catch { sound.play('deny'); toast(t('El archivo no es un respaldo válido.', 'The file is not a valid backup.')); }
  });
  main.querySelector('[data-import]').replaceWith(imp);
}
