'use strict';
// Pistenraupe fahren (Winter, seit 3.39.0). Spielart von Fahrt (fahren.js) mit Ride.r.kfz = 'raupe', Modell makeRaupe (fahrzeuge.js). Sie fährt auf
// Ketten: dreht auf der Stelle, klettert fast überall hinauf, hält am Hang von selbst und wird auch bergab nicht schneller als ihr Antrieb
// (vmax). Auf Schnee laufen Fräse und Glättbrett vorwärts immer mit und ziehen die Rillen. Mit F oder dem Knopf senkt sich das Schild (r.werk),
// davor wächst eine Schneewalze. Nur zu sehen, nichts wird gespeichert: wie gut eine Piste präpariert ist, weiß allein die Simulation
FAHR.raupe = { s: 1.15, hub: 0.07, name: 'Pistenraupe', icon: '🚜', kette: 1, P: 60, vmax: 6.6, arbeit: 0.7, luft: 0.001, zieh: 0.24, L: 3.3, ein: 0, einV: 9, gier: 3.2, dreht: 0.85, hs: 0.3, mbr: 2.4, unter: 0, rueck: 3.4, wank: 0.02, breit: 2.2, lang: [3.6, -5],
  // Kreise [längs, quer, Halbmesser]: Schild, Wanne, Fräse
  stoss: [...[-2.1, -1.26, -0.42, 0.42, 1.26, 2.1].map((q) => [3.45 + Math.max(0, Math.abs(q) - 1.7) * 0.8, q, 0.42]), ...[1.7, 0.2, -1.4].flatMap((a) => [[a, 1.45, 0.75], [a, -1.45, 0.75]]), [-3.7, 2.05, 0.45], [-3.7, 0, 0.45], [-3.7, -2.05, 0.45]],
  reich: 9, sturz: Infinity, zd: 2.25, zielY: 1.5, lampe: 3.9, lampeY: 3.2, lampeV: -0.2, hell: 2.3, leise: 1.1, dreh: [850, 2150, 3], anzeige: 2400,
  tip: ['← → drehen, auch im Stand · ↑ fahren · ↓ bremsen, im Stand rückwärts · F Schild · V Ansicht · Maus ziehen: umsehen · R Stellplatz · E aussteigen · Esc beenden', '◀ ▶ drehen, auch im Stand · ▲ fahren · ▼ bremsen, im Stand rückwärts · Schneeflocke: Schild · wischen: umsehen'] };
