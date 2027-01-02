'use strict';
// Shader übersetzen, ohne dass das Bild darauf wartet.
// Der Browser übersetzt einen Shader nebenher, und mehrere zugleich, sobald sie angemeldet sind (KHR_parallel_shader_compile). Wer
// ihn aber gleich danach zum Zeichnen braucht, wartet, bis er fertig ist. So kam beim ersten Start einer nach dem anderen an die Reihe:
// An einem Windows-Rechner mit leerem Shader-Speicher stand das Spiel deshalb 20 Sekunden und länger. Jetzt in drei Schritten:
//  1. vorabStart (Ende von S3.init): die teuren Shader anmelden, bevor der Vorführberg entsteht. Ihre Materialien gibt es dann zum Teil
//     noch nicht. Das macht nichts: three.js gibt jedem Material mit denselben Angaben (Art, Texturen ja oder nein,
//     customProgramCacheKey, Instanzen, Lichter) dasselbe Programm. Ein Platzhalter genügt, und weil er bleibt, bleibt auch das Programm.
//  2. warten/bereit: Nach dem Aufbau eines Gebiets rechnet die Bildschleife erst ein Bild, ohne zu zeichnen (FX.trocken), meldet dabei
//     jeden Shader der Szene an und zeichnet erst, wenn alle fertig sind. So lange steht die Ladeanzeige, und die Zeit gehört dem Vorbauen.
//  3. Was erst später auftaucht, meldet der Startbildschirm im Leerlauf an (vorabRest), das Gelände echter Karten mit dem Laden (vorabKarte).
// Kennt der Browser die Erweiterung nicht, melden sich alle sofort als fertig, und alles läuft wie früher.
const SHADER_WARTE = 40000; // so lange (ms) wartet ein Bild höchstens, danach wird gezeichnet, auch wenn es dann stockt

