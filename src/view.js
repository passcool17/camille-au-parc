// Screen framing math (pure, tested). CSS px in, world zoom out.
export const VIEW_WORLD_H = 460;   // world px of play height we try to show (v1.2.2: was 560, closer like the video)
export const VIEW_WORLD_W = 340;   // minimum world px of width (was 500); Camille ~14% of the screen height in portrait
export const GROUND_MARGIN = 30;   // world px of ground (dirt) kept between the ground line and the control band (was 70)

export function controlBand(cssW, cssH, touch) {
  if (!touch) return 24;
  return cssH > cssW ? Math.round(Math.min(195, Math.max(150, cssH * 0.19))) : Math.round(Math.min(110, Math.max(70, cssH * 0.2)));
}

export function zoomFor(cssW, cssH, band) {
  const z = Math.min((cssH - band) / VIEW_WORLD_H, cssW / VIEW_WORLD_W);
  return Math.max(0.4, Math.min(1.6, z));
}

/**
 * Camera center for a target, in world px.
 * viewW/viewH: visible world size; playH: world px above the control band.
 * The ground line (y=640) never rises above the control band; camera never shows past level edges.
 */
export function frameCamera(tx, ty, lookX, viewW, viewH, playH, worldW, groundY = 640) {
  // Player stays ~42% from the left, even at the level start (a hedge closes the left side).
  let left = tx - viewW * 0.42 + lookX;
  left = Math.max(-viewW * 0.5, Math.min(worldW - viewW, left));
  // Top of view: keep target ~55% down the play area, but ground no higher than the band edge - margin.
  const maxTop = groundY + GROUND_MARGIN - playH;   // ground sits GROUND_MARGIN world px above the band
  let top = Math.min(ty - playH * 0.58, maxTop);
  top = Math.max(-1400, top);
  return { cx: left + viewW / 2, cy: top + viewH / 2, left, top };
}
