// Playground props: swing, seesaw, skate ramp, trampoline.
import { PHYS } from '../config.js';
import { sweptBand, fellOnto } from './sweep.js';

export class Swing {
  constructor(scene, x, gy) {
    this.scene = scene;
    this.frame = scene.add.image(x, gy + 4, 'swingFrame').setOrigin(0.5, 1).setDepth(8);
    this.px = x; this.py = gy - 330 + 4 + 14;
    this.L = 230;
    this.a = 0; this.w = 0; this.t = 0;
    this.rider = null;
    this.ropes = scene.add.graphics().setDepth(9);
    this.seat = scene.add.image(x, gy, 'seat').setDepth(9);
    this.update(0);
  }
  seatPos() { return { x: this.px + Math.sin(this.a) * this.L, y: this.py + Math.cos(this.a) * this.L }; }
  pump(ix, dt) { this.w += ix * 2.6 * dt; }
  release() {
    const L = this.L, a = this.a, w = this.w;
    let vx = L * w * Math.cos(a), vy = -L * w * Math.sin(a) - 420;
    vx += Math.sign(vx || 1) * 120;
    vx = Math.max(-720, Math.min(720, vx));
    this.rider = null;
    return { x: vx, y: Math.max(-1100, vy) };
  }
  tryGrab(p) {
    if (this.rider || p.swingCool > 0 || p.swing || p.dead) return false;
    const s = this.seatPos();
    if (Math.abs(p.x - s.x) < 46 && p.y > s.y - 40 && p.y < s.y + 60) { p.grabSwing(this); return true; }
    return false;
  }
  update(dt) {
    this.t += dt;
    if (this.rider) {
      const g = 1500;
      this.w += (-(g / this.L) * Math.sin(this.a) - 0.12 * this.w) * dt;
      this.a += this.w * dt;
      if (Math.abs(this.a) > 1.3) { this.a = Math.sign(this.a) * 1.3; this.w *= -0.3; }
    } else {
      // Idle sway, smooth handoff: keep w consistent with the motion.
      const na = 0.75 * Math.sin(this.t * 2.5);
      this.w = dt > 0 ? (na - this.a) / dt : 0;
      this.a = na;
    }
    const s = this.seatPos();
    this.seat.setPosition(s.x, s.y + 6).setAngle(-this.a * 57.3 * 0.3);
    const g = this.ropes;
    g.clear();
    g.lineStyle(4, 0x6b7680, 1);
    const ox = Math.cos(this.a) * 34, oy = -Math.sin(this.a) * 34;
    g.lineBetween(this.px - 34, this.py, s.x - ox, s.y - oy);
    g.lineBetween(this.px + 34, this.py, s.x + ox, s.y + oy);
  }
  objects() { return [this.frame, this.ropes, this.seat]; }
}

export class Seesaw {
  constructor(scene, x, gy) {
    this.x = x; this.gy = gy;
    this.base = scene.add.image(x, gy + 2, 'seesawBase').setOrigin(0.5, 1).setDepth(10);
    this.py = gy - 50;
    this.plank = scene.add.image(x, this.py, 'seesawPlank').setDepth(11);
    this.tilt = 1; // +1: right end down, left end up
    this.ang = 0.3;
    this.plank.setRotation(this.ang);
    this.scene = scene;
    this.hint = scene.add.image(x - 105, this.py - 60, 'star').setTint(0xffd25e).setDepth(11).setAlpha(0.9);
    this.t = 0;
  }
  endPos(side) { return { x: this.x + side * 110 * Math.cos(this.ang), y: this.py + side * 110 * Math.sin(this.ang) }; }
  update(dt, players, events) {
    this.t += dt;
    const target = 0.3 * this.tilt;
    this.ang += (target - this.ang) * Math.min(1, dt * 18);
    this.plank.setRotation(this.ang);
    const hi = this.endPos(-this.tilt);
    this.hint.setPosition(hi.x, hi.y - 70 + Math.sin(this.t * 5) * 6).setAngle(this.t * 90);
    for (const p of players) {
      if (p.dead || p.swing || p.vel.y < 120) continue;
      if (Math.abs(p.x - hi.x) < 66 && sweptBand(p.prevFeet, p.y, hi.y - 40, hi.y + 36)) {
        const low = this.endPos(this.tilt);
        this.tilt = -this.tilt;
        p.launch(null, -PHYS.jumpV * 1.62, 0.05);
        events.push({ type: 'seesaw', p });
        for (const q of players) if (q !== p && !q.dead && Math.abs(q.x - low.x) < 60 && Math.abs(q.y - low.y) < 50) { q.launch(null, -PHYS.jumpV * 1.8, 0.05); events.push({ type: 'seesaw', p: q }); }
        break;
      }
    }
  }
  objects() { return [this.base, this.plank, this.hint]; }
}

export class Ramp {
  constructor(scene, x, gy, dir) {
    this.x = x; this.gy = gy; this.dir = dir;
    this.img = scene.add.image(dir > 0 ? x : x + 150, gy + 2, 'ramp').setOrigin(0, 1).setDepth(10).setFlipX(dir < 0);
    if (dir < 0) this.img.setOrigin(1, 1);
  }
  update(dt, players, events) {
    const zx0 = this.dir > 0 ? this.x + 10 : this.x + 80, zx1 = zx0 + 60;
    for (const p of players) {
      if (p.dead || p.swing || (p.rampCool || 0) > p.t) continue;
      if (p.x > zx0 && p.x < zx1 && p.y > this.gy - 30 && p.vel.x * this.dir > 140) {
        p.rampCool = p.t + 0.6;
        if (p.powers.skate > 0) { p.launch(this.dir * 430, -1400, 0.35); p.trick = 1; events.push({ type: 'ramp', p, big: true }); }
        else { p.launch(null, -660, 0.08); events.push({ type: 'ramp', p, big: false }); }
      }
    }
  }
  objects() { return [this.img]; }
}

export class Spring {
  constructor(scene, x, gy) {
    this.x = x; this.gy = gy; this.scene = scene;
    this.img = scene.add.image(x, gy + 2, 'tramp').setOrigin(0.5, 1).setDepth(10);
  }
  update(dt, players, events) {
    for (const p of players) {
      if (p.dead || p.swing || !fellOnto(p.prevFeet, p.y, p.vel.y)) continue;
      if (Math.abs(p.x - this.x) < 70 && sweptBand(p.prevFeet, p.y, this.gy - 56, this.gy + 4)) {
        p.launch(null, -1500, 0.05);
        events.push({ type: 'spring', p });
        this.scene.tweens.add({ targets: this.img, scaleY: 0.7, duration: 70, yoyo: true, ease: 'Quad.out' });
      }
    }
  }
  objects() { return [this.img]; }
}
