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
    const release = () => { this.keys.clear(); this.shift = this.mod = false; };
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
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
  },
  // Norden oben: weich zurückdrehen (um die Bildmitte)
  north() {
    const c = S3.cam, to = Math.round(c.yaw / (Math.PI * 2)) * Math.PI * 2;
    this.fly = { t: 0, dur: 0.4, yaw: [c.yaw, to] };
  },

  // ---------- Spielschleife ----------
  tick(dt) {
    if (!S3.G) return;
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
  zoom(f) { S3.cam.dist = clamp(S3.cam.dist * f, S3.zoomMin(), S3.zoomMax()); },
  dblclick(e) {
    if (e.button !== 0 || UI.tool || !S3.G) return;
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
  // so verschieben, dass der gegriffene Punkt wieder unter dem Cursor liegt
  panTo(px, py) {
    const c = S3.cam, G0 = this.grab;
    S3.syncCamera();
    const r = S3.rayAt(px, py), o = r.origin, d = r.direction;
    if (d.y > -0.01) return; // Strahl über dem Horizont: diesen Schritt auslassen
    const t = (G0.y - o.y) / d.y;
    let dx = G0.x - (o.x + d.x * t), dz = G0.z - (o.z + d.z * t);
    const L = Math.hypot(dx, dz), lim = Math.max(200, c.dist * 0.6); // pro Bewegung begrenzen (nahe am Horizont)
    if (L > lim) { dx *= lim / L; dz *= lim / L; }
    c.x += dx; c.z += dz; c.follow = null;
    S3.retarget();
  },
  // alte Schätzung (Zwei-Finger-Geste, Greifen ohne Bodenpunkt)
  pan(dx, dy) {
    const c = S3.cam;
    const k = c.dist * 0.77 / S3.H;
    const fk = k / Math.max(0.35, Math.sin(c.pitch));
    const r = [Math.cos(c.yaw), Math.sin(c.yaw)], f = [Math.sin(c.yaw), -Math.cos(c.yaw)];
    c.x += -r[0] * dx * k + f[0] * dy * fk; c.z += -r[1] * dx * k + f[1] * dy * fk;
    c.follow = null;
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
  sample() { // für die Trägheit: Verlauf der letzten Bewegungen
    const c = S3.cam, now = performance.now();
    this.samples.push({ t: now, x: c.x, z: c.z, yaw: c.yaw, pitch: c.pitch, a: this.lastA || 0, b: this.lastB || 0 });
    while (this.samples.length && now - this.samples[0].t > 120) this.samples.shift();
  },
  down(e) {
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
      if (this.grab) this.panTo(e.clientX, e.clientY); else this.pan(mx, my);
      this.sample();
    } else if (this.mode === 'rotate') {
      this.lastA = mx * CAM.yaw; this.lastB = my * CAM.pitch;
      this.orbitStep(this.lastA, this.lastB);
      this.sample();
    } else if (this.mode === 'tool' || this.mode === 'handle') UI.onDragMove(e.clientX, e.clientY);
    this.last = { x: e.clientX, y: e.clientY };
  },
  up(e, cancel) {
    if (!this.pts.has(e.pointerId)) return;
    this.pts.delete(e.pointerId);
    if (this.mode === 'pinch') { if (!this.pts.size) this.mode = null; this.start = null; return; }
    if (this.pts.size) return;
    if (this.mode === 'tool' || this.mode === 'handle') { if (cancel) UI.onDragCancel(); else UI.onDragEnd(e.clientX, e.clientY, !this.moved); }
    else if (!this.moved && this.start && !cancel && this.button === 0 && !e.altKey) UI.onTap(e.clientX, e.clientY);
    else if (this.moved && !cancel && (this.mode === 'pan' || this.mode === 'rotate')) this.fling();
    if (this.mode === 'rotate') S3.showPivot(null);
    if (this.mode === 'pan' || this.mode === 'rotate') this.cursor(e.pointerType === 'mouse' && !UI.tool ? 'grab' : '');
    this.mode = null; this.start = null;
  },
  // Trägheit: Geschwindigkeit der letzten ~100 ms weiterlaufen lassen (nur wenn zuletzt noch bewegt)
  fling() {
    const S = this.samples, now = performance.now();
    if (!this.inertiaOn || S.length < 2 || now - S[S.length - 1].t > 60) return;
    const a = S[0], b = S[S.length - 1], dt = Math.max(0.016, (b.t - a.t) / 1000);
    if (this.mode === 'pan') {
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
