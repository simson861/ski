'use strict';
// Prozedurale Grafiken: Bäume, Gebäude, Lifte, Skifahrer (Weltpixel, isometrisch)

const C = {
  woodL: '#a06a43', woodR: '#7b4c2f', woodD: '#4e2f1c', snow: '#f7fafd', snowS: '#d6e1ee', snowD: '#bccbde',
  stoneL: '#aaa9ad', stoneR: '#88878e', win: '#ffd37a', winD: '#c98d3a', red: '#d6453a', cream: '#f1e7d4', creamR: '#d8cbb3',
  green: '#2e6a4a', greenL: '#3f8a60', metal: '#7d8794', metalD: '#535c68', dark: '#2a2a33',
};

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f >= 1) { r += (255 - r) * (f - 1); g += (255 - g) * (f - 1); b += (255 - b) * (f - 1); } else { r *= f; g *= f; b *= f; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}

// Isometrische Projektion lokal (x,y in Kacheln, z in Pixeln)
const ix = (x, y) => (x - y) * (TW / 2);
const iy = (x, y, z) => (x + y) * (TH / 2) - z;

function poly(ctx, pts, fill, stroke, lw) {
  ctx.beginPath();
  ctx.moveTo(ix(pts[0][0], pts[0][1]), iy(pts[0][0], pts[0][1], pts[0][2]));
  for (let i = 1; i < pts.length; i++) ctx.lineTo(ix(pts[i][0], pts[i][1]), iy(pts[i][0], pts[i][1], pts[i][2]));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}
function box(ctx, x, y, z, w, d, h, top, left, right, edge) {
  poly(ctx, [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], left, edge, 0.8);
  poly(ctx, [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], right, edge, 0.8);
  if (top) poly(ctx, [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], top, edge, 0.8);
}
// Satteldach; alongX: First parallel zur x-Achse
function roof(ctx, x, y, z, w, d, rh, alongX, cFront, cBack, cGable, o = 0.12) {
  const e = '#00000022';
  if (alongX) {
    const m = y + d / 2;
    poly(ctx, [[x - o, y - o, z], [x + w + o, y - o, z], [x + w + o, m, z + rh], [x - o, m, z + rh]], cBack, e);
    poly(ctx, [[x + w, y, z], [x + w, y + d, z], [x + w, m, z + rh]], cGable, e);
    poly(ctx, [[x - o, m, z + rh], [x + w + o, m, z + rh], [x + w + o, y + d + o, z - 2], [x - o, y + d + o, z - 2]], cFront, e);
  } else {
    const m = x + w / 2;
    poly(ctx, [[x - o, y - o, z], [x - o, y + d + o, z], [m, y + d + o, z + rh], [m, y - o, z + rh]], cBack, e);
    poly(ctx, [[x, y + d, z], [x + w, y + d, z], [m, y + d, z + rh]], cGable, e);
    poly(ctx, [[m, y - o, z + rh], [m, y + d + o, z + rh], [x + w + o, y + d + o, z - 2], [x + w + o, y - o, z - 2]], cFront, e);
  }
}
// Fenster auf linker (y+d) Fläche
function winL(ctx, x, y, z, w, h, col = C.win) {
  poly(ctx, [[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]], col, C.woodD, 0.8);
}
function winR(ctx, x, y, z, d, h, col = C.win) {
  poly(ctx, [[x, y, z], [x, y + d, z], [x, y + d, z + h], [x, y, z + h]], col, C.woodD, 0.8);
}
function ellipse(ctx, x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }

// ---------- Sprite-Cache ----------
const SpriteCache = new Map();
function scaleBucket(s) {
  const B = [0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 2.8];
  let best = B[0];
  for (const b of B) if (Math.abs(Math.log(b / s)) < Math.abs(Math.log(best / s))) best = b;
  return best;
}
// bounds: [minX, minY, maxX, maxY] in Weltpixeln relativ zum Anker
function sprite(key, scale, bounds, fn) {
  const k = key + '@' + scale;
  let sp = SpriteCache.get(k);
  if (sp) return sp;
  const [x0, y0, x1, y1] = bounds;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil((x1 - x0) * scale));
  cv.height = Math.max(1, Math.ceil((y1 - y0) * scale));
  const ctx = cv.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
  ctx.lineJoin = 'round';
  fn(ctx);
  sp = { cv, x0, y0, w: x1 - x0, h: y1 - y0 };
  SpriteCache.set(k, sp);
  if (SpriteCache.size > 900) { const first = SpriteCache.keys().next().value; SpriteCache.delete(first); }
  return sp;
}
function drawSprite(ctx, sp, x, y, alpha) {
  if (alpha !== undefined && alpha < 1) { ctx.globalAlpha = alpha; ctx.drawImage(sp.cv, x + sp.x0, y + sp.y0, sp.w, sp.h); ctx.globalAlpha = 1; }
  else ctx.drawImage(sp.cv, x + sp.x0, y + sp.y0, sp.w, sp.h);
}

