// Camille: invisible physics zone (stable hitbox) + a visual sprite that can squash freely.
import { PHYS, PLAYER, SKATE_MUL, ACORN_MUL, LANE, laneLook, laneDepth } from '../config.js';

const ANIM_FRAMES = { idle: 4, run: 6, jump: 4 };
export const FRAME_IDS = ['idle-1', 'idle-2', 'idle-3', 'idle-4', 'run-1', 'run-2', 'run-3', 'run-4', 'run-5', 'run-6', 'jump-1', 'jump-2', 'jump-3', 'jump-4'];

function mulTint(a, b) {
  const ch = (sh) => Math.round((((a >> sh) & 255) * ((b >> sh) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function approach(v, target, step) { return v < target ? Math.min(target, v + step) : Math.max(target, v - step); }

export class Player {
  constructor(scene, x, y, idx, diff) {
    this.scene = scene;
    this.idx = idx;
    this.diff = diff;
    this.body = scene.add.zone(x, y - PLAYER.bodyH / 2, PLAYER.bodyW, PLAYER.bodyH);
    scene.physics.add.existing(this.body);
    const b = this.body.body;
    b.setMaxVelocityY(1700); // launches (spring, seesaw, ramp) go above maxFall; fall speed is capped in update()
    b.setMaxVelocityX(900);
    this.shadow = scene.add.image(x, y, 'shadow').setDepth(19).setAlpha(0.8);
    this.skateImg = scene.add.image(x, y, 'atlas', 'skate').setScale(0.55).setDepth(20).setVisible(false);
    this.sprite = scene.add.sprite(x, y, 'atlas', 'camille/idle-1').setOrigin(0.5, 1).setScale(PLAYER.scale).setDepth(21);
    this.halo = scene.add.image(x, y, 'halo').setDepth(22).setVisible(false).setBlendMode('ADD');
    this.tag = idx >= 0 && scene.duo ? scene.add.text(x, y, idx === 0 ? 'J1' : 'J2', { fontFamily: 'Nunito, sans-serif', fontSize: '22px', fontStyle: '900', color: '#fff', stroke: '#1e2a22', strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(23) : null;
    this.reset(x, y);
  }
  reset(x, y) {
    this.body.body.reset(x, y - PLAYER.bodyH / 2);
    this.t = 0;
    this.lastGround = -9;
    this.lastPress = -9;
    this.dropUntil = -9;
    this.airJumps = 0;
    this.facing = 1;
    this.anim = 'idle';
    this.animT = 0;
    this.frameIdx = 0;
    this.invuln = 0;
    this.swing = null;
    this.swingCool = 0;
    this.wasGround = true;
    this.jumpHeldPrev = false;
    this.cutDone = false;
    this.powers = { skate: 0, acorn: 0, clover: 0, feather: 0 };
    this.sx = 1; this.sy = 1;
    this.lane = 0;        // target lane (0 front, 1 back)
    this.laneT = 0;       // animated lane position, drives the look
    this.dead = false;
    this.trick = 0;
  }
  get x() { return this.body.x; }
  get y() { return this.body.y + PLAYER.bodyH / 2; } // feet
  get vel() { return this.body.body.velocity; }
  /** Lane used for collisions: switches halfway through the hop. */
  get laneHit() { return this.laneT < 0.5 ? 0 : 1; }
  /** Feet y on screen (back lane is drawn higher). */
  get viewY() { return this.y - LANE.dy * this.laneT; }
  setLane(l) {
    if (l === this.lane || this.swing || this.dead) return false;
    this.lane = l;
    this.squash(0.9, 1.1);
    return true;
  }
  get onGround() { const b = this.body.body; return b.blocked.down || b.touching.down; }

  squash(sx, sy) { this.sx = sx; this.sy = sy; }

  /** input: {x, jump (held), jumpPressed, jumpReleased, down} */
  update(dt, input, events) {
    const b = this.body.body;
    this.t += dt;
    for (const k in this.powers) this.powers[k] = Math.max(0, this.powers[k] - dt);
    if (this.invuln > 0) this.invuln -= dt;
    if (this.swingCool > 0) this.swingCool -= dt;
    if (this.dead) return;
    const step = dt / LANE.switchTime;
    this.laneT = this.lane > this.laneT ? Math.min(this.lane, this.laneT + step) : Math.max(this.lane, this.laneT - step);
    if (this.swing) { this.updateSwing(dt, input, events); return; }
    if (input.lanePressed && this.setLane(1 - this.lane)) events.push({ type: 'lane', p: this });

    const ground = this.onGround;
    if (ground && b.velocity.y >= 0) {
      this.lastGround = this.t;
      if (this.powers.feather > 0) this.airJumps = 1;
      if (!this.wasGround) {
        events.push({ type: 'land', p: this, v: this.lastFallV || 0 });
        this.squash(1.18, 0.84);
        this.trick = 0;
      }
    }
    if (!ground) this.lastFallV = b.velocity.y;
    this.wasGround = ground && b.velocity.y >= 0;
    if (input.jumpPressed) this.lastPress = this.t;

    // Horizontal: fast accel on ground, softer in air.
    const speed = PHYS.run * (this.powers.skate > 0 ? SKATE_MUL : 1);
    const target = input.x * speed;
    const accel = ground ? (Math.abs(target) > 1 ? PHYS.accelGround : PHYS.decelGround) : PHYS.accelAir;
    if (!this.launchLock || this.t > this.launchLock) b.velocity.x = approach(b.velocity.x, target, accel * dt);
    if (Math.abs(input.x) > 0.1) this.facing = input.x > 0 ? 1 : -1;

    // Jump: buffer + coyote, then feather air jump.
    const jmul = this.powers.acorn > 0 ? ACORN_MUL : 1;
    if (this.t - this.lastPress <= PHYS.buffer) {
      if (this.t - this.lastGround <= this.diff.coyote) {
        b.velocity.y = -PHYS.jumpV * jmul;
        if (!input.jump) b.velocity.y *= PHYS.jumpCut;
        this.lastPress = this.lastGround = -9;
        this.cutDone = false;
        this.squash(0.82, 1.2);
        events.push({ type: 'jump', p: this });
      } else if (!ground && this.airJumps > 0 && this.powers.feather > 0) {
        b.velocity.y = -PHYS.jumpV * PHYS.airJumpMul * jmul;
        this.airJumps--;
        this.lastPress = -9;
        this.cutDone = false;
        this.squash(0.85, 1.15);
        events.push({ type: 'airjump', p: this });
      }
    }
    if (input.jumpReleased && b.velocity.y < 0 && !this.cutDone && !this.noCut) {
      b.velocity.y *= PHYS.jumpCut;
      this.cutDone = true;
    }
    if (ground) this.noCut = false;

    // Gravity shaping: heavier fall, hang at the apex while held.
    let extra = 0;
    if (b.velocity.y > 0) extra = PHYS.gravity * (PHYS.fallMul - 1);
    if (input.jump && !ground && Math.abs(b.velocity.y) < PHYS.apexThresh) extra = -PHYS.gravity * (1 - PHYS.apexHang);
    b.setGravityY(extra);
    if (b.velocity.y > PHYS.maxFall) b.velocity.y = PHYS.maxFall;

    if (input.down && ground) this.dropUntil = this.t + 0.28;
    this.pickAnim(dt, ground);
  }

  pickAnim(dt, ground) {
    const b = this.body.body;
    let anim = 'idle';
    if (!ground) anim = 'jump';
    else if (Math.abs(b.velocity.x) > 30) anim = 'run';
    if (anim !== this.anim) { this.anim = anim; this.animT = 0; }
    this.animT += dt;
    let f;
    if (anim === 'jump') {
      const vy = b.velocity.y;
      f = vy < -350 ? 0 : vy < 0 ? 1 : vy < 350 ? 2 : 3;
    } else if (anim === 'run') {
      const rate = 7 + Math.abs(b.velocity.x) / 30;
      f = Math.floor(this.animT * rate) % ANIM_FRAMES.run;
    } else f = Math.floor(this.animT * 4) % ANIM_FRAMES.idle;
    this.frameIdx = (anim === 'idle' ? 0 : anim === 'run' ? 4 : 10) + f;
  }

  grabSwing(sw) { this.swing = sw; sw.rider = this; this.body.body.setAllowGravity(false); this.body.body.setVelocity(0, 0); this.anim = 'jump'; }
  updateSwing(dt, input, events) {
    const sw = this.swing, b = this.body.body;
    const seat = sw.seatPos();
    // Track the seat with velocity so collisions stay sane.
    b.setVelocity((seat.x - this.x) / Math.max(dt, 1 / 120), (seat.y - this.y) / Math.max(dt, 1 / 120));
    sw.pump(input.x, dt);
    if (Math.abs(input.x) > 0.1) this.facing = input.x > 0 ? 1 : -1;
    this.frameIdx = 11;
    if (input.jumpPressed) {
      const v = sw.release();
      this.swing = null;
      this.swingCool = 0.5;
      b.setAllowGravity(true);
      b.setVelocity(v.x, v.y);
      this.launchLock = this.t + 0.18;
      this.noCut = true;
      this.lastPress = -9;
      this.squash(0.85, 1.15);
      events.push({ type: 'swingJump', p: this });
    }
  }

  launch(vx, vy, lock = 0.25) {
    const b = this.body.body;
    if (vx != null) b.velocity.x = vx;
    b.velocity.y = vy;
    this.launchLock = this.t + lock;
    this.noCut = true;
    this.lastGround = -9;
    this.squash(0.75, 1.3);
  }

  sync(dt) {
    const x = this.x, y = this.y;
    const look = laneLook(this.laneT), ls = look.s, dy = look.dy, back = look.back;
    this.sx += (1 - this.sx) * Math.min(1, dt * 14);
    this.sy += (1 - this.sy) * Math.min(1, dt * 14);
    const skate = this.powers.skate > 0;
    const lift = skate ? 12 : 0;
    const vy = y - dy;
    this.sprite.setPosition(x, vy + 3 - lift * ls).setScale(PLAYER.scale * this.sx * ls, PLAYER.scale * this.sy * ls).setDepth(laneDepth(21, back));
    this.sprite.setFrame('camille/' + FRAME_IDS[this.frameIdx]);
    this.sprite.setFlipX(this.facing < 0);
    this.sprite.setTint(this.idx === 1 ? mulTint(look.tint, 0xcfe6ff) : look.tint);
    if (this.trick) this.sprite.setAngle(this.sprite.angle + dt * 900 * this.facing); else this.sprite.setAngle(0);
    this.sprite.setAlpha((this.invuln > 0 ? (Math.floor(this.invuln * 14) % 2 ? 0.35 : 1) : 1) * look.alpha);
    this.skateImg.setVisible(skate).setPosition(x, vy - 4 * ls).setScale(0.55 * ls).setFlipX(this.facing < 0).setDepth(laneDepth(20, back)).setTint(look.tint);
    const g = this.scene.groundBelow(x, y);
    const d = g == null ? 999 : g - y;
    this.shadow.setVisible(d < 300).setPosition(x, (g ?? y) - dy).setScale(Math.max(0.3, 1 - d / 320) * ls, ls).setDepth(laneDepth(19, back));
    const shield = this.powers.clover > 0;
    this.halo.setVisible(shield).setPosition(x, vy - 50 * ls).setScale((1.25 + Math.sin(this.t * 6) * 0.05) * ls).setTint(0x7dffa0).setAlpha(this.powers.clover < 2 ? 0.3 + 0.3 * Math.sin(this.t * 20) : 0.55).setDepth(laneDepth(22, back));
    if (this.tag) this.tag.setPosition(x, vy - 112 * ls).setDepth(laneDepth(23, back));
  }
  destroy() { for (const o of [this.body, this.shadow, this.skateImg, this.sprite, this.halo, this.tag]) if (o) o.destroy(); }
}
