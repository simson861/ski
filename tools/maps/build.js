// Erzeugt die Kartendaten echter Gebiete für Pistengaudi (einmalig ausführen, Ergebnis liegt in public/data/maps/).
// Quellen: Höhen – AWS Terrain Tiles (Terrarium; u. a. SRTM, Copernicus/EU-DEM, Landesmodelle),
//          Wald, Gewässer, Straßen, Gebäude, Orte, Lifte – © OpenStreetMap-Mitwirkende (ODbL) über die Overpass-API.
// Aufruf: node tools/maps/build.js [id ...]   ·   nur Felswände einer fertigen Karte neu: node tools/maps/build.js --felsen donautal
//         nur Feldwege und Flurstücke fertiger Karten neu: node tools/maps/build.js --flur [id ...]
//         nur amtliche Haushöhen (Mühlheim und Fridingen, LoD2 des LGL Baden-Württemberg): node tools/maps/build.js --hoehen [id ...]
//         nur die Dachfarben (M.dach, aus dem Luftbild DOP20 des LGL, Regionen mit „lod2“): node tools/maps/build.js --dach [id ...]
//         nur die echten Hausformen (M.formen, siehe formen.js; LoD2, DOM1 und DOP20 des LGL, Regionen mit „lod2“): node tools/maps/build.js --formen [id ...]
//         nur die echten Felsformen (M.fels, DGM1 des LGL, Regionen mit „dgm“): node tools/maps/build.js --konturen [id ...]
//         nur Gipfel und Gipfelkreuze fertiger Karten neu: node tools/maps/build.js --gipfel [id ...]
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), https = require('https'), { execFileSync } = require('child_process');
const REGIONS = require('./regions');
const OUT = path.join(__dirname, '..', '..', 'public', 'data', 'maps');
const CACHE = path.join(__dirname, '.cache');
const HN = 257;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });

