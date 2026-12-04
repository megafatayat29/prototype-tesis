// Tes paritas mesin antrean: Queue (JS) harus sama dengan CSV hasil notebooks/03_model_antrean_v1.py.
// Jalankan dari folder prototype_static: node tests/parity_queue.js [folder_data_processed]
const fs = require('fs'), path = require('path');
const Queue = require('../js/queue.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'datapack.json'), 'utf8'));
const PROC = process.argv[2] || path.join(__dirname, '..', '..', 'data', 'processed');
const PFX = 'antrean_gap_per_rest_area_v1_c80_excl_';

function parseCSV(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (ch !== '\r') f += ch;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift().map(s => s.replace(/^﻿/, ''));
  return rows.filter(r => r.length === h.length).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const num = s => s === 'inf' ? Infinity : Number(s);
const SPECS = [
  {f: 'phN008_P006_ev.csv', o: {phN: 0.08, phP: 0.06}},
  {f: 'phN008_P006.csv', o: {phN: 0.08, phP: 0.06}},
  {f: 'phN008_P006_ev_up50.csv', o: {phN: 0.08, phP: 0.06, upgradeKw: 50}},
  {f: 'phN008_P006_up50.csv', o: {phN: 0.08, phP: 0.06, upgradeKw: 50}},
  {f: 'proyeksi2030.csv', o: {phN: 0.08, phP: 0.06}},
  ...['N008_P006', 'N011_P006', 'N008_P008', 'N011_P008', 'N008_P010', 'N010_P010'].map(c => ({f: 'sens14_' + c + '.csv', o: {phN: Number(c.slice(1, 4)) / 100, phP: Number(c.slice(6, 9)) / 100}}))
];
const FIELDS = ['c_existing', 'kw_existing', 'lam_puncak_hari', 'wq_puncak_existing_menit', 'wq_normal_existing_menit', 'n_tambah_puncak', 'n_tambah_normal',
  'wq_setelah_menit', 'n_box_lambat', 'kw_box_min', 'n_tambah_puncak_jika_upgrade', 'n_tambah_normal_jika_upgrade'];
let total = 0, bad = 0, skipped = [];
for (const sp of SPECS) {
  const fp = path.join(PROC, PFX + sp.f);
  if (!fs.existsSync(fp)) { skipped.push(sp.f); continue; }
  const rows = parseCSV(fs.readFileSync(fp, 'utf8')); let nb = 0;
  for (const r of rows) {
    const got = Queue.evaluate(D.queue, Number(r.rest_area_no), r.lam_level, Number(r.pangsa_ev), r.unit_tambahan, sp.o);
    total++;
    let diff = null;
    if (!got) diff = 'stasiun tidak ada';
    else {
      for (const k of FIELDS) if (!Object.is(got[k], num(r[k])) && got[k] !== num(r[k])) { diff = `${k}: JS ${got[k]} CSV ${r[k]}`; break; }
      if (!diff && got.jenis_gap !== r.jenis_gap) diff = `jenis_gap: JS ${got.jenis_gap} CSV ${r.jenis_gap}`;
      if (!diff && got.jenis !== r.jenis) diff = `jenis: JS ${got.jenis} CSV ${r.jenis}`;
    }
    if (diff) { nb++; bad++; if (bad <= 5) console.log('BEDA', sp.f, r.rest_area_no, r.lam_level, r.pangsa_ev, r.unit_tambahan, diff); }
  }
  console.log(`${sp.f}: ${rows.length} baris, selisih ${nb}`);
}
console.log(`total ${total} baris, selisih ${bad}` + (skipped.length ? `, berkas tidak ditemukan: ${skipped.join(', ')}` : ''));
process.exit(bad ? 1 : 0);