FAHR.grund.raupe = {
  // zug, brems, quer über 1: Die Stege beißen sich in den Schnee, dazu hilft am Steilhang die Seilwinde (nicht gezeigt). So hält sie bis rund 150 %
  piste: { zug: 2.2, brems: 2.2, quer: 1.9, vorn: 1, roll: 0.05, luft: 0, staub: [0.97, 0.98, 1], spur: 1, laut: 2 }, tief: { zug: 2.0, brems: 2.0, quer: 1.8, vorn: 0.95, roll: 0.09, luft: 0, staub: [0.97, 0.98, 1], spur: 1, tief: 1, laut: 1.4 },
  weg: { zug: 1.8, brems: 1.8, quer: 1.6, vorn: 1, roll: 0.05, luft: 0, staub: [0.95, 0.96, 1], spur: 1, laut: 2.2 }, strasse: { zug: 0.6, brems: 0.55, quer: 0.7, vorn: 0.8, roll: 0.05, luft: 0, staub: [0.9, 0.92, 0.96], spur: 0.35, laut: 4 },
  eis: { zug: 0.3, brems: 0.25, quer: 0.3, vorn: 0.5, roll: 0.03, luft: 0, spur: 0.3, laut: 3 }, aper: { zug: 1.5, brems: 1.5, quer: 1.4, vorn: 0.8, roll: 0.08, luft: 0, laut: 2.6 }, bach: { zug: 0.6, brems: 0.7, quer: 0.7, vorn: 0.8, roll: 0.15, luft: 0.02, wasser: 1, laut: 1.6 },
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
  werk() { // Schild senken oder heben
    const r = Ride.r; if (!r || r.kfz !== 'raupe' || r.fuss) return; if (!r.werk && !this.schnee(r)) { Fahrt.sagen('Hier liegt zu wenig Schnee für das Schild.', true); return; }
    r.werk = !r.werk; if (Sound.on) Sound.noise(0.5, 0.05, 420); this.knopf();
  },
  knopf() {
    const r = Ride.r, v = Ride.bar && Ride.bar.querySelector('.rd-view'); if (!v) return; let b = Ride.bar.querySelector('.rd-werk'); if (!r || r.kfz !== 'raupe' || r.fuss) { if (b) b.remove(); return; }
    if (!b) { b = el('button', 'btn rd-blick rd-werk', '<b>❄️</b><span></span>'); b.onclick = () => this.werk(); v.before(b); } b.lastElementChild.textContent = r.werk ? 'Schild heben' : 'Schild senken'; b.classList.toggle('primary', !!r.werk); b.setAttribute('aria-pressed', !!r.werk); b.title = (r.werk ? 'Schild heben' : 'Schild senken') + ' (F)'; b.setAttribute('aria-label', 'Räumschild');
  },
  tick(r, dt) {
    // ohne Schnee (geräumte Straße) heben sich die Geräte, dahinter senken sie sich von selbst wieder
    r.ohne = clamp((r.ohne || 0) + (this.schnee(r) ? -dt : dt), 0, 0.6); const oben = r.oben; if (r.ohne > 0.5) r.oben = true; else if (r.ohne < 0.1) r.oben = false; if (r.werk && r.oben && !oben) Fahrt.sagen('Kein Schnee: Das Schild hebt sich, bis wieder welcher liegt.', true); const ab = r.werk && !r.oben;
    const zu = (a, z, v) => a + clamp(z - a, -v * dt, v * dt); r.hebS = zu(r.hebS ?? 1, ab ? 0 : 1, 0.75); r.hebF = zu(r.hebF ?? 1, !r.oben && !r.rueck ? 0 : 1, 0.9); // rückwärts bleibt die Fräse oben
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
  // ---------- Klang: großer Sechszylinder-Diesel, Ketten, Hydraulik und Fräse ----------
  // Aus einzelnen Zündungen berechnet und als Schleifen abgespielt, je zwei Lagen (langsam und schnell), zwischen denen überblendet wird: Nur so bleibt
  // der Klang des Motors gleich, wenn sich die Drehzahl ändert
  schleife(ac, rate, n, schlag) { // n Schläge mit rate je Sekunde, im Kreis gerechnet (nahtlos)
    const R = ac.sampleRate, N = Math.round(n / rate * R), b = ac.createBuffer(1, N, R), D = b.getChannelData(0);
    const ton = (t0, f, tau, a, fall = 0) => { const s = Math.round(t0 * R), m = Math.min(N, Math.ceil(tau * 7 * R)); let ph = 0; for (let i = 0; i < m; i++) { const t = i / R, h = Math.min(1, t / 0.0006) * Math.exp(-t / tau); ph += f * (1 + fall * Math.exp(-t / 0.008)) / R; D[(((s + i) % N) + N) % N] += a * h * Math.sin(ph * 6.2832); } };
    const rausch = (t0, l, f, a) => { const s = Math.round(t0 * R), m = Math.min(N, Math.ceil(l * 5 * R)), k = 1 - Math.exp(-6.2832 * f / R); let p = 0, q = 0; for (let i = 0; i < m; i++) { p += (Math.random() * 2 - 1 - p) * k; q += (p - q) * k * 0.3; D[(((s + i) % N) + N) % N] += a * (p - q) * Math.min(1, i / R / 0.001) * Math.exp(-i / R / l); } };
    for (let i = 0; i < n; i++) schlag(i, (i + (Math.random() - 0.5) * 0.05) / rate, ton, rausch);
    let m = 0, mw = 0; for (let i = 0; i < N; i++) mw += D[i] / N; for (let i = 0; i < N; i++) { D[i] -= mw; m += D[i] * D[i] / N; } const g = 0.3 / Math.sqrt(m || 1); for (let i = 0; i < N; i++) D[i] = Math.tanh(D[i] * g * 1.3) / 1.3; return b;
  },
  tonBau(T) {
    const ac = T.ac, aus = ac.createGain(), tp = ac.createBiquadFilter(); aus.gain.value = 0; tp.type = 'lowpass'; tp.frequency.value = 5000; tp.Q.value = 0.4; tp.connect(aus); aus.connect(ac.destination);
    const Q = {}, offen = [], lage = (k, f) => offen.push(() => { const b = f(), q = ac.createBufferSource(), g = ac.createGain(); q.buffer = b; q.loop = true; g.gain.value = 0; q.connect(g); g.connect(tp); q.start(); Q[k] = { q, g }; }); // eine Schleife je Aufruf von ton: Zusammen dauern sie 0,3 s, das wäre ein Ruckler
    // ein Zylinder zündet: dumpfer Schlag, Auspuff, Gehäuse, kurzes Nageln; jeder Zylinder klingt ein wenig anders
    const zyl = [1, 0.84, 1.08, 0.9, 1.12, 0.87], motor = (last) => (i, t, ton, rausch) => { const z = zyl[i % 6] * (0.93 + Math.random() * 0.14), v = 1 + (i % 6 - 2.5) * 0.012; ton(t, 62 * v, 0.03, 1.0 * z, 0.5); ton(t, 118 * v, 0.02, 0.75 * z, 0.25); ton(t + 0.001, 205 * v, 0.016, 0.72 * z); ton(t + 0.001, 390, 0.011, 0.5 * z); ton(t + 0.001, 640 * v, 0.006, 0.28 * z); ton(t, 1150 * v, 0.0045, 0.3 * z * last); ton(t + 0.0004, 1870, 0.003, 0.2 * z * last); ton(t + 0.0006, 2900 * v, 0.002, 0.1 * z * last); rausch(t, 0.007, 2600, 0.7 * z * last); rausch(t + 0.004, 0.022, 420, 0.8 * z); };
    lage('leer', () => this.schleife(ac, 850 / 20, 60, motor(0.8))); lage('voll', () => this.schleife(ac, 1750 / 20, 60, motor(1.5)));
    // Kette: Steg schlägt auf, Schnee knirscht
    const kette = (i, t, ton, rausch) => { const z = 0.6 + Math.random() * 0.6; ton(t, 310 + Math.random() * 40, 0.012, 0.3 * z); ton(t, 760 + (i % 2) * 90, 0.014, 0.2 * z); ton(t + 0.002, 1630 + (i % 3) * 120, 0.009, 0.1 * z); rausch(t, 0.025, 1500, 1.5 * z); rausch(t + 0.03, 0.05, 700, 1.2 * z); };
    lage('kl', () => this.schleife(ac, 1.3 / 0.23, 18, kette)); lage('ks', () => this.schleife(ac, 4 / 0.23, 36, kette));
    // Fräse: viele kleine Messer im Schnee
    lage('fr', () => this.schleife(ac, 55, 90, (i, t, ton, rausch) => { ton(t, 96, 0.012, 0.35); rausch(t, 0.012, 1100, (0.7 + Math.random() * 0.6)); }));
    const o = ac.createOscillator(), og = ac.createGain(), o2 = ac.createOscillator(), og2 = ac.createGain(); o.type = 'triangle'; o2.type = 'sine'; og.gain.value = og2.gain.value = 0; o.connect(og); og.connect(tp); o2.connect(og2); og2.connect(tp); o.start(); o2.start(); // Hydraulik, Turbolader
    return (T.raupe = { aus, tp, Q, offen, o, og, o2, og2 });
  },
  ton(r, T, n) {
    const da = r.kfz === 'raupe', R = T.raupe || this.tonBau(T), set = (p, v, t = 0.07) => p.setTargetAtTime(v, n, t); set(R.aus.gain, da ? (r.fp ? 0.34 : 0.3) * (r.fuss ? 0.4 : 1) : 0, 0.12); if (!da) return; if (R.offen.length) R.offen.shift()();
    const K = FAHR.raupe, x = clamp((r.rpm - K.dreh[0]) / (K.dreh[1] - K.dreh[0]), 0, 1), an = r.fuss ? 0 : 1, last = clamp(r.gas * (0.45 + Math.max(0, r.sl) * 0.6 + (r.walze || 0) * 0.25) + Math.abs(r.gier) * 0.3, 0, 1) * an, v = (Math.abs(r.u) + Math.abs(r.gier) * 1.6) * an, Q = R.Q, lage = (k, g, tempo) => { if (Q[k]) { set(Q[k].g.gain, g); set(Q[k].q.playbackRate, tempo); } }, misch = (a, b, t, g, ta, tb) => { lage(a, g * Math.cos(t * 1.5708), ta); lage(b, g * Math.sin(t * 1.5708), tb); };
    misch('leer', 'voll', smoothstep(0.15, 0.75, x), 0.62 + 0.38 * last, r.rpm / 850, r.rpm / 1750); misch('kl', 'ks', smoothstep(1.3, 3.4, v), r.luft ? 0 : Math.min(1, v / 2.5) * (r.grund === 'strasse' ? 0.5 : 0.3) * (r.fp ? 0.6 : 1), clamp(v / 1.3, 0.2, 2.2), clamp(v / 4, 0.4, 2));
    lage('fr', an * (1 - (r.hebF ?? 1)) * (r.u > 0.3 ? 0.2 : 0.05) * (r.fp ? 0.6 : 1), 0.75 + 0.35 * x); set(R.o.frequency, 190 + 62 * v + 60 * last); set(R.og.gain, Math.min(1, v / 1.5) * 0.016); set(R.o2.frequency, 1500 + 2300 * x); set(R.og2.gain, 0.006 * x * last);
    set(R.tp.frequency, r.fp ? 900 + 700 * last : 3400 + 2600 * last); // in der Kabine dumpfer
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
    if (k.sl && Math.hypot(r.x - k.sl.x, r.z - k.sl.z) < 0.6) return; const c = Math.cos(r.h), n = Math.sin(r.h), hi = (an ? -4.5 : -2.2) * Math.cos(r.nick), B = this.streifen, N = k.sn;
    // die Fräse zieht über den Kettenabdruck: dort bleibt nur die Riffelung
    const P = B.map(([q, b]) => [q - b / 2, q + b / 2].map((s) => { const x = r.x + c * hi - n * s, z = r.z + n * hi + c * s; return [x, Fahrt.flaeche(x, z, r.y + 0.6) + r.heb + 0.03, z]; })), a = B.map(([, , t]) => (t ? (an ? 0 : al) : an ? Math.min(0.62, al * 1.5) : 0));
    const neu = k.sl && k.sl.an === an && Math.hypot(r.x - k.sl.x, r.z - k.sl.z) < 6; if (neu) {
      const p = k.spur.geometry.attributes.position, q = k.spur.geometry.attributes.color;
      B.forEach((_, j) => { const i = (j * N + k.si) * 4; [k.sl.P[j][0], k.sl.P[j][1], P[j][0], P[j][1]].forEach((v, m) => { p.setXYZ(i + m, ...v); q.setXYZW(i + m, 0.05, 0.085, 0.15, m < 2 ? k.sl.a[j] : a[j]); }); p.addUpdateRange(i * 3, 12); q.addUpdateRange(i * 4, 16); }); p.needsUpdate = q.needsUpdate = true; k.si = (k.si + 1) % N;
    }
    k.sl = { x: r.x, z: r.z, P, an, a: neu ? a : a.map(() => 0) };
  },
};