// ---------- Bäume ----------
function drawTree(ctx, v, sc) {
  const h = 44 * sc, w = 15 * sc;
  ellipse(ctx, 2, 1, w * 0.9, w * 0.4, 'rgba(70,90,140,0.22)');
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(-1.6 * sc, -6 * sc, 3.2 * sc, 7 * sc);
  const tiers = 3;
  const dark = v % 2 ? '#2b5e44' : '#24553d', light = v % 2 ? '#3d7d5a' : '#356f50';
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers;
    const by = -5 * sc - f * h * 0.78, ty = by - h * 0.42;
    const ww = w * (1 - f * 0.55);
    ctx.beginPath(); ctx.moveTo(-ww, by); ctx.lineTo(0, ty); ctx.lineTo(ww, by); ctx.closePath();
    ctx.fillStyle = dark; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-ww, by); ctx.lineTo(0, ty); ctx.lineTo(0, by + 1); ctx.closePath();
    ctx.fillStyle = light; ctx.fill();
    // Schnee
    ctx.beginPath(); ctx.moveTo(-ww * 0.55, by - (by - ty) * 0.42); ctx.lineTo(0, ty); ctx.lineTo(ww * 0.55, by - (by - ty) * 0.42);
    ctx.quadraticCurveTo(ww * 0.2, by - (by - ty) * 0.3, 0, by - (by - ty) * 0.38);
    ctx.quadraticCurveTo(-ww * 0.25, by - (by - ty) * 0.3, -ww * 0.55, by - (by - ty) * 0.42);
    ctx.fillStyle = '#f4f8fd'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-ww, by); ctx.quadraticCurveTo(-ww * 0.5, by - 3 * sc, 0, by - 1); ctx.quadraticCurveTo(ww * 0.4, by - 2.5 * sc, ww, by);
    ctx.strokeStyle = '#eef3fa'; ctx.lineWidth = 1.6 * sc; ctx.stroke();
  }
}
function treeSprite(v, scale) {
  const sc = 0.75 + (v % 4) * 0.12;
  return sprite('tree' + v, scale, [-14 * sc - 2, -50 * sc, 16 * sc + 2, 6], (c) => drawTree(c, v, sc));
}

