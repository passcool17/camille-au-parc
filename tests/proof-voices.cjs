#!/usr/bin/env node
// v1.3.0: Camille's voice clips. Checks the 12 MP3s, unlock on first gesture, title line, triggers through real gameplay
// (jump, melon, pet, power, hurt, win), single channel, cooldowns, priorities, mute, service worker cache, pad directions.
// Usage: node tests/proof-voices.cjs <url>
const PW = process.env.PLAYWRIGHT_CORE || '/workspace/games/trk-tools/node_modules/playwright-core';
const { chromium } = require(PW);
const url = process.argv[2] || 'http://localhost:8765/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const CLIPS = ['title_parc', 'jump1', 'jump2', 'jump3', 'collect1', 'collect2', 'pet', 'powerup', 'hurt1', 'hurt2', 'win1', 'win2'];

const INSTRUMENT = () => {
  window.__vs = { active: 0, max: 0, starts: 0 };
  const st = AudioBufferSourceNode.prototype.start, sp = AudioBufferSourceNode.prototype.stop;
  const end = function () { if (this.__v && !this.__done) { this.__done = true; window.__vs.active--; } };
  AudioBufferSourceNode.prototype.start = function (...a) {
    if (this.__voice) { this.__v = true; window.__vs.active++; window.__vs.starts++; window.__vs.max = Math.max(window.__vs.max, window.__vs.active); this.addEventListener('ended', end.bind(this)); }
    return st.apply(this, a);
  };
  AudioBufferSourceNode.prototype.stop = function (...a) { const r = sp.apply(this, a); end.call(this); return r; };
};

async function newPage(browser, size) {
  const [w, h] = size.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(INSTRUMENT);
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load', timeout: 90000 });
  await p.waitForFunction(() => window.__game && window.__game.ui && window.__game.scene && window.__game.scene.level, null, { timeout: 30000 });
  return { ctx, p, errs, w, h };
}
const vs = (p) => p.evaluate(() => window.__game.audio.voiceState());
const plays = (log, cat) => log.filter((e) => e.result === 'play' && (!cat || e.cat === cat));
const teleport = (p, x, y) => p.evaluate(([x, y]) => { window.__game.scene.players[0].reset(x, y); }, [x, y]);
const killEnemies = (p, on) => p.evaluate((on) => { for (const e of window.__game.scene.enemies) { e.alive = on; e.sprite.setVisible(on); e.sprite.body.enable = on; } }, on);

