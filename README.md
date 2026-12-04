# Artefak web SPKLU Trans Jawa (statis, Fase 1 sampai 4)

Alat bantu keputusan untuk investor swasta, pemangku kebijakan, PLN, dan pengelola tol. Spesifikasi: `docs_claude/prototype-web-spec-v2-2026-11-27.md` (dan dokumen `prototype-web-spec` di project).

## Menjalankan
- Klik dua kali `index.html` (jalan dari `file://`, tanpa server), atau
- salin seluruh folder ke hosting statis (GitHub Pages, Netlify, server internal).
Peta dasar Esri Light Gray butuh internet. Tanpa internet koridor dan titik tetap tampil.

## Isi
- `index.html`, `css/`, `js/` (core + satu berkas per menu), `vendor/` (MapLibre, Chart.js lokal)
- `data/datapack.js` (dipakai halaman), `data/datapack.json`, `data/download/` (CSV hasil final)
- `tools/build_datapack.py` membangun ulang data pack dari `data/processed`

## Membangun ulang data pack
```
python3 tools/build_datapack.py            # dari folder prototype_static
python3 tools/build_proyeksi.py            # data/proyeksi.js untuk tab Proyeksi 2030
```
Skrip mencetak total per pangsa (stasiun, gap, unit, permanen, portabel, PV) untuk dicocokkan dengan Bab IV.
Dasar 1,4%: 51 stasiun, 14 gap, 33 unit, 7 tetap, 7 portabel, PV Lapisan 1 704 / 2.348 kWp.
Batas bawah 0,35%: 3 gap, 3 unit, 2 tetap, 1 portabel, PV Lapisan 1 67 / 220 kWp.

## Status fase
- Fase 1 (selesai): Ringkasan, Peta koridor, Prioritas, Lembar lokasi, Metodologi dan data.
- Fase 2 (selesai): Skenario (tabel sensitivitas dan peta panas per stasiun), Uji jangkauan (simulator pengemudi, port `sim.py` ke `js/sim.js`).
- Fase 3 (selesai): what-if langsung di menu Skenario (tab What-if langsung) dan kurva Wq di Lembar lokasi. Mesin `js/queue.js` lolos uji paritas 7.344 baris CSV antrean tanpa selisih (`node tests/parity_queue.js`). Cakupan: 51 stasiun Lapisan 1, λ dari estimasi kebutuhan pengisian diskalakan lurus terhadap pangsa EV, tanpa ROI.

- Fase 4 (2026-11-30): tab Proyeksi 2030 di menu Skenario (pangsa 3%, 5%, 8% dari model akumulasi stok dan target ESDM, tahapan pembangunan, kandidat Lapisan 2), blok "Tahapan sampai 2030" di Lembar lokasi, kolom Tahap di Prioritas, preset 3/5/8% di What-if, dan halaman Metodologi diperbarui (evaluasi FEDS, proyeksi, AHP + weighted overlay). Lapisan 1 dihitung langsung oleh `js/queue.js`, lolos paritas terhadap `antrean_gap_per_rest_area_v1_c80_excl_proyeksi2030.csv` (2.295 baris, selisih 0). Dokumentasi: `docs_claude/proyeksi-pangsa-ev-2030-2026-11-30.md`.
- Sudut pandang (2026-11-30): konfigurasi `LENS` di `js/core.js`. Mengubah kartu teratas Ringkasan, warna default Peta (tahap / kelayakan / supply, plus mode warna baru "Tahap pembangunan sampai 2030"), filter, urutan, kolom sorot, dan urutan matriks di Prioritas, serta urutan kartu dan baris ringkas di Lembar lokasi. Pita di bawah menu menjelaskan apa yang berubah di tiap halaman. Tombol "Proyeksi 2030 →" di samping tombol pangsa.

`prototype_api/` (FastAPI + PostgreSQL) dibiarkan sebagai arsip. Jangan dipakai untuk artefak ini (masih memuat HMM/P(Cemas)).

## Menu
Ringkasan, Peta, Prioritas, Lembar lokasi (dengan kurva Wq dan tahapan sampai 2030), Skenario (tabel pra-hitung, Proyeksi 2030, dan What-if langsung), Uji jangkauan, Metodologi.

## Tes
```
python3 tools/build_datapack.py                  # bangun ulang data pack
python3 tests/gen_golden.py                      # vektor uji dari prototype_api/app/sim.py
node tests/parity.js                             # simulator JS harus sama dengan Python, selisih 0
node tests/parity_queue.js                       # mesin antrean JS harus sama dengan CSV antrean (7.344 baris + 2.295 baris proyeksi), selisih 0
```
`tests/gen_golden.py` membutuhkan `prototype_api/app/sim.py` (kode simulator tesis) hanya untuk tes. Artefak web sendiri tidak memerlukannya.

## Pembaruan 2026-12-04 (persiapan sidang)
- Mode demo: tombol "▶ Mode demo" di kanan atas. Lima langkah (Peta → Lembar lokasi RA 48 → Prioritas → What-if → Ringkasan) dengan pesan kunci di pita bawah. Navigasi: panah kanan/kiri atau Page Down/Up (clicker presentasi), Esc untuk keluar.
- Istilah "framework" diganti "model" (Metodologi, tab Proyeksi 2030). Nama FEDS tetap.
- Panel What-if: label di atas slider, tidak lagi bertumpuk.
- Peta: menampilkan seluruh koridor saat dibuka; garis pantai Jawa tersimpan offline di `data/land.js` (Natural Earth 1:10m via world-atlas), jadi peta tetap terbaca tanpa internet.
- Cadangan berkas sebelum perubahan: `_to_delete/backup_sebelum_demo_2026-12-04/`.
