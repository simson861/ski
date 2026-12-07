'use strict';
// Low-Poly-Modelle aus Grundkörpern (Vertexfarben). Maße in Metern, Ursprung = Bodenmitte, Tür zeigt nach +z.

const _col = new THREE.Color();
class GB {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  add(geo, color, m) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (m) g.applyMatrix4(m);
    g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    _col.set(color);
    for (let i = 0; i < p.length; i += 3) {
      this.pos.push(p[i], p[i + 1], p[i + 2]); this.nor.push(n[i], n[i + 1], n[i + 2]); this.col.push(_col.r, _col.g, _col.b);
    }
    return this;
  }
  mat(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Matrix4();
    m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    return m;
  }
  box(w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, this.mat(x, y + h / 2, z, ry, rx, rz)); }
  cyl(rt, rb, h, seg, x, y, z, color, rx = 0, rz = 0, ry = 0) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, this.mat(x, y + h / 2, z, ry, rx, rz)); }
  cone(r, h, seg, x, y, z, color, ry = 0) { return this.add(new THREE.ConeGeometry(r, h, seg), color, this.mat(x, y + h / 2, z, ry)); }
  sphere(r, x, y, z, color, sy = 1, seg = 8) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), color, this.mat(x, y, z, 0, 0, 0, 1, sy, 1)); }
  // Prisma (Dreiecksquerschnitt) entlang x: Breite w (x), Tiefe d (z), Höhe h
  prism(w, d, h, x, y, z, color, ry = 0, skewTop = 0) {
    const g = new THREE.BufferGeometry();
    const a = [-w / 2, 0, -d / 2], b = [-w / 2, 0, d / 2], c = [-w / 2, h, skewTop], e = [w / 2, 0, -d / 2], f = [w / 2, 0, d / 2], k = [w / 2, h, skewTop];
    const P = [...a, ...b, ...c, ...e, ...k, ...f, ...a, ...c, ...k, ...a, ...k, ...e, ...b, ...f, ...k, ...b, ...k, ...c, ...a, ...e, ...f, ...a, ...f, ...b];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    return this.add(g, color, this.mat(x, y, z, ry));
  }
  // Satteldach mit Überstand: First entlang x
  roof(w, d, h, x, y, z, color, ry = 0, o = 0.8, th = 0.5) {
    const W = w + o * 2, D = d / 2 + o, ang = Math.atan2(h, d / 2), L = Math.hypot(D, h * D / (d / 2));
    const m1 = this.mat(x, y + h / 2, z, ry).multiply(new THREE.Matrix4().makeTranslation(0, 0, -D / 2 * Math.cos(0)).multiply(new THREE.Matrix4().makeRotationX(ang)));
    void m1; void L;
    // zwei geneigte Platten
    for (const s of [-1, 1]) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(s * ang, ry, 0, 'YXZ'));
      const len = Math.hypot(d / 2 + o, (d / 2 + o) * Math.tan(ang));
      const cz = s * (d / 2 + o) / 2, cy = h - (d / 2 + o) / 2 * Math.tan(ang);
      const pos = new THREE.Vector3(0, cy, cz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x, y, z));
      m.compose(pos, q, new THREE.Vector3(1, 1, 1));
      this.add(new THREE.BoxGeometry(W, th, len), color, m);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  get empty() { return !this.pos.length; }
}

const PAL = {
  wood: 0x9c6640, woodD: 0x6b4229, woodL: 0xc08a5c, stone: 0x9a9894, stoneD: 0x7a7874, snow: 0xf3f6fb, red: 0xc8443a,
  cream: 0xf1e7d4, white: 0xf4f4f4, metal: 0x8a939e, metalD: 0x4f5864, dark: 0x2c2c34, green: 0x2f6a4a, glass: 0x9fc7e8,
  win: 0xffd27a, yellow: 0xf2c230, asphalt: 0x55565c, shingle: 0x7a4a3a,
};

