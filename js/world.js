// Scene-building toolkit: batched props, signs, floors, colliders, weather.
import * as THREE from '../vendor/three.js';
import { Batch, matrix, beamMatrix, toon, outlineMaterial, texture, rng } from './geo.js';
import { Character } from './character.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const cyls = new Map(), balls = new Map();
const cyl = (seg, top) => { const k = seg + ':' + top; if (!cyls.has(k)) cyls.set(k, new THREE.CylinderGeometry(top, 1, 1, seg)); return cyls.get(k); };
const ball = (d) => { if (!balls.has(d)) balls.set(d, d === 0 ? new THREE.IcosahedronGeometry(1, 1) : new THREE.SphereGeometry(1, d, Math.max(4, d >> 1))); return balls.get(d); };
const propInk = outlineMaterial(0.011);

export class World {
  constructor(scene) {
    this.scene = scene; this.solid = new Batch(); this.lit = new Batch(); this.boxes = []; this.circles = [];
    this.npcs = []; this.targets = []; this.ticks = []; this.trash = []; this.bounds = { x0: -10, x1: 10, z0: -10, z1: 10 };
    this.rand = rng(42); this.root = new THREE.Group(); scene.add(this.root);
  }
  // ---- batched primitives. y is always the bottom of the shape.
  put(g, m, color, o = {}) { (o.glow ? this.lit : this.solid).add(g, m, color, o.ink !== false && !o.glow); return this; }
  box(x, y, z, sx, sy, sz, color, o = {}) { return this.put(box, matrix(x, y + sy / 2, z, o.rx, o.ry, o.rz, sx, sy, sz), color, o); }
  cyl(x, y, z, r, h, color, o = {}) { return this.put(cyl(o.seg || 16, o.top ?? 1), matrix(x, y + h / 2, z, o.rx, o.ry, o.rz, r, h, o.rz2 || r), color, o); }
  ball(x, y, z, r, color, o = {}) { return this.put(ball(o.seg ?? 10), matrix(x, y, z, o.rx, o.ry, o.rz, o.sx || r, o.sy || r, o.sz || r), color, o); }
  beam(a, b, r, color, o = {}) { return this.put(cyl(o.seg || 6, o.top ?? 1), beamMatrix(a, b, r), color, o); }
  torus(x, y, z, r, t, color, o = {}) { return this.put(new THREE.TorusGeometry(r, t, 8, 36), matrix(x, y, z, o.rx, o.ry, o.rz), color, o); }
  mesh(geo, mat, x = 0, y = 0, z = 0, ry = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; this.root.add(m); return m; }

