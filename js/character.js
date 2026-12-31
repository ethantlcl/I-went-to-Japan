// Procedural anime-style people: one skinned mesh + one ink outline each.
import * as THREE from '../vendor/three.js';
import { toon, outlineMaterial, smoothNormals, canvas, wrap, rng } from './geo.js';

// ---------------------------------------------------------------- texture atlas
// 1024px sheet: 2 rows of faces, the T-shirt print, and a few odds and ends.
const FACE = {
  calmM: [0, 0], shockM: [1, 0], happyM: [2, 0], sadM: [3, 0],
  calmF: [0, 1], shockF: [1, 1], happyF: [2, 1], sadF: [3, 1],
  sleep: [2, 2], hard: [3, 2],
};
const WHITE_UV = [(2.5 * 256) / 1024, 1 - (3.5 * 256) / 1024];

function eye(g, x, y, o) {
  const s = Math.sign(x - 128);
  if (o.closed) {
    g.lineWidth = 7; g.beginPath();
    g.arc(x, y + (o.closed > 0 ? 12 : -8), 22, o.closed > 0 ? Math.PI * 1.12 : Math.PI * 0.12, o.closed > 0 ? Math.PI * 1.88 : Math.PI * 0.88);
    g.stroke();
    return;
  }
  const w = 23, h = o.wide ? 31 : 23;
  g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill();
  g.save(); g.clip();
  g.fillStyle = o.iris; g.beginPath(); g.ellipse(x - s * 2, y + 1, o.wide ? 11 : 15, o.wide ? 14 : 22, 0, 0, 7); g.fill();
  g.fillStyle = '#15121c'; g.beginPath(); g.ellipse(x - s * 2, y - 3, o.wide ? 5 : 9, o.wide ? 7 : 14, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - s * 2 + 5, y - 9, 5, 6, 0, 0, 7); g.fill();
  g.restore();
  g.strokeStyle = '#15121c'; g.lineWidth = 8;
  g.beginPath(); g.ellipse(x, y + 3, w + 1, h + 4, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  if (o.lash) { g.lineWidth = 6; g.beginPath(); g.moveTo(x + s * 21, y - 9); g.lineTo(x + s * 34, y - 17); g.stroke(); }
}

function face(g, cx, cy, o) {
  g.save(); g.translate(cx * 256, cy * 256);
  g.beginPath(); g.rect(4, 4, 248, 248); g.clip();
  g.strokeStyle = '#15121c'; g.lineCap = 'round';
  eye(g, 80, 142, o); eye(g, 176, 142, o);
  g.lineWidth = 6; const b = o.brow || 0;
  g.beginPath(); g.moveTo(58, 100 - b); g.lineTo(100, 100 + b); g.moveTo(198, 100 - b); g.lineTo(156, 100 + b); g.stroke();
  g.lineWidth = 4; g.strokeStyle = '#8d4a3c'; g.beginPath(); g.moveTo(130, 176); g.lineTo(126, 183); g.stroke();
  if (o.blush) { g.fillStyle = 'rgba(255,90,90,.35)'; g.beginPath(); g.ellipse(56, 184, 17, 9, 0, 0, 7); g.ellipse(200, 184, 17, 9, 0, 0, 7); g.fill(); }
  if (o.tears) { g.fillStyle = '#7fd0ff'; g.fillRect(74, 166, 10, 40); g.fillRect(172, 166, 10, 40); }
  g.strokeStyle = '#5b1d1d'; g.lineWidth = 5;
  if (o.mouth === 'o') { g.fillStyle = '#6b1420'; g.beginPath(); g.ellipse(128, 212, 12, 16, 0, 0, 7); g.fill(); g.stroke(); }
  else if (o.mouth === 'D') { g.fillStyle = '#8d1826'; g.beginPath(); g.moveTo(104, 202); g.lineTo(152, 202); g.quadraticCurveTo(148, 230, 128, 230); g.quadraticCurveTo(108, 230, 104, 202); g.fill(); g.stroke(); }
  else { g.beginPath(); g.moveTo(113, 213); g.quadraticCurveTo(128, 213 - (o.mouth || 0), 143, 213); g.stroke(); }
  g.restore();
}

// The shirt: a holographic-tier convention tee.
function shirtPrint(g) {
  g.save(); g.translate(0, 512); g.beginPath(); g.rect(6, 6, 500, 500); g.clip();
  const P = '#ff6fb5', D = '#d43f8d', K = '#1b1524';
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#d3132f'; g.beginPath(); g.arc(256, 214, 176, 0, 7); g.fill();
  const blob = (x, y, rx, ry, f, r = 0) => { g.fillStyle = f; g.strokeStyle = K; g.lineWidth = 7; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 7); g.fill(); g.stroke(); };
  blob(140, 118, 56, 52, P); blob(372, 118, 56, 52, P);           // hair buns
  blob(256, 250, 138, 158, D);                                     // back hair
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(150, 500); g.quadraticCurveTo(160, 392, 256, 386); g.quadraticCurveTo(352, 392, 362, 500); g.fill(); g.stroke();
  g.fillStyle = '#27408f'; g.beginPath(); g.moveTo(178, 408); g.lineTo(256, 470); g.lineTo(334, 408); g.lineTo(350, 452); g.lineTo(256, 500); g.lineTo(162, 452); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#d3132f'; g.beginPath(); g.moveTo(256, 462); g.lineTo(214, 440); g.lineTo(218, 492); g.closePath(); g.moveTo(256, 462); g.lineTo(298, 440); g.lineTo(294, 492); g.closePath(); g.fill(); g.stroke();
  blob(256, 276, 104, 112, '#ffe6d8');                             // face
  g.fillStyle = P; g.beginPath(); g.moveTo(138, 280); g.quadraticCurveTo(122, 112, 256, 104); g.quadraticCurveTo(390, 112, 374, 280);
  g.quadraticCurveTo(350, 236, 336, 204); g.lineTo(306, 246); g.lineTo(284, 196); g.lineTo(240, 250); g.lineTo(214, 200); g.quadraticCurveTo(176, 224, 138, 280); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(216, 292, 25, 34, 0, 0, 7); g.fill();
  g.fillStyle = '#2a8fe0'; g.beginPath(); g.ellipse(219, 296, 19, 28, 0, 0, 7); g.fill();
  g.fillStyle = K; g.beginPath(); g.ellipse(219, 292, 9, 16, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(226, 280, 8, 0, 7); g.fill();
  g.strokeStyle = K; g.lineWidth = 9; g.beginPath(); g.arc(216, 296, 34, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  g.beginPath(); g.moveTo(274, 288); g.quadraticCurveTo(298, 306, 322, 284); g.stroke();   // wink
  g.fillStyle = '#c4203a'; g.lineWidth = 6; g.beginPath(); g.moveTo(230, 340); g.lineTo(286, 340); g.quadraticCurveTo(278, 372, 258, 372); g.quadraticCurveTo(238, 372, 230, 340); g.fill(); g.stroke();
  g.fillStyle = '#ffd83d'; for (const x of [140, 372]) { g.beginPath(); g.moveTo(x, 164); g.lineTo(x - 34, 146); g.lineTo(x - 30, 186); g.closePath(); g.moveTo(x, 164); g.lineTo(x + 34, 146); g.lineTo(x + 30, 186); g.closePath(); g.fill(); g.stroke(); }
  g.restore();
}

let atlas, bodyMat;
const inkMat = outlineMaterial(0.0065);
function material() {
  if (bodyMat) return bodyMat;
  atlas = new THREE.CanvasTexture(canvas(1024, 1024, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
    const M = { iris: '#4a3d63' }, F = { iris: '#7a4a35', lash: true };
    [M, F].forEach((o, r) => {
      face(g, 0, r, { ...o });
      face(g, 1, r, { ...o, wide: true, mouth: 'o', brow: -7 });
      face(g, 2, r, { ...o, closed: r ? 1 : 0, mouth: 'D', blush: true, brow: -4 });
      face(g, 3, r, { ...o, closed: r ? -1 : 0, brow: -9, mouth: 9, tears: r });
    });
    face(g, ...FACE.sleep, { closed: -1, mouth: 'o' });
    face(g, ...FACE.hard, { iris: '#322a3a', brow: 9, mouth: 7 });
    g.fillStyle = '#c8102e'; g.beginPath(); g.arc(896, 896, 62, 0, 7); g.fill();
    shirtPrint(g);
  }));
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  bodyMat = toon({ vertexColors: true, map: atlas });
  return bodyMat;
}

// ---------------------------------------------------------------- skeleton
const REST = {
  root: [null, 0, 0, 0], hips: ['root', 0, 0.92, 0], chest: ['hips', 0, 1.06, 0], head: ['chest', 0, 1.46, 0],
  armL: ['chest', 0.172, 1.375, 0], foreL: ['armL', 0.19, 1.125, 0], armR: ['chest', -0.172, 1.375, 0], foreR: ['armR', -0.19, 1.125, 0],
  legL: ['hips', 0.085, 0.9, 0], shinL: ['legL', 0.09, 0.48, 0], legR: ['hips', -0.085, 0.9, 0], shinR: ['legR', -0.09, 0.48, 0],
};
const NAMES = Object.keys(REST);
const B = Object.fromEntries(NAMES.map((n, i) => [n, i]));

class Body {
  constructor() { this.p = []; this.c = []; this.u = []; this.si = []; this.sw = []; this.i = []; this.parts = []; this.faceVerts = []; }
  vert(x, y, z, col, w, uv = WHITE_UV) {
    this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.u.push(uv[0], uv[1]);
    this.si.push(w[0], w[1] ?? 0, 0, 0); const t = w[2] ?? 0; this.sw.push(1 - t, t, 0, 0);
    return this.p.length / 3 - 1;
  }
  begin() { this.start = this.p.length / 3; }
  end(outline = true) { this.parts.push([this.start, this.p.length / 3, outline]); }

  // rings: [y, rx, rz, cx, cz, color, weight]; stacked bottom to top.
  loft(rings, { seg = 12, box = 1, uv, outline = true } = {}) {
    this.begin();
    const pw = (v) => Math.sign(v) * Math.abs(v) ** box;
    let prev;
    rings.forEach(([y, rx, rz, cx, cz, col, w], k) => {
      const row = [];
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2 + (box < 1 ? Math.PI / seg : 0);
        const x = cx + rx * pw(Math.cos(a)), z = cz + rz * pw(Math.sin(a));
        row.push(this.vert(x, y, z, col, w, uv ? uv(x, y, z, cz) : undefined));
      }
      if (prev) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; this.i.push(prev[s], row[s], prev[j], prev[j], row[s], row[j]); }
      if (k === 0 || k === rings.length - 1) {
        const c = this.vert(cx, y, cz, col, w, uv ? uv(cx, y, cz - 1, cz) : undefined);
        for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; k ? this.i.push(row[s], c, row[j]) : this.i.push(row[j], c, row[s]); }
      }
      prev = row;
    });
    this.end(outline);
  }

  // Tapered lock/strand through a list of points.
  strand(pts, radii, col, w, { seg = 5, flat = 1 } = {}) {
    this.begin();
    const V = pts.map((p) => new THREE.Vector3(...p));
    let prev;
    V.forEach((p, k) => {
      const d = V[Math.min(k + 1, V.length - 1)].clone().sub(V[Math.max(k - 1, 0)]).normalize();
      const side = new THREE.Vector3(p.z, 0, -p.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.addScaledVector(d, -side.dot(d)).normalize();
      const up = d.clone().cross(side);
      const row = [];
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2, r = radii[k];
        const q = p.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r * flat);
        row.push(this.vert(q.x, q.y, q.z, col, w));
      }
      if (prev) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; this.i.push(prev[s], prev[j], row[s], prev[j], row[j], row[s]); }
      prev = row;
    });
    this.end();
  }

  quad(pts, col, w, uvs) {
    this.begin();
    const v = pts.map((p, k) => this.vert(...p, col, w, uvs?.[k]));
    for (let k = 1; k < v.length - 1; k++) this.i.push(v[0], v[k], v[k + 1]);
    this.end(false);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.i);
    g.computeVertexNormals();
    const o = new Float32Array(this.p.length);
    for (const [a, b, on] of this.parts) if (on) smoothNormals(this.p, g.attributes.normal.array, a, b, o);
    g.setAttribute('oNormal', new THREE.BufferAttribute(o, 3));
    return g;
  }
}

