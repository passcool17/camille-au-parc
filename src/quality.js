// Auto-quality (pure, tested). Six steps, far/cheap-to-lose things first, the look is kept as long as possible:
//   0 all planes, dpr<=2 | 1 -sky clouds, -cloud bank | 2 -far mountains | 3 dpr<=1.5 | 4 -rock peaks, -grass, -vines | 5 dpr 1
export const MAX_TIER = 5;
export const DPR_CAP = [2, 2, 2, 1.5, 1.5, 1];
export const LIGHT_FROM = 3; // fewer particles from here on
export const WATCH = { warm: 1, window: 1.2, bad: 2, fps: 45 }; // first drop after warm + 2 windows = 3.4 s

export function tierFor(quality, autoTier) { return quality === 'light' ? MAX_TIER : quality === 'high' ? 0 : Math.min(MAX_TIER, Math.max(0, autoTier | 0)); }
export function dprFor(tier, deviceDpr) { return Math.min(deviceDpr || 1, DPR_CAP[Math.min(MAX_TIER, Math.max(0, tier))]); }

/** Feed frame times (s); returns true when two slow windows in a row say "lighten one step". */
export class QualityWatch {
  constructor(o = WATCH) { this.o = o; this.reset(); }
  reset(warm = this.o.warm) { this.warm = warm; this.t = 0; this.f = 0; this.badRuns = 0; this.fps = 0; }
  tick(dt) {
    if (this.warm > 0) { this.warm -= dt; return false; }
    this.t += dt; this.f++;
    if (this.t < this.o.window) return false;
    this.fps = this.f / this.t; this.t = 0; this.f = 0;
    this.badRuns = this.fps < this.o.fps ? this.badRuns + 1 : 0;
    if (this.badRuns >= this.o.bad) { this.badRuns = 0; this.warm = this.o.warm; return true; }
    return false;
  }
}