// Gebäude: liefert {body, roof, win, lights: [[x,y,z,size]], h}
function makeBuilding(type) {
  const B = new GB(), R = new GB(), W = new GB();
  const lights = [];
  const house = (w, d, h, wall, roofH, opt = {}) => {
    if (opt.base) B.box(w + 0.4, opt.base, d + 0.4, 0, 0, 0, PAL.stone);
    const y0 = opt.base || 0;
    B.box(w, h, d, 0, y0, 0, wall);
    R.roof(w, d, roofH, 0, y0 + h, 0, PAL.snow, 0, opt.o ?? 0.9);
    B.prism(w - 0.05, d - 0.05, roofH * 0.98, 0, y0 + h, 0, opt.gable || wall);
    return y0 + h;
  };
  const windowsFront = (w, d, y, n, ww = 1.4, wh = 1.4) => {
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; W.box(ww, wh, 0.2, x, y, d / 2 + 0.05, PAL.win); lights.push([x, y + wh / 2, d / 2 + 1.5, 6]); }
  };
  const windowsSide = (w, d, y, n, ww = 1.4, wh = 1.4) => {
    for (let i = 0; i < n; i++) { const z = -d / 2 + (i + 0.5) * d / n; W.box(0.2, wh, ww, w / 2 + 0.05, y, z, PAL.win); }
  };
  let h = 8;
  switch (type) {
    case 'huette': {
      const t = house(11, 9, 3.8, PAL.wood, 3.4, { base: 0.7, gable: PAL.woodD });
      for (let k = 1; k < 5; k++) B.box(11.05, 0.12, 9.05, 0, 0.7 + k * 0.75, 0, PAL.woodD);
      windowsFront(11, 9, 2, 3); windowsSide(11, 9, 2, 2);
      B.box(1.6, 2.4, 0.25, 0, 0.7, 4.55, PAL.woodD);
      for (const x of [-4.6, -2.3, 2.3, 4.6]) B.box(0.35, 1.4, 0.15, x, 2, 4.62, PAL.red);
      B.box(0.9, 2.6, 0.9, 3, t + 1, -1.5, PAL.stoneD);
      B.box(3.5, 0.5, 0.8, -3.2, 0, 5.6, PAL.woodL); B.box(0.15, 2.4, 0.15, 4.5, 0, 5.8, PAL.woodD); B.box(2.2, 0.9, 0.1, 4.5, 2.2, 5.85, 0xf6e7c1);
      lights.push([3, t + 3.6, -1.5, 0]); // Kamin (Rauch)
      h = t + 3.4; break;
    }
    case 'restaurant': {
      B.box(22, 3, 15, 0, 0, -2, PAL.stone);
      const t = house(22, 15, 4.2, PAL.wood, 5, { gable: PAL.woodD });
      void t;
      B.box(22, 3.6, 15, 0, 3, -2, PAL.wood);
      R.roof(22, 15, 5, 0, 6.6, -2, PAL.snow, 0, 1.1);
      B.prism(21.9, 14.9, 4.9, 0, 6.6, -2, PAL.woodD);
      windowsFront(22, 11, 4, 6, 2, 1.8); windowsSide(22, 15, 4, 4, 2, 1.8);
      for (let i = 0; i < 5; i++) W.box(2, 1.6, 0.2, -8 + i * 4, 0.8, 5.55, 0xe0a050);
      B.box(22, 0.5, 5, 0, 0, 8, PAL.woodL);
      for (const [x, c] of [[-7, PAL.red], [0, PAL.yellow], [7, PAL.red]]) {
        B.cyl(0.08, 0.08, 3.2, 4, x, 0.5, 8.5, PAL.dark); B.cone(2.6, 1.2, 8, x, 3.2, 8.5, c);
        B.box(1.8, 0.8, 1.2, x, 0.5, 8.5, PAL.woodD);
      }
      lights.push([8, 12, -5, 0]);
      h = 12; break;
    }
    case 'kiosk': {
      B.box(4.2, 2.8, 4.2, 0, 0, 0, PAL.wood);
      W.box(3, 1, 0.2, 0, 1.2, 2.15, PAL.win); lights.push([0, 1.8, 3, 5]);
      for (let i = 0; i < 6; i++) B.box(0.75, 0.15, 1.4, -1.9 + i * 0.76, 2.8, 2.6, i % 2 ? 0xffffff : PAL.red, 0, 0.4);
      R.box(4.8, 0.4, 4.8, 0, 2.8, 0, PAL.snow);
      h = 3.5; break;
    }
    case 'schirmbar': {
      B.cyl(5.2, 5.2, 1.2, 16, 0, 0, 0, PAL.woodD); B.cyl(5.6, 5.6, 0.25, 16, 0, 1.2, 0, PAL.woodL);
      B.cyl(3.4, 3.4, 1.3, 16, 0, 0, 0, 0x5b3a29);
      B.cyl(0.25, 0.25, 7, 6, 0, 0, 0, PAL.dark);
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2;
        R.add(new THREE.ConeGeometry(7.5, 2.2, 8, 1, true, a0, Math.PI / 4), k % 2 ? 0xfff4e6 : PAL.red, R.mat(0, 8.1, 0));
      }
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; W.sphere(0.18, Math.cos(a) * 7, 6.8, Math.sin(a) * 7, [0xffd84a, 0xff7aa8, 0x7ad0ff][k % 3], 1, 5); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; B.cyl(0.4, 0.4, 0.9, 6, Math.cos(a) * 6.6, 0, Math.sin(a) * 6.6, PAL.woodL); }
      B.box(1, 1.5, 1, 4, 0, -5, PAL.dark); B.box(1, 1.5, 1, -4, 0, -5, PAL.dark);
      lights.push([0, 5, 0, 18]);
      h = 9; break;
    }
    case 'parkplatz': {
      B.box(40, 0.25, 30, 0, 0, 0, PAL.asphalt);
      for (let i = 0; i <= 9; i++) { B.box(0.25, 0.05, 6, -18 + i * 4, 0.25, -10, 0xffffff); B.box(0.25, 0.05, 6, -18 + i * 4, 0.25, 10, 0xffffff); }
      const cars = [PAL.red, 0x2f74e0, PAL.yellow, 0xe8e8e8, PAL.dark, 0x2f9d6a, 0x9b59d0, 0xe8e8e8, 0xf07c28, 0x18a0b8, 0x7a7a7a, PAL.red];
      cars.forEach((c, i) => {
        const x = -16 + (i % 6) * 4 + (i >= 6 ? 4 : 0), z = i < 6 ? -10 : 10;
        if ((i * 7) % 5 === 3) return;
        B.box(1.9, 1.1, 4.2, x, 0.3, z, c); B.box(1.7, 0.8, 2.2, x, 1.4, z - 0.2, PAL.glass); R.box(1.7, 0.15, 2.2, x, 2.2, z - 0.2, PAL.snow);
      });
      h = 3; break;
    }
    case 'hotel': {
      B.box(27, 2.5, 19, 0, 0, 0, PAL.stone);
      B.box(26, 11, 18, 0, 2.5, 0, PAL.cream);
      for (let f = 0; f < 3; f++) {
        const y = 4 + f * 3.4;
        windowsFront(26, 18, y, 8, 1.6, 1.6); windowsSide(26, 18, y, 5, 1.6, 1.6);
        B.box(26, 0.25, 1.6, 0, y - 0.5, 9.8, PAL.woodD); B.box(26, 1, 0.1, 0, y - 0.25, 10.6, PAL.wood);
      }
      R.roof(26, 18, 6, 0, 13.5, 0, PAL.snow, 0, 1.2);
      B.prism(25.9, 17.9, 5.9, 0, 13.5, 0, PAL.cream);
      B.box(4, 3, 0.4, 0, 2.5, 9.2, PAL.woodD); W.box(3, 2, 0.2, 0, 2.6, 9.45, PAL.win);
      B.cyl(0.08, 0.08, 6, 4, 11, 13.5, 6, PAL.metalD); B.box(2.2, 1.2, 0.05, 12.1, 18, 6, PAL.red);
      lights.push([0, 4, 11, 10]);
      h = 20; break;
    }
    case 'verleih': case 'skischule': case 'rettung': case 'bikeshop': {
      const wall = type === 'rettung' ? PAL.white : type === 'skischule' ? 0xe9d6a7 : type === 'bikeshop' ? 0xd7e5c8 : PAL.cream;
      const t = house(12, 9, 3.8, wall, 3, { base: 0.4, gable: wall });
      void t;
      windowsFront(12, 9, 1.4, 3, 2, 1.8); windowsSide(12, 9, 1.8, 2);
      const sign = type === 'rettung' ? PAL.red : type === 'skischule' ? 0x2f74e0 : type === 'bikeshop' ? 0x2f9d6a : PAL.red;
      B.box(8, 1, 0.2, 0, 3.6, 4.6, sign);
      if (type === 'rettung') { B.box(1.6, 0.4, 0.1, 4.5, 2.3, 4.62, PAL.red); B.box(0.4, 1.6, 0.1, 4.5, 1.7, 4.62, PAL.red); B.box(3, 0.6, 1, -3, 0, 6, PAL.red); }
      if (type === 'verleih') { B.box(9, 0.3, 0.3, 0, 0, 5.4, PAL.woodL); [PAL.red, 0x2f74e0, PAL.yellow, 0x2f9d6a, 0x9b59d0, 0x18a0b8].forEach((c, i) => B.box(0.25, 1.9, 0.12, -3.6 + i * 1.4, 0, 5.6, c, 0, 0.15)); }
      if (type === 'skischule') [PAL.red, PAL.yellow, 0x2f74e0, 0x2f9d6a].forEach((c, i) => { B.cyl(0.05, 0.05, 3, 4, -6 + i * 4, 0, 7, PAL.dark); B.box(1.2, 0.7, 0.05, -5.4 + i * 4, 2.2, 7, c); });
      if (type === 'bikeshop') for (let i = 0; i < 3; i++) { B.cyl(0.5, 0.5, 0.08, 10, -3 + i * 2.5, 0.5, 6, PAL.dark, Math.PI / 2); B.cyl(0.5, 0.5, 0.08, 10, -3 + i * 2.5 + 1.1, 0.5, 6, PAL.dark, Math.PI / 2); B.box(1.1, 0.1, 0.1, -2.45 + i * 2.5, 0.9, 6, [PAL.red, 0x2f74e0, PAL.yellow][i]); }
      h = 8; break;
    }
    case 'funpark': {
      const ramp = (x, z, w, hh, c) => { B.prism(w, 7, hh, x, 0, z, 0xffffff, Math.PI / 2, 3.5); B.box(w, 0.15, 0.6, x, hh - 0.1, z + 3.2, c); };
      ramp(-6, -10, 6, 3, PAL.yellow); ramp(6, 2, 8, 4.5, PAL.red); ramp(-5, 10, 5, 2.4, 0x2f74e0);
      B.box(0.2, 0.2, 9, 7, 1.1, -10, PAL.metal); B.box(0.2, 1.1, 0.2, 7, 0, -14, PAL.metalD); B.box(0.2, 1.1, 0.2, 7, 0, -6, PAL.metalD);
      for (const [x, z, c] of [[-13, -18, 0x9b59d0], [13, -18, 0x18a0b8], [-13, 18, PAL.yellow], [13, 18, PAL.red]]) { B.cyl(0.06, 0.06, 4, 4, x, 0, z, PAL.dark); B.box(1.6, 1, 0.05, x + 0.8, 2.8, z, c); }
      h = 5; break;
    }
    case 'kanone': {
      B.box(1.6, 0.5, 1.6, 0, 0, 0, PAL.metalD); B.cyl(0.18, 0.22, 7, 6, 0, 0.5, 0, PAL.metal);
      B.cyl(0.9, 0.9, 1.7, 12, 0.6, 7.2, 0, PAL.yellow, 0, -1.2); B.cyl(0.75, 0.75, 0.2, 12, -0.25, 6.8, 0, PAL.dark, 0, -1.2);
      lights.push([1.4, 8, 0, 0]);
      h = 9; break;
    }
    case 'pistenraupe': {
      B.box(15, 6, 10, 0, 0, -1.5, 0x9aa4ae); W.box(0.1, 0, 0, 0, 0, 0, PAL.win);
      B.box(9, 4.6, 0.2, -1.5, 0, 3.55, 0x5f6873);
      for (let k = 1; k < 5; k++) B.box(9, 0.08, 0.25, -1.5, k * 0.9, 3.6, 0x7d8794);
      R.box(16, 0.4, 11, 0, 6, -1.5, PAL.snow);
      W.box(1.6, 1, 0.2, 5, 3.5, 3.55, PAL.win); lights.push([5, 4, 4.5, 6]);
      addCat(B, 3, 0, 6.5, 0);
      h = 7; break;
    }
    case 'flutlicht': {
      B.box(1.4, 0.4, 1.4, 0, 0, 0, PAL.metalD); B.cyl(0.18, 0.28, 17, 6, 0, 0.4, 0, PAL.metal);
      B.box(3.4, 1.2, 0.6, 0, 17.2, 0, 0xdddddd);
      for (let i = 0; i < 3; i++) W.box(0.9, 0.8, 0.15, -1.1 + i * 1.1, 17.4, 0.32, 0xfff6cc);
      lights.push([0, 17.8, 0.8, 16]);
      h = 19; break;
    }
    case 'spielplatz': {
      B.box(20, 0.15, 16, 0, 0, 0, 0xd9c48a);
      B.cyl(0.12, 0.12, 3.6, 5, -7, 0, -3, PAL.wood, 0.3); B.cyl(0.12, 0.12, 3.6, 5, -7, 0, 1, PAL.wood, -0.3); B.cyl(0.12, 0.12, 3.6, 5, -2, 0, -3, PAL.wood, 0.3); B.cyl(0.12, 0.12, 3.6, 5, -2, 0, 1, PAL.wood, -0.3);
      B.box(5.4, 0.2, 0.2, -4.5, 3.4, -1, PAL.woodD); B.box(0.8, 0.1, 0.4, -5.7, 1, -1, PAL.red); B.box(0.8, 0.1, 0.4, -3.3, 1, -1, 0x2f74e0);
      B.box(3, 3, 3, 5, 0, -3, PAL.woodL); B.prism(3.4, 3.4, 1.8, 5, 3, -3, PAL.red); B.box(1.2, 0.2, 5, 5, 1.4, 1.5, PAL.yellow, 0, -0.5);
      B.box(4, 0.5, 4, -4, 0, 5, 0xe8d79a); B.sphere(1.2, 6, 0.6, 5, 0x2f9d6a, 0.6);
      h = 5; break;
    }
    case 'aussicht': {
      for (const [x, z] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]]) B.box(0.4, 5, 0.4, x, 0, z, PAL.woodD);
      B.box(9, 0.4, 9, 0, 5, 0, PAL.woodL);
      for (const s of [-1, 1]) { B.box(9, 1.1, 0.15, 0, 5.4, s * 4.4, PAL.wood); B.box(0.15, 1.1, 9, s * 4.4, 5.4, 0, PAL.wood); }
      B.box(1.4, 0.15, 6, 0, 2.5, 5.5, PAL.woodL, 0, -0.75);
      B.cyl(0.06, 0.06, 2.4, 4, 3.5, 5.4, -3.5, PAL.dark); B.box(1.4, 0.9, 0.05, 4.2, 7, -3.5, PAL.red);
      h = 8; break;
    }
  }
  return { body: B.build(), roof: R.empty ? null : R.build(), win: W.empty ? null : W.build(), lights, h };
}

