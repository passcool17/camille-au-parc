// v1.2 proofs: (1) seamless tiling of every plane texture, (2) flat memory over a long run.
// Usage: node tests/proof-v12.cjs <url> [seconds=120]
const { chromium } = require('/workspace/games/trk-tools/node_modules/playwright-core');
const url = process.argv[2] || 'http://localhost:8765/', secs = +(process.argv[3] || 120);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--js-flags=--expose-gc'] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await p.goto(url); await p.waitForFunction(() => window.__game && window.__game.scene && window.__game.scene.level, null, { timeout: 20000 });
  let ok = true;
  for (let lv = 1; lv <= 5; lv++) {
    await p.evaluate((l) => { window.__game.save.unlocked = 5; window.__game.ui.start(l); }, lv); await sleep(500);
    // Seam = difference between the last and first texture column, vs the 95th percentile of the steps
    // between neighbouring columns inside the texture (a seam must look like any other column step).
    const seams = await p.evaluate(() => ['skyClouds', 'mtnFar', 'cloudBank', 'peaks', 'pines', 'hills', 'trees', 'bushes', 'groundTile', 'fgGrass'].map((k) => {
      const img = window.__game.scene.textures.get(k).getSourceImage(), c = img.getContext('2d'), w = img.width, h = img.height;
      const d = c.getImageData(0, 0, w, h).data, col = (x) => { const a = []; for (let y = 0; y < h; y++) { const i = (y * w + x) * 4; a.push(d[i], d[i + 1], d[i + 2], d[i + 3]); } return a; };
      const diff = (A, B) => A.reduce((s, v, i) => s + Math.abs(v - B[i]), 0) / A.length;
      const ds = []; for (let x = 1; x < w; x++) ds.push(diff(col(x - 1), col(x))); ds.sort((p, q) => p - q);
      const typ = ds[Math.floor(ds.length * 0.95)]; // 95th percentile of normal neighbour-column steps
      return { k, seam: +diff(col(w - 1), col(0)).toFixed(2), typical: +typ.toFixed(2) };
    }));
    const bad = seams.filter((s) => s.seam > Math.max(2, s.typical));
    console.log(`L${lv} seams`, bad.length ? 'BAD ' + JSON.stringify(bad) : 'ok (wrap seam <= 95th pct of neighbour-column steps)', JSON.stringify(seams.map((s) => [s.k, s.seam, s.typical])));
    if (bad.length) ok = false;
  }
  // Long run on level 1: Camille runs right, teleported back to the start every lap.
  // Quality pinned to high: headless swiftshader is slow and would auto-lighten (drop planes) mid-run.
  await p.evaluate(() => { window.__game.save.quality = 'high'; window.__game.applyQuality(); window.__game.ui.start(1); }); await sleep(1500);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('HeapProfiler.enable');
  const sample = async () => { await cdp.send('HeapProfiler.collectGarbage'); const hu = await cdp.send('Runtime.getHeapUsage'); const o = await p.evaluate(() => ({ kids: window.__game.scene.children.list.length, own: window.__game.scene.parallax.count(), rec: window.__game.scene.parallax.trunkPool.recycled, x: Math.round(window.__game.scene.players[0].x) })); return { heapMB: +(hu.usedSize / 1048576).toFixed(2), ...o }; };
  const s0 = await sample(); console.log('t=0', JSON.stringify(s0));
  await p.keyboard.down('KeyD');
  const out = [s0];
  for (let t = 0; t < secs; t += 1) {
    await sleep(1000);
    await p.evaluate(() => { const sc = window.__game.scene, pl = sc.players[0]; pl.invuln = 9; sc.lives = 3; if (pl.x > sc.level.width - 900 || pl.dead) pl.body.body.reset(300, 592); });
    if ((t + 1) % 30 === 0) { const s = await sample(); out.push(s); console.log(`t=${t + 1}s`, JSON.stringify(s)); }
  }
  await p.keyboard.up('KeyD');
  const last = out[out.length - 1], grow = last.heapMB - out[1 < out.length ? 1 : 0].heapMB;
  const flat = out.every((s) => s.kids === s0.kids && s.own === s0.own);
  console.log(`objects flat: ${flat} (kids ${s0.kids}, parallax ${s0.own}); trunks recycled ${last.rec - s0.rec}; heap ${s0.heapMB} -> ${last.heapMB} MB (after GC; change since first 30 s sample: ${grow.toFixed(2)} MB)`);
  console.log('console', errs.length ? errs.slice(0, 3).join(' | ') : 'clean');
  await b.close();
  process.exit(ok && flat && Math.abs(grow) < 3 && !errs.length ? 0 : 1);
})();
