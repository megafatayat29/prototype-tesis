# Spesifikasi Artefak Web v2: Alat Bantu Keputusan Penempatan dan Kapasitas SPKLU, Koridor Trans Jawa (2026-11-27)

Menggantikan `prototype-web-spec.md` v1 (2026-11-03, simulator pengemudi). Hasil acuan: keputusan final 22–25 Nov 2026 (HMM keluar, pangsa EV 1,4% dan 0,35%, PH normal 0,08 dan puncak 0,06, dua lapisan, jenis gap, sizing PV).

Label keyakinan: [Pasti] terverifikasi dari data atau kode, [KB] Kemungkinan Besar, [Tebak] perlu konfirmasi.

## 0. Keputusan (Mega, 2026-11-27)
1. Audiens utama: investor swasta, pemangku kebijakan, PLN, dan pengelola jalan tol. Pengemudi EV bukan audiens utama.
2. Artefak statis, dapat di-host tanpa server (tanpa PostgreSQL, tanpa FastAPI di jalur utama). Dibuka juga lewat klik dua kali `index.html`.
3. Simulator pengemudi tetap ada sebagai menu pendukung (pembimbing sudah setuju).
4. Fitur what-if live (hitung ulang model antrean di browser) masuk lingkup tesis sebagai Fase 3.
5. HMM dan P(Cemas) dihapus dari data, kode, dan teks artefak.

## 1. Tujuan dan sudut pandang audiens
Satu data, satu set menu, tiga sudut pandang yang mengganti kartu pembuka dan kolom default (bukan tiga aplikasi).

| Sudut pandang | Pertanyaan utama | Menu yang paling dipakai |
|---|---|---|
| Investor swasta | Di mana membangun, berapa unit dan kWp, seberapa layak lokasinya | Prioritas (Lapisan 2, sel P1 dan P3), Lembar lokasi |
| Pemangku kebijakan | Seberapa besar masalahnya, seberapa pasti, tindakan apa | Ringkasan, Skenario dan sensitivitas |
| PLN dan pengelola tol | Rest area mana, tindakan apa (upgrade box, unit tetap, unit portabel musiman), PV berapa | Lembar lokasi, Prioritas, Peta |

## 2. Arsitektur
- **Data pack statis.** Skrip `tools/build_datapack.py` membaca CSV final di `data/processed` dan menulis `data/datapack.js` (variabel global `DATAPACK`) dan `data/datapack.json`. Skrip klasik, tanpa ES module, supaya `file://` jalan. Angka di web identik dengan angka di Bab IV karena satu sumber.
- **Frontend.** HTML, CSS, JavaScript biasa. MapLibre dan Chart.js lokal di `vendor/`. Peta dasar OSM butuh internet. Tanpa internet koridor dan titik tetap tampil di latar kosong.
- **Hosting.** Salin folder ke GitHub Pages, Netlify, atau server statis lain.
- **Fase 2.** Simulator `sim.py` dipindah ke JavaScript dengan tes paritas ke versi Python (golden test Eksperimen 3, 252 kombinasi).
- **Fase 3.** Mesin M/M/c Erlang C dari `03_model_antrean_v1.py` dipindah ke JavaScript. Golden test: hasil harus sama dengan CSV `antrean_gap_per_rest_area_v1_c80_excl_phN008_P006_ev.csv` untuk λ rendah/tengah/tinggi, pangsa 0,35% dan 1,4%, tiga jenis unit. λ per stasiun diambil dari CSV (λ ∝ pangsa), jadi simulasi Jalur B tidak dijalankan ulang di browser.
- `prototype_api/` dibiarkan sebagai arsip (tidak ditimpa).

## 3. Menu (7)
Header: judul, banner data, pemilih pangsa EV (1,4% dasar / 0,35% batas bawah), pemilih sudut pandang.

### 3.1 Ringkasan (Fase 1)
- Kartu angka dua pangsa berdampingan: stasiun dievaluasi, gap, unit tambahan, permanen, portabel.
- Dasar 1,4%: 51 stasiun, 14 gap, 33 unit, 7 permanen, 7 portabel. Batas bawah 0,35%: 3 gap, 3 unit, 2 permanen [Pasti, dari `hasil-final-pangsa-ev-2026-11-22`].
- Inti robust RA 48, 43, 39 (Semarang–Solo–Ngawi), gap di semua uji.
- Segmen tanpa SPKLU KM 637–736 dan kandidat RA 57, 59, 56 beserta penurunan jarak maksimum.
- PV total Lapisan 1 (f30 dan f100). Lapisan 2 tidak dijumlahkan dengan Lapisan 1.
- Kartu "apa artinya bagi saya" menurut sudut pandang.

