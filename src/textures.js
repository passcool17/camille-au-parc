// Procedural art (canvas 2D), drawn at load. Theme textures are rebuilt per level.
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function canvasTex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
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
  // Top face of a deep plank: the back lane walks on it (drawn 46 px above the front edge).
  canvasTex(scene, 'deckTop', 256, 48, (c, w, h) => {
    // Trapezoid (narrower at the back) so it reads as a surface seen from the front, not a crate.
    c.beginPath(); c.moveTo(10, 0); c.lineTo(w - 10, 0); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.clip();
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b8996f'); g.addColorStop(1, '#e6c18c');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(110,70,35,0.22)'; for (let y = 9; y < h; y += 11) c.fillRect(0, y, w, 2);
    c.fillStyle = 'rgba(255,240,210,0.4)'; c.fillRect(0, h - 3, w, 3);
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

export function makeThemeTextures(scene, th, seed) {
  canvasTex(scene, 'sky', 4, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, th.skyTop); g.addColorStop(1, th.skyBot);
    c.fillStyle = g; c.fillRect(0, 0, 4, 512);
  });
  canvasTex(scene, 'sun', 220, 220, (c) => {
    const g = c.createRadialGradient(110, 110, 20, 110, 110, 110);
    g.addColorStop(0, th.sun); g.addColorStop(0.3, th.sun); g.addColorStop(0.36, 'rgba(255,255,230,0.45)'); g.addColorStop(1, 'rgba(255,255,230,0)');
    c.fillStyle = g; c.fillRect(0, 0, 220, 220);
  });
  const hz = mixHex(th.skyBot, '#b4cfee', 0.45);
  const fog = th.fog;
  let r = rng(seed * 7 + 1);
  canvasTex(scene, 'clouds', 1024, 260, (c, w) => {
    for (let i = 0; i < 7; i++) {
      const x = r() * w, y = 40 + r() * 150, s = 0.6 + r() * 0.8;
      wrap(w, x, (xx) => {
        c.fillStyle = 'rgba(255,255,255,0.9)';
        for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(xx + (k - 2) * 26 * s, y - Math.sin(k / 4 * Math.PI) * 18 * s, (22 + Math.sin(k / 4 * Math.PI) * 14) * s, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(210,225,240,0.5)'; c.fillRect(xx - 60 * s, y + 8 * s, 120 * s, 6 * s);
      });
    }
  });
  r = rng(seed * 11 + 3);
  const hills = (key, h, base, amp, col, waves, amt) => canvasTex(scene, key, 1024, h, (c, w) => {
    const ph = waves.map(() => r() * Math.PI * 2);
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      let y = base;
      waves.forEach((k, i) => { y -= Math.sin((x / w) * Math.PI * 2 * k + ph[i]) * amp / (i + 1); });
      c.lineTo(x, y);
    }
    c.lineTo(w, h); c.closePath(); c.fill();
    haze(c, w, h, hz, amt);
  });
  hills('hillsFar', 300, 150, 70, th.hillFar, [1, 2, 5], 0.34 + fog);
  hills('hillsNear', 260, 120, 50, th.hillNear, [2, 3, 7], 0.18 + fog * 0.8);
  r = rng(seed * 13 + 5);
  canvasTex(scene, 'trees', 1024, 360, (c, w, h) => {
    c.fillStyle = shade(th.hillNear, -0.1); c.fillRect(0, h - 70, w, 70);
    for (let i = 0; i < 16; i++) {
      const x = (i + r() * 0.6) * (w / 16), s = 0.7 + r() * 0.6, y = h - 60;
      wrap(w, x, (xx) => {
        c.fillStyle = '#5b4030'; c.fillRect(xx - 6 * s, y - 80 * s, 12 * s, 80 * s + 20);
        if (r() < 0.25 && th.name !== 'autumn') {
          c.fillStyle = shade(th.tree[2], -0.1); c.beginPath(); c.moveTo(xx, y - 230 * s); c.lineTo(xx + 60 * s, y - 40 * s); c.lineTo(xx - 60 * s, y - 40 * s); c.closePath(); c.fill();
        } else crown(c, xx, y - 140 * s, 90 * s, [th.tree[(i % 3)], shade(th.tree[(i % 3)], 0.25), shade(th.tree[(i % 3)], -0.25)], r);
      });
    }
    haze(c, w, h, hz, 0.08 + fog * 0.5);
  });
  r = rng(seed * 17 + 7);
  canvasTex(scene, 'bushes', 1024, 150, (c, w, h) => {
    for (let i = 0; i < 22; i++) {
      const x = r() * w, s = 0.6 + r() * 0.7;
      wrap(w, x, (xx) => {
        c.fillStyle = shade(th.bush, -0.2);
        for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(xx + (k - 1.5) * 30 * s, h - 20 - Math.sin((k + 0.5) / 4 * Math.PI) * 30 * s, 34 * s, 0, 7); c.fill(); }
        c.fillStyle = th.bush;
        for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(xx + (k - 1) * 28 * s, h - 30 - Math.sin((k + 0.5) / 3 * Math.PI) * 30 * s, 24 * s, 0, 7); c.fill(); }
        if (r() < 0.5) { c.fillStyle = ['#ffd25e', '#ff8fb1', '#ffffff'][(r() * 3) | 0]; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(xx + (r() - 0.5) * 80 * s, h - 30 - r() * 40 * s, 3.5, 0, 7); c.fill(); } }
      });
    }
    c.fillStyle = th.bush; c.fillRect(0, h - 22, w, 22);
    haze(c, w, h, hz, fog * 0.2);
  });
  // Back path: a pale gravel strip behind the front grass edge (top = back lane feet).
  r = rng(seed * 29 + 13);
  canvasTex(scene, 'backPath', 256, 64, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, shade(th.grass, -0.18)); g.addColorStop(0.16, shade(th.grass, 0.1)); g.addColorStop(0.3, '#e8d8b4'); g.addColorStop(1, '#cdb88f');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '120,95,60' : '255,250,235'},${0.12 + r() * 0.18})`; c.beginPath(); c.ellipse(r() * w, 16 + r() * (h - 18), 1.5 + r() * 3, 1 + r() * 1.5, 0, 0, 7); c.fill(); }
    c.fillStyle = shade(th.grass, -0.05); for (let x = 0; x < w; x += 5) { const bh = 3 + r() * 7; c.beginPath(); c.moveTo(x, 9); c.lineTo(x + 2.5, 9 - bh); c.lineTo(x + 5, 9); c.fill(); }
    c.fillStyle = 'rgba(80,60,35,0.18)'; c.fillRect(0, h - 10, w, 10);
  });
  // Foreground (scroll ~1.3): low bushes, a fence and flowers, darker and crisper (close = more contrast).
  // Short on purpose: it sits under the front path line, so it never covers anyone standing on it.
  r = rng(seed * 31 + 17);
  canvasTex(scene, 'fgPlants', 1024, 120, (c, w, h) => {
    const dark = shade(th.bush, -0.45), mid = shade(th.bush, -0.25);
    for (let x = 30; x < w; x += 128) { // fence posts + two rails
      c.fillStyle = '#6b4a2e'; c.fillRect(x, 26, 12, h - 26);
      c.fillStyle = '#8a6240'; c.fillRect(x + 2, 26, 4, h - 26);
      c.fillStyle = '#6b4a2e'; c.beginPath(); c.moveTo(x - 1, 28); c.lineTo(x + 6, 18); c.lineTo(x + 13, 28); c.fill();
    }
    c.fillStyle = '#7a5636'; c.fillRect(0, 40, w, 8); c.fillRect(0, 72, w, 8);
    c.fillStyle = 'rgba(255,230,190,0.25)'; c.fillRect(0, 40, w, 2); c.fillRect(0, 72, w, 2);
    for (let i = 0; i < 16; i++) {
      const x = r() * w, s = 0.6 + r() * 0.6;
      wrap(w, x, (xx) => {
        c.fillStyle = dark;
        for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(xx + (k - 1.5) * 26 * s, h - 10 - Math.sin((k + 0.5) / 4 * Math.PI) * 34 * s, 30 * s, 0, 7); c.fill(); }
        c.fillStyle = mid;
        for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(xx + (k - 1) * 24 * s, h - 18 - Math.sin((k + 0.5) / 3 * Math.PI) * 30 * s, 20 * s, 0, 7); c.fill(); }
      });
    }
    for (let i = 0; i < 26; i++) { // flowers on stems
      const x = r() * w, y = 34 + r() * 50, col = ['#ff6f91', '#ffd25e', '#ffffff', '#b98cff'][(r() * 4) | 0];
      wrap(w, x, (xx) => {
        c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(xx, h); c.lineTo(xx + (r() - 0.5) * 8, y); c.stroke();
        c.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k * 1.2566; c.beginPath(); c.arc(xx + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.4, 0, 7); c.fill(); }
        c.fillStyle = '#ffb547'; c.beginPath(); c.arc(xx, y, 2.4, 0, 7); c.fill();
      });
    }
    c.fillStyle = dark; c.fillRect(0, h - 14, w, 14);
    // Fade the top so tips are see-through.
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.45, 'rgba(0,0,0,0.85)'); g.addColorStop(1, 'rgba(0,0,0,0.95)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  });
  r = rng(seed * 19 + 9);
  canvasTex(scene, 'groundTile', 256, 720, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, th.soil); g.addColorStop(1, shade(th.soil, -0.35));
    c.fillStyle = g; c.fillRect(0, 20, w, h);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.1})`; c.beginPath(); c.ellipse(r() * w, 50 + r() * (h - 60), 4 + r() * 8, 3 + r() * 4, 0, 0, 7); c.fill(); }
    for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(255,255,255,${0.06 + r() * 0.08})`; c.beginPath(); c.ellipse(r() * w, 50 + r() * (h - 60), 3 + r() * 5, 2 + r() * 3, 0, 0, 7); c.fill(); }
    c.fillStyle = shade(th.grass, -0.3); c.fillRect(0, 14, w, 16);
    c.fillStyle = th.grass; c.fillRect(0, 0, w, 24);
    for (let x = 0; x < w; x += 6) { const bh = 6 + r() * 10; c.beginPath(); c.moveTo(x, 6); c.lineTo(x + 3, 6 - bh); c.lineTo(x + 6, 6); c.fill(); }
    c.fillStyle = shade(th.grass, 0.25); c.fillRect(0, 4, w, 4);
    c.fillStyle = shade(th.grass, -0.3); for (let x = 0; x < w; x += 9) { c.beginPath(); c.arc(x + 4, 26, 6, 0, Math.PI); c.fill(); }
  });
  r = rng(seed * 23 + 11);
  canvasTex(scene, 'bigTree', 300, 420, (c, w, h) => {
    c.fillStyle = '#5b4030'; c.beginPath(); c.moveTo(130, h); c.lineTo(138, 200); c.lineTo(162, 200); c.lineTo(172, h); c.closePath(); c.fill();
    c.fillStyle = '#4a3326'; c.fillRect(150, 200, 8, h - 200);
    crown(c, 150, 150, 135, [th.tree[0], shade(th.tree[0], 0.25), shade(th.tree[0], -0.28)], r);
  });
}
