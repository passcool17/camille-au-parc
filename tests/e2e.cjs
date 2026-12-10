#!/usr/bin/env node
// Browser check: boots the game, plays with keyboard and the touch pad (CDP touch), at 412x915 and 915x412.
// Usage: node tests/e2e.cjs <url> [--shots dir]   (needs playwright-core + /usr/bin/google-chrome)
// Exit 0 = pass, 1 = a check failed.
const PW = process.env.PLAYWRIGHT_CORE || '/workspace/games/trk-tools/node_modules/playwright-core';
const { chromium } = require(PW);
const url = process.argv[2] || 'http://localhost:8765/';
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${info}`); };

async function run(size) {
  const [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 20000 });
  await sleep(800);
  if (shots) await p.screenshot({ path: `${shots}/title-${size}.png` });
  const snap = () => p.evaluate(() => window.__game.scene.snapshot());
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 7, radiusX: 6, radiusY: 6, force: 1 }] });
  const padCenter = async () => p.evaluate(() => { const r = document.getElementById('joyL').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; });
  const settle = async () => { for (let i = 0; i < 30; i++) { const s = await snap(); if (s.onGround && Math.abs(s.vy) < 1) return s; await sleep(100); } return snap(); };
  const startLevel = async (n) => { await p.evaluate((lv) => window.__game.ui.start(lv), n); await sleep(700); return settle(); };

  // Play button
  await p.tap('#bPlay');
  await sleep(900);
  let s = await settle();
  check(`${size} level starts`, s.state === 'play' && s.onGround, JSON.stringify({ x: Math.round(s.x), y: Math.round(s.y), zoom: +s.zoom.toFixed(2) }));
  if (shots) await p.screenshot({ path: `${shots}/play-start-${size}.png` });
  const visible = await p.evaluate(() => ({ touch: !document.getElementById('touch').hidden, hud: !document.getElementById('hud').hidden }));
  check(`${size} touch controls + HUD visible`, visible.touch && visible.hud);
  const tot = await p.evaluate(() => { const L = window.__game.scene.level; return { total: window.__game.scene.total, want: L.melons.length + L.back.melons.length, hud: document.getElementById('hMelonTxt').textContent }; });
  check(`${size} melon total counts both paths`, tot.total === tot.want && tot.hud.endsWith('/' + tot.want), JSON.stringify(tot));

  // Pad directions via real touch on #joyL
  const pc = await padCenter();
  async function padHold(dx, dy, ms) {
    await touch('touchStart', pc.x, pc.y);
    await touch('touchMove', pc.x + dx * pc.r * 0.9, pc.y + dy * pc.r * 0.9);
    // Hold for ms of real time AND at least ~0.35 s of game time (slow headless boxes run few frames).
    const t0 = await p.evaluate(() => window.__game.scene.time);
    let minY = Infinity, mid;
    for (let i = 0; i < 60; i++) {
      await sleep(40);
      mid = await snap();
      minY = Math.min(minY, mid.y);
      const gt = await p.evaluate(() => window.__game.scene.time);
      if (i * 40 >= ms && gt - t0 >= Math.min(0.35, ms / 1000)) break;
    }
    const axes = await p.evaluate(() => window.__game.controls.padAxes());
    await touch('touchEnd');
    return { axes, mid, minY };
  }
  // Hold a key for ms of real time and at least minGame s of game time.
  async function keyHold(code, ms, minGame = 0.3) {
    const t0 = await p.evaluate(() => window.__game.scene.time);
    await p.keyboard.down(code);
    for (let i = 0; i < 80; i++) { await sleep(40); const gt = await p.evaluate(() => window.__game.scene.time); if (i * 40 >= ms && gt - t0 >= minGame) break; }
    const mid = await snap();
    await p.keyboard.up(code);
    return mid;
  }
  let a = await settle();
  let r = await padHold(1, 0, 600);
  let s2 = await settle();
  check(`${size} pad right -> moves right on screen`, s2.x - a.x > 60 && r.axes.x > 0.5, `dx=${Math.round(s2.x - a.x)} axes=${r.axes.x.toFixed(2)},${r.axes.y.toFixed(2)}`);
  a = s2;
  r = await padHold(-1, 0, 400);
  s2 = await settle();
  check(`${size} pad left -> moves left on screen`, a.x - s2.x > 40 && r.axes.x < -0.5, `dx=${Math.round(s2.x - a.x)}`);
  a = s2;
  r = await padHold(0, -1, 220);
  check(`${size} pad up -> goes up on screen (jump)`, a.y - r.minY > 40 && r.axes.y > 0.5, `dy=${Math.round(r.minY - a.y)} axesY=${r.axes.y.toFixed(2)} (module +1 = up)`);
  await settle();

  // Pad down drops through a wooden plank: put Camille on plank 1 (L1 [520,520,180]).
  await p.evaluate(() => { const pl = window.__game.scene.players[0]; pl.body.body.reset(610, 520 - 48); });
  await sleep(200);
  a = await settle();
  r = await padHold(0, 1, 500);
  s2 = await settle();
  check(`${size} pad down -> drops down through plank`, Math.round(a.y) === 520 && s2.y - a.y > 80 && r.axes.y < -0.5, `y ${Math.round(a.y)} -> ${Math.round(s2.y)}`);

  // Jump button
  a = await settle();
  const jb = await p.evaluate(() => { const r = document.getElementById('bJump').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await touch('touchStart', jb.x, jb.y);
  // Poll: on a busy headless box one frame can take 200 ms+, so look for the rise over ~0.25 s of game time.
  const tj = await p.evaluate(() => window.__game.scene.time);
  let mjY = a.y;
  for (let i = 0; i < 25; i++) { await sleep(40); mjY = Math.min(mjY, (await snap()).y); if ((await p.evaluate(() => window.__game.scene.time)) - tj > 0.25) break; }
  await touch('touchEnd');
  check(`${size} jump button -> jumps up`, a.y - mjY > 40, `dy=${Math.round(mjY - a.y)}`);
  await settle();

  // Keyboard: same directions (start from open ground)
  await p.evaluate(() => window.__game.scene.players[0].body.body.reset(900, 640 - 48));
  a = await settle();
  await keyHold('KeyD', 400);
  s2 = await settle();
  check(`${size} key D -> right`, s2.x - a.x > 40, `dx=${Math.round(s2.x - a.x)}`);
  a = s2;
  await keyHold('ArrowLeft', 400);
  s2 = await settle();
  check(`${size} arrow left -> left`, a.x - s2.x > 40, `dx=${Math.round(s2.x - a.x)}`);
  a = s2;
  await p.keyboard.down('KeyW');
  let mkY = a.y;
  const tw = await p.evaluate(() => window.__game.scene.time);
  for (let i = 0; i < 25; i++) { await sleep(40); mkY = Math.min(mkY, (await snap()).y); if ((await p.evaluate(() => window.__game.scene.time)) - tw > 0.25) break; }
  await p.keyboard.up('KeyW');
  check(`${size} key W -> up (jump)`, a.y - mkY > 40, `dy=${Math.round(mkY - a.y)} onGroundBefore=${a.onGround}`);
  await settle();

  // Lane switch: the Lane button (touch) goes to the back path, pad directions stay the same there,
  // key E comes back. Back lane = drawn higher and smaller on screen. Start mid-ground (pit at 1150).
  await p.evaluate(() => window.__game.scene.players[0].body.body.reset(420, 640 - 48));
  a = await settle();
  const lb = await p.evaluate(() => { const r = document.getElementById('bLane').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });
  await touch('touchStart', lb.x, lb.y); await sleep(60); await touch('touchEnd'); await sleep(400);
  let ln = await p.evaluate(() => { const sc = window.__game.scene, pl = sc.players[0]; return { ...sc.snapshot(), spriteY: pl.sprite.y, spriteS: pl.sprite.scaleY, cls: document.getElementById('bLane').className }; });
  check(`${size} lane button -> back path`, ln.lane === 1 && ln.laneT === 1 && ln.y - ln.spriteY > 40 && /back/.test(ln.cls) && lb.w >= 44, `lane=${ln.lane} drawnHigher=${Math.round(ln.y - ln.spriteY)} btn=${Math.round(lb.w)}px`);
  a = await settle();
  r = await padHold(1, 0, 350);
  s2 = await settle();
  check(`${size} back path: pad right -> right`, s2.x - a.x > 40 && s2.lane === 1, `dx=${Math.round(s2.x - a.x)}`);
  a = s2;
  r = await padHold(-1, 0, 350);
  s2 = await settle();
  check(`${size} back path: pad left -> left`, a.x - s2.x > 40 && s2.lane === 1, `dx=${Math.round(s2.x - a.x)}`);
  a = s2;
  r = await padHold(0, -1, 220);
  check(`${size} back path: pad up -> jump`, a.y - r.minY > 40, `dy=${Math.round(r.minY - a.y)}`);
  await settle();
  await p.keyboard.press('KeyE'); await sleep(400);
  ln = await snap();
  check(`${size} key E -> front path`, ln.lane === 0 && ln.laneT === 0, `lane=${ln.lane}`);
  // Lane-only collisions: on the back path, walk past the front hedgehog of level 1 unhurt and take the back melon.
  await p.evaluate(() => { const sc = window.__game.scene, pl = sc.players[0]; pl.body.body.reset(3250, 592); pl.invuln = 0; });
  await p.keyboard.press('KeyE'); await sleep(300);
  a = await snap();
  await p.keyboard.down('KeyD');
  for (let i = 0; i < 80 && (await snap()).x < 3560; i++) await sleep(100);
  await p.keyboard.up('KeyD');
  s2 = await snap();
  check(`${size} back path dodges front hedgehog + takes back melon`, s2.lives === a.lives && s2.collected === a.collected + 1, `lives ${a.lives}->${s2.lives} melons ${a.collected}->${s2.collected}`);
  if (shots) await p.screenshot({ path: `${shots}/lanes-${size}.png` });
  // Back to the front path away from critters (switching into a critter's path would hurt, by design).
  await p.evaluate(() => window.__game.scene.players[0].body.body.reset(900, 640 - 48));
  await sleep(150);
  await p.keyboard.press('KeyE'); await sleep(300);
  await settle();

  // Jump height (held): measure apex
  a = await settle();
  await p.keyboard.down('Space');
  let minY = a.y;
  for (let i = 0; i < 20; i++) { await sleep(40); const q = await snap(); minY = Math.min(minY, q.y); }
  await p.keyboard.up('Space');
  check(`${size} full jump height 150-260 px`, a.y - minY > 150 && a.y - minY < 260, `rise=${Math.round(a.y - minY)}`);
  await settle();

  // Rotation / resize recalculation: pad centre follows layout
  const before = await padCenter();
  await p.setViewportSize({ width: h, height: w });
  await sleep(600);
  const after = await padCenter();
  await p.setViewportSize({ width: w, height: h });
  await sleep(600);
  const back = await padCenter();
  check(`${size} pad recalculated after rotate`, Math.abs(back.x - before.x) < 2 && Math.abs(back.y - before.y) < 2 && (after.x !== before.x || after.y !== before.y), `${Math.round(before.y)} -> ${Math.round(after.y)} -> ${Math.round(back.y)}`);
  a = await settle();
  r = await padHold(1, 0, 400);
  s2 = await settle();
  check(`${size} pad right still right after rotate`, s2.x - a.x > 40, `dx=${Math.round(s2.x - a.x)}`);

  // Stomp a goose on level 1 and collect a melon
  const livesBeforeStomp = await p.evaluate(() => window.__game.scene.lives);
  await p.evaluate(() => {
    const sc = window.__game.scene, g = sc.enemies.find((e) => e.type === 'goose');
    g.mul = 0; // hold the goose still so the drop is deterministic
    sc.players[0].body.body.reset(g.sprite.x, g.sprite.y - 260);
  });
  await sleep(900);
  const st = await p.evaluate(() => ({ dead: window.__game.scene.enemies.filter((e) => !e.alive).length, lives: window.__game.scene.lives, score: window.__game.scene.score }));
  check(`${size} stomp goose`, st.dead >= 1 && st.lives === livesBeforeStomp, JSON.stringify({ ...st, livesBeforeStomp }));
  await p.evaluate(() => { const sc = window.__game.scene, m = sc.melons[0]; sc.players[0].body.body.reset(m.x, m.y - 40); }); // body centre above the ground (feet = centre + 48)
  await sleep(400);
  s = await snap();
  check(`${size} melon pickup`, s.collected >= 1, `collected=${s.collected}`);
  if (shots) await p.screenshot({ path: `${shots}/play-action-${size}.png` });

  const vv = await p.evaluate(() => visualViewport.scale);
  const lay = await p.evaluate(() => ({ iw: innerWidth, ih: innerHeight, sx: scrollX, sy: scrollY, cv: document.querySelector('canvas').style.width, snap: window.__game.scene.snapshot(), top: window.__game.scene.viewTop, band: window.__game.scene.band }));
  check(`${size} no page zoom after taps`, Math.abs(vv - 1) < 0.01, `visualViewport.scale=${vv} ${JSON.stringify(lay)}`);
  // Pause menu
  await p.tap('#bPause'); await sleep(400);
  const paused = await p.evaluate(() => !document.getElementById('sPause').hidden && window.__game.scene.paused);
  check(`${size} pause opens`, paused);
  if (shots) await p.screenshot({ path: `${shots}/pause-${size}.png` });
  await p.tap('#bResume'); await sleep(300);

  // Win level 1 by teleport after collecting all melons: checks results screen + saved ghost
  await p.evaluate(() => { const sc = window.__game.scene; for (const m of sc.melons) if (!m.taken) { m.taken = true; m.img.setVisible(false); sc.collected++; } sc.players[0].body.body.reset(sc.level.goal - 20, 560); });
  await sleep(2200);
  const done = await p.evaluate(() => ({ shown: !document.getElementById('sDone').hidden, save: JSON.parse(localStorage.getItem('cap.save.v1') || '{}'), ghost: !!localStorage.getItem('cap.ghost.v2.1.normal') }));
  check(`${size} level complete + saved`, done.shown && done.save.unlocked >= 2 && done.ghost, `unlocked=${done.save.unlocked} ghost=${done.ghost}`);
  if (shots) await p.screenshot({ path: `${shots}/done-${size}.png` });

  // Each level boots, fps sample
  const fps = [];
  for (let n = 1; n <= 5; n++) {
    s = await startLevel(n);
    await sleep(4500);
    const f = await p.evaluate(() => window.__game.game.loop.actualFps);
    fps.push(Math.round(f));
    if (shots) await p.screenshot({ path: `${shots}/level${n}-${size}.png` });
    check(`${size} level ${n} boots`, s.state === 'play' && s.onGround);
  }
  // Ghost visible on replay of level 1
  await startLevel(1);
  const gh = await p.evaluate(() => !!window.__game.scene.ghost);
  check(`${size} ghost replays`, gh);
  check(`${size} console clean`, errs.length === 0, errs.slice(0, 5).join(' | '));
  console.log(`INFO ${size} fps (headless swiftshader, not a phone): ${fps.join(', ')}`);
  await b.close();
}

(async () => {
  for (const size of (process.env.SIZES || '412x915,915x412').split(',')) await run(size);
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
