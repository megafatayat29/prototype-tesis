VIEWS.metodologi = {
  render(el) {
    const P = D.meta.param;
    const lblc = l => /Sumber|Turunan/.test(l) ? 'lbl-Pasti' : /Asumsi/.test(l) ? 'lbl-Asumsi' : '';
    el.innerHTML = `
      <h2>Metodologi dan data</h2>
      <p class="hint">Ringkasan alur final tesis. Penjelasan lengkap ada di Bab III.</p>
      <h3>Alur</h3>
      <div class="flow">
        <div class="box a"><b>Analisis kelayakan lokasi</b>MCDA–GIS: bobot AHP dan weighted overlay atas mobilitas koridor, infrastruktur rest area, lingkungan (lereng, bencana) dan potensi surya. Gate bencana menyaring calon lokasi baru.</div>
        <div class="box b"><b>Estimasi kebutuhan pengisian</b>Matriks OD (gravity model, 12 zona) → simulasi perjalanan EV dan ambang baterai → laju kedatangan λ per rest area.</div>
        <div class="box c"><b>Antrean M/M/c</b>Supply = box existing. Unit tambahan = jumlah minimum agar Wq ≤ ${P.target_wq_menit} menit, saat puncak dan hari normal.</div>
        <div class="box d"><b>Matriks dua lapisan</b>Lapisan 1 stasiun existing (P1–P4), Lapisan 2 kandidat baru (K1–K4). Jenis gap lewat uji kontrafaktual ambang ${P.ambang_box_lambat_kw} kW.</div>
        <div class="box e"><b>Sizing PV dan evaluasi</b>kWp dan luas per rest area (porsi siang 30% dan 100%). Evaluasi per komponen dan evaluasi robustness, termasuk proyeksi pangsa EV sampai 2030.</div>
      </div>

      <h3>Definisi sel matriks</h3>
      <div class="card"><table><thead><tr><th>Sel</th><th>Arti (dari data)</th></tr></thead><tbody>
        <tr><td>P1</td><td>Gap pada hari normal (unit tetap), kelayakan Tinggi</td></tr>
        <tr><td>P2</td><td>Gap pada hari normal (unit tetap), kelayakan Rendah. Butuh PV atau upgrade jaringan</td></tr>
        <tr><td>P3</td><td>Gap hanya saat puncak (unit portabel musiman), kelayakan Tinggi</td></tr>
        <tr><td>P4</td><td>Gap hanya saat puncak (unit portabel musiman), kelayakan Rendah</td></tr>
        <tr><td>K1</td><td>Kandidat baru dengan demand hipotetis, kelayakan Tinggi (prioritas bangun)</td></tr>
        <tr><td>K2</td><td>Kandidat baru dengan demand hipotetis, kelayakan Rendah (pertimbangkan)</td></tr>
        <tr><td>K4</td><td>Kandidat baru tanpa demand (tidak diprioritaskan)</td></tr></tbody></table>
        <p class="hint">Kelayakan Tinggi bila skor MCDA ≥ median ${nf(P.kelayakan_median, 4)} (pembanding Jenks ${nf(P.kelayakan_jenks, 4)}).</p></div>

      <h3>Jenis gap</h3>
      <div class="card"><p>Jumlah box existing tetap, tiap box di bawah ${P.ambang_box_lambat_kw} kW dinaikkan ke DC ${P.ambang_box_lambat_kw} kW, lalu unit tambahan dihitung ulang saat puncak.</p>
        <ul style="margin:4px 0 0 18px;padding:0"><li><b>Kualitas charger</b>: gap hilang setelah upgrade. Tindakan: upgrade box.</li><li><b>Volume + kualitas</b>: gap berkurang tetapi tidak hilang.</li><li><b>Volume</b>: upgrade tidak mengubah kebutuhan. Tindakan: tambah unit.</li></ul></div>

      <h3>Evaluasi framework</h3>
      <div class="card"><p>Strategi evaluasi mengikuti Framework for Evaluation in Design Science (FEDS) dari Venable dkk. (2016), strategi <b>Technical Risk &amp; Efficacy</b>. Evaluasi berlangsung <b>ex post</b> dan <b>artifisial</b> (data sekunder, kalibrasi, simulasi) dengan fokus pada <b>efikasi teknis</b>. Evaluasi naturalistik bersama PLN, BPJT, dan operator SPKLU belum dilakukan dan menjadi saran penelitian lanjutan.</p>
        <table><thead><tr><th>Komponen</th><th>Uji</th><th>Hasil</th></tr></thead><tbody>
          <tr><td>Pembobotan AHP</td><td>Uji konsistensi (CR) dan kestabilan panel ahli</td><td>CR kelompok 0,0197. Spearman 0,985 antara enam dan lima ahli. CR menunjukkan konsistensi, bukan kebenaran bobot.</td></tr>
          <tr><td>Matriks OD</td><td>MAPE beban ruas terhadap LHR Golongan I 2024</td><td>9,77%. Ini kecocokan kalibrasi (goodness-of-fit), bukan validasi out-of-sample.</td></tr>
          <tr><td>Estimasi kebutuhan pengisian</td><td>Validasi silang terhadap LHR × 6%</td><td>Gagal di ruas tengah (rasio 8,6–72), sehingga λ di sana dibaca sebagai batas atas.</td></tr>
          <tr><td>Antrean M/M/c dan sizing PV</td><td>Tidak divalidasi terhadap observasi</td><td>Dievaluasi melalui robustness terhadap parameter masukan.</td></tr></tbody></table>
        <p class="hint">Evaluasi robustness menjalankan ulang framework pada variasi komposisi panel ahli, garis potong kelayakan, pangsa EV, porsi jam tersibuk, tingkat λ, ambang box lambat, penanganan RA 18, porsi PV, dan pangsa EV masa depan. Rinciannya di Bab V tesis.</p></div>

      <h3>Proyeksi pangsa EV sampai 2030</h3>
      <div class="card"><p>Model akumulasi stok: stok BEV tahun ini = stok tahun lalu + penjualan mobil penumpang × porsi BEV dalam penjualan, tanpa scrappage. Tiga skenario porsi BEV (tertahan 24,4%, logistik jenuh sekitar 29%, linear +7,9 poin per tahun) memberi pangsa stok 2,9–3,6% pada 2028 dan 4,0–6,2% pada 2030. Pangsa yang diuji: <b>3%</b> (titik tengah 2028), <b>5%</b> (titik tengah 2030), dan <b>8%</b> (target pemerintah 2 juta mobil listrik pada 2030, batas atas kebijakan).</p>
        <p class="hint">Skrip notebooks/10_proyeksi_pangsa_ev.py. Rincian di Subbab V.3.4 tesis dan tab Proyeksi 2030 di menu Skenario.</p></div>

      <h3>Asumsi dan parameter</h3>
      <div class="card" style="overflow:auto"><p class="hint"><b>Sumber</b>: nilai diambil langsung dari dokumen, standar, atau spesifikasi yang dapat ditelusur. <b>Turunan data</b>: nilai dihitung peneliti dari data sekunder. <b>Asumsi</b>: nilai tanpa dasar data yang memadai, diuji lewat sensitivitas. <b>Keputusan peneliti</b>: ambang atau pilihan metode yang ditetapkan peneliti. Definisi sama dengan Tabel III.6 di Bab III.</p><table><thead><tr><th>Parameter</th><th>Status</th><th>Sumber atau catatan</th></tr></thead><tbody>
        ${D.asumsi.map(a => `<tr><td>${esc(a[0])}</td><td class="${lblc(a[1])}"><b>${esc(a[1])}</b></td><td>${esc(a[2])}</td></tr>`).join('')}</tbody></table>
        <p class="hint">Istilah status mengikuti Bab III. Istilah ini sama dengan Tabel III.6.</p></div>

      <h3>Keterbatasan</h3>
      <div class="card"><ul style="margin:0 0 0 18px;padding:0">${D.keterbatasan.map(x => `<li style="margin:4px 0">${esc(x)}</li>`).join('')}</ul></div>

      <h3>Versi dan unduhan</h3>
      <div class="card"><dl class="kv"><dt>Versi dataset</dt><dd>${D.meta.versi}</dd><dt>Data SPKLU</dt><dd>${D.meta.data_spklu}, ${esc(D.meta.sumber)}</dd>
        <dt>Pangsa EV</dt><dd>1,4% (dasar, GAIKINDO s.d. Oktober 2026), 0,35% (batas bawah), 3% / 5% / 8% (proyeksi 2028–2030)</dd><dt>Porsi jam puncak</dt><dd>hari normal ${nf(P.ph_normal, 2)}, hari puncak ${nf(P.ph_puncak, 2)}</dd></dl>
        <h4>Unduh CSV hasil final</h4>
        <div class="card"><h4>Tingkat keyakinan gap</h4><p class="hint">Dinilai dari enam kombinasi tingkat λ (rendah, tengah, tinggi) dan pangsa EV (1,4% dan 0,35%), unit tambahan DC 60 kW. <b>Inti</b>: tetap bergap pada λ tengah dengan pangsa 0,35%. <b>Kuat</b>: di luar Inti, tetap bergap pada λ rendah dengan pangsa 1,4%. <b>Bergantung demand</b>: bergap lainnya, muncul hanya pada kombinasi dengan demand lebih tinggi. Ukuran ketahanan terhadap asumsi demand, bukan probabilitas. Definisi sama dengan Bab III dan Bab IV.</p></div><div class="chips">${['matriks_lapisan1_existing_2026-11-22_ev140.csv', 'matriks_lapisan1_existing_2026-11-22_ev035.csv', 'matriks_lapisan2_kandidat_2026-11-22_ev140.csv', 'matriks_lapisan2_kandidat_2026-11-22_ev035.csv', 'sizing_pv_per_rest_area_2026-11-24.csv', 'proyeksi_pangsa_ev_2026-11-30.csv'].map(f => `<a class="chip" href="data/download/${f}" download>${f}</a>`).join('')}
          <a class="chip" href="data/datapack.json" download>datapack.json</a> <a class="chip" href="data/proyeksi.json" download>proyeksi.json</a></div>
        <h4>Sumber data pack</h4><p class="hint">${D.meta.file_sumber.map(esc).join(' · ')}</p></div>`;
  }
};
