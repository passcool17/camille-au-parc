// Procedural art (canvas 2D), drawn at load. Theme textures are rebuilt per level.
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function canvasTex(scene, key, w, h, draw, ctxOpts) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', ctxOpts);
  draw(ctx, w, h);
  scene.textures.addCanvas(key, c);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function mixHex(a, b, k) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((A >> sh) & 255) + (((B >> sh) & 255) - ((A >> sh) & 255)) * k);
  return [ch(16), ch(8), ch(0)];
}
// Atmospheric perspective: farther layers get more of the cool sky haze (paler, bluer, less contrast).
// 'source-atop' keeps the haze on painted pixels only, never on the transparent sky.
function haze(c, w, h, rgb, amt) {
  if (amt <= 0) return;
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.min(0.85, amt)})`; c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'source-over';
}

// Wrap-around helper: draw a shape at x and x±w so the texture tiles seamlessly.
function wrap(w, x, fn) { fn(x); if (x < 200) fn(x + w); if (x > w - 200) fn(x - w); }

export function makeStaticTextures(scene) {
  canvasTex(scene, 'dot', 16, 16, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(8, 8, 7, 0, Math.PI * 2); c.fill(); });
  canvasTex(scene, 'soft', 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  canvasTex(scene, 'star', 24, 24, (c) => {
    c.fillStyle = '#fff'; c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.5 : 11, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(12 + Math.cos(a) * r, 12 + Math.sin(a) * r); }
    c.closePath(); c.fill();
  });
  canvasTex(scene, 'leaf', 20, 14, (c) => {
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(10, 7, 9, 5, 0.4, 0, Math.PI * 2); c.fill();
  });
  canvasTex(scene, 'plank', 128, 28, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 28); g.addColorStop(0, '#d9a066'); g.addColorStop(1, '#a8703f');
    c.fillStyle = g; c.fillRect(0, 2, 128, 22);
    c.fillStyle = '#f0c48a'; c.fillRect(0, 2, 128, 4);
    c.fillStyle = '#7d4f2b'; c.fillRect(0, 22, 128, 4);
    c.fillStyle = 'rgba(90,55,25,0.55)'; for (const x of [0, 64]) c.fillRect(x, 4, 3, 18);
    c.fillStyle = 'rgba(120,75,35,0.35)'; c.fillRect(10, 12, 40, 2); c.fillRect(74, 15, 36, 2);
    c.fillStyle = '#5b3a20'; for (const x of [22, 86]) { c.beginPath(); c.arc(x, 13, 2, 0, 7); c.fill(); }
  });
  canvasTex(scene, 'sign', 120, 110, (c) => {
    c.fillStyle = '#7a4d2a'; c.fillRect(54, 40, 12, 70);
    c.fillStyle = '#c98d55'; roundRect(c, 6, 8, 108, 52, 10); c.fill();
    c.strokeStyle = '#8a5730'; c.lineWidth = 4; roundRect(c, 6, 8, 108, 52, 10); c.stroke();
    c.fillStyle = '#5b3a20'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('!', 60, 47);
  });
  canvasTex(scene, 'flag', 70, 150, (c) => {
    c.fillStyle = '#e9e1cf'; c.fillRect(8, 6, 7, 144);
    c.fillStyle = '#8a8170'; c.fillRect(2, 140, 20, 10);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(11, 8, 7, 0, 7); c.fill();
  });
  canvasTex(scene, 'pennant', 60, 40, (c) => {
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(30, 6, 60, 18); c.quadraticCurveTo(30, 28, 0, 38); c.closePath(); c.fill();
  });
  canvasTex(scene, 'seat', 90, 18, (c) => {
    c.fillStyle = '#e8475b'; roundRect(c, 0, 2, 90, 14, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(8, 4, 74, 3);
  });
  canvasTex(scene, 'swingFrame', 340, 330, (c) => {
    c.strokeStyle = '#3f6fa8'; c.lineWidth = 14; c.lineCap = 'round';
    c.beginPath(); c.moveTo(20, 325); c.lineTo(80, 14); c.lineTo(140, 325); c.stroke();
    c.beginPath(); c.moveTo(200, 325); c.lineTo(260, 14); c.lineTo(320, 325); c.stroke();
    c.strokeStyle = '#2f5a8c'; c.lineWidth = 16; c.beginPath(); c.moveTo(70, 14); c.lineTo(270, 14); c.stroke();
    c.fillStyle = '#ffd25e'; for (const x of [80, 260]) { c.beginPath(); c.arc(x, 14, 9, 0, 7); c.fill(); }
  });
  canvasTex(scene, 'seesawPlank', 240, 22, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 22); g.addColorStop(0, '#ffcf5a'); g.addColorStop(1, '#e09a2a');
    c.fillStyle = g; roundRect(c, 0, 2, 240, 18, 9); c.fill();
    c.fillStyle = '#e8475b'; for (const x of [10, 214]) { roundRect(c, x, 0, 16, 22, 6); c.fill(); }
  });
  canvasTex(scene, 'seesawBase', 70, 60, (c) => {
    c.fillStyle = '#3f6fa8'; c.beginPath(); c.moveTo(35, 4); c.lineTo(66, 60); c.lineTo(4, 60); c.closePath(); c.fill();
    c.fillStyle = '#ffd25e'; c.beginPath(); c.arc(35, 10, 8, 0, 7); c.fill();
  });
  canvasTex(scene, 'ramp', 150, 80, (c) => {
    const g = c.createLinearGradient(0, 0, 150, 80); g.addColorStop(0, '#f2b45a'); g.addColorStop(1, '#c47a33');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 80); c.quadraticCurveTo(110, 78, 146, 4); c.lineTo(150, 4); c.lineTo(150, 80); c.closePath(); c.fill();
    c.strokeStyle = '#ffe2a8'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 78); c.quadraticCurveTo(110, 76, 146, 4); c.stroke();
    c.fillStyle = '#9c5c26'; c.fillRect(140, 2, 10, 78);
    c.fillStyle = 'rgba(255,240,200,0.9)'; c.beginPath(); c.moveTo(118, 34); c.lineTo(104, 56); c.lineTo(114, 56); c.lineTo(108, 74); c.lineTo(126, 48); c.lineTo(116, 48); c.closePath(); c.fill();
  });
  canvasTex(scene, 'tramp', 140, 50, (c) => {
    c.fillStyle = '#2f5a8c'; c.fillRect(14, 20, 8, 30); c.fillRect(118, 20, 8, 30);
    c.fillStyle = '#3fbf9b'; roundRect(c, 0, 10, 140, 16, 8); c.fill();
    c.fillStyle = '#1d2b3a'; roundRect(c, 10, 12, 120, 8, 4); c.fill();
  });
  canvasTex(scene, 'icecream', 50, 80, (c) => {
    c.fillStyle = '#e0a45e'; c.beginPath(); c.moveTo(12, 34); c.lineTo(38, 34); c.lineTo(25, 78); c.closePath(); c.fill();
    c.strokeStyle = '#b97a3a'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(14 + i * 6, 36); c.lineTo(22 + i * 3, 70); c.stroke(); }
    c.fillStyle = '#ff9ec4'; c.beginPath(); c.arc(25, 26, 15, 0, 7); c.fill();
    c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(18, 16, 10, 0, 7); c.arc(32, 18, 9, 0, 7); c.fill();
    c.fillStyle = '#e8475b'; c.beginPath(); c.arc(26, 7, 5, 0, 7); c.fill();
  });
  canvasTex(scene, 'picnic', 300, 120, (c) => {
    c.fillStyle = '#e8475b'; c.beginPath(); c.moveTo(10, 118); c.lineTo(290, 118); c.lineTo(260, 84); c.lineTo(40, 84); c.closePath(); c.fill();
    c.fillStyle = '#fff4e2';
    for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { c.beginPath(); const x0 = 40 + i * 31.4 - j * 15, y0 = 84 + j * 17; c.moveTo(x0, y0); c.lineTo(x0 + 31.4, y0); c.lineTo(x0 + 31.4 - 15, y0 + 17); c.lineTo(x0 - 15, y0 + 17); c.closePath(); c.fill(); }
    c.fillStyle = '#b77b3f'; roundRect(c, 196, 46, 76, 48, 8); c.fill();
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 5; c.beginPath(); c.arc(234, 50, 28, Math.PI, 0); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 4; i++) c.fillRect(200, 54 + i * 10, 68, 3);
  });
  canvasTex(scene, 'bench', 150, 70, (c) => {
    c.fillStyle = '#3d4a3f'; c.fillRect(14, 40, 8, 30); c.fillRect(128, 40, 8, 30);
    c.fillStyle = '#b57745'; for (let i = 0; i < 3; i++) roundRect(c, 4, 4 + i * 13, 142, 9, 3), c.fill();
    c.fillStyle = '#9a6034'; roundRect(c, 0, 40, 150, 10, 3); c.fill();
  });
  canvasTex(scene, 'lamp', 40, 220, (c) => {
    c.fillStyle = '#2f3b37'; c.fillRect(17, 30, 6, 186); c.fillRect(8, 210, 24, 10);
    c.fillStyle = '#2f3b37'; roundRect(c, 6, 6, 28, 30, 6); c.fill();
    c.fillStyle = '#ffe9a8'; roundRect(c, 10, 10, 20, 22, 4); c.fill();
  });
  canvasTex(scene, 'halo', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 10, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.5, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  canvasTex(scene, 'shadow', 64, 16, (c) => {
    const g = c.createRadialGradient(32, 8, 2, 32, 8, 32);
    g.addColorStop(0, 'rgba(20,30,20,0.45)'); g.addColorStop(1, 'rgba(20,30,20,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 16);
  });
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function crown(c, x, y, r, cols, rnd) {
  // A tree crown made of overlapping lobes with a lit side.
  const lobes = 6 + ((rnd() * 4) | 0);
  c.fillStyle = cols[2] || shade(cols[0], -0.25);
  for (let i = 0; i < lobes; i++) { const a = (i / lobes) * Math.PI * 2; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.45 + r * 0.08, r * 0.55, 0, 7); c.fill(); }
  c.fillStyle = cols[0];
  for (let i = 0; i < lobes; i++) { const a = (i / lobes) * Math.PI * 2; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.45 - r * 0.06, y + Math.sin(a) * r * 0.38 - r * 0.04, r * 0.5, 0, 7); c.fill(); }
  c.fillStyle = cols[1];
  for (let i = 0; i < 5; i++) { const a = -2.4 + rnd() * 1.4, d = r * (0.25 + rnd() * 0.35); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r * (0.12 + rnd() * 0.12), 0, 7); c.fill(); }
}

// ---------------------------------------------------------------------------------------------
// Parallax planes, v1.2 — modelled on the reference video (asynkimo parallax demo, see GAME.md).
// Every plane is pixel art: drawn small (1 texel = TEXEL world px), alpha snapped to 0/255 for crisp
// silhouettes, sampled NEAREST. Each texture tiles seamlessly: periodic profiles + wrap() for shapes.
export const TEXEL = 2;
// TileSprite textures are copied to a power-of-two canvas in WebGL: POT sizes keep the pixels crisp.
const PW = 512;
export const TRUNK_W = 64; // texels: ~30% of the portrait view, like the video's trunks

// pad: parallax planes repeat vertically (TileSprite). At dpr 1 the first screen row of a plane can sample the wrapped
// last texel row (a 1 px line along the plane's top edge), so those planes keep their first and last texel row clear.
function pixTex(scene, key, w, h, draw, crisp = true, pad = false) {
  canvasTex(scene, key, w, h, (c) => {
    c.imageSmoothingEnabled = false;
    draw(c, w, h);
    if (pad) { c.clearRect(0, 0, w, 1); c.clearRect(0, h - 1, w, 1); }
    if (!crisp) return;
    const d = c.getImageData(0, 0, w, h), a = d.data;
    for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 110 ? 255 : 0;
    c.putImageData(d, 0, 0);
  }, crisp ? { willReadFrequently: true } : undefined);
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** Periodic random profile: n control points over width w, smooth cosine interpolation, tiles exactly. */
function profile(r, w, n, amp, jag = 0) {
  const pts = Array.from({ length: n }, () => r());
  return (x) => {
    const f = ((x / w) * n) % n, i = Math.floor(f), k = f - i;
    const a = pts[i], b = pts[(i + 1) % n];
    const t = jag ? k : (1 - Math.cos(k * Math.PI)) / 2; // jag: straight lines = sharp peaks
    return (a + (b - a) * t) * amp;
  };
}

function blob(c, x, y, rr) { c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill(); }

/** Leafy clump: dark base, mid, light top-left highlights (the video's bush/crown look). */
/**
 * Leafy clump (v1.2.1): bumpy dark silhouette, mid body, then dense 1-2 px leaf pixels lit from the
 * top-left (the video's foliage look). cols = [mid, light, dark]. Deterministic for a given seed, so
 * copies drawn by wrap() match exactly.
 */
function leafClump(c, x, y, rr, cols, seed) {
  const r = rng(typeof seed === 'number' ? seed : (seed() * 1e9) | 0);
  const hi = shade(cols[1], 0.28), mid2 = shade(cols[0], 0.12), dk2 = shade(cols[2], -0.25);
  c.fillStyle = cols[2];
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; blob(c, x + Math.cos(a) * rr * 0.78, y + Math.sin(a) * rr * 0.66 + rr * 0.08, rr * (0.26 + r() * 0.1)); }
  blob(c, x, y + rr * 0.06, rr * 0.78);
  c.fillStyle = cols[0];
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; blob(c, x + Math.cos(a) * rr * 0.58 - rr * 0.1, y + Math.sin(a) * rr * 0.48 - rr * 0.12, rr * (0.24 + r() * 0.08)); }
  blob(c, x - rr * 0.1, y - rr * 0.12, rr * 0.56);
  const n = Math.round(rr * rr * 1.1);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rr * 0.9, px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d * 0.8);
    const lit = (-(px - x) * 0.6 - (py - y)) / rr + (r() - 0.5) * 0.8;
    c.fillStyle = lit > 0.75 ? hi : lit > 0.3 ? cols[1] : lit > -0.15 ? mid2 : lit > -0.55 ? cols[0] : r() < 0.5 ? cols[2] : dk2;
    c.fillRect(px, py, 2, 1); c.fillRect(px + (r() < 0.5 ? 0 : 1), py + 1, 1, 1);
  }
}

/** One snowy mountain: jagged edges, lit left face, shaded right face, snow cap with gullies. */
function mountain(c, x, apex, hw, base, M, r) {
  const jag = (n) => (r() - 0.5) * n;
  const L = [[x, apex]], R = [[x, apex]];
  for (let t = 0.08; t < 1; t += 0.08) { const y = apex + (base - apex) * t; L.push([x - hw * t + jag(6), y]); R.push([x + hw * t + jag(6), y]); }
  L.push([x - hw, base]); R.push([x + hw, base]);
  const ridge = []; for (let t = 0; t <= 1; t += 0.1) ridge.push([x + Math.sin(t * 9 + x) * 4 * t + hw * 0.12 * t, apex + (base - apex) * t]);
  const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); c.closePath(); c.fill(); };
  poly([...L, ...ridge.slice().reverse()], M.lit);
  poly([...R, ...ridge.slice().reverse()], M.shade);
  // snow cap down to ~38 % with a ragged lower edge, shaded on the right of the ridge
  const capY = apex + (base - apex) * (0.3 + r() * 0.12);
  const capL = L.filter((p) => p[1] <= capY), capR = R.filter((p) => p[1] <= capY), edge = [];
  const lx = capL[capL.length - 1][0], rx = capR[capR.length - 1][0];
  for (let k = 0; k <= 10; k++) { const ex = lx + (rx - lx) * (k / 10); edge.push([ex, capY + (k % 2 ? 6 + r() * 10 : -2 + r() * 4)]); }
  const mid = edge.findIndex((p) => p[0] >= x + hw * 0.04);
  poly([...capL, ...edge.slice(0, mid + 1).reverse(), ridge[0]], M.snow);
  poly([...capR, ...edge.slice(mid).reverse()], M.snowShade);
  // gullies and streaks
  for (let k = 0; k < 5; k++) {
    const gx = x + (r() - 0.6) * hw * 0.7, gy = capY + r() * 6, len = 10 + r() * 26;
    c.fillStyle = gx < x ? M.snow : M.snowShade; for (let j = 0; j < len; j += 2) c.fillRect(Math.round(gx + j * 0.25), Math.round(gy + j), 1, 2);
  }
  c.fillStyle = M.dark; for (let k = 0; k < 6; k++) { const gx = x + (r() - 0.3) * hw * 0.9, gy = capY + 10 + r() * (base - capY) * 0.6; c.fillRect(Math.round(gx), Math.round(gy), 1, 6 + r() * 10); }
}

/** Dramatic rock cliff (the crag on the left of the video): steep faces, strata, ledges with grass. */
function cliff(c, x, top, w, base, th, r) {
  // jagged crag silhouette: steep left wall, spires on top, stepped right side
  const outline = [[x, base]], N = 22;
  for (let i = 0; i <= N; i++) {
    const t = i / N, prof = t < 0.08 ? 1 - t / 0.08 * 0.85 : t < 0.5 ? 0.15 * Math.abs(Math.sin(t * 19)) : 0.15 + (t - 0.5) * 1.5;
    outline.push([x + w * t, top + Math.min(1, prof) * (base - top) * 0.75 + (r() - 0.5) * 8]);
  }
  outline.push([x + w, base]);
  const poly = (pp, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(pp[0][0], pp[0][1]); for (const p of pp) c.lineTo(p[0], p[1]); c.closePath(); c.fill(); };
  poly(outline, th.rock);
  // lit left faces: vertical slabs from the outline down, brightest on the left
  for (let i = 1; i < outline.length - 2; i++) {
    const [ox, oy] = outline[i], [nx] = outline[i + 1];
    if ((i % 3) === 0 || i < 4) poly([[ox, oy], [nx, outline[i + 1][1]], [nx - 3, base], [ox - 6, base]], i < 4 ? th.rockLight : shade(th.rock, 0.12));
  }
  // dark right side and cracks
  poly([[x + w * 0.62, top + (base - top) * 0.32], [x + w, base], [x + w * 0.66, base]], th.rockDark);
  for (let k = 0; k < 16; k++) {
    let cx = x + w * (0.08 + r() * 0.75), cy = top + 14 + r() * (base - top - 20); const len = 8 + r() * 26;
    c.fillStyle = th.rockDark; for (let j = 0; j < len; j += 2) { c.fillRect(Math.round(cx), Math.round(cy + j), 1, 2); cx += (r() - 0.5) * 1.6; }
  }
  for (let k = 0; k < 14; k++) { const sx = x + w * (0.05 + r() * 0.7), sy = top + 20 + r() * (base - top - 30); c.fillStyle = th.rockDark; c.fillRect(Math.round(sx), Math.round(sy), 4 + r() * 10, 1); c.fillStyle = th.rockLight; c.fillRect(Math.round(sx), Math.round(sy) - 1, 2 + r() * 5, 1); }
  // grassy ledges
  for (let k = 0; k < 7; k++) { const lx = x + w * (0.08 + r() * 0.6), ly = top + 30 + r() * (base - top - 50); c.fillStyle = th.hillNear; c.fillRect(Math.round(lx), Math.round(ly), 5 + r() * 8, 2); c.fillStyle = th.hillFar; c.fillRect(Math.round(lx) + 1, Math.round(ly) - 1, 3, 1); }
}

/** Conifer with 4-5 ragged tiers, lit on the left. */
function pine(c, x, base, ph, cols, r) {
  c.fillStyle = cols[2]; c.fillRect(x - 1, base - 3, 2, 4);
  const tiers = 4 + (r() < 0.5 ? 1 : 0);
  for (let t = 0; t < tiers; t++) {
    const ty = base - 3 - (t / tiers) * ph, th2 = ph / tiers * 1.5, hw = (1 - t / tiers) * ph * 0.32 + 2;
    for (let k = 0; k < th2; k++) {
      const w2 = Math.round(hw * (k / th2)) + ((k + t) % 3 === 0 ? 1 : 0), yy = Math.round(ty - th2 + k);
      c.fillStyle = cols[0]; c.fillRect(Math.round(x - w2), yy, w2 * 2 + 1, 1);
      c.fillStyle = cols[1]; c.fillRect(Math.round(x - w2), yy, Math.max(1, Math.round(w2 * 0.6)), 1);
      c.fillStyle = cols[2]; c.fillRect(Math.round(x + w2 * 0.4), yy, Math.max(1, Math.round(w2 * 0.6)) + 1, 1);
    }
  }
}

export function makeThemeTextures(scene, th, seed) {
  const hz = mixHex(th.haze, th.haze, 0);
  // P0 sky: deep blue at the top, pale at the horizon (no sun in the video; kept only for sunset).
  canvasTex(scene, 'sky', 4, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, th.skyTop); g.addColorStop(0.55, th.skyMid); g.addColorStop(1, th.skyBot);
    c.fillStyle = g; c.fillRect(0, 0, 4, 512);
  });
  canvasTex(scene, 'sun', 220, 220, (c) => {
    const g = c.createRadialGradient(110, 110, 20, 110, 110, 110);
    g.addColorStop(0, th.sun); g.addColorStop(0.3, th.sun); g.addColorStop(0.36, 'rgba(255,240,220,0.45)'); g.addColorStop(1, 'rgba(255,240,220,0)');
    c.fillStyle = g; c.fillRect(0, 0, 220, 220);
  });
  let r = rng(seed * 7 + 1);
  // P1 small high clouds (flat bottoms, light-blue underside).
  pixTex(scene, 'skyClouds', PW, 128, (c, w) => {
    for (let i = 0; i < 6; i++) {
      const x = r() * w, y = 30 + r() * 80, s = 0.6 + r() * 0.8;
      wrap(w, x, (xx) => {
        c.fillStyle = th.cloudShade; c.fillRect(xx - 26 * s, y, 52 * s, 4);
        c.fillStyle = th.cloud;
        for (let k = 0; k < 4; k++) blob(c, xx + (k - 1.5) * 11 * s, y - Math.sin((k + 0.5) / 4 * Math.PI) * 7 * s, (7 + Math.sin((k + 0.5) / 4 * Math.PI) * 5) * s);
        c.fillRect(xx - 24 * s, y - 4, 48 * s, 4);
      });
    }
  }, true, true);
  // P2 far snowy mountains: two ranges of jagged peaks with volume (lit / shaded faces, snow caps), heavy haze.
  r = rng(seed * 11 + 3);
  pixTex(scene, 'mtnFar', PW, 256, (c, w, h) => {
    const back = { lit: shade(th.mtn, 0.12), shade: th.mtn, snow: th.snow, snowShade: th.cloudShade, dark: th.mtnShade };
    const front = { lit: th.mtn, shade: th.mtnShade, snow: th.snow, snowShade: th.cloudShade, dark: shade(th.mtnShade, -0.15) };
    for (const [M, n, y0, y1] of [[back, 6, 12, 60], [front, 5, 40, 95]]) {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.2 + r() * 0.6) / n) * w, apex = y0 + r() * (y1 - y0), hw = (h - apex) * (0.55 + r() * 0.35), s2 = (r() * 1e9) | 0;
        wrap(w, x, (xx) => mountain(c, xx, apex, hw, h, M, rng(s2)));
      }
    }
    haze(c, w, h, mixHex(th.haze, '#ffffff', 0.1), 0.3 + th.fog);
  }, true, true);
  // P3 cloud bank rolling between the mountains and the peaks.
  r = rng(seed * 13 + 5);
  pixTex(scene, 'cloudBank', PW, 64, (c, w, h) => {
    c.fillStyle = th.cloudShade; c.fillRect(0, h - 18, w, 18);
    for (let i = 0; i < 40; i++) { const x = (i / 40) * w + r() * 6, rr = 9 + r() * 12; wrap(w, x, (xx) => { c.fillStyle = th.cloudShade; blob(c, xx, h - 16, rr + 2); c.fillStyle = th.cloud; blob(c, xx - 2, h - 20, rr); c.fillStyle = '#ffffff'; blob(c, xx - 4, h - 23, rr * 0.45); }); }
    haze(c, w, h, hz, 0.1 + th.fog * 0.5);
  }, true, true);
  // P4 dramatic rock cliff + a rocky peak per tile, medium haze.
  r = rng(seed * 17 + 7);
  pixTex(scene, 'peaks', PW * 2, 256, (c, w, h) => { // 1024 wide: the crag shows once per ~2 screens
    const cx = r() * w * 0.3, s1 = (r() * 1e9) | 0;
    wrap(w, cx, (xx) => cliff(c, xx, 30, 170, h, th, rng(s1)));
    for (const f of [0.4, 0.72]) { const px = cx + w * (f + r() * 0.1), s2 = (r() * 1e9) | 0, ph = 100 + r() * 50;
    wrap(w, px, (xx) => mountain(c, xx, ph, 60, h, { lit: th.rockLight, shade: th.rock, snow: th.rockLight, snowShade: th.rock, dark: th.rockDark }, rng(s2))); }
    haze(c, w, h, hz, 0.1 + th.fog * 0.5);
  }, true, true);
  // P5 rolling hills: lit rims, dithered slopes, lone round trees, light haze.
  r = rng(seed * 19 + 9);
  const hb = profile(r, PW, 6, 1), hf = profile(r, PW, 8, 1);
  pixTex(scene, 'hills', PW, 256, (c, w, h) => {
    for (const [col, y0, amp, prof] of [[th.hillFar, 14, 34, hb], [th.hillNear, 42, 30, hf]]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x++) c.lineTo(x, y0 + prof(x) * amp); c.lineTo(w, h); c.fill();
      c.fillStyle = shade(col, 0.18); for (let x = 0; x < w; x++) c.fillRect(x, Math.round(y0 + prof(x) * amp), 1, 3);
      c.fillStyle = shade(col, -0.1); for (let x = 0; x < w; x += 2) { const t = Math.round(y0 + prof(x) * amp); for (let y = t + 14 + (x % 4); y < t + 60; y += 6) c.fillRect(x, y, 1, 1); }
    }
    for (let i = 0; i < 5; i++) {
      const x = (i + r()) * (w / 5), y = 14 + hb(x) * 34 + 6, rr = 9 + r() * 5, s2 = (r() * 1e9) | 0;
      wrap(w, x, (xx) => { c.fillStyle = '#4a3326'; c.fillRect(xx - 1, y - 2, 3, 8); leafClump(c, xx, y - rr * 0.9, rr, th.tree, s2); });
    }
    haze(c, w, h, mixHex(th.hazeTeal, th.hazeTeal, 0), 0.14 + th.fog * 0.4);
  }, true, true);
  // P6 far pine forest band (behind the hills): two rows of tiered conifers, teal haze.
  r = rng(seed * 47 + 31);
  const pp = profile(r, PW, 9, 1);
  pixTex(scene, 'pines', PW, 128, (c, w, H) => {
    const h = 70; // pines drawn in the top 70 texels, solid forest below (no gap down to the hills)
    const cols = [th.pine, shade(th.pine, 0.22), shade(th.pine, -0.3)];
    c.fillStyle = cols[2]; c.fillRect(0, h - 20, w, H - h + 20);
    for (const [step, dy, k] of [[7, -8, 0.8], [6, 0, 1]]) {
      for (let x = 2; x < w; x += step) {
        const ph = (16 + r() * 16) * k, base = Math.round(h - 14 - pp(x) * 12 + dy + r() * 3), s2 = (r() * 1e9) | 0;
        wrap(w, x, (xx) => pine(c, xx, base, ph, cols, rng(s2)));
      }
    }
    haze(c, w, H, mixHex(th.hazeTeal, th.hazeTeal, 0), 0.3 + th.fog * 0.5);
  }, true, true);
  // P8 big close trees: layered crowns of dense leaves on branching trunks.
  r = rng(seed * 23 + 11);
  pixTex(scene, 'trees', PW, 256, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      const x = (i / 8) * w + r() * 30, y = 70 + r() * 36, rr = 30 + r() * 14, s2 = (r() * 1e9) | 0;
      wrap(w, x, (xx) => {
        const rs = rng(s2);
        c.fillStyle = '#3e2616'; c.fillRect(xx - 4, y, 9, h - y);
        c.fillStyle = '#5a3a22'; c.fillRect(xx - 3, y, 3, h - y);
        c.fillStyle = '#3e2616'; c.fillRect(xx - 16, y + 26, 14, 3); c.fillRect(xx + 3, y + 20, 16, 3); c.fillRect(xx - 17, y + 18, 3, 10); c.fillRect(xx + 17, y + 12, 3, 10);
        leafClump(c, xx - rr * 0.62, y + rr * 0.3, rr * 0.62, th.tree, rs);
        leafClump(c, xx + rr * 0.62, y + rr * 0.25, rr * 0.6, th.tree, rs);
        leafClump(c, xx - rr * 0.3, y - rr * 0.35, rr * 0.6, th.tree, rs);
        leafClump(c, xx + rr * 0.32, y - rr * 0.42, rr * 0.56, th.tree, rs);
        leafClump(c, xx, y - rr * 0.05, rr * 0.7, th.tree, rs);
      });
    }
    haze(c, w, h, mixHex(th.hazeTeal, th.hazeTeal, 0), 0.04 + th.fog * 0.12);
  }, true, true);
  // P7 big bright bushes with flowers, right behind the play line (no haze, full contrast).
  r = rng(seed * 29 + 13);
  pixTex(scene, 'bushes', PW, 128, (c, w, h) => {
    c.fillStyle = th.bushDark; c.fillRect(0, h - 10, w, 10);
    for (let i = 0; i < 19; i++) {
      const x = (i / 19) * w + r() * 12, rr = 13 + r() * 9, s2 = (r() * 1e9) | 0;
      wrap(w, x, (xx) => leafClump(c, xx, h - rr * 0.75, rr, [th.bush, th.bushLight, th.bushDark], s2));
    }
    for (let i = 0; i < 26; i++) { const x = r() * w, y = h - 6 - r() * 22, col = ['#ff5a5a', '#ffd84a', '#5aa8ff', '#ffffff'][(r() * 4) | 0]; wrap(w, x, (xx) => { c.fillStyle = col; c.fillRect(xx, y, 2, 2); c.fillStyle = '#fff3b0'; c.fillRect(xx, y, 1, 1); }); }
  }, true, true);
  // World ground (play plane): bright grass with blades, dark rim, brown dirt with stones and roots.
  r = rng(seed * 31 + 17);
  pixTex(scene, 'groundTile', 128, 512, (c, w, h) => {
    c.fillStyle = th.soil; c.fillRect(0, 10, w, h);
    c.fillStyle = shade(th.soil, -0.3); for (let y = 60; y < h; y += 40) c.fillRect(0, y + ((y / 40) % 2) * 6, w, 18);
    for (let i = 0; i < 34; i++) { const x = r() * w, y = 18 + r() * (h - 24); wrap(w, x, (xx) => { c.fillStyle = r() < 0.5 ? shade(th.soil, 0.18) : shade(th.soil, -0.4); c.fillRect(xx, y, 2 + ((r() * 3) | 0), 2); }); }
    for (let i = 0; i < 5; i++) { // roots
      let x = r() * w, y = 14; c.fillStyle = shade(th.soil, -0.45);
      for (let k = 0; k < 16; k++) { c.fillRect(((x % w) + w) % w, y, 1, 2); x += r() * 2 - 1; y += 1.5; }
    }
    c.fillStyle = th.grassDark; c.fillRect(0, 6, w, 7);
    c.fillStyle = th.grass; c.fillRect(0, 0, w, 9);
    for (let x = 0; x < w; x += 2) { const bh = 1 + ((r() * 5) | 0); c.fillRect(x, -bh + 1, 1, bh + 1); }
    c.fillStyle = th.grassLight; for (let x = 0; x < w; x += 3) c.fillRect(x, 1 + ((x * 7) % 3), 1, 1);
    c.fillStyle = th.grassDark; for (let x = 0; x < w; x += 4) c.fillRect(x, 12, 2, 1 + ((x * 3) % 3));
  });
  // Foreground grass + flowers in front of the play line (short: under the feet line).
  r = rng(seed * 37 + 19);
  pixTex(scene, 'fgGrass', PW, 32, (c, w, h) => {
    c.fillStyle = th.grassDark; c.fillRect(0, 12, w, h);
    for (let x = 0; x < w; x++) { const bh = 3 + ((r() * 9) | 0); c.fillStyle = x % 3 ? th.grass : th.grassDark; c.fillRect(x, 12 - bh, 1, bh); }
    for (let i = 0; i < 16; i++) { const x = r() * w, y = 2 + r() * 8; wrap(w, x, (xx) => { c.fillStyle = ['#ff5a5a', '#ffd84a', '#5aa8ff', '#ffffff'][(r() * 4) | 0]; c.fillRect(xx - 1, y - 1, 3, 3); c.fillStyle = '#ffe9a0'; c.fillRect(xx, y, 1, 1); }); }
  });
  // Foreground chunks (recycled): giant trunk with bark, knots and moss; leafy vine clumps.
  r = rng(seed * 41 + 23);
  pixTex(scene, 'trunk', TRUNK_W, 256, (c, w, h) => {
    c.fillStyle = th.trunk; c.fillRect(2, 0, w - 4, h);
    c.fillStyle = th.trunkDark; c.fillRect(2, 0, 7, h); c.fillRect(w - 12, 0, 10, h);
    for (let x = 12; x < w - 12; x += 5 + ((r() * 4) | 0)) { c.fillStyle = r() < 0.5 ? th.trunkLight : th.trunkDark; c.fillRect(x, 0, 1 + ((r() * 2) | 0), h); }
    for (let i = 0; i < 90; i++) { c.fillStyle = r() < 0.6 ? th.trunkDark : th.trunkLight; c.fillRect(8 + r() * (w - 18), r() * h, 1, 6 + r() * 20); }
    for (let i = 0; i < 2; i++) { const y = 60 + r() * (h - 120), x = 18 + r() * (w - 36); c.fillStyle = th.trunkDark; c.fillRect(x - 5, y - 7, 11, 14); c.fillStyle = '#1c0f08'; c.fillRect(x - 2, y - 4, 5, 8); }
    for (let i = 0; i < 5; i++) { c.fillStyle = th.moss; c.fillRect(2 + r() * 8, 20 + r() * (h - 40), 4, 8 + r() * 10); }
  });
  pixTex(scene, 'vines', 160, 120, (c, w, h) => {
    const cols = [th.canopy, shade(th.canopy, 0.3), shade(th.canopy, -0.4)];
    for (let i = 0; i < 14; i++) {
      const x = 6 + (i / 13) * (w - 12) + (r() - 0.5) * 6, len = 34 + r() * 80;
      for (let k = 0; k < len; k += 3) {
        const vx = Math.round(x + Math.sin(k * 0.12 + i) * 2);
        c.fillStyle = cols[2]; c.fillRect(vx, 16 + k, 2, 3);
        c.fillStyle = k % 6 ? cols[0] : cols[1]; c.fillRect(vx - 3, 16 + k, 3, 2); c.fillRect(vx + 2, 17 + k, 3, 2);
      }
    }
    for (let i = 0; i < 9; i++) leafClump(c, (i / 8) * w, 8 + r() * 12, 13 + r() * 6, cols, r);
  });
  r = rng(seed * 43 + 29);
  canvasTex(scene, 'bigTree', 300, 420, (c, w, h) => {
    c.fillStyle = '#5b4030'; c.beginPath(); c.moveTo(130, h); c.lineTo(138, 200); c.lineTo(162, 200); c.lineTo(172, h); c.closePath(); c.fill();
    crown(c, 150, 150, 135, [th.tree[0], th.tree[1], th.tree[2]], r);
  });
}
