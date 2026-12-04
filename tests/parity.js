// Tes paritas: Sim (JS) harus sama persis dengan sim.py pada vektor golden_sim.json.
// Jalankan dari folder prototype_static: node tests/parity.js
const fs = require('fs'), path = require('path');
const Sim = require('../js/sim.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'datapack.json'), 'utf8'));
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden_sim.json'), 'utf8'));
const cache = {};
const sites = (p, thr, built) => cache[p + thr + built] || (cache[p + thr + built] = Sim.buildSites(D.stations, {p, thr, built}));
const canon = v => Array.isArray(v) ? v.map(canon) : (v && typeof v === 'object') ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const eq = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
let bad = 0, n = {sim: 0, gaps: 0};
for (const c of G) {
  const s = sites(c.p, c.thr, c.built);
  let got;
  if (c.t === 'sim') got = Sim.simulate(s, c.ok, c.dk, {ev_range_km: c.rng, soc_start: c.soc, derating: c.der, buffer: c.buf, band_hi: 50, band_lo: 30}, c.haz);
  else got = Sim.gaps(s, c.dir, c.rng, c.der, c.soc, c.buf, c.haz);
  n[c.t]++;
  const want = c.out;
  if (c.t === 'sim') { delete want.warnings; delete got.warnings; }
  if (!eq(got, want)) { if (bad++ < 3) console.log('BEDA', JSON.stringify(c).slice(0, 200), '\n JS ', JSON.stringify(got).slice(0, 400), '\n PY ', JSON.stringify(want).slice(0, 400)); }
}
console.log(`simulate ${n.sim} kasus, gaps ${n.gaps} kasus, selisih ${bad}`);
process.exit(bad ? 1 : 0);