// ---------- Hilfen ----------
function get(url, body) {
  return new Promise((res, rej) => {
    const u = new URL(url);
    const req = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: body ? 'POST' : 'GET', headers: { 'User-Agent': 'map-builder/1.0', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) } }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { res(get(r.headers.location, body)); return; }
      const ch = []; r.on('data', (d) => ch.push(d)); r.on('end', () => { const b = Buffer.concat(ch); if (r.statusCode !== 200) rej(new Error(url + ' -> ' + r.statusCode + ' ' + b.toString().slice(0, 300))); else res(b); });
    });
    req.on('error', rej); req.setTimeout(180000, () => req.destroy(new Error('timeout ' + url)));
    if (body) req.write(body);
    req.end();
  });
}
async function cached(key, fn) {
  const f = path.join(CACHE, key);
  if (fs.existsSync(f)) return fs.readFileSync(f);
  const b = await fn(); fs.writeFileSync(f, b); return b;
}
// minimaler PNG-Dekoder (8 bit, RGB/RGBA, ohne Interlacing) – reicht für die Höhenkacheln
function decodePNG(buf) {
  let p = 8, w = 0, h = 0, ct = 0, pal = null; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12]) throw new Error('PNG-Format nicht unterstützt'); }
    else if (type === 'PLTE') pal = d; else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : ct === 0 || ct === 3 ? 1 : 0; if (!bpp) throw new Error('PNG-Farbtyp ' + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * bpp), st = w * bpp;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)], src = raw.subarray(y * (st + 1) + 1, (y + 1) * (st + 1)), o = y * st;
    for (let x = 0; x < st; x++) {
      const a = x >= bpp ? out[o + x - bpp] : 0, b = y ? out[o - st + x] : 0, c = x >= bpp && y ? out[o - st + x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[o + x] = v & 255;
    }
  }
  if (ct !== 3) return { w, h, bpp, data: out };
  const rgb = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) pal.copy(rgb, i * 3, out[i] * 3, out[i] * 3 + 3); // Farbtabelle
  return { w, h, bpp: 3, data: rgb };
}
const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z;
const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
// Höhe an lat/lon aus Terrarium-Kacheln (bilinear)
function demSampler(z) {
  const tiles = new Map();
  const load = async (tx, ty) => {
    const k = z + '/' + tx + '/' + ty;
    if (!tiles.has(k)) tiles.set(k, decodePNG(await cached('t' + z + '_' + tx + '_' + ty + '.png', () => get('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + k + '.png'))));
    return tiles.get(k);
  };
  const px = (t, x, y) => { const i = (y * 256 + x) * t.bpp; return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768; };
  return {
    async prefetch(lat0, lon0, lat1, lon1) {
      const x0 = Math.floor(lon2x(Math.min(lon0, lon1), z)), x1 = Math.floor(lon2x(Math.max(lon0, lon1), z));
      const y0 = Math.floor(lat2y(Math.max(lat0, lat1), z)), y1 = Math.floor(lat2y(Math.min(lat0, lat1), z));
      for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) await load(tx, ty);
    },
    at(lat, lon) {
      const fx = lon2x(lon, z) * 256 - 0.5, fy = lat2y(lat, z) * 256 - 0.5;
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const v = (gx, gy) => { const t = tiles.get(z + '/' + Math.floor(gx / 256) + '/' + Math.floor(gy / 256)); if (!t) throw new Error('Kachel fehlt'); return px(t, ((gx % 256) + 256) % 256, ((gy % 256) + 256) % 256); };
      return (v(ix, iy) * (1 - tx) + v(ix + 1, iy) * tx) * (1 - ty) + (v(ix, iy + 1) * (1 - tx) + v(ix + 1, iy + 1) * tx) * ty;
    },
  };
}
// lokale Projektion: x nach Osten, z nach Süden, Ursprung links oben der Spielwelt
function proj(R) {
  const kx = Math.cos(R.lat * Math.PI / 180) * 111320, kz = 110574, h = R.world / 2;
  return {
    xz: (lat, lon) => [(lon - R.lon) * kx + h, (R.lat - lat) * kz + h],
    ll: (x, z) => [R.lat - (z - h) / kz, R.lon + (x - h) / kx],
    bbox: (pad = 0) => { const a = (R.world / 2 + pad); return [R.lat - a / kz, R.lon - a / kx, R.lat + a / kz, R.lon + a / kx]; },
  };
}
module.exports = { get, cached, decodePNG, demSampler, proj };

// ---------- Gelände ----------
async function terrain(R, P) {
  const dem = demSampler(R.world > 10000 ? 12 : 13);
  const [s, w, n, e] = P.bbox(200);
  await dem.prefetch(s, w, n, e);
  const cell = R.world / (HN - 1), H = new Float32Array(HN * HN);
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) {
    // 3×3-Mittel gegen Treppenstufen im groben Raster
    let sum = 0;
    for (const dz of [-0.33, 0, 0.33]) for (const dx of [-0.33, 0, 0.33]) { const [la, lo] = P.ll(i * cell + dx * cell, j * cell + dz * cell); sum += dem.at(la, lo); }
    H[j * HN + i] = sum / 9;
  }
  return H;
}
// Panorama: Höhen auf Ringen um die Spielwelt (bis 40 km)
async function panorama(R, P) {
  const dem = demSampler(10), NA = 360, radii = [];
  for (let r = R.world * 0.55; r <= 42000; r *= 1.16) radii.push(Math.round(r));
  const ext = 43000 / 110574, extx = 43000 / (Math.cos(R.lat * Math.PI / 180) * 111320);
  await dem.prefetch(R.lat - ext, R.lon - extx, R.lat + ext, R.lon + extx);
  const out = new Int16Array(NA * radii.length);
  radii.forEach((r, ri) => { for (let a = 0; a < NA; a++) { const t = a / NA * Math.PI * 2, x = R.world / 2 + Math.cos(t) * r, z = R.world / 2 + Math.sin(t) * r; const [la, lo] = P.ll(x, z); out[ri * NA + a] = Math.round(dem.at(la, lo)); } });
  return { NA, radii, h: Buffer.from(out.buffer).toString('base64') };
}

// ---------- OpenStreetMap ----------
async function osm(R, P) {
  const [s, w, n, e] = P.bbox(300), bb = [s, w, n, e].map((v) => v.toFixed(5)).join(',');
  const q = `[out:json][timeout:180];(
    way["landuse"="forest"](${bb}); way["natural"="wood"](${bb}); relation["landuse"="forest"](${bb}); relation["natural"="wood"](${bb});
    way["natural"="water"](${bb}); relation["natural"="water"](${bb}); way["waterway"~"^(river|stream|canal)$"](${bb});
    way["natural"~"^(bare_rock|scree|glacier)$"](${bb}); relation["natural"~"^(bare_rock|scree|glacier)$"](${bb});${R.cliffs !== false ? `
    way["natural"="cliff"](${bb});` : ''}
    way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"](${bb});
    way["railway"="rail"](${bb});
    way["building"](${bb});
    way["aerialway"](${bb});
    node["place"~"^(town|village|hamlet)$"](${bb});
  ); out geom;`;
  // Zwischenspeicher je Ausschnitt: ändert sich Mittelpunkt oder Größe, wird neu abgefragt
  const buf = await cached('osm_' + R.id + '_' + R.world + '_' + R.lat + '_' + R.lon + '.json', () => overpass(q));
  return JSON.parse(buf.toString());
}
// Overpass über curl (nutzt den System-Proxy); einzelne Server-Knoten liefern manchmal Fehlerseiten → wiederholen.
// overpass-api.de hat die Abfragen dieses Werkzeugs gesperrt (Dez. 2026), deshalb nur noch die anderen öffentlichen Server
// OVERPASS_URL=… (durch Kommas getrennt) ersetzt die Liste, z. B. wenn beide Spiegel ausfallen; kleine Abfragen (--felsen)
// beantwortet overpass-api.de meist noch
const OVERPASS = process.env.OVERPASS_URL ? process.env.OVERPASS_URL.split(',') : ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
function overpass(q) {
  const qf = path.join(CACHE, 'q_' + process.pid + '.txt'); fs.writeFileSync(qf, 'data=' + encodeURIComponent(q));
  for (let i = 0; i < 80; i++) {
    const url = OVERPASS[i % OVERPASS.length];
    try {
      const b = execFileSync('curl', ['-sS', '-m', '300', '-A', 'map-builder/1.0', '--data-binary', '@' + qf, '-H', 'Content-Type: application/x-www-form-urlencoded', url], { maxBuffer: 1 << 30 });
      if (b.subarray(0, 200).toString().includes('"elements"') || b.subarray(0, 300).toString().includes('"version"')) { console.log('  Overpass ok', url, (b.length / 1e6).toFixed(1) + ' MB'); return b; }
      console.log('  Overpass Fehlerseite, neuer Versuch', i + 1);
    } catch (e) { console.log('  Overpass Fehler', i + 1, String(e.message).slice(0, 80)); }
    execFileSync('sleep', [String(Math.min(30, 3 + i * 2))]);
  }
  throw new Error('Overpass nicht erreichbar');
}
// Polygone (inkl. Multipolygone) auf ein Raster füllen (gerade-ungerade-Regel)
function rasterize(polys, N, world) {
  const m = new Uint8Array(N * N), k = N / world;
  for (const rings of polys) {
    const edges = [];
    for (const ring of rings) for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; edges.push([a[0] * k, a[1] * k, b[0] * k, b[1] * k]); }
    let y0 = Infinity, y1 = -Infinity; for (const [, ay, , by] of edges) { y0 = Math.min(y0, ay, by); y1 = Math.max(y1, ay, by); }
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(N - 1, Math.ceil(y1)); y++) {
      const yc = y + 0.5, xs = [];
      for (const [ax, ay, bx, by] of edges) if ((ay <= yc) !== (by <= yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x <= Math.min(N - 1, Math.floor(xs[i + 1] - 0.5)); x++) m[y * N + x] = 1;
    }
  }
  return m;
}
const bits = (m) => { const b = Buffer.alloc(Math.ceil(m.length / 8)); for (let i = 0; i < m.length; i++) if (m[i]) b[i >> 3] |= 1 << (i & 7); return b.toString('base64'); };
function simplifyLine(pts, eps) {
  if (pts.length < 3) return pts;
  let dm = 0, id = 0; const [ax, az] = pts[0], [bx, bz] = pts[pts.length - 1], L = Math.hypot(bx - ax, bz - az) || 1;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((bx - ax) * (az - pts[i][1]) - (ax - pts[i][0]) * (bz - az)) / L; if (d > dm) { dm = d; id = i; } }
  if (dm <= eps) return [pts[0], pts[pts.length - 1]];
  return simplifyLine(pts.slice(0, id + 1), eps).slice(0, -1).concat(simplifyLine(pts.slice(id), eps));
}
// Teilstücke von Multipolygonen zu geschlossenen Ringen verbinden (gemeinsame Endpunkte)
function joinRings(segs) {
  const same = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
  const left = segs.map((s) => s.slice()), rings = [];
  while (left.length) {
    let ring = left.shift();
    for (let guard = 0; guard < 10000 && !same(ring[0], ring[ring.length - 1]); guard++) {
      const end = ring[ring.length - 1];
      const i = left.findIndex((s) => same(s[0], end) || same(s[s.length - 1], end));
      if (i < 0) break;
      const s = left.splice(i, 1)[0];
      ring = ring.concat(same(s[0], end) ? s.slice(1) : s.reverse().slice(1));
    }
    rings.push(ring);
  }
  return rings;
}
// Linienzug auf das Rechteck [lo, hi]² zuschneiden (Liang-Barsky je Segment), ergibt Teilstücke
function clipLine(pts, lo, hi) {
  const out = []; let cur = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], dx = x1 - x0, dz = z1 - z0;
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, x0 - lo], [dx, hi - x0], [-dz, z0 - lo], [dz, hi - z0]]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const r = q / p; if (p < 0) { if (r > t1) { ok = false; break; } t0 = Math.max(t0, r); } else { if (r < t0) { ok = false; break; } t1 = Math.min(t1, r); }
    }
    if (!ok) { cur = null; continue; }
    const a = [x0 + dx * t0, z0 + dz * t0], b = [x0 + dx * t1, z0 + dz * t1];
    if (!cur || t0 > 0) { cur = [a]; out.push(cur); }
    cur.push(b); if (t1 < 1) cur = null;
  }
  return out.filter((l) => l.length >= 2);
}
// Felswände (natural=cliff) als Linienzüge [x0, z0, x1, z1, …], die Talseite liegt rechts der Laufrichtung (OSM-Regel,
// hier am Gelände geprüft und notfalls umgedreht). Aneinanderstoßende Stücke werden zusammengefügt, kurze und flache
// fallen weg. Das Spiel trägt davor das Raster ab und zeichnet eine senkrechte Wand (Maps.cliffPrep, S3.buildCliffs).
function cliffLines(els, R, P, H) {
  const cell = R.world / (HN - 1);
  const h = (x, z) => {
    const fx = Math.min(HN - 1.001, Math.max(0, x / cell)), fz = Math.min(HN - 1.001, Math.max(0, z / cell)), i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    return (H[j * HN + i] * (1 - tx) + H[j * HN + i + 1] * tx) * (1 - tz) + (H[(j + 1) * HN + i] * (1 - tx) + H[(j + 1) * HN + i + 1] * tx) * tz;
  };
  const key = (g) => g.lat.toFixed(7) + ',' + g.lon.toFixed(7);
  const left = els.filter((e) => e.type === 'way' && e.tags && e.tags.natural === 'cliff' && e.geometry && e.geometry.length >= 2).map((e) => e.geometry);
  // Stücke gleicher Laufrichtung, deren Ende auf den Anfang des nächsten trifft, verbinden
  const lines = [];
  while (left.length) {
    let l = left.pop(), more = true;
    while (more) {
      more = false;
      const i = left.findIndex((o) => key(o[0]) === key(l[l.length - 1])); if (i >= 0) { l = l.concat(left.splice(i, 1)[0].slice(1)); more = true; continue; }
      const k = left.findIndex((o) => key(o[o.length - 1]) === key(l[0])); if (k >= 0) { l = left.splice(k, 1)[0].slice(0, -1).concat(l); more = true; }
    }
    lines.push(l);
  }
  const out = [];
  for (const g of lines) {
    for (let pts of clipLine(g.map((p) => P.xz(p.lat, p.lon)), 0, R.world)) {
      pts = simplifyLine(pts, 5); // Zacken unter 5 m zeigt das Spiel ohnehin nicht
      let len = 0, side = 0, drop = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) continue;
        const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; // nach rechts (x Osten, z Süden)
        len += L; side += (h(mx + nx * 30, mz + nz * 30) - h(mx - nx * 30, mz - nz * 30)) * L;
      }
      if (len < 30) continue;
      if (side > 0) pts.reverse(); // rechts liegt höher: umdrehen
      // Höhenunterschied vor der Wand (bis 200 m talwärts)
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) continue;
        const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, top = h(mx, mz);
        for (let d = 20; d <= 200; d += 20) drop = Math.max(drop, top - h(mx + nx * d, mz + nz * d));
      }
      if (drop < 20) continue;
      out.push(pts.flatMap(([x, z]) => [Math.round(x), Math.round(z)]));
    }
  }
  return out;
}
const LIFT_TYPE = (t) => {
  const a = t.aerialway, occ = +t['aerialway:occupancy'] || 0, det = t['aerialway:detachable'] === 'yes';
  if (a === 'cable_car') return 'pendel'; if (a === 'gondola') return t.name && /3S/i.test(t.name) ? 'dreis' : 'gondel';
  if (a === 'mixed_lift') return 'kombi'; if (a === 'funicular') return 'standseil';
  if (a === 'chair_lift') return occ >= 8 ? 'sessel8' : occ >= 6 ? 'sessel6' : occ >= 4 ? (det ? 'sessel6' : 'sessel4') : 'sessel2';
  if (a === 't-bar' || a === 'j-bar' || a === 'drag_lift') return 'schlepp'; if (a === 'platter') return 'teller';
  if (a === 'magic_carpet') return 'teppich'; if (a === 'rope_tow') return 'teller';
  return null;
};

