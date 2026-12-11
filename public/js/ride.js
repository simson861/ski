'use strict';
// Selbst fahren: Der Spieler fährt eine Piste aus der Verfolgersicht ab. Eigener Zustand neben der Simulation
// (wie der Fotomodus): nichts davon wird gespeichert, die Gäste fahren währenddessen in normalem Tempo weiter.
// Die Fahrt läuft in echten Sekunden, nicht in Spielminuten.

const RIDE = {
  g: 9.81,
  mu: 0.035, muRough: 0.03, muOff: 0.12, // Gleitreibung: präpariert, Zuschlag Buckelpiste, Tiefschnee neben der Piste
  drag: 0.0032, dragOff: 0.012,          // Luft- bzw. Schneewiderstand (mal v²)
  carve: 0.28,                           // Tempoverlust beim Kanten (mal Lenkeinschlag mal v)
  turn: 1.9, turnV: 18,                  // Drehrate im Stand (rad/s) und Tempo, bei dem sie sich halbiert
  brake: 7, push: 2.4, pushMax: 5,       // Schneepflug (m/s²), Anschieben (m/s²) bis zu diesem Tempo
  dist: 13, eye: 1.4, pitch: 0.2, fov: 62, // Verfolgerkamera
  tree: 1.3, fallT: 1.6,                 // Abstand, ab dem ein Baum trifft; Dauer eines Sturzes
};
const RIDE_KEYS = {
  ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'b', KeyS: 'b', Space: 'b', ArrowUp: 'p', KeyW: 'p',
};