// ---------- Gebäude ----------
// Jede Funktion zeichnet ab Anker (0,0,0) = hintere Ecke der Grundfläche
const BDRAW = {
  huette(ctx) {
    box(ctx, 0.25, 0.25, 0, 1.5, 1.4, 24, null, C.woodL, C.woodR, C.woodD);
    // Balkenlinien
    ctx.strokeStyle = '#00000025'; ctx.lineWidth = 0.8;
    for (let k = 4; k < 24; k += 5) {
      ctx.beginPath(); ctx.moveTo(ix(0.25, 1.65), iy(0.25, 1.65, k)); ctx.lineTo(ix(1.75, 1.65), iy(1.75, 1.65, k)); ctx.lineTo(ix(1.75, 0.25), iy(1.75, 0.25, k)); ctx.stroke();
    }
    winL(ctx, 0.45, 1.65, 9, 0.3, 9); winL(ctx, 1.25, 1.65, 9, 0.3, 9);
    poly(ctx, [[0.85, 1.65, 0], [1.1, 1.65, 0], [1.1, 1.65, 15], [0.85, 1.65, 15]], C.woodD);
    winR(ctx, 1.75, 0.6, 9, 0.35, 9); winR(ctx, 1.75, 1.15, 9, 0.3, 9);
    // Fensterläden
    poly(ctx, [[0.38, 1.65, 9], [0.45, 1.65, 9], [0.45, 1.65, 18], [0.38, 1.65, 18]], C.red);
    poly(ctx, [[0.75, 1.65, 9], [0.82, 1.65, 9], [0.82, 1.65, 18], [0.75, 1.65, 18]], C.red);
    box(ctx, 1.25, 0.45, 30, 0.18, 0.18, 18, '#7b6f6a', '#9a8d86', '#7b6f6a');
    roof(ctx, 0.25, 0.25, 24, 1.5, 1.4, 20, true, C.snow, C.snowS, C.woodR, 0.16);
    // Bank & Schild
    box(ctx, 0.3, 1.85, 0, 0.5, 0.1, 5, C.woodL, C.woodL, C.woodR);
    box(ctx, 1.5, 1.85, 0, 0.04, 0.04, 14, C.woodD, C.woodD, C.woodD);
    poly(ctx, [[1.35, 1.89, 12], [1.75, 1.89, 12], [1.75, 1.89, 18], [1.35, 1.89, 18]], '#f6e7c1', C.woodD);
  },
  restaurant(ctx) {
    box(ctx, 0.2, 0.2, 0, 2.6, 1.9, 12, null, C.stoneL, C.stoneR, '#666');
    box(ctx, 0.2, 0.2, 12, 2.6, 1.9, 22, null, C.woodL, C.woodR, C.woodD);
    for (let k = 0; k < 4; k++) winL(ctx, 0.4 + k * 0.62, 2.1, 17, 0.35, 11);
    for (let k = 0; k < 3; k++) winR(ctx, 2.8, 0.4 + k * 0.55, 17, 0.3, 11);
    poly(ctx, [[1.3, 2.1, 0], [1.7, 2.1, 0], [1.7, 2.1, 14], [1.3, 2.1, 14]], C.woodD);
    for (let k = 0; k < 3; k++) winL(ctx, 0.5 + k * 0.85, 2.1, 3, 0.3, 6, C.winD);
    roof(ctx, 0.2, 0.2, 34, 2.6, 1.9, 26, true, C.snow, C.snowS, C.woodR, 0.18);
    // Terrasse mit Schirmen
    box(ctx, 0.2, 2.3, 0, 2.6, 0.65, 3, '#c49a6c', '#a87f55', '#8d6a46');
    const um = (x, y, c) => {
      box(ctx, x - 0.02, y - 0.02, 3, 0.04, 0.04, 16, '#555', '#555', '#555');
      ctx.beginPath(); ctx.moveTo(ix(x, y), iy(x, y, 25));
      ctx.ellipse(ix(x, y), iy(x, y, 18), 16, 7, 0, Math.PI, 0, true);
      ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = '#00000030'; ctx.stroke();
    };
    um(0.6, 2.6, C.red); um(1.5, 2.65, '#f2b134'); um(2.4, 2.6, C.red);
  },
  kiosk(ctx) {
    box(ctx, 0.15, 0.15, 0, 0.7, 0.7, 16, null, C.woodL, C.woodR, C.woodD);
    winL(ctx, 0.25, 0.85, 6, 0.5, 6);
    for (let k = 0; k < 4; k++) {
      const x0 = 0.1 + k * 0.2;
      poly(ctx, [[x0, 0.85, 16], [x0 + 0.2, 0.85, 16], [x0 + 0.2, 1.0, 11], [x0, 1.0, 11]], k % 2 ? '#fff' : C.red, '#00000020');
    }
    poly(ctx, [[0.1, 0.1, 16], [0.9, 0.1, 16], [0.9, 0.9, 16], [0.1, 0.9, 16]], C.snow, '#0002');
  },
  schirmbar(ctx) {
    // runde Theke
    for (let a = 0; a < 2; a++) {
      ctx.beginPath(); ctx.ellipse(ix(1, 1), iy(1, 1, a ? 12 : 0), 44, 22, 0, 0, Math.PI * 2);
      ctx.fillStyle = a ? '#c49a6c' : C.woodR; ctx.fill(); ctx.strokeStyle = C.woodD; ctx.stroke();
    }
    ctx.fillStyle = C.woodL; ctx.fillRect(ix(1, 1) - 44, iy(1, 1, 12), 88, 12);
    ctx.beginPath(); ctx.ellipse(ix(1, 1), iy(1, 1, 12), 44, 22, 0, 0, Math.PI); ctx.fillStyle = C.woodL; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ix(1, 1), iy(1, 1, 12), 30, 15, 0, 0, Math.PI * 2); ctx.fillStyle = '#5b3a29'; ctx.fill();
    box(ctx, 0.96, 0.96, 0, 0.08, 0.08, 46, '#444', '#555', '#333');
    // großer Schirm
    const cx = ix(1, 1), cy = iy(1, 1, 52);
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx + Math.cos(a0) * 58, cy + Math.sin(a0) * 26);
      ctx.lineTo(cx + Math.cos(a1) * 58, cy + Math.sin(a1) * 26);
      ctx.closePath(); ctx.fillStyle = k % 2 ? '#fff4e6' : C.red; ctx.fill();
    }
    ctx.strokeStyle = '#00000030'; ctx.beginPath(); ctx.ellipse(cx, cy, 58, 26, 0, 0, Math.PI); ctx.stroke();
    // Lichterkette
    for (let k = 0; k < 9; k++) { const a = (k / 8) * Math.PI; ellipse(ctx, cx + Math.cos(a) * 56, cy + Math.sin(a) * 25 + 4, 1.8, 1.8, ['#ffd84a', '#ff7aa8', '#7ad0ff'][k % 3]); }
  },
  parkplatz(ctx) {
    poly(ctx, [[0.1, 0.1, 1], [2.9, 0.1, 1], [2.9, 2.9, 1], [0.1, 2.9, 1]], '#77777f', '#5e5e66');
    poly(ctx, [[0.1, 2.9, 1], [2.9, 2.9, 1], [2.9, 2.9, -2], [0.1, 2.9, -2]], '#55555c');
    poly(ctx, [[2.9, 0.1, 1], [2.9, 2.9, 1], [2.9, 2.9, -2], [2.9, 0.1, -2]], '#4a4a51');
    ctx.strokeStyle = '#ffffffbb'; ctx.lineWidth = 1;
    for (let k = 0; k <= 6; k++) {
      const x = 0.3 + k * 0.4;
      ctx.beginPath(); ctx.moveTo(ix(x, 0.3), iy(x, 0.3, 1)); ctx.lineTo(ix(x, 1.0), iy(x, 1.0, 1)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ix(x, 2.0), iy(x, 2.0, 1)); ctx.lineTo(ix(x, 2.7), iy(x, 2.7, 1)); ctx.stroke();
    }
    // Schneeränder
    poly(ctx, [[0.1, 0.1, 1], [2.9, 0.1, 1], [2.9, 0.25, 4], [0.1, 0.25, 4]], C.snow);
    const cars = ['#d6453a', '#2f74e0', '#f2b134', '#ececec', '#3b3b4a', '#2f9d6a', '#9b59d0', '#ececec'];
    const spots = [[0.5, 0.65], [0.9, 0.65], [1.7, 0.65], [2.1, 0.65], [0.5, 2.35], [1.3, 2.35], [1.7, 2.35], [2.5, 2.35]];
    spots.forEach(([x, y], i) => {
      box(ctx, x - 0.13, y - 0.28, 1, 0.26, 0.56, 7, shadeHex(cars[i], 1.15), cars[i], shadeHex(cars[i], 0.75), '#0003');
      box(ctx, x - 0.11, y - 0.12, 8, 0.22, 0.3, 5, C.snow, '#9cc4e6', '#7aa3c6', '#0003');
    });
  },
  hotel(ctx) {
    box(ctx, 0.2, 0.3, 0, 2.6, 2.2, 12, null, C.stoneL, C.stoneR, '#666');
    box(ctx, 0.2, 0.3, 12, 2.6, 2.2, 44, null, C.cream, C.creamR, '#9b8f7a');
    for (let f = 0; f < 4; f++) {
      const z = 3 + f * 13 + (f ? 0 : 0);
      for (let k = 0; k < 5; k++) winL(ctx, 0.35 + k * 0.5, 2.5, z + (f ? 0 : 0), 0.26, 8, f ? C.win : C.winD);
      for (let k = 0; k < 4; k++) winR(ctx, 2.8, 0.45 + k * 0.5, z, 0.26, 8, f ? C.win : C.winD);
      if (f) { // Balkone
        poly(ctx, [[0.2, 2.5, z - 2], [2.8, 2.5, z - 2], [2.8, 2.68, z - 2], [0.2, 2.68, z - 2]], C.woodR);
        poly(ctx, [[0.2, 2.68, z - 2], [2.8, 2.68, z - 2], [2.8, 2.68, z + 2], [0.2, 2.68, z + 2]], C.woodL, C.woodD, 0.5);
      }
    }
    roof(ctx, 0.2, 0.3, 56, 2.6, 2.2, 28, true, C.snow, C.snowS, C.creamR, 0.2);
    box(ctx, 2.2, 0.6, 70, 0.04, 0.04, 26, '#666', '#666', '#666');
    poly(ctx, [[2.24, 0.62, 96], [2.24, 0.62, 86], [2.6, 0.62, 88], [2.6, 0.62, 94]], C.red);
    poly(ctx, [[1.2, 2.5, 46], [1.8, 2.5, 46], [1.8, 2.5, 52], [1.2, 2.5, 52]], '#5b3a29');
  },
  verleih(ctx) {
    box(ctx, 0.2, 0.25, 0, 1.6, 1.4, 22, null, C.cream, C.creamR, '#9b8f7a');
    winL(ctx, 0.35, 1.65, 4, 0.55, 12); winL(ctx, 1.1, 1.65, 4, 0.55, 12);
    roof(ctx, 0.2, 0.25, 22, 1.6, 1.4, 16, true, C.snow, C.snowS, C.creamR, 0.14);
    poly(ctx, [[0.4, 1.66, 24], [1.6, 1.66, 24], [1.6, 1.66, 31], [0.4, 1.66, 31]], C.red, '#0003');
    // Skiständer
    box(ctx, 0.3, 1.8, 0, 1.4, 0.08, 3, C.woodL, C.woodL, C.woodR);
    const cols = [C.red, '#2f74e0', '#f2b134', '#2f9d6a', '#9b59d0', '#18a0b8'];
    for (let k = 0; k < 6; k++) { const x = 0.38 + k * 0.22; poly(ctx, [[x, 1.84, 0], [x + 0.05, 1.84, 0], [x + 0.05, 1.84, 18], [x, 1.84, 18]], cols[k]); }
  },
  skischule(ctx) {
    box(ctx, 0.3, 0.3, 0, 1.3, 1.1, 20, null, '#e9d6a7', '#cdb98b', C.woodD);
    winL(ctx, 0.5, 1.4, 6, 0.35, 8); winL(ctx, 1.1, 1.4, 6, 0.35, 8);
    roof(ctx, 0.3, 0.3, 20, 1.3, 1.1, 16, true, C.snow, C.snowS, '#cdb98b', 0.14);
    // Kursfähnchen
    const cols = ['#e2543f', '#f2b134', '#2f74e0', '#2f9d6a'];
    for (let k = 0; k < 4; k++) {
      const x = 0.3 + k * 0.45, y = 1.85;
      box(ctx, x, y, 0, 0.03, 0.03, 16, '#444', '#444', '#444');
      poly(ctx, [[x, y, 16], [x + 0.25, y, 13], [x, y, 10]], cols[k]);
    }
    ellipse(ctx, ix(1.7, 1.0), iy(1.7, 1.0, 0), 6, 3, '#f2b13466');
  },
  rettung(ctx) {
    box(ctx, 0.25, 0.3, 0, 1.5, 1.3, 22, null, '#f4f4f4', '#d8d8dc', '#999');
    roof(ctx, 0.25, 0.3, 22, 1.5, 1.3, 14, true, C.snow, C.snowS, '#d8d8dc', 0.12);
    poly(ctx, [[0.45, 1.6, 4], [1.0, 1.6, 4], [1.0, 1.6, 16], [0.45, 1.6, 16]], C.red);
    // rotes Kreuz
    poly(ctx, [[1.25, 1.61, 8], [1.55, 1.61, 8], [1.55, 1.61, 12], [1.25, 1.61, 12]], C.red);
    poly(ctx, [[1.37, 1.61, 5], [1.43, 1.61, 5], [1.43, 1.61, 15], [1.37, 1.61, 15]], C.red);
    // Akja
    box(ctx, 0.4, 1.85, 0, 0.8, 0.25, 4, C.red, '#b8352c', '#9c2d25');
  },
  kanone(ctx) {
    box(ctx, 0.42, 0.42, 0, 0.16, 0.16, 4, '#666', '#777', '#555');
    box(ctx, 0.47, 0.47, 4, 0.06, 0.06, 26, C.metal, C.metal, C.metalD);
    const x = ix(0.5, 0.5), y = iy(0.5, 0.5, 34);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35);
    ctx.fillStyle = '#f2c230'; ctx.fillRect(-7, -6, 14, 12);
    ctx.beginPath(); ctx.ellipse(7, 0, 3, 6, 0, 0, Math.PI * 2); ctx.fillStyle = '#d9a51f'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-7, 0, 3, 6, 0, 0, Math.PI * 2); ctx.fillStyle = '#333'; ctx.fill();
    ctx.restore();
  },
  pistenraupe(ctx) {
    box(ctx, 0.15, 0.2, 0, 1.7, 1.2, 26, null, '#9aa4ae', '#7d8794', '#555');
    poly(ctx, [[0.4, 1.4, 0], [1.4, 1.4, 0], [1.4, 1.4, 20], [0.4, 1.4, 20]], '#5f6873', '#444');
    for (let k = 4; k < 20; k += 4) { ctx.strokeStyle = '#ffffff22'; ctx.beginPath(); ctx.moveTo(ix(0.4, 1.4), iy(0.4, 1.4, k)); ctx.lineTo(ix(1.4, 1.4), iy(1.4, 1.4, k)); ctx.stroke(); }
    poly(ctx, [[0.1, 0.15, 26], [1.9, 0.15, 26], [1.9, 1.45, 26], [0.1, 1.45, 26]], C.snow, '#0002');
    drawCat(ctx, 0.9, 1.75, 1);
  },
  flutlicht(ctx) {
    box(ctx, 0.45, 0.45, 0, 0.1, 0.1, 70, C.metal, C.metal, C.metalD);
    box(ctx, 0.3, 0.45, 70, 0.4, 0.12, 8, '#ddd', '#bbb', '#999', '#555');
    for (let k = 0; k < 3; k++) poly(ctx, [[0.34 + k * 0.12, 0.57, 72], [0.42 + k * 0.12, 0.57, 72], [0.42 + k * 0.12, 0.57, 77], [0.34 + k * 0.12, 0.57, 77]], '#fff6cc');
  },
  funpark(ctx) {
    const ramp = (x, y, w, h, col) => {
      poly(ctx, [[x, y, 0], [x + w, y, 0], [x + w, y + 0.5, h], [x, y + 0.5, h]], '#ffffff', '#c7d3e3');
      poly(ctx, [[x, y + 0.5, 0], [x + w, y + 0.5, 0], [x + w, y + 0.5, h], [x, y + 0.5, h]], '#d4dfee', '#b4c2d6');
      poly(ctx, [[x + w, y, 0], [x + w, y + 0.5, 0], [x + w, y + 0.5, h]], '#c4d1e4');
      poly(ctx, [[x, y + 0.45, h - 1], [x + w, y + 0.45, h - 1], [x + w, y + 0.5, h], [x, y + 0.5, h]], col);
    };
    ramp(0.3, 0.3, 0.8, 12, '#f2b134'); ramp(1.6, 1.2, 1.0, 18, '#e2543f');
    box(ctx, 0.4, 2.2, 6, 1.4, 0.06, 2, '#bbb', '#999', '#777');
    box(ctx, 0.45, 2.21, 0, 0.04, 0.04, 6, '#777', '#777', '#777');
    box(ctx, 1.7, 2.21, 0, 0.04, 0.04, 6, '#777', '#777', '#777');
    const fl = (x, y, c) => { box(ctx, x, y, 0, 0.03, 0.03, 20, '#444', '#444', '#444'); poly(ctx, [[x, y, 20], [x + 0.3, y, 17], [x, y, 14]], c); };
    fl(0.2, 1.8, '#9b59d0'); fl(2.7, 0.3, '#18a0b8'); fl(2.7, 2.6, '#f2b134');
  },
};

