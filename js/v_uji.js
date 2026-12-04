/* Menu 6. Uji jangkauan: simulator pengemudi sebagai menu pendukung. Mesin ada di js/sim.js (port dari sim.py, diuji paritas). */
VIEWS.uji = {
  Q: null, chart: null,
  VER: {
    'AMAN': {ico: '✔', color: '#2e7d5b', txt: 'Aman'},
    'TERBATAS': {ico: '◐', color: '#c76a00', txt: 'Terbatas'},
    'KRITIS': {ico: '▲', color: '#b3261e', txt: 'Kritis'},
    'TIDAK TERJANGKAU': {ico: '✖', color: '#6a1b16', txt: 'Tidak terjangkau'},
    'TIDAK PERLU': {ico: '○', color: '#6b7a90', txt: 'Tidak perlu mengisi'}
  },

  render(el, st) {
    const X = D.sim, df = X.default;
    if (!this.Q) this.Q = {o: 'JKT', d: 'SBY', ev: df.ev, soc: df.soc, der: df.derating, buf: df.buffer, thr: df.ambang_cepat_kw, haz: false, built: false};
    const Q = this.Q;
    const opt = (arr, cur, f) => arr.map(v => `<option value="${v[0]}" ${String(v[0]) === String(cur) ? 'selected' : ''}>${esc(v[1])}</option>`).join('');
    const nodes = X.nodes.map(n => [n.kode, `${n.nama} (KM ${nf(n.km, 1)})`]);
    el.innerHTML = `
      <h2>Uji jangkauan pengemudi</h2>
      <p class="hint">Alat pendukung untuk menguji celah jangkauan koridor dari sisi satu perjalanan. Hasil di menu lain tidak bergantung pada alat ini. Satu mobil dengan jangkauan tetap, bukan simulasi populasi. Titik asal dan tujuan adalah batas ruas tol pada garis tengah, bukan gerbang tol sebenarnya dan bukan zona OD tesis.</p>
      <div class="grid" style="grid-template-columns:minmax(260px,320px) 1fr;gap:16px;align-items:start">
        <div class="card" id="ujiForm">
          <label>Asal<select id="qo">${opt(nodes, Q.o)}</select></label>
          <label>Tujuan<select id="qd">${opt(nodes, Q.d)}</select></label>
          <button id="qswap" type="button" class="btn">Tukar asal dan tujuan</button>
          <label>Model EV<select id="qev">${opt(X.ev.map(e => [e.id, `${e.nama} (${e.range} km WLTP)`]), Q.ev)}</select></label>
          <label>SoC awal (%)<select id="qsoc">${opt(X.pilihan.soc.map(v => [v, v]), Q.soc)}</select></label>
          <label>Derating jangkauan<select id="qder">${opt(X.pilihan.derating.map(v => [v, nf(v, 2)]), Q.der)}</select></label>
          <label>Safety buffer baterai (%)<select id="qbuf">${opt(X.pilihan.buffer.map(v => [v, v]), Q.buf)}</select></label>
          <label>Ambang charger cepat<select id="qthr">${opt(X.pilihan.ambang_cepat_kw.map(v => [v, v === 60 ? '60 kW (sama dengan Bab III)' : '50 kW (pembanding)']), Q.thr)}</select></label>
          <label class="chk"><input type="checkbox" id="qhaz" ${Q.haz ? 'checked' : ''}> Kecualikan stasiun yang terkena gate bencana</label>
          <label class="chk"><input type="checkbox" id="qbuilt" ${Q.built ? 'checked' : ''}> Dengan rekomendasi tesis dibangun</label>
          <p class="hint" id="qbnote"></p>
        </div>
        <div id="ujiOut"></div>
      </div>`;
    const bind = (id, k, num) => $('#' + id).onchange = e => { Q[k] = e.target.type === 'checkbox' ? e.target.checked : (num ? Number(e.target.value) : e.target.value); this.calc(); };
    bind('qo', 'o'); bind('qd', 'd'); bind('qev', 'ev', 1); bind('qsoc', 'soc', 1); bind('qder', 'der', 1); bind('qbuf', 'buf', 1); bind('qthr', 'thr', 1); bind('qhaz', 'haz'); bind('qbuilt', 'built');
    $('#qswap').onclick = () => { const t = Q.o; Q.o = Q.d; Q.d = t; $('#qo').value = Q.o; $('#qd').value = Q.d; this.calc(); };
    this.calc();
  },

  destroy() { if (this.chart) { this.chart.destroy(); this.chart = null; } },

  sites(built) { return Sim.buildSites(D.stations, {p: App.st.p, thr: this.Q.thr, built}); },

  capacity(no, dibangun) {
    const s = byNo[no], r = s.res[App.st.p];
    const base = App.statusTag(r.status);
    const wq = r.wq_p != null && ['gap_harian', 'gap_puncak', 'tanpa_gap'].includes(r.status) ? `<div class="hint">Wq puncak ${nf(r.wq_p, 1)} menit${r.wq_p >= 120 ? ' (jenuh, nilai model)' : ''}</div>` : '';
    const rec = dibangun ? '<div class="hint">Setelah rekomendasi dibangun</div>' : '';
    return base + wq + rec;
  },

  calc() {
    const Q = this.Q, X = D.sim, ev = X.ev.find(e => e.id === Q.ev), nodeKm = k => X.nodes.find(n => n.kode === k).km;
    $('#qbnote').textContent = Q.built ? `Rekomendasi diambil dari hasil ${PANGSA_LABEL[App.st.p]} (pangsa di bagian atas halaman): stasiun bergap diberi upgrade box dan atau unit DC 60 kW, kandidat K1 dan K2 dibangun. Kandidat bersifat hipotetis.` : 'Kondisi SPKLU saat ini (data statis).';
    const out = $('#ujiOut');
    if (Q.o === Q.d) { out.innerHTML = '<div class="card">Pilih asal dan tujuan yang berbeda.</div>'; this.destroy(); return; }
    const par = {ev_range_km: ev.range, soc_start: Q.soc, derating: Q.der, buffer: Q.buf, band_hi: 50, band_lo: 30};
    const run = built => Sim.simulate(this.sites(built), nodeKm(Q.o), nodeKm(Q.d), par, Q.haz);
    const cur = run(Q.built), alt = Q.built ? run(false) : run(true);
    const V = this.VER[cur.verdict], VA = this.VER[alt.verdict];
    const vTag = (v, vv) => `<span class="verdict" style="background:${vv.color}"><b>${vv.ico}</b> ${vv.txt}</span>`;
    const stRow = (x, lab, built) => {
      if (!x) return '';
      const s = Sim.buildSites(D.stations, {p: App.st.p, thr: Q.thr, built}).find(t => t.id === x.rest_area_id);
      return `<tr><td>${lab}</td><td>${App.chip(byNo[x.rest_area_id])}</td><td class="n">${nf(x.chainage_km, 1)}</td><td class="n">${nf(x.distance_km, 1)}</td><td class="n">${nf(x.soc_on_arrival, 1)}%</td>
        <td class="n">${x.n_charger} box, ${nf(x.total_kw, 0)} kW<div class="hint">${x.categories.join(', ') || '–'}</div></td><td>${this.capacity(x.rest_area_id, s && s.dibangun)}</td></tr>`;
    };
    const rows = (cur.before_band ? stRow(cur.before_band, 'Sebelum pita', Q.built) : '') + cur.candidates.map(c => stRow(c, 'Dalam pita', Q.built)).join('') + (cur.after_band ? stRow(cur.after_band, 'Sesudah pita', Q.built) : '');
    const inBandGap = cur.candidates.filter(c => ['gap_harian', 'gap_puncak'].includes(byNo[c.rest_area_id].res[App.st.p].status) && !Q.built);
    const capNote = inBandGap.length && cur.verdict === 'AMAN'
      ? `<p class="warn">Jangkauan aman, tetapi kapasitas belum tentu. RA ${inBandGap.map(c => c.rest_area_id).join(', ')} di dalam pita mengalami gap kapasitas pada ${PANGSA_LABEL[App.st.p]}, sehingga antrean saat puncak dapat melebihi 30 menit. Verdict jangkauan tidak memuat antrean.</p>` : '';
    const compare = `<p class="hint">${Q.built ? 'Tanpa rekomendasi' : 'Dengan rekomendasi dibangun'}: ${vTag(alt.verdict, VA)} ${alt.verdict === cur.verdict ? '(tidak berubah)' : ''}</p>`;

    /* celah jangkauan per arah, sebelum dan sesudah rekomendasi */
    const mx = (built, dir) => { const g = Sim.gaps(this.sites(built), dir, ev.range, Q.der, Q.soc, Q.buf, Q.haz); return {max: Math.max(...g.map(x => x.gap_km)), bad: g.filter(x => x.status !== 'OK'), g}; };
    const gapRows = ['NAIK', 'TURUN'].map(dir => {
      const a = mx(false, dir), b = mx(true, dir), usable = a.g[0] ? a.g[0].usable_km : 0, full = a.g[0] ? a.g[0].full_km : 0;
      return `<tr><td>${dir === 'NAIK' ? 'Arah naik' : 'Arah turun'}</td><td class="n">${nf(a.max, 1)} km</td><td class="n">${nf(b.max, 1)} km</td><td class="n">${a.bad.length}</td><td class="n">${b.bad.length}</td></tr>`;
    }).join('');
    const ref = Sim.gaps(this.sites(Q.built), cur.direction, ev.range, Q.der, Q.soc, Q.buf, Q.haz);
    const badSeg = ref.filter(g => g.status !== 'OK');
    const gt = ref[0];

    out.innerHTML = `
      <div class="card">
        <div class="verdictrow">${vTag(cur.verdict, V)} <span>${esc(cur.reason)}</span></div>
        ${compare}
        <div class="grid g4" style="margin-top:10px">
          <div class="kpi"><b>${nf(cur.trip_km, 1)} km</b><span>jarak perjalanan, arah ${cur.direction === 'NAIK' ? 'naik' : 'turun'}</span></div>
          <div class="kpi"><b>${nf(cur.r_eff_km, 1)} km</b><span>jangkauan efektif (WLTP × derating)</span></div>
          <div class="kpi"><b>${cur.band ? 'KM ' + nf(cur.band.km_from, 0) + '–' + nf(cur.band.km_to, 0) : '–'}</b><span>pita pengisian SoC 50–30%</span></div>
          <div class="kpi"><b>${cur.dest_soc < 0 ? 'Tidak tercapai' : nf(cur.dest_soc, 1) + '%'}</b><span>${cur.dest_soc < 0 ? 'tanpa mengisi, baterai habis ' + nf(cur.dest_soc * -1 / 100 * cur.r_eff_km, 0) + ' km sebelum tujuan' : 'SoC tiba bila tidak mengisi'}</span></div>
        </div>
        ${capNote}
        <div style="height:220px;margin-top:10px"><canvas id="ujiChart" aria-label="Profil SoC sepanjang perjalanan"></canvas></div>
      </div>

      <div class="card" style="margin-top:14px;overflow:auto"><h3 style="margin-top:0">SPKLU di sekitar pita pengisian</h3>
        ${rows ? `<table><thead><tr><th></th><th>Stasiun</th><th>KM</th><th>Jarak dari asal (km)</th><th>SoC tiba</th><th>Charger</th><th>Status kapasitas saat puncak</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="hint">Tidak ada SPKLU searah yang relevan pada perjalanan ini.</p>'}
        <p class="hint">Status kapasitas berasal dari model antrean tesis (${PANGSA_LABEL[App.st.p]}, λ tengah). Stasiun tanpa model antrean ditandai di luar koridor simulasi atau λ = 0.</p>
      </div>

      <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Celah jangkauan koridor untuk pengaturan ini</h3>
        <p class="hint">Jarak antar SPKLU berurutan searah. Jarak terpakai ${gt ? nf(gt.usable_km, 1) : '–'} km (SoC ${Q.soc}% sampai buffer ${Q.buf}%), jarak maksimum ${gt ? nf(gt.full_km, 1) : '–'} km.</p>
        <table><thead><tr><th>Arah</th><th>Jarak maksimum tanpa SPKLU, saat ini</th><th>Dengan rekomendasi dibangun</th><th>Segmen bermasalah, saat ini</th><th>Dengan rekomendasi</th></tr></thead><tbody>${gapRows}</tbody></table>
        ${badSeg.length ? `<p class="hint" style="margin-top:8px">Segmen bermasalah arah ${cur.direction === 'NAIK' ? 'naik' : 'turun'}${Q.built ? ' (dengan rekomendasi)' : ''}:</p><ul>${badSeg.map(g => `<li>${App.chip(byNo[g.from_id])} → ${App.chip(byNo[g.to_id])}: ${nf(g.gap_km, 1)} km, ${g.status === 'KRITIS' ? 'kritis (melewati buffer)' : 'tidak terjangkau'}</li>`).join('')}</ul>` : `<p class="hint" style="margin-top:8px">Tidak ada segmen bermasalah arah ${cur.direction === 'NAIK' ? 'naik' : 'turun'} untuk pengaturan ini.</p>`}
      </div>

      <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Batasan alat ini</h3>
        <ul class="hint">
          <li>Jangkauan tetap. Lalu lintas tidak mengubah jangkauan di model ini. Lalu lintas hanya memengaruhi antrean di model tesis.</li>
          <li>Verdict jangkauan tidak memuat antrean. Baca kolom status kapasitas untuk sisi kapasitas.</li>
          <li>Kategori cepat memakai ambang ${Q.thr} kW pada daya box. SPKLU yang tercatat BPJT tanpa rincian box tidak ikut dihitung.</li>
          <li>Posisi KM berasal dari garis tengah tol. Data SPKLU statis per ${esc(D.meta.data_spklu)}, bukan status real-time.</li>
          ${Q.built ? '<li>Mode rekomendasi dibangun bersifat hipotetis. Kandidat Lapisan 2 tidak dijumlahkan dengan Lapisan 1 di tempat lain.</li>' : ''}
        </ul></div>`;
    this.draw(cur, Q, ev);
  },

  draw(cur, Q) {
    this.destroy();
    const cv = $('#ujiChart'); if (!cv || typeof Chart === 'undefined') return;
    const pts = cur.soc_profile.map(p => ({x: p.dist, y: p.soc}));
    const mk = cur.candidates.concat(cur.before_band ? [cur.before_band] : [], cur.after_band ? [cur.after_band] : []).map(c => ({x: c.distance_km, y: c.soc_on_arrival, no: c.rest_area_id}));
    const line = (y, c) => ({data: [{x: 0, y}, {x: cur.trip_km, y}], borderColor: c, borderDash: [5, 4], pointRadius: 0, borderWidth: 1, label: ''});
    this.chart = new Chart(cv, {
      type: 'line',
      data: {datasets: [
        {label: 'SoC tanpa mengisi', data: pts, borderColor: '#1f6fb2', pointRadius: 2, tension: 0},
        {type: 'scatter', label: 'SPKLU searah', data: mk, backgroundColor: '#2e7d5b', pointRadius: 5},
        {...line(50, '#c76a00'), label: 'Batas atas pita 50%'}, {...line(30, '#c76a00'), label: 'Batas bawah pita 30%'}, {...line(Q.buf, '#b3261e'), label: 'Buffer ' + Q.buf + '%'}
      ]},
      options: {responsive: true, maintainAspectRatio: false, animation: false, parsing: false,
        scales: {x: {type: 'linear', min: 0, max: cur.trip_km, title: {display: true, text: 'Jarak dari asal (km)'}}, y: {min: 0, max: Math.max(100, Q.soc), title: {display: true, text: 'SoC (%)'}}},
        plugins: {legend: {labels: {boxWidth: 12, filter: i => i.text !== ''}}, tooltip: {callbacks: {label: c => c.raw.no ? `RA ${c.raw.no}: SoC tiba ${nf(c.raw.y, 1)}%` : `${nf(c.raw.x, 0)} km, SoC ${nf(c.raw.y, 1)}%`}}}}
    });
  }
};
