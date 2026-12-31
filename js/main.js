import * as THREE from '../vendor/three.js';
import { World } from './world.js';
import { LEVELS } from './levels.js';
import { Character, PLAYER_LOOK } from './character.js';
import { Input } from './input.js';
import { damp, wrap, texture } from './geo.js';
import { unlock, setMuted, hush, sfx, speak, ambience, blocked, loadVoice, VOICES, TAKES } from './audio.js';
import { Stealth, NEAR, LOUD, MAX_HP } from './stealth.js';
import { drawCard, BACKDROPS, CARD_W, CARD_H } from './card.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(pointer: coarse)').matches;
const R_TAP = 3.8, R_FULL = 7, CHARGE = 0.85, COOLDOWN = 0.75, WAVE = 13;
const RANKS = ['Insufferable', 'Exhausting', 'A bit much'];

// ---------------------------------------------------------------- save file
const KEY = 'i-went-to-japan';
const save = { levels: {}, muted: false, voice: 'actually', said: 0, name: '', backdrop: 'fuji', invertX: false, invertY: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* private mode */ }
if (!VOICES.some((v) => v.id === save.voice)) save.voice = 'actually';
if (!save.said) save.said = Object.values(save.levels).reduce((n, l) => n + (l.brags || 0), 0);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* fine */ } };
const total = (except) => LEVELS.reduce((s, l) => s + (l.id === except ? 0 : save.levels[l.id]?.score || 0), 0);
const unlocked = (i) => i === 0 || !!save.levels[LEVELS[i - 1].id] || !!save.levels[LEVELS[i].id];

// ---------------------------------------------------------------- renderer
const canvas = $('view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { document.body.classList.add('nogl'); throw new Error('WebGL is unavailable'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.08, 220);
const sun = new THREE.DirectionalLight('#fff', 2), hemi = new THREE.HemisphereLight('#fff', '#888', 1), env = { sun, hemi };
sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.normalBias = 0.035; sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 46 }); scene.add(sun, sun.target, hemi);
let ratio = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- persistent actors
const player = new Character(PLAYER_LOOK); player.group.visible = false; scene.add(player.group);
const P = { x: 0, z: 0, vx: 0, vz: 0, yaw: Math.PI };
const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { fill: { value: 0.3 }, edge: { value: 1 }, r: { value: 1 } },
  vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec2 p; uniform float fill, edge, r; void main(){ float d = length(p); if(d > 1.0) discard; float w = .11 / r; float e = step(1.0 - w, d);
    gl_FragColor = vec4(mix(vec3(.72,.0,.045), vec3(1.0,.04,.08), e), mix(fill, edge, e));\n#include <colorspace_fragment>\n }`,
}));
disc.rotation.x = -Math.PI / 2; disc.position.y = 0.055; disc.renderOrder = 2; disc.visible = false; scene.add(disc);

