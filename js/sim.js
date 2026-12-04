/* Mesin simulator jangkauan pengemudi. Port dari prototype_api/app/sim.py (simulate dan gaps).
   Murni, tanpa DOM. Dipakai di browser (window.Sim) dan di tes Node (module.exports).
   Verdict: AMAN, TERBATAS, KRITIS, TIDAK TERJANGKAU, TIDAK PERLU. */
(function (root) {
  'use strict';
  const FAST = ['fast', 'ultrafast'];

  /* round seperti Python: pembulatan nilai biner eksak, imbang ke genap */
  function pyRound(x, n) {
    const m = Math.pow(10, n), y = x * m;
    if (n === 1 && Number.isInteger(x * 4) && (x * 4) % 2 !== 0) {            // imbang eksak (x.25, x.75)
      const f = Math.floor(y); return (f % 2 === 0 ? f : f + 1) / m;
    }
    if (n === 0 && Math.abs(x % 1) === 0.5) { const f = Math.floor(x); return f % 2 === 0 ? f : f + 1; }
    return Number(x.toFixed(n));
  }
  const fmt = (x, n) => pyRound(x, n).toFixed(n);
  const r1 = x => pyRound(x, 1);

  const rEff = p => p.ev_range_km * p.derating;
  const socAt = (p, d) => p.soc_start - 100 * d / rEff(p);
  const dAt = (p, soc) => (p.soc_start - soc) / 100 * rEff(p);

  function siteView(s, d, p) {
    return {rest_area_id: s.id, name: s.name, side: s.side, chainage_km: s.chainage_km, distance_km: r1(d),
            soc_on_arrival: r1(socAt(p, d)), n_lokasi: s.n_lokasi, n_charger: s.n_charger, total_kw: r1(s.total_kw),
            categories: s.categories.slice(), bpjt_only: false, qc_flags: []};
  }

  function simulate(sites, originKm, destKm, p, excludeHazard) {
    if (originKm === destKm) throw new Error('asal dan tujuan tidak boleh sama');
    const direction = destKm > originKm ? 'NAIK' : 'TURUN';
    const sign = direction === 'NAIK' ? 1 : -1;
    const trip = Math.abs(destKm - originKm);
    const warnings = [];
    let ahead = [];
    for (const s of sites) {
      if (!(s.on_spine && s.direction === direction && s.chainage_km != null && s.has_spklu)) continue;
      if (excludeHazard && s.excluded) continue;
      const d = sign * (s.chainage_km - originKm);
      if (d > 0 && d <= trip) ahead.push([d, s]);
    }
    ahead.sort((a, b) => a[0] - b[0]);

    const dHi = Math.max(0, dAt(p, p.band_hi)), dLo = Math.max(0, dAt(p, p.band_lo));
    if (p.soc_start <= p.band_lo) warnings.push('SoC awal sudah di bawah pita; dihitung dari SPKLU terdekat di depan asal.');
    let band = null, inBand = [], before = null, after = null, verdict, reason;
    const destSoc = socAt(p, trip);

    if (dHi >= trip) {
      verdict = 'TIDAK PERLU';
      reason = `SoC tiba di tujuan ${fmt(destSoc, 1)}%, tidak sempat memasuki pita ${fmt(p.band_hi, 0)}-${fmt(p.band_lo, 0)}%.`;
    } else {
      const bandEnd = Math.min(dLo, trip);
      band = {km_from: r1(originKm + sign * dHi), km_to: r1(originKm + sign * bandEnd), dist_from: r1(dHi), dist_to: r1(bandEnd),
              soc_from: Math.min(p.band_hi, p.soc_start), soc_to: p.band_lo, clipped_by_trip: dLo > trip};
      inBand = ahead.filter(t => dHi <= t[0] && t[0] <= bandEnd);
      const prior = ahead.filter(t => t[0] < dHi), later = ahead.filter(t => t[0] > bandEnd);
      if (prior.length) { const t = prior[prior.length - 1]; before = siteView(t[1], t[0], p); before.distance_to_band_km = r1(dHi - t[0]); }
      if (later.length) after = siteView(later[0][1], later[0][0], p);

      if (inBand.length) {
        if (inBand.some(t => FAST.some(c => t[1].categories.includes(c)))) {
          verdict = 'AMAN'; reason = 'Ada SPKLU fast/ultrafast di dalam pita 50-30%.';
        } else {
          verdict = 'TERBATAS';
          reason = 'Ada SPKLU di dalam pita, tetapi hanya standard/medium atau tercatat BPJT tanpa rincian.';
        }
      } else {
        let socN, where;
        if (after) { socN = after.soc_on_arrival; where = `SPKLU berikutnya (KM ${fmt(after.chainage_km, 0)})`; }
        else { socN = destSoc; where = 'tujuan (tidak ada SPKLU lagi di depan)'; }
        if (socN < 0) { verdict = 'TIDAK TERJANGKAU'; reason = `${where} tidak tercapai: SoC tiba ${fmt(socN, 1)}%.`; }
        else if (socN < p.buffer) {
          verdict = 'KRITIS';
          reason = `Tidak ada SPKLU di pita; ${where} tercapai dengan SoC ${fmt(socN, 1)}% (di bawah buffer ${fmt(p.buffer, 0)}%).`;
        } else {
          verdict = 'TERBATAS';
          reason = `Tidak ada SPKLU di pita, tetapi ${where} tercapai dengan SoC ${fmt(socN, 1)}% (di atas buffer ${fmt(p.buffer, 0)}%).`;
        }
      }
    }

    const profile = [];
    let d = 0;
    const dEmpty = dAt(p, 0);
    while (d < trip) {
      if (d > dEmpty) break;
      profile.push({km: r1(originKm + sign * d), dist: r1(d), soc: r1(socAt(p, d))});
      d += 25;
    }
    if (dEmpty <= trip) profile.push({km: r1(originKm + sign * dEmpty), dist: r1(dEmpty), soc: 0});
    else profile.push({km: r1(destKm), dist: r1(trip), soc: r1(destSoc)});

    return {direction, trip_km: r1(trip), r_eff_km: r1(rEff(p)), band, verdict, reason,
            candidates: inBand.map(t => siteView(t[1], t[0], p)), before_band: before, after_band: after,
            dest_soc: r1(destSoc), soc_profile: profile, warnings};
  }

  function gaps(sites, direction, evRangeKm, derating, soc, buffer, excludeHazard) {
    const reff = evRangeKm * derating;
    const usable = Math.max(0, (soc - buffer) / 100 * reff), full = soc / 100 * reff;
    const seq = sites.filter(s => s.on_spine && s.direction === direction && s.has_spklu && s.chainage_km != null && !(excludeHazard && s.excluded))
      .sort((a, b) => direction === 'TURUN' ? b.chainage_km - a.chainage_km : a.chainage_km - b.chainage_km);
    const out = [];
    for (let i = 0; i < seq.length - 1; i++) {
      const a = seq[i], b = seq[i + 1], g = Math.abs(b.chainage_km - a.chainage_km);
      const status = g <= usable ? 'OK' : (g <= full ? 'KRITIS' : 'TIDAK TERJANGKAU');
      out.push({from_id: a.id, from_name: a.name, from_km: a.chainage_km, to_id: b.id, to_name: b.name, to_km: b.chainage_km,
                gap_km: r1(g), usable_km: r1(usable), full_km: r1(full), status, km_seam: false});
    }
    return out;
  }

  /* ---------- pembangun lokasi dari data pack ---------- */
  const TIPE_KW_CEPAT = 60;
  function effTipe(kw, tipe, thr) {
    if (tipe === 'fast' && kw < thr) return 'medium';
    if (tipe === 'medium' && kw >= thr) return 'fast';
    return tipe;
  }
  /* opsi: {p: 'r140'|'r035', thr: 60|50, built: bool}. Kembalikan daftar situs untuk simulate dan gaps. */
  function buildSites(stations, o) {
    const out = [], thr = o.thr || TIPE_KW_CEPAT;
    for (const s of stations) {
      if (!s.on_spine || s.km == null) continue;
      const r = s.res[o.p] || {};
      let boxes = [];
      for (const g of (s.supply.rinci || [])) for (let i = 0; i < g.n; i++) boxes.push({kw: g.kw, tipe: g.tipe});
      let extra = 0, upgrade = false, built = false;
      if (o.built) {
        if (r.status === 'gap_harian' || r.status === 'gap_puncak') {
          built = true;
          if (r.jenis === 'Kualitas charger') upgrade = true;
          else if (r.jenis === 'Volume') extra = r.up;
          else { upgrade = true; extra = r.upg_p; }
        } else if (r.status === 'kandidat' && /^K[12]/.test(r.sel || '')) {
          built = true; extra = Math.max(1, r.up || 1);
        }
      }
      if (upgrade) boxes = boxes.map(b => b.kw < 60 ? {kw: 60, tipe: 'fast'} : b);
      for (let i = 0; i < extra; i++) boxes.push({kw: 60, tipe: 'fast'});
      const cats = [];
      for (const b of boxes) { const t = effTipe(b.kw, b.tipe, thr); if (!cats.includes(t)) cats.push(t); }
      cats.sort((a, b) => ['standard', 'medium', 'fast', 'ultrafast'].indexOf(a) - ['standard', 'medium', 'fast', 'ultrafast'].indexOf(b));
      out.push({id: s.no, name: s.nama, side: s.sisi, direction: s.arah, chainage_km: s.km, on_spine: true,
                excluded: !!(s.kelayakan && s.kelayakan.gate), has_spklu: boxes.length > 0, n_lokasi: boxes.length > 0 ? 1 : 0, n_charger: boxes.length,
                total_kw: boxes.reduce((a, b) => a + b.kw, 0), categories: cats, dibangun: built});
    }
    return out;
  }

  const api = {simulate, gaps, buildSites, pyRound};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
