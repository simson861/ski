'use strict';
// Selbst fahren: Der Spieler fährt eine Piste aus der Verfolgersicht ab. Eigener Zustand neben der Simulation
// (wie der Fotomodus): nichts davon wird gespeichert, die Gäste fahren währenddessen in normalem Tempo weiter.
// Die Fahrt läuft in echten Sekunden, nicht in Spielminuten.

const RIDE = {
  g: 9.81,
  liftDrop: 1.5, liftMinH: 2.5, liftRail: 3.5, liftV: 45, liftMin: 6, liftMax: 22, // Liftfahrt: Augen unter dem Seil, Mindesthöhe über Grund, Höhe über dem Gleis (m), Tempo (m/s), kürzeste und längste Dauer (s)
  steepTouch: 0.8,                       // am Handy (Touch-Knöpfe sichtbar) auf roten und schwarzen Pisten zusätzlich gedrosselt
  steep: 0.7,                            // rote und schwarze Pisten: Tempo auf diesen Anteil gedrosselt (mehr Widerstand, weniger Hocke)
  time: 2,                               // Zeitraffer der Fahrt: alles läuft doppelt so schnell ab (gleiche Linien, doppeltes Tempo)
  mu: 0.02, muRough: 0.03, muOff: 0.12, // Gleitreibung: präpariert, Zuschlag Buckelpiste, Tiefschnee neben der Piste
  drag: 0.0022, dragOff: 0.012,          // Luft- bzw. Schneewiderstand (mal v²)
  carve: 0.32,                           // Tempoverlust beim Kanten (mal Lenkeinschlag mal v)
  turn: 1.9, turnV: 22,                  // Drehrate im Stand (rad/s) und Tempo, bei dem sie sich halbiert
  brake: 8, push: 3.5, pushMax: 8,       // Schneepflug (m/s²), Anschieben (m/s²) bis zu diesem Tempo
  cruise: 27, cruiseK: 0.5, cruiseA: 2.5, // Schuss in der Hocke: auf flachen Pisten zieht es bis zu diesem Tempo (m/s) von selbst
  dist: 10, eye: 1.4, pitch: 0.17, fov: 64, fovV: 0.4, head: 1.7, // Verfolgerkamera
  boost: 0.9, boostV: 5,     // ↑ über dem Anschiebetempo: etwas Schub (m/s²) und höheres Hocke-Tempo (m/s)
  tiltDeg: 26, tiltMax: 0.75, tiltDead: 2, // Neigen: so viele Grad Schräglage geben den größten Einschlag (tiltMax), kleine Totzone um die Mitte
  keySteer: 0.6, keyEase: 4.5,           // Tasten: nicht der volle Einschlag und etwas weicher (bei doppeltem Tempo sonst zu zackig)
  touchSteer: 0.38, touchEase: 3.5,      // Finger: nur halber Lenkeinschlag und weicheres Einlenken
  show: 0.75,                            // Anzeige: Das Tempo ist fürs Fahrgefühl überhöht, angezeigt wird ein glaubwürdiger Wert
  tree: 1.3, fallT: 1.6,                 // Abstand, ab dem ein Baum trifft; Dauer eines Sturzes
  boardNear: 6,                          // angestoßen, aber höchstens so weit (m) neben einer Talstation: trotzdem einsteigen
};
const RIDE_KEYS = {
  ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'b', KeyS: 'b', Space: 'b', ArrowUp: 'p', KeyW: 'p',
};

