'use strict';
// Kleine prozedurale Klänge über WebAudio (kein Audiomaterial nötig)

const Sound = {
  ctx: null, on: true, ambOn: true, A: null,
  init() {
    const v = Store.get('gipfelglueck-sound');
    this.on = v !== '0';
    this.ambOn = Store.get('gipfelglueck-amb') !== '0';
    Music.init();
    // Browser erlauben Ton erst nach einer Berührung
    window.addEventListener('pointerdown', () => { if (this.on) this.ac(); }, { passive: true });
    document.addEventListener('visibilitychange', () => this.rest());
  },
  toggle() { this.on = !this.on; Store.set('gipfelglueck-sound', this.on ? '1' : '0'); if (!this.on) { this.silence(); Music.stopAll(); } else this.ac(); this.rest(); },
  // Tonausgabe anhalten, solange sie niemand hört (Ton aus oder App im Hintergrund): Sonst rechnet der Browser die
  // Klangerzeugung (Rauschen, Filter) lautlos weiter und hält das Gerät wach. ac() weckt sie wieder.
  rest() {
    const ac = this.ctx; if (!ac) return;
    // (ohne Berührung darf der Browser das Wecken ablehnen – dann weckt die nächste Berührung über ac())
    const p = !this.on || document.hidden ? (ac.state === 'running' ? ac.suspend() : null) : (ac.state === 'suspended' ? ac.resume() : null);
    if (p && p.catch) p.catch(() => {});
  },
  toggleAmb() { this.ambOn = !this.ambOn; Store.set('gipfelglueck-amb', this.ambOn ? '1' : '0'); if (!this.ambOn) this.silence(); },
  ac() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.on = false; } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, slide = 0) {
    const ac = this.ac(); if (!ac) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol = 0.2, freq = 800) {
    const ac = this.ac(); if (!ac) return;
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
  },
  // ---------- Umgebungsgeräusche ----------
  ambSetup() {
    const ac = this.ctx;
    if (!ac || this.A) return this.A;
    const n = ac.sampleRate * 2, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = b * 0.97 + w * 0.03; d[i] = w * 0.5 + b * 4; }
    const master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    const chain = (type, freq, q, off) => {
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ac.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(master); src.start(0, off);
      return { f, g };
    };
    const hum = ac.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 52;
    const hf = ac.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 160;
    const hg = ac.createGain(); hg.gain.value = 0; hum.connect(hf); hf.connect(hg); hg.connect(master); hum.start();
    this.A = { master, wind: chain('bandpass', 420, 0.7, 0), crowd: chain('bandpass', 1150, 1.4, 0.7), hiss: chain('highpass', 2600, 0.5, 1.3), hum: { g: hg }, beat: 0, crowdW: 0 };
    return this.A;
  },
  silence() { if (this.A && this.ctx) for (const k of ['wind', 'crowd', 'hiss', 'hum']) this.A[k].g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); },
  // alle ~0,25 s aus der Spielschleife: Lautstärken nach Kamera und Geschehen
  ambient(G, S) {
    if (!this.on || !this.ambOn || !this.ctx || this.ctx.state !== 'running' || !G || document.hidden) { this.silence(); return; }
    const A = this.ambSetup(); if (!A) return;
    const t = this.ctx.currentTime, cam = S.cam, set = (k, v) => A[k].g.gain.setTargetAtTime(v, t, 0.5);
    const near = (x, z) => Math.hypot(x - cam.x, z - cam.z);
    const zoom = clamp(1 - cam.dist / 1800, 0, 1), day = G.time > 420 && G.time < 1140;
    const winter = G.season === 'winter';
    // Wind: stärker bei Sturm und in der Totale
    const wl = clamp(G.wind / 70, 0.08, 1) * (0.45 + 0.55 * (1 - zoom));
    set('wind', 0.05 * wl * (G.weather === 'sturm' ? 1.6 : 1));
    A.wind.f.frequency.setTargetAtTime(280 + G.wind * 7, t, 0.8);
    // Stimmengewirr in der Nähe
    let n = 0;
    for (let i = 0; i < G.skiers.length; i += 2) { const s = G.skiers[i]; if (s.st !== 'gone' && s.st !== 'inside' && near(s.x, s.z) < 260) n += 2; }
    A.crowdW = A.crowdW * 0.7 + (Math.random() - 0.5) * 0.3;
    set('crowd', 0.035 * clamp(n / 50, 0, 1) * zoom * (1 + A.crowdW));
    // Liftantrieb
    let dl = 1e9;
    for (const l of G.lifts) if (!l.build && liftRunning(G, l)) dl = Math.min(dl, near(l.a.x, l.a.z), near(l.b.x, l.b.z));
    set('hum', 0.022 * clamp(1 - dl / 320, 0, 1) * zoom);
    // Schneekanonen nachts
    let dc = 1e9;
    if (winter && (G.time > 1080 || G.time < 500)) for (const b of G.buildings) if (b.type === 'kanone' && b.snowing !== false) dc = Math.min(dc, near(b.x, b.z));
    set('hiss', 0.03 * clamp(1 - dc / 260, 0, 1));
    // Vögel im Sommer, Krähe im Winter
    if (day && zoom > 0.2 && Math.random() < (winter ? 0.02 : 0.25) * zoom) {
      if (winter) this.tone(420, 0.25, 'sawtooth', 0.008, 0, 0.7);
      else { const f = 2200 + Math.random() * 1800, k = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < k; i++) this.tone(f * (1 + i * 0.06), 0.09, 'sine', 0.012 * zoom, i * 0.11, 1.25); }
    }
  },
  // ---------- Selbst fahren: Schnee unter den Ski ----------
  // Dauerklänge aus Rauschen; Lautstärke und Klangfarbe folgen der Fahrt (Sound.ski aus Ride.tick): leises Gleiten,
  // das mit dem Tempo heller wird, ein Zischen beim Kanten in der Kurve und körniges Kratzen beim Bremsen (Pflug).
  // Im Tiefschnee neben der Piste klingt alles dumpfer. Gebaut erst bei der ersten Fahrt.
  skiSetup() {
    const ac = this.ctx;
    if (!ac || this.K) return this.K;
    const sr = ac.sampleRate, n = sr * 2;
    const smooth = ac.createBuffer(1, n, sr), d = smooth.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // Kratzen: viele kurze Körner (Schneekristalle unter der Kante, gut 100 je Sekunde) über leisem Grundrauschen
    const crunch = ac.createBuffer(1, n, sr), c = crunch.getChannelData(0), dec = Math.exp(-1 / (sr * 0.012));
    let env = 0;
    for (let i = 0; i < n; i++) { if (Math.random() < 110 / sr) env = 0.5 + Math.random() * 0.5; env *= dec; c[i] = (Math.random() * 2 - 1) * (0.2 + env); }
    const out = ac.createGain(); out.gain.value = 1; out.connect(ac.destination);
    const chain = (buf, freq, q) => {
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = ac.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(out); src.start(0, Math.random() * 1.5);
      return { f, g };
    };
    this.K = { glide: chain(smooth, 700, 0.6), carve: chain(smooth, 2200, 1.4), brake: chain(crunch, 1200, 1.6), t: 0, quiet: true };
    return this.K;
  },
  // r: Zustand der Fahrt (Ride.r) oder null (Fahrt vorbei, Dialog offen); höchstens 20× je Sekunde nachgeführt
  ski(r) {
    const ac = this.ctx, K = this.K;
    if (!r || !this.on || !ac || ac.state !== 'running' || document.hidden || r.lift || r.fall > 0 || r.bike || r.v < 0.5) {
      if (K && !K.quiet) { K.quiet = true; for (const k of ['glide', 'carve', 'brake']) K[k].g.gain.setTargetAtTime(0, ac.currentTime, 0.08); }
      return;
    }
    const now = ac.currentTime;
    if (!this.skiSetup() || (!this.K.quiet && now - this.K.t < 0.05)) return;
    const k = this.K; k.t = now; k.quiet = false;
    const spd = clamp(r.v / 25, 0, 1), soft = r.off ? 0.6 : 1;
    const turn = clamp(Math.abs(r.steer) / 0.6, 0, 1) * Math.min(1, r.v / 10), brk = clamp(r.brake, 0, 1) * Math.min(1, r.v / 4);
    const set = (c, vol, freq) => { c.g.gain.setTargetAtTime(vol, now, 0.06); c.f.frequency.setTargetAtTime(freq, now, 0.1); };
    set(k.glide, 0.045 * spd ** 0.8 * soft, (r.off ? 380 : 600) + 900 * spd);
    set(k.carve, 0.14 * turn * soft, (r.off ? 1100 : 1700) + 1000 * spd);
    set(k.brake, 0.2 * brk, (r.off ? 650 : 850) + 700 * Math.min(1, r.v / 15));
  },
  play(name) {
    if (!this.on) return;
    switch (name) {
      case 'build': this.tone(523, 0.12, 'triangle', 0.1); this.tone(784, 0.18, 'triangle', 0.1, 0.09); break;
      case 'tree': this.tone(880 + Math.random() * 200, 0.06, 'sine', 0.05); break;
      case 'boom': this.noise(0.5, 0.3, 500); break;
      case 'click': this.tone(660, 0.04, 'square', 0.03); break;
      case 'fanfare': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.1, i * 0.12)); break;
      case 'pop': this.noise(0.25, 0.15, 1500); this.tone(900 + Math.random() * 600, 0.3, 'sine', 0.04, 0.05); break;
      case 'shutter': this.noise(0.06, 0.25, 4000); this.tone(1800, 0.03, 'square', 0.03, 0.05); break;
      case 'bell': this.tone(1318, 0.6, 'sine', 0.06); this.tone(1975, 0.4, 'sine', 0.03, 0.02); break;
    }
  },
};

