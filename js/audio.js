// Music and effects are synthesised here. The voices are recorded clips in assets/voice.
let ac, master, amb, timer, noiseBuf, muted = false, step = 0, nextT = 0, mood = null;
const N = (n) => 440 * 2 ** ((n - 69) / 12);

// On iPhones this keeps the game audible even with the silent switch on.
function session() { try { if (navigator.audioSession) navigator.audioSession.type = muted ? 'ambient' : 'playback'; } catch { /* older browsers */ } }
export const blocked = () => !muted && (!ac || ac.state !== 'running');
export function unlock() {
  session();
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.8;
    const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (mood) { const m = mood; mood = null; ambience(m); }
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function setMuted(m) { muted = m; if (ac) session(); if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.03); }
export function hush(on) { if (!ac) return; on ? ac.suspend().catch(() => {}) : ac.resume().catch(() => {}); }

function tone(f, t, len, { type = 'triangle', gain = 0.2, attack = 0.005, slide, out } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out || master); o.start(t); o.stop(t + len + 0.05);
}
function hiss(t, len, freq, { gain = 0.2, q = 1, type = 'bandpass', out, slide } = {}) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + len); f.Q.value = q;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out || master); s.start(t, Math.random()); s.stop(t + len + 0.05);
}

// Japanese "in" scale, climbing with every person you impress.
const SCALE = [74, 75, 79, 81, 82, 86, 87, 91, 93, 94, 98];
export const sfx = {
  heard(i) { if (!ac) return; const t = ac.currentTime, f = N(SCALE[Math.min(i, SCALE.length - 1)]); tone(f, t, 0.22, { gain: 0.13 }); tone(f * 2, t, 0.12, { type: 'sine', gain: 0.06 }); },
  plusZero() { if (!ac) return; const t = ac.currentTime; tone(150, t, 0.16, { type: 'square', gain: 0.05, slide: 110 }); },
say(power) { if (!ac || power < 0.9) return; tone(110, ac.currentTime, 0.3, { type: 'sine', gain: 0.45, slide: 48 }); },
  huh() { if (!ac) return; const t = ac.currentTime; tone(520, t, 0.09, { gain: 0.12 }); tone(700, t + 0.09, 0.16, { gain: 0.12 }); },
  spotted() { if (!ac) return; const t = ac.currentTime; [N(74), N(80), N(86)].forEach((f) => { tone(f, t, 0.55, { type: 'sawtooth', gain: 0.07 }); tone(f * 1.01, t, 0.5, { type: 'square', gain: 0.03 }); }); tone(75, t, 0.35, { type: 'sine', gain: 0.5, slide: 40 }); },
  shot() { if (!ac) return; const t = ac.currentTime; hiss(t, 0.16, 1900, { gain: 0.55, slide: 300, q: 0.6 }); tone(170, t, 0.12, { type: 'square', gain: 0.16, slide: 50 }); },
  hurt() { if (!ac) return; tone(260, ac.currentTime, 0.22, { type: 'sawtooth', gain: 0.13, slide: 90 }); },
  down() { if (!ac) return; const t = ac.currentTime; [67, 66, 65, 60].forEach((n, i) => tone(N(n), t + i * 0.19, i === 3 ? 1 : 0.24, { type: 'sawtooth', gain: 0.08, slide: i === 3 ? N(57) : undefined })); },
  step() { if (!ac) return; tone(95, ac.currentTime, 0.05, { type: 'sine', gain: 0.1, slide: 60 }); },
  live() { if (!ac) return; const t = ac.currentTime; [62, 67, 70, 74, 79].forEach((n, i) => { tone(N(n), t + i * 0.09, 0.7, { type: 'sawtooth', gain: 0.07 }); tone(N(n + 12), t + i * 0.09, 0.5, { gain: 0.09 }); }); },
  tally() { if (!ac) return; tone(1500 + Math.random() * 300, ac.currentTime, 0.03, { type: 'square', gain: 0.025 }); },
  stamp() { if (!ac) return; const t = ac.currentTime; tone(140, t, 0.25, { type: 'sine', gain: 0.8, slide: 40 }); hiss(t, 0.09, 900, { gain: 0.5 }); },
  snore() { if (!ac) return; hiss(ac.currentTime, 0.5, 240, { gain: 0.25, slide: 120, q: 4 }); },
  tap() { if (!ac) return; tone(620, ac.currentTime, 0.06, { gain: 0.1, slide: 420 }); },
  gong() { if (!ac) return; const t = ac.currentTime; [98, 147, 233, 311].forEach((f, i) => tone(f, t, 2.6 - i * 0.4, { type: 'sine', gain: 0.18 / (i + 1) })); },
};

