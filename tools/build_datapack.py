"""Build data pack statis artefak web (v2, 2026-11-27).
Membaca CSV final di <root>/data/processed dan menulis data/datapack.js + data/datapack.json di folder prototype_static.
Pakai:  python3 tools/build_datapack.py [root_tesis]     (default: dua folder di atas skrip)
Satu sumber untuk angka web dan Bab IV. Tidak ada HMM / P(Cemas).
"""
import json, math, os, shutil, sys
import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "data")
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "..")
P = os.path.join(ROOT, "data", "processed") + os.sep
os.makedirs(OUT, exist_ok=True)
VERSION = "2026-11-27"
TAG_PANGSA = {"r140": 0.014, "r035": 0.0035}
FILES = {
    "L1": {"r140": "matriks_lapisan1_existing_2026-11-22_ev140.csv", "r035": "matriks_lapisan1_existing_2026-11-22_ev035.csv"},
    "L2": {"r140": "matriks_lapisan2_kandidat_2026-11-22_ev140.csv", "r035": "matriks_lapisan2_kandidat_2026-11-22_ev035.csv"},
    "PV": "sizing_pv_per_rest_area_2026-11-24.csv",
    "ANT": "antrean_gap_per_rest_area_v1_c80_excl_phN008_P006_ev.csv",
    "SENS": {"0,08 / 0,06 (dasar)": "antrean_gap_per_rest_area_v1_c80_excl_sens14_N008_P006.csv",
             "0,11 / 0,06": "antrean_gap_per_rest_area_v1_c80_excl_sens14_N011_P006.csv",
             "0,08 / 0,08": "antrean_gap_per_rest_area_v1_c80_excl_sens14_N008_P008.csv",
             "0,11 / 0,08": "antrean_gap_per_rest_area_v1_c80_excl_sens14_N011_P008.csv",
             "0,08 / 0,10": "antrean_gap_per_rest_area_v1_c80_excl_sens14_N008_P010.csv",
             "0,10 / 0,10": "antrean_gap_per_rest_area_v1_c80_excl_sens14_N010_P010.csv"},
}


def num(x, nd=2):
    if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))):
        return None
    return round(float(x), nd)


def txt(x):
    return None if (x is None or (isinstance(x, float) and math.isnan(x))) else str(x)


def rdp(pts, eps):
    """Douglas-Peucker iteratif pada (lon, lat); mengembalikan indeks yang dipertahankan."""
    n = len(pts)
    keep = np.zeros(n, bool); keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        p, q = pts[a], pts[b]
        d = q - p; L = math.hypot(*d)
        seg = pts[a + 1:b]
        dist = np.hypot(*(seg - p).T) if L == 0 else np.abs(d[0] * (seg[:, 1] - p[1]) - d[1] * (seg[:, 0] - p[0])) / L
        i = int(np.argmax(dist))
        if dist[i] > eps:
            k = a + 1 + i; keep[k] = True; stack += [(a, k), (k, b)]
    return np.where(keep)[0]


# ---------- dasar stasiun ----------
ra = pd.read_csv(P + "rest_area_transjawa_mcda_ready_v10.csv").set_index("no")
sk = pd.concat([pd.read_csv(P + "rest_area_skor_mcda_update_2026-10-13.csv"),
                pd.read_csv(P + "rest_area_excluded_bencana_2026-10-13.csv")]).drop_duplicates("no").set_index("no")
ch = pd.read_csv(P + "rest_area_chainage_geometry.csv").set_index("no")
sp = pd.read_csv(P + "spklu_per_rest_area_v10_detail.csv").set_index("no")
bx = pd.read_csv(P + "spklu_transjawa_detail_long.csv")
bx = bx[bx.rest_area_no.notna()].copy(); bx["rest_area_no"] = bx.rest_area_no.astype(int)
L1 = {k: pd.read_csv(P + f).set_index("no") for k, f in FILES["L1"].items()}
L2 = {k: pd.read_csv(P + f).set_index("no") for k, f in FILES["L2"].items()}
pv = pd.read_csv(P + FILES["PV"])
ant = pd.read_csv(P + FILES["ANT"])
HAZ = set(sk.index[sk.excluded_bencana_tinggi.astype(str).str.lower().eq("true")])

