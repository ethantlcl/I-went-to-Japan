import * as THREE from '../vendor/three.js';
import { texture, matrix, rng } from './geo.js';
import { TWIN_LOOK } from './character.js';

const PI = Math.PI;
const SKINS = ['#ffe0ca', '#ffd6b8', '#f2bf98', '#d79a6c', '#a86a43', '#7a4a30'];
const HAIRS = ['#17131d', '#2b1d1a', '#5a3320', '#8a4a24', '#c98a3c', '#7a2030', '#d8d4dc', '#3a3540'];
const pick = (R, a) => a[Math.floor(R() * a.length)];

// A random stranger who has not yet heard about your trip.
function person(R, o = {}) {
  const female = o.female ?? R() < 0.5;
  return { female, skin: pick(R, SKINS), hairColor: pick(R, HAIRS), hair: female ? pick(R, ['long', 'bob', 'bun', 'long']) : pick(R, ['short', 'short', 'spiky', 'buzz']), seed: Math.floor(R() * 1e6), glasses: R() < 0.14, scale: 0.95 + R() * 0.1, ...o };
}
const mottled = (base, spots, n, rep, size = 512) => texture(size, size, (g) => {
  const R = rng(5); g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < n; i++) { g.fillStyle = pick(R, spots); g.globalAlpha = 0.25 + R() * 0.4; g.beginPath(); g.ellipse(R() * size, R() * size, 6 + R() * 42, 4 + R() * 18, R() * 3, 0, 7); g.fill(); }
}, rep);

function deadTree(w, x, z, h, R, color = '#2b1d1c') {
  const grow = (p, d, len, r, n) => {
    const e = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
    w.beam(p, e, r, color, { seg: 5, top: 0.68, ink: n > 1 });
    if (n) for (let i = 0; i < (n > 3 ? 3 : 2 + (R() < 0.4)); i++) {
      const q = [d[0] + (R() - 0.5) * 1.5, d[1] * 0.75 + R() * 0.35, d[2] + (R() - 0.5) * 1.5], l = Math.hypot(...q);
      grow(e, q.map((v) => v / l), len * (0.62 + R() * 0.2), r * 0.62, n - 1);
    }
  };
  grow([x, 0, z], [0.06, 1, 0.02], h * 0.34, h * 0.04, 4); w.round(x, z, 0.35);
}
function chair(w, x, z, ry, color) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  const [bx, bz] = at(0, -0.24);
  w.box(x, 0.42, z, 0.5, 0.06, 0.5, color, { ry }); w.box(bx, 0.48, bz, 0.5, 0.52, 0.05, color, { ry });
  for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { const [px, pz] = at(a, b); w.cyl(px, 0, pz, 0.02, 0.42, '#3a3844', { seg: 6 }); }
}
function flowers(w, x, y, z, rx, rz, n, cols, R, r = 0.06) {
  for (let i = 0; i < n; i++) { const a = R() * 6.28, d = Math.sqrt(R()); w.ball(x + Math.cos(a) * d * rx, y + R() * 0.09, z + Math.sin(a) * d * rz, r * (0.7 + R() * 0.6), pick(R, cols), { seg: 0 }); }
}

