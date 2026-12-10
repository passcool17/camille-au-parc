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

function pixTex(scene, key, w, h, draw, crisp = true) {
  canvasTex(scene, key, w, h, (c) => {
    c.imageSmoothingEnabled = false;
    draw(c, w, h);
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
function leafClump(c, x, y, rr, cols, r) {
  c.fillStyle = cols[2]; for (let i = 0; i < 7; i++) { const a = i * 0.9; blob(c, x + Math.cos(a) * rr * 0.55, y + Math.sin(a) * rr * 0.4 + rr * 0.1, rr * 0.55); }
  c.fillStyle = cols[0]; for (let i = 0; i < 6; i++) { const a = i * 1.05; blob(c, x + Math.cos(a) * rr * 0.45 - rr * 0.05, y + Math.sin(a) * rr * 0.32 - rr * 0.05, rr * 0.48); }
  c.fillStyle = cols[1]; for (let i = 0; i < 6; i++) { const a = -2.5 + r() * 1.6, d = rr * (0.2 + r() * 0.4); blob(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, rr * (0.12 + r() * 0.12)); }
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
  });
  // P2 far snowy mountains: big, pale blue, heaviest haze.
  r = rng(seed * 11 + 3);
  const mt = profile(r, PW, 14, 1, true), mj = profile(r, PW, 64, 1, true);
  pixTex(scene, 'mtnFar', PW, 256, (c, w, h) => {
    const top = (x) => 22 + (1 - mt(x)) * 70 + mj(x) * 12;
    c.fillStyle = th.mtn;
    c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x++) c.lineTo(x, top(x)); c.lineTo(w, h); c.fill();
    // shaded right faces + snow above the snow line (shaded snow on the right faces)
    const snowLine = 62;
    for (let x = 0; x < w; x++) {
      const t = Math.round(top(x)), right = mt((x + 3) % w) < mt((x + w - 3) % w);
      if (right) { c.fillStyle = th.mtnShade; c.fillRect(x, t, 1, h - t); }
      if (t < snowLine) { c.fillStyle = right ? th.cloudShade : th.snow; c.fillRect(x, t, 1, Math.max(3, snowLine - t - Math.round(4 + 4 * Math.sin((x / w) * Math.PI * 2 * 11)))); }
    }
    haze(c, w, h, mixHex(th.haze, '#ffffff', 0.1), 0.42 + th.fog);
  });
  // P3 cloud bank rolling between the mountains and the peaks.
  r = rng(seed * 13 + 5);
  pixTex(scene, 'cloudBank', PW, 64, (c, w, h) => {
    c.fillStyle = th.cloudShade; c.fillRect(0, h - 18, w, 18);
    for (let i = 0; i < 40; i++) { const x = (i / 40) * w + r() * 6, rr = 9 + r() * 12; wrap(w, x, (xx) => { c.fillStyle = th.cloudShade; blob(c, xx, h - 16, rr + 2); c.fillStyle = th.cloud; blob(c, xx - 2, h - 20, rr); }); }
    haze(c, w, h, hz, 0.12 + th.fog * 0.5);
  });
  // P4 rocky peaks (brown-grey, a few per tile, lit left faces), medium haze.
  r = rng(seed * 17 + 7);
  pixTex(scene, 'peaks', PW, 256, (c, w, h) => {
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.2 + r() * 0.5) * (w / 4), pw = 34 + r() * 30, ph = 50 + r() * 55;
      wrap(w, x, (xx) => {
        c.fillStyle = th.rock; c.beginPath(); c.moveTo(xx - pw, h); c.lineTo(xx - pw * 0.25, h - ph * 0.82); c.lineTo(xx, h - ph); c.lineTo(xx + pw * 0.35, h - ph * 0.7); c.lineTo(xx + pw, h); c.fill();
        c.fillStyle = th.rockLight; c.beginPath(); c.moveTo(xx - pw * 0.7, h); c.lineTo(xx - pw * 0.25, h - ph * 0.82); c.lineTo(xx, h - ph); c.lineTo(xx - pw * 0.1, h - ph * 0.5); c.lineTo(xx - pw * 0.3, h); c.fill();
        c.fillStyle = th.rockDark; for (let k = 0; k < 5; k++) c.fillRect(xx + r() * pw * 0.6, h - ph * (0.2 + r() * 0.5), 2 + r() * 4, 1);
      });
    }
    haze(c, w, h, hz, 0.24 + th.fog * 0.6);
  });
  // P5 rolling hills with lone round trees, light haze.
  r = rng(seed * 19 + 9);
  const hb = profile(r, PW, 6, 1), hf = profile(r, PW, 8, 1);
  pixTex(scene, 'hills', PW, 256, (c, w, h) => {
    c.fillStyle = th.hillFar; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x++) c.lineTo(x, 14 + hb(x) * 34); c.lineTo(w, h); c.fill();
    c.fillStyle = th.hillNear; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x++) c.lineTo(x, 42 + hf(x) * 30); c.lineTo(w, h); c.fill();
    c.fillStyle = shade(th.hillNear, 0.12); for (let x = 0; x < w; x++) c.fillRect(x, 42 + hf(x) * 30, 1, 2);
    for (let i = 0; i < 5; i++) {
      const x = (i + r()) * (w / 5), y = 14 + hb(x) * 34 + 6, rr = 9 + r() * 5;
      wrap(w, x, (xx) => { c.fillStyle = '#4a3326'; c.fillRect(xx - 1, y - 2, 3, 8); leafClump(c, xx, y - rr * 0.9, rr, th.tree, r); });
    }
    haze(c, w, h, mixHex(th.hazeTeal, th.hazeTeal, 0), 0.16 + th.fog * 0.4);
  });
  // P6 far pine forest band (behind the hills): small dark pines, teal haze.
  r = rng(seed * 47 + 31);
  const pp = profile(r, PW, 9, 1);
  pixTex(scene, 'pines', PW, 128, (c, w, H) => {
    const h = 70; // pines drawn in the top 70 texels, solid forest below (no gap down to the hills)
    c.fillStyle = th.pine; c.fillRect(0, h - 22, w, H - h + 22);
    for (let x = 0; x < w; x += 5) {
      const base = h - 18 - pp(x) * 14, ph = 14 + ((r() * 12) | 0);
      c.fillStyle = (x / 5) % 3 ? th.pine : shade(th.pine, 0.18);
      for (let k = 0; k < ph; k++) { const hw = Math.max(0, Math.round((k / ph) * 4)); c.fillRect(x - hw + 2, base - ph + k, hw * 2 + 1, 1); }
      c.fillRect(x + 1, base, 2, h - base);
    }
    haze(c, w, H, mixHex(th.hazeTeal, th.hazeTeal, 0), 0.32 + th.fog * 0.5);
  });
  // P8 big close trees: round layered crowns on visible trunks (the video's big near tree line).
  r = rng(seed * 23 + 11);
  pixTex(scene, 'trees', PW, 256, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      const x = (i / 8) * w + r() * 30, y = 70 + r() * 36, rr = 30 + r() * 14;
      wrap(w, x, (xx) => {
        c.fillStyle = '#4a2e1c'; c.fillRect(xx - 4, y, 8, h - y);
        c.fillRect(xx - 3 - 12, y + 30, 14, 3); c.fillRect(xx + 3, y + 24, 14, 3);
        leafClump(c, xx - rr * 0.5, y + rr * 0.35, rr * 0.7, th.tree, r);
        leafClump(c, xx + rr * 0.55, y + rr * 0.3, rr * 0.68, th.tree, r);
        leafClump(c, xx, y - rr * 0.2, rr * 0.85, th.tree, r);
      });
    }
    haze(c, w, h, mixHex(th.hazeTeal, th.hazeTeal, 0), 0.05 + th.fog * 0.15);
  });
  // P7 big bright bushes with flowers, right behind the play line (no haze, full contrast).
  r = rng(seed * 29 + 13);
  pixTex(scene, 'bushes', PW, 128, (c, w, h) => {
    for (let i = 0; i < 19; i++) {
      const x = (i / 19) * w + r() * 12, rr = 13 + r() * 9;
      wrap(w, x, (xx) => leafClump(c, xx, h - rr * 0.75, rr, [th.bush, th.bushLight, th.bushDark], r));
    }
    c.fillStyle = th.bushDark; c.fillRect(0, h - 8, w, 8);
    for (let i = 0; i < 18; i++) { const x = r() * w, y = h - 6 - r() * 18; wrap(w, x, (xx) => { c.fillStyle = ['#ff5a5a', '#ffd84a', '#5aa8ff', '#ffffff'][(r() * 4) | 0]; c.fillRect(xx, y, 2, 2); }); }
  });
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
