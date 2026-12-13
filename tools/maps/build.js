// Erzeugt die Kartendaten echter Gebiete für Pistengaudi (einmalig ausführen, Ergebnis liegt in public/data/maps/).
// Quellen: Höhen – AWS Terrain Tiles (Terrarium; u. a. SRTM, Copernicus/EU-DEM, Landesmodelle),
//          Wald, Gewässer, Straßen, Gebäude, Orte, Lifte – © OpenStreetMap-Mitwirkende (ODbL) über die Overpass-API.
// Aufruf: node tools/maps/build.js [id ...]   ·   nur Felswände einer fertigen Karte neu: node tools/maps/build.js --felsen donautal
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
    const req = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: body ? 'POST' : 'GET', headers: { 'User-Agent': 'pistengaudi-mapbuilder/1.0', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) } }, (r) => {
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
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12]) throw new Error('PNG-Format nicht unterstützt'); }
    else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : ct === 0 ? 1 : 0; if (!bpp) throw new Error('PNG-Farbtyp ' + ct);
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
  return { w, h, bpp, data: out };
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
      const b = execFileSync('curl', ['-sS', '-m', '300', '-A', 'pistengaudi-mapbuilder/1.0', '--data-binary', '@' + qf, '-H', 'Content-Type: application/x-www-form-urlencoded', url], { maxBuffer: 1 << 30 });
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

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2), ids = args.filter((a) => !a.startsWith('--'));
    if (args.includes('--gipfel')) { for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) await refreshPeaks(R); return; }
    if (args.includes('--felsen')) { for (const R of REGIONS) if (ids.includes(R.id) && R.cliffs !== false) await refreshCliffs(R); return; }
    for (const R of REGIONS) if (!ids.length || ids.includes(R.id)) { await build(R); await refreshPeaks(R); } // Gipfel gleich mit (eigene kleine Abfrage)
    // Übersicht für das Spiel
    const idx = REGIONS.filter((R) => !R.hidden && fs.existsSync(path.join(OUT, R.id + '.json'))).map((R) => {
      const M = JSON.parse(fs.readFileSync(path.join(OUT, R.id + '.json')));
      return { id: R.id, name: R.name, sub: R.sub, world: R.world, town: M.town.name, hmin: M.hmin, hmax: M.hmax, lifts: M.lifts.length, size: fs.statSync(path.join(OUT, R.id + '.json')).size };
    });
    fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(idx));
  })().catch((e) => { console.error(e); process.exit(1); });
}
