'use strict';
// Pistenraupe fahren (Winter, seit 3.39.0). Spielart von Fahrt (fahren.js) mit Ride.r.kfz = 'raupe', Modell makeRaupe (fahrzeuge.js). Sie fährt auf
// Ketten: dreht auf der Stelle, klettert fast überall hinauf, hält am Hang von selbst und wird auch bergab nicht schneller als ihr Antrieb
// (vmax). Mit F oder dem Knopf senken sich Schild und Fräse (r.werk): Vor dem Schild wächst eine Schneewalze, hinter der Fräse bleibt die
// geriffelte Spur. Nur zu sehen, nichts wird gespeichert: wie gut eine Piste präpariert ist, weiß allein die Simulation
FAHR.raupe = { s: 1.15, hub: 0.07, name: 'Pistenraupe', icon: '🚜', kette: 1, P: 30, vmax: 6.6, arbeit: 0.58, luft: 0.001, zieh: 0.24, L: 3.3, ein: 0, einV: 9, gier: 3.2, dreht: 0.85, hs: 0.3, mbr: 2.4, unter: 0, rueck: 3.4, wank: 0.02, breit: 2.2, lang: [3.6, -5],
  // Kreise [längs, quer, Halbmesser]: Schild, Wanne, Fräse
  stoss: [...[-2.1, -1.26, -0.42, 0.42, 1.26, 2.1].map((q) => [3.45 + Math.max(0, Math.abs(q) - 1.7) * 0.8, q, 0.42]), ...[1.7, 0.2, -1.4].flatMap((a) => [[a, 1.45, 0.75], [a, -1.45, 0.75]]), [-3.7, 2.05, 0.45], [-3.7, 0, 0.45], [-3.7, -2.05, 0.45]],
  reich: 9, sturz: Infinity, zd: 1.95, zielY: 2.1, lampe: 3.9, lampeY: 3.2, lampeV: -0.2, hell: 2.3, leise: 1.1, dreh: [850, 2150, 3], anzeige: 2400,
  tip: ['← → drehen, auch im Stand · ↑ fahren · ↓ bremsen, im Stand rückwärts · F Schild und Fräse · V Ansicht · Maus ziehen: umsehen · R Stellplatz · E aussteigen · Esc beenden', '◀ ▶ drehen, auch im Stand · ▲ fahren · ▼ bremsen, im Stand rückwärts · Schneeflocke: Schild und Fräse · wischen: umsehen'] };
FAHR.grund.raupe = {
  piste: { zug: 1.05, brems: 0.9, quer: 1.0, vorn: 1, roll: 0.05, luft: 0, staub: [0.97, 0.98, 1], spur: 1, laut: 2 }, tief: { zug: 0.95, brems: 0.9, quer: 0.9, vorn: 0.95, roll: 0.09, luft: 0, staub: [0.97, 0.98, 1], spur: 1, tief: 1, laut: 1.4 },
  weg: { zug: 0.95, brems: 0.85, quer: 0.9, vorn: 1, roll: 0.05, luft: 0, staub: [0.95, 0.96, 1], spur: 1, laut: 2.2 }, strasse: { zug: 0.6, brems: 0.55, quer: 0.7, vorn: 0.8, roll: 0.05, luft: 0, staub: [0.9, 0.92, 0.96], spur: 0.35, laut: 4 },
  eis: { zug: 0.3, brems: 0.25, quer: 0.3, vorn: 0.5, roll: 0.03, luft: 0, spur: 0.3, laut: 3 }, aper: { zug: 0.75, brems: 0.8, quer: 0.8, vorn: 0.8, roll: 0.08, luft: 0, laut: 2.6 }, bach: { zug: 0.6, brems: 0.7, quer: 0.7, vorn: 0.8, roll: 0.15, luft: 0.02, wasser: 1, laut: 1.6 },
};

