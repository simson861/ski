'use strict';
// Ortshäuser in ihrer echten Form (Karten mit M.formen, erzeugt mit tools/maps/build.js --formen; Aufbau der Daten siehe
// tools/maps/formen.js): Grundriss und Dachflächen aus dem amtlichen Gebäudemodell, Gauben, Kamine, Solarfelder und Dachfarbe aus
// Oberflächenmodell und Luftbild, Wandfarbe aus Schrägluftbildern, wo es welche gibt. Nur Zeichnung: Für die Simulation bleibt jedes
// Haus das Rechteck aus M.buildings bzw. M.neben. makeTownBlocks (models.js) ruft formHaus statt des einfachen Hauses auf.

// Liest M.formen: Map Hausnummer → { wc: Wandfarbe oder 0, T: [{ rc, F: [{ Q: [[x, y, z] …], e: [Kantenart …] }], Z: [Zusätze] }] } in Metern
function formenLesen(M) {
  if (M.fo) return M.fo;
  M.fo = new Map(); if (!M.formen) return M.fo;
  const s = atob(M.formen), n = s.length, b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = s.charCodeAt(i);
  let p = 0, id = 0;
  const v = () => { let r = 0, k = 0, c; do { c = b[p++]; r |= (c & 127) << k; k += 7; } while (c > 127); return r; }, z = () => { const r = v(); return r & 1 ? -(r + 1) / 2 : r / 2; }, rgb = () => (b[p++] << 16) | (b[p++] << 8) | b[p++];
  for (let i = v(); i > 0; i--) {
    id += v(); const h = { wc: rgb(), T: [] }; M.fo.set(id, h);
    for (let t = v(); t > 0; t--) {
      const T = { rc: rgb(), F: [], Z: [] }, V = []; let x = 0, y = 0, q = 0; h.T.push(T);
      for (let k = v(); k > 0; k--) { x += z(); q += z(); y += z(); V.push([x / 10, y / 10, q / 10]); }
      for (let k = v(); k > 0; k--) { const F = { Q: [], e: [] }; T.F.push(F); for (let m = v(); m > 0; m--) { const w = v(); F.Q.push(V[w >> 2]); F.e.push(w & 3); } }
      for (let k = v(); k > 0; k--) T.Z.push({ t: b[p++], f: v(), u0: z() / 10, u1: z() / 10, v0: z() / 10, v1: z() / 10, h: v() / 10 });
    }
  }
  return M.fo;
}
// Ebene einer Dachfläche: Höhe y(x, z), Neigung g, Richtung talwärts (dx, dz)
function formEbene(Q) {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; nx += (p[2] - q[2]) * (p[1] + q[1]); ny += (p[1] - q[1]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[2] + q[2]); }
  const a = -nx / nz, b = -ny / nz, g = Math.hypot(a, b), [x0, y0, z0] = Q[0];
  return { y: (x, z) => y0 + a * (x - x0) + b * (z - z0), g, dx: g > 0.02 ? -a / g : 1, dz: g > 0.02 ? -b / g : 0, x0, z0 };
}
// Dachfarbe des Luftbilds (besonnt, blass) → Farbe des Materials: dunkler und kräftiger, dass sie im Spiel in der Sonne wieder so aussieht
function formDach(c) {
  const f = (q) => Math.pow(q / 255, 2.2), r = f(c >> 16), g = f((c >> 8) & 255), b = f(c & 255), l = r * 0.3 + g * 0.59 + b * 0.11, k = 0.62 / (1 + 0.55 * l), s = r > b * 1.12 ? 1.5 : 1.2;
  const h = (q) => Math.round(255 * Math.pow(clamp((l + (q - l) * s) * k, 0.004, 1), 1 / 2.2));
  return (h(r) << 16) | (h(r > b * 1.12 ? g * 0.92 : g) << 8) | h(b);
}
// Putzfarben, wo kein Foto die Wand zeigt: ein gutes Drittel weiß bis creme, dazu Sand, Gelb, Apricot, Grau, Salbei und Blaugrau
const FORM_WAND = [0xf1eee6, 0xede7da, 0xf0ebe0, 0xe6d9bd, 0xe9dcb0, 0xe8cf94, 0xd9d4c8, 0xe3c7a6, 0xdcb98a, 0xc9c6bd, 0xe2bfa6, 0xc6cfd3, 0xcdd3bf, 0xd8a98c, 0xb9b3a7, 0xeee9df];
// Weiß ist nicht gleich Weiß: Alter, Farbton und Sonne geben jedem Haus einen eigenen Stich (Faktoren für Rot, Grün, Blau)
const PUTZ_TON = [[0.97, 0.965, 0.95], [0.96, 0.92, 0.83], [0.9, 0.9, 0.89], [0.97, 0.9, 0.77], [0.86, 0.85, 0.81], [0.93, 0.94, 0.95], [0.95, 0.87, 0.79], [0.9, 0.92, 0.85]];
function putzTon(c, h) {
  const r = c >> 16, g = (c >> 8) & 255, b = c & 255, hell = Math.min(r, g, b) / 255, T = PUTZ_TON[(h >>> 8) & 7], k = smoothstep(0.6, 0.85, hell); // nur blasse Farben, kräftige bleiben
  const f = (v, i) => Math.round(v * (1 + (T[i] - 1) * k) * (0.98 + ((h >>> 13) & 3) * 0.006)); return (f(r, 0) << 16) | (f(g, 1) << 8) | f(b, 2);
}

