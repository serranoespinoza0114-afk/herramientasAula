// Sonidos de la interfaz, sintetizados con Web Audio (no necesitan archivos).
// Para usar sonidos propios, ponga los archivos en /sonidos y su nombre en sonidos/sonidos.json.
// La música del temporizador también se genera aquí y acelera al final.

const NAMES = {
  open: 'ui_abrir', close: 'ui_cerrar', setting: 'ui_ajuste', confirm: 'ui_confirmar', deny: 'ui_negar',
  pick: 'ui_seleccion', tick: 'ui_tic', notify: 'ui_notificacion', warning: 'ui_aviso', timeup: 'ui_fin_tiempo', noise: 'ui_ruido',
};

let ctx = null;
let master = null;
let enabled = true;
const custom = {};          // nombre → AudioBuffer
let musicFile = null;       // ruta de musica_temporizador si existe

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Nota con envolvente suave. */
function tone(freq, start, dur, { type = 'sine', gain = 0.25, to = null, attack = 0.005 } = {}) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

/** Campana: fundamental más armónicos que se apagan. */
function bell(freq, start, dur = 0.6, gain = 0.2) {
  tone(freq, start, dur, { gain });
  tone(freq * 2, start, dur * 0.6, { gain: gain * 0.35 });
  tone(freq * 3.01, start, dur * 0.35, { gain: gain * 0.15 });
}

const SYNTH = {
  open: () => { tone(660, 0, 0.09, { gain: 0.16 }); tone(990, 0.06, 0.12, { gain: 0.14 }); },
  close: () => { tone(880, 0, 0.09, { gain: 0.14 }); tone(587, 0.06, 0.12, { gain: 0.12 }); },
  setting: () => tone(1400, 0, 0.035, { type: 'triangle', gain: 0.08 }),
  confirm: () => { bell(1047, 0, 0.35, 0.14); bell(1319, 0.08, 0.35, 0.13); bell(1568, 0.16, 0.5, 0.13); },
  deny: () => { tone(330, 0, 0.14, { type: 'triangle', gain: 0.2 }); tone(247, 0.14, 0.2, { type: 'triangle', gain: 0.2 }); },
  pick: () => { bell(1319, 0, 0.7, 0.18); bell(1976, 0.09, 0.8, 0.12); },
  tick: () => tone(1800, 0, 0.025, { type: 'square', gain: 0.04 }),
  notify: () => { bell(880, 0, 0.5, 0.15); bell(1175, 0.15, 0.7, 0.15); },
  warning: () => { tone(988, 0, 0.12, { gain: 0.18 }); tone(988, 0.2, 0.12, { gain: 0.18 }); },
  timeup: () => { [0, 0.25, 0.5, 1.0, 1.25, 1.5].forEach((s, i) => bell([784, 988, 1175][i % 3], s, 0.9, 0.2)); },
  noise: () => tone(700, 0, 0.45, { type: 'sine', gain: 0.2, to: 350 }),
};

export const sound = {
  setEnabled(v) { enabled = v; },
  /** Activa el audio tras el primer toque (requisito de los navegadores). */
  unlock() { ac(); },
  play(kind, force = false) {
    if ((!enabled && !force) || !kind) return;
    const c = ac(); if (!c) return;
    const buf = custom[NAMES[kind]];
    if (buf) { const s = c.createBufferSource(); s.buffer = buf; s.connect(master); s.start(); return; }
    SYNTH[kind]?.();
  },
  async loadCustom() {
    try {
      const r = await fetch('sonidos/sonidos.json', { cache: 'no-store' });
      if (!r.ok) return;
      const list = await r.json();
      for (const file of list) {
        const name = file.replace(/\.[a-z0-9]+$/i, '');
        if (name === 'musica_temporizador') { musicFile = 'sonidos/' + file; continue; }
        const data = await (await fetch('sonidos/' + file)).arrayBuffer();
        const c = ac(); if (!c) return;
        custom[name] = await c.decodeAudioData(data);
      }
    } catch { /* sin sonidos propios */ }
  },
  music: createMusic(),
};

// ---------- Música del temporizador ----------
// Progresión I–V–vi–IV con arpegio tipo marimba. speed: 1 normal, hasta 1.5 al final.
function createMusic() {
  let timer = null, nextTime = 0, step = 0, speed = 1, audio = null;
  const chords = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]];
  const pattern = [0, 1, 2, 3, 2, 1, 2, 3];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function marimba(freq, at, gain) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o2.type = 'sine';
    o.frequency.value = freq; o2.frequency.value = freq * 4;
    const g2 = c.createGain(); g2.gain.value = 0.12;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
    o.connect(g); o2.connect(g2).connect(g); g.connect(master);
    o.start(at); o2.start(at); o.stop(at + 0.5); o2.stop(at + 0.5);
  }

  function schedule() {
    const c = ac(); if (!c) return;
    const beat = 60 / (100 * speed) / 2; // corcheas a 100 bpm
    while (nextTime < c.currentTime + 0.15) {
      const bar = Math.floor(step / 8) % chords.length;
      const chord = chords[bar];
      marimba(hz(chord[pattern[step % 8]] + 12), nextTime, 0.09);
      if (step % 8 === 0) marimba(hz(chord[0] - 12), nextTime, 0.12);
      nextTime += beat; step++;
    }
  }

  return {
    start() {
      this.stop();
      if (musicFile) {
        audio = new Audio(musicFile); audio.loop = true; audio.preservesPitch = true; audio.play().catch(() => {});
        return;
      }
      const c = ac(); if (!c) return;
      speed = 1; step = 0; nextTime = c.currentTime + 0.05;
      timer = setInterval(schedule, 50);
    },
    setSpeed(v) { speed = v; if (audio) audio.playbackRate = v; },
    stop() { clearInterval(timer); timer = null; if (audio) { audio.pause(); audio = null; } },
  };
}