// deutscher Name, wo es einen gibt (Südtirol: „Sëlva - Selva - Wolkenstein“ → „Wolkenstein in Gröden“)
// R.names: Korrekturen je Gebiet, z. B. die kaum gebräuchliche „Kanzenei“ zurück zu Canazei
const nameOf = (t, R) => { const n = t['name:de'] || t.name || ''; return (R && R.names && R.names[n]) || n; };

async function build(R) {
  const P = proj(R);
  console.log('▶', R.name);
  const H = await terrain(R, P);
  let mn = Infinity, mx = -Infinity; for (const h of H) { mn = Math.min(mn, h); mx = Math.max(mx, h); }
  const pano = await panorama(R, P);
  const data = await osm(R, P), cell = R.world / (HN - 1);
  const els = data.elements || [];
  const geomRings = (el) => {
    if (el.type === 'way' && el.geometry) return [el.geometry.map((g) => P.xz(g.lat, g.lon))];
    if (el.type === 'relation') return joinRings((el.members || []).filter((m) => m.type === 'way' && m.geometry && (m.role === 'outer' || m.role === 'inner' || m.role === '')).map((m) => m.geometry.map((g) => P.xz(g.lat, g.lon))));
    return [];
  };
  const N = 512;
  const forest = rasterize(els.filter((e) => e.tags && (e.tags.landuse === 'forest' || e.tags.natural === 'wood')).map(geomRings), N, R.world);
  const waterPoly = rasterize(els.filter((e) => e.tags && e.tags.natural === 'water').map(geomRings), N, R.world);
  const rock = rasterize(els.filter((e) => e.tags && /^(bare_rock|scree|glacier)$/.test(e.tags.natural || '')).map(geomRings), N, R.world);
  // Flüsse und Bäche als Linien mit Breite
  const lines = (e, eps) => clipLine(e.geometry.map((g) => P.xz(g.lat, g.lon)), -150, R.world + 150).map((l) => simplifyLine(l, eps).map(([x, z]) => [Math.round(x), Math.round(z)]));
  // unterirdische Läufe (tunnel=yes/culvert, z. B. die Donauversickerung zum Aachtopf) gibt es an der Oberfläche nicht
  const rivers = els.filter((e) => e.type === 'way' && e.tags && e.tags.waterway && e.geometry && (!e.tags.tunnel || e.tags.tunnel === 'no') && e.tags.location !== 'underground')
    .flatMap((e) => lines(e, 4).map((p) => ({ w: e.tags.waterway === 'river' ? (+e.tags.width || 10) : e.tags.waterway === 'canal' ? 8 : 3, p })));
  const ROADW = { motorway: 14, trunk: 11, primary: 9, secondary: 8, tertiary: 7, unclassified: 5, residential: 5 };
  const roads = els.filter((e) => e.type === 'way' && e.tags && e.tags.highway && e.geometry && e.tags.tunnel !== 'yes').flatMap((e) => lines(e, 3).map((p) => ({ k: e.tags.highway, w: ROADW[e.tags.highway] || 5, p })));
  const rails = els.filter((e) => e.type === 'way' && e.tags && e.tags.railway === 'rail' && e.geometry && e.tags.tunnel !== 'yes').flatMap((e) => lines(e, 4));
  // Gebäude: Mittelpunkt, Größe und Ausrichtung (längste Kante)
  const buildings = [];
  for (const e of els) {
    if (e.type !== 'way' || !e.tags || !e.tags.building || !e.geometry || e.geometry.length < 4) continue;
    const pts = e.geometry.map((g) => P.xz(g.lat, g.lon));
    let cx = 0, cz = 0; for (const [x, z] of pts) { cx += x; cz += z; } cx /= pts.length; cz /= pts.length;
    if (cx < 0 || cz < 0 || cx > R.world || cz > R.world) continue;
    let best = 0, ang = 0; for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (L > best) { best = L; ang = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]); } }
    const c = Math.cos(ang), s = Math.sin(ang); let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of pts) { const u = (x - cx) * c + (z - cz) * s, v = -(x - cx) * s + (z - cz) * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const bw = u1 - u0, bd = v1 - v0;
    if (bw < 4 || bd < 4 || bw > 120 || bd > 120) continue;
    const kind = /^(church|chapel)$/.test(e.tags.building) || e.tags.amenity === 'place_of_worship' ? 2 : /^(hotel|apartments|commercial|retail|industrial)$/.test(e.tags.building) || bw * bd > 450 ? 1 : 0;
    buildings.push([Math.round(cx), Math.round(cz), Math.round(bw), Math.round(bd), +(ang).toFixed(2), kind]);
  }
  // Lifte (Seilbahnen und Schlepplifte); Talstation = tieferes Ende
  const hAt = (x, z) => { const i = Math.min(HN - 2, Math.max(0, Math.floor(x / cell))), j = Math.min(HN - 2, Math.max(0, Math.floor(z / cell))); return H[j * HN + i]; };
  const lifts = [];
  for (const e of els) {
    if (e.type !== 'way' || !e.tags || !e.tags.aerialway || !e.geometry) continue;
    const type = LIFT_TYPE(e.tags); if (!type) continue;
    let a = P.xz(e.geometry[0].lat, e.geometry[0].lon), b = P.xz(e.geometry[e.geometry.length - 1].lat, e.geometry[e.geometry.length - 1].lon);
    if (hAt(a[0], a[1]) > hAt(b[0], b[1])) [a, b] = [b, a];
    const inside = (p) => p[0] > 60 && p[1] > 60 && p[0] < R.world - 60 && p[1] < R.world - 60;
    if (!inside(a) || !inside(b)) continue;
    lifts.push({ name: nameOf(e.tags, R), type, osm: e.tags.aerialway, a: a.map(Math.round), b: b.map(Math.round), ya: Math.round(hAt(a[0], a[1])), yb: Math.round(hAt(b[0], b[1])), cap: +e.tags['aerialway:capacity'] || 0 });
  }
  const places = els.filter((e) => e.type === 'node' && e.tags && e.tags.name).map((e) => { const [x, z] = P.xz(e.lat, e.lon); return { name: nameOf(e.tags, R), kind: e.tags.place, x: Math.round(x), z: Math.round(z) }; }).filter((p) => p.x > 0 && p.z > 0 && p.x < R.world && p.z < R.world);
  const [tx, tz] = P.xz(R.town.lat, R.town.lon);
  // Höhen als Uint16 (0,25-m-Schritte ab 0 m)
  const Hq = new Uint16Array(HN * HN); for (let i = 0; i < H.length; i++) Hq[i] = Math.max(0, Math.min(65535, Math.round(H[i] * 4)));
  const out = {
    format: 'gipfelglueck-karte', v: 1, id: R.id, name: R.name, sub: R.sub, lat: R.lat, lon: R.lon, world: R.world, hn: HN,
    hmin: Math.round(mn), hmax: Math.round(mx),
    town: { name: R.town.name, x: Math.round(tx), z: Math.round(tz), y: Math.round(hAt(tx, tz)) },
    heights: Buffer.from(Hq.buffer).toString('base64'),
    mask: { n: N, forest: bits(forest), water: bits(waterPoly), rock: bits(rock) },
    rivers, roads, rails, buildings, lifts, places, pano,
    climate: R.climate || undefined,
    cliffs: R.cliffs !== false ? cliffLines(els, R, P, Float32Array.from(Hq, (v) => v / 4)) : undefined,
    rockTint: R.rockTint || undefined,
    cliffMax: R.cliffMax || undefined,
    attribution: 'Gelände: AWS Terrain Tiles (u. a. SRTM, Copernicus DEM/EU-DEM, Landesvermessung) · Karte: © OpenStreetMap-Mitwirkende (ODbL)',
    built: new Date().toISOString().slice(0, 10),
  };
  const f = path.join(OUT, R.id + '.json');
  fs.writeFileSync(f, JSON.stringify(out));
  console.log('  Höhen', Math.round(mn), '–', Math.round(mx), 'm · Gebäude', buildings.length, '· Lifte', lifts.length, '· Straßen', roads.length, '· Flüsse', rivers.length, '·', Math.round(fs.statSync(f).size / 1024), 'KB');
  return out;
}