const Ride = {
  active: false, r: null, bar: null, hands: null, pad: null, padOn: new Set(), keys: new Set(), touch: new Map(),
  // Lenken durch Neigen des Geräts (Lagesensor): gemerkte Wahl, aktueller Zustand, letzte Schräglage in Grad, Nullstellung
  tilt: { on: false, deg: null, zero: null, bound: false },
  get tiltPref() { return Store.get('pistengaudi-ride-tilt') === '1'; },
  set tiltPref(v) { Store.set('pistengaudi-ride-tilt', v ? '1' : '0'); },
  get tiltCan() { return typeof DeviceOrientationEvent !== 'undefined' && matchMedia('(pointer: coarse)').matches; },
  // Schräglage des Bildschirms (Grad, rechts unten = positiv) aus den Sensorwinkeln. Gerechnet wird über die Richtung
  // „oben“ im Gerät: Das bleibt stetig, auch wenn das Handy im Querformat aufrecht gehalten wird (dort springen beta/gamma).
  tiltOf(beta, gamma, angle) {
    const b = beta * Math.PI / 180, g = gamma * Math.PI / 180;
    const ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b);
    const a = ((Math.round(angle / 90) % 4) + 4) % 4; // Bildschirmdrehung in Vierteln
    const along = a === 0 ? ux : a === 1 ? -uy : a === 2 ? -ux : uy; // Anteil von „oben“ entlang der Bildschirm-Rechtsachse
    return -Math.asin(clamp(along, -1, 1)) * 180 / Math.PI;
  },
  onTilt(e) {
    const T = this.tilt;
    if (e.beta === null || e.gamma === null) return;
    const so = window.screen && window.screen.orientation;
    T.deg = this.tiltOf(e.beta, e.gamma, so && typeof so.angle === 'number' ? so.angle : +window.orientation || 0);
    // Nullstellung: die Haltung beim Start, solange sie nicht schon stark schief ist
    if (T.zero === null) T.zero = Math.abs(T.deg) < 20 ? T.deg : 0;
  },
  // Einschalten braucht auf iPhone/iPad eine Erlaubnis, die nur direkt nach einem Fingertipp erfragt werden darf
  async tiltEnable(on) {
    const T = this.tilt;
    if (on && this.tiltCan) {
      try {
        if (typeof DeviceOrientationEvent.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') on = false;
      } catch (err) { on = false; }
      if (!on) UI.toast('Der Lagesensor ist nicht freigegeben – gelenkt wird weiter mit den Knöpfen.', 'warn', null, 3500);
    } else on = false;
    if (on && !T.bound) { T.bound = true; window.addEventListener('deviceorientation', (e) => { if (this.tilt.on) this.onTilt(e); }); }
    T.on = on; T.deg = null; T.zero = null;
    const b = this.bar && this.bar.querySelector('.rd-tilt');
    if (b) b.classList.toggle('primary', on);
    if (this.pad) this.pad.classList.toggle('tilt', on);
  },
  // Ansicht: Ich-Sicht (Vorgabe) oder Verfolger
  get fp() { return Store.get('pistengaudi-ride-fp') !== '0'; },
  set fp(v) { Store.set('pistengaudi-ride-fp', v ? '1' : '0'); },

  // Winter: Ski auf Pisten. Sommer: Mountainbike auf Bike-Trails und (grünen) Pisten – gleiche Fahrlogik, Lenker statt Händen.
  can(p) { return !!p && !!Game.G && p.pts.length > 2 && (p.type === 'piste' || (p.type === 'trail' && Game.G.season === 'summer')); },

  start(p) {
    const G = Game.G;
    if (!this.can(p)) return;
    Track.ride('fahren', p);
    if (this.active) this.stop(); // z. B. noch mit dem Quad unterwegs
    this.enter();
    this.reset(p);
  },
  // Bildschirm übernehmen: gemeinsam für Ski, Rad und die Fahrzeuge (fahren.js)
  enter() {
    const G = Game.G;
    if (Photo.active) Photo.close();
    UI.cancelTool(); UI.closeSheet();
    Input.stopMotion(); Input.keys.clear(); Input.pts.clear();
    this.camSave = { ...S3.cam, follow: null };
    this.fovSave = S3.camera.fov;
    this.speedSave = G.speed; G.speed = 1;
    this.active = true;
    S3.photo = true; // Nahstufen aller Modelle wie im Fotomodus
    S3.camera.fov = RIDE.fov; S3.camera.updateProjectionMatrix();
    document.body.classList.add('ride');
    this.buildBar();
  },
  // an den Start der Piste (oberes Ende) stellen
  reset(p) {
    const P = p.pts, n = P.length, down = P[0].y >= P[n - 1].y;
    const at = (i) => (down ? P[i] : P[n - 1 - i]), goal = at(n - 1);
    // Start: erster Pistenpunkt, der frei von Stationen und Gebäuden ist (Pisten beginnen oft direkt am Lift)
    const obs = obstacles(Game.G, null, { x: at(0).x, z: at(0).z, r: 200 });
    let k = 0;
    while (k < Math.min(n - 3, 12) && obs.some((o) => pointInRect(o, at(k).x, at(k).z, 6))) k++;
    const a = at(k), b = at(Math.min(n - 1, k + 2));
    const h = Math.atan2(b.z - a.z, b.x - a.x);
    this.r = {
      pid: p.id, name: p.name, x: a.x, z: a.z, y: 0, h, camH: h, v: 0, steer: 0, lean: 0,
      t: 0, vmax: 0, y0: 0, fall: 0, off: false, done: false, run: false, ci: 0, pitch: 0,
      goal: { x: goal.x, z: goal.z, r: Math.max(12, p.width * 0.8) }, obs: null, obsAt: null,
      fp: this.fp, eyeY: 0, lookY: 0, brake: 0, slow: 1, hm: 0, lift: null, bike: Game.G.season === 'summer', season: Game.G.season,
      lifts: this.liftList(),
    };
    this.tilt.zero = null; // Neustart: Haltung neu als Mitte nehmen
    this.r.y = this.r.y0 = this.groundY(this.r.x, this.r.z);
    S3.ride = this.r;
    this.keys.clear(); this.touch.clear(); this.padOn.clear();
    this.setResult('');
    this.camera(1);
    this.hud(true);
  },
  stop() {
    if (!this.active) return;
    Track.ride('fahren_ende');
    const G = Game.G;
    if (this.r && this.r.kfz) this.camSave = Fahrt.ende(this.r);
    this.active = false; this.r = null;
    Sound.ski(null);
    S3.ride = null; S3.photo = false;
    S3.camera.fov = this.fovSave || 42; S3.camera.updateProjectionMatrix();
    document.body.classList.remove('ride');
    if (this.bar) { this.bar.remove(); this.bar = null; }
    if (this.hands) { this.hands.remove(); this.hands = null; }
    if (this.pad) { this.pad.remove(); this.pad = null; }
    this.tilt.on = false;
    if (this.camSave) Object.assign(S3.cam, this.camSave);
    S3.cam.follow = null;
    if (G) G.speed = this.speedSave ?? 1;
    this.keys.clear(); this.touch.clear(); this.padOn.clear();
    UI.updateHud(true);
  },

  // ---------- Anzeige ----------
  buildBar() {
    const bar = el('div', '', '');
    bar.id = 'ridebar';
    bar.innerHTML = '<div class="rd-row"><span class="rd-stats"><b class="rd-v">0 km/h</b><span class="rd-t">0:00</span><span class="rd-h">0 Hm</span></span><span class="rd-btns">' +
      (this.tiltCan ? '<button class="btn rd-tilt" aria-label="Lenken durch Neigen">' + ICON('tilt') + '</button>' : '') + '<button class="btn rd-view" aria-label="Ansicht wechseln">' + ICON('camera') + '</button><button class="btn rd-again" aria-label="Neu starten">↻</button><button class="btn rd-close" aria-label="Beenden">' + ICON('close') + '</button></span></div>' +
      '<div class="rd-res" hidden></div>' +
      '<div class="rd-tip">' + (matchMedia('(pointer: coarse)').matches
        ? '◀ ▶ lenken (oder Handy neigen: Knopf oben) · ▲ beschleunigen · ▼ bremsen'
        : '← → lenken · ↑ beschleunigen · ↓ oder Leertaste bremsen · V Ansicht · R neu starten · Esc beenden') + '</div>';
    document.body.appendChild(bar);
    this.bar = bar;
    bar.querySelector('.rd-close').onclick = () => this.stop();
    bar.querySelector('.rd-again').onclick = () => this.again();
    bar.querySelector('.rd-view').onclick = () => this.toggleView();
    const tb = bar.querySelector('.rd-tilt');
    if (tb) tb.onclick = async () => { await this.tiltEnable(!this.tilt.on); this.tiltPref = this.tilt.on; if (this.tilt.on) UI.toast('Handy wie ein Lenkrad neigen. Die jetzige Haltung ist die Mitte.', 'info', null, 3000); };
    // Hände mit Stöcken am unteren Bildrand (nur Ich-Sicht): reine Bildschirmebene, kein 3D-Modell
    const hand = '<svg viewBox="0 0 200 260" aria-hidden="true"><path d="M104 120 L132 260 L118 260 L92 124 Z" fill="#30343c"/><rect x="84" y="62" width="20" height="40" rx="8" fill="#1d2027"/>' +
      '<path d="M206 262 L96 262 L66 160 L128 104 L206 176 Z" fill="#e2543f"/><path d="M206 262 L150 262 L108 122 L128 104 L206 176 Z" fill="#c4442f"/><path d="M66 160 L128 104 L140 116 L76 174 Z" fill="#2b2f3a"/>' +
      '<path d="M58 96 Q60 70 92 68 L122 70 Q142 76 138 104 L130 138 Q118 156 92 152 L70 144 Q54 132 58 96 Z" fill="#262a33"/><path d="M64 100 L132 100 M66 116 L130 118 M70 132 L124 134" stroke="#3b414d" stroke-width="4" stroke-linecap="round" fill="none"/>' +
      '<path d="M122 84 Q150 86 148 112 Q146 130 128 128 Z" fill="#1d2027"/></svg>';
    // Sommer: Lenker mit Vorderrad statt Händen mit Stöcken
    const grip = (x) => '<rect x="' + (x - 62) + '" y="128" width="124" height="34" rx="16" fill="#16181d"/><path d="M' + (x - 50) + ' 120 q50 -34 100 0 l8 44 q-58 30 -116 0 Z" fill="#262a33"/>' +
      '<path d="M' + (x - 34) + ' 132 h68 M' + (x - 36) + ' 148 h72" stroke="#3b414d" stroke-width="5" stroke-linecap="round"/>';
    const barSvg = '<svg viewBox="0 0 900 250" aria-hidden="true"><rect x="424" y="-10" width="52" height="150" rx="24" fill="#14161a"/><rect x="436" y="-10" width="28" height="150" rx="12" fill="#24272e"/>' +
      '<path d="M40 250 L110 150 L210 170 L190 250 Z M860 250 L790 150 L690 170 L710 250 Z" fill="#e2543f"/>' +
      '<path d="M130 148 Q300 150 380 128 L520 128 Q600 150 770 148" stroke="#2c3038" stroke-width="20" stroke-linecap="round" fill="none"/>' +
      '<path d="M232 142 l70 -26 M668 142 l-70 -26" stroke="#8a9099" stroke-width="7" stroke-linecap="round"/>' +
      '<rect x="410" y="112" width="80" height="44" rx="10" fill="#3a3f49"/><rect x="430" y="150" width="40" height="110" rx="8" fill="#2c3038"/>' + grip(150) + grip(750) + '</svg>';
    // Winter: zwischen den Händen die vorderen Ski in Pistengaudi-Blau mit Berglogo. Flach gezeichnet (Spitze oben);
    // CSS legt sie mit rotateX in die Tiefe, so verkürzen sich Logo und Schrift wie auf dem Schnee
    const ski = (k) => '<svg viewBox="0 0 100 600" aria-hidden="true"><defs>' +
      '<linearGradient id="skb' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ac8fa"/><stop offset="0.3" stop-color="#0a84ff"/><stop offset="1" stop-color="#0050c0"/></linearGradient>' +
      '<linearGradient id="skl' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ac8fa"/><stop offset="1" stop-color="#0a84ff"/></linearGradient>' +
      '<linearGradient id="skh' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
      // Kante und Belag, darauf die Decke mit Taillierung (Schaufel breit, Mitte schmal)
      '<path d="M50 2 C80 2 99 26 99 70 C99 92 96 110 93 140 L87 420 L90 600 L10 600 L13 420 L7 140 C4 110 1 92 1 70 C1 26 20 2 50 2 Z" fill="#0b1f3f"/>' +
      '<path d="M50 7 C77 7 94 29 94 70 C94 92 91 112 88 142 L82 420 L85 600 L15 600 L18 420 L12 142 C9 112 6 92 6 70 C6 29 23 7 50 7 Z" fill="url(#skb' + k + ')"/>' +
      // aufgebogene Schaufel: Glanz, Spitzenschutz
      '<path d="M50 7 C77 7 94 29 94 70 C94 80 93 88 92 96 L8 96 C7 88 6 80 6 70 C6 29 23 7 50 7 Z" fill="url(#skh' + k + ')"/>' +
      '<path d="M22 20 C34 9 66 9 78 20" stroke="#0b1f3f" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      // Zierstreifen und Logo (wie auf der Startkarte: weißer Berg auf blauem Verlauf)
      '<path d="M30 600 L36 250 L50 214 L64 250 L70 600" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="3"/>' +
      '<path d="M42 600 L44 262 L50 246 L56 262 L58 600 Z" fill="#5ac8fa" fill-opacity="0.45"/>' +
      '<g transform="translate(22 108) scale(0.875)"><rect width="64" height="64" rx="16" fill="url(#skl' + k + ')" stroke="#fff" stroke-width="3"/><path d="M8 48l16-22 8 10 7-9 17 21z" fill="#fff"/><path d="M24 26l-4.5 6.2 4.5-2 4 3.2z" fill="#dbeeff"/><path d="M39 27l-3.6 4.6 3.6-1.4 3.2 2.4z" fill="#dbeeff"/></g>' +
      '<text x="0" y="0" transform="translate(57 470) rotate(-90)" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="21" font-weight="800" letter-spacing="2.5" fill="#fff">PISTENGAUDI</text></svg>';
    const hands = el('div', '', Game.G.season === 'summer' ? '<div class="rb">' + barSvg + '</div>'
      : '<div class="rh l">' + hand + '</div><div class="rh r">' + hand + '</div><div class="rsk"><div class="rs l">' + ski('l') + '</div><div class="rs r">' + ski('r') + '</div></div><canvas class="rspray"></canvas>');
    hands.id = 'ridehands';
    // Knöpfe für den Finger: links lenken, rechts beschleunigen und bremsen. Sichtbar auf Touch-Geräten (und sobald ein Finger tippt).
    const pad = el('div', '', '<div class="rp-g l"><button class="rp" data-a="l" aria-label="Links lenken">◀</button><button class="rp" data-a="r" aria-label="Rechts lenken">▶</button></div>' +
      '<div class="rp-g r"><button class="rp" data-a="b" aria-label="Bremsen">▼</button><button class="rp go" data-a="p" aria-label="Beschleunigen">▲</button></div>');
    pad.id = 'ridepad';
    pad.hidden = !matchMedia('(pointer: coarse)').matches;
    for (const b of pad.querySelectorAll('.rp')) {
      const a = b.dataset.a, set = (on) => { if (on) this.padOn.add(a); else this.padOn.delete(a); b.classList.toggle('on', on); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* egal */ } set(true); });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => set(false));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    document.body.appendChild(pad);
    this.pad = pad;
    this.tiltEnable(this.tiltPref); // Start kommt aus einem Fingertipp: Erlaubnis darf hier erfragt werden
    document.body.appendChild(hands);
    this.hands = hands;
    setTimeout(() => { const t = bar.querySelector('.rd-tip'); if (t) t.classList.add('fade'); }, 9000);
  },
  toggleView() {
    if (this.r && this.r.kfz) { Fahrt.ansicht(); return; }
    this.fp = !this.fp;
    if (this.r) { this.r.fp = this.fp; this.camera(1); }
  },
  // Hände: beim Lenken geht die kurvenäußere Hand vor (links lenken → rechte Hand), beim Bremsen beide
  moveHands() {
    const r = this.r, H = this.hands;
    if (!H || !r) return;
    H.hidden = !r.fp || r.fall > 0 || !!r.lift;
    if (H.hidden) return;
    const bob = Math.sin(performance.now() / 160) * 1.2 * Math.min(1, r.v / 10);
    const rb = H.querySelector('.rb');
    if (rb) { // Lenker dreht mit dem Einschlag und rüttelt mit dem Tempo
      rb.style.transform = 'translate(-50%,' + (18 + bob * 1.5 + r.brake * 4).toFixed(1) + '%) rotate(' + (r.steer * 16).toFixed(1) + 'deg)';
      return;
    }
    const skis = H.querySelectorAll('.rs');
    for (const s of [-1, 1]) {
      const f = clamp(-s * r.steer + r.brake * 0.6, -1, 1);
      H.children[s < 0 ? 0 : 1].style.transform = 'translate(' + (-s * f * 14).toFixed(1) + '%,' + (46 - f * 34 + bob * s).toFixed(1) + '%) scale(' + (s * (1 - f * 0.1)).toFixed(3) + ',' + (1 - f * 0.1).toFixed(3) + ') rotate(' + (f * 7).toFixed(1) + 'deg)';
      // Ski: drehen mit dem Einschlag in die Kurve und kanten, rutschen etwas nach außen; Bremsen = Pflug (Spitzen zusammen)
      const k = skis[s < 0 ? 0 : 1];
      if (k) k.style.transform = 'translate(' + (-r.steer * 22 + s * r.brake * 40).toFixed(1) + '%,' + (bob * 0.6).toFixed(2) + '%) rotateX(72deg) rotateZ(' + (r.steer * 10 - s * r.brake * 6).toFixed(1) + 'deg) rotateY(' + (r.steer * 14).toFixed(1) + 'deg)';
    }
  },
  // Schnee staubt an den Ski: in Kurven an der Außenkante, beim Bremsen (Pflug) nach vorn, im Tiefschnee neben der Piste
  // öfter, bei Tempo ab und zu ein wenig. Ich-Sicht: eigene Bildschirmebene an den gezeichneten Ski; Verfolgersicht:
  // Partikel der Szene (S3.emit) an den Füßen. Nur im Winter, nicht am Lift und nicht im Sturz.
  spray(dt) {
    const r = this.r, H = this.hands, cv = H && H.querySelector('.rspray');
    const P = this.sp || (this.sp = []);
    const go = r && !r.bike && !r.lift && !(r.fall > 0) && r.v > 1.5;
    const turn = go ? Math.abs(r.steer) * Math.min(1, r.v / 10) : 0, brk = go ? r.brake * Math.min(1, r.v / 5) : 0;
    const dust = go && r.v > 7 ? (r.off ? 0.9 : 0.12) : 0; // Tiefschnee staubt, die Piste nur hier und da
    const n = (turn * 80 + brk * 90 + dust * 30) * dt; // Teilchen in diesem Bild (Erwartungswert)
    let k = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    if (r && !r.fp) { // Verfolgersicht: an den Füßen in der Szene
      const fx = Math.cos(r.h), fz = Math.sin(r.h), sx = -fz, sz = fx, out = -Math.sign(r.steer || 1);
      for (; k > 0; k--) {
        const t = Math.random(), kind = t < turn / (turn + brk + dust + 1e-6) ? 0 : t < (turn + brk) / (turn + brk + dust + 1e-6) ? 1 : 2;
        const side = kind === 0 ? out : Math.random() < 0.5 ? -1 : 1, sp = kind === 0 ? 3 + Math.random() * 4 : 1.5 + Math.random() * 2;
        const vf = kind === 1 ? 2 + r.v * 0.25 : r.v * 0.35; // Pflug schiebt Schnee nach vorn, sonst bleibt er zurück
        S3.emit('soft', { x: r.x + sx * side * 0.4 + (Math.random() - 0.5) * 0.6, y: r.y + 0.15, z: r.z + sz * side * 0.4 + (Math.random() - 0.5) * 0.6,
          vx: fx * vf + sx * side * sp, vy: 1.2 + Math.random() * (kind === 2 ? 1.5 : 2.5), vz: fz * vf + sz * side * sp,
          life: 0.5 + Math.random() * 0.5, max: 1, size: 0.45 + Math.random() * 0.6, grow: 1.6, col: [0.97, 0.98, 1], g: -5, drag: 0.94 });
      }
      k = 0;
    }
    if (!cv) return;
    // nichts in der Luft und nichts Neues: die Ebene bleibt, wie sie ist (leer). Jedes Löschen ließe den Browser die
    // bildschirmgroße Ebene neu über das Spielbild legen – ohne das in jedem Bild der Fahrt, auch ohne ein Teilchen
    if (!P.length && (k <= 0 || H.hidden)) {
      if (this.spOn) { this.spOn = false; cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); }
      return;
    }
    const W = innerWidth, Ht = innerHeight;
    if (cv.width !== W || cv.height !== Ht) { cv.width = W; cv.height = Ht; }
    const g = cv.getContext('2d');
    g.clearRect(0, 0, W, Ht); this.spOn = true;
    if (H.hidden) { P.length = 0; return; }
    // Ich-Sicht: Teilchen an den Kanten der gezeichneten Ski (deren Lage auf dem Bildschirm), Größe nach Bildhöhe
    if (k > 0) {
      const skis = H.querySelectorAll('.rs'), u = Ht / 100;
      const R = [...skis].map((e) => e.getBoundingClientRect());
      for (; k > 0; k--) {
        const t = Math.random(), kind = t < turn / (turn + brk + dust + 1e-6) ? 0 : t < (turn + brk) / (turn + brk + dust + 1e-6) ? 1 : 2;
        const i = Math.random() < 0.5 ? 0 : 1, q = R[i]; if (!q) continue;
        // an den sichtbaren vorderen zwei Dritteln der Ski (weiter unten fiele der Schnee gleich aus dem Bild)
        const y = kind === 2 ? q.top + (Ht - q.top) * (0.05 + Math.random() * 0.3) : q.top + (Ht - q.top) * (0.12 + Math.random() * 0.55);
        let x, vx, vy;
        if (kind === 0) { const o = r.steer > 0 ? -1 : 1; x = o < 0 ? q.left + q.width * 0.15 : q.right - q.width * 0.15; vx = o * (80 + Math.random() * 220) * u / 8; vy = -(160 + Math.random() * 260) * u / 8; }
        else if (kind === 1) { const o = i ? -1 : 1; x = o > 0 ? q.right - q.width * 0.2 : q.left + q.width * 0.2; vx = o * (30 + Math.random() * 110) * u / 8; vy = -(200 + Math.random() * 260) * u / 8; }
        else { x = q.left + q.width * Math.random(); vx = (Math.random() - 0.5) * 60 * u / 8; vy = -(30 + Math.random() * 90) * u / 8; }
        // jedes vierte Teilchen aus Kurve oder Pflug ist eine größere, durchscheinende Schneewolke, der Rest Brocken und Flocken
        const cloud = kind < 2 && Math.random() < 0.25;
        P.push({ x, y, vx: cloud ? vx * 0.5 : vx, vy: cloud ? vy * 0.6 : vy, life: 0.35 + Math.random() * 0.4, max: 0.75, s: (cloud ? 4 + Math.random() * 4 : 1.1 + Math.random() * 2) * u, o: cloud ? 0.35 : 1 });
      }
    }
    if (!P.length) return;
    // Schnee fliegt hoch, fällt zurück und zieht mit der Fahrt nach unten aus dem Bild
    const fall = Ht * 1.7, drift = Math.min(1, r ? r.v / 20 : 0) * Ht * 0.35;
    let m = 0;
    for (const p of P) {
      p.life -= dt; if (p.life <= 0) continue;
      p.vy += fall * dt; p.vx *= 1 - Math.min(1, dt * 2);
      p.x += p.vx * dt; p.y += (p.vy + drift) * dt;
      const a = p.life / p.max, rad = p.s * (1.6 - a * 0.6);
      g.globalAlpha = Math.min(0.9, a * 1.3) * p.o;
      g.drawImage(this.puff(), p.x - rad, p.y - rad, rad * 2, rad * 2);
      P[m++] = p;
    }
    P.length = m; g.globalAlpha = 1;
  },
  // weicher Schneeflocken-Tupfer (einmal gezeichnet)
  puff() {
    if (this._puff) return this._puff;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    // heller Kern, bläulich-grauer Rand (Schnee im Eigenschatten): sonst verschwindet der Staub vor der weißen Piste
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(236,242,252,0.85)'); gr.addColorStop(0.7, 'rgba(200,214,234,0.4)'); gr.addColorStop(1, 'rgba(200,214,234,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    return (this._puff = c);
  },
  again() { if (this.r && this.r.kfz) { Fahrt.neu(); return; } const p = this.r && Game.G.byId.get(this.r.pid); if (this.can(p)) this.reset(p); else this.stop(); },
  setResult(html) { const e = this.bar && this.bar.querySelector('.rd-res'); if (e) { e.innerHTML = html; e.hidden = !html; } },
  fmt(t) { const s = Math.floor(t); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  hud(force) {
    if (this.r && this.r.kfz) { Fahrt.hud(force); return; }
    const r = this.r, now = performance.now();
    if (!this.bar || !r || (!force && now - (this.hudAt || 0) < 120)) return;
    this.hudAt = now;
    // Höhe der Leiste (ein- oder zweizeilig, mit oder ohne Hinweis) für die Lage der Meldungen darunter
    const bh = this.bar.offsetHeight;
    if (bh && bh !== this.barH) { this.barH = bh; document.documentElement.style.setProperty('--rideh', bh + 'px'); }
    const q = (c) => this.bar.querySelector(c);
    q('.rd-v').textContent = Math.round(r.v * 3.6 * RIDE.show) + ' km/h';
    q('.rd-t').textContent = this.fmt(r.t);
    q('.rd-h').textContent = Math.round(r.hm) + ' Hm';
    q('.rd-v').classList.toggle('off', r.off);
  },

  // ---------- Eingabe ----------
  key(e, down) {
    if (e.code === 'Escape') { if (down) this.stop(); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'KeyV') { if (down && !e.repeat) this.toggleView(); e.preventDefault(); return; }
    if (e.code === 'KeyR') { if (down && !e.repeat) this.again(); e.preventDefault(); return; }
    if (this.r && this.r.kfz && (e.code === 'KeyE' || e.code.startsWith('Shift'))) { e.preventDefault(); if (e.code === 'KeyE') { if (down && !e.repeat) Lauf.um(); } else if (down) this.keys.add(e.code); else this.keys.delete(e.code); return; } // auf- und absteigen, rennen
    if (e.code === 'KeyF' && this.r && this.r.kfz === 'raupe') { e.preventDefault(); if (down && !e.repeat) Raupe.werk(); return; } // Schild und Fräse
    const a = RIDE_KEYS[e.code];
    if (!a) return;
    e.preventDefault();
    if (down) this.keys.add(e.code); else this.keys.delete(e.code);
  },
  zone(e) { return { s: e.clientX < window.innerWidth / 2 ? -1 : 1 }; },
  pdown(e) { if (this.r && this.r.kfz) { Fahrt.pdown(e); return; } if (e.pointerType === 'touch' && this.pad) this.pad.hidden = false; this.touch.set(e.pointerId, this.zone(e)); },
  pmove(e) { if (this.r && this.r.kfz) { Fahrt.pmove(e); return; } if (this.touch.has(e.pointerId)) this.touch.set(e.pointerId, this.zone(e)); },
  pup(e) { if (this.r && this.r.kfz) { Fahrt.pup(e); return; } this.touch.delete(e.pointerId); },
  // Lenkung (−1 links … 1 rechts), Bremsen, Anschieben aus Tasten, Knöpfen und Fingern.
  // Finger lenken nur mit halbem Einschlag und weicher (soft): Ein Knopf kennt nur an/aus, voll wäre am Handy viel zu zackig.
  controls() {
    let l = 0, rr = 0, b = 0, p = 0;
    for (const c of this.keys) { const a = RIDE_KEYS[c]; if (a === 'l') l = 1; else if (a === 'r') rr = 1; else if (a === 'b') b = 1; else if (a === 'p') p = 1; }
    const P = this.padOn;
    let tl = P.has('l') ? 1 : 0, tr = P.has('r') ? 1 : 0;
    if (P.has('b')) b = 1;
    if (P.has('p')) p = 1;
    // neben den Knöpfen: linke oder rechte Bildschirmhälfte halten lenkt ebenfalls, beide Hälften bremsen
    let hl = 0, hr = 0;
    for (const t of this.touch.values()) { if (t.s < 0) hl = 1; else hr = 1; }
    if (hl && hr) b = 1; else { tl = tl || hl; tr = tr || hr; }
    const key = (rr - l) * RIDE.keySteer, fin = (tr - tl) * RIDE.touchSteer;
    // Neigen: stufenlos – wenig Schräglage, weite Kurve. Knöpfe und Tasten gehen vor, solange sie gedrückt sind.
    const T = this.tilt;
    let tilt = 0;
    if (T.on && T.deg !== null && T.zero !== null && !key && !fin) {
      const d = T.deg - T.zero, m = Math.abs(d) - RIDE.tiltDead;
      if (m > 0) tilt = Math.sign(d) * Math.min(1, m / (RIDE.tiltDeg - RIDE.tiltDead)) * RIDE.tiltMax;
    }
    return { steer: key || fin || tilt, brake: b, push: p, soft: !key };
  },

  // ---------- Fahrt ----------
  // Höhe genau auf den Dreiecken des gezeichneten Geländes (wie die Pistenbänder), sonst schwebt oder versinkt die Figur
  groundY(x, z) { return S3.terrainGeo ? S3.walkH(x, z) + 0.12 : th(Game.G, x, z); },
  // Piste unter den Skiern: [Piste, Präparierung 0…1] oder null
  pisteAt(x, z) {
    const G = Game.G;
    let best = null, bd = 1e9, bk = 0;
    const bike = this.r.bike;
    for (const p of G.paths) {
      if (p.type !== 'piste' && !(bike && p.type === 'trail')) continue;
      const [d, k] = distToPath(p, x, z);
      // Trails sind nur wenige Meter breit: etwas Rand dazu, sonst rollt man ständig „daneben“
      if (d < p.width / 2 + (p.type === 'trail' ? 3 : 1) && d < bd) { bd = d; best = p; bk = k; }
    }
    return best ? [best, bike ? 1 : clamp(best.groom ? best.groom[bk] ?? 1 : 1, 0, 1)] : null;
  },
  // Gebäude und Stationen in der Nähe (nur alle 30 m neu sammeln)
  blocked(x, z) {
    const r = this.r;
    if (!r.obs || Math.hypot(x - r.obsAt.x, z - r.obsAt.z) > 30) {
      r.obsAt = { x, z };
      r.obs = obstacles(Game.G, null, { x, z, r: 90 }).filter((o) => Math.hypot(o.x - x, o.z - z) < 90 + Math.max(o.w, o.d));
    }
    for (const o of r.obs) if (pointInRect(o, x, z, 0.8)) return true;
    return false;
  },
  tick(dt) {
    const G = Game.G, r = this.r;
    if (!this.active || !r || !G) return;
    if (r.kfz) { Fahrt.tick(dt); return; }
    if (G.season !== r.season) { this.stop(); return; } // Saisonwechsel: Ski und Rad passen nicht mehr
    if (!$('#modal').hidden) { Sound.ski(null); return; } // Tagesbericht o. Ä. offen: Fahrt steht
    const n = Math.max(1, Math.ceil(dt * RIDE.time / 0.02));
    for (let i = 0; i < n; i++) this.step(dt * RIDE.time / n, dt / n);
    this.camera(1 - Math.exp(-dt * 5));
    this.moveHands();
    this.spray(dt);
    Sound.ski(r);
    this.hud();
  },
  // dt: Fahrzeit (gerafft), rt: echte Zeit für Stoppuhr, Sturzdauer und das Einschwingen der Eingaben
  step(dt, rt) {
    const G = Game.G, r = this.r;
    if (r.fall > 0) { r.fall -= rt; r.v = 0; r.lean = 0; return; }
    const c = this.controls();
    if (r.lift) { this.liftStep(rt, c); return; }
    r.steer += (c.steer - r.steer) * Math.min(1, rt * (c.soft ? RIDE.touchEase : RIDE.keyEase));
    r.brake += (c.brake - r.brake) * Math.min(1, rt * 7);
    const [gx, gz] = tgrad(G, r.x, r.z), gm = Math.hypot(gx, gz);
    // im Stand drehen die Ski von selbst langsam in die Falllinie
    if (r.v < 3 && !c.brake && gm > 0.04) {
      let d = Math.atan2(-gz, -gx) - r.h; d = Math.atan2(Math.sin(d), Math.cos(d));
      r.h += clamp(d, -1, 1) * Math.min(1, gm * 3) * (1 - r.v / 3) * 1.2 * dt;
    }
    r.h += r.steer * RIDE.turn / (1 + r.v / RIDE.turnV) * dt;
    const fx = Math.cos(r.h), fz = Math.sin(r.h);
    const sl = -(gx * fx + gz * fz); // Gefälle in Fahrtrichtung (> 0 bergab)
    const on = this.pisteAt(r.x, r.z);
    r.off = !on;
    // rote und schwarze Pisten bremsen: weich umblenden, damit es am Übergang zwischen zwei Pisten nicht ruckt
    const touch = this.pad && !this.pad.hidden;
    r.slow += ((on && on[0].diff >= 2 ? RIDE.steep * (touch ? RIDE.steepTouch : 1) : 1) - r.slow) * Math.min(1, rt * 1.5);
    const mu = on ? RIDE.mu + (1 - on[1]) * RIDE.muRough : RIDE.muOff, drag = on ? RIDE.drag / (r.slow * r.slow) : RIDE.dragOff;
    let a = RIDE.g * sl / Math.sqrt(1 + sl * sl) - mu * RIDE.g / Math.sqrt(1 + gm * gm) - drag * r.v * r.v - Math.abs(r.steer) * RIDE.carve * r.v;
    if (c.brake) a -= RIDE.brake;
    // Flache Pisten und Ziehwege: Wer rollt, geht in die Hocke und hält Tempo – das Gefälle allein reicht dort nur für Schritttempo.
    // Wirkt nur auf der Piste, auch über leichte Gegenanstiege, aber nicht aus dem Stand (dafür ist das Anschieben da).
    else {
      const cr = (RIDE.cruise + (c.push ? RIDE.boostV : 0)) * r.slow;
      if (on && r.v > 1.5 && r.v < cr && sl > -0.12) a += Math.min(RIDE.cruiseA, (cr - r.v) * RIDE.cruiseK);
      // ↑: aus dem Stand kräftig anschieben, in Fahrt etwas zusätzlicher Schub
      if (c.push) a += r.v < RIDE.pushMax ? RIDE.push + mu * RIDE.g : RIDE.boost;
    }
    r.v = Math.max(0, r.v + a * dt);
    if (r.v > 0.3 && !r.done) { r.run = true; }
    if (r.run && !r.done) r.t += rt;
    const nx = r.x + fx * r.v * dt, nz = r.z + fz * r.v * dt;
    const edge = nx < 220 || nz < 220 || nx > WORLD - 220 || nz > WORLD - 220;
    const tree = !edge && treesNear(G, nx, nz, RIDE.tree).length > 0;
    // Talstation eines offenen Lifts: einsteigen und hochfahren
    const lf = edge ? null : this.liftAt(nx, nz);
    if (lf) { this.board(lf); return; }
    const hit = edge || tree || this.blocked(nx, nz) || (r.bike && inLake(nx, nz) && !S3.onBridge(nx, nz));
    // Angestoßen, aber direkt an einer Talstation (z. B. Nachbarstation, Haus, Kanone oder Hof im Weg): trotzdem einsteigen.
    // Maßgeblich ist die nächste Station: Ist sie zu, kommt unten die Meldung (nicht etwa der offene Lift daneben).
    const near = hit && !edge ? this.liftAt(nx, nz, RIDE.boardNear, true) : null;
    if (near && this.liftOpen(near)) { this.board(near); return; }
    // die Talstation steht oft im Ziel: Anstoßen dort zählt als Ankunft
    if (hit && !r.done && Math.hypot(r.x - r.goal.x, r.z - r.goal.z) < r.goal.r + 20) { r.v = 0; this.finish(); return; }
    if (hit) {
      // Aufprall: ab knapp 15 km/h ein Sturz, sonst nur stehen bleiben; ein Stück zurück, damit man wegdrehen kann
      // an einer geschlossenen Talstation sagen, warum es nicht hochgeht (höchstens alle 4 s)
      const shut = near && performance.now() - (r.shutT || 0) > 4000 ? '🚫 ' + escapeHtml(near.l.name || LIFTS[near.l.type].name) + (liftSeasonOk(G, near.l) ? ' ist geschlossen.' : ' fährt im Sommer nicht.') : '';
      if (shut) r.shutT = performance.now();
      if (r.v > 4) { r.fall = RIDE.fallT; Sound.play('boom'); UI.toast(tree ? 'Autsch – ein Baum! 🌲' : edge ? 'Hier endet das Gebiet.' : shut ? 'Autsch! ' + shut : 'Autsch – im Weg! 🤕', 'warn', null, 2200); }
      else if (shut) UI.toast(shut, 'warn', null, 2200);
      r.v = 0; r.x -= fx * 2.5; r.z -= fz * 2.5;
    } else { r.x = nx; r.z = nz; }
    const y0 = r.y;
    r.y = this.groundY(r.x, r.z);
    if (!r.done) r.hm += Math.max(0, y0 - r.y);
    if (!r.done) r.vmax = Math.max(r.vmax, r.v);
    r.lean += (r.steer * 0.4 * Math.min(1, r.v / 8) - r.lean) * Math.min(1, dt * 6);
    r.pitch = Math.atan2(r.y - this.groundY(r.x + fx * 2, r.z + fz * 2), 2) * 0.9;
    if (!r.done && Math.hypot(r.x - r.goal.x, r.z - r.goal.z) < r.goal.r) this.finish();
  },
  // ---------- Lift ----------
  // Offene Lifte mit ihrer Talstation (das tiefere Ende); einmal je Start gesammelt, gebaut wird während der Fahrt nicht
  liftList() {
    const G = Game.G, out = [];
    for (const l of G.lifts) {
      if (l.build) continue;
      const up = th(G, l.a.x, l.a.z) <= th(G, l.b.x, l.b.z), st = liftStations(l);
      out.push({ l, st: up ? st[0] : st[1], a: up ? l.a : l.b, b: up ? l.b : l.a });
    }
    return out;
  },
  liftOpen(e) { return e.l.open && liftSeasonOk(Game.G, e.l); },
  // nächste Talstation, deren Grundfläche höchstens pad m von x, z entfernt ist; any: auch geschlossene Lifte
  liftAt(x, z, pad = 3, any = false) {
    const G = Game.G, r = this.r;
    // während der Fahrt fertig gewordene oder neue Lifte dazunehmen
    const key = G.lifts.length + ':' + G.lifts.reduce((n, l) => n + l.id * (l.build ? 2 : 1), 0);
    if (r.liftKey !== key) { r.liftKey = key; r.lifts = this.liftList(); }
    let best = null, bd = Infinity;
    for (const e of r.lifts) {
      if (Math.abs(e.a.x - x) > 60 || Math.abs(e.a.z - z) > 60 || !(any || this.liftOpen(e))) continue;
      // Abstand zum Rechteck der Station (0 innen)
      const st = e.st, c = Math.cos(st.rot), s = Math.sin(st.rot), dx = x - st.x, dz = z - st.z;
      const d = Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - st.w / 2), Math.max(0, Math.abs(-dx * s + dz * c) - st.d / 2));
      if (d <= pad && d < bd) { bd = d; best = e; }
    }
    return best;
  },
  // Einsteigen: Die Zeit bleibt stehen (im Ziel mit Ergebnis), dann geht es neben dem Seil nach oben
  board(e) {
    const r = this.r, G = Game.G;
    if (!r.done) { if (Math.hypot(r.x - r.goal.x, r.z - r.goal.z) < r.goal.r + 40) this.finish(); else r.done = true; }
    const ang = Math.atan2(e.b.z - e.a.z, e.b.x - e.a.x), len = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z), off = liftTrack(e.l.type) + 4;
    r.lift = { e, f: 0, ang, len, dur: clamp(len / RIDE.liftV, RIDE.liftMin, RIDE.liftMax), ox: -Math.sin(ang) * off, oz: Math.cos(ang) * off, ay: th(G, e.a.x, e.a.z), by: th(G, e.b.x, e.b.z) };
    r.v = 0; r.steer = 0; r.lean = 0; r.h = ang;
    UI.toast('🚡 ' + escapeHtml(e.l.name || LIFTS[e.l.type].name) + ' – es geht nach oben' + (this.pad && !this.pad.hidden ? ' (▲ halten: schneller)' : ' (↑ halten: schneller)'), 'info', null, 2600);
    this.liftStep(0, { push: 0 }, true);
    this.camera(1);
  },
  liftStep(rt, c, snap) {
    const r = this.r, L = r.lift, e = L.e;
    L.f = Math.min(1, L.f + rt / L.dur * (c.push ? 3 : 1));
    r.x = lerp(e.a.x, e.b.x, L.f) + L.ox; r.z = lerp(e.a.z, e.b.z, L.f) + L.oz;
    // auf Höhe des Seils mitfahren: es hängt immer über dem Gelände, auch über Kuppen und Gegenhängen
    const y = this.liftY(L.f, r.x, r.z);
    r.y = Math.max(snap ? y : r.y + (y - r.y) * Math.min(1, rt * 14), this.groundY(r.x, r.z) + RIDE.liftMinH);
    if (L.f >= 1) this.unboard();
  },
  // Augenhöhe bei Anteil f der Fahrt: knapp unter dem Seil (Schienenbahnen: über dem Gleis), nie unter dem Boden daneben
  liftY(f, x, z) {
    const e = this.r.lift.e, l = e.l, g = this.groundY(x, z);
    if (LIFTS[l.type].rail || !l.supports || l.supports.length < 2) return g + RIDE.liftRail;
    return Math.max(cableY(l, e.a === l.a ? f : 1 - f) - RIDE.liftDrop, g + RIDE.liftMinH);
  },
  // oben aussteigen: freie Stelle neben der Bergstation suchen, Ski in die Falllinie
  unboard() {
    const r = this.r, G = Game.G, T = r.lift.e.b;
    const [gx0, gz0] = tgrad(G, T.x, T.z), down = Math.hypot(gx0, gz0) > 0.02 ? Math.atan2(-gz0, -gx0) : r.lift.ang;
    let px = T.x, pz = T.z;
    r.obs = null;
    search: for (const d of [24, 34, 46, 60, 80]) for (const da of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
      const x = T.x + Math.cos(down + da) * d, z = T.z + Math.sin(down + da) * d;
      if (x < 230 || z < 230 || x > WORLD - 230 || z > WORLD - 230 || this.blocked(x, z) || treesNear(G, x, z, 4).length || this.liftAt(x, z)) continue;
      px = x; pz = z; break search;
    }
    const [gx, gz] = tgrad(G, px, pz);
    r.lift = null;
    r.x = px; r.z = pz; r.y = this.groundY(px, pz);
    r.h = r.camH = Math.hypot(gx, gz) > 0.02 ? Math.atan2(-gz, -gx) : down;
    r.v = 0; r.obs = null;
    this.setResult('');
    this.camera(1);
  },
  finish() {
    const r = this.r;
    r.done = true;
    // eigene Abfahrt bis ins Ziel (Medaille „Selbst ist der Chef“) – nur im eigenen Spiel
    if (!Game.viewing && !Game.demo && Game.G && Game.G.stats) Game.G.stats.rides++;
    Track.ride('fahren_ziel');
    Sound.play('fanfare');
    this.setResult('🏁 <b>Ziel!</b> ' + escapeHtml(r.name || 'Piste') + ' in <b>' + this.fmt(r.t) + '</b> · Spitze ' + Math.round(r.vmax * 3.6 * RIDE.show) + ' km/h · ' + Math.round(r.hm) + ' Hm<br><small>Fahr einfach weiter – an der Talstation eines Lifts geht es wieder nach oben.</small>');
    this.hud(true);
  },
  // Verfolgerkamera: hinter der Figur, dreht weich mit (k = Anteil pro Bild)
  camera(k) {
    const r = this.r, c = S3.cam;
    if (r.lift) {
      // Liftfahrt: Blick bergauf entlang der Bahn, leicht nach unten auf die Piste
      const L = r.lift;
      r.camH = r.h = L.ang;
      c.follow = null; c.x = r.x; c.z = r.z; c.y = r.y; c.yaw = r.camH + Math.PI / 2; c.dist = RIDE.dist; c.pitch = RIDE.pitch;
      const look = this.liftY(Math.min(1, L.f + 12 / L.len), r.x + Math.cos(L.ang) * 12, r.z + Math.sin(L.ang) * 12) - 1.5;
      r.eyeY = r.y; r.lookY = k >= 1 ? look : r.lookY + (look - r.lookY) * Math.min(1, k);
      S3.camera.fov = RIDE.fov;
      return;
    }
    let d = r.h - r.camH; d = Math.atan2(Math.sin(d), Math.cos(d));
    r.camH += d * k;
    c.follow = null;
    c.x = r.x; c.z = r.z; c.y = r.y + RIDE.eye;
    c.yaw = r.camH + Math.PI / 2;
    // Ich-Sicht (S3.syncRideCam): Augenhöhe und Blickpunkt 12 m voraus, weich nachgeführt; im Sturz liegt man im Schnee
    const k2 = Math.min(1, k * 2.5), eye = r.y + (r.fall > 0 ? 0.5 : RIDE.head);
    const look = this.groundY(r.x + Math.cos(r.camH) * 12, r.z + Math.sin(r.camH) * 12) + 1.1;
    r.eyeY = k >= 1 ? eye : r.eyeY + (eye - r.eyeY) * k2;
    r.lookY = k >= 1 ? look : r.lookY + (look - r.lookY) * k2;
    c.dist = RIDE.dist + r.v * 0.08;
    // Blickwinkel weitet sich mit dem Tempo: so fühlt sich schnell auch schnell an
    S3.camera.fov = RIDE.fov + Math.min(r.v, 45) * RIDE.fovV;
    c.pitch = RIDE.pitch;
  },
};
