// Reloj (agujas, digital, temporizador, cronómetro) y Agenda de la clase.
import * as store from '../store.js';
import * as time from '../time.js';
import { t, getLang } from '../i18n.js';
import { sound } from '../sound.js';
import { esc, ic, el, onTap, stepper, fit, fmtTime } from '../ui.js';
import { longDate } from '../calendar.js';
import { changed } from './random.js';

// ---------- Esferas de reloj ----------
const STYLES = [['clasico', 'Clásico', 'Classic'], ['minimal', 'Minimalista', 'Minimal'], ['institucional', 'Institucional', 'School color'], ['oscuro', 'Oscuro', 'Dark'], ['digital', 'Digital', 'Digital']];
const pol = (a, r) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)];

function face(style) {
  const C = {
    clasico: { face: '#fff', ring: '#111', ink: '#111', sec: '#E11D48' },
    minimal: { face: '#fff', ring: '#1E2A3A', ink: '#1E2A3A', sec: 'var(--p)' },
    institucional: { face: 'var(--p)', ring: 'var(--p)', ink: '#fff', sec: '#fff' },
    oscuro: { face: '#0B0F14', ring: '#2A3440', ink: '#7FE3FF', sec: '#B9F2FF' },
  }[style] || {};
  let marks = '';
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    if (style === 'minimal') { if (major) { const [x, y] = pol(i * 6, 74); marks += `<circle cx="${x}" cy="${y}" r="${i % 15 ? 4.5 : 7}" fill="${C.ink}"/>`; } continue; }
    const [a, b] = pol(i * 6, 86), [c, d] = pol(i * 6, major ? 72 : 80);
    marks += `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${C.ink}" stroke-width="${major ? 4 : 1.5}" stroke-linecap="round" opacity="${major ? 1 : .6}"/>`;
  }
  let nums = '';
  if (style === 'clasico') for (let i = 1; i <= 12; i++) { const [x, y] = pol(i * 30, 60); nums += `<text x="${x}" y="${y}" font-size="16" font-weight="800" font-family="Montserrat,sans-serif" text-anchor="middle" dominant-baseline="central" fill="${C.ink}">${i}</text>`; }
  const glow = style === 'oscuro' ? ' style="filter:drop-shadow(0 0 3px #7FE3FF)"' : '';
  return `<svg viewBox="0 0 200 200" role="img" aria-label="Reloj">
    <circle cx="100" cy="100" r="95" fill="${C.face}" stroke="${C.ring}" stroke-width="8"/>
    <g${glow}>${marks}${nums}
    <line data-h x1="100" y1="110" x2="100" y2="52" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
    <line data-m x1="100" y1="112" x2="100" y2="30" stroke="${C.ink}" stroke-width="4.5" stroke-linecap="round"/>
    <line data-s x1="100" y1="118" x2="100" y2="24" stroke="${C.sec}" stroke-width="1.8" stroke-linecap="round"/></g>
    <circle cx="100" cy="100" r="5" fill="${C.sec}"/></svg>`;
}

/** Anillo que se vacía con el tiempo. */
function ring(progress, color, center, sub = '') {
  const r = 88, L = 2 * Math.PI * r;
  return `<svg viewBox="0 0 200 200" style="max-height:100%;max-width:100%" role="img" aria-label="${esc(center)}">
    <circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--alt)" stroke-width="14"/>
    <circle data-arc cx="100" cy="100" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round" transform="rotate(-90 100 100)" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - Math.max(0, Math.min(1, progress)))}"/>
    <text data-num x="100" y="${sub ? 98 : 106}" text-anchor="middle" font-family="Montserrat,sans-serif" font-weight="800" font-size="40" fill="var(--ink)">${esc(center)}</text>
    ${sub ? `<text x="100" y="128" text-anchor="middle" font-family="Inter,sans-serif" font-weight="600" font-size="11" fill="var(--muted)">${esc(sub)}</text>` : ''}</svg>`;
}
function setRing(svg, progress, color, center) {
  if (!svg) return;
  const arc = svg.querySelector('[data-arc]'), L = 2 * Math.PI * 88;
  arc.setAttribute('stroke-dashoffset', L * (1 - Math.max(0, Math.min(1, progress))));
  arc.setAttribute('stroke', color);
  svg.querySelector('[data-num]').textContent = center;
}

