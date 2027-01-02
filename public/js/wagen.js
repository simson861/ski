'use strict';
// Autos fahren (seit 3.39.0): In jedes geparkte Auto und in die Urlauberautos auf der Straße kann man einsteigen, zu Fuß (laufen.js) oder mit einem
// Tipp darauf. Gefahren wird mit Fahrt (fahren.js), Ride.r.kfz ist dann die Karosserie aus AUTO_TYP. Modelle: makeFahrAuto (fahrzeuge.js).
// Wer ein geparktes Auto nimmt, nimmt es aus der Liste der geparkten (geholt); es steht danach dort, wo man es lässt (liste, gezeichnet wie ein
// abgestelltes Quad von Fahrt.zeigen). Nichts wird gespeichert, mit der Jahreszeit oder einem anderen Spiel steht alles wieder am alten Platz
{
  const sommer = { zug: 0.5, brems: 0.5, quer: 0.55, vorn: 0.56, roll: 0.07, luft: 0.0012, spur: 0.9, laut: 0.6 }, grund = {
    asphalt: { zug: 0.85, brems: 0.9, quer: 0.92, vorn: 0.84, roll: 0.014, luft: 0, laut: 0.45 }, weg: { zug: 0.58, brems: 0.55, quer: 0.6, vorn: 0.6, roll: 0.035, luft: 0.0003, staub: [0.62, 0.55, 0.44], spur: 0.5, laut: 1 },
    wiese: sommer, wald: { ...sommer, roll: 0.11, luft: 0.003, laut: 0.8 }, bach: { zug: 0.38, brems: 0.5, quer: 0.45, vorn: 0.42, roll: 0.24, luft: 0.03, wasser: 1, laut: 1 },
    // Winter: geräumte Straße griffig, sonst rutschig; im Tiefschnee kommt man nur langsam voran
    strasse: { zug: 0.48, brems: 0.42, quer: 0.5, vorn: 0.48, roll: 0.02, luft: 0, staub: [0.9, 0.92, 0.96], spur: 0.3, laut: 0.7 }, piste: { zug: 0.34, brems: 0.3, quer: 0.36, vorn: 0.34, roll: 0.06, luft: 0.001, staub: [0.97, 0.98, 1], spur: 1, laut: 0.6 },
    tief: { zug: 0.34, brems: 0.5, quer: 0.4, vorn: 0.36, roll: 0.17, luft: 0.006, staub: [0.97, 0.98, 1], spur: 1, tief: 1, laut: 0.4 }, eis: { zug: 0.14, brems: 0.12, quer: 0.12, vorn: 0.14, roll: 0.015, luft: 0, spur: 0.2, laut: 0.6 },
    aper: { zug: 0.5, brems: 0.5, quer: 0.55, vorn: 0.55, roll: 0.06, luft: 0.001, spur: 0.5, laut: 0.7 },
  };
  // s Maßstab 1: die geparkten Autos sind auch so groß. Kippen kann ein Auto kaum (hs), nach einem Aufprall bleibt es stehen (sturz)
  const werte = { kompakt: ['Auto', 52, 1, 0.5], kombi: ['Kombi', 50, 1, 0.52], suv: ['SUV', 54, 0.95, 0.66], van: ['Van', 44, 0.92, 0.66] };
  for (const a of AUTO_ARTEN) {
    const A = AUTO_TYP[a], [name, P, lenk, hs] = werte[a], e = (A.x[1] - A.x[0]) / 2 - A.W, m = (A.x[0] + A.x[1]) / 2;
    FAHR[a] = { s: 1, name, icon: a === 'suv' || a === 'van' ? '🚙' : '🚗', hand: 1, P, luft: 0.0007, zieh: 0.4, L: A.ax[1] - A.ax[0], ein: 0.6 * lenk, einV: 9, gier: 6, hs, mbr: 0.9, unter: 0.1, rueck: 7, wank: 0.06, breit: A.W, lang: [A.x[1] - 0.2, A.x[0] + 0.2], stoss: [m + e, m, m - e], sturz: Infinity, hakt: 1.2,
      zd: 1.22, lampe: A.x[1] + 0.15, leise: 0.55, dreh: [850, 5400, 2] };
    FAHR.grund[a] = a === 'suv' ? { ...grund, wiese: { ...sommer, zug: 0.62 }, tief: { ...grund.tief, zug: 0.44, roll: 0.14 }, piste: { ...grund.piste, zug: 0.44 }, strasse: { ...grund.strasse, zug: 0.56 } } : grund;
  }
}

