// Zoom parallax (pure, tested). Multiplier on the play zoom; parallax planes follow it by depth.
// Trigger (matches the video's slow in/out zoom, tied to play): level intro close-up easing out,
// close-up when Camille stands still, wide view on the skate.
export const ZOOM = { intro: 1.45, introTime: 2.2, still: 1.15, stillAfter: 0.8, skate: 0.92, rate: 1.8 };
// The intro lasts introTime seconds (close-up eases out to x1: 1.45 -> ~1.01). Only then can the still zoom start.
export const introOver = (t) => t >= ZOOM.introTime;

export function zoomTarget({ attract = false, intro = false, still = 0, skate = false }) {
  if (attract) return 1;
  if (skate) return ZOOM.skate;
  if (intro) return 1;
  return still > ZOOM.stillAfter ? ZOOM.still : 1;
}
export function easeZoom(m, target, dt) { return m + (target - m) * (1 - Math.exp(-ZOOM.rate * dt)); }
