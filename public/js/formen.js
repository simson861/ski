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
      // Türmchen, die es nicht gibt: Kleine Teile (unter 25 m²) mit Dächern über 65° sind Messfehler, sie bekommen 45°
      const fl = T.F.reduce((s, F) => s + formFl(F.Q), 0);
      const st = fl < 25 ? T.F.map((F) => formEbene(F.Q).g) : [0]; if (Math.min(...st) > 2.1) { const u = Math.min(...V.map((q) => q[1])), g = Math.max(...st); for (const q of V) q[1] = u + (q[1] - u) / g; T.Z = []; T.eng = true; }
    }
    // Kleiner First dicht an der Wand eines höheren Teils: Dort läuft in Wirklichkeit das Dach bis zur Wand durch (Pultdach)
    for (const T of h.T) if (T.eng && T.F.length === 2) for (const [A, B] of [T.F, [T.F[1], T.F[0]]]) {
      const u = Math.min(...A.Q.map((q) => q[1])), tief = (F, k) => F.Q.some((q, i) => F.e[i] === k && q[1] - u < 0.4 && F.Q[(i + 1) % F.Q.length][1] - u < 0.4); if (!tief(A, 1) || !tief(B, 3) || tief(B, 1)) continue;
      const innen = B.Q.filter((q) => q[1] - u < 0.4), first = B.Q.filter((q) => A.Q.includes(q)), E = formEbene(A.Q), o = (q) => Math.max(-99, ...h.T.flatMap((T2) => (T2 === T ? [] : T2.F.filter((F) => [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([x, z]) => formIn(F.Q, q[0] + x, q[2] + z))).map((F) => formEbene(F.Q).y(q[0], q[2])))));
      const w = Math.min(...innen.map(o)); if (innen.length < 2 || first.length < 2 || w < u + 0.4) continue;
      const hoch = Math.min(w, ...innen.map((q) => E.y(q[0], q[2]))), a0 = A.Q.filter((q) => !first.includes(q)), v = (Q) => Q.reduce((s, q) => s + q[0] * E.dx + q[2] * E.dz, 0) / Q.length, va = v(a0), vi = v(innen), t = clamp((va - v(first)) / (va - vi), 0, 1);
      for (const q of innen) q[1] = hoch; for (const q of first) q[1] = u + (hoch - u) * t; break;
    }
    // Schmale Dachstreifen neben einem großen Teil mit gleicher Richtung, aber etwas versetzter Höhe: in dessen Ebene legen
    if (h.T.length > 1) for (const T of h.T) {
      if (T.F.length !== 1 || formFl(T.F[0].Q) > 12) continue; const E = formEbene(T.F[0].Q); if (E.g < 0.3) continue;
      for (const T2 of h.T) for (const F2 of T2 === T ? [] : T2.F) {
        const E2 = formEbene(F2.Q); if (formFl(F2.Q) < 20 || E2.g < 0.3 || E.dx * E2.dx + E.dz * E2.dz < 0.97) continue;
        const Q = T.F[0].Q, mx = Q.reduce((s, q) => s + q[0], 0) / Q.length, mz = Q.reduce((s, q) => s + q[2], 0) / Q.length, nah = [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([x, z]) => formIn(F2.Q, mx + x, mz + z));
        if (nah && Q.every((q) => Math.abs(E2.y(q[0], q[2]) - q[1]) < 1.6)) {
          const hi = Math.max(...F2.Q.map((q) => q[1])); T.F[0].st = true;
          for (const q of Q) { q[1] = E2.y(q[0], q[2]); if (q[1] > hi) { const d = (q[1] - hi) / E2.g; q[0] += E2.dx * d; q[2] += E2.dz * d; q[1] = hi; } } // nicht über den First hinaus
          break;
        }
      }
    }
  }
  return M.fo;
}
// Grundfläche einer Dachfläche in m²
const formFl = (Q) => Math.abs(Q.reduce((s, q, i) => { const r = Q[(i + 1) % Q.length]; return s + q[0] * r[2] - r[0] * q[2]; }, 0)) / 2;
// Ebene einer Dachfläche: Höhe y(x, z), Neigung g, Richtung talwärts (dx, dz)
function formEbene(Q) {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; nx += (p[2] - q[2]) * (p[1] + q[1]); ny += (p[1] - q[1]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[2] + q[2]); }
  const a = -nx / nz, b = -ny / nz, g = Math.hypot(a, b), [x0, y0, z0] = Q[0];
  return { y: (x, z) => y0 + a * (x - x0) + b * (z - z0), g, dx: g > 0.02 ? -a / g : 1, dz: g > 0.02 ? -b / g : 0, x0, z0 };
}
// Dachfarbe des Luftbilds (besonnt, blass) → Farbe des Materials: dunkler und kräftiger, dass sie im Spiel in der Sonne wieder so aussieht
function formDach(c) {
  const f = (q) => Math.pow(q / 255, 2.2), r = f(c >> 16), g = f((c >> 8) & 255), b = f(c & 255), l = r * 0.3 + g * 0.59 + b * 0.11, k = 0.62 / (1 + 0.55 * l), z = smoothstep(1.45, 2.3, r / Math.max(b, 0.004)), s = r > b * 1.12 ? 0.82 + 0.3 * z : 1.1; // verwitterte graubraune Dächer nicht röter machen
  const h = (q) => Math.round(255 * Math.pow(clamp((l + (q - l) * s) * k, 0.004, 1), 1 / 2.2));
  return (h(r) << 16) | (h(r > b * 1.12 ? g * (1 - 0.08 * z) : g) << 8) | h(b);
}
// Putzfarben, wo kein Foto die Wand zeigt: ein gutes Drittel weiß bis creme, dazu Sand, Gelb, Apricot, Grau, Salbei und Blaugrau
const FORM_WAND = [0xf1eee6, 0xede7da, 0xf0ebe0, 0xe6d9bd, 0xe9dcb0, 0xe8cf94, 0xd9d4c8, 0xe3c7a6, 0xdcb98a, 0xc9c6bd, 0xe2bfa6, 0xc6cfd3, 0xcdd3bf, 0xd8a98c, 0xb9b3a7, 0xeee9df];
// Weiß ist nicht gleich Weiß: Alter, Farbton und Sonne geben jedem Haus einen eigenen Stich (Faktoren für Rot, Grün, Blau)
const PUTZ_TON = [[0.97, 0.965, 0.95], [0.96, 0.92, 0.83], [0.9, 0.9, 0.89], [0.97, 0.9, 0.77], [0.86, 0.85, 0.81], [0.93, 0.94, 0.95], [0.95, 0.87, 0.79], [0.9, 0.92, 0.85]];
function putzTon(c, h) {
  const r = c >> 16, g = (c >> 8) & 255, b = c & 255, hell = Math.min(r, g, b) / 255, T = PUTZ_TON[(h >>> 8) & 7], k = smoothstep(0.6, 0.85, hell); // nur blasse Farben, kräftige bleiben
  const f = (v, i) => Math.round(v * (1 + (T[i] - 1) * k) * (0.98 + ((h >>> 13) & 3) * 0.006)); return (f(r, 0) << 16) | (f(g, 1) << 8) | f(b, 2);
}

