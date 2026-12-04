VIEWS.ringkasan = {
  render(el, st) {
    const S = D.summary, cur = S[st.p];
    const kpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
    const scen = k => {
      const s = S[k], on = k === st.p;
      const j = s.jenis;
      return `<div class="card ${on ? 'sel' : ''}">
        <h3 style="margin-top:0">${k === 'r140' ? 'Dasar: pangsa EV 1,4%' : 'Batas bawah: pangsa EV 0,35%'}</h3>
        <div class="grid g4">
          ${kpi(s.stasiun, 'stasiun existing dievaluasi')}${kpi(s.gap, 'stasiun dengan gap kapasitas')}
          ${kpi(s.unit, 'unit tambahan (saat puncak)')}${kpi(s.permanen + ' / ' + s.portabel, 'unit tetap / portabel musiman (stasiun)')}
        </div>
        <p class="hint" style="margin-top:10px">Jenis gap: volume ${j['Volume'] || 0}, volume + kualitas ${j['Volume + kualitas'] || 0}, kualitas charger ${j['Kualitas charger'] || 0}.
          PV Lapisan 1: ${nf(s.pv_l1.kwp30)} kWp (porsi siang 30%) sampai ${nf(s.pv_l1.kwp100)} kWp (100%).</p></div>`;
    };
    const inti = D.stations.filter(s => s.keyakinan && s.keyakinan.tingkat === 'Inti');
    const gr = D.gaps_range.filter(g => g.jarak >= 60);
    const cand = App.cands().filter(s => App.res(s).demand && /^K[12]/.test(App.res(s).sel));
    const k = cur;
    const J = App.proj(), T = J ? J.tot : null;

    const lens = {
      kebijakan: [
        ['Skala masalah mengikuti pangsa EV', `Pada pangsa 1,4% ada ${S.r140.gap} stasiun bergap dan ${S.r140.unit} unit tambahan. Pada 0,35% hanya ${S.r035.gap} stasiun dan ${S.r035.unit} unit. Rentang ini lebih jujur daripada satu angka.`],
        ['Titik yang paling tahan terhadap asumsi pangsa', `RA ${inti.map(s => s.no).join(', ')} (Semarang–Solo–Ngawi) tetap bergap pada pangsa 0,35% dan pada semua kombinasi porsi jam puncak. Jumlah unitnya tetap bergantung demand. Mulai dari sini.`],
        ['Celah jangkauan', gr.length ? gr.map(g => `${g.arah === 'NAIK' ? 'Arah naik' : 'Arah turun'} KM ${nf(g.dari_km)}–${nf(g.ke_km)}: ${nf(g.jarak, 1)} km tanpa SPKLU`).join('. ') + '.' : 'Tidak ada celah di atas 60 km.'],
        ['Relevan sampai 2030', T ? `Pada pangsa proyeksi 3% (sekitar 2028) ada ${T[2].gap} stasiun bergap, dan pada target pemerintah 8% (2030) ada ${T[4].gap}. Tidak ada stasiun prioritas yang hilang, sehingga urutan rekomendasi berlaku sebagai tahapan pembangunan. Lihat Skenario, tab Proyeksi 2030.` : 'Data proyeksi tidak termuat.'],
        ['Sensitivitas', `Porsi jam puncak mengubah hasil dari ${D.sens_ph[0].gap} sampai ${D.sens_ph[D.sens_ph.length - 1].gap} stasiun bergap dan ${D.sens_ph[0].unit} sampai ${D.sens_ph[D.sens_ph.length - 1].unit} unit.`]
      ],
      investor: [
        ['Calon lokasi baru (hipotetis)', cand.length ? `RA ${cand.map(s => s.no).join(', ')} lolos gate bencana dan punya demand hipotetis. Tabel di menu Prioritas memuat unit dan penurunan jarak maksimum.` : 'Tidak ada kandidat berdemand.'],
        ['Lokasi layak dengan gap harian', `Sel P1 (kelayakan tinggi, gap harian): ${App.gaps().filter(s => App.res(s).sel && App.res(s).sel.startsWith('P1')).map(s => 'RA ' + s.no).join(', ') || '–'}.`],
        ['Ukuran fisik PV', `Lapisan 1: ${nf(k.pv_l1.kwp30)}–${nf(k.pv_l1.kwp100)} kWp (${nf(k.pv_l1.kwh)} kWh per hari). Lapisan 2: ${nf(k.pv_l2.kwp30)}–${nf(k.pv_l2.kwp100)} kWp, jangan dijumlahkan dengan Lapisan 1.`],
        ['Permintaan kandidat naik seiring adopsi', J ? `Pada pangsa 8%, kebutuhan RA 57 dan 59 naik menjadi ${J.P.kandidat[57].up[4]} dan ${J.P.kandidat[59].up[4]} unit, sedangkan RA 16 dan 41 menjadi ${J.P.kandidat[16].up[4]} dan ${J.P.kandidat[41].up[4]} unit.` : ''],
        ['Batas', 'Tesis tidak memodelkan biaya. Tidak ada ROI atau NPV. Gunakan angka unit dan kWp sebagai masukan analisis finansial Anda.']
      ],
      operator: [
        ['Upgrade box lebih dulu', `${App.gaps().filter(s => App.res(s).jenis === 'Kualitas charger').length} stasiun bergap karena charger lambat. Upgrade box menghilangkan gap tanpa unit baru.`],
        ['Tambah unit', `${App.gaps().filter(s => App.res(s).jenis === 'Volume').length} stasiun butuh unit baru (volume) dan ${App.gaps().filter(s => App.res(s).jenis === 'Volume + kualitas').length} stasiun butuh keduanya.`],
        ['Unit tetap atau portabel', `${k.permanen} stasiun bergap juga pada hari normal (unit tetap). ${k.portabel} stasiun bergap hanya saat puncak (unit portabel musiman).`],
        ['Lembar lokasi', 'Buka menu Lembar lokasi untuk satu halaman per rest area (box existing, waktu tunggu, unit, PV), siap dicetak.']
      ]
    }[st.lens];

    const sensPh = D.sens_ph.map(r => `<tr><td>${r.ph}</td><td class="n">${r.gap}</td><td class="n">${r.unit}</td><td class="n">${r.permanen}</td><td class="n">${r.portabel}</td></tr>`).join('');
    const sensLam = D.sens_lam.map(r => `<tr><td>${r.lam}</td><td>${pct(r.pangsa)}</td><td class="n">${r.gap}</td><td class="n">${r.unit}</td><td class="n">${r.permanen}</td></tr>`).join('');

    el.innerHTML = `
      <h2>Ringkasan temuan</h2>
      <p class="hint">Koridor Trans Jawa, ${D.meta.versi}. Pangsa terpilih: <b>${PANGSA_LABEL[st.p]}</b> (ubah di kanan atas). Selalu baca kedua pangsa sebagai rentang.</p>
      <h3>Apa artinya bagi ${{kebijakan: 'pemangku kebijakan', investor: 'investor swasta', operator: 'PLN dan pengelola tol'}[st.lens]}</h3>
      <div class="grid g2">${lens.map(([t, b]) => `<div class="card sel"><h4 style="margin-top:0">${t}</h4><p>${b}</p></div>`).join('')}</div>

      <h3>Dua skenario pangsa EV</h3>
      <div class="grid g2">${scen('r140')}${scen('r035')}</div>

      <h3>Inti yang robust</h3>
      <div class="grid g3">${inti.map(s => { const r = s.res.r140, r2 = s.res.r035;
        return `<div class="card"><div class="row"><b>RA ${s.no}</b> ${App.keyTag(s)}</div><p>${esc(s.nama)}</p>
        <p class="hint">Pangsa 1,4%: ${r.up} unit (${r.jenis}). Pangsa 0,35%: ${r2.up} unit.</p>
        <a class="btn sec" href="${App.href('lokasi', s.no)}">Lembar lokasi</a></div>`; }).join('')}</div>

      <h3>Celah jangkauan dan kandidat baru</h3>
      <div class="card"><table><thead><tr><th>Kandidat</th><th>Arah</th><th>KM</th><th>Kelayakan</th><th class="n">Unit (puncak)</th><th class="n">Jarak maks. sebelum → sesudah</th></tr></thead><tbody>
      ${App.cands().filter(s => App.res(s).demand).map(s => { const r = App.res(s);
        return `<tr class="click" onclick="App.go('lokasi',${s.no})"><td>RA ${s.no} ${esc(s.nama)}</td><td>${s.arah}</td><td>${nf(s.km, 1)}</td><td>${r.kel}</td><td class="n">${r.up}</td><td class="n">${nf(r.jmax_sebelum, 1)} → ${nf(r.jmax_sesudah, 1)} km</td></tr>`; }).join('')}
      </tbody></table><p class="hint">Lapisan 2 berstatus hipotetis (tanpa SPKLU existing, c = 0). Jarak maksimum dihitung per arah.</p></div>

      <h3>Sensitivitas ringkas</h3>
      <div class="grid g2">
        <div class="card"><h4 style="margin-top:0">Porsi jam puncak (hari normal / hari puncak), pangsa 1,4%</h4>
          <table><thead><tr><th>PH</th><th class="n">Gap</th><th class="n">Unit</th><th class="n">Tetap</th><th class="n">Portabel</th></tr></thead><tbody>${sensPh}</tbody></table></div>
        <div class="card"><h4 style="margin-top:0">Level demand λ dan pangsa EV</h4>
          <table><thead><tr><th>λ</th><th>Pangsa</th><th class="n">Gap</th><th class="n">Unit</th><th class="n">Tetap</th></tr></thead><tbody>${sensLam}</tbody></table></div>
      </div>
      <h3>Tahapan pembangunan sampai 2030</h3>
      ${T ? `<div class="card"><table><thead><tr><th>Pangsa EV</th><th>Setara</th><th class="n">Stasiun bergap</th><th class="n">Unit puncak</th></tr></thead><tbody>
        ${J.P.shares.map((x, i) => `<tr class="${i === 1 ? 'sel' : ''}"><td>${pct(x)}</td><td>${J.P.label[String(x)]}</td><td class="n">${T[i].gap}</td><td class="n">${T[i].unit}</td></tr>`).join('')}</tbody></table>
        <p class="hint">Pangsa 3% dan 5% dari model akumulasi stok, 8% dari target pemerintah 2 juta mobil listrik pada 2030. Angka unit pada pangsa 5–8% dibaca sebagai orde besaran. <a href="${App.href('skenario', 'proyeksi')}">Buka tab Proyeksi 2030</a>.</p></div>` : ''}
      <p class="hint">Tabel lengkap ada di menu Skenario (tabel pra-hitung, Proyeksi 2030, dan What-if langsung).</p>`;
  }
};
