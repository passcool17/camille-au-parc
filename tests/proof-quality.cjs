#!/usr/bin/env node
// Auto quality in a real browser: how fast does it react, and in which order do the planes go?
// Mode "natural" = the box's own speed (SwiftShader, ~20 fps at dpr 2); mode "20fps"/"30fps" = rAF paced slower than 45 fps.
// Usage: node tests/proof-quality.cjs <url>
const PW = process.env.PLAYWRIGHT_CORE || '/workspace/games/trk-tools/node_modules/playwright-core';
const { chromium } = require(PW);
const url = process.argv[2] || 'http://localhost:8765/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function run(b, mode) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  if (mode !== 'natural') await ctx.addInitScript((fps) => { const period = 1000 / fps; let last = 0; window.requestAnimationFrame = (cb) => setTimeout(() => { last = performance.now(); cb(last); }, Math.max(0, period - (performance.now() - last))); }, parseInt(mode));
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: 'load', timeout: 90000 });
  await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 20000 });
  await sleep(500);
  await p.evaluate(() => { localStorage.setItem('cap.save.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('cap.save.v1') || '{}'), quality: 'auto', autoTier: 0 })); });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 20000 });
  await sleep(500);
  await p.evaluate(() => { window.__game.ui.start(1); window.__t0 = performance.now(); window.__ev = []; const a = window.__game, o = a.lighten; a.lighten = (f) => { window.__ev.push({ t: +((performance.now() - window.__t0) / 1000).toFixed(1), fps: +f.toFixed(1) }); return o(f); }; });
  const log = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 28000) {
    const s = await p.evaluate(() => { const a = window.__game, P = a.scene.parallax; return { tier: a.tier, dpr: a.dpr, planes: P.layers.map((l) => l.L.key), grass: !!P.grass, vines: P.vines.length, trunks: P.trunks.length, t: (performance.now() - window.__t0) / 1000, fps: a.scene.lastFps || 0 }; });
    if (s.tier !== (log.length ? log[log.length - 1].tier : -1)) log.push(s);
    await sleep(150);
  }
  const ev = await p.evaluate(() => window.__ev);
  await ctx.close();
  return ['lighten calls (in-page clock, s after level start): ' + ev.map((e) => `${e.t}s@${e.fps}fps`).join('  '), ...log.map((s) => `tier ${s.tier} at ${s.t.toFixed(1)} s: dpr ${s.dpr}, planes ${s.planes.length} (${s.planes.join(',')}), grass ${s.grass}, vines ${s.vines}, trunks ${s.trunks}`)];
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  for (const mode of ['natural', '20fps', '30fps']) { console.log('== ' + mode); for (const l of await run(b, mode)) console.log('  ' + l); }
  await b.close();
})();
