/* Menu 5. Skenario dan sensitivitas: tabel pra-hitung dari data final. Perhitungan ulang langsung ada di tab What-if. */
VIEWS.skenario = {
  tabs(on) {
    return `<div class="row noprint" style="gap:8px;margin-bottom:10px"><h2 style="margin:0 12px 0 0">Skenario dan sensitivitas</h2>
      <a class="tag ${on === 'tabel' ? 'on' : ''}" style="padding:4px 12px;text-decoration:none" href="${App.href('skenario')}">Tabel pra-hitung</a>
      <a class="tag ${on === 'proyeksi' ? 'on' : ''}" style="padding:4px 12px;text-decoration:none" href="${App.href('skenario', 'proyeksi')}">Proyeksi 2030</a>
      <a class="tag ${on === 'whatif' ? 'on' : ''}" style="padding:4px 12px;text-decoration:none" href="${App.href('skenario', 'whatif')}">What-if langsung</a></div>`;
  },

  render(el, st) {
    if (st.arg === 'whatif') return this.whatif(el, st);
    if (st.arg === 'proyeksi') return this.proyeksi(el, st);
    const base = D.sens_ph[0], S = D.summary, A = D.sens_ambang, SS = D.sens_station;
    const dl = (v, b) => v === b ? '' : ` <span class="hint">(${v > b ? '+' : ''}${v - b})</span>`;
    const rowPH = x => `<tr class="${x === base ? 'sel' : ''}"><td>${esc(x.ph)}</td><td class="n">${x.gap}${dl(x.gap, base.gap)}</td><td class="n">${x.unit}${dl(x.unit, base.unit)}</td><td class="n">${x.permanen}</td><td class="n">${x.portabel}</td></tr>`;
    const lam = (l, ps) => D.sens_lam.find(x => x.lam === l && x.pangsa === ps);
    const lamRow = l => {
      const a = lam(l, 0.014), b = lam(l, 0.0035);
      return `<tr class="${l === 'tengah' ? 'sel' : ''}"><td>λ ${l}${l === 'tengah' ? ' (dasar)' : ''}</td>
        <td class="n">${a.gap} / ${a.unit} / ${a.permanen}</td><td class="n">${b.gap} / ${b.unit} / ${b.permanen}</td></tr>`;
    };
    const jn = ['Kualitas charger', 'Volume', 'Volume + kualitas'];
    const pvRow = (lab, k) => `<tr><td>${lab}</td><td class="n">${nf(S[k].pv_l1.kwp30)}</td><td class="n">${nf(S[k].pv_l1.kwp100)}</td><td class="n">${nf(S[k].pv_l2.kwp30)}</td><td class="n">${nf(S[k].pv_l2.kwp100)}</td></tr>`;

    const cols = SS.kolom, maxU = Math.max(...SS.baris.flatMap(r => r.v.filter(q => q != null)));
    const heat = (v, perm) => {
      if (v == null) return '<td class="heat" title="Tidak dimodelkan pada uji ini">–</td>';
      if (v === 0) return '<td class="heat" style="color:var(--mute)">0</td>';
      const a = 0.12 + 0.55 * v / maxU;
      return `<td class="heat" style="background:rgba(${perm ? '179,38,30' : '199,106,0'},${a.toFixed(2)})" title="${v} unit tambahan saat puncak, ${perm ? 'unit tetap' : 'unit portabel musiman'}">${v}</td>`;
    };
    const stRow = r => {
      const s = byNo[r.no];
      return `<tr><td>${App.chip(s)}</td><td>${r.arah === 'NAIK' ? 'Naik' : 'Turun'} KM ${nf(s.km, 0)}</td>${r.v.map((v, i) => heat(v, r.perm[i])).join('')}<td>${App.keyTag(s)}</td></tr>`;
    };

    el.innerHTML = this.tabs('tabel') + `
      <p class="hint">Semua angka di halaman ini berasal dari hasil model pada data final (tabel pra-hitung). Rekomendasi utama memakai skenario dasar. Hasil lain dibaca sebagai rentang, bukan sebagai angka pasti. Pangsa EV 1,4% adalah pangsa stok nasional dan kemungkinan menjadi batas atas untuk perjalanan tol jarak jauh.</p>

      <div class="grid g2">
        <div class="card"><h3 style="margin-top:0">Pangsa EV dan tingkat λ</h3>
          <p class="hint">Isi sel: stasiun bergap / unit tambahan saat puncak / stasiun yang butuh unit tetap. PH normal 0,08 dan PH puncak 0,06.</p>
          <table><thead><tr><th>Tingkat λ</th><th>Pangsa 1,4%</th><th>Pangsa 0,35%</th></tr></thead><tbody>${['rendah', 'tengah', 'tinggi'].map(lamRow).join('')}</tbody></table>
          <p class="hint">Pangsa EV adalah parameter dengan pengaruh terbesar. Dari 1,4% ke 0,35% unit tambahan turun dari ${S.r140.unit} menjadi ${S.r035.unit} pada λ tengah.</p></div>

        <div class="card"><h3 style="margin-top:0">Porsi jam tersibuk (PH normal / PH puncak)</h3>
          <p class="hint">Pangsa 1,4%, λ tengah. Angka dalam kurung adalah selisih terhadap dasar.</p>
          <table><thead><tr><th>PH normal / puncak</th><th>Stasiun bergap</th><th>Unit tambahan</th><th>Stasiun unit tetap</th><th>Stasiun portabel</th></tr></thead><tbody>${D.sens_ph.map(rowPH).join('')}</tbody></table>
          <p class="hint">PH puncak menggeser hasil paling jauh (${base.gap} sampai ${D.sens_ph[D.sens_ph.length - 1].gap} stasiun bergap). PH normal terutama menggeser pembagian unit tetap dan portabel.</p></div>
      </div>

      <div class="grid g2" style="margin-top:14px">
        <div class="card"><h3 style="margin-top:0">Ambang box lambat: 60 kW atau 50 kW</h3>
          <table><thead><tr><th>Jenis gap</th><th>Ambang 60 kW (dasar)</th><th>Ambang 50 kW (pembanding)</th></tr></thead><tbody>
            ${jn.map(j => `<tr><td>${j}</td><td class="n">${A.ambang60[j] || 0}</td><td class="n">${A.ambang50[j] || 0}</td></tr>`).join('')}</tbody></table>
          <p class="hint">${A.berubah.length ? 'Label berubah pada RA ' + A.berubah.join(', ') + ' (tergantung ambang).' : `Dari ${A.n_gap} stasiun bergap tidak ada label yang berubah antara kedua ambang.`}</p></div>

        <div class="card"><h3 style="margin-top:0">Porsi energi harian dari PV (f)</h3>
          <table><thead><tr><th>Kapasitas panel (kWp)</th><th>L1 f 30%</th><th>L1 f 100%</th><th>L2 f 30%</th><th>L2 f 100%</th></tr></thead><tbody>${pvRow('Pangsa 1,4%', 'r140')}${pvRow('Pangsa 0,35%', 'r035')}</tbody></table>
          <p class="hint">f 30% adalah porsi pengisian siang hari yang realistis. f 100% adalah batas ideal. Lapisan 2 bersifat hipotetis dan tidak dijumlahkan dengan Lapisan 1.</p></div>
      </div>

      <div class="card" style="margin-top:14px;overflow:auto">
        <h3 style="margin-top:0">Unit tambahan per stasiun pada setiap uji</h3>
        <p class="hint">Merah: stasiun butuh unit tetap. Oranye: hanya portabel musiman. Angka nol berarti tanpa gap pada uji itu. Tanda – berarti stasiun tidak masuk uji. Kolom pertama sampai keenam memakai λ tengah dengan pangsa 1,4%. Kolom λ rendah dan λ tinggi memakai PH 0,08 / 0,06, kolom terakhir memakai pangsa 0,35%.</p>
        <table><thead><tr><th>Stasiun</th><th>Lokasi</th>${cols.map(c => `<th class="heat">${esc(c)}</th>`).join('')}<th>Keyakinan</th></tr></thead>
          <tbody>${SS.baris.map(stRow).join('')}</tbody></table>
      </div>

      <div class="card" style="margin-top:14px">
        <h3 style="margin-top:0">Yang tidak ada di halaman ini</h3>
        <p class="hint">Biaya (CAPEX, OPEX, tarif) di luar cakupan tesis, sehingga tidak ada ROI atau NPV. Uji gabungan semua parameter sekaligus belum tersedia. Untuk mengubah pangsa, PH, atau target Wq dan melihat hasilnya langsung, buka tab What-if langsung.</p>
      </div>`;
  },

  proyeksi(el, st) {
    const J = App.proj();
    if (!J) { el.innerHTML = this.tabs('proyeksi') + '<p class="warn">Data proyeksi (data/proyeksi.js) tidak termuat.</p>'; return; }
    const P = J.P, sh = P.shares, lab = x => P.label[String(x)], pc = x => pct(x);
    const EXP = {gap: [3, 14, 30, 33, 38], unit: [3, 33, 103, 190, 347], perm: [2, 7, 18, 29, 32]};
    const ok = J.tot.every((t, i) => t.gap === EXP.gap[i] && t.unit === EXP.unit[i] && t.perm === EXP.perm[i]);
    const sk = n => P.skenario.filter(r => r.skenario === n);
    const skRow = (n, nama, asumsi) => { const a = sk(n).find(r => r.tahun === 2028), b = sk(n).find(r => r.tahun === 2030);
      return `<tr><td>${nama}</td><td>${asumsi}</td><td class="n">${a ? pct(a.pangsa_stok) : '–'}</td><td class="n">${b ? pct(b.pangsa_stok) : '–'}</td></tr>`; };
    const maxU = Math.max(...J.tot.map(t => t.unit));
    const totRow = (t, i) => `<tr class="${i === 1 ? 'sel' : ''}"><td>${pc(sh[i])}</td><td>${lab(sh[i])}</td><td class="n">${t.gap}</td><td class="n">${t.unit}</td><td class="n">${t.perm} / ${t.port}</td>
      <td style="min-width:160px"><div class="bar"><i style="width:${(t.unit / maxU * 100).toFixed(1)}%;background:var(--permanen)"></i></div></td></tr>`;
    const st5 = Object.entries(J.byNo).map(([no, v]) => ({s: byNo[no], ...v})).filter(x => x.s);
    const tahap = [0, 1, 2, 3, 4].map(i => st5.filter(x => x.muncul === i).sort((a, b) => b.up[4] - a.up[4] || a.s.no - b.s.no));
    const never = st5.filter(x => x.muncul == null).sort((a, b) => a.s.no - b.s.no);
    const maxH = Math.max(...st5.map(x => x.up[4]));
    const heat = (v, perm) => v === 0 ? '<td class="heat" style="color:var(--mute)">0</td>' :
      `<td class="heat" style="background:rgba(${perm ? '179,38,30' : '199,106,0'},${(0.12 + 0.55 * v / maxH).toFixed(2)})" title="${v} unit tambahan saat puncak, ${perm ? 'unit tetap' : 'portabel musiman'}">${v}</td>`;
    const rowsH = tahap.flat();
    const K = P.kandidat, kRow = no => { const s = byNo[no], k = K[no], r = s && s.res.r140;
      return `<tr><td>${s ? App.chip(s) : 'RA ' + no}</td><td>${s ? esc(s.nama) : ''}</td><td>${r && r.sel ? esc(SEL_SHORT(r.sel)) : '–'}</td>${k.up.map(v => `<td class="n">${k.demand ? v : 0}</td>`).join('')}<td class="n">${k.demand ? k.total_existing[4] - J.tot[4].unit : '–'}</td></tr>`; };
    el.innerHTML = this.tabs('proyeksi') + `
      <p class="hint">Pertanyaan yang dijawab: apakah rekomendasi masih relevan ketika usulan SPKLU siap dibangun beberapa tahun lagi. Framework dijalankan pada pangsa EV masa depan dengan setelan dasar (λ tengah, PH 0,08 / 0,06, DC 60 kW, target 30 menit). Lapisan 1 dihitung langsung oleh mesin antrean di browser, sama dengan Subbab V.3.4 tesis.</p>
      <div class="grid g2">
        <div class="card"><h3 style="margin-top:0">Asal angka pangsa</h3>
          <p class="hint">Model akumulasi stok: stok BEV tahun ini = stok tahun lalu + penjualan mobil penumpang × porsi BEV dalam penjualan. Pembagi = stok mobil penumpang BPS 2024 + penjualan setiap tahun, sama dengan perhitungan pangsa dasar 1,4%.</p>
          <table><thead><tr><th>Skenario</th><th>Asumsi porsi BEV dalam penjualan</th><th class="n">2028</th><th class="n">2030</th></tr></thead><tbody>
            ${skRow('S1_tertahan', 'S1 Tertahan', 'Tetap 24,4%')}${skRow('S2_logistik', 'S2 Logistik', 'Kurva S, jenuh di sekitar 29%')}${skRow('S3_linear', 'S3 Linear', 'Naik 7,9 poin per tahun')}${skRow('S4_target_ESDM_2juta', 'S4 Target pemerintah', '2 juta mobil listrik pada 2030')}
            <tr class="sel"><td><b>Diuji</b></td><td>Titik tengah S1–S3 dan target S4</td><td class="n"><b>3%</b></td><td class="n"><b>5% dan 8%</b></td></tr></tbody></table>
          <p class="hint">Porsi BEV dalam penjualan mobil penumpang (GAIKINDO): ${P.data_hist.map(d => `${d.tahun} ${nf(d.bev / d.penjualan * 100, 2)}%`).join(', ')}. Empat titik data terlalu pendek untuk satu ramalan, sehingga dipakai tiga skenario. Pangsa 8% adalah batas atas kebijakan (${esc(P.sumber_target)}), bukan ramalan.</p></div>
        <div class="card"><h3 style="margin-top:0">Stasiun existing pada pangsa masa depan</h3>
          <table><thead><tr><th>Pangsa</th><th>Setara</th><th class="n">Stasiun bergap</th><th class="n">Unit puncak</th><th class="n">Tetap / portabel</th><th></th></tr></thead><tbody>${J.tot.map(totRow).join('')}</tbody></table>
          <p class="hint">${ok ? '<b>Sama dengan Tabel V.6 tesis.</b>' : '<b style="color:#b3261e">Tidak sama dengan Tabel V.6, periksa data.</b>'} Himpunan stasiun bergap bersarang: stasiun yang bergap pada pangsa rendah selalu tetap bergap pada pangsa lebih tinggi.</p></div>
      </div>

      <div class="card" style="margin-top:14px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Tahapan pembangunan</h3><button class="btn sec noprint" id="pjExp">Ekspor CSV</button></div>
        <p class="hint">Tahap = pangsa EV terendah tempat gap pertama kali muncul. Angka di chip = unit tambahan saat puncak pada pangsa 8%.</p>
        <table><thead><tr><th>Tahap</th><th>Pangsa pemicu</th><th>Rest area</th></tr></thead><tbody>
          ${tahap.map((L, i) => `<tr><td>Tahap ${i + 1}</td><td>${pc(sh[i])} (${lab(sh[i])})</td><td><div class="chips">${L.map(x => App.chip(x.s, ' ' + x.up[4] + ' u')).join('') || '<span class="hint">–</span>'}</div></td></tr>`).join('')}
          <tr><td>–</td><td>Tidak bergap sampai 8%</td><td><div class="chips">${never.map(x => App.chip(x.s)).join('')}</div></td></tr></tbody></table></div>

      <div class="card" style="margin-top:14px;overflow:auto"><h3 style="margin-top:0">Unit tambahan per stasiun menurut pangsa</h3>
        <p class="hint">Merah: butuh unit tetap (gap juga pada hari normal). Oranye: hanya portabel musiman.</p>
        <table><thead><tr><th>Stasiun</th><th>Lokasi</th><th>Tahap</th>${sh.map(x => `<th class="heat">${pc(x)}</th>`).join('')}</tr></thead>
          <tbody>${rowsH.map(x => `<tr><td>${App.chip(x.s)}</td><td>${x.s.arah === 'NAIK' ? 'Naik' : 'Turun'} KM ${nf(x.s.km, 0)}</td><td>${x.muncul + 1}</td>${x.up.map((v, i) => heat(v, x.un[i] > 0)).join('')}</tr>`).join('')}</tbody></table></div>

      <div class="card" style="margin-top:14px;overflow:auto"><h3 style="margin-top:0">Kandidat Lapisan 2 pada pangsa masa depan</h3>
        <table><thead><tr><th>Kandidat</th><th>Rest area</th><th>Sel (1,4%)</th>${sh.map(x => `<th class="n">${pc(x)}</th>`).join('')}<th class="n">Efek ke existing pada 8%</th></tr></thead>
          <tbody>${Object.keys(K).map(Number).map(kRow).join('')}</tbody></table>
        <p class="hint">Unit tambahan saat puncak, kandidat dievaluasi satu per satu (c = 0). Kolom terakhir = perubahan total unit stasiun existing pada pangsa 8% bila kandidat dibangun. Selisih ±1–2 unit pada pangsa rendah kemungkinan derau simulasi.</p></div>

      <div class="warn" style="margin-top:14px">Angka unit pada pangsa 5–8% dibaca sebagai orde besaran. λ di ruas tengah koridor merupakan batas atas karena validasi silang gagal, LHR tetap memakai data 2024, pasokan dianggap tidak bertambah, dan pangsa stok nasional kemungkinan melebihi pangsa EV perjalanan tol. Yang dapat dipegang adalah urutan dan tahapan pembangunan, bukan jumlah unit pada tahun tertentu.</div>`;
    $('#pjExp').onclick = () => App.csv('tahapan_pembangunan_proyeksi2030.csv', ['RA', 'Nama', 'Arah', 'KM', 'Tahap', ...sh.map(x => 'Unit puncak ' + pct(x)), ...sh.map(x => 'Unit normal ' + pct(x))],
      [...rowsH, ...never].map(x => [x.s.no, x.s.nama, x.s.arah, x.s.km, App.tahapLabel(x.muncul), ...x.up, ...x.un]));
  },

  W: null,
  whatif(el, st) {
    const Qd = D.queue, def = {share: 0.014, lvl: 'tengah', phN: 0.08, phP: 0.06, target: 30, unit: 'DC_60kW_portabel', up: 60};
    if (!this.W) this.W = Object.assign({}, def);
    const W = this.W;
    const sl = (id, lab, min, max, step, v, f) => `<label>${lab}: <b id="${id}v">${f(v)}</b><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
    el.innerHTML = this.tabs('whatif') + `
      <p class="hint">Mesin antrean M/M/c (Erlang C) berjalan di browser. Mesinnya sama dengan model antrean tesis dan diuji terhadap 7.344 baris hasil CSV tanpa selisih. Demand per stasiun (λ) tidak dihitung ulang. λ diambil dari estimasi kebutuhan pengisian dan diskalakan lurus terhadap pangsa EV. Cakupan: 51 stasiun existing (Lapisan 1). Kandidat Lapisan 2 tidak termasuk.</p>
      <div class="grid" style="grid-template-columns:minmax(260px,330px) 1fr;gap:16px;align-items:start">
        <div class="card" id="wiForm">
          <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" id="wiBase" type="button">Setelan dasar</button><button class="btn" id="wiLow" type="button">Batas bawah 0,35%</button>
            <button class="btn sec" data-pj="0.03" type="button" title="Proyeksi sekitar 2028">3% (±2028)</button><button class="btn sec" data-pj="0.05" type="button" title="Proyeksi tren sekitar 2030">5% (±2030)</button><button class="btn sec" data-pj="0.08" type="button" title="Target pemerintah 2030">8% (target 2030)</button></div>
          ${sl('wiShare', 'Pangsa EV', 0.001, 0.09, 0.0005, W.share, v => pct(Number(v)))}
          <label>Tingkat λ (sebaran skenario estimasi kebutuhan)<select id="wiLvl">${['rendah', 'tengah', 'tinggi'].map(l => `<option value="${l}" ${W.lvl === l ? 'selected' : ''}>${l}${l === 'tengah' ? ' (dasar)' : ''}</option>`).join('')}</select></label>
          ${sl('wiPhN', 'Porsi jam tersibuk, hari normal', 0.05, 0.14, 0.005, W.phN, v => nf(Number(v), 3))}
          ${sl('wiPhP', 'Porsi jam tersibuk, hari puncak', 0.04, 0.14, 0.005, W.phP, v => nf(Number(v), 3))}
          ${sl('wiTg', 'Target waktu tunggu (menit)', 5, 60, 5, W.target, v => v)}
          <label>Unit tambahan<select id="wiUnit">${Object.keys(Qd.units).map(u => `<option value="${u}" ${W.unit === u ? 'selected' : ''}>${u.replace(/_/g, ' ')}${u === 'DC_60kW_portabel' ? ' (dasar)' : ''}</option>`).join('')}</select></label>
          <label>Ambang box lambat (kW)<select id="wiUp"><option value="60" ${W.up === 60 ? 'selected' : ''}>60 (dasar)</option><option value="50" ${W.up === 50 ? 'selected' : ''}>50 (pembanding)</option></select></label>
        </div>
        <div id="wiOut"></div>
      </div>`;
    const set = (id, k, num) => $('#' + id).oninput = e => { W[k] = num ? Number(e.target.value) : e.target.value; this.wiCalc(); };
    set('wiShare', 'share', 1); set('wiLvl', 'lvl'); set('wiPhN', 'phN', 1); set('wiPhP', 'phP', 1); set('wiTg', 'target', 1); set('wiUnit', 'unit'); set('wiUp', 'up', 1);
    $('#wiBase').onclick = () => { Object.assign(W, def); this.whatif(el, st); };
    $('#wiLow').onclick = () => { Object.assign(W, def, {share: 0.0035}); this.whatif(el, st); };
    document.querySelectorAll('#wiForm [data-pj]').forEach(b => b.onclick = () => { Object.assign(W, def, {share: Number(b.dataset.pj)}); this.whatif(el, st); });
    this.wiCalc();
  },

  wiRun(W) {
    const Qd = D.queue, o = {phN: W.phN, phP: W.phP, upgradeKw: W.up, target_h: W.target / 60};
    return Object.keys(Qd.stasiun).map(Number).map(no => Queue.evaluate(Qd, no, W.lvl, W.share, W.unit, o));
  },

  wiCalc() {
    const W = this.W, def = {share: 0.014, lvl: 'tengah', phN: 0.08, phP: 0.06, target: 30, unit: 'DC_60kW_portabel', up: 60};
    for (const [id, v] of [['wiShare', pct(W.share)], ['wiPhN', nf(W.phN, 3)], ['wiPhP', nf(W.phP, 3)], ['wiTg', W.target]]) $('#' + id + 'v').textContent = v;
    const cur = this.wiRun(W), base = this.baseRun || (this.baseRun = this.wiRun(def));
    const sum = rs => { const g = rs.filter(r => r.n_tambah_puncak > 0); return {gap: g.length, unit: g.reduce((a, r) => a + r.n_tambah_puncak, 0), perm: g.filter(r => r.n_tambah_normal > 0).length, port: g.filter(r => r.n_tambah_normal === 0).length,
      jenis: g.reduce((m, r) => (m[r.jenis_gap] = (m[r.jenis_gap] || 0) + 1, m), {}), unmet: g.filter(r => !Number.isFinite(r.wq_setelah_menit)).length}; };
    const c = sum(cur), b = sum(base), S = D.summary.r140;
    const okBase = b.gap === S.gap && b.unit === S.unit && b.perm === S.permanen && b.port === S.portabel;
    const dl = (v, bv) => v === bv ? '' : ` <span class="hint">(${v > bv ? '+' : ''}${v - bv} dari dasar)</span>`;
    const kpi = (v, l, d) => `<div class="kpi"><b>${v}</b><span>${l}${d || ''}</span></div>`;
    const warn = [];
    if (W.share > 0.08 + 1e-9 || W.share < 0.0035 - 1e-9) warn.push('Pangsa EV di luar rentang yang diuji tesis (0,35% sampai 8%). Hasilnya ekstrapolasi.');
    else if (W.share > 0.014 + 1e-9) warn.push('Pangsa di atas 1,4% berada pada rentang proyeksi 2028–2030 (Subbab V.3.4). Tesis hanya menguji 3%, 5%, dan 8% dengan setelan dasar. Angka unit dibaca sebagai orde besaran.');
    if (![0.08, 0.10, 0.11].some(v => Math.abs(v - W.phN) < 1e-9)) warn.push('Porsi jam tersibuk hari normal di luar nilai yang diuji (0,08, 0,10, 0,11).');
    if (![0.06, 0.08, 0.10].some(v => Math.abs(v - W.phP) < 1e-9)) warn.push('Porsi jam tersibuk hari puncak di luar nilai yang diuji (0,06, 0,08, 0,10).');
    if (W.target !== 30) warn.push('Target waktu tunggu berbeda dari 30 menit di Bab III.');
    if (W.unit !== 'DC_60kW_portabel') warn.push('Unit tambahan selain DC 60 kW adalah pembanding. Rekomendasi tesis memakai DC 60 kW.');
    if (cur.some(r => r.n_tambah_puncak > 0 && !Number.isFinite(r.wq_setelah_menit))) warn.push(`${c.unmet} stasiun tidak mencapai target dalam batas ${D.queue.max_add} unit tambahan.`);
    const wq = v => !Number.isFinite(v) ? 'jenuh' : v > 120 ? '> 120' : nf(v, 1);
    const rows = cur.map((r, i) => ({r, b: base[i]})).filter(x => x.r.n_tambah_puncak > 0 || x.b.n_tambah_puncak > 0).sort((p, q) => q.r.n_tambah_puncak - p.r.n_tambah_puncak || p.r.rest_area_no - q.r.rest_area_no);
    const chg = (r, b) => r.n_tambah_puncak > 0 && b.n_tambah_puncak === 0 ? '<span class="tag" style="border-color:#b3261e;color:#b3261e">baru bergap</span>' : r.n_tambah_puncak === 0 ? '<span class="tag">tidak lagi bergap</span>' : r.n_tambah_puncak === b.n_tambah_puncak ? '' : `<span class="tag">${r.n_tambah_puncak > b.n_tambah_puncak ? '+' : ''}${r.n_tambah_puncak - b.n_tambah_puncak} unit</span>`;
    const tr = ({r, b}) => { const s = byNo[r.rest_area_no];
      return `<tr><td>${App.chip(s)}</td><td>${s.arah === 'NAIK' ? 'Naik' : 'Turun'} KM ${nf(s.km, 0)}</td><td class="n">${r.n_tambah_puncak}${r.n_tambah_puncak !== b.n_tambah_puncak ? ` <span class="hint">(dasar ${b.n_tambah_puncak})</span>` : ''}</td><td class="n">${r.n_tambah_normal}</td>
        <td class="n">${wq(r.wq_puncak_existing_menit)}</td><td class="n">${r.n_tambah_puncak > 0 ? wq(r.wq_setelah_menit) : '–'}</td><td>${r.n_tambah_puncak > 0 ? esc(r.jenis_gap) : '–'}</td><td>${r.n_tambah_puncak > 0 ? (r.n_tambah_normal > 0 ? 'Unit tetap' : 'Portabel musiman') : '–'}</td><td>${chg(r, b)}</td></tr>`; };
    $('#wiOut').innerHTML = `
      <div class="card">
        <div class="grid g4">
          ${kpi(c.gap, 'stasiun bergap (dari 51)', dl(c.gap, b.gap))}${kpi(c.unit, 'unit tambahan saat puncak', dl(c.unit, b.unit))}
          ${kpi(c.perm, 'stasiun butuh unit tetap', dl(c.perm, b.perm))}${kpi(c.port, 'stasiun hanya portabel musiman', dl(c.port, b.port))}
        </div>
        <p class="hint" style="margin-top:8px">Jenis gap: kualitas charger ${c.jenis['Kualitas charger'] || 0}, volume ${c.jenis['Volume'] || 0}, volume + kualitas ${c.jenis['Volume + kualitas'] || 0}.
          Setelan dasar (pangsa 1,4%, λ tengah, PH 0,08 / 0,06, target 30 menit, DC 60 kW): ${b.gap} stasiun, ${b.unit} unit, ${b.perm} tetap, ${b.port} portabel,
          ${okBase ? '<b>sama dengan Bab IV</b>' : '<b style="color:#b3261e">tidak sama dengan Bab IV, periksa data</b>'}.</p>
        ${warn.length ? `<div class="warn">${warn.map(esc).join('<br>')}</div>` : ''}
      </div>
      <div class="card" style="margin-top:14px;overflow:auto"><h3 style="margin-top:0">Stasiun bergap pada setelan ini</h3>
        ${rows.length ? `<table><thead><tr><th>Stasiun</th><th>Lokasi</th><th>Unit tambahan, puncak</th><th>Unit, hari normal</th><th>Wq puncak sekarang (menit)</th><th>Wq setelah unit (menit)</th><th>Jenis gap</th><th>Tindakan</th><th>Perubahan</th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table>` : '<p class="hint">Tidak ada stasiun bergap pada setelan ini.</p>'}
        <p class="hint">Wq jenuh berarti permintaan melebihi kapasitas. Nilai menitnya artefak model dan tidak dikutip. Hasil adalah skenario model, bukan prakiraan.</p>
      </div>`;
  },
};
