const TAHAP_COL = ['#7f0000', '#c62828', '#ef6c00', '#f9a825', '#c0ca33'];
VIEWS.peta = {
  map: null, mode: 'status', arah: 'semua', showCand: true, showGap: true, sel: null,

  color(s, mode, p) {
    const r = s.res[p], x = STATUS[r.status];
    if (mode === 'status') return x.color;
    if (mode === 'kelayakan') {
      if (!s.kelayakan || s.kelayakan.gate) return '#9aa3ad';
      const t = Math.max(0, Math.min(1, (s.kelayakan.skor - 0.4) / 0.42)); // 0,40 sampai 0,82
      const a = [253, 224, 221], b = [73, 0, 106];
      return `rgb(${a.map((v, i) => Math.round(v + t * (b[i] - v))).join(',')})`;
    }
    if (mode === 'tahap') {
      const J = App.proj(), q = J && J.byNo[s.no];
      if (r.status === 'kandidat') return STATUS.kandidat.color;
      if (!q) return '#9aa3ad';
      return q.muncul == null ? '#2e7d5b' : TAHAP_COL[q.muncul];
    }
    if (mode === 'demand') {
      if (r.lam == null) return '#9aa3ad';
      const t = Math.max(0, Math.min(1, r.lam / 80));
      const a = [255, 245, 204], b = [150, 20, 20];
      return `rgb(${a.map((v, i) => Math.round(v + t * (b[i] - v))).join(',')})`;
    }
    return s.supply.box ? '#0b6e8a' : '#9aa3ad';
  },
  radius(s, mode) {
    if (mode === 'supply') return 4 + Math.min(10, Math.sqrt(s.supply.kw_box || 0) / 3.2);
    return s.on_spine ? 6.5 : 4;
  },
  fc(p) {
    const m = this.mode;
    return {type: 'FeatureCollection', features: D.stations.map(s => ({type: 'Feature',
      geometry: {type: 'Point', coordinates: [s.lon, s.lat]},
      properties: {no: s.no, color: this.color(s, m, p), r: this.radius(s, m), cand: s.res[p].status === 'kandidat' ? 1 : 0,
        arah: s.arah, show: (this.arah === 'semua' || this.arah === s.arah) ? 1 : 0}}))};
  },
  legend() {
    const m = this.mode;
    if (m === 'status') return Object.entries(STATUS).map(([k, x]) => `<div class="lg"><span class="dot" style="background:${x.color}"></span>${x.label}</div>`).join('');
    if (m === 'kelayakan') return '<div class="lg"><span class="dot" style="background:rgb(253,224,221)"></span>skor rendah (≈0,40)</div><div class="lg"><span class="dot" style="background:rgb(73,0,106)"></span>skor tinggi (≈0,82)</div><div class="lg"><span class="dot" style="background:#9aa3ad"></span>dikecualikan gate bencana / tanpa skor</div><p class="hint">Median kelayakan 0,5907. Tinggi bila di atas median.</p>';
    if (m === 'tahap') return ['Tahap 1 (bergap sejak 0,35%)', 'Tahap 2 (1,4%)', 'Tahap 3 (3%, ±2028)', 'Tahap 4 (5%, ±2030)', 'Tahap 5 (8%, target 2030)'].map((l, i) => `<div class="lg"><span class="dot" style="background:${TAHAP_COL[i]}"></span>${l}</div>`).join('') +
      '<div class="lg"><span class="dot" style="background:#2e7d5b"></span>tidak bergap sampai 8%</div><div class="lg"><span class="dot" style="background:#1f6fb2"></span>kandidat Lapisan 2</div><div class="lg"><span class="dot" style="background:#9aa3ad"></span>tidak dimodelkan</div><p class="hint">Tahap = pangsa EV terendah tempat gap pertama kali muncul (λ tengah, setelan dasar). Rincian di Skenario, tab Proyeksi 2030.</p>';
    if (m === 'demand') return '<div class="lg"><span class="dot" style="background:rgb(255,245,204)"></span>λ puncak rendah</div><div class="lg"><span class="dot" style="background:rgb(150,20,20)"></span>λ puncak ≥ 80 EV per hari</div><div class="lg"><span class="dot" style="background:#9aa3ad"></span>tidak dimodelkan</div><p class="hint">λ puncak = laju kedatangan EV per hari pada hari puncak, pangsa terpilih. Bukan bukti kebutuhan sendirian.</p>';
    return '<div class="lg"><span class="dot" style="background:#0b6e8a"></span>ada SPKLU (ukuran = total kW box)</div><div class="lg"><span class="dot" style="background:#9aa3ad"></span>tanpa SPKLU</div>';
  },

  render(el, st) {
    const self = this;
    if (self.lensApplied !== st.lens) { self.lensApplied = st.lens; self.mode = LENS[st.lens].peta; if (st.lens === 'investor') self.showCand = true; }
    el.innerHTML = `<div class="mapwrap">
      <aside class="l">
        <h3 style="margin-top:0">Warna titik</h3>
        ${[['status', 'Status gap kapasitas'], ['tahap', 'Tahap pembangunan sampai 2030'], ['kelayakan', 'Kelayakan (skor MCDA)'], ['demand', 'Demand λ puncak'], ['supply', 'Supply existing (kW)']].map(([v, l]) =>
          `<label class="chk"><input type="radio" name="mode" value="${v}" ${v === self.mode ? 'checked' : ''}> ${l}</label>`).join('')}
        <h3>Layer</h3>
        <label class="chk"><input type="checkbox" id="cCand" ${self.showCand ? 'checked' : ''}> Cincin kandidat Lapisan 2</label>
        <label class="chk"><input type="checkbox" id="cGap" ${self.showGap ? 'checked' : ''}> Celah jangkauan (≥ 50 km)</label>
        <h3>Arah</h3>
        <select id="sArah"><option value="semua">Naik dan turun</option><option value="NAIK">Naik (sisi A)</option><option value="TURUN">Turun (sisi B)</option></select>
        <h3>Legenda</h3><div id="lgd"></div>
        <p class="hint">Garis pantai Jawa tersimpan offline. Detail peta dasar Esri tampil bila ada internet.</p>
      </aside>
      <div id="map"></div>
      <aside class="r" id="side"></aside></div>`;
    $('#sArah').value = self.arah;
    self.initMap(st);
    el.querySelectorAll('input[name=mode]').forEach(i => i.onchange = () => { self.mode = i.value; self.refresh(); });
    $('#cCand').onchange = e => { self.showCand = e.target.checked; self.refresh(); };
    $('#cGap').onchange = e => { self.showGap = e.target.checked; self.refresh(); };
    $('#sArah').onchange = e => { self.arah = e.target.value; self.refresh(); };
    self.side();
  },

  initMap(st) {
    const self = this;
    const m = self.map = new maplibregl.Map({container: 'map', center: [110.6, -7.1], zoom: 6.4, attributionControl: true,
      style: {version: 8, sources: {osm: {type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 16, attribution: 'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors'}},
        layers: [{id: 'bg', type: 'background', paint: {'background-color': '#dfe9f1'}}, {id: 'osm', type: 'raster', source: 'osm', paint: {'raster-opacity': 0.8}}]}});
    m.fitBounds([[106.0, -8.15], [113.5, -5.95]], {padding: 30, duration: 0});
    m.addControl(new maplibregl.NavigationControl({showCompass: false}));
    m.on('load', () => {
      if (window.LAND) { m.addSource('land', {type: 'geojson', data: window.LAND}); m.addLayer({id: 'land', type: 'fill', source: 'land', paint: {'fill-color': '#f6f6f3', 'fill-outline-color': '#b9c3cc'}}, 'osm'); }
      m.addSource('cor', {type: 'geojson', data: {type: 'Feature', geometry: {type: 'LineString', coordinates: D.corridor.coords}}});
      m.addLayer({id: 'cor', type: 'line', source: 'cor', paint: {'line-color': '#5d6877', 'line-width': 3, 'line-opacity': 0.7}});
      m.addSource('gaps', {type: 'geojson', data: self.gapFc()});
      m.addLayer({id: 'gaps', type: 'line', source: 'gaps', paint: {'line-width': 6, 'line-opacity': 0.55, 'line-offset': ['case', ['==', ['get', 'arah'], 'NAIK'], -4, 4],
        'line-color': '#d9480f', 'line-dasharray': [1.5, 1]}});
      m.addSource('st', {type: 'geojson', data: self.fc(App.st.p)});
      m.addLayer({id: 'cand', type: 'circle', source: 'st', filter: ['==', ['get', 'cand'], 1], paint: {'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 3, 'circle-stroke-color': '#1f6fb2'}});
      m.addLayer({id: 'st', type: 'circle', source: 'st', paint: {'circle-radius': ['get', 'r'], 'circle-color': ['get', 'color'], 'circle-stroke-width': 1.5, 'circle-stroke-color': '#fff',
        'circle-opacity': ['case', ['==', ['get', 'show'], 1], 1, 0.12], 'circle-stroke-opacity': ['case', ['==', ['get', 'show'], 1], 1, 0.12]}});
      m.on('click', 'st', e => { self.sel = e.features[0].properties.no; self.side(); self.popup(e.lngLat); });
      m.on('mouseenter', 'st', () => m.getCanvas().style.cursor = 'pointer');
      m.on('mouseleave', 'st', () => m.getCanvas().style.cursor = '');
      self.ready = true; self.refresh();
    });
  },
  gapFc() {
    return {type: 'FeatureCollection', features: this.showGap ? D.gaps_range.map(g => ({type: 'Feature', properties: {arah: g.arah, jarak: g.jarak},
      geometry: {type: 'LineString', coordinates: App.subline(g.dari_km, g.ke_km)}})) : []};
  },
  refresh() {
    const m = this.map; $('#lgd').innerHTML = this.legend();
    if (!this.ready) return;
    m.getSource('st').setData(this.fc(App.st.p));
    m.getSource('gaps').setData(this.gapFc());
    m.setLayoutProperty('cand', 'visibility', this.showCand ? 'visible' : 'none');
    this.side();
  },
  popup(ll) {
    const s = byNo[this.sel], r = App.res(s);
    new maplibregl.Popup({offset: 10}).setLngLat(ll).setHTML(`<b>RA ${s.no}</b> ${esc(s.nama)}<br>${s.km != null ? 'KM ' + nf(s.km, 1) + ' · ' : ''}arah ${s.arah}<br>${STATUS[r.status].label}`).addTo(this.map);
  },
  side() {
    const el = $('#side'); if (!el) return;
    const p = App.st.p, sm = D.summary[p];
    let h = `<h3 style="margin-top:0">Ringkas, ${PANGSA_LABEL[p]}</h3>
      <div class="grid g2"><div class="kpi"><b>${sm.gap}</b><span>stasiun bergap</span></div><div class="kpi"><b>${sm.unit}</b><span>unit tambahan</span></div></div>`;
    h += `<h3>Celah jangkauan</h3>` + (D.gaps_range.map(g => `<p class="hint"><b>${g.arah === 'NAIK' ? 'Naik' : 'Turun'}</b> KM ${nf(g.dari_km)}–${nf(g.ke_km)}: ${nf(g.jarak, 1)} km</p>`).join(''));
    if (this.sel) {
      const s = byNo[this.sel], r = App.res(s);
      h += `<h3>RA ${s.no}</h3><p><b>${esc(s.nama)}</b></p><p class="hint">${s.km != null ? 'KM ' + nf(s.km, 1) + ' · ' : ''}arah ${s.arah} · ${esc(s.ruas)}</p>
        <p>${App.statusTag(r.status)} ${App.keyTag(s)}</p>
        <dl class="kv"><dt>Box existing</dt><dd>${s.supply.box} (${nf(s.supply.kw_box)} kW)</dd>
        ${r.lam != null ? `<dt>λ puncak</dt><dd>${nf(r.lam, 1)} EV per hari</dd>` : ''}
        ${r.up != null && r.status !== 'lambda0' ? `<dt>Unit tambahan</dt><dd>${r.up} puncak, ${r.un} normal</dd>` : ''}
        ${r.jenis ? `<dt>Jenis gap</dt><dd>${r.jenis}</dd>` : ''}
        ${r.sel ? `<dt>Sel</dt><dd>${esc(r.sel)}</dd>` : ''}
        ${s.kelayakan ? `<dt>Skor MCDA</dt><dd>${nf(s.kelayakan.skor, 3)}</dd>` : ''}</dl>
        <p style="margin-top:10px"><a class="btn" href="${App.href('lokasi', s.no)}">Buka lembar lokasi</a></p>`;
    } else h += '<p class="hint" style="margin-top:14px">Klik sebuah titik untuk melihat ringkasan dan membuka lembar lokasi.</p>';
    el.innerHTML = h;
  },
  destroy() { if (this.map) { this.map.remove(); this.map = null; } this.ready = false; }
};