// nur die Felswände einer schon erzeugten Karte neu holen (--felsen id …): Höhen, Häuser, Straßen und Wald bleiben
// unverändert, damit Spielstände auf dieser Karte genau dasselbe Gelände behalten
async function refreshCliffs(R) {
  const f = path.join(OUT, R.id + '.json'), M = JSON.parse(fs.readFileSync(f)), P = proj(R);
  const [s, w, n, e] = P.bbox(300), bb = [s, w, n, e].map((v) => v.toFixed(5)).join(',');
  const buf = await cached('felsen_' + R.id + '_' + R.world + '_' + R.lat + '_' + R.lon + '.json', () => overpass(`[out:json][timeout:180];(way["natural"="cliff"](${bb}););out geom;`));
  const b = Buffer.from(M.heights, 'base64'), H = new Float32Array(HN * HN); for (let i = 0; i < H.length; i++) H[i] = b.readUInt16LE(i * 2) / 4;
  M.cliffs = cliffLines(JSON.parse(buf.toString()).elements || [], R, P, H);
  M.rockTint = R.rockTint || undefined; M.cliffMax = R.cliffMax || undefined; delete M.rock;
  fs.writeFileSync(f, JSON.stringify(M));
  let len = 0; for (const c of M.cliffs) for (let i = 2; i < c.length; i += 2) len += Math.hypot(c[i] - c[i - 2], c[i + 1] - c[i - 1]);
  console.log('▶', R.name, '· Felswände', M.cliffs.length, '·', Math.round(len), 'm');
}

// Gipfel einer schon erzeugten Karte holen (--gipfel id …): natural=peak mit Name und Höhe, dazu ob dort ein Gipfelkreuz
// steht (summit:cross=yes am Gipfel oder ein eigener Punkt man_made=cross in der Nähe). Alles andere bleibt unverändert.
// Ergebnis M.peaks = [[x, z, Höhe laut OSM oder 0, Kreuz 0/1, Name], …], höchste zuerst; das Spiel stellt die Kreuze auf
// (ohne bekannte Kreuze auf die vier höchsten Gipfel, siehe summitCrosses in world.js).
// ---------- Haushöhen ----------
// Trauf- und Dachhöhe sowie Firstrichtung echter Häuser aus dem amtlichen 3D-Gebäudemodell LoD2 (Datenquelle: LGL,
// www.lgl-bw.de, dl-de/by-2-0). R.lod2 nennt die 2-km-Kacheln (UTM 32, Ost_Nord in km: Ost ungerade, Nord gerade).
// Ergebnis M.houseH: [Nummer in M.buildings, Traufe dm, Dachhöhe dm, 1 = First läuft quer zur Länge des OSM-Rechtecks].
// Die Liste M.buildings selbst bleibt, wie sie ist (Spielstände merken sich abgerissene Häuser nach ihrer Lage).
function unzip(buf) { // Einträge einer ZIP-Datei [Name, Inhalt()]
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('keine ZIP-Datei');
  const out = []; let p = buf.readUInt32LE(e + 16);
  for (let n = buf.readUInt16LE(e + 10); n > 0; n--) {
    const m = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), at = buf.readUInt32LE(p + 42);
    const a = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    out.push([buf.toString('utf8', p + 46, p + 46 + nl), () => (m === 8 ? zlib.inflateRawSync(buf.subarray(a, a + size)) : buf.subarray(a, a + size))]);
    p += 46 + nl + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}
