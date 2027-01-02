'use strict';
// Allgemeine Hilfsfunktionen (Zufall, Rauschen, Formatierung)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = Math.random;
const rndInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function mulberry32(seed) {
  let s = seed >>> 0 || 1;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Benchmark (?bench=1): fester Zufall, damit jeder Lauf gleich aussieht
if (typeof location !== 'undefined' && /[?&]bench=1/.test(location.search)) Math.random = mulberry32(20261208);

// Deterministischer Hash -> 0..1
function hash01(a, b, c) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Value-Noise mit Oktaven
function makeNoise(seed) {
  const r = mulberry32(seed);
  const val = new Float32Array(256);
  for (let i = 0; i < 256; i++) val[i] = r();
  const perm = new Uint8Array(512);
  const p = []; for (let i = 0; i < 256; i++) p.push(i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const v = (ix, iy) => val[perm[(perm[ix & 255] + (iy & 255)) & 511]];
  function n2(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = v(ix, iy), b = v(ix + 1, iy), c = v(ix, iy + 1), d = v(ix + 1, iy + 1);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  }
  function fbm(x, y, oct = 4) {
    let amp = 0.5, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) { s += amp * n2(x * f, y * f); n += amp; amp *= 0.5; f *= 2.03; }
    return s / n;
  }
  // fbm für eine ganze Zeile: aus[i] = fbm(X[i], y, oct); die vier Eckwerte gelten, solange die Punkte im selben Feld liegen
  function zeile(X, y, oct, aus) {
    let amp = 0.5, f = 1, n = 0; aus.fill(0);
    for (let o = 0; o < oct; o++) {
      const Y = y * f, iy = Math.floor(Y), fy = Y - iy, uy = fy * fy * (3 - 2 * fy); let jx = NaN, a = 0, b = 0, c = 0, d = 0;
      for (let i = 0; i < X.length; i++) {
        const x = X[i] * f, ix = Math.floor(x), fx = x - ix, ux = fx * fx * (3 - 2 * fx);
        if (ix !== jx) { jx = ix; a = v(ix, iy); b = v(ix + 1, iy); c = v(ix, iy + 1); d = v(ix + 1, iy + 1); }
        aus[i] += amp * lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
      }
      n += amp; amp *= 0.5; f *= 2.03;
    }
    for (let i = 0; i < X.length; i++) aus[i] /= n;
  }
  return { n2, fbm, zeile };
}

const NF = new Intl.NumberFormat('de-DE');
function fmtNum(n) { return NF.format(Math.round(n)); }
function fmtMoney(n) {
  if (!isFinite(n)) return '∞';
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Mio €';
  return NF.format(Math.round(n)) + ' €';
}
function fmtTime(min) {
  const h = Math.floor(min / 60) % 24, m = Math.floor(min % 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Bresenham zwischen zwei Kacheln (8er-Nachbarschaft)
function lineTiles(x0, y0, x1, y1) {
  const out = [];
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    out.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return out;
}

// Speicherzugriff abgesichert (z. B. in Sandbox-iframes)
const Store = {
  ok() { try { const k = '__t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } },
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* egal */ } },
};