// Hallen: Farben der Paneele, dazu Akzente für Dachkante und Tore
const WERK_WAND = [0xd9dcdd, 0xc3c9cc, 0xe6e4dc, 0xa9b4bb, 0xcfd3c8, 0xb9b6ae], WERK_AKZENT = [0x5c666e, 0x34506b, 0x8f979c, 0x7a3530, 0x3f5a4a, 0xd0d3d4];
// Kasten vor einer Wand: t0…t1 entlang, y0…y1 hoch, o0…o1 davor (ohne Rückseite)
function formKasten(q, B, P, nn, t0, t1, y0, y1, o0, o1, c, m) {
  const tx = -nn[2], tz = nn[0];
  q(B, P(t0, y0, o1), P(t1, y0, o1), P(t1, y1, o1), P(t0, y1, o1), nn, c, m); q(B, P(t0, y1, o1), P(t1, y1, o1), P(t1, y1, o0), P(t0, y1, o0), [0, 1, 0], c, m); q(B, P(t1, y0, o1), P(t0, y0, o1), P(t0, y0, o0), P(t1, y0, o0), [0, -1, 0], c, m);
  q(B, P(t0, y0, o0), P(t0, y0, o1), P(t0, y1, o1), P(t0, y1, o0), [tx, 0, tz], c, m); q(B, P(t1, y0, o1), P(t1, y0, o0), P(t1, y1, o0), P(t1, y1, o1), [-tx, 0, -tz], c, m);
}
// Rahmen einer Tür oder eines Tors mit Tiefe: I und A = innerer und äußerer Umriss gleicher Länge, [längs, Höhe] von unten links über den
// Sturz nach unten rechts; steht von der Wand (o0) bis o1 vor, innen geht die Laibung zurück bis zum Blatt (oi)
function formRahmen(q, B, P, nn, I, A, o0, oi, o1, c, m = 0) {
  const rx = [nn[2], 0, -nn[0]], n = (a, b, v) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = (b[1] - a[1]) / l * v, y = (a[0] - b[0]) / l * v; return [rx[0] * t, y, rx[2] * t]; }, K = (p, o) => P(p[0], p[1], o);
  for (let i = 0; i + 1 < I.length; i++) {
    const a = I[i], b = I[i + 1], e = A[i], f = A[i + 1];
    q(B, K(e, o1), K(a, o1), K(b, o1), K(f, o1), nn, c, m);
    if (oi < o1) q(B, K(a, o1), K(a, oi), K(b, oi), K(b, o1), n(a, b, 1), c, m);
    if (o0 < o1) q(B, K(f, o1), K(f, o0), K(e, o0), K(e, o1), n(e, f, -1), c, m);
  }
}
const formEck = (c, hw, y0, y1, d = 0) => [[c - hw - d, y0], [c - hw - d, y1 + d], [c + hw + d, y1 + d], [c + hw + d, y0]]; // Umriss einer eckigen Tür, um d erweitert
// Unter dem Dachüberstand (Nahstufe): Sparrenköpfe und Fallrohr an der Traufe, Pfettenköpfe am Giebel. h0/h1 = Wandhöhe links/rechts,
// g = Dachneigung, s = 1 Traufe, 0 Giebel
function formDachholz({ rohr, q, B, P, nn, L, h0, h1, g, s, c, ri, hh, gb, frei }) {
  const tx = -nn[2], tz = nn[0], hy = (t) => h0 + (h1 - h0) * t / L, balken = (t, w, y, dy, h, o1) => { // Balken quer zur Wand, dy = Gefälle bis zur Spitze
    if (!frei(t, y)) return; const u = t - w, v = t + w;
    q(B, P(u, y - h, 0), P(v, y - h, 0), P(v, y - h - dy, o1), P(u, y - h - dy, o1), [0, -1, 0], c, MT.PLAIN); q(B, P(u, y - h - dy, o1), P(v, y - h - dy, o1), P(v, y - dy, o1), P(u, y - dy, o1), nn, c, MT.PLAIN);
    q(B, P(u, y - h, 0), P(u, y - h - dy, o1), P(u, y - dy, o1), P(u, y, 0), [tx, 0, tz], c, MT.PLAIN); q(B, P(v, y - h - dy, o1), P(v, y - h, 0), P(v, y, 0), P(v, y - dy, o1), [-tx, 0, -tz], c, MT.PLAIN);
  };
  if (s > 0.7 && Math.abs(h1 - h0) < 0.3 && g > 0.1 && g < 1.6) {
    const n = Math.max(2, Math.round((L - 0.4) / 0.95)); for (let i = 0; i <= n; i++) { const t = 0.2 + (L - 0.4) * i / n; balken(t, 0.045, hy(t) - 0.09, g * 0.42, 0.14, 0.42); }
    const t = hh & 1 ? 0.2 : L - 0.2, y = hy(t); if (rohr && frei(t, y)) { formKasten(q, B, P, nn, t - 0.045, t + 0.045, gb(t) - 0.2, y - 0.45, 0.02, 0.12, ri, MT.PLAIN); balkenRohr(t, y); }
  } else if (Math.abs(s) < 0.4 && Math.abs(h1 - h0) > 0.8) for (const f of [0.06, 0.5, 0.95]) { const t = L * (h1 > h0 ? f : 1 - f); balken(t, 0.07, hy(t) - 0.06, 0, 0.2, 0.44); }
  function balkenRohr(t, y) { // schräges Stück von der Rinne zur Wand
    const o1 = 0.5, yo = y - g * 0.45 - 0.12, yu = y - 0.5, w = 0.045;
    q(B, P(t - w, yu - 0.09, 0.05), P(t + w, yu - 0.09, 0.05), P(t + w, yo - 0.09, o1), P(t - w, yo - 0.09, o1), [0, -1, 0], ri, MT.PLAIN);
    for (const v of [-1, 1]) q(B, P(t + v * w, yu - 0.09, 0.05), P(t + v * w, yo - 0.09, o1), P(t + v * w, yo, o1), P(t + v * w, yu, 0.05), [-v * tx, 0, -v * tz], ri, MT.PLAIN);
  }
}
// Wand einer Halle: Rolltore, Glaseingang mit Vordach und Fensterbänder in Feldern von etwa 6 m. Angenommen, kein Foto zeigt sie
function formHalle(H) {
  const { B, W, q, P, nn, L, mn, gb, vorn, wk, hh, ak, fc, detail } = H, n = Math.max(1, Math.floor((L - 0.8) / 6)), b = (L - 0.8) / n, z = (k) => hash01(wk % 9973, k, hh % 9973), art = vorn ? z(1) * 0.8 : z(1), g = gb;
  if (L < 3 || mn - g < 2.6) return;
  const band = (a, e, y, h) => { if (detail) return; const s = Math.max(1, Math.round((e - a) / 4.5)); for (let i = 0; i < s; i++) { const t = a + (e - a) * i / s, u = a + (e - a) * (i + 1) / s; W.win(P(t, y, 0.06), P(u, y, 0.06), P(u, y + h, 0.06), P(t, y + h, 0.06), nn, fc, u - t, h, fenArt(clamp(Math.round((u - t) / 1.3), 1, 6), 1), hash01(wk % 9973, i + Math.round(y * 9), 5)); } };
  const hoch = mn - g, et = hoch > 6 ? 3.3 : 99, tore = vorn ? 3 : 1; let nt = 0;
  for (let i = 0; i < n; i++) {
    const a = 0.4 + i * b, c = a + b / 2, ein = vorn && i === (n >> 1), tor = !ein && b > 3.6 && hoch > 3.4 && nt < tore && z(20 + i) < (vorn ? 0.5 : 0.16); let frei = g;
    if (ein) { // Eingang: verglaste Tür mit Seitenteilen, Vordach
      const w = Math.min(1.7, b / 2 - 0.3), h = Math.min(2.7, hoch - 0.4); frei = g + h + 0.45;
      if (!detail) W.win(P(c - w, g, 0.07), P(c + w, g, 0.07), P(c + w, g + h, 0.07), P(c - w, g + h, 0.07), nn, 0x4d5358, w * 2, h, fenArt(4, 2), 0.9);
      else { formKasten(q, B, P, nn, c - w - 0.5, c + w + 0.5, g + h + 0.12, g + h + 0.32, 0, 1.7, ak, MT.PLAIN); H.schnee(P(c - w - 0.5, g + h + 0.32, 1.7), P(c + w + 0.5, g + h + 0.32, 1.7), [nn[0], nn[2]], 0, 0.17, 0.4, 9); formKasten(q, B, P, nn, c - w - 0.2, c + w + 0.2, g - 0.4, g + 0.07, 0, 1.6, 0xa9a59c, MT.CONCRETE); }
    } else if (tor) { // Rolltor mit Rahmen, Kasten und Rammschutz
      nt++; const w = Math.min(4, b - 0.9) / 2, h = Math.min(4.2, hoch - 0.7); frei = g + h + 0.4;
      if (!detail) q(B, P(c - w, g, 0.06), P(c + w, g, 0.06), P(c + w, g + h, 0.06), P(c - w, g + h, 0.06), nn, ak === 0x5c666e ? 0xb9c0c4 : ak, MT.LADEN);
      else {
        for (const s of [-1, 1]) { formKasten(q, B, P, nn, c + s * (w + 0.09) - 0.09, c + s * (w + 0.09) + 0.09, g - 0.3, g + h, 0, 0.16, 0x6b7074, MT.PLAIN); for (const [y, f] of [[0, 0xe3b21c], [0.35, 0x26282a], [0.7, 0xe3b21c]]) formKasten(q, B, P, nn, c + s * (w + 0.4) - 0.08, c + s * (w + 0.4) + 0.08, g + y - (y ? 0 : 0.3), g + y + 0.35, 0.5, 0.66, f, MT.PLAIN); }
        formKasten(q, B, P, nn, c - w - 0.18, c + w + 0.18, g + h, g + h + 0.3, 0, 0.3, 0x6b7074, MT.PLAIN);
        W.win(P(c - w * 0.8, g + 1.5, 0.09), P(c + w * 0.8, g + 1.5, 0.09), P(c + w * 0.8, g + 1.95, 0.09), P(c - w * 0.8, g + 1.95, 0.09), nn, 0x6b7074, w * 1.6, 0.45, fenArt(4, 1), 0.3);
      }
    }
    if (art < 0.5) { for (let y = g + 1.05; y + 1.9 < mn; y += et) if (y > frei) band(a + 0.12, a + b - 0.12, y, 1.45); } // Büro oder Werkstatt: Bänder je Geschoss
    else if (art < 0.94) { const y = mn - 1.75; if (y > Math.max(frei, g + 1.2)) band(a + 0.05, a + b - 0.05, y, 1.1); } // Halle: hohes Lichtband unter der Traufe
  }
}
// Aufbauten auf dem Dach großer Häuser: Lichtkuppeln, Lüfter und Klimageräte auf dem Flachdach, Lichtplatten im Blechdach
function formAufbau(D) {
  const { B, q, X, Y, S, F, fi, T, ti, E, flach, werk, dran, hh, detail } = D, Q = F.Q; let l = 0, ux = 1, uz = 0;
  for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], m = Math.hypot(b[0] - a[0], b[2] - a[2]); if (m > l) { l = m; ux = (b[0] - a[0]) / m; uz = (b[2] - a[2]) / m; } }
  if (!flach) { ux = -E.dz; uz = E.dx; } const vx = -uz, vz = ux, us = Q.map((p) => p[0] * ux + p[2] * uz), vs = Q.map((p) => p[0] * vx + p[2] * vz), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const innen = (x, z) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][2] > z) !== (Q[j][2] > z) && x < (Q[j][0] - Q[i][0]) * (z - Q[i][2]) / (Q[j][2] - Q[i][2]) + Q[i][0]) r = !r; return r; };
  const nu = Math.floor((u1 - u0 - 2) / 6.5), nv = Math.max(1, Math.floor((v1 - v0 - 2) / 6.5)); if (nu < 1 || v1 - v0 < 4.5) return; const lang = (hh >>> 4) & 1; let n = 0;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u = u0 + (u1 - u0) * (i + 0.5) / nu, v = v0 + (v1 - v0) * (j + 0.5) / nv, z = hash01(i * 17 + fi * 5, j + ti * 40, hh % 9973); if (n > 40) return;
    let a = 0.7, b = lang ? 1.7 : 0.7, h = 0.38, c = 0xe2e8ea, m = MT.PLAIN, art = 0;
    if (!flach) { if (!werk || z > 0.6) continue; a = 0.55; b = Math.min(2, (v1 - v0) / nv * 0.35); } else if (z > 0.92) { a = 1.3; b = 0.9; h = 1.35; c = 0xc4c9cb; m = MT.LADEN; art = 1; } else if (z > 0.82) { a = b = 0.3; h = 0.95; c = 0xb4babd; art = 1; } else if (!werk || z > 0.66) continue;
    const pk = (s, t) => [u * ux + v * vx + s * ux + t * vx, u * uz + v * vz + s * uz + t * vz]; let ok = true;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const p = pk(s * (a + 0.8), t * (b + 0.8)); if (!innen(p[0], p[1]) || dran(ti, p[0], E.y(p[0], p[1]), p[1])) ok = false; }
    for (const w of T.Z) if (ok && w.f === fi) { const p = pk(0, 0), wu = (p[0] - E.x0) * -E.dz + (p[1] - E.z0) * E.dx, wv = (p[0] - E.x0) * E.dx + (p[1] - E.z0) * E.dz, r = Math.max(a, b) + 0.4; if (wu > w.u0 - r && wu < w.u1 + r && wv > w.v0 - r && wv < w.v1 + r) ok = false; }
    if (!ok) continue; n++; const K = (s, t, y) => { const p = pk(s * a, t * b); return [X + p[0], Y + E.y(p[0], p[1]) + 0.04 + y, S + p[1]]; }, N = Math.hypot(E.g, 1);
    if (!flach) { if (!detail) q(B, K(-1, 1, 0.05), K(1, 1, 0.05), K(1, -1, 0.05), K(-1, -1, 0.05), [E.dx * E.g / N, 1 / N, E.dz * E.g / N], c, m); continue; }
    if (!detail) q(B, K(-1, 1, h), K(1, 1, h), K(1, -1, h), K(-1, -1, h), [0, 1, 0], c, MT.PLAIN);
    if (detail !== !!art) for (const [s, t, e, f, nx, nz] of [[-1, 1, 1, 1, vx, vz], [1, 1, 1, -1, ux, uz], [1, -1, -1, -1, -vx, -vz], [-1, -1, -1, 1, -ux, -uz]]) q(B, K(s, t, -0.05), K(e, f, -0.05), K(e, f, h), K(s, t, h), [nx, 0, nz], art ? c : 0x9a9fa1, m); // Geräte ganz in der Fernstufe, der Kranz der Kuppeln nur nah
  }
}

