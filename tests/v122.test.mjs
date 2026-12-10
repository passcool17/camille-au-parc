// v1.2.2: spring fires when the body already landed inside the frame (several physics sub-steps), the intro finishes before the still zoom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Spring } from '../src/world/props.js';
import { fellOnto } from '../src/world/sweep.js';

const scene = { add: { image: () => ({ setOrigin() { return this; }, setDepth() { return this; } }) }, tweens: { add() {} } };
const player = (prevFeet, y, vy) => ({ dead: false, swing: null, x: 1250, prevFeet, y, vel: { y: vy }, launched: 0, launch(_x, vy2) { this.launched = vy2; } });
const fire = (p) => { const ev = []; new Spring(scene, 1250, 520).update(0.05, [p], ev); return { ev, p }; };

test('spring: lands inside the frame (vel.y already 0 after sub-steps) still launches', () => {
  // QA trace at CPU x4: previous frame y=474 vy=+967, this frame y=519 vy=0 (landed on the spring base).
  const { ev, p } = fire(player(474, 519, 0));
  assert.equal(ev.length, 1);
  assert.equal(p.launched, -1500);
});
test('spring: classic fall (vel.y still positive) launches', () => {
  assert.equal(fire(player(480, 500, 800)).ev.length, 1);
});
test('spring: standing or walking on the ground does not relaunch; rising does not either', () => {
  assert.equal(fire(player(520, 520, 0)).ev.length, 0);
  assert.equal(fire(player(521, 520, 0)).ev.length, 0);
  assert.equal(fire(player(560, 500, -900)).ev.length, 0);
});
test('spring: a teleport (reset sets prevFeet = y) is not a fall', () => {
  assert.equal(fire(player(519, 519, 0)).ev.length, 0);
});
test('fellOnto', () => {
  assert.ok(fellOnto(100, 110, 0));
  assert.ok(fellOnto(100, 100, 61));
  assert.ok(!fellOnto(100, 101, 0));
  assert.ok(!fellOnto(null, 100, 0));
});

import { QualityWatch, WATCH, tierFor, dprFor, MAX_TIER, DPR_CAP } from '../src/quality.js';
import { ZOOM, zoomTarget, easeZoom, introOver } from '../src/zoom.js';

const feed = (fps, secs, w = new QualityWatch()) => { let t = 0, drops = []; for (let i = 0; i < fps * secs; i++) { t += 1 / fps; if (w.tick(1 / fps)) drops.push(+t.toFixed(2)); } return drops; };

test('auto quality: ~20 fps lightens the first time within 4 s, then one step every ~3.4 s', () => {
  const d = feed(20, 12);
  assert.ok(d[0] <= 4, `first drop at ${d[0]} s`);
  assert.ok(d.length >= 3 && d.every((t, i) => i === 0 || t - d[i - 1] >= 2.4 && t - d[i - 1] <= 4.4), JSON.stringify(d));
});
test('auto quality: smooth 60 fps never lightens; a single 1 s hiccup does not', () => {
  assert.deepEqual(feed(60, 30), []);
  const w = new QualityWatch(); let n = 0;
  for (let i = 0; i < 120; i++) n += w.tick(1 / 60) ? 1 : 0;
  for (let i = 0; i < 60; i++) n += w.tick(1 / 20) ? 1 : 0; // 3 s slow frames
  for (let i = 0; i < 600; i++) n += w.tick(1 / 60) ? 1 : 0;
  assert.ok(n <= 1);
  const w2 = new QualityWatch(); let m = 0;
  for (let i = 0; i < 100; i++) m += w2.tick(1 / 60) ? 1 : 0;
  m += w2.tick(0.05) ? 1 : 0; m += w2.tick(0.9) ? 1 : 0;
  for (let i = 0; i < 600; i++) m += w2.tick(1 / 60) ? 1 : 0;
  assert.equal(m, 0);
});
test('quality tiers: dpr only goes down, six steps, light = last step', () => {
  assert.equal(tierFor('high', 3), 0); assert.equal(tierFor('light', 0), MAX_TIER); assert.equal(tierFor('auto', 9), MAX_TIER); assert.equal(tierFor('auto', 2), 2);
  for (let t = 1; t <= MAX_TIER; t++) assert.ok(DPR_CAP[t] <= DPR_CAP[t - 1]);
  assert.equal(dprFor(0, 2.625), 2); assert.equal(dprFor(3, 2.625), 1.5); assert.equal(dprFor(5, 2.625), 1); assert.equal(dprFor(5, 1), 1);
});
test('zoom intro: the close-up finishes at x1 before the still zoom may start', () => {
  assert.equal(zoomTarget({ intro: true, still: 9 }), 1);
  assert.ok(!introOver(ZOOM.introTime - 0.01) && introOver(ZOOM.introTime));
  // simulate: stand still from the first frame; the still counter only runs after the intro
  let m = ZOOM.intro, stillT = 0, minAfterIntro = Infinity, t = 0; const dt = 1 / 30;
  for (let i = 0; i < 30 * 8; i++) {
    t += dt; const intro = !introOver(t);
    stillT = !intro ? stillT + dt : 0;
    m = easeZoom(m, zoomTarget({ intro, still: stillT }), dt);
    if (Math.abs(t - ZOOM.introTime) < dt / 2) minAfterIntro = m;
  }
  assert.ok(minAfterIntro < 1.02, `zoom at end of intro ${minAfterIntro}`);
  assert.ok(Math.abs(m - ZOOM.still) < 0.02, 'then the still close-up arrives');
});

test('index.html: meta description, og description and static h2 use narrow no-break spaces before : ! ? ;', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const bad = [...html.matchAll(/(?<=[^\s>]) ([:!?;])(?=[\s"<])/g)].map((m) => m[0]);
  assert.deepEqual(bad, []);
});