// Lichtpunkte (für die Nacht) je Gebäudetyp: [x, y, z, r]
const BLIGHTS = {
  huette: [[0.6, 1.7, 13, 30], [1.4, 1.7, 13, 30]],
  restaurant: [[0.8, 2.2, 22, 40], [2.0, 2.2, 22, 40], [2.85, 0.9, 22, 34]],
  kiosk: [[0.5, 0.9, 9, 24]],
  schirmbar: [[1, 1, 20, 55]],
  hotel: [[0.8, 2.6, 30, 50], [2.0, 2.6, 30, 50], [2.85, 1.2, 30, 44]],
  verleih: [[0.8, 1.7, 10, 34]],
  skischule: [[0.9, 1.5, 10, 26]],
  rettung: [[0.9, 1.7, 10, 26]],
  pistenraupe: [[0.9, 1.5, 12, 26]],
  flutlicht: [[0.5, 0.55, 74, 0]],
  haus: [[0.5, 0.95, 12, 30]],
  kirche: [[0.5, 0.9, 20, 34]],
};

function buildingSprite(type, scale) {
  const d = BUILDINGS[type];
  const top = { hotel: 100, restaurant: 68, schirmbar: 72, flutlicht: 84, huette: 52, pistenraupe: 40 }[type] || 48;
  return sprite('b-' + type, scale, [ix(0, d.h) - 24, -top - 6, ix(d.w, 0) + 24, (d.w + d.h) * TH / 2 + 14], (c) => BDRAW[type](c));
}

