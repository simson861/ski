'use strict';
// Zu Fuß: vom Skidoo oder Quad absteigen, umherlaufen und wieder aufsteigen (seit 3.38.0). Gehört zur Fahrt (fahren.js): Ride.r bleibt das
// Fahrzeug und steht still, Ride.r.fuss = { x, z, y, h, v … } ist die Person. Hindernisse, Untergrund und Höhen kommen von Fahrt, nichts wird
// gespeichert. Teile der Person: fzGehen (fahrzeuge.js). Richtung h wie überall: vorn = (cos h, sin h), rechts = (−sin h, cos h)
const LAUF = {
  geh: 2, renn: 5.4, rueck: 1.3, an: 7,        // Tempo (m/s) und Beschleunigung
  dreh: 2.5, r: 0.4, stufe: 0.45,              // Drehrate (rad/s), Halbmesser der Person, höchste Stufe (m)
  sprung: 3.3, steil: 1.15,                    // Absprung (m/s), steiler als so kommt man nicht hinauf
  nah: 3,                                      // so nah (m) muss man zum Aufsteigen am Fahrzeug sein
  auge: 1.68, zd: 4.3,                         // Augenhöhe (mal FAHR.s), Abstand der Kamera dahinter
  boden: { tief: 0.55, piste: 0.85, wald: 0.85, bach: 0.5, eis: 0.8 }, // Anteil am Tempo
  ton: { tief: [0.13, 0.05, 700], piste: [0.1, 0.05, 1100], weg: [0.07, 0.06, 1300], strasse: [0.08, 0.05, 1200], asphalt: [0.04, 0.05, 1700], wiese: [0.08, 0.03, 600], wald: [0.1, 0.05, 800], bach: [0.16, 0.07, 1000], eis: [0.05, 0.04, 2000], aper: [0.08, 0.03, 600] }, // Schritt: Dauer, Lautstärke, Tonhöhe
};