// ---------------- Reloj ----------------
export function clock(root) {
  let tab = 0, iv = 0;
  // Temporizador
  let total = 300, remaining = 300, running = false, finished = false, end = 0, lastTick = -1;
  // Cronómetro
  let swRunning = false, swStart = 0, swElapsed = 0;

  function tickFace() {
    const s = store.get();
    const p = time.parts(s.institution.timeZone);
    if (s.clockStyle === 'digital') {
      const T = root.querySelector('[data-dt]');
      if (!T) return;
      const h = getLang() === 'en' ? ((p.h % 12) || 12) : String(p.h).padStart(2, '0');
      T.textContent = `${h}:${String(p.mi).padStart(2, '0')}:${String(p.s).padStart(2, '0')}`;
      root.querySelector('[data-dd]').textContent = longDate(p.iso);
      return;
    }
    const rot = (sel, deg) => root.querySelector(sel)?.setAttribute('transform', `rotate(${deg} 100 100)`);
    rot('[data-h]', ((p.h % 12) + p.mi / 60) * 30);
    rot('[data-m]', (p.mi + p.s / 60) * 6);
    rot('[data-s]', p.s * 6);
  }

  function tickTimer() {
    if (!running) return;
    remaining = Math.max(0, Math.ceil((end - performance.now()) / 1000));
    const frac = remaining / Math.max(1, total);
    if (frac < 0.25) sound.music.setSpeed(1 + (0.25 - frac) / 0.25 * 0.5);
    if (remaining <= 10 && remaining > 0 && remaining !== lastTick) { lastTick = remaining; sound.play('tick', true); }
    if (remaining === 60 && total > 120 && lastTick !== 60) { lastTick = 60; sound.play('warning', true); }
    if (remaining <= 0) { running = false; finished = true; sound.music.stop(); sound.play('timeup', true); render(); return; }
    setRing(root.querySelector('[data-ring] svg'), frac, frac < 0.25 ? 'var(--warn)' : 'var(--p)', fmtTime(remaining));
  }

  function tickSw() {
    if (!swRunning) return;
    const ms = swElapsed + (performance.now() - swStart);
    const n = root.querySelector('[data-sw]');
    if (n) n.textContent = fmtTime(Math.floor(ms / 1000)) + '.' + Math.floor((ms % 1000) / 100);
  }

  function render() {
    const s = store.get();
    const tabs = [t('Reloj', 'Clock'), t('Temporizador', 'Timer'), t('Cronómetro', 'Stopwatch')];
    root.innerHTML = `<div class="tool"><div class="row" data-tabs></div><div class="grow" data-content style="display:flex;flex-direction:column;gap:14px;min-height:0"></div></div>`;
    const tabsEl = root.querySelector('[data-tabs]');
    tabs.forEach((label, i) => { const b = el(`<button class="pill" aria-pressed="${tab === i}">${esc(label)}</button>`); onTap(b, () => { tab = i; render(); }); tabsEl.append(b); });
    const c = root.querySelector('[data-content]');
    if (tab === 0) {
      const row = el(`<div class="row nowrap" style="overflow-x:auto;scrollbar-width:none"></div>`);
      for (const [k, es, en] of STYLES) { const b = el(`<button class="pill" style="height:44px;padding:0 16px;font-size:16px" aria-pressed="${s.clockStyle === k}">${esc(t(es, en))}</button>`); onTap(b, () => store.update(() => ({ clockStyle: k }))); row.append(b); }
      c.append(row);
      if (s.clockStyle === 'digital') {
        c.append(el(`<div class="grow" style="border-radius:24px;background:var(--p);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;min-height:0">
          <div class="grow" style="width:100%;display:flex;align-items:center;justify-content:center;min-height:0"><div class="fit" data-dt style="color:#fff;font-variant-numeric:tabular-nums;text-align:center"></div></div>
          <div data-dd style="font:700 24px var(--display)"></div></div>`));
        tickFace();
        requestAnimationFrame(() => fit(root.querySelector('[data-dt]'), 240));
      } else {
        c.append(el(`<div class="grow" style="display:flex;justify-content:center;min-height:0"><div style="height:100%;aspect-ratio:1;max-width:100%">${face(s.clockStyle)}</div></div>`));
        tickFace();
      }
    } else if (tab === 1) {
      const frac = remaining / Math.max(1, total);
      const color = finished ? '#E5484D' : frac < 0.25 ? 'var(--warn)' : 'var(--p)';
      c.innerHTML = `<div class="row nowrap grow" style="align-items:stretch;gap:24px">
        <div class="grow" data-ring style="display:flex;align-items:center;justify-content:center;min-width:0">${ring(frac, color, fmtTime(remaining), finished ? t('¡Tiempo!', 'Time\'s up!') : '')}</div>
        <div class="col" style="width:300px;justify-content:center" data-side></div></div>`;
      const side = c.querySelector('[data-side]');
      if (!running) {
        side.append(el(`<b class="muted">${esc(t('Minutos', 'Minutes'))}</b>`));
        const presets = el(`<div class="row"></div>`);
        for (const m of [1, 3, 5, 10, 15, 20]) { const b = el(`<button class="pill" style="height:52px;min-width:72px" aria-pressed="${total === m * 60}">${m}</button>`); onTap(b, () => { total = remaining = m * 60; finished = false; render(); }); presets.append(b); }
        side.append(presets);
        side.append(stepper(Math.round(total / 60), 1, 120, (v) => { total = remaining = v * 60; finished = false; setRing(root.querySelector('[data-ring] svg'), 1, 'var(--p)', fmtTime(remaining)); }, ' min'));
      }
      const go = el(`<button class="btn big">${ic(running ? 'pause' : 'play')}${esc(running ? t('Pausar', 'Pause') : t('Iniciar', 'Start'))}</button>`);
      go.addEventListener('click', () => {
        sound.play('setting');
        if (running) { running = false; sound.music.stop(); }
        else {
          if (finished || remaining <= 0) { remaining = total; finished = false; }
          running = true; end = performance.now() + remaining * 1000; lastTick = -1;
          if (s.timerMusic) sound.music.start();
        }
        render();
      });
      const rs = el(`<button class="btn sec">${ic('reset')}${esc(t('Reiniciar', 'Reset'))}</button>`);
      onTap(rs, () => { running = false; sound.music.stop(); remaining = total; finished = false; render(); });
      side.append(go, rs);
    } else {
      c.innerHTML = `<div class="stage-box"><div class="fit" data-sw style="font-variant-numeric:tabular-nums"></div></div>
        <div class="row"><button class="btn big" data-go>${ic(swRunning ? 'pause' : 'play')}${esc(swRunning ? t('Pausar', 'Pause') : t('Iniciar', 'Start'))}</button>
        <button class="btn big sec" data-rs>${ic('reset')}${esc(t('Reiniciar', 'Reset'))}</button></div>`;
      const n = c.querySelector('[data-sw]');
      const ms = swElapsed + (swRunning ? performance.now() - swStart : 0);
      n.textContent = fmtTime(Math.floor(ms / 1000)) + '.' + Math.floor((ms % 1000) / 100);
      requestAnimationFrame(() => fit(n, 220));
      onTap(c.querySelector('[data-go]'), () => {
        if (swRunning) { swElapsed += performance.now() - swStart; swRunning = false; } else { swStart = performance.now(); swRunning = true; }
        render();
      });
      onTap(c.querySelector('[data-rs]'), () => { swRunning = false; swElapsed = 0; render(); });
    }
  }

  render();
  iv = setInterval(() => { if (tab === 0) tickFace(); tickTimer(); if (tab === 2) tickSw(); }, 100);
  return {
    refresh: (s, prev) => { if (changed(s, prev, 'language', 'clockStyle', 'institution')) render(); },
    resize: () => { const n = root.querySelector('[data-dt], [data-sw]'); if (n) fit(n, 240); },
    destroy: () => { clearInterval(iv); sound.music.stop(); },
  };
}