// Dorfdeko
const HOUSE_COLS = [['#f1e7d4', '#d8cbb3'], ['#f3d9c4', '#d9bca4'], ['#e9ecd9', '#cfd3bc'], ['#f4e2b8', '#d8c497']];
function drawHouse(ctx, v) {
  const [l, r] = HOUSE_COLS[v % 4];
  box(ctx, 0.15, 0.2, 0, 0.75, 0.65, 14, null, l, r, '#0003');
  box(ctx, 0.15, 0.2, 14, 0.75, 0.65, 9, null, C.woodL, C.woodR, C.woodD);
  winL(ctx, 0.28, 0.85, 4, 0.18, 6); winL(ctx, 0.6, 0.85, 4, 0.18, 6); winR(ctx, 0.9, 0.35, 5, 0.18, 6);
  winL(ctx, 0.42, 0.85, 15, 0.2, 5);
  roof(ctx, 0.15, 0.2, 23, 0.75, 0.65, 13, v % 2 === 0, C.snow, C.snowS, C.woodR, 0.1);
}
function drawChurch(ctx) {
  box(ctx, 0.15, 0.2, 0, 0.6, 0.7, 24, null, '#f6f1e6', '#d9d2c2', '#0003');
  roof(ctx, 0.15, 0.2, 24, 0.6, 0.7, 12, false, C.snow, C.snowS, '#d9d2c2', 0.08);
  box(ctx, 0.7, 0.55, 0, 0.25, 0.25, 48, null, '#f6f1e6', '#d9d2c2', '#0003');
  // Zwiebelturm
  const x = ix(0.82, 0.67), y = iy(0.82, 0.67, 48);
  ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.bezierCurveTo(x - 12, y - 10, x - 3, y - 12, x, y - 22); ctx.bezierCurveTo(x + 3, y - 12, x + 12, y - 10, x + 9, y);
  ctx.closePath(); ctx.fillStyle = '#4f7d5d'; ctx.fill(); ctx.strokeStyle = '#2f5d42'; ctx.stroke();
  ctx.fillStyle = '#e7c35a'; ctx.fillRect(x - 0.8, y - 30, 1.6, 9); ctx.fillRect(x - 3, y - 27, 6, 1.4);
  ellipse(ctx, ix(0.82, 0.92), iy(0.82, 0.92, 34), 3, 3, '#3b3b4a');
}
function drawBusStop(ctx) {
  box(ctx, 0.2, 0.3, 0, 0.6, 0.18, 14, '#ccd', '#99a', '#778');
  poly(ctx, [[0.15, 0.25, 15], [0.85, 0.25, 15], [0.85, 0.55, 15], [0.15, 0.55, 15]], C.snow, '#0002');
  box(ctx, 0.9, 0.4, 0, 0.03, 0.03, 18, '#444', '#444', '#444');
  ellipse(ctx, ix(0.91, 0.41), iy(0.91, 0.41, 20), 4, 4, '#f2c230');
  ctx.fillStyle = '#2f6b4f'; ctx.font = 'bold 5px sans-serif'; ctx.fillText('H', ix(0.91, 0.41) - 1.6, iy(0.91, 0.41, 18.3));
}
function decorSprite(d, scale) {
  const key = 'd-' + d.kind + d.v;
  return sprite(key, scale, [-40, -62, 40, 40], (c) => {
    if (d.kind === 'haus') drawHouse(c, d.v);
    else if (d.kind === 'kirche') drawChurch(c);
    else drawBusStop(c);
  });
}