function addCat(B, x, y, z, ry) {
  const m = (lx, ly, lz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, y + ly, z - lx * s + lz * c]; };
  const bx = (w, h, d, lx, ly, lz, col) => { const [px, py, pz] = m(lx, ly, lz); B.box(w, h, d, px, py, pz, col, ry); };
  bx(2.2, 1, 4.6, -1.3, 0, 0, PAL.dark); bx(2.2, 1, 4.6, 1.3, 0, 0, PAL.dark);
  bx(3.6, 1.4, 4.2, 0, 0.9, 0, 0xd6453a); bx(2.6, 1.7, 2, 0, 2.3, -0.4, 0xe8574b); bx(2.4, 1, 1.9, 0, 2.6, -0.42, PAL.glass);
  bx(4.6, 1.2, 0.4, 0, 0.2, 2.7, 0xcccccc);
}
function makeCat() { const B = new GB(); addCat(B, 0, 0, 0, 0); return B.build(); }

// Dorf
function makeHouse(v) {
  const B = new GB(), R = new GB(), W = new GB();
  const walls = [0xf1e7d4, 0xf3d9c4, 0xe9ecd9, 0xf4e2b8][v % 4];
  B.box(10, 3.4, 8, 0, 0, 0, walls); B.box(10, 2.6, 8, 0, 3.4, 0, PAL.wood);
  B.box(10.6, 0.3, 9, 0, 3.3, 0.3, PAL.woodD);
  R.roof(10, 8, 3.6, 0, 6, 0, PAL.snow, 0, 1);
  B.prism(9.9, 7.9, 3.5, 0, 6, 0, PAL.wood);
  for (const x of [-3, 0, 3]) { W.box(1.2, 1.2, 0.2, x, 1.4, 4.05, PAL.win); B.box(0.3, 1.2, 0.12, x - 0.8, 1.4, 4.08, PAL.red); B.box(0.3, 1.2, 0.12, x + 0.8, 1.4, 4.08, PAL.red); }
  for (const x of [-2, 2]) W.box(1.1, 1, 0.2, x, 4.2, 4.05, PAL.win);
  B.box(0.8, 2, 0.8, 2.5, 7.2, -1, PAL.stoneD);
  if (v % 2) for (let k = 0; k < 5; k++) B.box(0.5, 0.6, 0.4, -4 + k * 2, 3.2, 4.4, 0xd6453a); // Blumenkästen
  return { body: B.build(), roof: R.build(), win: W.build(), lights: [[0, 2, 5.5, 6], [2.5, 9.5, -1, 0]] };
}
function makeChurch() {
  const B = new GB(), R = new GB(), W = new GB();
  B.box(10, 8, 18, 0, 0, 0, 0xf6f1e6); R.roof(18, 10, 5, 0, 8, 0, PAL.snow, Math.PI / 2, 0.6); B.prism(17.9, 9.9, 4.9, 0, 8, 0, 0xf6f1e6, Math.PI / 2);
  B.box(5, 20, 5, 0, 0, 11, 0xf6f1e6); B.box(5.2, 0.3, 5.2, 0, 16, 11, 0xd9d2c2);
  B.sphere(2.9, 0, 22.5, 11, 0x4f7d5d, 1.1, 10); B.cone(1.2, 3, 8, 0, 24.5, 11, 0x4f7d5d); B.cyl(0.12, 0.12, 2.4, 4, 0, 27.4, 11, 0xe7c35a);
  B.box(1.4, 0.15, 0.15, 0, 29, 11, 0xe7c35a);
  B.cyl(1, 1, 0.2, 12, 0, 17.5, 13.55, 0x3b3b4a, Math.PI / 2);
  for (const z of [-5, 0, 5]) { W.box(0.2, 2.6, 1, 5.05, 3, z, PAL.win); W.box(0.2, 2.6, 1, -5.05, 3, z, PAL.win); }
  return { body: B.build(), roof: R.build(), win: W.build(), lights: [[0, 3, 15, 8]] };
}
function makeBusStop() {
  const B = new GB(), R = new GB();
  B.box(6, 2.6, 0.2, 0, 0, -1.2, PAL.glass); B.box(0.15, 2.6, 2.4, -3, 0, 0, PAL.metal); B.box(0.15, 2.6, 2.4, 3, 0, 0, PAL.metal);
  R.box(6.6, 0.25, 2.8, 0, 2.6, 0, PAL.snow); B.box(4, 0.4, 0.6, 0, 0.6, -0.6, PAL.woodL);
  B.cyl(0.08, 0.08, 3.2, 4, 4, 0, 1, PAL.dark); B.cyl(0.6, 0.6, 0.12, 12, 4, 3.2, 1, PAL.yellow, Math.PI / 2);
  return { body: B.build(), roof: R.build(), win: null, lights: [[0, 2.3, 0, 7]] };
}

