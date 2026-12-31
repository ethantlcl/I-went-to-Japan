// Everything you hear is synthesised here, plus the browser's own voice.
let ac, master, amb, timer, noiseBuf, muted = false, step = 0, nextT = 0, mood = null, voice = null;
const N = (n) => 440 * 2 ** ((n - 69) / 12);

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.8;
    const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (mood) { const m = mood; mood = null; ambience(m); }
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.03); if (m) window.speechSynthesis?.cancel(); }
export function hush(on) { if (!ac) return; on ? ac.suspend().catch(() => {}) : ac.resume().catch(() => {}); if (on) window.speechSynthesis?.cancel(); }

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
  say(power) { if (!ac) return; const t = ac.currentTime; hiss(t, 0.45 + power * 0.4, 300, { gain: 0.16 + power * 0.18, slide: 2600, q: 0.7 }); tone(90, t, 0.3, { type: 'sine', gain: 0.4 * (0.5 + power), slide: 45 }); },
  live() { if (!ac) return; const t = ac.currentTime; [62, 67, 70, 74, 79].forEach((n, i) => { tone(N(n), t + i * 0.09, 0.7, { type: 'sawtooth', gain: 0.07 }); tone(N(n + 12), t + i * 0.09, 0.5, { gain: 0.09 }); }); },
  tally() { if (!ac) return; tone(1500 + Math.random() * 300, ac.currentTime, 0.03, { type: 'square', gain: 0.025 }); },
  stamp() { if (!ac) return; const t = ac.currentTime; tone(140, t, 0.25, { type: 'sine', gain: 0.8, slide: 40 }); hiss(t, 0.09, 900, { gain: 0.5 }); },
  snore() { if (!ac) return; hiss(ac.currentTime, 0.5, 240, { gain: 0.25, slide: 120, q: 4 }); },
  tap() { if (!ac) return; tone(620, ac.currentTime, 0.06, { gain: 0.1, slide: 420 }); },
  gong() { if (!ac) return; const t = ac.currentTime; [98, 147, 233, 311].forEach((f, i) => tone(f, t, 2.6 - i * 0.4, { type: 'sine', gain: 0.18 / (i + 1) })); },
};

export function speak(power, text = 'I went to Japan', other = false) {
  sfx.say(power);
  const S = window.speechSynthesis; if (!S || muted || !window.SpeechSynthesisUtterance) return;
  try {
    S.cancel(); const u = new SpeechSynthesisUtterance(text + (power > 0.9 ? '!' : '.'));
    if (!voice) voice = S.getVoices().find((v) => /^en/i.test(v.lang) && v.localService) || S.getVoices().find((v) => /^en/i.test(v.lang)) || null;
    if (voice) u.voice = voice; u.lang = voice?.lang || 'en-US'; u.rate = other ? 1 : 1.12 - power * 0.27; u.pitch = other ? 0.6 : 1 + power * 0.45; u.volume = 0.65 + power * 0.35; S.speak(u);
  } catch { /* no voice, still smug */ }
}

const MOODS = {
  rain: { bpm: 60, bed: [1400, 0.05, 'lowpass'], play(i, t, o) { if (i % 8 === 0) for (const n of [[45, 52, 60, 64], [41, 48, 57, 60], [43, 50, 58, 62], [40, 47, 56, 59]][(i / 8) % 4]) tone(N(n), t, 4.4, { type: 'sine', gain: 0.055, attack: 0.9, out: o }); if ([0, 3, 6, 12].includes(i % 16)) tone(N([76, 72, 71, 69][(i >> 2) % 4]), t, 1.6, { type: 'sine', gain: 0.045, out: o }); } },
  studio: { bpm: 124, play(i, t, o) { if (i % 2 === 0) hiss(t, 0.04, 7000, { gain: 0.03, out: o }); if (i % 4 === 0) tone(60, t, 0.14, { type: 'sine', gain: 0.2, slide: 42, out: o }); tone(N([50, 50, 62, 50, 53, 50, 62, 57][i % 8]), t, 0.1, { type: 'sawtooth', gain: 0.022, out: o }); if (i % 16 === 0) [62, 65, 69].forEach((n) => tone(N(n), t, 0.5, { gain: 0.04, out: o })); } },
  alarm: { bpm: 138, play(i, t, o) { if (i % 16 < 8) tone(i % 2 ? 1180 : 1320, t, 0.09, { type: 'square', gain: 0.012, out: o }); if (i % 4 === 0) tone(58, t, 0.16, { type: 'sine', gain: 0.24, slide: 40, out: o }); if (i % 8 === 4) hiss(t, 0.12, 1800, { gain: 0.06, out: o }); tone(N([40, 40, 43, 40, 46, 45, 43, 40][i % 8]), t, 0.13, { type: 'triangle', gain: 0.1, out: o }); } },
  organ: { bpm: 84, play(i, t, o) { if (i % 8 === 0) for (const n of [[48, 55, 64, 72], [43, 55, 62, 71], [45, 57, 64, 72], [41, 53, 60, 69]][(i / 8) % 4]) { tone(N(n), t, 2.9, { type: 'triangle', gain: 0.04, attack: 0.12, out: o }); tone(N(n + 12), t, 2.8, { type: 'sine', gain: 0.022, attack: 0.12, out: o }); } if (i % 2 === 0) tone(N([76, 74, 72, 71, 69, 67, 69, 71][(i >> 1) % 8]), t, 0.7, { type: 'sine', gain: 0.05, attack: 0.04, out: o }); } },
  monitor: { bpm: 100, bed: [240, 0.05, 'lowpass'], play(i, t, o) { if (i % 4 === 0) tone(988, t, 0.09, { type: 'sine', gain: 0.05, out: o }); if (i % 16 === 0) [50, 57, 61].forEach((n) => tone(N(n), t, 2.4, { type: 'sine', gain: 0.05, attack: 0.4, out: o })); if (i % 8 === 6) tone(N(38), t, 0.4, { gain: 0.1, out: o }); } },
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
