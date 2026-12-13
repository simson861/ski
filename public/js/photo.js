'use strict';
// Fotomodus: Oberfläche ausblenden, Kamera bis auf Augenhöhe, Tageszeit und Filter wählen, Bild speichern

const PHOTO_FILTERS = [
  ['', 'Natur'],
  ['saturate(1.25) contrast(1.08)', 'Lebendig'],
  ['sepia(0.3) saturate(1.25) contrast(1.05) brightness(1.03)', 'Warm'],
  ['grayscale(1) contrast(1.15)', 'Schwarz-Weiß'],
  ['sepia(0.6) contrast(0.95) brightness(1.05) saturate(0.8)', 'Nostalgie'],
];

const Photo = {
  active: false, filter: 0, bar: null,
  open() {
    if (!Game.G || this.active) return;
    Track.ev('funktion', { name: 'foto' });
    UI.cancelTool(); UI.closeSheet();
    this.active = true; S3.photo = true; S3.photoT = null;
    this.camSave = { ...S3.cam, follow: null };
    document.body.classList.add('photo');
    const bar = el('div', '', '');
    bar.id = 'photobar';
    bar.innerHTML = '<label class="ph-time">' + ICON('date') + '<span>Live</span><input type="range" min="420" max="1320" step="5"></label>' +
      '<button class="btn ph-filter">' + PHOTO_FILTERS[this.filter][1] + '</button>' +
      '<button class="btn primary ph-shot">' + ICON('camera') + 'Foto</button><button class="btn ph-close" aria-label="Schließen">' + ICON('close') + '</button>' +
      '<div class="ph-tip">Ziehen verschiebt, zwei Finger drehen und kippen – ganz flach geht es bis auf Augenhöhe. Tippe einen Gast an, um ihm zu folgen.</div>';
    document.body.appendChild(bar);
    this.bar = bar;
    const r = bar.querySelector('input'), lab = bar.querySelector('.ph-time span');
    r.value = Math.round(Game.G.time);
    r.oninput = () => { S3.photoT = +r.value; lab.textContent = fmtTime(S3.photoT); };
    bar.querySelector('.ph-filter').onclick = (e) => { this.filter = (this.filter + 1) % PHOTO_FILTERS.length; e.currentTarget.textContent = PHOTO_FILTERS[this.filter][1]; S3.canvas.style.filter = PHOTO_FILTERS[this.filter][0]; };
    bar.querySelector('.ph-shot').onclick = () => this.shot();
    bar.querySelector('.ph-close').onclick = () => this.close();
    S3.canvas.style.filter = PHOTO_FILTERS[this.filter][0];
    setTimeout(() => { const t = bar.querySelector('.ph-tip'); if (t) t.classList.add('fade'); }, 5000);
  },
  close() {
    if (!this.active) return;
    this.active = false; S3.photo = false; S3.photoT = null;
    document.body.classList.remove('photo');
    S3.canvas.style.filter = '';
    if (this.bar) { this.bar.remove(); this.bar = null; }
    if (this.camSave) Object.assign(S3.cam, this.camSave);
    S3.cam.follow = null;
  },
  tap(px, py) {
    const o = UI.objectAt(px, py, S3.pickGround(px, py));
    S3.cam.follow = o && o.kind === 'guest' ? o.s : null;
  },
  async shot() {
    S3.renderer.render(S3.scene, S3.camera);
    const src = S3.renderer.domElement;
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d');
    const f = PHOTO_FILTERS[this.filter][0];
    if (f && 'filter' in x) x.filter = f;
    x.drawImage(src, 0, 0);
    x.filter = 'none';
    const sz = Math.max(12, Math.round(c.height * 0.026));
    x.font = '600 ' + sz + 'px system-ui, sans-serif'; x.textAlign = 'right';
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = sz * 0.4; x.fillStyle = 'rgba(255,255,255,0.9)';
    x.fillText('🏔️ Pistengaudi', c.width - sz, c.height - sz);
    // Blitz
    const fl = el('div', 'ph-flash'); document.body.appendChild(fl); setTimeout(() => fl.remove(), 450);
    Sound.play('shutter');
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
    if (!blob) return;
    Track.ev('funktion', { name: 'foto_bild' });
    const d = new Date(), pad = (n) => String(n).padStart(2, '0');
    const name = 'pistengaudi-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.jpg';
    try {
      const file = new File([blob], name, { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ files: [file], title: 'Pistengaudi' }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
  },
};
