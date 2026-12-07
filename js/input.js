'use strict';
// Touch- und Maussteuerung: Verschieben, Zoomen (Pinch/Mausrad), Tippen, Ziehen

const Input = {
  pts: new Map(), mode: null, start: null, last: null, pinch: null, moved: false,
  init(cv) {
    cv.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e, true));
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      View.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)));
    }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      const c = View.cam, step = 60 / c.zoom;
      if (e.key === 'ArrowLeft') c.x -= step; else if (e.key === 'ArrowRight') c.x += step;
      else if (e.key === 'ArrowUp') c.y -= step; else if (e.key === 'ArrowDown') c.y += step;
      else if (e.key === '+' || e.key === '=') View.zoomAt(View.W / 2, View.H / 2, 1.2);
      else if (e.key === '-') View.zoomAt(View.W / 2, View.H / 2, 1 / 1.2);
      else if (e.key === 'Escape') UI.cancelTool();
      else if (e.key === ' ') { UI.togglePause(); e.preventDefault(); }
      View.clampCam();
    });
  },
  down(e) {
    if (e.button === 2) { UI.cancelTool(); return; }
    e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId);
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pts.size === 1) {
      this.start = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
      this.last = { x: e.clientX, y: e.clientY };
      this.mode = null; this.moved = false;
    } else if (this.pts.size === 2) {
      if (this.mode === 'tool') UI.onDragCancel();
      const [a, b] = [...this.pts.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      this.mode = 'pinch';
    }
  },
  move(e) {
    if (!this.pts.has(e.pointerId)) return;
    const p = this.pts.get(e.pointerId);
    p.x = e.clientX; p.y = e.clientY;
    if (this.mode === 'pinch' && this.pts.size >= 2) {
      const [a, b] = [...this.pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const c = View.cam;
      c.x -= (cx - this.pinch.cx) / c.zoom; c.y -= (cy - this.pinch.cy) / c.zoom;
      if (this.pinch.d > 10) View.zoomAt(cx, cy, d / this.pinch.d);
      this.pinch = { d, cx, cy };
      View.clampCam();
      return;
    }
    if (this.pts.size !== 1 || !this.start) return;
    const dx = e.clientX - this.start.x, dy = e.clientY - this.start.y;
    if (!this.moved && Math.hypot(dx, dy) > 8) {
      this.moved = true;
      this.mode = UI.onDragStart(this.start.x, this.start.y) ? 'tool' : 'pan';
    }
    if (this.mode === 'pan') {
      const c = View.cam;
      c.x -= (e.clientX - this.last.x) / c.zoom; c.y -= (e.clientY - this.last.y) / c.zoom;
      View.clampCam();
    } else if (this.mode === 'tool') UI.onDragMove(e.clientX, e.clientY);
    this.last = { x: e.clientX, y: e.clientY };
  },
  up(e, cancel) {
    if (!this.pts.has(e.pointerId)) return;
    this.pts.delete(e.pointerId);
    if (this.mode === 'pinch') { if (this.pts.size === 0) this.mode = null; this.start = null; return; }
    if (this.pts.size) return;
    if (this.mode === 'tool') { if (cancel) UI.onDragCancel(); else UI.onDragEnd(e.clientX, e.clientY); }
    else if (!this.moved && this.start && !cancel) UI.onTap(e.clientX, e.clientY);
    this.mode = null; this.start = null;
  },
};