// Lifte: Stationen (lokal +x = bergauf)
function makeStation(type, top) {
  const B = new GB(), R = new GB(), W = new GB();
  const col = LIFTS[type].color;
  const lights = [];
  if (type === 'teppich') {
    if (!top) { B.box(3, 2.4, 2.4, -2.5, 0, 0, PAL.wood); R.box(3.6, 0.3, 3, -2.5, 2.4, 0, PAL.snow); W.box(0.2, 0.8, 1.2, -0.95, 1.2, 0, PAL.win); lights.push([-1, 2, 0, 5]); }
    else B.box(1, 0.6, 2, 1, 0, 0, col);
    return { body: B.build(), roof: R.empty ? null : R.build(), win: W.empty ? null : W.build(), lights };
  }
  if (type === 'schlepp') {
    B.box(4, 2.8, 3.2, -3.5, 0, 0, PAL.wood); R.roof(4, 3.2, 1.4, -3.5, 2.8, 0, PAL.snow, 0, 0.4);
    B.prism(3.95, 3.15, 1.35, -3.5, 2.8, 0, PAL.woodD);
    W.box(0.2, 0.9, 1.4, -1.45, 1.3, 0, PAL.win);
    B.cyl(0.25, 0.3, 6, 6, 2, 0, 0, col); B.box(0.5, 0.4, 7, 2, 6, 0, col);
    B.cyl(1.4, 1.4, 0.3, 14, 2, 6.3, 0, PAL.metalD);
    lights.push([-1, 2.5, 0, 6]);
    return { body: B.build(), roof: R.build(), win: W.build(), lights };
  }
  const g = type === 'gondel';
  const L = g ? 16 : 13, Wd = g ? 12 : 10, H = g ? 7 : 5.5;
  B.box(L, 1.2, Wd, 0, 0, 0, PAL.stoneD);
  B.box(L * 0.7, H, Wd * 0.9, -L * 0.12, 1.2, 0, col);
  B.box(L * 0.72, 0.5, Wd * 0.95, -L * 0.12, 1.2 + H, 0, PAL.white);
  R.box(L * 0.8, 0.6, Wd, -L * 0.12, 1.7 + H, 0, PAL.snow);
  for (const s of [-1, 1]) W.box(L * 0.5, H * 0.35, 0.2, -L * 0.12, 1.2 + H * 0.45, s * Wd * 0.45, 0xbfe0ff);
  // Seilscheibe vorne
  B.cyl(g ? 4 : 3.2, g ? 4 : 3.2, 0.5, 18, L * 0.32, H + 1.2, 0, PAL.metalD);
  B.box(1.2, H, 1.2, L * 0.32, 1.2, 0, PAL.metal);
  B.box(L * 0.4, 0.5, Wd * 0.9, L * 0.25, 1.2 + H * 0.7, 0, col);
  lights.push([0, H + 2.5, 0, 10]);
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}
function makePylon(type) {
  const B = new GB();
  const col = LIFTS[type].color;
  const h = 1; // wird skaliert
  B.cyl(0.03, 0.05, h, 6, 0, 0, 0, PAL.metal);
  return { geo: B.build(), col };
}
function makePylonTop(type) {
  const B = new GB();
  const w = type === 'gondel' ? 8 : type === 'sessel' ? 7.4 : 5;
  B.box(0.8, 0.8, w, 0, -0.8, 0, LIFTS[type].color);
  for (const s of [-1, 1]) B.cyl(0.4, 0.4, 1.4, 8, 0, -0.9, s * (w / 2 - 0.4), PAL.metalD, Math.PI / 2);
  return B.build();
}
function makeCarrier(type) {
  const B = new GB();
  const col = LIFTS[type].color;
  if (type === 'sessel') {
    B.box(0.12, 3.4, 0.12, 0, -3.4, 0, PAL.dark);
    B.box(0.12, 0.12, 4.2, 0, -3.4, 0, PAL.dark);
    B.box(1.3, 0.25, 4.4, 0.2, -4.3, 0, col); B.box(0.25, 1.3, 4.4, -0.45, -4.2, 0, col);
    B.box(0.15, 0.9, 0.15, 0.2, -4.3, 2.2, PAL.dark); B.box(0.15, 0.9, 0.15, 0.2, -4.3, -2.2, PAL.dark);
  } else if (type === 'gondel') {
    B.box(0.15, 2.2, 0.15, 0, -2.2, 0, PAL.dark);
    B.box(2.6, 2.6, 2.6, 0, -4.8, 0, col);
    B.box(2.66, 1.1, 2.3, 0, -3.6, 0, 0xcfe7ff); B.box(2.3, 1.1, 2.66, 0, -3.6, 0, 0xcfe7ff);
    B.box(2.8, 0.25, 2.8, 0, -2.2, 0, 0xffffff);
  } else if (type === 'schlepp') {
    B.box(0.08, 3.5, 0.08, 0, -3.5, 0, PAL.dark); B.box(0.15, 0.15, 1.5, 0, -3.6, 0, PAL.dark);
  } else {
    B.box(0.1, 0.1, 0.1, 0, 0, 0, PAL.dark);
  }
  return B.build();
}

