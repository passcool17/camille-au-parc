// Swept band test (pure, tested): did the feet pass through [top, bottom] between two frames?
// A single-frame check misses a thin band when a fall covers more than its height (14-30 fps).
export function sweptBand(prevY, y, top, bottom) {
  const a = Math.min(prevY ?? y, y), b = Math.max(prevY ?? y, y);
  return b >= top && a <= bottom;
}
