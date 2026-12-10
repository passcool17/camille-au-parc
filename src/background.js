// Parallax park. Back layers are drawn by their own camera at zoom 1 (device px), so the world zoom
// never scales them; the foreground strip is drawn by a third camera on top of the world.
// react: how much a layer follows a camera zoom change (skate zoom-out). Far = less.
export const LAYERS = [
  { key: 'clouds', f: 0.06, k: 0.8, drift: 6, react: 0.1, light: false },
  { key: 'hillsFar', f: 0.12, k: 1.0, vf: 0.35, lift: 120, react: 0.2 },
  { key: 'hillsNear', f: 0.25, k: 1.0, vf: 0.6, lift: 60, react: 0.35, light: false },
  { key: 'trees', f: 0.42, k: 0.85, vf: 0.85, lift: 20, react: 0.55 },
  { key: 'bushes', f: 0.65, k: 0.8, vf: 1, lift: -6, react: 0.8 },
  { key: 'fgPlants', f: 1.3, k: 0.9, vf: 1, react: 1, fg: true, light: false },
];

/** Scale of a layer when the world zoom is z and the zoom-out multiplier is m (1 = none). */
export function layerScale(L, z, m) { return (z / m) * (1 + (m - 1) * L.react) * L.k; }

export class Parallax {
  constructor(scene) {
    this.scene = scene;
    this.objs = [];
    this.cloudX = 0;
  }
  /** Returns {bg, fg} display lists so the scene can route them to the right camera. */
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
    const bg = [this.sky, this.sun, this.pit], fg = [];
    this.layers = LAYERS.filter((L) => !(light && L.light === false)).map((L, i) => {
      const ts = s.add.tileSprite(0, 0, 16, 16, L.key).setOrigin(0, L.fg ? 0 : 1).setDepth(L.fg ? 200 : -90 + i);
      if (L.fg) ts.setAlpha(0.9);
      this.objs.push(ts);
      (L.fg ? fg : bg).push(ts);
      return { L, ts, h: s.textures.get(L.key).getSourceImage().height };
    });
    return { bg, fg };
  }
  /** scrollX in world px, groundY in device px on screen, z = device px per world px, m = zoom-out multiplier. */
  update(dt, scrollX, groundY, z, W, H, m = 1) {
    if (!this.sky) return;
    this.sky.setDisplaySize(W, H);
    this.sun.setPosition(W * 0.78, Math.max(H * 0.14, groundY - 520 * z)).setScale(z * 0.9);
    this.cloudX += dt;
    const pitTop = groundY - 14 * z;
    this.pit.setPosition(0, pitTop).setDisplaySize(W, Math.max(1, H - pitTop));
    for (const { L, ts, h } of this.layers) {
      const sc = layerScale(L, z, m);
      ts.setScale(sc);
      ts.width = Math.ceil(W / sc) + 2;
      ts.height = h;
      // Horizontal scroll uses the true world zoom so layers stay locked to the world speed ratio.
      ts.tilePositionX = (scrollX * L.f * z + (L.drift ? this.cloudX * L.drift * z : 0)) / sc;
      if (L.key === 'clouds') ts.setPosition(0, Math.max(h * sc, groundY - 330 * z));
      else if (L.fg) ts.setPosition(0, groundY + 4 * z); // top just under the front path line
      else ts.setPosition(0, groundY * L.vf + H * 0.8 * (1 - L.vf) - L.lift * z + 2);
    }
  }
}
