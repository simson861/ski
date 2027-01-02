'use strict';
// Kennzeichen „TUT-…“ an geparkten Autos, am Verkehr, an Bussen und am eigenen Wagen (seit 3.40.0), nur nah an der Kamera. Die Autos haben leere
// weiße Schilder (autos.js, passanten.js); davor liegt ein Viereck mit Schrift, alle zusammen ein Netz (Instanzen) mit einer Bildtafel aus
// 64 Schildern. Die Nummern sind erfunden und beginnen mit 0: Solche werden nicht vergeben, es trifft also kein wirkliches Auto
const SCHILD = { weit: 45, max: 160, sp: 4, ze: 16 };

const Schilder = {
  park: [], // geparkte nahe Autos [Matrix, Karosserie, Nummer], von S3.autoStep
  L: [],    // bewegte Autos dieses Bilds
  text(i) { const B = 'ABCDEFGKLMNPRSTUVWXYZ', h = (k) => hash01(i + 1, k, 77), n = h(4) < 0.5 ? 1 : 2; let s = ''; for (let k = 0; k < n; k++) s += B[Math.floor(h(k) * B.length)]; return ['TUT', s, '0' + (10 + Math.floor(h(3) * 90))]; },
  nr(x, z) { return Math.floor(hash01(Math.round(x * 4), Math.round(z * 4), 5) * SCHILD.sp * SCHILD.ze); },
  // [x, y] der Schildmitte vorn und hinten, gerade vor dem weißen Schild
  lage(art) { const P = this.P || (this.P = {}); return P[art] || (P[art] = art === 'bus' ? [6.004, 0.45, -6.03, 0.75] : autoSchild(art)); },
  // Farben aus dem Bild der Tafel
  tafel() {
    const c = document.createElement('canvas'), W = S3.isMobile() ? 128 : 256, H = W / 4; c.width = W * SCHILD.sp; c.height = H * SCHILD.ze; const g = c.getContext('2d'), k = W / 256;
    for (let i = 0; i < SCHILD.sp * SCHILD.ze; i++) {
      const [a, b, n] = this.text(i); g.save(); g.translate((i % SCHILD.sp) * W, Math.floor(i / SCHILD.sp) * H); g.scale(k, k); g.fillStyle = '#eceeec'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#16181b'; g.fillRect(3, 3, 250, 58); g.fillStyle = '#f1f2ef'; g.fillRect(6, 6, 244, 52);
      g.fillStyle = '#1d3f94'; g.fillRect(6, 6, 22, 52); g.fillStyle = '#f2cf1f'; for (let q = 0; q < 12; q++) { const w = q / 12 * 6.28319; g.fillRect(16 + Math.cos(w) * 7, 18 + Math.sin(w) * 7, 2, 2); } g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 18px Arial, sans-serif'; g.fillText('D', 17, 45);
      const t = (s, x, br) => { g.fillStyle = '#121316'; g.font = 'bold 46px "Arial Narrow", Arial, sans-serif'; const m = g.measureText(s).width; g.save(); g.translate(x, 34); g.scale(br / m, 1); g.textAlign = 'left'; g.fillText(s, 0, 0); g.restore(); };
      t(a, 33, 66); g.fillStyle = '#c9a227'; g.beginPath(); g.arc(109, 22, 7, 0, 7); g.fill(); g.fillStyle = '#5f7f9f'; g.beginPath(); g.arc(109, 43, 8, 0, 7); g.fill(); t(b, 122, b.length * 24); t(n, b.length > 1 ? 178 : 162, 68); g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return canvasMips(t);
  },
  stoff() {
    if (this.mat) return this.mat; const m = (this.mat = new THREE.MeshLambertMaterial({ map: this.tafel() })), vor = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { vor.call(m, sh, r); sh.vertexShader = 'attribute vec2 aKz;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv = vMapUv * vec2(${(1 / SCHILD.sp).toFixed(5)}, ${(1 / SCHILD.ze).toFixed(5)}) + aKz;`); };
    m.customProgramCacheKey = () => 'kennzeichen'; S3.patchSun(m); return m;
  },
  netz() {
    if (this.N && this.N.parent === S3.root) return this.N; const g = new THREE.PlaneGeometry(0.515, 0.108); g.rotateY(Math.PI / 2); g.setAttribute('aKz', new THREE.InstancedBufferAttribute(new Float32Array(SCHILD.max * 2), 2));
    const N = (this.N = new THREE.InstancedMesh(g, this.stoff(), SCHILD.max)); N.count = 0; N.frustumCulled = false; N.receiveShadow = true; N.userData.bewegt = true; S3.root.add(N); return N;
  },
  dazu(m, art, nr, h) { if (this.L.length < 60) this.L.push([m.clone(), art, nr, h]); },
  nah(m, a) { const e = m.elements, p = S3.camera.position; if (Math.abs(e[12] - p.x) < SCHILD.weit && Math.abs(e[14] - p.z) < SCHILD.weit) this.dazu(m, 'kombi', (a.kz ??= Math.floor(Math.random() * 64))); }, // Urlauberautos der Simulation
  // jedes Bild, nachdem alle bewegten Autos gesetzt sind
  tick() {
    if (!S3.Q.close) this.L.length = 0; const p = S3.camera.position, W = SCHILD.weit; if (S3.Q.close) for (const g of Fahrt.parkt.values()) { const q = g.userData.p; if (g.visible && q && FZ[g.userData.art].auto && Math.hypot(g.position.x - p.x, g.position.z - p.z) < W) { g.updateMatrixWorld(); this.dazu(g.matrixWorld, g.userData.art, q.kz || 0, 1); } }
    const r = Ride.r, k = Fahrt.k; if (Ride.active && r && k && FZ[r.kfz].auto && k.grp.visible) { k.grp.updateMatrixWorld(true); const e = Wagen.liste.find((q) => q.key === r.platz); this.dazu(k.grp.matrixWorld, r.kfz, e ? e.kz || 0 : 0, 1); }
    const A = S3.Q.close ? this.park : []; if (!A.length && !this.L.length) { if (this.N && this.N.count) S3.flushInst(this.N, 0); return; }
    const N = this.netz(), K = N.geometry.attributes.aKz, M = this.m || (this.m = new THREE.Matrix4()), D = this.d || (this.d = new THREE.Matrix4()); let n = 0;
    for (const Q of [this.L, A]) for (const [m, art, nr, hoch] of Q) {
      const e = m.elements; if (Math.abs(e[12] - p.x) > W || Math.abs(e[14] - p.z) > W || Math.abs(e[13] - p.y) > W) continue; const [xv, yv, xh, yh] = this.lage(art);
      for (const s of [1, -1]) { if (n >= SCHILD.max) break; D.makeRotationY(s < 0 ? Math.PI : 0).setPosition(s > 0 ? xv : xh, s > 0 ? yv : yh, 0); M.copy(m); if (hoch) M.multiply(this.um || (this.um = new THREE.Matrix4().makeRotationY(-Math.PI / 2))); // Modelle der Fahrt schauen nach +z
        N.setMatrixAt(n, M.multiply(D)); K.setXY(n, (nr % SCHILD.sp) / SCHILD.sp, 1 - (Math.floor(nr / SCHILD.sp) + 1) / SCHILD.ze); n++; }
    }
    this.L.length = 0; K.needsUpdate = true; S3.flushInst(N, n);
  },
};