// "!" and "+1" pops
const glyph = (t, fill, s = 170) => new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false, map: texture(256, 256, (g) => { g.font = `italic 900 ${s}px 'Barlow Condensed'`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#0d0b12'; g.strokeText(t, 128, 138); g.fillStyle = fill; g.fillText(t, 128, 138); }) });
let G; const pops = [];
function pop(kind, x, y, z, size = 0.5, life = 0.9) {
  let p = pops.find((q) => !q.s.visible); if (!p) { p = { s: new THREE.Sprite() }; p.s.renderOrder = 20; scene.add(p.s); pops.push(p); }
  Object.assign(p, { t: 0, life, y, size, kind }); p.s.material = G[kind]; p.s.position.set(x, y, z); p.s.visible = true; p.s.scale.setScalar(0.001);
}

// ---------------------------------------------------------------- game state
let W = null, L = null, idx = 0, state = 'boot', time = 0, clock = 0, brags = 0, got = 0, shown = 0, aired = false, wave = null, charge = -1, cool = 0, sayT = 0, chain = 0, doneT = 0, finale = null, camYaw = Math.PI, camPitch = 0.16, lookIdle = 9, shake = 0, punch = 0, queue = [], feed = 0, moved = 0, hintStep = 0, replies = [], camDist = 3.2, resultInfo = null, spy = null, sneak = false, falls = 0, downT = 0, stepT = 0, firstSay = true;
const reach = () => (spy ? [NEAR, LOUD] : [R_TAP, R_FULL]);
const twinVoice = () => (save.voice === 'professor' ? 'squeaker' : 'professor');
const people = () => W.npcs.filter((n) => !n.extra);

function load(i) {
  W?.dispose(); idx = i; L = LEVELS[i]; const w = (W = new World(scene)); L.build(w); spy = L.stealth ? new Stealth(w, { pop: (k, n) => pop(k, n.x, heightOf(n) + 0.1, n.z, 0.75, 1.1), hit, heal: hearts }) : null; w.finish();
  sneak = false; $('sneak').setAttribute('aria-pressed', 'false'); falls = downT = 0; player.sneaking = false; player.bones.root.rotation.x = player.lift = 0; document.body.classList.toggle('stealth', !!spy); document.body.classList.remove('sneaking', 'spotted'); hearts(MAX_HP); if (L.twinVoice || L.finale) loadVoice(twinVoice());
  const e = L.env; sun.color.set(e.sun); sun.intensity = e.sunI; hemi.color.set(e.sky); hemi.groundColor.set(e.ground); hemi.intensity = e.hemi;
  scene.fog = new THREE.Fog(e.fog[0], e.fog[1], e.fog[2]); scene.background = new THREE.Color(e.clear || e.fog[0]);
  time = brags = got = chain = doneT = sayT = cool = shake = punch = feed = 0; aired = false; wave = null; charge = -1; finale = null; queue = []; lookIdle = 9;
  pops.forEach((p) => (p.s.visible = false)); replies.forEach((r) => r.el.remove()); replies = []; disc.visible = false; $('live').classList.remove('on'); $('bubble').classList.remove('on'); $('twin').classList.remove('on'); document.body.classList.remove('saying');
  Object.assign(P, { x: w.spawn.x, z: w.spawn.z, vx: 0, vz: 0, yaw: w.spawn.yaw }); camYaw = w.spawn.yaw; camPitch = 0.16; player.pose = 'idle'; player.setFace('calm'); player.snap = true; player.speed = 0; player.group.visible = true;
  shown = total(L.id); ambience(L.mood); camSnap = true;
}
let camSnap = true;

function start(i) {
  show(null); load(i); state = 'play'; input.active = true; canvas.focus({ preventScroll: true }); $('hud').hidden = false; hud(true);
  $('brief-name').textContent = L.title_ja || L.name; $('brief').lang = $('count').lang = $('par').lang = L.lang || 'en'; $('brief-text').textContent = L.brief; const b = $('brief'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  hintStep = i === 0 && !save.levels[LEVELS[0].id] ? 1 : spy ? 3 : 0; moved = 0; hint();
  if (phone && !soundTold) { soundTold = true; setTimeout(() => { if (state === 'play') toast(save.muted ? 'Sound is off. Turn it on from the pause menu.' : blocked() ? 'Your browser is blocking the sound. Tap anywhere to start it.' : 'Can’t hear anything? Turn your volume up.', 4); }, 6500); } else if (save.muted && !soundTold) { soundTold = true; toast('Sound is off. Turn it on from the pause menu.', 4); }
  grabPointer();
}
let soundTold = false;
function grabPointer() { if (input.mode === 'keys' && matchMedia('(any-pointer: fine)').matches) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* optional */ } }
function hint(text) {
  const el = $('hint'), m = input.mode;
  if (text === undefined && hintStep === 1) text = { keys: 'Walk with W A S D. Look with the mouse.', touch: 'Walk with the circle. Drag anywhere on the right to look.', pad: 'Left stick to walk, right stick to look.' }[m];
  if (text === undefined && hintStep === 2) text = { keys: 'Press E near people. Hold it to say it louder.', touch: 'Tap “I went to Japan” near people. Hold it to say it louder.', pad: 'Press A near people. Hold it to say it louder.' }[m];
  if (text === undefined && hintStep === 3) text = { keys: 'Press C to sneak. Stay out of their sight, get close, then press E.', touch: 'Tap Sneak. Stay out of their sight, get close, then tell them.', pad: 'Press B to sneak. Stay out of their sight, get close, then press A.' }[m];
  el.textContent = text || ''; el.classList.toggle('on', !!text);
}

// ---------------------------------------------------------------- saying it
function sayDown() { if (state !== 'play' || cool > 0 || finale || downT) return; charge = 0; }
function sayUp(cancel) {
  if (charge < 0) return; const power = Math.min(1, charge / CHARGE); charge = -1; if (cancel || state !== 'play') { disc.visible = false; return; }
  brags++; save.said++; store(); cool = COOLDOWN; chain = 0; sayT = 1.5 + power * 0.5; const live = W.zone && Math.hypot(P.x - W.zone.x, P.z - W.zone.z) < W.zone.r + 0.15;
  wave = { x: P.x, z: P.z, r: 0.3, max: reach()[0] + (reach()[1] - reach()[0]) * power, full: power >= 1, seen: new Set() };
  player.pose = power >= 1 ? 'shout' : 'talk'; player.setFace(power >= 1 ? 'shock' : 'happy'); P.yaw = live ? 0 : camYaw + 1.15; punch = 0.5 + power; if (!calm) shake = power * 0.5;
  const take = power >= 1 ? 'x' : firstSay || spy || Math.random() < 0.4 ? 'a' : 'bcd'[Math.floor(Math.random() * 3)]; firstSay = false; $('bubble-text').textContent = TAKES[take][L.lang === 'ja' ? 1 : 0]; $('bubble').lang = L.lang || 'en'; const b = $('bubble'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); b.classList.toggle('loud', power >= 1);
  navigator.vibrate?.(power >= 1 ? [20, 30, 60] : 18); sfx.say(power); speak(save.voice, take, { gain: spy && power < 1 ? 0.7 : 0.95 + power * 0.35 }); if (spy && power > 0.5) spy.noise(P.x, P.z, 13); if (hintStep === 3 && told()) { hintStep = 0; hint(); } if (hintStep === 2 && brags >= 2) { hintStep = 0; hint(); }
  document.body.classList.add('saying'); if (time > 1.5) $('brief').classList.remove('on'); if (hintStep === 1) { hintStep = 2; hint(); }
  if (live) broadcast();
}
function broadcast() {
  feed = 6; $('live').classList.add('on'); if (aired) return; aired = true; got += 100000; sfx.live(); const b = $('bonus'); b.textContent = '+100K'; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); W.zone.spot.material.opacity = 0.45;
}
function heightOf(n) { return n.py ?? (n.y ?? 0) + (['sit', 'doze', 'kneel'].includes(n.char?.pose) ? 1.62 : 2.02) * (n.look?.scale || n.char?.look.scale || 1); }
function tell(n) {
  n.told = true; const react = L.react || {}, pts = react.points ?? n.points, ch = n.char, x = n.cx ?? n.x, z = n.cz ?? n.z, y = n.char ? heightOf(n) : n.y + 0.4;
  pop(pts ? 'bang' : 'dots', x, y, z, 0.62); sfx.heard(chain++); queue.push([0.6, () => { if (pts) { got += pts; pop('plus', x, y, z, 0.52); } else { pop('zero', x, y, z, 0.52); sfx.plusZero(); } }]);
  if (n.guard && spy) spy.disarm(n);
  if (n.secret) { got += 0; toast(n.secret); n.onTold?.(); return; }
  if (ch) {
    ch.hop = react.pose ? 0 : 1; n.wasAsleep = n.asleep; ch.setFace('shock'); queue.push([0.8, () => ch.setFace(react.face || (Math.random() < 0.75 ? 'happy' : 'shock'))]);
    const base = n.basePose; ch.pose = n.toldPose || (base === 'umbrella' ? 'umbrella' : base === 'sit' || base === 'doze' ? 'sit' : react.pose || (Math.random() < 0.55 ? 'amazed' : 'cheer'));
    if (!n.toldPose && !['umbrella', 'sit'].includes(ch.pose)) queue.push([2.6 + Math.random() * 1.5, () => (ch.pose = 'idle')]);
  }
  n.onTold?.();
  if (Math.random() < 0.5 || people().length - told() < 3) queue.push([0.75 + Math.random() * 0.5, () => reply(n)]);
}
const told = () => people().filter((n) => n.told).length;
function reply(n) {
  if (state !== 'play' || replies.length >= (innerWidth < 700 ? 2 : 3)) return; const pool = n.lines || L.lines; let t = pool[Math.floor(Math.random() * pool.length)]; if (replies.some((r) => r.el.textContent === t)) { t = L.lines.find((s) => !replies.some((r) => r.el.textContent === s)); }
  const el = document.createElement('div'); el.className = 'reply'; el.lang = L.lang || 'en'; el.textContent = t; $('floats').append(el); replies.push({ el, n, t: 2.4 });
}
let toastT = 0; function toast(t, s = 2.6) { $('toast').lang = /[ぁ-ん]/.test(t) ? 'ja' : 'en'; $('toast').textContent = t; $('toast').classList.add('on'); document.body.classList.add('toasting'); toastT = s; }
function untoast() { toastT = 0; $('toast').classList.remove('on'); document.body.classList.remove('toasting'); }

// ---------------------------------------------------------------- getting shot
function hearts(n) { $('hp').hidden = !spy && !L?.stealth; [...$('hp').children].forEach((c, i) => c.classList.toggle('off', i >= n)); }
function hit(hp) { hearts(hp); sfx.hurt(); navigator.vibrate?.(60); if (!calm) shake = 1; const h = $('hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); if (hp <= 0 && !downT) { downT = 0.001; falls++; charge = -1; disc.visible = false; player.setFace('shock'); player.pose = 'idle'; player.sneaking = false; sfx.down(); } }
function setRun(on) { input.running = on; $('run').setAttribute('aria-pressed', String(on)); if (on && sneak) setSneak(false); }
function setSneak(on) { if (state !== 'play') return; sneak = on; if (on) setRun(false); player.sneaking = on; document.body.classList.toggle('sneaking', on); $('sneak').setAttribute('aria-pressed', String(on)); }
function getUp() { downT = 0; spy.respawn(); hearts(MAX_HP); setSneak(false); Object.assign(P, { x: W.spawn.x, z: W.spawn.z, vx: 0, vz: 0, yaw: W.spawn.yaw }); camYaw = W.spawn.yaw; camPitch = 0.16; camSnap = true; player.bones.root.rotation.x = player.lift = 0; player.setFace('calm'); player.snap = true; queue = queue.filter((q) => q[0] < 0.7); wave = null; disc.visible = false; $('bubble').classList.remove('on'); document.body.classList.remove('saying', 'spotted'); show(null); state = 'play'; input.active = true; grabPointer(); }

// ---------------------------------------------------------------- simulation
function collide(o, r) {
  for (let k = 0; k < 2; k++) {
    for (const b of W.boxes) {
      const cx = Math.max(b.x0, Math.min(b.x1, o.x)), cz = Math.max(b.z0, Math.min(b.z1, o.z)); let dx = o.x - cx, dz = o.z - cz; const d = Math.hypot(dx, dz);
      if (d === 0) { const e = [[o.x - b.x0, -1, 0], [b.x1 - o.x, 1, 0], [o.z - b.z0, 0, -1], [b.z1 - o.z, 0, 1]].sort((p, q) => p[0] - q[0])[0]; o.x += e[1] * (e[0] + r); o.z += e[2] * (e[0] + r); } else if (d < r) { o.x += (dx / d) * (r - d); o.z += (dz / d) * (r - d); }
    }
    const push = (x, z, q) => { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz), m = q + r; if (d < m) { const s = d || 1; o.x += (d ? dx / s : 1) * (m - d); o.z += (d ? dz / s : 0) * (m - d); } };
    for (const c of W.circles) push(c.x, c.z, c.r); for (const n of W.npcs) if ((n.solid !== false || (n.guard && !n.light)) && !n.hidden) push(n.x, n.z, n.radius * (n.char.look.scale || 1));
    const b = W.bounds; o.x = Math.max(b.x0, Math.min(b.x1, o.x)); o.z = Math.max(b.z0, Math.min(b.z1, o.z));
  }
}

function stepNpcs(dt) {
  for (const n of W.npcs) {
    const c = n.char; if (n.hidden) continue; if (n.guard && !n.told) { c.update(dt); c.group.visible = state !== 'play' || Math.hypot(camera.position.x - n.x, camera.position.z - n.z) > 0.8; continue; } c.speed = 0;
    if (n.path && !n.told) {
      n.pi ??= 0; const [tx, tz] = n.path[n.pi], dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz), near = Math.hypot(P.x - n.x, P.z - n.z) < 0.75 && state === 'play';
      if (d < 0.15) n.pi = (n.pi + 1) % n.path.length; else if (!near) { const s = Math.min(d, n.speed * dt); n.x += (dx / d) * s; n.z += (dz / d) * s; c.speed = n.speed; c.turn(Math.atan2(dx, dz), 8, dt); }
      c.group.position.x = n.x; c.group.position.z = n.z;
    } else if (n.told && !n.patient) {
      const a = Math.atan2(P.x - n.x, P.z - n.z), seated = ['sit', 'kneel'].includes(c.pose), off = wrap(a - (seated ? n.yaw : c.yaw));
      if (seated) { c.headYaw = damp(c.headYaw || 0, Math.max(-1.15, Math.min(1.15, off)), 6, dt); c.yaw = damp(c.yaw, n.yaw + Math.max(-0.5, Math.min(0.5, off * 0.4)), 5, dt); } else c.turn(a, 7, dt);
    } else if (!n.asleep && !n.lying) { const d = Math.hypot(P.x - n.x, P.z - n.z), off = wrap(Math.atan2(P.x - n.x, P.z - n.z) - c.yaw); c.headYaw = damp(c.headYaw || 0, d < 2.6 && Math.abs(off) < 1.5 ? off * 0.6 : 0, 5, dt); }
    c.update(dt); c.group.visible = state !== 'play' || Math.hypot(camera.position.x - n.x, camera.position.z - n.z) > 0.8;
  }
}

function stepWave(dt) {
  if (!wave) return; wave.r += WAVE * dt * (1.05 - 0.4 * (wave.r / wave.max)); const r = Math.min(wave.r, wave.max);
  for (const n of [...people(), ...W.targets]) {
    if (n.told || wave.seen.has(n)) continue; const d = Math.hypot((n.cx ?? n.x) - wave.x, (n.cz ?? n.z) - wave.z); if (d > r) continue; if (n.reach && d > n.reach) continue;
    wave.seen.add(n); if (n.guard && n.st === 'alert' && n.lost < 0.7) { toast('Too busy shooting to listen. Hide, then catch them round the corner.', 3); continue; } if ((n.asleep || n.full) && !wave.full) { if (n.asleep) { pop('zzz', n.cx ?? n.x, heightOf(n), n.cz ?? n.z, 0.7, 1.3); sfx.snore(); toast(L.lang === 'ja' ? 'ぐっすり寝ています。長押しで大声を。' : 'Fast asleep. Hold it and say it louder.'); } continue; } tell(n);
  }
  disc.position.x = wave.x; disc.position.z = wave.z; disc.scale.setScalar(r); const k = Math.max(0, 1 - Math.max(0, wave.r - wave.max) / 3.2);
  disc.material.uniforms.r.value = r; disc.material.uniforms.fill.value = 0.34 * k; disc.material.uniforms.edge.value = k; disc.visible = k > 0; if (k <= 0) wave = null;
}

function stepFinale(dt) {
  const f = finale, n = W.twin, c = n.char; f.t += dt; const dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz);
  if (!f.said) { if (d > 2.1) { const s = Math.min(d, 3.4 * dt); n.x += (dx / d) * s; n.z += (dz / d) * s; c.speed = 3.4; } c.group.position.set(n.x, 0, n.z); c.turn(Math.atan2(dx, dz), 9, dt); P.yaw = Math.atan2(-dx, -dz); camYaw += wrap(Math.atan2(-dx, -dz) + 0.35 - camYaw) * (1 - Math.exp(-2.5 * dt)); if (d <= 2.15 && f.t > 0.8) { f.said = 0.001; c.pose = 'talk'; c.setFace('happy'); speak(twinVoice(), 'a', { rate: 0.94 }); $('twin').firstElementChild.textContent = TAKES.a[1]; $('twin').lang = 'ja'; $('twin').classList.add('on'); player.setFace('shock'); pop('bang', P.x, 2.05, P.z, 0.62); queue.push([1.1, () => { got += 1; pop('plus', P.x, 2.05, P.z, 0.6); sfx.heard(0); player.setFace('sad'); }]); } }
  else { f.said += dt; if (f.said > 4) { finale = null; finish(); } }
}