const C = (h) => new THREE.Color(h);
const HEAD_C = [0, 1.622, -0.004], HEAD_R = [0.113, 0.134, 0.124];
const onSkull = (theta, psi, k = 1) => [
  HEAD_C[0] + Math.sin(theta) * Math.sin(psi) * HEAD_R[0] * k,
  HEAD_C[1] + Math.cos(psi) * HEAD_R[1] * k,
  HEAD_C[2] + Math.cos(theta) * Math.sin(psi) * HEAD_R[2] * k,
]; // theta 0 = front

function faceUV(cell) {
  const [cx, cy] = FACE[cell];
  return (x, y, z, cz) => {
    const u = Math.min(0.985, Math.max(0.015, 0.5 + x / 0.225));
    const v = z > cz - 0.004 ? Math.min(0.985, Math.max(0.015, (y - 1.468) / 0.28)) : 0.985;
    return [(cx + u) / 4, 1 - (cy + 1 - v) / 4];
  };
}

function hair(b, L, R) {
  const col = C(L.hairColor), w = [B.head];
  const style = L.hair;
  if (style === 'bald') return;
  const long = style === 'long' || style === 'bob' || style === 'bun';
  // skull cap with a hairline that dips at the back
  b.begin();
  const T = 20, S = 7, grid = [];
  for (let t = 0; t < T; t++) {
    const th = (t / T) * Math.PI * 2, back = (1 - Math.cos(th)) / 2;
    const max = 0.98 + 1.15 * Math.pow(back, 0.55) + (style === 'buzz' ? -0.12 : 0);
    const row = [];
    for (let s = 0; s <= S; s++) row.push(b.vert(...onSkull(th, (max * s) / S, style === 'buzz' ? 0.97 : 1.035), col, w));
    grid.push(row);
  }
  for (let t = 0; t < T; t++) { const n = (t + 1) % T; for (let s = 0; s < S; s++) b.i.push(grid[t][s], grid[t][s + 1], grid[n][s], grid[n][s], grid[t][s + 1], grid[n][s + 1]); }
  b.end();
  if (style === 'buzz') return;
  const lock = (th, p0, p1, out, r, flat = 0.5) => b.strand([onSkull(th, p0, 1.0), onSkull(th * 0.98, (p0 + p1) / 2, 1.09), onSkull(th * 0.93, p1, out)], [r, r * 0.85, 0.001], col, w, { flat });
  // fringe
  const n = style === 'spiky' ? 7 : 6;
  for (let k = 0; k < n; k++) { const f = k / (n - 1) - 0.5; lock(f * 2.1 + (R() - 0.5) * 0.12, 0.55, 1.36 + R() * 0.2 + Math.abs(f) * 0.35, 1.07, 0.034); }
  // sides
  for (const s of [-1, 1]) { lock(s * 1.35, 0.8, 1.95 + (long ? 0.35 : 0), 1.02, 0.03); lock(s * 1.75, 0.9, 1.85, 1.08, 0.036); }
  if (style === 'spiky' || style === 'short') {
    for (let k = 0; k < 9; k++) lock(Math.PI + (k / 8 - 0.5) * 2.7, 1.25, 2.2 + R() * 0.2, 1.13 + R() * 0.06, 0.042);
    if (style === 'spiky') {
      for (let k = 0; k < 8; k++) lock(R() * 6.3, 0.35, 1.2 + R() * 0.3, 1.2, 0.042);
      b.strand([[0, 1.75, -0.01], [0.012, 1.795, 0.004], [0.045, 1.8, 0.03]], [0.009, 0.007, 0.001], col, w);
    }
  }
  if (style === 'long' || style === 'bob') {
    const end = style === 'long' ? 1.2 : 1.44;
    b.loft([[end, 0.075, 0.018, 0, -0.105, col, w], [end + 0.06, 0.105, 0.036, 0, -0.095, col, w], [1.5, 0.112, 0.06, 0, -0.07, col, w], [1.62, 0.112, 0.07, 0, -0.055, col, w], [1.66, 0.1, 0.06, 0, -0.05, col, w]], { seg: 12 });
    for (const s of [-1, 1]) b.strand([[s * 0.104, 1.63, 0.03], [s * 0.115, 1.52, 0.035], [s * 0.1, end + 0.05, 0.045]], [0.028, 0.026, 0.002], col, w, { flat: 0.6 });
  }
  if (style === 'bun') b.loft([[1.68, 0.02, 0.02, 0, -0.1, col, w], [1.7, 0.05, 0.05, 0, -0.1, col, w], [1.745, 0.062, 0.062, 0, -0.1, col, w], [1.79, 0.045, 0.045, 0, -0.1, col, w], [1.805, 0.01, 0.01, 0, -0.1, col, w]], { seg: 10 });
}

