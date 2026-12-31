// Keyboard + mouse, touch, and gamepad, folded into one state.
const KEYS = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', KeyE: 'say', Space: 'say', Enter: 'say', KeyC: 'sneak' };

export class Input {
  constructor(canvas, els, hooks) {
    this.down = {}; this.lx = this.ly = 0; this.stick = { x: 0, y: 0 }; this.sources = new Set(); this.pad = { x: 0, y: 0 }; this.active = false; this.running = false; this.hooks = hooks; this.canvas = canvas;
    this.mode = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches) ? 'touch' : 'keys'; this.setMode(this.mode);
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) hooks.pause(); return; }
      const k = KEYS[e.code]; if (!k || !this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); if (e.repeat) return; this.setMode('keys'); this.down[k] = true; if (k === 'say') this.press('key'); if (k === 'sneak') hooks.sneak();
    });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (!k) return; this.down[k] = false; if (k === 'say') this.release('key'); });
    addEventListener('blur', () => this.reset());

    // canvas: mouse look (pointer lock or drag) and touch look
    let look = null, stick = null, ox = 0, oy = 0;
    const steer = (e) => {
      let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y), m = 52; if (l > m) { x *= m / l; y *= m / l; }
      const dead = l < 7; this.stick.x = dead ? 0 : x / m; this.stick.y = dead ? 0 : -y / m; els.knob.style.transform = `translate(${x}px, ${y}px)`;
    };
    const drop = () => { stick = null; this.stick.x = this.stick.y = 0; els.stick.classList.remove('on'); els.stick.style.left = els.stick.style.top = els.knob.style.transform = ''; };
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.pointerType === 'mouse') {
        this.setMode('keys');
        if (document.pointerLockElement === canvas) { if (e.button === 0) this.press('mouse'); return; }
        look = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId);
        try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* drag still works */ }
        return;
      }
      this.setMode('touch');
      if (e.clientX < innerWidth * 0.46 && stick === null) {
        // grab the circle where it sits, or bring it to the thumb if that lands elsewhere
        stick = e.pointerId; const r = els.stick.getBoundingClientRect(); ox = r.left; oy = r.top; if (Math.hypot(e.clientX - ox, e.clientY - oy) > 70) { ox = e.clientX; oy = e.clientY; els.stick.style.left = `${ox}px`; els.stick.style.top = `${oy}px`; } els.stick.classList.add('on'); steer(e);
      } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === canvas) { this.lx += e.movementX * 0.0023; this.ly += e.movementY * 0.0018; return; }
      if (e.pointerId === stick) {
        steer(e);
      } else if (look && e.pointerId === look.id) { const s = e.pointerType === 'mouse' ? 0.004 : 0.0062; this.lx += (e.clientX - look.x) * s; this.ly += (e.clientY - look.y) * s * 0.7; look.x = e.clientX; look.y = e.clientY; }
    });
    const up = (e) => { if (e.pointerType === 'mouse') this.release('mouse'); if (e.pointerId === stick) drop(); if (look?.id === e.pointerId) look = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); addEventListener('mouseup', () => this.release('mouse'));
    this.endTouches = () => { drop(); look = null; };
    document.addEventListener('pointerlockchange', () => { look = null; if (document.pointerLockElement !== canvas && this.active) { this.release('mouse', true); hooks.unlocked(); } });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // the big button
    const say = els.say;
    say.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.pointerType !== 'mouse') this.setMode('touch'); say.setPointerCapture?.(e.pointerId); this.press('btn'); });
    for (const n of ['pointerup', 'pointercancel']) say.addEventListener(n, () => this.release('btn'));
    say.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  setMode(m) { if (this.mode === m && document.body.dataset.input) return; this.mode = m; document.body.dataset.input = m; }
  press(s) { if (!this.active) return; const was = this.sources.size; this.sources.add(s); if (!was) this.hooks.sayDown(); }
  release(s, cancel) { if (!this.sources.delete(s) || this.sources.size) return; this.hooks.sayUp(cancel); }
  reset() { this.down = {}; this.endTouches(); if (this.sources.size) { this.sources.clear(); this.hooks.sayUp(true); } }
  poll(dt) {
    const p = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected); this.pad.x = this.pad.y = 0; if (!p) return;
    const dz = (v) => (Math.abs(v || 0) < 0.18 ? 0 : v), b = (i) => !!p.buttons[i]?.pressed;
    this.pad.x = dz(p.axes[0]) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0); this.pad.y = -dz(p.axes[1]) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0); this.lx += dz(p.axes[2]) * 2.6 * dt; this.ly += dz(p.axes[3]) * 1.5 * dt;
    if (this.pad.x || this.pad.y || b(0)) this.setMode('pad');
    const A = b(0) || b(2) || b(7), S = b(9);
    if (A !== !!this.padA) { this.padA = A; if (A) { if (this.active) this.press('pad'); else this.hooks.confirm(); } else this.release('pad'); }
    const C = b(1); if (C !== !!this.padC) { this.padC = C; if (C && this.active) this.hooks.sneak(); }
    if (S !== !!this.padS) { this.padS = S; if (S) this.hooks.pause(); }
  }
  get move() {
    const d = this.down; let x = (d.r ? 1 : 0) - (d.l ? 1 : 0) + this.stick.x + this.pad.x, y = (d.u ? 1 : 0) - (d.d ? 1 : 0) + this.stick.y + this.pad.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y, run: d.run || (this.mode === 'touch' && this.running) || (this.mode === 'pad' && l > 0.88) };
  }
  takeLook() { const r = [this.lx, this.ly]; this.lx = this.ly = 0; return r; }
}