function tick(dt) {
  clock += dt; for (const q of [...queue]) if ((q[0] -= dt) <= 0) { queue.splice(queue.indexOf(q), 1); q[1](); }
  if (state === 'play') {
    time += dt; cool = Math.max(0, cool - dt); const [lx, ly] = input.takeLook(); if (lx || ly) lookIdle = 0; else lookIdle += dt; camYaw -= save.invertX ? -lx : lx; camPitch = Math.max(-0.12, Math.min(0.95, camPitch + (save.invertY ? -ly : ly)));
    const m = finale || downT ? { x: 0, y: 0 } : input.move, l = Math.hypot(m.x, m.y); if (charge >= 0) { charge += dt; }
    if (m.run && sneak && l > 0.5 && input.mode === 'keys') setSneak(false);
    const sp = (sneak ? 1.95 : m.run ? 5.2 : 3.3) * (charge >= 0 ? 0.5 : 1) * (sayT > 0.9 ? 0.25 : 1), fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const tx = (fx * m.y - fz * m.x) * sp, tz = (fz * m.y + fx * m.x) * sp; P.vx = damp(P.vx, tx, 12, dt); P.vz = damp(P.vz, tz, 12, dt); const ox = P.x, oz = P.z; P.x += P.vx * dt; P.z += P.vz * dt; collide(P, 0.3);
    const v = Math.hypot(P.x - ox, P.z - oz) / Math.max(dt, 1e-4); player.speed = damp(player.speed, l > 0.05 ? v : 0, 14, dt); moved += v * dt;
    if (l > 0.08 && sayT < 0.9) { P.yaw = Math.atan2(tx, tz); if (lookIdle > 0.9) camYaw -= m.x * Math.min(1, l) * 1.25 * dt; }
    if (hintStep === 1 && moved > 2.5) { hintStep = 2; hint(); }
    if (sayT > 0) { sayT -= dt; if (sayT <= 0) { player.pose = 'idle'; player.setFace('calm'); $('bubble').classList.remove('on'); document.body.classList.remove('saying'); } }
    if (charge >= 0) { const r = reach()[0] + (reach()[1] - reach()[0]) * Math.min(1, charge / CHARGE); wave = null; disc.visible = charge > 0.12; disc.position.x = P.x; disc.position.z = P.z; disc.scale.setScalar(r); const u = disc.material.uniforms; u.r.value = r; u.fill.value = charge >= CHARGE ? 0.2 + Math.sin(clock * 24) * 0.06 : 0.12; u.edge.value = 0.85; }
    if (downT) { downT += dt; player.bones.root.rotation.x = -Math.PI / 2 * Math.min(1, downT * 3.2) ** 2; player.lift = 0.2 * Math.min(1, downT * 3.2); camPitch = damp(camPitch, 0.8, 4, dt); if (downT > 1.7) { downT = 0; state = 'down'; $('hud').hidden = false; show('fail'); $('fail-n').textContent = told() ? `${told()} of ${people().length} soldiers are still on your side.` : 'Guards who are shooting won’t listen. Sneak up from behind.'; } }
    if (spy) { spy.update(dt, { x: P.x, z: P.z, speed: player.speed, sneak }, !downT && told() < people().length); if (spy.alert !== document.body.classList.contains('spotted')) { document.body.classList.toggle('spotted', spy.alert); ambience(spy.alert ? 'spotted' : L.mood); } if (player.speed > 3.6 && (stepT -= dt) < 0) { stepT = 0.28; sfx.step(); } }
    const all = told() === people().length;
    if (finale) stepFinale(dt); else if (all && (!W.zone || aired)) { doneT += dt; if (doneT > 1.9) { if (W.twin && W.twin.hidden) { W.twin.hidden = false; W.twin.char.group.visible = true; W.twin.z = Math.max(W.bounds.z0 + 1, P.z - 9); W.twin.x = Math.abs(P.x) < 5 ? P.x * 0.5 : P.x * 0.7; finale = { t: 0, said: 0 }; W.twin.radius = 0; } else finish(); } }
    else if (all && W.zone && !aired) { if (!W.nagged) { W.nagged = true; toast('The whole country is still in the dark. Stand in the red circle.', 5); } }
  } else if (state === 'title') { if ((sayT -= dt) < 0) { sayT = 4.6; player.pose = 'talk'; player.setFace('happy'); } else if (sayT < 1.8) { player.pose = 'idle'; player.setFace('calm'); } }
  stepWave(dt); stepNpcs(dt);
  player.turn(P.yaw, 11, dt); player.group.position.set(P.x, 0, P.z); player.update(dt);
  for (const f of W.ticks) f(dt, clock, P, env);
  for (const p of pops) if (p.s.visible) { p.t += dt; const k = p.t / p.life; if (k >= 1) { p.s.visible = false; continue; } const s = p.size * Math.min(1, p.t * 11) * (1 + Math.max(0, 0.3 - p.t) * 1.2) * (k > 0.8 ? (1 - k) * 5 : 1); p.s.scale.set(s, s, 1); p.s.position.y = p.y + 0.12 + k * (p.kind === 'bang' ? 0.12 : 0.5); }
  const target = total(L.id) + got; if (Math.abs(target - shown) > 0.5) { const d = target - shown; shown = d > 60 ? shown + Math.max(1, d * (1 - Math.exp(-3.6 * dt)), 9000 * dt) : target; if (shown > target) shown = target; if (d > 60) sfx.tally(); } else shown = target;
  if (feed > 0 && (feed -= dt) <= 0) { W.screen.material.map = W.screenIdle; $('live').classList.remove('on'); }
  if (toastT > 0 && (toastT -= dt) <= 0) untoast();
  moveCamera(dt); hud(); floats(dt);
  sun.target.position.set(P.x, 0, P.z - 2); sun.position.set(P.x + L.env.dir[0] * 1.6, L.env.dir[1] * 1.6, P.z - 2 + L.env.dir[2] * 1.6);
}