const DEFAULTS = { skin: '#ffdcc4', hair: 'short', hairColor: '#17131d', outfit: 'tee', top: '#c33', bottom: '#23202b', shoes: '#15131a', shirt: '#f4f1ee', tie: '#23202b' };

function buildGeometry(look) {
  const L = { ...DEFAULTS, ...look }, b = new Body(), R = rng(L.seed ?? 7);
  const skin = C(L.skin), top = C(L.top), bot = C(L.bottom), shoe = C(L.shoes);
  const longSleeve = L.outfit !== 'tee' && L.outfit !== 'dress';
  const skirt = L.outfit === 'dress' ? 0.5 : L.outfit === 'skirt' ? 0.52 : L.outfit === 'robe' || L.outfit === 'gown' ? 0.06 : 0;
  const f = L.female ? 1 : 0;

  // legs
  for (const s of [1, -1]) {
    const hi = s > 0 ? B.legL : B.legR, lo = s > 0 ? B.shinL : B.shinR, x = s * 0.087;
    const bare = skirt > 0.3 && !L.tights;
    const cHi = bare ? skin : L.tights ? C(L.tights) : bot;
    const t = (v) => [hi, lo, v], q = bare ? 0.86 : 1;
    b.loft([[0.05, 0.052 * q, 0.06 * q, x, -0.005, cHi, t(1)], [0.24, 0.058 * q, 0.064 * q, x, -0.006, cHi, t(1)], [0.4, 0.062 * q, 0.066 * q, x, -0.002, cHi, t(0.92)],
      [0.48, 0.064 * q, 0.068 * q, x, 0.004, cHi, t(0.5)], [0.56, 0.067 * q, 0.07 * q, x, 0.002, cHi, t(0.08)], [0.74, 0.076 * q, 0.082 * q, x, 0, cHi, t(0)], [0.92, 0.076, 0.09, x * 0.9, 0, bare ? top : cHi, t(0)]], { seg: 10 });
    b.loft([[0, 0.043, 0.112, x, 0.045, shoe, [lo]], [0.035, 0.047, 0.115, x, 0.045, shoe, [lo]], [0.075, 0.042, 0.075, x, 0.012, shoe, [lo]], [0.105, 0.036, 0.045, x, -0.006, shoe, [lo]]], { seg: 10 });
  }

  // torso
  const P = L.print;
  const printUV = P && ((x, y, z) => {
    const u = Math.min(0.985, Math.max(0.015, 0.5 + x / 0.34)), v = z > 0.012 ? Math.min(0.985, Math.max(0.015, (y - 1.0) / 0.34)) : 0.985;
    return [u / 2, 0.5 - (1 - v) / 2];
  });
  const hem = L.outfit === 'coat' || L.outfit === 'lab' ? 0.62 : L.outfit === 'suit' ? 0.83 : 0.88;
  const W = (y) => (y < 1.0 ? [B.hips] : y < 1.14 ? [B.hips, B.chest, (y - 1.0) / 0.14] : [B.chest]);
  const ring = (y, rx, rz, cz = 0, c = top) => [y, rx, rz, 0, cz, c, W(y)];
  const torso = [ring(hem, 0.176 + (hem < 0.7 ? 0.03 : 0), 0.122 + (hem < 0.7 ? 0.03 : 0)), ring(0.94, 0.168, 0.114), ring(1.05, 0.138 - f * 0.014, 0.098), ring(1.15, 0.146 - f * 0.012, 0.102 + f * 0.012, f * 0.006),
    ring(1.25, 0.162 - f * 0.012, 0.106 + f * 0.018, f * 0.012), ring(1.34, 0.168 - f * 0.014, 0.1, 0), ring(1.4, 0.142, 0.082, -0.004), ring(1.432, 0.082, 0.062, -0.006), ring(1.436, 0.05, 0.05, -0.004, skin)];
  if (!skirt || L.outfit === 'skirt') b.loft(torso, { seg: 20, uv: printUV });
  else b.loft(torso.slice(1), { seg: 20 });
  b.loft([[1.42, 0.045, 0.046, 0, -0.006, skin, [B.chest]], [1.52, 0.04, 0.042, 0, -0.004, skin, [B.head]]], { seg: 10 });

  if (skirt) {
    const sc = L.outfit === 'skirt' ? bot : top, wide = L.outfit === 'gown' ? 0.42 : L.outfit === 'robe' ? 0.2 : 0.2;
    const leg = (y) => [B.hips, B.hips, 0];
    b.loft([[skirt, wide, wide * 0.9, 0, 0, sc, leg()], [skirt + 0.02, wide, wide * 0.9, 0, 0, sc, leg()], [(skirt + 0.95) / 2, (wide + 0.17) / 2, (wide * 0.9 + 0.13) / 2, 0, 0, sc, leg()], [0.95, 0.158, 0.114, 0, 0, sc, leg()], [1.06, 0.134, 0.1, 0, 0, sc, leg()]], { seg: 18 });
  }

  // arms
  for (const s of [1, -1]) {
    const hi = s > 0 ? B.armL : B.armR, lo = s > 0 ? B.foreL : B.foreR;
    const X = (y) => s * (0.172 + (1.375 - y) * 0.07), t = (v) => [hi, lo, v], q = 1 - f * 0.1;
    const cuff = L.sleeve ?? (longSleeve ? 0.9 : 1.2), puff = longSleeve ? 1.1 : 1;
    const sl = [];
    const at = (y, r, wt) => { const c = y >= cuff ? top : skin; sl.push([y, r * q * (y >= cuff ? puff : 1), r * q * (y >= cuff ? puff : 1), X(y), 0, c, t(wt)]); };
    for (const [y, r, wt] of [[0.875, 0.027, 1], [0.9, 0.028, 1], [1.02, 0.036, 1], [1.08, 0.038, 0.85], [1.125, 0.039, 0.5], [1.17, 0.041, 0.12], [1.197, 0.041, 0], [1.2, longSleeve ? 0.043 : 0.056, 0], [1.3, longSleeve ? 0.05 : 0.058, 0]]) at(y, r, wt);
    sl.push([1.375, 0.056 * q, 0.06 * q, s * 0.158, 0, top, [hi, B.chest, 0.35]], [1.418, 0.03, 0.038, s * 0.138, -0.002, top, [hi, B.chest, 0.6]]);
    b.loft(sl, { seg: 10 });
    const hx = X(0.84), glove = L.gloves ? C(L.gloves) : skin;
    b.loft([[0.765, 0.012, 0.022, hx, 0.012, glove, [lo]], [0.79, 0.017, 0.034, hx, 0.01, glove, [lo]], [0.845, 0.02, 0.038, hx, 0.004, glove, [lo]], [0.885, 0.022, 0.026, hx, 0, glove, [lo]]], { seg: 8 });
    b.strand([[hx, 0.86, 0.02], [hx - s * 0.006, 0.835, 0.052], [hx - s * 0.008, 0.805, 0.06]], [0.013, 0.012, 0.005], glove, [lo]);
    if (L.watch && s > 0) b.loft([[0.888, 0.034, 0.034, hx, 0, C('#17131d'), [lo]], [0.912, 0.034, 0.034, hx, 0, C('#17131d'), [lo]]], { seg: 10 });
  }

  // suit front, robe collar, tie: strips that hug the chest profile
  const prof = torso.map((r) => [r[0], r[1], r[2] + r[4]]);
  const onChest = (x, y, lift) => {
    let k = 1; while (k < prof.length - 1 && prof[k][0] < y) k++;
    const [y0, a0, z0] = prof[k - 1], [y1, a1, z1] = prof[k], t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    const rx = a0 + (a1 - a0) * t, rz = z0 + (z1 - z0) * t;
    return [x, y, rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + lift];
  };
  const strip = (levels, col, lift) => {
    for (let k = 0; k < levels.length - 1; k++) {
      const [y0, h0] = levels[k], [y1, h1] = levels[k + 1];
      for (const s of [-1, 1]) {
        const q = [onChest(0, y0, lift), onChest(s * h0, y0, lift), onChest(s * h1, y1, lift), onChest(0, y1, lift)];
        b.quad(s > 0 ? q.reverse() : q, col, [B.chest]);
      }
    }
  };
  if (L.outfit === 'suit' || L.outfit === 'coat' || L.outfit === 'lab') {
    strip([[1.43, 0.05], [1.4, 0.052], [1.37, 0.047], [1.34, 0.041], [1.3, 0.033], [1.25, 0.022], [1.2, 0.01], [1.17, 0]], C(L.shirt), 0.005);
    if (!f || L.tieOn) strip([[1.425, 0.013], [1.4, 0.011], [1.37, 0.013], [1.34, 0.015], [1.3, 0.016], [1.25, 0.017], [1.2, 0.01], [1.17, 0]], C(L.tie), 0.009);
  }
  if (L.outfit === 'kimono' || L.outfit === 'robe') {
    const w = [B.chest], cc = C(L.shirt);
    b.strand([[-0.07, 1.43, 0.045], [-0.02, 1.32, 0.106], [0.06, 1.18, 0.108]], [0.016, 0.016, 0.012], cc, w, { flat: 0.4 });
    b.strand([[0.07, 1.43, 0.045], [0.03, 1.33, 0.104], [0.0, 1.27, 0.11]], [0.016, 0.016, 0.012], cc, w, { flat: 0.4 });
  }
  if (L.belt) b.loft([[0.99, 0.158, 0.116, 0, 0, C(L.belt), [B.hips]], [1.12, 0.152, 0.116, 0, 0.004, C(L.belt), [B.hips, B.chest, 0.4]]], { seg: 18 });
  if (L.apron) b.quad([[-0.12, 0.6, 0.135], [0.12, 0.6, 0.135], [0.1, 1.28, 0.128], [-0.1, 1.28, 0.128]], C(L.apron), [B.hips]);

  // head
  const h = [B.head], hs = (y, rx, rz, cz) => {
    let c = skin;
    if (L.mask === 'balaclava' && !(y > 1.571 && y < 1.638)) c = C('#17151c');
    if (L.mask === 'surgical' && y < 1.558) c = C(L.maskColor || '#bfe9ee');
    return [y, rx, rz, 0, cz, c, h];
  };
  const fs = b.p.length / 3;
  const cell = L.face ?? (f ? 'calmF' : 'calmM');
  b.loft([hs(1.474, 0.022, 0.02, 0.052), hs(1.486, 0.045, 0.045, 0.036), hs(1.512, 0.069, 0.078, 0.014), hs(1.545, 0.086, 0.099, 0.004), hs(1.556, 0.09, 0.103, 0.002), hs(1.56, 0.092, 0.105, 0.001), hs(1.57, 0.095, 0.108, 0), hs(1.574, 0.096, 0.109, 0),
    hs(1.6, 0.1, 0.113, -0.002), hs(1.635, 0.103, 0.115, -0.004), hs(1.64, 0.103, 0.115, -0.004), hs(1.68, 0.096, 0.108, -0.004), hs(1.715, 0.073, 0.082, -0.004), hs(1.738, 0.035, 0.04, -0.004)], { seg: 20, uv: faceUV(cell) });
  b.faceRange = [fs, b.p.length / 3];
  for (const s of [-1, 1]) b.loft([[1.565, 0.006, 0.012, s * 0.1, -0.006, L.mask === 'balaclava' ? C('#17151c') : skin, h], [1.59, 0.013, 0.021, s * 0.104, -0.01, L.mask === 'balaclava' ? C('#17151c') : skin, h], [1.615, 0.008, 0.016, s * 0.106, -0.012, L.mask === 'balaclava' ? C('#17151c') : skin, h]], { seg: 7 });
  if (L.mask !== 'balaclava') hair(b, L, R);
  else b.loft([[1.655, 0.112, 0.124, 0, -0.004, C('#17151c'), h], [1.69, 0.106, 0.116, 0, -0.004, C('#17151c'), h], [1.73, 0.08, 0.086, 0, -0.004, C('#17151c'), h], [1.758, 0.03, 0.03, 0, -0.004, C('#17151c'), h]], { seg: 16 });

  if (L.hat) {
    const c = C(L.hatColor || '#17151c');
    if (L.hat === 'bowler') b.loft([[1.69, 0.175, 0.185, 0, 0, c, h], [1.698, 0.175, 0.185, 0, 0, c, h], [1.7, 0.122, 0.134, 0, 0, c, h], [1.78, 0.115, 0.125, 0, 0, c, h], [1.82, 0.08, 0.09, 0, 0, c, h], [1.835, 0.02, 0.02, 0, 0, c, h]], { seg: 18 });
    if (L.hat === 'helmet') b.loft([[1.635, 0.142, 0.158, 0, 0.004, c, h], [1.65, 0.146, 0.162, 0, 0.004, c, h], [1.7, 0.134, 0.148, 0, -0.004, c, h], [1.76, 0.108, 0.118, 0, -0.008, c, h], [1.795, 0.06, 0.066, 0, -0.008, c, h], [1.805, 0.01, 0.01, 0, -0.008, c, h]], { seg: 16 });
    if (L.hat === 'cap') b.loft([[1.672, 0.122, 0.165, 0, 0.045, C('#15161c'), h], [1.684, 0.122, 0.165, 0, 0.045, C('#15161c'), h], [1.69, 0.121, 0.132, 0, -0.004, c, h], [1.73, 0.122, 0.134, 0, -0.004, c, h], [1.775, 0.158, 0.168, 0, 0.0, c, h], [1.795, 0.15, 0.16, 0, 0.0, c, h], [1.805, 0.02, 0.02, 0, 0, c, h]], { seg: 18 });
    if (L.hat === 'scrub') b.loft([[1.655, 0.117, 0.13, 0, -0.006, c, h], [1.7, 0.122, 0.134, 0, -0.008, c, h], [1.755, 0.1, 0.11, 0, -0.014, c, h], [1.785, 0.03, 0.04, 0, -0.014, c, h]], { seg: 16 });
    if (L.hat === 'cone') b.loft([[1.665, 0.27, 0.27, 0, 0, c, h], [1.675, 0.26, 0.26, 0, 0, c, h], [1.83, 0.01, 0.01, 0, 0, c, h]], { seg: 18 });
    if (L.hat === 'band') b.loft([[1.66, 0.121, 0.133, 0, -0.004, c, h], [1.69, 0.119, 0.131, 0, -0.004, c, h]], { seg: 18 });
    if (L.hat === 'veil') b.loft([[0.7, 0.24, 0.02, 0, -0.26, C('#ffffff'), [B.chest]], [1.2, 0.19, 0.02, 0, -0.17, C('#ffffff'), [B.chest]], [1.6, 0.13, 0.03, 0, -0.13, C('#ffffff'), h], [1.76, 0.07, 0.04, 0, -0.05, C('#ffffff'), h]], { seg: 14 });
  }
  if (L.glasses) for (const s of [-1, 1]) {
    const k = C('#15131a');
    for (let a = 0; a < 8; a++) { const p = (q) => [s * 0.043 + Math.cos(q) * 0.03, 1.594 + Math.sin(q) * 0.024, 0.122 - Math.abs(Math.cos(q) * s > 0 ? Math.cos(q) : 0) * 0.02]; b.strand([p((a / 8) * 6.283), p(((a + 1) / 8) * 6.283)], [0.004, 0.004], k, h, { seg: 4 }); }
  }

  // The backpack. You cannot miss the backpack.
  if (L.backpack) {
    const r = C('#e3101f'), d = C('#b00a18'), w = [B.chest], wh = C('#ffffff');
    const bx = (y0, y1, hx, z0, z1, c, k = 0.03) => { const cz = (z0 + z1) / 2, hz = (z1 - z0) / 2; b.loft([[y0, hx - k, hz - k * 0.6, 0, cz, c, w], [y0 + k, hx, hz, 0, cz, c, w], [y1 - k, hx, hz, 0, cz, c, w], [y1, hx - k, hz - k * 0.6, 0, cz, c, w]], { seg: 20, box: 0.38 }); };
    bx(0.93, 1.5, 0.178, -0.31, -0.095, r, 0.04);
    bx(0.955, 1.165, 0.145, -0.375, -0.29, r, 0.022);
    for (const [y, hw, z] of [[1.41, 0.13, -0.3125], [1.36, 0.13, -0.3125], [1.235, 0.13, -0.3125]]) b.quad([[hw, y, z], [-hw, y, z], [-hw, y + 0.011, z], [hw, y + 0.011, z]], wh, w);
    b.quad([[0.05, 1.02, -0.3775], [-0.05, 1.02, -0.3775], [-0.05, 1.092, -0.3775], [0.05, 1.092, -0.3775]], wh, w, [[0.78, 0.045], [0.97, 0.045], [0.97, 0.205], [0.78, 0.205]]);
    for (const s of [-1, 1]) b.strand([[s * 0.1, 1.41, -0.1], [s * 0.106, 1.442, 0.0], [s * 0.112, 1.36, 0.1], [s * 0.125, 1.2, 0.108], [s * 0.15, 1.06, 0.03], [s * 0.15, 1.02, -0.1]], [0.018, 0.018, 0.018, 0.016, 0.014, 0.014], d, w, { flat: 0.45 });
    b.strand([[-0.04, 1.49, -0.2], [0, 1.53, -0.2], [0.04, 1.49, -0.2]], [0.01, 0.01, 0.01], d, w);
  }
  return [b.build(), b.faceRange];
}

