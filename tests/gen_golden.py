"""Bangkitkan vektor uji dari sim.py (kode tesis) untuk tes paritas JS. Jalankan dari folder prototype_static:
   python3 tests/gen_golden.py  [--sim ../prototype_api]
Keluaran: tests/golden_sim.json. Situs dibangun dari data/datapack.json dengan aturan yang sama dengan Sim.buildSites."""
import argparse, itertools, json, os, random, sys

ap = argparse.ArgumentParser()
ap.add_argument("--sim", default=os.path.join(os.path.dirname(__file__), "..", "..", "prototype_api"))
a = ap.parse_args()
sys.path.insert(0, os.path.abspath(a.sim))
from app import sim as S  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..")
D = json.load(open(os.path.join(ROOT, "data", "datapack.json"), encoding="utf-8"))
ORDER = ["standard", "medium", "fast", "ultrafast"]


def eff(kw, tipe, thr):
    if tipe == "fast" and kw < thr: return "medium"
    if tipe == "medium" and kw >= thr: return "fast"
    return tipe


def build_sites(p, thr, built):
    out = []
    for s in D["stations"]:
        if not s["on_spine"] or s["km"] is None: continue
        r = s["res"][p]
        boxes = [(g["kw"], g["tipe"]) for g in s["supply"].get("rinci", []) for _ in range(g["n"])]
        extra, upgrade = 0, False
        if built:
            if r["status"] in ("gap_harian", "gap_puncak"):
                if r["jenis"] == "Kualitas charger": upgrade = True
                elif r["jenis"] == "Volume": extra = int(r["up"])
                else: upgrade, extra = True, int(r["upg_p"])
            elif r["status"] == "kandidat" and str(r.get("sel") or "").startswith(("K1", "K2")):
                extra = max(1, int(r.get("up") or 1))
        if upgrade: boxes = [(60.0, "fast") if kw < 60 else (kw, t) for kw, t in boxes]
        boxes += [(60.0, "fast")] * extra
        cats = []
        for kw, t in boxes:
            e = eff(kw, t, thr)
            if e not in cats: cats.append(e)
        cats.sort(key=ORDER.index)
        out.append(S.Site(id=s["no"], name=s["nama"], side=s["sisi"], direction=s["arah"], chainage_km=s["km"], on_spine=True,
                          excluded=bool(s["kelayakan"].get("gate")), has_spklu=len(boxes) > 0, bpjt_only=False,
                          n_lokasi=1 if boxes else 0, n_charger=len(boxes), total_kw=float(sum(k for k, _ in boxes)),
                          categories=tuple(cats), qc_flags=(), chainage_source="geometry"))
    return out


nodes = D["sim"]["nodes"]
rng = random.Random(20261127)
cases = []
sites_cache = {}
combos = list(itertools.product([r["range"] for r in D["sim"]["ev"]], [80, 85, 90, 95], [0.70, 0.75, 0.80], [20, 25, 30, 35, 40, 45, 50]))
assert len(combos) == 252
fixed = [("JKT", "SBY"), ("SBY", "JKT"), ("JKT", "PBL"), ("PBL", "JKT"), ("CKP", "SMG"), ("SMG", "CKP"), ("SLO", "KTS"), ("KTS", "SLO"), ("PLM", "SLO"), ("NGW", "MJK"), ("BTG", "SLO"), ("SMG", "SLO")]
code = {n["kode"]: n["km"] for n in nodes}
for rng_km, soc, der, buf in combos:
    pairs = [(code[o], code[d]) for o, d in fixed]
    for _ in range(8):
        o, d = rng.sample(nodes, 2); pairs.append((o["km"], d["km"]))
    for (ok, dk) in pairs:
        p = rng.choice(["r140", "r035"]); thr = rng.choice([60, 50]); built = rng.random() < 0.5; haz = rng.random() < 0.5
        key = (p, thr, built)
        if key not in sites_cache: sites_cache[key] = build_sites(*key)
        res = S.simulate(sites_cache[key], ok, dk, S.Params(ev_range_km=rng_km, soc_start=soc, derating=der, buffer=buf), exclude_hazard=haz, seam=None)
        res.pop("params", None)
        cases.append({"t": "sim", "p": p, "thr": thr, "built": built, "haz": haz, "ok": ok, "dk": dk, "rng": rng_km, "soc": soc, "der": der, "buf": buf, "out": res})
    for direction in ("NAIK", "TURUN"):
        p = rng.choice(["r140", "r035"]); thr = rng.choice([60, 50]); built = rng.random() < 0.5; haz = rng.random() < 0.5
        key = (p, thr, built)
        if key not in sites_cache: sites_cache[key] = build_sites(*key)
        cases.append({"t": "gaps", "p": p, "thr": thr, "built": built, "haz": haz, "dir": direction, "rng": rng_km, "soc": soc, "der": der, "buf": buf,
                      "out": S.gaps(sites_cache[key], direction, rng_km, der, soc, buf, haz, seam=None)})
json.dump(cases, open(os.path.join(os.path.dirname(__file__), "golden_sim.json"), "w"), separators=(",", ":"))
from collections import Counter
print("kasus", len(cases), "verdict", Counter(c["out"]["verdict"] for c in cases if c["t"] == "sim"))
