'use strict';
// Hecken an den Grundstücksgrenzen ausrichten. Aus dem Luftbild gemessen liegen sie in kurzen Stücken kreuz und quer, weil Büsche,
// Schatten und Nachbarhecken ineinander laufen. Hier rasten sie an der nächsten Flurstücksgrenze (ALKIS) ein, Stücke an derselben Grenze
// werden eine durchgehende Hecke, kurze Stücke mitten im Garten werden zu Büschen.
// Aufruf: node tools/maps/build.js --hecken [id …] (ändert nur das Grün in <id>.boden; ein Lauf mit --boden richtet sie ebenfalls aus)
const fs = require('fs'), path = require('path');
const KACHEL = 128, FELD = 16, WFS = 'https://owsproxy.lgl-bw.de/owsproxy/wfs/WFS_LGL-BW_ALKIS?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=nora:v_al_flurstueck&SRSNAME=urn:ogc:def:crs:EPSG::25832&COUNT=20000&OUTPUTFORMAT=application/json&BBOX=';
const PI = Math.PI, schief = (a, b) => { const d = Math.abs(a - b) % PI; return Math.min(d, PI - d); };

// Grenzlinien der Flurstücke [x0, z0, x1, z1] in Kartenmetern; gerade weiterlaufende Stücke zusammengefasst, doppelte (Nachbar) nur einmal
async function grenzen(km, P, { cached, get, utm32 }) {
  const out = [], seen = new Set(), fl = new Set();
  for (const k of km) {
    const [e, n] = k.split('_').map((v) => v * 1000), J = JSON.parse(await cached('flst_' + k + '.json', () => get(WFS + [e, n, e + 1000, n + 1000].join(',') + ',urn:ogc:def:crs:EPSG::25832')));
    for (const f of J.features) {
      if (!f.geometry || fl.has(f.id)) continue; fl.add(f.id);
      for (const poly of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) for (const ring of poly) {
        const R = []; for (const q of ring) { const p = P.xz(...utm32(q[0], q[1])), m = R.length, a = R[m - 2], b = R[m - 1]; if (a && Math.hypot(p[0] - b[0], p[1] - b[1]) > 0.05 && schief(Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(p[1] - b[1], p[0] - b[0])) < 0.03) R[m - 1] = p; else R.push(p); }
        for (let i = 0; i + 1 < R.length; i++) { const [a, b] = [R[i], R[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.5) continue; const s = [a, b].map((q) => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2)).sort().join(' '); if (!seen.has(s)) { seen.add(s); out.push([a[0], a[1], b[0], b[1]]); } }
      }
    }
  }
  return out;
}
// S = [{ x, z, l, w, h, a } Hecke | { x, z, r, h } Busch …] → dieselbe Form, ausgerichtet; im Haus = (x, z, Abstand) => true, wenn dort ein Haus steht
function anGrenzen(S, L, imHaus) {
  const G = new Map(), key = (i, j) => i * 100000 + j, Z = { an: 0, frei: 0, busch: 0, weg: 0 };
  L.forEach((s, k) => { const n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 6), da = new Set(); for (let i = 0; i <= n; i++) { const q = key(Math.floor((s[0] + (s[2] - s[0]) * i / n) / FELD), Math.floor((s[1] + (s[3] - s[1]) * i / n) / FELD)); if (da.has(q)) continue; da.add(q); if (!G.has(q)) G.set(q, []); G.get(q).push(k); } });
  const nah = (x, z) => { const M = new Set(); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const k of G.get(key(Math.floor(x / FELD) + i, Math.floor(z / FELD) + j)) || []) M.add(k); return [...M].map((k) => { const s = L[k], l = Math.hypot(s[2] - s[0], s[3] - s[1]), dx = (s[2] - s[0]) / l, dz = (s[3] - s[1]) / l, u = (x - s[0]) * dx + (z - s[1]) * dz; return { k, l, dx, dz, u, v: -(x - s[0]) * dz + (z - s[1]) * dx, a: Math.atan2(dz, dx) }; }); };
  const B = S.filter((s) => !s.l).map((s) => ({ ...s })), an = new Map(), out = [];
  for (const h of S) {
    if (!h.l) continue; let b = null, bw = 1e9;
    for (const q of nah(h.x, h.z)) { const d = Math.abs(q.v), w = schief(h.a, q.a); if (d > 2.6 || w > 0.7 || q.u < -h.l / 2 || q.u > q.l + h.l / 2) continue; const g = d + w * 3; if (g < bw) { bw = g; b = q; } }
    if (b) { const k = b.k + (b.v < 0 ? '-' : '+'); if (!an.has(k)) an.set(k, { q: b, s: b.v < 0 ? -1 : 1, T: [] }); an.get(k).T.push([Math.max(0.2, b.u - h.l / 2), Math.min(b.l - 0.2, b.u + h.l / 2), h]); continue; }
    if (h.l >= 7) { // lange Hecke im Garten: wenigstens in der Richtung des Grundstücks
      let w = 9, a = h.a; for (const q of nah(h.x, h.z)) for (const r of [0, PI / 2]) { const d = schief(h.a, q.a + r); if (q.l > 6 && d < w) { w = d; a = q.a + r; } } Z.frei++; out.push({ ...h, a: w < 0.5 ? a : h.a }); continue;
    }
    if (h.l < 4 && (Math.round(h.x * 2) * 7 + Math.round(h.z * 2) * 13) % 3) { Z.weg++; continue; } // meist nur Schatten oder Beet
    const n = h.l > 4.2 ? 2 : 1, r = Math.min(1.3, 0.35 + h.w * 0.4); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * h.l * 0.55; B.push({ x: h.x + Math.cos(h.a) * u, z: h.z + Math.sin(h.a) * u, r, h: Math.min(h.h, 2) }); } Z.busch++;
  }
  const mitte = (A) => A.sort((a, b) => a - b)[A.length >> 1];
  for (const { q, s, T } of an.values()) {
    T.sort((a, b) => a[0] - b[0]); const J = []; for (const t of T) { const e = J[J.length - 1]; if (t[1] - t[0] < 0.8) continue; if (e && t[0] < e[1] + 1.6) { e[1] = Math.max(e[1], t[1]); e[2].push(t[2]); } else J.push([t[0], t[1], [t[2]]]); }
    const g = L[q.k]; for (const [u0, u1, H] of J) {
      const w = Math.min(1.3, Math.max(0.7, mitte(H.map((h) => h.w)))), h = Math.max(0.8, mitte(H.map((h) => h.h))), n = Math.max(1, Math.round((u1 - u0) / 16)), l = (u1 - u0) / n;
      for (let i = 0; i < n; i++) { const u = u0 + (i + 0.5) * l, v = s * (w / 2 + 0.1), x = g[0] + q.dx * u - q.dz * v, z = g[1] + q.dz * u + q.dx * v; if ([-0.4, 0, 0.4].some((t) => imHaus(x + q.dx * l * t, z + q.dz * l * t, 0.3))) { Z.weg++; continue; } Z.an++; out.push({ x, z, l: l + (n > 1 ? 0.3 : 0), w, h, a: q.a }); }
    }
  }
  // Büsche, die in einer Hecke oder in einem größeren Busch stecken, sind doppelt
  const in_ = (b, h) => { const dx = Math.cos(h.a), dz = Math.sin(h.a), u = (b.x - h.x) * dx + (b.z - h.z) * dz, v = -(b.x - h.x) * dz + (b.z - h.z) * dx; return Math.abs(u) < h.l / 2 + 0.4 && Math.abs(v) < h.w / 2 + b.r * 0.7; };
  const F = new Map(); for (const h of out) { const r = h.l / 2 + 2; for (let i = Math.floor((h.x - r) / FELD); i <= (h.x + r) / FELD; i++) for (let j = Math.floor((h.z - r) / FELD); j <= (h.z + r) / FELD; j++) { const k = key(i, j); if (!F.has(k)) F.set(k, []); F.get(k).push(h); } }
  const Bs = new Map(); for (const b of B.sort((p, q) => q.r - p.r)) {
    const i = Math.floor(b.x / FELD), j = Math.floor(b.z / FELD); let w = (F.get(key(i, j)) || []).some((h) => in_(b, h));
    for (let a = -1; a < 2 && !w; a++) for (let c = -1; c < 2 && !w; c++) w = (Bs.get(key(i + a, j + c)) || []).some((o) => Math.hypot(o.x - b.x, o.z - b.z) < (o.r + b.r) * 0.85); if (w) { Z.weg++; continue; }
    const k = key(i, j); if (!Bs.has(k)) Bs.set(k, []); Bs.get(k).push(b); out.push(b);
  }
  return { S: out, Z };
}

