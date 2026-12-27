#!/usr/bin/env node
// Stuck-movement proof (v1.3.0): after a launch (spring, seesaw, ramp, stomp, hurt, swing jump) set launchLock = t + lock.
// Falling in a pit (or a duo catch-up) calls player.reset(), which restarted the player clock t at 0 but kept the old
// launchLock, so horizontal control stayed locked until t passed the old value: Camille stood idle and ignored left/right.
// Scenario: level 2, run right, bounce on the spring at x=... (or force a launch), reach the checkpoint, fall in the pit,
// respawn, keep holding right. PASS = Camille moves again within 0.6 s of respawn.
// Usage: node tests/proof-stuck.cjs <url>
const PW = process.env.PLAYWRIGHT_CORE || '/workspace/stage-live/node_modules/playwright-core';
const { chromium } = require(PW);
const url = process.argv[2] || 'http://localhost:8765/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };

async function scenario(browser, size, level, mobile) {
  const [w, h] = size.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load', timeout: 90000 });
  await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 30000 });
  await p.evaluate((lv) => window.__game.ui.start(lv), level);
  await sleep(900);
  await p.evaluate(() => { const sc = window.__game.scene; for (const e of sc.enemies) { e.alive = false; e.sprite.body.enable = false; } sc.lives = 9; });
  const info = () => p.evaluate(() => { const sc = window.__game.scene, pl = sc.players[0]; return { x: pl.x, y: pl.y, lives: sc.lives, t: pl.t, lock: pl.launchLock || 0, state: sc.state, cp: sc.lastCheckpoint }; });
  // 1. a launch earlier in the run (spring / seesaw / ramp / stomp / hurt all call launch()).
  await p.evaluate(() => { const pl = window.__game.scene.players[0]; pl.launch(null, -600, 0.3); });
  await sleep(3000); // let the player clock run so the stale lock is clearly in the future after respawn
  // 2. reach the checkpoint so respawn happens there (green flag)
  const cp = await p.evaluate(() => window.__game.scene.level.checkpoints[0]);
  await p.evaluate((cp) => { const sc = window.__game.scene; const pl = sc.players[0]; pl.body.body.reset(cp - 60, 560); pl.prevFeet = pl.y; }, cp);
  await p.keyboard.down('KeyD');
  for (let i = 0; i < 30; i++) { await sleep(100); if ((await info()).cp === cp) break; }
  const reached = (await info()).cp === cp;
  // 3. fall into the next pit while still holding right
  const pit = await p.evaluate(() => { const sc = window.__game.scene, pl = sc.players[0]; for (let x = pl.x + 20; x < sc.level.width; x += 10) if (sc.groundBelow(x, 0) == null) return x; return null; });
  let respawn = null, before = await info(), prev = before;
  for (let i = 0; i < 400 && pit != null; i++) {
    await sleep(50);
    const s = await info();
    if (s.lives < before.lives || (prev && prev.x - s.x > 300)) { respawn = s; break; }
    prev = s;
    before = s.y < 1500 ? s : before;
  }
  if (respawn) await p.waitForFunction(() => window.__game.scene.players[0].t >= 0.5, null, { timeout: 20000 }).catch(() => {}); // game clock, not wall clock
  const after = await info();
  await p.keyboard.up('KeyD');
  const moved = respawn ? after.x - respawn.x : 0;
  check(size + ' L' + level + ' checkpoint reached', reached, 'cp=' + cp + ' pit=' + pit);
  check(size + ' L' + level + ' moves right by game time t >= 0.5 s after respawn following a launch', !!respawn && moved > 60 && after.t > respawn.t, JSON.stringify({ respawnX: respawn && Math.round(respawn.x), afterX: Math.round(after.x), moved: Math.round(moved), t: +after.t.toFixed(2), launchLock: +after.lock.toFixed(2) }));
  check(size + ' L' + level + ' console clean', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  await scenario(browser, '412x915', 2, true);
  await scenario(browser, '915x412', 2, true);
  await scenario(browser, '1280x800', 2, false);
  await scenario(browser, '412x915', 4, true);
  await browser.close();
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
