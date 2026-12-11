// Ventana web: sitios, videos, simulaciones o código HTML pegado.
// Nota: algunos sitios no permiten mostrarse dentro de otra página; en ese caso se ofrece abrirlos aparte.
import * as store from '../store.js';
import { t } from '../i18n.js';
import { sound } from '../sound.js';
import { esc, ic, el, onTap } from '../ui.js';
import { changed } from './random.js';

export function normalizeUrl(input) {
  const v = String(input || '').trim();
  if (!v) return null;
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(v) ? v : 'https://' + v);
    return u.protocol === 'https:' && u.hostname ? u.href : null;
  } catch { return null; }
}

/** Convierte enlaces de YouTube a su versión para insertar, que sí se puede mostrar en una ventana. */
export function embeddable(url) {
  try {
    const u = new URL(url);
    if (/(^|\.)youtube\.com$/.test(u.hostname) && u.searchParams.get('v')) return `https://www.youtube-nocookie.com/embed/${u.searchParams.get('v')}`;
    if (u.hostname === 'youtu.be') return `https://www.youtube-nocookie.com/embed${u.pathname}`;
  } catch { /* nada */ }
  return url;
}

const wrap = (code) => /<html/i.test(code) ? code : `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe,video,embed{width:100%;height:100%;border:0;display:block}</style></head><body>${code}</body></html>`;

export function web(root) {
  let address = '', mode = null, current = '', htmlOpen = false, html = '', error = '';

  function show(url) {
    const u = normalizeUrl(url);
    if (!u) { error = t('Solo se permiten direcciones https.', 'Only https addresses are allowed.'); sound.play('deny'); render(); return; }
    address = u; current = embeddable(u); mode = 'url'; error = ''; htmlOpen = false; render();
  }

  function render() {
    const s = store.get();
    root.innerHTML = `<div style="position:absolute;inset:0;display:flex;flex-direction:column">
      <div class="col" style="background:var(--alt);padding:16px;gap:10px">
        <div class="row nowrap">
          <input type="url" class="grow" placeholder="${esc(t('Dirección web, por ejemplo phet.colorado.edu', 'Web address, e.g. phet.colorado.edu'))}" value="${esc(address)}" aria-label="${esc(t('Dirección web', 'Web address'))}">
          <button class="btn" data-open>${ic('link')}${esc(t('Abrir', 'Open'))}</button>
          <button class="btn sec" data-code>${ic('code')}${esc(t('Pegar código', 'Paste code'))}</button>
          ${mode === 'url' ? `<a class="btn sec" href="${esc(address)}" target="_blank" rel="noopener">${esc(t('Abrir aparte', 'Open separately'))}</a>` : ''}
        </div>
        ${s.favorites.length ? `<div class="row nowrap" style="overflow-x:auto">${s.favorites.map((f, i) => `<button class="pill" style="height:48px" data-fav="${i}">${esc(f.name)}</button>`).join('')}</div>` : ''}
        ${htmlOpen ? `<textarea placeholder="${esc(t('Pegue aquí el código para insertar (por ejemplo, el de un video o una simulación)', 'Paste the embed code here (for example, a video or a simulation)'))}">${esc(html)}</textarea>
          <div class="row"><button class="btn" data-show>${esc(t('Mostrar', 'Show'))}</button></div>` : ''}
        ${error ? `<p class="small" style="color:var(--danger);margin:0">${esc(error)}</p>` : ''}
      </div>
      <div class="grow" data-view style="position:relative;background:#fff"></div></div>`;
    const input = root.querySelector('input');
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') show(input.value); });
    onTap(root.querySelector('[data-open]'), () => show(input.value));
    onTap(root.querySelector('[data-code]'), () => { htmlOpen = !htmlOpen; address = input.value; render(); });
    root.querySelectorAll('[data-fav]').forEach((b) => onTap(b, () => show(store.get().favorites[+b.dataset.fav].url)));
    const ta = root.querySelector('textarea');
    if (ta) {
      ta.addEventListener('input', () => { html = ta.value; });
      onTap(root.querySelector('[data-show]'), () => { if (html.trim()) { mode = 'html'; htmlOpen = false; error = ''; render(); } });
    }
    const view = root.querySelector('[data-view]');
    if (mode === 'url') {
      view.innerHTML = `<iframe style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-presentation allow-popups"></iframe>`;
      view.querySelector('iframe').src = current;
    } else if (mode === 'html') {
      const f = el(`<iframe style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="autoplay; fullscreen; encrypted-media" allowfullscreen sandbox="allow-scripts allow-presentation allow-popups"></iframe>`);
      f.srcdoc = wrap(html);
      view.append(f);
    } else {
      view.innerHTML = `<div style="position:absolute;inset:0;display:grid;place-items:center;padding:48px;text-align:center"><p class="muted" style="max-width:680px">${esc(t('Escribe una dirección, elige un favorito o pega el código para insertar un video o una simulación.', 'Type an address, pick a favorite, or paste the embed code of a video or simulation.'))}</p></div>`;
    }
  }
  render();
  return { refresh: (s, prev) => { if (changed(s, prev, 'language', 'favorites')) render(); } };
}