// ---------- Liftstationen ----------
function drawStation(ctx, type, top) {
  const def = LIFTS[type];
  const col = def.color;
  if (type === 'teppich') {
    box(ctx, 0.25, 0.25, 0, 0.5, 0.5, top ? 6 : 14, null, C.woodL, C.woodR, C.woodD);
    poly(ctx, [[0.2, 0.2, top ? 6 : 14], [0.8, 0.2, top ? 6 : 14], [0.8, 0.8, top ? 6 : 14], [0.2, 0.8, top ? 6 : 14]], C.snow, '#0002');
    return;
  }
  if (type === 'schlepp') {
    box(ctx, 0.2, 0.2, 0, 0.55, 0.55, top ? 10 : 18, null, C.woodL, C.woodR, C.woodD);
    roof(ctx, 0.2, 0.2, top ? 10 : 18, 0.55, 0.55, 8, true, C.snow, C.snowS, col, 0.08);
    box(ctx, 0.72, 0.42, 0, 0.06, 0.06, 26, col, col, shadeHex(col, 0.7));
    return;
  }
  const big = type === 'gondel';
  const h = big ? 30 : 22;
  box(ctx, 0.1, 0.1, 0, 0.8, 0.8, 8, '#b9b9be', C.stoneL, C.stoneR, '#666');
  box(ctx, 0.15, 0.15, 8, 0.7, 0.7, h, null, shadeHex(col, 1.1), shadeHex(col, 0.75), '#0003');
  winL(ctx, 0.25, 0.85, 8 + h * 0.35, 0.5, h * 0.35, '#cfe7ff');
  winR(ctx, 0.85, 0.25, 8 + h * 0.35, 0.5, h * 0.35, '#b8d6f2');
  poly(ctx, [[0.05, 0.05, 8 + h], [0.95, 0.05, 8 + h], [0.95, 0.95, 8 + h], [0.05, 0.95, 8 + h]], C.snow, '#0002');
  poly(ctx, [[0.05, 0.95, 8 + h], [0.95, 0.95, 8 + h], [0.95, 0.95, 5 + h], [0.05, 0.95, 5 + h]], col);
  poly(ctx, [[0.95, 0.05, 8 + h], [0.95, 0.95, 8 + h], [0.95, 0.95, 5 + h], [0.95, 0.05, 5 + h]], shadeHex(col, 0.8));
}
function stationSprite(type, top, scale) {
  return sprite('st-' + type + (top ? 't' : 'b'), scale, [-40, -52, 40, 40], (c) => drawStation(c, type, top));
}

