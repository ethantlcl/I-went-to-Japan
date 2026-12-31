// Night-time sneaking: guards that see, hear, investigate and shoot.
// Get close enough to mention Japan and they are no longer a threat to anyone.
import * as THREE from '../vendor/three.js';
import { wrap } from './geo.js';
import { sfx } from './audio.js';

export const NEAR = 2.9, LOUD = 4.6, MAX_HP = 5;
const FOV = 0.56, RANGE = 8.5, RAYS = 16, CELL = 0.5;

const hitsBox = (b, x0, z0, x1, z1) => { // segment vs rectangle, returns 0..1 or 1
  const dx = x1 - x0, dz = z1 - z0; let a = 0, c = 1;
  for (const [p, d, lo, hi] of [[x0, dx, b.x0, b.x1], [z0, dz, b.z0, b.z1]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return 1; continue; }
    let t0 = (lo - p) / d, t1 = (hi - p) / d; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); c = Math.min(c, t1); if (a > c) return 1;
  }
  return a;
};

export class Stealth {
  constructor(world, hooks) {
    this.w = world; this.hooks = hooks; this.hp = MAX_HP; this.calm = 0; this.noiseT = 0; this.tracers = []; this.alert = false;
    this.guards = world.npcs.filter((n) => n.guard);
    this.guards.forEach((n) => { n.home = [n.x, n.z, n.yaw]; this.arm(n); });
    this.buildGrid(); this.guards.forEach((n) => this.reset(n));
    const N = this.guards.length, pos = new Float32Array(N * RAYS * 9), col = new Float32Array(N * RAYS * 12), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    this.cones = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.cones.frustumCulled = false; this.cones.renderOrder = 1; world.root.add(this.cones);
    this.lineGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5); this.lineMat = new THREE.MeshBasicMaterial({ color: '#fff3a0', fog: false });
  }

  arm(n) {
    const gun = this.w.prop((p) => { p.box(0, -0.035, 0.0, 0.045, 0.075, 0.42, '#23242c'); p.box(0, -0.012, 0.36, 0.022, 0.024, 0.34, '#15161c'); p.box(0, -0.15, 0.06, 0.035, 0.13, 0.06, '#15161c'); p.box(0, -0.06, -0.28, 0.04, 0.09, 0.17, '#4a3424'); });
    n.gun = gun; n.char.bones.chest.add(gun);
  }
  hold(n, aim) {
    n.char.pose = aim ? 'aim' : 'guard'; if (aim) { n.gun.position.set(-0.05, 0.27, 0.36); n.gun.rotation.set(0, 0, 0); } else { n.gun.position.set(0.0, 0.08, 0.2); n.gun.rotation.set(-0.5, 1.35, 0, 'YXZ'); }
  }
  reset(n) {
    if (n.told) return; [n.x, n.z] = n.home; n.char.yaw = n.home[2]; n.char.group.position.set(n.x, n.y || 0, n.z); Object.assign(n, { st: 'patrol', meter: 0, wait: 0, pi: 0, route: null, lost: 0, fire: 0.8, asked: false }); this.hold(n, false);
  }
  respawn() { this.hp = MAX_HP; this.alert = false; this.guards.forEach((n) => this.reset(n)); }
  disarm(n) { n.st = 'fan'; n.meter = 0; n.gun.visible = false; }

  // ---- navigation: breadth-first over a half-metre grid
  buildGrid() {
    const b = this.w.bounds; this.gw = Math.ceil((b.x1 - b.x0) / CELL) + 1; this.gh = Math.ceil((b.z1 - b.z0) / CELL) + 1; this.block = new Uint8Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) { const x = b.x0 + i * CELL, z = b.z0 + j * CELL; if (this.w.boxes.some((k) => x > k.x0 - 0.34 && x < k.x1 + 0.34 && z > k.z0 - 0.34 && z < k.z1 + 0.34) || this.w.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.32)) this.block[j * this.gw + i] = 1; }
  }
  cell(x, z) {
    const b = this.w.bounds, i = Math.max(0, Math.min(this.gw - 1, Math.round((x - b.x0) / CELL))), j = Math.max(0, Math.min(this.gh - 1, Math.round((z - b.z0) / CELL)));
    if (!this.block[j * this.gw + i]) return j * this.gw + i;
    for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const a = i + di, c = j + dj; if (a >= 0 && c >= 0 && a < this.gw && c < this.gh && !this.block[c * this.gw + a]) return c * this.gw + a; }
    return j * this.gw + i;
  }
  route(x0, z0, x1, z1) {
    const s = this.cell(x0, z0), e = this.cell(x1, z1), W = this.gw, from = new Int32Array(this.block.length).fill(-1), q = [e]; from[e] = e;
    for (let h = 0; h < q.length && from[s] < 0; h++) { const c = q[h], i = c % W; for (const d of [1, -1, W, -W]) { const n = c + d; if (n < 0 || n >= from.length || from[n] >= 0 || this.block[n] || (d === 1 && i === W - 1) || (d === -1 && i === 0)) continue; from[n] = c; q.push(n); } }
    if (from[s] < 0) return []; const b = this.w.bounds, at = (c) => [b.x0 + (c % W) * CELL, b.z0 + Math.floor(c / W) * CELL], all = []; for (let c = s; ; c = from[c]) { all.push(at(c)); if (c === e) break; }
    const out = []; let k = 0; while (k < all.length - 1) { let m = Math.min(all.length - 1, k + 24); while (m > k + 1 && !this.clear(all[k], all[m])) m--; out.push(all[m]); k = m; } return out;
  }
  clear(a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2), B = this.w.bounds; for (let i = 1; i < n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n; if (this.block[Math.round((z - B.z0) / CELL) * this.gw + Math.round((x - B.x0) / CELL)]) return false; } return true; }
  goto(n, x, z) { n.route = this.route(n.x, n.z, x, z); }
  walk(n, speed, dt) { // true once the route is finished
    const c = n.char; if (!n.route || !n.route.length) { c.speed = 0; return true; }
    const [tx, tz] = n.route[0], dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz); if (d < 0.12) { n.route.shift(); return !n.route.length; }
    const s = Math.min(d, speed * dt); n.x += (dx / d) * s; n.z += (dz / d) * s; c.speed = speed; c.turn(Math.atan2(dx, dz), 7, dt); return false;
  }

  // ---- senses
  sees(n, P, low) {
    const dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz);
    if (n.light) { if (Math.hypot(P.x - n.light.x, P.z - n.light.z) < n.light.r) return d; if (n.st !== 'alert' || d > 13) return 0; return this.w.boxes.some((b) => b.h > 2 && hitsBox(b, n.x, n.z, P.x, P.z) < 1) ? 0 : d; }
    const hot = n.st === 'alert' && n.lost < 0.7, range = hot ? 12 : RANGE * (low ? 0.72 : 1); if (d > range) return 0; // a guard who has lost you only sees what is in front of them
    if (!hot && Math.abs(wrap(Math.atan2(dx, dz) - n.char.yaw)) > (n.st === 'alert' ? 0.9 : FOV)) return 0;
    return this.w.boxes.some((b) => b.h > (low ? 0.75 : 1.45) && hitsBox(b, n.x, n.z, P.x, P.z) < 1) ? 0 : Math.max(d, 0.1);
  }
  noise(x, z, r) { for (const n of this.guards) if (!n.told && n.st !== 'alert' && Math.hypot(n.x - x, n.z - z) < r) this.investigate(n, x, z); }
  investigate(n, x, z) { if (n.light) { n.light.look = [x, z, 4]; return; } if (n.st !== 'look') { this.hooks.pop('what', n); sfx.huh(); } n.st = 'look'; n.wait = 0; n.asked = true; n.meter = Math.max(n.meter, 0.3); n.goal = [x, z]; this.goto(n, x, z); }
  raise(n, P) {
    n.st = 'alert'; n.meter = 1; n.fire = 0.8; n.lost = 0; n.seen = [P.x, P.z]; this.hold(n, true); n.char.setFace('hard'); this.hooks.pop('spot', n); sfx.spotted();
    for (const o of this.guards) if (o !== n && !o.told && o.st !== 'alert' && Math.hypot(o.x - n.x, o.z - n.z) < 9) this.investigate(o, P.x, P.z);
  }
  shoot(n, P, d) {
    const hit = Math.random() < Math.max(0.16, 0.92 - d * 0.045 - P.speed * 0.075), y0 = (n.y || 0) + 1.33, m = new THREE.Mesh(this.lineGeo, this.lineMat), f = 0.75;
    const a = new THREE.Vector3(n.x + Math.sin(n.char.yaw) * f, y0, n.z + Math.cos(n.char.yaw) * f), off = hit ? 0 : 0.7, b = new THREE.Vector3(P.x + (Math.random() - 0.5) * 2 * off, 1.1 + (Math.random() - 0.3) * off, P.z + (Math.random() - 0.5) * 2 * off), v = b.clone().sub(a);
    if (!hit) { b.addScaledVector(v, 0.35); v.copy(b).sub(a); } m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = v.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); this.w.root.add(m); this.tracers.push([m, 0.07]);
    sfx.shot(); if (hit) { this.hp--; this.calm = 0; this.hooks.hit(this.hp); } for (const o of this.guards) if (o !== n && !o.told && o.st === 'patrol' && Math.hypot(o.x - n.x, o.z - n.z) < 8) this.investigate(o, P.x, P.z);
  }

  update(dt, P, live) {
    for (const t of [...this.tracers]) if ((t[1] -= dt) <= 0) { this.w.root.remove(t[0]); this.tracers.splice(this.tracers.indexOf(t), 1); }
    this.calm += dt; if (live && this.calm > 4 && this.hp < MAX_HP) { this.hp++; this.calm = 2.2; this.hooks.heal(this.hp); }
    if (live && (this.noiseT -= dt) <= 0) { this.noiseT = 0.3; if (!P.sneak && P.speed > 1) this.noise(P.x, P.z, P.speed > 4 ? 7.5 : 2.6); }
    this.alert = false;
    for (const n of this.guards) {
      const c = n.char; if (n.told) { if (n.light) n.light.on = false; continue; } c.speed = 0;
      const d = live ? this.sees(n, P, P.sneak) : 0;
      if (n.st !== 'alert') {
        const was = n.meter; n.meter = d ? Math.min(1, n.meter + dt * (n.light ? 1.1 : (1.9 - (1.35 * d) / RANGE) * (P.sneak ? 0.6 : P.speed > 4 ? 1.8 : 1.1))) : Math.max(0, n.meter - dt * 0.3);
        if (d && was < 0.3 && n.meter >= 0.3) this.investigate(n, P.x, P.z); if (d) { n.goal = [P.x, P.z]; c.turn(Math.atan2(P.x - n.x, P.z - n.z), 3, dt); } if (n.meter >= 1) this.raise(n, P);
      }
      if (n.st === 'alert') {
        this.alert = true;
        if (d) { n.lost = 0; n.seen = [P.x, P.z]; n.route = null; c.turn(Math.atan2(P.x - n.x, P.z - n.z), 10, dt); if ((n.fire -= dt) <= 0) { n.fire = 0.62 + Math.random() * 0.36; this.shoot(n, P, d); } }
        else { n.lost += dt; n.fire = Math.max(n.fire, 0.45); if (n.light) { if (n.lost > 4) { n.st = 'patrol'; n.meter = 0; this.hold(n, false); } } else if (n.lost > 0.7) { if (!n.route) this.goto(n, ...n.seen); if (this.walk(n, 2.8, dt) || n.lost > 4) { n.st = 'look'; n.meter = 0.25; n.wait = 0; n.route = []; this.hold(n, false); } } }
      } else if (n.st === 'look') { if (!d && this.walk(n, 1.9, dt)) { n.wait += dt; c.headYaw = Math.sin(n.wait * 2.2) * 0.9; if (n.wait > 3.2) { n.st = 'patrol'; n.route = null; n.asked = false; c.setFace('calm'); c.headYaw = 0; } } else c.headYaw = 0; }
      else if (!n.light) {
        const p = n.beat || [[n.home[0], n.home[1]]]; c.headYaw = 0;
        if (n.wait > 0) { n.wait -= dt; if (p.length > 1) c.headYaw = Math.sin(n.wait * 2.5) * 0.7; } else { if (!n.route) this.goto(n, ...p[n.pi]); if (this.walk(n, n.pace || 1.25, dt)) { if (p.length > 1) { n.pi = (n.pi + 1) % p.length; n.route = null; n.wait = 1.3; } else { c.turn(n.home[2], 4, dt); n.route = []; } } }
      }
      if (n.light) { const L = n.light; L.on = true; L.t = (L.t || 0) + dt; let gx, gz; if (n.st === 'alert') [gx, gz] = n.seen; else if (L.look && (L.look[2] -= dt) > 0) [gx, gz] = L.look; else [gx, gz] = L.sweep(L.t); const k = 1 - Math.exp(-(n.st === 'alert' ? 3 : 1.6) * dt); L.x += (gx - L.x) * k; L.z += (gz - L.z) * k; c.turn(Math.atan2(L.x - n.x, L.z - n.z), 6, dt); }
      c.group.position.set(n.x, n.y || 0, n.z);
    }
    this.drawCones();
  }
  drawCones() {
    const g = this.cones.geometry, p = g.attributes.position.array, c = g.attributes.color.array; let i = 0, j = 0; const tall = this.w.boxes.filter((b) => b.h > 1.45);
    for (const n of this.guards) {
      const off = n.told || n.light, R = n.st === 'alert' ? 10 : RANGE, hot = n.st === 'alert' ? 1 : Math.min(1, n.meter * 1.2), col = [1, 0.86 - hot * 0.82, 0.42 - hot * 0.36], a = 0.42 + hot * 0.2, pts = [];
      n.fan = pts; for (let k = 0; k <= RAYS; k++) { const q = n.char.yaw + (k / RAYS - 0.5) * 2 * FOV, x = n.x + Math.sin(q) * R, z = n.z + Math.cos(q) * R; let t = off ? 0 : 1; if (!off) for (const b of tall) t = Math.min(t, hitsBox(b, n.x, n.z, x, z)); pts.push([n.x + (x - n.x) * t, n.z + (z - n.z) * t, t]); }
      for (let k = 0; k < RAYS; k++) for (const [x, z, t] of [[n.x, n.z, 0], pts[k], pts[k + 1]]) { p[i++] = x; p[i++] = 0.07; p[i++] = z; c[j++] = col[0]; c[j++] = col[1]; c[j++] = col[2]; c[j++] = off ? 0 : a * (1 - t * 0.72); }
    }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  }
}