Object.assign(S3, {
  warteU: null,        // laufendes Warten: { L: Programme, die noch fehlen (null: noch nicht angemeldet), t0 }
  neben: new WeakSet(), // Programme, auf die niemand wartet (vorabRest)
  platz: {},           // Platzhalter-Materialien je Schlüssel (bleiben für immer, damit ihre Programme bleiben)

  // Materialien mit Objektart anmelden: 0 Netz, 1 Instanzen, 2 Instanzen mit Farbe (statt des Materials geht auch ein fertiges Objekt)
  anmelden(L, neben, ziel = this.scene) {
    const R = this.renderer, P = R.info.programs, n = P.length, g = this.platzGeo(), s = new THREE.Scene();
    for (const [mat, art] of L) {
      const o = mat.isObject3D ? mat : art ? new THREE.InstancedMesh(g, mat, 1) : new THREE.Mesh(g, mat);
      if (art === 2) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
      s.add(o);
    }
    R.compile(s, this.camera, ziel); // Lichter und Nebel der echten Szene (oder der Vorschaubilder)
    if (neben) for (let i = n; i < P.length; i++) this.neben.add(P[i]);
  },
  // kleinste Geometrie mit allem, was in den Schlüssel eingeht (Normalen ja oder nein, Farbe mit drei Werten)
  platzGeo(ohne) {
    const T = this._sg || (this._sg = []), i = ohne ? 1 : 0;
    if (!T[i]) { T[i] = new THREE.BufferGeometry(); for (const [k, m] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['uv1', 2]]) if (!ohne || k !== 'normal') T[i].setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * m), m)); }
    return T[i];
  },
  // Bauvorschau, Ansichten, Ereignisse: kleine Shader, die beim ersten Mal trotzdem jeder 10 bis 30 ms aufhielten. Die Materialien
  // entstehen erst dort (strip, handleMesh, ringMesh, radiusDiscMat, cLabelMat, foodMat; led und beam in show.js; Spur in
  // fahren.js): hier mit denselben Angaben für Nebel, Seiten, Durchsichtigkeit, Textur, Farbe je Ecke (drei oder vier Werte) und „hat Normalen“
  klein() {
    if (this._klein) return this._klein;
    const map = this.leerTex(0), side = THREE.DoubleSide, M = (ohne, q) => [new THREE.Mesh(this.platzGeo(ohne), new THREE.MeshBasicMaterial({ transparent: true, ...q })), 0], L = (m) => [new THREE.Line(this.platzGeo(true), m), 0];
    const deckend = this.platzGeo(true).clone(), spur = M(true, { side, vertexColors: true }); deckend.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12), 4)); spur[0].geometry = deckend; const rillen = M(true, { map, side, vertexColors: true }); rillen[0].geometry = deckend; // Spur der Pistenraupe (raupe.js)
    return (this._klein = [spur, rillen, M(true, { map, side, fog: false }), M(true, { side }), M(true, { side, vertexColors: true }), M(false, {}), M(true, { map }), M(true, { map, fog: false }), M(true, { side, vertexColors: true, fog: false, toneMapped: false }),
      M(false, { side, fog: false }), M(false, { map, fog: false, transparent: false }), L(new THREE.LineBasicMaterial()), L(new THREE.LineBasicMaterial({ transparent: true })), L(new THREE.LineDashedMaterial())]);
  },
  // Gelände-Material der Stufe als Platzhalter (terrMat: die Texturen zählen nur als „vorhanden“, der Inhalt nicht)
  terrPlatz(art, ort) {
    const k = 'terr' + art + (ort ? 'o' : '') + (this.Q.std ? 's' : '') + (this.Q.sparkle ? 'g' : '');
    return this.platz[k] || (this.platz[k] = this.terrMat(art, this.leerTex(0), this.leerTex(1), !!ort));
  },
  leerTex(kanal) { const T = this._st || (this._st = []); if (!T[kanal]) { T[kanal] = new THREE.DataTexture(new Uint8Array(4), 1, 1); T[kanal].needsUpdate = true; T[kanal].channel = kanal; } return T[kanal]; },
  // Schattenpass: three.js nimmt dafür ein eigenes Material; Seite und „hat eine Textur“ übernimmt es vom gerade gezeichneten. Der Pass
  // rechnet ohne Nebel und in eine Textur, beides geht in den Schlüssel ein (sonst entstehen Programme, die niemand nutzt)
  tiefeAnmelden() {
    if (!this.sun.castShadow) return;
    const R = this.renderer, prev = R.getRenderTarget(), fog = this.scene.fog, L = [], P = (side, map) => {
      const k = 'tiefe' + side + (map ? 't' : ''), m = this.platz[k] || (this.platz[k] = new THREE.MeshDepthMaterial());
      m.side = side; if (map) m.map = this.leerTex(0); return m;
    };
    for (const side of [THREE.BackSide, THREE.DoubleSide]) for (let art = 0; art < 3; art++) L.push([P(side), art]);
    if (CURMAP) L.push([P(THREE.BackSide, true), 0]); // Fels und Steilwände
    R.setRenderTarget(this._trt || (this._trt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }))); this.scene.fog = null;
    try { this.anmelden(L); } finally { this.scene.fog = fog; R.setRenderTarget(prev); }
  },

  // Ende von init: alles, was der Startbildschirm braucht. Kleine zuerst, das Fernbild der Bäume wird beim Aufbau gleich gezeichnet
  vorabStart() {
    if (Bench.on) return;
    const R = this.renderer, prev = R.getRenderTarget(), rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), P = this.noisePass();
    R.setRenderTarget(rt); // für Texturen gelten andere Angaben (Farbraum, Tonwertkurve) als für das Bild
    this.anmelden([[this.impMat(), 0]]);
    R.compile(P.scene, P.cam);
    for (const m of [FX.eroMat(), FX.rockMat(), FX.rockMat2(), FX.needleMat()]) { FX.quad.material = m; R.compile(FX.scene, FX.cam); }
    R.setRenderTarget(null); this.tiefeAnmelden();
    this.anmelden([[this.matBody, 0], [this.matBodyM, 0], [this.matBody, 2], [this.terrPlatz('boden'), 0], [this.panoStoff(), 0], [this.matWin, 0], [this.matTreeV, 2], [this.matFig, 2], [this.matTree, 1]]);
    R.setRenderTarget(prev); rt.dispose();
  },
  // echte Karte gewählt: ihr Gelände übersetzen, während sie geladen wird. Karten mit Fels und Boden der Orte nach Vermessung brauchen
  // andere Shader als die übrigen (fehlt hier eine, dauert nur ihr Laden beim ersten Mal länger)
  vorabKarte(id) {
    if (Bench.on) return;
    const ort = ['donautal', 'fridingen'].includes(id);
    this.anmelden([[this.terrPlatz('boden', ort), 0], [this.terrPlatz(ort ? 'fels' : 'wand', ort), 0], [this.roadMaterial(), 0], ...(ort ? [[this.matHecke, 0]] : [])]);
  },
  // im Leerlauf des Startbildschirms, eins nach dem anderen: was im Spiel sonst beim ersten Auftauchen stockte. Zuerst die Bilder der
  // Bauleiste (null), die braucht jeder gleich
  vorabRest() {
    if (this._rest === undefined) this._rest = [null, this.klein(), [[this.seilStoff(), 0]], [[this.matGlassSt, 0]], [[this.matGlass, 1]], [[this.matFigJ, 2]], [[this.matHecke, 0]], [[Schilder.stoff(), 1]], this.isMobile() ? null : [[this.verdecktStoff(), 0]], [[this.terrPlatz('wand'), 0]], [[this.terrPlatz('boden', true), 0]], [[this.terrPlatz('fels', true), 0]]];
    if (!this._rest.length || this._restP && !this._restP.every((p) => p.isReady())) return;
    const P = this.renderer.info.programs, n = P.length;
    while (this._rest.length && P.length === n) { const e = this._rest.shift(); if (e) this.anmelden(e, true); else Thumbs.vorab(); }
    this._restP = P.slice(n);
  },

  // was erst entsteht, wenn die Kamera herangeht oder die Platzsuche fertig ist, und deshalb nicht in der Szene steht
  spaet() { return [...(Game.demo ? [] : [[this.seilStoff(), 0], [this.matGlassSt, 0], [this.matGlass, 1], [this.matFigJ, 2], [Schilder.stoff(), 1], ...(this.isMobile() ? [] : [[this.verdecktStoff(), 0]]), ...this.klein()]), ...Xmas.vorab(this.G)]; },

  // neues Gebiet, neue Stufe, Grafik zurück: das nächste Bild erst zeichnen, wenn seine Shader fertig sind
  warten() { if (!Bench.on) this.warteU = { L: null, t0: 0 }; },
  // Darf gezeichnet werden? (Bildschleife)
  bereit() {
    const W = this.warteU;
    if (!W || !this.G) return true;
    if (!W.L) {
      FX.trocken = true; this.warteU = null; // geht dabei etwas schief, nicht für immer warten
      try { this.frame(0); this.tiefeAnmelden(); this.anmelden(this.spaet()); if (!Game.demo) Thumbs.vorab(); } finally { FX.trocken = false; }
      this.warteU = W;
      // auf alles warten, was die Szene nutzt, samt Nachbearbeitung und Vorberechnungen – nur nicht auf das, was nebenher läuft
      const S = new Set(), E = this.renderer.properties;
      this.scene.traverse((o) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { const q = E.get(m).programs; if (q) for (const p of q.values()) S.add(p); } });
      W.L = this.renderer.info.programs.filter((p) => S.has(p) || !this.neben.has(p)); W.t0 = performance.now();
    }
    W.L = W.L.filter((p) => !p.isReady());
    if (W.L.length && performance.now() - W.t0 < SHADER_WARTE) return false;
    this.warteU = null;
    // Auch ein fertiger Shader hält das Bild beim ersten Gebrauch auf: three.js fragt dann nach seinen Uniformen, und der Browser antwortet
    // erst, wenn die Grafikkarte alles davor erledigt hat (20 bis 60 ms). Deshalb jetzt fragen, auch für die, die erst später auftauchen
    for (const p of this.renderer.info.programs) if (p.isReady()) p.getUniforms();
    return true;
  },
});
