'use strict';
// 3D-Darstellung mit three.js

const TEX = 2048;
const CARRIER_S = 1.7;

function radialTexture(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const S3 = {
  G: null, quality: 'hoch',
  cam: { x: 3200, z: 4600, y: 1100, dist: 900, yaw: 0, pitch: 0.62, follow: null },
  objs: new Map(), // id -> {group, ...}
  ghost: null, handles: [], parts: [], night: 0,

  init(canvas) {
    this.canvas = canvas;
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 2, 24000);
    this.scene.fog = new THREE.Fog(0xcfe2f3, 2000, 9000);
    this.hemi = new THREE.HemisphereLight(0xeef6ff, 0xa9b0bc, 1.4);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0015; this.sun.shadow.normalBias = 2.5;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    // Materialien
    this.matBody = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.matRoof = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0xffffff });
    this.matWin = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffb860, emissiveIntensity: 0 });
    this.matTree = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.matGlass = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    this.matFig = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.matFigJ = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.glowTex = radialTexture([[0, 'rgba(255,240,200,1)'], [0.25, 'rgba(255,200,120,0.6)'], [1, 'rgba(255,180,100,0)']]);
    this.lightPoolTex = radialTexture([[0, 'rgba(255,245,215,0.9)'], [0.5, 'rgba(255,235,190,0.35)'], [1, 'rgba(255,230,180,0)']]);
    this.puffTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']], 64);
    this.makeSky();
    this.makeWeather();
    this.makeParticles();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.setQuality(Store.get('gipfelglueck-quality') || (/Mobi|Android/i.test(navigator.userAgent) ? 'mittel' : 'hoch'));
  },
  setQuality(q) {
    this.quality = q; Store.set('gipfelglueck-quality', q);
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(dpr, q === 'hoch' ? 2 : q === 'mittel' ? 1.5 : 1));
    this.sun.castShadow = q !== 'niedrig';
    if (this.treeGroup) for (const m of this.treeGroup.children) m.castShadow = q === 'hoch';
    const ms = q === 'hoch' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== ms) { this.sun.shadow.mapSize.set(ms, ms); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    this.resize();
  },
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.W = w; this.H = h;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  },

  // ---------- Spiel laden ----------
  setGame(G) {
    this.clearGame();
    this.G = G;
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.buildTerrain();
    this.buildBaseColors();
    this.renderSplat();
    this.buildTrees();
    this.buildRocks();
    this.buildDecor();
    this.buildFigures();
    this.syncAll();
    this.seasonShown = G.season;
  },
  clearGame() {
    if (this.root) {
      this.scene.remove(this.root);
      this.root.traverse((o) => { if (o.geometry && !o.geometry.shared) o.geometry.dispose(); });
    }
    this.objs.clear(); this.ghost = null; this.handles = [];
  },

  // ---------- Gelände ----------
  buildTerrain() {
    const G = this.G, n = HN;
    const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), uv1 = new Float32Array(n * n * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      pos[k * 3] = i * CELL; pos[k * 3 + 1] = G.H[k]; pos[k * 3 + 2] = j * CELL;
      uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = j / (n - 1);
      uv1[k * 2] = i * CELL / 7; uv1[k * 2 + 1] = j * CELL / 7;
    }
    const idx = new Uint32Array((n - 1) * (n - 1) * 6);
    let q = 0;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    this.terrainGeo = g;
    // Textur (Farben, Pisten, Grundstücke)
    this.splat = document.createElement('canvas'); this.splat.width = this.splat.height = TEX;
    this.splatCtx = this.splat.getContext('2d');
    this.splatTex = new THREE.CanvasTexture(this.splat);
    this.splatTex.colorSpace = THREE.SRGBColorSpace; this.splatTex.flipY = false;
    this.splatTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    // Detail-Rauschen
    const nc = document.createElement('canvas'); nc.width = nc.height = 256;
    const nx = nc.getContext('2d'), id = nx.createImageData(256, 256);
    const nz = makeNoise(7);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const v = 128 + (nz.fbm(x / 16, y / 16, 3) - 0.5) * 160;
      const o = (y * 256 + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = v; id.data[o + 3] = 255;
    }
    nx.putImageData(id, 0, 0);
    const bump = new THREE.CanvasTexture(nc); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.channel = 1;
    this.terrainMat = new THREE.MeshLambertMaterial({ map: this.splatTex, bumpMap: bump, bumpScale: 0.8 });
    const m = new THREE.Mesh(g, this.terrainMat);
    m.receiveShadow = true;
    this.terrain = m;
    this.root.add(m);
  },
  updateTerrain() {
    const G = this.G, pos = this.terrainGeo.attributes.position.array;
    for (let k = 0; k < HN * HN; k++) pos[k * 3 + 1] = G.H[k];
    this.terrainGeo.attributes.position.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
    this.terrainGeo.computeBoundingSphere();
  },

  // Grundfarben (Winter/Sommer) in 1024er-Leinwand
  buildBaseColors() {
    const G = this.G, R = 1024;
    const c = document.createElement('canvas'); c.width = c.height = R;
    const x = c.getContext('2d'), img = x.createImageData(R, R), D = img.data;
    const nz = makeNoise(G.seed + 9), nz2 = makeNoise(G.seed + 10);
    const winter = G.season === 'winter';
    // Walddichte grob
    const fd = new Float32Array(128 * 128);
    for (let k = 0; k < G.treeCount; k++) if (G.treeAlive[k]) {
      const i = Math.min(127, Math.floor(G.trees[k * 4] / WORLD * 128)), j = Math.min(127, Math.floor(G.trees[k * 4 + 1] / WORLD * 128));
      fd[j * 128 + i] += 1;
    }
    const step = WORLD / R;
    for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) {
      const wx = (i + 0.5) * step, wz = (j + 0.5) * step;
      const h = th(G, wx, wz), sl = tslope(G, wx, wz);
      const n1 = nz.fbm(wx / 300, wz / 300, 3), n2 = nz2.n2(wx / 40, wz / 40);
      const forest = Math.min(1, fd[Math.min(127, Math.floor(wz / WORLD * 128)) * 128 + Math.min(127, Math.floor(wx / WORLD * 128))] / 5);
      let r, g, b;
      if (winter) {
        const v = 247 + (n1 - 0.5) * 14 + (n2 - 0.5) * 6;
        r = v - 6; g = v - 2; b = v + 6;
        if (h > 2300) { r -= 8; g -= 3; }
        r -= forest * 10; g -= forest * 8; b -= forest * 4;
        const rock = smoothstep(0.7, 1.2, sl) * (0.55 + n1 * 0.6);
        if (rock > 0) { const rv = 118 + n1 * 30; r = lerp(r, rv, rock); g = lerp(g, rv - 6, rock); b = lerp(b, rv - 4, rock); }
      } else {
        const alp = smoothstep(1700, 2200, h);
        r = lerp(104, 150, alp) + (n1 - 0.5) * 40; g = lerp(150, 152, alp) + (n1 - 0.5) * 30; b = lerp(66, 96, alp) + (n2 - 0.5) * 16;
        if (z2valley(G, wx, wz)) { const f = nz2.n2(wx / 90, wz / 90) > 0.5; r += f ? 18 : 0; g += f ? 10 : -4; }
        r -= forest * 30; g -= forest * 25; b -= forest * 15;
        const rock = smoothstep(0.6, 0.95, sl) * (0.6 + n2 * 0.6);
        if (rock > 0) { const rv = 128 + n1 * 30; r = lerp(r, rv, rock); g = lerp(g, rv - 4, rock); b = lerp(b, rv - 6, rock); }
        const snow = smoothstep(2650, 2900, h + (n2 - 0.5) * 120);
        if (snow > 0) { r = lerp(r, 240, snow); g = lerp(g, 244, snow); b = lerp(b, 250, snow); }
      }
      const o = (j * R + i) * 4;
      D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    this.baseCanvas = c;
    function z2valley(G2, a, b2) { return b2 > VALLEY_Z && th(G2, a, b2) < BASE_ALT + 30; }
  },

  // Textur zusammensetzen
  renderSplat() {
    const G = this.G, x = this.splatCtx, k = TEX / WORLD;
    const winter = G.season === 'winter';
    x.imageSmoothingEnabled = true;
    x.drawImage(this.baseCanvas, 0, 0, TEX, TEX);
    // Straße und Dorfplatz
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = winter ? '#b9b4ae' : '#8d8b88'; x.lineWidth = 9 * k;
    x.beginPath(); x.moveTo(VILLAGE.x * k, WORLD * k); x.lineTo(VILLAGE.x * k, (SPAWN.z - 10) * k); x.stroke();
    x.fillStyle = winter ? 'rgba(200,196,190,0.8)' : 'rgba(150,145,138,0.85)';
    x.beginPath(); x.ellipse(SPAWN.x * k, SPAWN.z * k, 34 * k, 18 * k, 0, 0, Math.PI * 2); x.fill();
    // Wege
    const ov = this.overlay;
    for (const p of G.paths) {
      const pts = p.pts;
      const line = (w, style) => {
        x.strokeStyle = style; x.lineWidth = w * k;
        x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q.x * k, q.z * k) : x.moveTo(q.x * k, q.z * k))); x.stroke();
      };
      if (p.type === 'piste') {
        if (winter) {
          line(p.width + 5, ['', 'rgba(60,110,230,0.45)', 'rgba(215,60,50,0.45)', 'rgba(30,30,40,0.5)'][p.diff]);
          line(p.width + 1, 'rgba(160,178,210,0.7)');
          line(p.width - 1, '#ffffff');
          // Rillen der Pistenraupe
          x.save(); x.setLineDash([2, 3]); line(p.width * 0.55, 'rgba(205,218,238,0.55)'); x.restore();
          line(p.width * 0.35, '#ffffff');
          // Zustand
          for (let i = 0; i < pts.length - 1; i++) {
            const gr = p.groom[i], sd = snowAt(G, p, i);
            let col = null;
            if (ov === 'snow') col = sd < 15 ? 'rgba(170,110,60,0.75)' : sd < 30 ? 'rgba(240,190,60,0.6)' : 'rgba(60,170,90,0.5)';
            else if (ov === 'groom') col = gr < 0.45 ? 'rgba(220,70,60,0.6)' : gr < 0.75 ? 'rgba(240,190,60,0.55)' : 'rgba(60,170,90,0.45)';
            else if (sd < 15) col = 'rgba(150,130,100,' + clamp((15 - sd) / 15, 0, 0.6) + ')';
            else if (gr < 0.45) col = 'rgba(175,190,215,' + ((0.45 - gr) * 1.3) + ')';
            if (col) { x.strokeStyle = col; x.lineWidth = p.width * k * 0.9; x.beginPath(); x.moveTo(pts[i].x * k, pts[i].z * k); x.lineTo(pts[i + 1].x * k, pts[i + 1].z * k); x.stroke(); }
          }
        } else {
          line(p.width, 'rgba(150,190,95,0.55)');
          line(3, 'rgba(140,115,80,0.7)');
        }
      } else if (p.type === 'trail') {
        line(p.width + 1, winter ? 'rgba(210,215,225,0.6)' : 'rgba(110,80,50,0.9)');
        if (!winter) line(p.width * 0.5, 'rgba(160,125,85,0.9)');
      } else if (p.type === 'rodel') {
        line(5, winter ? 'rgba(200,205,215,0.8)' : 'rgba(120,110,95,0.7)');
      }
    }
    // Gebäudeflächen
    for (const b of G.buildings) {
      const d = BUILDINGS[b.type];
      if (d.w <= 6) continue;
      x.save(); x.translate(b.x * k, b.z * k); x.rotate(b.rot);
      x.fillStyle = winter ? 'rgba(225,228,234,0.9)' : 'rgba(150,140,120,0.6)';
      x.fillRect((-d.w / 2 - 2) * k, (-d.d / 2 - 2) * k, (d.w + 4) * k, (d.d + 8) * k);
      x.restore();
    }
    // Grundstücke
    const land = ov === 'land' || (UI.tool && UI.tool.kind === 'land');
    for (let p = 0; p < PARCELS * PARCELS; p++) {
      const r = parcelRect(p);
      if (!G.owned[p]) {
        x.fillStyle = land ? (parcelBuyable(G, p) ? 'rgba(240,180,40,0.25)' : 'rgba(30,40,70,0.32)') : 'rgba(30,40,70,0.16)';
        x.fillRect(r.x0 * k, r.z0 * k, PARCEL * k, PARCEL * k);
      }
    }
    // Grenze des eigenen Gebiets (im Land-Modus alle Grenzen)
    x.setLineDash([12, 10]);
    x.strokeStyle = land ? 'rgba(255,255,255,0.95)' : winter ? 'rgba(120,90,60,0.55)' : 'rgba(255,255,255,0.6)'; x.lineWidth = land ? 4 : 3;
    x.beginPath();
    const own = (px, pz) => px >= 0 && pz >= 0 && px < PARCELS && pz < PARCELS && G.owned[parcelIdx(px, pz)];
    for (let p = 0; p < PARCELS * PARCELS; p++) {
      const px = p % PARCELS, pz = Math.floor(p / PARCELS), r = parcelRect(p);
      const me = own(px, pz);
      const edge = (nx, nz, x0, z0, x1, z1) => { if (land || me !== own(nx, nz)) { x.moveTo(x0 * k, z0 * k); x.lineTo(x1 * k, z1 * k); } };
      if (!me && !land) continue;
      edge(px, pz - 1, r.x0, r.z0, r.x1, r.z0); edge(px, pz + 1, r.x0, r.z1, r.x1, r.z1);
      edge(px - 1, pz, r.x0, r.z0, r.x0, r.z1); edge(px + 1, pz, r.x1, r.z0, r.x1, r.z1);
    }
    x.stroke();
    x.setLineDash([]);
    // Talboden hervorheben
    if (ov === 'valley') {
      x.fillStyle = 'rgba(70,200,110,0.35)';
      x.beginPath();
      for (let zz = VALLEY_Z; zz < PLAY_MAX; zz += 25) for (let xx = PLAY_MIN; xx < PLAY_MAX; xx += 25) if (inValley(G, xx + 12, zz + 12)) x.rect(Math.floor(xx * k), Math.floor(zz * k), Math.ceil(25 * k) + 1, Math.ceil(25 * k) + 1);
      x.fill();
    }
    this.splatTex.needsUpdate = true;
  },
  setOverlay(o) { if (this.overlay === o) return; this.overlay = o; this.renderSplat(); },

  // ---------- Wald ----------
  buildTrees() {
    const G = this.G;
    if (!this.treeGeo) { this.treeGeo = { winter: makeTree(true), summer: makeTree(false) }; this.treeGeo.winter.shared = this.treeGeo.summer.shared = true; }
    if (this.treeGroup) this.root.remove(this.treeGroup);
    this.treeGroup = new THREE.Group();
    this.root.add(this.treeGroup);
    const CS = 640, cn = Math.ceil(WORLD / CS);
    const buckets = Array.from({ length: cn * cn }, () => []);
    for (let k = 0; k < G.treeCount; k++) {
      if (!G.treeAlive[k]) continue;
      const i = Math.min(cn - 1, Math.floor(G.trees[k * 4] / CS)), j = Math.min(cn - 1, Math.floor(G.trees[k * 4 + 1] / CS));
      buckets[j * cn + i].push(k);
    }
    const geo = this.treeGeo[G.season === 'winter' ? 'winter' : 'summer'];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    for (const list of buckets) {
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(geo, this.matTree, list.length);
      list.forEach((k, i) => {
        const x = G.trees[k * 4], z = G.trees[k * 4 + 1], sc = G.trees[k * 4 + 2], vr = G.trees[k * 4 + 3];
        e.set(0, (k * 2.39) % 6.28, 0); q.setFromEuler(e);
        v.set(x, th(G, x, z) - 0.3, z); s.set(sc * (0.9 + vr * 0.06), sc * (0.85 + vr * 0.12), sc * (0.9 + vr * 0.06));
        m.compose(v, q, s); im.setMatrixAt(i, m);
      });
      im.castShadow = this.quality === 'hoch'; im.receiveShadow = false;
      im.computeBoundingSphere();
      this.treeGroup.add(im);
    }
    G.treesDirty = false;
  },
  buildRocks() {
    const G = this.G;
    const r = mulberry32(G.seed + 55), pts = [];
    for (let k = 0; k < 9000 && pts.length < 1400; k++) {
      const x = r() * WORLD, z = r() * WORLD * 0.85;
      const sl = tslope(G, x, z);
      if (sl < 0.7 || r() > (sl - 0.6)) continue;
      pts.push([x, z, 2 + r() * 6, r() * 6]);
    }
    const geo = makeRock();
    const im = new THREE.InstancedMesh(geo, this.matTree, pts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    pts.forEach(([x, z, s, a], i) => { e.set(a * 0.3, a, a * 0.2); q.setFromEuler(e); m.compose(new THREE.Vector3(x, th(G, x, z) - s * 0.3, z), q, new THREE.Vector3(s, s * 0.7, s)); im.setMatrixAt(i, m); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere();
    this.root.add(im);
  },

  // ---------- Modelle ----------
  modelCache: {},
  model(key, fn) { if (!this.modelCache[key]) { const m = fn(); for (const g of [m.body, m.roof, m.win]) if (g) g.shared = true; this.modelCache[key] = m; } return this.modelCache[key]; },
  instModel(m, x, y, z, rot, opts = {}) {
    const grp = new THREE.Group();
    const add = (geo, mat, cast) => { if (!geo) return; const me = new THREE.Mesh(geo, mat); me.castShadow = cast; me.receiveShadow = true; grp.add(me); return me; };
    add(m.body, opts.mat || this.matBody, true); add(m.roof, opts.mat || this.matRoof, true); add(m.win, opts.mat || this.matWin, false);
    grp.position.set(x, y, z); grp.rotation.y = -rot + (opts.extraRot || 0);
    grp.userData.lights = m.lights;
    if (!opts.ghost) this.addGlows(grp, m.lights);
    return grp;
  },
  addGlows(grp, lights) {
    if (!lights) return;
    for (const [lx, ly, lz, sz] of lights) {
      if (!sz) continue;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
      sp.position.set(lx, ly, lz); sp.scale.set(sz, sz, 1); sp.userData.glow = true;
      grp.add(sp);
    }
  },
  buildDecor() {
    const G = this.G;
    for (const d of G.decor) {
      const m = d.kind === 'kirche' ? this.model('kirche', makeChurch) : d.kind === 'bus' ? this.model('bus', makeBusStop) : this.model('haus' + d.v, () => makeHouse(d.v));
      this.root.add(this.instModel(m, d.x, th(G, d.x, d.z), d.z, d.rot, { extraRot: d.kind === 'kirche' ? Math.PI : 0 }));
    }
  },

  // ---------- Objekte abgleichen ----------
  syncAll() {
    const G = this.G;
    const live = new Set();
    for (const b of G.buildings) { live.add(b.id); this.syncBuilding(b); }
    for (const l of G.lifts) { live.add(l.id); this.syncLift(l); }
    for (const p of G.paths) { live.add(p.id); this.syncPath(p); }
    for (const [id, o] of this.objs) if (!live.has(id)) { this.root.remove(o.group); if (o.extra) this.root.remove(o.extra); this.objs.delete(id); }
    this.buildPoles();
  },
  syncBuilding(b) {
    const o = this.objs.get(b.id);
    const lv = b.level || 1;
    const sig = b.x + ',' + b.z + ',' + b.rot + ',' + b.y + ',' + lv + ',' + (b.build ? b.build.days : '');
    if (o && o.sig === sig) return;
    if (o) { this.root.remove(o.group); if (o.extra) this.root.remove(o.extra); }
    const m = this.model('b-' + b.type + lv, () => makeBuilding(b.type, lv));
    const grp = this.instModel(m, b.x, b.y, b.z, b.rot);
    grp.userData.ref = b;
    if (b.build) {
      const prog = 1 - b.build.days / b.build.total;
      grp.scale.y = b.build.upgrade ? 1 : 0.15 + 0.7 * prog;
      const d = BUILDINGS[b.type];
      const site = this.siteProps(0, 0, Math.max(d.w, d.d) * 0.7 + 4);
      site.position.set(0, 0, 0); site.scale.y = 1 / grp.scale.y;
      grp.add(site);
    }
    if (b.type === 'flutlicht' && !b.build) {
      const d = new THREE.Mesh(this.drapedDisc(b.x, b.z, bDef(b).radius), new THREE.MeshBasicMaterial({ map: this.lightPoolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }));
      d.userData.pool = true; d.renderOrder = 2;
      grp.userData.poolMesh = d; this.root.add(d);
    }
    this.root.add(grp);
    this.objs.set(b.id, { group: grp, sig, extra: grp.userData.poolMesh });
  },
  siteProps(x, z, r) {
    const key = 'site' + Math.round(r);
    if (!this.modelCache[key]) { const g = makeSite(Math.round(r)); g.shared = true; this.modelCache[key] = { body: g }; }
    const me = new THREE.Mesh(this.modelCache[key].body, this.matBody);
    me.position.set(x, x || z ? th(this.G, x, z) : 0, z); me.castShadow = true;
    return me;
  },
  drapedDisc(cx, cz, R, seg = 16) {
    const G = this.G, pos = [], uv = [], idx = [];
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
      const x = cx - R + (i / seg) * 2 * R, z = cz - R + (j / seg) * 2 * R;
      pos.push(x - cx, th(G, x, z) + 0.6, z - cz); uv.push(i / seg, j / seg);
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.translate(cx, 0, cz);
    return g;
  },
  syncLift(l) {
    const o = this.objs.get(l.id);
    const opts = l.opts || { color: LIFTS[l.type].color, extras: [] };
    const sig = l.a.x + ',' + l.a.z + ',' + l.b.x + ',' + l.b.z + ',' + l.type + ',' + opts.color + ',' + opts.extras.join('+') + ',' + (l.build ? 'bau' + l.build.days : '');
    if (o && o.sig === sig) return;
    if (o) this.root.remove(o.group);
    const G = this.G, def = LIFTS[l.type], g = l.g;
    const grp = new THREE.Group(); grp.userData.ref = l;
    const col = opts.color;
    const sb = this.model('st-' + l.type + 'b' + col, () => makeStation(l.type, false, col)), st = this.model('st-' + l.type + 't' + col, () => makeStation(l.type, true, col));
    grp.add(this.instModel(sb, l.a.x, th(G, l.a.x, l.a.z), l.a.z, g.ang), this.instModel(st, l.b.x, th(G, l.b.x, l.b.z), l.b.z, g.ang));
    // Stützen
    const B = new GB();
    const prog = l.build ? 1 - l.build.days / l.build.total : 1;
    for (const s of l.supports) if (!s.station && s.f <= prog + 0.01) addPylon(B, l.type, s.x, s.ground, s.top, s.z, g.ang);
    if (!B.empty) { const me = new THREE.Mesh(B.build(), this.matBody); me.castShadow = true; grp.add(me); }
    const tr = liftTrack(l.type);
    // Seile
    if (def.carrier !== 'belt' && !def.rail && !l.build) {
      const offs = def.cables === 2 ? [tr - 1.5, tr + 1.5] : def.cables === 3 ? [tr - 0.9, tr + 0.9, tr] : [tr];
      const pts = [];
      const n = Math.max(14, Math.ceil(g.len / 15));
      for (const side of [1, -1]) for (const off of offs) {
        const dy = def.cables === 3 && off === tr ? -1.4 : 0;
        for (let k = 0; k < n; k++) for (const f of [k / n, (k + 1) / n]) pts.push(lerp(g.ax, g.bx, f) - g.dz * off * side, cableY(l, f) + dy, lerp(g.az, g.bz, f) + g.dx * off * side);
      }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      grp.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x24242a })));
    }
    if (def.carrier === 'belt' || def.rail) {
      // Förderband bzw. Gleis mit Schwellen
      const pos = [], n = Math.max(2, Math.ceil(g.len / 6));
      const halfs = def.rail ? [tr, -tr] : [0];
      const w = def.rail ? 2.6 : 1;
      const idx = [];
      for (const hs of halfs) {
        const base = pos.length / 3;
        for (let k = 0; k <= n; k++) {
          const f = k / n, x = lerp(g.ax, g.bx, f) - g.dz * hs, z = lerp(g.az, g.bz, f) + g.dx * hs, y = th(G, x, z) + (def.rail ? 0.25 : 0.35);
          pos.push(x + g.dz * w, y, z - g.dx * w, x - g.dz * w, y, z + g.dx * w);
        }
        for (let k = 0; k < n; k++) { const q = base + k * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
      const belt = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ color: def.rail ? 0x6a5a4a : 0x3e4452, side: THREE.DoubleSide })); belt.receiveShadow = true;
      grp.add(belt);
      if (def.rail) {
        const rp = [];
        for (const hs of halfs) for (const ro of [-0.8, 0.8]) for (let k = 0; k < n; k++) for (const f of [k / n, (k + 1) / n]) {
          const x = lerp(g.ax, g.bx, f) - g.dz * (hs + ro), z = lerp(g.az, g.bz, f) + g.dx * (hs + ro);
          rp.push(x, th(G, x, z) + 0.45, z);
        }
        const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
        grp.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x9aa4ae })));
      }
    }
    // Fahrzeuge
    if (def.carrier !== 'belt' && !l.build) {
      const hood = opts.extras.includes('hood');
      const mk = (kind) => {
        const key = 'car-' + l.type + kind + col + (hood ? 'h' : '');
        if (!this.modelCache[key]) {
          const t = kind === 'gondola' ? 'gondel' : l.type;
          const m = makeCarrier(t, col, hood && kind !== 'gondola');
          m.body.shared = true; if (m.glass) m.glass.shared = true;
          this.modelCache[key] = m;
        }
        const m = this.modelCache[key];
        const n = l.cars.filter((c) => (c.kind || 'main') === kind).length || 1;
        const im = new THREE.InstancedMesh(m.body, this.matBody, n); im.castShadow = true; im.frustumCulled = false;
        grp.add(im);
        let gl = null;
        if (m.glass) { gl = new THREE.InstancedMesh(m.glass, this.matGlass, n); gl.frustumCulled = false; gl.renderOrder = 4; grp.add(gl); }
        return { im, gl };
      };
      grp.userData.cars = { main: mk('main') };
      if (def.carrier === 'kombi') grp.userData.cars.gondola = mk('gondola');
    }
    if (l.build) grp.add(this.siteProps(l.a.x, l.a.z, 14), this.siteProps(l.b.x, l.b.z, 14));
    this.root.add(grp);
    this.objs.set(l.id, { group: grp, sig });
  },
  syncPath(p) {
    const o = this.objs.get(p.id);
    const sig = p.pts.length + ',' + p.width + ',' + p.pts[0].x + ',' + p.pts[p.pts.length - 1].z;
    if (o && o.sig === sig) return;
    if (o) this.root.remove(o.group);
    const grp = new THREE.Group(); grp.userData.ref = p;
    if (p.type === 'rodel') {
      const curve = new THREE.CatmullRomCurve3(p.pts.map((q) => new THREE.Vector3(q.x, q.y + 1.3, q.z)));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, p.pts.length * 2, 0.7, 6, false), new THREE.MeshLambertMaterial({ color: 0xb8c0c8 }));
      tube.castShadow = true; grp.add(tube);
      const B = new GB();
      for (let k = 0; k < p.pts.length; k += 2) B.box(0.25, 1.2, 0.25, p.pts[k].x, p.pts[k].y, p.pts[k].z, 0x6b4229);
      const s0 = p.pts[0], s1 = p.pts[p.pts.length - 1];
      B.box(5, 3, 4, s0.x, s0.y, s0.z, 0xd6453a); B.box(5.6, 0.4, 4.6, s0.x, s0.y + 3, s0.z, 0xf3f6fb);
      B.box(6, 3, 5, s1.x, s1.y, s1.z, 0xd6453a); B.box(6.6, 0.4, 5.6, s1.x, s1.y + 3, s1.z, 0xf3f6fb);
      grp.add(new THREE.Mesh(B.build(), this.matBody));
    } else {
      // Startschild
      const B = new GB();
      const s0 = p.pts[0], s1 = p.pts[Math.min(3, p.pts.length - 1)];
      const ang = Math.atan2(s1.z - s0.z, s1.x - s0.x);
      const ox = -Math.sin(ang) * (p.width / 2 + 3), oz = Math.cos(ang) * (p.width / 2 + 3);
      const col = p.type === 'piste' ? DIFF[p.diff].hex : 0x8a5a33;
      B.cyl(0.15, 0.15, 4.5, 5, s0.x + ox, s0.y, s0.z + oz, 0x5a3a22); B.box(3.2, 2.2, 0.2, s0.x + ox, s0.y + 3.6, s0.z + oz, col, -ang + Math.PI / 2);
      grp.add(new THREE.Mesh(B.build(), this.matBody));
    }
    this.root.add(grp);
    this.objs.set(p.id, { group: grp, sig });
  },
  buildPoles() {
    const G = this.G;
    if (this.poles) { this.root.remove(this.poles); this.poles.geometry.dispose(); }
    const list = [];
    if (G.season === 'winter') for (const p of G.paths) {
      if (p.type !== 'piste') continue;
      for (let k = 1; k < p.pts.length - 1; k += 3) {
        const a = p.pts[k - 1], b = p.pts[k + 1], q = p.pts[k];
        const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
        for (const s of [-1, 1]) { const x = q.x + nx * s * (p.width / 2 + 1), z = q.z + nz * s * (p.width / 2 + 1); list.push([x, th(G, x, z), z, DIFF[p.diff].hex]); }
      }
    }
    const B = new GB(); B.cyl(0.12, 0.12, 3.2, 5, 0, 0, 0, 0xffffff); B.box(0.26, 0.5, 0.26, 0, 2.2, 0, 0xffffff);
    const im = new THREE.InstancedMesh(B.build(), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, list.length));
    const m = new THREE.Matrix4(), c = new THREE.Color();
    list.forEach(([x, y, z, col], i) => { m.makeTranslation(x, y - 0.2, z); im.setMatrixAt(i, m); im.setColorAt(i, c.set(col)); });
    im.count = list.length;
    if (list.length) im.computeBoundingSphere();
    this.poles = im; this.root.add(im);
  },
  refreshTrees() { if (this.G.treesDirty) this.buildTrees(); },
  // nach dem Bauen: Gelände, Textur, Bäume und Objekte aktualisieren
  afterChange(terrainChanged) {
    if (terrainChanged) {
      this.updateTerrain();
      for (const b of this.G.buildings) b.y = th(this.G, b.x, b.z);
    }
    this.refreshTrees();
    this.renderSplat();
    this.syncAll();
  },
  onSeason() {
    if (this.seasonShown === this.G.season) return;
    this.seasonShown = this.G.season;
    this.buildBaseColors(); this.renderSplat(); this.buildTrees(); this.buildPoles();
    const winter = this.G.season === 'winter';
    this.matRoof.color.set(winter ? 0xffffff : 0x8a4a3a);
  },

  // ---------- Figuren ----------
  buildFigures() {
    const poses = ['ski', 'stand', 'walk', 'sit', 'bike', 'fallen'];
    this.fig = {};
    for (const p of poses) {
      const f = this.model('fig-' + p, () => { const r = makeFigure(p); return { body: r.other, roof: r.jacket }; });
      const cap = 1600;
      const o = new THREE.InstancedMesh(f.body, this.matFig, cap), j = new THREE.InstancedMesh(f.roof, this.matFigJ, cap);
      o.frustumCulled = j.frustumCulled = false; o.castShadow = j.castShadow = true;
      j.setColorAt(0, new THREE.Color(1, 1, 1));
      this.root.add(o, j);
      this.fig[p] = { o, j, n: 0 };
    }
    const cat = makeCat();
    this.catMesh = new THREE.InstancedMesh(cat, this.matBody, 12); this.catMesh.frustumCulled = false; this.catMesh.castShadow = true; this.root.add(this.catMesh);
    this.sledMesh = new THREE.InstancedMesh(makeSled(), this.matBody, 80); this.sledMesh.frustumCulled = false; this.root.add(this.sledMesh);
    this.headlights = [];
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
      sp.scale.set(14, 14, 1); this.root.add(sp); this.headlights.push(sp);
    }
  },
  _m: new THREE.Matrix4(), _q: new THREE.Quaternion(), _e: new THREE.Euler(0, 0, 0, 'YXZ'), _v: new THREE.Vector3(), _s: new THREE.Vector3(), _c: new THREE.Color(),
  putFig(pose, x, y, z, yaw, pitch, roll, ci, scale = MAN) {
    const f = this.fig[pose];
    scale *= this.figBoost || 1;
    if (f.n >= 1600) return;
    this._e.set(pitch, yaw, roll); this._q.setFromEuler(this._e);
    this._m.compose(this._v.set(x, y, z), this._q, this._s.set(scale, scale, scale));
    f.o.setMatrixAt(f.n, this._m); f.j.setMatrixAt(f.n, this._m); f.j.setColorAt(f.n, this._c.setHex(SKIER_COLORS[ci]));
    f.n++;
  },
  updateDynamic() {
    const G = this.G;
    for (const k in this.fig) this.fig[k].n = 0;
    this.figBoost = clamp(this.cam.dist / 320, 1, 2.8);
    const winter = G.season === 'winter';
    // Lifte
    for (const l of G.lifts) {
      const o = this.objs.get(l.id); if (!o) continue;
      const cars = o.group.userData.cars;
      const def = LIFTS[l.type];
      if (def.carrier === 'belt') {
        for (const c of l.cars) for (const s of c.riders) {
          const p = carPos(l, c);
          const x = lerp(l.g.ax, l.g.bx, p.f), z = lerp(l.g.az, l.g.bz, p.f);
          this.putFig('stand', x, th(G, x, z) + 0.4, z, Math.PI / 2 - l.g.ang, 0, 0, s.ci);
        }
        continue;
      }
      if (!cars) continue;
      const cnt = { main: 0, gondola: 0 };
      const slope = Math.atan2(l.g.by - l.g.ay, l.g.len);
      for (const c of l.cars) {
        const kind = c.kind || 'main';
        const set = cars[kind]; if (!set) continue;
        const i = cnt[kind]++;
        const p = carPos(l, c);
        let y = def.rail ? th(G, p.x, p.z) + 0.5 : cableY(l, p.f);
        const yaw = -l.g.ang + (def.shuttle ? 0 : p.up ? 0 : Math.PI);
        this._e.set(0, yaw, def.rail ? slope : 0, 'YXZ'); this._q.setFromEuler(this._e);
        this._e.order = 'YXZ';
        const sc = def.rail ? 1 : CARRIER_S;
        this._m.compose(this._v.set(p.x, y, p.z), this._q, this._s.set(sc, sc, sc));
        set.im.setMatrixAt(i, this._m); if (set.gl) set.gl.setMatrixAt(i, this._m);
        if (!c.riders.length || kind === 'gondola') continue;
        if (def.carrier === 'chair' || def.carrier === 'kombi') {
          const n = def.seats;
          c.riders.forEach((s, ri) => {
            const lz = (ri - (n - 1) / 2) * 1.1 * CARRIER_S;
            const wx = p.x - l.g.dz * lz, wz = p.z + l.g.dx * lz;
            this.putFig('sit', wx + l.g.dx * 0.4, y - 4.25 * CARRIER_S - 0.9, wz + l.g.dz * 0.4, Math.PI / 2 - l.g.ang, 0, 0, s.ci, MAN * 0.8);
          });
        } else if (def.ground && !def.rail) {
          c.riders.forEach((s, ri) => {
            const back = ri * 2.2;
            const x = p.x - l.g.dx * back, z = p.z - l.g.dz * back;
            this.putFig(winter ? 'stand' : 'walk', x, th(G, x, z), z, Math.PI / 2 - l.g.ang, -0.15, 0, s.ci);
          });
        }
      }
      for (const k in cars) { const set = cars[k]; set.im.count = cnt[k]; set.im.instanceMatrix.needsUpdate = true; if (set.gl) { set.gl.count = cnt[k]; set.gl.instanceMatrix.needsUpdate = true; } }
    }
    // Gäste
    for (const s of G.skiers) {
      if (s.st === 'inside' || s.st === 'gone' || s.st === 'ride' || s.st === 'rodel') continue;
      let pose = 'stand', pitch = 0, roll = 0;
      const y = th(G, s.x, s.z);
      if (s.st === 'move') {
        if (s.mode === 'ski') pose = 'ski'; else if (s.mode === 'bike') pose = 'bike'; else pose = 'walk';
        const fx = Math.cos(s.head), fz = Math.sin(s.head);
        pitch = Math.atan2(y - th(G, s.x + fx * 2, s.z + fz * 2), 2) * 0.9;
        roll = s.lean || 0;
      } else if (s.st === 'walk') pose = 'walk';
      else if (s.st === 'queue' || s.st === 'idle') pose = winter && s.mode === 'ski' ? 'stand' : 'walk';
      else if (s.st === 'fallen' || s.st === 'buried') pose = 'fallen';
      else if (s.st === 'fade') pose = s.mode === 'ski' ? 'ski' : 'walk';
      const bob = pose === 'walk' ? Math.abs(Math.sin((s.walkPhase || 0) * 1.3)) * 0.25 : 0;
      const sc = s.st === 'fade' ? MAN * Math.max(0.05, s.alpha) : MAN;
      this.putFig(pose, s.x, y + bob - (s.st === 'buried' ? 1.6 : 0), s.z, Math.PI / 2 - (s.head || 0), pitch, roll, s.ci, sc);
    }
    for (const k in this.fig) { const f = this.fig[k]; f.o.count = f.j.count = f.n; f.o.instanceMatrix.needsUpdate = f.j.instanceMatrix.needsUpdate = true; if (f.j.instanceColor) f.j.instanceColor.needsUpdate = true; }
    // Pistenraupen
    let n = 0;
    G.cats.forEach((c, i) => {
      if (i >= 12) return;
      const y = th(G, c.x, c.z);
      this._e.set(0, Math.PI / 2 - c.head, 0); this._q.setFromEuler(this._e);
      this._m.compose(this._v.set(c.x, y, c.z), this._q, this._s.set(1.4, 1.4, 1.4));
      this.catMesh.setMatrixAt(n, this._m);
      const hl = this.headlights[n];
      hl.position.set(c.x + Math.cos(c.head) * 6, y + 3, c.z + Math.sin(c.head) * 6); hl.material.opacity = this.night * 0.9;
      n++;
    });
    this.catMesh.count = n; this.catMesh.instanceMatrix.needsUpdate = true;
    for (let i = n; i < 12; i++) this.headlights[i].material.opacity = 0;
    // Rodel
    n = 0;
    for (const s of G.sleds) {
      if (n >= 80 || s.x === undefined) continue;
      this._e.set(0, Math.PI / 2 - s.head, 0); this._q.setFromEuler(this._e);
      this._m.compose(this._v.set(s.x, s.y, s.z), this._q, this._s.set(1.6, 1.6, 1.6));
      this.sledMesh.setMatrixAt(n, this._m);
      this.putFig('sit', s.x, s.y + 0.2, s.z, Math.PI / 2 - s.head, 0, 0, s.col, MAN * 0.7);
      n++;
    }
    this.sledMesh.count = n; this.sledMesh.instanceMatrix.needsUpdate = true;
    for (const k in this.fig) { const f = this.fig[k]; f.o.count = f.j.count = f.n; }
  },

  // ---------- Himmel, Licht, Wetter ----------
  makeSky() {
    const geo = new THREE.SphereGeometry(1, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x5d9be0) }, hor: { value: new THREE.Color(0xdcecfa) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff3d0) }, sunAmt: { value: 1 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt; varying vec3 vDir; void main(){ float h = clamp(vDir.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.55)); if (vDir.y < 0.0) c = hor; float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0); c += sunCol * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.25) * sunAmt; gl_FragColor = vec4(c, 1.0); }',
    });
    this.sky = new THREE.Mesh(geo, this.skyMat);
    this.sky.scale.setScalar(20000); this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    // Sterne
    const sp = [];
    for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.3 + 0.1; sp.push(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.scale.setScalar(19000); this.stars.frustumCulled = false; this.scene.add(this.stars);
    // Wolken
    const cc = document.createElement('canvas'); cc.width = cc.height = 128;
    const cx = cc.getContext('2d');
    for (let i = 0; i < 14; i++) { const x = 30 + Math.random() * 68, y = 45 + Math.random() * 38, r = 18 + Math.random() * 22; const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.fillRect(0, 0, 128, 128); }
    const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace;
    this.clouds = [];
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, opacity: 0.8, fog: false }));
      s.position.set(Math.random() * WORLD * 1.4 - WORLD * 0.2, 3400 + Math.random() * 700, Math.random() * WORLD * 1.2 - WORLD * 0.3);
      const sc = 900 + Math.random() * 900; s.scale.set(sc, sc * 0.45, 1);
      this.scene.add(s); this.clouds.push(s);
    }
  },
  makeWeather() {
    const n = 4000, p = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) p[i] = Math.random();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.flakeBase = p.slice();
    this.flakes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, map: this.puffTex, transparent: true, depthWrite: false, opacity: 0.9 }));
    this.flakes.frustumCulled = false; this.flakes.visible = false;
    this.scene.add(this.flakes);
    this.flakeT = 0;
  },
  makeParticles() {
    const cap = 3000;
    const mk = (blend) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap * 4), 4));
      g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(cap), 1));
      const m = new THREE.ShaderMaterial({
        uniforms: { map: { value: this.puffTex }, scale: { value: 600 } }, transparent: true, depthWrite: false, blending: blend,
        vertexShader: 'attribute vec4 color; attribute float size; varying vec4 vC; uniform float scale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); }',
      });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false;
      this.scene.add(pts);
      return { pts, list: [], cap };
    };
    this.pSoft = mk(THREE.NormalBlending);
    this.pGlow = mk(THREE.AdditiveBlending);
  },
  emit(sys, p) { const s = sys === 'glow' ? this.pGlow : this.pSoft; if (s.list.length < s.cap) s.list.push(p); },
  puff(x, z, n = 12, size = 8, col = [1, 1, 1]) {
    const y = th(this.G, x, z);
    for (let i = 0; i < n; i++) this.emit('soft', { x: x + (Math.random() - 0.5) * 6, y: y + 1, z: z + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 14, vy: 4 + Math.random() * 10, vz: (Math.random() - 0.5) * 14, life: 1.5 + Math.random(), max: 2.5, size: size * (0.6 + Math.random() * 0.8), grow: 1.5, col, g: -4 });
  },
  sparkle(x, z) {
    const y = th(this.G, x, z) + 4;
    for (let i = 0; i < 40; i++) this.emit('glow', { x, y, z, vx: (Math.random() - 0.5) * 30, vy: 10 + Math.random() * 25, vz: (Math.random() - 0.5) * 30, life: 1 + Math.random(), max: 2, size: 3, col: [1, 0.85, 0.4], g: -25 });
  },
  firework(x, z) {
    const y = th(this.G, x, z) + 120 + Math.random() * 80;
    const col = pick([[1, 0.3, 0.3], [0.3, 0.8, 1], [1, 0.9, 0.3], [0.6, 1, 0.4], [1, 0.5, 1]]);
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2, v = 35 + Math.random() * 10;
      this.emit('glow', { x, y, z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v, vz: Math.sin(a) * Math.cos(e) * v, life: 1.6 + Math.random() * 0.6, max: 2.2, size: 6, col, g: -10, drag: 0.98 });
    }
  },
  updateParticles(dt) {
    const G = this.G;
    // Quellen
    if (G.speed > 0) {
      for (const b of G.buildings) {
        if (Math.random() > dt * 4) continue;
        const o = this.objs.get(b.id); if (!o) continue;
        const L = o.group.userData.lights || [];
        for (const [lx, ly, lz, sz] of L) {
          if (sz) continue;
          const v = new THREE.Vector3(lx, ly, lz).applyEuler(o.group.rotation).add(o.group.position);
          if (b.type === 'kanone') {
            if (G.season === 'winter' && G.temp <= 0 && (G.time > 1080 || G.time < 500)) for (let i = 0; i < 6; i++) { const d = new THREE.Vector3(1, 0.35, 0).applyEuler(o.group.rotation); this.emit('soft', { x: v.x, y: v.y, z: v.z, vx: d.x * 26 + (Math.random() - 0.5) * 6, vy: d.y * 26, vz: d.z * 26 + (Math.random() - 0.5) * 6, life: 1.8, max: 1.8, size: 2.5, grow: 2, col: [1, 1, 1], g: -9 }); }
          } else if (b.type !== 'flutlicht') this.emit('soft', { x: v.x, y: v.y, z: v.z, vx: 1.5, vy: 3, vz: 0.5, life: 4, max: 4, size: 3, grow: 2.5, col: [0.9, 0.9, 0.93], g: 0 });
        }
        if (b.type === 'schirmbar' && b.inside > 0 && Math.random() < 0.5) this.emit('glow', { x: b.x + (Math.random() - 0.5) * 12, y: b.y + 9, z: b.z + (Math.random() - 0.5) * 12, vx: 0, vy: 5, vz: 0, life: 1.5, max: 1.5, size: 2.5, col: pick([[1, 0.4, 0.5], [0.4, 0.7, 1], [1, 0.9, 0.3]]), g: 0 });
      }
    }
    for (const sys of [this.pSoft, this.pGlow]) {
      const P = sys.pts.geometry.attributes.position.array, C = sys.pts.geometry.attributes.color.array, S = sys.pts.geometry.attributes.size.array;
      let n = 0;
      for (const p of sys.list) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vy += (p.g || 0) * dt;
        if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; p.vz *= p.drag; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const a = clamp(p.life / p.max, 0, 1);
        P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z;
        C[n * 4] = p.col[0]; C[n * 4 + 1] = p.col[1]; C[n * 4 + 2] = p.col[2]; C[n * 4 + 3] = a * (sys === this.pSoft ? 0.85 : 1);
        S[n] = p.size * (1 + (1 - a) * (p.grow || 0));
        n++;
      }
      sys.list = sys.list.filter((p) => p.life > 0);
      sys.pts.geometry.setDrawRange(0, n);
      for (const k of ['position', 'color', 'size']) sys.pts.geometry.attributes[k].needsUpdate = true;
      sys.pts.material.uniforms.scale.value = this.H * 0.9;
    }
  },

  dayLight(t) {
    if (t < 490) return clamp((490 - t) / 40, 0, 1) * 0.2;
    if (t < 960) return 0;
    if (t < 1110) return (t - 960) / 150;
    return 1;
  },
  sunset(t) { return Math.max(0, 1 - Math.abs(t - 1020) / 75) + Math.max(0, 1 - Math.abs(t - 470) / 35) * 0.6; },
  updateLighting(dt) {
    const G = this.G, t = G.time, W = G.season === 'winter';
    const n = this.dayLight(t), ss = this.sunset(t);
    this.night = n;
    const cloudy = ['wolken', 'schnee', 'nebel', 'sturm', 'regen', 'gewitter'].includes(G.weather);
    const dim = cloudy ? 0.55 : 1;
    // Sonnenstand
    const dayF = clamp((t - 380) / (1080 - 380), 0, 1);
    const az = lerp(-1.9, 1.9, dayF);
    const el = Math.max(0.08, Math.sin(dayF * Math.PI) * (W ? 0.7 : 1.05));
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    const mix = (a, b, f) => a.clone().lerp(b, clamp(f, 0, 1));
    const C = (h) => new THREE.Color(h);
    let sunCol = mix(C(0xfff6e8), C(0xffb070), ss);
    let top = cloudy ? C(0x9aaabd) : C(0x4f8fdc), hor = cloudy ? C(0xd5dde6) : C(0xd8eaf8);
    if (!W && !cloudy) { top = C(0x3f86e0); hor = C(0xcfe6fb); }
    top = mix(top, C(0x6a6fb0), ss * 0.6); hor = mix(hor, C(0xf5b48c), ss * 0.8);
    top = mix(top, C(0x070b22), n); hor = mix(hor, C(0x1c2446), n);
    this.skyMat.uniforms.top.value.copy(top); this.skyMat.uniforms.hor.value.copy(hor);
    this.skyMat.uniforms.sunDir.value.copy(dir); this.skyMat.uniforms.sunCol.value.copy(sunCol);
    this.skyMat.uniforms.sunAmt.value = (1 - n) * (cloudy ? 0.25 : 1);
    this.stars.material.opacity = clamp((n - 0.4) * 1.6, 0, 1) * (cloudy ? 0.3 : 1);
    // Lichter
    const sunI = (1 - n) * 2.3 * dim + n * 0.25;
    this.sun.intensity = sunI;
    if (n > 0.6) { this.sun.color.set(0x8aa2ff); dir.set(-0.3, 0.8, 0.5).normalize(); } else this.sun.color.copy(sunCol);
    this.hemi.intensity = lerp(1.55, 0.35, n) * (cloudy ? 1.1 : 1);
    this.hemi.color.copy(mix(C(0xf0f6ff), C(0x3a4a8a), n));
    this.hemi.groundColor.copy(mix(C(W ? 0xb8bfca : 0x7a8a60), C(0x1a1f35), n));
    // Schatten folgen der Kamera
    const c = this.cam, R = clamp(c.dist * 0.95, 180, 1400);
    this.sun.position.set(c.x + dir.x * 2500, c.y + dir.y * 2500, c.z + dir.z * 2500);
    this.sun.target.position.set(c.x, c.y, c.z);
    const sc = this.sun.shadow.camera;
    if (sc.right !== R) { sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 100; sc.far = 6000; sc.updateProjectionMatrix(); }
    // Nebel
    const fogD = G.weather === 'nebel' ? 0.25 : G.weather === 'schnee' || G.weather === 'sturm' || G.weather === 'regen' ? 0.55 : 1;
    this.scene.fog.color.copy(hor);
    this.scene.fog.near = c.dist * 0.6 * fogD + 300 * fogD;
    this.scene.fog.far = (c.dist * 4 + 4500) * fogD;
    this.renderer.setClearColor(hor);
    // Fenster und Leuchten
    this.matWin.emissiveIntensity = 0.15 + n * 1.1;
    const nightOn = G.time >= LIFT_CLOSE && G.time < NIGHT_CLOSE + 30;
    this.root.traverse((o) => {
      if (o.userData.glow) o.material.opacity = n * 0.95;
      if (o.userData.pool) o.material.opacity = nightOn ? n * 0.9 : 0;
    });
    // Wolken
    for (const s of this.clouds) {
      s.position.x += dt * 8; if (s.position.x > WORLD * 1.3) s.position.x = -WORLD * 0.3;
      s.material.opacity = (cloudy ? 0.85 : 0.45) * (1 - n * 0.7);
      s.material.color.copy(mix(cloudy ? C(0xc8ced8) : C(0xffffff), C(0x2a3050), n));
    }
    // Niederschlag
    const snowing = G.weather === 'schnee' || G.weather === 'sturm' || G.weather === 'regen' || G.weather === 'gewitter';
    this.flakes.visible = snowing;
    if (snowing) {
      const rain = G.weather === 'regen' || G.weather === 'gewitter';
      const P = this.flakes.geometry.attributes.position.array, B = this.flakeBase;
      const box = clamp(c.dist * 1.1, 200, 1600), hgt = box * 0.8;
      this.flakeT += dt;
      const fall = rain ? 0.9 : G.weather === 'sturm' ? 0.35 : 0.12, wind = G.weather === 'sturm' ? 0.6 : 0.04;
      for (let i = 0; i < P.length; i += 3) {
        const yy = ((B[i + 1] - this.flakeT * fall * (0.6 + B[i] * 0.5)) % 1 + 1) % 1;
        const xx = ((B[i] + this.flakeT * wind + Math.sin(B[i + 2] * 20 + this.flakeT) * 0.004) % 1 + 1) % 1;
        P[i] = c.x + (xx - 0.5) * box * 2; P[i + 1] = c.y - hgt * 0.3 + yy * hgt; P[i + 2] = c.z + (B[i + 2] - 0.5) * box * 2;
      }
      this.flakes.geometry.attributes.position.needsUpdate = true;
      this.flakes.material.size = clamp(c.dist / 260, 1.2, 6) * (rain ? 0.7 : 1);
      this.flakes.material.color.set(rain ? 0xa9bfd8 : 0xffffff);
    }
  },

  // ---------- Kamera ----------
  updateCamera() {
    const c = this.cam;
    if (c.follow) {
      const s = c.follow;
      if (s.st === 'gone') c.follow = null;
      else { c.x += (s.x - c.x) * 0.15; c.z += (s.z - c.z) * 0.15; }
    }
    c.x = clamp(c.x, 200, WORLD - 200); c.z = clamp(c.z, 200, WORLD - 100);
    c.dist = clamp(c.dist, 60, 4200);
    c.pitch = clamp(c.pitch, 0.2, 1.45);
    const gy = th(this.G, c.x, c.z);
    c.y += (gy - c.y) * 0.25;
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    const px = c.x - Math.sin(c.yaw) * cp * c.dist, pz = c.z + Math.cos(c.yaw) * cp * c.dist;
    let py = c.y + sp * c.dist;
    const ground = th(this.G, px, pz) + 25;
    if (py < ground) py = ground;
    this.camera.position.set(px, py, pz);
    this.camera.lookAt(c.x, c.y, c.z);
    this.camera.near = Math.max(1.5, c.dist * 0.01);
    this.camera.far = 26000;
    this.camera.updateProjectionMatrix();
    this.sky.position.copy(this.camera.position); this.stars.position.copy(this.camera.position);
  },
  focus(x, z, dist) { this.cam.x = x; this.cam.z = z; if (dist) this.cam.dist = dist; this.cam.follow = null; },

  // Bodenpunkt unter Bildschirmkoordinate
  _ray: new THREE.Raycaster(), _ndc: new THREE.Vector2(),
  pickGround(px, py) {
    this._ndc.set(px / this.W * 2 - 1, -(py / this.H) * 2 + 1);
    this._ray.setFromCamera(this._ndc, this.camera);
    const o = this._ray.ray.origin, d = this._ray.ray.direction;
    let t = 0, step = Math.max(4, this.cam.dist * 0.004), prev = 0;
    for (let i = 0; i < 4000; i++) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (x < -500 || z < -500 || x > WORLD + 500 || z > WORLD + 500) { if (t > 30000) break; }
      else if (y <= th(this.G, x, z)) {
        let a = prev, b = t;
        for (let k = 0; k < 16; k++) { const m = (a + b) / 2; const mx = o.x + d.x * m, mz = o.z + d.z * m; if (o.y + d.y * m <= th(this.G, mx, mz)) b = m; else a = m; }
        const tt = (a + b) / 2;
        return { x: o.x + d.x * tt, z: o.z + d.z * tt, y: o.y + d.y * tt };
      }
      prev = t; t += step; step *= 1.004;
      if (t > 30000) break;
    }
    return null;
  },
  _pv: new THREE.Vector3(),
  toScreen(x, y, z) {
    const v = this._pv.set(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H, vis: v.z < 1 && v.z > -1 };
  },

  // ---------- Bauvorschau ----------
  clearGhost() {
    if (this.ghostGrp) { this.root.remove(this.ghostGrp); this.ghostGrp.traverse((o) => { if (o.geometry && !o.geometry.shared) o.geometry.dispose(); }); }
    this.ghostGrp = null;
  },
  strip(pts, width, color, opacity, lift = 0.8) {
    const G = this.G, pos = [], idx = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
      for (const s of [-1, 1]) { const x = pts[k].x + nx * s * width / 2, z = pts[k].z + nz * s * width / 2; pos.push(x, th(G, x, z) + lift, z); }
    }
    for (let k = 0; k < pts.length - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.renderOrder = 3;
    return m;
  },
  handleMesh(x, z, color, size) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 }));
    m.position.set(x, th(this.G, x, z) + size * 0.6, z); m.scale.setScalar(size); m.renderOrder = 10;
    return m;
  },
  showGhost(spec) {
    this.clearGhost();
    if (!spec) return;
    const grp = new THREE.Group(); this.ghostGrp = grp;
    const G = this.G, hs = clamp(this.cam.dist * 0.016, 3, 40);
    if (spec.kind === 'path') {
      const pl = spec.plan;
      const pts = pl && pl.pts && pl.pts.length ? pl.pts : spec.raw.map(([x, z]) => ({ x, z }));
      if (pts.length > 1) {
        const col = pl && pl.ok ? (pl.type === 'piste' ? DIFF[pl.diff].hex : pl.type === 'trail' ? 0x8a5a33 : 0x9aa4ae) : pl ? 0xd03030 : 0x3070d0;
        grp.add(this.strip(pts, spec.width, col, 0.45));
        grp.add(this.strip(pts, Math.min(3, spec.width * 0.15), 0xffffff, 0.8, 1.2));
      }
      if (spec.ctrl) spec.ctrl.forEach(([x, z], i) => grp.add(this.handleMesh(x, z, i === 0 ? 0x2f9d6a : i === spec.ctrl.length - 1 ? 0xd6453a : 0xffffff, hs * (i === 0 || i === spec.ctrl.length - 1 ? 1.2 : 0.9))));
    } else if (spec.kind === 'lift') {
      const pl = spec.plan, ok = pl ? pl.ok : true;
      const a = spec.a, b = spec.b || spec.a;
      const ya = th(G, a.x, a.z) + 12, yb = th(G, b.x, b.z) + 12;
      const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, ya, a.z), new THREE.Vector3(b.x, yb, b.z)]);
      const line = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: ok ? 0x1f9a4a : 0xd03030, dashSize: 10, gapSize: 6, depthTest: false }));
      line.computeLineDistances(); line.renderOrder = 9; grp.add(line);
      grp.add(this.strip([{ x: a.x, z: a.z }, { x: b.x, z: b.z }], 6, ok ? 0x2fbf6a : 0xd03030, 0.35));
      grp.add(this.handleMesh(a.x, a.z, 0x2f9d6a, hs * 1.2));
      if (spec.b) grp.add(this.handleMesh(b.x, b.z, 0xd6453a, hs * 1.2));
    } else if (spec.kind === 'building') {
      const pl = spec.plan;
      const m = this.model('b-' + pl.type, () => makeBuilding(pl.type));
      const mat = new THREE.MeshBasicMaterial({ color: pl.ok ? 0x6fdc8c : 0xff6a5a, transparent: true, opacity: 0.55, depthWrite: false });
      grp.add(this.instModel(m, pl.x, th(G, pl.x, pl.z), pl.z, pl.rot, { mat, ghost: true }));
      const d = BUILDINGS[pl.type];
      const corners = rectCorners({ x: pl.x, z: pl.z, w: d.w, d: d.d, rot: pl.rot });
      const pts = [...corners, corners[0]].map(([x, z]) => new THREE.Vector3(x, th(G, x, z) + 0.8, z));
      const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: pl.ok ? 0x1f9a4a : 0xd03030, depthTest: false }));
      ln.renderOrder = 9; grp.add(ln);
      if (BUILDINGS[pl.type].radius) grp.add(this.ringMesh(pl.x, pl.z, BUILDINGS[pl.type].radius, 0x58b4ff));
    } else if (spec.kind === 'sel') {
      const o = spec.obj;
      if (o.kind === 'path') grp.add(this.strip(o.pts, o.width + 6, 0xffc400, 0.35));
      else if (o.kind === 'building') {
        const d = BUILDINGS[o.type];
        grp.add(this.ringMesh(o.x, o.z, Math.max(d.w, d.d) * 0.75 + 3, 0xffc400));
        if (d.radius) grp.add(this.ringMesh(o.x, o.z, bDef(o).radius, 0x58b4ff));
      } else if (o.kind === 'lift') {
        grp.add(this.ringMesh(o.a.x, o.a.z, 16, 0xffc400)); grp.add(this.ringMesh(o.b.x, o.b.z, 16, 0xffc400));
      } else if (o.kind === 'parcel') {
        const r = parcelRect(o.p), pts = [];
        for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1], [r.x0, r.z0]]) {
          const prev = pts.length ? pts[pts.length - 1] : null;
          if (prev) for (let f = 0.05; f < 1; f += 0.05) { const xx = lerp(prev.x, x, f), zz = lerp(prev.z, z, f); pts.push(new THREE.Vector3(xx, th(G, xx, zz) + 3, zz)); }
          pts.push(new THREE.Vector3(x, th(G, x, z) + 3, z));
        }
        const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffc400, depthTest: false }));
        ln.renderOrder = 9; grp.add(ln);
      }
    }
    this.root.add(grp);
  },
  ringMesh(x, z, R, color) {
    const pts = [];
    for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2, xx = x + Math.cos(a) * R, zz = z + Math.sin(a) * R; pts.push(new THREE.Vector3(xx, th(this.G, xx, zz) + 1.5, zz)); }
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }));
    ln.renderOrder = 9;
    return ln;
  },

  // ---------- Bild ----------
  frame(dt) {
    if (!this.G) return;
    this.onSeason();
    this.updateCamera();
    this.updateLighting(dt);
    this.updateDynamic();
    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);
  },
};