const Wagen = {
  geholt: new Set(), liste: [], n: 0, M: new Map(), // weggefahrene Einträge aus Maps.gruen.autos und gartenAutos(); bewegte Fahrzeuge { key, kfz, farbe, box, x, y, z, h }; Modelle
  raupe: { x: [-2.8, 2.7], W: 2.2 }, // Umriss der Pistenraupe ohne Schild und Fräse
  nah: 1.7,                                          // so nah (m) am Blech muss man zum Einsteigen stehen
  leeren() { if (this.geholt.size) S3.autoK = null; this.geholt.clear(); this.liste = []; for (const m of this.M.values()) for (const k in m) if (m[k] && m[k].dispose) m[k].dispose(); this.M.clear(); },
  modell(art, p) {
    const me = Fahrt.art(Game.G), k = art + (p.farbe || 0) + (p.box ? 'b' : '') + me; let m = this.M.get(k); if (m) return m;
    const q = makeFahrAuto(art, p.farbe ?? 0xaab0b6, p.box), F = FZ[art], H = fzHaendeRad(me), E = (L) => Fahrt.eins(L);
    m = { fest: E(q.fest), rad: [q.rad, q.rad], lenker: q.lenker, vorn: E(q.vorn), innen: E(q.innen), arme: E(H.L), unterarm: Fahrt.modell(me).unterarm, gelenk: { huefte: [F.auge[0], F.auge[1] - 0.64, F.auge[2] - 0.2], schulter: [0.188, 0.44, 0.115], hals: [0, 0.548, 0.155], hand: H.hand } };
    m.steht = E([m.fest, ...F.rad.flatMap(([x, z]) => [Fahrt.an(q.rad, x, F.r, z), Fahrt.an(q.rad, -x, F.r, z, Math.PI)])]);
    for (const o of [m.fest, q.rad, m.lenker, m.vorn, m.innen, m.arme, m.steht]) { o.shared = true; o.computeBoundingSphere(); } this.M.set(k, m); return m;
  },
  // alle Autos, in die man im Umkreis R einsteigen kann: [x, z, Richtung, Karosserie, Quelle]
  um(x, z, R) {
    const M = CURMAP, L = [], da = (a, b) => Math.abs(a - x) < R && Math.abs(b - z) < R;
    if (M && M.gruen && S3.autoN) { const hier = gartenAutos(); for (const A of [M.gruen.autos, hier]) for (const a of A) if (da(a[0], a[1]) && !this.geholt.has(a) && (!S3.ortFrei || S3.ortFrei(a[0], a[1])) && (A === hier || !gartenHier(a[0], a[1]))) { const [t, um] = autoArt(a); L.push([a[0], a[1], a[2] + um, AUTO_ARTEN[t], { park: a }]); } }
    for (const A of [S3.cars || [], Verkehr.autos]) for (const a of A) if (a.wx !== undefined && !a.dead && !a.bus && da(a.wx, a.wz)) L.push([a.wx, a.wz, a.wh || 0, a.art || 'kombi', { fahrt: a }]);
    return L;
  },
  // Abstand eines Punkts vom Blech
  abstand(art, x, z, h, px, pz) { const A = AUTO_TYP[art] || this.raupe, c = Math.cos(h), n = Math.sin(h), dx = px - x, dz = pz - z, l = dx * c + dz * n, q = -dx * n + dz * c; return Math.hypot(Math.max(A.x[0] - l, 0, l - A.x[1]), Math.max(0, Math.abs(q) - A.W)); },
  // Fahrzeug, in das oder auf das man jetzt steigen würde: { art, eigen | p | park | fahrt } oder null
  naechstes(r) {
    const f = r.fuss; let best = null, bd = 1e9; const nimm = (d, grenze, o) => { if (d < grenze && d < bd) { bd = d; best = o; } };
    const dist = (art, x, z, h) => (FZ[art].auto || FZ[art].kette ? this.abstand(art, x, z, h, f.x, f.z) : Math.max(0, Math.hypot(x - f.x, z - f.z) - LAUF.nah + this.nah));
    nimm(dist(r.kfz, r.x, r.z, r.h), this.nah, { art: r.kfz, eigen: true });
    for (const p of Fahrt.plaetze(Game.G)) { if (p.key === r.platz) continue; const q = Fahrt.ort(p); if (Math.abs(q.x - f.x) > 9 || Math.abs(q.z - f.z) > 9) continue; const art = Fahrt.kfz(p, Game.G); nimm(dist(art, q.x, q.z, q.h), this.nah, { art, p }); }
    for (const [x, z, h, art, o] of this.um(f.x, f.z, 8)) nimm(dist(art, x, z, h), this.nah, { art, x, z, h, ...o });
    return best;
  },
  nehmen(o) {
    const r = Ride.r; // ein Fahrzeug ohne festen Platz bleibt stehen, wo es ist
    if (r && r.kfz && r.platz === 'hier') { const p = { key: 'a' + ++this.n, kfz: r.kfz, farbe: r.farbe, box: r.box, x: r.x, y: r.y, z: r.z, h: r.h, name: '' }; this.liste.push(p); r.platz = p.key; }
    if (o.p) { Fahrt.start(o.p); return; }
    const p = { key: 'a' + ++this.n, kfz: o.art, x: o.x, z: o.z, y: Fahrt.hoch(o.x, o.z), h: o.h, name: '' };
    if (o.park) { p.farbe = ORT.autos[o.park[3]] || ORT.autos[2]; this.geholt.add(o.park); S3.autoK = null; p.kz = Schilder.nr(o.park[0], o.park[1]); } else { p.farbe = o.fahrt.col; p.kz = o.fahrt.kz || 0; p.box = o.fahrt.box ?? true; o.fahrt.dead = true; o.fahrt.wx = undefined; }
    this.liste.push(p); Fahrt.start(p);
  },
  // Tipp auf ein Auto, nur aus der Nähe: Aus der Höhe trifft man sonst statt des Hauses den Wagen davor
  tippen(px, py) {
    if (!S3.G || Game.demo || S3.cam.dist > 140) return false; const c = S3.camera.position; let best = null, bd = 1e9;
    for (const [x, z, h, art, o] of this.um(S3.cam.x, S3.cam.z, 160)) { const y = Fahrt.hoch(x, z) + 0.7, a = S3.toScreen(x, y, z); if (!a.vis) continue; const d = Math.hypot(x - c.x, y - c.y, z - c.z), w = Math.hypot(a.x - px, a.y - py); if (w < Math.max(12, 1.3 * S3.H / (2 * Math.tan(S3.camera.fov * Math.PI / 360)) / d) && w < bd) { bd = w; best = { art, x, z, h, ...o }; } }
    if (!best) return false; this.nehmen(best); return true;
  },
  // abgestellte Autos stehen im Weg (Fahrt.sammeln); das eigene nicht
  hindernis(U, nah) { const e = Ride.r && Ride.r.platz; for (const p of Fahrt.plaetze(Game.G)) { const q = Fahrt.ort(p), A = p.kfz === 'raupe' ? { x: [-4.4, 3.8], W: 2.5 } : AUTO_TYP[p.kfz]; if (!A || p.key === e || !nah(q.x, q.z)) continue; const m = (A.x[0] + A.x[1]) / 2; U.eck.push({ x: q.x + Math.cos(q.h) * m, z: q.z + Math.sin(q.h) * m, w: A.x[1] - A.x[0] - 0.6, d: A.W * 2 - 0.6, k: 0.3, rot: q.h, hart: 1 }); } },
};
