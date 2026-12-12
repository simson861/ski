'use strict';
// Maus, Tastatur und Touch: Kamera (verschieben, zoomen, drehen, kippen) und Werkzeuge.
// Maus wie in Karten-Apps: links greift das Gelände (der gegriffene Punkt bleibt unter dem Cursor),
// rechts/Mitte oder Alt+links dreht und kippt um den Punkt unter dem Cursor, das Mausrad zoomt zum Cursor.
// Tastatur über e.code (gleiche Lage auf QWERTZ, QWERTY und AZERTY), stufenlos in der Spielschleife.

// Tastenbelegung (physische Lage) → Aktion
const CAM_KEYS = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyQ: 'rotL', KeyE: 'rotR', KeyR: 'tiltUp', PageUp: 'tiltUp', KeyF: 'tiltDown', PageDown: 'tiltDown',
  NumpadAdd: 'zoomIn', NumpadSubtract: 'zoomOut',
};
const CAM = {
  move: 0.9,     // Verschieben per Taste: Bruchteil des Kameraabstands pro Sekunde
  fast: 3,       // Shift
  rot: 1.4,      // Drehen per Taste (rad/s)
  tilt: 0.8,     // Kippen per Taste (rad/s)
  zoom: 1.4,     // Zoomen per Taste (ln-Faktor pro Sekunde)
  ease: 0.12,    // Anfahren/Abbremsen der Tasten (Zeitkonstante, s)
  zoomT: 0.05,   // Mausrad-Zoom: Zeitkonstante (≈ 150 ms bis zum Ziel)
  wheel: 0.0012, // Mausrad: ln-Faktor pro Pixel
  pinch: 0.01,   // Trackpad-Pinch (wheel mit ctrlKey): ln-Faktor pro Pixel
  yaw: 0.006, pitch: 0.004, // Drehen/Kippen mit der Maus (rad pro Pixel)
  inertia: 0.3,  // Trägheit nach dem Loslassen (Zeitkonstante, s)
};
// Touch-Gesten wie in Karten-Apps (CSS-Pixel): erst nach einigen Pixeln wird entschieden, was die Geste ist,
// danach ist sie bis zum Loslassen festgelegt
const TOUCH = {
  slop: 7,          // Tippen bis zu dieser Bewegung
  decide: 12,       // zwei Finger: Entscheidung Kippen/Karte nach dieser Bewegung
  tiltAng: 30,      // Kippen: Fingerbewegung höchstens so viele Grad von der Senkrechten
  tiltDist: 0.1,    // Kippen: Fingerabstand ändert sich um weniger als 10 %
  rotStart: 12,     // Drehen erst ab dieser Verdrehung (Grad) …
  rotArc: 14,       // … und diesem Weg je Finger (Pixel): liegen die Finger eng beisammen, ist der Winkel sonst nur Zittern
  rotMin: 40,       // Drehen nur mit mindestens diesem Fingerabstand (Pixel)
  tilt: 0.005,      // Kippen (rad pro Pixel)
  dtapMs: 300, dtapPx: 40, // Doppeltipp: Zeit und Abstand zum ersten Tipp
  twoTapMs: 300,    // Zwei-Finger-Tipp: höchstens so lange
  oneZoom: 0.01,    // Einhand-Zoom: ln-Faktor pro Pixel (nach unten = hinein)
};

// Greifen mit festgehaltenem Geländepunkt nur, wenn der Blick steil genug auf ihn trifft (Sinus des Winkels, gut 8°).
// Flacher – Gegenhang, Grat, Horizont – verschiebt ein Pixel die Karte um Hunderte Meter, und liegt der Punkt höher
// als die Kamera, sogar in die falsche Richtung. Dann wird die Karte mit gleichmäßigem Tempo verschoben.
const GRAB_MIN = 0.15;
// Drehpunkt der Zwei-Finger-Geste höchstens so oft so weit weg wie das Blickziel: Um einen fernen Gegenhang schwenkt die
// Kamera sonst in einem Kilometer weiten Bogen
const PIVOT_FAR = 2.5;

