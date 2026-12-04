/* Inti aplikasi: state, helper, router. Skrip klasik (tanpa ES module) supaya file:// jalan. */
const D = window.DATAPACK;
const VIEWS = {};
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const nf = (n, d = 0) => n == null ? '–' : Number(n).toLocaleString('id-ID', {minimumFractionDigits: d, maximumFractionDigits: d});
const pct = p => nf(p * 100, p * 100 % 1 ? (p * 1000 % 1 ? 2 : 1) : 0) + '%';
const byNo = {}; D.stations.forEach(s => byNo[s.no] = s);
const PANGSA_LABEL = {r140: 'pangsa 1,4%', r035: 'pangsa 0,35%'};

const STATUS = {
  gap_harian: {label: 'Gap harian (unit tetap)', color: '#b3261e', ico: '▲'},
  gap_puncak: {label: 'Gap puncak saja (unit portabel musiman)', color: '#c76a00', ico: '▲'},
  tanpa_gap: {label: 'Tanpa gap', color: '#2e7d5b', ico: '●'},
  lambda0: {label: 'λ = 0 (awal arah perjalanan)', color: '#6b7a90', ico: '○'},
  luar_matriks: {label: 'Di luar koridor simulasi', color: '#9aa3ad', ico: '○'},
  kandidat: {label: 'Kandidat baru (Lapisan 2, hipotetis)', color: '#1f6fb2', ico: '◆'},
  dikecualikan: {label: 'Dikecualikan gate bencana', color: '#444444', ico: '✖'}
};

const LENS = {
  kebijakan: {nama: 'Pemangku kebijakan', fokus: 'skala masalah, ketahanan rekomendasi, dan tahapan pembangunan sampai 2030',
    prio: {filt: 'gap', sortK: 'th', sortD: 1, hi: ['up', 'un', 'kt', 'th'], urut: 'L1'}, peta: 'tahap',
    lokasi: ['Demand dan antrean', 'Kelayakan lokasi', 'Sizing Solar PV', 'Supply existing'],
    ubah: {ringkasan: 'kartu temuan untuk kebijakan tampil paling atas', peta: 'warna titik default = tahap pembangunan', prioritas: 'daftar stasiun bergap diurutkan menurut tahap, kolom unit, keyakinan, dan tahap disorot', lokasi: 'tahap dan keyakinan di baris atas, kartu antrean dan tahapan didahulukan'}},
  investor: {nama: 'Investor swasta', fokus: 'lokasi layak, kandidat baru, dan ukuran fisik PV',
    prio: {filt: 'all', sortK: 'skor', sortD: -1, hi: ['skor', 'sel', 'kwp', 'm2'], urut: 'L2'}, peta: 'kelayakan',
    lokasi: ['Kelayakan lokasi', 'Sizing Solar PV', 'Demand dan antrean', 'Supply existing'],
    ubah: {ringkasan: 'kartu temuan untuk investor tampil paling atas', peta: 'warna titik default = skor kelayakan, cincin kandidat aktif', prioritas: 'matriks kandidat baru didahulukan, daftar semua stasiun diurutkan menurut skor kelayakan, kolom skor, sel, dan PV disorot', lokasi: 'kelayakan dan PV di baris atas, kartu kelayakan dan PV didahulukan'}},
  operator: {nama: 'PLN dan pengelola tol', fokus: 'jenis gap, upgrade box, serta unit tetap atau portabel',
    prio: {filt: 'gap', sortK: 'jenis', sortD: 1, hi: ['jenis', 'tin', 'up', 'un'], urut: 'L1'}, peta: 'supply',
    lokasi: ['Supply existing', 'Demand dan antrean', 'Sizing Solar PV', 'Kelayakan lokasi'],
    ubah: {ringkasan: 'kartu temuan untuk operator tampil paling atas', peta: 'warna titik default = supply existing (kW)', prioritas: 'daftar stasiun bergap diurutkan menurut jenis gap (upgrade box lebih dulu), kolom jenis gap, tindakan, dan unit disorot', lokasi: 'jenis gap dan tindakan di baris atas, kartu supply dan antrean didahulukan'}}
};
const SEL_SHORT = s => (s || '').split(' ')[0];

