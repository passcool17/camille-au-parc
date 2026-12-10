// Parallax park drawn by its own camera at zoom 1 (device px), so world zoom never scales it.
const LAYERS = [
  { key: 'clouds', f: 0.06, k: 0.8, drift: 6, light: false },
  { key: 'hillsFar', f: 0.12, k: 1.0, vf: 0.35, lift: 120 },
  { key: 'hillsNear', f: 0.25, k: 1.0, vf: 0.6, lift: 60, light: false },
  { key: 'trees', f: 0.42, k: 0.85, vf: 0.85, lift: 20 },
  { key: 'bushes', f: 0.65, k: 0.8, vf: 1, lift: -6 },
];

export class Parallax {
  constructor(scene) {
    this.scene = scene;
    this.objs = [];
    this.cloudX = 0;
  }
  build(light) {
    for (const o of this.objs) o.destroy();
    this.objs = [];
    const s = this.scene;
    this.sky = s.add.image(0, 0, 'sky').setOrigin(0, 0).setDepth(-100);
    this.sun = s.add.image(0, 0, 'sun').setDepth(-99);
    if (!s.textures.exists('pitFill')) {
      const c = s.textures.createCanvas('pitFill', 4, 256), g = c.context, gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#3f6b3c'); gr.addColorStop(0.35, '#2b4a2c'); gr.addColorStop(1, '#1d2b22');
      g.fillStyle = gr; g.fillRect(0, 0, 4, 256); c.refresh();
    }
    // Shadowed undergrowth below the bushes: what you see down a pit.
    this.pit = s.add.image(0, 0, 'pitFill').setOrigin(0, 0).setDepth(-91);
    this.objs.push(this.sky, this.sun, this.pit);
    this.layers = LAYERS.filter((L) => !(light && L.light === false)).map((L) => {
      const ts = s.add.tileSprite(0, 0, 16, 16, L.key).setOrigin(0, 1).setDepth(-90 + this.objs.length);
      this.objs.push(ts);
      return { L, ts, h: s.textures.get(L.key).getSourceImage().height };
    });
    return this.objs;
  }
  /** scrollX in world px, groundY in device px on screen, z = device px per world px. */
  update(dt, scrollX, groundY, z, W, H) {
    if (!this.sky) return;
    this.sky.setDisplaySize(W, H);
    this.sun.setPosition(W * 0.78, Math.max(H * 0.14, groundY - 520 * z)).setScale(z * 0.9);
    this.cloudX += dt;
    const pitTop = groundY - 14 * z;
    this.pit.setPosition(0, pitTop).setDisplaySize(W, Math.max(1, H - pitTop));
    for (const { L, ts, h } of this.layers) {
      const sc = z * L.k;
      ts.setScale(sc);
      ts.width = Math.ceil(W / sc) + 2;
      ts.height = h;
      if (L.key === 'clouds') {
        ts.setPosition(0, Math.max(h * sc, groundY - 330 * z));
        ts.tilePositionX = (scrollX * L.f * z + this.cloudX * L.drift * z) / sc;
      } else {
        const bottom = groundY * L.vf + H * 0.8 * (1 - L.vf) - L.lift * z + 2;
        ts.setPosition(0, bottom);
        ts.tilePositionX = (scrollX * L.f * z) / sc;
      }
    }
  }
}