// ---------------------------------------------------------------- poses
// bone: [x, y, z] euler targets. `hip` lowers the pelvis.
const POSES = {
  idle: { armL: [0.02, 0, 0.1], armR: [0.02, 0, -0.1], foreL: [-0.18, 0, 0], foreR: [-0.18, 0, 0] },
  talk: { armL: [-0.62, -0.1, 0.32], foreL: [-1.15, 0, 0.1], armR: [0.05, 0, -0.12], foreR: [-0.25, 0, 0], head: [-0.05, 0, 0] },
  shout: { armR: [-2.1, 0, -0.75], foreR: [-0.35, 0, 0], armL: [-2.1, 0, 0.75], foreL: [-0.35, 0, 0], head: [-0.3, 0, 0], chest: [-0.12, 0, 0] },
  kneel: { hip: -0.41, chest: [0.28, 0, 0], legL: [-1.5, 0, 0.12], shinL: [1.55, 0, 0], legR: [-0.1, 0, -0.1], shinR: [1.7, 0, 0], armL: [-0.25, 0, 2.15], foreL: [0, 0, 1.75], armR: [-0.25, 0, -2.15], foreR: [0, 0, -1.75] },
  handsup: { armL: [0, 0, 2.55], foreL: [0, 0, 0.35], armR: [0, 0, -2.55], foreR: [0, 0, -0.35], head: [-0.1, 0, 0] },
  umbrella: { armR: [-0.35, 0, -0.06], foreR: [-1.9, 0, 0], armL: [0.02, 0, 0.1], foreL: [-0.18, 0, 0], head: [0.22, 0, 0] },
  mourn: { armL: [-0.32, 0, -0.1], foreL: [-0.62, 0, -0.62], armR: [-0.32, 0, 0.1], foreR: [-0.62, 0, 0.62], head: [0.34, 0, 0] },
  weep: { armL: [-0.95, 0, -0.1], foreL: [-2.05, 0, -0.25], armR: [-0.95, 0, 0.1], foreR: [-2.05, 0, 0.25], head: [0.38, 0, 0], chest: [0.15, 0, 0] },
  sit: { hip: -0.42, legL: [-1.5, 0, 0.06], shinL: [1.48, 0, 0], legR: [-1.5, 0, -0.06], shinR: [1.48, 0, 0], armL: [-0.45, 0, 0.05], foreL: [-0.6, 0, -0.2], armR: [-0.45, 0, -0.05], foreR: [-0.6, 0, 0.2] },
  doze: { hip: -0.42, legL: [-1.4, 0, 0.12], shinL: [1.2, 0, 0], legR: [-1.4, 0, -0.12], shinR: [1.2, 0, 0], armL: [-0.1, 0, 0.12], armR: [-0.1, 0, -0.12], head: [0.5, 0, 0.35], chest: [0.12, 0, 0] },
  point: { armR: [-1.5, 0, 0], foreR: [-0.08, 0, 0], armL: [0.05, 0, 0.14], foreL: [-0.3, 0, 0] },
  operate: { armR: [-0.72, 0, 0.08], foreR: [-0.85, 0, 0.15], armL: [-0.72, 0, -0.08], foreL: [-0.85, 0, -0.15], head: [0.38, 0, 0], chest: [0.14, 0, 0] },
  film: { armR: [-1.0, 0, 0.05], foreR: [-0.95, 0, 0], armL: [-1.0, 0, -0.05], foreL: [-0.95, 0, 0] },
  read: { armR: [-0.55, 0, 0.1], foreR: [-1.35, 0, 0.25], armL: [-0.55, 0, -0.1], foreL: [-1.35, 0, -0.25], head: [0.25, 0, 0] },
  amazed: { armR: [-0.7, 0, -0.1], foreR: [-2.1, 0, 0.15], armL: [-0.7, 0, 0.1], foreL: [-2.1, 0, -0.15], head: [-0.12, 0, 0], chest: [-0.06, 0, 0] },
  cheer: { armR: [-0.3, 0, -2.6], foreR: [0, 0, 0.2], armL: [-0.3, 0, 2.6], foreL: [0, 0, -0.2], head: [-0.12, 0, 0] },
  shrug: { armR: [-0.35, 0, -0.35], foreR: [-1.35, 0, -0.9], armL: [-0.35, 0, 0.35], foreL: [-1.35, 0, 0.9], head: [0.05, 0, 0.16] },
  situp: { chest: [1.3, 0, 0], armR: [-0.3, 0, -2.6], armL: [-0.3, 0, 2.6], head: [0.1, 0, 0] },
  guard: { armR: [-0.45, 0, 0.12], foreR: [-1.5, 0, 0.5], armL: [-0.6, 0, -0.08], foreL: [-1.25, 0, -0.55] },
  aim: { armR: [-0.95, 0, 0.12], foreR: [-0.95, 0, 0.35], armL: [-1.3, 0, -0.32], foreL: [-0.3, 0, -0.05], head: [0.05, 0, -0.1] },
  card: { armL: [-0.25, 0, 2.55], foreL: [0, 0, 0.35], armR: [0.1, 0, -0.72], foreR: [-0.35, 0, 1.5], head: [-0.06, 0, -0.1] },
  lie: { armL: [0, 0, 0.12], armR: [0, 0, -0.12] },
  dig: { armR: [-0.9, 0, 0.15], foreR: [-0.5, 0, 0.2], armL: [-0.7, 0, -0.1], foreL: [-1.0, 0, -0.3], chest: [0.3, 0, 0], head: [0.2, 0, 0] },
};
const SEATED = new Set(['kneel', 'sit', 'doze', 'situp', 'lie']);