// Zeichnet ein Haus. Z: { B, R, W, tri, quad, wand(an) } aus makeTownBlocks, y0 = Boden, ST = Stil des Orts, kern = Altstadt.
// detail: nur die Zusätze der Nahstufe (Fenster, Läden, Kamine, Stirnbretter, Balkon), das einfache Haus bleibt dabei stehen
function formHaus(Z, o, y0, ST, kern, detail) {
  const { B, R, W } = Z, nix = () => {}, qN = Z.quad, tri = detail ? nix : Z.tri, quad = detail ? nix : Z.quad, fo = o.fo, hh = Math.imul(o.h + 1, 2654435761) >>> 0, sp = ((hh >>> 10) % 1000) / 1000, X = o.x, Y = y0, S = o.z;
  const G2 = (T) => T.F.reduce((s, F) => s + Math.abs(F.Q.reduce((a, q, i) => { const n = F.Q[(i + 1) % F.Q.length]; return a + q[0] * n[2] - n[0] * q[2]; }, 0)) / 2, 0);
  const FA = o.fa, FD = FA && FA.D; // Fassade nach Fotos (fassaden.js)
  const A = fo.T.map(G2), gross = Math.max(...A), haupt = A.indexOf(gross), wc = FD ? FD.w : fo.wc ? putzTon(fo.wc, hh) : FORM_WAND[hh % FORM_WAND.length];
  const fach = !fo.wc && kern && !FD ? ST.fach : 0, um = sp < fach ? MT.FACH : MT.PLASTER, uc = um === MT.FACH ? 0xf4efe4 : wc;
  const ziegel = kern ? MT.BIBER : MT.DACH;
  const shut = (FD && FD.s) || LADEN[(hh >>> 6) % 6], shM = (hh >>> 15) & 1 ? MT.LADEN : MT.BOARD, fc = (FD && FD.fc) || [0xf4f2ec, 0xf4f2ec, 0x6b4a30, 0x4d5358][(hh >>> 14) & 3], laeden = FD ? !!FD.s : o.w * o.d < 420 && ((hh >>> 9) % 10) < 6;
  // Holz: Giebel oder ganzes Obergeschoss verschalt (Bretter, Schindeln), nur an Wohnhäusern ohne Foto der Fassade
  const vs = kern || FD || o.w * o.d > 420 ? 9 : ((hh >>> 3) % 100) / 100, holzO = vs < 0.06, holzG = vs < 0.2, hc = [0x7d5a40, 0x5f4a3a, 0x94755a, 0x7d7468][(hh >>> 18) & 3], hm = vs < 0.02 || vs > 0.15 ? MT.SCHINDEL : MT.BOARD;
  const sockel = FD ? 0 : [0x9a958b, 0xaaa294, 0x857f77, 0xb5a78f][(hh >>> 23) & 3], fasche = laeden || kern || FD ? 0 : [0, 0, 0xf6f4ee, 0xb9b2a5, 0xf6f4ee][(hh >>> 11) % 5];
  let tuer = null, balkon = null;
  // Wo Haustür, Terrasse und Garagentore sitzen: die Tür zur Straße hin, die Terrasse nach Süden oder Westen und von der Straße weg.
  // Angenommen, wo kein Foto die Fassade zeigt. Schlüssel einer Wand: Teil·10000 + Fläche·100 + Kante
  const wohn = !kern && !FD && o.w * o.d < 420, sg = Maps.roadSeg(CURMAP, X, S, 26); let rx = 0, rz = 0, tw = -1, te = -1, tb = -9, tt = 0.2;
  if (sg) { const t = distSeg(X, S, sg[0], sg[1], sg[2], sg[3])[1], a = sg[0] + (sg[2] - sg[0]) * t - X, b = sg[1] + (sg[3] - sg[1]) * t - S, l = Math.hypot(a, b) || 1; rx = a / l; rz = b / l; }
  const teil = fo.T.map((T, ti) => { const lo = Math.min(...T.F.map((F) => Math.min(...F.Q.map((q) => q[1])))); return A[ti] < 48 && lo < 3.9 && (ti !== haupt || A[ti] < 40); });
  const waende = (fn) => fo.T.forEach((T, ti) => T.F.forEach((F, fi) => F.Q.forEach((a, i) => { if (F.e[i] !== 1) return; const b = F.Q[(i + 1) % F.Q.length], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L > 2.2) fn(T, ti, ti * 10000 + fi * 100 + i, L, Math.min(a[1], b[1]), (b[2] - a[2]) / L, -(b[0] - a[0]) / L, Math.abs(a[1] - b[1])); })));
  waende((T, ti, k, L, mn, nx, nz, dy) => {
    if (teil[ti]) { if (mn > 2 && L > 2.6 && L < 7.5 && dy < 1.2) { const p = nx * rx + nz * rz; if (T.tp === undefined || p > T.tp + 0.01) { T.tp = p; T.tk = k; } } return; }
    const p = (ti === haupt ? 1 : 0) + Math.min(L, 8) / 8 + (nx * rx + nz * rz) * 1.6; if (mn > 2.3 && p > tb + 0.01) { tb = p; tw = k; }
  });
  if (wohn) waende((T, ti, k, L, mn, nx, nz) => { if (teil[ti] || k === tw || L < 4.5 || mn < 2.3) return; const p = nz - nx * 0.5 - (nx * rx + nz * rz) * 0.6; if (p > tt + 0.01) { tt = p; te = k; } });
  const giebY = fo.T.map((T) => Math.min(99, ...T.F.flatMap((F) => F.Q.map((a, i) => { const b = F.Q[(i + 1) % F.Q.length]; return F.e[i] === 1 && Math.abs(a[1] - b[1]) > 1.2 ? Math.min(a[1], b[1]) : 99; })))); // Unterkante der Giebelverschalung: an beiden Hälften gleich
  // Steht an dieser Stelle ein höherer Teil desselben Hauses?
  const dran = (ti, x, y, z) => fo.T.some((T, k) => k !== ti && T.F.some((F) => { let in_ = false; const Q = F.Q; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][2] > z) !== (Q[j][2] > z) && x < (Q[j][0] - Q[i][0]) * (z - Q[i][2]) / (Q[j][2] - Q[i][2]) + Q[i][0]) in_ = !in_; return in_ && formEbene(Q).y(x, z) > y - 0.3; }));
  const rollo = wohn && !laeden && (hh >>> 5) % 10 < 8;
  fo.T.forEach((T, ti) => {
    const neben = teil[ti], rc = formDach(T.rc), halle = A[ti] > 420;
    const Es = T.F.map((F) => formEbene(F.Q));
    // ---- Dachflächen mit Überstand
    T.F.forEach((F, fi) => {
      const Q = F.Q, n = Q.length, E = Es[fi], flach = E.g < 0.12, ov = flach ? 0.12 : neben ? 0.25 : halle ? 0.3 : 0.5, N = [];
      const dir = Q.map((a, i) => { const b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / L, (b[2] - a[2]) / L]; });
      for (let i = 0; i < n; i++) {
        const j = (i + n - 1) % n, a = dir[j], b = dir[i], da = F.e[j] === 1 ? ov : 0, db = F.e[i] === 1 ? ov : 0, cr = a[0] * b[1] - a[1] * b[0]; let x = Q[i][0], z = Q[i][2];
        if (da || db) {
          // Schnitt der beiden nach außen (dz, -dx) verschobenen Kanten
          if (Math.abs(cr) > 0.15) { x += (da * b[0] - db * a[0]) / cr * -1; z += (da * b[1] - db * a[1]) / cr * -1; } else { const m = Math.max(da, db); x += b[1] * m; z -= b[0] * m; }
          const l = Math.hypot(x - Q[i][0], z - Q[i][2]); if (l > 1.4) { x = Q[i][0] + (x - Q[i][0]) * 1.4 / l; z = Q[i][2] + (z - Q[i][2]) * 1.4 / l; }
        }
        N.push([X + x, Y + E.y(x, z) + 0.04, S + z]);
      }
      const l = Math.hypot(E.g, 1), nn = [E.dx * E.g / l, 1 / l, E.dz * E.g / l], rm = flach ? MT.PLATZ : ziegel;
      if (n === 3) tri(R, N[0], N[2], N[1], nn, rc, rm);
      else for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(N.map((q) => new THREE.Vector2(q[0] - X, q[2] - S)), [])) {
        const p = N[a], q = N[b], r = N[c], o2 = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]);
        if (o2 > 0) tri(R, p, r, q, nn, rc, rm); else tri(R, p, q, r, nn, rc, rm);
      }
      // Schnee: Wülste an allen freien Dachkanten
      if (detail) for (let i = 0; i < n; i++) if (F.e[i] === 1) { const d = dir[i], ax = d[1], az = -d[0], j = (i + 1) % n; if (dran(ti, (Q[i][0] + Q[j][0]) / 2 + ax * 0.4, (Q[i][1] + Q[j][1]) / 2, (Q[i][2] + Q[j][2]) / 2 + az * 0.4)) continue; const st = E.g * (ax * E.dx + az * E.dz); Z.schnee(N[i], N[(i + 1) % n], [ax, az], st, (neben ? 0.16 : 0.2) + (st > 0.1 ? 0.07 : 0), hash01(hh % 9973, fi * 9 + i, ti)); }
      // Stirnbrett an Traufe und Ortgang
      if (detail && !neben) for (let i = 0; i < n; i++) if (F.e[i] === 1) {
        const a = N[i], b = N[(i + 1) % n], d = dir[i], t = flach ? 0.35 : 0.24, c = flach ? 0x8d8f92 : fc === 0x6b4a30 ? 0x6b4a30 : [0x7a5638, 0xe9e5dc][(hh >>> 21) & 1];
        qN(B, [b[0], b[1] - t, b[2]], [a[0], a[1] - t, a[2]], a, b, [d[1], 0, -d[0]], c, flach ? MT.METAL : MT.PLAIN);
      }
    });
    // ---- Wände unter allen freien Dachkanten
    T.F.forEach((F, fi) => {
      const Q = F.Q, n = Q.length;
      for (let i = 0; i < n; i++) {
        const k = F.e[i]; if (k !== 1 && k !== 2) continue;
        const a = Q[i], b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L < 0.1) continue;
        const tx = (b[0] - a[0]) / L, tz = (b[2] - a[2]) / L, nn = [tz, 0, -tx], mn = Math.min(a[1], b[1]), P = (t, y, off = 0) => [X + b[0] - tx * t + tz * off, Y + y, S + b[2] - tz * t - tx * off]; // t von links (außen gesehen) nach rechts
        const wk = ti * 10000 + fi * 100 + i, e = FA && FA.k.get(wk);
        if (e) { fassadeWand({ B, R, W, tri, quad, qN, tN: Z.tri, wand: Z.wand }, e, P, nn, detail); if (e.s.D !== undefined) continue; }
        const gb = Z.boden ? Z.boden(X + (a[0] + b[0]) / 2 + nn[0] * 0.5, S + (a[2] + b[2]) / 2 + nn[2] * 0.5) - Y : 0; // Boden vor dieser Wand: am Hang liegt er bergseits höher als die Nullhöhe
        const gieb = holzG && !neben && Math.abs(a[1] - b[1]) > 1.2 && giebY[ti] > 2.4 && giebY[ti] < 90, oben = um === MT.FACH ? !neben && mn > 4.6 : (holzO && !neben && mn > 4.6) || gieb, split = oben, ys = split ? (um === MT.FACH || (holzO && mn > 4.6) ? 3.3 : giebY[ti]) : -0.6;
        const oc = um !== MT.FACH && split ? hc : uc, om = um !== MT.FACH && split ? hm : um; Z.wand(true); if (!e) {
        if (split) quad(B, P(0, -0.6), P(L, -0.6), P(L, ys), P(0, ys), nn, wc, MT.PLASTER);
        quad(B, P(0, ys), P(L, ys), P(L, a[1]), P(0, b[1]), nn, neben ? wc : oc, neben ? MT.PLASTER : om); }
        if (!e && detail && sockel && !neben && um !== MT.FACH) { const h = Math.min(gb + 0.45, mn); if (h > -0.4) qN(B, P(0, -0.6, 0.05), P(L, -0.6, 0.05), P(L, h, 0.05), P(0, h, 0.05), nn, sockel, MT.PLASTER); } // Sockelputz
        Z.wand(false);
        if (k !== 1) continue;
        if (neben) { // Garage: Tor auf der Schmalseite, sonst glatte Wände
          if (T.tk === wk) { const c = L / 2, w = Math.min(2.6, L - 0.6) / 2; const g0 = clamp(gb, 0, Math.max(0, mn - 2.2)); quad(B, P(c - w, g0, 0.06), P(c + w, g0, 0.06), P(c + w, g0 + 2.1, 0.06), P(c - w, g0 + 2.1, 0.06), nn, (FD && FD.nt) || [0xe4e4e0, 0x7a5a3e, 0x8f979c, 0x5f4a3a][(hh >>> 12) & 3], MT.BOARD); }
          continue;
        }
        // Fenster je Geschoss, nur wo die Wand hoch genug ist (am Giebel wird die Reihe nach oben schmaler)
        const fh = halle ? 3.6 : 2.75, top = Math.max(a[1], b[1]), g = (a[1] - b[1]) / L, wh = halle ? 1.3 : 1.2;
        const g0 = mn - gb > 2.3 ? Math.max(0, gb) : 0; if (!FD && wk === tw) tuer = { L, P, nn, mn, g0 };
        for (let f = 0, y = 1.15; y + wh + 0.35 < top; f++, y += fh) {
          if (y < gb + 0.5) continue; // im Hang
          let t0 = 0.75, t1 = L - 0.75; const y2 = y + wh + 0.45; // Wandhöhe an t: b[1] + g·t
          if (g > 0.02) t0 = Math.max(t0, (y2 - b[1]) / g); else if (g < -0.02) t1 = Math.min(t1, (y2 - b[1]) / g);
          if (t1 - t0 < 0.9 || (b[1] + g * (t0 + t1) / 2 < y2 - 0.01)) continue;
          const m = Math.max(1, Math.round((t1 - t0) / (halle ? 3.4 : 2.7))), hf = halle ? 0.9 : 0.5, u2 = split && y > ys;
          if (!detail) { W.win(P(t0, y, 0.045), P(t1, y, 0.045), P(t1, y + wh, 0.045), P(t0, y + wh, 0.045), nn, u2 || !split ? oc : wc, t1 - t0, wh, fenReihe(m, laeden ? (hh >>> 6) % 6 + 1 : 0), hash01(wk % 9973, f, hh % 997)); continue; }
          if (f && !balkon && wohn && nn[2] - nn[0] * 0.4 > 0.35 && Math.min(L * 0.9, t1 + 0.35) - Math.max(L * 0.1, t0 - 0.35) > 2.4 && (hh >>> 19) % 8 < 5) balkon = { P, nn, L, y, tx, tz, f, a: Math.max(L * 0.1, t0 - 0.35), b: Math.min(L * 0.9, t1 + 0.35) };
          const re = (G, c, yy, h2, hw, off, cl, mt) => qN(G, P(c - hw, yy, off), P(c + hw, yy, off), P(c + hw, yy + h2, off), P(c - hw, yy + h2, off), nn, cl, mt);
          for (let q = 0; q < m; q++) {
            const c = t0 + (q + 0.5) * (t1 - t0) / m, zu = (k) => hash01(wk + f * 31 + q * 7, hh % 9973, k); let w2 = hf, y1 = y, h2 = wh;
            // Das Fenster der Fernstufe steht an derselben Stelle: abdecken, wo das genaue kleiner ist oder fehlt
            const weg = (h) => { const u = y - 0.04, v = y + wh + 0.04, st = (p, q, col, mt) => re(B, c, p, q - p, Math.min(h, (t1 - t0) / m / 2), 0.07, col, mt); Z.wand(true); if (split && ys > u && ys < v) { st(u, ys, wc, MT.PLASTER); st(ys, v, oc, om); } else st(u, v, u2 || !split ? oc : wc, u2 || !split ? om : MT.PLASTER); Z.wand(false); }, wb = laeden ? 1 : 0.54;
            if (y < (tuer ? tuer.g0 : 0) + 2 && tuer && tuer.P === P && Math.abs(c - L / 2) < 1.35) { weg(wb); continue; }
            let tuere = false;
            if (wohn) { // Terrassen- und Balkontür, breite Fenster zum Garten, kleine Fenster von Bad und Treppenhaus im Norden
              const z = zu(1), br = (t1 - t0) / m / 2 - 0.2;
              if ((wk === te && y - 1.15 < gb + 0.5 && q === (m >> 1)) || (balkon && balkon.P === P && f === balkon.f && q === (m >> 1))) { w2 = Math.min(1.05, br); y1 = y - 0.95; h2 = wh + 0.95; tuere = true; }
              else if (nn[2] < -0.5) { if (z < 0.2 && m > 1) { weg(wb); continue; } if (z < 0.55) { w2 = 0.32; y1 = y + 0.5; h2 = 0.7; } }
              else if (nn[2] > 0.5 ? z < 0.45 : z < 0.2) w2 = Math.min(0.85, br); else if (z > 0.86) { w2 = 0.36; y1 = y + 0.2; h2 = 1; }
            }
            if (w2 < 0.45 || y1 > y + 0.05) weg(wb);
            const w3 = w2 + 0.06, ro = rollo && zu(2) < 0.4 ? 1 + Math.floor(zu(3) * 3.99) : 0;
            if (fasche) re(B, c, y1 - 0.18, h2 + 0.36, w3 + 0.13, 0.1, fasche, MT.PLASTER);
            W.win(P(c - w3, y1 - 0.06, 0.13), P(c + w3, y1 - 0.06, 0.13), P(c + w3, y1 + h2 + 0.06, 0.13), P(c - w3, y1 + h2 + 0.06, 0.13), nn, fc, w3 * 2, h2 + 0.12, fenArt(w2 > 0.4 ? 2 : 1, kern && w2 > 0.4 ? 3 : 1, ro), zu(4));
            if (!tuere) { const u = y1 - 0.06, a = w3 + 0.08, bk = 0xcfcac0; re(B, c, u - 0.08, 0.08, a, 0.24, bk, 0); qN(B, P(c - a, u, 0.24), P(c + a, u, 0.24), P(c + a, u, 0.07), P(c - a, u, 0.07), [0, 1, 0], bk, 0); // Fensterbank, im Winter mit Schnee
              qN(R, P(c - a, u - 0.01, 0.26), P(c + a, u - 0.01, 0.26), P(c + a - 0.03, u + 0.08, 0.21), P(c - a + 0.03, u + 0.08, 0.21), nn, PAL.snow, MT.SCHNEE); qN(R, P(c - a + 0.03, u + 0.08, 0.21), P(c + a - 0.03, u + 0.08, 0.21), P(c + a - 0.06, u + 0.12, 0.12), P(c - a + 0.06, u + 0.12, 0.12), [0, 1, 0], PAL.snow, MT.SCHNEE); }
            if (laeden && w2 > 0.4) { const lw = Math.min(0.25, ((t1 - t0) / m / 2 - w3 - 0.06) / 2); if (lw > 0.12) for (const s of [-1, 1]) { const e = c + s * (w3 + 0.03 + lw * 2), k = c + s * (w3 + 0.03 + lw), u = y1 - 0.05, v = y1 + h2 + 0.05; re(B, k, u, v - u, lw, 0.18, shut, shM); qN(B, P(e, u, 0.07), P(e, u, 0.18), P(e, v, 0.18), P(e, v, 0.07), [-tx * s, 0, -tz * s], shut, 0); } }
            if (tuere && wk === te && (hh >>> 22) % 4 === 0) { const mc = [0xd9793a, 0xd8c9a0, 0xb8483a, 0x8a9a6a][(hh >>> 11) & 3], u = w2 + 0.7; qN(B, P(c - u, y1 + h2 - 0.2, 2), P(c + u, y1 + h2 - 0.2, 2), P(c + u, y1 + h2 + 0.35, 0.1), P(c - u, y1 + h2 + 0.35, 0.1), [nn[0] * 0.27, 0.96, nn[2] * 0.27], mc, (hh >>> 13) % 4 ? MT.PLAIN : MT.MARKISE); qN(B, P(c + u, y1 + h2 - 0.22, 2), P(c - u, y1 + h2 - 0.22, 2), P(c - u, y1 + h2 + 0.33, 0.1), P(c + u, y1 + h2 + 0.33, 0.1), [0, -1, 0], mc, MT.PLAIN); qN(B, P(c - u, y1 + h2 - 0.42, 2), P(c + u, y1 + h2 - 0.42, 2), P(c + u, y1 + h2 - 0.2, 2), P(c - u, y1 + h2 - 0.2, 2), nn, mc, MT.PLAIN); }
          }
        }
      }
    });
    // ---- Zusätze: Gauben, Kamine, Solarfelder
    for (const q of T.Z) {
      const E = Es[q.f]; if (!E) continue;
      const P = (u, v, y) => { const x = E.x0 + v * E.dx - u * E.dz, z = E.z0 + v * E.dz + u * E.dx; return [X + x, Y + E.y(x, z) + y, S + z]; }, fn = [E.dx, 0, E.dz], sl = [-E.dz, 0, E.dx], l = Math.hypot(E.g, 1), nn = [E.dx * E.g / l, 1 / l, E.dz * E.g / l];
      const up = (p, y) => [p[0], y, p[2]];
      if (q.t === 3) { const a = P(q.u0, q.v1, 0.16), b = P(q.u1, q.v1, 0.16), c = P(q.u1, q.v0, 0.16), d = P(q.u0, q.v0, 0.16); quad(B, b, a, d, c, nn, 0x1d2c52, MT.GLAS); continue; }
      if (q.t === 2) {
        if (!detail) continue;
        const r = 0.28, p = P(q.u0, q.v0, 0), t = p[1] + q.h, bo = p[1] - 0.6, K = [[-r, r], [r, r], [r, -r], [-r, -r]].map(([a, b]) => [p[0] + a, p[2] + b]), c = [0xa65a45, 0xcfc8bc, 0x8d8a86, 0x7a4a3c][(hh >>> 17) & 3];
        for (let i = 0; i < 4; i++) { const a = K[i], b = K[(i + 1) % 4]; qN(B, [a[0], bo, a[1]], [b[0], bo, b[1]], [b[0], t, b[1]], [a[0], t, a[1]], [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][i], c, MT.PLASTER); }
        qN(R, [K[0][0], t, K[0][1]], [K[1][0], t, K[1][1]], [K[2][0], t, K[2][1]], [K[3][0], t, K[3][1]], [0, 1, 0], 0x6a6764, MT.PLATZ); { const r2 = r + 0.05, C = (a, b, y) => [p[0] + a, y, p[2] + b], S4 = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const a = S4[i], b = S4[(i + 1) % 4]; qN(R, C(a[0] * r2, a[1] * r2, t - 0.03), C(b[0] * r2, b[1] * r2, t - 0.03), C(b[0] * r * 0.7, b[1] * r * 0.7, t + 0.16), C(a[0] * r * 0.7, a[1] * r * 0.7, t + 0.16), [(a[0] + b[0]) * 0.42, 0.55, (a[1] + b[1]) * 0.42], PAL.snow, MT.SCHNEE); } qN(R, C(-r * 0.7, r * 0.7, t + 0.16), C(r * 0.7, r * 0.7, t + 0.16), C(r * 0.7, -r * 0.7, t + 0.16), C(-r * 0.7, -r * 0.7, t + 0.16), [0, 1, 0], PAL.snow, MT.SCHNEE); } continue; // Schneehaube
      }
      // Gaube: Front bei v1 (talwärts), Höhe h über dem Dach; hinten läuft sie ins Dach
      const w = q.u1 - q.u0, tief = Math.max(0.8, q.v1 - q.v0), h = Math.min(q.h, E.g * tief * 0.97), yv = P(q.u0, q.v1, 0)[1], gc = FD && FD.dg ? FD.dg : (hh >>> 24) % 5 < 2 ? wc : rc, gm = gc === wc || (FD && FD.dg) ? MT.PLASTER : MT.SCHINDEL, vn = q.v1;
      const pt = (u, v, y) => { const p = P(u, v, 0); p[1] = y; return p; };
      if (q.t === 0) { // Giebel: First in der Mitte, Traufen an den Seiten
        const he = Math.max(h * 0.35, h - w * 0.42), yf = yv + h, ye = yv + he, um0 = (q.u0 + q.u1) / 2, vb = vn - h / E.g, ve = vn - he / E.g, fr = vn + 0.25, ue = 0.22, sn = (h - he) / (w / 2);
        const L0 = pt(q.u0, vn, yv), R0 = pt(q.u1, vn, yv), L1 = pt(q.u0, vn, ye), R1 = pt(q.u1, vn, ye), T1 = pt(um0, vn, yf);
        quad(B, R0, L0, L1, R1, fn, gc, gm); tri(B, R1, L1, T1, fn, gc, gm);
        tri(B, L0, pt(q.u0, ve, ye), L1, [-sl[0], 0, -sl[2]], gc, gm); tri(B, R0, R1, pt(q.u1, ve, ye), sl, gc, gm);
        const s2 = Math.hypot(sn, 1), yl = ye - ue * sn;
        for (const s of [-1, 1]) { const u = s < 0 ? q.u0 - ue : q.u1 + ue, a = pt(u, fr, yl), b = pt(um0, fr, yf), c = pt(um0, vb, yf), d = pt(u, vn - (yl - yv) / E.g, yl), m = [s * sl[0] * sn / s2, 1 / s2, s * sl[2] * sn / s2]; if (s < 0) quad(R, a, d, c, b, m, rc, ziegel); else quad(R, a, b, c, d, m, rc, ziegel); if (detail) { Z.schnee(a, d, [sl[0] * s, sl[2] * s], sn, 0.16, 0.3 + s * 0.1, 9); Z.schnee(a, b, [fn[0], fn[2]], 0, 0.14, 0.6 + s * 0.1, 9); } }
      } else { // Schleppgaube
        const s = clamp(E.g - h / tief, 0.03, E.g * 0.6), vb = vn - h / (E.g - s), yf = yv + h, L0 = pt(q.u0, vn, yv), R0 = pt(q.u1, vn, yv), L1 = pt(q.u0, vn, yf), R1 = pt(q.u1, vn, yf), yb = yf + s * (vn - vb), s2 = Math.hypot(s, 1);
        quad(B, R0, L0, L1, R1, fn, gc, gm); tri(B, L0, pt(q.u0, vb, yb), L1, [-sl[0], 0, -sl[2]], gc, gm); tri(B, R0, R1, pt(q.u1, vb, yb), sl, gc, gm);
        const a = pt(q.u0 - 0.15, vn + 0.25, yf - 0.25 * s + 0.05), b = pt(q.u1 + 0.15, vn + 0.25, yf - 0.25 * s + 0.05), c = pt(q.u1 + 0.15, vb, yb + 0.05), d = pt(q.u0 - 0.15, vb, yb + 0.05); quad(R, b, a, d, c, [E.dx * s / s2, 1 / s2, E.dz * s / s2], rc, ziegel); if (detail) Z.schnee(a, b, [E.dx, E.dz], s, 0.17, hash01(hh % 9973, Math.round(q.u0 * 10) + 500, 6));
      }
      const hw = q.t === 0 ? Math.max(h * 0.35, h - w * 0.42) + 0.25 : h, wy = Math.min(1.1, hw - 0.35), nf = Math.max(1, Math.round(w / 1.7)), y1 = yv + Math.max(0.15, hw - wy - 0.2);
      if (wy > 0.35) for (let i = 0; i < nf; i++) { const c = q.u0 + (i + 0.5) * w / nf, f = Math.min(0.5, w / nf / 2 - 0.15); if (f > 0.15 && !detail) W.win(pt(c + f, vn + 0.05, y1), pt(c - f, vn + 0.05, y1), pt(c - f, vn + 0.05, y1 + wy), pt(c + f, vn + 0.05, y1 + wy), fn, fc, f * 2, wy, fenArt(f > 0.35 ? 2 : 1, 1), hash01(i, hh % 9973, Math.round(q.u0 * 10) + 500)); }
    }
  });
  // ---- Haustür, Balkon
  if (tuer) { const { L, nn, g0 } = tuer, P = (t, y, v) => tuer.P(t, y + g0, v), c = L / 2, cl = [0x5b4030, 0x8f979c, 0x34506b, 0x6a2f24, 0xe4e4e0][(hh >>> 25) % 5]; quad(B, P(c - 0.55, 0, 0.08), P(c + 0.55, 0, 0.08), P(c + 0.55, 2.15, 0.08), P(c - 0.55, 2.15, 0.08), nn, cl, MT.BOARD);
    if (detail) { qN(B, P(c - 1, 2.45, 1.1), P(c + 1, 2.45, 1.1), P(c + 1, 2.55, 0), P(c - 1, 2.55, 0), [0, 1, 0], 0x6b5a4a, MT.PLAIN); Z.schnee(P(c - 1, 2.45, 1.1), P(c + 1, 2.45, 1.1), [nn[0], nn[2]], 0.09, 0.17, 0.4, 9); qN(B, P(c - 1, 2.35, 1.1), P(c + 1, 2.35, 1.1), P(c + 1, 2.45, 1.1), P(c - 1, 2.45, 1.1), nn, 0x6b5a4a, MT.PLAIN); } }
  if (balkon) {
    const { P, nn, y, tx, tz, a, b } = balkon, u = y - 0.95, c = [PAL.wood, 0xe6e2d8, PAL.woodD, 0x8a5a36][(hh >>> 27) & 3], t = 1.3, rl = [MT.BOARD, MT.ZIER, MT.ZIER3, MT.ZIER2][(hh >>> 16) & 3];
    // Handlauf, Stützen, Schnee auf Handlauf und Boden
    { const h = u + 0.95, hc = c === 0xe6e2d8 ? c : PAL.woodD, q = (o0, o1, h0, h1, G, cl, mt) => { qN(G, P(a - 0.04, h0, o1), P(b + 0.04, h0, o1), P(b + 0.04, h1, o1), P(a - 0.04, h1, o1), nn, cl, mt); qN(G, P(a - 0.04, h1, o1), P(b + 0.04, h1, o1), P(b + 0.04, h1, o0), P(a - 0.04, h1, o0), [0, 1, 0], cl, mt); }; q(t - 0.1, t + 0.05, h, h + 0.07, B, hc, 0); q(t - 0.08, t + 0.03, h + 0.07, h + 0.18, R, PAL.snow, MT.SCHNEE); qN(R, P(a, u + 0.1, t - 0.08), P(b, u + 0.1, t - 0.08), P(b, u + 0.02, 0.5), P(a, u + 0.02, 0.5), [0, 1, 0], PAL.snow, MT.SCHNEE);
      if ((hh >>> 26) & 1) for (const x of [a + 0.08, b - 0.08]) { qN(B, P(x - 0.07, -0.6, t - 0.02), P(x + 0.07, -0.6, t - 0.02), P(x + 0.07, u, t - 0.02), P(x - 0.07, u, t - 0.02), nn, hc, 0); for (const s of [-1, 1]) qN(B, P(x + s * 0.07, -0.6, t - 0.02), P(x + s * 0.07, -0.6, t - 0.16), P(x + s * 0.07, u, t - 0.16), P(x + s * 0.07, u, t - 0.02), [-tx * s, 0, -tz * s], hc, 0); } }
    qN(B, P(a, u, t), P(b, u, t), P(b, u, 0), P(a, u, 0), [0, 1, 0], 0xb9b4aa, MT.PLAIN); qN(B, P(a, u - 0.16, t), P(b, u - 0.16, t), P(b, u + 0.95, t), P(a, u + 0.95, t), nn, c, rl); qN(B, P(b, u + 0.95, t - 0.06), P(a, u + 0.95, t - 0.06), P(a, u, t - 0.06), P(b, u, t - 0.06), [-nn[0], 0, -nn[2]], c, MT.BOARD);
    qN(B, P(a, u - 0.16, 0), P(a, u - 0.16, t), P(a, u + 0.95, t), P(a, u + 0.95, 0), [tx, 0, tz], c, rl); qN(B, P(b, u - 0.16, t), P(b, u - 0.16, 0), P(b, u + 0.95, 0), P(b, u + 0.95, t), [-tx, 0, -tz], c, rl);
    qN(B, P(b, u - 0.16, t), P(a, u - 0.16, t), P(a, u - 0.16, 0), P(b, u - 0.16, 0), [0, -1, 0], 0xb9b4aa, MT.PLAIN);
  }
}