// ---------------------------------------------------------------- the voice
export const VOICES = [
  { id: 'actually', name: 'Um, Actually', note: 'Nasal, eager, ends every sentence going up' },
  { id: 'crack', name: 'The Voice Crack', note: 'It breaks on “Japan”. Every time.' },
  { id: 'professor', name: 'The Know-It-All', note: 'British, smug, read one book about it' },
  { id: 'squeaker', name: 'The Squeaker', note: 'High, shrill, very excited' },
  { id: 'monotone', name: 'The Deadpan', note: 'Slow, flat, will not be stopped' },
];
export const TAKES = {
  a: ['I went to Japan', '日本に行ってきました'], b: ['Um, actually, I went to Japan', 'ていうか、日本に行ってきました'], c: ['So, I went to Japan', 'それで、日本に行ってきました'],
  d: ['Did I mention I went to Japan?', '日本に行ったって言いましたっけ？'], x: ['I WENT TO JAPAN!', '日本に行ってきました！'],
};
const clips = new Map(); let talking = null;
export function loadVoice(id) { return Promise.all(Object.keys(TAKES).map((k) => clip(id, k))); }
function clip(id, k) {
  const key = `${id}-${k}`; if (!clips.has(key)) clips.set(key, fetch(`assets/voice/${key}.mp3?v=2`).then((r) => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).catch(() => { clips.delete(key); return null; }));
  return clips.get(key).then((b) => { if (!b || !ac || b instanceof AudioBuffer) return b; return ac.decodeAudioData(b.slice(0)).then((d) => { clips.set(key, Promise.resolve(d)); return d; }, () => null); });
}
export async function speak(id, take, { gain = 1, rate = 1 } = {}) {
  if (!ac || muted) return; const asked = ac.currentTime, b = await clip(id, take); if (!b || !(b instanceof AudioBuffer) || ac.currentTime - asked > 0.7) return;
  try { talking?.stop(); } catch { /* already finished */ }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(master); s.start(); talking = s;
  if (amb) { const t = ac.currentTime; amb.gain.cancelScheduledValues(t); amb.gain.setTargetAtTime(0.3, t, 0.05); amb.gain.setTargetAtTime(0.75, t + b.duration, 0.3); }
}

