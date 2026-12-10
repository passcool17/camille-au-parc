// Parallax park, v1.2 — planes copied from the reference video (GAME.md "What the video shows").
// Back planes: drawn by bgCam at zoom 1 (device px). Front planes: drawn by fgCam on top of the world.
//  f     = scroll factor (0 = fixed sky, 1 = world, >1 = foreground passing faster than the world)
//  react = share of a zoom change the plane follows (far planes barely move, near planes a lot)
//  vf    = vertical follow of the ground line (far planes stay near the horizon), lift = world px up
//  drop  = quality tier at which the plane is dropped (auto-lightening drops the heaviest/farthest first)
import { TEXEL, TRUNK_W } from './textures.js';
import { ChunkPool } from './chunks.js';

export const LAYERS = [ // back to front; f values from the video (GAME.md): 0, 0.15, 0.4, 0.6, 0.8
  { key: 'skyClouds', f: 0.03, react: 0.03, sky: true, drift: 3, drop: 1 },
  { key: 'mtnFar', f: 0.15, react: 0.05, vf: 0.15, lift: 188, drop: 2 },
  { key: 'cloudBank', f: 0.18, react: 0.08, vf: 0.2, lift: 330, drift: 5, drop: 1 },
  { key: 'peaks', f: 0.26, react: 0.15, vf: 0.35, lift: 110, drop: 4 },
  { key: 'pines', f: 0.4, react: 0.3, vf: 0.5, lift: 124 },
  { key: 'hills', f: 0.6, react: 0.45, vf: 0.7, lift: -142 },
  { key: 'trees', f: 0.8, react: 0.65, vf: 0.95, lift: -170 },
  { key: 'bushes', f: 0.88, react: 0.8, vf: 1, lift: -6 },
];
// Foreground: faster than the world; on zoom-out it shrinks the most (react > 1).
export const FRONT = {
  grass: { key: 'fgGrass', f: 1.2, react: 1.1, drop: 4 },
  trunks: { f: 2.0, react: 1.5, n: 3, gap: [1300, 2000] }, // run 330 px/s → one trunk every ~2-3 s, ~1 s on screen
  vines: { f: 1.5, react: 1.3, n: 7, gap: [360, 620], drop: 4 },
};

/** Texture scale (device px per texel) when the world zoom is z and the zoom multiplier is m. */
export function layerScale(L, z, m = 1) { return (z / m) * (1 + (m - 1) * L.react) * TEXEL; }
export const kept = (L, tier) => !(L.drop !== undefined && tier >= L.drop);

const FADE = 0.2;
const SEGS = 9; // trunk strips: solid, 3 soft-edge steps, window, 3 soft-edge steps, solid
const EDGE = [0.85, 0.5, 0.15]; // share of the way back to solid, top edge going in
const overlaps = (x0, x1, rects, y1 = Infinity) => rects.some((r) => r.x1 > x0 && r.x0 < x1 && r.y0 < y1);

