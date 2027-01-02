'use strict';
// Fahrbahnen und Wege freiräumen. Im Luftbild liegt die Mitte einer Krone oft über der Straße, Schatten wurden zu Hecken, und mancher
// Wagen fuhr gerade. Hier rücken Bäume neben die Fahrbahn (wo daneben kein Grün ist, entfallen sie), Hecken enden am Straßenrand, Büsche auf
// Belag entfallen, und Autos bleiben nur, wo sie am Rand stehen und eine Fahrspur frei lassen.
// Aufruf: node tools/maps/build.js --frei [id …] (ändert nur das Grün in <id>.boden; --boden und --hecken räumen ebenfalls auf). Ein
// zweiter Lauf ändert kaum noch etwas. Gelesen wird mit den Dateien des Spiels: Was Fahrbahn ist, steht nur einmal fest (Maps.belagAt, S3.strTeile).
const fs = require('fs'), path = require('path'), vm = require('vm');
const KACHEL = 128, PI = Math.PI, JS = path.join(__dirname, '..', '..', 'public', 'js');

function spiel(json, D) {
  const alt = JSON.parse(/KLEIN_LICHT = [^;]*?alt: (\[[^\]]*\])/.exec(fs.readFileSync(path.join(JS, 'kleines.js'), 'utf8'))[1]); // Kreis um die Altstadt
  const ctx = { __alt: alt, console, performance: { now: () => 0 }, S3: {}, atob: (x) => Buffer.from(x, 'base64').toString('binary'), btoa: (x) => Buffer.from(x, 'binary').toString('base64') };
  vm.createContext(ctx); ctx.__j = json; ctx.__d = new Uint8Array(D);
  vm.runInContext(['util', 'data', 'maps', 'formen', 'terrain', 'world', 'strassen', 'boden'].map((f) => fs.readFileSync(path.join(JS, f + '.js'), 'utf8')).join('\n;\n'), ctx, { filename: 'spiel.js' });
  return vm.runInContext(`(() => { const M = Maps.prepare(JSON.parse(__j)); Maps.bodenPrep(M, __d); setWorld(M); S3.roadKind = (k) => (k === 'tertiary' ? 2 : k === 'secondary' ? 3 : /primary|trunk|motorway/.test(k) ? 4 : 1); S3.strNetz();
    return { M, kl: (x, z) => Maps.bodenAt(M, x, z), teil: (k) => Maps.bodenTeil(M, k), alt: (x, z) => { const a = M.id === 'donautal' ? __alt : [...friUm(__alt), __alt[2]]; return Math.hypot(x - a[0], z - a[1]) < a[2] + 25 || ((TOWN_STYLE[M.id] || {}).kern || []).some((q) => Math.hypot(x - q[0], z - q[1]) < q[2]); }, belag: (x, z, r) => Maps.belagAt(M, x, z, r), teile: S3.strN.flatMap((R) => S3.strTeile(R, R.nr)) }; })()`, ctx);
}
async function refreshFrei(R, deps) {
  if (!R.lod2) return; const f = path.join(deps.OUT, R.id + '.boden'), fj = path.join(deps.OUT, R.id + '.json'), D = fs.readFileSync(f), json = fs.readFileSync(fj, 'utf8'), M = JSON.parse(json), n = D.readUInt16LE(0); let p = 2 + n * 6;
  for (let i = 0; i < n; i++) p += D.readUInt16LE(2 + i * 6 + 2) + D.readUInt16LE(2 + i * 6 + 4);
  const p0 = p, K = new Map(), B = [], H = [], U = [], A = [], t0 = Date.now();
  while (p + 8 <= D.length) {
    const X = D[p], Y = D[p + 1]; p += 2; const pos = () => ({ x: X * KACHEL + (D[p] + 0.5) / 2, z: Y * KACHEL + (D[p + 1] + 0.5) / 2 }), liste = (g, L, mehr) => { const c = D.readUInt16LE(p); p += 2; for (let i = 0; i < c; i++, p += g) L.push({ ...pos(), ...mehr(), b: [...D.subarray(p + 2, p + g)] }); };
    K.set(X + '_' + Y, { X, Y, t: [[], [], [], []] });
    liste(4, B, () => ({})); liste(5, H, () => ({ l: D[p + 2] / 4, w: (D[p + 3] >> 4) / 5, a: D[p + 4] / 256 * PI })); liste(3, U, () => ({ r: (D[p + 2] >> 4) * 0.15 })); liste(3, A, () => ({ a: (D[p + 2] >> 3) / 31 * PI }));
  }
  const S = spiel(json, D), Z = { bäume: B.length, gerückt: 0, baumWeg: 0, hecken: H.length, gekürzt: 0, heckeWeg: 0, büsche: U.length, buschWeg: 0, autos: A.length, autoWeg: 0 }, grün = (x, z) => { const k = S.kl(x, z); return k === 5 || k === 6 || k === 10 || k === 0 || k === 4; };
  const rund = (x, z, r, m, ok) => { for (let i = 0; i < m; i++) { const w = i / m * 2 * PI; if (!ok(x + Math.cos(w) * r, z + Math.sin(w) * r)) return false; } return true; };
  const halb = (v) => (Math.floor(v * 2) + 0.5) / 2; // so grob speichert die Datei
  // Bäume: Stamm mindestens 0,6 m neben jedem Belag; auf gepflasterten Plätzen dürfen sie stehen, wenn rundum Platz ist
  const baumOk = (x, z) => !S.belag(x, z, 0.6) && grün(x, z) && rund(x, z, 0.5, 6, (a, b) => S.kl(a, b) !== 1 && S.kl(a, b) !== 7);
  const neuB = []; for (const t of B) {
    if (baumOk(t.x, t.z)) { neuB.push(t); continue; } const k = S.kl(t.x, t.z);
    if ((k === 2 || k === 3) && !S.belag(t.x, t.z, 1.2) && rund(t.x, t.z, 2, 8, (a, b) => [2, 3, 4, 5, 6].includes(S.kl(a, b)))) { neuB.push(t); continue; }
    if (k === 8) { neuB.push(t); continue; } // am Ufer, hängt über dem Wasser
    let b = null; for (let r = 0.5; r <= 5 && !b; r += 0.5) for (let i = 0; i < 16; i++) { const x = halb(t.x + Math.cos(i * PI / 8) * r), z = halb(t.z + Math.sin(i * PI / 8) * r); if (baumOk(x, z)) { b = [x, z]; break; } }
    if (b) { Z.gerückt++; neuB.push({ ...t, x: b[0], z: b[1] }); } else Z.baumWeg++;
  }
  // Hecken: steht ein Teil auf Belag, rückt die Hecke bis zu 1,5 m zur Seite; es bleibt das längste Stück, das frei steht
  const neuH = []; for (const h of H) {
    const c = Math.cos(h.a), s = Math.sin(h.a), m = Math.max(2, Math.ceil(h.l / 0.5)), v = Math.min(0.3, h.w / 2);
    const stück = (o) => {
      const zu = (i) => { const u = (i / m - 0.5) * h.l; return [0, v, -v].some((e) => { const q = e + o, x = h.x + c * u - s * q, z = h.z + s * u + c * q, k = S.kl(x, z); return k === 1 || k === 7 || (e === 0 && (k === 3 || k === 9)) || S.belag(x, z, 0.1); }); };
      let best = null, a = -1; for (let i = 0; i <= m + 1; i++) { if (i <= m && !zu(i)) { if (a < 0) a = i; } else if (a >= 0) { if (!best || i - 1 - a > best[1] - best[0]) best = [a, i - 1]; a = -1; } } return best || [0, -1];
    };
    let o = 0, b = stück(0), w = b[1] - b[0]; if (w < m) for (const q of [0.5, -0.5, 1, -1, 1.5, -1.5]) { const t = stück(q), g = t[1] - t[0] - Math.abs(q) * 2; if (g > w + 1) { w = g; o = q; b = t; } }
    const ganz = b[1] - b[0] === m, l = ganz ? h.l : (b[1] - b[0]) / m * h.l - 0.5; if (ganz && !o) { neuH.push(h); continue; } if (l < 1.2) { Z.heckeWeg++; continue; }
    const u = ((b[0] + b[1]) / 2 / m - 0.5) * h.l; if (ganz) Z.heckeGerückt = (Z.heckeGerückt || 0) + 1; else Z.gekürzt++; neuH.push({ ...h, x: h.x + c * u - s * o, z: h.z + s * u + c * o, l, b: [Math.floor(l * 4), h.b[1], h.b[2]] });
  }
  const neuU = U.filter((u) => { const k = S.kl(u.x, u.z), ok = k !== 1 && k !== 3 && k !== 7 && k !== 9 && !S.belag(u.x, u.z, 0.3) && rund(u.x, u.z, u.r * 0.7, 6, (a, b) => S.kl(a, b) !== 1); if (!ok) Z.buschWeg++; return ok; });
  // Autos: an der Landesstraße parkt niemand; sonst am Rand und so, dass daneben mindestens 2,8 m frei sind. Parkplätze (Asphalt abseits der Straßen) bleiben
  const F = new Map(), fk = (x, z) => Math.floor(x / 32) * 1000 + Math.floor(z / 32); for (const t of S.teile) for (let i = 0; i <= 1; i++) { const k = fk(t[0] + t[8] * t[3] * i, t[1] + t[9] * t[3] * i); (F.get(k) || F.set(k, []).get(k)).push(t); }
  const nah = (x, z) => { const L = new Set(); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const t of F.get(fk(x + i * 32, z + j * 32)) || []) L.add(t); return L; };
  const belegt = new Map(), neuA = A.filter((a) => {
    const mit = []; for (const t of nah(a.x, a.z)) { const dx = a.x - t[0], dz = a.z - t[1], u = dx * t[8] + dz * t[9], q = -dx * t[9] + dz * t[8]; if (u < -1.5 || u > t[3] + 1.5) continue; const d = a.a - t[2], e = 0.95 * Math.abs(Math.cos(d)) + 2.25 * Math.abs(Math.sin(d)), v = Math.abs(q), lang = 2.25 * Math.abs(Math.cos(d)) + 0.95 * Math.abs(Math.sin(d)); if (v - e >= t[5] - 0.05) continue;
      if (t[6] > 2 || v + e < t[5] - 0.9 || t[5] + (v - e) < 2.8) { Z.autoWeg++; return false; } mit.push([t, Math.sign(q) || 1, v - e, t[4] + u, lang]); }
    for (const [t, s, i, v, l] of mit) for (const o of belegt.get(t[7]) || []) if (o[0] !== s && Math.abs(o[2] - v) < o[3] + l + 1 && o[1] + i < 2.8) { Z.autoWeg++; return false; } // gegenüber steht schon einer
    for (const [t, s, i, v, l] of mit) (belegt.get(t[7]) || belegt.set(t[7], []).get(t[7])).push([s, i, v, l]); return true;
  });
  const u16 = (v) => [v & 255, v >> 8]; [neuB, neuH, neuU, neuA].forEach((L, i) => { for (const q of L) { const X = Math.floor(q.x / KACHEL), Y = Math.floor(q.z / KACHEL), k = X + '_' + Y; if (!K.has(k)) K.set(k, { X, Y, t: [[], [], [], []] }); K.get(k).t[i].push(Math.min(255, Math.floor((q.x - X * KACHEL) * 2)), Math.min(255, Math.floor((q.z - Y * KACHEL) * 2)), ...q.b); } });
  const roh = Buffer.concat([D.subarray(0, p0), ...[...K.values()].map((k) => Buffer.from([k.X, k.Y, ...k.t.flatMap((L, i) => [...u16(L.length / [4, 5, 3, 3][i]), ...L])]))]);
  M.bodenV = require('crypto').createHash('sha1').update(roh).digest('hex').slice(0, 8); fs.writeFileSync(f, roh); fs.writeFileSync(fj, JSON.stringify(M));
  console.log('▶', R.name, '· Fahrbahnen frei', JSON.stringify(Z), ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
module.exports = { refreshFrei, spiel };