const cp = new THREE.Vector3(), ct = new THREE.Vector3();
function moveCamera(dt) {
  const tall = camera.aspect < 0.8; punch = damp(punch, 0, 4, dt); shake = damp(shake, 0, 5, dt);
  let fov = tall ? 66 : 52;
  if (state === 'title') {
    const sway = calm ? 0 : Math.sin(clock * 0.35) * 0.18; fov = tall ? 58 : 44;
    if (tall) { cp.set(P.x + 0.35 + sway, 1.35, P.z + 3.5); ct.set(P.x, 1.42, P.z); } else { cp.set(P.x - 1.05 + sway, 1.4, P.z + 3.3); ct.set(P.x - 1.25, 1.24, P.z); }
    camera.position.copy(cp); camera.lookAt(ct);
  } else {
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), side = tall ? 0.22 : 0.52, want = tall ? 3.5 : 2.95, cy = Math.cos(camPitch), tx = P.x + fz * side, tz = P.z - fx * side, ty = tall ? 1.5 : 1.42, b = W.bounds; let d = want;
    for (let q = 0.4; q <= want; q += 0.2) { const x = tx - fx * q * cy, z = tz - fz * q * cy, y = ty + Math.sin(camPitch) * q; if (x < b.x0 - 0.45 || x > b.x1 + 0.45 || z < b.z0 - 0.45 || z > b.z1 + 0.6 || W.boxes.some((k) => y < (k.h > 1.2 ? k.h : 1.1) && x > k.x0 - 0.1 && x < k.x1 + 0.1 && z > k.z0 - 0.1 && z < k.z1 + 0.1)) { d = Math.max(0.55, q - 0.25); break; } }
    camDist = camSnap ? d : damp(camDist, d, d < camDist ? 16 : 4, dt); const y = Math.max(0.25, ty + Math.sin(camPitch) * camDist);
    ct.set(tx, ty, tz); cp.set(tx - fx * camDist * cy, y, tz - fz * camDist * cy); const k = camSnap ? 1 : 1 - Math.exp(-22 * dt); camera.position.lerp(cp, k); camera.lookAt(camera.position.x + fx * cy, camera.position.y - Math.sin(camPitch), camera.position.z + fz * cy);
    if (shake > 0.01) { camera.position.x += Math.sin(clock * 71) * shake * 0.05; camera.position.y += Math.sin(clock * 83) * shake * 0.05; } fov -= punch * (calm ? 0 : 4.5); camSnap = false;
  }
  if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
}

