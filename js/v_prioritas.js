VIEWS.prioritas = {
  filt: 'gap', q: '', sortK: null, sortD: 1,

  rows() {
    const p = App.st.p;
    let L = D.stations.filter(s => ['gap_harian', 'gap_puncak', 'tanpa_gap', 'kandidat'].includes(s.res[p].status));
    if (this.filt === 'gap') L = L.filter(s => ['gap_harian', 'gap_puncak'].includes(s.res[p].status));
    if (this.filt === 'kand') L = L.filter(s => s.res[p].status === 'kandidat');
    if (this.q) { const q = this.q.toLowerCase(); L = L.filter(s => (`ra ${s.no} ${s.nama} ${s.ruas}`).toLowerCase().includes(q)); }
    return L.map(s => { const r = s.res[p];
      return {s, no: s.no, nama: s.nama, km: s.km, arah: s.arah, status: r.status, sel: r.sel || '', kel: r.kel || '', skor: s.kelayakan ? s.kelayakan.skor : null,
        lam: r.lam, up: r.up, un: r.un, jenis: r.jenis || '', tin: App.tindakan(s), kwp: r.pv ? r.pv.kwp30 : null, kwp100: r.pv ? r.pv.kwp100 : null,
        m2: r.pv ? r.pv.m2_30 : null, kt: s.keyakinan ? s.keyakinan.tingkat : '', turun: r.turun, th: (() => { const J = App.proj(), q = J && J.byNo[s.no]; return q && q.muncul != null ? q.muncul + 1 : null; })()}; });
  },

  render(el, st) {
    const self = this, p = st.p, LP = LENS[st.lens].prio;
    if (self.lensApplied !== st.lens) { self.lensApplied = st.lens; self.filt = LP.filt; self.sortK = LP.sortK; self.sortD = LP.sortD; }
    const chipsOf = (list, f) => list.length ? `<div class="chips">${list.map(s => App.chip(s, f ? f(s) : '')).join('')}</div>` : '<span class="hint">tidak ada</span>';
    const g = (sel) => App.gaps().filter(s => (App.res(s).sel || '').startsWith(sel));
    const un = s => ' ' + App.res(s).up + ' u';
    const tg = App.modeled().filter(s => App.res(s).status === 'tanpa_gap');
    const cadang = tg.filter(s => App.res(s).kel === 'Tinggi'), tidak = tg.filter(s => App.res(s).kel === 'Rendah');
    const k = (pre) => App.cands().filter(s => (App.res(s).sel || '').startsWith(pre));
    const unK = s => ' ' + App.res(s).up + ' u';

    const secL1 = `
      <h3>Lapisan 1: stasiun existing</h3>
      <div class="mx">
        <div class="hd"></div><div class="hd">Kelayakan Rendah</div><div class="hd">Kelayakan Tinggi</div>
        <div class="hd">Gap harian<br><span class="hint">unit tetap</span></div>
        <div class="cell p2"><h4>P2 Tetap + PV / upgrade jaringan</h4>${chipsOf(g('P2'), un)}</div>
        <div class="cell p1"><h4>P1 Tetap</h4>${chipsOf(g('P1'), un)}</div>
        <div class="hd">Gap puncak saja<br><span class="hint">unit portabel musiman</span></div>
        <div class="cell p4"><h4>P4 Portabel</h4>${chipsOf(g('P4'), un)}</div>
        <div class="cell p3"><h4>P3 Portabel</h4>${chipsOf(g('P3'), un)}</div>
        <div class="hd">Tanpa gap</div>
        <div class="cell"><h4>Tidak diprioritaskan (${tidak.length})</h4><details><summary class="hint">tampilkan</summary>${chipsOf(tidak)}</details></div>
        <div class="cell"><h4>Cadangan ekspansi (${cadang.length})</h4><details><summary class="hint">tampilkan</summary>${chipsOf(cadang)}</details></div>
      </div>
      <p class="hint">${App.modeled().length} stasiun dimodelkan. Empat stasiun λ = 0 dan enam di luar koridor simulasi tidak masuk matriks. RA 18, 37, 71, 72 dikecualikan gate bencana.</p>

`;
    const secL2 = `
      <h3>Lapisan 2: kandidat baru (hipotetis, c = 0)</h3>
      <div class="mx">
        <div class="hd"></div><div class="hd">Kelayakan Rendah</div><div class="hd">Kelayakan Tinggi</div>
        <div class="hd">Ada demand hipotetis</div>
        <div class="cell k2"><h4>K2 Pertimbangkan</h4>${chipsOf(k('K2'), unK)}</div>
        <div class="cell k1"><h4>K1 Prioritas bangun</h4>${chipsOf(k('K1'), unK)}</div>
        <div class="hd">Tanpa demand</div>
        <div class="cell"><h4>K4 Tidak diprioritaskan</h4>${chipsOf(k('K4'))}</div><div class="cell"></div>
      </div>
      <div class="note">Lapisan 2 tidak boleh dijumlahkan dengan Lapisan 1. Unit pada kandidat bersifat mekanis (c = 0) dan berasal dari simulasi dengan satu kandidat ditambahkan.</div>

`;
    el.innerHTML = `
      <h2>Prioritas</h2>
      <p class="hint">Matriks kelayakan (skor MCDA di atas atau di bawah median 0,5907) × urgensi (gap pada hari normal, gap hanya saat puncak, tanpa gap). ${PANGSA_LABEL[p]}. Angka di chip = unit tambahan saat puncak.</p>
${LP.urut === 'L2' ? secL2 + secL1 : secL1 + secL2}
      <h3>Daftar dan tindakan</h3>
      <div class="row noprint" style="margin-bottom:8px">
        <div class="seg" id="fseg">${[['gap', 'Gap kapasitas'], ['kand', 'Kandidat'], ['all', 'Semua dimodelkan']].map(([v, l]) => `<button data-f="${v}" aria-pressed="${v === self.filt}">${l}</button>`).join('')}</div>
        <input type="search" id="q" placeholder="Cari RA, nama, ruas" value="${esc(self.q)}">
        <button class="btn sec" id="exp">Ekspor CSV</button>
      </div>
      <p class="hint" id="hiNote"></p>
      <div class="card" style="overflow:auto;padding:0"><table id="tb"></table></div>`;
    $('#fseg').querySelectorAll('button').forEach(b => b.onclick = () => { self.filt = b.dataset.f; self.render(el, st); });
    $('#q').oninput = e => { self.q = e.target.value; self.table(); };
    $('#exp').onclick = () => {
      const R = self.rows();
      App.csv('prioritas_' + p + '.csv', ['RA', 'Nama', 'Arah', 'KM', 'Status', 'Sel', 'Kelayakan', 'Skor MCDA', 'Lambda puncak/hari', 'Unit puncak', 'Unit normal', 'Jenis gap', 'Keyakinan', 'Tahap (proyeksi)', 'Tindakan', 'kWp f30', 'kWp f100', 'm2 f30'],
        R.map(r => [r.no, r.nama, r.arah, r.km, STATUS[r.status].label, r.sel, r.kel, r.skor, r.lam, r.up, r.un, r.jenis, r.kt, r.th, r.tin, r.kwp, r.kwp100, r.m2]));
    };
    self.table();
  },

  table() {
    const self = this, lens = App.st.lens;
    let R = self.rows();
    if (self.sortK) R.sort((a, b) => { const x = a[self.sortK], y = b[self.sortK]; return ((x == null) - (y == null)) || (x > y ? 1 : x < y ? -1 : 0) * self.sortD; });
    else R.sort((a, b) => (b.up || 0) - (a.up || 0) || a.no - b.no);
    const cols = [['no', 'RA', 'n'], ['nama', 'Rest area'], ['arah', 'Arah'], ['sel', 'Sel'], ['skor', 'Skor', 'n'], ['lam', 'λ puncak', 'n'], ['up', 'Unit puncak', 'n'], ['un', 'Unit normal', 'n'], ['jenis', 'Jenis gap'], ['kt', 'Keyakinan'], ['th', 'Tahap', 'n'], ['tin', 'Tindakan'], ['kwp', 'PV kWp (f30)', 'n'], ['m2', 'Luas m²', 'n']];
    const hi = LENS[lens].prio.hi;
    $('#hiNote').innerHTML = `Kolom bersorot dan urutan awal disesuaikan untuk sudut pandang <b>${esc(LENS[lens].nama)}</b>: ${cols.filter(c => hi.includes(c[0])).map(c => c[1]).join(', ')}. Klik judul kolom untuk mengubah urutan.`;
    $('#tb').innerHTML = `<thead><tr>${cols.map(([k, l, c]) => `<th class="s ${c || ''} ${hi.includes(k) ? 'hi' : ''}" data-k="${k}">${l}${self.sortK === k ? (self.sortD > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>${R.map(r => `<tr class="click" data-no="${r.no}">${cols.map(([k, , c]) => {
      let v = r[k];
      if (k === 'no') v = 'RA ' + v; else if (k === 'skor') v = nf(v, 3); else if (k === 'lam') v = nf(v, 1); else if (['up', 'un', 'kwp', 'm2'].includes(k)) v = nf(v);
      else if (k === 'kt') v = r.s.keyakinan ? App.keyTag(r.s) : '–'; else if (k === 'jenis' || k === 'sel') v = esc(v || '–'); else v = esc(v == null ? '–' : v);
      return `<td class="${c || ''} ${hi.includes(k) ? 'hi' : ''}">${v}</td>`; }).join('')}</tr>`).join('') || '<tr><td colspan="14" class="hint">Tidak ada baris.</td></tr>'}</tbody>`;
    $('#tb').querySelectorAll('th.s').forEach(th => th.onclick = () => { const k = th.dataset.k; if (self.sortK === k) self.sortD *= -1; else { self.sortK = k; self.sortD = 1; } self.table(); });
    $('#tb').querySelectorAll('tr.click').forEach(tr => tr.onclick = () => App.go('lokasi', tr.dataset.no));
  }
};
