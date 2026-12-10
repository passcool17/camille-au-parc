// v1.2 behaviour: depth planes, chunk recycling, zoom parallax, swept spring, old ghost purge, FR typography.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ChunkPool } from '../src/chunks.js';
import { LAYERS, FRONT, layerScale, kept } from '../src/background.js';
import { ZOOM, zoomTarget, easeZoom } from '../src/zoom.js';
import { sweptBand } from '../src/world/sweep.js';
import { purgeOldGhosts, GHOST_PREFIX } from '../src/save.js';
import fr from '../src/strings/fr.js';

test('planes: scroll factor and zoom reaction grow from far to near; foreground > 1', () => {
  for (let i = 1; i < LAYERS.length; i++) {
    assert.ok(LAYERS[i].f > LAYERS[i - 1].f, LAYERS[i].key);
    assert.ok(LAYERS[i].react >= LAYERS[i - 1].react, LAYERS[i].key);
  }
  assert.ok(LAYERS.length >= 7);
  for (const P of Object.values(FRONT)) { assert.ok(P.f > 1); assert.ok(P.react > 1); }
  assert.ok(FRONT.trunks.react === Math.max(...Object.values(FRONT).map((P) => P.react)), 'trunks shrink the most');
});

test('zoom parallax: far planes barely change, near planes follow, foreground overshoots', () => {
  const z = 2, m = 1.45, base = (L) => layerScale(L, z / m * 1, 1);
  const far = LAYERS[1], near = LAYERS[LAYERS.length - 1];
  const gFar = layerScale(far, z, m) / layerScale(far, z / m, 1), gNear = layerScale(near, z, m) / layerScale(near, z / m, 1);
  const gFg = layerScale(FRONT.trunks, z, m) / layerScale(FRONT.trunks, z / m, 1);
  assert.ok(gFar < 1.05 && gNear > 1.3 && gFg > m, `${gFar} ${gNear} ${gFg}`);
  assert.ok(base(far) > 0);
});

test('auto-lightening steps down one plane group at a time, far ones first, trunks never', () => {
  const names = (t) => LAYERS.filter((L) => kept(L, t)).map((L) => L.key);
  assert.equal(names(0).length, LAYERS.length);
  assert.deepEqual(names(1), ['mtnFar', 'peaks', 'pines', 'hills', 'trees', 'bushes']); // sky clouds + cloud bank first
  assert.deepEqual(names(2), ['peaks', 'pines', 'hills', 'trees', 'bushes']);           // then the far mountains
  assert.deepEqual(names(4), ['pines', 'hills', 'trees', 'bushes']);                     // then peaks, grass, vines
  assert.ok(kept(FRONT.grass, 3) && kept(FRONT.vines, 3) && !kept(FRONT.grass, 4) && !kept(FRONT.vines, 4));
  for (let t = 0; t <= 5; t++) assert.ok(kept(FRONT.trunks, t));
  for (let t = 1; t <= 5; t++) assert.ok(names(t).length <= names(t - 1).length);
});

test('chunk pool: fixed slots, every chunk in view shown, gaps in range, no thrash, same chunk comes back', () => {
  const pool = new ChunkPool(3, 1300, 2000, 2, 7);
  const ids = new Set(pool.items);
  const truth = (l, r) => { const out = []; for (let k = -5; k < 400; k++) { const u = pool.at(k); if (u >= l && u <= r) out.push(Math.round(u)); } return out.sort((x, y) => x - y); };
  for (let k = -3; k < 300; k++) { const g = pool.at(k + 1) - pool.at(k); assert.ok(g >= 1300 && g <= 2000, `gap ${g}`); }
  let left = 0, seen = null, flips = 0, prevOn = '';
  for (let i = 0; i < 40000; i++) {
    left += 9;
    const its = pool.update(left, left + 1550, 140);
    assert.equal(its.length, 3);
    for (const it of its) assert.ok(ids.has(it));
    const on = its.filter((it) => it.on).map((it) => Math.round(it.u)).sort((x, y) => x - y);
    assert.deepEqual(on, truth(left - 140, left + 1550 + 140));
    const key = on.join();
    if (key !== prevOn) flips++;
    prevOn = key;
    if (i === 1000) seen = JSON.stringify(its.filter((it) => it.on).map((it) => [Math.round(it.u), it.v]).sort());
  }
  const perChunk = pool.recycled / (40000 * 9 / 1650);
  assert.ok(perChunk < 1.2, `each chunk takes a slot about once (no thrash): ${perChunk.toFixed(2)}`);
  // Go back: the chunk seen at step 1000 is shown again at the same place with the same variant.
  const its = pool.update(1001 * 9, 1001 * 9 + 1550, 140);
  assert.equal(JSON.stringify(its.filter((it) => it.on).map((it) => [Math.round(it.u), it.v]).sort()), seen);
  assert.ok(flips > 100);
});

test('zoom trigger: intro eases out, still close-up, skate wide', () => {
  assert.equal(zoomTarget({ still: 0 }), 1);
  assert.equal(zoomTarget({ intro: true, still: 5 }), 1, 'intro first, still zoom later');
  assert.equal(zoomTarget({ still: 1 }), ZOOM.still);
  assert.equal(zoomTarget({ skate: true, still: 5 }), ZOOM.skate);
  assert.equal(zoomTarget({ attract: true, skate: true }), 1);
  let m = ZOOM.intro;
  for (let t = 0; t < 2.5; t += 1 / 60) m = easeZoom(m, 1, 1 / 60);
  assert.ok(m < 1.01 && m > 1, `intro after 2.5 s: ${m}`);
});

test('spring/seesaw: swept band catches a fast fall at 14 fps that a frame check misses', () => {
  const gy = 640, top = gy - 56, bottom = gy + 4, vy = 1600, dt = 1 / 14;
  const prev = top - 20, cur = prev + vy * dt; // jumps from above the band to below it
  assert.ok(cur > bottom);
  assert.ok(!(cur > gy - 52 && cur < gy - 6), 'old single-frame test misses');
  assert.ok(sweptBand(prev, cur, top, bottom));
  assert.ok(!sweptBand(500, 560, top, bottom));
  assert.ok(sweptBand(undefined, 600, top, bottom));
});

test('ghost: v1/v2 keys purged, v3 kept', () => {
  const m = new Map([['cap.ghost.v1.1.normal', 'a'], ['cap.ghost.v2.1.normal', 'b'], [GHOST_PREFIX + '1.normal', 'c'], ['cap.save.v1', '{}']]);
  const st = { get length() { return m.size; }, key: (i) => [...m.keys()][i], removeItem: (k) => m.delete(k) };
  assert.equal(GHOST_PREFIX, 'cap.ghost.v3.');
  assert.equal(purgeOldGhosts(st), 2);
  assert.deepEqual([...m.keys()], [GHOST_PREFIX + '1.normal', 'cap.save.v1']);
});

test('fr: narrow no-break space before : ! ? ; (never a plain space)', () => {
  for (const [k, v] of Object.entries(fr)) assert.ok(!/ [:!?;]/.test(v), `${k}: ${v}`);
  assert.ok(Object.values(fr).some((v) => v.includes('\u202f!')));
});

test('sw caches v1.2 and every module the game imports', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /cap-1\.2\.2/);
  for (const f of ['src/chunks.js', 'src/zoom.js', 'src/world/sweep.js']) assert.ok(sw.includes(f), f);
});
