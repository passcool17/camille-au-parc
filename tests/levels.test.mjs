// Static level checks: every watermelon reachable, every pit crossable, entities on solid ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, groundAt } from '../src/levels.js';
import { PHYS, PLAYER } from '../src/config.js';

const RISE = PHYS.jumpV ** 2 / (2 * PHYS.gravity);      // ~162 px, apex hang adds a bit
const HEAD_REACH = RISE + PLAYER.bodyH + 10;            // melon center touched by head/body
const STEP = RISE - 20;                                  // safe platform step up
const H_REACH = 150;                                     // horizontal slack around a surface

function surfaces(L) {
  const s = L.ground.map(([x, w, y = 640]) => ({ x, w, y }));
  for (const [x, y, w] of L.plats) s.push({ x, w, y });
  for (const [x, y, w, ax, ay] of L.movers) s.push({ x: x - ax, w: w + 2 * ax, y: y - ay });
  return s;
}

for (const L of LEVELS) {
  test(`level ${L.id}: melons reachable`, () => {
    const S = surfaces(L);
    for (const [mx, my, via] of L.melons) {
      if (via) {
        const props = { ramp: L.ramps.map((r) => r[0]), seesaw: L.seesaws, spring: L.springs.map((s) => s[0]), swing: L.swings }[via];
        assert.ok(props && props.some((px) => Math.abs(px - mx) < 600), `L${L.id} melon ${mx},${my} via ${via} has no ${via} nearby`);
        continue;
      }
      const ok = S.some((s) => mx >= s.x - H_REACH && mx <= s.x + s.w + H_REACH && s.y - my >= -10 && s.y - my <= HEAD_REACH);
      assert.ok(ok, `L${L.id} melon ${mx},${my} unreachable`);
    }
  });
  test(`level ${L.id}: platforms reachable step by step`, () => {
    const S = surfaces(L);
    const reach = new Set(S.filter((s) => L.ground.some(([x, w, y = 640]) => s.x === x && s.w === w && s.y === y)).map((s) => S.indexOf(s)));
    let grew = true;
    while (grew) {
      grew = false;
      S.forEach((s, i) => {
        if (reach.has(i)) return;
        for (const j of reach) {
          const r = S[j];
          const dx = Math.max(0, s.x - (r.x + r.w), r.x - (s.x + s.w));
          if (r.y - s.y <= STEP && dx <= 190) { reach.add(i); grew = true; return; }
        }
        const spring = L.springs.some(([sx]) => Math.abs(sx - s.x) < 400) && s.y >= 180;
        const prop = L.ramps.some(([rx]) => s.x > rx && s.x - rx < 500) || L.seesaws.some((sx) => s.x > sx && s.x - sx < 450);
        if (spring || prop) { reach.add(i); grew = true; }
      });
    }
    S.forEach((s, i) => assert.ok(reach.has(i), `L${L.id} surface at ${s.x},${s.y} unreachable`));
  });
  test(`level ${L.id}: pits crossable`, () => {
    const g = [...L.ground].sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < g.length; i++) {
      const end = g[i - 1][0] + g[i - 1][1], gap = g[i][0] - end;
      if (gap <= 0) continue;
      const helped = L.swings.some((x) => x > end - 50 && x < g[i][0] + 50) || L.movers.some(([x, , w, ax]) => x - ax < g[i][0] && x + w + ax > end);
      assert.ok(gap <= 190 || helped, `L${L.id} pit ${end}-${g[i][0]} (${gap}px) needs help`);
    }
  });
  test(`level ${L.id}: things stand on ground`, () => {
    for (const [type, x, minX, maxX, y] of [...L.enemies, ...L.extra]) {
      assert.ok(minX < maxX && x >= minX && x <= maxX, `L${L.id} ${type}@${x} range`);
      if (type === 'bee') continue;
      const gy = groundAt(L, x);
      assert.ok(gy != null, `L${L.id} ${type}@${x} over a pit`);
      for (let px = minX; px <= maxX; px += 20) assert.equal(groundAt(L, px), gy, `L${L.id} ${type} patrol ${minX}-${maxX} leaves flat ground at ${px}`);
    }
    for (const x of [L.spawn, L.goal, ...L.checkpoints, ...L.swings.map((s) => s - 300).filter(() => false)]) assert.ok(groundAt(L, x) != null, `L${L.id} x=${x} needs ground`);
    for (const [, x] of L.pets) assert.ok(groundAt(L, x) != null, `L${L.id} pet ${x}`);
    for (const [x] of [...L.springs, ...L.ramps]) assert.ok(groundAt(L, x) != null && groundAt(L, x + 150) != null, `L${L.id} prop ${x}`);
    for (const x of L.seesaws) assert.ok(groundAt(L, x - 110) != null && groundAt(L, x + 110) != null, `L${L.id} seesaw ${x}`);
    assert.ok(L.goal < L.width - 100 && L.melons.length >= 8);
  });
}
for (const L of LEVELS) {
  test(`level ${L.id}: back lane content is readable and fair`, () => {
    const B = L.back;
    assert.ok(B && B.melons.length >= 2, `L${L.id} has back-lane melons`);
    const S = surfaces(L);
    for (const [mx, my] of B.melons) {
      assert.ok(S.some((s) => mx >= s.x - H_REACH && mx <= s.x + s.w + H_REACH && s.y - my >= -10 && s.y - my <= HEAD_REACH), `L${L.id} back melon ${mx},${my} unreachable`);
      assert.ok(groundAt(L, mx) != null, `L${L.id} back melon ${mx} over a pit`);
      for (const [fx, fy] of L.melons) assert.ok(Math.abs(fx - mx) > 40 || Math.abs(fy - my) > 60, `L${L.id} back melon ${mx} hides behind front melon ${fx}`);
      // Not parked on a playground prop (props pull Camille to the front path).
      for (const px of [...L.swings, ...L.seesaws, ...L.ramps.map((r) => r[0] + 75), ...L.springs.map((r) => r[0])]) assert.ok(Math.abs(px - mx) > 150, `L${L.id} back melon ${mx} on a prop at ${px}`);
    }
    for (const [type, x, minX, maxX] of B.enemies) {
      assert.ok(type !== 'bee' && minX < maxX && x >= minX && x <= maxX, `L${L.id} back ${type}@${x}`);
      const gy = groundAt(L, x);
      for (let px = minX; px <= maxX; px += 20) assert.equal(groundAt(L, px), gy, `L${L.id} back ${type} leaves flat ground at ${px}`);
    }
  });
}
// Lanes only matter if each lane sometimes has the safe way: somewhere a front hedgehog has a clear back path.
test('lanes: at least 3 levels offer a back-path dodge around a front hedgehog', () => {
  let n = 0;
  for (const L of LEVELS) {
    const hh = L.enemies.filter((e) => e[0] === 'hedgehog');
    if (hh.some(([, , a, b]) => !L.back.enemies.some(([, , c, d]) => c < b && d > a))) n++;
  }
  assert.ok(n >= 3, `only ${n}`);
});
test('difficulty rises: levels get longer and denser', () => {
  for (let i = 1; i < LEVELS.length; i++) assert.ok(LEVELS[i].width >= LEVELS[i - 1].width);
  assert.ok(LEVELS[4].enemies.length > LEVELS[0].enemies.length);
});