// Set `off: true` on a scene to hide it from the game without deleting it.
const SCENES = [
  // ------------------------------------------------------------------ 1
  {
    id: 'surgery', name: 'Open-heart surgery', kanji: '医', par: 4, who: 'people', mood: 'monitor', title: { x: -0.1, z: -1.75 },
    brief: 'He’s losing a lot of blood. He’s also missing a great anecdote.',
    done: 'The patient pulled through. He wants to see your photos.',
    lines: ['Clamps down, everyone.', 'He can wait.', 'Nurse, my passport.', 'Heart rate rising. Mine.', 'Wait, really?', 'Paging everyone. Everyone!', 'I feel better already.', 'Insurance should cover this.'],
    env: { sun: '#f4fffb', sunI: 2.1, dir: [3, 11, 5], sky: '#9fd0dc', ground: '#5a8a96', hemi: 1.45, fog: ['#a9d3d6', 26, 80], clear: '#a9d3d6' },
    build(w) {
      const R = w.rand; w.bounds = { x0: -6.6, x1: 6.6, z0: -7.6, z1: 7.6 }; w.spawn = { x: 0.4, z: 4.7, yaw: PI };
      const tile = (a, b, rep) => texture(256, 256, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.strokeStyle = b; g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.strokeRect(i * 128, 0, 128, 128); g.strokeRect(i * 128, 128, 128, 128); } }, rep);
      w.floor(tile('#d6ecea', '#b4d6d6', [7, 8]), 14.4, 16.4); w.box(0, 0, 5, 1.4, 0.012, 5.6, '#2fa39c', { ink: false });
      for (const [x, z, l, ry] of [[0, -8.1, 14.4, 0], [-7.1, 0, 16.4, PI / 2], [7.1, 0, 16.4, -PI / 2], [0, 8.1, 14.4, PI]]) w.wall(x, z, l, 5, ry, tile('#c7e6e4', '#a6d0d0', [9, 4]));
      // wall between waiting room and theatre, with a wide-open door
      const part = (x, l) => { w.box(x, 0, 1.6, l, 1.05, 0.2, '#7cc0bf'); w.box(x, 1.05, 1.6, l, 0.07, 0.26, '#f3fbfa'); w.box(x, 2.7, 1.6, l, 0.5, 0.2, '#7cc0bf'); w.block(x, 1.6, l, 0.3); };
      part(-4.1, 5.8); part(4.7, 4.6); for (const x of [-7, -4.6, -1.2, 2.4, 4.7, 7]) w.box(x, 0, 1.6, 0.14, 3.2, 0.24, '#f3fbfa'); w.box(0.6, 2.7, 1.6, 3.6, 0.5, 0.2, '#7cc0bf');
      w.sign('SURGERY IN PROGRESS', 0.6, 2.95, 1.72, 2.9, 0.4, 0, { bg: '#c8102e' });
      // operating table
      const tx = -0.6, tz = -3.6; w.cyl(tx, 0, tz, 0.4, 0.14, '#8fa0aa'); w.cyl(tx, 0.14, tz, 0.14, 0.6, '#b9c6cc'); w.box(tx, 0.74, tz, 0.86, 0.1, 2.3, '#4fa9a6'); w.block(tx, tz, 1, 2.4);
      w.npc(tx, tz + 0.88, 0, { hair: 'bald', outfit: 'tee', top: '#cfe9ee', bottom: '#cfe9ee', shoes: '#ffd6b8' }, { y: 0.97, lying: true, pose: 'lie', face: 'sleep', asleep: true, solid: false, toldPose: 'situp', lines: ['KYOTO OR TOKYO?!'], cx: tx, cz: tz - 0.1, py: 1.5, patient: true });
      w.box(tx, 0.98, tz + 0.42, 0.8, 0.13, 1.1, '#3aa0a0');
      w.beam([tx, 5, tz], [tx, 3.2, tz], 0.05, '#e8f2f2'); w.cyl(tx, 3.05, tz, 0.72, 0.18, '#f3fbfa', { top: 0.7, seg: 24 }); w.cyl(tx, 3.02, tz, 0.6, 0.03, '#fffbe0', { glow: true, seg: 24 });
      // monitor with a live trace
      w.cyl(1.45, 0, -4.9, 0.25, 0.08, '#8fa0aa'); w.beam([1.45, 0, -4.9], [1.45, 1.3, -4.9], 0.03, '#b9c6cc'); w.box(1.45, 1.25, -4.95, 1.0, 0.72, 0.14, '#22323a'); w.round(1.45, -4.9, 0.4);
      const mon = document.createElement('canvas'); mon.width = 256; mon.height = 180; const g = mon.getContext('2d'); g.fillStyle = '#08171a'; g.fillRect(0, 0, 256, 180);
      const mt = new THREE.CanvasTexture(mon); mt.colorSpace = THREE.SRGBColorSpace; w.panel(mt, 1.45, 1.61, -4.87, 0.9, 0.63); let mx = 0, py = 110, acc = 0;
      w.tick((dt) => {
        acc += dt; if (acc < 0.033) return; const awake = w.npcs.find((n) => n.patient).told, st = awake ? 9 : 4; acc = 0;
        const b = (mx * (awake ? 3 : 1)) % 128, y = 110 - (b > 40 && b < 48 ? 70 : b >= 48 && b < 56 ? -28 : 0);
        g.fillStyle = '#08171a'; g.fillRect(mx, 40, st + 14, 140); g.strokeStyle = '#5dffb0'; g.lineWidth = 4; g.beginPath(); g.moveTo(mx, py); g.lineTo(mx + st, y); g.stroke(); py = y; mx = (mx + st) % 256;
        g.fillStyle = '#08171a'; g.fillRect(0, 0, 256, 38); g.fillStyle = awake ? '#ffe14a' : '#5dffb0'; g.font = "italic 900 34px 'Barlow Condensed'"; g.fillText(awake ? '♥ 212' : '♥ 61', 10, 32); mt.needsUpdate = true;
      });
      w.box(1.7, 0.85, -2.7, 0.95, 0.05, 0.55, '#dfe9ec'); w.beam([1.7, 0, -2.7], [1.7, 0.85, -2.7], 0.03, '#b9c6cc'); for (let i = 0; i < 6; i++) w.beam([1.36 + i * 0.13, 0.92, -2.85], [1.36 + i * 0.13, 0.92, -2.55], 0.014, '#8fa0aa', { ink: false }); w.round(1.7, -2.7, 0.5);
      const scrubs = (o) => person(R, { outfit: 'hoodie', top: '#2f9a94', bottom: '#2f9a94', hat: 'scrub', hatColor: '#2f9a94', mask: 'surgical', gloves: '#e8f6f8', shoes: '#e8f6f8', ...o });
      w.npc(tx - 0.78, tz + 0.1, PI / 2, scrubs({ female: false }), { pose: 'operate', lines: ['Somebody else hold this heart.'] }); w.npc(tx + 0.78, tz - 0.05, -PI / 2, scrubs({ female: true }), { pose: 'operate' }); w.npc(tx + 0.8, tz + 0.95, -PI / 2 - 0.2, scrubs({}), { pose: 'mourn' }); w.npc(tx, tz - 1.75, 0, scrubs({ top: '#3f7fc0', bottom: '#3f7fc0', hatColor: '#3f7fc0' }), { pose: 'operate', lines: ['Who’s doing the gas? Not me!'] });
      w.npc(4.6, 0, 0, scrubs({ female: true }), { path: [[4.8, -6.2], [4.8, 0.2], [1.5, 0.2], [1.5, 4], [1.5, 0.2], [4.8, 0.2]], speed: 1.7 });
      // student gallery
      w.box(-6.1, 0, -4.2, 1.7, 0.7, 5.6, '#7cc0bf'); w.block(-6.1, -4.2, 1.8, 5.7); w.beam([-5.3, 1.6, -7], [-5.3, 1.6, -1.4], 0.03, '#f3fbfa'); for (let i = 0; i < 5; i++) w.beam([-5.3, 0.7, -7 + i * 1.4], [-5.3, 1.6, -7 + i * 1.4], 0.025, '#f3fbfa');
      for (let i = 0; i < 4; i++) w.npc(-6, -6.2 + i * 1.3, PI / 2, person(R, { outfit: 'lab', top: '#fbfdff', bottom: '#33476a', tie: '#2f9a94' }), { y: 0.7, pose: i % 2 ? 'read' : 'idle', solid: false, lines: ['Will this be on the exam?', 'Writing that down.'] });
      // waiting room
      for (let i = 0; i < 5; i++) { const z = 2.9 + i * 0.95; chair(w, -5.9, z, PI / 2, '#ef8f5a'); w.block(-5.9, z, 0.6, 0.7); if (i === 2) continue; const zz = i === 4; w.npc(-5.8, z, PI / 2, person(R, { outfit: pick(R, ['tee', 'hoodie', 'dress']), female: i % 2 === 0, top: ['#e8a13a', '#5a7ac0', '', '#c85a7a', '#6a8a5a'][i], bottom: '#33476a' }), { pose: zz ? 'doze' : 'sit', toldPose: 'sit', face: zz ? 'sleep' : 'sad', asleep: zz, solid: false, lines: zz ? ['Did they call my name?'] : undefined }); }
      w.box(5, 0, 4.4, 1, 1.05, 3, '#f3fbfa'); w.box(5, 1.05, 4.4, 1.15, 0.07, 3.15, '#ef8f5a'); w.block(5, 4.4, 1.1, 3.1); w.box(5.1, 1.12, 4.9, 0.06, 0.42, 0.6, '#22323a'); w.npc(6.05, 4.3, -PI / 2, person(R, { female: true, outfit: 'suit', top: '#ef8f5a', hair: 'bob' }), { lines: ['Take a seat. Take ALL the seats.'] });
      w.box(6.3, 0, 7, 0.4, 0.5, 0.4, '#f3fbfa'); for (let i = 0; i < 9; i++) { const a = i * 0.7; w.beam([6.3, 0.5, 7], [6.3 + Math.sin(a) * 0.45, 1.1 + (i % 3) * 0.16, 7 + Math.cos(a) * 0.4], 0.035, '#3f9a5a', { top: 0.2 }); }
    },
  },
  // ------------------------------------------------------------------ 2
  {
    off: true, id: 'funeral', name: 'The funeral', kanji: '葬', par: 4, who: 'mourners', mood: 'rain',
    brief: 'Gerald has died. More importantly, nobody here knows about your trip.',
    done: 'A beautiful service. Everyone left talking about you.',
    lines: ['Finally, some good news.', 'Gerald who?', 'Gerald would have hated this. Go on.', 'This really puts things in perspective.', 'Wait, really?', 'How was the ramen?', 'I needed to hear that.', 'Best funeral ever.', 'My condolences. And congratulations!'],
    env: { sun: '#ffe0bd', sunI: 2.1, dir: [-5, 9, 6], sky: '#b7a2cc', ground: '#4c3b36', hemi: 1.35, fog: ['#a98570', 12, 62] },
    build(w) {
      const R = w.rand; w.bounds = { x0: -12.5, x1: 12.5, z0: -12, z1: 8.5 }; w.spawn = { x: 0.6, z: 4.6, yaw: PI };
      w.sky([[0, '#4e403f'], [0.3, '#8a6c60'], [0.52, '#c79d84'], [1, '#a98570']]);
      w.floor(mottled('#4b4a22', ['#5d5a28', '#3b3a1c', '#6b4a24', '#33401e'], 420, [9, 9]), 130, 130);
      for (let i = 0; i < 130; i++) { const a = R() * 6.28, d = 19 + R() * 34, h = 6 + R() * 9; w.cyl(Math.cos(a) * d, -0.2, Math.sin(a) * d, h * 0.16, h, pick(R, ['#4a3630', '#533c34', '#40302c']), { seg: 6, top: 0, ink: false }); }
      deadTree(w, -6.6, -5.4, 8.5, R); deadTree(w, 7.4, -4.4, 9.5, R); deadTree(w, -11.5, 3, 7, R);
      // grave, carpet, rails, coffin
      w.box(0, 0, -2.5, 4.4, 0.03, 2.7, '#1f7a3a', { ink: false });
      for (const [a, b] of [[[-1.6, 0.55, -1.75], [1.6, 0.55, -1.75]], [[-1.6, 0.55, -3.45], [1.6, 0.55, -3.45]], [[-1.6, 0.55, -1.75], [-1.6, 0.55, -3.45]], [[1.6, 0.55, -1.75], [1.6, 0.55, -3.45]]]) w.beam(a, b, 0.045, '#f3efe8');
      for (const x of [-1.6, 1.6]) for (const z of [-1.75, -3.45]) w.beam([x, 0, z], [x, 0.57, z], 0.045, '#f3efe8');
      w.box(0, 0.35, -2.6, 2.2, 0.5, 0.78, '#8a3414'); w.box(0, 0.31, -2.6, 2.32, 0.07, 0.9, '#6a2409');
      for (const x of [-0.6, 0.6]) { w.beam([x - 0.19, 0.6, -2.18], [x + 0.19, 0.6, -2.18], 0.025, '#e0a930'); for (const s of [-0.19, 0.19]) w.beam([x + s, 0.6, -2.18], [x + s, 0.66, -2.22], 0.02, '#e0a930'); }
      const lid = w.prop((p) => { p.box(0, 0, 0.44, 2.3, 0.09, 0.88, '#9a3d18'); p.box(0, 0.08, 0.44, 2.0, 0.07, 0.6, '#8a3414'); flowers(p, 0, 0.19, 0.44, 0.85, 0.26, 70, ['#fff', '#fff', '#2f7a3c', '#2f7a3c', '#d61f3a'], R); });
      lid.position.set(0, 0.85, -3.04); w.block(0, -2.6, 3.4, 1.9);
      const thumb = w.prop((p) => { p.cyl(0, 0, 0, 0.05, 0.5, '#23202b', { seg: 10 }); p.cyl(0, 0.5, 0, 0.042, 0.1, '#e9d7cf', { seg: 10 }); p.ball(0, 0.64, 0, 0.066, '#e9d7cf'); p.beam([0, 0.66, 0], [0, 0.8, 0], 0.024, '#e9d7cf'); });
      thumb.position.set(0.55, 0.1, -2.45);
      let open = 0; const dead = { x: 0, z: -2.6, reach: 3, full: true, secret: 'You told Gerald.', told: false, points: 1, y: 1.3 };
      w.targets.push(dead); w.tick((dt) => { open += ((dead.told ? 1 : 0) - open) * Math.min(1, dt * 7); lid.rotation.x = -open * 0.85; thumb.position.y = 0.1 + open * 0.55; thumb.visible = open > 0.05; });
      // portrait + wreath
      for (const [a, b] of [[[-2.75, 0, -1.4], [-2.45, 1.75, -1.75]], [[-2.05, 0, -1.4], [-2.4, 1.75, -1.75]], [[-2.4, 0, -2.3], [-2.42, 1.75, -1.75]]]) w.beam(a, b, 0.022, '#1d1a22');
      w.box(-2.42, 0.9, -1.62, 0.62, 0.74, 0.04, '#c07a1c', { rx: -0.12 });
      w.panel(texture(256, 300, (g) => { g.fillStyle = '#d9cfc0'; g.fillRect(0, 0, 256, 300); g.fillStyle = '#4a4550'; g.beginPath(); g.ellipse(128, 300, 100, 90, 0, 0, 7); g.fill(); g.fillStyle = '#e8cdb8'; g.beginPath(); g.ellipse(128, 140, 58, 74, 0, 0, 7); g.fill(); g.strokeStyle = '#1a1720'; g.lineWidth = 6; g.beginPath(); g.arc(104, 134, 16, 0, 7); g.moveTo(168, 134); g.arc(152, 134, 16, 0, 7); g.moveTo(108, 178); g.quadraticCurveTo(128, 190, 148, 178); g.stroke(); g.fillStyle = '#c9c4c0'; g.fillRect(98, 156, 60, 12); }), -2.42, 1.28, -1.58, 0.5, 0.6).rotation.x = -0.12;
      for (let i = 0; i < 90; i++) { const a = R() * 6.28, d = 0.52 + (R() - 0.5) * 0.2; w.ball(-2.42 + Math.cos(a) * d, 1.3 + Math.sin(a) * d * 1.15, -1.72 + R() * 0.08, 0.06, pick(R, ['#fff', '#eee', '#d61f3a', '#2f6a3c', '#2f6a3c']), { seg: 0 }); }
      w.round(-2.42, -1.8, 0.5);
      // headstones
      for (let i = 0; i < 34; i++) {
        const x = (i % 9) * 2.9 - 11.6 + R() * 0.5, z = -9.5 - Math.floor(i / 9) * 2.6 + R() * 0.6; if (z > -13 && Math.abs(x - 9) < 1.6) continue;
        const h = 0.6 + R() * 0.5, c = pick(R, ['#77707a', '#8a828a', '#66606c']);
        w.box(x, 0, z, 0.62, h, 0.17, c, { rz: (R() - 0.5) * 0.12 }); if (R() < 0.6) w.put(new THREE.CylinderGeometry(0.31, 0.31, 0.17, 14), matrix(x, h, z, PI / 2), c); if (z > -12.5) w.block(x, z, 0.7, 0.3);
      }
      for (const [x, z] of [[8.6, 1.1], [10.6, 1.4], [6.9, 4.8], [-9.8, 6.3], [10.4, 5.6]]) { w.box(x, 0, z, 0.7, 0.95, 0.18, '#8a828a'); w.block(x, z, 0.75, 0.35); }
      flowers(w, 8.6, 0.05, 1.5, 0.3, 0.16, 14, ['#fff', '#e84a5f', '#2f6a3c'], R, 0.05);
      // open grave for the gravedigger
      w.box(9.6, 0, -8.8, 1.1, 0.03, 2.2, '#1c130f', { ink: false }); w.ball(8.3, 0, -9, 0.95, '#5a3a22', { sy: 0.5, seg: 8 }); w.round(8.3, -9, 0.8);
      const black = (o) => person(R, { outfit: 'suit', top: pick(R, ['#1d1b24', '#23212b', '#191820']), bottom: '#1b1a22', shirt: pick(R, ['#eceaf0', '#2b2933']), ...o });
      for (let i = 0; i < 15; i++) {
        const back = i >= 8, x = back ? (i - 11) * 1.08 : (i - 3.5) * 1.02, z = back ? -5.75 : -4.55, umb = back ? i % 2 === 0 : i % 3 === 1;
        const f = R() < 0.5; w.npc(x + (R() - 0.5) * 0.15, z + (R() - 0.5) * 0.25, -x * 0.07, black(f ? { female: true, outfit: R() < 0.5 ? 'skirt' : 'suit', tights: '#1b1a22' } : { female: false }), { pose: umb ? 'umbrella' : i % 5 === 0 ? 'weep' : 'mourn', umbrella: umb, face: 'sad' });
      }
      w.npc(2.7, -2.3, -PI / 2 - 0.3, person(R, { female: false, hair: 'buzz', hairColor: '#d8d4dc', outfit: 'robe', top: '#1d1b24', shirt: '#fff', glasses: true }), { pose: 'read', lines: ['Amen to that.', 'The Lord also loves Osaka.'] });
      w.npc(9.6, -7.5, PI, person(R, { female: false, outfit: 'hoodie', top: '#6a5a34', bottom: '#4b4f63', hat: 'bowler', hatColor: '#4a3a22' }), { pose: 'dig', lines: ['I dig it.'] });
      for (const [dx, y] of [[0, PI], [0.55, PI]]) w.npc(-8.6 + dx, 6 + dx, y, black({ female: dx > 0, tights: '#1b1a22', outfit: dx > 0 ? 'skirt' : 'suit' }), { umbrella: true, pose: 'umbrella', path: [[-8.6 + dx, 6.6], [-8.6 + dx, -1.4]], speed: 0.95, face: 'sad' });
      for (const a of [0, 2.1, 4.2]) w.npc(-9 + Math.sin(a) * 0.75, -7 + Math.cos(a) * 0.75, a + PI, black({ female: a === 2.1, outfit: 'suit' }), { pose: a ? 'mourn' : 'talk' });
      w.npc(8.6, 2.2, PI, black({ female: true, outfit: 'dress', top: '#1d1b24', tights: '#1b1a22', hair: 'long' }), { pose: 'weep', face: 'sad' });
      w.rain();
    },
  },
  // ------------------------------------------------------------------ 3
  {
    id: 'news', name: 'Breaking news', kanji: '報', par: 5, who: 'crew', mood: 'studio',
    brief: 'We interrupt this broadcast. Say it from the red circle to go live.',
    done: 'A hundred thousand people tuned in for the election results.',
    lines: ['This just in.', 'Cancel the weather.', 'Scrap the headline.', 'Keep rolling. KEEP ROLLING.', 'Get this person a contract.', 'Source? Oh. You.', 'The ratings!', 'Wait, Japan Japan?', 'Bigger than the election.'],
    env: { sun: '#fff1e6', sunI: 2.3, dir: [3, 9, 7], sky: '#8f8fd6', ground: '#2b1c33', hemi: 0.95, fog: ['#121119', 14, 46], clear: '#121119' },
    build(w) {
      const R = w.rand; w.bounds = { x0: -8.4, x1: 8.4, z0: -4.6, z1: 8.6 }; w.spawn = { x: 1.75, z: 4.5, yaw: PI + 0.16 };
      w.floor(texture(1024, 1024, (g) => { g.fillStyle = '#34323f'; g.fillRect(0, 0, 1024, 1024); g.strokeStyle = '#46435a'; g.lineWidth = 5; for (let r = 90; r < 700; r += 90) { g.beginPath(); g.arc(512, 340, r, 0, 7); g.stroke(); } g.strokeStyle = '#efe9f5'; g.lineWidth = 7; g.beginPath(); g.arc(512, 340, 405, 0, 7); g.stroke(); }), 22, 22, 0, 2);
      const spot = w.panel(texture(512, 512, (g) => { g.fillStyle = 'rgba(214,16,46,.55)'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.arc(256, 256, 238, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = "italic 900 118px 'Barlow Condensed'"; g.fillText('ON AIR', 256, 295); }), 0, 0.025, 1.35, 3, 3, 0, { flat: true, alpha: true });
      spot.material.depthWrite = false;
      w.zone = { x: 0, z: 1.35, r: 1.5, spot };
      for (const [x, z, l, ry] of [[0, -7.6, 22, 0], [-9.4, 0, 22, PI / 2], [9.4, 0, 22, -PI / 2], [0, 9.6, 22, PI]]) w.wall(x, z, l, 8, ry, null, 0, '#2b2936');
      for (let i = 0; i < 9; i++) { const x = -8.6 + i * 2.15; w.box(x, 0, -7.35, 0.95, 7, 0.25, '#4a4660'); w.box(x + 1.02, 0.2, -7.3, 0.07, 6.6, 0.07, i % 2 ? '#ff8fae' : '#ffffff', { glow: true }); }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) w.box(s * 9.2, 0.2, -5 + i * 3.6, 0.07, 6, 0.07, i % 2 ? '#ffffff' : '#ff8fae', { glow: true });
      // video wall
      const globe = texture(1024, 512, (g) => {
        const l = g.createLinearGradient(0, 0, 1024, 512); l.addColorStop(0, '#0a1a5e'); l.addColorStop(0.55, '#1546b8'); l.addColorStop(1, '#0a1c66'); g.fillStyle = l; g.fillRect(0, 0, 1024, 512);
        g.fillStyle = 'rgba(120,170,255,.12)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 150 - 180, 512); g.lineTo(i * 150 - 80, 512); g.lineTo(i * 150 + 150, 0); g.lineTo(i * 150 + 50, 0); g.fill(); }
        g.strokeStyle = '#9fd0ff'; g.lineWidth = 3; const cx = 512, cy = 262, r = 205; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
        for (let i = 1; i < 6; i++) { g.beginPath(); g.ellipse(cx, cy, Math.abs(Math.cos((i * PI) / 6)) * r, r, 0, 0, 7); g.stroke(); const y = Math.cos((i * PI) / 6) * r; g.beginPath(); g.moveTo(cx - Math.sqrt(r * r - y * y), cy + y); g.lineTo(cx + Math.sqrt(r * r - y * y), cy + y); g.stroke(); }
        g.lineWidth = 12; g.strokeStyle = '#4e8dff'; g.beginPath(); g.arc(cx, cy, 235, 3.5, 4.6); g.stroke(); g.strokeStyle = '#e0203c'; g.beginPath(); g.arc(cx, cy, 235, 0.4, 1.5); g.stroke();
      });
      w.box(0, 0.75, -6.55, 10.2, 5.1, 0.2, '#15131d'); w.screen = w.panel(globe, 0, 3.3, -6.42, 9.8, 4.9, 0, { fog: false }); w.screenIdle = globe;
      // desk
      const wood = '#8a4420'; w.put(new THREE.CylinderGeometry(1, 1, 1, 48), matrix(0, 0.46, -1.95, 0, 0, 0, 3.1, 0.92, 1.05), wood); w.put(new THREE.CylinderGeometry(1, 1, 1, 48), matrix(0, 0.97, -1.95, 0, 0, 0, 3.35, 0.12, 1.25), '#f6f2ee'); w.put(new THREE.CylinderGeometry(1, 1, 1, 48), matrix(0, 0.05, -1.95, 0, 0, 0, 3.2, 0.08, 1.12), '#f6f2ee');
      w.box(0, 0.2, -0.86, 1.9, 0.6, 0.08, '#15131d'); w.sign('NEWS', 0, 0.5, -0.81, 1.78, 0.5, 0, { bg: '#c8102e' }); w.block(0, -1.95, 6.7, 2.4);
      for (const x of [-0.95, 0.95]) { chair(w, x, -3.65, 0, '#2a2838'); w.cyl(x + 0.45, 1.03, -2.5, 0.045, 0.13, '#fff'); w.box(x, 1.03, -2.35, 0.34, 0.012, 0.24, '#fff', { ink: false }); }
      // second screen + truss + cameras
      w.box(5.9, 0.7, -5.4, 3.1, 2.6, 0.14, '#15131d', { ry: -0.45 }); w.sign('SUNNY 24°', 5.86, 2, -5.31, 2.9, 2.35, -0.45, { bg: '#2a8fe0', size: 90 });
      const lat = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = 14, off = [[0, 0.17, 0], [0, -0.17, d[0] ? 0.17 : 0], [d[0] ? 0 : 0.17, -0.17, 0]]; for (const o of off) w.beam(a.map((v, i) => v + o[i]), b.map((v, i) => v + o[i]), 0.022, '#77748c', { glow: true }); for (let i = 0; i < n; i++) { const p = (t, o) => a.map((v, k) => v + d[k] * t + o[k]); w.beam(p(i / n, off[i % 3]), p((i + 1) / n, off[(i + 1) % 3]), 0.014, '#77748c', { glow: true }); } };
      lat([-9, 5.6, 2.6], [9, 5.6, 2.6]); lat([-9, 5.9, -3.6], [9, 5.9, -3.6]); lat([-5, 5.75, -6], [-5, 5.75, 8]); lat([5, 5.75, -6], [5, 5.75, 8]);
      for (let i = 0; i < 7; i++) { const x = -7.2 + i * 2.4; w.cyl(x, 5.0, 2.6, 0.12, 0.34, '#1d1b26', { rx: 0.5 }); w.ball(x, 5.0, 2.48, 0.11, '#fff7e0', { glow: true }); }
      const cam = (x, z) => { w.cyl(x, 0, z, 0.42, 0.1, '#3a3848'); w.cyl(x, 0.1, z, 0.08, 1.15, '#56536a'); w.box(x, 1.25, z, 0.32, 0.36, 0.66, '#1f1d29'); w.cyl(x, 1.32, z - 0.45, 0.1, 0.24, '#15131d', { rx: PI / 2 }); w.box(x, 1.64, z + 0.1, 0.06, 0.06, 0.06, '#ff2038', { glow: true }); w.round(x, z, 0.5); };
      const crew = (o) => person(R, { outfit: 'hoodie', top: pick(R, ['#7a2430', '#e7d8cf', '#3a4a6a', '#4a4454', '#c98a7a']), bottom: pick(R, ['#23202b', '#33476a']), ...o });
      for (const [x, z] of [[-3.4, 5.6], [0, 5.9], [3.4, 5.6]]) { cam(x, z); w.npc(x, z + 0.85, PI, crew({}), { pose: 'film' }); }
      w.npc(-0.95, -3.55, 0, { hair: 'short', hairColor: '#c98a3c', outfit: 'suit', top: '#1f2540', tie: '#c8102e', seed: 5 }, { pose: 'sit', solid: false, lines: ['We go live to… you.'] });
      w.npc(0.95, -3.55, 0, { female: true, hair: 'bob', hairColor: '#2b1d1a', outfit: 'suit', top: '#a81f3c', skin: '#d79a6c', seed: 8 }, { pose: 'sit', solid: false, lines: ['More on this story all night.'] });
      w.npc(4.4, -3.9, 0.3, { female: true, hair: 'long', hairColor: '#8a4a24', outfit: 'dress', top: '#2a9d8f', seed: 21 }, { pose: 'talk', lines: ['There goes my segment.'] });
      w.npc(6.6, 5.2, -2.4, crew({ female: false, hat: 'band', hatColor: '#1d1b26' }), { pose: 'talk', lines: ['Camera two! CAMERA TWO!'] });
      w.npc(-6.4, 3.4, 1.9, crew({ female: false }), { pose: 'cheer', lines: ['Loud and clear.'] }); w.beam([-6.2, 2.1, 3.3], [-3.9, 2.7, 2.2], 0.02, '#15131d'); w.ball(-3.8, 2.7, 2.15, 0.1, '#56536a');
      w.npc(-7, -1.6, 1.4, crew({ female: true, hair: 'bun' }), { pose: 'read' });
      w.npc(6.9, 1, -1.7, crew({ female: true, glasses: true }), { pose: 'read' });
      w.npc(-5, 7.6, PI / 2, crew({ hair: 'spiky' }), { path: [[-6.8, 7.8], [6.4, 7.8]], speed: 1.6, lines: ['I brought your coffee, senpai.'] });
      chair(w, 7.8, 7.6, -PI / 2, '#3a3848'); w.npc(7.7, 7.6, -PI / 2, { hair: 'buzz', outfit: 'suit', top: '#1d1b26', skin: '#a86a43' }, { pose: 'doze', face: 'sleep', asleep: true, lines: ['Huh? Japan?!'] });
    },
  },
  // ------------------------------------------------------------------ 4
  {
    id: 'bank', name: 'The bank robbery', kanji: '銀', par: 3, who: 'people', mood: 'alarm',
    brief: 'This is a robbery. Everybody get down and listen to your travel story.',
    done: 'They left the money. They took your restaurant list.',
    lines: ['I’m not even scared any more.', 'Take the money, he’s talking.', 'Wait, really?', 'Which airline?', 'Was it cherry blossom season?', 'Shh, let him finish.', 'I’d get on the floor for this.', 'Tell the police to wait.'],
    env: { sun: '#fff0dc', sunI: 2.1, dir: [4, 10, 7], sky: '#c39ae0', ground: '#7a3a4a', hemi: 1.25, fog: ['#c98f80', 30, 80], clear: '#c98f80' },
    build(w) {
      const R = w.rand; w.bounds = { x0: -7.6, x1: 7.6, z0: -6.4, z1: 7.4 }; w.spawn = { x: 0.7, z: 5.4, yaw: PI };
      const veins = (g, base, vein, x, y, s) => { g.fillStyle = base; g.fillRect(x, y, s, s); g.strokeStyle = vein; g.lineWidth = 2.5; g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); for (let i = 0; i < 9; i++) { let a = x + R() * s, b = y + R() * s; g.beginPath(); g.moveTo(a, b); for (let k = 0; k < 6; k++) g.lineTo((a += (R() - 0.5) * 46), (b += (R() - 0.5) * 46)); g.stroke(); } g.restore(); };
      w.floor(texture(1024, 1024, (g) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) (i + j) % 2 ? veins(g, '#f2c7be', '#d9998f', i * 256, j * 256, 256) : veins(g, '#4b1f26', '#6b3039', i * 256, j * 256, 256); }, [3, 3]), 17, 17);
      const paper = () => texture(1024, 512, (g) => { g.fillStyle = '#f0b39c'; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 8; i++) veins(g, 'rgba(0,0,0,0)', '#cf8a78', (i % 4) * 256, (i >> 2) * 256, 256); });
      for (const [x, z, ry] of [[0, -8.1, 0], [-8.3, 0, PI / 2], [8.3, 0, -PI / 2], [0, 8.3, PI]]) { w.wall(x, z, 17, 7, ry, paper()); }
      for (const y of [6.4, 5.95]) { w.box(0, y, -7.9, 17, 0.28, 0.5, '#f7dfcf'); for (const s of [-1, 1]) w.box(s * 8.1, y, 0, 0.5, 0.28, 17, '#f7dfcf'); }
      w.wall(0, 0, 17, 17, 0, null, 0, '#8d5a56').rotation.x = PI / 2; w.root.children.at(-1).position.set(0, 7, 0);
      w.sign('BANK', 0, 4.75, -7.8, 3.6, 1.25, 0, { fg: '#fff36b', extrude: '#a8651f', size: 230, font: "900 %px 'Barlow Condensed'" });
      // vault
      w.box(0, 0, -7.95, 3.5, 4.0, 0.3, '#8d82a8'); w.torus(0, 2.0, -7.72, 1.42, 0.16, '#b9b0d0'); w.put(new THREE.CylinderGeometry(1.34, 1.34, 0.05, 40), matrix(0, 2, -7.78, PI / 2), '#3b2f58');
      for (let i = -3; i <= 3; i++) { const l = Math.sqrt(1.34 ** 2 - (i * 0.36) ** 2); w.beam([i * 0.36, 2 - l, -7.7], [i * 0.36, 2 + l, -7.7], 0.02, '#cfc6e4'); w.beam([-l, 2 + i * 0.36, -7.7], [l, 2 + i * 0.36, -7.7], 0.02, '#cfc6e4'); }
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6 - i; j++) w.box((j - (5 - i) / 2) * 0.26, 0.62 + i * 0.1, -7.55, 0.23, 0.09, 0.14, j % 2 ? '#ffd23c' : '#f0b21c');
      w.put(new THREE.CylinderGeometry(1.36, 1.36, 0.26, 36), matrix(2.05, 2, -6.95, PI / 2, 1.25, 0), '#a59bc0'); w.torus(2.2, 2, -6.9, 0.42, 0.05, '#ffd23c', { ry: 1.25 });
      // counters
      for (const s of [-1, 1]) {
        w.box(s * 5.2, 0, -6.55, 5, 1.05, 0.75, '#7a2e14'); w.box(s * 5.2, 1.05, -6.55, 5.15, 0.09, 0.9, '#2f6a50'); w.box(s * 5.2, 0, -6.14, 5, 0.14, 0.06, '#4b1a0a');
        for (let i = 0; i < 4; i++) { const x = s * (2.8 + i * 1.6); w.beam([x, 1.12, -6.55], [x, 2.3, -6.55], 0.035, '#f0b21c'); } w.beam([s * 2.8, 2.3, -6.55], [s * 7.6, 2.3, -6.55], 0.035, '#f0b21c');
        for (let i = 0; i < 3; i++) { w.box(s * (3.6 + i * 1.6), 1.14, -6.5, 0.3, 0.09, 0.16, '#43b06a'); }
        w.block(s * 5.2, -6.55, 5.1, 0.95);
        for (const z of [-3.4, 3]) { w.cyl(s * 7.1, 0, z, 0.52, 0.3, '#f7dfcf'); w.cyl(s * 7.1, 0.3, z, 0.38, 5.4, '#2f6a50', { seg: 18 }); w.cyl(s * 7.1, 0.3, z, 0.43, 0.12, '#f0b21c'); w.cyl(s * 7.1, 5.55, z, 0.43, 0.12, '#f0b21c'); w.box(s * 7.1, 5.67, z, 1.1, 0.5, 1.1, '#f7dfcf'); w.round(s * 7.1, z, 0.55); }
      }
      for (const z of [-2.4, 3]) { w.beam([0, 5.3, z], [0, 7, z], 0.02, '#f0b21c'); w.torus(0, 5.3, z, 0.6, 0.035, '#f0b21c', { rx: PI / 2 }); w.cyl(0, 5.05, z, 0.42, 0.22, '#fff4cf', { glow: true, top: 0.8 }); }
      // loot
      const bag = (x, z, k = 1) => { w.ball(x, 0.3 * k, z, 0.36 * k, '#c79a62', { sy: 0.33 * k }); w.cyl(x, 0.56 * k, z, 0.13 * k, 0.2 * k, '#c79a62', { top: 1.35 }); w.torus(x, 0.6 * k, z, 0.12 * k, 0.025, '#7a2e14', { rx: PI / 2 }); w.sign('$', x, 0.33 * k, z + 0.375 * k, 0.32 * k, 0.32 * k, 0, { fg: '#3a2412', font: "900 %px 'Barlow Condensed'" }); w.round(x, z, 0.35 * k); };
      bag(-0.75, -3.9); bag(0.05, -3.6, 1.1); bag(-0.35, -4.5, 0.9); bag(2.9, -5.2, 0.8);
      for (let i = 0; i < 150; i++) w.box((R() - 0.5) * 14, 0.008 + i * 0.00012, (R() - 0.5) * 13, 0.2, 0.004, 0.1, pick(R, ['#8fcf9d', '#76b987', '#b4e0b8']), { ry: R() * 6, ink: false });
      w.panel(texture(512, 512, (g) => { const l = g.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, '#ffe9c9'); l.addColorStop(1, '#f7b8a6'); g.fillStyle = l; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#7a2e14'; g.lineWidth = 26; g.strokeRect(13, 13, 486, 486); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke(); }), 0, 1.7, 8.2, 3.4, 3.4, PI);
      // people having a bad day, for now
      const H = [[-3.3, -1.7], [-2.2, -0.5], [-4.3, -0.2], [-3.1, 1], [2.3, -1.5], [3.4, -0.4], [2.2, 0.5], [4.3, -1.7]];
      H.forEach(([x, z], i) => w.npc(x, z, Math.atan2(-x * 0.4, 5) + (R() - 0.5) * 0.7, person(R, { outfit: ['suit', 'hoodie', 'tee', 'dress', 'tee', 'hoodie', 'suit', 'tee'][i], female: [1, 0, 0, 1, 0, 1, 1, 1][i] === 1, top: ['#1d1b24', '#3a4a7a', '#e9e4ea', '#8a3ab0', '#e02a2a', '#f07a93', '#3a3a52', '#ff7f9a'][i], bottom: ['#1d1b24', '#33476a', '#33567a'][i % 3] }), { pose: 'kneel', face: 'shock', toldPose: 'kneel' }));
      const crook = (o) => ({ mask: 'balaclava', outfit: 'hoodie', top: '#1d1b24', bottom: '#1a1821', gloves: '#1a1821', face: 'hard', skin: pick(R, SKINS), ...o });
      const armed = (x, z, yaw, o) => { const n = w.npc(x, z, yaw, crook(o), { pose: 'point', face: 'hard', toldPose: 'handsup', lines: ['Boys, put it all back.', 'OK, new plan: flights.', 'We rob banks to afford Japan!'] }); const g = w.prop((p) => { p.box(0, -0.03, 0.06, 0.035, 0.06, 0.22, '#4b4760'); p.box(0, -0.12, -0.01, 0.032, 0.1, 0.05, '#4b4760'); }); g.position.set(0, -0.32, 0.02); g.rotation.x = PI / 2; n.char.bones.foreR.add(g); n.onTold = () => { g.visible = false; }; return n; };
      armed(-1.25, -4.9, 0.3, {}); armed(1.3, -4.7, -0.2, {}); armed(3.9, -4.4, -0.7, { hat: 'bowler' });
      const mule = w.npc(-5.4, 3, 0, crook({}), { path: [[-5.6, -4.6], [-5.6, 5.6], [5.4, 5.6], [5.4, -3]], speed: 1.9, toldPose: 'handsup', face: 'hard', lines: ['Dropping everything.'] });
      const sack = w.prop((p) => { p.ball(0, 0, 0, 0.3, '#c79a62'); p.cyl(0, 0.24, 0, 0.1, 0.16, '#c79a62', { top: 1.3 }); }); sack.position.set(0, 1.25, -0.32); mule.char.group.add(sack); mule.onTold = () => { sack.position.set(0.5, 0.3, 0.3); };
      chair(w, -6.6, 6.6, PI / 2, '#7a2e14'); w.npc(-6.5, 6.6, PI / 2, { hair: 'buzz', hairColor: '#8a828a', outfit: 'suit', top: '#2d4a8f', bottom: '#22355f', tie: '#1d1b24' }, { pose: 'doze', face: 'sleep', asleep: true, lines: ['Is there a robbery? JAPAN?'] });
      const warm = new THREE.Color('#fff0dc'), blue = new THREE.Color('#b9a0ff'), red = new THREE.Color('#ffb09a');
      w.tick((dt, t, f, env) => { const s = Math.sin(t * 2.4); env.sun.color.copy(warm).lerp(s > 0 ? blue : red, Math.min(1, Math.abs(s) * 0.85)); });
    },
  },
  // ------------------------------------------------------------------ 5
  {
    id: 'wedding', name: 'The wedding', kanji: '婚', par: 4, who: 'guests', mood: 'organ',
    brief: '“If anyone here objects…” You do not object. You went to Japan.',
    done: 'They’re honeymooning in Kyoto. You’re going with them.',
    lines: ['I do… want to hear more.', 'Better than the vows.', 'I’m crying. Actually crying.', 'Put him in the photos!', 'Is he a plus one?', 'Wait, really?', 'Did you try the Kit Kats?', 'Someone give him the mic.'],
    env: { sun: '#fff3df', sunI: 2.2, dir: [7, 10, 3], sky: '#b6b8f2', ground: '#a88aa0', hemi: 1.55, fog: ['#d9cfe6', 26, 80], clear: '#d9cfe6' },
    build(w) {
      const R = w.rand; w.bounds = { x0: -6.4, x1: 6.4, z0: -8, z1: 9 }; w.spawn = { x: 0, z: 5.9, yaw: PI };
      w.floor(texture(512, 512, (g) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#d8cfe0' : '#c6bcd2'; g.fillRect(i * 128, j * 128, 128, 128); } }, [4, 5]), 14, 20, 0, 0);
      w.box(0, 0, 0.6, 1.7, 0.02, 16.4, '#8f1730', { ink: false }); for (const s of [-1, 1]) w.box(s * 0.8, 0.005, 0.6, 0.05, 0.02, 16.4, '#e9b84a', { ink: false });
      for (const [x, z, l, ry] of [[0, -9.6, 14, 0], [-7, 0, 20, PI / 2], [7, 0, 20, -PI / 2], [0, 9.8, 14, PI]]) w.wall(x, z, l, 9, ry, null, 0, '#efe6ee');
      for (let i = 0; i < 6; i++) { const z = -7.5 + i * 3.3; for (const s of [-1, 1]) { w.box(s * 6.85, 0, z, 0.45, 6.2, 0.5, '#d9cbdc'); w.beam([s * 6.7, 6.1, z], [0, 8.8, z], 0.16, '#b08a6a'); } }
      // stained glass, one of which is Mount Fuji because of course it is
      const glass = (seed, fuji) => texture(256, 512, (g) => {
        const r = rng(seed), cols = ['#e8455f', '#f2b134', '#3d8bd8', '#5cc0a8', '#8c5cc9', '#f7e3a1', '#f2857c'];
        g.save(); g.beginPath(); g.moveTo(10, 502); g.lineTo(10, 150); g.quadraticCurveTo(10, 40, 128, 8); g.quadraticCurveTo(246, 40, 246, 150); g.lineTo(246, 502); g.closePath(); g.clip();
        for (let y = 0; y < 512; y += 46) for (let x = 0; x < 256; x += 43) { g.fillStyle = pick(r, cols); g.beginPath(); g.moveTo(x - 6 + r() * 12, y); g.lineTo(x + 48, y + r() * 12); g.lineTo(x + 48, y + 52); g.lineTo(x, y + 52); g.fill(); g.strokeStyle = '#2a2433'; g.lineWidth = 5; g.stroke(); }
        if (fuji) { g.fillStyle = '#f7c9b4'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#d3132f'; g.beginPath(); g.arc(128, 170, 62, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#3d62b8'; g.beginPath(); g.moveTo(0, 440); g.lineTo(98, 230); g.lineTo(158, 230); g.lineTo(256, 440); g.lineTo(256, 512); g.lineTo(0, 512); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(72, 286); g.lineTo(98, 230); g.lineTo(158, 230); g.lineTo(184, 286); g.lineTo(156, 270); g.lineTo(128, 296); g.lineTo(100, 270); g.fill(); g.stroke(); }
        g.restore(); g.strokeStyle = '#2a2433'; g.lineWidth = 12; g.beginPath(); g.moveTo(10, 502); g.lineTo(10, 150); g.quadraticCurveTo(10, 40, 128, 8); g.quadraticCurveTo(246, 40, 246, 150); g.lineTo(246, 502); g.closePath(); g.stroke();
      });
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) w.panel(glass(i * 7 + s), s * 6.94, 3.1, -5.85 + i * 3.3, 1.5, 3, (-s * PI) / 2, { alpha: true });
      w.panel(glass(3, true), 0, 5.3, -9.5, 2.7, 5.4, 0, { alpha: true }); for (const s of [-1, 1]) w.panel(glass(9 + s), s * 2.9, 4.6, -9.5, 1.7, 3.6, 0, { alpha: true });
      // altar + arch
      w.box(0, 0, -8.3, 8, 0.02, 2.6, '#f7eef4', { ink: false });
      for (let i = 0; i <= 26; i++) { const a = (i / 26) * PI, x = -Math.cos(a) * 1.6, y = 1.5 + Math.sin(a) * 1.35; flowers(w, x, y - 0.05, -8.2, 0.16, 0.14, 7, ['#fff', '#ffc0d2', '#ff8fae', '#6fae74', '#fff3b8'], R, 0.09); }
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) flowers(w, s * 1.6, i * 0.19, -8.2, 0.13, 0.13, 6, ['#fff', '#ffc0d2', '#ff8fae', '#6fae74'], R, 0.09);
      for (const s of [-1, 1]) w.round(s * 1.6, -8.2, 0.3);
      const pew = (x, z) => { w.box(x, 0.4, z, 3.6, 0.07, 0.46, '#a5683a'); w.box(x, 0.4, z + 0.26, 3.6, 0.62, 0.06, '#94582e'); for (const s of [-1.8, 1.8]) w.box(x + s, 0, z + 0.05, 0.08, 0.95, 0.6, '#7a4522'); w.block(x, z + 0.08, 3.75, 0.62); };
      const rows = [-4.4, -2.5, -0.6, 1.3, 3.2]; rows.forEach((z) => { for (const s of [-1, 1]) { pew(s * 3.15, z); flowers(w, s * 1.27, 0.86, z + 0.2, 0.08, 0.1, 6, ['#fff', '#ffc0d2', '#6fae74'], R, 0.055); } });
      const G = [[-1.9, 0], [-2.9, 0], [-4.2, 0], [2, 0], [3.4, 0], [-2.3, 1], [2.4, 1], [3.6, 1], [-3.6, 2], [-2, 2], [2.1, 2], [4.4, 2], [2.8, 3]];
      G.forEach(([x, r]) => { const f = R() < 0.55; w.npc(x, rows[r] - 0.02, PI, person(R, f ? { female: true, outfit: 'dress', top: pick(R, ['#7fb0e8', '#f0a0b8', '#b8a0e8', '#8fcfae', '#f2c46a']) } : { female: false, outfit: 'suit', top: pick(R, ['#33476a', '#4a4454', '#6a5a4a']), tie: pick(R, ['#c8102e', '#e9b84a', '#7fb0e8']) }), { pose: 'sit', solid: false, toldPose: 'sit' }); });
      w.npc(-3.9, rows[4] - 0.02, PI, { hair: 'bald', outfit: 'suit', top: '#6a4a7a', tie: '#f2b134', skin: '#f2a898' }, { pose: 'doze', toldPose: 'sit', face: 'sleep', asleep: true, solid: false, lines: ['Uncle Ray is UP!'] });
      w.npc(0.48, -6.7, -PI / 2, { female: true, hair: 'long', hairColor: '#8a4a24', outfit: 'gown', top: '#ffffff', hat: 'veil', seed: 3 }, { pose: 'mourn', face: 'happy', radius: 0.45, lines: ['Marry me instead.', 'Hold on, Kevin.'] });
      w.npc(-0.48, -6.7, PI / 2, { hair: 'short', outfit: 'suit', top: '#2a2838', tie: '#ffffff', seed: 14 }, { pose: 'mourn', face: 'happy', lines: ['This is the best day of my life.'] });
      w.npc(0, -7.7, 0, person(R, { female: false, hair: 'short', hairColor: '#d8d4dc', outfit: 'robe', top: '#ffffff', shirt: '#e9b84a', glasses: true }), { pose: 'read', lines: ['You may now kiss the traveller.'] });
      w.npc(5.6, 5, 0, { female: true, hair: 'bun', hairColor: '#c98a3c', outfit: 'dress', top: '#ffd0de', scale: 0.62, seed: 2 }, { path: [[5.75, 6.4], [5.75, -5.7], [-5.75, -5.7], [-5.75, 6.4]], speed: 3.1, lines: ['JAPAAAAN!'] });
      w.npc(-1.8, 6.5, PI, person(R, { female: false, outfit: 'hoodie', top: '#2a2838' }), { pose: 'film', lines: ['Got it. Framing it.'] }); w.npc(2.4, 6.9, PI + 0.3, person(R, { female: true, outfit: 'suit', top: '#4a4454', tights: '#23202b' }), { pose: 'read', lines: ['That’s not on the schedule. I love it.'] });
      w.petals('#ffb3c9', 60, 13, 0.3);
    },
  },
  // ------------------------------------------------------------------ 6
  {
    id: 'base', name: 'The military base', kanji: '忍', par: 12, who: 'soldiers', mood: 'stealth', stealth: true,
    brief: 'The guards shoot on sight. Tell them before they spot you, and they’ll put the gun down.',
    done: 'National security has been compromised by a slideshow.',
    lines: ['Stand down. He’s been to Japan.', 'I joined up to see the world…', 'What’s the exchange rate?', 'This is above my clearance.', 'Sir, you need to hear this.', 'Permission to be jealous?', 'I was about to shoot you!', 'Is the 7-Eleven thing true?', 'Dropping my weapon. Go on.'],
    env: { sun: '#a9bcff', sunI: 1.25, dir: [-7, 10, 4], sky: '#5a6ac0', ground: '#222a44', hemi: 1.25, fog: ['#141b33', 20, 74], clear: '#141b33' },
    build(w) {
      const R = w.rand; w.bounds = { x0: -15, x1: 15, z0: -23, z1: 14.4 }; w.spawn = { x: 0, z: 13, yaw: PI };
      w.sky([[0, '#070b1c'], [0.32, '#111a3a'], [0.5, '#2b3a6b'], [0.54, '#141b33'], [1, '#141b33']]);
      for (let i = 0; i < 150; i++) { const a = R() * 6.28, e = 0.12 + R() * 1.2, d = 78; w.ball(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d, 0.1 + R() * 0.16, '#dfe6ff', { glow: true, seg: 0 }); }
      const moon = w.panel(texture(256, 256, (g) => { const l = g.createRadialGradient(128, 128, 50, 128, 128, 128); l.addColorStop(0, 'rgba(210,222,255,.55)'); l.addColorStop(1, 'rgba(210,222,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); g.fillStyle = '#f4f3e6'; g.beginPath(); g.arc(128, 128, 60, 0, 7); g.fill(); g.fillStyle = '#d9d8cc'; for (const [x, y, r] of [[110, 110, 14], [150, 138, 10], [122, 156, 8]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }), -20, 27, -66, 17, 17, 0.28, { alpha: true, fog: false }); moon.renderOrder = -5;
      w.floor(mottled('#4c5668', ['#566075', '#424b5c', '#5f6a7c', '#3c4556'], 300, [8, 8]), 120, 120);
      w.floor(texture(512, 512, (g) => { g.fillStyle = '#5c667a'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#4c5568'; g.lineWidth = 6; for (let i = 0; i <= 4; i++) { g.strokeRect(-3, i * 128, 518, 128); g.strokeRect(i * 128, -3, 128, 518); } }, [4, 5]), 30, 38, 0, -4.4).position.y = 0.008;
      // fence, gate, hills
      const post = (x, z) => w.cyl(x, 0, z, 0.05, 2.9, '#8b95aa', { seg: 6 });
      for (let i = 0; i <= 12; i++) { const x = -15.6 + i * 2.6; post(x, -23.7); if (Math.abs(x) > 2) post(x, 14.9); } for (let i = 0; i <= 14; i++) { const z = -23.7 + i * 2.757; post(-15.6, z); post(15.6, z); }
      const mesh = (rx) => texture(128, 128, (g) => { g.strokeStyle = 'rgba(170,184,214,.6)'; g.lineWidth = 3; for (let i = -128; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); } }, [rx, 5]);
      for (const [x, z, l, ry] of [[0, -23.7, 31.2, 0], [-15.6, -4.4, 38.6, PI / 2], [15.6, -4.4, 38.6, PI / 2], [-8.9, 14.9, 13.4, 0], [8.9, 14.9, 13.4, 0]]) { w.panel(mesh(l * 1.7), x, 1.4, z, l, 2.8, ry, { alpha: true, double: true }); const c = Math.cos(ry) * l / 2, s = Math.sin(ry) * l / 2; for (const y of [2.8, 3.02]) w.beam([x - c, y, z + s], [x + c, y, z - s], 0.025, '#8b95aa', { ink: false }); }
      for (let i = 0; i < 80; i++) { const a = R() * 6.28, d = 30 + R() * 26, h = 6 + R() * 9; w.cyl(Math.cos(a) * d, -0.3, Math.sin(a) * d - 4, h * 0.2, h, pick(R, ['#1c2540', '#182038', '#212b49']), { seg: 6, top: 0, ink: false }); }
      w.sign('RESTRICTED AREA', -3.9, 1.7, 14.8, 2.6, 0.62, 0, { bg: '#f2c21a', fg: '#15161c', double: true });
      // cover
      const crate = (x, z, s = 1.1, y = 0, c = '#6a5a3a') => { w.box(x, y, z, s, s, s, c, { ry: 0 }); for (const k of [-1, 1]) { w.box(x, y + (k > 0 ? s - 0.1 : 0), z + s / 2 + 0.01, s + 0.03, 0.1, 0.05, '#4f4228'); w.box(x, y + (k > 0 ? s - 0.1 : 0), z - s / 2 - 0.01, s + 0.03, 0.1, 0.05, '#4f4228'); } if (!y) w.block(x, z, s, s, s); };
      const bags = (x, z, l, along) => { for (let r = 0; r < 3; r++) for (let i = 0; i < Math.round(l / 0.55) - (r % 2); i++) { const o = -l / 2 + 0.28 + i * 0.55 + (r % 2) * 0.27; w.ball(x + (along ? 0 : o), 0.16 + r * 0.29, z + (along ? o : 0), 1, r % 2 ? '#8a7f62' : '#978b6c', { sx: along ? 0.24 : 0.33, sy: 0.19, sz: along ? 0.33 : 0.24, seg: 8 }); } w.block(x, z, along ? 0.6 : l, along ? l : 0.6, 0.98); };
      const box40 = (x, z, along, c, h = 2.5) => { const [a, b] = along ? [2.4, 6] : [6, 2.4]; w.box(x, 0.05, z, a, h, b, c); for (let i = 0; i < 11; i++) { const o = -2.75 + i * 0.55; for (const s of [-1, 1]) along ? w.box(x + s * 1.22, 0.2, z + o, 0.06, h - 0.3, 0.2, c, { ink: false }) : w.box(x + o, 0.2, z + s * 1.22, 0.2, h - 0.3, 0.06, c, { ink: false }); } w.block(x, z, a, b, h); };
      bags(-0.6, 9, 3.3); bags(-7.6, 7.4, 2.8); crate(-9.4, 9.6); crate(-10.5, 9.6, 1.1); crate(-9.9, 9.6, 1.05, 1.1); bags(3.4, 2.2, 2.8); crate(-3.8, 3.2, 1.25); crate(-3.8, 1.9, 1.0);
      box40(8.6, -1, true, '#7a3a34'); box40(12.4, -4.4, true, '#33527a'); box40(5.7, -8.4, false, '#3f6a55'); bags(-3.4, -9.4, 2.8); crate(1.4, -11.2, 1.2); crate(10.6, -12.2, 1.25); crate(10.6, -13.5, 1.0); bags(-7.6, -17.6, 2.2, true); crate(5.6, -18.6, 1.2);
      // truck
      const tk = '#4b5636'; w.box(6.2, 0.55, 7.6, 2.1, 0.35, 5.2, '#2a2f22'); w.box(6.2, 0.9, 5.7, 2.1, 1.35, 1.4, tk); w.box(6.2, 1.55, 4.98, 1.8, 0.55, 0.05, '#9fb8d8'); w.box(6.2, 0.9, 8.5, 2.2, 0.6, 3.3, tk); w.box(6.2, 1.5, 8.5, 2.15, 1.15, 3.25, '#5e6a48'); for (const s of [-1, 1]) for (const z of [5.8, 8, 9.4]) w.put(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 16), matrix(6.2 + s * 1, 0.48, z, 0, 0, PI / 2), '#15161c'); for (const s of [-0.7, 0.7]) w.ball(6.2 + s, 1.1, 4.97, 0.13, '#fff3c0', { glow: true }); w.block(6.2, 7.6, 2.3, 5.3, 2.6);
      // barracks
      w.box(-11.6, 0, -1.4, 5.4, 2.6, 9, '#56617a'); w.put(new THREE.CylinderGeometry(1, 1, 1, 3, 1), matrix(-11.6, 2.95, -1.4, PI / 2, 0, 0, 3.35, 9.5, 1.15), '#3a4460'); for (let i = 0; i < 4; i++) w.box(-8.88, 1.25, 1.8 - i * 2.1, 0.04, 0.7, 1, i === 1 ? '#ffd98a' : '#26304c', { glow: i === 1 }); w.box(-8.88, 0, -3.1 + 5.9, 0.05, 1.9, 0.5, '#2c3550'); w.block(-11.6, -1.4, 5.5, 9.1, 3.4);
      // helipad + helicopter
      w.panel(texture(512, 512, (g) => { g.strokeStyle = 'rgba(255,225,74,.85)'; g.lineWidth = 16; g.beginPath(); g.arc(256, 256, 238, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'center'; g.font = "italic 900 320px 'Barlow Condensed'"; g.fillText('H', 250, 368); }), 0, 0.03, -4.2, 6.4, 6.4, 0, { flat: true, alpha: true }).material.depthWrite = false;
      const hc = '#46523a'; w.ball(0, 1.35, -3.6, 1, hc, { sx: 0.95, sy: 0.95, sz: 1.7, seg: 14 }); w.ball(0, 1.45, -2.75, 1, '#8fb0d8', { sx: 0.76, sy: 0.7, sz: 1.05, seg: 14 }); w.beam([0, 1.55, -5], [0, 2, -8], 0.2, hc, { seg: 8, top: 0.5 }); w.box(0, 1.9, -8.1, 0.08, 1.1, 0.6, hc); w.cyl(0, 2.2, -3.7, 0.1, 0.5, '#23262e'); for (const a of [0.4, 0.4 + PI / 2]) w.box(0, 2.7, -3.7, 8, 0.04, 0.26, '#23262e', { ry: a }); for (const s of [-0.75, 0.75]) { w.beam([s, 0.12, -5.1], [s, 0.12, -2], 0.05, '#23262e'); for (const z of [-4.4, -2.8]) w.beam([s, 0.12, z], [s * 0.6, 0.7, z], 0.04, '#23262e'); } w.block(0, -3.8, 1.9, 3.7, 2.2);
      // tower
      const TX = -10.6, TZ = -13.4; for (const a of [-1, 1]) for (const b of [-1, 1]) w.beam([TX + a * 1.1, 0, TZ + b * 1.1], [TX + a * 0.85, 3.6, TZ + b * 0.85], 0.09, '#5b5240'); for (const s of [-1, 1]) { w.beam([TX - 1.1 * s, 0.2, TZ + 1.1], [TX + 0.9 * s, 3.3, TZ + 0.9], 0.04, '#5b5240'); w.beam([TX + 1.1, 0.2, TZ - 1.1 * s], [TX + 0.9, 3.3, TZ + 0.9 * s], 0.04, '#5b5240'); }
      w.box(TX, 3.6, TZ, 2.5, 0.14, 2.5, '#6a604a'); for (const [x, z, a, b] of [[0, 1.2, 2.5, 0.07], [0, -1.2, 2.5, 0.07], [1.2, 0, 0.07, 2.5], [-1.2, 0, 0.07, 2.5]]) w.box(TX + x, 3.74, TZ + z, a, 0.75, b, '#5b5240'); for (const a of [-1.15, 1.15]) for (const b of [-1.15, 1.15]) w.beam([TX + a, 3.7, TZ + b], [TX + a, 6, TZ + b], 0.05, '#5b5240'); w.cyl(TX, 6, TZ, 2, 0.8, '#3a4460', { seg: 4, top: 0, ry: PI / 4 }); for (const a of [-1.1, 1.1]) for (const b of [-1.1, 1.1]) w.round(TX + a, TZ + b, 0.18);
      // radar, HQ
      w.box(11.6, 0, -19.2, 3, 1.5, 3, '#56617a'); w.block(11.6, -19.2, 3.1, 3.1, 1.6); const dish = w.prop((p) => { p.cyl(0, 0, 0, 0.16, 1, '#8b95aa'); p.put(new THREE.SphereGeometry(1.5, 18, 8, 0, 6.3, 0, 1.05), matrix(0, 1.1, -1.05, -1.9, 0, 0), '#aab4c8'); p.beam([0, 1.2, 0], [0, 1.7, 1.1], 0.04, '#8b95aa'); p.ball(0, 1.72, 1.15, 0.12, '#ff2038', { glow: true }); }); dish.position.set(11.6, 1.5, -19.2); dish.children[0].material.side = THREE.DoubleSide; w.tick((dt, t) => { dish.rotation.y = t * 0.5; });
      w.box(-0.5, 0, -21, 8, 3, 3, '#5e6a48'); w.put(new THREE.CylinderGeometry(1, 1, 1, 3, 1), matrix(-0.5, 3.35, -21, PI / 2, PI / 2, 0, 1.9, 8.4, 0.95), '#454f36'); w.box(-0.5, 0, -19.47, 1.7, 2.2, 0.06, '#ffd98a', { glow: true }); w.sign('COMMAND', -0.5, 2.62, -19.44, 2.6, 0.52, 0, { bg: '#15161c' }); w.block(-0.5, -21, 8.1, 3.1, 3.2);
      w.box(-0.5, 0.82, -16.6, 2.1, 0.07, 1.1, '#6a5a3a'); for (const a of [-0.9, 0.9]) for (const b of [-0.4, 0.4]) w.cyl(-0.5 + a, 0, -16.6 + b, 0.03, 0.82, '#4f4228', { seg: 6 }); w.panel(texture(256, 128, (g) => { g.fillStyle = '#d8cfa8'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#8fae78'; g.beginPath(); g.ellipse(90, 60, 60, 34, 0.4, 0, 7); g.ellipse(190, 84, 36, 22, 0, 0, 7); g.fill(); g.strokeStyle = '#c8102e'; g.lineWidth = 5; g.beginPath(); g.moveTo(60, 40); g.lineTo(130, 74); g.lineTo(200, 84); g.stroke(); }), -0.5, 0.9, -16.6, 1.8, 0.9, 0, { flat: true }); w.block(-0.5, -16.6, 2.2, 1.2, 0.9);
      // lamps with pools of light
      const pool = texture(128, 128, (g) => { const l = g.createRadialGradient(64, 64, 4, 64, 64, 64); l.addColorStop(0, 'rgba(255,214,130,.5)'); l.addColorStop(1, 'rgba(255,214,130,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); });
      const lamp = (x, z, r = 3) => { w.cyl(x, 0, z, 0.07, 4, '#3a4460', { seg: 8 }); w.box(x, 3.95, z, 0.7, 0.14, 0.3, '#3a4460'); w.box(x, 3.88, z, 0.6, 0.07, 0.24, '#fff0c0', { glow: true }); w.round(x, z, 0.15); const q = w.panel(pool, x, 0.035, z, r * 2, r * 2, 0, { flat: true, alpha: true }); q.material.depthWrite = false; }; lamp(-6.4, 11); lamp(3.6, 11.4, 2.4); lamp(3.4, -1.6); lamp(-6.6, -7); lamp(8, -15.6); lamp(4.3, -18.8);
      // burning barrel for the two who are bored
      w.cyl(6.4, 0, -13.1, 0.34, 0.85, '#6a4a3a'); w.round(6.4, -13.1, 0.38); const fire = w.prop((p) => { p.cyl(0, 0, 0, 0.26, 0.6, '#ff8a2a', { glow: true, seg: 7, top: 0 }); p.cyl(0.08, 0, 0.05, 0.14, 0.42, '#ffe14a', { glow: true, seg: 6, top: 0 }); }); fire.position.set(6.4, 0.75, -13.1); w.tick((dt, t) => { fire.scale.set(1 + Math.sin(t * 17) * 0.1, 1 + Math.sin(t * 11) * 0.22, 1); fire.rotation.y = t * 3; }); const glow = w.panel(pool, 6.4, 0.04, -13.1, 5.5, 5.5, 0, { flat: true, alpha: true }); glow.material.depthWrite = false;
      // people with guns
      const grunt = (o) => person(R, { outfit: 'hoodie', top: pick(R, ['#5a6a42', '#55633e', '#617048']), bottom: '#4a5636', shoes: '#1c1d22', belt: '#2a2c26', hat: 'helmet', hatColor: '#48543a', hair: 'short', scale: 1, glasses: false, ...o });
      const G = (x, z, yaw, beat, o = {}) => w.npc(x, z, yaw, grunt(o.look), { guard: true, solid: false, pose: 'guard', beat, toldPose: R() < 0.5 ? 'amazed' : 'cheer', ...o });
      G(-4, 5.6, PI / 2, [[-5.4, 5.6], [2.6, 5.6]]); G(9.8, 9.6, PI, [[9.8, 11], [9.8, 4.2]]); G(-6.6, 1.6, 0, [[-6.6, 5], [-6.6, -5.4]]); G(10.5, 2.6, PI, [[10.5, 3], [10.5, -8.6]], { pace: 1.4 }); G(2.6, 0, 0, [[2.7, 0], [2.7, -7], [-2.7, -7], [-2.7, 0]], { pace: 1.4, look: { female: true, hair: 'bob' } });
      G(5.6, -13.1, PI / 2, null, { lines: ['Finally, a conversation.'] }); G(7.2, -13.1, -PI / 2, null, { look: { female: true, hair: 'bun' }, lines: ['We were JUST talking about Japan!'] }); G(-4.6, -18.6, 0.2, null); G(6, -16.2, -PI / 2, [[7.6, -16.4], [-6, -13.4]], { pace: 1.3 });
      const L = { x: -6, z: -6, r: 1.75, on: true, sweep: (t) => [-3.6 + Math.sin(t * 0.42) * 5.2, -8.4 + Math.cos(t * 0.63) * 5.6] }; G(TX, TZ, 0.6, null, { light: L, y: 3.74, lines: ['Watch my post, I’m coming down.'] });
      const spot = w.panel(texture(256, 256, (g) => { g.fillStyle = 'rgba(255,246,196,.62)'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); }), 0, 0.075, 0, 2 * L.r, 2 * L.r, 0, { flat: true, alpha: true }); spot.material.depthWrite = false;
      const beam = w.mesh(new THREE.ConeGeometry(1, 1, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4c4', transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, fog: false })), A = new THREE.Vector3(TX, 5.1, TZ), Bv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      w.tick(() => { spot.visible = beam.visible = L.on; spot.position.x = L.x; spot.position.z = L.z; Bv.set(TX - L.x, 5.1, TZ - L.z); const l = Bv.length(); beam.position.set((TX + L.x) / 2, 2.55, (TZ + L.z) / 2); beam.scale.set(L.r, l, L.r); beam.quaternion.setFromUnitVectors(up, Bv.normalize()); });
      w.npc(-0.5, -17.75, 0, { hair: 'buzz', hairColor: '#d8d4dc', outfit: 'suit', top: '#4f5a34', bottom: '#454e2e', tie: '#23262e', hat: 'cap', hatColor: '#4f5a34', shoes: '#15161c', seed: 77 }, { pose: 'read', solid: false, toldPose: 'amazed', lines: ['Cancel the invasion. Book flights.'] });
      chair(w, -13.6, -8.6, 0.4, '#4b5636'); w.npc(-13.56, -8.52, 0.4, grunt({ hat: undefined, hair: 'buzz' }), { pose: 'doze', toldPose: 'sit', face: 'sleep', asleep: true, solid: false, lines: ['Reporting for Japan, sir!'] });
    },
  },
  // ------------------------------------------------------------------ 7
  {
    id: 'japan', name: 'Japan', kanji: '日本', par: 4, who: 'locals', mood: 'matsuri', finale: true,
    brief: 'おかえりなさい。きっとみんな感心してくれますよ。', lang: 'ja', title_ja: '日本',
    count: (n, all) => `${all}人中${n}人が知っています`, times: (n, par) => `言った回数 ${n}（パー${par}）`,
    done: 'So that’s what it feels like.',
    lines: ['ここに住んでますけど。', '…はあ。', 'ここ、日本ですよ。', 'はい。', '今、日本にいますよ。', '私は生まれも育ちも日本です。', 'おめでとう…ございます？', '通れないんですけど。', '道に迷いましたか？', 'で？'],
    env: { sun: '#ffe3c0', sunI: 2.2, dir: [-6, 8, 5], sky: '#c6a3e6', ground: '#7a4a5a', hemi: 1.35, fog: ['#f0a8a0', 24, 95], clear: '#f0a8a0' },
    react: { pose: 'shrug', face: 'calm', points: 0 },
    build(w) {
      const R = w.rand; w.bounds = { x0: -7.6, x1: 7.6, z0: -14.5, z1: 8 }; w.spawn = { x: 0, z: 6.6, yaw: PI };
      w.sky([[0, '#5a4a9a'], [0.28, '#b06ab0'], [0.46, '#ff9f8f'], [0.52, '#ffd9a0'], [1, '#f0a8a0']]);
      w.floor(mottled('#6f9a5a', ['#84ad66', '#5f8a50', '#e8a8b8', '#f2bcc8'], 380, [8, 8]), 140, 140);
      w.floor(texture(512, 512, (g) => { g.fillStyle = '#9a8f9a'; g.fillRect(0, 0, 512, 512); const r = rng(3); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { g.fillStyle = pick(r, ['#d9cfd2', '#cbc0c6', '#e4dadb', '#c2b6bf']); g.fillRect(i * 128 + (j % 2) * 64 + 4, j * 64 + 4, 120, 56); } }, [1.4, 9]), 4.4, 34, 0, -7).position.y = 0.015;
      // Fuji
      w.panel(texture(1024, 512, (g) => { g.fillStyle = '#7a6ab8'; g.beginPath(); g.moveTo(0, 512); g.quadraticCurveTo(330, 330, 440, 80); g.lineTo(584, 80); g.quadraticCurveTo(694, 330, 1024, 512); g.fill(); g.fillStyle = '#fff4f0'; g.beginPath(); g.moveTo(376, 214); g.quadraticCurveTo(420, 150, 440, 80); g.lineTo(584, 80); g.quadraticCurveTo(604, 150, 648, 214); g.lineTo(600, 180); g.lineTo(566, 250); g.lineTo(520, 190); g.lineTo(476, 262); g.lineTo(430, 184); g.fill(); }), 0, 14, -82, 84, 38, 0, { alpha: true, fog: false });
      // torii
      const red = '#d9281e'; const torii = (z, k) => { for (const s of [-1, 1]) { w.cyl(s * 1.9 * k, 0, z, 0.2 * k, 3.7 * k, red, { top: 0.85 }); w.cyl(s * 1.9 * k, 0, z, 0.27 * k, 0.35 * k, '#23202b'); w.round(s * 1.9 * k, z, 0.35 * k); } w.box(0, 2.75 * k, z, 4.5 * k, 0.25 * k, 0.22 * k, red); w.box(0, 3.6 * k, z, 5.2 * k, 0.26 * k, 0.34 * k, red); w.box(0, 3.85 * k, z, 5.7 * k, 0.16 * k, 0.46 * k, '#23202b'); w.box(0, 2.95 * k, z, 0.5 * k, 0.68 * k, 0.16 * k, '#23202b'); w.sign('神社', 0, 3.29 * k, z + 0.09 * k, 0.4 * k, 0.6 * k, 0, { vertical: true, fg: '#ffd23c', font: '%px Dela', size: 110 }); };
      torii(-3.4, 1); torii(-10.4, 0.92);
      // shrine
      w.box(0, 0, -18.5, 9, 0.7, 4.5, '#b9aeb4'); w.box(0, 0.7, -19, 6.6, 2.7, 3, '#f4e9dc'); for (let i = 0; i < 5; i++) w.cyl(-3.4 + i * 1.7, 0.7, -17, 0.16, 2.8, red); w.box(0, 1, -17.45, 2, 2.1, 0.06, '#7a3a22');
      const roof = new THREE.CylinderGeometry(0.62, 1, 1, 4, 1); w.put(roof, matrix(0, 4.2, -18.6, 0, PI / 4, 0, 6.4, 1.5, 4.2), '#3a3f63'); w.box(0, 4.9, -18.6, 5.4, 0.3, 0.4, '#23202b'); for (let i = 0; i < 4; i++) w.box(0, i * 0.175, -16.1 + (3 - i) * 0.28, 3, 0.18, 0.3, '#cbc0c6');
      // lanterns
      for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) { const z = 5 - i * 2.9, x = s * 2.75; if (Math.abs(z + 3.4) < 0.8) continue; w.cyl(x, 0, z, 0.05, 2.5, '#5a3a3a', { seg: 8 }); w.beam([x, 2.4, z], [x - s * 0.4, 2.4, z], 0.03, '#5a3a3a'); w.cyl(x - s * 0.4, 1.8, z, 0.17, 0.46, i % 2 ? '#ff5a3c' : '#fff0c4', { glow: true, seg: 14 }); w.cyl(x - s * 0.4, 2.26, z, 0.12, 0.05, '#23202b'); w.cyl(x - s * 0.4, 1.76, z, 0.12, 0.05, '#23202b'); w.round(x, z, 0.12); } }
      // stalls
      const stall = (x, z, s, cloth, text, body) => { const f = -s; w.box(x, 0, z, 1.0, 0.95, 2.7, body); w.box(x, 0.95, z, 1.15, 0.07, 2.85, '#d9a066'); for (const a of [-1.35, 1.35]) for (const b of [-0.5, 0.9]) w.beam([x + b * s, 0, z + a], [x + b * s, 2.5, z + a], 0.045, '#7a4522'); w.box(x + 0.2 * s, 2.45, z, 2.0, 0.09, 3.1, cloth, { rz: 0.16 * s }); w.sign(text, x + f * 0.72, 2.1, z, 2.7, 0.52, (f * PI) / 2, { bg: cloth, fg: '#fff', font: '%px Dela', size: 170, double: true }); w.block(x, z, 1.2, 2.9); };
      stall(-5.2, 1.6, -1, '#c8102e', 'ラーメン', '#8a4420'); stall(5.2, -0.6, 1, '#2f4a9a', '寿司', '#6a4a2a'); stall(-5.2, -6.6, -1, '#2f7a5a', 'お茶', '#8a5a34');
      for (const [x, z] of [[-5.1, 0.9], [-5.1, 1.7], [-5.1, 2.4]]) { w.cyl(x, 1.02, z, 0.13, 0.12, '#f4efe8', { top: 1.35 }); w.cyl(x, 1.13, z, 0.15, 0.02, '#e8a83a', { ink: false }); }
      for (let i = 0; i < 6; i++) { w.box(5.0, 1.02, -1.6 + i * 0.38, 0.22, 0.07, 0.13, '#fff'); w.box(5.0, 1.09, -1.6 + i * 0.38, 0.24, 0.05, 0.14, i % 2 ? '#ff7a5a' : '#e0304a'); }
      // vending machines
      for (const [i, z] of [[0, 4.6], [1, 5.7]]) { const c = i ? '#2a6fd0' : '#e02a34'; w.box(6.6, 0, z, 0.8, 1.95, 0.98, c); w.box(6.18, 0.85, z, 0.04, 0.9, 0.8, '#f4fbff', { glow: true }); for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) w.cyl(6.14, 0.9 + r * 0.28, z - 0.3 + k * 0.15, 0.045, 0.18, pick(R, ['#e02a34', '#f2b134', '#3f9a5a', '#fff', '#2a6fd0']), { seg: 8, ink: false }); w.block(6.6, z, 0.95, 1.05); }
      // sakura
      const sakura = (x, z, h) => { w.beam([x, 0, z], [x + 0.2, h * 0.55, z], 0.22, '#4a2f38', { top: 0.7 }); for (const [a, b] of [[-1, 0.3], [1, -0.2], [0.2, 1], [0, -1]]) { w.beam([x + 0.2, h * 0.5, z], [x + a * 1.2, h * 0.85, z + b * 1.1], 0.11, '#4a2f38', { top: 0.5 }); } for (let i = 0; i < 13; i++) w.ball(x + (R() - 0.5) * 3.4, h * (0.8 + R() * 0.36), z + (R() - 0.5) * 3.2, 0.65 + R() * 0.5, pick(R, ['#ffb7cb', '#ffa3bd', '#ffc9d8', '#f78fb0']), { seg: 0 }); w.round(x, z, 0.35); };
      sakura(-5.6, 5.8, 4.4); sakura(6.2, -5.4, 4.8); sakura(-6.4, -11.2, 5); sakura(6.6, -12.6, 4.6); sakura(-11, 0, 5.5); sakura(11.5, 2, 5.5); sakura(-12, -9, 6); sakura(12, -9, 6);
      for (let i = 0; i < 60; i++) { const a = PI + R() * PI, d = 30 + R() * 26, h = 5 + R() * 6; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) > 8) w.cyl(x, 0, z, h * 0.22, h, pick(R, ['#4f7a5a', '#5a8a62', '#46705a']), { seg: 7, top: 0, ink: false }); }
      const kimono = (o) => person(R, { skin: '#ffdcc4', hairColor: pick(R, ['#17131d', '#2b1d1a', '#d8d4dc']), outfit: 'robe', top: pick(R, ['#3a4f9a', '#c85a7a', '#2f7a6a', '#7a4a9a', '#d98a3a']), shirt: '#fff', belt: pick(R, ['#e9b84a', '#c8102e', '#f4efe8']), glasses: false, ...o });
      const L = (x, z, yaw, look, o = {}) => w.npc(x, z, yaw, look, o);
      L(-6.15, 1.6, PI / 2, { hair: 'buzz', outfit: 'tee', top: '#ffffff', apron: '#23202b', hat: 'band', hatColor: '#c8102e' }, { solid: false, lines: ['900円です。'] });
      L(-4.1, 1.2, -PI / 2, { hair: 'short', outfit: 'suit', top: '#2a2f45', seed: 6 }, { lines: ['これから会議なので。'] }); L(-4.1, 2.3, -PI / 2, kimono({ female: true }));
      L(6.15, -0.6, -PI / 2, { hair: 'bald', outfit: 'tee', top: '#ffffff', apron: '#2f4a9a', hat: 'band', hatColor: '#fff' }, { solid: false, lines: ['…おまかせで？'] }); L(4.1, -0.4, PI / 2, kimono({ female: false }));
      L(-0.6, -1.2, 0.9, kimono({ female: true, hair: 'bun' })); L(0.5, -1, -0.9, kimono({ female: true, hair: 'bun' }), { pose: 'talk' });
      L(0, -5.4, 0, { female: true, hair: 'bob', outfit: 'skirt', top: '#ffffff', bottom: '#2f4a9a', tights: '#23202b', seed: 12, scale: 0.85 }, { path: [[1.4, -5], [1.4, 4.6], [-1.4, 4.6], [-1.4, -5]], speed: 1.5, lines: ['遅刻しちゃう！'] });
      L(-6.15, -6.6, PI / 2, kimono({ female: true, hairColor: '#d8d4dc', hair: 'bun' }), { solid: false, lines: ['それはよかったねえ。'] }); L(-4, -6.3, -PI / 2, { hair: 'spiky', hairColor: '#d8d4dc', outfit: 'hoodie', top: '#f2b134', bottom: '#33476a' });
      L(5.2, 5.1, PI / 2, { hair: 'short', outfit: 'suit', top: '#4a4454', seed: 30, glasses: true }, { lines: ['100円ありますか？'] });
      L(0, -13.4, 0, kimono({ female: false, hair: 'buzz', top: '#ffffff', belt: '#7a4a9a' }), { pose: 'mourn', lines: ['神様もここに住んでいます。'] }); L(3.9, -12, -2.4, kimono({ female: false, hat: 'cone', hatColor: '#d9b36a' }), { lines: ['空港で見かけましたよ。'] });
      w.box(4.3, 0.42, -8.4, 0.5, 0.07, 1.6, '#8a5a34'); for (const s of [-0.65, 0.65]) w.box(4.3, 0, -8.4 + s, 0.4, 0.42, 0.1, '#6a4a2a'); w.block(4.3, -8.4, 0.5, 1.6); L(4.25, -8.4, -PI / 2, kimono({ female: false, hairColor: '#d8d4dc' }), { pose: 'doze', face: 'sleep', asleep: true, solid: false, lines: ['日本の夢を見てた…'] });
      w.petals('#ffc2d3', 130, 24);
      const twin = w.npc(0, -12.2, 0, TWIN_LOOK, { extra: true, hidden: true, points: 1 }); twin.char.group.visible = false; w.twin = twin;
    },
  },
];
export const LEVELS = SCENES.filter((l) => !l.off);