// ---------- Musik (MP3s unter audio/) ----------
// Hüttenmusik wird lauter und klarer, je näher die Kamera einer offenen Hütte kommt (von weitem dumpf wie durch
// die Wand). Dazwischen ab und zu ruhige Hintergrundmusik mit langen Pausen, auf dem Startbildschirm das Titellied.
// Die Dateien werden erst bei Bedarf ganz geladen (als Blob: so merkt sie der Service Worker für offline) und über
// WebAudio geregelt, weil iOS audio.volume nicht beachtet.
const HUT_MUSIC = { huette: 1, restaurant: 1, schirmbar: 1, gaudialm: 1 };
const MUSIC_VOL = { hut: 0.55, bg: 0.3, title: 0.35 };

const Music = {
  on: true, tracks: {}, out: null,
  hut: { key: '', i: 0, cur: null }, bg: { cur: null, last: '', next: 0 },
  init() {
    this.on = Store.get('gipfelglueck-music') !== '0';
    this.bg.next = performance.now() + 25000; // erstes Hintergrundstück kurz nach dem Start
    // im Hintergrund (Tab gewechselt, App verlassen) sofort still: die Spielschleife läuft dann nicht mehr
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stopAll(); });
  },
  toggle() { this.on = !this.on; Store.set('gipfelglueck-music', this.on ? '1' : '0'); if (!this.on) this.stopAll(); },
  // Stück holen bzw. anlegen; das Laden läuft im Hintergrund (t.el ist erst danach da)
  track(name) {
    const now = performance.now();
    let t = this.tracks[name];
    if (t) { t.used = now; return t; }
    const ac = Sound.ctx;
    if (!this.out) { this.out = ac.createGain(); this.out.connect(ac.destination); }
    t = this.tracks[name] = { name, el: null, g: null, f: null, url: '', used: now, silentAt: 0, fail: false };
    fetch('audio/' + name + '.mp3', { credentials: 'same-origin' })
      .then((r) => { if (!r.ok || r.redirected || !/audio|octet/.test(r.headers.get('content-type') || '')) throw new Error('Musik ' + name + ': ' + r.status); return r.blob(); })
      .then((blob) => {
        if (this.tracks[name] !== t) return;
        t.url = URL.createObjectURL(blob);
        const el = new Audio(); el.preload = 'auto'; el.src = t.url;
        t.f = ac.createBiquadFilter(); t.f.type = 'lowpass'; t.f.frequency.value = 16000;
        t.g = ac.createGain(); t.g.gain.value = 0;
        ac.createMediaElementSource(el).connect(t.f); t.f.connect(t.g); t.g.connect(this.out);
        el.addEventListener('ended', () => { t.ended = true; });
        t.el = el;
      })
      .catch(() => { t.fail = true; });
    this.trim();
    return t;
  },
  // höchstens 4 Stücke im Speicher: das am längsten unbenutzte, gerade stille fliegt raus
  trim() {
    const list = Object.values(this.tracks);
    if (list.length <= 4) return;
    const busy = (t) => t === this.hut.cur || t === this.bg.cur || (t.el && !t.el.paused);
    const old = list.filter((t) => !busy(t)).sort((a, b) => a.used - b.used)[0];
    if (!old) return;
    if (old.el) { old.el.pause(); old.el.removeAttribute('src'); old.el.load(); }
    if (old.g) old.g.disconnect();
    if (old.url) URL.revokeObjectURL(old.url);
    delete this.tracks[old.name];
  },
  // Lautstärke und Klangfarbe eines Stücks nachführen; lange still → anhalten (die Stelle bleibt)
  drive(t, vol, cutoff) {
    if (!t || !t.el) return;
    const ac = Sound.ctx, now = ac.currentTime;
    t.g.gain.setTargetAtTime(vol, now, vol > t.g.gain.value ? 0.6 : 0.35);
    if (cutoff) t.f.frequency.setTargetAtTime(cutoff, now, 0.3);
    if (vol > 0.002) {
      t.silentAt = 0;
      if (t.el.paused && !t.ended) t.el.play().catch(() => {});
    } else if (!t.el.paused) {
      if (!t.silentAt) t.silentAt = performance.now();
      else if (performance.now() - t.silentAt > 3000) t.el.pause();
    }
  },
  stopAll() {
    for (const t of Object.values(this.tracks)) if (t.el) { t.g.gain.cancelScheduledValues(0); t.g.gain.value = 0; t.el.pause(); }
  },
  // welche Stücke an einer Hütte laufen: tagsüber gemütlich, ab 14 Uhr Après-Ski bzw. im Sommer Blasmusik
  hutList(G, b) {
    const pm = G.time >= 840;
    if (G.season !== 'winter') return pm ? ['almfest', 'zirbenstube', 'stubenlicht'] : ['stubenlicht', 'zirbenstube', 'almfest'];
    if (b.type === 'schirmbar' || b.type === 'gaudialm') return pm ? ['huettengaudi', 'schneegestoeber', 'pistengaudi'] : ['pistengaudi', 'schneegestoeber'];
    return pm ? ['huettengaudi', 'schneegestoeber', 'stubenlicht'] : ['stubenlicht', 'zirbenstube'];
  },
  // Hintergrund: morgens (bis 10 Uhr) Sonnenaufgang, abends (ab 17:30) ruhige Nachtstücke
  bgList(G) {
    const eve = G.time >= 1050 || G.time < DAY_START, morn = !eve && G.time < 600;
    if (G.season !== 'winter') return eve ? ['sternennacht', 'winterabend'] : morn ? ['morgenrot', 'sommerwiese', 'gipfelblick'] : ['sommerwiese', 'gipfelblick'];
    return eve ? ['winterabend', 'sternennacht'] : morn ? ['morgenrot', 'neuschnee', 'gipfelblick'] : ['neuschnee', 'sonnenhang', 'gipfelblick'];
  },
  // alle ~0,25 s aus der Spielschleife (G = null auf dem Startbildschirm)
  update(G, S) {
    const ac = Sound.ctx;
    if (!this.on || !Sound.on || !ac || ac.state !== 'running' || document.hidden) { this.stopAll(); return; }
    const cam = S.cam;
    // --- Hütten (bzw. Titellied auf dem Startbildschirm) ---
    let list = null, vol = 0, cutoff = 16000, ev = null;
    if (!G) { list = ['pistengaudi']; vol = MUSIC_VOL.title; }
    else {
      let best = null, bd = 1e9;
      for (const b of G.buildings) {
        if (b.build || !HUT_MUSIC[b.type]) continue;
        const apres = BUILDINGS[b.type].apres;
        if (G.time < LIFT_OPEN - 30 || (G.time > LIFT_CLOSE + 20 && !(apres && G.time < 1150 && b.inside > 0))) continue;
        const d = Math.hypot(b.x - cam.x, b.z - cam.z, cam.dist * 0.25);
        if (d < bd) { bd = d; best = b; }
      }
      const c = clamp(1 - bd / 380, 0, 1);
      if (best && c > 0) { list = this.hutList(G, best); vol = MUSIC_VOL.hut * Math.pow(c, 1.5); cutoff = 450 * Math.pow(2, c * 5.2); }
      // läuft gerade ein Event mit Musik (Konzert, Party, Bergfest), übertönt es in seiner Nähe die Hütten
      ev = Show.cur && Show.cur.music && Show.cur.G === G ? Show.cur : null;
      const ce = ev ? clamp(1 - Math.hypot(ev.x - cam.x, ev.z - cam.z, cam.dist * 0.25) / 650, 0, 1) : 0;
      if (!(ce > 0 && ce >= c * 0.6)) ev = null;
      else { list = ev.music; vol = MUSIC_VOL.hut * 1.2 * Math.pow(ce, 1.3); cutoff = 450 * Math.pow(2, ce * 5.2); }
    }
    const H = this.hut, key = list ? list.join() : H.key;
    if (key !== H.key) { // andere Stücke gefragt: das laufende ausblenden, das neue beginnt von vorn
      if (H.cur) this.drive(H.cur, 0);
      // Hütten beginnen mit einem zufälligen Stück der Reihe (Abwechslung), Events mit ihrem ersten (Lied des Stars)
      H.key = key; H.i = list && G && !ev ? Math.floor(Math.random() * list.length) : 0; H.cur = null;
    }
    if (list && !H.cur && vol > 0.002) { H.cur = this.track(list[H.i % list.length]); if (H.cur.el) { H.cur.el.currentTime = 0; H.cur.ended = false; } }
    if (H.cur && H.cur.ended && list) { // Stück zu Ende: das nächste der Reihe
      H.cur.ended = false;
      H.i = (H.i + 1) % list.length;
      H.cur = this.track(list[H.i]);
      if (H.cur.el) { H.cur.el.currentTime = 0; H.cur.ended = false; }
    }
    if (H.cur && H.cur.fail) { H.cur = null; H.i++; } // Stück fehlt (z. B. noch kein Lied für diesen Star): das nächste der Reihe
    this.drive(H.cur, vol, cutoff);
    // laufende, aber nicht mehr gefragte Stücke weiter ausblenden
    for (const t of Object.values(this.tracks)) if (t !== H.cur && t !== this.bg.cur) this.drive(t, 0);
    // --- Hintergrundmusik: ein Stück, dann ein paar Minuten Pause ---
    const B = this.bg, now = performance.now();
    if (!G) { if (B.cur) { this.drive(B.cur, 0); B.cur = null; } B.next = Math.max(B.next, now + 25000); return; }
    if (B.cur && (B.cur.ended || B.cur.fail)) { B.cur.ended = false; B.cur = null; B.next = now + 90000 + Math.random() * 150000; }
    if (!B.cur && now > B.next) {
      const pool = this.bgList(G), fresh = pool.filter((n) => n !== B.last);
      const name = pick(fresh.length ? fresh : pool);
      B.cur = this.track(name); B.last = name; B.cur.ended = false; B.started = false;
    }
    if (B.cur && B.cur.el && !B.started) { B.cur.el.currentTime = 0; B.started = true; }
    // unter der Hüttenmusik leiser
    if (B.cur) this.drive(B.cur, MUSIC_VOL.bg * clamp(1 - vol / MUSIC_VOL.hut * 2.5, 0, 1), 16000);
  },
};