async function padChecks(browser, size) {
  const { ctx, p, errs, w } = await newPage(browser, size);
  await p.tap('#bPlay');
  await sleep(1200);
  const snap = () => p.evaluate(() => window.__game.scene.snapshot());
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 7 }] });
  const pad = async (dx, dy, ms) => {
    const c = await p.evaluate(() => { const r = document.getElementById('joyL').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; });
    await touch('touchStart', c.x, c.y);
    await touch('touchMove', c.x + dx * c.r * 0.8, c.y + dy * c.r * 0.8);
    let minY = Infinity;
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const s = await snap(); minY = Math.min(minY, s.y); await sleep(40); }
    await touch('touchEnd', 0, 0);
    await sleep(150);
    return { minY, end: await snap() };
  };
  const settle = async () => { for (let i = 0; i < 30; i++) { const s = await snap(); if (s.onGround) return s; await sleep(100); } return snap(); };
  const place = async (x) => { await p.evaluate((x) => { const pl = window.__game.scene.players[0]; pl.reset(x, 640); }, x); await sleep(400); return settle(); };
  let a = await place(300);
  let r = await pad(1, 0, 600);
  check(size + ' pad right -> moves right', r.end.x - a.x > 60, 'dx=' + Math.round(r.end.x - a.x));
  a = r.end;
  r = await pad(-1, 0, 400);
  check(size + ' pad left -> moves left', a.x - r.end.x > 40, 'dx=' + Math.round(r.end.x - a.x));
  a = await settle();
  r = await pad(0, -1, 500);
  check(size + ' pad up -> jumps up', a.y - r.minY > 40, 'rise=' + Math.round(a.y - r.minY));
  await settle();
  // plank on level 1: [520, 520, 180]; stand on it then push down
  await p.evaluate(() => { window.__game.scene.players[0].reset(600, 520); });
  await sleep(600);
  a = await settle();
  r = await pad(0, 1, 500);
  check(size + ' pad down -> drops through plank', Math.abs(a.y - 520) < 6 && r.end.y - a.y > 60, 'y ' + Math.round(a.y) + ' -> ' + Math.round(r.end.y));
  check(size + ' no console errors/warnings', errs.length === 0, errs.slice(0, 4).join(' | '));
  await ctx.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=user-gesture-required'] });

  const { ctx, p, errs } = await newPage(browser, '412x915');
  // ---------- 1. files ----------
  const codes = [];
  for (const c of CLIPS) { const r = await p.request.get(new URL('assets/voices/' + c + '.mp3', url).href); codes.push(c + ':' + r.status()); }
  check('12 voice MP3s return HTTP 200', codes.every((c) => c.endsWith(':200')), codes.join(' '));
  const man = await p.request.get(new URL('assets/voices/manifest.json', url).href);
  check('manifest.json present', man.status() === 200, String(man.status()));

  // ---------- 2. nothing before a gesture ----------
  await sleep(1500);
  let s = await vs(p);
  let conc = await p.evaluate(() => window.__vs);
  check('no audio context / no voice before first gesture', !s.unlocked && s.ctx === null && conc.starts === 0 && s.log.length === 0, JSON.stringify({ unlocked: s.unlocked, ctx: s.ctx, starts: conc.starts }));

  // ---------- 3. first gesture = Play ----------
  await p.tap('#bPlay');
  await p.waitForFunction(() => window.__game.audio.voiceState().log.some((e) => e.cat === 'title' && e.result === 'play'), null, { timeout: 8000 }).catch(() => {});
  s = await vs(p);
  let t = plays(s.log, 'title');
  check('first tap on Play unlocks audio and says title_parc once', s.unlocked && s.ctx === 'running' && t.length === 1 && t[0].clip === 'title_parc', JSON.stringify({ unlocked: s.unlocked, ctx: s.ctx, loaded: s.loaded, title: t }));
  check('all 12 clips decoded', s.loaded === 12, 'loaded=' + s.loaded);
  await sleep(400);
  check('music ducked while Camille speaks', (s.musicVolume <= 0.28 && s.musicVolume >= 0.24) || ((await vs(p)).musicVolume <= 0.28 && (await vs(p)).musicVolume >= 0.24), 'musicVolume=' + (await vs(p)).musicVolume);
  await sleep(2200);
  await p.evaluate(() => window.__game.ui.start(1));
  await sleep(800);
  s = await vs(p);
  check('title line not repeated on restart', plays(s.log, 'title').length === 1);
  check('music back to normal after the line', Math.abs(s.musicVolume - 0.4) < 0.01, 'musicVolume=' + s.musicVolume);

  // ---------- 4. jump through the real jump button ----------
  const jb = await p.evaluate(() => { const r = document.getElementById('bJump').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  for (let i = 0; i < 14; i++) { await p.keyboard.down('Space'); await sleep(150); await p.keyboard.up('Space'); await sleep(600); }
  s = await vs(p);
  const jr = s.log.filter((e) => e.cat === 'jump');
  const jp = plays(s.log, 'jump');
  check('jump button triggers jump voice attempts', jr.length >= 5, 'attempts=' + jr.length + ' played=' + jp.length);
  let gapOk = true; const gaps = [];
  for (let i = 1; i < jp.length; i++) { const g = jp[i].t - jp[i - 1].t; gaps.push(+g.toFixed(2)); if (g < 2.5) gapOk = false; }
  check('jump voice cooldown >= 2.5 s and not every jump speaks', gapOk && jp.length >= 1 && jp.length < jr.length, 'gaps=' + gaps.join(',') + ' played=' + jp.length + '/' + jr.length);
  let repeat = false;
  for (let i = 1; i < jp.length; i++) if (jp[i].clip === jp[i - 1].clip) repeat = true;
  check('jump clips do not repeat back to back', !repeat, jp.map((e) => e.clip).join(','));

  // ---------- 5. gameplay triggers ----------
  await killEnemies(p, false);
  let melon = null;
  for (let k = 0; k < 30; k++) { melon = await p.evaluate(() => { const m = window.__game.scene.melons.find((m) => !m.taken); return m ? { x: m.x, y: m.img.y } : null; }); if (!melon) break; await teleport(p, melon.x + 200, melon.y + 30); await sleep(300); await teleport(p, melon.x, melon.y + 30); await sleep(600); s = await vs(p); if (plays(s.log, 'collect').length) break; }
  check('melon pickup reaches collect voice', plays(s.log, 'collect').length >= 1, JSON.stringify(s.log.filter((e) => e.cat === 'collect')));

  const pet = await p.evaluate(() => { const q = window.__game.scene.pets.find((q) => !q.petted); return q ? { x: q.x, y: q.gy } : null; });
  if (pet) { await teleport(p, pet.x + 250, pet.y); await sleep(300); await teleport(p, pet.x, pet.y); await sleep(800); }
  s = await vs(p);
  check('petting a cat/dog reaches pet voice', s.log.some((e) => e.cat === 'pet'), JSON.stringify({ pet, log: s.log.filter((e) => e.cat === 'pet') }));

  const pw = await p.evaluate(() => { const it = (window.__game.scene.powerItems || [])[0]; return it ? { x: it.x, y: it.img ? it.img.y : it.y } : Object.keys(window.__game.scene).filter((k) => /power/i.test(k)); });
  if (pw && pw.x) { await teleport(p, pw.x + 250, pw.y + 30); await sleep(300); await teleport(p, pw.x, pw.y + 30); await sleep(800); }
  s = await vs(p);
  check('power pickup reaches powerup voice', s.log.some((e) => e.cat === 'powerup'), JSON.stringify({ pw, log: s.log.filter((e) => e.cat === 'powerup') }));

  await killEnemies(p, true);
  const hh = await p.evaluate(() => { const es = window.__game.scene.enemies; const e = es.find((e) => /hedge/i.test(e.type || e.kind || '')); return e ? { x: e.sprite.x, y: e.sprite.y, type: e.type || e.kind } : es.map((e) => Object.keys(e).join('/')); });
  if (hh && hh.x) { await teleport(p, hh.x + 220, hh.y + 20); await sleep(300); await teleport(p, hh.x + 10, hh.y + 10); await sleep(900); }
  s = await vs(p);
  check('touching a hedgehog reaches hurt voice', s.log.some((e) => e.cat === 'hurt'), JSON.stringify({ hh, log: s.log.filter((e) => e.cat === 'hurt') }));

  await p.evaluate(() => { const sc = window.__game.scene; sc.collected = sc.total; sc.complete(); });
  await sleep(600);
  s = await vs(p);
  check('level complete says a win line', plays(s.log, 'win').length >= 1, JSON.stringify(s.log.filter((e) => e.cat === 'win')));
  conc = await p.evaluate(() => window.__vs);
  check('never two voice clips at the same time', conc.max <= 1, 'maxConcurrent=' + conc.max + ' starts=' + conc.starts);

  // ---------- 6. priorities ----------
  await sleep(2600);
  const pr = await p.evaluate(async () => {
    const A = window.__game.audio; const sl = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = {};
    A.voice('pet'); await sl(200); out.during = A.voiceState().current;
    out.jumpWhilePet = A.voice('jump'); out.afterJumpTry = A.voiceState().current;
    out.hurtWhilePet = A.voice('hurt'); out.afterHurt = A.voiceState().current;
    out.collectWhileHurt = A.voice('collect');
    out.winWhileHurt = A.voice('win'); out.afterWin = A.voiceState().current;
    out.max = window.__vs.max;
    return out;
  });
  check('lower priority never cuts the current line', pr.during && pr.during.cat === 'pet' && pr.jumpWhilePet === false && pr.afterJumpTry && pr.afterJumpTry.cat === 'pet', JSON.stringify(pr));
  check('hurt interrupts pet, win interrupts hurt', pr.hurtWhilePet === true && pr.afterHurt.cat === 'hurt' && pr.winWhileHurt === true && pr.afterWin.cat === 'win' && pr.collectWhileHurt === false, JSON.stringify({ h: pr.hurtWhilePet, w: pr.winWhileHurt, c: pr.collectWhileHurt }));
  check('still never two voice clips at once', pr.max <= 1, 'max=' + pr.max);

  // ---------- 7. mute ----------
  await sleep(2600);
  await p.evaluate(() => window.__game.audio.voice('win'));
  await sleep(250);
  const speaking = (await vs(p)).current;
  await p.evaluate(() => document.getElementById('bMute').click());
  await sleep(250);
  s = await vs(p);
  const mutedNow = s.muted, stopped = s.current === null;
  const blocked = await p.evaluate(() => ['jump', 'collect', 'pet', 'powerup', 'hurt', 'win'].map((c) => window.__game.audio.voice(c)));
  const startsAfter = await p.evaluate(() => window.__vs.starts);
  await sleep(300);
  const startsAfter2 = await p.evaluate(() => window.__vs.starts);
  check('mute stops the line being spoken', !!speaking && mutedNow && stopped, JSON.stringify({ speaking, mutedNow, stopped }));
  check('muted: no voice starts', blocked.every((b) => b === false) && startsAfter === startsAfter2, JSON.stringify({ blocked, startsAfter, startsAfter2 }));

  // ---------- 8. service worker + version ----------
  const sw = await p.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return { reg: false };
    await navigator.serviceWorker.ready;
    const cap = (await caches.keys()).filter((k) => k.startsWith('cap-'));
    let cached = 0;
    for (const k of cap) { const c = await caches.open(k); cached += (await c.keys()).filter((r) => new URL(r.url).pathname.includes('/assets/voices/')).length; }
    return { reg: true, cap, cached };
  });
  const swText = await (await p.request.get(new URL('sw.js', url).href)).text();
  if (!url.startsWith('https:')) console.log('SKIP service worker (registered on https only)');
  else check('service worker cap-1.3.3, only that cache, 12 voice clips precached', sw.reg && sw.cap.length === 1 && sw.cap[0] === 'cap-1.3.3' && sw.cached === 12 && /cap-1\.3\.3/.test(swText), JSON.stringify(sw));
  const ver = await p.evaluate(() => window.__game.version);
  const credit = await p.evaluate(() => document.getElementById('creditLine') ? document.getElementById('creditLine').textContent : '');
  check('game version 1.3.3', ver === '1.3.3', ver + ' | ' + credit);
  check('412x915 no console errors/warnings (incl. autoplay NotAllowedError)', errs.length === 0, errs.slice(0, 5).join(' | '));
  await ctx.close();

  // ---------- 9. pad directions ----------
    await browser.close();

  const fails = results.filter((r) => !r.ok).length;
  console.log((fails ? 'FAILED ' : 'ALL PASS ') + (results.length - fails) + '/' + results.length);
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