const Ride = {
  active: false, r: null, bar: null, keys: new Set(), touch: new Map(),

  can(p) { return !!p && p.type === 'piste' && Game.G && Game.G.season === 'winter' && p.pts.length > 2; },

  start(p) {
    const G = Game.G;
    if (!this.can(p)) return;
    if (this.active) this.reset(p);
    else {
      if (Photo.active) Photo.close();
      UI.cancelTool(); UI.closeSheet();
      Input.stopMotion(); Input.keys.clear(); Input.pts.clear();
      this.camSave = { ...S3.cam, follow: null };
      this.fovSave = S3.camera.fov;
      this.speedSave = G.speed; G.speed = 1;
      this.active = true;
      S3.photo = true; // Nahstufen aller Modelle wie im Fotomodus
      S3.camera.fov = RIDE.fov; S3.camera.updateProjectionMatrix();
      document.body.classList.add('ride');
      this.buildBar();
      this.reset(p);
    }
  },
  // an den Start der Piste (oberes Ende) stellen
  reset(p) {
    const P = p.pts, n = P.length, down = P[0].y >= P[n - 1].y;
    const at = (i) => (down ? P[i] : P[n - 1 - i]), goal = at(n - 1);
    // Start: erster Pistenpunkt, der frei von Stationen und Gebäuden ist (Pisten beginnen oft direkt am Lift)
    const obs = obstacles(Game.G, null, { x: at(0).x, z: at(0).z, r: 200 });
    let k = 0;
    while (k < Math.min(n - 3, 12) && obs.some((o) => pointInRect(o, at(k).x, at(k).z, 6))) k++;
    const a = at(k), b = at(Math.min(n - 1, k + 2));
    const h = Math.atan2(b.z - a.z, b.x - a.x);
    this.r = {
      pid: p.id, name: p.name, x: a.x, z: a.z, y: 0, h, camH: h, v: 0, steer: 0, lean: 0,
      t: 0, vmax: 0, y0: 0, fall: 0, off: false, done: false, run: false, ci: 0, pitch: 0,
      goal: { x: goal.x, z: goal.z, r: Math.max(12, p.width * 0.8) }, obs: null, obsAt: null,
    };
    this.r.y = this.r.y0 = this.groundY(this.r.x, this.r.z);
    S3.ride = this.r;
    this.keys.clear(); this.touch.clear();
    this.setResult('');
    this.camera(1);
    this.hud(true);
  },
  stop() {
    if (!this.active) return;
    const G = Game.G;
    this.active = false; this.r = null;
    S3.ride = null; S3.photo = false;
    S3.camera.fov = this.fovSave || 42; S3.camera.updateProjectionMatrix();
    document.body.classList.remove('ride');
    if (this.bar) { this.bar.remove(); this.bar = null; }
    if (this.camSave) Object.assign(S3.cam, this.camSave);
    S3.cam.follow = null;
    if (G) G.speed = this.speedSave ?? 1;
    this.keys.clear(); this.touch.clear();
    UI.updateHud(true);
  },

  // ---------- Anzeige ----------
  buildBar() {
    const bar = el('div', '', '');
    bar.id = 'ridebar';
    bar.innerHTML = '<div class="rd-row"><b class="rd-v">0 km/h</b><span class="rd-t">0:00</span><span class="rd-h">0 Hm</span>' +
      '<button class="btn rd-again" aria-label="Neu starten">↻</button><button class="btn rd-close" aria-label="Beenden">' + ICON('close') + '</button></div>' +
      '<div class="rd-res" hidden></div>' +
      '<div class="rd-tip">' + (matchMedia('(pointer: coarse)').matches
        ? 'Links oder rechts halten lenkt · beide Seiten halten bremst · oben antippen schiebt an'
        : '← → lenken · ↓ oder Leertaste bremsen · ↑ anschieben · R neu starten · Esc beenden') + '</div>';
    document.body.appendChild(bar);
    this.bar = bar;
    bar.querySelector('.rd-close').onclick = () => this.stop();
    bar.querySelector('.rd-again').onclick = () => this.again();
    setTimeout(() => { const t = bar.querySelector('.rd-tip'); if (t) t.classList.add('fade'); }, 9000);
  },
  again() { const p = this.r && Game.G.byId.get(this.r.pid); if (this.can(p)) this.reset(p); else this.stop(); },
  setResult(html) { const e = this.bar && this.bar.querySelector('.rd-res'); if (e) { e.innerHTML = html; e.hidden = !html; } },
  fmt(t) { const s = Math.floor(t); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  hud(force) {
    const r = this.r, now = performance.now();
    if (!this.bar || !r || (!force && now - (this.hudAt || 0) < 120)) return;
    this.hudAt = now;
    const q = (c) => this.bar.querySelector(c);
    q('.rd-v').textContent = Math.round(r.v * 3.6) + ' km/h';
    q('.rd-t').textContent = this.fmt(r.t);
    q('.rd-h').textContent = Math.max(0, Math.round(r.y0 - r.y)) + ' Hm';
    q('.rd-v').classList.toggle('off', r.off);
  },

  // ---------- Eingabe ----------
  key(e, down) {
    if (e.code === 'Escape') { if (down) this.stop(); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'KeyR') { if (down && !e.repeat) this.again(); e.preventDefault(); return; }
    const a = RIDE_KEYS[e.code];
    if (!a) return;
    e.preventDefault();
    if (down) this.keys.add(e.code); else this.keys.delete(e.code);
  },
  zone(e) { return { s: e.clientX < window.innerWidth / 2 ? -1 : 1, top: e.clientY < window.innerHeight * 0.3 }; },
  pdown(e) { this.touch.set(e.pointerId, this.zone(e)); },
  pmove(e) { if (this.touch.has(e.pointerId)) this.touch.set(e.pointerId, this.zone(e)); },
  pup(e) { this.touch.delete(e.pointerId); },
  // Lenkung (−1 links … 1 rechts), Bremsen, Anschieben aus Tasten und Fingern
  controls() {
    let l = 0, rr = 0, b = 0, p = 0;
    for (const c of this.keys) { const a = RIDE_KEYS[c]; if (a === 'l') l = 1; else if (a === 'r') rr = 1; else if (a === 'b') b = 1; else if (a === 'p') p = 1; }
    let tl = 0, tr = 0;
    for (const t of this.touch.values()) { if (t.top) p = 1; else if (t.s < 0) tl = 1; else tr = 1; }
    if (tl && tr) b = 1; else { l = l || tl; rr = rr || tr; }
    return { steer: rr - l, brake: b, push: p };
  },

  // ---------- Fahrt ----------
  // Höhe wie das gezeichnete Gelände (ab mittlerer Grafikstufe geglättet), sonst schwebt oder versinkt die Figur
  groundY(x, z) { return S3.Q && S3.Q.mesh > 1 ? S3.meshHeight(x, z) : th(Game.G, x, z); },
  // Piste unter den Skiern: [Piste, Präparierung 0…1] oder null
  pisteAt(x, z) {
    const G = Game.G;
    let best = null, bd = 1e9, bk = 0;
    for (const p of G.paths) {
      if (p.type !== 'piste') continue;
      const [d, k] = distToPath(p, x, z);
      if (d < p.width / 2 + 1 && d < bd) { bd = d; best = p; bk = k; }
    }
    return best ? [best, clamp(best.groom ? best.groom[bk] ?? 1 : 1, 0, 1)] : null;
  },
  // Gebäude und Stationen in der Nähe (nur alle 30 m neu sammeln)
  blocked(x, z) {
    const r = this.r;
    if (!r.obs || Math.hypot(x - r.obsAt.x, z - r.obsAt.z) > 30) {
      r.obsAt = { x, z };
      r.obs = obstacles(Game.G, null, { x, z, r: 90 }).filter((o) => Math.hypot(o.x - x, o.z - z) < 90 + Math.max(o.w, o.d));
    }
    for (const o of r.obs) if (pointInRect(o, x, z, 0.8)) return true;
    return false;
  },
  tick(dt) {
    const G = Game.G, r = this.r;
    if (!this.active || !r || !G) return;
    if (G.season !== 'winter') { this.stop(); return; }
    if (!$('#modal').hidden) return; // Tagesbericht o. Ä. offen: Fahrt steht
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) this.step(dt / n);
    this.camera(1 - Math.exp(-dt * 5));
    this.hud();
  },
  step(dt) {
    const G = Game.G, r = this.r;
    if (r.fall > 0) { r.fall -= dt; r.v = 0; r.lean = 0; return; }
    const c = r.done ? { steer: 0, brake: 1, push: 0 } : this.controls();
    r.steer += (c.steer - r.steer) * Math.min(1, dt * 7);
    const [gx, gz] = tgrad(G, r.x, r.z), gm = Math.hypot(gx, gz);
    // im Stand drehen die Ski von selbst langsam in die Falllinie
    if (r.v < 3 && !c.brake && gm > 0.04) {
      let d = Math.atan2(-gz, -gx) - r.h; d = Math.atan2(Math.sin(d), Math.cos(d));
      r.h += clamp(d, -1, 1) * Math.min(1, gm * 3) * (1 - r.v / 3) * 1.2 * dt;
    }
    r.h += r.steer * RIDE.turn / (1 + r.v / RIDE.turnV) * dt;
    const fx = Math.cos(r.h), fz = Math.sin(r.h);
    const sl = -(gx * fx + gz * fz); // Gefälle in Fahrtrichtung (> 0 bergab)
    const on = this.pisteAt(r.x, r.z);
    r.off = !on;
    const mu = on ? RIDE.mu + (1 - on[1]) * RIDE.muRough : RIDE.muOff, drag = on ? RIDE.drag : RIDE.dragOff;
    let a = RIDE.g * sl / Math.sqrt(1 + sl * sl) - mu * RIDE.g / Math.sqrt(1 + gm * gm) - drag * r.v * r.v - Math.abs(r.steer) * RIDE.carve * r.v;
    if (c.brake) a -= RIDE.brake;
    if (c.push && r.v < RIDE.pushMax) a += RIDE.push + mu * RIDE.g;
    r.v = Math.max(0, r.v + a * dt);
    if (r.v > 0.3 && !r.done) { r.run = true; }
    if (r.run && !r.done) r.t += dt;
    const nx = r.x + fx * r.v * dt, nz = r.z + fz * r.v * dt;
    const edge = nx < 220 || nz < 220 || nx > WORLD - 220 || nz > WORLD - 220;
    const tree = !edge && treesNear(G, nx, nz, RIDE.tree).length > 0;
    const hit = edge || tree || this.blocked(nx, nz);
    // die Talstation steht oft im Ziel: Anstoßen dort zählt als Ankunft
    if (hit && !r.done && Math.hypot(r.x - r.goal.x, r.z - r.goal.z) < r.goal.r + 20) { r.v = 0; this.finish(); return; }
    if (hit) {
      // Aufprall: ab knapp 15 km/h ein Sturz, sonst nur stehen bleiben; ein Stück zurück, damit man wegdrehen kann
      if (r.v > 4) { r.fall = RIDE.fallT; Sound.play('boom'); UI.toast(tree ? 'Autsch – ein Baum! 🌲' : edge ? 'Hier endet das Gebiet.' : 'Autsch – im Weg! 🤕', 'warn', null, 1800); }
      r.v = 0; r.x -= fx * 2.5; r.z -= fz * 2.5;
    } else { r.x = nx; r.z = nz; }
    r.y = this.groundY(r.x, r.z);
    r.vmax = Math.max(r.vmax, r.v);
    r.lean += (r.steer * 0.4 * Math.min(1, r.v / 8) - r.lean) * Math.min(1, dt * 6);
    r.pitch = Math.atan2(r.y - this.groundY(r.x + fx * 2, r.z + fz * 2), 2) * 0.9;
    if (!r.done && Math.hypot(r.x - r.goal.x, r.z - r.goal.z) < r.goal.r) this.finish();
  },
  finish() {
    const r = this.r;
    r.done = true;
    Sound.play('fanfare');
    this.setResult('🏁 <b>Ziel!</b> ' + escapeHtml(r.name || 'Piste') + ' in <b>' + this.fmt(r.t) + '</b> · Spitze ' + Math.round(r.vmax * 3.6) + ' km/h · ' + Math.max(0, Math.round(r.y0 - r.y)) + ' Hm');
    this.hud(true);
  },
  // Verfolgerkamera: hinter der Figur, dreht weich mit (k = Anteil pro Bild)
  camera(k) {
    const r = this.r, c = S3.cam;
    let d = r.h - r.camH; d = Math.atan2(Math.sin(d), Math.cos(d));
    r.camH += d * k;
    c.follow = null;
    c.x = r.x; c.z = r.z; c.y = r.y + RIDE.eye;
    c.yaw = r.camH + Math.PI / 2;
    c.dist = RIDE.dist + r.v * 0.12;
    c.pitch = RIDE.pitch;
  },
};
