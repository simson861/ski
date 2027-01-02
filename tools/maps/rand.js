'use strict';
// Straßenränder begradigen. Im Luftbild verdecken Bäume, Schatten und Autos den Rand der Fahrbahn, deshalb zackte er auch an geraden Straßen
// um bis zu einem Meter. Hier wird der Rand je Straßenseite längs der Straße gemessen, von Ausreißern befreit und durch wenige gerade Stücke
// ersetzt; dahinter reicht der Belag von nebenan bis an die neue Kante. Einmündungen, Parkbuchten und Plätze (deutlich breiter als die Straße)
// und die von Hand gezeichneten Ortskerne bleiben, wie sie sind.
// Aufruf: node tools/maps/build.js --rand [id …] (danach räumt frei.js auf; --boden macht beides mit). Ein zweiter Lauf ändert kaum noch etwas.
const fs = require('fs'), path = require('path'), { packe, KACHEL } = require('./boden'), { spiel } = require('./frei');
const N = KACHEL * 2, WEIT = 1.9, BUCHT = 3.6, TOL = 0.3; // Zellen je Kachel; so viel breiter als üblich = Einmündung, am Wiesenrand erst ab BUCHT; Abweichung der geraden Stücke (m)

const median = (L) => { const A = L.slice().sort((a, b) => a - b); return A[A.length >> 1]; };
// Linienzug durch V (Werte je Meter) mit möglichst wenigen Knicken
function gerade(V) {
  const n = V.length, O = new Float64Array(n), K = [0, n - 1], teil = (a, b) => { let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = Math.abs(V[i] - (V[a] + (V[b] - V[a]) * (i - a) / (b - a))); if (d > m) { m = d; k = i; } } if (m > TOL) { K.push(k); teil(a, k); teil(k, b); } };
  teil(0, n - 1); K.sort((a, b) => a - b); for (let q = 0; q < K.length - 1; q++) for (let i = K[q]; i <= K[q + 1]; i++) O[i] = V[K[q]] + (V[K[q + 1]] - V[K[q]]) * (i - K[q]) / (K[q + 1] - K[q] || 1); if (n === 1) O[0] = V[0]; return O;
}
async function refreshRand(R, deps) {
  if (!R.lod2) return; const t0 = Date.now(), f = path.join(deps.OUT, R.id + '.boden'), fj = path.join(deps.OUT, R.id + '.json'), D = fs.readFileSync(f), json = fs.readFileSync(fj, 'utf8'), M = JSON.parse(json), S = spiel(json, D), n = D.readUInt16LE(0);
  const Kopf = []; let g = 2 + n * 6; for (let i = 0; i < n; i++) { const o = 2 + i * 6; Kopf.push({ X: D[o], Y: D[o + 1], lf: D.readUInt16LE(o + 2), lg: D.readUInt16LE(o + 4) }); } for (const k of Kopf) { k.g = D.subarray(g, g + k.lg); g += k.lg; } for (const k of Kopf) { k.f = D.subarray(g, g + k.lf); g += k.lf; }
  const T = new Map(), an = (x, z) => S.kl(x, z), Z = { straßen: 0, meter: 0, zackigVorher: 0, zackigNachher: 0, Zellen: 0 }, soll = [];
  // je Straße alle Meter ein Querschnitt; Mitte aus strTeile (glatt), Rand rechts (+1) und links (−1)
  const ketten = new Map(); for (const t of S.teile) (ketten.get(t[7]) || ketten.set(t[7], []).get(t[7])).push(t);
  for (const L of ketten.values()) {
    const P = []; let rest = 0.5; for (const t of L) { for (; rest < t[3]; rest++) P.push([t[0] + t[8] * rest, t[1] + t[9] * rest, t[8], t[9], t[5]]); rest -= t[3]; } if (P.length < 8) continue;
    // Richtung über ±4 m mitteln, sonst springt der Rand an den Nahtstellen der Abschnitte
    const C = P.map((p, i) => { const a = P[Math.max(0, i - 4)], b = P[Math.min(P.length - 1, i + 4)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0], p[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, p[4]]; }); Z.straßen++; Z.meter += P.length;
    for (const s of [1, -1]) {
      const E = C.map(([x, z, c, v, hw]) => { if (S.alt(x, z) || an(x, z) !== 1) return null; let q = 0.5; while (q < hw + BUCHT + 0.6 && an(x - v * s * q, z + c * s * q) === 1) q += 0.25; return q - 0.125; });
      const mitte = E.map((e, i) => { const N0 = []; for (let k = Math.max(0, i - 15); k <= Math.min(E.length - 1, i + 15); k++) if (E[k] !== null && E[k] < C[k][4] + WEIT) N0.push(E[k]); return N0.length > 5 ? median(N0) : null; });
      const ok = E.map((e, i) => { if (e === null || mitte[i] === null) return false; if (e < mitte[i] + WEIT - 0.4 && e < C[i][4] + WEIT) return true; if (e > C[i][4] + BUCHT) return false; const [x, z, c, v] = C[i], k = an(x - v * s * (e + 0.6), z + c * s * (e + 0.6)); return k === 5 || k === 6 || k === 10; });
      for (let i = 0; i < E.length;) {
        if (!ok[i]) { i++; continue; } let j = i, luecke = 0; while (j + 1 + luecke < E.length && luecke < 4) { if (ok[j + 1 + luecke]) { j += 1 + luecke; luecke = 0; } else luecke++; } // kurze Aussetzer überbrücken
        if (j - i >= 5) {
          const V = []; for (let k = i; k <= j; k++) { const A = []; for (let m = Math.max(i, k - 7); m <= Math.min(j, k + 7); m++) if (ok[m]) A.push(E[m]); V.push(median(A)); }
          const W = V.map((_, k) => { let a = 0, m = 0; for (let q = Math.max(0, k - 5); q <= Math.min(V.length - 1, k + 5); q++) { a += V[q]; m++; } return a / m; }), G = gerade(W);
          for (let k = i; k <= j; k++) { const q = Math.max(1.3, G[k - i]); if (ok[k] && Math.abs(E[k] - q) > 0.4) Z.zackigVorher++; if (ok[k]) soll.push([C[k], s, q, E[k]]); }
        }
        i = j + 1;
      }
    }
  }
  // Fahrbahnen zuerst (sie gehen vor), dann der Belag daneben
  const kachel = (x, z) => { const X = Math.floor(x / KACHEL), Y = Math.floor(z / KACHEL), k = Y * 256 + X; let t = T.get(k); if (t === undefined) { const a = S.teil(k); t = a ? { a: Uint8Array.from(a), n: null } : null; T.set(k, t); } return t && [t, Math.floor((z - Y * KACHEL) * 2) * N + Math.floor((x - X * KACHEL) * 2)]; };
  const fest = new Set(), id = (x, z) => Math.floor(x * 2) * 100000 + Math.floor(z * 2), zellen = (c, s, a, b, tu) => { for (let l = -0.5; l <= 0.5; l += 0.25) for (let q = a; q <= b; q += 0.2) { const x = c[0] + c[2] * l - c[3] * s * q, z = c[1] + c[3] * l + c[2] * s * q, mx = (Math.floor(x * 2) + 0.5) / 2, mz = (Math.floor(z * 2) + 0.5) / 2, qm = ((mz - c[1]) * c[2] - (mx - c[0]) * c[3]) * s; tu(mx, mz, qm); } };
  const setze = (x, z, v) => { const k = kachel(x, z); if (!k) return; if (!k[0].n) k[0].n = Uint8Array.from(k[0].a); if (k[0].n[k[1]] !== v) { k[0].n[k[1]] = v; Z.Zellen++; } };
  for (const [c, s, q] of soll) zellen(c, s, 0, q + 0.3, (x, z, m) => { if (m > q) return; fest.add(id(x, z)); const k = an(x, z); if (k !== 1 && (k === 3 || k === 4 || k === 5 || k === 6 || k === 9 || k === 10)) setze(x, z, 1); });
  for (const [c, s, q, e] of soll) { if (e <= q - 0.2) continue; let k = 0; for (let o = e + 0.3; o < e + 1.3 && !k; o += 0.25) k = an(c[0] - c[3] * s * o, c[1] + c[2] * s * o); if (!(k === 3 || k === 4 || k === 5 || k === 6 || k === 9 || k === 10)) continue;
    zellen(c, s, q - 0.2, e + 0.4, (x, z, m) => { if (m > q && an(x, z) === 1 && !fest.has(id(x, z))) setze(x, z, k); }); }
  for (const [c, s, q] of soll) { let o = 0.5; while (o < q + 2 && ((k) => k && (k[0].n || k[0].a)[k[1]] === 1)(kachel(c[0] - c[3] * s * o, c[1] + c[2] * s * o))) o += 0.25; if (Math.abs(o - 0.125 - q) > 0.4) Z.zackigNachher++; }
  for (const k of Kopf) { const t = T.get(k.Y * 256 + k.X); if (t && t.n) { k.f = packe(t.n, N); k.lf = k.f.length; } }
  const kopf = Buffer.alloc(2 + n * 6); kopf.writeUInt16LE(n, 0); Kopf.forEach((q, i) => { const o = 2 + i * 6; kopf[o] = q.X; kopf[o + 1] = q.Y; kopf.writeUInt16LE(q.lf, o + 2); kopf.writeUInt16LE(q.lg, o + 4); });
  const roh = Buffer.concat([kopf, ...Kopf.map((q) => q.g), ...Kopf.map((q) => q.f), D.subarray(g)]); M.bodenV = require('crypto').createHash('sha1').update(roh).digest('hex').slice(0, 8); fs.writeFileSync(f, roh); fs.writeFileSync(fj, JSON.stringify(M));
  console.log('▶', R.name, '· Straßenränder', JSON.stringify(Z), Math.round(D.length / 1024) + ' → ' + Math.round(roh.length / 1024) + ' KB', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
module.exports = { refreshRand };
