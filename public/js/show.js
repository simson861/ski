'use strict';
// Event-Schau: was während eines Events im Gebiet zu sehen ist – Bühne mit Star, Publikum, Rennläufer, Fackelzug.
// Rein optisch und ohne Zustand im Spielstand: Show.update() baut die Schau auf, solange eventShowOn(G) ein Event
// meldet (Zeitfenster EVENTS[id].show, Ort aus eventSpot), und räumt sie danach ab. Figuren kommen je Bild über
// S3.putFig in die gemeinsamen Figuren-Instanzen (Show.figs, aus S3.updateDynamic), feste Teile nutzen die
// Materialien der Gebäude (liegen damit richtig im Bergschatten).

const Show = {
  cur: null, key: '',

  update(dt) {
    const G = S3.G;
    const id = G && !Game.demo && !Bench.on ? eventShowOn(G) : null;
    const key = id ? id + '/' + G.year + G.season + G.day : '';
    if (key !== this.key || (this.cur && this.cur.G !== G)) {
      const was = this.cur;
      this.end(); this.key = key;
      if (id) this.begin(G, id);
      else if (was) UI.showOver();
    }
    const c = this.cur;
    if (c && G.speed > 0 && $('#modal').hidden) { c.t += dt; this.animate(c, dt); }
  },
  begin(G, id) {
    const spot = eventSpot(G, id);
    if (!spot) return;
    const c = this.cur = { G, id, spot, x: spot.x, z: spot.z, t: 0, grp: new THREE.Group(), mats: [], people: [], draw: [], beams: [], tick: [], music: null };
    c.grp.userData.bewegt = true; S3.root.add(c.grp); // Fahnen und Fackeln darin bewegen sich
    if (spot.path) this.course(c); else this.venue(c);
  },
  end() {
    const c = this.cur; this.cur = null; this.key = '';
    if (!c) return;
    S3.drop(c.grp);
    for (const m of c.mats) { if (m.map && m.map !== S3.glowTex) { freeCanvas(m.map.image); m.map.dispose(); } m.dispose(); }
  },
  // Kamera in die Vogelperspektive über dem Event: von der Publikumsseite auf Bühne bzw. Ziel
  watch(G) {
    const s = this.cur ? this.cur.spot : G.activeEvent && eventSpot(G, G.activeEvent.id);
    if (!s) return false;
    const c = S3.cam, yaw = Math.atan2(-s.fx, s.fz), d = ((yaw - c.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    Input.stopMotion(); c.follow = null; c.hold = null;
    Input.fly = { t: 0, dur: 1.8, yaw: [c.yaw, c.yaw + d], pitch: [c.pitch, 0.72], from: { x: c.x, y: c.y, z: c.z, dist: c.dist }, to: { x: s.x, y: th(G, s.x, s.z), z: s.z, dist: s.r } };
    return true;
  },

  // ---------- Bausteine ----------
  solid(c, geo, x, y, z, ry) {
    const m = new THREE.Mesh(geo, S3.matBody); m.castShadow = true; m.receiveShadow = true;
    m.position.set(x, y, z); m.rotation.y = ry || 0; c.grp.add(m);
    return m;
  },
  // Leuchtwand mit Schrift (Leinwandtextur ohne Mipmaps – die sind auf manchen iOS-Geräten bei sRGB falsch)
  led(c, parent, w, h, x, y, z, lines, col) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 512, 256);
    gr.addColorStop(0, '#2a0f4a'); gr.addColorStop(0.5, col); gr.addColorStop(1, '#0f2a5a');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 26; i++) g.fillRect(8 + i * 19.2, 236 - (20 + ((i * 37) % 60)), 12, 20 + ((i * 37) % 60));
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, i) => {
      let px = i ? 44 : 76;
      g.font = '800 ' + px + 'px system-ui, sans-serif';
      while (px > 20 && g.measureText(t).width > 480) { px -= 4; g.font = '800 ' + px + 'px system-ui, sans-serif'; }
      g.fillText(t, 256, lines.length > 1 ? (i ? 170 : 92) : 128);
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false }); c.mats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); parent.add(m);
    c.tick.push((t) => { const k = 0.82 + 0.18 * Math.sin(t * 6.3); mat.color.setRGB(k, k, k); });
    return m;
  },
  // Lichtkegel, der über das Publikum schwenkt (Spitze am Scheinwerfer)
  beam(c, parent, x, y, z, color, i, len) {
    const geo = new THREE.ConeGeometry(len * 0.15, len, 12, 1, true); geo.rotateX(Math.PI); geo.translate(0, len / 2, 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false }); c.mats.push(mat);
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.renderOrder = 6; parent.add(m);
    c.tick.push((t) => { m.rotation.x = 1.0 + Math.sin(t * 1.3 + i * 1.7) * 0.4; m.rotation.z = Math.sin(t * 0.9 + i * 2.3) * 0.7; });
  },
  // Bühne: Front zeigt nach +z, Boden der Spielfläche auf Höhe h; der Sockel reicht 10 m in den Hang
  stageGeo(w, d, h, rh) {
    const B = new GB(), dk = 0x26282f, tr = 0x9aa3ad;
    B.box(w, h + 9.6, d - 0.4, 0, -10, 0, 0x1c1d22);
    B.mt(MT.DECK).box(w + 0.6, 0.4, d + 0.6, 0, h - 0.4, 0, 0x6a5644); B.mt(MT.PLAIN);
    B.box(w, rh, 0.4, 0, h, -d / 2 + 0.2, dk);
    for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) for (const z of [-d / 2 + 0.4, d / 2 - 0.4]) B.mt(MT.METAL).box(0.55, rh, 0.55, x, h, z, tr);
    B.box(w, 0.45, 0.45, 0, h + rh - 1.1, d / 2 - 0.4, tr); B.mt(MT.PLAIN);
    B.box(w + 1.6, 0.5, d + 2.2, 0, h + rh, 0.4, dk, 0, 0.07);
    const n = Math.max(3, Math.round(w / 2.6));
    for (let i = 0; i < n; i++) B.box(0.55, 0.6, 0.6, -w / 2 + 1.4 + i * (w - 2.8) / (n - 1), h + rh - 1.75, d / 2 - 0.4, [0xff4466, 0x44aaff, 0xffcc33][i % 3]);
    // Boxentürme, Schlagzeug und Keyboard
    for (const sx of [-1, 1]) { B.box(1.9, Math.min(4.6, rh - 2.4), 1.7, sx * (w / 2 - 1.5), h, d / 2 - 1.3, 0x17181c); B.box(1.5, 0.9, 0.1, sx * (w / 2 - 1.5), h + 0.5, d / 2 - 0.42, 0x3a3d46); }
    if (w > 10) {
      B.box(2.6, 0.3, 2, 0, h, -d / 2 + 2.2, 0x33353c);
      B.cyl(0.55, 0.55, 0.5, 10, 0, h + 0.3, -d / 2 + 2.2, 0xc8443a, Math.PI / 2); B.cyl(0.3, 0.3, 0.35, 8, -0.8, h + 0.9, -d / 2 + 2, 0xd9d9d9); B.cyl(0.3, 0.3, 0.35, 8, 0.8, h + 0.9, -d / 2 + 2, 0xd9d9d9);
      B.cyl(0.4, 0.4, 0.04, 8, 1.3, h + 1.5, -d / 2 + 2.4, PAL.yellow); B.cyl(0.4, 0.4, 0.04, 8, -1.3, h + 1.5, -d / 2 + 2.4, PAL.yellow);
      B.box(1.8, 0.14, 0.6, w / 2 - 4.2, h + 1, -d / 2 + 2.6, 0x1c1d22); B.box(0.1, 1, 0.1, w / 2 - 4.2, h, -d / 2 + 2.6, tr);
    }
    return B.build();
  },
  // Zielbogen quer zur Strecke (Breite entlang x)
  archGeo(w, text) {
    const B = new GB(), a = text ? 0xc8443a : 0x2f74e0;
    for (const sx of [-1, 1]) { B.box(0.7, 10.5, 0.7, sx * w / 2, -4, 0, a); B.box(1.5, 0.5, 1.5, sx * w / 2, 0, 0, 0x3a3d46); }
    B.box(w + 0.7, 1.5, 0.5, 0, 5, 0, 0xf4f4f4);
    const n = Math.max(6, Math.round(w / 1.2));
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) B.box(w / n, 0.75, 0.56, -w / 2 + (i + 0.5) * w / n, 5 + j * 0.75, 0, a === 0xc8443a ? 0x1c1d22 : a);
    return B.build();
  },
  // Leute auf einer Fläche (lokal lx/lz um den Festplatz), Blick zum Punkt (tx, tz)
  crowd(c, n, P, x0, x1, z0, z1, tx, tz, o = {}) {
    const G = c.G;
    for (let i = 0; i < n; i++) {
      const lx = lerp(x0, x1, Math.random()), lz = lerp(z0, z1, o.front ? Math.pow(Math.random(), 1.6) : Math.random());
      const [x, z] = P(lx, lz), [ax, az] = P(tx, tz);
      c.people.push({ pose: 'walk', x, z, y: th(G, x, z), yaw: Math.PI / 2 - Math.atan2(az - z, ax - x), ph: Math.random() * 6.28, w: (o.beat || 5) * (0.9 + Math.random() * 0.2), amp: o.amp === undefined ? 0.35 + Math.random() * 0.35 : o.amp, sway: o.sway || 0, ci: o.ci === undefined ? Math.floor(Math.random() * SKIER_COLORS.length) : o.ci });
    }
  },
  confetti(c, x, y, z, r) {
    const col = pick([[1, 0.25, 0.35], [0.25, 0.65, 1], [1, 0.85, 0.2], [0.4, 0.9, 0.4], [1, 0.5, 0.9]]);
    S3.emit('soft', { x: x + (Math.random() - 0.5) * r, y, z: z + (Math.random() - 0.5) * r, vx: (Math.random() - 0.5) * 5, vy: 3 + Math.random() * 5, vz: (Math.random() - 0.5) * 5, life: 3.2, max: 3.2, size: 1.3, col, g: -4, drag: 0.985 });
  },
  pyro(x, y, z, col) {
    for (let i = 0; i < 26; i++) S3.emit('glow', { x, y, z, vx: (Math.random() - 0.5) * 5, vy: 14 + Math.random() * 16, vz: (Math.random() - 0.5) * 5, life: 0.7 + Math.random() * 0.6, max: 1.3, size: 3.5, col, g: -16 });
  },

  // ---------- Feste an einem Betrieb: Berg-Konzert, Après-Ski-Party, Bergfest ----------
  venue(c) {
    const G = c.G, s = c.spot, W = G.season === 'winter';
    const ry = Math.atan2(s.fx, s.fz), co = Math.cos(ry), si = Math.sin(ry);
    const P = (lx, lz) => [s.x + lx * co + lz * si, s.z - lx * si + lz * co];
    // Höhe eines festen Teils: höchster Geländepunkt unter seiner Grundfläche (nichts versinkt im Hang)
    const top = (lx, lz, w, d) => { let h = -1e9; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const [x, z] = P(lx + i * w / 2, lz + j * d / 2); h = Math.max(h, th(G, x, z)); } return h; };
    const stage = (w, d, h, rh, lz, lines, col, beams) => {
      const [x, z] = P(0, lz), y = top(0, lz, w, d);
      const m = this.solid(c, this.stageGeo(w, d, h, rh), x, y, z, ry);
      this.led(c, m, w - 3.4, rh - 2.6, 0, h + rh / 2 - 0.2, -d / 2 + 0.62, lines, col);
      for (let i = 0; i < beams; i++) this.beam(c, m, -w / 2 + 1.5 + i * (w - 3) / Math.max(1, beams - 1), h + rh - 1.6, d / 2 - 0.2, [0xff3b6b, 0x3b9bff, 0xffc21f, 0x6be36b][i % 4], i, w * 2.4);
      return { x, y: y + h, z, w, d, lz };
    };
    // Figur auf der Bühne (lokal zur Bühnenmitte), schaut zum Publikum
    const onStage = (st, fn) => c.draw.push((t) => { const o = fn(t), [x, z] = P(o.lx, st.lz + o.lz); S3.putFig('walk', x, st.y + (o.jump || 0), z, ry + (o.turn || 0), 0, o.roll || 0, o.ci, MAN * (o.sc || 1)); });
    if (c.id === 'konzert') {
      const star = STARS[G.activeEvent.star] || STARS[0];
      const st = stage(18, 10, 1.7, 8.5, -14, ['★ ' + star.name.toUpperCase() + ' ★', 'LIVE AM BERG'], '#b3206a', 6);
      onStage(st, (t) => ({ lx: Math.sin(t * 0.55) * 5.5, lz: 2.6 + Math.sin(t * 0.8) * 1, jump: Math.abs(Math.sin(t * 5)) * 0.45, turn: Math.sin(t * 1.1) * 0.5, ci: star.ci, sc: 1.3 }));
      onStage(st, (t) => ({ lx: -5.5, lz: 0.5, jump: Math.abs(Math.sin(t * 5 + 1)) * 0.2, turn: 0.3, roll: Math.sin(t * 2.5) * 0.1, ci: 8 }));
      onStage(st, (t) => ({ lx: 4.8, lz: -1.6, jump: 0, turn: -0.3, roll: Math.sin(t * 2.5 + 2) * 0.12, ci: 8 }));
      onStage(st, (t) => ({ lx: 0, lz: -3.6, jump: Math.abs(Math.sin(t * 10)) * 0.12, ci: 8 }));
      this.crowd(c, S3.isMobile() ? 130 : 220, P, -17, 17, -7, 18, 0, -14, { front: true });
      c.tick.push((t, dt) => {
        if (Math.random() < dt * 14) { const [x, z] = P((Math.random() - 0.5) * 30, -6 + Math.random() * 24); this.confetti(c, x, th(G, x, z) + 9 + Math.random() * 6, z, 4); }
        if (Math.floor(t / 7) !== Math.floor((t - dt) / 7)) for (const sx of [-1, 1]) { const [x, z] = P(sx * 8.2, st.lz + 4.4); this.pyro(x, st.y + 0.3, z, [1, 0.75, 0.3]); }
      });
      // Finale: Feuerwerk über der Bühne in den letzten Spielminuten
      c.tick.push((t, dt) => { if (G.time > EVENTS.konzert.show[1] - 10 && Math.random() < dt * 1.6) { const [x, z] = P((Math.random() - 0.5) * 50, st.lz - 15 + (Math.random() - 0.5) * 30); S3.firework(x, z); Sound.play('pop'); } });
      c.music = [star.song, W ? 'huettengaudi' : 'almfest'];
    } else if (c.id === 'party') {
      const st = stage(9, 5, 1.2, 5.6, -9, ['APRÈS-SKI', 'PARTY'], '#c2410c', 4);
      onStage(st, (t) => ({ lx: Math.sin(t * 0.7) * 1.2, lz: 0.4, jump: Math.abs(Math.sin(t * 5.4)) * 0.35, turn: Math.sin(t * 1.3) * 0.4, ci: 2, sc: 1.15 }));
      this.crowd(c, S3.isMobile() ? 60 : 95, P, -11, 11, -5, 13, 0, -9, { front: true, beat: 5.4 });
      c.tick.push((t, dt) => { if (Math.random() < dt * 9) { const [x, z] = P((Math.random() - 0.5) * 20, -4 + Math.random() * 16); this.confetti(c, x, th(G, x, z) + 7 + Math.random() * 4, z, 3); } });
      c.music = ['apresparty', 'huettengaudi', 'pistengaudi'];
    } else {
      // Bergfest: Musikpavillon, Maibaum mit Bändern, Tanz im Kreis und Biertische
      const B = new GB();
      B.cyl(5.2, 5.2, 10.7, 8, 0, -10, 0, PAL.woodD); B.mt(MT.DECK).cyl(5.5, 5.5, 0.3, 8, 0, 0.7, 0, PAL.woodL); B.mt(MT.PLAIN);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; B.box(0.28, 3.6, 0.28, Math.cos(a) * 4.9, 1, Math.sin(a) * 4.9, PAL.wood); }
      B.mt(MT.ROOF).cone(6.6, 2.6, 8, 0, 4.6, 0, PAL.shingle); B.mt(MT.PLAIN); B.sphere(0.35, 0, 7.4, 0, PAL.yellow);
      const [px, pz] = P(0, -9), py = top(0, -9, 11, 11);
      this.solid(c, B.build(), px, py, pz, ry);
      for (let i = 0; i < 8; i++) { const lx = -3 + (i % 4) * 2, lz = -9.8 + Math.floor(i / 4) * 1.9, [x, z] = P(lx, lz); c.draw.push((t) => S3.putFig('walk', x, py + 1, z, ry, 0, Math.sin(t * 3.1 + i) * 0.1, i % 2 ? 9 : 10, MAN)); }
      const M = new GB();
      M.cyl(0.22, 0.3, 26, 8, 0, -10, 0, 0xf4f4f4);
      for (let k = 0; k < 8; k++) M.cyl(0.25, 0.31, 0.9, 8, 0, 1 + k * 1.9, 0, 0x2f74e0);
      M.add(new THREE.TorusGeometry(1.5, 0.22, 5, 14), PAL.green, M.mat(0, 13, 0, 0, Math.PI / 2)); M.cone(0.5, 1.2, 6, 0, 16, 0, PAL.green);
      // Bänder vom Kranz schräg zum Boden
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, from = new THREE.Vector3(0, 13, 0), to = new THREE.Vector3(Math.cos(a) * 6.8, 1.2, Math.sin(a) * 6.8), dir = to.clone().sub(from), len = dir.length();
        const m = new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize()), new THREE.Vector3(1, 1, 1));
        M.add(new THREE.BoxGeometry(0.14, 0.05, len), [0xc8443a, 0xf4f4f4, 0x2f74e0, 0xf2c230][k % 4], m);
      }
      const [mx, mz] = P(0, 5), my = th(G, mx, mz);
      this.solid(c, M.build(), mx, my, mz, ry);
      for (let i = 0; i < 8; i++) for (const sg of [-1, 1]) c.draw.push((t) => {
        const a = t * 0.45 + i * Math.PI / 4, spin = t * 2.4 + i, x = mx + Math.cos(a) * 6.3 + Math.cos(spin) * 0.42 * sg, z = mz + Math.sin(a) * 6.3 + Math.sin(spin) * 0.42 * sg;
        S3.putFig('walk', x, th(G, x, z) + Math.abs(Math.sin(t * 4.2 + i)) * 0.18, z, -spin + (sg > 0 ? 0 : Math.PI), 0, 0, sg > 0 ? 9 : (i * 5) % 8, MAN);
      });
      const T = new GB(); tableSet(T, 0, 0, 0, null); const tg = T.build();
      for (let i = 0; i < 8; i++) {
        const lx = (i % 2 ? 1 : -1) * (11 + (i >> 2) * 3.4), lz = -3 + (i >> 1) % 2 * 7 + (i >> 2) * 2, [x, z] = P(lx, lz);
        this.solid(c, tg, x, th(G, x, z), z, ry + (i % 2 ? 0.3 : -0.3));
        this.crowd(c, 4, P, lx - 1.6, lx + 1.6, lz - 1.6, lz + 1.6, lx, lz, { amp: 0.06, sway: 0.1, beat: 3 });
      }
      this.crowd(c, S3.isMobile() ? 24 : 40, P, -9, 9, -3, 0.5, 0, -9, { amp: 0.1, sway: 0.12, beat: 3.1 });
      c.music = ['almfest', 'stubenlicht'];
    }
  },

  // ---------- Rennen und Fackelabfahrt auf einer Strecke ----------
  course(c) {
    const G = c.G, p = c.spot.path, pts = p.pts, n = pts.length, cum = [0], W = p.width || 20;
    for (let k = 1; k < n; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
    // Ziel etwas oberhalb des Streckenendes: dort steht meist schon eine Talstation
    const TL = cum[n - 1], L = TL - Math.min(30, TL * 0.08);
    // Höhe auf dem gezeichneten Gelände bzw. der Schneebank des Pistenbands (S3.walkH), sonst stünde man darin
    const gy = (x, z) => (S3.terrainGeo ? S3.walkH(x, z) + 0.12 : th(G, x, z));
    // Punkt bei Streckenmeter d, seitlich um lat versetzt; h = Fahrtrichtung
    const at = (d, lat = 0) => {
      d = clamp(d, 0, TL);
      let lo = 0, hi = n - 2;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cum[m] <= d) lo = m; else hi = m - 1; }
      const a = pts[lo], b = pts[lo + 1], sg = cum[lo + 1] - cum[lo] || 1, u = (d - cum[lo]) / sg, dx = (b.x - a.x) / sg, dz = (b.z - a.z) / sg;
      return { x: lerp(a.x, b.x, u) - dz * lat, z: lerp(a.z, b.z, u) + dx * lat, dx, dz, h: Math.atan2(dz, dx) };
    };
    const rider = (pose, d, lat, lean, ci) => {
      const q = at(d, lat), y = gy(q.x, q.z);
      S3.putFig(pose, q.x, y, q.z, Math.PI / 2 - q.h, Math.atan2(y - gy(q.x + q.dx * 2, q.z + q.dz * 2), 2) * 0.9, lean, ci, MAN);
      return q;
    };
    const arch = (d, red) => { const q = at(d); this.solid(c, this.archGeo(W + 3, red), q.x, gy(q.x, q.z), q.z, Math.atan2(q.dx, q.dz)); };
    // Zuschauer beidseits des Zielhangs, Blick zur Strecke
    const fans = (num, len) => {
      for (let i = 0; i < num; i++) {
        const d = L - Math.random() * len, sd = Math.random() < 0.5 ? -1 : 1, q = at(d, sd * (W / 2 + 2.5 + Math.random() * 5)), m = at(d);
        c.people.push({ pose: 'walk', x: q.x, z: q.z, y: gy(q.x, q.z), yaw: Math.PI / 2 - Math.atan2(m.z - q.z, m.x - q.x), ph: Math.random() * 6.28, w: 4.5 + Math.random(), amp: 0.2 + Math.random() * 0.3, sway: 0, ci: Math.floor(Math.random() * SKIER_COLORS.length) });
      }
    };
    const inst = (geo, list) => {
      const im = new THREE.InstancedMesh(geo, S3.matFigJ, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
      list.forEach((o, i) => { m.compose(new THREE.Vector3(o.x, gy(o.x, o.z), o.z), q.setFromEuler(e.set(0, o.ry, 0)), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m); im.setColorAt(i, col.set(o.col)); });
      im.frustumCulled = false; c.grp.add(im);
    };
    const end = c.spot;
    if (c.id === 'rennen') {
      c.music = ['skirennen', 'pistengaudi'];
      // Tore abwechselnd rot und blau; die Läufer starten einzeln und fahren um die Tore
      const GAP = 30, D0 = 60, amp = W * 0.2, gates = [];
      for (let d = D0, i = 0; d < L - 45 && i < 120; d += GAP, i++) { const q = at(d, (i % 2 ? -1 : 1) * (amp + 1.2)); gates.push({ x: q.x, z: q.z, ry: Math.atan2(q.dx, q.dz), col: i % 2 ? 0x2f74e0 : 0xe2392f }); }
      const B = new GB(); B.box(0.14, 2.6, 0.14, -0.6, 0, 0, 0xffffff); B.box(0.14, 2.6, 0.14, 0.6, 0, 0, 0xffffff); B.box(1.2, 0.85, 0.08, 0, 1.6, 0, 0xffffff);
      if (gates.length) inst(B.build(), gates);
      arch(18, false); arch(L - 14, true);
      fans(S3.isMobile() ? 60 : 110, Math.min(L * 0.35, 220));
      const V = 21, EVERY = 8;
      c.draw.push((t) => {
        for (let k = Math.max(0, Math.ceil((t - (L - 20) / V) / EVERY)); k * EVERY <= t; k++) {
          const d = 20 + (t - k * EVERY) * V, ph = (d - D0) / GAP * Math.PI, in_ = d > D0 - GAP && d < L - 45;
          const q = rider('ski', d, in_ ? Math.cos(ph) * amp : 0, in_ ? Math.sin(ph) * 0.45 : 0, (k * 5) % SKIER_COLORS.length);
          if (G.speed > 0 && Math.random() < 0.3) S3.emit('soft', { x: q.x, y: gy(q.x, q.z) + 0.5, z: q.z, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 5, life: 0.8, max: 0.8, size: 2.4, grow: 1.5, col: [1, 1, 1], g: -3 });
        }
      });
    } else if (c.id === 'bikerace') {
      const posts = [];
      for (let d = Math.max(0, L - 260); d < L - 8; d += 9) for (const sd of [-1, 1]) { const q = at(d, sd * (W / 2 + 1.2)); posts.push({ x: q.x, z: q.z, ry: Math.atan2(q.dx, q.dz), col: 0xf2c230 }); }
      const B = new GB(); B.box(0.1, 1.1, 0.1, 0, 0, 0, 0xffffff); B.box(0.06, 0.5, 2.4, 0, 0.55, 0, 0xffffff);
      inst(B.build(), posts);
      arch(10, false); arch(L - 10, true);
      fans(S3.isMobile() ? 50 : 90, Math.min(L * 0.3, 250));
      const V = 12, EVERY = 5;
      c.draw.push((t) => {
        for (let k = Math.max(0, Math.ceil((t - (L - 12) / V) / EVERY)); k * EVERY <= t; k++) {
          const d = 12 + (t - k * EVERY) * V, q = rider('bike', d, Math.sin(d / 23 + k) * W * 0.18, Math.cos(d / 23 + k) * 0.25, (k * 7) % SKIER_COLORS.length);
          if (G.speed > 0 && Math.random() < 0.2) S3.emit('soft', { x: q.x, y: gy(q.x, q.z) + 0.3, z: q.z, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, life: 0.9, max: 0.9, size: 2, grow: 1.8, col: [0.62, 0.5, 0.38], g: -1 });
        }
      });
    } else {
      // Fackelabfahrt: eine lange Lichterkette schwingt die Piste hinunter und beginnt oben wieder
      const N = 40, SP = 9, V = 12, mat = glowBlend(new THREE.SpriteMaterial({ map: S3.glowTex, color: 0xffa040, depthWrite: false, transparent: true, fog: false }));
      c.mats.push(mat);
      const tor = []; for (let i = 0; i < N; i++) { const sp = new THREE.Sprite(mat); sp.scale.set(9, 9, 1); sp.visible = false; c.grp.add(sp); tor.push(sp); }
      // die Kette erscheint höchstens 700 m oberhalb des Ziels und ist nach wenigen Sekunden im Bild
      const from = Math.max(0, L - 700), round = L - from + N * SP + 40;
      c.draw.push((t) => {
        for (let i = 0; i < N; i++) {
          const d = from + (t * V + Math.max(0, L - from - 280)) % round - i * SP, sp = tor[i];
          if (d < from || d > L - 6) { sp.visible = false; continue; }
          const q = rider('ski', d, Math.sin(d / 38) * W * 0.3, Math.cos(d / 38) * 0.35, (i * 5) % SKIER_COLORS.length), y = gy(q.x, q.z);
          sp.visible = true; sp.position.set(q.x, y + 2.6, q.z);
          if (G.speed > 0 && Math.random() < 0.12) S3.emit('glow', { x: q.x, y: y + 2.8, z: q.z, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 2, life: 0.7, max: 0.7, size: 2, col: [1, 0.6, 0.2], g: 1 });
        }
      });
      fans(S3.isMobile() ? 40 : 70, Math.min(L * 0.3, 160));
      c.tick.push((t, dt) => { if (G.time > 1170 && Math.random() < dt * 0.5) { S3.firework(end.x + (Math.random() - 0.5) * 120, end.z + (Math.random() - 0.5) * 120); Sound.play('pop'); } });
    }
  },

  animate(c, dt) { for (const f of c.tick) f(c.t, dt); },
  // Figuren dieses Bildes (aus S3.updateDynamic, vor dem Hochladen der Instanzen)
  figs() {
    const c = this.cur;
    if (!c || c.G !== S3.G) return;
    const t = c.t;
    for (const p of c.people) S3.putFig(p.pose, p.x, p.y + Math.abs(Math.sin(t * p.w + p.ph)) * p.amp, p.z, p.yaw + Math.sin(t * 1.1 + p.ph) * 0.2, 0, p.sway ? Math.sin(t * 2 + p.ph) * p.sway : 0, p.ci, MAN);
    for (const f of c.draw) f(t);
  },
};