let nextId = 0;

export class Character {
  constructor(look = {}) {
    const [geo, faceRange] = buildGeometry(look);
    this.look = look; this.geo = geo; this.faceRange = faceRange;
    this.id = nextId++;
    this.group = new THREE.Group();
    this.bones = {};
    const list = NAMES.map((n) => {
      const b = new THREE.Bone(), [p, x, y, z] = REST[n];
      const q = p ? REST[p] : [0, 0, 0, 0];
      b.position.set(x - q[1], y - q[2], z - q[3]);
      this.bones[n] = b; if (p) this.bones[p].add(b);
      return b;
    });
    this.group.add(this.bones.root);
    this.bones.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(list);
    const sphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35);
    this.mesh = new THREE.SkinnedMesh(geo, material());
    this.ink = new THREE.SkinnedMesh(geo, inkMat);
    for (const m of [this.mesh, this.ink]) { m.bind(skeleton, new THREE.Matrix4()); m.boundingSphere = sphere; this.group.add(m); }
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.skeleton = skeleton;
    if (look.scale) this.group.scale.setScalar(look.scale);
    this.cur = new Float32Array(NAMES.length * 3); this.hip = 0;
    this.pose = 'idle'; this.speed = 0; this.phase = this.id * 1.7; this.yaw = 0; this.t = this.id * 0.9; this.gesture = 0;
    this.defaultFace = look.face ?? (look.female ? 'calmF' : 'calmM');
    this.snap = true;
  }
  setFace(name) {
    const cell = FACE[name] ? name : name + (this.look.female ? 'F' : 'M');
    if (cell === this.face) return; this.face = cell;
    const f = faceUV(cell), p = this.geo.attributes.position, u = this.geo.attributes.uv, [a, b] = this.faceRange;
    // Ring centres drift by <1 cm, so a constant split plane is close enough here.
    for (let i = a; i < b; i++) { const q = f(p.getX(i), p.getY(i), p.getZ(i), 0.004); u.setXY(i, q[0], q[1]); }
    u.needsUpdate = true;
  }
  update(dt) {
    this.t += dt;
    const P = POSES[this.pose] || POSES.idle, walk = Math.min(1, this.speed / 1.2), run = Math.min(1, this.speed / 4.5);
    this.phase += dt * (3.6 + this.speed * 2.15) * (walk > 0.05 ? 1 : 0);
    const Q = (this.crouch = (this.crouch || 0) + ((this.sneaking ? 1 : 0) - (this.crouch || 0)) * (1 - Math.exp(-10 * dt)));
    const S = Math.sin(this.phase), K = Math.cos(this.phase), amp = walk * (0.42 + run * 0.4);
    const k = this.snap ? 1 : 1 - Math.exp(-13 * dt); this.snap = false;
    const seated = SEATED.has(this.pose);
    for (let i = 1; i < NAMES.length; i++) {
      const n = NAMES[i], q = P[n]; let x = q?.[0] ?? 0, y = q?.[1] ?? 0, z = q?.[2] ?? 0;
      if (!seated && walk > 0.02) {
        if (n === 'legL') x = S * amp; else if (n === 'legR') x = -S * amp;
        else if (n === 'shinL') x = 0.08 + Math.max(0, -K) * amp * 1.7; else if (n === 'shinR') x = 0.08 + Math.max(0, K) * amp * 1.7;
        else if (this.pose === 'idle' && n === 'armL') x = -S * amp * 0.85; else if (this.pose === 'idle' && n === 'armR') x = S * amp * 0.85;
        else if (this.pose === 'idle' && (n === 'foreL' || n === 'foreR')) x = -0.25 - run * 0.9;
        else if (n === 'chest') { x += run * 0.16; y += S * 0.08 * walk; }
      }
      if (Q > 0.01 && !seated) {
        if (n === 'legL' || n === 'legR') x = x * (1 - Q * 0.35) - 1.12 * Q; else if (n === 'shinL' || n === 'shinR') x = x * (1 - Q * 0.4) + 1.76 * Q; else if (n === 'chest') x += 0.5 * Q; else if (n === 'head') x -= 0.42 * Q;
      }
      if (n === 'chest') x += Math.sin(this.t * 1.7) * 0.015;
      if (this.pose === 'talk' && n === 'foreL') { x += Math.sin(this.t * 9) * 0.22; z += Math.sin(this.t * 6.3) * 0.2; }
      if (this.pose === 'cheer' && (n === 'armL' || n === 'armR')) x += Math.sin(this.t * 11) * 0.2;
      if (this.pose === 'operate' && n === 'foreR') x += Math.sin(this.t * 4) * 0.12;
      if (this.pose === 'dig' && n === 'chest') x += Math.sin(this.t * 2.4) * 0.2;
      if (this.pose === 'weep' && n === 'chest') x += Math.sin(this.t * 8) * 0.03;
      if (this.pose === 'kneel' && n === 'chest') x += Math.sin(this.t * 15) * 0.012;
      if (n === 'head' && this.headYaw) y += this.headYaw;
      const j = i * 3;
      this.cur[j] += (x - this.cur[j]) * k; this.cur[j + 1] += (y - this.cur[j + 1]) * k; this.cur[j + 2] += (z - this.cur[j + 2]) * k;
      this.bones[n].rotation.set(this.cur[j], this.cur[j + 1], this.cur[j + 2]);
    }
    this.hip += ((P.hip || 0) - this.hip) * k;
    this.hop = Math.max(0, (this.hop || 0) - dt * 2.6);
    this.bones.hips.position.y = 0.92 + this.hip - (seated ? 0 : Q * 0.34) - Math.abs(S) * 0.035 * walk;
    this.bones.root.position.y = Math.sin(this.hop * Math.PI) * 0.16 + (this.lift || 0);
    this.group.rotation.y = this.yaw;
  }
  turn(target, rate, dt) { this.yaw += wrap(target - this.yaw) * (1 - Math.exp(-rate * dt)); }
  dispose() { this.geo.dispose(); this.skeleton.dispose(); }
}

export const PLAYER_LOOK = { hair: 'spiky', hairColor: '#17131f', top: '#fdf3e6', bottom: '#24212e', print: true, backpack: true, watch: true, seed: 11 };
export const TWIN_LOOK = { ...PLAYER_LOOK, hairColor: '#c98a3c', seed: 4, glasses: true };