# tingkat keyakinan gap (dari 6 kombinasi lambda x pangsa, unit DC 60 kW)
a60 = ant[ant.unit_tambahan == "DC_60kW_portabel"]
combo = {}
for (lam, ps), g in a60.groupby(["lam_level", "pangsa_ev"]):
    combo[(lam, round(ps, 4))] = set(g[g.n_tambah_puncak > 0].rest_area_no)


def keyakinan(no):
    n = sum(no in s for s in combo.values())
    if no in combo[("tengah", 0.0035)]:
        t = "Inti"
    elif no in combo[("rendah", 0.014)]:
        t = "Kuat"
    else:
        t = "Bergantung demand"
    return t, n


def wq_row(no, ps):
    g = ant[(ant.rest_area_no == no) & (ant.lam_level == "tengah") & np.isclose(ant.pangsa_ev, ps) & (ant.unit_tambahan == "DC_60kW_portabel")]
    if g.empty:
        return {}
    r = g.iloc[0]
    return {"wq_p": num(r.wq_puncak_existing_menit, 1), "wq_n": num(r.wq_normal_existing_menit, 1), "wq_after": num(r.wq_setelah_menit, 1)}


def status_of(no, k):
    if no in HAZ:
        return "dikecualikan"
    if no in L2[k].index:
        return "kandidat"
    if no not in L1[k].index:
        return "luar_matriks"
    u = L1[k].loc[no, "urgensi"]
    if u == "Gap harian": return "gap_harian"
    if u == "Gap puncak saja": return "gap_puncak"
    if u == "Tanpa gap": return "tanpa_gap"
    if str(u).startswith("Tanpa gap: lambda=0"): return "lambda0"
    return "luar_matriks"


stations = []
for no in range(1, 73):
    r = ra.loc[no]; s = sp.loc[no]; c = ch.loc[no]; k_ = sk.loc[no] if no in sk.index else None
    side = str(s.side)
    boxes = (bx[bx.rest_area_no == no].groupby(["tipe", "daya_kw"], as_index=False).n_box.sum()
             .sort_values("daya_kw").to_dict("records"))
    st = {"no": no, "nama": r.rest_area.replace("Rest Area ", ""), "ruas": r.ruas_tol, "sisi": side,
          "arah": "NAIK" if side == "A" else "TURUN", "lat": num(r.lat, 6), "lon": num(r.lon, 6),
          "km": num(c.chainage_geom_km, 1) if bool(c.on_spine) else None, "on_spine": bool(s.on_spine),
          "tipe": txt(r.tipe_rest_area), "fasilitas": txt(r.kelas_fasilitas), "alamat": txt(r.alamat),
          "supply": {"box": int(s.jumlah_box), "kw_box": num(s.daya_total_kw_box, 0), "kw_maks": num(s.daya_maks_kw, 0),
                     "rinci": [{"tipe": b["tipe"], "kw": num(b["daya_kw"], 0), "n": int(b["n_box"])} for b in boxes]},
          "kelayakan": ({"skor": num(k_.skor_mcda_update, 4), "slope": num(k_.slope_mean_deg, 1), "slope_kelas": txt(k_.slope_class),
                         "banjir_bandang": txt(k_.kelas_banjir_bandang), "longsor": txt(k_.kelas_longsor), "gempa": txt(k_.kelas_gempa),
                         "banjir": txt(k_.kelas_banjir), "gate": bool(no in HAZ)} if k_ is not None else None),
          "ghi": num(r.ghi_y_kwh_m2, 0), "res": {}}
    for k in ("r140", "r035"):
        stt = status_of(no, k); d = {"status": stt}
        if stt in ("gap_harian", "gap_puncak", "tanpa_gap", "lambda0"):
            row = L1[k].loc[no]
            d.update({"sel": txt(row.sel_median), "kel": txt(row.kelayakan_median), "rank": int(row.rank_ahp),
                      "jenis": txt(row.jenis_gap_final) if txt(row.jenis_gap_final) not in (None, "-", "nan") else None,
                      "up": num(row.n_tambah_puncak, 0), "un": num(row.n_tambah_normal, 0), "lam": num(row.lam_puncak_hari, 2),
                      "c": num(row.c_existing, 0), "upg_p": num(row.n_tambah_puncak_jika_upgrade, 0), "upg_n": num(row.n_tambah_normal_jika_upgrade, 0),
                      "n_lambat": num(row.n_box_lambat, 0), "kw_min": num(row.kw_box_min, 0), "catatan": txt(row.catatan) or None})
            if stt in ("gap_harian", "gap_puncak", "tanpa_gap"):
                d.update(wq_row(no, TAG_PANGSA[k]))
        elif stt == "kandidat":
            row = L2[k].loc[no]
            d.update({"sel": txt(row.sel_median), "kel": txt(row.kelayakan_median), "rank": int(row.rank_ahp), "lam": num(row.lam_puncak_hari, 2),
                      "up": num(row.unit_dibutuhkan_puncak, 0), "un": num(row.unit_dibutuhkan_normal, 0), "dex": num(row.perubahan_unit_di_stasiun_existing, 0),
                      "jmax_sebelum": num(row.jarak_maks_sebelum_km, 1), "jmax_sesudah": num(row.jarak_maks_sesudah_km, 1),
                      "turun": num(row.penurunan_jarak_km, 1), "demand": bool(row.ada_demand_hipotetis)})
        st["res"][k] = d
    if st["res"]["r140"]["status"] in ("gap_harian", "gap_puncak"):
        t, n = keyakinan(no); st["keyakinan"] = {"tingkat": t, "n_dari_6": n}
    stations.append(st)

