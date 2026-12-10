import { LANE, laneLook, laneDepth } from '../config.js';

// Park critters. Each lives in one lane (0 front, 1 back); the body stays on the real ground and the
// sprite is drawn LANE.dy higher for the back lane (body offset compensates).
// Geese, squirrels, frogs and bees can be stomped; hedgehogs always hurt.
const TYPES = {
  goose: { frames: 'goose/walk-', n: 4, scale: 0.75, bw: 56, bh: 62, speed: 85, stomp: true, face: -1, fps: 7 },
  hedgehog: { frames: 'hedgehog/walk-', n: 4, scale: 0.78, bw: 52, bh: 34, speed: 55, stomp: false, face: 1, fps: 6 },
  squirrel: { frames: 'squirrel/walk-', n: 4, scale: 0.72, bw: 44, bh: 36, speed: 175, stomp: true, face: 1, fps: 12 },
  frog: { frames: 'frog/walk-', n: 4, scale: 0.75, bw: 44, bh: 32, speed: 110, stomp: true, face: 1, fps: 6, hop: true },
  bee: { frames: 'bee/hover-', n: 4, scale: 0.6, bw: 34, bh: 28, speed: 0, stomp: true, face: 1, fps: 14, fly: true },
};

export class Enemy {
  constructor(scene, [type, x, minX, maxX, y], mul, chase, lane = 0) {
    const T = TYPES[type];
    this.T = T; this.type = type; this.scene = scene;
    this.lane = lane;
    const look = laneLook(lane);
    this.look = look;
    this.dy = look.dy;
    this.sc = T.scale * look.s;
    this.minX = minX; this.maxX = maxX;
    this.mul = mul;
    this.chase = chase && T.fly;
    const gy = T.fly ? (y || 380) : scene.groundAt(x) ?? 640;
    this.home = { x, y: gy - this.dy }; // sprite space
    this.sprite = scene.physics.add.sprite(x, gy - this.dy, 'atlas', T.frames + '1').setOrigin(0.5, 1).setScale(this.sc).setDepth(laneDepth(18, look.back)).setTint(look.tint).setAlpha(look.alpha);
    const fw = this.sprite.frame.width, fh = this.sprite.frame.height;
    const bw = T.bw / this.sc, bh = T.bh / this.sc;
    this.sprite.body.setSize(bw, bh, false).setOffset((fw - bw) / 2, fh - bh + this.dy / this.sc);
    if (T.fly) this.sprite.body.setAllowGravity(false);
    this.sprite.body.setMaxVelocityY(1100);
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.t = Math.random() * 3;
    this.hopT = 1 + Math.random();
    this.alive = true;
    this.shadow = scene.add.image(x, gy - this.dy, 'shadow').setDepth(laneDepth(17, look.back)).setScale((T.bw / 50) * look.s, look.s).setAlpha(0.7);
  }
  get body() { return this.sprite.body; }
  update(dt, players) {
    if (!this.alive) return;
    const T = this.T, s = this.sprite, b = s.body;
    this.t += dt;
    s.setFrame(T.frames + (1 + (Math.floor(this.t * T.fps) % T.n)));
    if (T.fly) {
      let tx = this.home.x + Math.sin(this.t * 0.9) * (this.maxX - this.minX) * 0.45, ty = this.home.y + Math.sin(this.t * 2.1) * 28;
      if (this.chase) {
        const p = players.find((pl) => !pl.dead && pl.laneHit === this.lane && Math.abs(pl.x - s.x) < 260 && pl.x > this.minX - 100 && pl.x < this.maxX + 100);
        if (p) { tx = p.x; ty = Math.min(p.y - 60 - this.dy, this.home.y + 120); }
      }
      tx = Math.max(this.minX, Math.min(this.maxX, tx));
      b.setVelocity((tx - s.x) * 2.2 * this.mul, (ty - s.y) * 2.2);
      s.setFlipX((b.velocity.x < 0) === (T.face > 0));
    } else {
      if (s.x <= this.minX) this.dir = 1; else if (s.x >= this.maxX) this.dir = -1;
      if (T.hop) {
        const ground = b.blocked.down;
        if (ground) {
          b.setVelocityX(0);
          this.hopT -= dt;
          if (this.hopT <= 0) { b.setVelocity(this.dir * T.speed * 1.6 * this.mul, -560); this.hopT = 0.9 + Math.random() * 0.6; }
          s.setFrame(T.frames + '1');
        } else s.setFrame(T.frames + '2');
      } else b.setVelocityX(this.dir * T.speed * this.mul);
      s.setFlipX((this.dir < 0) === (T.face > 0));
    }
    const fy = b.bottom; // physics feet (sprite is drawn dy higher in the back lane)
    const g = this.scene.groundBelow(s.x, fy);
    this.shadow.setVisible(g != null && g - fy < 400).setPosition(s.x, (g ?? fy) - this.dy);
    s.setAlpha(this.look.alpha * this.scene.laneFade(this.lane));
  }
  kill(fx) {
    this.alive = false;
    const s = this.sprite;
    s.body.enable = false;
    this.shadow.setVisible(false);
    this.scene.tweens.add({ targets: s, scaleY: this.sc * 0.25, scaleX: this.sc * 1.3, duration: 120, ease: 'Quad.out' });
    this.scene.tweens.add({ targets: s, alpha: 0, y: s.y + 10, delay: 350, duration: 300, onComplete: () => s.setVisible(false) });
    if (fx) fx.burst('stars', s.x, s.y - 20, 10);
  }
  bump(dir) {
    // Shield hit: knock the critter away and stun it.
    this.alive = false;
    const s = this.sprite;
    s.body.enable = false;
    this.shadow.setVisible(false);
    this.scene.tweens.add({ targets: s, x: s.x + dir * 160, y: s.y - 120, angle: dir * 300, alpha: 0, duration: 600, ease: 'Quad.out', onComplete: () => s.setVisible(false) });
  }
  destroy() { this.sprite.destroy(); this.shadow.destroy(); }
}