export class Parallax {
  constructor(scene) { this.scene = scene; this.objs = []; this.t = 0; this.seed = 1; }
  /** Rebuild for a quality tier. Returns {bg, fg} display lists for camera routing. */
  build(tier = 0, seed = this.seed) {
    for (const o of this.objs) o.destroy();
    this.objs = []; this.seed = seed;
    const s = this.scene, bg = [], fg = [];
    const add = (o, list) => { this.objs.push(o); list.push(o); return o; };
    this.sky = add(s.add.image(0, 0, 'sky').setOrigin(0, 0).setDepth(-100), bg);
    this.sun = add(s.add.image(0, 0, 'sun').setDepth(-99), bg);
    this.sun.setVisible(!!this.sunOn);
    if (!s.textures.exists('pitFill')) {
      const c = s.textures.createCanvas('pitFill', 4, 256), g = c.context, gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#2c6a2a'); gr.addColorStop(0.35, '#1f4a22'); gr.addColorStop(1, '#13261a');
      g.fillStyle = gr; g.fillRect(0, 0, 4, 256); c.refresh();
    }
    this.pit = add(s.add.image(0, 0, 'pitFill').setOrigin(0, 0).setDepth(-80), bg);
    this.layers = LAYERS.filter((L) => kept(L, tier)).map((L, i) => ({
      L, ts: add(s.add.tileSprite(0, 0, 16, 16, L.key).setOrigin(0, L.sky ? 0 : 1).setDepth(-95 + i), bg),
      h: s.textures.get(L.key).getSourceImage().height,
    }));
    const G = FRONT.grass;
    this.grass = kept(G, tier) ? { L: G, ts: add(s.add.tileSprite(0, 0, 16, 16, G.key).setOrigin(0, 0).setDepth(210), fg) } : null;
    const T = FRONT.trunks, th = s.textures.get('trunk').getSourceImage().height;
    this.trunkPool = new ChunkPool(T.n, T.gap[0], T.gap[1], 2, seed * 3 + 1);
    // Each trunk = 9 stacked strips (solid / 3 soft-edge steps / see-through window / 3 steps / solid): only the
    // part that covers Camille, a critter or a melon fades; the rest stays a solid dark silhouette.
    this.trunks = this.trunkPool.items.map(() => {
      const segs = Array.from({ length: SEGS }, () => 0).map(() => add(s.add.tileSprite(0, 0, TRUNK_W, th, 'trunk').setOrigin(0.5, 0).setDepth(220), fg));
      return { segs, trunk: segs[0], crown: add(s.add.image(0, 0, 'vines').setOrigin(0.5, 0.12).setDepth(221), fg), a: 1, y0: 0, y1: 0 };
    });
    const V = FRONT.vines;
    this.vinePool = kept(V, tier) ? new ChunkPool(V.n, V.gap[0], V.gap[1], 2, seed * 5 + 2) : null;
    this.vines = this.vinePool ? this.vinePool.items.map(() => ({ img: add(s.add.image(0, 0, 'vines').setOrigin(0.5, 0.05).setDepth(215), fg), a: 1 })) : [];
    return { bg, fg };
  }
  /** Live display objects owned by the parallax (for the memory test: must stay constant). */
  count() { return this.objs.length; }
  /**
   * scrollX: world px at the left screen edge. groundY: device px of the ground line on screen.
   * z: true world zoom (device px per world px, includes m). m: zoom-parallax multiplier.
   * avoid: screen rects {x0,x1,y0,y1} (device px) of gameplay objects the foreground must not hide.
   */
  update(dt, scrollX, groundY, z, W, H, m = 1, avoid = [], fit = 1) {
    if (!this.sky) return;
    this.t += dt;
    this.sky.setDisplaySize(W, H);
    if (this.sunOn) this.sun.setPosition(W * 0.72, Math.max(H * 0.1, groundY - 760 * z * fit)).setScale(z * fit * 0.9);
    const pitTop = groundY - 10 * z;
    this.pit.setPosition(0, pitTop).setDisplaySize(W, Math.max(1, H - pitTop));
    // fit < 1 when the screen shows less sky than the portrait reference (landscape): the back planes
    // shrink so mountains, hills and trees keep the video's stacking. Scrolling stays locked to z.
    const zb = z * fit;
    for (const { L, ts, h } of this.layers) {
      const sc = layerScale(L, zb, m);
      ts.setScale(sc); ts.width = Math.ceil(W / sc) + 2; ts.height = h;
      ts.tilePositionX = Math.round((scrollX * L.f * z + (L.drift ? this.t * L.drift * z : 0)) / sc);
      if (L.sky) ts.setPosition(0, Math.max(H * 0.04, groundY - 560 * zb));
      else ts.setPosition(0, Math.round(groundY * L.vf + H * 0.8 * (1 - L.vf) - L.lift * zb + 2));
    }
    if (this.grass) {
      const { L, ts } = this.grass, sc = layerScale(L, z, m);
      ts.setScale(sc); ts.width = Math.ceil(W / sc) + 2; ts.height = 32;
      ts.tilePositionX = Math.round((scrollX * L.f * z) / sc);
      ts.setPosition(0, groundY + 16 * z - 12 * sc); // blades just reach the feet line, never the body
    }
    const k = 1 - Math.exp(-8 * dt);
    this.updatePool(this.trunkPool, FRONT.trunks, scrollX, z, m, W, (it, item, x, sc) => {
      const w = TRUNK_W * sc, x0 = x - w / 2 - 6, x1 = x + w / 2 + 6;
      let y0 = Infinity, y1 = -Infinity;
      for (const r of avoid) if (r.x1 > x0 && r.x0 < x1) { y0 = Math.min(y0, r.y0); y1 = Math.max(y1, r.y1); }
      const hit = y1 > y0;
      if (hit) { it.y0 = Math.max(0, Math.floor(y0 - 18)); it.y1 = Math.min(H, Math.ceil(y1 + 18)); }
      it.a += ((hit ? FADE : 1) - it.a) * k;
      if (it.a > 0.99) { it.y0 = 0; it.y1 = 0; }
      const e = Math.max(1, Math.round(6 * sc)), open = it.y1 > it.y0;
      const c = (v) => Math.max(0, Math.min(H, v));
      const cuts = open ? [0, c(it.y0 - 3 * e), c(it.y0 - 2 * e), c(it.y0 - e), it.y0, it.y1, c(it.y1 + e), c(it.y1 + 2 * e), c(it.y1 + 3 * e), H + sc] : [0, 0, 0, 0, 0, 0, 0, 0, 0, H + sc];
      const ed = EDGE.map((t) => it.a + (1 - it.a) * t);
      const alphas = [1, ed[0], ed[1], ed[2], it.a, ed[2], ed[1], ed[0], 1];
      it.segs.forEach((seg, i) => {
        const ya = cuts[i], yb = Math.max(ya, cuts[i + 1]), hh = (yb - ya) / sc;
        seg.setVisible(hh >= 0.5).setScale(sc).setPosition(x, ya).setFlipX(item.v === 1).setAlpha(alphas[i]);
        seg.height = Math.max(1, Math.ceil(hh)); seg.tilePositionY = ya / sc;
      });
      const crownHit = it.y1 > it.y0 && it.y0 < 90 * sc;
      it.crown.setScale(sc * 1.25).setPosition(x, 0).setFlipX(item.v === 1).setAlpha(crownHit ? it.a : 1);
    }, this.trunks);
    if (this.vinePool) this.updatePool(this.vinePool, FRONT.vines, scrollX, z, m, W, (it, item, x, sc) => {
      const w = 160 * sc;
      it.a += ((overlaps(x - w / 2, x + w / 2, avoid, 105 * sc) ? FADE : 1) - it.a) * k;
      it.img.setScale(sc).setPosition(x, 0).setFlipX(item.v === 1).setAlpha(it.a);
    }, this.vines, fit);
  }
  updatePool(pool, P, scrollX, z, m, W, place, views, fit = 1) {
    const zz = z * (1 + (m - 1) * P.react) / m;           // the plane's own zoom (zoom parallax)
    const left = scrollX * P.f, right = left + W / zz;   // visible window in layer px
    const sc = zz * TEXEL * fit;
    for (const item of pool.update(left, right, 140)) {
      const v = views[item.id];
      if (!item.on) { for (const o of v.segs ? [...v.segs, v.crown] : [v.img]) o.setVisible(false); v.a = 1; continue; }
      if (v.img) v.img.setVisible(true); else v.crown.setVisible(true);
      place(v, item, Math.round((item.u - left) * zz), sc);
    }
  }
}