const Lauf = {
  N: null, // Netze der Person: { grp, … }

  // ---------- Auf- und Absteigen ----------
  // Knopf oder Taste E
  um() {
    const r = Ride.r; if (!r || !r.kfz || r.fall > 0) return;
    if (!r.fuss) { r.ab = !r.ab; return; } // Fahrt.tick bremst und ruft dann ab()
    const z = Wagen.naechstes(r); if (!z) Fahrt.sagen('Geh näher an ein Auto oder das ' + FAHR[r.kfz].name + ' heran, um einzusteigen.', true); else if (z.eigen) this.auf(r); else Wagen.nehmen(z);
  },
  ab(r) {
    r.ab = false; const c = Math.cos(r.h), n = Math.sin(r.h), y = r.y; let P = null; Fahrt.sammeln(r.x, r.z); r.vx = r.vz = r.u = r.w = r.v = r.gier = r.gas = r.bre = r.rueck = r.steer = 0;
    // links absteigen, sonst rechts, hinten oder vorn
    const K = FAHR[r.kfz], se = K.breit + 0.6, la = K.lang[0] + 1; for (const [a, b] of [[-0.3, -se], [-0.3, se], [-la, 0], [-la * 0.7, -se - 0.25], [-la * 0.7, se + 0.25], [la, 0]]) { const x = r.x + c * a - n * b, z = r.z + n * a + c * b; if (Math.abs(Fahrt.flaeche(x, z, y + 0.4) - y) < 0.9 && this.frei(r, x, z) && !Fahrt.untergrund({ x, z, y })[2]) { P = [x, z]; break; } }
    if (!P) { Fahrt.sagen('Hier ist kein Platz zum Absteigen.', true); return; }
    Fahrt.zeichnen(r, 0); Fahrt.ton(null);
    r.fuss = { x: P[0], z: P[1], y: Fahrt.flaeche(P[0], P[1], y + 0.4), h: r.h, v: 0, vy: 0, luft: 0, ph: 0, beug: 0, dreh: 0, lauf: 0, heb: 0, km: 0, sl: 0, zeit: 0, camH: r.h + r.blickX };
    Track.ev('funktion', { name: 'laufen' }); r.blickX = 0; Fahrt.spurLos(); Ride.keys.delete('Space'); this.wechsel(r);
  },
  auf(r) { r.fuss = null; r.blickX = r.blickY = 0; r.camH = r.h; Fahrt.um = null; Fahrt.sammeln(r.x, r.z); this.wechsel(r); },
  wechsel(r) { document.body.classList.toggle('fuss', !!r.fuss); Fahrt.stoffwahl(); Fahrt.leiste(r.kfz); r.fp = Fahrt.innen && (!!r.fuss || Fahrt.fertig()); Fahrt.stoffwahl(); Fahrt.kameraZiel(1); this.zeichnen(r, 0); Fahrt.hud(true); },
  ende() { document.body.classList.remove('fuss'); if (this.N) { S3.drop(this.N.grp); this.N = null; } },

  // ---------- Bewegung ----------
  // Abstand, um den (x, z) in einem Hindernis steckt: [dx, dz] hinaus oder null
  druck(r, x, z) {
    const U = Fahrt.um, R = LAUF.r, y = r.fuss ? r.fuss.y : r.y, aus = (dx, dz, m) => { const d = Math.hypot(dx, dz); return d < m ? (d > 1e-4 ? [dx / d * (m - d), dz / d * (m - d)] : [m, 0]) : null; };
    for (const o of U.eck) {
      const a = Math.cos(o.rot), b = Math.sin(o.rot), dx = x - o.x, dz = z - o.z, lx = dx * a + dz * b, lz = -dx * b + dz * a, m = R + (o.k || 0), ex = Math.abs(lx) - o.w / 2, ez = Math.abs(lz) - o.d / 2; if (ex >= m || ez >= m) continue;
      let px, pz; if (ex > 0 && ez > 0) { const q = aus(ex, ez, m); if (!q) continue; px = Math.sign(lx) * q[0]; pz = Math.sign(lz) * q[1]; } else if (ex > ez) { px = (Math.sign(lx) || 1) * (m - ex); pz = 0; } else { px = 0; pz = (Math.sign(lz) || 1) * (m - ez); }
      return [px * a - pz * b, px * b + pz * a];
    }
    for (const o of U.rund) { const q = aus(x - o[0], z - o[1], R + o[2]); if (q) return q; }
    for (const o of U.lang) { if ((o[6] !== undefined && y <= o[6] - 1.6) || !nahSeg(x, z, o[0], o[1], o[2], o[3], R + o[4])) continue; const t = distSeg(x, z, o[0], o[1], o[2], o[3])[1], q = aus(x - lerp(o[0], o[2], t), z - lerp(o[1], o[3], t), R + o[4]); if (q) return q; }
    for (const L of [U.busch, U.laub]) for (const o of L) if (o[2] > 0.35) { const q = aus(x - o[0], z - o[1], R * 0.5 + o[2] * 0.7); if (q) return q; }
    const ch = Math.cos(r.h), sh = Math.sin(r.h); for (const S of FAHR[r.kfz].stoss) { const [arm, quer, H] = S.length ? S : [S, 0, FAHR[r.kfz].breit], q = aus(x - r.x - ch * arm + sh * quer, z - r.z - sh * arm - ch * quer, R + H - 0.12); if (q) return q; }
    for (const a of S3.cars || []) if (a.wx !== undefined) { const q = aus(x - a.wx, z - a.wz, R + 1.2); if (q) return q; }
    return null;
  },
  frei(r, x, z) { return !this.druck(r, x, z); },
  tick(r, dt) {
    const w = r.fuss, K = Ride.keys, P = Ride.padOn, hat = (...L) => L.some((k) => K.has(k)), vor = hat('ArrowUp', 'KeyW') || P.has('p') || P.has('b') ? 1 : 0, zur = hat('ArrowDown', 'KeyS') ? 1 : 0, renn = hat('ShiftLeft', 'ShiftRight') || P.has('b');
    const lenk = (hat('ArrowRight', 'KeyD') || P.has('r') ? 1 : 0) - (hat('ArrowLeft', 'KeyA') || P.has('l') ? 1 : 0); Fahrt.sammeln(w.x, w.z); w.zeit += dt;
    w.dreh += clamp(lenk - w.dreh, -9 * dt, 9 * dt); w.h += w.dreh * LAUF.dreh * (1 - 0.3 * w.lauf) * dt;
    if (w.v > 0.3) { const q = r.blickX * Math.min(1, dt * 4); w.h += q; r.blickX -= q; } // wohin man sieht, dahin geht man
    const [g, heb] = Fahrt.untergrund(w); r.grund = g; w.grund = g; w.heb += (heb - w.heb) * Math.min(1, dt * 7);
    const c = Math.cos(w.h), n = Math.sin(w.h), y = w.y + LAUF.stufe, H = (x, z) => Fahrt.flaeche(x, z, y), sl = (H(w.x + c * 0.4, w.z + n * 0.4) - H(w.x - c * 0.4, w.z - n * 0.4)) / 0.8; w.sl += (clamp(sl, -1, 1) - w.sl) * Math.min(1, dt * 8);
    const ziel = (vor ? (renn ? LAUF.renn : LAUF.geh) : zur ? -LAUF.rueck : 0) * (LAUF.boden[g] || 1) * clamp(1 - Math.max(0, sl * Math.sign(vor - zur)) * 0.65, 0.3, 1); if (!w.luft) w.v += clamp(ziel - w.v, -2 * LAUF.an * dt, LAUF.an * dt);
    w.lauf += ((Math.abs(w.v) > 3 ? 1 : 0) - w.lauf) * Math.min(1, dt * 6);
    if (K.has('Space')) { K.delete('Space'); if (!w.luft) { w.vy = LAUF.sprung; w.luft = 1; } }
    // in kurzen Stücken gehen, damit niemand durch eine Wand rutscht
    const l = Math.abs(w.v) * dt, N = Math.max(1, Math.ceil(l / 0.15)); let stop = false;
    for (let i = 0; i < N && !stop; i++) {
      const x0 = w.x, z0 = w.z, g0 = H(x0, z0); w.x += c * w.v * dt / N; w.z += n * w.v * dt / N;
      for (let k = 0; k < 3; k++) { const q = this.druck(r, w.x, w.z); if (!q) break; w.x += q[0]; w.z += q[1]; if (k === 2 && this.druck(r, w.x, w.z)) { w.x = x0; w.z = z0; } }
      w.x = clamp(w.x, 240, WORLD - 240); w.z = clamp(w.z, 240, WORLD - 240);
      const s = Math.hypot(w.x - x0, w.z - z0), auf = H(w.x, w.z) - Math.max(g0, w.y); if (s > 1e-5 && auf > Math.max(0.02, s * LAUF.steil) && (auf > LAUF.stufe || this.steil(w, x0, z0, s, H))) { w.x = x0; w.z = z0; stop = true; }
      if (s > 1e-5 && Fahrt.untergrund(w)[2]) { w.x = x0; w.z = z0; stop = true; Fahrt.sagen('Zu tief zum Waten.'); }
      w.km += Math.hypot(w.x - x0, w.z - z0);
    }
    if (stop) w.v *= 0.3;
    const gy = H(w.x, w.z) + w.heb; w.vy -= FAHR.g * dt; const yn = w.y + w.vy * dt;
    if (yn > gy + (w.luft || w.vy > 0 ? 0 : LAUF.stufe)) { if (!w.luft) { w.luft = 1; w.vy = Math.max(w.vy, -1); } w.y = yn; } else { if (w.luft) { w.luft = 0; w.beug = clamp(-w.vy * 0.045, 0, 0.3); this.tritt(w, 1.6); w.y = gy; } else w.y += (gy - w.y) * Math.min(1, dt * 18); w.vy = 0; }
    w.beug *= Math.exp(-dt * 7);
    this.zeichnen(r, dt); Fahrt.lichtTick(r); this.kamera(r, 1 - Math.exp(-dt * 6)); Fahrt.hud(); this.knopf(r);
  },
  // steiler Hang über ein Meter gemessen: einzelne Kanten hält er nicht für eine Wand
  steil(w, x0, z0, s, H) { const a = (w.x - x0) / s, b = (w.z - z0) / s; return H(x0 + a, z0 + b) - H(x0, z0) > LAUF.steil; },
  tritt(w, laut = 1) { const T = LAUF.ton[w.grund] || LAUF.ton.wiese; if (Sound.on && Sound.ctx && Sound.ctx.state === 'running') Sound.noise(T[0], T[1] * laut * (0.8 + Math.random() * 0.4), T[2] * (0.9 + Math.random() * 0.2)); },

  // ---------- Person ----------
  aufbau(r) {
    const art = Fahrt.art(Game.G), m = Fahrt.modell(art), [be, os, us, st, ha] = m.gehen, grp = new THREE.Group(), rumpf = new THREE.Group(), N = (this.N = { grp, rumpf, art: Fahrt.art(Game.G), root: S3.root }), K = (g, e) => { const n = Fahrt.netz(g, S3.matBody, e); n.frustumCulled = false; return n; };
    grp.scale.setScalar(FAHR.s); grp.add(rumpf); K(m.fahrer, rumpf); N.kopf = new THREE.Group(); N.kopf.position.set(...fzGelenke(art).hals); rumpf.add(N.kopf); K(m.kopf, N.kopf); N.becken = K(be, grp);
    N.ober = [1, -1].map(() => K(m.oberarm, grp)); N.unter = [1, -1].map(() => K(m.unterarm, grp)); N.hand = [1, -1].map((s) => { const q = K(ha, grp); q.scale.x = s; return q; });
    N.os = [1, -1].map((s) => { const q = K(os, grp); q.scale.x = s; return q; }); N.us = [1, -1].map((s) => { const q = K(us, grp); q.scale.x = s; return q; }); N.st = [1, -1].map((s) => { const q = K(st, grp); q.scale.x = s; return q; });
    grp.userData.bewegt = true; S3.root.add(grp); return N;
  },
  // Schritt: Der Fuß am Boden bleibt dort stehen (Standweg = Tempo × Standzeit), der andere schwingt nach vorn. Knie aus Hüfte und Knöchel gerechnet
  zeichnen(r, dt) {
    let N = this.N; if (!r.fuss) { if (N) N.grp.visible = false; return; } if (!N || N.art !== Fahrt.art(Game.G) || N.root !== S3.root) { if (N) S3.drop(N.grp); N = this.aufbau(r); }
    const w = r.fuss, [A, B, kn] = FZ_BEIN, s = FAHR.s; N.grp.visible = !r.fp; const v = Math.abs(w.v) / s, L = w.lauf, steht = lerp(0.6, 0.34, L), weg = Math.min(0.96, 0.42 + v * 0.27), alt = w.ph, gang = Math.min(1, v / 0.6);
    if (v > 0.05 && !w.luft) w.ph = (w.ph + Math.sign(w.v) * dt * v * steht / weg + 1) % 1; for (const q of [0, 0.5]) { const a = (alt + q) % 1, b = (w.ph + q) % 1; if (a > 0.7 && b < 0.3 && gang > 0.3) this.tritt(w, 0.7 + L * 0.6); }
    if (r.fp) return;
    N.grp.position.set(w.x, w.y, w.z); N.grp.rotation.set(0, Math.PI / 2 - w.h, 0);
    const wipp = Math.cos(w.ph * 4 * Math.PI) * (0.018 + L * 0.03) * gang, hy = A + B + kn - 0.02 - gang * (0.018 + L * 0.055) - w.beug - Math.abs(w.sl) * 0.1 + wipp, neig = -0.2 + gang * (0.05 + L * 0.2) + clamp(w.sl, -0.3, 0.7) * 0.25 + w.beug * 1.2, atem = Math.sin(w.zeit * 1.7) * 0.008 * (1 - gang);
    const schw = Math.sin(w.ph * 2 * Math.PI + 0.9) * gang, V = this.V || (this.V = Array.from({ length: 2 }, () => new THREE.Vector3()));
    N.becken.position.set(0, hy, 0); N.becken.rotation.set(0, schw * 0.1, 0); N.rumpf.position.set(0, hy + 0.05, 0); N.rumpf.rotation.set(neig + atem, -schw * (0.1 + L * 0.08), -w.dreh * 0.06 * (1 + L), 'YXZ'); N.rumpf.updateMatrix();
    N.kopf.rotation.set(-neig * 0.85 - 0.02, clamp(r.blickX * -1, -0.9, 0.9) * (1 - gang * 0.5) - w.dreh * 0.2 + schw * 0.08, 0, 'YXZ');
    for (const i of [0, 1]) {
      const q = i ? -1 : 1, p = (w.ph + (i ? 0.5 : 0)) % 1; let z, y = 0, k; // Knöchel vor der Hüfte, über dem Boden, Neigung des Fußes (+ = Spitze hoch)
      if (w.luft) { z = i ? -0.16 : 0.14; y = 0.16 + i * 0.08; k = -0.35; } else if (p < steht) { const t = p / steht; z = (0.5 - t) * weg; k = t < 0.15 ? (0.15 - t) * 1.6 : t > 0.6 ? -(t - 0.6) * (1.3 + L) : 0; y = Math.max(0, -k) * 0.13; } else { const t = (p - steht) / (1 - steht), e = t * t * (3 - 2 * t); z = (e - 0.5) * weg; y = Math.sin(Math.PI * Math.min(1, t * 1.06)) * (0.09 + L * 0.24) * (1 - 0.35 * t) + (1 - t) * 0.05; k = lerp(-0.52 - L * 0.4, 0.24, e); }
      z = z * gang + (i ? -0.03 : 0.05) * (1 - gang); y *= w.luft ? 1 : gang; k *= w.luft ? 1 : gang; const sl = w.luft ? 0 : w.sl * (p < steht || gang < 0.3 ? 1 : 0.7), hx = 0.088 * q, fy = kn + y + z * sl; let dy = fy - hy, dz = z, d = Math.hypot(dy, dz); const mx = (A + B) * 0.995; if (d > mx) { dy *= mx / d; dz *= mx / d; d = mx; }
      const a = Math.atan2(dz, -dy), b = Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)), th = a + b, kz = Math.sin(th) * A, ky = -Math.cos(th) * A, sh = Math.atan2(dz - kz, -(dy - ky)); // Winkel gegen die Senkrechte, nach vorn positiv
      N.os[i].position.set(hx, hy, 0); N.os[i].rotation.set(-th, 0, 0); N.us[i].position.set(hx, hy + ky, kz); N.us[i].rotation.set(-sh, 0, 0); N.st[i].position.set(hx, hy + dy, dz); N.st[i].rotation.set(-k - Math.atan(sl) * (p < steht || gang < 0.3 ? 1 : 0.5), q * 0.1, 0, 'YXZ');
      // Arme gegengleich, beim Rennen angewinkelt
      const S = V[0].set(0.188 * q, 0.44, 0.115).applyMatrix4(N.rumpf.matrix), ar = -q * schw, E = V[1].set(S.x + q * lerp(0.085, 0.03, L), S.y - lerp(0.53, 0.2, L) + Math.abs(ar) * 0.03 + ar * L * 0.14, S.z + lerp(0.03 + ar * 0.24, 0.16 + ar * 0.26, L)); if (w.luft) { E.x += q * 0.12; E.y += 0.12; E.z += 0.1; }
      fzArm(S, E, q, N.ober[i], N.unter[i]); N.hand[i].position.copy(E); N.hand[i].quaternion.copy(N.unter[i].quaternion);
    }
  },

  // ---------- Kamera und Anzeige ----------
  kamera(r, k) {
    const w = r.fuss, c = S3.cam, C = r.cam, s = FAHR.s; c.follow = null; c.hold = null; let d = w.h - w.camH; d = Math.atan2(Math.sin(d), Math.cos(d)); w.camH += d * (k >= 1 ? 1 : k);
    if (r.fp) {
      S3.camera.fov = 66; const b = Math.cos(w.ph * 4 * Math.PI) * 0.022 * Math.min(1, Math.abs(w.v) / 2), y = w.y + LAUF.auge * s + b - w.beug; C.x = w.x; C.z = w.z; C.y = k >= 1 ? y : C.y + (y - C.y) * Math.min(1, k * 3.5); C.yaw = w.h + r.blickX; C.nick = -0.06; C.roll = 0; C.blick = r.blickY;
    } else {
      S3.camera.fov = 54; const yaw = w.camH + r.blickX, hoch = 0.2 + r.blickY, zd = LAUF.zd * (S3.camera.aspect < 1 ? 1.3 : 1), fx = Math.cos(yaw), fz = Math.sin(yaw), ty = w.y + 1.5 * s, W = Fahrt.um.lang.filter((o) => o[5] && o[4] <= 0.05 && o[6] === undefined), E = Fahrt.um.eck.filter((o) => o.hart && o.w > 5), HE = Fahrt.um.eck.filter((o) => !o.hart), HL = Fahrt.um.lang.filter((o) => !o[5]), BU = [...Fahrt.um.busch, ...Fahrt.um.laub];
      // Hecken und Büsche stören nur, wo sie bis zur Kamera hinaufreichen
      const gruen = (x, y, t) => { const h = ty + Math.sin(hoch) * t - 0.35; if (HE.some((o) => pointInRect(o, x, y, 0.5)) || HL.some((o) => nahSeg(x, y, o[0], o[1], o[2], o[3], o[4] + 0.5))) return Fahrt.hoch(x, y) + 2.1 > h; const b = BU.find((o) => Math.hypot(x - o[0], y - o[1]) < o[2] + 0.35); return !!b && Fahrt.hoch(x, y) + (b[3] || Math.min(2, b[2] * 1.5)) > h; };
      // vor einer Wand näher heran: Strecke Person – Kamera gegen die Wände
      const weg = (t) => [w.x - fx * Math.cos(hoch) * t - fz * 0.5 * Math.min(1, t / 3), w.z - fz * Math.cos(hoch) * t + fx * 0.5 * Math.min(1, t / 3)]; let z = zd; for (let t = 0.6; t <= zd; t += 0.3) { const [x, y] = weg(t); if (E.some((o) => pointInRect(o, x, y, 0.3)) || W.some((o) => nahSeg(x, y, o[0], o[1], o[2], o[3], 0.35)) || gruen(x, y, t)) { z = Math.max(0.9, t - 0.3); break; } }
      w.zd = k >= 1 || w.zd === undefined || z < w.zd ? z : w.zd + (z - w.zd) * k; const [x, zz] = weg(w.zd), y = Math.max(ty + Math.sin(hoch) * w.zd + (zd - w.zd) * 0.15, Fahrt.hoch(x, zz) + 0.5); C.x = x; C.z = zz; C.y = k >= 1 ? y : C.y + (y - C.y) * Math.min(1, k * 2.2); C.zx = w.x + fx * 2; C.zy = ty - 0.1 + (C.y - y) * 0.6; C.zz = w.z + fz * 2;
    }
    c.x = w.x; c.z = w.z; c.y = w.y + 1; c.yaw = w.camH + Math.PI / 2; c.dist = 8; c.pitch = 0.2;
  },
  // Beschriftung des Knopfs: Absteigen, Aufsteigen oder wie weit es zum Fahrzeug ist
  knopf(r) {
    const b = Ride.bar && Ride.bar.querySelector('.rd-um'); if (!b) return; const w = r.fuss, now = performance.now(); if (w && b.dataset.t && now - (this.knopfAt || 0) < 150) return; this.knopfAt = now;
    const z = w ? Wagen.naechstes(r) : null, art = z ? z.art : r.kfz, au = FZ[art].auto || FZ[art].kette, d = w ? Math.hypot(r.x - w.x, r.z - w.z) : 0, t = (w ? (z ? (au ? 'Einsteigen' : 'Aufsteigen') : fmtNum(Math.round(d)) + ' m') : au ? 'Aussteigen' : 'Absteigen'); if (b.dataset.t === t + art) return;
    b.dataset.t = t + art; b.innerHTML = '<b>' + (w ? FAHR[art].icon : '🚶') + '</b><span>' + t + '</span>'; b.classList.toggle('primary', !!z); b.title = !w ? t + ' und zu Fuß gehen (E)' : z ? t + ' (E)' : 'So weit ist es zum ' + FAHR[r.kfz].name; b.setAttribute('aria-label', b.title);
  },
};
