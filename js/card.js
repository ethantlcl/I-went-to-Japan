// Draws the "I went to Japan" card people can download or share.
import { rng } from './geo.js';

export const CARD_W = 1080, CARD_H = 1350;
export const BACKDROPS = [{ id: 'fuji', name: 'Mount Fuji' }, { id: 'shrine', name: 'Shrine' }, { id: 'neon', name: 'Neon night' }];
const F = (s, w = 900) => `italic ${w} ${s}px 'Barlow Condensed', 'Arial Narrow', sans-serif`;
const RED = '#c8102e', INK = '#0d0b12', A = 880; // A: height of the picture

const poly = (g, pts, fill, line) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = INK; g.lineWidth = line; g.lineJoin = 'round'; g.stroke(); } };
const sky = (g, stops) => { const l = g.createLinearGradient(0, 0, 0, A); stops.forEach(([p, c]) => l.addColorStop(p, c)); g.fillStyle = l; g.fillRect(0, 0, CARD_W, A); };
const blossom = (g, R, n, y0, y1) => { for (let i = 0; i < n; i++) { g.save(); g.translate(R() * CARD_W, y0 + R() * (y1 - y0)); g.rotate(R() * 6.3); g.scale(0.7 + R() * 0.9, 0.7 + R() * 0.9); g.fillStyle = ['#ffd0dd', '#ffb3c9', '#ffffff'][i % 3]; g.beginPath(); g.ellipse(0, 0, 15, 9, 0, 0, 7); g.fill(); g.restore(); } };

const SCENES = {
  fuji(g) {
    sky(g, [[0, '#ff9c8a'], [0.55, '#ffd7a8'], [1, '#ffeccb']]); g.fillStyle = '#e0243a'; g.beginPath(); g.arc(300, 400, 190, 0, 7); g.fill();
    poly(g, [[-120, 800], [360, 330], [500, 330], [1000, 800]], '#4d62ae', 8); poly(g, [[258, 430], [360, 330], [500, 330], [607, 430], [548, 408], [500, 470], [436, 410], [376, 474], [326, 408]], '#fff', 8);
    g.fillStyle = '#fff'; for (const [x, y, w] of [[60, 560, 330], [560, 620, 420], [-80, 690, 380], [330, 720, 330]]) { g.beginPath(); g.roundRect(x, y, w, 44, 22); g.fill(); g.beginPath(); g.roundRect(x + 60, y - 30, w * 0.55, 44, 22); g.fill(); }
    poly(g, [[0, 800], [240, 742], [520, 788], [820, 736], [1080, 790], [1080, 900], [0, 900]], '#3f7a5c', 8); blossom(g, rng(8), 38, 120, 860);
  },
  shrine(g) {
    sky(g, [[0, '#5b4aa0'], [0.45, '#e07aa8'], [1, '#ffd0a0']]); const R = rng(4);
    poly(g, [[0, 700], [200, 600], [420, 690], [700, 590], [1080, 700], [1080, 900], [0, 900]], '#5a5a9a', 0); poly(g, [[0, 770], [1080, 770], [1080, 900], [0, 900]], '#7fa66a', 8); poly(g, [[380, 770], [640, 770], [860, 900], [160, 900]], '#d9cfd6', 8);
    const red = '#e02a20'; for (const x of [150, 740]) poly(g, [[x, 300], [x + 66, 300], [x + 78, 840], [x - 12, 840]], red, 9); poly(g, [[70, 400], [890, 400], [890, 458], [70, 458]], red, 9); poly(g, [[10, 236], [950, 236], [920, 312], [40, 312]], red, 9); poly(g, [[-20, 184], [980, 184], [950, 244], [10, 244]], '#23202b', 9);
    for (const [cx, cy] of [[60, 120], [980, 420], [1010, 160]]) for (let i = 0; i < 16; i++) { g.fillStyle = ['#ffb7cb', '#ffa3bd', '#ffd3df'][i % 3]; g.beginPath(); g.arc(cx + (R() - 0.5) * 300, cy + (R() - 0.5) * 210, 46 + R() * 34, 0, 7); g.fill(); } blossom(g, R, 44, 200, 870);
  },
  neon(g) {
    sky(g, [[0, '#0b0a24'], [0.6, '#3a1a63'], [1, '#d23c86']]); const R = rng(12), C = ['#ff3d7f', '#38e1ff', '#ffe14a', '#8dff7a', '#ff8a3c'];
    for (let i = 0; i < 9; i++) { const x = i * 128 - 30, h = 380 + R() * 330; poly(g, [[x, A], [x, A - h], [x + 138, A - h], [x + 138, A]], ['#17142f', '#1f1a3d', '#141027'][i % 3], 7); for (let y = A - h + 30; y < A - 40; y += 42) for (let k = 0; k < 4; k++) if (R() < 0.5) { g.fillStyle = R() < 0.7 ? '#ffe9a8' : '#8ad8ff'; g.fillRect(x + 14 + k * 29, y, 18, 22); } }
    g.textAlign = 'center'; g.textBaseline = 'middle'; [['ラーメン', 70, 330], ['寿司', 330, 420], ['お茶', 560, 300], ['日本', 960, 250], ['祭', 230, 640]].forEach(([t, x, y], i) => { const c = C[i], H = t.length * 74 + 26; g.fillStyle = '#0b0a1a'; g.strokeStyle = c; g.lineWidth = 8; g.shadowColor = c; g.shadowBlur = 34; g.beginPath(); g.roundRect(x - 48, y - H / 2, 96, H, 12); g.fill(); g.stroke(); g.fillStyle = c; g.font = "60px Dela, 'Yu Gothic', sans-serif"; [...t].forEach((k, j) => g.fillText(k === 'ー' ? '｜' : k, x, y - H / 2 + 50 + j * 74)); g.shadowBlur = 0; });
  },
};