const Raupe = {
  steht(m) { // alles fest in einem Netz; gehoben (abgestellt) oder in Arbeit, mit Fahrer
    const F = FZ.raupe, A = (g, x, y, z) => Fahrt.an(g, x, y, z); return [m.fest, this.teil(m.lenker, F.lenk, F.lenkX), ...[1, -1].flatMap((v) => [A(m.raupe[0], F.kette * v, 0, 0), ...F.rollen.map(([y, z]) => A(m.rolle, F.kette * v, y, z)), ...F.sterne.map(([y, z]) => A(m.stern, F.kette * v, y, z))])];
  },
  teil(g, p, rx) { const c = g.clone(); c.applyMatrix4(new THREE.Matrix4().makeRotationX(rx).setPosition(...p)); return c; },
  modell() {
    const m = makeRaupe(), F = FZ.raupe; m.arme = Fahrt.eins(m.arme); m.steht = Fahrt.eins([...this.steht(m), this.teil(m.schild, F.schild, -0.02), this.teil(m.fraese, F.fraese, 0.02)]);
    for (const k in m) if (k !== 'gelenk') for (const g of [].concat(m[k])) { g.shared = true; g.computeBoundingSphere(); } return m;
  },
  // die Pistenraupen der Nacht aus der Nähe (S3.updateDynamic): in Arbeit, mit Fahrer
  nah() {
    const m = Fahrt.modell('raupe'), F = FZ.raupe, g = m.gelenk, E = [...this.steht(m), this.teil(m.schild, F.schild, 0), this.teil(m.fraese, F.fraese, 0), m.beine], f = new THREE.Object3D(), k = new THREE.Object3D(), l = new THREE.Object3D(), o = new THREE.Object3D(), u = new THREE.Object3D(), S = new THREE.Vector3(), H = new THREE.Vector3();
    f.position.set(...g.huefte); f.rotation.x = g.lehne; k.position.set(...g.hals); f.add(k); l.position.set(...F.lenk); l.rotation.x = F.lenkX; f.updateMatrixWorld(true); l.updateMatrixWorld(true); const dazu = (q, e) => { const c = q.clone(); e.updateMatrixWorld(true); c.applyMatrix4(e.matrixWorld); E.push(c); };
    dazu(m.fahrer, f); dazu(m.kopf, k); dazu(m.arme, l); for (const v of [1, -1]) { fzArm(S.set(g.schulter[0] * v, g.schulter[1], g.schulter[2]).applyMatrix4(f.matrixWorld), H.set(g.hand[0] * v, g.hand[1], g.hand[2]).applyMatrix4(l.matrixWorld), v, o, u); dazu(m.oberarm, o); dazu(m.unterarm, u); }
    return Fahrt.eins(E);
  },
  aufbau(k, m, grp, auf, K) {
    const F = FZ.raupe; k.ketten = [1, -1].map((v) => ({ v, weg: 0, stege: m.raupe.map((g, i) => { const n = K(g, grp, [F.kette * v, 0, 0]); n.visible = !i; return n; }), rollen: [...F.rollen.map(([y, z]) => K(m.rolle, grp, [F.kette * v, y, z])), ...F.sterne.map(([y, z]) => K(m.stern, grp, [F.kette * v, y, z]))] }));
    const gr = (p) => { const g = new THREE.Group(); g.position.set(...p); auf.add(g); return g; }; k.schild = gr(F.schild); K(m.schild, k.schild); k.fraese = gr(F.fraese); K(m.fraese, k.fraese); k.walze = K(m.walze, k.schild); k.walze.visible = false; k.walze.castShadow = false;
    const s = (k.blink = new THREE.Sprite(glowBlend(new THREE.SpriteMaterial({ map: S3.glowTex, color: 0xff8a1c, depthWrite: false, transparent: true, opacity: 0, fog: false })))); s.position.set(...F.blink); auf.add(s); k.schein.push(s);
  },
  schnee(r) { return r.grund === 'piste' || r.grund === 'tief' || r.grund === 'weg'; },
  werk() { // Schild und Fräse senken oder heben
    const r = Ride.r; if (!r || r.kfz !== 'raupe' || r.fuss) return; if (!r.werk && !this.schnee(r)) { Fahrt.sagen('Hier liegt zu wenig Schnee für Schild und Fräse.', true); return; }
    r.werk = !r.werk; if (Sound.on) Sound.noise(0.5, 0.05, 420); this.knopf();
  },
  knopf() {
    const r = Ride.r, v = Ride.bar && Ride.bar.querySelector('.rd-view'); if (!v) return; let b = Ride.bar.querySelector('.rd-werk'); if (!r || r.kfz !== 'raupe' || r.fuss) { if (b) b.remove(); return; }
    if (!b) { b = el('button', 'btn rd-blick rd-werk', '<b>❄️</b><span></span>'); b.onclick = () => this.werk(); v.before(b); } b.lastElementChild.textContent = r.werk ? 'Heben' : 'Präparieren'; b.classList.toggle('primary', !!r.werk); b.setAttribute('aria-pressed', !!r.werk); b.title = (r.werk ? 'Schild und Fräse heben' : 'Schild und Fräse senken') + ' (F)'; b.setAttribute('aria-label', 'Schild und Fräse');
  },
  tick(r, dt) {
    // ohne Schnee (geräumte Straße) heben sich die Geräte, dahinter senken sie sich von selbst wieder
    r.ohne = clamp((r.ohne || 0) + (this.schnee(r) ? -dt : dt), 0, 0.6); const oben = r.oben; if (r.ohne > 0.5) r.oben = true; else if (r.ohne < 0.1) r.oben = false; if (r.werk && r.oben && !oben) Fahrt.sagen('Kein Schnee: Schild und Fräse heben sich, bis wieder welcher liegt.', true); const ab = r.werk && !r.oben;
    const zu = (a, z, v) => a + clamp(z - a, -v * dt, v * dt); r.hebS = zu(r.hebS ?? 1, ab ? 0 : 1, 0.75); r.hebF = zu(r.hebF ?? 1, ab && !r.rueck ? 0 : 1, 0.75); // rückwärts bleibt die Fräse oben
    // Schnee vor dem Schild: wächst mit dem Weg, im Tiefschnee schneller, und fließt an den Seiten ab; gehoben bleibt er liegen
    const u = Math.max(0, r.u); r.walze = clamp((r.walze || 0) + (r.hebS < 0.15 ? u * (r.U.tief ? 0.075 : 0.035) * (1 - (r.walze || 0)) : -0.9) * dt - (r.rueck ? 2 * dt : 0), 0, 1); r.roll2 = (r.roll2 || 0) + u * dt;
    if (r.rueck && r.u < -0.25 && Sound.on && (r.piep = (r.piep || 0) - dt) <= 0) { r.piep = 0.95; Sound.tone(1120, 0.4, 'square', 0.022); }
  },
  zeichnen(r, k, dt) {
    const F = FZ.raupe, s = FAHR.raupe.s; for (const q of k.ketten) {
      q.weg += (r.luft ? r.gas * 3 : r.u + r.gier * F.spur * s * q.v) * dt / s; const p = ((q.weg / F.teilung) % 1 + 1) % 1, i = Math.floor(p * 4); q.stege.forEach((n, j) => { n.visible = j === i; }); for (const n of q.rollen) n.rotation.x = q.weg / 0.36;
    }
    const z = (r.hebS ?? 1), f = (r.hebF ?? 1), e = (x) => x * x * (3 - 2 * x), n = clamp(r.verw || 0, -0.2, 0.2); k.schild.rotation.set(-0.3 * e(z) + r.nickF, 0, (1 - z) * n * 0.25); k.fraese.rotation.set(0.3 * e(f) + r.nickF, -r.steer * 0.05 * (1 - f), 0); k.schild.position.y = F.schild[1] - r.fed;
    const w = r.walze || 0; k.walze.visible = w > 0.04; if (k.walze.visible) { const h = 0.16 + 0.5 * w; k.walze.scale.set(3.9, h, h); k.walze.position.set(0, -0.66, 1.1 + h * 0.5); k.walze.rotation.x = Math.sin(r.roll2 * 5) * 0.05; }
  },
  licht(r, k, n) { const t = (performance.now() / 1000 * 1.15) % 1, a = Math.max(0, Math.cos((t - 0.5) * Math.PI * 2)) ** 6; k.blink.material.opacity = a * (0.45 + 0.5 * n); k.blink.scale.setScalar(0.5 + a * (0.9 + n)); },
  // Schneestaub: feiner Schleier hinter der Fräse über die ganze Breite, Brocken am Schild, sonst etwas an den Ketten
  fahne(r, dt) {
    const c = Math.cos(r.h), s = Math.sin(r.h), v = Math.abs(r.u), U = r.U, fein = S3.Q.powder === false ? 0.35 : 1, an = r.hebF < 0.2 && r.u > 0.4, teil = (a, b, o) => S3.emit('soft', { x: r.x + c * a - s * b, y: r.y + 0.15, z: r.z + s * a + c * b, vx: c * o.v - s * o.q, vz: s * o.v + c * o.q, vy: o.h, life: o.l, max: o.l, size: o.g, grow: o.w, col: U.staub || [0.85, 0.9, 0.95], g: o.f, drag: 0.94 });
    const zahl = (n) => { n *= dt * fein; return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); }; if (!U.staub && !U.wasser) return;
    if (an) for (let n = zahl(22 + v * 7); n > 0; n--) teil(-4.6, (Math.random() - 0.5) * 4.8, { v: -0.4, q: (Math.random() - 0.5) * 0.8, h: 0.5 + Math.random() * 1.1, l: 0.9, g: 0.25 + Math.random() * 0.4, w: 1.6, f: -1.6 });
    if (r.hebS < 0.2 && r.u > 0.5) for (let n = zahl(10 + v * 8 * (0.4 + (r.walze || 0))); n > 0; n--) { const q = Math.random() < 0.5 ? -1 : 1; teil(3.9, q * (1.4 + Math.random() * 1.1), { v: r.u * 0.9 + Math.random(), q: q * (0.4 + Math.random() * 1.3), h: 0.6 + Math.random() * 1.2, l: 0.6, g: 0.12 + Math.random() * 0.28, w: 1.1, f: -6 }); }
    if (v + Math.abs(r.gier) * 2 > 1) for (let n = zahl((v + Math.abs(r.gier) * 3) * (U.tief || U.wasser ? 5 : 2)); n > 0; n--) { const q = Math.random() < 0.5 ? -1 : 1; teil(-2.5, q * (1.1 + Math.random() * 1), { v: r.u * 0.2, q: 0, h: 0.5 + Math.random(), l: 0.6, g: 0.15 + Math.random() * 0.3, w: 1.3, f: -5 }); }
  },
  // Spuren: zwei Ketten mit Stegabdruck und die geriffelte Bahn der Fräse in fünf Streifen (folgt so auch welligem Boden)
  bild() {
    if (this.tex && this.texR === S3.renderer) return this.tex; const c = document.createElement('canvas'), N = 128; c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let a; if (x < 64) { const p = ((x + 0.5) / 64 * 7) % 1; a = smoothstep(0.1, 0.42, p) * (1 - smoothstep(0.5, 0.95, p)) * 0.95 + 0.05; } else { const p = ((y + 0.5) / N * 3) % 1, r = Math.min(x - 64, 127 - x) / 6; a = (p < 0.3 ? 1 : p < 0.42 ? 0.55 : 0.28) * clamp(r, 0, 1); }
      const i = (y * N + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = a * 255;
    }
    g.putImageData(d, 0, 0); const t = (this.tex = new THREE.CanvasTexture(c)); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData = { shared: true }; this.texR = S3.renderer; return t;
  },
  streifen: [[-1.587, 1.15, 1], [1.587, 1.15, 1], ...[-2, -1, 0, 1, 2].map((i) => [i * 0.986, 0.986, 0])], // [quer, Breite, Kette?]
  spurNetz(k) {
    const B = this.streifen, n = (k.sn = 760), N = n * B.length, g = new THREE.BufferGeometry(), I = new Uint32Array(N * 6), A = (m) => new THREE.BufferAttribute(new Float32Array(N * 4 * m), m).setUsage(THREE.DynamicDrawUsage), uv = A(2);
    for (let i = 0; i < N; i++) { I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); const t = B[Math.floor(i / n)][2], a = t ? 0.505 : 0.004, b = t ? 0.995 : 0.496; uv.setXY(i * 4, a, 0); uv.setXY(i * 4 + 1, b, 0); uv.setXY(i * 4 + 2, a, 1); uv.setXY(i * 4 + 3, b, 1); }
    g.setAttribute('position', A(3)); g.setAttribute('uv', uv); g.setAttribute('color', A(4)); g.setIndex(new THREE.BufferAttribute(I, 1));
    k.spur = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.bild(), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); k.spur.frustumCulled = false; k.spur.renderOrder = 2; S3.root.add(k.spur); k.si = 0; k.sl = null;
  },
  spurZug(r, k) {
    const al = r.luft ? 0 : 0.42 * (r.U.spur || 0); if (!al) { k.sl = null; return; } const an = r.hebF < 0.12 && r.u > 0;
    if (k.sl && Math.hypot(r.x - k.sl.x, r.z - k.sl.z) < 0.6) return; const c = Math.cos(r.h), n = Math.sin(r.h), hi = an ? -4.7 : -2.2, B = this.streifen, N = k.sn;
    // die Fräse zieht über den Kettenabdruck: dort bleibt nur die Riffelung
    const P = B.map(([q, b]) => [q - b / 2, q + b / 2].map((s) => { const x = r.x + c * hi - n * s, z = r.z + n * hi + c * s; return [x, Fahrt.flaeche(x, z, r.y + 0.6) + r.heb + 0.03, z]; })), a = B.map(([, , t]) => (t ? (an ? 0 : al) : an ? al * 0.95 : 0));
    const neu = k.sl && k.sl.an === an && Math.hypot(r.x - k.sl.x, r.z - k.sl.z) < 6; if (neu) {
      const p = k.spur.geometry.attributes.position, q = k.spur.geometry.attributes.color;
      B.forEach((_, j) => { const i = (j * N + k.si) * 4; [k.sl.P[j][0], k.sl.P[j][1], P[j][0], P[j][1]].forEach((v, m) => { p.setXYZ(i + m, ...v); q.setXYZW(i + m, 0.05, 0.085, 0.15, m < 2 ? k.sl.a[j] : a[j]); }); p.addUpdateRange(i * 3, 12); q.addUpdateRange(i * 4, 16); }); p.needsUpdate = q.needsUpdate = true; k.si = (k.si + 1) % N;
    }
    k.sl = { x: r.x, z: r.z, P, an, a: neu ? a : a.map(() => 0) };
  },
};
