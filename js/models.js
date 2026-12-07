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
  // gebogene Schale (Bogen in x-y um Mittelpunkt, Breite entlang z)
  arc(cx, cy, r, a0, a1, z0, z1, seg, color) {
    const g = new THREE.BufferGeometry(), P = [];
    for (let i = 0; i < seg; i++) {
      const t0 = a0 + (a1 - a0) * i / seg, t1 = a0 + (a1 - a0) * (i + 1) / seg;
      const x0 = cx + Math.cos(t0) * r, y0 = cy + Math.sin(t0) * r, x1 = cx + Math.cos(t1) * r, y1 = cy + Math.sin(t1) * r;
      P.push(x0, y0, z0, x1, y1, z0, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y0, z1);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    return this.add(g, color);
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
function makeBuilding(type, level = 1) {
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
    case 'teich': {
      const rx = 21, rz = 15, N = 40;
      B.add(new THREE.CylinderGeometry(0.9, 1, 2.4, N, 1, true), 0x7c8566, B.mat(0, 1.2, 0, 0, 0, 0, rx, 1, rz));
      B.add(new THREE.CylinderGeometry(0.9, 0.76, 2.4, N, 1, true), 0x6d685a, B.mat(0, 1.2, 0, 0, 0, 0, rx, 1, rz));
      B.add(new THREE.CylinderGeometry(1, 1, 0.3, N), 0x37444c, B.mat(0, 0.15, 0, 0, 0, 0, rx * 0.77, 1, rz * 0.77));
      for (let k = 0; k < N; k++) {
        const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
        const x0 = Math.cos(a0) * rx * 0.95, z0 = Math.sin(a0) * rz * 0.95, x1 = Math.cos(a1) * rx * 0.95, z1 = Math.sin(a1) * rz * 0.95;
        R.box(Math.hypot(x1 - x0, z1 - z0) + 0.3, 0.25, 2, (x0 + x1) / 2, 2.4, (z0 + z1) / 2, PAL.snow, -Math.atan2(z1 - z0, x1 - x0));
        if (k % 2 === 0) B.box(0.12, 1.2, 0.12, Math.cos(a0) * rx * 1.01, 1.6, Math.sin(a0) * rz * 1.01, PAL.woodD);
      }
      // Entnahmebauwerk mit Steg
      B.box(4, 2.8, 3.4, rx * 0.97, 1.2, 0, PAL.stone); R.roof(4, 3.4, 1.2, rx * 0.97, 4, 0, PAL.snow, Math.PI / 2, 0.4);
      B.box(6, 0.25, 1.2, rx * 0.72, 2.2, 0, PAL.metal);
      B.cyl(0.35, 0.35, 8, 8, rx * 0.97 + 4, 0.3, 0, PAL.metalD, 0, Math.PI / 2);
      h = 5; break;
    }
    case 'sprengmast': {
      B.box(2.2, 0.8, 2.2, 0, 0, 0, PAL.stoneD);
      B.cyl(0.32, 0.42, 6.4, 8, 0, 0.8, 0, PAL.metalD);
      B.cyl(0.45, 0.45, 3.8, 10, 0, 5.2, 1.3, 0xa8b0b8, 1.0);
      B.add(new THREE.ConeGeometry(0.95, 1.3, 10, 1, true), 0xa8b0b8, B.mat(0, 6.2, 3.1, 0, -2.15, 0));
      B.box(1.3, 1, 0.9, 0.9, 2.4, 0, PAL.yellow); B.box(1.3, 0.1, 0.95, 0.9, 3.4, 0, PAL.metalD);
      B.box(1.5, 0.06, 1.1, -0.7, 7.3, -0.4, 0x24344f, 0, 0.55); B.cyl(0.03, 0.03, 2.2, 3, -0.2, 7.3, -0.2, PAL.dark);
      W.box(0.25, 0.25, 0.25, 0.9, 3.5, 0.3, 0xff4a3a); lights.push([0.9, 3.7, 0.3, 2.5]);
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
  if (level > 1) h = Math.max(h, levelExtras(type, level, B, R, W, lights));
  return { body: B.build(), roof: R.empty ? null : R.build(), win: W.empty ? null : W.build(), lights, h };
}

// Sichtbare Erweiterungen der Ausbaustufen (innerhalb der Grundfläche)
function levelExtras(type, lv, B, R, W, lights) {
  const d = BUILDINGS[type];
  const umb = (x, z, c) => { B.cyl(0.08, 0.08, 3, 4, x, 0.4, z, PAL.dark); B.cone(2.2, 1, 8, x, 3, z, c); B.box(1.4, 0.7, 1, x, 0.4, z, PAL.woodD); };
  const flowers = (x0, x1, y, z) => { for (let x = x0; x <= x1; x += 0.8) B.sphere(0.32, x, y, z, [0xd6453a, 0xff7aa8, 0xd6453a][Math.round(x * 3) % 3], 0.8, 6); };
  const flag = (x, z, c, h = 7) => { B.cyl(0.06, 0.06, h, 4, x, 0, z, PAL.metal); B.box(1.6, 1, 0.05, x + 0.8, h - 1.2, z, c); };
  let h = 0;
  switch (type) {
    case 'huette':
      B.box(11, 0.4, 3, 0, 0, 6, PAL.woodL); umb(-3, 6.3, PAL.red); umb(3, 6.3, PAL.yellow);
      flowers(-5, 5, 3.4, 4.75);
      if (lv >= 3) { B.box(5, 3.2, 4, -3.2, 0.7, -1, PAL.wood); R.roof(5, 4, 1.6, -3.2, 3.9, -1, PAL.snow, Math.PI / 2, 0.5); W.box(0.2, 1.2, 2.5, -5.75, 2, -1, PAL.win); flag(5.5, 5.5, PAL.red); for (let k = 0; k < 8; k++) W.sphere(0.15, -5 + k * 1.4, 4.2, 7.4, [0xffd84a, 0xff7aa8, 0x7ad0ff][k % 3], 1, 5); lights.push([0, 3, 7, 10]); }
      h = 10; break;
    case 'restaurant':
      W.box(6, 3.6, 5, 9, 0, 4, 0xcfe7ff); R.box(6.4, 0.3, 5.4, 9, 3.6, 4, PAL.snow);
      if (lv >= 3) { B.box(14, 3.2, 10, -2, 12.4, -3, PAL.wood); W.box(14.05, 1.8, 10.05, -2, 13, -3, 0xcfe7ff); R.box(15, 0.4, 11, -2, 15.6, -3, PAL.snow); flag(10, -8, PAL.red, 18); umb(-8, 9, 0x2f74e0); umb(8, 9, 0x2f9d6a); }
      h = lv >= 3 ? 18 : 12; break;
    case 'kiosk':
      B.box(2.6, 0.8, 1.2, 0, 0, 2.6, PAL.woodD); B.box(0.8, 0.5, 0.8, -1.5, 0, 2.6, PAL.woodL); B.box(0.8, 0.5, 0.8, 1.5, 0, 2.6, PAL.woodL);
      if (lv >= 3) { B.sphere(2.2, 0, 0, -0.5, 0xf4f7fb, 0.75, 10); lights.push([0, 1.6, 1.8, 6]); }
      h = 4; break;
    case 'schirmbar':
      B.box(3, 2.2, 2, 0, 0, -6.5, PAL.dark); B.box(3.2, 0.3, 2.2, 0, 2.2, -6.5, 0x9b59d0);
      if (lv >= 3) { R.add(new THREE.ConeGeometry(8.4, 3.6, 10, 1, true), 0xfff4e6, R.mat(0, 10.2, 0)); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; B.cyl(0.15, 0.15, 8.6, 5, Math.cos(a) * 7.6, 0, Math.sin(a) * 7.6, PAL.woodD); } }
      h = 12; break;
    case 'parkplatz':
      for (const [x, z] of [[-18, 0], [18, 0]]) { B.cyl(0.08, 0.08, 6, 4, x, 0, z, PAL.metal); W.box(0.8, 0.3, 0.4, x, 6, z, 0xfff6cc); lights.push([x, 6, z, 10]); }
      if (lv >= 3) {
        for (let f = 0; f < 3; f++) { B.box(30, 0.6, 24, 0, 3 + f * 3.2, 0, 0x9a9894); for (const [x, z] of [[-14, -11], [14, -11], [-14, 11], [14, 11]]) B.box(0.8, 3.2, 0.8, x, f * 3.2, z, 0x7a7874); }
        B.box(30.4, 1, 24.4, 0, 9.4, 0, 0xc8c6c2); R.box(30, 0.2, 24, 0, 10.4, 0, PAL.snow);
        B.box(3, 0.4, 14, 16.5, 1.5, 0, 0x8a8884, 0, 0.2);
        const cc = [PAL.red, 0x2f74e0, PAL.yellow, 0xe8e8e8, PAL.dark, 0x2f9d6a];
        for (let f = 1; f < 3; f++) for (let k = 0; k < 6; k++) B.box(1.9, 1.1, 4.2, -12 + k * 4.5, 3.6 + (f - 1) * 3.2, -6 + (k % 2) * 12, cc[(k + f) % 6]);
      } else for (let k = 0; k < 5; k++) B.box(1.9, 1.1, 4.2, -14 + k * 4, 0.3, 0, [0xf07c28, 0x18a0b8, 0xe8e8e8, PAL.red, 0x2f74e0][k]);
      h = lv >= 3 ? 12 : 7; break;
    case 'hotel':
      B.box(26, 3.4, 18, 0, 13.5, 0, PAL.cream);
      for (let k = 0; k < 8; k++) W.box(1.6, 1.6, 0.2, -11.4 + k * 3.25, 14.4, 9.05, PAL.win);
      R.roof(26, 18, 6, 0, 16.9, 0, PAL.snow, 0, 1.2);
      if (lv >= 3) { B.box(8, 0.6, 6, -9, 0, 12.5, 0xd9d2c2); B.box(7, 0.3, 5, -9, 0.6, 12.5, 0x4fb4e6); B.sphere(3, 9, 2.5, 13, 0xcfe7ff, 0.7, 12); flag(-12.5, 9.8, 0xf2b134, 24); flag(12.5, 9.8, 0xd6453a, 24); lights.push([-9, 2, 12.5, 12]); }
      h = 24; break;
    case 'verleih': case 'skischule': case 'bikeshop':
      B.box(4.5, 3, 4, 7, 0.4, -1, d.cat === 'service' ? PAL.cream : PAL.wood); R.box(5, 0.3, 4.4, 7, 3.4, -1, PAL.snow);
      if (lv >= 3) { flag(-6.5, 5.5, type === 'skischule' ? 0x2f74e0 : PAL.red); B.box(6, 1.4, 0.2, 0, 5.2, 4.6, 0xf2b134); }
      h = 9; break;
    case 'rettung':
      B.box(3, 0.8, 1.2, 4.5, 0, 6.3, PAL.red); B.box(1.2, 0.8, 0.8, 4.5, 0.8, 6.0, PAL.dark);
      if (lv >= 3) {
        B.cyl(5, 5, 0.3, 20, -1, 0, -2, 0x9a9894); B.box(2.4, 0.05, 0.4, -1, 0.31, -2, 0xffffff); B.box(0.4, 0.05, 2.4, -1.8, 0.31, -2, 0xffffff); B.box(0.4, 0.05, 2.4, -0.2, 0.31, -2, 0xffffff);
        B.box(4, 1.8, 1.8, -1, 0.9, -2, PAL.red); B.box(1.6, 1.2, 1.6, 0.6, 1.1, -2, 0xcfe7ff); B.box(3.6, 0.3, 0.4, -3.8, 2, -2, PAL.red);
        B.box(9, 0.06, 0.4, -1, 3.1, -2, PAL.dark); B.box(0.4, 0.06, 9, -1, 3.1, -2, PAL.dark);
      }
      h = 9; break;
    case 'kanone':
      B.cyl(1.1, 1.1, 1.8, 14, 0.6, 7.2, 0, 0xd9a51f, 0, -1.2);
      if (lv >= 3) { B.cyl(0.06, 0.06, 3, 4, -0.4, 7.5, 0.4, PAL.metal); B.sphere(0.2, -0.4, 10.6, 0.4, PAL.red); }
      h = 11; break;
    case 'pistenraupe':
      B.box(5, 5.4, 10, -9.8, 0, -1.5, 0x9aa4ae); R.box(5.6, 0.4, 10.6, -9.8, 5.4, -1.5, PAL.snow);
      if (lv >= 3) { B.cyl(1.2, 1.2, 4, 12, 9, 0, -5, 0xd6453a, Math.PI / 2); addCat(B, -9.8, 0, 6.5, 0.3); }
      h = 8; break;
    case 'flutlicht':
      for (let i = 0; i < 2; i++) W.box(0.9, 0.8, 0.15, -1.1 + i * 2.2, 18.6, 0.32, 0xfff6cc);
      B.box(3.4, 1.2, 0.6, 0, 18.4, 0, 0xdddddd);
      h = 20; break;
    case 'teich':
      for (let k = 0; k < 5; k++) B.box(0.8, 0.8, 0.8, -12 + k * 6, 0, -16.5, PAL.stoneD);
      B.box(3, 0.5, 1.3, -6, 1.3, 4, PAL.red); // Boot
      if (lv >= 3) {
        B.box(9, 4.5, 7, 0, 0, 20.5, PAL.cream); R.roof(9, 7, 2, 0, 4.5, 20.5, PAL.snow, 0, 0.5); W.box(5, 1.2, 0.2, 0, 2.5, 24.05, PAL.win);
        B.cyl(0.45, 0.45, 12, 8, 0, 0.6, 13, PAL.metalD, Math.PI / 2); lights.push([0, 3, 25, 6]);
      }
      h = 6; break;
    case 'sprengmast':
      B.box(1.4, 1.8, 1, -1.1, 0.8, 0.9, 0x5f6873); B.cyl(0.05, 0.05, 3.5, 3, -1.1, 2.6, 0.9, PAL.dark);
      h = 9; break;
    case 'funpark':
      B.prism(5, 7, 3.4, 8, 0, -14, 0xffffff, Math.PI / 2, 3.5); B.box(0.2, 0.2, 8, -9, 1.3, 2, PAL.metal);
      if (lv >= 3) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = k / 5 * Math.PI / 2; B.box(14, 0.6, 1.6, 0, 4.5 - Math.cos(a) * 4.5, 10 + s * (6 - Math.sin(a) * 4.5), 0xf4f7fb, 0, s * a); }
      h = 7; break;
    case 'spielplatz':
      B.box(2.6, 6, 2.6, -7, 0, 5, PAL.woodL); B.prism(3, 3, 2, -7, 6, 5, 0x2f9d6a);
      if (lv >= 3) { B.box(8, 0.4, 6, 4, 0, 4, 0xd9d2c2); B.box(7, 0.2, 5, 4, 0.4, 4, 0x4fb4e6); B.cyl(0.4, 0.4, 3, 8, 4, 0.4, 4, 0xf2b134); }
      h = 8; break;
    case 'aussicht':
      B.box(1.8, 0.3, 9, 0, 5, -8, PAL.woodL); for (const s of [-1, 1]) B.box(0.1, 1, 9, s * 0.9, 5.3, -8, PAL.metal);
      W.box(1.6, 0.05, 8, 0, 5.32, -8, 0xcfe7ff);
      if (lv >= 3) { B.cyl(0.25, 0.25, 9, 6, 0, 0, -13, PAL.metalD); B.cyl(0.03, 0.03, 9, 3, 0, 9, -13, PAL.dark, 1.2); flag(4, 4, PAL.red, 10); }
      h = 10; break;
  }
  return h;
}

// Baustelle: Zaun, Kran, Bagger, Material (Ursprung = Mitte, Größe r)
function makeSite(r) {
  const B = new GB();
  const n = Math.max(6, Math.round(r * 0.9));
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    B.box(0.15, 1.2, 0.15, x, 0, z, 0xf07c28);
    const a2 = (i + 1) / n * Math.PI * 2, x2 = Math.cos(a2) * r, z2 = Math.sin(a2) * r;
    const L = Math.hypot(x2 - x, z2 - z);
    B.box(L, 0.35, 0.06, (x + x2) / 2, 0.75, (z + z2) / 2, i % 2 ? 0xffffff : 0xd6453a, -Math.atan2(z2 - z, x2 - x));
  }
  // Kran
  const ch = Math.max(14, r * 1.4);
  B.box(1, ch, 1, r * 0.55, 0, -r * 0.5, 0xf2c230);
  B.box(r * 1.4, 0.8, 0.8, r * 0.3, ch, -r * 0.5, 0xf2c230);
  B.box(3, 1.4, 1.4, r * 0.55 + 3, ch - 1.4, -r * 0.5, 0x7a7874);
  B.box(0.08, ch * 0.5, 0.08, -r * 0.2, ch * 0.5, -r * 0.5, PAL.dark);
  // Bagger
  B.box(3, 1.2, 2, -r * 0.5, 0, r * 0.35, PAL.dark); B.box(2.6, 1.6, 2, -r * 0.5, 1.2, r * 0.35, 0xf2b134);
  B.box(3.2, 0.4, 0.4, -r * 0.5 + 2.6, 2.6, r * 0.35, 0xf2b134, 0, 0, -0.5);
  // Material
  B.add(new THREE.ConeGeometry(2.2, 1.6, 7), 0xb59a72, B.mat(r * 0.3, 0.8, r * 0.45));
  for (let k = 0; k < 3; k++) B.box(4, 0.3, 0.5, -r * 0.1, 0.3 * k, -r * 0.1 + k * 0.6, PAL.woodL);
  return B.build();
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
  if (v >= 4) return makeChalet(v);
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
// Größere Ferienhäuser und Pensionen des wachsenden Dorfs
function makeChalet(v) {
  const B = new GB(), R = new GB(), W = new GB();
  const w = 16, d = 12, wall = v === 4 ? 0xf3ead8 : 0xe8dcc6;
  B.box(w, 3.6, d, 0, 0, 0, wall); B.box(w, 3, d, 0, 3.6, 0, PAL.wood); B.box(w, 2.6, d, 0, 6.6, 0, PAL.woodD);
  R.roof(w, d, 4.2, 0, 9.2, 0, PAL.snow, 0, 1.2); B.prism(w - 0.1, d - 0.1, 4.1, 0, 9.2, 0, PAL.wood);
  for (const y of [3.4, 6.4]) { B.box(w + 0.4, 0.25, 1.4, 0, y, d / 2 + 0.7, PAL.woodL); B.box(w + 0.4, 0.9, 0.12, 0, y + 0.25, d / 2 + 1.35, PAL.woodD); }
  for (let i = 0; i < 4; i++) { const x = -6 + i * 4; W.box(1.4, 1.4, 0.2, x, 1.3, d / 2 + 0.05, PAL.win); W.box(1.2, 1.6, 0.2, x, 4.2, d / 2 + 0.05, PAL.win); W.box(1.2, 1.4, 0.2, x, 7.2, d / 2 + 0.05, PAL.win); }
  for (let k = 0; k < 7; k++) B.box(0.5, 0.5, 0.4, -6 + k * 2, 4.15, d / 2 + 1.45, 0xd6453a);
  if (v === 5) { B.box(7, 0.8, 0.2, 0, 2.6, d / 2 + 0.1, 0x2f6a4a); B.box(3, 2.4, 0.3, 0, 0, d / 2 + 0.2, PAL.woodD); }
  B.box(1, 2.2, 1, 4, 11.5, -1.5, PAL.stoneD);
  return { body: B.build(), roof: R.build(), win: W.build(), lights: [[0, 2, d / 2 + 2, 7], [4, 14, -1.5, 0]] };
}
// Bahnhof (Gleis entlang x)
function makeTrainStation() {
  const B = new GB(), R = new GB(), W = new GB();
  const lights = [];
  B.box(70, 0.9, 6, 0, 0, 0, PAL.stone); B.box(70, 0.1, 0.4, 0, 0.9, 2.8, PAL.yellow);
  B.box(22, 6, 10, 0, 0, -8, 0xefe2c8); R.roof(22, 10, 3.4, 0, 6, -8, PAL.snow, 0, 0.9); B.prism(21.9, 9.9, 3.3, 0, 6, -8, 0xefe2c8);
  for (let i = 0; i < 5; i++) W.box(1.6, 2.2, 0.2, -8 + i * 4, 1.4, -2.95, PAL.win);
  B.box(3, 3, 0.4, 0, 0.9, -2.9, PAL.woodD);
  B.cyl(1.1, 1.1, 0.2, 14, 0, 7.5, -2.85, 0xffffff, Math.PI / 2); B.box(0.1, 0.8, 0.1, 0, 7.6, -2.7, PAL.dark);
  B.box(9, 1, 0.3, 0, 4.4, -2.85, 0x2f74e0);
  for (const x of [-30, -18, 18, 30]) { B.cyl(0.15, 0.15, 3.6, 5, x, 0.9, -1.2, PAL.metalD); }
  R.box(64, 0.25, 4.4, 0, 4.5, -0.6, PAL.snow);
  for (const x of [-26, -10, 10, 26]) lights.push([x, 4.2, 0, 7]);
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}
// Zug aus Lok und drei Wagen (fährt entlang x)
function makeTrain() {
  const B = new GB(), W = new GB();
  const car = (x, L, col, loco) => {
    B.box(L, 3.2, 3, x, 0.9, 0, col); B.box(L, 0.5, 3.05, x, 2.5, 0, 0xffffff);
    B.box(L - 1, 0.4, 2.6, x, 4.1, 0, PAL.metal);
    for (const s of [-1, 1]) for (let k = 0; k < (loco ? 1 : Math.floor(L / 3)); k++) W.box(1.6, 1, 0.1, x - L / 2 + 2 + k * 3, 2.6, s * 1.53, 0x9fc7e8);
    for (const dx of [-L / 2 + 2.5, L / 2 - 2.5]) B.box(2.4, 0.9, 2.4, x + dx, 0, 0, PAL.dark);
    if (loco) { W.box(0.1, 1.1, 2.4, x + L / 2 + 0.02, 2.6, 0, 0x9fc7e8); B.box(1, 1.2, 0.2, x + L / 2 - 0.5, 4.5, 0, PAL.dark); }
  };
  car(0, 18, 0xc8443a, true); car(-20, 20, 0xc8443a); car(-41, 20, 0xc8443a); car(-62, 20, 0xc8443a);
  return { body: B.build(), win: W.build() };
}
function makeCar() {
  const B = new GB();
  B.box(4.2, 1, 1.8, 0, 0.35, 0, 0xffffff); B.box(2.3, 0.75, 1.65, -0.3, 1.35, 0, 0xffffff);
  B.box(2.1, 0.6, 1.7, -0.3, 1.4, 0, 0x26303a);
  for (const x of [-1.3, 1.3]) for (const z of [-0.85, 0.85]) B.box(0.7, 0.7, 0.25, x, 0, z, 0x1a1a1a);
  return B.build();
}
function makeBus() {
  const B = new GB();
  B.box(12, 2.6, 2.5, 0, 0.5, 0, 0xf2c230); B.box(11.6, 0.9, 2.55, 0, 1.7, 0, 0x26303a); B.box(0.1, 1.4, 2.2, 6.02, 1.3, 0, 0x26303a);
  B.box(11, 0.3, 2.2, 0, 3.1, 0, 0xdddddd);
  for (const x of [-4, 4]) for (const z of [-1.2, 1.2]) B.box(1, 1, 0.3, x, 0, z, 0x1a1a1a);
  return B.build();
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
function makeStation(type, top, color) {
  const B = new GB(), R = new GB(), W = new GB();
  const def = LIFTS[type];
  const col = color ?? def.color;
  const lights = [];
  const st = def.station;
  const tr = liftTrack(type);
  if (st === 'hut') {
    if (def.carrier === 'belt') {
      if (!top) { B.box(3, 2.4, 2.4, -2.5, 0, 0, PAL.wood); R.box(3.6, 0.3, 3, -2.5, 2.4, 0, PAL.snow); W.box(0.2, 0.8, 1.2, -0.95, 1.2, 0, PAL.win); lights.push([-1, 2, 0, 5]); }
      else B.box(1, 0.6, 2, 1, 0, 0, col);
    } else {
      B.box(4, 2.8, 3.2, -3.5, 0, top ? 3 : -3, PAL.wood); R.roof(4, 3.2, 1.4, -3.5, 2.8, top ? 3 : -3, PAL.snow, 0, 0.4);
      B.prism(3.95, 3.15, 1.35, -3.5, 2.8, top ? 3 : -3, PAL.woodD);
      W.box(0.2, 0.9, 1.4, -1.45, 1.3, top ? 3 : -3, PAL.win);
      B.cyl(0.25, 0.3, 6.5, 6, 2, 0, 0, col); B.box(0.6, 0.5, tr * 2 + 1.5, 2, 6.3, 0, col);
      B.cyl(tr, tr, 0.3, 18, 2, 6.8, 0, PAL.metalD);
      lights.push([-1, 2.5, top ? 3 : -3, 6]);
    }
    return { body: B.build(), roof: R.empty ? null : R.build(), win: W.empty ? null : W.build(), lights };
  }
  if (st === 'fix') {
    // Stahlgerüst mit liegendem Umlaufrad, kleines Bedienhaus seitlich
    const wy = STATION_H.fix;
    B.box(9, 0.8, tr * 2 + 5, 0, 0, 0, PAL.stoneD);
    for (const z of [-tr - 1.5, tr + 1.5]) B.box(0.6, wy - 0.4, 0.6, 1, 0.8, z, PAL.metal);
    B.box(1.4, 0.8, tr * 2 + 4, 1, wy + 0.4, 0, col);
    B.cyl(tr, tr, 0.5, 22, 2.6, wy - 0.25, 0, PAL.metalD); B.cyl(0.6, 0.6, 1.2, 8, 2.6, wy - 0.3, 0, col);
    B.box(4.5, 3, 3.6, -5.5, 0.8, -tr - 4, PAL.wood); R.roof(4.5, 3.6, 1.5, -5.5, 3.8, -tr - 4, PAL.snow, 0, 0.5);
    B.prism(4.45, 3.55, 1.45, -5.5, 3.8, -tr - 4, PAL.woodD); W.box(4, 1, 0.2, -5.5, 2, -tr - 2.15, PAL.win);
    lights.push([-5.5, 3, -tr - 1.6, 7]);
    return { body: B.build(), roof: R.build(), win: W.build(), lights };
  }
  if (st === 'rail') {
    B.box(18, 1, 8, top ? 4 : -4, 0, 0, PAL.stoneD);
    for (const x of [-4, 2, 8]) for (const z of [-3.5, 3.5]) B.box(0.4, 5, 0.4, (top ? 4 : -4) + x - 2, 1, z, PAL.metal);
    R.box(20, 0.5, 9.5, top ? 4 : -4, 6, 0, PAL.snow); B.box(20, 0.4, 9.5, top ? 4 : -4, 5.6, 0, col);
    B.box(6, 4.2, 4, top ? -3 : -10, 1, -6.5, PAL.cream); R.roof(6, 4, 1.6, top ? -3 : -10, 5.2, -6.5, PAL.snow, 0, 0.4);
    W.box(5, 1.2, 0.2, top ? -3 : -10, 3, -4.45, PAL.win);
    lights.push([top ? 4 : -4, 5, 0, 12]);
    return { body: B.build(), roof: R.build(), win: W.build(), lights };
  }
  const big = st === 'large' || st === 'tram';
  const L = st === 'tram' ? 22 : big ? 26 : 18, Wd = st === 'tram' ? 2 * tr + 9 : 2 * tr + 7, H = st === 'tram' ? 14 : big ? 10 : 7;
  B.box(L + 2, 1.4, Wd + 2, 0, 0, 0, PAL.stoneD);
  // Glasfront und Wände
  B.box(L * 0.7, H, Wd, -L * 0.12, 1.4, 0, 0xe9edf2);
  for (const sgn of [-1, 1]) W.box(L * 0.62, H * 0.55, 0.2, -L * 0.12, 1.4 + H * 0.2, sgn * Wd / 2 + sgn * 0.05, 0xbfe0ff);
  B.box(L * 0.74, 0.6, Wd + 0.6, -L * 0.12, 1.4 + H, 0, col);
  R.box(L * 0.8, 0.6, Wd + 1, -L * 0.12, 2 + H, 0, PAL.snow);
  // Seilscheibenhaube vorne (offen nach bergauf)
  const nose = L * 0.3;
  B.box(nose, H * 0.45, Wd * 0.95, L * 0.28, 1.4 + H * 0.5, 0, col);
  B.box(nose + 1, 0.4, Wd, L * 0.28, 1.4 + H * 0.95, 0, PAL.white);
  B.cyl(tr, tr, 0.6, 24, L * 0.3, STATION_H[st] - 0.3, 0, PAL.metalD);
  for (const z of [-Wd * 0.4, Wd * 0.4]) B.box(1, H * 0.5, 1, L * 0.3, 1.4, z, PAL.metal);
  // Schriftband
  B.box(L * 0.5, 1.2, 0.15, -L * 0.12, 1.4 + H * 0.82, Wd / 2 + 0.12, 0x2a2a33);
  if (st === 'tram') { B.box(6, H * 0.7, Wd * 0.7, L * 0.42, 1.4, 0, 0x5f6873); B.box(2, H, 2, -L * 0.45, 1.4 + H, Wd * 0.35, PAL.stone); }
  lights.push([0, H + 3, 0, 12], [-L * 0.12, 3, Wd / 2 + 1.5, 8]);
  return { body: B.build(), roof: R.build(), win: W.build(), lights };
}
// Stütze (wird je Lift zusammengebaut): Rohr oder Gittermast
function addPylon(B, type, x, y0, top, z, ang) {
  const def = LIFTS[type];
  const h = top - y0;
  const tr = liftTrack(type);
  const c = Math.cos(-ang), s = Math.sin(-ang);
  const rot = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  if (def.pylon === 'lattice') {
    const g = new THREE.CylinderGeometry(1.2, 3.2, h, 4, 1, true);
    B.add(g, 0x7d8794, B.mat(x, y0 + h / 2, z, -ang + Math.PI / 4));
    for (let yy = 6; yy < h - 2; yy += 7) {
      const w = lerp(4.4, 1.7, yy / h);
      B.add(new THREE.BoxGeometry(w, 0.3, w), 0x5f6873, B.mat(x, y0 + yy, z, -ang));
    }
    B.add(new THREE.BoxGeometry(2.4, 1.6, tr * 2 + 5), LIFTS[type].color, B.mat(x, top - 0.3, z, -ang));
    for (const sz of [-tr, tr]) { const [px, pz] = rot(0, sz); B.add(new THREE.BoxGeometry(3.4, 1, 1.6), 0x4f5864, B.mat(px, top + 0.4, pz, -ang)); }
  } else {
    B.add(new THREE.CylinderGeometry(0.35, 0.6, h + 0.5, 8), 0x8a939e, B.mat(x, y0 - 0.5 + (h + 0.5) / 2, z));
    B.add(new THREE.BoxGeometry(0.8, 0.8, tr * 2 + 1.2), def.color, B.mat(x, top - 0.8, z, -ang));
    // Rollenbatterien
    for (const sz of [-tr, tr]) for (let k = -1; k <= 1; k++) {
      const [px, pz] = rot(k * 0.8, sz);
      B.add(new THREE.CylinderGeometry(0.32, 0.32, 0.25, 10), 0x3c434d, B.mat(px, top - 0.1, pz, -ang, Math.PI / 2));
    }
    if (h > 6) { const [px, pz] = rot(0, 0); B.add(new THREE.BoxGeometry(0.15, h * 0.6, 0.6), 0x5f6873, B.mat(px + 0.4, y0 + h * 0.35, pz, -ang)); }
  }
}
// Fahrzeuge: Ursprung am Seil, +x = Fahrtrichtung
function makeCarrier(type, color, hood) {
  const B = new GB(), Gl = new GB();
  const def = LIFTS[type];
  const col = color ?? def.color;
  // Tiefe unter dem Seil, damit Sitzfläche bzw. Kabinenboden in der Station auf Einstiegshöhe liegen
  const SH = STATION_H[def.station] || 5;
  const seatY = -(SH - 0.5) / CARRIER_SCALE, floorY = -(SH - 0.3) / CARRIER_SCALE;
  const chair = (n) => {
    const w = n * 0.65, y = seatY;
    B.box(0.14, 0.2, 0.5, 0, -0.1, 0, PAL.metalD);
    B.box(0.1, -y - 0.9, 0.1, 0, y + 0.9, 0, PAL.dark);
    B.box(0.1, 0.1, w * 0.6, 0, y + 0.9, 0, PAL.dark);
    for (const z of [-w * 0.3, w * 0.3]) B.box(0.08, 0.9, 0.08, -0.25, y, z, PAL.dark);
    B.box(0.55, 0.12, w, 0.15, y - 0.12, 0, col); B.box(0.1, 0.75, w, -0.15, y - 0.05, 0, col, 0, 0, 0.12);
    for (const z of [-w / 2, w / 2]) B.box(0.06, 0.5, 0.06, 0.15, y, z, PAL.dark);
    B.box(0.05, 0.05, w, 0.55, y + 0.62, 0, PAL.metal); B.box(0.05, 0.05, w, 0.6, y - 0.45, 0, PAL.metal);
    if (hood) {
      Gl.arc(0.05, y + 0.1, 0.85, -0.3, Math.PI * 0.62, -w / 2 - 0.05, w / 2 + 0.05, 10, 0xff9a40);
      B.box(0.06, 0.06, w + 0.1, 0.05 + Math.cos(-0.3) * 0.85, y + 0.1 + Math.sin(-0.3) * 0.85, 0, PAL.dark);
    }
  };
  const cabin = (L, Wd, H, y, glass = 0xcfe7ff) => {
    B.box(L, H, Wd, 0, y, 0, col);
    Gl.box(L + 0.06, H * 0.45, Wd * 0.88, 0, y + H * 0.4, 0, glass); Gl.box(L * 0.88, H * 0.45, Wd + 0.06, 0, y + H * 0.4, 0, glass);
    B.box(L + 0.2, 0.25, Wd + 0.2, 0, y + H, 0, 0xf4f4f4);
    B.box(L * 0.9, 0.2, Wd * 0.9, 0, y - 0.2, 0, PAL.dark);
  };
  switch (def.carrier) {
    case 'chair': chair(def.seats); break;
    case 'kombi': chair(def.seats); break;
    case 'gondola': { const H = 2.3, top = floorY + H; B.box(0.15, -top - 0.2, 0.15, 0, top, 0, PAL.dark); B.box(0.5, 0.3, 0.6, 0, -0.2, 0, PAL.metalD); cabin(2.2, 2.0, H, floorY); break; }
    case 'funitel': {
      const H = 2.5, top = floorY + H;
      B.box(0.2, 0.2, 3.4, 0, -0.3, 0, PAL.metalD);
      for (const z of [-1.5, 1.5]) B.box(0.15, -top - 0.3, 0.15, 0, top, z, PAL.dark);
      cabin(3.0, 4.0, H, floorY); break;
    }
    case 'tri': {
      const H = 2.6, top = floorY + H;
      B.box(2.8, 0.8, 2.2, 0, -0.1, 0, PAL.metalD);
      for (const x of [-1, 1]) for (const z of [-0.9, 0.9]) B.cyl(0.35, 0.35, 0.3, 10, x, 0.5, z, PAL.dark, Math.PI / 2);
      B.box(0.25, -top, 0.25, 0, top, 0, PAL.dark);
      cabin(4.2, 3.2, H, floorY); break;
    }
    case 'tram': {
      const H = 3.3, top = floorY + H;
      B.box(4, 1, 2.6, 0, -0.2, 0, PAL.metalD);
      for (const x of [-1.5, -0.5, 0.5, 1.5]) for (const z of [-0.9, 0.9]) B.cyl(0.35, 0.35, 0.3, 10, x, 0.6, z, PAL.dark, Math.PI / 2);
      B.box(0.35, -top - 0.2, 0.35, 0, top, 0, PAL.dark); B.box(5, 0.3, 0.3, 0, top, 0, PAL.dark);
      cabin(7.4, 3.8, H, floorY);
      break;
    }
    case 'train':
      // Ursprung auf der Schiene
      B.box(9.5, 0.6, 2.6, 0, 0.3, 0, PAL.dark);
      for (let i = 0; i < 3; i++) { const x = -3 + i * 3; B.box(2.9, 2.6 - i * 0.25, 2.8, x, 0.9 + i * 0.35, 0, col); Gl.box(2.4, 1, 2.86, x, 1.9 + i * 0.35, 0, 0xcfe7ff); }
      B.box(9.6, 0.25, 2.9, 0, 3.5 + 0.7, 0, 0xf4f4f4);
      break;
    case 'tbar':
      B.box(0.08, 3.5, 0.08, 0, -3.5, 0, PAL.dark); B.box(0.15, 0.15, 1.5, 0, -3.6, 0, PAL.dark); break;
    case 'plate':
      B.box(0.06, 3.2, 0.06, 0, -3.3, 0, PAL.dark); B.cyl(0.32, 0.32, 0.1, 10, 0, -3.4, 0, col); break;
    default: B.box(0.1, 0.1, 0.1, 0, 0, 0, PAL.dark);
  }
  return { body: B.build(), glass: Gl.empty ? null : Gl.build() };
}

// Bäume (Fichte), Winter- und Sommerversion
function makeTree(winter) {
  // Schlanke Fichte: 6 hängende Etagen, oben spitz, Schnee auf den Zweigen
  const B = new GB();
  B.add(new THREE.CylinderGeometry(0.18, 0.32, 2.4, 5, 1, true), 0x4a3020, B.mat(0, 1.2, 0));
  const N = 6;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), r = 2.7 * (1 - f * 0.78) + 0.25, h = 3.3 - f * 0.9, y = 1.3 + i * 1.95;
    const col = i % 2 ? 0x1d3a2b : 0x214232;
    B.add(new THREE.ConeGeometry(r, h, 7, 1, true), col, B.mat(0, y + h / 2, 0, i * 0.7));
    if (winter) B.add(new THREE.ConeGeometry(r * 0.72, h * 0.34, 7, 1, true), i % 2 ? 0xe9eef6 : 0xf2f5fa, B.mat(0, y + h * 0.84, 0, i * 0.7 + 0.2));
  }
  B.add(new THREE.ConeGeometry(0.35, 2.2, 5, 1, true), 0x1d3a2b, B.mat(0, 1.3 + N * 1.95 + 0.4, 0));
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
    J.box(0.14, 0.5, 0.14, 0.34, 0.75, 0.12, 0xffffff, 0, 0.9); J.box(0.14, 0.5, 0.14, -0.34, 0.75, 0.12, 0xffffff, 0, 0.9);
    O.box(0.1, 0.1, 0.1, 0.36, 0.62, 0.42, 0x34343e); O.box(0.1, 0.1, 0.1, -0.36, 0.62, 0.42, 0x34343e);
    O.box(0.035, 1.15, 0.035, 0.4, 0.05, 0.25, 0x666666, 0, 0.35); O.box(0.035, 1.15, 0.035, -0.4, 0.05, 0.25, 0x666666, 0, 0.35);
    O.box(0.2, 0.15, 0.2, 0, 1.38, -0.05, 0xf2b134); // Brille
  } else if (pose === 'stand' || pose === 'walk') {
    O.box(0.18, 0.8, 0.2, 0.12, 0, 0, pants); O.box(0.18, 0.8, 0.2, -0.12, 0, 0, pants);
    J.box(0.55, 0.72, 0.32, 0, 0.8, 0, 0xffffff);
    O.sphere(0.17, 0, 1.72, 0, skin); J.sphere(0.18, 0, 1.8, -0.02, 0xffffff, 0.7);
    if (pose === 'stand') { O.box(0.1, 0.05, 1.7, 0.15, 0, 0, ski); O.box(0.1, 0.05, 1.7, -0.15, 0, 0, ski); }
    else J.box(0.3, 0.4, 0.2, 0, 1, -0.25, 0xffffff); // Rucksack
  } else if (pose === 'tour') {
    O.box(0.18, 0.8, 0.2, 0.12, 0.05, 0, pants); O.box(0.18, 0.8, 0.2, -0.12, 0.05, 0, pants);
    J.box(0.55, 0.72, 0.32, 0, 0.85, 0, 0xffffff, 0, 0.15);
    O.sphere(0.17, 0, 1.76, 0.08, skin); J.sphere(0.18, 0, 1.84, 0.06, 0xffffff, 0.7);
    O.box(0.1, 0.05, 1.7, 0.15, 0, 0.1, ski); O.box(0.1, 0.05, 1.7, -0.15, 0, 0.1, ski);
    O.box(0.36, 0.5, 0.25, 0, 1, -0.28, 0xd6453a);
    O.box(0.035, 1.3, 0.035, 0.38, 0.05, 0.35, 0x666666, 0, -0.25); O.box(0.035, 1.3, 0.035, -0.38, 0.05, -0.2, 0x666666, 0, 0.25);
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