const Input = {
  pts: new Map(), mode: null, start: null, last: null, pinch: null, moved: false, button: 0,
  keys: new Map(), shift: false, mod: false, kv: { x: 0, y: 0, rot: 0, tilt: 0, zoom: 0 },
  zoomLog: 0, zAnchor: null, grab: null, pivot: null, inert: null, fly: null, samples: [],
  init(cv) {
    this.cv = cv;
    cv.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e, true));
    cv.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    cv.addEventListener('dblclick', (e) => this.dblclick(e));
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.keydown(e));
    window.addEventListener('keyup', (e) => this.keyup(e));
    // iOS Safari: Seitenzoom per Pinch abseits der Karte verhindern (user-scalable=no wird dort ignoriert)
    for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
    const release = () => { this.keys.clear(); this.shift = this.mod = false; Ride.keys.clear(); Ride.touch.clear(); };
    window.addEventListener('blur', () => { release(); this.tReset(); });
    document.addEventListener('visibilitychange', () => { release(); this.tReset(); if (document.hidden) { this.pts.clear(); this.mode = null; this.start = null; } });
    // Abgleich mit den Fingern, die wirklich auf dem Bildschirm liegen (siehe tSync)
    for (const ev of ['touchstart', 'touchend', 'touchcancel']) window.addEventListener(ev, (e) => this.tSync(e), { passive: true, capture: true });
  },
  get inertiaOn() { return Store.get('gipfelglueck-inertia') !== '0'; },
  set inertiaOn(v) { Store.set('gipfelglueck-inertia', v ? '1' : '0'); },

  // ---------- Tastatur ----------
  typing(e) {
    const t = e.target, a = document.activeElement;
    for (const el of [t, a]) if (el && el.nodeType === 1 && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return true;
    return false;
  },
  keydown(e) {
    this.shift = e.shiftKey; this.mod = e.ctrlKey || e.altKey || e.metaKey;
    if (this.typing(e)) return;
    if (Ride.active) { Ride.key(e, true); return; }
    if (e.code === 'Escape') { if (Photo.active) Photo.close(); else UI.cancelTool(); return; }
    if (this.mod) return; // Strg/Alt/Cmd-Kombinationen gehören dem Browser
    if (e.code === 'Space') { if (!e.repeat) UI.togglePause(); e.preventDefault(); return; }
    if (e.code === 'Home' || e.code === 'KeyN') { this.north(); e.preventDefault(); return; }
    const act = CAM_KEYS[e.code] || (e.key === '+' || e.key === '=' ? 'zoomIn' : e.key === '-' ? 'zoomOut' : null);
    if (!act) return;
    e.preventDefault();
    this.keys.set(e.code, act);
    this.stopMotion(true);
    S3.cam.follow = null;
  },
  keyup(e) {
    this.shift = e.shiftKey; this.mod = e.ctrlKey || e.altKey || e.metaKey;
    this.keys.delete(e.code);
    if (Ride.active) Ride.key(e, false);
  },
  // Norden oben: weich zurückdrehen (um die Bildmitte)
  north(pitch) {
    const c = S3.cam, to = Math.round(c.yaw / (Math.PI * 2)) * Math.PI * 2;
    this.fly = { t: 0, dur: 0.4, yaw: [c.yaw, to], pitch: pitch === undefined ? null : [c.pitch, pitch] };
  },
  // Neigung weich ändern (2D/3D-Knopf)
  tiltTo(pitch) { const c = S3.cam; this.inert = null; this.fly = { t: 0, dur: 0.45, pitch: [c.pitch, clamp(pitch, S3.pitchMin(), S3.pitchMax())] }; },

  // ---------- Spielschleife ----------
  tick(dt) {
    if (!S3.G || Ride.active) return;
    const c = S3.cam;
    // Tasten: Zielgeschwindigkeit, weich angefahren und abgebremst
    const on = (a) => { for (const v of this.keys.values()) if (v === a) return 1; return 0; };
    const live = !this.mod;
    const goal = live ? { x: on('right') - on('left'), y: on('fwd') - on('back'), rot: on('rotR') - on('rotL'), tilt: on('tiltDown') - on('tiltUp'), zoom: on('zoomOut') - on('zoomIn') } : { x: 0, y: 0, rot: 0, tilt: 0, zoom: 0 };
    const k = 1 - Math.exp(-dt / CAM.ease), v = this.kv;
    let any = false;
    for (const a in v) { v[a] += (goal[a] - v[a]) * k; if (Math.abs(v[a]) < 0.002 && !goal[a]) v[a] = 0; if (v[a]) any = true; }
    if (any) {
      const sp = c.dist * CAM.move * (this.shift ? CAM.fast : 1) * dt;
      const r = [Math.cos(c.yaw), Math.sin(c.yaw)], f = [Math.sin(c.yaw), -Math.cos(c.yaw)];
      c.x += (r[0] * v.x + f[0] * v.y) * sp; c.z += (r[1] * v.x + f[1] * v.y) * sp;
      c.yaw += v.rot * CAM.rot * dt * (this.shift ? 1.5 : 1);
      c.pitch = clamp(c.pitch + v.tilt * CAM.tilt * dt, S3.pitchMin(), S3.pitchMax());
      if (v.zoom) c.dist = clamp(c.dist * Math.exp(v.zoom * CAM.zoom * dt * (this.shift ? 2 : 1)), S3.zoomMin(), S3.zoomMax());
      S3.retarget();
    }
    // Mausrad-Zoom: exponentiell zum Ziel, der Geländepunkt unter dem Cursor bleibt stehen
    if (this.zoomLog) {
      const step = Math.abs(this.zoomLog) < 1e-4 ? this.zoomLog : this.zoomLog * (1 - Math.exp(-dt / CAM.zoomT));
      this.zoomLog -= step;
      this.scaleAbout(this.zAnchor, Math.exp(step));
      if (Math.abs(this.zoomLog) < 1e-4) this.zoomLog = 0;
    }
    // Fahrt (Doppelklick, Norden)
    if (this.fly) {
      const F = this.fly; F.t = Math.min(F.dur, F.t + dt);
      const u = F.t / F.dur, e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      if (F.yaw) c.yaw = lerp(F.yaw[0], F.yaw[1], e);
      if (F.pitch) c.pitch = lerp(F.pitch[0], F.pitch[1], e);
      if (F.to) {
        c.x = lerp(F.from.x, F.to.x, e); c.y = lerp(F.from.y, F.to.y, e); c.z = lerp(F.from.z, F.to.z, e);
        c.dist = Math.exp(lerp(Math.log(F.from.dist), Math.log(F.to.dist), e));
      }
      if (F.t >= F.dur) this.fly = null;
    }
    // Trägheit nach dem Loslassen
    if (this.inert) {
      const I = this.inert, d = Math.exp(-dt / CAM.inertia);
      if (I.kind === 'pan') { c.x += I.vx * dt; c.z += I.vz * dt; S3.retarget(); I.vx *= d; I.vz *= d; if (Math.hypot(I.vx, I.vz) < c.dist * 0.01) this.inert = null; }
      else { this.orbitStep(I.vy * dt, I.vp * dt); I.vy *= d; I.vp *= d; if (Math.abs(I.vy) + Math.abs(I.vp) < 0.01) this.inert = null; }
    }
  },
  // laufende Bewegungen anhalten (neue Eingabe übernimmt)
  stopMotion(keepZoom) { this.inert = null; this.fly = null; if (!keepZoom) { this.zoomLog = 0; } },

  // ---------- Zoomen ----------
  wheel(e) {
    e.preventDefault();
    if (!S3.G) return;
    this.inert = null; this.fly = null;
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 600 : 1);
    // Pinch auf dem Trackpad kommt als wheel mit ctrlKey und kleinen Werten: eigene, feinere Empfindlichkeit
    this.zoomAt(clamp(px, -600, 600) * (e.ctrlKey ? CAM.pinch : CAM.wheel), e.clientX, e.clientY);
  },
  zoomAt(logF, px, py) {
    const c = S3.cam;
    S3.syncCamera();
    const g = c.follow ? null : S3.pickGround(px, py);
    this.zAnchor = g ? { x: g.x, y: g.y, z: g.z } : null;
    const lo = Math.log(S3.zoomMin() / c.dist), hi = Math.log(S3.zoomMax() / c.dist);
    this.zoomLog = clamp(this.zoomLog + logF, lo, hi);
  },
  // Kamera und Ziel um den Punkt P strecken: P bleibt an derselben Bildschirmstelle
  scaleAbout(P, s) {
    const c = S3.cam, nd = clamp(c.dist * s, S3.zoomMin(), S3.zoomMax());
    s = nd / c.dist;
    if (P) { c.x = P.x + (c.x - P.x) * s; c.y = P.y + (c.y - P.y) * s; c.z = P.z + (c.z - P.z) * s; }
    c.dist = nd;
    S3.retarget();
  },
  // sofortiger Zoom zur Bildmitte (Zwei-Finger-Geste)
  zoom(f) { this.scaleAbout(null, f); },
  dblclick(e) {
    if (e.button !== 0 || UI.tool || !S3.G || this.lastType === 'touch') return;
    S3.syncCamera();
    const g = S3.pickGround(e.clientX, e.clientY); if (!g) return;
    const c = S3.cam;
    this.stopMotion(); c.follow = null;
    this.fly = { t: 0, dur: 0.5, from: { x: c.x, y: c.y, z: c.z, dist: c.dist }, to: { x: g.x, y: g.y, z: g.z, dist: clamp(c.dist / 1.8, S3.zoomMin(), S3.zoomMax()) } };
  },

  // ---------- Verschieben ----------
  // Geländepunkt zum Greifen: Gelände unter dem Cursor, sonst die waagrechte Ebene in Zielhöhe
  grabAt(px, py) {
    S3.syncCamera();
    const g = S3.pickGround(px, py);
    if (g) return { x: g.x, y: g.y, z: g.z };
    const r = S3.rayAt(px, py), o = r.origin, d = r.direction;
    if (d.y > -0.01) return null;
    const t = (S3.cam.y - o.y) / d.y;
    return { x: o.x + d.x * t, y: S3.cam.y, z: o.z + d.z * t };
  },
  // Trifft der Blick steil genug auf den Punkt, um ihn unter dem Finger festzuhalten?
  grabOk(P) {
    if (!P) return false;
    const o = S3.camera.position;
    return (o.y - P.y) / (Math.hypot(P.x - o.x, P.y - o.y, P.z - o.z) || 1) > GRAB_MIN;
  },
  // Ein-Finger- und Maus-Verschieben: gegriffenen Punkt festhalten; wo das nicht (mehr) geht, für den Rest der Geste
  // gleichmäßig verschieben (kein Wechsel hin und her, sonst ruckelt es)
  drag(px, py, dx, dy) {
    if (this.grab && this.panTo(px, py, Math.hypot(dx, dy))) return;
    this.grab = null; this.pan(dx, dy);
  },
  // so verschieben, dass der gegriffene Punkt wieder unter dem Cursor liegt; false = Blick dafür zu flach
  // move: Fingerweg seit dem letzten Schritt (Pixel)
  panTo(px, py, move) {
    const c = S3.cam, G0 = this.grab;
    S3.syncCamera();
    const r = S3.rayAt(px, py), o = r.origin, d = r.direction;
    const t = (G0.y - o.y) / d.y;
    if (d.y > -GRAB_MIN || t <= 0) return false;
    let dx = G0.x - (o.x + d.x * t), dz = G0.z - (o.z + d.z * t);
    // Höchstens so weit, wie es zum Fingerweg passt (mit Luft): Streift die Kamera einen Grat, wird sie angehoben, und
    // die Karte schösse sonst in einem Satz hinterher. Den Rest holen die nächsten Schritte auf.
    const L = Math.hypot(dx, dz), lim = (move * 2 + 3) * t * 0.77 / S3.H / -d.y;
    if (L > lim) { dx *= lim / L; dz *= lim / L; }
    c.x += dx; c.z += dz; c.follow = null;
    S3.retarget();
    return true;
  },
  // gleichmäßig verschieben, Tempo nach dem Kameraabstand (ohne gegriffenen Punkt)
  pan(dx, dy) {
    const c = S3.cam;
    const k = c.dist * 0.77 / S3.H;
    const fk = k / Math.max(0.35, Math.sin(c.pitch));
    const r = [Math.cos(c.yaw), Math.sin(c.yaw)], f = [Math.sin(c.yaw), -Math.cos(c.yaw)];
    c.x += -r[0] * dx * k + f[0] * dy * fk; c.z += -r[1] * dx * k + f[1] * dy * fk;
    c.follow = null;
    S3.retarget();
  },

  // ---------- Drehen und Kippen ----------
  // um die senkrechte und die waagrechte Achse durch den Drehpunkt: der Punkt bleibt an seiner Bildschirmstelle
  orbitStep(a, b) {
    const c = S3.cam, P = this.pivot || { x: c.x, y: c.y, z: c.z };
    if (a) {
      const ca = Math.cos(a), sa = Math.sin(a), rx = c.x - P.x, rz = c.z - P.z;
      c.x = P.x + rx * ca - rz * sa; c.z = P.z + rx * sa + rz * ca; c.yaw += a;
    }
    const np = clamp(c.pitch + b, S3.pitchMin(), S3.pitchMax());
    b = np - c.pitch;
    if (b) {
      const axis = this._ax.set(Math.cos(c.yaw), 0, Math.sin(c.yaw)), v = this._v.set(c.x - P.x, c.y - P.y, c.z - P.z).applyAxisAngle(axis, -b);
      const old = { x: c.x, y: c.y, z: c.z, pitch: c.pitch };
      c.x = P.x + v.x; c.y = P.y + v.y; c.z = P.z + v.z; c.pitch = np;
      // Kamera nicht unter das Gelände kippen
      const cp = Math.cos(c.pitch), cx = c.x - Math.sin(c.yaw) * cp * c.dist, cz = c.z + Math.cos(c.yaw) * cp * c.dist;
      if (c.y + Math.sin(c.pitch) * c.dist < S3.groundAt(cx, cz) + 25) Object.assign(c, old);
    }
    S3.retarget();
  },
  _ax: new THREE.Vector3(), _v: new THREE.Vector3(),

  // ---------- Zeiger ----------
  cursor(k) { if (this.cv) this.cv.style.cursor = k; },
  // für die Trägheit: Verlauf der letzten Bewegungen (Zeit = Zeitstempel des Ereignisses, nicht der Verarbeitung)
  sample(t) {
    // Ort der Kamera, nicht das Blickziel: Das springt an Graten die Blickrichtung entlang und gäbe falschen Schwung
    const c = S3.cam, now = t || performance.now(), h = Math.cos(c.pitch) * c.dist;
    this.samples.push({ t: now, x: c.x - Math.sin(c.yaw) * h, z: c.z + Math.cos(c.yaw) * h, yaw: c.yaw, pitch: c.pitch, a: this.lastA || 0, b: this.lastB || 0 });
    while (this.samples.length > 2 && now - this.samples[0].t > 120) this.samples.shift();
  },
  down(e) {
    this.lastType = e.pointerType;
    if (Ride.active) { Ride.pdown(e); e.preventDefault(); return; }
    if (e.pointerType === 'touch') { this.tDown(e); return; }
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.target.setPointerCapture) try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    if (this.pts.size === 1) {
      this.button = e.button;
      this.start = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.last = { x: e.clientX, y: e.clientY };
      this.moved = false;
      this.mode = null; this.grab = null; this.pivot = null; this.samples = [];
      this.stopMotion();
      const orbit = e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey);
      if (orbit) {
        this.mode = 'rotate';
        const c = S3.cam;
        // Drehpunkt: Gelände unter dem Cursor (beim Folgen das Ziel)
        if (!c.follow) { S3.syncCamera(); const g = S3.pickGround(e.clientX, e.clientY); if (g) this.pivot = { x: g.x, y: g.y, z: g.z }; }
        if (e.button === 1) e.preventDefault();
      } else if (e.button === 0) {
        const m = UI.onPointerDown(e.clientX, e.clientY);
        if (m) this.mode = m; else this.grab = this.grabAt(e.clientX, e.clientY);
      }
    } else if (this.pts.size === 2) {
      if (this.mode === 'tool') UI.onDragCancel();
      S3.showPivot(null); this.cursor('');
      const [a, b] = [...this.pts.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), cy: (a.y + b.y) / 2, cx: (a.x + b.x) / 2 };
      this.mode = 'pinch';
    }
  },
  move(e) {
    if (Ride.active) { Ride.pmove(e); return; }
    if (e.pointerType === 'touch') { this.tMove(e); return; }
    if (!this.pts.has(e.pointerId)) {
      // Schweben: Hand zeigt, dass man das Gelände greifen kann (nicht mit aktivem Werkzeug)
      if (e.target === this.cv && e.pointerType === 'mouse' && !this.pts.size) this.cursor(UI.tool ? '' : 'grab');
      return;
    }
    const p = this.pts.get(e.pointerId);
    p.x = e.clientX; p.y = e.clientY;
    if (this.mode === 'pinch' && this.pts.size >= 2) {
      const [a, b] = [...this.pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), cy = (a.y + b.y) / 2, cx = (a.x + b.x) / 2;
      const c = S3.cam;
      if (this.pinch.d > 20 && d > 20) this.zoom(this.pinch.d / d);
      let da = ang - this.pinch.ang; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
      c.yaw -= da;
      c.pitch = clamp(c.pitch + (cy - this.pinch.cy) * 0.005, S3.pitchMin(), S3.pitchMax());
      this.pan(cx - this.pinch.cx, 0);
      this.pinch = { d, ang, cy, cx };
      return;
    }
    if (this.pts.size !== 1 || !this.start) return;
    const dx = e.clientX - this.start.x, dy = e.clientY - this.start.y;
    if (!this.moved && Math.hypot(dx, dy) > 7) {
      this.moved = true;
      if (!this.mode) this.mode = UI.onDragStart(this.start.x, this.start.y) ? 'tool' : 'pan';
      if (this.mode === 'pan') { this.cursor('grabbing'); S3.cam.follow = null; }
      if (this.mode === 'rotate') { this.cursor('move'); S3.showPivot(this.pivot); }
    }
    if (!this.moved) return;
    const mx = e.clientX - this.last.x, my = e.clientY - this.last.y;
    if (this.mode === 'pan') {
      this.drag(e.clientX, e.clientY, mx, my);
      this.sample(e.timeStamp);
    } else if (this.mode === 'rotate') {
      this.lastA = mx * CAM.yaw; this.lastB = my * CAM.pitch;
      this.orbitStep(this.lastA, this.lastB);
      this.sample(e.timeStamp);
    } else if (this.mode === 'tool' || this.mode === 'handle') UI.onDragMove(e.clientX, e.clientY);
    this.last = { x: e.clientX, y: e.clientY };
  },
  up(e, cancel) {
    if (Ride.active) { Ride.pup(e); this.tReset(); this.pts.delete(e.pointerId); return; }
    if (e.pointerType === 'touch') { this.tUp(e, cancel); return; }
    if (!this.pts.has(e.pointerId)) return;
    this.pts.delete(e.pointerId);
    if (this.mode === 'pinch') { if (!this.pts.size) this.mode = null; this.start = null; return; }
    if (this.pts.size) return;
    if (this.mode === 'tool' || this.mode === 'handle') { if (cancel) UI.onDragCancel(); else UI.onDragEnd(e.clientX, e.clientY, !this.moved); }
    else if (!this.moved && this.start && !cancel && this.button === 0 && !e.altKey) UI.onTap(e.clientX, e.clientY);
    else if (this.moved && !cancel && (this.mode === 'pan' || this.mode === 'rotate')) this.fling(this.mode, e.timeStamp);
    if (this.mode === 'rotate') S3.showPivot(null);
    if (this.mode === 'pan' || this.mode === 'rotate') this.cursor(e.pointerType === 'mouse' && !UI.tool ? 'grab' : '');
    this.mode = null; this.start = null;
  },
  // ---------- Touch ----------
  // Finger vergessen und die laufende Geste abbrechen
  tReset() {
    const T = this.T; if (!T || (!T.pts.size && !T.mode)) return;
    if (T.mode === 'tool' || T.mode === 'handle') UI.onDragCancel();
    T.pts.clear(); T.mode = null; T.lastTap = null; this.grab = null; this.pivot = null; this.samples = [];
  },
  // iOS verschluckt mitunter das Ende einer Berührung (Systemgeste, Mitteilung, App-Wechsel: weder pointerup noch
  // pointercancel). Der Finger bliebe hier für immer liegen: Jede Ein-Finger-Geste gälte als zwei Finger, die Karte
  // dreht und zoomt wild, und Tippen kommt nicht mehr an. Die Touch-Ereignisse nennen immer alle echten Finger.
  tSync(e) {
    const T = this.T, n = e.touches.length;
    if (!T || T.pts.size <= n) return;
    if (!n || e.type !== 'touchstart') { if (!n) this.tReset(); return; }
    // neue Berührung, aber mehr Finger gemerkt als da sind: mit der neuen frisch beginnen
    const d = T.down;
    this.tReset();
    if (d && n === 1) this.tDown(d);
  },
  // 1 Finger: Gelände greifen (Schwung nach dem Loslassen), Tippen wählt aus, Doppeltipp zoomt hinein,
  // Doppeltipp und halten + hoch/runter = Einhand-Zoom. Im Baumodus verschiebt 1 Finger die Karte, außer er
  // startet auf einem Griff oder dem Gebäude. 2 Finger: parallel senkrecht = Kippen, sonst Karte (Pinch am
  // Fingermittelpunkt, Verschieben, Drehen ab 12°); Zwei-Finger-Tipp zoomt heraus.
  tDown(e) {
    const T = this.T || (this.T = { pts: new Map(), lastTap: null });
    if (e.isPrimary && T.pts.size) this.tReset(); // erster Finger auf dem Bildschirm, aber noch einer gemerkt: hängengeblieben
    if (T.pts.size >= 2) return; // dritter Finger: nicht beachten
    T.down = e;
    const x = e.clientX, y = e.clientY, now = e.timeStamp;
    T.pts.set(e.pointerId, { x, y, x0: x, y0: y });
    if (e.target.setPointerCapture) try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    this.stopMotion();
    if (T.pts.size === 1) {
      T.moved = false; T.mode = null; T.t0 = now; this.grab = null; this.pivot = null; this.samples = [];
      const L = T.lastTap;
      T.lastTap = null;
      if (!UI.tool && L && now - L.t < TOUCH.dtapMs && Math.hypot(x - L.x, y - L.y) < TOUCH.dtapPx) {
        // zweiter Tipp: beim Loslassen hineinzoomen, beim Ziehen Einhand-Zoom
        S3.syncCamera(); const g = S3.pickGround(x, y);
        T.mode = 'dtap'; T.anchor = g ? { x: g.x, y: g.y, z: g.z } : null; T.ly = y;
        return;
      }
      const m = UI.onPointerDown(x, y, true);
      if (m) T.mode = m;
    } else {
      // zweiter Finger: Werkzeug loslassen, Geste noch offen
      if (T.mode === 'tool' || T.mode === 'handle') UI.onDragCancel();
      const [a, b] = [...T.pts.values()];
      for (const q of [a, b]) { q.x0 = q.x; q.y0 = q.y; }
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      T.mode = 'two'; T.t2 = now; T.rot = false;
      T.d0 = Math.hypot(a.x - b.x, a.y - b.y); T.ang0 = Math.atan2(b.y - a.y, b.x - a.x);
      T.prev = { d: T.d0, ang: T.ang0, mid };
      const g = this.grabAt(mid.x, mid.y);
      const o = S3.camera.position;
      T.grab = this.grabOk(g) && Math.hypot(g.x - o.x, g.y - o.y, g.z - o.z) < PIVOT_FAR * S3.cam.dist ? g : null;
    }
  },
  tMove(e) {
    const T = this.T;
    if (!T || !T.pts.has(e.pointerId)) return;
    const p = T.pts.get(e.pointerId);
    p.x = e.clientX; p.y = e.clientY;
    if (T.pts.size === 1) {
      if (T.mode === 'done' || T.mode === 'tilt') return; // nach einer Zwei-Finger-Geste: bis zum Loslassen gesperrt
      if (!T.moved && Math.hypot(p.x - p.x0, p.y - p.y0) > TOUCH.slop) {
        T.moved = true;
        if (T.mode === 'dtap') T.mode = 'onezoom';
        else if (!T.mode) T.mode = UI.onDragStart(p.x0, p.y0, true) ? 'tool' : 'pan';
        else if (T.mode === 'rest') { T.mode = 'pan'; p.x0 = p.x; p.y0 = p.y; T.t0 = e.timeStamp; }
        if (T.mode === 'pan') {
          this.grab = this.grabAt(p.x0, p.y0); S3.cam.follow = null; T.last = { x: p.x0, y: p.y0 };
          this.samples = []; this.sample(T.t0); // Startpunkt: auch kurze, schnelle Wischer bekommen Schwung
        }
      }
      if (!T.moved) return;
      if (T.mode === 'pan') {
        this.drag(p.x, p.y, p.x - T.last.x, p.y - T.last.y);
        T.last = { x: p.x, y: p.y };
        this.sample(e.timeStamp);
      } else if (T.mode === 'onezoom') {
        this.scaleAbout(S3.cam.follow ? null : T.anchor, Math.exp(-(p.y - T.ly) * TOUCH.oneZoom));
        T.ly = p.y;
      } else if (T.mode === 'tool' || T.mode === 'handle') UI.onDragMove(p.x, p.y);
      return;
    }
    // zwei Finger
    const [a, b] = [...T.pts.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (T.mode === 'two') {
      const va = { x: a.x - a.x0, y: a.y - a.y0 }, vb = { x: b.x - b.x0, y: b.y - b.y0 };
      const ma = Math.hypot(va.x, va.y), mb = Math.hypot(vb.x, vb.y);
      // beide Finger melden ihre Bewegung getrennt: entscheiden, wenn sich beide bewegt haben (oder einer deutlich)
      if (!(Math.max(ma, mb) >= TOUCH.decide && Math.min(ma, mb) >= TOUCH.decide * 0.5) && Math.max(ma, mb) < TOUCH.decide * 2) return;
      const tan = Math.tan(TOUCH.tiltAng * Math.PI / 180), vert = (v) => Math.abs(v.x) <= Math.abs(v.y) * tan;
      const tilt = ma > TOUCH.decide * 0.5 && mb > TOUCH.decide * 0.5 && Math.sign(va.y) === Math.sign(vb.y) && vert(va) && vert(vb) && Math.abs(d / T.d0 - 1) < TOUCH.tiltDist;
      T.mode = tilt ? 'tilt' : 'map';
    }
    const c = S3.cam;
    if (T.mode === 'tilt') {
      // nur Kippen, um die Bildmitte: Zoom, Drehen und Verschieben gesperrt
      this.pivot = null;
      this.orbitStep(0, (mid.y - T.prev.mid.y) * TOUCH.tilt);
    } else if (T.mode === 'map') {
      const wrap = (v) => (v > Math.PI ? v - Math.PI * 2 : v < -Math.PI ? v + Math.PI * 2 : v);
      let da = wrap(ang - T.prev.ang);
      const turn = Math.abs(wrap(ang - T.ang0));
      if (!T.rot && turn > TOUCH.rotStart * Math.PI / 180 && turn * d / 2 > TOUCH.rotArc) { T.rot = true; da = 0; } // ab hier drehen, ohne Sprung
      if (d < TOUCH.rotMin) da = 0; // Finger fast beisammen: der Winkel zittert nur noch
      let G0 = T.grab;
      if (G0) {
        // Drehen und Zoomen um den gegriffenen Punkt, dann diesen wieder unter den Fingermittelpunkt legen
        if (T.rot && da) { this.pivot = G0; this.orbitStep(-da, 0); }
        if (T.prev.d > 20 && d > 20) this.scaleAbout(G0, T.prev.d / d);
        this.grab = G0;
        if (!this.panTo(mid.x, mid.y, Math.hypot(mid.x - T.prev.mid.x, mid.y - T.prev.mid.y))) { G0 = T.grab = null; this.pan(mid.x - T.prev.mid.x, mid.y - T.prev.mid.y); } // Blick zu flach geworden
      } else {
        if (T.rot && da) { this.pivot = null; this.orbitStep(-da, 0); }
        if (T.prev.d > 20 && d > 20) this.zoom(T.prev.d / d);
        this.pan(mid.x - T.prev.mid.x, mid.y - T.prev.mid.y);
      }
      c.follow = null;
    }
    T.prev = { d, ang, mid };
  },
  tUp(e, cancel) {
    const T = this.T;
    if (!T || !T.pts.has(e.pointerId)) return;
    const p = T.pts.get(e.pointerId), now = e.timeStamp;
    T.pts.delete(e.pointerId);
    if (T.pts.size === 1) {
      // einer von zwei Fingern hebt ab
      if (T.mode === 'two' && !cancel && now - T.t2 < TOUCH.twoTapMs) {
        // Zwei-Finger-Tipp: herauszoomen (am Mittelpunkt der Finger)
        const q = [...T.pts.values()][0];
        this.zoomAt(Math.log(2), (p.x + q.x) / 2, (p.y + q.y) / 2);
        T.mode = 'done';
      } else if (T.mode === 'map') {
        // mit dem verbliebenen Finger weiter verschieben – aber erst, wenn er sich wirklich bewegt: Beim Abheben rollt
        // er meist noch ein paar Pixel, und die Karte flöge nach dem Zoomen mit Schwung davon
        const q = [...T.pts.values()][0];
        T.mode = 'rest'; T.moved = false; q.x0 = q.x; q.y0 = q.y;
      } else if (T.mode !== 'tilt') T.mode = 'done';
      return;
    }
    if (T.pts.size) return;
    const mode = T.mode;
    T.mode = null;
    if (cancel) { if (mode === 'tool' || mode === 'handle') UI.onDragCancel(); return; }
    if (mode === 'tool' || mode === 'handle') UI.onDragEnd(p.x, p.y, !T.moved);
    else if (mode === 'dtap' && !T.moved) this.zoomAt(-Math.log(2), p.x, p.y); // Doppeltipp: hineinzoomen
    else if (mode === 'pan') this.fling('pan', now);
    else if (!mode && !T.moved) { UI.onTap(p.x, p.y); T.lastTap = { x: p.x, y: p.y, t: now }; }
  },

  // Trägheit: Geschwindigkeit der letzten ~100 ms weiterlaufen lassen (nur wenn zuletzt noch bewegt)
  fling(kind, tUp) {
    const S = this.samples, now = tUp || performance.now();
    if (!this.inertiaOn || S.length < 2 || now - S[S.length - 1].t > 100) return;
    const a = S[0], b = S[S.length - 1], dt = Math.max(0.016, (b.t - a.t) / 1000);
    if (kind === 'pan') {
      let vx = (b.x - a.x) / dt, vz = (b.z - a.z) / dt;
      const v = Math.hypot(vx, vz), vmax = S3.cam.dist * 3; // begrenzt: höchstens gut eine Bildbreite Nachlauf
      if (v > vmax) { vx *= vmax / v; vz *= vmax / v; }
      if (v > S3.cam.dist * 0.05) this.inert = { kind: 'pan', vx, vz };
    } else {
      let ya = 0, pb = 0; for (const s of S.slice(1)) { ya += s.a; pb += s.b; }
      const vy = clamp(ya / dt, -3, 3), vp = clamp(pb / dt, -3, 3);
      if (Math.abs(vy) + Math.abs(vp) > 0.05) this.inert = { kind: 'orbit', vy, vp };
    }
  },
};
