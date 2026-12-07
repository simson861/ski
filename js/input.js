'use strict';
// Touch-/Maussteuerung: Kamera (verschieben, zoomen, drehen, kippen) und Werkzeuge

const Input = {
  pts: new Map(), mode: null, start: null, last: null, pinch: null, moved: false, button: 0,
  init(cv) {
    cv.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e, true));
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0012))); }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      const c = S3.cam, step = c.dist * 0.08;
      const r = [Math.cos(c.yaw), Math.sin(c.yaw)], f = [Math.sin(c.yaw), -Math.cos(c.yaw)];
      if (e.key === 'ArrowLeft' || e.key === 'a') { c.x -= r[0] * step; c.z -= r[1] * step; }
      else if (e.key === 'ArrowRight' || e.key === 'd') { c.x += r[0] * step; c.z += r[1] * step; }
      else if (e.key === 'ArrowUp' || e.key === 'w') { c.x += f[0] * step; c.z += f[1] * step; }
      else if (e.key === 'ArrowDown' || e.key === 's') { c.x -= f[0] * step; c.z -= f[1] * step; }
      else if (e.key === 'q') c.yaw -= 0.1; else if (e.key === 'e') c.yaw += 0.1;
      else if (e.key === '+' || e.key === '=') this.zoom(1 / 1.2); else if (e.key === '-') this.zoom(1.2);
      else if (e.key === 'Escape') { if (Photo.active) Photo.close(); else UI.cancelTool(); }
      else if (e.key === ' ') { UI.togglePause(); e.preventDefault(); }
      else return;
      c.follow = null;
    });
  },
  zoom(f) { S3.cam.dist = clamp(S3.cam.dist * f, S3.photo ? 12 : 60, 4200); },
  pan(dx, dy) {
    const c = S3.cam;
    const k = c.dist * 0.77 / S3.H;
    const fk = k / Math.max(0.35, Math.sin(c.pitch));
    const r = [Math.cos(c.yaw), Math.sin(c.yaw)], f = [Math.sin(c.yaw), -Math.cos(c.yaw)];
    c.x += -r[0] * dx * k + f[0] * dy * fk; c.z += -r[1] * dx * k + f[1] * dy * fk;
    c.follow = null;
  },
  down(e) {
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.target.setPointerCapture) try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    if (this.pts.size === 1) {
      this.button = e.button;
      this.start = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.last = { x: e.clientX, y: e.clientY };
      this.moved = false;
      this.mode = null;
      if (e.button === 0) { const m = UI.onPointerDown(e.clientX, e.clientY); if (m) this.mode = m; }
      else this.mode = 'rotate';
    } else if (this.pts.size === 2) {
      if (this.mode === 'tool') UI.onDragCancel();
      const [a, b] = [...this.pts.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), cy: (a.y + b.y) / 2, cx: (a.x + b.x) / 2 };
      this.mode = 'pinch';
    }
  },
  move(e) {
    if (!this.pts.has(e.pointerId)) return;
    const p = this.pts.get(e.pointerId);
    p.x = e.clientX; p.y = e.clientY;
    if (this.mode === 'pinch' && this.pts.size >= 2) {
      const [a, b] = [...this.pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), cy = (a.y + b.y) / 2, cx = (a.x + b.x) / 2;
      const c = S3.cam;
      if (this.pinch.d > 20 && d > 20) this.zoom(this.pinch.d / d);
      let da = ang - this.pinch.ang; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
      c.yaw -= da;
      c.pitch = clamp(c.pitch + (cy - this.pinch.cy) * 0.005, S3.photo ? 0.03 : 0.2, 1.45);
      this.pan(cx - this.pinch.cx, 0);
      this.pinch = { d, ang, cy, cx };
      return;
    }
    if (this.pts.size !== 1 || !this.start) return;
    const dx = e.clientX - this.start.x, dy = e.clientY - this.start.y;
    if (!this.moved && Math.hypot(dx, dy) > 7) {
      this.moved = true;
      if (!this.mode) this.mode = UI.onDragStart(this.start.x, this.start.y) ? 'tool' : 'pan';
    }
    if (!this.moved) return;
    const mx = e.clientX - this.last.x, my = e.clientY - this.last.y;
    if (this.mode === 'pan') this.pan(mx, my);
    else if (this.mode === 'rotate') { S3.cam.yaw += mx * 0.006; S3.cam.pitch = clamp(S3.cam.pitch + my * 0.004, S3.photo ? 0.03 : 0.2, 1.45); }
    else if (this.mode === 'tool' || this.mode === 'handle') UI.onDragMove(e.clientX, e.clientY);
    this.last = { x: e.clientX, y: e.clientY };
  },
  up(e, cancel) {
    if (!this.pts.has(e.pointerId)) return;
    this.pts.delete(e.pointerId);
    if (this.mode === 'pinch') { if (!this.pts.size) this.mode = null; this.start = null; return; }
    if (this.pts.size) return;
    if (this.mode === 'tool' || this.mode === 'handle') { if (cancel) UI.onDragCancel(); else UI.onDragEnd(e.clientX, e.clientY, !this.moved); }
    else if (!this.moved && this.start && !cancel && this.button === 0) UI.onTap(e.clientX, e.clientY);
    this.mode = null; this.start = null;
  },
};