// Bäume (Fichte), Winter- und Sommerversion
function makeTree(winter) {
  const B = new GB();
  B.add(new THREE.CylinderGeometry(0.25, 0.4, 2.2, 4, 1, true), 0x5a3a22, B.mat(0, 1.1, 0));
  const tiers = [[3.4, 5.4, 1.4], [2.5, 4.8, 4.6], [1.5, 4, 7.6]];
  tiers.forEach(([r, h, y], i) => {
    B.add(new THREE.ConeGeometry(r, h, 6, 1, true), i % 2 ? 0x2c6146 : 0x285a40, B.mat(0, y + h / 2, 0, i * 0.5));
    if (winter && i > 0) B.add(new THREE.ConeGeometry(r * 0.6, h * 0.42, 6, 1, true), 0xf2f6fb, B.mat(0, y + h * 0.79, 0, i * 0.5));
  });
  if (winter) B.add(new THREE.ConeGeometry(3.4 * 0.55, 5.4 * 0.3, 6, 1, true), 0xeef3fa, B.mat(0, 1.4 + 5.4 * 0.85, 0));
  return B.build();
}
function makeRock() {
  const B = new GB();
  B.add(new THREE.IcosahedronGeometry(1, 0), 0x8a8580, B.mat(0, 0.3, 0, 0, 0, 0, 1.3, 0.8, 1));
  return B.build();
}