# ---------- PV ----------
pvs = {}
for k, ps in TAG_PANGSA.items():
    g = pv[np.isclose(pv.skenario_pangsa, ps)]
    pvs[k] = [{"no": int(r.no), "lapisan": int(r.lapisan), "sel": txt(r.sel), "jenis": txt(r.jenis_gap), "up": num(r.unit_tambahan_puncak, 0),
               "dsoc": num(r.dsoc, 2), "ev_hari": num(r.ev_per_hari_normal, 1), "kwh_hari": num(r.energi_kwh_hari, 0), "ghi": num(r.ghi_kwh_m2_tahun, 0),
               "yield": num(r.yield_kwh_kwp_hari, 2), "kwp30": num(r.kwp_f30, 0), "m2_30": num(r.luas_m2_f30, 0),
               "kwp100": num(r.kwp_f100, 0), "m2_100": num(r.luas_m2_f100, 0)} for r in g.itertuples()]
for st in stations:
    for k in ("r140", "r035"):
        m = [p for p in pvs[k] if p["no"] == st["no"]]
        if m: st["res"][k]["pv"] = m[0]

# ---------- ringkasan per pangsa ----------
summary = {}
for k in TAG_PANGSA:
    g1 = [s for s in stations if s["res"][k]["status"] in ("gap_harian", "gap_puncak", "tanpa_gap")]
    gap = [s for s in g1 if s["res"][k]["status"] in ("gap_harian", "gap_puncak")]
    jt = {}
    for s in gap:
        j = s["res"][k]["jenis"]; jt[j] = jt.get(j, 0) + 1
    pl1 = [p for p in pvs[k] if p["lapisan"] == 1]; pl2 = [p for p in pvs[k] if p["lapisan"] == 2]
    summary[k] = {"pangsa": TAG_PANGSA[k], "stasiun": len(g1), "gap": len(gap), "unit": int(sum(s["res"][k]["up"] for s in gap)),
                  "permanen": sum(s["res"][k]["status"] == "gap_harian" for s in gap), "portabel": sum(s["res"][k]["status"] == "gap_puncak" for s in gap),
                  "jenis": jt, "gap_no": [s["no"] for s in gap],
                  "pv_l1": {"kwh": int(sum(p["kwh_hari"] for p in pl1)), "kwp30": int(sum(p["kwp30"] for p in pl1)), "kwp100": int(sum(p["kwp100"] for p in pl1))},
                  "pv_l2": {"kwh": int(sum(p["kwh_hari"] for p in pl2)), "kwp30": int(sum(p["kwp30"] for p in pl2)), "kwp100": int(sum(p["kwp100"] for p in pl2))},
                  "kandidat_prioritas": [s["no"] for s in stations if s["res"][k]["status"] == "kandidat" and str(s["res"][k].get("sel", "")).startswith(("K1", "K2"))]}

