'use strict';
// Kleine prozedurale Klänge über WebAudio (kein Audiomaterial nötig)

const Sound = {
  ctx: null, on: true, ambOn: true, A: null,
  init() {
    const v = Store.get('gipfelglueck-sound');
    this.on = v !== '0';
    this.ambOn = Store.get('gipfelglueck-amb') !== '0';
    // Browser erlauben Ton erst nach einer Berührung
    window.addEventListener('pointerdown', () => { if (this.on) this.ac(); }, { passive: true });
  },
  toggle() { this.on = !this.on; Store.set('gipfelglueck-sound', this.on ? '1' : '0'); if (!this.on) this.silence(); },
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
    // Après-Ski-Musik
    let dm = 1e9;
    if (G.time > 850 && G.time < 1150) for (const b of G.buildings) if (bDef(b).apres && b.inside > 0) dm = Math.min(dm, near(b.x, b.z));
    if (dm < 320 && G.speed > 0) {
      const v = 0.07 * (1 - dm / 320) * (0.4 + zoom * 0.6);
      A.beat = Math.max(A.beat, t + 0.02);
      while (A.beat < t + 0.6) { const dly = A.beat - t; this.tone(110, 0.16, 'sine', v, dly, 0.45); if ((A.bi = (A.bi || 0) + 1) % 2) this.tone([392, 440, 523, 587][(A.bi >> 1) % 4], 0.22, 'triangle', v * 0.25, dly + 0.24); A.beat += 0.48; }
    }
    // Vögel im Sommer, Krähe im Winter
    if (day && zoom > 0.2 && Math.random() < (winter ? 0.02 : 0.25) * zoom) {
      if (winter) this.tone(420, 0.25, 'sawtooth', 0.008, 0, 0.7);
      else { const f = 2200 + Math.random() * 1800, k = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < k; i++) this.tone(f * (1 + i * 0.06), 0.09, 'sine', 0.012 * zoom, i * 0.11, 1.25); }
    }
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