// Das Grün einer fertigen Datei <id>.boden neu schreiben: Bodenkacheln, Bäume und Autos bleiben, wie sie sind
async function refreshHecken(R, deps) {
  if (!R.lod2) return; const f = path.join(deps.OUT, R.id + '.boden'), fj = path.join(deps.OUT, R.id + '.json'), D = fs.readFileSync(f), M = JSON.parse(fs.readFileSync(fj)), P = deps.proj(R), n = D.readUInt16LE(0); let p = 2 + n * 6;
  for (let i = 0; i < n; i++) p += D.readUInt16LE(2 + i * 6 + 2) + D.readUInt16LE(2 + i * 6 + 4); const p0 = p, K = new Map(), S = [], km = new Set();
  while (p + 8 <= D.length) {
    const X = D[p], Y = D[p + 1]; p += 2; let c = D.readUInt16LE(p); const b = D.subarray(p, p + 2 + c * 4); p += 2 + c * 4; const pos = () => ({ x: X * KACHEL + (D[p] + 0.5) / 2, z: Y * KACHEL + (D[p + 1] + 0.5) / 2 });
    c = D.readUInt16LE(p); p += 2; for (let i = 0; i < c; i++, p += 5) S.push({ ...pos(), l: D[p + 2] / 4, w: (D[p + 3] >> 4) / 5, h: (D[p + 3] & 15) / 5, a: D[p + 4] / 256 * PI });
    c = D.readUInt16LE(p); p += 2; for (let i = 0; i < c; i++, p += 3) S.push({ ...pos(), r: (D[p + 2] >> 4) * 0.15, h: (D[p + 2] & 15) / 5 });
    c = D.readUInt16LE(p); const v = D.subarray(p, p + 2 + c * 3); p += 2 + c * 3; K.set(X + '_' + Y, { X, Y, b, v, h: [], u: [] });
  }
  for (const s of S) { const [e, m] = deps.toUtm32(...P.ll(s.x, s.z)); km.add(Math.floor(e / 1000) + '_' + Math.floor(m / 1000)); }
  const L = await grenzen([...km], P, deps), H = new Map(); for (const b of M.buildings) { const k = Math.floor(b[0] / 64) + '_' + Math.floor(b[1] / 64); if (!H.has(k)) H.set(k, []); H.get(k).push(b); }
  const imHaus = (x, z, r) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [bx, bz, w, d, a] of H.get((Math.floor(x / 64) + i) + '_' + (Math.floor(z / 64) + j)) || []) { const c = Math.cos(a), s = Math.sin(a), dx = x - bx, dz = z - bz; if (Math.abs(c * dx + s * dz) < w / 2 + r && Math.abs(-s * dx + c * dz) < d / 2 + r) return true; } return false; };
  const E = anGrenzen(S, L, imHaus), leer = Buffer.alloc(2), c8 = (v, m = 255) => Math.max(0, Math.min(m, Math.round(v))), u16 = (v) => [v & 255, v >> 8];
  for (const s of E.S) { const X = Math.floor(s.x / KACHEL), Y = Math.floor(s.z / KACHEL), k = X + '_' + Y; if (!K.has(k)) K.set(k, { X, Y, b: leer, v: leer, h: [], u: [] }); const t = K.get(k), q = [Math.min(255, Math.floor((s.x - X * KACHEL) * 2)), Math.min(255, Math.floor((s.z - Y * KACHEL) * 2))]; if (s.l) t.h.push(...q, c8(s.l * 4), c8(s.w * 5, 15) * 16 + c8(s.h * 5, 15), c8(((s.a / PI) % 1 + 1) % 1 * 256) & 255); else t.u.push(...q, c8(s.r / 0.15, 15) * 16 + c8(s.h * 5, 15)); }
  const roh = Buffer.concat([D.subarray(0, p0), ...[...K.values()].map((t) => Buffer.concat([Buffer.from([t.X, t.Y]), t.b, Buffer.from([...u16(t.h.length / 5), ...t.h, ...u16(t.u.length / 3), ...t.u]), t.v]))]);
  M.bodenV = require('crypto').createHash('sha1').update(roh).digest('hex').slice(0, 8); fs.writeFileSync(f, roh); fs.writeFileSync(fj, JSON.stringify(M));
  console.log('▶', R.name, '· Grenzen', L.length, '· Hecken', S.filter((s) => s.l).length, '→', E.S.filter((s) => s.l).length, '· Büsche', S.filter((s) => !s.l).length, '→', E.S.filter((s) => !s.l).length, JSON.stringify(E.Z));
}
module.exports = { refreshHecken, anGrenzen, grenzen };