# ---------- sensitivitas ----------
sens_ph = []
for lab, f in FILES["SENS"].items():
    d = pd.read_csv(P + f); t = d[(d.lam_level == "tengah") & (d.unit_tambahan == "DC_60kW_portabel") & (d.n_tambah_puncak > 0)]
    sens_ph.append({"ph": lab, "gap": int(len(t)), "unit": int(t.n_tambah_puncak.sum()), "permanen": int((t.n_tambah_normal > 0).sum()),
                    "portabel": int((t.n_tambah_normal == 0).sum())})
sens_lam = []
for (lam, ps), g in a60.groupby(["lam_level", "pangsa_ev"]):
    t = g[g.n_tambah_puncak > 0]
    sens_lam.append({"lam": lam, "pangsa": round(float(ps), 4), "gap": int(len(t)), "unit": int(t.n_tambah_puncak.sum()),
                     "permanen": int((t.n_tambah_normal > 0).sum()), "no": sorted(int(x) for x in t.rest_area_no)})

# ---------- celah jangkauan (jarak antar SPKLU per arah) ----------
gaps_range = []
for arah in ("NAIK", "TURUN"):
    ss = sorted([s for s in stations if s["on_spine"] and s["arah"] == arah and s["supply"]["box"] > 0 and s["km"] is not None], key=lambda s: s["km"])
    for a, b in zip(ss, ss[1:]):
        d = b["km"] - a["km"]
        if d >= 50:
            gaps_range.append({"arah": arah, "dari_km": a["km"], "ke_km": b["km"], "jarak": round(d, 1), "dari_no": a["no"], "ke_no": b["no"]})

# ---------- koridor ----------
cl = pd.read_csv(P + "corridor_centerline.csv")
pts = cl[["lon", "lat"]].to_numpy()
idx = rdp(pts, 0.0006)
corridor = {"coords": [[round(float(pts[i, 0]), 5), round(float(pts[i, 1]), 5)] for i in idx],
            "km": [round(float(cl.chainage_km.iloc[i]), 2) for i in idx]}
ruas = pd.read_csv(P + "corridor_ruas_boundaries.csv")
ruas = [{"ruas": r.ruas, "awal": num(r.chainage_awal_km, 1), "akhir": num(r.chainage_akhir_km, 1)} for r in ruas.itertuples()]