### 3.2 Peta koridor (Fase 1)
- Mode warna titik (pilih satu): status gap kapasitas, kelayakan (skor MCDA), demand λ puncak per hari, supply kW existing.
- Layer tambahan: kandidat Lapisan 2 (cincin), segmen celah jangkauan (jarak antar SPKLU lebih dari 60 km per arah), rest area dikecualikan gate bencana (abu-abu).
- Klik titik membuka popup dan tautan ke Lembar lokasi. Arah NAIK dan TURUN dapat disaring.

### 3.3 Prioritas (Fase 1)
- Matriks Lapisan 1: kelayakan (Rendah, Tinggi) × urgensi (gap harian, gap puncak saja, tanpa gap). Sel P1 permanen, P2 permanen + PV/upgrade jaringan, P3 portabel, P4 portabel, serta cadangan ekspansi dan tidak diprioritaskan.
- Matriks Lapisan 2: K1 prioritas bangun, K2 pertimbangkan, K4 tidak diprioritaskan.
- Tabel yang dapat diurutkan, disaring, dan diekspor ke CSV. Kolom jenis gap dan tindakan: kualitas charger → upgrade box, volume → tambah unit, volume + kualitas → keduanya.

### 3.4 Lembar lokasi (Fase 1)
Satu halaman per rest area, dapat dicetak ke PDF: identitas dan arah, supply (box per kategori dan kW), kelayakan (skor, peringkat, kelas lereng dan bencana), demand (λ puncak), Wq puncak existing dan setelah penambahan, unit tambahan puncak dan normal, efek upgrade box, jenis gap, tingkat keyakinan gap, sizing PV (kWp dan m², f30 dan f100), catatan kualitas data. Kurva Wq terhadap jumlah unit tambahan (DC 60 kW, λ tengah, pangsa terpilih) sudah ada (Fase 3).

### 3.5 Skenario dan sensitivitas (Fase 2 dan Fase 3 selesai)
- Fase 2 (selesai): tabel pra-hitung enam kombinasi PH (14 sampai 27 gap, 33 sampai 71 unit), λ rendah/tengah/tinggi × pangsa (5, 14, 23 gap pada 1,4%), ambang 50 atau 60 kW, f PV 30 atau 100%, dan peta panas unit tambahan per stasiun pada sembilan uji (setara Lampiran H).
- Fase 3 (selesai): tab What-if langsung (`#/skenario/whatif`). Input: pangsa EV, tingkat λ, PH normal dan puncak, target Wq, jenis unit tambahan, ambang box lambat 60/50 kW. Keluaran: stasiun bergap, unit, unit tetap vs portabel, jenis gap, tabel dengan selisih terhadap dasar, peringatan di luar rentang uji. Cakupan 51 stasiun Lapisan 1. Setelan dasar harus menghasilkan 14/33/7/7 (diperiksa di UI).

### 3.6 Uji jangkauan, simulator pengemudi (Fase 2, selesai)
Simulator v1 dengan tiga perubahan: kolom status kapasitas saat puncak per stasiun, toggle "dengan rekomendasi tesis dibangun" (jarak maksimum tanpa SPKLU dan verdict dihitung ulang), dan istilah "celah jangkauan" menggantikan "zona kritis". Mesin `js/sim.js` adalah port `sim.py` (simulate dan gaps). Keputusan implementasi: node asal dan tujuan = 16 batas ruas (bukan zona OD tesis), kategori cepat = box ≥ 60 kW (pembanding 50 kW), rekomendasi dibangun = upgrade box dan unit DC 60 kW pada stasiun bergap serta kandidat K1 dan K2 pada pangsa yang dipilih di header. SPKLU yang hanya tercatat BPJT tanpa rincian box tidak dihitung. Verdict jangkauan tidak memuat antrean.

### 3.7 Metodologi dan data (Fase 1)
Alur final tanpa HMM, tabel asumsi berlabel, keterbatasan, versi dataset dan parameter, unduh CSV final, cara mengutip.

## 4. Skema data pack
`meta` (versi, tanggal, sumber, parameter dasar), `stations` (72 rest area: identitas, koordinat, chainage geometri, supply per box, kelayakan, hasil per pangsa `r140` dan `r035`, tingkat keyakinan gap, PV), `candidates` (7, per pangsa), `pv` (per pangsa), `sensitivity` (ringkasan enam PH dan λ × pangsa), `corridor` (garis tengah disederhanakan dengan chainage), `gaps_range` (segmen celah jangkauan), `ruas` (batas ruas), `assumptions`, `limitations`.

