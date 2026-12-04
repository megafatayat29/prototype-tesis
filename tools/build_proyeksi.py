# Bangun data/proyeksi.js dan data/proyeksi.json untuk tab Proyeksi 2030 (2026-11-30).
# Sumber: data/processed/proyeksi_pangsa_ev_2026-11-30.csv (notebooks/10_proyeksi_pangsa_ev.py)
#         data/processed/antrean_gap_per_rest_area_v1_c80_excl_only<no>_proyeksi2030.csv (kandidat Lapisan 2)
# Lapisan 1 dihitung langsung di browser oleh js/queue.js (lolos paritas terhadap ..._proyeksi2030.csv).
# Jalankan dari folder prototype_static: python3 tools/build_proyeksi.py [folder_data_processed]
import csv, json, os, sys, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
PROC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '..', 'data', 'processed')
SHARES = [0.0035, 0.014, 0.03, 0.05, 0.08]
rd = lambda f: list(csv.DictReader(open(os.path.join(PROC, f), encoding='utf-8-sig')))
sk = [dict(skenario=r['skenario'], tahun=int(r['tahun']), pangsa_penjualan=(float(r['pangsa_penjualan']) if r['pangsa_penjualan'] not in ('', 'nan') else None),
           stok_bev=int(float(r['stok_bev'])), stok_mobil=int(float(r['stok_mobil'])), pangsa_stok=float(r['pangsa_stok'])) for r in rd('proyeksi_pangsa_ev_2026-11-30.csv')]
kand = {}
for no in [13, 16, 41, 56, 57, 59, 70]:
    rows = [r for r in rd(f'antrean_gap_per_rest_area_v1_c80_excl_only{no}_proyeksi2030.csv') if r['unit_tambahan'] == 'DC_60kW_portabel' and r['lam_level'] == 'tengah']
    own = {float(r['pangsa_ev']): r for r in rows if int(r['rest_area_no']) == no}
    ex = {s: sum(int(r['n_tambah_puncak']) for r in rows if int(r['rest_area_no']) != no and float(r['pangsa_ev']) == s) for s in SHARES}
    kand[no] = dict(up=[int(own[s]['n_tambah_puncak']) if s in own else 0 for s in SHARES], un=[int(own[s]['n_tambah_normal']) if s in own else 0 for s in SHARES],
                    total_existing=[ex[s] for s in SHARES], demand=bool(own))
out = dict(versi='2026-11-30', shares=SHARES, label={'0.0035': 'Akhir 2024', '0.014': 'Oktober 2026', '0.03': 'Sekitar 2028', '0.05': 'Sekitar 2030 (tren)', '0.08': '2030 (target pemerintah)'},
           skenario=sk, kandidat=kand,
           data_hist=[dict(tahun=2023, penjualan=779326, bev=17062), dict(tahun=2024, penjualan=672986, bev=43194), dict(tahun=2025, penjualan=613000, bev=103931), dict(tahun='Jan–Okt 2026', penjualan=551906, bev=134569)],
           sumber_target='Kementerian ESDM, Siaran Pers No. 286.Pers/04/SJI/2024 (22 Mei 2024): target 2 juta mobil listrik pada 2030')
json.dump(out, open(os.path.join(ROOT, 'data', 'proyeksi.json'), 'w'), ensure_ascii=False, indent=1)
open(os.path.join(ROOT, 'data', 'proyeksi.js'), 'w', encoding='utf-8').write('window.PROYEKSI = ' + json.dumps(out, ensure_ascii=False) + ';\n')
shutil.copy(os.path.join(PROC, 'proyeksi_pangsa_ev_2026-11-30.csv'), os.path.join(ROOT, 'data', 'download'))
for no, k in kand.items(): print('RA', no, 'unit puncak', k['up'], 'total existing', k['total_existing'])