const fit = (g, text, max, size, w) => { do g.font = F(size, w); while (g.measureText(text).width > max && (size -= 2) > 18); return size; };

export function drawCard(canvas, { name, told, said, stamps, backdrop, hero, url }) {
  canvas.width = CARD_W; canvas.height = CARD_H; const g = canvas.getContext('2d'), fmt = (n) => Math.round(n).toLocaleString('en-US');
  g.save(); g.beginPath(); g.rect(0, 0, CARD_W, A); g.clip(); (SCENES[backdrop] || SCENES.fuji)(g);
  if (hero) { const h = 860, w = (h * hero.width) / hero.height; g.drawImage(hero, 770 - w / 2, A - h + 34, w, h); } g.restore();
  // speech slab
  g.save(); g.translate(56, 74); g.rotate(-0.045); g.transform(1, 0, -0.09, 1, 0, 0); g.font = F(112); const w = Math.min(g.measureText('I went to Japan').width + 90, 700); g.fillStyle = RED; poly(g, [[-26, 22], [w + 42, -14], [w + 12, 166], [-44, 172]], RED);
  g.fillStyle = INK; g.fillRect(0, 0, w, 164); g.strokeStyle = '#fff'; g.lineWidth = 14; g.strokeRect(0, 0, w, 164); poly(g, [[w - 150, 170], [w - 74, 170], [w - 46, 232]], '#fff'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, 'I went to Japan', w - 60, 112); g.fillText('I went to Japan', w / 2, 88); g.restore();
  // passport page
  g.fillStyle = '#f6e6ec'; g.fillRect(0, A, CARD_W, CARD_H - A); g.save(); g.beginPath(); g.rect(0, A, CARD_W, CARD_H - A); g.clip(); g.strokeStyle = '#ecc9d5'; g.lineWidth = 2; for (let y = A - 40; y < CARD_H + 60; y += 17) { g.beginPath(); for (let x = 0; x <= CARD_W; x += 12) g.lineTo(x, y + Math.sin(x / 62) * 17); g.stroke(); } g.restore(); g.fillStyle = '#6d1024'; g.fillRect(0, A - 7, CARD_W, 14);
  const label = (t, x, y) => { g.fillStyle = '#8d3049'; g.font = F(31, 700); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); }, val = (t, x, y, max, s, c = '#2b0d18') => { g.fillStyle = c; fit(g, t, max, s); g.fillText(t, x, y); };
  label('Traveller', 60, 938); val(name || 'Me', 58, 1022, 960, 92);
  label('People told', 60, 1078); val(fmt(told), 58, 1144, 320, 72, RED); label('Times mentioned', 410, 1078); val(fmt(said), 408, 1144, 300, 72); label('People who asked', 760, 1078); val('0', 758, 1144, 260, 72);
  // stamps earned
  let x = 104; for (const s of stamps) { g.save(); g.translate(x, 1236); g.rotate(-0.2 + ((x * 7) % 5) * 0.07); g.globalAlpha = 0.9; g.strokeStyle = g.fillStyle = RED; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 51, 0, 7); g.stroke(); if (s.rank === 0) { g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 59, 0, 7); g.stroke(); } g.font = `${s.kanji.length > 1 ? 36 : 48}px Dela, 'Yu Gothic', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.kanji, 0, 3); g.restore(); x += 128; }
  if (!stamps.length) { g.font = F(36, 700); g.fillStyle = '#8d3049'; g.fillText('No stamps yet. Nobody has been told.', 60, 1246); }
  g.fillStyle = '#2b0d18'; g.font = F(30, 700); g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText(url, CARD_W - 40, CARD_H - 22); return canvas;
}
