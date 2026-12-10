// Swept band test (pure, tested): did the feet pass through [top, bottom] between two frames?
// A single-frame check misses a thin band when a fall covers more than its height (14-30 fps).
export function sweptBand(prevY, y, top, bottom) {
  const a = Math.min(prevY ?? y, y), b = Math.max(prevY ?? y, y);
  return b >= top && a <= bottom;
}

// Did the feet come DOWN onto something this frame? Arcade runs several physics sub-steps per frame at low fps,
// so the body can already have landed (vel.y = 0) when props look at it. Use how far the feet moved, not only vel.y.
// prevFeet is our own last-frame feet y. A body resting or walking on the ground moves < 2 px and is not "falling".
export function fellOnto(prevY, y, vy, minVy = 60) {
  return vy >= minVy || (prevY != null && y - prevY > 2);
}
