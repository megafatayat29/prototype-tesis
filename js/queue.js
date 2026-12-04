/* Mesin antrean M/M/c (Erlang C). Port dari notebooks/03_model_antrean_v1.py (service_rate, erlang_c_wait,
   build_supply, solve) dan blok keluaran jenis gap. Murni, tanpa DOM. Browser: window.Queue. Node: module.exports.
   Satuan: lambda per hari, waktu dalam jam di dalam, menit di keluaran. */
(function (root) {
  'use strict';
  const pyRound = (x, n) => {
    const m = Math.pow(10, n), y = x * m;
    if (n === 1 && Number.isInteger(x * 4) && (x * 4) % 2 !== 0) { const f = Math.floor(y); return (f % 2 === 0 ? f : f + 1) / m; }
    if (n === 2 && Number.isInteger(x * 8) && (x * 8) % 2 !== 0) { const f = Math.floor(y); return (f % 2 === 0 ? f : f + 1) / m; }
    return Number(x.toFixed(n));
  };

  function serviceRate(Q, kw, ac, dsoc) {
    let s = 0;
    for (const e of Q.ev) {
      const p = ac ? Math.min(kw, 11.0) * Q.eff_ac : Math.min(kw, e.acc) * Q.taper_dc;
      s += dsoc * e.kwh / p;
    }
    return 1.0 / (s / Q.ev.length);
  }

  function erlangCWait(Q, lam, muBar, c) {
    if (c <= 0) return Infinity;
    let rho = lam / (c * muBar), extra = 0.0;
    if (rho >= 0.99) { extra = Math.max(rho - 0.99, 0.0) * Q.peak_window_h; lam = 0.99 * c * muBar; rho = 0.99; }
    const a = lam / muBar;
    let b = 1.0;
    for (let k = 1; k <= c; k++) b = a * b / (k + a * b);
    const pc = b / (1 - rho * (1 - b));
    return pc / (c * muBar - lam) + extra;
  }

  /* baris supply dari agregat kelas box [[n, kw_total], ...] */
  function buildSupply(Q, classes, upgradeKw) {
    const boxes = [];
    for (const [n, kwTot] of classes) for (let i = 0; i < n; i++) boxes.push(kwTot / n);
    const mus = boxes.map(k => serviceRate(Q, k, k <= 7.5, Q.dsoc));
    const muUp = serviceRate(Q, upgradeKw, false, Q.dsoc);
    const musUp = mus.map(m => Math.max(m, muUp));
    const sum = a => a.reduce((x, y) => x + y, 0);
    return {c: boxes.length, mu_sum: sum(mus), kw: sum(boxes), mu_sum_up: sum(musUp),
            n_box_lambat: boxes.filter(k => k < upgradeKw).length, kw_box_min: boxes.length ? Math.min(...boxes) : 0.0};
  }

  /* o: {target_h, unitSpec (opsional, ganti Q.units[unitKey])}. Keluaran [w0 jam, n unit, w akhir jam atau Infinity bila gagal] */
  function solve(Q, lamDay, share, sup, unitKey, ph, o) {
    const target = (o && o.target_h != null) ? o.target_h : Q.target_h;
    const lamH = lamDay * share / Q.share_base * ph;
    const c0 = sup.c, mus0 = sup.mu_sum;
    const w0 = c0 > 0 ? erlangCWait(Q, lamH, mus0 / c0, c0) : (lamH > 0 ? Infinity : 0.0);
    const u = (o && o.unitSpec) || Q.units[unitKey];
    const muU = serviceRate(Q, u.kw, u.ac, Q.dsoc);
    let n = 0, w = w0;
    while (w > target && n < Q.max_add) {
      n++;
      const c = c0 + n, mus = mus0 + n * muU;
      w = erlangCWait(Q, lamH, mus / c, c);
    }
    return [w0, n, w <= target ? w : Infinity];
  }

  /* Evaluasi satu stasiun pada satu skenario. Keluaran setara satu baris CSV antrean. */
  function evaluate(Q, no, lvl, share, unitKey, o) {
    o = o || {};
    const st = Q.stasiun[no]; if (!st) return null;
    const phN = o.phN != null ? o.phN : 0.08, phP = o.phP != null ? o.phP : 0.06, upKw = o.upgradeKw != null ? o.upgradeKw : Q.upgrade_kw;
    const sr = buildSupply(Q, st.box, upKw);
    const sup = {c: sr.c, mu_sum: sr.mu_sum}, supUp = {c: sr.c, mu_sum: sr.mu_sum_up};
    const lp = st.lam_p[lvl], ln = st.lam_n[lvl], op = {target_h: o.target_h, unitSpec: o.unitSpec};
    const [wp, np_, wfp] = solve(Q, lp, share, sup, unitKey, phP, op);
    const [wn, nn] = solve(Q, ln, share, sup, unitKey, phN, op);
    const [, nup] = solve(Q, lp, share, supUp, unitKey, phP, op);
    const [, nun] = solve(Q, ln, share, supUp, unitKey, phN, op);
    const jg = np_ === 0 ? '-' : sr.c === 0 ? 'Kandidat baru (c=0)' : nup === 0 ? 'Kualitas charger' : nup < np_ ? 'Volume + kualitas' : 'Volume';
    const min = w => Number.isFinite(w) ? pyRound(w * 60, 1) : Infinity;
    return {rest_area_no: no, c_existing: sr.c, kw_existing: Math.round(sr.kw), lam_level: lvl, pangsa_ev: share, unit_tambahan: unitKey,
            lam_puncak_hari: pyRound(lp, 2), wq_puncak_existing_menit: min(wp), wq_normal_existing_menit: min(wn),
            n_tambah_puncak: np_, n_tambah_normal: nn, wq_setelah_menit: min(wfp), n_box_lambat: sr.n_box_lambat, kw_box_min: sr.kw_box_min,
            n_tambah_puncak_jika_upgrade: nup, n_tambah_normal_jika_upgrade: nun, jenis_gap: jg,
            jenis: np_ === 0 ? 'tidak butuh' : nn > 0 ? 'permanen (gap juga saat normal)' : 'portabel (gap hanya puncak)'};
  }

  /* Kurva Wq (menit) terhadap jumlah unit tambahan 0..nMax, hari puncak dan hari normal */
  function curve(Q, no, lvl, share, unitKey, o, nMax) {
    o = o || {};
    const st = Q.stasiun[no]; if (!st) return null;
    const phN = o.phN != null ? o.phN : 0.08, phP = o.phP != null ? o.phP : 0.06, upKw = o.upgradeKw != null ? o.upgradeKw : Q.upgrade_kw;
    const sr = buildSupply(Q, st.box, upKw);
    const u = o.unitSpec || Q.units[unitKey], muU = serviceRate(Q, u.kw, u.ac, Q.dsoc);
    const at = (lamDay, ph, n) => {
      const lamH = lamDay * share / Q.share_base * ph, c = sr.c + n;
      if (c === 0) return lamH > 0 ? Infinity : 0.0;
      return erlangCWait(Q, lamH, (sr.mu_sum + n * muU) / c, c) * 60;
    };
    const out = [];
    for (let n = 0; n <= nMax; n++) out.push({n, puncak: at(st.lam_p[lvl], phP, n), normal: at(st.lam_n[lvl], phN, n)});
    return out;
  }

  const api = {serviceRate, erlangCWait, buildSupply, solve, evaluate, curve, pyRound};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Queue = api;
})(typeof window !== 'undefined' ? window : globalThis);
