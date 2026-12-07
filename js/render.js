'use strict';
// Darstellung: Kamera, Gelände-Kacheln (gecacht), Objekte, Licht, Wetter

const CH = 8, NC = N / CH;
const ZOFF = BASE_ALT * HZ;
// Weltpixel aus Kachelkoordinaten + Höhe in Metern
const projX = (wx, wy) => (wx - wy) * (TW / 2);
const projY = (wx, wy, zm) => (wx + wy) * (TH / 2) - (zm - BASE_ALT) * HZ;
// Höhe bereits in Pixeln (z = Meter * HZ)
const projYp = (wx, wy, zp) => (wx + wy) * (TH / 2) - zp + ZOFF;

const View = {
  cv: null, ctx: null, W: 0, H: 0, dpr: 1,
  cam: { x: 0, y: 0, zoom: 0.5 },
  chunks: [], G: null,
  VX: null, VY: null, light: null, slope: null,
  ghost: null, sel: null, parts: [], flakes: [], lm: null, lmCtx: null,
  mtn: null, stars: null, frame: 0,

  init(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.lm = document.createElement('canvas'); this.lmCtx = this.lm.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    for (let i = 0; i < 220; i++) this.flakes.push({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, p: Math.random() * 6 });
    this.stars = []; for (let i = 0; i < 90; i++) this.stars.push([Math.random(), Math.random() * 0.6, Math.random()]);
  },
  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    this.cv.style.width = this.W + 'px'; this.cv.style.height = this.H + 'px';
    this.lm.width = Math.ceil(this.W / 2); this.lm.height = Math.ceil(this.H / 2);
    this.mtn = null;
  },

  setGame(G) {
    this.G = G;
    const VX = new Float32Array(VN * VN), VY = new Float32Array(VN * VN);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { VX[j * VN + i] = projX(i, j); VY[j * VN + i] = projY(i, j, G.H[j * VN + i]); }
    this.VX = VX; this.VY = VY;
    const L = [0.18, 0.62, 0.76]; const ll = Math.hypot(...L);
    this.light = new Float32Array(N * N); this.slope = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [gx, gy] = tileGrad(G, x, y);
      const nl = Math.hypot(gx, gy, 1);
      const dot = (-gx * L[0] - gy * L[1] + L[2]) / (nl * ll);
      this.light[idx(x, y)] = dot;
      this.slope[idx(x, y)] = Math.hypot(gx, gy);
    }
    this.chunks = [];
    for (let cy = 0; cy < NC; cy++) for (let cx = 0; cx < NC; cx++) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let j = cy * CH; j <= cy * CH + CH; j++) for (let i = cx * CH; i <= cx * CH + CH; i++) {
        const k = j * VN + i; x0 = Math.min(x0, VX[k]); x1 = Math.max(x1, VX[k]); y0 = Math.min(y0, VY[k]); y1 = Math.max(y1, VY[k]);
      }
      y0 -= 58; x0 -= 18; x1 += 18; y1 += 6;
      if (cx === NC - 1 || cy === NC - 1) y1 += (BASE_ALT - 760) * HZ + 20;
      this.chunks.push({ cx, cy, x0, y0, x1, y1, cv: null, scale: 0, dirty: true });
    }
    this.chunks.sort((a, b) => (a.cx + a.cy) - (b.cx + b.cy) || a.cx - b.cx);
    this.parts = [];
    this.valleyTiles = null;
  },
  invalidateAll() { for (const c of this.chunks) c.dirty = true; },
  invalidateTiles(tiles) {
    for (const t of tiles) {
      const x = t % N, y = Math.floor(t / N);
      for (const c of this.chunks) {
        if (x >= c.cx * CH - 1 && x <= c.cx * CH + CH && y >= c.cy * CH - 1 && y <= c.cy * CH + CH) c.dirty = true;
      }
    }
  },

  // ---------- Kamera ----------
  toScreen(wx, wy) { const c = this.cam; return [(wx - c.x) * c.zoom + this.W / 2, (wy - c.y) * c.zoom + this.H / 2]; },
  toWorld(px, py) { const c = this.cam; return [(px - this.W / 2) / c.zoom + c.x, (py - this.H / 2) / c.zoom + c.y]; },
  centerOnTile(x, y) { const G = this.G; this.cam.x = projX(x, y); this.cam.y = projY(x, y, hAt(G, x, y)); this.clampCam(); },
  clampCam() {
    const c = this.cam;
    c.zoom = clamp(c.zoom, 0.14, 2.6);
    c.x = clamp(c.x, -N * TW / 2, N * TW / 2);
    c.y = clamp(c.y, -1300 * HZ, N * TH + 100);
  },
  zoomAt(px, py, f) {
    const [wx, wy] = this.toWorld(px, py);
    this.cam.zoom = clamp(this.cam.zoom * f, 0.14, 2.6);
    const [wx2, wy2] = this.toWorld(px, py);
    this.cam.x += wx - wx2; this.cam.y += wy - wy2;
    this.clampCam();
  },

  // Kachel unter Bildschirmpunkt
  pickTile(px, py) {
    const [wx, wy] = this.toWorld(px, py);
    const VX = this.VX, VY = this.VY;
    for (let s = 2 * N - 2; s >= 0; s--) {
      for (let x = Math.max(0, s - N + 1); x <= Math.min(N - 1, s); x++) {
        const y = s - x;
        const a = y * VN + x, b = a + 1, c = a + VN + 1, d = a + VN;
        const ax = VX[a], bx = VX[b], cx = VX[c], dx = VX[d];
        if (wx < dx || wx > bx) continue;
        const ay = VY[a], by = VY[b], cy = VY[c], dy = VY[d];
        if (wy < Math.min(ay, by, dy) || wy > Math.max(cy, by, dy)) continue;
        if (inQuad(wx, wy, ax, ay, bx, by, cx, cy, dx, dy)) return idx(x, y);
      }
    }
    return -1;
  },

  // ---------- Gelände ----------
  tileColor(t) {
    const G = this.G;
    const x = t % N, y = Math.floor(t / N);
    const L = this.light[t], sl = this.slope[t];
    const b = clamp(0.62 + L * 0.42, 0.45, 1.06);
    const h = tH(G, t);
    const n = (hash01(x, y, 3) - 0.5) * 0.05;
    let r, g, bl;
    const pm = G.pisteMap[t];
    const rock = sl > 1.0 && !pm ? clamp((sl - 1.0) * 2.2, 0, 0.6) * (0.75 + hash01(x, y, 4) * 0.25) : 0;
    // Schnee
    const sh = [150, 172, 210], li = [251, 253, 255];
    const k = clamp(b + n, 0, 1.05);
    r = lerp(sh[0], li[0], k); g = lerp(sh[1], li[1], k); bl = lerp(sh[2], li[2], k);
    if (h > 1900) { const f = clamp((h - 1900) / 600, 0, 0.12); r -= 30 * f; g -= 15 * f; }
    if (rock) {
      const rc = [138 * b + 18, 132 * b + 18, 134 * b + 26];
      r = lerp(r, rc[0], rock); g = lerp(g, rc[1], rock); bl = lerp(bl, rc[2], rock);
    }
    const f = G.vflag[t];
    if (f === 3) { r = 168 * b; g = 160 * b; bl = 156 * b; }
    else if (f === 2) { r = lerp(r, 236, 0.3); g = lerp(g, 232, 0.3); bl = lerp(bl, 228, 0.3); }
    else if (f === 1 && !pm) { r = lerp(r, 252, 0.25); g = lerp(g, 246, 0.25); bl = lerp(bl, 236, 0.25); }
    if (pm) {
      const tint = DIFF[pm].tint;
      const gr = G.groom[t];
      r = lerp(r, 255, 0.25); g = lerp(g, 255, 0.25); bl = lerp(bl, 255, 0.25);
      r = lerp(r, tint[0], 0.09); g = lerp(g, tint[1], 0.09); bl = lerp(bl, tint[2], 0.09);
      if (gr < 0.5) { r -= (0.5 - gr) * 20; g -= (0.5 - gr) * 16; bl -= (0.5 - gr) * 8; }
    }
    // zu wenig Schnee
    if (f !== 3) {
      const sd = snowDepth(G, t);
      if (sd < 18) {
        const m = clamp((18 - sd) / 18, 0, 0.7) * (0.5 + hash01(x, y, 9) * 0.5);
        r = lerp(r, 128 * b, m); g = lerp(g, 132 * b, m); bl = lerp(bl, 92 * b, m);
      }
    }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (bl | 0) + ')';
  },

  tilePath(ctx, x, y) {
    const VX = this.VX, VY = this.VY, a = y * VN + x;
    ctx.beginPath();
    ctx.moveTo(VX[a], VY[a]); ctx.lineTo(VX[a + 1], VY[a + 1]); ctx.lineTo(VX[a + VN + 1], VY[a + VN + 1]); ctx.lineTo(VX[a + VN], VY[a + VN]);
    ctx.closePath();
  },
  // Punkt innerhalb einer Kachel (fx, fy in 0..1) in Weltpixeln
  tilePt(x, y, fx, fy) {
    const G = this.G;
    const wx = x + fx, wy = y + fy;
    return [projX(wx, wy), projY(wx, wy, hAt(G, wx, wy))];
  },

  renderChunk(c, scale) {
    const G = this.G;
    const w = Math.ceil((c.x1 - c.x0) * scale), h = Math.ceil((c.y1 - c.y0) * scale);
    if (!c.cv || c.cv.width !== w || c.cv.height !== h) { c.cv = document.createElement('canvas'); c.cv.width = w; c.cv.height = h; }
    const ctx = c.cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(scale, 0, 0, scale, -c.x0 * scale, -c.y0 * scale);
    ctx.lineJoin = 'round';
    const X0 = c.cx * CH, Y0 = c.cy * CH;
    const hair = 0.9 / scale + 0.4;
    for (let s = 0; s <= 2 * CH - 2; s++) {
      for (let dx = Math.max(0, s - CH + 1); dx <= Math.min(CH - 1, s); dx++) {
        const x = X0 + dx, y = Y0 + s - dx, t = idx(x, y);
        const col = this.tileColor(t);
        this.tilePath(ctx, x, y);
        ctx.fillStyle = col; ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = hair; ctx.stroke();
        this.tileDetail(ctx, x, y, t);
      }
    }
    // Ränder (Diorama)
    if (c.cx === NC - 1 || c.cy === NC - 1) this.drawSkirt(ctx, c);
    // Pistenmarkierungen und Bäume
    const items = [];
    for (let y = Y0; y < Y0 + CH; y++) for (let x = X0; x < X0 + CH; x++) {
      const t = idx(x, y);
      const nt = G.trees[t];
      for (let k = 0; k < nt; k++) {
        const fx = 0.2 + hash01(x, y, k * 2 + 1) * 0.6, fy = 0.2 + hash01(x, y, k * 2 + 2) * 0.6;
        items.push([x + fx + y + fy, 0, x + fx, y + fy, (hash01(x, y, k + 7) * 8) | 0]);
      }
      const pm = G.pisteMap[t];
      if (pm && hash01(x, y, 5) < 0.6) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (inMap(nx, ny) && !G.pisteMap[idx(nx, ny)]) {
            items.push([x + y + 1 + dx * 0.4 + dy * 0.4, 1, x + 0.5 + dx * 0.42, y + 0.5 + dy * 0.42, pm]);
            break;
          }
        }
      }
    }
    items.sort((a, b) => a[0] - b[0]);
    for (const it of items) {
      const px = projX(it[2], it[3]), py = projY(it[2], it[3], hAt(G, it[2], it[3]));
      if (it[1] === 0) drawSprite(ctx, treeSprite(it[4], scale), px, py);
      else {
        ctx.fillStyle = DIFF[it[4]].col; ctx.fillRect(px - 1, py - 11, 2.2, 11);
        ctx.fillStyle = it[4] === 3 ? '#f2c230' : '#fff'; ctx.fillRect(px - 1, py - 8, 2.2, 1.6);
      }
    }
    c.scale = scale; c.dirty = false;
  },

  tileDetail(ctx, x, y, t) {
    const G = this.G;
    if (G.pisteMap[t]) {
      const g = G.groom[t];
      if (g > 0.8) {
        ctx.strokeStyle = 'rgba(140,160,200,0.22)'; ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (const f of [0.25, 0.5, 0.75]) {
          const [ax, ay] = this.tilePt(x, y, f, 0.02), [bx, by] = this.tilePt(x, y, 0.98, 1 - f + 0.02);
          ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
          const [cx, cy] = this.tilePt(x, y, 0.02, f), [dx, dy] = this.tilePt(x, y, 1 - f + 0.02, 0.98);
          ctx.moveTo(cx, cy); ctx.lineTo(dx, dy);
        }
        ctx.stroke();
      } else if (g < 0.45) {
        for (let k = 0; k < 3; k++) {
          const [px, py] = this.tilePt(x, y, 0.2 + hash01(x, y, 30 + k) * 0.6, 0.2 + hash01(x, y, 40 + k) * 0.6);
          ctx.fillStyle = 'rgba(120,140,180,0.28)';
          ctx.beginPath(); ctx.ellipse(px, py + 1.2, 6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath(); ctx.ellipse(px - 1, py - 0.5, 5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (G.vflag[t] === 3) {
      // Straße: Fahrspuren
      const [ax, ay] = this.tilePt(x, y, y === 43 ? 0 : 0.5, y === 43 ? 0.5 : 0);
      const [bx, by] = this.tilePt(x, y, y === 43 ? 1 : 0.5, y === 43 ? 0.5 : 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
    } else if (this.slope[t] < 0.9 && hash01(x, y, 77) < 0.12 && G.vflag[t] < 2) {
      // Schneeverwehung / Glitzer
      const [px, py] = this.tilePt(x, y, 0.3 + hash01(x, y, 1) * 0.4, 0.3 + hash01(x, y, 2) * 0.4);
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(px, py, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  },

  drawSkirt(ctx, c) {
    const G = this.G, VX = this.VX, VY = this.VY;
    const bot = (BASE_ALT - 760) * HZ;
    const face = (i0, j0, i1, j1, col) => {
      const a = j0 * VN + i0, b = j1 * VN + i1;
      ctx.beginPath(); ctx.moveTo(VX[a], VY[a]); ctx.lineTo(VX[b], VY[b]);
      ctx.lineTo(VX[b], projY(i1, j1, BASE_ALT) + bot); ctx.lineTo(VX[a], projY(i0, j0, BASE_ALT) + bot); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke();
      // Schneekante & Schichten
      ctx.strokeStyle = '#f7fafd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(VX[a], VY[a] + 1); ctx.lineTo(VX[b], VY[b] + 1); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 2;
      for (let k = 1; k < 4; k++) {
        const o = k * 26 + (k * 7) % 5;
        ctx.beginPath(); ctx.moveTo(VX[a], projY(i0, j0, BASE_ALT) + o); ctx.lineTo(VX[b], projY(i1, j1, BASE_ALT) + o); ctx.stroke();
      }
    };
    const X0 = c.cx * CH, Y0 = c.cy * CH;
    for (let k = 0; k < CH; k++) {
      if (c.cx === NC - 1) face(N, Y0 + k, N, Y0 + k + 1, '#7a5a40');
      if (c.cy === NC - 1) face(X0 + k, N, X0 + k + 1, N, '#97735a');
    }
    void G;
  },

  // ---------- Zeichnen ----------
  draw(G, dtReal) {
    this.frame++;
    const ctx = this.ctx, dpr = this.dpr, cam = this.cam;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawSky(ctx, G);
    const sc = cam.zoom * dpr;
    ctx.setTransform(sc, 0, 0, sc, dpr * (this.W / 2 - cam.x * cam.zoom), dpr * (this.H / 2 - cam.y * cam.zoom));
    ctx.imageSmoothingEnabled = true;
    // sichtbarer Bereich
    const [vx0, vy0] = this.toWorld(0, 0), [vx1, vy1] = this.toWorld(this.W, this.H);
    this.vis = [vx0 - 80, vy0 - 120, vx1 + 80, vy1 + 120];
    const bucket = Math.min(2, scaleBucket(sc));
    let budget = 3;
    for (const c of this.chunks) {
      if (c.x1 < vx0 || c.x0 > vx1 || c.y1 < vy0 || c.y0 > vy1) continue;
      if ((c.dirty || c.scale !== bucket) && (budget > 0 || !c.cv)) { this.renderChunk(c, bucket); budget--; }
      if (c.cv) ctx.drawImage(c.cv, c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
    }
    this.drawGroundOverlays(ctx, G);
    this.drawObjects(ctx, G, sc);
    this.drawCables(ctx, G, sc);
    this.updateParticles(ctx, G, dtReal);
    // Bildschirm-Effekte
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawNight(ctx, G);
    this.drawWeather(ctx, G, dtReal);
  },

  inView(x, y) { const v = this.vis; return x > v[0] && x < v[2] && y > v[1] && y < v[3]; },

  dayLight(t) {
    // 0 = Tag, 1 = Nacht
    if (t < 500) return clamp((500 - t) / 50, 0, 1) * 0.3;
    if (t < 960) return 0;
    if (t < 1110) return (t - 960) / 150;
    return 1;
  },
  sunset(t) { return Math.max(0, 1 - Math.abs(t - 1020) / 75) + Math.max(0, 1 - Math.abs(t - 470) / 35) * 0.7; },

  drawSky(ctx, G) {
    const W = this.W, H = this.H, t = G.time;
    const n = this.dayLight(t), ss = this.sunset(t);
    const mix = (a, b, f) => a.map((v, i) => lerp(v, b[i], f));
    let top = [112, 172, 230], bot = [214, 236, 250];
    if (G.weather === 'nebel' || G.weather === 'wolken' || G.weather === 'schnee' || G.weather === 'sturm') { top = [150, 170, 196]; bot = [214, 224, 236]; }
    top = mix(top, [96, 104, 170], ss * 0.6); bot = mix(bot, [250, 180, 140], ss * 0.8);
    top = mix(top, [10, 16, 44], n); bot = mix(bot, [38, 48, 92], n);
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgb(' + top.map((v) => v | 0) + ')'); gr.addColorStop(1, 'rgb(' + bot.map((v) => v | 0) + ')');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    if (n > 0.3) {
      ctx.fillStyle = '#fff';
      for (const [x, y, b] of this.stars) { ctx.globalAlpha = (n - 0.3) * (0.4 + 0.6 * Math.abs(Math.sin(this.frame * 0.02 + b * 10))); ctx.fillRect(x * W, y * H, 1.4, 1.4); }
      ctx.globalAlpha = 1;
      ellipse(ctx, W * 0.82, H * 0.12, 16, 16, 'rgba(255,250,225,' + (n * 0.9) + ')');
    } else if (G.weather === 'sonne' || G.weather === 'foehn') {
      const sx = W * (0.15 + clamp((t - 450) / 700, 0, 1) * 0.7), sy = H * 0.1 + Math.abs(t - 780) / 330 * H * 0.12;
      const g2 = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
      g2.addColorStop(0, 'rgba(255,250,220,0.95)'); g2.addColorStop(0.15, 'rgba(255,240,190,0.6)'); g2.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = g2; ctx.fillRect(sx - 90, sy - 90, 180, 180);
    }
    // ferne Berge (Parallaxe)
    const cam = this.cam;
    for (let layer = 0; layer < 2; layer++) {
      const par = layer ? 0.08 : 0.04;
      const base = H * (layer ? 0.42 : 0.34) - (cam.y * cam.zoom) * par * 0.5 - 40;
      const off = -cam.x * cam.zoom * par;
      let col = layer ? [178, 194, 220] : [200, 212, 232];
      col = mix(col, [36, 44, 84], n * 0.9); col = mix(col, [210, 160, 170], ss * 0.35);
      ctx.fillStyle = 'rgb(' + col.map((v) => v | 0) + ')';
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = -10; x <= W + 10; x += 10) {
        const u = (x - off) / (layer ? 260 : 420);
        const hh = Math.abs(Math.sin(u * 1.3 + layer)) * 60 + Math.abs(Math.sin(u * 3.1 + 2)) * 28 + Math.sin(u * 7.7) * 6;
        ctx.lineTo(x, base - hh);
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      // Schneekappen
      ctx.fillStyle = 'rgba(255,255,255,' + (0.35 * (1 - n)) + ')';
      ctx.fill();
    }
  },

  drawGroundOverlays(ctx, G) {
    // Zauberteppich-Bänder und Schlepplift-Spuren
    for (const l of G.lifts) {
      const def = LIFTS[l.type]; if (!def.ground) continue;
      const g = l.g;
      const steps = Math.ceil(g.len * 2);
      ctx.beginPath();
      for (let k = 0; k <= steps; k++) {
        const f = k / steps, x = g.ax + (g.bx - g.ax) * f, y = g.ay + (g.by - g.ay) * f;
        const px = projX(x - g.dy * 0.14, y + g.dx * 0.14), py = projY(x - g.dy * 0.14, y + g.dx * 0.14, hAt(G, x, y));
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.strokeStyle = l.type === 'teppich' ? '#4a5260' : 'rgba(170,190,220,0.8)'; ctx.lineWidth = l.type === 'teppich' ? 9 : 5; ctx.lineCap = 'round'; ctx.stroke();
      if (l.type === 'teppich') { ctx.strokeStyle = def.color; ctx.lineWidth = 2; ctx.stroke(); }
    }
    // Auswahl
    const sel = this.sel;
    if (sel && !sel.removed) {
      let tiles = [];
      if (sel.kind === 'piste') tiles = sel.area;
      else if (sel.kind === 'building') { const d = BUILDINGS[sel.type]; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) tiles.push(idx(sel.x + x, sel.y + y)); }
      else if (sel.kind === 'lift') tiles = [sel.a, sel.b];
      this.fillTiles(ctx, tiles, 'rgba(255,210,60,0.28)', 'rgba(255,190,0,0.9)');
      if (sel.kind === 'building' && (sel.type === 'kanone' || sel.type === 'flutlicht')) {
        const r = BUILDINGS[sel.type].radius;
        const rt = [];
        for (let y = sel.y - r; y <= sel.y + r; y++) for (let x = sel.x - r; x <= sel.x + r; x++) if (inMap(x, y) && Math.hypot(x - sel.x, y - sel.y) <= r + 0.3) rt.push(idx(x, y));
        this.fillTiles(ctx, rt, 'rgba(120,200,255,0.18)');
      }
    }
    // Talboden zeigen, solange ein Lift oder Talgebäude gebaut wird
    const tool = UI.tool;
    if (tool && (tool.kind === 'lift' || (tool.kind === 'building' && BUILDINGS[tool.type].valley))) {
      if (!this.valleyTiles) { this.valleyTiles = []; for (let t = 0; t < N * N; t++) if (G.vflag[t] === 1) this.valleyTiles.push(t); }
      const a = 0.16 + Math.sin(performance.now() / 300) * 0.06;
      this.fillTiles(ctx, this.valleyTiles, 'rgba(90,200,120,' + a + ')', 'rgba(40,140,70,0.7)');
    }
    // Bauvorschau
    const gh = this.ghost;
    if (gh) {
      if (gh.kind === 'piste' && gh.plan) {
        const p = gh.plan;
        const col = p.ok ? DIFF[p.diff].tint : [200, 40, 40];
        this.fillTiles(ctx, p.area.length ? p.area : p.center, 'rgba(' + col + ',0.28)');
        this.fillTiles(ctx, p.center, 'rgba(' + col + ',0.45)');
        if (p.center.length > 1) {
          ctx.beginPath();
          p.center.forEach((t, k) => { const x = tCX(t), y = tCY(t); const px = projX(x, y), py = projY(x, y, tH(G, t)); if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
          ctx.strokeStyle = p.ok ? DIFF[p.diff].col : '#c33'; ctx.lineWidth = 3; ctx.setLineDash([8, 5]); ctx.stroke(); ctx.setLineDash([]);
          // Pfeil am Ende
          const e = p.center[p.center.length - 1];
          ellipse(ctx, projX(tCX(e), tCY(e)), projY(tCX(e), tCY(e), tH(G, e)), 6, 3, p.ok ? DIFF[p.diff].col : '#c33');
        }
      } else if (gh.kind === 'drag') {
        this.fillTiles(ctx, gh.tiles, 'rgba(255,255,255,0.35)', 'rgba(60,90,140,0.6)');
      } else if (gh.kind === 'lift') {
        const ok = gh.plan ? gh.plan.ok : true;
        const a = gh.a, b = gh.plan ? gh.plan.b : gh.b;
        this.fillTiles(ctx, [a], ok ? 'rgba(80,200,120,0.5)' : 'rgba(220,60,60,0.5)');
        if (b !== undefined && b >= 0) {
          const aa = gh.plan ? gh.plan.a : a;
          this.fillTiles(ctx, [b], ok ? 'rgba(80,200,120,0.5)' : 'rgba(220,60,60,0.5)');
          const def = LIFTS[gh.type];
          const za = tH(G, aa) * HZ + def.pylonH * 0.8 + 10, zb = tH(G, b) * HZ + def.pylonH * 0.8 + 10;
          ctx.beginPath(); ctx.moveTo(projX(tCX(aa), tCY(aa)), projYp(tCX(aa), tCY(aa), za)); ctx.lineTo(projX(tCX(b), tCY(b)), projYp(tCX(b), tCY(b), zb));
          ctx.strokeStyle = ok ? '#2a8a4a' : '#c33'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.stroke(); ctx.setLineDash([]);
        }
      } else if (gh.kind === 'building' && gh.plan) {
        const d = BUILDINGS[gh.plan.type], tiles = [];
        for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (inMap(gh.plan.x + x, gh.plan.y + y)) tiles.push(idx(gh.plan.x + x, gh.plan.y + y));
        this.fillTiles(ctx, tiles, gh.plan.ok ? 'rgba(80,200,120,0.4)' : 'rgba(220,60,60,0.45)');
      }
    }
  },
  fillTiles(ctx, tiles, fill, stroke) {
    ctx.fillStyle = fill;
    for (const t of tiles) { this.tilePath(ctx, t % N, Math.floor(t / N)); ctx.fill(); }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = 1.5;
      const set = new Set(tiles);
      const VX = this.VX, VY = this.VY;
      ctx.beginPath();
      for (const t of tiles) {
        const x = t % N, y = Math.floor(t / N), a = y * VN + x;
        if (!set.has(t - N) || y === 0) { ctx.moveTo(VX[a], VY[a]); ctx.lineTo(VX[a + 1], VY[a + 1]); }
        if (!set.has(t + 1) || x === N - 1) { ctx.moveTo(VX[a + 1], VY[a + 1]); ctx.lineTo(VX[a + VN + 1], VY[a + VN + 1]); }
        if (!set.has(t + N) || y === N - 1) { ctx.moveTo(VX[a + VN + 1], VY[a + VN + 1]); ctx.lineTo(VX[a + VN], VY[a + VN]); }
        if (!set.has(t - 1) || x === 0) { ctx.moveTo(VX[a + VN], VY[a + VN]); ctx.lineTo(VX[a], VY[a]); }
      }
      ctx.stroke();
    }
  },

  drawObjects(ctx, G, sc) {
    const list = [];
    const bucket = scaleBucket(sc);
    const add = (d, fn) => list.push([d, fn]);
    for (const d of G.decor) {
      const x = d.x, y = d.y, px = projX(x, y), py = projY(x, y, tileH(G, x, y));
      if (!this.inView(px, py)) continue;
      add(x + y + 1.5, () => drawSprite(ctx, decorSprite(d, bucket), px, py));
    }
    const ghostB = this.ghost && this.ghost.kind === 'building' && this.ghost.plan ? this.ghost.plan : null;
    const bl = G.buildings.slice();
    for (const b of bl) {
      const d = BUILDINGS[b.type];
      const px = projX(b.x, b.y), py = projY(b.x, b.y, b.base);
      if (!this.inView(px, py)) continue;
      add(b.x + b.y + d.w + d.h - 1, () => this.drawBuilding(ctx, G, b, px, py, bucket, 1));
    }
    if (ghostB) {
      const d = BUILDINGS[ghostB.type];
      const base = ghostB.base || tileH(G, ghostB.x, ghostB.y);
      const px = projX(ghostB.x, ghostB.y), py = projY(ghostB.x, ghostB.y, base);
      add(ghostB.x + ghostB.y + d.w + d.h - 1, () => this.drawBuilding(ctx, G, { type: ghostB.type, x: ghostB.x, y: ghostB.y, base, low: ghostB.low || base }, px, py, bucket, 0.6));
    }
    for (const l of G.lifts) {
      const def = LIFTS[l.type];
      for (const [t, top] of [[l.a, false], [l.b, true]]) {
        const x = t % N, y = Math.floor(t / N);
        const px = projX(x, y), py = projY(x, y, tH(G, t));
        if (!this.inView(px, py)) continue;
        add(x + y + 1, () => drawSprite(ctx, stationSprite(l.type, top, bucket), px, py));
      }
      if (!def.ground || l.type === 'schlepp') {
        for (const s of l.supports) {
          if (s.station) continue;
          const px = projX(s.x, s.y), gy = projYp(s.x, s.y, s.ground), ty = projYp(s.x, s.y, s.z);
          if (!this.inView(px, gy)) continue;
          add(s.x + s.y, () => {
            ctx.fillStyle = 'rgba(70,90,130,0.2)'; ctx.beginPath(); ctx.ellipse(px + 3, gy, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = C.metalD; ctx.fillRect(px - 1.8, ty, 3.6, gy - ty);
            ctx.fillStyle = C.metal; ctx.fillRect(px - 1.8, ty, 1.6, gy - ty);
            ctx.fillStyle = def.color; ctx.fillRect(px - 10, ty - 2, 20, 3);
          });
        }
      }
    }
    // Skifahrer
    for (const s of G.skiers) {
      if (s.st === 'inside' || s.st === 'gone') continue;
      const l = s.st === 'ride' ? G.byId.get(s.lid) : null;
      if (l && !LIFTS[l.type].ground) continue; // werden mit dem Sessel gezeichnet
      const px = projX(s.x, s.y), py = projY(s.x, s.y, hAt(G, s.x, s.y));
      if (!this.inView(px, py)) continue;
      let pose = 'ski', face = s.face || 1;
      if (s.st === 'walk') pose = (Math.floor(s.walkPhase) % 2) ? 'walk' : 'walk2';
      else if (s.st === 'queue' || s.st === 'ride' || s.st === 'idle') pose = 'stand';
      else if (s.st === 'fallen' || s.st === 'buried') pose = 'fallen';
      const ci = SKIER_COLORS.indexOf(s.col);
      add(s.x + s.y, () => {
        if (s.st === 'buried') { ellipse(ctx, px, py - 2, 9, 4, '#fff'); ctx.fillStyle = '#e2543f'; ctx.fillRect(px - 1, py - 12, 2, 8); return; }
        drawSprite(ctx, skierSprite(ci, pose, face, bucket), px, py, s.alpha);
      });
    }
    // Pistenraupen
    for (const c of G.cats) {
      const px = projX(c.x, c.y), py = projY(c.x, c.y, hAt(G, c.x, c.y));
      if (!this.inView(px, py)) continue;
      add(c.x + c.y, () => drawSprite(ctx, catSprite(c.face, bucket), px, py));
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, fn] of list) fn();
  },

  drawBuilding(ctx, G, b, px, py, bucket, alpha) {
    const d = BUILDINGS[b.type];
    const fh = (b.base - b.low) * HZ;
    ctx.save(); ctx.translate(px, py);
    if (alpha < 1) ctx.globalAlpha = alpha;
    if (fh > 1) box(ctx, 0.05, 0.05, -fh, d.w - 0.1, d.h - 0.1, fh, null, '#9d9ca3', '#7f7e86', '#5e5d66');
    if (b.type !== 'parkplatz' && b.type !== 'funpark') poly(ctx, [[0.05, 0.05, 0], [d.w - 0.05, 0.05, 0], [d.w - 0.05, d.h - 0.05, 0], [0.05, d.h - 0.05, 0]], '#eef3f9');
    ctx.restore();
    drawSprite(ctx, buildingSprite(b.type, bucket), px, py, alpha);
  },

  drawCables(ctx, G, sc) {
    const bucket = scaleBucket(sc);
    for (const l of G.lifts) {
      const def = LIFTS[l.type];
      if (l.type === 'teppich') continue;
      const g = l.g;
      const ox = -g.dy * 0.14, oy = g.dx * 0.14;
      const pts = (side) => {
        const out = [];
        const n = Math.max(8, Math.ceil(g.len * 2));
        for (let k = 0; k <= n; k++) {
          const f = k / n, x = g.ax + (g.bx - g.ax) * f + ox * side, y = g.ay + (g.by - g.ay) * f + oy * side;
          out.push([projX(x, y), projYp(x, y, cableZ(l, f))]);
        }
        return out;
      };
      const vis = this.inView(projX(g.ax, g.ay), projY(g.ax, g.ay, tH(G, l.a))) || this.inView(projX(g.bx, g.by), projY(g.bx, g.by, tH(G, l.b))) || this.inView(projX((g.ax + g.bx) / 2, (g.ay + g.by) / 2), projY((g.ax + g.bx) / 2, (g.ay + g.by) / 2, (tH(G, l.a) + tH(G, l.b)) / 2));
      if (!vis) continue;
      ctx.strokeStyle = this.sel === l ? '#ffb400' : 'rgba(40,40,50,0.85)'; ctx.lineWidth = this.sel === l ? 2 : 1;
      for (const side of [1, -1]) {
        const p = pts(side);
        ctx.beginPath(); p.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
      // Fahrzeuge
      const L = g.len;
      for (const c of l.cars) {
        const up = c.s < L;
        const f = up ? c.s / L : (2 * L - c.s) / L;
        const side = up ? 1 : -1;
        const x = g.ax + (g.bx - g.ax) * f + ox * side, y = g.ay + (g.by - g.ay) * f + oy * side;
        const px = projX(x, y), cy = projYp(x, y, cableZ(l, f));
        if (l.type === 'schlepp') {
          if (up && c.riders.length) {
            const gy = projY(x, y, hAt(G, x, y)) - 9;
            ctx.strokeStyle = '#444'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px, gy); ctx.moveTo(px - 4, gy); ctx.lineTo(px + 4, gy); ctx.stroke();
          } else {
            ctx.strokeStyle = '#444'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px, cy + 6); ctx.stroke();
          }
        } else if (l.type === 'sessel') {
          ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px, cy + 12); ctx.stroke();
          c.riders.forEach((s, i) => {
            const ci = SKIER_COLORS.indexOf(s.col);
            drawSprite(ctx, skierSprite(ci, 'sit', 1, bucket), px - 7 + i * 4.5, cy + 15);
          });
          ctx.fillStyle = def.color; ctx.fillRect(px - 10, cy + 13, 20, 2.5); ctx.fillRect(px - 10, cy + 6, 20, 2);
          ctx.fillStyle = '#333'; ctx.fillRect(px - 10, cy + 8, 1.5, 6); ctx.fillRect(px + 8.5, cy + 8, 1.5, 6);
        } else if (l.type === 'gondel') {
          ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px, cy + 6); ctx.stroke();
          ctx.fillStyle = shadeHex(def.color, 0.8); ctx.beginPath(); ctx.roundRect(px - 7, cy + 6, 14, 15, 3); ctx.fill();
          ctx.fillStyle = def.color; ctx.beginPath(); ctx.roundRect(px - 7, cy + 6, 9, 15, 3); ctx.fill();
          ctx.fillStyle = c.riders.length ? '#ffe7b0' : '#cfe7ff'; ctx.fillRect(px - 5, cy + 9, 10, 5);
          if (c.riders.length) for (let i = 0; i < Math.min(3, c.riders.length); i++) { ctx.fillStyle = c.riders[i].col; ctx.fillRect(px - 4 + i * 3, cy + 11, 2, 3); }
          ctx.fillStyle = '#fff'; ctx.fillRect(px - 7, cy + 6, 14, 1.5);
        }
      }
    }
  },

  // ---------- Partikel ----------
  emit(p) { if (this.parts.length < 900) this.parts.push(p); },
  updateParticles(ctx, G, dtReal) {
    const sp = G.speed > 0 ? 1 : 0;
    const dt = dtReal * sp;
    const night = G.time > 1050 || G.time < 480;
    // Quellen
    if (sp && this.frame % 3 === 0) {
      for (const b of G.buildings) {
        const px = projX(b.x, b.y), py = projY(b.x, b.y, b.base);
        if (!this.inView(px, py)) continue;
        if (b.type === 'huette' && Math.random() < 0.5) this.emit({ x: px + ix(1.34, 0.54), y: py + iy(1.34, 0.54, 50), vx: 4, vy: -9, life: 3, max: 3, k: 'smoke' });
        if (b.type === 'restaurant' && Math.random() < 0.3) this.emit({ x: px + ix(2.3, 0.7), y: py + iy(2.3, 0.7, 64), vx: 4, vy: -9, life: 3, max: 3, k: 'smoke' });
        if (b.type === 'kanone' && night && G.temp <= -1 && G.time > 1080) {
          for (let k = 0; k < 3; k++) this.emit({ x: px + ix(0.5, 0.5) + 8, y: py + iy(0.5, 0.5, 36), vx: 30 + Math.random() * 25, vy: -12 + Math.random() * 10, life: 1.4, max: 1.4, k: 'snow', g: 22 });
        }
        if (b.type === 'schirmbar' && b.inside > 0 && Math.random() < 0.25) this.emit({ x: px + ix(1, 1) + (Math.random() - 0.5) * 50, y: py + iy(1, 1, 60), vx: (Math.random() - 0.5) * 8, vy: -14, life: 2.2, max: 2.2, k: 'note', c: pick(['#e2543f', '#2f74e0', '#9b59d0', '#f2b134']) });
      }
      for (const d of G.decor) {
        if (d.kind !== 'haus' || Math.random() > 0.08) continue;
        const px = projX(d.x, d.y), py = projY(d.x, d.y, tileH(G, d.x, d.y));
        if (this.inView(px, py)) this.emit({ x: px + ix(0.6, 0.4), y: py + iy(0.6, 0.4, 32), vx: 3, vy: -8, life: 3, max: 3, k: 'smoke' });
      }
    }
    const ps = this.parts;
    for (const p of ps) {
      p.life -= dt || 0.016 * 0;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.g) p.vy += p.g * dt;
      const a = clamp(p.life / p.max, 0, 1);
      if (p.k === 'smoke') { const r = 3 + (1 - a) * 9; ctx.fillStyle = 'rgba(225,228,235,' + (a * 0.55) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
      else if (p.k === 'snow') { ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.fillRect(p.x, p.y, 2, 2); }
      else if (p.k === 'note') { ctx.fillStyle = p.c; ctx.globalAlpha = a; ctx.font = 'bold 10px sans-serif'; ctx.fillText('♪', p.x, p.y); ctx.globalAlpha = 1; }
      else if (p.k === 'puff') { const r = p.r * (1.4 - a * 0.4); ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.85) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
      else if (p.k === 'spark') { ctx.fillStyle = 'rgba(255,215,90,' + a + ')'; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
      else if (p.k === 'coin') { ctx.globalAlpha = a; ctx.fillStyle = p.c || '#2f9d6a'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.text, p.x, p.y); ctx.textAlign = 'left'; ctx.globalAlpha = 1; }
    }
    this.parts = ps.filter((p) => p.life > 0);
  },
  puffAt(wx, wy, n = 12, r = 8) {
    const G = this.G;
    const px = projX(wx, wy), py = projY(wx, wy, hAt(G, wx, wy));
    for (let k = 0; k < n; k++) this.emit({ x: px, y: py, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 40, life: 1 + Math.random(), max: 2, k: 'puff', r: r * (0.5 + Math.random()), g: 30 });
  },
  sparkAt(wx, wy, n = 18) {
    const G = this.G;
    const px = projX(wx, wy), py = projY(wx, wy, hAt(G, wx, wy));
    for (let k = 0; k < n; k++) this.emit({ x: px, y: py - 10, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 60, life: 0.8 + Math.random() * 0.6, max: 1.4, k: 'spark', g: 120 });
  },
  floatText(wx, wy, text, c) {
    const G = this.G;
    this.emit({ x: projX(wx, wy), y: projY(wx, wy, hAt(G, wx, wy)) - 30, vx: 0, vy: -18, life: 1.8, max: 1.8, k: 'coin', text, c });
  },

  // ---------- Nacht ----------
  drawNight(ctx, G) {
    const n = this.dayLight(G.time);
    const ss = this.sunset(G.time);
    const W = this.W, H = this.H;
    if (ss > 0.01) { ctx.fillStyle = 'rgba(255,140,80,' + (ss * 0.13) + ')'; ctx.fillRect(0, 0, W, H); }
    if (n <= 0.02) return;
    const lm = this.lm, lc = this.lmCtx, s = 0.5;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, lm.width, lm.height);
    lc.fillStyle = 'rgba(8,14,46,' + (n * 0.66) + ')';
    lc.fillRect(0, 0, lm.width, lm.height);
    lc.globalCompositeOperation = 'destination-out';
    const z = this.cam.zoom;
    const glows = [];
    const light = (wx, wy, r, strength, ry) => {
      const [sx, sy] = this.toScreen(wx, wy);
      const rr = r * z;
      if (sx < -rr || sy < -rr || sx > W + rr || sy > H + rr) return;
      const gr = lc.createRadialGradient(sx * s, sy * s, 0, sx * s, sy * s, rr * s);
      gr.addColorStop(0, 'rgba(0,0,0,' + strength + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = gr;
      if (ry) { lc.save(); lc.translate(sx * s, sy * s); lc.scale(1, ry); lc.translate(-sx * s, -sy * s); lc.fillRect((sx - rr) * s, (sy - rr) * s, rr * 2 * s, rr * 2 * s); lc.restore(); }
      else lc.fillRect((sx - rr) * s, (sy - rr) * s, rr * 2 * s, rr * 2 * s);
    };
    const nightOn = G.time >= LIFT_CLOSE && G.time < NIGHT_CLOSE + 30;
    for (const b of G.buildings) {
      const px = projX(b.x, b.y), py = projY(b.x, b.y, b.base);
      if (b.type === 'flutlicht') {
        if (!nightOn) continue;
        const cx = projX(b.x + 0.5, b.y + 0.5), cy = projY(b.x + 0.5, b.y + 0.5, hAt(G, b.x + 0.5, b.y + 0.5));
        light(cx, cy, 175, 0.95, 0.55);
        glows.push([px + ix(0.5, 0.55), py + iy(0.5, 0.55, 74), 26, 'rgba(255,250,215,0.9)']);
        continue;
      }
      for (const [x, y, zz, r] of BLIGHTS[b.type] || []) {
        const wx = px + ix(x, y), wy = py + iy(x, y, zz);
        light(wx, wy, r * 1.6, 0.8);
        glows.push([wx, wy, r * 0.5, 'rgba(255,200,110,0.55)']);
      }
    }
    for (const d of G.decor) {
      const px = projX(d.x, d.y), py = projY(d.x, d.y, tileH(G, d.x, d.y));
      const L = d.kind === 'bus' ? [[0.91, 0.41, 20, 30]] : BLIGHTS[d.kind];
      for (const [x, y, zz, r] of L || []) {
        const wx = px + ix(x, y), wy = py + iy(x, y, zz);
        light(wx, wy, r * 1.7, 0.85);
        glows.push([wx, wy, r * 0.45, 'rgba(255,200,110,0.5)']);
      }
    }
    for (const l of G.lifts) {
      for (const t of [l.a, l.b]) {
        const x = tCX(t), y = tCY(t);
        const wx = projX(x, y), wy = projY(x, y, tH(G, t)) - 20;
        light(wx, wy, l.moving ? 60 : 34, 0.7);
      }
    }
    for (const c of G.cats) {
      const wx = projX(c.x, c.y), wy = projY(c.x, c.y, hAt(G, c.x, c.y));
      light(wx + c.face * 26, wy - 4, 48, 0.85, 0.6);
      glows.push([wx + c.face * 8, wy - 20, 7, 'rgba(255,240,160,0.9)']);
    }
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(lm, 0, 0, W, H);
    // Leuchtpunkte
    ctx.globalCompositeOperation = 'lighter';
    for (const [wx, wy, r, col] of glows) {
      const [sx, sy] = this.toScreen(wx, wy);
      const rr = Math.max(2, r * z);
      if (sx < -rr || sy < -rr || sx > W + rr || sy > H + rr) continue;
      const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = n; ctx.fillStyle = gr; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  },

  // ---------- Wetter ----------
  drawWeather(ctx, G, dtReal) {
    const W = this.W, H = this.H, w = G.weather;
    const snowing = w === 'schnee' || w === 'sturm';
    if (snowing) {
      const wind = w === 'sturm' ? 260 : 30;
      const count = w === 'sturm' ? 220 : 150;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < count; i++) {
        const f = this.flakes[i];
        f.y += (0.06 + f.z * 0.1) * dtReal * (w === 'sturm' ? 2.2 : 1);
        f.x += (wind / W) * f.z * dtReal + Math.sin(f.p + f.y * 6) * 0.0006;
        if (f.y > 1) { f.y -= 1; f.x = Math.random(); }
        if (f.x > 1) f.x -= 1; if (f.x < 0) f.x += 1;
        const r = 0.8 + f.z * 1.8;
        if (w === 'sturm') { ctx.fillRect(f.x * W, f.y * H, r * 3, r * 0.8); }
        else { ctx.beginPath(); ctx.arc(f.x * W, f.y * H, r, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    if (w === 'nebel') {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(235,238,244,0.75)'); g.addColorStop(0.6, 'rgba(235,238,244,0.35)'); g.addColorStop(1, 'rgba(235,238,244,0.15)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else if (w === 'sturm') {
      ctx.fillStyle = 'rgba(200,210,225,0.25)'; ctx.fillRect(0, 0, W, H);
    } else if (w === 'foehn') {
      ctx.fillStyle = 'rgba(255,220,170,0.07)'; ctx.fillRect(0, 0, W, H);
    }
  },
};

function inQuad(px, py, ax, ay, bx, by, cx, cy, dx, dy) {
  const s = (x1, y1, x2, y2) => (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
  const a = s(ax, ay, bx, by), b = s(bx, by, cx, cy), c = s(cx, cy, dx, dy), d = s(dx, dy, ax, ay);
  return (a >= 0 && b >= 0 && c >= 0 && d >= 0) || (a <= 0 && b <= 0 && c <= 0 && d <= 0);
}