// Zeichnet ein Haus. Z: { B, R, W, tri, quad, wand(an) } aus makeTownBlocks, y0 = Boden, ST = Stil des Orts, kern = Altstadt.
// detail: nur die Zusätze der Nahstufe (Fenster, Läden, Kamine, Stirnbretter, Balkon), das einfache Haus bleibt dabei stehen
// Manche Kartenhäuser stecken ganz in der amtlichen Form eines Nachbarn (das Kataster fasst sie zusammen): Sie würden doppelt
// gezeichnet. Gilt nur für das Bild (o.dop), Hindernis bleiben sie
function formDoppelt(G) {
  const K = 40, R = new Map(), key = (x, z) => Math.floor(z / K) * 4096 + Math.floor(x / K);
  for (const o of G.decor) if (o.fo && !o.fh) { const k = key(o.x, o.z); let l = R.get(k); if (!l) R.set(k, (l = [])); l.push(o); }
  if (!R.size) return;
  const drin = (q, x, z) => q.fo.T.some((T) => T.F.some(({ Q }) => { let i = false; for (let k = 0, j = Q.length - 1; k < Q.length; j = k++) if ((Q[k][2] > z) !== (Q[j][2] > z) && x < (Q[j][0] - Q[k][0]) * (z - Q[k][2]) / (Q[j][2] - Q[k][2]) + Q[k][0]) i = !i; return i; }));
  for (const o of G.decor) {
    if (o.kind !== 'haus' || o.fo || o.fh) continue; o.dop = false;
    const c = Math.cos(o.rot), s = Math.sin(o.rot);
    for (let i = -1; i <= 1 && !o.dop; i++) for (let j = -1; j <= 1 && !o.dop; j++) for (const q of R.get(key(o.x + i * K, o.z + j * K)) || []) {
      let n = 0; for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (drin(q, o.x + a * o.w * c - b * o.d * s - q.x, o.z + a * o.w * s + b * o.d * c - q.z)) n++;
      if (n >= 4) { o.dop = true; break; }
    }
  }
}
// Gebäudeteile, die am Hang ganz im Boden stecken würden (das Gelände steigt unter langen Gebäuden stärker als deren Dächer): etwas
// anheben. Häuser, die nur an der Bergseite tief sitzen, bleiben: Das ist auf den Fotos wirklich so. Dazu Dächer für Häuser, von denen
// das amtliche Modell nur einen Klotz von 9 m Höhe kennt (formKlotz). Nur für das Bild
const formKlotz = (f) => f.T.length === 1 && f.T[0].F.length === 1 && Math.abs(f.T[0].F[0].Q[0][1] - 9) < 0.06 && formEbene(f.T[0].F[0].Q).g < 0.02;
function formHang(G, yAt) {
  for (const o of G.decor) {
    if (!o.fo || o.fh) continue; let f = o.foH || (o.foH = o.fo); const y = yAt(o); let n = 0;
    if (formKlotz(f) && formFl(f.T[0].F[0].Q) < 420) { // angenommen: First längs, ein bis zwei Geschosse
      const h = o.h & 1023, quer = o.d > o.w, t = quer ? o.w : o.d, e = 3.6 + (h % 5) * 0.55, a = (o.rot || 0) + (quer ? Math.PI / 2 : 0); f = formDachAuf(f, [Math.cos(a), Math.sin(a)], e, e + t / 2 * (0.55 + (h % 7) * 0.05)); n = 1;
    }
    const T = f.T.map((T) => { const Q = T.F.flatMap((F) => F.Q), m = (g) => Q.reduce((s, q) => s + g(q), 0) / Q.length, d = m((q) => yAt.boden(o.x + q[0], o.z + q[2])) - y + 2.2 - m((q) => q[1]); if (d < 0.9 || d > 2.6) return T; n++; return { ...T, F: T.F.map((F) => ({ ...F, Q: F.Q.map((q) => [q[0], q[1] + d, q[2]]) })) }; });
    if (n || o.foHn) { o.fo = n ? { ...f, T } : f; o.fo0 = null; o.foHn = n; }
  }
}
// Dach auf dem Grundriss eines Teils: Firstrichtung r = [x, z], Traufe e0 (links von r) und e1, First f, Versatz des Firsts quer, walm = Neigung auch an den Enden
function formDachAuf(fo, r, e0, f, e1 = e0, vs = 0, walm = 0) {
  const P = fo.T[0].F[0].Q, q = [-r[1], r[0]], U = (p) => p[0] * r[0] + p[2] * r[1], V = (p) => p[0] * q[0] + p[2] * q[1], v = P.map(V), u = P.map(U), v0 = Math.min(...v), v1 = Math.max(...v), u0 = Math.min(...u), u1 = Math.max(...u), m = (v0 + v1) / 2 + vs, g0 = (f - e0) / (m - v0), g1 = (f - e1) / (v1 - m);
  const E = [(p) => f + (V(p) - m) * g0, (p) => f - (V(p) - m) * g1]; if (walm) { const g = Math.max(g0, g1); E.push((p) => e0 + (U(p) - u0) * g, (p) => e0 + (u1 - U(p)) * g); }
  const F = [];
  E.forEach((y, i) => { // die Fläche gilt, wo ihre Ebene die tiefste ist
    let Q = P.map((p) => ({ p: [p[0], 0, p[2]], e: 1 }));
    E.forEach((w, j) => {
      if (j === i || !Q.length) return; const R = [], d = (p) => w(p) - y(p);
      Q.forEach((a, k) => { const b = Q[(k + 1) % Q.length], da = d(a.p), db = d(b.p), sch = () => { const t = da / (da - db); return [a.p[0] + (b.p[0] - a.p[0]) * t, 0, a.p[2] + (b.p[2] - a.p[2]) * t]; }; if (da >= 0) { if (db >= 0) R.push(a); else { R.push(a, { p: sch(), e: 0 }); } } else if (db >= 0) R.push({ p: sch(), e: a.e }); });
      Q = R.filter((a, k) => { const b = R[(k + 1) % R.length]; return Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) > 0.05; });
    });
    if (Q.length > 2) F.push({ Q: Q.map((a) => [a.p[0], y(a.p), a.p[2]]), e: Q.map((a) => a.e) });
  });
  return { ...fo, T: [{ rc: fo.T[0].rc, F, Z: [] }] };
}
// Liegt der Punkt (Hausmaße) in der Dachfläche Q?
function formIn(Q, x, z) { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][2] > z) !== (Q[j][2] > z) && x < (Q[j][0] - Q[i][0]) * (z - Q[i][2]) / (Q[j][2] - Q[i][2]) + Q[i][0]) r = !r; return r; }
// Alle Dachflächen eines Hauses mit Ebene und umschließendem Rechteck: Die Wandsuche fragt sie zehntausendfach ab, meist liegt der Punkt daneben
function formFlaechen(fo) {
  const L = []; fo.T.forEach((T, ti) => T.F.forEach((F) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of F.Q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); } L.push({ ti, F, Q: F.Q, E: formEbene(F.Q), x0: x0 - 1e-6, x1: x1 + 1e-6, z0: z0 - 1e-6, z1: z1 + 1e-6 }); })); return L;
}
const formDrin = (f, x, z) => x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && formIn(f.Q, x, z);
// Dachhöhe (Welt) des höchsten Nachbarhauses über einem Punkt, −Infinity ohne Nachbar: Gemeinsame Wände fehlen in den amtlichen Formen,
// und wo der Nachbar niedriger ist oder nicht gezeichnet wird, klaffte sonst eine Lücke
function formNachbarn(G, yAt) {
  const K = 16, R = new Map(), key = (a, b) => b * 4096 + a;
  for (const o of G.decor) if (o.fo && !o.fh && !o.dop) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const T of o.fo.T) for (const F of T.F) for (const q of F.Q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); }
    const e = { o, y: yAt(o), f: formFlaechen(o.fo) }; for (let b = Math.floor((o.z + z0) / K); b <= Math.floor((o.z + z1) / K); b++) for (let a = Math.floor((o.x + x0) / K); a <= Math.floor((o.x + x1) / K); a++) { const k = key(a, b), l = R.get(k); if (l) l.push(e); else R.set(k, [e]); }
  }
  return (me, x, z) => {
    let y = -Infinity; const l = R.get(key(Math.floor(x / K), Math.floor(z / K))); if (!l) return y;
    for (const e of l) { const o = e.o; if (o === me || o.gone) continue; const u = x - o.x, v = z - o.z; for (const f of e.f) if (formDrin(f, u, v)) y = Math.max(y, e.y + f.E.y(u, v)); }
    return y;
  };
}
// Steht der Giebel einer Gaube bündig in der Hauswand (Zwerchgiebel)? Dann ist die Traufe davor unterbrochen
function formBuendig(F, E, q) { return q.t < 2 && q.v1 > Math.max(...F.Q.map((p) => (p[0] - E.x0) * E.dx + (p[2] - E.z0) * E.dz)) - 0.2; }
function formLuecken(T, fi, F, E, i) { // Lücken in der Dachkante i als Anteile [von, bis] ab ihrer ersten Ecke
  if (F.e[i] !== 1 || E.g < 0.2 || !T.Z.length) return [];
  const a = F.Q[i], b = F.Q[(i + 1) % F.Q.length], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; if (((b[2] - a[2]) * E.dx - (b[0] - a[0]) * E.dz) / L < 0.9) return [];
  const u = (p) => (p[2] - E.z0) * E.dx - (p[0] - E.x0) * E.dz, v = (p) => (p[0] - E.x0) * E.dx + (p[2] - E.z0) * E.dz, ua = u(a), d = u(b) - ua, r = [];
  for (const q of T.Z) { if (q.t > 1 || q.f !== fi || q.v1 < v(a) - 0.2) continue; const s = [(q.u0 - ua) / d, (q.u1 - ua) / d].sort((x, y) => x - y), s0 = Math.max(0.01, s[0]), s1 = Math.min(0.99, s[1]); if (s1 - s0 > 0.03) r.push([s0, s1]); }
  return r.sort((x, y) => x[0] - y[0]).filter((q, k, l) => !k || q[0] > l[k - 1][1] + 0.01);
}
// Gliederung leerer Wandflächen (nur Nahstufe, angenommen): schmales Putzband in Deckenhöhe, Entlüftung, Kabelkanal mit Dose,
// Wandleuchte, Wasserhahn, Satellitenschüssel, Rankgitter. frei(t0, t1, y0, y1) sagt, ob dort keine Öffnung und kein Anbau sitzt;
// gewohnt: an der Wand sitzen noch die üblichen Fensterreihen (Höhen wie in formHaus), dort bleibt es beim Putzband
function formBeiwerk({ q, B, foto, P, nn, L, h0, h1, gb, hh, wk, wc, frei, gewohnt }) {
  const z = (k) => hash01(wk % 9973, k, hh % 9973), mn = Math.min(h0, h1), hy = (t) => h0 + (h1 - h0) * t / L; if (L < 2.5 || mn - gb < 2.3) return;
  const ton = (f) => { const c = (s) => Math.round(Math.min(255, ((wc >> s) & 255) * f)); return c(16) << 16 | c(8) << 8 | c(0); }, k = (t0, t1, y0, y1, o, c, m = MT.PLAIN) => formKasten(q, B, P, nn, t0, t1, y0, y1, 0.05, o, c, m);
  // Putzband in Deckenhöhe: an jedem dritten Haus, in Stücken zwischen den Öffnungen
  if (!foto && (hh >>> 13) % 3 === 0) for (let y = 2.72; y + 0.5 < mn; y += 2.75) if (y > gb + 1.6) { let s = -1; const m = Math.ceil(L / 0.5); for (let i = 0; i <= m; i++) { const ok = i < m && frei(L * i / m, L * (i + 1) / m, y - 0.05, y + 0.2); if (ok && s < 0) s = i; if (!ok && s >= 0) { if (i - s > 2) k(L * s / m, L * i / m, y, y + 0.14, 0.125, ton((hh >>> 16) & 1 ? 1.06 : 0.84), MT.PLASTER); s = -1; } } }
  if (gewohnt) return;
  const platz = (w, y0, y1, n) => { for (let i = 0; i < 4; i++) { const t = 0.5 + w / 2 + (L - 1 - w) * z(n + i * 17); if (t + w / 2 < L - 0.3 && hy(t - w / 2) > y1 + 0.3 && hy(t + w / 2) > y1 + 0.3 && frei(t - w / 2 - 0.25, t + w / 2 + 0.25, y0 - 0.1, y1 + 0.1)) return t; } return -1; };
  let t;
  if (z(1) < 0.5 && (t = platz(0.16, gb + 2.15, gb + 2.3, 2)) > 0) { k(t - 0.08, t + 0.08, gb + 2.15, gb + 2.3, 0.12, 0xd9d8d2); for (let i = 0; i < 3; i++) k(t - 0.065, t + 0.065, gb + 2.17 + i * 0.045, gb + 2.185 + i * 0.045, 0.128, 0x6a6c6c); } // Lüftungsgitter
  if (z(3) < 0.35 && (t = platz(0.16, gb + 0.5, gb + 0.9, 4)) > 0) { k(t - 0.08, t + 0.08, gb + 0.6, gb + 0.76, 0.13, 0xe6e6e2); k(t + 0.2, t + 0.24, gb + 0.55, gb + 0.6, 0.22, 0xa8935a); } // Außensteckdose, daneben der Wasserhahn
  if (z(5) < 0.4 && (t = platz(0.2, gb + 2, gb + 2.35, 6)) > 0) { k(t - 0.07, t + 0.07, gb + 2.02, gb + 2.3, 0.2, 0x33373a); k(t - 0.055, t + 0.055, gb + 2.05, gb + 2.22, 0.21, 0xe9e2c8); } // Wandleuchte
  if (!foto && L > 4 && z(7) < 0.22 && (t = platz(1.5, gb, gb + 2.3, 8)) > 0) { // Rankgitter mit Kletterpflanze
    const c = (hh >>> 9) & 1 ? 0x6b5a45 : 0x8a8f92, b = 0.65; for (let i = 0; i < 4; i++) k(t - b + i * b * 2 / 3 - 0.015, t - b + i * b * 2 / 3 + 0.015, gb + 0.1, gb + 2.2, 0.14, c); for (let i = 0; i < 5; i++) k(t - b, t + b, gb + 0.35 + i * 0.42, gb + 0.38 + i * 0.42, 0.15, c);
    const lc = [0x5b7a3a, 0x4c6b34, 0x7a8a44][(hh >>> 5) % 3]; for (let i = 0; i < 9; i++) { const u = t - b + 0.2 + (2 * b - 0.4) * z(20 + i), v = gb + 0.15 + 1.9 * z(40 + i) * (0.6 + 0.4 * (i % 2)), r = 0.16 + 0.16 * z(60 + i); k(u - r, u + r, v, v + r * 1.7, 0.2 + 0.08 * z(80 + i), lc, MT.LAUB); }
  }
  if (!foto && mn - gb > 4.6 && z(9) < 0.14 && (t = platz(0.9, mn - 1.4, mn - 0.5, 10)) > 0) { // Satellitenschüssel
    k(t - 0.03, t + 0.03, mn - 1.05, mn - 0.95, 0.4, 0x8a8f92); const y = mn - 0.98, r = 0.36, M = P(t, y, 0.42), n = 10; for (let i = 0; i < n; i += 2) { const p = (j) => P(t + Math.cos(j / n * 6.2832) * r, y + Math.sin(j / n * 6.2832) * r, 0.52); q(B, M, p(i), p(i + 1), p(i + 2), nn, 0xd5d6d4, MT.PLAIN); }
  }
  if (mn - gb > 4.2 && L > 5 && z(11) < 0.3) { t = z(12) < 0.5 ? 0.42 : L - 0.42; if (frei(t - 0.1, t + 0.1, gb, mn)) { for (let y = gb + 0.3; y < hy(t) - 0.4; y += 1.3) k(t - 0.03, t + 0.03, y, y + 0.05, 0.14, 0x8a8f92); k(t - 0.008, t + 0.008, gb, hy(t) - 0.15, 0.135, 0x9a8f80); } } // Blitzableiter mit Haltern
}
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
  const sockel = [0x9a958b, 0xaaa294, 0x857f77, 0xb5a78f][(hh >>> 23) & 3], fasche = laeden || kern || FD ? 0 : [0, 0, 0xf6f4ee, 0xb9b2a5, 0xf6f4ee][(hh >>> 11) % 5];
  let tuer = null, balkon = null;
  // Holz am Dach (Stirnbrett, Sparren, Pfetten) und Rinnen: braun zu braunen Fenstern, sonst weiß oder grau wie auf den Fotos
  const braun = (c) => (c >> 16) > (c & 255) + 28 && (c >> 16) < 170, dunkel = FD && FD.dc && ((FD.dc >> 16) + ((FD.dc >> 8) & 255) + (FD.dc & 255)) / 3 < 118;
  const dr = FD && FD.dr, dh = dr || (braun(fc) ? [0x6b4a30, 0x7a5638, 0x5a3d2a][(hh >>> 21) % 3] : FD ? (dunkel && (hh >>> 21) % 3 === 0 ? 0x565b60 : 0xe9e5dc) : [0x7a5638, 0xe9e5dc][(hh >>> 21) & 1]), ri = dr ? dr : braun(dh) && (hh >>> 24) & 1 ? 0x6a4838 : 0x858c90;
  // Große Häuser: Halle (Gewerbe, Paneele und Tore), Wohnblock (ab drei Geschossen, Balkone) oder einfach groß
  const gr = o.w * o.d >= 330 && !kern, tief = Math.min(99, ...fo.T[haupt].F.flatMap((F) => F.Q.map((q) => q[1]))), block = gr && !FD && tief >= 8 && gross <= 800, werk = gr && !FD && !block && (gross > 420 || fo.T[haupt].F.every((F) => formEbene(F.Q).g < 0.12));
  const wm = werk ? [MT.PANEEL, MT.PANEEL, MT.PANEEL, MT.PLASTER][(hh >>> 7) & 3] : um, wf = werk && !fo.wc && wm !== MT.PLASTER ? WERK_WAND[(hh >>> 9) % WERK_WAND.length] : uc, ak = WERK_AKZENT[(hh >>> 20) % WERK_AKZENT.length];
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
  const FL = formFlaechen(fo), dran = (ti, x, y, z) => FL.some((f) => f.ti !== ti && formDrin(f, x, z) && f.E.y(x, z) > y - 0.3);
  const rollo = wohn && !laeden && (hh >>> 5) % 10 < 8;
  fo.T.forEach((T, ti) => {
    const neben = teil[ti], rc = formDach(T.rc), halle = A[ti] > 420;
    const Es = FL.filter((f) => f.ti === ti).map((f) => f.E);
    // ---- Dachflächen mit Überstand
    T.F.forEach((F, fi) => {
      const Q = F.Q, n = Q.length, E = Es[fi], flach = E.g < 0.12, ov = flach ? 0.12 : neben ? 0.25 : halle ? 0.3 : 0.5, N = [];
      const dir = Q.map((a, i) => { const b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / L, (b[2] - a[2]) / L]; });
      const lue = dir.map((d, i) => formLuecken(T, fi, F, E, i)), ab = (i, s, v) => { const j = (i + 1) % n, x = Q[i][0] + (Q[j][0] - Q[i][0]) * s + dir[i][1] * v, z = Q[i][2] + (Q[j][2] - Q[i][2]) * s - dir[i][0] * v; return [X + x, Y + E.y(x, z) + 0.04, S + z]; };
      const berg = (d) => F.st && d[1] * E.dx - d[0] * E.dz < -0.7; // Firstkante eines Dachstreifens: kein Überstand
      // Giebel mit zurückgesetzter Hälfte (Balkon unter dem Dach): Das Dach läuft bis zur Flucht der vorderen Hälfte durch
      const ovi = Q.map((a, i) => {
        if (F.e[i] !== 1 || berg(dir[i])) return 0; if (E.g < 0.3 || neben || flach) return ov; const nx = dir[i][1], nz = -dir[i][0]; if (Math.abs(nx * E.dx + nz * E.dz) > 0.25) return ov;
        const b = Q[(i + 1) % n], v = a[0] * nx + a[2] * nz, hi = Math.max(a[1], b[1]), k = a[1] > b[1] ? a : b; let d = 0; if (Math.abs(a[1] - b[1]) < 0.8) return ov;
        for (const { F: F2, E: E2 } of FL) { if (F2 === F || E2.g < 0.3 || E2.dx * E.dx + E2.dz * E.dz > -0.8) continue; for (const p of F2.Q) if (Math.abs(p[1] - hi) < 0.7 && Math.abs((p[0] - k[0]) * E.dx + (p[2] - k[2]) * E.dz) < 1.2) d = Math.max(d, p[0] * nx + p[2] * nz - v); }
        return d > 0.4 && d < 4 ? d + ov : ov;
      });
      for (let i = 0; i < n; i++) {
        const j = (i + n - 1) % n, a = dir[j], b = dir[i], da = ovi[j], db = ovi[i], cr = a[0] * b[1] - a[1] * b[0]; let x = Q[i][0], z = Q[i][2];
        if (da || db) {
          // Schnitt der beiden nach außen (dz, -dx) verschobenen Kanten
          if (Math.abs(cr) > 0.15) { x += (da * b[0] - db * a[0]) / cr * -1; z += (da * b[1] - db * a[1]) / cr * -1; } else { const m = Math.max(da, db); x += b[1] * m; z -= b[0] * m; }
          const l = Math.hypot(x - Q[i][0], z - Q[i][2]), lm = Math.max(1.4, da * 1.45, db * 1.45); if (l > lm) { x = Q[i][0] + (x - Q[i][0]) * lm / l; z = Q[i][2] + (z - Q[i][2]) * lm / l; }
        }
        N.push([X + x, Y + E.y(x, z) + 0.04, S + z]);
      }
      // Dachkante i ohne die Lücken vor bündigen Giebeln, und der Umriss des Dachs mit diesen Einschnitten
      const kante = (i) => { const r = []; let p = N[i]; for (const [s0, s1] of lue[i]) { r.push([p, ab(i, s0, ovi[i])]); p = ab(i, s1, ovi[i]); } r.push([p, N[(i + 1) % n]]); return r; };
      const M = N.flatMap((p, i) => [p, ...lue[i].flatMap(([s0, s1]) => [ab(i, s0, ovi[i]), ab(i, s0, 0), ab(i, s1, 0), ab(i, s1, ovi[i])])]);
      const l = Math.hypot(E.g, 1), nn = [E.dx * E.g / l, 1 / l, E.dz * E.g / l], rm = flach ? MT.KIES : werk ? MT.TRAPEZ : ziegel;
      if (M.length === 3) tri(R, N[0], N[2], N[1], nn, rc, rm);
      else for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(M.map((q) => new THREE.Vector2(q[0] - X, q[2] - S)), [])) {
        const p = M[a], q = M[b], r = M[c], o2 = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]);
        if (o2 > 0) tri(R, p, r, q, nn, rc, rm); else tri(R, p, q, r, nn, rc, rm);
      }
      // Schnee: Wülste an allen freien Dachkanten
      if (detail) for (let i = 0; i < n; i++) if (F.e[i] === 1) { const d = dir[i], ax = d[1], az = -d[0], j = (i + 1) % n; if (dran(ti, (Q[i][0] + Q[j][0]) / 2 + ax * 0.4, (Q[i][1] + Q[j][1]) / 2, (Q[i][2] + Q[j][2]) / 2 + az * 0.4)) continue; const st = E.g * (ax * E.dx + az * E.dz), au = gr && flach && !neben ? 0.35 : 0, hb = (p) => [p[0], p[1] + au, p[2]]; for (const [ka, kb] of kante(i)) Z.schnee(hb(ka), hb(kb), [ax, az], st, (neben ? 0.16 : 0.2) + (st > 0.1 ? 0.07 : 0), hash01(hh % 9973, fi * 9 + i, ti)); }
      // Stirnbrett an Traufe und Ortgang
      if (detail && !neben) for (let i = 0; i < n; i++) if (F.e[i] === 1) for (const [a, b] of kante(i)) {
        const d = dir[i];
        if (gr && flach) { // Attika mit Blechkante
          const c = werk ? ak : dr || 0x8d8f92, j = (i + 1) % n; if (dran(ti, (Q[i][0] + Q[j][0]) / 2 + d[1] * 0.4, Q[i][1], (Q[i][2] + Q[j][2]) / 2 - d[0] * 0.4)) continue;
          const ho = (p, y, r) => [p[0] - d[1] * r, p[1] + y, p[2] + d[0] * r]; qN(B, ho(b, -0.5, 0), ho(a, -0.5, 0), ho(a, 0.35, 0), ho(b, 0.35, 0), [d[1], 0, -d[0]], c, MT.PLAIN);
          qN(B, ho(b, 0.35, 0), ho(a, 0.35, 0), ho(a, 0.35, 0.3), ho(b, 0.35, 0.3), [0, 1, 0], c, MT.PLAIN); qN(B, ho(a, -0.05, 0.3), ho(b, -0.05, 0.3), ho(b, 0.35, 0.3), ho(a, 0.35, 0.3), [-d[1], 0, d[0]], 0x8d8b86, MT.PLAIN); continue;
        }
        if (E.g > 0.1 && Math.abs(a[1] - b[1]) < 0.3 && E.dx * d[1] - E.dz * d[0] > 0.7) { const r = (p, y, u) => [p[0] + d[1] * u, p[1] + y, p[2] - d[0] * u], c = ri; qN(B, r(b, -0.2, 0.15), r(a, -0.2, 0.15), r(a, -0.03, 0.15), r(b, -0.03, 0.15), [d[1], 0, -d[0]], c, MT.PLAIN); qN(B, r(b, -0.03, 0.15), r(a, -0.03, 0.15), r(a, -0.03, 0), r(b, -0.03, 0), [0, 1, 0], 0x4a4e50, MT.PLAIN); } // Dachrinne
        const t = flach ? 0.35 : 0.24, c = flach ? dr || 0x8d8f92 : dh;
        qN(B, [b[0], b[1] - t, b[2]], [a[0], a[1] - t, a[2]], a, b, [d[1], 0, -d[0]], c, flach && !dr ? MT.METAL : MT.PLAIN);
      }
      if (gr && !neben) formAufbau({ B, q: qN, X, Y, S, F, fi, T, ti, E, flach, werk, dran, hh, detail });
    });
    // ---- Wände unter allen freien Dachkanten
    T.F.forEach((F, fi) => {
      const Q = F.Q, n = Q.length;
      for (let i = 0; i < n; i++) {
        const k = F.e[i];
        if (k !== 1 && k !== 2) { // Innenkante: Wand nur, wo der andere Gebäudeteil oder das Nachbarhaus niedriger ist oder fehlt
          if (detail) continue; const a = Q[i], b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L < 0.3) continue;
          const nx = (b[2] - a[2]) / L, nz = -(b[0] - a[0]) / L, m = Math.min(120, Math.ceil(L / 0.6)), p = (t, y) => [X + b[0] + (a[0] - b[0]) * t, Y + (y ?? b[1] + (a[1] - b[1]) * t), S + b[2] + (a[2] - b[2]) * t]; let s = -1, art = 0, tief = 0;
          for (let j = 0; j <= m; j++) {
            let c = 0, h = -Infinity; // 0 zu, 1 frei bis zum Boden, 2 Stufe über einem niedrigeren Dach
            if (j < m) {
              const t = (j + 0.5) / m; h = Infinity;
              for (const w of [0.1, 0.35]) { // zwei Abstände: Auch hinter einem schmalen Spalt fehlt die Wand
                const x = b[0] + (a[0] - b[0]) * t + nx * w, z = b[2] + (a[2] - b[2]) * t + nz * w; let y = Z.nachbar ? Z.nachbar(o, X + x, S + z) - Y : -Infinity;
                for (const f of FL) if (f.F !== F && formDrin(f, x, z)) y = Math.max(y, f.E.y(x, z));
                h = Math.min(h, y);
              }
              c = h === -Infinity ? 1 : b[1] + (a[1] - b[1]) * t - h > 0.12 ? 2 : 0;
            }
            if (c !== art) {
              if (art) { const u = s / m, v = j / m, x = X + b[0] + (a[0] - b[0]) * (u + v) / 2 + nx * 0.4, z = S + b[2] + (a[2] - b[2]) * (u + v) / 2 + nz * 0.4, w = art === 2 ? tief - 0.4 : Z.boden ? Math.min(-0.6, Z.boden(x, z) - Y - 1) : -0.6; Z.wand(true); quad(B, p(u, w), p(v, w), p(v), p(u), [nx, 0, nz], werk ? wf : uc, werk ? wm : MT.PLASTER); Z.wand(false); }
              s = j; art = c; tief = Infinity;
            }
            if (c === 2) tief = Math.min(tief, h);
          }
          continue;
        }
        const a = Q[i], b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L < 0.1) continue;
        const tx = (b[0] - a[0]) / L, tz = (b[2] - a[2]) / L, nn = [tz, 0, -tx], mn = Math.min(a[1], b[1]), P = (t, y, off = 0) => [X + b[0] - tx * t + tz * off, Y + y, S + b[2] - tz * t - tx * off]; // t von links (außen gesehen) nach rechts
        const wk = ti * 10000 + fi * 100 + i, e = FA && FA.k.get(wk);
        if (detail && k === 1 && !gr && !neben && L > 2.4 && mn > 2) formDachholz({ rohr: !FD || FD.rr !== 0, q: qN, B, P, nn, L, h0: b[1], h1: a[1], g: Es[fi].g, s: Es[fi].dx * nn[0] + Es[fi].dz * nn[2], c: dh, ri, hh: hh + wk, gb: (t) => (Z.boden ? Z.boden(P(t, 0, 0.3)[0], P(t, 0, 0.3)[2]) - Y : 0), frei: (t, y) => !formLuecken(T, fi, F, Es[fi], i).some(([s0, s1]) => 1 - t / L > s0 - 0.02 && 1 - t / L < s1 + 0.02) && !dran(ti, P(t, 0, 0.45)[0] - X, y, P(t, 0, 0.45)[2] - S) && !fo.T.some((T2) => T2.F.some((F2) => F2 !== F && formIn(F2.Q, P(t, 0, 0.25)[0] - X, P(t, 0, 0.25)[2] - S))) /* am Rücksprung liegt dort schon das nächste Dach */ && !(Z.nachbar && Z.nachbar(o, P(t, 0, 0.45)[0], P(t, 0, 0.45)[2]) > Y + y - 1) });
        if (e) { fassadeWand({ B, R, W, tri, quad, qN, tN: Z.tri, wand: Z.wand }, e, P, nn, detail); if (e.s.D !== undefined) continue; }
        const gb = Z.boden ? Z.boden(X + (a[0] + b[0]) / 2 + nn[0] * 0.5, S + (a[2] + b[2]) / 2 + nn[2] * 0.5) - Y : 0; // Boden vor dieser Wand: am Hang liegt er bergseits höher als die Nullhöhe
        let yu = -0.6; if (Z.boden) for (const p of [a, b]) yu = Math.min(yu, Z.boden(X + p[0] + nn[0] * 0.3, S + p[2] + nn[2] * 0.3) - Y - 0.5, gb - 0.5); // am Hang reichen lange Wände bis in den Boden
        const gieb = holzG && !neben && Math.abs(a[1] - b[1]) > 1.2 && giebY[ti] > 2.4 && giebY[ti] < 90, oben = um === MT.FACH ? !neben && mn > 4.6 : (holzO && !neben && mn > 4.6) || gieb, split = oben, ys = split ? (um === MT.FACH || (holzO && mn > 4.6) ? 3.3 : giebY[ti]) : yu;
        const oc = um !== MT.FACH && split ? hc : uc, om = um !== MT.FACH && split ? hm : um; Z.wand(true); if (!e) {
        if (split) quad(B, P(0, yu), P(L, yu), P(L, ys), P(0, ys), nn, wc, MT.PLASTER);
        quad(B, P(0, ys), P(L, ys), P(L, a[1]), P(0, b[1]), nn, werk ? wf : neben ? wc : oc, werk ? wm : neben ? MT.PLASTER : om); }
        if (detail && !e && !neben && !werk) formBeiwerk({ q: qN, B, P, nn, L, h0: b[1], h1: a[1], gb, hh, wk, wc: split ? wc : uc, frei: () => true, gewohnt: true });
        if (!e && detail && sockel && !neben && um !== MT.FACH) { const h = Math.min(gb + 0.45, mn); if (h > yu + 0.2) qN(B, P(0, yu, 0.05), P(L, yu, 0.05), P(L, h, 0.05), P(0, h, 0.05), nn, sockel, MT.PLASTER); } // Sockelputz
        Z.wand(false);
        if (k !== 1 && !(o.w * o.d >= 330 && !neben && L > 6 && [0.2, 0.5, 0.8].every((t) => !dran(-1, b[0] + (a[0] - b[0]) * t + nn[0] * 0.6, -99, b[2] + (a[2] - b[2]) * t + nn[2] * 0.6)))) continue; // lange freie Wände ohne Dachüberstand bekommen auch Fenster
        if (neben) { // Garage: Tor auf der Schmalseite, sonst glatte Wände
          if (T.tk === wk) { const c = L / 2, w = Math.min(2.6, L - 0.6) / 2; const g0 = clamp(gb, 0, Math.max(0, mn - 2.2)); const tc = (FD && FD.nt) || [0xe4e4e0, 0x7a5a3e, 0x8f979c, 0x5f4a3a][(hh >>> 12) & 3], ho = (tc >> 16) > (tc & 255) + 24, h = 2.1, rc2 = dunkler(tc, ho ? 0.7 : 0.82);
            const fl = (o, t0, t1, y0, y1, cc, mt) => quad(B, P(t0, y0, o), P(t1, y0, o), P(t1, y1, o), P(t0, y1, o), nn, cc, mt);
            if (!detail) { fl(0.045, c - w - 0.1, c + w + 0.1, g0, g0 + h + 0.1, rc2, 0); fl(0.06, c - w, c + w, g0, g0 + h, tc, MT.BOARD); }
            else { fl(0.08, c - w, c + w, g0, g0 + h, tc, ho ? MT.BOARD : MT.PLAIN); formRahmen(qN, B, P, nn, formEck(c, w, g0, g0 + h, -0.05), formEck(c, w, g0, g0 + h), 0.08, 0.08, 0.09, dunkler(tc, 0.55)); formRahmen(qN, B, P, nn, formEck(c, w, g0, g0 + h, 0), formEck(c, w, g0, g0 + h, 0.12), 0, 0.08, 0.2, rc2, ho ? MT.BOARD : 0);
              for (let i = 1; i < 4; i++) fl(0.09, c - w, c + w, g0 + h * i / 4 - 0.012, g0 + h * i / 4 + 0.012, dunkler(tc, 0.62), 0); formKasten(qN, B, P, nn, c - 0.1, c + 0.1, g0 + 0.72, g0 + 0.77, 0.08, 0.13, 0x5a5e62, 0); } }
          continue;
        }
        if (gr && detail && L > 5) for (let i = 0, m = Math.max(1, Math.round(L / 16)); i <= m; i++) { const t = 0.3 + (L - 0.6) * i / m; if (!werk && i && i < m) continue; formKasten(qN, B, P, nn, t - 0.06, t + 0.06, Math.min(gb, 0) - 0.2, Math.min(b[1] + (a[1] - b[1]) * t / L, 99) - 0.15, 0, 0.14, 0x7e868a, MT.PLAIN); } // Fallrohre
        if (werk) { formHalle({ B, W, q: qN, P, nn, L, mn, gb, vorn: wk === tw, wk, hh, ak, fc: fc === 0x6b4a30 ? 0xe6e6e2 : fc, detail, schnee: Z.schnee }); continue; }
        // Fenster je Geschoss, nur wo die Wand hoch genug ist (am Giebel wird die Reihe nach oben schmaler)
        const fh = halle ? 3.6 : 2.75, top = Math.max(a[1], b[1]), g = (a[1] - b[1]) / L, wh = halle ? 1.3 : 1.2;
        const g0 = gr ? gb : mn - gb > 2.3 ? Math.max(0, gb) : 0, bkW = block && L > 7 && nn[2] - nn[0] * 0.4 > 0.35; if (!FD && wk === tw) tuer = { L, P, nn, mn, g0 };
        let hang = 0; if (o.w * o.d >= 330 && gb > 0.6 && Z.boden && 1.15 + fh * Math.max(0, Math.ceil((gb - 0.65) / fh)) + wh + 0.35 >= top) { const h = Math.max(gb, ...[a, b].map((p) => Z.boden(X + p[0] + nn[0] * 0.5, S + p[2] + nn[2] * 0.5) - Y)); hang = (h + 0.8 + wh + 0.4 < top ? h + 0.8 : gb + 1) - 1.15; } // passt am Hang sonst keine Fensterreihe über den Boden, zählt sie ab dem Boden vor der Wand
        for (let f = 0, y = 1.15 + hang - (gr ? fh * Math.max(0, Math.floor(-gb / fh)) : 0); y + wh + 0.35 < top; f++, y += fh) {
          if (y < gb + 0.5) continue; // im Hang
          let t0 = 0.75, t1 = L - 0.75; const y2 = y + wh + 0.45; // Wandhöhe an t: b[1] + g·t
          if (g > 0.02) t0 = Math.max(t0, (y2 - b[1]) / g); else if (g < -0.02) t1 = Math.min(t1, (y2 - b[1]) / g);
          if (t1 - t0 < 0.9 || (b[1] + g * (t0 + t1) / 2 < y2 - 0.01)) continue;
          const m = Math.max(1, Math.round((t1 - t0) / (halle ? 3.4 : 2.7))), hf = halle ? 0.9 : gr ? 0.62 : 0.5, u2 = split && y > ys;
          if (bkW && f) for (let q = 1; q < m; q += 3) { // Balkone des Wohnblocks übereinander
            const c = t0 + (q + 0.5) * (t1 - t0) / m, w = Math.min(1.9, (t1 - t0) / m * 0.9), u = y - 0.95, bc = [0xe4e2da, ak, 0xb9c2c6][(hh >>> 27) % 3];
            if (!detail) { formKasten(quad, B, P, nn, c - w, c + w, u - 0.18, u, 0, 1.5, 0xc4c0b6, MT.CONCRETE); formKasten(quad, B, P, nn, c - w, c + w, u + 0.08, u + 0.92, 1.42, 1.48, bc, MT.PLAIN); for (const s of [-1, 1]) formKasten(quad, B, P, nn, c + s * (w - 0.03) - 0.03, c + s * (w - 0.03) + 0.03, u + 0.08, u + 0.92, 0, 1.42, bc, MT.PLAIN); qN(B, P(c + w, u + 0.08, 1.41), P(c - w, u + 0.08, 1.41), P(c - w, u + 0.92, 1.41), P(c + w, u + 0.92, 1.41), [-nn[0], 0, -nn[2]], bc, MT.PLAIN); }
            else { formKasten(qN, B, P, nn, c - w - 0.03, c + w + 0.03, u + 0.98, u + 1.04, 1.4, 1.5, 0x7e868a, MT.PLAIN); Z.schnee(P(c - w, u + 1.03, 1.5), P(c + w, u + 1.03, 1.5), [nn[0], nn[2]], 0, 0.1, 0.4, 9); }
          }
          if (!detail) { W.win(P(t0, y, 0.045), P(t1, y, 0.045), P(t1, y + wh, 0.045), P(t0, y + wh, 0.045), nn, u2 || !split ? oc : wc, t1 - t0, wh, fenReihe(m, laeden ? (hh >>> 6) % 6 + 1 : 0), hash01(wk % 9973, f, hh % 997)); continue; }
          if (f && !balkon && wohn && nn[2] - nn[0] * 0.4 > 0.35 && Math.min(L * 0.9, t1 + 0.35) - Math.max(L * 0.1, t0 - 0.35) > 2.4 && (hh >>> 19) % 8 < 5) balkon = { P, nn, L, y, tx, tz, f, a: Math.max(L * 0.1, t0 - 0.35), b: Math.min(L * 0.9, t1 + 0.35) };
          const re = (G, c, yy, h2, hw, off, cl, mt) => qN(G, P(c - hw, yy, off), P(c + hw, yy, off), P(c + hw, yy + h2, off), P(c - hw, yy + h2, off), nn, cl, mt);
          for (let q = 0; q < m; q++) {
            const c = t0 + (q + 0.5) * (t1 - t0) / m, zu = (k) => hash01(wk + f * 31 + q * 7, hh % 9973, k); let w2 = hf, y1 = y, h2 = wh;
            // Das Fenster der Fernstufe steht an derselben Stelle: abdecken, wo das genaue kleiner ist oder fehlt
            const weg = (h) => { const u = y - 0.04, v = y + wh + 0.04, st = (p, q, col, mt) => re(B, c, p, q - p, Math.min(h, (t1 - t0) / m / 2), 0.07, col, mt); Z.wand(true); if (split && ys > u && ys < v) { st(u, ys, wc, MT.PLASTER); st(ys, v, oc, om); } else st(u, v, u2 || !split ? oc : wc, u2 || !split ? om : MT.PLASTER); Z.wand(false); }, wb = laeden ? 1 : 0.54;
            if (y < (tuer ? tuer.g0 : 0) + 2 && tuer && tuer.P === P && Math.abs(c - L / 2) < 1.35) { weg(wb); continue; }
            let tuere = false;
            if (bkW && f && q % 3 === 1) { w2 = Math.min(1.05, (t1 - t0) / m / 2 - 0.2); y1 = y - 0.95; h2 = wh + 0.95; tuere = true; }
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
            if (laeden && w2 > 0.4) { const lw = Math.min(0.25, ((t1 - t0) / m / 2 - w3 - 0.06) / 2); if (lw > 0.12) for (const s of [-1, 1]) { const e = c + s * (w3 + 0.03 + lw * 2), k = c + s * (w3 + 0.03 + lw), u = y1 - 0.05, v = y1 + h2 + 0.05; if (tuer && tuer.P === P && u < tuer.g0 + 2.3 && Math.abs(k - L / 2) < 0.7 + lw) continue; /* nicht über die Haustür */ re(B, k, u, v - u, lw, 0.18, shut, shM); qN(B, P(e, u, 0.07), P(e, u, 0.18), P(e, v, 0.18), P(e, v, 0.07), [-tx * s, 0, -tz * s], shut, 0); } }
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
      if (q.t === 3) { const a = P(q.u0, q.v1, 0.16), b = P(q.u1, q.v1, 0.16), c = P(q.u1, q.v0, 0.16), d = P(q.u0, q.v0, 0.16); quad(B, b, a, d, c, nn, 0x25272b, MT.LACK);
        if (detail) { // Rahmen der Module (1,05 × 1,75 m) als helle Linien
          const w = q.u1 - q.u0, h = q.v1 - q.v0, m = Math.min(40, Math.round(w / 1.05)), k = Math.min(20, Math.round(h / 1.75)), li = (u, v, s, t) => qN(B, P(u + s, v - t, 0.18), P(u - s, v - t, 0.18), P(u - s, v + t, 0.18), P(u + s, v + t, 0.18), nn, 0x8d969c, MT.PLAIN), mu = (q.u0 + q.u1) / 2, mv = (q.v0 + q.v1) / 2;
          for (let i = 0; i <= m; i++) li(q.u0 + w * i / m, mv, 0.02, h / 2); for (let i = 0; i <= k; i++) li(mu, q.v0 + h * i / k, w / 2, 0.02);
        } continue; }
      if (q.t === 2) {
        if (!detail) continue;
        const r = 0.28, p = P(q.u0, q.v0, 0), t = p[1] + q.h, bo = p[1] - 0.6, K = [[-r, r], [r, r], [r, -r], [-r, -r]].map(([a, b]) => [p[0] + a, p[2] + b]), c = [0xa65a45, 0xcfc8bc, 0x8d8a86, 0x7a4a3c][(hh >>> 17) & 3];
        for (let i = 0; i < 4; i++) { const a = K[i], b = K[(i + 1) % 4]; qN(B, [a[0], bo, a[1]], [b[0], bo, b[1]], [b[0], t, b[1]], [a[0], t, a[1]], [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][i], c, MT.PLASTER); }
        qN(R, [K[0][0], t, K[0][1]], [K[1][0], t, K[1][1]], [K[2][0], t, K[2][1]], [K[3][0], t, K[3][1]], [0, 1, 0], 0x6a6764, MT.PLATZ); { const r2 = r + 0.05, C = (a, b, y) => [p[0] + a, y, p[2] + b], S4 = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const a = S4[i], b = S4[(i + 1) % 4]; qN(R, C(a[0] * r2, a[1] * r2, t - 0.03), C(b[0] * r2, b[1] * r2, t - 0.03), C(b[0] * r * 0.7, b[1] * r * 0.7, t + 0.16), C(a[0] * r * 0.7, a[1] * r * 0.7, t + 0.16), [(a[0] + b[0]) * 0.42, 0.55, (a[1] + b[1]) * 0.42], PAL.snow, MT.SCHNEE); } qN(R, C(-r * 0.7, r * 0.7, t + 0.16), C(r * 0.7, r * 0.7, t + 0.16), C(r * 0.7, -r * 0.7, t + 0.16), C(-r * 0.7, -r * 0.7, t + 0.16), [0, 1, 0], PAL.snow, MT.SCHNEE); } continue; // Schneehaube
      }
      // Gaube: Front bei v1 (talwärts), Höhe h über dem Dach; hinten läuft sie ins Dach
      const w = q.u1 - q.u0, tief = Math.max(0.8, q.v1 - q.v0), h = Math.min(q.h, E.g * tief * 0.97), yv = P(q.u0, q.v1, 0)[1], gc = FD && FD.dg ? FD.dg : (hh >>> 24) % 5 < 2 ? wc : rc, gm = gc === wc || (FD && FD.dg) ? MT.PLASTER : MT.SCHINDEL, bund = formBuendig(T.F[q.f], E, q), vn = q.v1 + (bund && FA ? 0.09 : 0); // bündiger Giebel: in der Flucht der genauen Wand
      const pt = (u, v, y) => { const p = P(u, v, 0); p[1] = y; return p; };
      if (q.t === 0) { // Giebel: First in der Mitte, Traufen an den Seiten
        const he = Math.max(h * 0.35, h - w * 0.42), yf = yv + h, ye = yv + he, um0 = (q.u0 + q.u1) / 2, vb = vn - h / E.g, ve = vn - he / E.g, fr = vn + 0.25, ue = 0.22, sn = (h - he) / (w / 2);
        const L0 = pt(q.u0, vn, yv), R0 = pt(q.u1, vn, yv), L1 = pt(q.u0, vn, ye), R1 = pt(q.u1, vn, ye), T1 = pt(um0, vn, yf);
        { const u = bund ? 0.25 : 0; quad(B, up(R0, yv - u), up(L0, yv - u), L1, R1, fn, gc, gm); } tri(B, R1, L1, T1, fn, gc, gm);
        tri(B, L0, pt(q.u0, ve, ye), L1, [-sl[0], 0, -sl[2]], gc, gm); tri(B, R0, R1, pt(q.u1, ve, ye), sl, gc, gm);
        const s2 = Math.hypot(sn, 1), yl = ye - ue * sn;
        for (const s of [-1, 1]) { const u = s < 0 ? q.u0 - ue : q.u1 + ue, a = pt(u, fr, yl), b = pt(um0, fr, yf), c = pt(um0, vb, yf), d = pt(u, vn - (yl - yv) / E.g, yl), m = [s * sl[0] * sn / s2, 1 / s2, s * sl[2] * sn / s2]; if (s < 0) quad(R, a, d, c, b, m, rc, ziegel); else quad(R, a, b, c, d, m, rc, ziegel); if (detail) { Z.schnee(a, d, [sl[0] * s, sl[2] * s], sn, 0.16, 0.3 + s * 0.1, 9); Z.schnee(a, b, [fn[0], fn[2]], 0, 0.14, 0.6 + s * 0.1, 9); } }
      } else { // Schleppgaube
        const s = clamp(E.g - h / tief, 0.03, E.g * 0.6), vb = vn - h / (E.g - s), yf = yv + h, L0 = pt(q.u0, vn, yv), R0 = pt(q.u1, vn, yv), L1 = pt(q.u0, vn, yf), R1 = pt(q.u1, vn, yf), yb = yf + s * (vn - vb), s2 = Math.hypot(s, 1);
        { const u = bund ? 0.25 : 0; quad(B, up(R0, yv - u), up(L0, yv - u), L1, R1, fn, gc, gm); } tri(B, L0, pt(q.u0, vb, yb), L1, [-sl[0], 0, -sl[2]], gc, gm); tri(B, R0, R1, pt(q.u1, vb, yb), sl, gc, gm);
        const a = pt(q.u0 - 0.15, vn + 0.25, yf - 0.25 * s + 0.05), b = pt(q.u1 + 0.15, vn + 0.25, yf - 0.25 * s + 0.05), c = pt(q.u1 + 0.15, vb, yb + 0.05), d = pt(q.u0 - 0.15, vb, yb + 0.05); quad(R, b, a, d, c, [E.dx * s / s2, 1 / s2, E.dz * s / s2], rc, ziegel); if (detail) Z.schnee(a, b, [E.dx, E.dz], s, 0.17, hash01(hh % 9973, Math.round(q.u0 * 10) + 500, 6));
      }
      if (q.t === 0 && q.nf === 9) { // verglaster Giebel: Fensterband unter der Traufe, darüber Glas bis zum First, Holz dazwischen
        if (detail) { const he = Math.max(h * 0.35, h - w * 0.42), um = (q.u0 + q.u1) / 2, k = (h - he) / (w / 2), a = 0.22, vf = vn + 0.05, ho = (u) => yv + he + (w / 2 - Math.abs(u - um)) * k - 0.2, n = Math.max(2, Math.round((w - a * 2) / 1.1)) & ~1 || 2, st = 0.05, y0 = yv + 0.18;
          for (let i = 0; i < n; i++) { const s = q.u0 + a + (w - 2 * a) * i / n + st, t = q.u0 + a + (w - 2 * a) * (i + 1) / n - st, yo = Math.max(y0 + 0.05, ho(s)), yt = Math.max(y0 + 0.05, ho(t)); qN(W, pt(t, vf, y0), pt(s, vf, y0), pt(s, vf, yo), pt(t, vf, yt), fn, PAL.glassD, 0); } }
        continue;
      }
      const hw = q.t === 0 ? Math.max(h * 0.35, h - w * 0.42) + 0.25 : h, wy = Math.min(1.1, hw - 0.35), nf = q.nf || Math.max(1, Math.round(w / 1.7)), y1 = yv + (bund ? -0.15 : Math.max(0.15, hw - wy - 0.2));
      if (q.ob && !detail) { const c = (q.u0 + q.u1) / 2, y = yv + h - w * 0.2 - 0.85; W.win(pt(c + 0.27, vn + 0.05, y), pt(c - 0.27, vn + 0.05, y), pt(c - 0.27, vn + 0.05, y + 0.6), pt(c + 0.27, vn + 0.05, y + 0.6), fn, fc, 0.54, 0.6, fenArt(1, 1), 0.3); } // kleines Fenster unter dem First
      if (wy > 0.35) for (let i = 0; i < nf; i++) { const c = q.u0 + (i + 0.5) * w / nf, f = Math.min(0.5, w / nf / 2 - 0.15); if (f > 0.15 && !detail) W.win(pt(c + f, vn + 0.05, y1), pt(c - f, vn + 0.05, y1), pt(c - f, vn + 0.05, y1 + wy), pt(c + f, vn + 0.05, y1 + wy), fn, fc, f * 2, wy, fenArt(f > 0.35 ? 2 : 1, 1), hash01(i, hh % 9973, Math.round(q.u0 * 10) + 500)); }
    }
  });
  // ---- Haustür, Balkon
  if (tuer && !werk) { const { L, nn, g0 } = tuer, P = (t, y, v) => tuer.P(t, y + g0, v), c = L / 2, cl = [0x5b4030, 0x8f979c, 0x34506b, 0x6a2f24, 0xe4e4e0][(hh >>> 25) % 5], rf = dunkler(cl, cl === 0xe4e4e0 ? 0.85 : 0.72), fl = (o, x0, x1, y0, y1, cc, m) => quad(B, P(x0, y0, o), P(x1, y0, o), P(x1, y1, o), P(x0, y1, o), nn, cc, m);
    if (!detail) { fl(0.06, c - 0.64, c + 0.64, 0, 2.24, rf, 0); fl(0.08, c - 0.55, c + 0.55, 0, 2.15, cl, MT.BOARD); }
    else { // Blatt hinter dem Rahmen, Schattenfuge, Glas, Griff
      fl(0.1, c - 0.55, c + 0.55, 0, 2.15, cl, MT.BOARD); formRahmen(qN, B, P, nn, formEck(c, 0.55, 0, 2.15, -0.04), formEck(c, 0.55, 0, 2.15), 0.1, 0.1, 0.11, dunkler(cl, 0.5)); formRahmen(qN, B, P, nn, formEck(c, 0.55, 0, 2.15), formEck(c, 0.55, 0, 2.15, 0.1), 0, 0.1, 0.22, rf);
      const v = (hh >>> 9) & 1 ? [-0.3, 0.3, 1.35, 1.9] : [-0.38, -0.16, 0.45, 1.9]; W.win(P(c + v[0], v[2], 0.12), P(c + v[1], v[2], 0.12), P(c + v[1], v[3], 0.12), P(c + v[0], v[3], 0.12), nn, rf, v[1] - v[0], v[3] - v[2], fenArt(1, 1), hash01(hh % 9973, 3, 8)); formKasten(qN, B, P, nn, c + 0.38, c + 0.42, 0.95, 1.2, 0.1, 0.17, 0xb9bcbe, 0);
    }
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
