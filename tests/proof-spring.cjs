#!/usr/bin/env node
// Spring proof in a real browser at fixed frame rates. requestAnimationFrame is paced to the target fps
// (setTimeout), so 15/20/30/60 fps are exact, not "whatever the box does". Real Space key, level 4.
// Usage: node tests/proof-spring.cjs <url> [tries-per-position=2]
const PW = process.env.PLAYWRIGHT_CORE || '/workspace/games/trk-tools/node_modules/playwright-core';
const { chromium } = require(PW);
const url = process.argv[2] || 'http://localhost:8765/';
const PASSES = +(process.argv[3] || 2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(b, fps) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript((fps) => {
    try { const k = 'cap.save.v1', s = JSON.parse(localStorage.getItem(k) || '{}'); s.quality = 'light'; localStorage.setItem(k, JSON.stringify(s)); } catch (e) {}
    const period = 1000 / fps; let last = 0;
    window.requestAnimationFrame = (cb) => setTimeout(() => { last = performance.now(); cb(last); }, Math.max(0, period - (performance.now() - last)));
  }, fps);
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 20000 });
  await sleep(500);
  await p.evaluate(() => window.__game.ui.start(4));
  await sleep(1200);
  const kill = () => p.evaluate(() => { const sc = window.__game.scene; sc.enemies.forEach((e) => { e.alive = false; e.sprite.setVisible(false); e.sprite.body.enable = false; }); });
  const jump = () => p.evaluate(() => new Promise((resolve) => {
    const sc = window.__game.scene, pl = sc.players[0];
    const key = (t, c) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true }));
    let hits = 0; const oh = sc.handleEvents.bind(sc); sc.handleEvents = (ev) => { for (const e of ev) if (e.type === 'spring') hits++; return oh(ev); };
    const y0 = pl.y; key('keydown', 'Space'); setTimeout(() => key('keyup', 'Space'), 300);
    let minY = 9999, n = 0; const t0 = performance.now();
    const tick = () => { n++; minY = Math.min(minY, pl.y); if (performance.now() - t0 < 1800) requestAnimationFrame(tick); else { sc.handleEvents = oh; resolve({ hits, jumped: y0 - minY > 50, fps: n / ((performance.now() - t0) / 1000) }); } };
    requestAnimationFrame(tick);
  }));
  const res = [];
  for (let pass = 0; pass < PASSES; pass++) {
    for (let x = 1186; x <= 1258; x += 8) {
      await kill();
      await p.evaluate(([sx]) => window.__game.scene.players[0].reset(sx, 560), [x]);
      await sleep(900);
      const r = await jump();
      res.push({ x, ...r });
    }
  }
  const J = res.filter((r) => r.jumped);
  // Level 4 finishable: the spring melon (about x 1185, y 200) must be reachable. Jump onto the spring, steer left in the air.
  const melon = [];
  for (let i = 0; i < 10; i++) {
    await p.evaluate(() => window.__game.ui.start(4));
    await sleep(1100);
    await kill();
    await p.evaluate(() => window.__game.scene.players[0].reset(1235, 560));
    await sleep(900);
    const got = await p.evaluate(() => new Promise((resolve) => {
      const sc = window.__game.scene;
      const key = (t, c) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true }));
      const m = sc.melons.find((q) => q.x === 1185 && q.y === 200);
      if (!m || m.taken) return resolve({ none: true });
      key('keydown', 'Space'); setTimeout(() => key('keyup', 'Space'), 300);
      // closed-loop steering like a player would: hold left/right toward the melon while airborne
      let dir = 0; const t0 = performance.now();
      const steer = (d) => { if (d === dir) return; if (dir) key('keyup', dir < 0 ? 'KeyA' : 'KeyD'); if (d) key('keydown', d < 0 ? 'KeyA' : 'KeyD'); dir = d; };
      const tick = () => {
        const pl = sc.players[0], dx = m.x - pl.x;
        if (performance.now() - t0 > 400) steer(Math.abs(dx) < 12 ? 0 : dx < 0 ? -1 : 1);
        if (m.taken || performance.now() - t0 > 3000) { steer(0); return resolve({ taken: m.taken }); }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));
    melon.push(got);
  }
  await ctx.close();
  const spring = res.filter((r) => r.jumped && r.hits > 0).length;
  return { fps, measured: `${Math.round(Math.min(...res.map((r) => r.fps)))}-${Math.round(Math.max(...res.map((r) => r.fps)))}`, tries: J.length, spring, notJumped: res.length - J.length, springMelon: `${melon.filter((m) => m.taken).length}/${melon.length}`, errs: errs.slice(0, 3) };
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  let bad = 0;
  for (const fps of [15, 20, 30, 60]) { const r = await run(b, fps); console.log(JSON.stringify(r)); if (r.spring < r.tries) bad++; }
  await b.close();
  console.log(bad ? 'SOME MISSES' : 'ALL SPRING TRIES HIT');
  process.exit(bad ? 1 : 0);
})();
