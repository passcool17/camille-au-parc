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
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('cap.ghost.v1.1.normal', 'x'); localStorage.setItem('cap.ghost.v2.1.normal', 'y'); } });
  await p.goto(url, { waitUntil: 'load', timeout: 90000 });
  await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 20000 });
  await sleep(800);
  if (shots) await p.screenshot({ path: `${shots}/title-${size}.png` });
  const snap = () => p.evaluate(() => window.__game.scene.snapshot());
  const innerHeightCss = h;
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
  const hudFit = await p.evaluate(() => [...document.querySelectorAll('#hud .chip, #hud .icon-btn')].filter((e) => !e.hidden).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id, l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }; }));
  check(`${size} HUD fits the width (44px-ish buttons)`, hudFit.every((e) => e.l >= 0 && e.r <= w) && hudFit.filter((e) => /^b/.test(e.id)).every((e) => e.w >= 40), JSON.stringify(hudFit));
  const tot = await p.evaluate(() => { const L = window.__game.scene.level; return { total: window.__game.scene.total, want: L.melons.length, hud: document.getElementById('hMelonTxt').textContent }; });
  check(`${size} melon total`, tot.total === tot.want && tot.hud.endsWith('/' + tot.want), JSON.stringify(tot));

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

  // v1.2 depth: 8 back planes + foreground camera; trunks recycle, fade over Camille/hazards/melons.
  const dp = await p.evaluate(() => { const sc = window.__game.scene, P = sc.parallax; return { planes: P.layers.map((l) => l.L.key), cams: sc.cameras.cameras.map((c) => c.name), trunks: P.trunks.length, vines: P.vines.length, tier: window.__game.tier, lanes: !!document.getElementById('bLane') }; });
  check(`${size} depth planes + fg camera, no lanes`, dp.tier > 0 || (dp.planes.length >= 8 && dp.vines > 0), JSON.stringify(dp));
  check(`${size} cameras bg/world/fg in order`, dp.cams.join() === 'bg,,fg' && dp.trunks === 3 && !dp.lanes, dp.cams.join('|'));
  // Park a trunk over Camille: it must fade (alpha < 0.5) within ~0.5 s of game time.
  await p.evaluate(() => { const sc = window.__game.scene; sc.players[0].body.body.reset(560, 592); sc.snapCam = true; }); await settle(); await sleep(300);
  await p.evaluate(() => { const sc = window.__game.scene, P = sc.parallax, pl = sc.players[0]; const z = sc.cam.zoom, sx = (pl.x - sc.viewLeft) * z; const zz = z * (1 + (sc.zoomM - 1) * 1.5) / sc.zoomM, want = sc.viewLeft * 2 + sx / zz; const k = Math.round(want / P.trunkPool.G); pl.body.body.reset(pl.x + (P.trunkPool.at(k) - want) / 2, 592); sc.snapCam = true; });
  for (let i = 0; i < 20; i++) { await sleep(60); if ((await p.evaluate(() => window.__game.scene.time)) > 0) break; }
  await keyHold('KeyS', 500, 0.5);
  const fade = await p.evaluate(() => { const sc = window.__game.scene, pl = sc.players[0], z = sc.cam.zoom, sx = (pl.x - sc.viewLeft) * z; return sc.parallax.trunks.map((t) => ({ x: Math.round(t.trunk.x), w: Math.round(t.trunk.displayWidth), a: +t.a.toFixed(2) })).concat([{ camille: Math.round(sx) }]); });
  const over = fade.filter((t) => t.w && Math.abs(t.x - fade[fade.length - 1].camille) < t.w / 2);
  check(`${size} trunk over Camille fades`, over.length > 0 && over.every((t) => t.a < 0.5), JSON.stringify(fade));
  // Long run: object count stays flat while scrolling (chunk recycling). Quality pinned so headless
  // auto-lightening (a real tier drop, by design) does not change the count mid-test.
  await p.evaluate(() => { window.__game.save.quality = 'high'; window.__game.applyQuality(); }); await sleep(300);
  const n0 = await p.evaluate(() => ({ kids: window.__game.scene.children.list.length, own: window.__game.scene.parallax.count(), rec: window.__game.scene.parallax.trunkPool.recycled }));
  for (let k = 0; k < 3; k++) {
    await p.evaluate(() => window.__game.scene.players[0].body.body.reset(260, 640 - 48));
    await keyHold('KeyD', 1500, 1.2);
  }
  const n1 = await p.evaluate(() => ({ kids: window.__game.scene.children.list.length, own: window.__game.scene.parallax.count(), rec: window.__game.scene.parallax.trunkPool.recycled }));
  check(`${size} chunk recycling: object count flat`, n1.kids === n0.kids && n1.own === n0.own && n1.rec > n0.rec, `${JSON.stringify(n0)} -> ${JSON.stringify(n1)}`);
  await p.evaluate(() => { window.__game.save.quality = 'auto'; window.__game.applyQuality(); window.__game.scene.players[0].body.body.reset(900, 640 - 48); });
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
  const done = await p.evaluate(() => ({ shown: !document.getElementById('sDone').hidden, save: JSON.parse(localStorage.getItem('cap.save.v1') || '{}'), ghost: !!localStorage.getItem('cap.ghost.v3.1.normal'), old: Object.keys(localStorage).filter((k) => /^cap\.ghost\.v[12]\./.test(k)) }));
  check(`${size} level complete + saved`, done.shown && done.save.unlocked >= 2 && done.ghost, `unlocked=${done.save.unlocked} ghost=${done.ghost}`);
  check(`${size} old ghost keys purged`, done.old.length === 0, done.old.join());
  // Every button of the results panel fits on screen (landscape P3).
  const fit = await p.evaluate(() => [...document.querySelectorAll('#sDone .btn')].map((b) => { const r = b.getBoundingClientRect(); return { id: b.id || b.dataset.t, bottom: Math.round(r.bottom), top: Math.round(r.top) }; }));
  check(`${size} results buttons all on screen`, fit.every((b) => b.top >= 0 && b.bottom <= innerHeightCss), JSON.stringify(fit));
  if (shots) await p.screenshot({ path: `${shots}/done-${size}.png` });

  // Level list: melon count and icon on one line; settings panel fits; fullscreen button present.
  await p.tap('#sDone [data-to-levels]'); await sleep(500);
  const wrap = await p.evaluate(() => [...document.querySelectorAll('.level-meta .nowrap')].map((n) => { const img = n.querySelector('img').getBoundingClientRect(), r = n.getBoundingClientRect(); return Math.abs(img.top + img.height / 2 - (r.top + r.height / 2)) < 12 && n.getClientRects().length === 1; }));
  check(`${size} level list: melon icon stays with its count`, wrap.length === 5 && wrap.every(Boolean), JSON.stringify(wrap));
  if (shots) await p.screenshot({ path: `${shots}/levels-${size}.png` });
  await p.evaluate(() => window.__game.ui.show('sSettings')); await sleep(300);
  const sf = await p.evaluate(() => { const r = document.querySelector('#sSettings .panel').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), sh: document.querySelector('#sSettings .panel').scrollHeight, ch: document.querySelector('#sSettings .panel').clientHeight }; });
  check(`${size} settings panel fits (no hidden scroll)`, sf.top >= 0 && sf.bottom <= h && sf.sh <= sf.ch + 2, JSON.stringify(sf));
  if (shots) await p.screenshot({ path: `${shots}/settings-${size}.png` });
  const fsb = await p.evaluate(() => { const b = document.getElementById('bFull'); return { exists: !!b, hidden: b && b.hidden, label: b && b.getAttribute('aria-label') }; });
  check(`${size} fullscreen button`, fsb.exists && !fsb.hidden && !!fsb.label, JSON.stringify(fsb));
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