// ---------- Pistenraupe ----------
function drawCat(ctx, x, y, face) {
  const s = face;
  ctx.save(); ctx.translate(ix(x, y), iy(x, y, 0)); ctx.scale(s, 1);
  ellipse(ctx, 0, 1, 14, 5, 'rgba(60,80,120,0.25)');
  ctx.fillStyle = '#333'; ctx.beginPath(); ctx.roundRect(-12, -6, 22, 7, 3); ctx.fill();
  ctx.fillStyle = '#d6453a'; ctx.fillRect(-10, -13, 18, 8);
  ctx.fillStyle = '#e8574b'; ctx.fillRect(-3, -21, 10, 9);
  ctx.fillStyle = '#bfe0ff'; ctx.fillRect(-1.5, -19.5, 7, 4);
  ctx.fillStyle = '#ccc'; ctx.fillRect(10, -8, 4, 8);
  ctx.fillStyle = '#ffd84a'; ctx.fillRect(6.5, -21.5, 2, 1.6);
  ctx.restore();
}
function catSprite(face, scale) {
  return sprite('cat' + face, scale, [-18, -26, 18, 8], (c) => drawCat(c, 0, 0, face));
}

// ---------- Skifahrer ----------
function drawSkier(ctx, col, hat, pose, face) {
  ctx.save(); ctx.scale(face, 1);
  ctx.lineCap = 'round';
  if (pose !== 'sit') ellipse(ctx, 0, 0.5, 5, 1.8, 'rgba(60,80,120,0.28)');
  const legs = '#3b3b4a';
  if (pose === 'ski') {
    ctx.strokeStyle = '#2a2a33'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-6, 1.5); ctx.lineTo(6, -1); ctx.moveTo(-5, 3); ctx.lineTo(7, 0.5); ctx.stroke();
    ctx.strokeStyle = legs; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(2, -3.5); ctx.lineTo(0.5, -6); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-0.5, -9, 2.8, 4, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-3, -8); ctx.lineTo(-6, 0); ctx.moveTo(2, -8); ctx.lineTo(4, -1); ctx.stroke();
    ellipse(ctx, -1.6, -14, 2.2, 2.2, '#f3c9a8');
    ctx.fillStyle = hat; ctx.beginPath(); ctx.arc(-1.6, -14.6, 2.3, Math.PI, 0); ctx.fill();
  } else if (pose === 'walk' || pose === 'stand' || pose === 'walk2') {
    const sp = pose === 'walk' ? 1.6 : pose === 'walk2' ? -1.6 : 0;
    ctx.strokeStyle = legs; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-0.8, -6); ctx.lineTo(-0.8 - sp, 0); ctx.moveTo(0.8, -6); ctx.lineTo(0.8 + sp, 0); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-2.8, -12, 5.6, 7, 2); ctx.fill();
    ellipse(ctx, 0, -14.3, 2.3, 2.3, '#f3c9a8');
    ctx.fillStyle = hat; ctx.beginPath(); ctx.arc(0, -14.9, 2.4, Math.PI, 0); ctx.fill();
    // Ski geschultert
    ctx.strokeStyle = '#2a2a33'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(4, -5); ctx.stroke();
  } else if (pose === 'sit') {
    ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-2.6, -9, 5.2, 6, 2); ctx.fill();
    ctx.strokeStyle = legs; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(3, -2.5); ctx.lineTo(3.5, 1); ctx.stroke();
    ctx.strokeStyle = '#2a2a33'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 1.5); ctx.lineTo(8, 0.5); ctx.stroke();
    ellipse(ctx, 0, -11, 2.2, 2.2, '#f3c9a8');
    ctx.fillStyle = hat; ctx.beginPath(); ctx.arc(0, -11.6, 2.3, Math.PI, 0); ctx.fill();
  } else if (pose === 'fallen') {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -2, 5, 2.4, 0.1, 0, Math.PI * 2); ctx.fill();
    ellipse(ctx, 5.5, -2.6, 2.1, 2.1, '#f3c9a8');
    ctx.strokeStyle = '#2a2a33'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-2, 1); ctx.moveTo(-6, 2); ctx.lineTo(2, -7); ctx.stroke();
    ellipse(ctx, -3, 1, 6, 2, 'rgba(255,255,255,0.8)');
  }
  ctx.restore();
}
function skierSprite(ci, pose, face, scale) {
  const col = SKIER_COLORS[ci], hat = SKIER_COLORS[(ci * 3 + 5) % SKIER_COLORS.length];
  return sprite('sk' + ci + pose + face, scale, [-10, -19, 10, 5], (c) => drawSkier(c, col, hat, pose, face));
}

