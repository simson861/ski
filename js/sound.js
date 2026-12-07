'use strict';
// Kleine prozedurale Klänge über WebAudio (kein Audiomaterial nötig)

const Sound = {
  ctx: null, on: true,
  init() {
    const v = Store.get('gipfelglueck-sound');
    this.on = v !== '0';
  },
  toggle() { this.on = !this.on; Store.set('gipfelglueck-sound', this.on ? '1' : '0'); },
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
  play(name) {
    if (!this.on) return;
    switch (name) {
      case 'build': this.tone(523, 0.12, 'triangle', 0.1); this.tone(784, 0.18, 'triangle', 0.1, 0.09); break;
      case 'tree': this.tone(880 + Math.random() * 200, 0.06, 'sine', 0.05); break;
      case 'boom': this.noise(0.5, 0.3, 500); break;
      case 'click': this.tone(660, 0.04, 'square', 0.03); break;
      case 'fanfare': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.1, i * 0.12)); break;
      case 'pop': this.noise(0.25, 0.15, 1500); this.tone(900 + Math.random() * 600, 0.3, 'sine', 0.04, 0.05); break;
      case 'bell': this.tone(1318, 0.6, 'sine', 0.06); this.tone(1975, 0.4, 'sine', 0.03, 0.02); break;
    }
  },
};