// v1.2.2 checks: short landscape panels fit, intro zoom settles before the still zoom, Camille's size, thin dirt, index.html spaces.
async function v122() {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const html = await (await fetch(url)).text();
  check('index.html: no regular space before : ! ? ;', !/[^\s>] [:!?;](?=[\s"<])/.test(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '')));
  for (const [w, h] of [[915, 412], [844, 390], [740, 360], [667, 375], [640, 360]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto(url, { waitUntil: 'load', timeout: 90000 });
    await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 20000 });
    await sleep(500);
    const bad = await p.evaluate(() => ['sTitle', 'sLevels', 'sSettings', 'sPause', 'sDone', 'sOver'].map((id) => {
      window.__game.ui.show(id);
      const el = document.getElementById(id), pn = el.querySelector('.panel'), r = pn.getBoundingClientRect();
      return { id, over: pn.scrollHeight - pn.clientHeight, top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight };
    }).filter((x) => x.over > 1 || x.top < 0 || x.bottom > x.vh));
    check(`${w}x${h} panels fit without scrolling`, bad.length === 0, JSON.stringify(bad));
    await ctx.close();
  }
  for (const [w, h, minPct] of [[412, 915, 13], [915, 412, 17]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto(url, { waitUntil: 'load', timeout: 90000 });
    await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 20000 });
    await sleep(400);
    await p.evaluate(() => window.__game.ui.start(1));
    await sleep(300);
    const zs = [];
    for (let i = 0; i < 30; i++) {
      const q = await p.evaluate(() => { const sc = window.__game.scene; return { t: sc.introT, m: sc.zoomM, still: sc.stillT }; });
      zs.push(q); if (q.t > 4.2) break; await sleep(250);
    }
    const atIntroEnd = zs.filter((q) => q.t >= 2.2 && q.t < 2.6).pop();
    const early = zs.filter((q) => q.t > 0.3 && q.t < 1.5);
    const last = zs[zs.length - 1];
    check(`${w}x${h} intro zoom eases down to ~x1 before the still zoom starts`, early.every((q) => q.m > 1.03 && q.still === 0) && (!atIntroEnd || atIntroEnd.m < 1.03) && last.m > 1.04, JSON.stringify({ early: early.map((q) => +q.m.toFixed(2)), end: atIntroEnd && +atIntroEnd.m.toFixed(2), last }));
    await p.evaluate(() => { window.__game.scene.stillT = 0; window.__game.scene.zoomM = 1; window.__game.scene.introT = 99; });
    await sleep(100);
    // Camille's visible height (opaque rows of her frame) and the dirt below the ground line, as % of the screen height
    const m = await p.evaluate(() => {
      const sc = window.__game.scene, pl = sc.players[0], f = sc.textures.getFrame('atlas', 'camille/idle-1');
      const cv = document.createElement('canvas'); cv.width = f.width; cv.height = f.height;
      const c = cv.getContext('2d'); c.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.width, f.height);
      const d = c.getImageData(0, 0, f.width, f.height).data; let top = f.height, bot = 0;
      for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (d[(y * f.width + x) * 4 + 3] > 40) { top = Math.min(top, y); bot = Math.max(bot, y); }
      const k = (bot - top + 1) / f.height, z = sc.zDev * sc.zoomM / sc.app.dpr;
      const groundCss = (640 - sc.viewTop) * sc.cam.zoom / sc.app.dpr;
      return { pct: +(100 * pl.sprite.displayHeight * k * z / sc.zDev * sc.zDev / innerHeight).toFixed(1), dirtPct: +(100 * (innerHeight - groundCss) / innerHeight).toFixed(1), z: +z.toFixed(2) };
    });
    check(`${w}x${h} Camille >= ${minPct}% of the screen height`, m.pct >= minPct, JSON.stringify(m));
    console.log(`INFO ${w}x${h} Camille ${m.pct}% of screen height; ground line to bottom ${m.dirtPct}%`);
    await ctx.close();
  }
  await b.close();
}

(async () => {
  for (const size of (process.env.SIZES || '412x915,915x412').split(',')) await run(size);
  await v122();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
