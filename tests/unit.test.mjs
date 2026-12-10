import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import en from '../src/strings/en.js';
import fr from '../src/strings/fr.js';
import { encode, decode, sampleAt, createRecorder, RATE, duration } from '../src/ghost.js';
import { sanitize, recordRun, defaultSave, loadSave, writeSave } from '../src/save.js';
import { controlBand, zoomFor, frameCamera } from '../src/view.js';
import { padIntent, GAME_KEYS } from '../src/input.js';
import { LAYERS, layerScale } from '../src/background.js';
import { padAxesFromDelta } from '../vendor/touch-controls/touch-controls.js';
import { PHYS, LANE, laneLook, laneDepth } from '../src/config.js';

test('strings: fr and en have the same keys, no empty values, same placeholders', () => {
  assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort());
  for (const k of Object.keys(en)) {
    assert.ok(en[k] && fr[k], k);
    const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    assert.equal(ph(fr[k]), ph(en[k]), `placeholders ${k}`);
  }
});

test('ghost: encode/decode round trip and interpolation', () => {
  const rec = createRecorder();
  for (let i = 0; i <= 60; i++) rec.push(1 / 60, i * 10, 600 - i, i % 14, i > 30, i > 30 ? 1 : 0);
  assert.ok(rec.length >= 14 && rec.length <= 17, `samples ${rec.length}`);
  const d = decode(rec.encode());
  assert.ok(d instanceof Int16Array);
  const s0 = sampleAt(d, 0);
  assert.equal(s0.x, 0);
  const s = sampleAt(d, 0.5);
  assert.ok(s.x > 250 && s.x < 350, `x at 0.5s = ${s.x}`);
  assert.equal(sampleAt(d, 99), null);
  assert.ok(Math.abs(duration(d) - (rec.length - 1) / RATE) < 1e-9);
  assert.equal(decode('not base64!!'), null);
  assert.equal(decode(''), null);
  assert.deepEqual([...decode(encode([1, -2, 32767, -32768, 100]))], [1, -2, 32767, -32768, 100]);
  // Lane is recorded: front at the start, back at the end (lane changes replay).
  assert.equal(sampleAt(d, 0).lane, 0);
  assert.equal(sampleAt(d, duration(d) - 0.1).lane, 1);
  // A v1 ghost (4 values per sample, 1 sample = 8 bytes) is rejected, not misread.
  assert.equal(decode(encode([1, 2, 3, 4])), null);
});

test('lanes: back lane is higher, smaller, paler; front is untouched', () => {
  const f = laneLook(0), b = laneLook(1);
  assert.deepEqual([f.dy, f.s, f.alpha, f.tint, f.back], [0, 1, 1, 0xffffff, false]);
  assert.ok(b.dy === LANE.dy && b.s < 1 && b.alpha < 1 && b.back);
  const ch = (t, sh) => (t >> sh) & 255;
  assert.ok(ch(b.tint, 0) >= ch(b.tint, 16), 'back tint leans blue');
  assert.ok(laneDepth(21, true) < 8 && laneDepth(21, true) > 6.5, 'back lane draws between back path (6) and front props (8)');
  assert.equal(laneDepth(21, false), 21);
});

test('parallax: foreground at ~1.3, farther layers react less to the skate zoom-out', () => {
  const fg = LAYERS.find((L) => L.fg);
  assert.ok(fg && Math.abs(fg.f - 1.3) < 0.05 && fg.light === false, 'fg layer exists, scroll ~1.3, dropped in light mode');
  const rel = (L) => layerScale(L, 2 * 0.95, 0.95) / layerScale(L, 2, 1); // true zoom already includes the 0.95
  const order = LAYERS.map(rel);
  for (let i = 1; i < order.length; i++) assert.ok(order[i] <= order[i - 1] + 1e-9, `layer ${LAYERS[i].key} reacts at least as much as ${LAYERS[i - 1].key}`);
  assert.ok(rel(LAYERS[0]) > 0.99 && Math.abs(rel(fg) - 0.95) < 1e-9);
});

test('input: lane switch is its own key, the pad never changes lanes', () => {
  for (const k of ['KeyE', 'Slash']) assert.ok(GAME_KEYS.has(k), k);
  for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0.7, 0.7]]) assert.deepEqual(Object.keys(padIntent(x, y)).sort(), ['down', 'up', 'x']);
});

