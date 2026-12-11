// Lectura de hojas de cálculo .xlsx (con fflate) y .csv, sin servidores.
import { unzipSync, strFromU8 } from './vendor/fflate.js';

export const norm = (s) => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, '_');

/** Devuelve filas {encabezado: valor} de la primera hoja que tenga las columnas requeridas. */
export async function readSheet(file, required) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const isZip = buf[0] === 0x50 && buf[1] === 0x4b;
  const sheets = isZip ? readXlsx(buf) : [readCsv(new TextDecoder('utf-8').decode(buf))];
  for (const rows of sheets) {
    const hi = rows.findIndex((r) => required.every((k) => r.some((c) => norm(c) === k)));
    if (hi < 0) continue;
    const head = rows[hi].map(norm);
    return rows.slice(hi + 1)
      .filter((r) => r.some((c) => String(c).trim() !== ''))
      .map((r) => Object.fromEntries(head.map((h, i) => [h, String(r[i] ?? '').trim()])));
  }
  throw new Error(`No se encontraron las columnas: ${required.join(', ')}`);
}

export function readCsv(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q && c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
    else if (c === '"') q = !q;
    else if (!q && c === sep) { row.push(cell); cell = ''; }
    else if (!q && (c === '\n' || c === '\r')) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = ''; rows.push(row); row = [];
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function readXlsx(buf) {
  const files = unzipSync(buf, { filter: (f) => f.name.startsWith('xl/') });
  const xml = (name) => files[name] ? new DOMParser().parseFromString(strFromU8(files[name]), 'application/xml') : null;
  const shared = [];
  const ss = xml('xl/sharedStrings.xml');
  if (ss) for (const si of ss.getElementsByTagName('si')) {
    // Texto de la celda sin el texto fonético (rPh)
    let s = '';
    for (const tnode of si.getElementsByTagName('t')) if (tnode.parentNode.nodeName !== 'rPh') s += tnode.textContent;
    shared.push(s);
  }
  const dateStyles = new Set();
  const st = xml('xl/styles.xml');
  if (st) {
    const custom = new Set();
    for (const f of st.getElementsByTagName('numFmt')) {
      const code = (f.getAttribute('formatCode') || '').toLowerCase().replace(/"[^"]*"/g, '');
      if ((code.includes('d') && code.includes('m')) || code.includes('yy')) custom.add(+f.getAttribute('numFmtId'));
    }
    const xfs = st.getElementsByTagName('cellXfs')[0];
    if (xfs) [...xfs.getElementsByTagName('xf')].forEach((xf, i) => {
      const id = +xf.getAttribute('numFmtId');
      if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || custom.has(id)) dateStyles.add(i);
    });
  }
  const sheetNames = Object.keys(files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
  return sheetNames.map((name) => {
    const doc = xml(name);
    const rows = [];
    for (const r of doc.getElementsByTagName('row')) {
      const out = [];
      for (const c of r.getElementsByTagName('c')) {
        const ref = c.getAttribute('r') || 'A1';
        let col = 0; for (const ch of ref) { if (!/[A-Z]/i.test(ch)) break; col = col * 26 + (ch.toUpperCase().charCodeAt(0) - 64); }
        const type = c.getAttribute('t') || '';
        const s = +(c.getAttribute('s') || -1);
        const v = c.getElementsByTagName('v')[0]?.textContent ?? [...c.getElementsByTagName('t')].map((x) => x.textContent).join('');
        let val = v;
        if (type === 's') val = shared[+v] ?? '';
        else if (type === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
        else if (!type && dateStyles.has(s) && v !== '' && !isNaN(+v)) val = serialToIso(+v);
        else if (!type && /\.0$/.test(v)) val = v.slice(0, -2);
        out[col - 1] = val;
      }
      rows.push(Array.from(out, (x) => x ?? ''));
    }
    return rows;
  });
}

function serialToIso(n) {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000);
  return d.toISOString().slice(0, 10);
}

/** Acepta 2027-03-01, 01/03/2027 o un número de serie de Excel. */
export function parseDate(s) {
  s = String(s ?? '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  if (/^\d{5}(\.\d+)?$/.test(s)) return serialToIso(+s);
  return null;
}
function iso(y, mo, d) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