const App = {
  st: {p: 'r140', lens: 'kebijakan', view: 'ringkasan', arg: null},
  res(s) { return s.res[this.st.p]; },

  parse() {
    const [path, q] = (location.hash.replace(/^#\/?/, '') || 'ringkasan').split('?');
    const [v, arg] = path.split('/');
    const qs = new URLSearchParams(q || '');
    if (qs.get('p') && PANGSA_LABEL[qs.get('p')]) this.st.p = qs.get('p');
    if (qs.get('l') && ['kebijakan', 'investor', 'operator'].includes(qs.get('l'))) this.st.lens = qs.get('l');
    this.st.view = VIEWS[v] ? v : 'ringkasan';
    this.st.arg = arg || null;
  },
  href(view, arg, extra) {
    const q = new URLSearchParams({p: this.st.p, l: this.st.lens, ...(extra || {})});
    return '#/' + view + (arg ? '/' + arg : '') + '?' + q;
  },
  go(view, arg, extra) { location.hash = this.href(view, arg, extra); },
  sync() {
    const h = location.hash.replace(/^#\/?/, '').split('?')[0] || 'ringkasan';
    history.replaceState(null, '', '#/' + h + '?' + new URLSearchParams({p: this.st.p, l: this.st.lens}));
  },

  start() {
    $('#bDate').textContent = D.meta.data_spklu;
    $('#selLens').onchange = e => { this.st.lens = e.target.value; this.sync(); this.render(); };
    document.querySelectorAll('#segPangsa button').forEach(b => b.onclick = () => { this.st.p = b.dataset.p; this.sync(); this.render(); });
    window.addEventListener('hashchange', () => { this.parse(); this.render(); });
    $('#btnDemo').onclick = () => this.demo.on ? this.demo.stop() : this.demo.start();
    document.addEventListener('keydown', e => this.demo.key(e));
    if (/[?&]demo=1/.test(location.hash)) this.demo.on = true;
    this.parse(); this.render(); this.demo.bar();
  },

  render() {
    document.querySelectorAll('#segPangsa button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === this.st.p));
    $('#selLens').value = this.st.lens;
    document.querySelectorAll('#nav a').forEach(a => {
      a.classList.toggle('on', a.dataset.v === this.st.view);
      a.href = this.href(a.dataset.v, a.dataset.v === 'lokasi' ? this.st.arg : null);
    });
    $('#lnkProj').href = this.href('skenario', 'proyeksi');
    const L = LENS[this.st.lens], ub = L.ubah[this.st.view];
    $('#lensbar').innerHTML = `<b>Sudut pandang ${esc(L.nama)}</b> · fokus: ${esc(L.fokus)}. ${ub ? 'Di halaman ini: ' + esc(ub) + '.' : 'Halaman ini sama untuk semua sudut pandang.'}`;
    const el = $('#view');
    if (this.cur && VIEWS[this.cur].destroy) VIEWS[this.cur].destroy();
    this.cur = this.st.view;
    el.className = this.cur === 'peta' ? 'full' : '';
    el.innerHTML = '';
    VIEWS[this.cur].render(el, this.st);
  },


  /* ---------- proyeksi pangsa EV (Lapisan 1 dihitung langsung oleh Queue, lolos paritas CSV proyeksi2030) ---------- */
  proj() {
    if (this._proj) return this._proj;
    const P = window.PROYEKSI; if (!P || !window.Queue) return null;
    const o = {phN: 0.08, phP: 0.06, upgradeKw: 60, target_h: 0.5}, byNo = {};
    const tot = P.shares.map(() => ({gap: 0, unit: 0, perm: 0, port: 0}));
    Object.keys(D.queue.stasiun).map(Number).forEach(no => {
      const up = [], un = [];
      P.shares.forEach((sh, i) => { const r = Queue.evaluate(D.queue, no, 'tengah', sh, 'DC_60kW_portabel', o); up.push(r.n_tambah_puncak); un.push(r.n_tambah_normal);
        if (r.n_tambah_puncak > 0) { const t = tot[i]; t.gap++; t.unit += r.n_tambah_puncak; if (r.n_tambah_normal > 0) t.perm++; else t.port++; } });
      const m = up.findIndex(v => v > 0);
      byNo[no] = {up, un, muncul: m < 0 ? null : m};
    });
    return (this._proj = {P, byNo, tot});
  },
  tahapLabel(m) { return m == null ? 'Tidak bergap sampai 8%' : 'Tahap ' + (m + 1); },

  /* ---------- helper domain ---------- */
  modeled(p) { return D.stations.filter(s => ['gap_harian', 'gap_puncak', 'tanpa_gap'].includes(s.res[p || this.st.p].status)); },
  gaps(p) { return D.stations.filter(s => ['gap_harian', 'gap_puncak'].includes(s.res[p || this.st.p].status)); },
  cands(p) { return D.stations.filter(s => s.res[p || this.st.p].status === 'kandidat'); },
  chip(s, extra) { return `<a class="chip" href="${this.href('lokasi', s.no)}" title="${esc(s.nama)}">RA ${s.no}${extra ? '<b>' + extra + '</b>' : ''}</a>`; },
  statusTag(stt) { const x = STATUS[stt]; return `<span class="tag"><span class="dot" style="background:${x.color}"></span>${x.label}</span>`; },
  keyTag(s) { if (!s.keyakinan) return ''; const t = s.keyakinan.tingkat; return `<span class="tag t-${t.split(' ')[0]}" title="Gap muncul pada ${s.keyakinan.n_dari_6} dari 6 kombinasi λ × pangsa">${t}</span>`; },
  tindakan(s, p) {
    const r = s.res[p || this.st.p];
    if (r.status === 'kandidat') {
      if (!r.demand) return 'Tidak diprioritaskan (tanpa demand hipotetis)';
      return `Bangun (hipotetis): ${r.up} unit DC 60 kW saat puncak` + (r.turun > 0 ? `; jarak maksimum tanpa SPKLU turun ${nf(r.turun, 1)} km` : '');
    }
    if (!['gap_harian', 'gap_puncak'].includes(r.status)) return '–';
    const tipe = r.status === 'gap_harian' ? 'unit tetap' : 'unit portabel musiman';
    if (r.jenis === 'Kualitas charger') return `Upgrade ${r.n_lambat} box (<60 kW) ke DC 60 kW. Gap hilang tanpa unit baru`;
    if (r.jenis === 'Volume') return `Tambah ${r.up} unit DC 60 kW (${tipe})`;
    return `Upgrade box lalu tambah ${r.upg_p} unit (tanpa upgrade ${r.up}), ${tipe}`;
  },
  csv(name, header, rows) {
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const blob = new Blob(['﻿' + [header, ...rows].map(r => r.map(q).join(',')).join('\n')], {type: 'text/csv;charset=utf-8'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  },
  interp(km) {
    const c = D.corridor.coords, k = D.corridor.km;
    if (km <= k[0]) return c[0]; if (km >= k[k.length - 1]) return c[c.length - 1];
    let lo = 0, hi = k.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (k[m] <= km) lo = m; else hi = m; }
    const t = (km - k[lo]) / (k[hi] - k[lo]);
    return [c[lo][0] + t * (c[hi][0] - c[lo][0]), c[lo][1] + t * (c[hi][1] - c[lo][1])];
  },
  subline(k1, k2) {
    const lo = Math.min(k1, k2), hi = Math.max(k1, k2), c = D.corridor.coords, k = D.corridor.km;
    const pts = [this.interp(lo)]; k.forEach((x, i) => { if (x > lo && x < hi) pts.push(c[i]); }); pts.push(this.interp(hi)); return pts;
  }
};

/* ---------- Mode demo: alur presentasi 5 langkah (2026-12-04) ---------- */
const DEMO = [
  {ttl: 'Di mana masalahnya', view: 'peta', lens: 'kebijakan',
    msg: 'Titik merah: antrean melebihi 30 menit. Garis oranye: segmen tanpa SPKLU, terpanjang 98,8 km (KM 637–736 arah Jakarta).',
    pre: () => { const V = VIEWS.peta; V.lensApplied = 'kebijakan'; V.mode = 'status'; V.showGap = true; V.showCand = true; V.arah = 'semua'; V.sel = null; }},
  {ttl: 'Model pada satu stasiun', view: 'lokasi', arg: '48', lens: 'operator',
    msg: 'RA 48: supply 2 box → λ 76,3 EV/hari → Wq > 120 menit → tambah 6 unit DC 60 kW → Wq 12,8 menit (≤ 30). Inilah min Σnᵢ dengan Wq ≤ 30 menit.'},
  {ttl: 'Kelayakan saja tidak cukup', view: 'prioritas', lens: 'kebijakan',
    msg: 'Stasiun P1 (gap harian, kelayakan Tinggi) berperingkat AHP 18–30, bukan sepuluh besar. Kapasitas yang menentukan prioritas. Lapisan 2: RA 57 dan 59 menutup celah 98,8 km.'},
  {ttl: 'Seberapa yakin', view: 'skenario', arg: 'whatif', lens: 'kebijakan',
    msg: 'Geser pangsa EV (0,35% → 8%) dan porsi jam puncak. Jumlah unit berubah, tetapi RA 48, 43, dan 39 selalu bergap.',
    pre: () => { VIEWS.skenario.W = null; }},
  {ttl: 'Jawaban penelitian', view: 'ringkasan', lens: 'kebijakan',
    msg: 'Berapa: 33 unit, cukup 22 bila charger lambat di-upgrade. Di mana: RA 48, 43, 39 serta kandidat RA 57, 59, 56. Seberapa yakin: lokasi prioritas stabil pada uji sensitivitas.'}
];
App.demo = {
  on: false, i: 0,
  start() { this.on = true; this.go(0); },
  stop() { this.on = false; document.body.classList.remove('demo'); this.bar(); },
  go(i) {
    if (i < 0 || i >= DEMO.length) return;
    this.i = i; const d = DEMO[i];
    document.body.classList.add('demo');
    App.st.lens = d.lens; App.st.p = 'r140';
    if (d.pre) d.pre();
    const h = App.href(d.view, d.arg || null);
    if (location.hash === h) App.render(); else location.hash = h;
    this.bar(); window.scrollTo(0, 0);
  },
  bar() {
    const el = $('#demobar'), b = $('#btnDemo');
    b.setAttribute('aria-pressed', this.on); b.textContent = this.on ? '■ Keluar demo' : '▶ Mode demo';
    if (!this.on) { el.hidden = true; el.innerHTML = ''; return; }
    const d = DEMO[this.i];
    el.hidden = false;
    el.innerHTML = `<span class="step">Langkah ${this.i + 1}/${DEMO.length}</span><span class="dots">${DEMO.map((_, k) => `<i class="${k === this.i ? 'on' : ''}"></i>`).join('')}</span>
      <span class="ttl">${esc(d.ttl)}</span><span class="msg">${esc(d.msg)}</span>
      <button type="button" id="dmPrev" ${this.i === 0 ? 'disabled' : ''}>◀ Sebelumnya</button>
      <button type="button" id="dmNext" ${this.i === DEMO.length - 1 ? 'disabled' : ''}>Berikutnya ▶</button>
      <button type="button" id="dmExit" title="Esc">✕</button>`;
    $('#dmPrev').onclick = () => this.go(this.i - 1);
    $('#dmNext').onclick = () => this.go(this.i + 1);
    $('#dmExit').onclick = () => this.stop();
  },
  key(e) {
    if (!this.on) return;
    const t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { if (e.key === 'Escape') t.blur(); return; }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); this.go(this.i + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); this.go(this.i - 1); }
    else if (e.key === 'Escape') this.stop();
  }
};