// Figuren: Teil "jacke" (wird per Instanz eingefärbt) und Rest
function makeFigure(pose) {
  const J = new GB(), O = new GB();
  const skin = 0xf3c9a8, pants = 0x34343e, ski = 0x2a2a33;
  if (pose === 'ski') {
    O.box(0.12, 0.05, 1.7, 0.18, 0, 0.1, ski); O.box(0.12, 0.05, 1.7, -0.18, 0, 0.1, ski);
    O.box(0.18, 0.7, 0.22, 0.17, 0.05, 0.05, pants, 0, -0.45); O.box(0.18, 0.7, 0.22, -0.17, 0.05, 0.05, pants, 0, -0.45);
    J.box(0.55, 0.7, 0.35, 0, 0.65, -0.05, 0xffffff, 0, 0.35);
    O.sphere(0.17, 0, 1.45, 0.15, skin); J.sphere(0.18, 0, 1.53, 0.13, 0xffffff, 0.7);
    O.box(0.04, 1, 0.04, 0.38, 0.2, 0.1, 0x666666, 0, 0.3); O.box(0.04, 1, 0.04, -0.38, 0.2, 0.1, 0x666666, 0, 0.3);
  } else if (pose === 'stand' || pose === 'walk') {
    O.box(0.18, 0.8, 0.2, 0.12, 0, 0, pants); O.box(0.18, 0.8, 0.2, -0.12, 0, 0, pants);
    J.box(0.55, 0.72, 0.32, 0, 0.8, 0, 0xffffff);
    O.sphere(0.17, 0, 1.72, 0, skin); J.sphere(0.18, 0, 1.8, -0.02, 0xffffff, 0.7);
    if (pose === 'stand') { O.box(0.1, 0.05, 1.7, 0.15, 0, 0, ski); O.box(0.1, 0.05, 1.7, -0.15, 0, 0, ski); }
    else J.box(0.3, 0.4, 0.2, 0, 1, -0.25, 0xffffff); // Rucksack
  } else if (pose === 'sit') {
    O.box(0.18, 0.2, 0.6, 0.12, 0.45, 0.2, pants); O.box(0.18, 0.2, 0.6, -0.12, 0.45, 0.2, pants);
    O.box(0.16, 0.5, 0.18, 0.12, 0, 0.45, pants); O.box(0.16, 0.5, 0.18, -0.12, 0, 0.45, pants);
    J.box(0.55, 0.7, 0.32, 0, 0.6, -0.1, 0xffffff);
    O.sphere(0.17, 0, 1.5, -0.08, skin); J.sphere(0.18, 0, 1.58, -0.1, 0xffffff, 0.7);
    O.box(0.1, 0.05, 1.6, 0.15, -0.05, 0.7, ski); O.box(0.1, 0.05, 1.6, -0.15, -0.05, 0.7, ski);
  } else if (pose === 'bike') {
    for (const z of [-0.55, 0.55]) O.add(new THREE.TorusGeometry(0.36, 0.05, 4, 10), ski, O.mat(0, 0.38, z, Math.PI / 2));
    O.box(0.06, 0.06, 1.1, 0, 0.62, 0, 0x2f9d6a); O.box(0.06, 0.5, 0.06, 0, 0.4, -0.15, 0x2f9d6a);
    O.box(0.18, 0.5, 0.2, 0, 0.75, -0.15, pants, 0, -0.4);
    J.box(0.5, 0.6, 0.3, 0, 1, -0.05, 0xffffff, 0, 0.6);
    O.sphere(0.16, 0, 1.45, 0.25, skin); J.sphere(0.19, 0, 1.52, 0.25, 0xffffff, 0.7);
  } else if (pose === 'fallen') {
    J.box(0.55, 0.35, 0.75, 0, 0, 0, 0xffffff); O.sphere(0.17, 0, 0.18, 0.55, skin);
    O.box(0.1, 0.05, 1.7, 0.4, 0.3, -0.4, ski, 0.7); O.box(0.1, 0.05, 1.7, -0.3, 0.1, -0.5, ski, -0.5);
  }
  return { jacket: J.build(), other: O.build() };
}
function makeSled() {
  const B = new GB();
  B.box(0.9, 0.35, 1.6, 0, 0, 0, 0xd6453a); B.box(0.8, 0.5, 0.2, 0, 0.3, -0.7, 0xd6453a);
  return B.build();
}