ASUMSI = [
    ["Pangsa EV dasar 1,4% (Okt 2026) dan batas bawah 0,35% (akhir 2024)", "Turunan data", "GAIKINDO wholesales 2021–Oktober 2026 dan BPS: 309.768 BEV dibagi 21,6 juta mobil penumpang (stok 2024 + penjualan 2025–Okt 2026) = 1,43%. Pangsa stok nasional, kemungkinan batas atas untuk perjalanan tol jarak jauh."],
    ["Faktor lonjakan hari puncak ×2,3", "Sumber", "Kompas (batas bawah rentang, satu sumber media). Tidak dihitung dua kali dengan porsi jam puncak hari puncak."],
    ["Porsi jam puncak hari normal 0,08 (rentang 0,08–0,11)", "Sumber", "Faktor K PKJI 2023."],
    ["Porsi jam puncak hari puncak 0,06", "Turunan data", "GT Kalikangkung 16–17 Mar 2026: 6,5% dan 5,6% (rekap Polri via media)."],
    ["Jendela puncak 4 jam", "Asumsi", "Dipakai untuk antrean fluida saat ρ ≥ 0,99."],
    ["Pengisian sampai SoC 80%", "Keputusan peneliti", "Simulasi diulang dengan CHARGE_TO = 0,8."],
    ["Target waktu tunggu Wq ≤ 30 menit", "Keputusan peneliti", "Dasar penentuan unit tambahan."],
    ["Unit tambahan DC 60 kW, satu server", "Sumber", "SPKLU Mobile Emergency 60 kW Fast Charging, PLN UID Jakarta Raya dan PLN Pusharlis (BRTV). Jumlah konektor belum bersumber. Uji pembanding AC 7 kW dan DC 120 kW."],
    ["Faktor taper DC 0,6 dan efisiensi AC 0,9", "Asumsi", "Belum bersumber."],
    ["Campuran EV seragam 1/3 (BYD Atto 1, Jaecoo J5, Ioniq 5 LR)", "Asumsi", "Kapasitas baterai dan daya terima maksimum sebagian asumsi."],
    ["Server = jumlah box SPKLU existing", "Asumsi", "Cek lapangan jumlah nozzle belum ada."],
    ["Ambang charger lambat 60 kW (pembanding 50 kW)", "Keputusan peneliti", "Uji kontrafaktual jenis gap."],
    ["Kelayakan Tinggi/Rendah memakai median skor MCDA (0,5907)", "Keputusan peneliti", "Pembanding Jenks 0,6111."],
    ["Gate bencana (banjir bandang, longsor kelas Tinggi) untuk calon lokasi baru", "Keputusan peneliti", "RA 18, 37, 71, 72 dikecualikan."],
    ["Sizing PV: PR 0,78 dan 5,5 m² per kWp", "Sumber", "PVGIS-ERA5 GHI tahunan."],
    ["Sizing PV: efisiensi charger 0,92 dan f realistis 30% (f ideal 100%)", "Asumsi", "f = porsi pengisian siang hari. Hari normal, bukan hari puncak."],
]
KETERBATASAN = [
    "Validasi silang estimasi kebutuhan pengisian gagal di ruas tengah koridor (mis. Ngawi–Kertosono, rasio simulasi/LHR 3,78). Jumlah unit di KM 625–900 paling rapuh.",
    "Matriks OD dibangkitkan (gravity model) karena data OD per gerbang tidak tersedia. Hasil gap sensitif sekitar ±4 unit terhadap pilihan zona.",
    "Pangsa EV 1,4% adalah pangsa stok nasional. Gunakan sebagai batas atas perencanaan dan selalu baca bersama batas bawah 0,35%.",
    "Data SPKLU statis per 2026-11-03 (petaspklu.id), bukan status real-time.",
    "Lapisan 2 (kandidat baru) berstatus hipotetis (c = 0). Jangan dijumlahkan dengan Lapisan 1.",
    "Empat stasiun λ = 0 oleh konstruksi model (awal arah perjalanan). Bukan bukti tidak butuh charger.",
    "Model M/M/c homogen dengan μ rata-rata antar box. Box AC 7 kW dihitung sebagai server (aproksimasi). Layanan pengisian lebih mendekati deterministik, sehingga Wq cenderung konservatif.",
    "Waktu tunggu pada kondisi jenuh (puluhan jam) adalah artefak model dan tidak dikutip.",
    "Selisih ±1 sampai 2 unit di stasiun existing pada evaluasi kandidat kemungkinan derau simulasi.",
    "Biaya (CAPEX, OPEX, tarif) tidak dimodelkan. Artefak tidak menghitung ROI atau NPV.",
    "Sizing PV tanpa data luas lahan atau atap dan bayangan. PV mengganti energi harian, bukan daya puncak. BESS tidak diukur. GHI belum divalidasi silang NASA POWER.",
    "Cek lapangan jumlah nozzle belum ada. Bobot sama 1/3 untuk sub-indikator Mobilitas belum divalidasi pembimbing.",
]
SUMBER_FILE = [FILES["L1"]["r140"], FILES["L1"]["r035"], FILES["L2"]["r140"], FILES["L2"]["r035"], FILES["PV"], FILES["ANT"]] + list(FILES["SENS"].values())


# ---------- Fase 2: sensitivitas per stasiun, ambang box, data simulator ----------
sens_station = {}
cols = list(FILES["SENS"].keys())
def _u(d, lam, ps=None):
    t = d[(d.lam_level == lam) & (d.unit_tambahan == "DC_60kW_portabel")]
    if ps is not None: t = t[np.isclose(t.pangsa_ev, ps)]
    return {int(r.rest_area_no): (float(r.n_tambah_puncak), float(r.n_tambah_normal)) for r in t.itertuples()}
cols_data = {}
for lab, f in FILES["SENS"].items():
    cols_data[lab] = _u(pd.read_csv(P + f), "tengah")
base_d = pd.read_csv(P + FILES["SENS"]["0,08 / 0,06 (dasar)"])
cols_data["λ rendah"] = _u(base_d, "rendah")
cols_data["λ tinggi"] = _u(base_d, "tinggi")
cols_data["pangsa 0,35%"] = {int(r.rest_area_no): (float(r.n_tambah_puncak), float(r.n_tambah_normal)) for r in a60[(a60.lam_level == "tengah") & np.isclose(a60.pangsa_ev, 0.0035)].itertuples()}
sens_cols = list(cols_data.keys())
sens_rows = []
for s in stations:
    v = [cols_data[c].get(s["no"]) for c in sens_cols]
    if any(t and t[0] > 0 for t in v):
        sens_rows.append({"no": s["no"], "nama": s["nama"], "arah": s["arah"], "v": [None if t is None else int(t[0]) for t in v],
                          "perm": [None if t is None else int(t[1] > 0) for t in v]})