// ---------------- Agenda ----------------
export function agenda(root) {
  let editing = false, current = 0, running = false, end = 0, iv = 0;
  let remaining = (store.get().agenda[0]?.minutes || 0) * 60;
  const items = () => store.get().agenda;
  const setItems = (agenda) => store.update(() => ({ agenda }));

  function tick() {
    if (!running) return;
    remaining = Math.max(0, Math.ceil((end - performance.now()) / 1000));
    const it = items()[current];
    if (remaining <= 0) {
      if (current < items().length - 1) { sound.play('confirm', true); current++; remaining = items()[current].minutes * 60; end = performance.now() + remaining * 1000; render(); }
      else { running = false; sound.play('timeup', true); render(); }
      return;
    }
    setRing(root.querySelector('[data-ring] svg'), remaining / ((it?.minutes || 1) * 60), 'var(--p)', fmtTime(remaining));
  }

  function render() {
    const list = items();
    if (editing) {
      root.innerHTML = `<div class="tool"><div class="col grow scroll" data-list></div>
        <div class="row"><button class="btn sec" data-add>${ic('plus')}${esc(t('Agregar actividad', 'Add activity'))}</button>
        <button class="btn" data-done>${ic('check')}${esc(t('Listo', 'Done'))}</button></div></div>`;
      const box = root.querySelector('[data-list]');
      list.forEach((it, i) => {
        const row = el(`<div class="row nowrap"><input type="text" class="grow" value="${esc(it.name)}" aria-label="${esc(t('Actividad', 'Activity'))}"><span data-st></span>
          <button class="ibtn" style="color:var(--danger)" aria-label="${esc(t('Quitar', 'Remove'))}">${ic('trash')}</button></div>`);
        row.querySelector('input').addEventListener('change', (e) => setItems(items().map((x, j) => (j === i ? { ...x, name: e.target.value } : x))));
        row.querySelector('[data-st]').replaceWith(stepper(it.minutes, 1, 120, (v) => setItems(items().map((x, j) => (j === i ? { ...x, minutes: v } : x))), ' min'));
        onTap(row.querySelector('button.ibtn'), () => setItems(items().filter((_, j) => j !== i)));
        box.append(row);
      });
      onTap(root.querySelector('[data-add]'), () => setItems([...items(), { name: t('Nueva actividad', 'New activity'), minutes: 10 }]));
      onTap(root.querySelector('[data-done]'), () => { editing = false; current = 0; remaining = (items()[0]?.minutes || 0) * 60; render(); });
      return;
    }
    const it = list[current];
    root.innerHTML = `<div class="tool" style="flex-direction:row;gap:24px">
      <div class="col grow scroll" style="gap:10px">${list.map((x, i) => `
        <div class="row nowrap" style="padding:12px 16px;border-radius:16px;${i === current ? 'background:var(--tint);outline:2px solid var(--p)' : ''}">
          <b style="font:700 22px var(--display);color:${i === current ? 'var(--p)' : 'var(--muted)'}">${i + 1}</b>
          <span class="grow" style="font-weight:600;${i < current ? 'color:var(--muted);text-decoration:line-through' : ''}">${esc(x.name)}</span>
          <span class="small muted">${x.minutes} min</span></div>`).join('')}</div>
      <div class="col grow" style="min-width:0">
        <div class="grow" data-ring style="display:flex;align-items:center;justify-content:center;min-height:0">${ring(it ? remaining / (it.minutes * 60) : 0, 'var(--p)', fmtTime(remaining), it?.name || '')}</div>
        <div class="row"><button class="btn" data-go ${it ? '' : 'disabled'}>${ic(running ? 'pause' : 'play')}${esc(running ? t('Pausar', 'Pause') : t('Iniciar', 'Start'))}</button>
          <button class="btn sec" data-next ${current < list.length - 1 ? '' : 'disabled'}>${ic('chevron_right')}${esc(t('Siguiente', 'Next'))}</button></div>
        <div class="row"><button class="btn sec" data-rs>${ic('reset')}${esc(t('Reiniciar', 'Reset'))}</button>
          <button class="btn sec" data-edit>${ic('pencil')}${esc(t('Editar', 'Edit'))}</button></div>
      </div></div>`;
    onTap(root.querySelector('[data-go]'), () => { running = !running; if (running) end = performance.now() + remaining * 1000; render(); });
    onTap(root.querySelector('[data-next]'), () => { current++; remaining = items()[current].minutes * 60; end = performance.now() + remaining * 1000; render(); });
    onTap(root.querySelector('[data-rs]'), () => { running = false; current = 0; remaining = (items()[0]?.minutes || 0) * 60; render(); });
    onTap(root.querySelector('[data-edit]'), () => { running = false; editing = true; render(); });
  }

  render();
  iv = setInterval(tick, 200);
  return {
    refresh: (s, prev) => { if (changed(s, prev, 'language') || (changed(s, prev, 'agenda') && !editing)) render(); else if (changed(s, prev, 'agenda') && editing && s.agenda.length !== prev.agenda.length) render(); },
    destroy: () => clearInterval(iv),
  };
}