const MOODS = {
  rain: { bpm: 60, bed: [1400, 0.05, 'lowpass'], play(i, t, o) { if (i % 8 === 0) for (const n of [[45, 52, 60, 64], [41, 48, 57, 60], [43, 50, 58, 62], [40, 47, 56, 59]][(i / 8) % 4]) tone(N(n), t, 4.4, { type: 'sine', gain: 0.055, attack: 0.9, out: o }); if ([0, 3, 6, 12].includes(i % 16)) tone(N([76, 72, 71, 69][(i >> 2) % 4]), t, 1.6, { type: 'sine', gain: 0.045, out: o }); } },
  studio: { bpm: 124, play(i, t, o) { if (i % 2 === 0) hiss(t, 0.04, 7000, { gain: 0.03, out: o }); if (i % 4 === 0) tone(60, t, 0.14, { type: 'sine', gain: 0.2, slide: 42, out: o }); tone(N([50, 50, 62, 50, 53, 50, 62, 57][i % 8]), t, 0.1, { type: 'sawtooth', gain: 0.022, out: o }); if (i % 16 === 0) [62, 65, 69].forEach((n) => tone(N(n), t, 0.5, { gain: 0.04, out: o })); } },
  alarm: { bpm: 138, play(i, t, o) { if (i % 16 < 8) tone(i % 2 ? 1180 : 1320, t, 0.09, { type: 'square', gain: 0.012, out: o }); if (i % 4 === 0) tone(58, t, 0.16, { type: 'sine', gain: 0.24, slide: 40, out: o }); if (i % 8 === 4) hiss(t, 0.12, 1800, { gain: 0.06, out: o }); tone(N([40, 40, 43, 40, 46, 45, 43, 40][i % 8]), t, 0.13, { type: 'triangle', gain: 0.1, out: o }); } },
  organ: { bpm: 84, play(i, t, o) { if (i % 8 === 0) for (const n of [[48, 55, 64, 72], [43, 55, 62, 71], [45, 57, 64, 72], [41, 53, 60, 69]][(i / 8) % 4]) { tone(N(n), t, 2.9, { type: 'triangle', gain: 0.04, attack: 0.12, out: o }); tone(N(n + 12), t, 2.8, { type: 'sine', gain: 0.022, attack: 0.12, out: o }); } if (i % 2 === 0) tone(N([76, 74, 72, 71, 69, 67, 69, 71][(i >> 1) % 8]), t, 0.7, { type: 'sine', gain: 0.05, attack: 0.04, out: o }); } },
  monitor: { bpm: 100, bed: [240, 0.05, 'lowpass'], play(i, t, o) { if (i % 4 === 0) tone(988, t, 0.09, { type: 'sine', gain: 0.05, out: o }); if (i % 16 === 0) [50, 57, 61].forEach((n) => tone(N(n), t, 2.4, { type: 'sine', gain: 0.05, attack: 0.4, out: o })); if (i % 8 === 6) tone(N(38), t, 0.4, { gain: 0.1, out: o }); } },
  stealth: { bpm: 92, bed: [300, 0.03, 'lowpass'], play(i, t, o) { const r = [38, 38, 41, 36][(i >> 4) % 4]; if ([0, 3, 6, 10].includes(i % 16)) tone(N(r), t, 0.3, { type: 'triangle', gain: 0.17, out: o }); if (i % 8 === 4) hiss(t, 0.05, 5200, { gain: 0.03, out: o }); if (i % 32 === 14) [62, 65, 68].forEach((n, k) => tone(N(n), t + k * 0.12, 1.4, { type: 'sine', gain: 0.045, attack: 0.05, out: o })); } },
  spotted: { bpm: 150, play(i, t, o) { if (i % 4 === 0) tone(62, t, 0.15, { type: 'sine', gain: 0.32, slide: 40, out: o }); if (i % 4 === 2) hiss(t, 0.09, 2100, { gain: 0.1, out: o }); tone(N([38, 38, 50, 38, 39, 38, 51, 41][i % 8]), t, 0.13, { type: 'sawtooth', gain: 0.05, out: o }); if (i % 16 < 8 && i % 2 === 0) tone(i % 4 ? 740 : 880, t, 0.14, { type: 'square', gain: 0.018, out: o }); } },
  matsuri: { bpm: 112, play(i, t, o) { if ([0, 3, 4, 8, 11, 12, 14].includes(i % 16)) tone(i % 16 === 0 ? 92 : 120, t, 0.3, { type: 'sine', gain: 0.24, slide: 55, out: o }); if (i % 4 === 2) hiss(t, 0.03, 3200, { gain: 0.05, q: 6, out: o }); const m = [74, 0, 75, 79, 0, 81, 79, 0, 82, 81, 79, 0, 75, 74, 0, 70]; if (m[i % 16]) tone(N(m[i % 16] - ((i >> 4) % 4 === 3 ? 5 : 0)), t, 0.55, { gain: 0.06, out: o }); } },
};
export function ambience(name) {
  if (mood === name) return; mood = name; if (!ac) return;
  clearInterval(timer); if (amb) { const a = amb; a.gain.setTargetAtTime(0, ac.currentTime, 0.2); setTimeout(() => { a.bed?.stop(); a.disconnect(); }, 1500); }
  const M = MOODS[name]; if (!M) return;
  const out = (amb = ac.createGain()); out.gain.value = 0; out.gain.setTargetAtTime(0.75, ac.currentTime, 0.6); out.connect(master);
  if (M.bed) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = M.bed[2]; f.frequency.value = M.bed[0]; g.gain.value = M.bed[1]; s.connect(f).connect(g).connect(out); s.start(); out.bed = s; }
  step = 0; nextT = ac.currentTime + 0.1; const len = 60 / M.bpm / 2;
  timer = setInterval(() => { if (ac.state !== 'running') return; if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime + 0.05; while (nextT < ac.currentTime + 0.22) { M.play(step++, nextT, out); nextT += len; } }, 70);
}
