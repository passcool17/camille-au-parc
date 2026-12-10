// Juice: particles, trauma shake (summed sines, decays in real time), short hit-stop.
export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.trauma = 0;
    this.t = 0;
    this.offset = { x: 0, y: 0 };
    this.light = false;
    const mk = (key, cfg) => scene.add.particles(0, 0, key, { emitting: false, ...cfg }).setDepth(40);
    this.dust = mk('dot', { speed: { min: 40, max: 140 }, angle: { min: 200, max: 340 }, lifespan: 380, scale: { start: 0.7, end: 0 }, alpha: { start: 0.7, end: 0 }, tint: 0xf3e6c8, gravityY: 300 });
    this.juice = mk('dot', { speed: { min: 120, max: 320 }, angle: { min: 0, max: 360 }, lifespan: 520, scale: { start: 0.65, end: 0 }, tint: [0xff4f64, 0xff7a8a, 0x6cc05a, 0xffffff], gravityY: 900 });
    this.stars = mk('star', { speed: { min: 160, max: 340 }, angle: { min: 200, max: 340 }, lifespan: 600, scale: { start: 0.9, end: 0 }, rotate: { min: 0, max: 360 }, tint: [0xffd25e, 0xffffff, 0xffb547], gravityY: 700 });
    this.spark = mk('soft', { speed: { min: 30, max: 160 }, lifespan: 600, scale: { start: 0.45, end: 0 }, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD' });
    this.confetti = mk('leaf', { speed: { min: 300, max: 700 }, angle: { min: 230, max: 310 }, lifespan: 1800, scale: { start: 1, end: 0.6 }, rotate: { min: 0, max: 360 }, tint: [0xe8475b, 0xffd25e, 0x6cc05a, 0x7cc6ec, 0xffffff], gravityY: 700 });
    this.hearts = mk('dot', { speed: { min: 40, max: 90 }, angle: { min: 250, max: 290 }, lifespan: 900, scale: { start: 0.6, end: 0 }, tint: 0xff7aa8, gravityY: -80 });
    this.leaves = null;
  }
  ambientLeaves(colors, enable) {
    if (this.leaves) { this.leaves.destroy(); this.leaves = null; }
    if (!enable) return;
    this.leaves = this.scene.add.particles(0, 0, 'leaf', {
      x: { min: 0, max: 1 }, y: 0, lifespan: 7000, speedX: { min: -40, max: 30 }, speedY: { min: 40, max: 80 },
      rotate: { min: 0, max: 360 }, scale: { min: 0.6, max: 1.1 }, tint: colors, frequency: 450, quantity: 1, alpha: 0.85,
    }).setDepth(45);
  }
  burst(kind, x, y, n) { const e = this[kind]; if (e) e.explode(this.light ? Math.ceil(n / 2) : n, x, y); }
  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }
  update(realDt) {
    if (this.trauma <= 0) { this.offset.x = this.offset.y = 0; return; }
    this.trauma = Math.max(0, this.trauma - 1.6 * realDt);
    this.t += realDt * 30;
    const s = this.trauma * this.trauma;
    this.offset.x = 14 * s * Math.sin(this.t * 1.7);
    this.offset.y = 10 * s * Math.sin(this.t * 2.3);
  }
  hitStop(ms) {
    const w = this.scene.physics.world;
    if (this._stop) clearTimeout(this._stop);
    w.isPaused = true;
    this.scene.frozen = true;
    this._stop = setTimeout(() => { this._stop = null; if (!this.scene.paused) w.isPaused = false; this.scene.frozen = false; }, ms);
  }
}
