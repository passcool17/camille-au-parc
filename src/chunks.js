// Chunk recycling (pure, tested in node). Chunks sit on an endless seeded line in "layer space" u:
// chunk k is at u_k = k*G + jitter(k), gaps stay within [gMin, gMax]. Only a fixed set of view slots
// exists; a slot is reused for whichever chunk enters the view, in both scroll directions. The same
// chunk always comes back at the same place with the same variant, and the slot count never changes.
function hash(k, seed) { let h = (k * 374761393 + seed * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

export class ChunkPool {
  /** n view slots, gap range [gMin, gMax] in layer px, variants count, seed. */
  constructor(n, gMin, gMax, variants, seed) {
    this.G = (gMin + gMax) / 2; this.J = (gMax - gMin) / 2; this.variants = variants; this.seed = seed | 0;
    this.items = Array.from({ length: n }, (_, id) => ({ id, k: null, u: 0, v: 0, on: false }));
    this.recycled = 0;
  }
  at(k) { return k * this.G + (hash(k, this.seed) - 0.5) * this.J; }
  /** Kept for API symmetry: positions are deterministic, so a reset only frees the slots. */
  reset() { for (const it of this.items) { it.k = null; it.on = false; } }
  /** Slots for the chunks inside [left - margin, right + margin] (layer px). Returns every slot. */
  update(left, right, margin) {
    const a = left - margin, b = right + margin, want = new Set();
    for (let k = Math.floor(a / this.G) - 1; k <= Math.ceil(b / this.G) + 1; k++) { const u = this.at(k); if (u >= a && u <= b) want.add(k); }
    for (const it of this.items) if (it.on && !want.has(it.k)) { it.on = false; it.k = null; }
    const have = new Set(this.items.filter((it) => it.on).map((it) => it.k));
    for (const k of want) {
      if (have.has(k)) continue;
      const it = this.items.find((s) => !s.on);
      if (!it) break; // pool sized for the widest view; never allocate
      it.on = true; it.k = k; it.u = this.at(k); it.v = Math.floor(hash(k, this.seed + 101) * this.variants); this.recycled++;
    }
    return this.items;
  }
}
