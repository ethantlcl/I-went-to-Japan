// Shared geometry + cel-shading helpers.
import * as THREE from '../vendor/three.js';

const _c = new THREE.Color();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _nm = new THREE.Matrix3();

// Hard two-tone ramp: lit or not lit, nothing between.
const ramp = new Uint8Array(32);
for (let i = 0; i < 32; i++) ramp[i] = i < 17 ? 0 : i < 18 ? 150 : 255;
export const gradientMap = new THREE.DataTexture(ramp, 32, 1, THREE.RedFormat);
gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;

export function toon(opts = {}) {
  return new THREE.MeshToonMaterial({ gradientMap, ...opts });
}

// Inverted-hull ink outline. Uses smoothed normals (oNormal) so hard-edged
// boxes don't split open at the corners.
export function outlineMaterial(width) {
  const m = new THREE.MeshBasicMaterial({ color: 0x0b0a10, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 oNormal;')
      .replace('#include <begin_vertex>', `vec3 transformed = position + oNormal * ${width.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'ink' + width;
  return m;
}

export function smoothNormals(pos, nor, from, to, out) {
  const map = new Map();
  const key = (i) =>
    Math.round(pos[i * 3] * 5000) + ',' + Math.round(pos[i * 3 + 1] * 5000) + ',' + Math.round(pos[i * 3 + 2] * 5000);
  for (let i = from; i < to; i++) {
    const k = key(i);
    let a = map.get(k);
    if (!a) map.set(k, (a = [0, 0, 0]));
    a[0] += nor[i * 3]; a[1] += nor[i * 3 + 1]; a[2] += nor[i * 3 + 2];
  }
  for (let i = from; i < to; i++) {
    const a = map.get(key(i));
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l;
  }
}

// Collects many coloured primitives into one draw call.
export class Batch {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; this.out = []; }
  get empty() { return this.idx.length === 0; }

  add(geom, matrix, color, outline = true) {
    const base = this.pos.length / 3;
    const p = geom.attributes.position, n = geom.attributes.normal;
    _nm.getNormalMatrix(matrix);
    _c.set(color);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      _n.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize();
      this.pos.push(_v.x, _v.y, _v.z);
      this.nor.push(_n.x, _n.y, _n.z);
      this.col.push(_c.r, _c.g, _c.b);
      this.out.push(0, 0, 0);
    }
    if (geom.index) for (let i = 0; i < geom.index.count; i++) this.idx.push(base + geom.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    if (outline) smoothNormals(this.pos, this.nor, base, base + p.count, this.out);
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('oNormal', new THREE.Float32BufferAttribute(this.out, 3));
    g.setIndex(this.idx);
    return g;
  }
}

export function matrix(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz, 'YXZ');
  return new THREE.Matrix4().compose(_v.set(x, y, z).clone(), _q.setFromEuler(_e), _s.set(sx, sy, sz));
}

export function beamMatrix(a, b, r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r));
}

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

export function texture(w, h, draw, repeat) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

// Small deterministic RNG so scenes look the same every visit.
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