sens_rows.sort(key=lambda r: -sum(1 for q in r["v"] if q))
sens_station = {"kolom": sens_cols, "baris": sens_rows}

m1 = pd.read_csv(P + FILES["L1"]["r140"])
g1 = m1[m1.n_tambah_puncak > 0]
sens_ambang = {"n_gap": int(len(g1)),
               "ambang60": {k: int(v) for k, v in g1.jenis_gap.value_counts().items()},
               "ambang50": {k: int(v) for k, v in g1.jenis_gap_ambang50.value_counts().items()},
               "berubah": [int(r.no) for r in g1.itertuples() if r.jenis_gap != r.jenis_gap_ambang50]}

NODE_DEF = [("JKT", "Jakarta", None, 0.0), ("CKP", "Cikampek", "Jakarta - Cikampek", "Cikampek - Palimanan"),
            ("PLM", "Palimanan", "Cikampek - Palimanan", "Palimanan - Kanci"), ("KNC", "Kanci", "Palimanan - Kanci", "Kanci - Pejagan"),
            ("PJG", "Pejagan", "Kanci - Pejagan", "Pejagan - Pemalang"), ("PML", "Pemalang", "Pejagan - Pemalang", "Pemalang - Batang"),
            ("BTG", "Batang", "Pemalang - Batang", "Semarang - Batang"), ("SMG", "Semarang", "Semarang Seksi A,B,C", "Semarang - Solo"),
            ("SLO", "Solo", "Semarang - Solo", "Solo - Ngawi"), ("NGW", "Ngawi", "Solo - Ngawi", "Ngawi - Kertosono"),
            ("KTS", "Kertosono", "Ngawi - Kertosono", "Kertosono - Mojokerto"), ("MJK", "Mojokerto", "Kertosono - Mojokerto", "Surabaya - Mojokerto"),
            ("SBY", "Surabaya", "Surabaya - Mojokerto", "Surabaya - Gempol"), ("GMP", "Gempol", "Surabaya - Gempol", "Gempol - Pasuruan"),
            ("PSR", "Pasuruan", "Gempol - Pasuruan", "Pasuruan - Probolinggo"), ("PBL", "Probolinggo", "Pasuruan - Probolinggo", None)]
_b = {r["ruas"]: (r["awal"], r["akhir"]) for r in ruas}
sim_nodes = []
for code, nm, pr, nx in NODE_DEF:
    km = 0.0 if pr is None else (_b[pr][1] if nx is None else _b[nx][0])
    sim_nodes.append({"kode": code, "nama": nm, "km": round(km, 1)})
sim = {"nodes": sim_nodes,
       "ev": [{"id": 1, "nama": "BYD Atto 1", "range": 305.0}, {"id": 2, "nama": "Jaecoo J5 EV", "range": 399.0}, {"id": 3, "nama": "Hyundai Ioniq 5 Long Range", "range": 481.0}],
       "default": {"ev": 3, "soc": 95, "derating": 0.75, "buffer": 30, "ambang_cepat_kw": 60},
       "pilihan": {"soc": [80, 85, 90, 95], "derating": [0.70, 0.75, 0.80], "buffer": [20, 25, 30, 35, 40, 45, 50], "ambang_cepat_kw": [60, 50]}}
print("kandidat sel", {s["no"]: s["res"]["r140"].get("sel") for s in stations if s["res"]["r140"]["status"] == "kandidat"})