test('save: sanitize garbage, record runs, never lose progress', () => {
  assert.deepEqual(sanitize(null), defaultSave());
  const bad = sanitize({ unlocked: 99, diff: 'x', lang: 'de', quality: 'ultra', levels: { 1: { stars: 9, best: { normal: -1, defi: 30 } }, 7: {} } });
  assert.equal(bad.unlocked, 5); assert.equal(bad.diff, 'normal'); assert.equal(bad.lang, 'fr'); assert.equal(bad.quality, 'auto');
  assert.deepEqual(bad.levels[1], { stars: 3, best: { defi: 30 } });
  assert.equal(bad.levels[7], undefined);
  let r = recordRun(defaultSave(), 1, 'normal', 80, 2);
  assert.equal(r.newBest, true); assert.equal(r.save.unlocked, 2);
  r = recordRun(r.save, 1, 'normal', 90, 1);
  assert.equal(r.newBest, false); assert.equal(r.save.levels[1].stars, 2); assert.equal(r.save.levels[1].best.normal, 80);
  r = recordRun(r.save, 5, 'defi', 100, 3);
  assert.equal(r.save.unlocked, 5);
  const mem = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  writeSave(r.save, mem);
  assert.deepEqual(loadSave(mem), r.save);
  assert.deepEqual(loadSave({ getItem() { throw new Error('blocked'); } }), defaultSave());
});

test('view: portrait keeps controls below the ground line, landscape shows more world', () => {
  const bp = controlBand(412, 915, true), bl = controlBand(915, 412, true);
  assert.ok(bp >= 170 && bp <= 250 && bl >= 70 && bl <= 110);
  assert.equal(controlBand(1280, 720, false), 24);
  const zp = zoomFor(412, 915, bp), zl = zoomFor(915, 412, bl);
  assert.ok(412 / zp < 915 / zl, 'landscape shows more width');
  // Ground (640) must sit above the band edge in portrait.
  const viewW = 412 / zp, viewH = 915 / zp, playH = (915 - bp) / zp;
  const f = frameCamera(1000, 640, 0, viewW, viewH, playH, 4000);
  const groundScreen = (640 - f.top) * zp;
  assert.ok(groundScreen < 915 - bp - 20 && groundScreen > 915 - bp - 120, `ground at ${groundScreen}`);
  // Never past the right edge of the level.
  const g = frameCamera(3990, 640, 70, viewW, viewH, playH, 4000);
  assert.ok(g.left + viewW <= 4000 + 1e-6);
});

test('pad: up on the pad is jump (up on screen), down is drop, sideways is run', () => {
  const up = padAxesFromDelta(0, -50, 50);          // finger moves up on screen
  assert.equal(up.y, 1);
  assert.deepEqual(padIntent(up.x, up.y), { x: 0, up: true, down: false });
  const down = padAxesFromDelta(0, 50, 50);
  assert.deepEqual(padIntent(down.x, down.y), { x: 0, up: false, down: true });
  const right = padAxesFromDelta(50, 0, 50);
  const ri = padIntent(right.x, right.y);
  assert.ok(ri.x === 1 && !ri.up && !ri.down);
  const diag = padIntent(0.8, 0.5);                  // running up-right: no accidental jump
  assert.equal(diag.up, false);
});

test('jump physics: rise ~165 px, apex ~0.36 s (platformer targets)', () => {
  const rise = PHYS.jumpV ** 2 / (2 * PHYS.gravity);
  const apex = PHYS.jumpV / PHYS.gravity;
  assert.ok(rise > 150 && rise < 180, `rise ${rise}`);
  assert.ok(apex > 0.3 && apex < 0.42, `apex ${apex}`);
});

test('service worker precaches files that exist, and index.html references exist', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const list = JSON.parse(sw.match(/const CORE = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  for (const f of list) if (f !== './') assert.ok(existsSync(new URL('../' + f, import.meta.url)), `missing ${f}`);
  const src = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const m of src.matchAll(/from '\.\/(.+?)'/g)) assert.ok(list.includes('src/' + m[1]), `sw misses src/${m[1]}`);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.ok(existsSync(new URL('../' + m[1], import.meta.url)), `index.html -> ${m[1]}`);
  assert.match(sw, /const VERSION = 'cap-\d+\.\d+\.\d+'/);
});
