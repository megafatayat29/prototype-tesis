VIEWS.lokasi = {
  render(el, st) {
    const p = st.p;
    const groups = [['Gap kapasitas', s => ['gap_harian', 'gap_puncak'].includes(s.res[p].status)], ['Kandidat baru', s => s.res[p].status === 'kandidat'],
      ['Tanpa gap', s => s.res[p].status === 'tanpa_gap'], ['Lainnya', s => !['gap_harian', 'gap_puncak', 'kandidat', 'tanpa_gap'].includes(s.res[p].status)]];
    const used = new Set();
    const opts = groups.map(([l, f]) => { const L = D.stations.filter(s => !used.has(s.no) && f(s)); L.forEach(s => used.add(s.no));
      return `<optgroup label="${l} (${L.length})">${L.map(s => `<option value="${s.no}">RA ${s.no} · ${esc(s.nama)}</option>`).join('')}</optgroup>`; }).join('');
    const s = st.arg && byNo[st.arg] ? byNo[st.arg] : null;
    el.innerHTML = `<div class="row noprint" style="margin-bottom:12px"><h2 style="margin:0">Lembar lokasi</h2>
      <select id="pick" style="min-width:320px"><option value="">Pilih rest area…</option>${opts}</select>
      ${s ? '<button class="btn sec" onclick="window.print()">Cetak / simpan PDF</button>' : ''}</div><div id="sheet"></div>`;
    $('#pick').value = s ? s.no : '';
    $('#pick').onchange = e => { if (e.target.value) App.go('lokasi', e.target.value); };
    if (!s) { $('#sheet').innerHTML = '<p class="hint">Pilih rest area, atau klik titik di peta atau baris di menu Prioritas. Satu halaman per rest area, siap dicetak.</p>'; return; }
    $('#sheet').innerHTML = this.sheet(s, p);
    this.arrange(s, p, st.lens);
    this.curve(s, p);
  },

  arrange(s, p, lens) {
    const L = LENS[lens], grid = $('#sheet .grid.g2'); if (!grid) return;
    const cards = [...grid.children], title = c => (c.querySelector('h4') || {}).textContent || '';
    L.lokasi.forEach(t => { const c = cards.find(x => title(x).startsWith(t)); if (c) grid.appendChild(c); });
    cards.forEach(c => c.classList.remove('sel'));
    const first = grid.children[0]; if (first) first.classList.add('sel');
    const tah = [...$('#sheet').children].find(c => title(c).startsWith('Tahapan sampai 2030'));
    if (tah && lens === 'kebijakan') grid.parentNode.insertBefore(tah, grid);
    const r = s.res[p], J = App.proj(), q = J && J.byNo[s.no], k = s.kelayakan;
    let lead = '';
    if (lens === 'kebijakan') lead = `${q ? App.tahapLabel(q.muncul) + (q.muncul != null ? ` (gap muncul pada pangsa ${pct(J.P.shares[q.muncul])})` : '') : (r.status === 'kandidat' ? 'Kandidat Lapisan 2' : 'Tidak dimodelkan pada proyeksi')}${s.keyakinan ? ` · keyakinan ${s.keyakinan.tingkat}` : ''}${r.sel ? ` · sel ${esc(SEL_SHORT(r.sel))}` : ''}`;
    if (lens === 'investor') lead = `${k ? `Skor kelayakan ${nf(k.skor, 3)}${r.kel ? ' (' + r.kel + ')' : ''}${k.gate ? ' · dikecualikan gate bencana' : ''}` : 'Tanpa skor kelayakan'}${r.pv ? ` · PV realistis ${nf(r.pv.kwp30)} kWp (${nf(r.pv.m2_30)} m²)` : ''}${r.status === 'kandidat' && r.demand ? ` · kandidat baru, ${r.up} unit saat puncak` : ''}`;
    if (lens === 'operator') lead = `${s.supply.box} box existing (${nf(s.supply.kw_box)} kW)${r.n_lambat ? ` · ${r.n_lambat} box di bawah 60 kW` : ''}${r.jenis ? ` · jenis gap ${esc(r.jenis)}` : ''}${['gap_harian', 'gap_puncak'].includes(r.status) ? ` · ${r.status === 'gap_harian' ? 'unit tetap' : 'unit portabel musiman'}` : ''}`;
    const head = $('#sheet .card'); if (head && lead) head.insertAdjacentHTML('beforeend', `<p class="lenslead"><b>${esc(L.nama)}:</b> ${lead}</p>`);
  },

  destroy() { if (this.ch) { this.ch.destroy(); this.ch = null; } },

  curve(s, p) {
    this.destroy();
    const Qd = D.queue;
    if (!Qd.stasiun[s.no] || !window.Queue || !window.Chart) return;
    const share = p === 'r035' ? 0.0035 : 0.014, nMax = 12;
    const cv = Queue.curve(Qd, s.no, 'tengah', share, 'DC_60kW_portabel', {phN: 0.08, phP: 0.06, target_h: 0.5, upgradeKw: 60}, nMax);
    const cap = v => !Number.isFinite(v) ? 120 : Math.min(v, 120);
    const host = document.createElement('div'); host.className = 'card'; host.style.marginTop = '12px';
    host.innerHTML = `<h4 style="margin-top:0">Waktu tunggu terhadap jumlah unit tambahan (DC 60 kW, λ tengah, ${PANGSA_LABEL[p]})</h4>
      <div style="height:240px"><canvas id="wqCurve" role="img" aria-label="Kurva waktu tunggu terhadap jumlah unit tambahan"></canvas></div>
      <p class="hint">Garis putus-putus = target 30 menit. Nilai di atas 120 menit atau jenuh dipotong pada 120 karena merupakan artefak model. Kurva memakai PH 0,08 hari normal dan 0,06 hari puncak.</p>`;
    $('#sheet').appendChild(host);
    const ds = (l, k, c) => ({label: l, data: cv.map(r => cap(r[k])), borderColor: c, backgroundColor: c, tension: 0.2, pointRadius: 3});
    this.ch = new Chart($('#wqCurve'), {type: 'line',
      data: {labels: cv.map(r => r.n), datasets: [ds('Hari puncak', 'puncak', '#b3261e'), ds('Hari normal', 'normal', '#1a5fb4'),
        {label: 'Target 30 menit', data: cv.map(() => 30), borderColor: '#222', borderDash: [6, 4], pointRadius: 0}]},
      options: {responsive: true, maintainAspectRatio: false, scales: {x: {title: {display: true, text: 'Unit tambahan'}}, y: {min: 0, max: 120, title: {display: true, text: 'Wq (menit)'}}}}});
  },

  tahap(s) {
    const J = App.proj(); if (!J) return '';
    const sh = J.P.shares, q = J.byNo[s.no], k = J.P.kandidat[s.no];
    if (!q && !(k && k.demand)) return '';
    const up = q ? q.up : k.up, un = q ? q.un : k.un;
    const head = q ? `<p><b>${App.tahapLabel(q.muncul)}</b>${q.muncul != null ? `: gap pertama kali muncul pada pangsa ${pct(sh[q.muncul])} (${J.P.label[String(sh[q.muncul])]}).` : '. Kapasitas existing cukup sampai pangsa 8%.'}</p>`
      : '<p>Kandidat Lapisan 2 (c = 0). Kebutuhan unit bila dibangun:</p>';
    return `<div class="card" style="margin-top:12px"><h4 style="margin-top:0">Tahapan sampai 2030 (proyeksi pangsa EV)</h4>${head}
      <table><thead><tr><th></th>${sh.map(x => `<th class="n">${pct(x)}<br><span class="hint">${J.P.label[String(x)]}</span></th>`).join('')}</tr></thead><tbody>
      <tr><td>Unit tambahan, puncak</td>${up.map(v => `<td class="n">${v}</td>`).join('')}</tr><tr><td>Unit tambahan, hari normal</td>${un.map(v => `<td class="n">${v}</td>`).join('')}</tr></tbody></table>
      <p class="hint">λ tengah, PH 0,08 / 0,06, DC 60 kW, target 30 menit. Pangsa 3% dan 5% hasil model akumulasi stok, 8% target pemerintah. Angka pada pangsa 5–8% dibaca sebagai orde besaran. Rincian di menu Skenario, tab Proyeksi 2030.</p></div>`;
  },

  wqBar(v, label) {
    const cap = 120, over = v == null || v > cap, w = over ? 100 : Math.max(1, v / cap * 100);
    const col = v != null && v <= 30 ? 'var(--aman)' : 'var(--permanen)';
    return `<div class="row" style="gap:6px"><span style="width:150px" class="hint">${label}</span><div class="bar" style="flex:1;min-width:140px"><i style="width:${w}%;background:${col}"></i><u style="left:${30 / cap * 100}%" title="Target 30 menit"></u></div>
      <b style="min-width:110px">${v == null ? '–' : over ? '> 120 menit' : nf(v, 1) + ' menit'}</b></div>`;
  },

  sheet(s, p) {
    const r = s.res[p], r1 = s.res.r140, r2 = s.res.r035, k = s.kelayakan, modeled = ['gap_harian', 'gap_puncak', 'tanpa_gap'].includes(r.status);
    const rinci = s.supply.rinci.length ? s.supply.rinci.map(b => `<span class="tag">${b.n}× ${b.tipe} ${b.kw} kW</span>`).join('') : '<span class="hint">tidak ada SPKLU tercatat</span>';
    const row = (lab, f) => `<tr><td>${lab}</td><td>${f(r1)}</td><td>${f(r2)}</td></tr>`;
    const stt = x => STATUS[x.status].label;
    const upn = x => x.up != null && x.status !== 'lambda0' ? `${x.up} puncak / ${x.un} normal` : '–';
    const notes = [];
    if (r.status === 'lambda0') notes.push('λ = 0 oleh konstruksi model (awal arah perjalanan). Ini bukan bukti stasiun tidak butuh charger.');
    if (r.status === 'luar_matriks') notes.push('Stasiun di luar koridor simulasi, tidak dimodelkan.');
    if (r.status === 'dikecualikan') notes.push('Dikecualikan gate bencana (banjir bandang atau longsor kelas Tinggi). Tidak dievaluasi.');
    if (r.status === 'kandidat') notes.push('Kandidat Lapisan 2: tanpa SPKLU existing (c = 0), demand hipotetis dari simulasi dengan satu kandidat ditambahkan. Tidak dijumlahkan dengan Lapisan 1.');
    if (s.km != null && s.km >= 625 && s.km <= 900 && modeled) notes.push('Validasi silang estimasi kebutuhan pengisian gagal di ruas tengah koridor. Jumlah unit di sini paling rapuh. Segmen tanpa SPKLU tetap dipecah tanpa bergantung demand.');
    if (modeled && r.wq_p > 120) notes.push('Waktu tunggu pada kondisi jenuh adalah artefak model dan tidak dikutip. Baca sebagai "melebihi kapasitas".');
    if (s.keyakinan) notes.push(`Keyakinan gap <b>${s.keyakinan.tingkat}</b>: gap muncul pada ${s.keyakinan.n_dari_6} dari 6 kombinasi level demand × pangsa EV. Inti = bergap bahkan pada pangsa 0,35%. Kuat = bergap pada 1,4% dengan demand rendah.`);
    const pv = r.pv;
    return `
    <div class="card" style="margin-bottom:12px">
      <div class="row"><h2 style="margin:0">RA ${s.no} · ${esc(s.nama)}</h2></div>
      <p class="hint">${esc(s.ruas)} · ${s.km != null ? 'KM ' + nf(s.km, 1) + ' · ' : ''}arah ${s.arah} (sisi ${s.sisi}) · ${esc(s.tipe || '')}</p>
      <p>${App.statusTag(r.status)} ${App.keyTag(s)} <span class="tag">${PANGSA_LABEL[p]}</span></p>
      ${r.status === 'kandidat' || modeled ? `<p><b>Tindakan:</b> ${esc(App.tindakan(s, p))}</p>` : ''}
    </div>
    <div class="grid g2">
      <div class="card"><h4 style="margin-top:0">Supply existing</h4>
        <dl class="kv"><dt>Box</dt><dd>${s.supply.box} · total ${nf(s.supply.kw_box)} kW · maks ${nf(s.supply.kw_maks)} kW</dd><dt>Rincian</dt><dd>${rinci}</dd>
        <dt>Fasilitas</dt><dd>${esc(s.fasilitas || '–')}</dd><dt>Koordinat</dt><dd>${s.lat}, ${s.lon}</dd></dl>
        ${modeled && r.n_lambat != null ? `<p class="hint">Box di bawah 60 kW: ${r.n_lambat} (terendah ${nf(r.kw_min)} kW).</p>` : ''}</div>
      <div class="card"><h4 style="margin-top:0">Kelayakan lokasi</h4>
        ${k ? `<dl class="kv"><dt>Skor MCDA</dt><dd>${nf(k.skor, 4)}${r.rank ? ` · peringkat ${r.rank}` : ''}${r.kel ? ` · kelayakan <b>${r.kel}</b>` : ''}</dd>
        <dt>Lereng</dt><dd>${nf(k.slope, 1)}° (${esc(k.slope_kelas)})</dd><dt>Banjir bandang</dt><dd>${esc(k.banjir_bandang)}</dd><dt>Longsor</dt><dd>${esc(k.longsor)}</dd>
        <dt>Gempa / banjir</dt><dd>${esc(k.gempa)} / ${esc(k.banjir)}</dd><dt>Gate bencana</dt><dd>${k.gate ? '<b>Dikecualikan</b>' : 'Lolos'}</dd><dt>GHI</dt><dd>${nf(s.ghi)} kWh/m² per tahun</dd></dl>` : '<p class="hint">Tidak ada skor.</p>'}</div>
      <div class="card"><h4 style="margin-top:0">Demand dan antrean (λ tengah, ${PANGSA_LABEL[p]})</h4>
        ${r.lam != null ? `<dl class="kv"><dt>λ puncak</dt><dd>${nf(r.lam, 1)} EV per hari</dd>${r.c != null ? `<dt>Server existing</dt><dd>${r.c} box</dd>` : ''}
          ${r.up != null && r.status !== 'kandidat' && r.status !== 'lambda0' ? `<dt>Unit tambahan</dt><dd>${r.up} saat puncak, ${r.un} saat hari normal</dd>` : ''}
          ${r.status === 'kandidat' ? `<dt>Unit dibutuhkan</dt><dd>${r.up} puncak, ${r.un} normal</dd><dt>Efek ke stasiun existing</dt><dd>${r.dex > 0 ? '+' : ''}${r.dex} unit</dd><dt>Jarak maks. tanpa SPKLU</dt><dd>${nf(r.jmax_sebelum, 1)} → ${nf(r.jmax_sesudah, 1)} km (turun ${nf(r.turun, 1)})</dd>` : ''}
          ${r.jenis ? `<dt>Jenis gap</dt><dd>${esc(r.jenis)}</dd>` : ''}
          ${r.upg_p != null && r.jenis ? `<dt>Jika box di-upgrade</dt><dd>${r.upg_p} puncak / ${r.upg_n} normal</dd>` : ''}</dl>` : '<p class="hint">Tidak ada demand terhitung.</p>'}
        ${r.wq_p != null ? `<div style="margin-top:8px">${this.wqBar(r.wq_p, 'Hari puncak, existing')}${this.wqBar(r.wq_n, 'Hari normal, existing')}${this.wqBar(r.wq_after, 'Puncak, +' + r.up + ' unit DC 60 kW')}<p class="hint">Garis hitam = target 30 menit. Model M/M/c.</p></div>` : ''}</div>
      <div class="card"><h4 style="margin-top:0">Sizing Solar PV</h4>
        ${pv ? `<dl class="kv"><dt>Energi harian</dt><dd>${nf(pv.kwh_hari)} kWh (hari normal)</dd><dt>EV per hari</dt><dd>${nf(pv.ev_hari, 1)} · ΔSoC ${nf(pv.dsoc, 2)}</dd>
          <dt>Yield</dt><dd>${nf(pv.yield, 2)} kWh/kWp per hari</dd>
          <dt>Realistis (porsi siang 30%)</dt><dd><b>${nf(pv.kwp30)} kWp</b> · ${nf(pv.m2_30)} m²</dd><dt>Ideal (100%)</dt><dd><b>${nf(pv.kwp100)} kWp</b> · ${nf(pv.m2_100)} m²</dd></dl>
          <p class="hint">PV mengganti energi harian, bukan daya puncak charger. Daya tetap dari PLN. Tanpa data lahan dan bayangan. Biaya tidak dimodelkan.</p>` : '<p class="hint">Tidak ada sizing PV untuk stasiun ini pada pangsa terpilih.</p>'}</div>
    </div>
    ${this.tahap(s)}
    <div class="card" style="margin-top:12px"><h4 style="margin-top:0">Perbandingan dua pangsa EV</h4>
      <table><thead><tr><th></th><th>Pangsa 1,4% (dasar)</th><th>Pangsa 0,35% (batas bawah)</th></tr></thead><tbody>
      ${row('Status', stt)}${row('Sel matriks', x => esc(x.sel || '–'))}${row('Unit tambahan', upn)}${row('Jenis gap', x => esc(x.jenis || '–'))}${row('PV kWp (f30 / f100)', x => x.pv ? `${nf(x.pv.kwp30)} / ${nf(x.pv.kwp100)}` : '–')}
      </tbody></table></div>
    ${notes.length ? `<div class="note"><b>Catatan</b><ul style="margin:4px 0 0 18px;padding:0">${notes.map(n => `<li>${n}</li>`).join('')}</ul></div>` : ''}
    <p class="hint">Dataset ${D.meta.versi}. Data SPKLU statis per ${D.meta.data_spklu}. Hasil model berbasis skenario, bukan status real-time.</p>`;
  }
};