# ---------- Fase 3: masukan mesin antrean (model antrean v1, notebooks/03_model_antrean_v1.py) ----------
dem = pd.read_csv(P + "jalur_b_demand_per_stasiun_v8_c80_excl.csv")
sup = pd.read_csv(P + "spklu_per_rest_area_v10_detail.csv")
_key = ["arah", "rest_area_no", "label", "chainage_geom_km"]
_piv = {col: dem.pivot_table(index=_key, columns="skenario", values=col).fillna(0.0) for col in ["lambda_ev_hari_normal", "lambda_ev_hari_puncak"]}
_agg = {"rendah": lambda s: s.min(), "tengah": lambda s: s["dasar"], "tinggi": lambda s: s.max()}
qst = {}
for idx in _piv["lambda_ev_hari_puncak"].index:
    arah, no, label, km = idx
    sr = sup[sup["no"] == int(no)].iloc[0]
    cls = []
    for c_ in ["standard", "medium", "fast", "ultrafast"]:
        n_ = int(sr.get("n_box_" + c_, 0) or 0); kw_ = float(sr.get("kw_box_" + c_, 0) or 0)
        if n_ > 0: cls.append([n_, kw_])
    qst[int(no)] = {"arah": arah, "box": cls,
                    "lam_p": {k: float(f(_piv["lambda_ev_hari_puncak"].loc[idx])) for k, f in _agg.items()},
                    "lam_n": {k: float(f(_piv["lambda_ev_hari_normal"].loc[idx])) for k, f in _agg.items()}}
queue = {"dsoc": float(dem.loc[dem.skenario == "dasar", "delta_soc_rata"].mean()), "share_base": 0.008, "target_h": 0.5, "peak_window_h": 4.0,
         "taper_dc": 0.6, "eff_ac": 0.9, "max_add": 40, "upgrade_kw": 60.0,
         "ev": [{"kwh": 30.0, "acc": 40.0}, {"kwh": 60.0, "acc": 80.0}, {"kwh": 72.6, "acc": 220.0}],
         "units": {"AC_7kW_portabel": {"kw": 7.0, "ac": True, "portabel": True}, "DC_60kW_portabel": {"kw": 60.0, "ac": False, "portabel": True},
                   "DC_120kW_permanen": {"kw": 120.0, "ac": False, "portabel": False}},
         "stasiun": qst}
print("antrean: stasiun", len(qst), "dsoc", round(queue["dsoc"], 4))
pack = {"meta": {"versi": VERSION, "data_spklu": "2026-11-03", "sumber": "petaspklu.id (statis)", "pangsa": {"r140": 0.014, "r035": 0.0035},
                 "param": {"ph_normal": 0.08, "ph_puncak": 0.06, "target_wq_menit": 30, "unit_tambahan_kw": 60, "ambang_box_lambat_kw": 60,
                           "lonjakan_puncak": 2.3, "kelayakan_median": 0.5907, "kelayakan_jenks": 0.6111, "f_pv": [0.3, 1.0], "pr": 0.78, "m2_per_kwp": 5.5, "kwh_ev": 54.2},
                 "file_sumber": SUMBER_FILE},
        "summary": summary, "stations": stations, "pv": pvs, "sens_ph": sens_ph, "sens_lam": sens_lam, "gaps_range": gaps_range,
        "corridor": corridor, "ruas": ruas, "asumsi": ASUMSI, "keterbatasan": KETERBATASAN,
        "sens_station": sens_station, "sens_ambang": sens_ambang, "sim": sim, "queue": queue}

with open(os.path.join(OUT, "datapack.json"), "w", encoding="utf-8") as f:
    json.dump(pack, f, ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(OUT, "datapack.js"), "w", encoding="utf-8") as f:
    f.write("window.DATAPACK=" + json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + ";\n")

dl = os.path.join(OUT, "download"); os.makedirs(dl, exist_ok=True)
for fn in SUMBER_FILE[:5] + ["matriks_kelayakan_urgensi_2026-11-21.csv"]:
    if os.path.exists(P + fn): shutil.copy(P + fn, dl)

# ---------- laporan ----------
print("koridor titik:", len(corridor["coords"]), "dari", len(cl))
for k, s in summary.items():
    print(k, {x: s[x] for x in ("stasiun", "gap", "unit", "permanen", "portabel", "jenis", "gap_no", "pv_l1", "pv_l2", "kandidat_prioritas")})
print("sens_ph", sens_ph)
print("sens_lam", [(x["lam"], x["pangsa"], x["gap"], x["unit"], x["permanen"]) for x in sens_lam])
print("keyakinan", {s["no"]: s["keyakinan"]["tingkat"] for s in stations if "keyakinan" in s})
print("celah>=50km", gaps_range)
print("status r140", pd.Series([s["res"]["r140"]["status"] for s in stations]).value_counts().to_dict())
print("ukuran datapack.js KB:", round(os.path.getsize(os.path.join(OUT, "datapack.js")) / 1024))