// ---------------------------------------------------------------- HUD
const v3 = new THREE.Vector3(), map = $('map').getContext('2d'); let lastScore = '', lastSub = '';
function place(el, x, y, z, pad = 0) {
  v3.set(x, y, z).project(camera); if (v3.z > 1) { el.style.visibility = 'hidden'; return false; } let sx = (v3.x * 0.5 + 0.5) * innerWidth, sy = (-v3.y * 0.5 + 0.5) * innerHeight;
  if (pad) { const w = el.offsetWidth / 2 + pad; sx = Math.max(w, Math.min(innerWidth - w, sx)); sy = Math.max(el.offsetHeight + 96, sy); }
  if (el.className === 'reply') { // never cover what the player is saying, or another reply
    const w = el.offsetWidth / 2, h = el.offsetHeight; for (const o of [sayT > 0 && $('bubble'), ...replies.map((r) => r.el)]) { if (o === el) break; if (o && o.px !== undefined && Math.abs(o.px - sx) < w + o.offsetWidth / 2 + 10 && Math.abs(o.py - o.offsetHeight / 2 - sy + h / 2) < (h + o.offsetHeight) / 2 + 8) sy = o === $('bubble') ? o.py + h + 26 : o.py - o.offsetHeight - 10; }
  }
  el.px = sx; el.py = sy; el.style.visibility = 'visible'; el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`; return true;
}
function floats(dt) {
  if (sayT > 0 && state === 'play') place($('bubble'), P.x, 1.93 - (player.crouch || 0) * 0.42, P.z, 12); if (finale?.said) place($('twin'), W.twin.x, 1.93, W.twin.z, 12);
  for (const r of [...replies]) { r.t -= dt; if (r.t <= 0 || state !== 'play') { r.el.remove(); replies.splice(replies.indexOf(r), 1); } else { const on = place(r.el, r.n.cx ?? r.n.x, heightOf(r.n) - 0.12, r.n.cz ?? r.n.z, 8); r.el.style.opacity = on ? Math.min(1, r.t * 4) : 0; } }
  const near = state === 'play' && charge < 0 && cool <= 0 && sayT <= 0.3 && !finale && (W.npcs.some((n) => !n.told && !n.extra && Math.hypot((n.cx ?? n.x) - P.x, (n.cz ?? n.z) - P.z) < reach()[0]) || (W.zone && !aired && Math.hypot(P.x - W.zone.x, P.z - W.zone.z) < W.zone.r));
  $('prompt').classList.toggle('on', near && input.mode !== 'touch'); $('say').classList.toggle('ready', near); if (near && input.mode !== 'touch') { $('prompt-key').textContent = input.mode === 'pad' ? 'A' : 'E'; const fx = Math.sin(camYaw), fz = Math.cos(camYaw); place($('prompt'), P.x + fz * 0.62, 1.55, P.z - fx * 0.62); }
}
function hud(force) {
  if ($('hud').hidden) return; const s = fmt(shown); if (s !== lastScore || force) { $('score').textContent = s; lastScore = s; }
  const n = told(), all = people().length, sub = L.count ? L.count(n, all) : `${n} of ${all} ${L.who} know`; const key = sub + brags; if (key !== lastSub || force) { $('count').textContent = sub; $('par').textContent = L.times ? L.times(brags, L.par) : `Times said: ${brags} (par ${L.par})`; lastSub = key; }
  $('charge').style.setProperty('--c', charge < 0 ? 0 : Math.min(1, charge / CHARGE));
  // radar
  const S = 168, c = S / 2, k = c / 13; map.clearRect(0, 0, S, S); map.save(); map.beginPath(); map.arc(c, c, c - 3, 0, 7); map.fillStyle = '#0d0b12'; map.fill(); map.clip(); map.strokeStyle = 'rgba(255,255,255,.16)'; map.lineWidth = 2; for (const r of reach()) { map.beginPath(); map.arc(c, c, r * k, 0, 7); map.stroke(); }
  const a = Math.PI - camYaw, cs = Math.cos(a), sn = Math.sin(a), to = (x, z) => { const dx = x - P.x, dz = z - P.z; return [c + (dx * cs + dz * sn) * k, c + (dz * cs - dx * sn) * k]; };
  if (W.zone) { const [x, y] = to(W.zone.x, W.zone.z); map.fillStyle = aired ? 'rgba(200,16,46,.35)' : '#c8102e'; map.beginPath(); map.arc(x, y, W.zone.r * k, 0, 7); map.fill(); }
  if (spy) { for (const n of spy.guards) { if (n.told) continue; map.fillStyle = n.st === 'alert' ? 'rgba(255,28,60,.6)' : n.meter > 0.3 ? 'rgba(255,150,40,.55)' : 'rgba(255,225,110,.36)'; map.beginPath(); if (n.light) { const [x, y] = to(n.light.x, n.light.z); map.arc(x, y, n.light.r * k, 0, 7); } else if (n.fan) { map.moveTo(...to(n.x, n.z)); for (const [x, z] of n.fan) map.lineTo(...to(x, z)); } map.fill(); } map.fillStyle = 'rgba(150,170,215,.4)'; for (const b of W.boxes) { map.beginPath(); for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]) map.lineTo(...to(x, z)); map.fill(); } }
  if (disc.visible) { const [x, y] = to(disc.position.x, disc.position.z); map.strokeStyle = '#ff1c3c'; map.lineWidth = 4; map.beginPath(); map.arc(x, y, disc.scale.x * k, 0, 7); map.stroke(); }
  for (const pass of [1, 0]) for (const n of people()) { if (n.told !== !!pass) continue; let [x, y] = to(n.cx ?? n.x, n.cz ?? n.z); const dx = x - c, dy = y - c, d = Math.hypot(dx, dy), m = c - 11; if (d > m) { if (n.told) continue; x = c + (dx / d) * m; y = c + (dy / d) * m; } map.fillStyle = n.told ? '#ffe14a' : '#fff'; map.beginPath(); map.arc(x, y, n.told ? 4.6 : 5.6, 0, 7); map.fill(); }
  map.fillStyle = '#ff1c3c'; map.beginPath(); map.moveTo(c, c - 11); map.lineTo(c + 8, c + 9); map.lineTo(c, c + 4); map.lineTo(c - 8, c + 9); map.fill(); map.restore();
}

// ---------------------------------------------------------------- screens
const SCREENS = ['title', 'passport', 'result', 'pause', 'card', 'voices', 'settings', 'fail'];
function show(id) { for (const s of SCREENS) $(s).hidden = s !== id; document.body.dataset.screen = id || 'play'; untoast(); if (id) { input.active = false; input.reset(); if (document.pointerLockElement) document.exitPointerLock(); $(id).querySelector('[data-first]')?.focus({ preventScroll: true }); } }
function title() {
  load(0); state = 'title'; $('hud').hidden = true; Object.assign(P, { ...LEVELS[0].title, yaw: 0 }); player.yaw = 0; player.pose = 'talk'; player.setFace('happy'); sayT = 3; show('title');
  const next = LEVELS.findIndex((l) => !save.levels[l.id]); $('play').textContent = next === 0 ? 'Tell everyone' : next < 0 ? 'Tell them again' : 'Keep telling people'; $('play').onclick = () => { go(() => (next < 0 ? passport() : start(next))); }; $('to-passport').hidden = next === 0;
}
const go = (f) => { unlock(); sfx.tap(); f(); };
function stampHTML(l, s, fresh) { return `<span class="stamp r${s.rank}${fresh ? ' fresh' : ''}"><b lang="ja">${l.kanji}</b><i>${RANKS[s.rank]}</i></span>`; }
function passport() {
  if (state !== 'title') { load(0); state = 'title'; Object.assign(P, { ...LEVELS[0].title, yaw: 0 }); player.yaw = 0; } $('hud').hidden = true;
  $('grid').classList.toggle('seven', LEVELS.length === 7); $('grid').replaceChildren(...LEVELS.map((l, i) => { const s = save.levels[l.id], b = document.createElement('button'), open = unlocked(i); b.className = 'visa' + (s ? ' done' : ''); b.disabled = !open; if (!s && open) b.dataset.first = ''; b.innerHTML = `<span class="slot">${s ? stampHTML(l, s) : ''}</span><strong>${l.name}</strong><small>${s ? `${fmt(s.score)} told in ${s.brags} ${s.brags === 1 ? 'go' : 'goes'}` : open ? 'Nobody knows yet' : 'Finish the one before'}</small>`; b.onclick = () => go(() => start(i)); return b; }));
  $('grand').textContent = fmt(total()); $('grand').nextSibling.textContent = total() === 1 ? ' person knows' : ' people know'; show('passport');
}
function finish() {
  state = 'result'; const slips = brags + falls, rank = slips <= L.par ? 0 : slips <= L.par + 2 ? 1 : 2, prev = save.levels[L.id], run = { score: got, rank, brags, time: Math.round(time) };
  if (!prev || rank < prev.rank || (rank === prev.rank && (got > prev.score || (got === prev.score && brags < prev.brags)))) save.levels[L.id] = { ...run, score: Math.max(got, prev?.score || 0) }; else if (got > prev.score) prev.score = got; store();
  resultInfo = run; const last = idx === LEVELS.length - 1; $('hud').hidden = true; $('r-stamp').innerHTML = stampHTML(L, run, true); $('r-name').textContent = L.done; document.body.classList.remove('spotted');
  $('r-text').textContent = last ? `${people().length} ${L.who} told, none impressed. Then somebody told you.` : `You told ${fmt(got)} people. You said it ${brags} ${brags === 1 ? 'time' : 'times'} in ${run.time} seconds. Par is ${L.par}.${falls ? ` You were shot ${falls === 1 ? 'once' : falls + ' times'}, which counts.` : ''}`;
  $('r-tip').textContent = rank === 0 || last ? '' : `Say it ${L.par} times or fewer to be truly insufferable. Holding it reaches further.`; $('r-total').textContent = fmt(total()); $('r-total').nextSibling.textContent = `${total() === 1 ? ' person knows' : ' people know'} in total`;
  $('next').textContent = last ? 'Share with friends' : `Next: ${LEVELS[idx + 1].name.toLowerCase().replace('japan', 'Japan')}`; $('next').onclick = () => (last ? go(cardScreen) : go(() => start(idx + 1))); $('share').hidden = last; show('result'); setTimeout(() => { sfx.stamp(); navigator.vibrate?.(40); }, calm ? 0 : 330); if (last) sfx.gong();
}
// ---------------------------------------------------------------- the card
let hero = null, cardBlob = null, cardJob = 0, cardBack = 'title';
function portrait() { // the star of the show, rendered on a transparent background
  if (hero) return hero; const w = 760, h = 1000, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(25, w / h, 0.1, 20), c = new Character(PLAYER_LOOK), rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
  c.pose = 'card'; c.yaw = -0.16; c.setFace('happy'); c.update(0.01); const d = new THREE.DirectionalLight('#fff4e6', 2.3); d.position.set(-3, 4, 5); sc.add(c.group, d, new THREE.HemisphereLight('#d8ccff', '#a88aa0', 1.5)); cam.position.set(0, 1.42, 4.05); cam.lookAt(0, 1.28, 0);
  const col = new THREE.Color(), was = renderer.getClearAlpha(); renderer.getClearColor(col); renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.setClearColor(col, was);
  const lut = Uint8ClampedArray.from({ length: 256 }, (_, i) => { const v = i / 255; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); }); hero = document.createElement('canvas'); hero.width = w; hero.height = h; const g = hero.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, al = px[i + 3] || 1; for (let k = 0; k < 3; k++) im.data[o + k] = lut[Math.min(255, Math.round((px[i + k] * 255) / al))]; im.data[o + 3] = px[i + 3]; }
  g.putImageData(im, 0, 0); rt.dispose(); c.dispose(); return hero;
}
const siteURL = () => location.href.split(/[?#]/)[0].replace(/index\.html$/, '');
function makeCard() {
  const job = ++cardJob, c = drawCard(document.createElement('canvas'), { name: save.name.trim(), told: total(), said: save.said, backdrop: save.backdrop, hero: portrait(), url: siteURL().replace(/^https?:\/\//, '').replace(/\/$/, ''), stamps: LEVELS.filter((l) => save.levels[l.id]).map((l) => ({ kanji: l.kanji, rank: save.levels[l.id].rank })) });
  return new Promise((done) => c.toBlob((b) => { if (job !== cardJob || !b) return done(); cardBlob = b; const i = $('card-img'); if (i.src) URL.revokeObjectURL(i.src); i.src = URL.createObjectURL(b); done(); }, 'image/png'));
}
function cardScreen() {
  cardBack = document.body.dataset.screen; $('card-name').value = save.name; $('card-bg').replaceChildren(...BACKDROPS.map((b) => { const e = document.createElement('button'); e.className = 'chip'; e.textContent = b.name; e.setAttribute('aria-pressed', String(b.id === save.backdrop)); e.onclick = () => { sfx.tap(); save.backdrop = b.id; store(); [...$('card-bg').children].forEach((o) => o.setAttribute('aria-pressed', String(o === e))); makeCard(); }; return e; })); makeCard(); show('card');
}
const cardFile = () => new File([cardBlob], 'i-went-to-japan.png', { type: 'image/png' });
function download() { if (!cardBlob) return; sfx.tap(); const a = document.createElement('a'); a.href = URL.createObjectURL(cardBlob); a.download = 'i-went-to-japan.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Card saved. Now post it everywhere.'); }
async function share() {
  if (!cardBlob) return; sfx.tap(); const text = `I went to Japan. I’ve told ${fmt(total())} people so far.`, url = siteURL(), files = [cardFile()];
  try {
    if (navigator.canShare?.({ files })) return void (await navigator.share({ files, title: 'I went to Japan', text: `${text} ${url}` })); if (navigator.share) return void (await navigator.share({ title: 'I went to Japan', text, url }));
    if (window.ClipboardItem && navigator.clipboard?.write) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': cardBlob })]); return toast('Card copied. Paste it into any chat.', 4); } await navigator.clipboard.writeText(`${text} ${url}`); toast('Link copied. Download the card to go with it.', 4);
  } catch (e) { if (e?.name !== 'AbortError') toast('This browser can’t share pictures. Download the card and send that.', 4); }
}

// ---------------------------------------------------------------- choosing a voice
let voiceBack = 'title';
function voices() {
  voiceBack = document.body.dataset.screen; if (voiceBack === 'pause') hush(false);
  $('voice-list').replaceChildren(...VOICES.map((v) => { const b = document.createElement('button'); b.className = 'voice'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v.id === save.voice)); if (v.id === save.voice) b.dataset.first = ''; b.innerHTML = `<strong>${v.name}</strong><small>${v.note}</small>`; let n = 0; b.onclick = () => { unlock(); save.voice = v.id; store(); [...$('voice-list').children].forEach((o) => o.setAttribute('aria-checked', String(o === b))); if (save.muted) toast('Sound is off, so you won’t hear it.'); speak(v.id, 'abdx'[n++ % 4]); }; loadVoice(v.id); return b; })); show('voices');
}
let setBack = 'title';
function settings() {
  setBack = document.body.dataset.screen; sfx.tap(); for (const b of document.querySelectorAll('.switch')) { const k = b.dataset.key; b.setAttribute('aria-checked', String(k === 'sound' ? !save.muted : save[k])); } show('settings');
}
document.querySelectorAll('.switch').forEach((b) => (b.onclick = () => {
  const k = b.dataset.key; if (k === 'sound') { save.muted = !save.muted; setMuted(save.muted); unlock(); if (setBack === 'pause') hush(true); muteUI(); } else save[k] = !save[k]; store(); sfx.tap(); b.setAttribute('aria-checked', String(k === 'sound' ? !save.muted : save[k]));
}));
function closeVoices() { sfx.tap(); if (voiceBack === 'pause') { show('pause'); hush(true); } else title(); }

function pause() { if (state === 'pause') return resume(); if (state !== 'play') return; state = 'pause'; $('pause-name').textContent = L.name; show('pause'); hush(true); }
function resume() { if (state !== 'pause') return; hush(false); show(null); state = 'play'; input.active = true; last = performance.now(); grabPointer(); }

const input = new Input(canvas, { stick: $('stick'), knob: $('knob'), say: $('say') }, {
  sayDown, sayUp, pause, confirm: () => { const f = document.activeElement; (f && f.matches?.('button') && f.offsetParent ? f : document.querySelector('.screen:not([hidden]) [data-first]'))?.click(); }, unlocked: () => { if (state === 'play') pause(); }, sneak: () => setSneak(!sneak),
});
$('b-pause').onclick = () => { sfx.tap(); pause(); }; $('resume').onclick = resume; $('restart').onclick = () => { hush(false); start(idx); }; $('quit').onclick = () => { hush(false); state = 'quit'; passport(); };
$('again').onclick = () => go(() => start(idx)); $('r-passport').onclick = () => go(passport); $('share').onclick = () => go(cardScreen); $('to-passport').onclick = () => go(passport); $('p-back').onclick = () => go(title); $('p-share').onclick = () => go(cardScreen); $('card-share').onclick = share; $('card-save').onclick = download; $('card-back').onclick = () => { sfx.tap(); if (cardBack === 'result') show('result'); else passport(); };
let typing; $('card-name').oninput = (e) => { save.name = e.target.value.slice(0, 24); store(); clearTimeout(typing); typing = setTimeout(makeCard, 220); };
document.querySelectorAll('.pick-voice').forEach((b) => (b.onclick = voices)); $('voice-done').onclick = closeVoices; document.querySelectorAll('.open-settings').forEach((b) => (b.onclick = settings)); $('settings-done').onclick = () => { sfx.tap(); if (setBack === 'pause') show('pause'); else title(); }; $('retry').onclick = () => { unlock(); getUp(); }; $('fail-quit').onclick = () => { state = 'quit'; passport(); };
$('run').addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.pointerType !== 'mouse') input.setMode('touch'); setRun(!input.running); });
for (const n of ['pointerdown']) $('sneak').addEventListener(n, (e) => { e.preventDefault(); if (e.pointerType !== 'mouse') input.setMode('touch'); setSneak(!sneak); });
const muteUI = () => { $('sound-off').hidden = !save.muted; document.querySelectorAll('.mute').forEach((b) => { b.textContent = save.muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(!save.muted)); }); };
$('sound-off').onclick = () => { save.muted = false; store(); setMuted(false); unlock(); muteUI(); sfx.tap(); };
// Phones can suspend sound (a call, a locked screen, a first tap that did not count), so any touch wakes it.
for (const n of ['pointerup', 'touchend', 'keydown']) addEventListener(n, () => { if (state !== 'pause' && !document.hidden) unlock(); }, { passive: true });
document.querySelectorAll('.mute').forEach((b) => (b.onclick = () => { save.muted = !save.muted; store(); setMuted(save.muted); if (state !== 'pause') unlock(); muteUI(); })); setMuted(save.muted); muteUI();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play') pause(); else hush(true); } else if (state !== 'pause') hush(false); });
addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault());
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (state === 'play') pause(); });

// ---------------------------------------------------------------- render loop
const studio = new THREE.PerspectiveCamera(34, 2, 0.1, 40); studio.position.set(0.5, 1.45, 5.1); studio.lookAt(0.1, 1.3, 0); let tv = null, frame = 0;
function draw() {
  if (feed > 0 && W.screen && frame++ % 2 === 0) {
    tv ??= new THREE.WebGLRenderTarget(768, 384, { samples: 2 }); W.screen.material.map = W.screenIdle; const d = disc.visible; disc.visible = false; pops.forEach((p) => (p.was = p.s.visible, p.s.visible = false));
    renderer.setRenderTarget(tv); renderer.render(scene, studio); renderer.setRenderTarget(null); W.screen.material.map = tv.texture; disc.visible = d; pops.forEach((p) => (p.s.visible = p.was));
  }
  renderer.render(scene, camera);
}
let last = 0, slow = 0, fast = 0;
function loop(now) {
  if (!window.__manual) requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = Math.min(0.05, Math.max(0.001, raw)); input.poll(dt); if (state === 'pause' || document.hidden) return; tick(dt); draw();
  // Drop resolution, then shadow detail, if the device can't keep up.
  if (raw < 0.25) { if (raw > 0.027) slow++; else fast++; if (slow + fast > 90) { if (slow > 55 && ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); resize(); } else if (slow > 55 && sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.setScalar(512); sun.shadow.map?.dispose(); sun.shadow.map = null; } slow = fast = 0; } }
}
(async () => {
  await Promise.race([Promise.all([document.fonts.load("italic 900 40px 'Barlow Condensed'"), document.fonts.load("900 40px 'Barlow Condensed'"), document.fonts.load('40px Dela', 'ラーメン寿司お茶神社日本葬報銀婚医')]), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
  G = { bang: glyph('!', '#ffe14a', 220), plus: glyph('+1', '#fff', 150), zero: glyph('+0', '#a9a3b4', 150), dots: glyph('…', '#fff', 200), zzz: glyph('Zzz', '#a8d8ff', 130), what: glyph('?', '#ffe14a', 220), spot: glyph('!', '#ff2a48', 220) }; loadVoice(save.voice);
  resize(); title(); document.body.classList.add('ready');
  if (phone && Math.min(screen.width, screen.height) < 600) { // suggest landscape, once per visit
    const up = matchMedia('(orientation: portrait)'), done = () => { $('turn').hidden = true; up.removeEventListener?.('change', done); document.body.classList.remove('turning'); $('play').focus({ preventScroll: true }); };
    if (up.matches) { $('turn').hidden = false; document.body.classList.add('turning'); up.addEventListener?.('change', done); $('turn-skip').onclick = () => { unlock(); done(); }; }
  } last = performance.now(); if (!window.__manual) requestAnimationFrame(loop);
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && state !== 'play') document.exitPointerLock(); });
  window.game = { cardScreen, voices, settings, setSneak, setRun, save, get pitch() { return camPitch; }, get spy() { return spy; }, tick, draw, info: renderer.info, start, title, passport, sayDown, sayUp, finish, P, input, player, load, get s() { return { state, got, brags, told: W && told(), all: W && people().length, time, W, shown, camYaw, finale }; }, cam(y, p) { camYaw = y; camPitch = p ?? camPitch; camSnap = true; } };
})();