  // A separate little batch for props that move.
  prop(build, ink = true) {
    const w = new World({ add() {} }); build(w);
    const g = new THREE.Group(), geo = w.solid.build(), m = new THREE.Mesh(geo, toon({ vertexColors: true }));
    m.castShadow = true; g.add(m); if (ink) g.add(new THREE.Mesh(geo, propInk));
    if (!w.lit.empty) g.add(new THREE.Mesh(w.lit.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.root.add(g); return g;
  }

  // ---- collision
  block(x, z, sx, sz, h = 1) { this.boxes.push({ x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2, h: h === true ? 9 : h || 1 }); }
  round(x, z, r) { this.circles.push({ x, z, r }); }

  // ---- surfaces
  floor(tex, w, d, x = 0, z = 0, color = '#fff') {
    const m = this.mesh(new THREE.PlaneGeometry(w, d), toon({ map: tex, color }), x, 0, z); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
  }
  wall(x, z, len, h, ry, tex, y = 0, color = '#fff') {
    const m = this.mesh(new THREE.PlaneGeometry(len, h), toon({ map: tex || null, color, side: THREE.DoubleSide }), x, y + h / 2, z, ry); m.receiveShadow = true; return m;
  }
  panel(tex, x, y, z, w, h, ry = 0, o = {}) {
    const m = this.mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: !!o.alpha, side: o.double ? THREE.DoubleSide : 0, fog: o.fog !== false }), x, y, z, ry);
    if (o.flat) m.rotation.set(-Math.PI / 2, 0, ry); return m;
  }
  sign(text, x, y, z, w, h, ry, o = {}) {
    const H = 256, W = Math.round((H * w) / h);
    return this.panel(texture(W, H, (g) => {
      if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W, H); }
      if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, H - 18); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const f = o.font || "italic 900 %px 'Barlow Condensed'"; let s = o.size || 200;
      const lines = o.vertical ? [...text] : [text];
      g.font = f.replace('%', s); while (Math.max(...lines.map((l) => g.measureText(l).width)) > W * 0.9 && s > 20) g.font = f.replace('%', (s -= 6));
      lines.forEach((l, i) => {
        const yy = (H * (i + 0.5)) / lines.length + s * 0.04;
        if (o.extrude) for (let k = 16; k > 0; k--) { g.fillStyle = o.extrude; g.fillText(l, W / 2 + k, yy + k); }
        g.fillStyle = o.fg || '#fff'; g.fillText(l, W / 2, yy);
      });
    }), x, y, z, w, h, ry, { alpha: !o.bg, ...o });
  }
  sky(stops, r = 90) {
    const t = texture(16, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => l.addColorStop(p, c)); g.fillStyle = l; g.fillRect(0, 0, w, h); });
    const m = this.mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.renderOrder = -10; return m;
  }

  // ---- people
  npc(x, z, yaw, look, o = {}) {
    const c = new Character(look);
    c.pose = o.pose || 'idle'; c.yaw = yaw; if (o.face) c.setFace(o.face);
    c.group.position.set(x, o.y || 0, z); this.root.add(c.group);
    const n = { char: c, x, z, yaw, told: false, basePose: c.pose, radius: 0.3, points: 1, ...o };
    if (o.lying) { c.bones.root.rotation.x = -Math.PI / 2; c.bones.root.position.y = 0; }
    if (o.umbrella) {
      const u = this.umbrella(); c.group.add(u); u.position.set(-0.2, 0, 0.3); n.umb = u;
    }
    this.npcs.push(n); return n;
  }
  umbrella() {
    if (!this.umb) {
      const w = new World({ add() {} });
      w.beam([0, 1.12, 0], [0, 2.16, 0], 0.012, '#2a2830');
      const g = new THREE.ConeGeometry(1, 1, 10, 1); w.put(g, matrix(0, 2.06, 0, 0, 0, 0, 0.66, 0.24, 0.66), '#1d1a22'); w.beam([0, 2.1, 0], [0, 2.26, 0], 0.012, '#2a2830');
      this.umb = w.solid.build(); this.umbMat = toon({ vertexColors: true, side: THREE.DoubleSide });
    }
    const m = new THREE.Mesh(this.umb, this.umbMat); m.castShadow = true; m.add(new THREE.Mesh(this.umb, propInk)); return m;
  }
  tick(f) { this.ticks.push(f); }

  // ---- weather
  rain(color = '#d9c9c0', count = 700) {
    const p = [], e = [], R = this.rand;
    for (let i = 0; i < count; i++) { const x = R() * 24 - 12, y = R() * 9, z = R() * 24 - 12; p.push(x, y, z, x, y, z); e.push(0, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('end', new THREE.Float32BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, col: { value: new THREE.Color(color) } },
      vertexShader: `attribute float end; uniform float t; uniform vec3 c; varying float a;
        void main(){ vec3 p = position; p.y = mod(p.y - t*13.0, 9.0) + end*.42; p.x += end*.05;
        p.x = c.x + mod(position.x - c.x + 12.0, 24.0) - 12.0 + end*.05; p.z = c.z + mod(p.z - c.z + 12.0, 24.0) - 12.0; a = .08 + end*.34;
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.0); }`,
      fragmentShader: `uniform vec3 col; varying float a; void main(){ gl_FragColor = vec4(col, a); \n#include <colorspace_fragment>\n }`,
    });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; this.root.add(l);
    this.tick((dt, t, focus) => { m.uniforms.t.value = t; m.uniforms.c.value.set(focus.x, 0, focus.z); });
  }
  petals(color, count = 90, area = 26, fall = 0.55) {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.06), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), count);
    m.frustumCulled = false; this.root.add(m); const R = this.rand, o = new THREE.Object3D();
    const P = Array.from({ length: count }, () => [R() * area - area / 2, R() * 6, R() * area - area / 2, R() * 6, 0.6 + R()]);
    this.tick((dt, t) => { P.forEach((p, i) => { p[1] -= dt * fall * p[4]; p[0] += dt * 0.35; if (p[1] < 0.02) { p[1] = 6; } if (p[0] > area / 2) p[0] -= area; o.position.set(p[0] + Math.sin(t + p[3]) * 0.4, p[1], p[2]); o.rotation.set(t * p[4] + p[3], t * 0.8 + p[3], p[3]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; });
  }

  finish() {
    if (!this.solid.empty) {
      const g = this.solid.build(), m = this.mesh(g, toon({ vertexColors: true })); m.castShadow = m.receiveShadow = true; this.mesh(g, propInk);
    }
    if (!this.lit.empty) this.mesh(this.lit.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  }
  dispose() {
    this.scene.remove(this.root);
    this.root.traverse((o) => {
      if (o.isSkinnedMesh) return; // shared materials live on
      o.geometry?.dispose(); const m = o.material;
      if (m && m !== propInk) { m.map?.dispose(); m.dispose(); }
    });
    this.npcs.forEach((n) => n.char.dispose());
  }
}