## 5. Aturan kejujuran UI
1. Selalu tampilkan rentang pangsa 0,35% sampai 1,4%. Pangsa 1,4% adalah stok nasional dan kemungkinan batas atas untuk perjalanan jarak jauh [KB].
2. Tanpa ROI atau NPV. Biaya tidak ada di tesis. Tampilkan ukuran fisik (unit, kWp, m²) dan nyatakan biaya di luar cakupan.
3. Lapisan 2 berstatus hipotetis (c = 0). Jangan dijumlahkan dengan Lapisan 1.
4. Penanda keyakinan demand per stasiun. Validasi silang Jalur B gagal di ruas tengah (KM 625–900), sehingga jumlah unit di sana paling rapuh.
5. Tingkat keyakinan gap (definisi sama dengan Bab III): Inti (tetap bergap pada λ tengah dengan pangsa 0,35%), Kuat (di luar Inti, tetap bergap pada λ rendah dengan pangsa 1,4%), Bergantung demand (bergap lainnya, hanya pada kombinasi dengan demand lebih tinggi).
6. Empat stasiun λ = 0 oleh konstruksi model (awal arah perjalanan) bukan bukti tidak butuh charger.
7. Data SPKLU statis per 2026-11-03 (petaspklu.id), bukan status real-time.
8. Verdict tidak hanya warna: ikon dan teks.

## 6. Fase dan kriteria penerimaan
| Fase | Isi | Kriteria penerimaan |
|---|---|---|
| 1 | Hapus HMM, data pack, menu 1, 2, 3, 4, 7 | Total gap, unit, permanen, portabel dan PV di web sama dengan dokumen final di kedua pangsa. Jalan dari `file://` dan dari server statis. |
| 2 (selesai) | Menu 5 (tabel), menu 6 (simulator JS + perubahan) | Paritas simulator JS dan Python: 252 kombinasi parameter EV × SoC × derating × buffer, 5.544 kasus (5.040 simulate, 504 gaps), selisih 0. `node tests/parity.js`. |
| 3 | What-if live | Paritas mesin JS dan CSV antrean di seluruh kombinasi yang ada. |

## 7. Hal terbuka
1. Definisi sel P1–P4, tingkat keyakinan Inti/Kuat/Bergantung demand, dan label status asumsi sudah ditulis di Bab III dan Bab IV (file `Tesis Final (Bab III diperbarui).docx`, 2026-11-27). Web mengikuti definisi itu.
2. Kelayakan Tinggi/Rendah memakai median skor 0,5907 (Jenks 0,6111 sebagai pembanding).
3. Selesai: 16 node simulator adalah batas ruas tol, bukan zona OD Eksperimen 2 (12 zona). UI menyatakan ini.
4. Selesai: simulator memakai ambang cepat 60 kW (sama dengan Bab III), 50 kW tersedia sebagai pembanding. Perlu persetujuan pembimbing karena mengubah verdict simulator v1.
5. Kurva Wq per jumlah unit dihitung ulang di browser oleh `js/queue.js` (Fase 3). Wq jenuh di atas 120 menit dipotong karena artefak model.
6. Cek lapangan jumlah nozzle belum ada. Server = box masih asumsi.

## 8. Dibuang dari v1
`pcemas_grid`, `/layers/pcemas`, seed P(Cemas), versi suitability `mcda_2026-10-13` (diganti `skor_mcda_update`), PostgreSQL + PostGIS sebagai syarat menjalankan, simulator sebagai halaman utama.


## Status implementasi (2026-11-27)
- Fase 1, 2, 3 selesai. Mesin antrean `js/queue.js` lolos uji paritas 7.344 baris CSV tanpa selisih. Simulator `js/sim.js` lolos uji paritas terhadap versi Python.
- Setelan dasar what-if: 14 stasiun, 33 unit, 7 tetap, 7 portabel. Pangsa 0,35%: 3 stasiun, 3 unit, 2 tetap, 1 portabel.
- Batasan what-if: tanpa Lapisan 2, λ tidak dihitung ulang dari Jalur B (diskalakan lurus terhadap pangsa), tanpa ROI.
- Terbuka: persetujuan pembimbing atas keputusan simulator, render visual Bab III dan IV, uji tile OSM, mobile, dan cetak, sumber jumlah konektor unit 60 kW.