function utm32(E, N) { // ETRS89/UTM 32N → [Breite, Länge]
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep = e2 / (1 - e2), x = E - 5e5, mu = N / k0 / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const s2 = Math.sin(p) ** 2, C = ep * Math.cos(p) ** 2, T = Math.tan(p) ** 2, N1 = a / Math.sqrt(1 - e2 * s2), R1 = a * (1 - e2) / (1 - e2 * s2) ** 1.5, D = x / (N1 * k0);
  return [(p - (N1 * Math.tan(p) / R1) * (D * D / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * ep) * D ** 4 / 24)) * 180 / Math.PI, 9 + (D - (1 + 2 * T + C) * D ** 3 / 6) / Math.cos(p) * 180 / Math.PI];
}
async function refreshHeights(R) {
  if (!R.lod2) return;
  const f = path.join(OUT, R.id + '.json'), M = JSON.parse(fs.readFileSync(f)), P = proj(R), parts = [];
  for (const k of R.lod2) {
    const zip = await cached('lod2_' + k + '.zip', () => get('https://opengeodata.lgl-bw.de/data/lod2/LoD2_32_' + k + '_2_bw.zip'));
    for (const [name, read] of unzip(zip)) {
      if (!/\.gml$/i.test(name)) continue;
      for (const city of read().toString('utf8').split('<core:cityObjectMember>').slice(1)) {
        const bp = city.split('<bldg:BuildingPart ');
        for (const b of bp.length > 1 ? bp.slice(1) : bp) {
          const surf = (kind) => [...b.matchAll(new RegExp('<bldg:' + kind + '[ >][\\s\\S]*?</bldg:' + kind + '>', 'g'))].flatMap((m) => [...m[0].matchAll(/<gml:posList[^>]*>([^<]+)</g)].map((q) => {
            const v = q[1].trim().split(/\s+/).map(Number), o = [];
            for (let i = 0; i + 2 < v.length; i += 3) o.push([...P.xz(...utm32(v[i], v[i + 1])), v[i + 2]]);
            return o;
          }));
          const G = surf('GroundSurface')[0], roofs = surf('RoofSurface'); if (!G || !roofs.length) continue;
          const area = (Q) => Math.abs(Q.reduce((s, q, i) => { const n = Q[(i + 1) % Q.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
          const y0 = Math.min(...G.map((q) => q[2])), all = roofs.flat(), top = Math.max(...all.map((q) => q[2]));
          // Traufe: Unterkante der Dachflächen, nach Fläche gewichteter Median (kleine Vordächer und Gauben zählen kaum)
          const lows = roofs.map((Q) => [Math.min(...Q.map((q) => q[2])), area(Q)]).sort((p, q) => p[0] - q[0]), sum = lows.reduce((s, q) => s + q[1], 0);
          let acc = 0, eave = lows[0][0]; for (const [y, a] of lows) { acc += a; if (acc >= sum / 2) { eave = y; break; } }
          const ridge = all.filter((q) => q[2] > top - 0.15); let ra = null, rl = 1.5;
          for (const p of ridge) for (const q of ridge) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > rl) { rl = d; ra = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
          parts.push({ G, area: area(G), x: G.reduce((s, q) => s + q[0], 0) / G.length, z: G.reduce((s, q) => s + q[1], 0) / G.length, e: eave - y0, h: top - eave, ra: top - eave > 0.6 ? ra : null });
        }
      }
    }
  }
  const inside = (x, z, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > z) !== (Q[j][1] > z) && x < (Q[j][0] - Q[i][0]) * (z - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) c = !c; return c; };
  M.houseH = [];
  M.buildings.forEach(([x, z, w, d, ang], i) => {
    const c = Math.cos(ang), s = Math.sin(ang), near = parts.filter((q) => Math.abs(q.x - x) < 40 && Math.abs(q.z - z) < 40);
    const hit = near.filter((q) => { const a = (q.x - x) * c + (q.z - z) * s, b = -(q.x - x) * s + (q.z - z) * c; return (Math.abs(a) < w / 2 && Math.abs(b) < d / 2) || inside(x, z, q.G); }).sort((p, q) => q.area - p.area)[0];
    if (!hit) return;
    const turn = hit.ra !== null && Math.abs(Math.sin(hit.ra - ang)) > 0.72, half = (turn ? w : d) / 2;
    const e = Math.min(30, Math.max(2.2, hit.e)), h = Math.min(half * 1.6, Math.max(0.3, hit.h)); // Dach höchstens 58° steil
    M.houseH.push([i, Math.round(e * 10), Math.round(h * 10), turn ? 1 : 0]);
  });
  fs.writeFileSync(f, JSON.stringify(M));
  const med = (l) => l.sort((a, b) => a - b)[l.length >> 1] / 10;
  console.log('▶', R.name, '· Haushöhen', M.houseH.length, 'von', M.buildings.length, '· Traufe', med(M.houseH.map((q) => q[1])), 'm · Dach', med(M.houseH.map((q) => q[2])), 'm (Median)');
}
// ---------- Dachfarben nach dem Luftbild ----------
// Farbklasse je Haus aus den amtlichen Luftbildern (DOP20 des LGL, „LGL, www.lgl-bw.de, dl-de/by-2-0“), Regionen mit `lod2`.
// Ergebnis M.dach: ein Zeichen je Haus in M.buildings (Klassen siehe DACH in public/js/data.js, 0 = unbekannt). Gemessen wird
// auf der helleren Dachhälfte: Die Schattenseite wäre überall bräunlich dunkel.
function dachKlasse(P) {
  if (P.length < 12) return 0;
  const hell = P.map((q) => [q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11, q]).sort((a, b) => a[0] - b[0]), n = hell.length;
  const L = hell.slice(n >> 1, Math.max((n >> 1) + 1, Math.floor(n * 0.92))).map((q) => q[1]), [r, g, b] = [0, 1, 2].map((k) => L.reduce((s, q) => s + q[k], 0) / L.length), v = (r + g + b) / 3;
  if (g > r + 6 && g > b + 6) return v < 95 ? 0 : 10; // Bäume darüber | begrüntes Dach
  const c = (r - b) / v, t = (r - g) / v;
  if (c > 0.42 && t > 0.2) return v > 150 ? 1 : v > 112 ? 2 : 3;
  if (c > 0.27 && t > 0.12) return v > 120 ? 2 : 3;
  if (c > 0.12) return v > 135 ? 5 : 4;
  if (c < -0.1 && v > 105) return 9;
  return v < 98 ? 6 : v < 160 ? 7 : 8;
}
// Quellenangabe für die Daten des LGL (Pflicht nach dl-de/by-2-0), je nachdem was die Karte davon enthält
function lglQuelle(M) {
  const t = [M.fels && 'Felsen (DGM1)', M.houseH && 'Haushöhen (LoD2)', M.dach && 'Dachfarben (DOP20)', M.formen && 'Hausformen (LoD2, DOM1, DOP20)', M.bodenV && 'Straßen, Gärten und Bäume der Orte (ALKIS, DOM1, DOP20)'].filter(Boolean);
  M.attribution = M.attribution.split(/ · (?:Felsen|Haushöhen|Dachfarben|Hausformen)/)[0] + (t.length ? ' · ' + t.join(', ') + ': LGL Baden-Württemberg, www.lgl-bw.de, dl-de/by-2-0' : '');
}
async function refreshRoofs(R) {
  if (!R.lod2) return;
  const f = path.join(OUT, R.id + '.json'), M = JSON.parse(fs.readFileSync(f)), P = proj(R), KA = 1000, T = new Map();
  const E = M.buildings.map(([x, z]) => toUtm32(...P.ll(x, z))), need = new Set(E.map(([e, n]) => Math.floor(e / KA) + '_' + Math.floor(n / KA)));
  const url = (e, n) => 'https://owsproxy.lgl-bw.de/owsproxy/ows/WMS_LGL-BW_ATKIS_DOP_20_C?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=IMAGES_DOP_20_RGB&STYLES=&CRS=EPSG:25832&FORMAT=image/png&WIDTH=1000&HEIGHT=1000&BBOX=' + [e * KA, n * KA, (e + 1) * KA, (n + 1) * KA].join(',');
  const list = [...need]; let at = 0;
  await Promise.all([0, 1, 2].map(async () => { while (at < list.length) { const k = list[at++], [e, n] = k.split('_').map(Number); try { T.set(k, decodePNG(await cached('dop_' + k + '.png', () => get(url(e, n))))); } catch (err) { console.log('  Luftbild', k, 'fehlt:', err.message); } } }));
  const px = (e, n) => { const i = Math.floor(e / KA), j = Math.floor(n / KA), t = T.get(i + '_' + j); if (!t) return null; const o = ((t.h - 1 - Math.floor(n - j * KA)) * t.w + Math.floor(e - i * KA)) * t.bpp; return [t.data[o], t.data[o + 1], t.data[o + 2]]; };
  M.dach = M.buildings.map(([, , w, d, ang], i) => {
    const c = Math.cos(ang), s = Math.sin(ang), Q = [], a = Math.max(1, w / 2 - 1), b = Math.max(1, d / 2 - 1);
    for (let u = -a; u <= a; u++) for (let v = -b; v <= b; v++) { const q = px(E[i][0] + u * c - v * s, E[i][1] - (u * s + v * c)); if (q) Q.push(q); } // z läuft nach Süden
    return dachKlasse(Q).toString(36);
  }).join('');
  lglQuelle(M); fs.writeFileSync(f, JSON.stringify(M));
  const z = {}; for (const q of M.dach) z[q] = (z[q] || 0) + 1; console.log('▶', R.name, '· Dachfarben', JSON.stringify(z));
}
// ---------- Felsen nach dem Geländemodell ----------
// Echte Konturen der Felsen aus dem Digitalen Geländemodell DGM1 (1-m-Raster aus Laserbefliegung; Datenquelle: LGL,
// www.lgl-bw.de, dl-de/by-2-0). R.dgm nennt die 2-km-Kacheln (UTM 32, wie bei lod2). Das 50-m-Raster M.heights bleibt,
// wie es ist; M.fels beschreibt je Rasterfeld mit Fels (und einem Ring darum), wie weit das echte Gelände davon abweicht:
//   q: Stufe in m, n: Zahl der Felder, c: base64, je Feld vier Bit im Raster (hn − 1)² (0 = keins, sonst Klasse mit
//   FELS_R[k] Teilen je Feldseite), d: base64, je Feld (R + 1)² Werte, vorhergesagt aus den Nachbarn (wie JPEG-LS) und
//   als Rice-Zahlen abgelegt. Lesen: Maps.felsRead (maps.js). Zum Rand hin laufen die Werte auf 0 aus.
// Klassen: 1 Flusslauf (das alte Raster legt ihn in Engstellen 10–20 m zu hoch), 2 Ring um Fels, 3 und 4 Fels.
const FELS_R = [0, 4, 8, 16, 32];
function dgmSampler(list) {
  const T = new Map();
  const load = async (e, n) => {
    const parts = {};
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const f = path.join(CACHE, 'dgm1_' + (e + a) + '_' + (n + b) + '.u16'); if (fs.existsSync(f)) parts[(e + a) + '_' + (n + b)] = new Uint16Array(new Uint8Array(fs.readFileSync(f)).buffer); }
    if (Object.keys(parts).length < 4) {
      const zip = await get('https://opengeodata.lgl-bw.de/data/dgm/dgm1_32_' + e + '_' + n + '_2_bw.zip');
      for (const [name, read] of unzip(zip)) {
        if (!/\.xyz$/i.test(name)) continue; // daneben liegen Textdateien mit Hinweisen
        const t = read(); let i = 0;
        const num = () => { while (t[i] <= 32) i++; let v = 0, d = 0, q = 1; for (; i < t.length; i++) { const c = t[i]; if (c === 46) d = 1; else if (c >= 48 && c <= 57) { v = v * 10 + c - 48; if (d) q *= 10; } else break; } return v / q; };
        while (i < t.length - 3) {
          const x = num(), y = num(), z = num(), kx = Math.floor(x / 1000), ky = Math.floor(y / 1000), k = kx + '_' + ky;
          (parts[k] = parts[k] || new Uint16Array(1e6))[Math.floor(y - ky * 1000) * 1000 + Math.floor(x - kx * 1000)] = Math.round(z * 40);
          while (i < t.length && t[i] <= 32) i++;
        }
      }
      for (const k in parts) fs.writeFileSync(path.join(CACHE, 'dgm1_' + k + '.u16'), Buffer.from(parts[k].buffer));
    }
    for (const k in parts) T.set(k, parts[k]);
  };
  // zuletzt benutzte Kachel merken: die Punkte liegen meist dicht beieinander
  let lk = -1, lt = null;
  const px = (e, n) => { const kx = Math.floor(e / 1000), ky = Math.floor(n / 1000), k = kx * 1e5 + ky; if (k !== lk) { lk = k; lt = T.get(kx + '_' + ky) || null; } return lt ? lt[(n - ky * 1000) * 1000 + e - kx * 1000] / 40 || NaN : NaN; };
  return {
    async load() { for (const k of list) { const [e, n] = k.split('_').map(Number); await load(e, n); } },
    at(E, N) { const x = E - 0.5, y = N - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; return (px(i, j) * (1 - a) + px(i + 1, j) * a) * (1 - b) + (px(i, j + 1) * (1 - a) + px(i + 1, j + 1) * a) * b; },
  };
}
function toUtm32(la, lo) { // Umkehrung von utm32
  const A = 6378137, F = 1 / 298.257222101, K0 = 0.9996, E2 = F * (2 - F), EP = E2 / (1 - E2), p = la * Math.PI / 180, l = (lo - 9) * Math.PI / 180, N = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = EP * Math.cos(p) ** 2, a = l * Math.cos(p);
  const M = A * ((1 - E2 / 4 - 3 * E2 * E2 / 64 - 5 * E2 ** 3 / 256) * p - (3 * E2 / 8 + 3 * E2 * E2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * p) + (15 * E2 * E2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * p) - (35 * E2 ** 3 / 3072) * Math.sin(6 * p));
  return [5e5 + K0 * N * (a + (1 - T + C) * a ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP) * a ** 5 / 120), K0 * (M + N * Math.tan(p) * (a * a / 2 + (5 - T + 9 * C + 4 * C * C) * a ** 4 / 24))];
}
const DEPS = { OUT, CACHE, proj, cached, get, unzip, utm32, toUtm32, decodePNG, lglQuelle, overpass };
const boden = async (R) => { await require('./boden')(R, { ...DEPS, dgmSampler }); await require('./rand').refreshRand(R, DEPS); await require('./hecken').refreshHecken(R, DEPS); await require('./frei').refreshFrei(R, DEPS); };
const formen = (R) => require('./formen')(R, { OUT, proj, cached, get, unzip, utm32, toUtm32, decodePNG, lglQuelle });
async function refreshRocks(R) {
  if (!R.dgm) return;
  const f = path.join(OUT, R.id + '.json'), M = JSON.parse(fs.readFileSync(f)), P = proj(R), S = dgmSampler(R.dgm); await S.load();
  const n = M.hn, nc = n - 1, cs = R.world / nc, hb = Buffer.from(M.heights, 'base64'), H = (k) => hb.readUInt16LE(k * 2) / 4;
  const h = (x, z) => S.at(...toUtm32(...P.ll(x, z)));
  // Klasse je Feld: Anteil steiler Fläche (über 54°) und Höhenunterschied; dazu die in OSM eingetragenen Felskanten
  const cls = new Uint8Array(nc * nc), osm = new Uint8Array(nc * nc);
  for (const c of M.cliffs || []) for (let k = 0; k + 3 < c.length; k += 2) { const L = Math.hypot(c[k + 2] - c[k], c[k + 3] - c[k + 1]); for (let s = 0; s <= L; s += 8) { const i = Math.floor((c[k] + (c[k + 2] - c[k]) * s / L) / cs), j = Math.floor((c[k + 1] + (c[k + 3] - c[k + 1]) * s / L) / cs); if (i >= 0 && j >= 0 && i < nc && j < nc) osm[j * nc + i] = 1; } }
  for (let j = 2; j < nc - 2; j++) for (let i = 2; i < nc - 2; i++) {
    let c = 0, mn = Infinity, mx = -Infinity, ok = true;
    for (let b = 0; b < 14 && ok; b++) for (let a = 0; a < 14; a++) {
      const x = (i + (a + 0.5) / 14) * cs, z = (j + (b + 0.5) / 14) * cs, y = h(x, z), g = Math.hypot(h(x + 1.5, z) - h(x - 1.5, z), h(x, z + 1.5) - h(x, z - 1.5)) / 3;
      if (isNaN(g)) { ok = false; break; }
      mn = Math.min(mn, y); mx = Math.max(mx, y); if (g > 1.4) c++;
    }
    if (!ok) continue;
    c = mx - mn > 12 ? c / 196 : 0; cls[j * nc + i] = c >= 0.13 ? 4 : c >= 0.05 || (osm[j * nc + i] && c >= 0.02) ? 3 : 0;
  }
  // Orte mit genauem Gelände (R.fein: [Breite, Länge, Halbmesser]): wie die Felder um einen Fels, damit Terrassen, Burgfelsen und Höfe
  // unter den nach Fotos gebauten Häusern auf der echten Höhe liegen
  for (const [la, lo, r] of R.fein || []) { const [X, Z] = P.xz(la, lo); for (let j = 3; j < nc - 3; j++) for (let i = 3; i < nc - 3; i++) if (!cls[j * nc + i] && Math.hypot((i + 0.5) * cs - X, (j + 0.5) * cs - Z) < r && !isNaN(h((i + 0.5) * cs, (j + 0.5) * cs))) cls[j * nc + i] = 2; }
  // Städte (R.feinStadt, ebenso [Breite, Länge, Halbmesser]): dort alle Felder, in denen ein Haus steht
  for (const [la, lo, r] of R.feinStadt || []) { const [X, Z] = P.xz(la, lo); for (const [x, z] of M.buildings) { const i = Math.floor(x / cs), j = Math.floor(z / cs), k = j * nc + i; if (i > 2 && j > 2 && i < nc - 3 && j < nc - 3 && !cls[k] && Math.hypot(x - X, z - Z) < r && !isNaN(h((i + 0.5) * cs, (j + 0.5) * cs))) cls[k] = 2; } }
  const ring = cls.slice(); let holes = 0;
  for (let j = 1; j < nc - 1; j++) for (let i = 1; i < nc - 1; i++) { if (cls[j * nc + i]) continue; let o = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (cls[(j + b) * nc + i + a]) o = 1; if (o) { if (isNaN(h((i + 0.5) * cs, (j + 0.5) * cs))) holes++; ring[j * nc + i] = 2; } }
  // Gewicht je Rasterecke: am Fels 1, wenn alle vier Felder um sie dazugehören, sonst 0 (dort liegt das alte Gelände)
  const wt = new Float32Array(n * n), okC = (i, j) => { for (let b = -1; b < 1; b++) for (let a = -1; a < 1; a++) if (isNaN(h((i + a + 0.5) * cs, (j + b + 0.5) * cs)) || isNaN(h((i + a + 0.1) * cs, (j + b + 0.1) * cs)) || isNaN(h((i + a + 0.9) * cs, (j + b + 0.9) * cs))) return false; return true; };
  for (let j = 1; j < nc; j++) for (let i = 1; i < nc; i++) wt[j * n + i] = ring[(j - 1) * nc + i - 1] && ring[(j - 1) * nc + i] && ring[j * nc + i - 1] && ring[j * nc + i] ? 1 : 0;
  // Fluss (ab 10 m Breite): bis 60 m neben der Mitte ganz auf echter Höhe, dann über rund 130 m auslaufend
  for (const r of M.rivers || []) if (r.w >= 10) for (let k = 0; k + 1 < r.p.length; k++) {
    const [ax, az] = r.p[k], [bx, bz] = r.p[k + 1], L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, D = 190;
    for (let j = Math.max(3, Math.floor((Math.min(az, bz) - D) / cs)); j <= Math.min(nc - 3, Math.ceil((Math.max(az, bz) + D) / cs)); j++) for (let i = Math.max(3, Math.floor((Math.min(ax, bx) - D) / cs)); i <= Math.min(nc - 3, Math.ceil((Math.max(ax, bx) + D) / cs)); i++) {
      const x = i * cs, z = j * cs, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2)), d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t), w = Math.min(1, (D - d) / (D - 60));
      if (w > wt[j * n + i] && okC(i, j)) wt[j * n + i] = w;
    }
  }
  for (let j = 1; j < nc - 1; j++) for (let i = 1; i < nc - 1; i++) if (!ring[j * nc + i] && (wt[j * n + i] || wt[j * n + i + 1] || wt[(j + 1) * n + i] || wt[(j + 1) * n + i + 1])) ring[j * nc + i] = 1;
  const W = (i, j) => wt[j * n + i];
  // Neben Straßen: Das Raster (3–6 m) trifft eine Stützmauer oder Böschung mal oben, mal unten und ragte in Zacken auf die Fahrbahn.
  // Darum bleiben Punkte auf der Fahrbahn höchstens 8 % und bis 3,5 m daneben höchstens 25 % über oder unter ihrem Rand
  const GS = 64, gr = new Map(); for (const o of M.roads) if (o.w >= 5) for (let k = 0; k + 1 < o.p.length; k++) { const [ax, az] = o.p[k], [bx, bz] = o.p[k + 1], e = [ax, az, bx, bz, o.w / 2]; for (let j = Math.floor((Math.min(az, bz) - 9) / GS); j <= Math.floor((Math.max(az, bz) + 9) / GS); j++) for (let i = Math.floor((Math.min(ax, bx) - 9) / GS); i <= Math.floor((Math.max(ax, bx) + 9) / GS); i++) { const k2 = j * 4096 + i; if (!gr.has(k2)) gr.set(k2, []); gr.get(k2).push(e); } }
  const hs = (x, z) => {
    const y = h(x, z), L = gr.get(Math.floor(z / GS) * 4096 + Math.floor(x / GS)); if (!L || isNaN(y)) return y;
    let bd = 99, b = null; for (const e of L) { const dx = e[2] - e[0], dz = e[3] - e[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - e[0]) * dx + (z - e[1]) * dz) / l2)), px = e[0] + dx * t, pz = e[1] + dz * t, d = Math.hypot(x - px, z - pz) - e[4]; if (d < bd) { bd = d; b = [px, pz, dx / Math.sqrt(l2), dz / Math.sqrt(l2), e[4]]; } }
    if (bd > 3.5) return y; const [px, pz, c, v, hw] = b, m = h(px, pz), st = Math.abs(h(px + c * 3, pz + v * 3) - h(px - c * 3, pz - v * 3)) / 6; if (!(st < 0.2)) return y; // Tunnel und Brücken nicht
    const g = 0.08 * Math.min(bd + hw, hw) + 0.25 * Math.max(0, bd) + 0.05; return Math.max(m - g, Math.min(m + g, y));
  };
  // Rice-Zahlen mit laufend angepasster Länge
  const bits = []; let cur = 0, nb = 0; const bit = (v) => { cur = cur << 1 | v; if (++nb === 8) { bits.push(cur); cur = 0; nb = 0; } };
  const q = 0.2, code = new Uint8Array(Math.ceil(nc * nc / 2)), cnt = [0, 0, 0, 0, 0];
  for (let j = 0; j < nc; j++) for (let i = 0; i < nc; i++) {
    const cl = ring[j * nc + i]; if (!cl) continue;
    code[(j * nc + i) >> 1] |= cl << ((j * nc + i) & 1) * 4; cnt[cl]++;
    const r = FELS_R[cl], V = new Int32Array((r + 1) * (r + 1)), k = j * n + i, h00 = H(k), h10 = H(k + 1), h01 = H(k + n), h11 = H(k + n + 1), w00 = W(i, j), w10 = W(i + 1, j), w01 = W(i, j + 1), w11 = W(i + 1, j + 1);
    let mean = 4;
    for (let b = 0; b <= r; b++) for (let a = 0; a <= r; a++) {
      const u = a / r, v = b / r, bl = (p, s, t, o) => (p * (1 - u) + s * u) * (1 - v) + (t * (1 - u) + o * u) * v, w0 = bl(w00, w10, w01, w11), w = w0 * w0 * (3 - 2 * w0), t = w > 0 ? hs((i + u) * cs, (j + v) * cs) : 0;
      const val = w > 0 && !isNaN(t) ? Math.round(w * (t - bl(h00, h10, h01, h11)) / q) : 0, o = b * (r + 1) + a; V[o] = val;
      const L = a ? V[o - 1] : 0, U = b ? V[o - r - 1] : 0, UL = a && b ? V[o - r - 2] : 0, pr = !a ? U : !b ? L : UL >= Math.max(L, U) ? Math.min(L, U) : UL <= Math.min(L, U) ? Math.max(L, U) : L + U - UL;
      const e = val - pr, z = e >= 0 ? 2 * e : -2 * e - 1; let rk = 0; while (rk < 12 && 1 << rk + 1 < mean) rk++; // Teiler aus dem Mittel der letzten Werte
      let hi = z >> rk; if (hi > 23) { for (let m = 0; m < 24; m++) bit(1); for (let m = 15; m >= 0; m--) bit(z >> m & 1); } else { while (hi--) bit(1); bit(0); for (let m = rk - 1; m >= 0; m--) bit(z >> m & 1); }
      mean += (z * 1.4 + 0.6 - mean) * 0.125;
    }
  }
  while (nb) bit(0);
  const before = fs.statSync(f).size;
  M.fels = { q, n: cnt[1] + cnt[2] + cnt[3] + cnt[4], c: Buffer.from(code).toString('base64'), d: Buffer.from(bits).toString('base64') };
  lglQuelle(M);
  fs.writeFileSync(f, JSON.stringify(M));
  console.log('▶', R.name, '· Felsfelder', cnt[4], 'fein,', cnt[3], 'mittel,', cnt[2], 'Rand,', cnt[1], 'Fluss', holes ? '· ' + holes + ' Randfelder ohne DGM' : '', '·', Math.round(before / 1024), '→', Math.round(fs.statSync(f).size / 1024), 'KB');
}
async function refreshPeaks(R) {
  const f = path.join(OUT, R.id + '.json'), M = JSON.parse(fs.readFileSync(f)), P = proj(R);
  const [s, w, n, e] = P.bbox(0), bb = [s, w, n, e].map((v) => v.toFixed(5)).join(',');
  const buf = await cached('gipfel_' + R.id + '_' + R.world + '_' + R.lat + '_' + R.lon + '.json', () => overpass(`[out:json][timeout:120];(node["natural"="peak"](${bb});node["summit:cross"="yes"](${bb});node["man_made"="cross"](${bb});node["man_made"="summit_cross"](${bb}););out;`));
  const els = (JSON.parse(buf.toString()).elements || []).filter((el) => el.type === 'node' && el.tags);
  const xz = (el) => P.xz(el.lat, el.lon).map(Math.round);
  const peaks = els.filter((el) => el.tags.natural === 'peak').map((el) => { const [x, z] = xz(el); return { x, z, e: Math.round(parseFloat(el.tags.ele) || 0), c: el.tags['summit:cross'] === 'yes' ? 1 : 0, n: nameOf(el.tags, R) }; })
    .filter((p) => p.x > 30 && p.z > 30 && p.x < R.world - 30 && p.z < R.world - 30);
  // eigene Kreuz-Punkte: nur ausdrückliche Gipfelkreuze (ein man_made=cross ohne summit:cross ist meist ein Wegkreuz)
  for (const el of els) {
    if (el.tags.natural === 'peak' || !(el.tags['summit:cross'] === 'yes' || el.tags.man_made === 'summit_cross')) continue;
    const [x, z] = xz(el); if (x < 30 || z < 30 || x > R.world - 30 || z > R.world - 30) continue;
    let best = null, bd = 200; for (const p of peaks) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
    if (best) best.c = 1; else peaks.push({ x, z, e: Math.round(parseFloat(el.tags.ele) || 0), c: 1, n: nameOf(el.tags, R) });
  }
  // Höhe aus dem Raster, wo OSM keine nennt (nur zum Sortieren)
  const b = Buffer.from(M.heights, 'base64'), cell = R.world / (HN - 1);
  const hAt = (x, z) => b.readUInt16LE((Math.min(HN - 1, Math.max(0, Math.round(z / cell))) * HN + Math.min(HN - 1, Math.max(0, Math.round(x / cell)))) * 2) / 4;
  peaks.sort((p, q) => (q.e || hAt(q.x, q.z)) - (p.e || hAt(p.x, p.z)));
  M.peaks = peaks.map((p) => [p.x, p.z, p.e, p.c, p.n]);
  fs.writeFileSync(f, JSON.stringify(M));
  console.log('▶', R.name, '· Gipfel', peaks.length, '· mit Kreuz', peaks.filter((p) => p.c).length, peaks.filter((p) => p.c).slice(0, 8).map((p) => p.n + ' ' + p.e).join(', '));
}