// Kleine Vorschaubilder für die Bauleiste
function thumbFor(kind, type, size = 56) {
  const cv = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = size * dpr; cv.style.width = cv.style.height = size + 'px';
  const ctx = cv.getContext('2d');
  ctx.lineJoin = 'round';
  if (kind === 'building') {
    const d = BUILDINGS[type];
    const top = { hotel: 100, restaurant: 70, schirmbar: 72, flutlicht: 84 }[type] || 50;
    const w = (d.w + d.h) * TW / 2 + 40, h = (d.w + d.h) * TH / 2 + top + 14;
    const s = Math.min(size / w, size / h) * dpr;
    ctx.setTransform(s, 0, 0, s, (size * dpr - (ix(d.w, 0) + ix(0, d.h)) * s) / 2, (size * dpr - h * s) / 2 + (top + 4) * s);
    poly(ctx, [[0, 0, 0], [d.w, 0, 0], [d.w, d.h, 0], [0, d.h, 0]], '#e8eef6', '#c9d5e4');
    BDRAW[type](ctx);
  } else if (kind === 'lift') {
    const s = size / 64 * dpr;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    const def = LIFTS[type];
    ctx.fillStyle = '#e8eef6'; ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(64, 18); ctx.lineTo(64, 64); ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(6, def.ground ? 52 : 40); ctx.lineTo(60, def.ground ? 16 : 8); ctx.stroke();
    if (type === 'gondel') { ctx.fillStyle = def.color; ctx.beginPath(); ctx.roundRect(24, 28, 14, 14, 3); ctx.fill(); ctx.fillStyle = '#cfe7ff'; ctx.fillRect(27, 31, 8, 5); ctx.strokeStyle = '#333'; ctx.beginPath(); ctx.moveTo(31, 26); ctx.lineTo(31, 29); ctx.stroke(); }
    else if (type === 'sessel') { for (const x of [20, 42]) { const y = 40 - (x - 6) * 32 / 54; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 10); ctx.stroke(); ctx.fillStyle = def.color; ctx.fillRect(x - 6, y + 10, 12, 3); ctx.fillRect(x - 6, y + 4, 2, 7); } }
    else if (type === 'schlepp') { for (const x of [22, 44]) { const y = 52 - (x - 6) * 36 / 54; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 8); ctx.moveTo(x - 4, y + 8); ctx.lineTo(x + 4, y + 8); ctx.stroke(); } }
    else { ctx.strokeStyle = def.color; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(8, 56); ctx.lineTo(58, 22); ctx.stroke(); }
    ctx.fillStyle = def.color; ctx.fillRect(2, def.ground ? 46 : 36, 10, 12); ctx.fillRect(54, def.ground ? 10 : 4, 9, 10);
  }
  return cv;
}