// Feldwege und Flur einer schon erzeugten Karte holen (--flur id …). Beides ist nur Bild (Bodentextur, Straßenband im
// Spiel) und landet in eigenen Feldern: M.roads und die Masken bleiben unverändert, denn die Baumliste der Spielstände
// hängt an ihnen (genTreesReal fragt Maps.onRoad und M.forest ab).
//   M.tracks = [[Güte, x0, z0, x1, z1, …], …]: Güte 1–3 (0 = unbekannt); highway=track (grade1–grade3 oder ohne Angabe)
//              und Zufahrten (highway=service ohne Unterart), vereinfacht auf 7 m, ab 100 m Länge
//   M.fields = [[Art, x0, z0, x1, z1, …], …]: Art 0 Wiese/Weide, 1 Acker, 2 Streuobst; Außenringe, vereinfacht auf 10 m, ab 1,5 ha
async function refreshLand(R) {
  const f = path.join(OUT, R.id + '.json'), M = JSON.parse(fs.readFileSync(f)), P = proj(R);
  delete M.tracks; delete M.fields;
  const before = JSON.stringify(M).length;
  const [s, w, n, e] = P.bbox(150), bb = [s, w, n, e].map((v) => v.toFixed(5)).join(',');
  const buf = await cached('flur_' + R.id + '_' + R.world + '_' + R.lat + '_' + R.lon + '.json', () => overpass(`[out:json][timeout:240];(
    way["highway"="track"](${bb}); way["highway"="service"][!"service"](${bb});
    way["landuse"~"^(meadow|farmland|orchard|grass)$"](${bb}); relation["landuse"~"^(meadow|farmland|orchard)$"](${bb});
  ); out geom;`));
  const els = JSON.parse(buf.toString()).elements || [];
  const xz = (g) => P.xz(g.lat, g.lon);
  const tracks = [];
  for (const el of els) {
    if (el.type !== 'way' || !el.tags || !el.geometry || !el.tags.highway || el.tags.tunnel === 'yes') continue;
    const tt = el.tags.tracktype || '', g = /^grade[123]$/.test(tt) ? +tt[5] : tt ? -1 : 0;
    if (g < 0) continue; // grade4/5: kaum sichtbare Wiesenwege
    for (const l of clipLine(el.geometry.map(xz), -150, R.world + 150)) {
      const p = simplifyLine(l, 7).map(([x, z]) => [Math.round(x), Math.round(z)]);
      let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (len >= 100) tracks.push([g, ...p.flat()]); // flach: Belag, dann x, z, x, z …
    }
  }
  // geschlossenen Ring vereinfachen: am weitesten entfernten Punkt teilen (simplifyLine braucht verschiedene Enden)
  const ringSimplify = (r) => {
    if (r.length < 4) return r;
    let far = 0, fd = 0; for (let i = 1; i < r.length; i++) { const d = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]); if (d > fd) { fd = d; far = i; } }
    return simplifyLine(r.slice(0, far + 1), 10).slice(0, -1).concat(simplifyLine(r.slice(far).concat([r[0]]), 10).slice(0, -1));
  };
  const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
  const KIND = { meadow: 0, grass: 0, farmland: 1, orchard: 2 };
  const fields = [];
  for (const el of els) {
    if (!el.tags || KIND[el.tags.landuse] === undefined) continue;
    const rings = el.type === 'way' && el.geometry ? [el.geometry.map(xz)]
      : el.type === 'relation' ? joinRings((el.members || []).filter((m) => m.type === 'way' && m.geometry && (m.role === 'outer' || m.role === '')).map((m) => m.geometry.map(xz))) : [];
    for (let r of rings) {
      if (r.length < 4) continue;
      let cx = 0, cz = 0; for (const [x, z] of r) { cx += x; cz += z; } cx /= r.length; cz /= r.length;
      if (cx < -100 || cz < -100 || cx > R.world + 100 || cz > R.world + 100) continue;
      r = ringSimplify(r);
      if (r.length < 3 || area(r) < 15000) continue;
      fields.push([KIND[el.tags.landuse], ...r.flatMap(([x, z]) => [Math.round(x), Math.round(z)])]);
    }
  }
  // höchstens 25 % mehr Kartendaten: sonst die kürzesten Wege und kleinsten Flurstücke weglassen (Wege bekommen 70 %)
  const tlen = (t) => { let l = 0; for (let i = 3; i + 1 < t.length; i += 2) l += Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]); return l; };
  const farea = (q) => area(Array.from({ length: (q.length - 1) / 2 }, (_, i) => [q[1 + i * 2], q[2 + i * 2]]));
  tracks.sort((a, b) => tlen(b) - tlen(a)); fields.sort((a, b) => farea(b) - farea(a));
  const sz = (o) => JSON.stringify(o).length + 1;
  let left = before * 0.25, tk = 0, fk = 0;
  for (let used = 0; tk < tracks.length && used + sz(tracks[tk]) <= left * 0.7; tk++) used += sz(tracks[tk]);
  for (let i = 0; i < tk; i++) left -= sz(tracks[i]);
  for (; fk < fields.length && sz(fields[fk]) <= left; fk++) left -= sz(fields[fk]);
  for (; tk < tracks.length && sz(tracks[tk]) <= left; tk++) left -= sz(tracks[tk]);
  if (tk < tracks.length || fk < fields.length) console.log('  gekürzt auf', tk, 'von', tracks.length, 'Wegen und', fk, 'von', fields.length, 'Flurstücken');
  tracks.length = tk; fields.length = fk;
  M.tracks = tracks; M.fields = fields;
  fs.writeFileSync(f, JSON.stringify(M));
  const after = fs.statSync(f).size;
  let tl = 0; for (const t of tracks) for (let i = 3; i + 1 < t.length; i += 2) tl += Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]);
  console.log('▶', R.name, '· Feldwege', tracks.length, '(' + Math.round(tl / 1000) + ' km) · Flurstücke', fields.length, '·', Math.round(before / 1024), '→', Math.round(after / 1024), 'KB (+' + Math.round((after / before - 1) * 100) + ' %)');
}
// Dateigrößen in index.json nachtragen (nach Teilabrufen, die eine fertige Karte ändern)
function refreshIndexSizes() {
  const fi = path.join(OUT, 'index.json'); if (!fs.existsSync(fi)) return;
  const idx = JSON.parse(fs.readFileSync(fi));
  for (const e of idx) { const f = path.join(OUT, e.id + '.json'); if (fs.existsSync(f)) e.size = fs.statSync(f).size; }
  fs.writeFileSync(fi, JSON.stringify(idx));
}

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2), ids = args.filter((a) => !a.startsWith('--'));
    if (args.includes('--flur')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await refreshLand(R); refreshIndexSizes(); return; }
    if (args.includes('--dach')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await refreshRoofs(R); refreshIndexSizes(); return; }
    if (args.includes('--formen')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await formen(R); refreshIndexSizes(); return; }
    if (args.includes('--hecken')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) { await require('./hecken').refreshHecken(R, DEPS); await require('./frei').refreshFrei(R, DEPS); } refreshIndexSizes(); return; }
    if (args.includes('--rand')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) { await require('./rand').refreshRand(R, DEPS); await require('./frei').refreshFrei(R, DEPS); } refreshIndexSizes(); return; }
    if (args.includes('--frei')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await require('./frei').refreshFrei(R, DEPS); refreshIndexSizes(); return; }
    if (args.includes('--boden')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await boden(R); refreshIndexSizes(); return; }
    if (args.includes('--hoehen')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await refreshHeights(R); refreshIndexSizes(); return; }
    if (args.includes('--konturen')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await refreshRocks(R); refreshIndexSizes(); return; }
    if (args.includes('--gipfel')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await refreshPeaks(R); return; }
    if (args.includes('--felsen')) { for (const R of REGIONS) if (ids.includes(R.id) && R.cliffs !== false) await refreshCliffs(R); return; }
    for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) { await build(R); await refreshPeaks(R); await refreshLand(R); await refreshHeights(R); await refreshRoofs(R); await formen(R); await boden(R); await refreshRocks(R); } // Gipfel, Feldwege, Flur, Haushöhen und Felskonturen gleich mit (eigene Abfragen)
    // Übersicht für das Spiel
    const idx = REGIONS.filter((R) => !R.hidden && fs.existsSync(path.join(OUT, R.id + '.json'))).map((R) => {
      const M = JSON.parse(fs.readFileSync(path.join(OUT, R.id + '.json')));
      return { id: R.id, name: R.name, sub: R.sub, world: R.world, town: M.town.name, hmin: M.hmin, hmax: M.hmax, lifts: M.lifts.length, size: fs.statSync(path.join(OUT, R.id + '.json')).size };
    });
    fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(idx));
  })().catch((e) => { console.error(e); process.exit(1); });
}
Object.assign(DEPS, { dgmSampler });
module.exports = { DEPS, REGIONS };
