// Controls: shared touch pad (touch + gamepad) + jump button + keyboard split for duo.
// Sign rule (same as the shared module): pad up / W / arrow up = up on screen = jump; down = drop.
// Lane switch (front <-> back path) is its own action: the Lane button, E (P1), / (P2), gamepad B/X.
// The pad keeps its 4 directions; nothing on the pad changes lanes, so up/down never fight with it.
import { createMoveInput } from '../vendor/touch-controls/touch-controls.js';

const P1_LEFT = ['KeyA', 'KeyQ'], P1_RIGHT = ['KeyD'], P1_JUMP = ['Space', 'KeyW', 'KeyZ'], P1_DOWN = ['KeyS'];
const P1_LANE = ['KeyE', 'ShiftLeft'], P2_LANE = ['Slash', 'ControlRight', 'Numpad1'];
const P2_LEFT = ['ArrowLeft'], P2_RIGHT = ['ArrowRight'], P2_JUMP = ['ArrowUp', 'Enter', 'ShiftRight', 'Numpad0'], P2_DOWN = ['ArrowDown'];
export const GAME_KEYS = new Set([...P1_LEFT, ...P1_RIGHT, ...P1_JUMP, ...P1_DOWN, ...P2_LEFT, ...P2_RIGHT, ...P2_JUMP, ...P2_DOWN, ...P1_LANE, ...P2_LANE]);
export const PAD_UP = 0.62;      // pad y above this (and mostly vertical) = jump
export const PAD_DOWN = -0.62;

/** Pure mapping from pad axes (module space: y=+1 up) to platformer intents. */
export function padIntent(x, y) {
  const vertical = Math.abs(y) > Math.abs(x) * 0.75;
  return { x, up: y > PAD_UP && vertical, down: y < PAD_DOWN && vertical };
}

export function createControls({ padEl, jumpEl, laneEl, onGesture, isPlaying }) {
  const pad = createMoveInput({ element: padEl, keyboard: false, gamepad: true, deadzone: 0.12, onStart: onGesture });
  const keys = new Set();
  let jumpTouch = false;
  // Lane presses are queued per player (keys and the button), so a tap shorter than a frame still counts.
  const laneQ = { 0: 0, 1: 0 };
  const prev = { '-1': false, 0: false, 1: false };
  const prevLane = { '-1': false, 0: false, 1: false };
  const last = { '-1': false, 0: false, 1: false };
  const any = (list) => list.some((k) => keys.has(k));

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code) && isPlaying()) e.preventDefault();
    keys.add(e.code);
    if (!e.repeat && isPlaying()) { if (P1_LANE.includes(e.code)) laneQ[0] = Math.min(2, laneQ[0] + 1); else if (P2_LANE.includes(e.code)) laneQ[1] = Math.min(2, laneQ[1] + 1); }
    onGesture && onGesture(e);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  const clear = () => { keys.clear(); jumpTouch = false; };
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); pad.reset(); } });
  if (jumpEl) {
    const down = (e) => { e.preventDefault(); jumpTouch = true; jumpEl.classList.add('down'); try { jumpEl.setPointerCapture(e.pointerId); } catch (_) {} onGesture && onGesture(e); };
    const up = () => { jumpTouch = false; jumpEl.classList.remove('down'); };
    jumpEl.addEventListener('pointerdown', down);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) jumpEl.addEventListener(ev, up);
    jumpEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  if (laneEl) {
    // Tap = one switch (counted, so a quick tap between two frames is never lost).
    laneEl.addEventListener('pointerdown', (e) => { e.preventDefault(); laneQ[0] = Math.min(2, laneQ[0] + 1); laneEl.classList.add('down'); onGesture && onGesture(e); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) laneEl.addEventListener(ev, () => laneEl.classList.remove('down'));
    laneEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function gamepadBtn(...ids) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads || []) if (p && p.buttons) for (const i of ids) if (p.buttons[i] && p.buttons[i].pressed) return true;
    return false;
  }
  const gamepadJump = () => gamepadBtn(0);

  function raw(slot) {
    const m = pad.read();
    const pi = padIntent(m.x, m.y);
    let x = 0, jump = false, down = false, lane = false;
    if (slot === 1) {
      x = (any(P2_RIGHT) ? 1 : 0) - (any(P2_LEFT) ? 1 : 0);
      jump = any(P2_JUMP);
      down = any(P2_DOWN);
    } else {
      const solo = slot === -1;
      x = (any(P1_RIGHT) || (solo && any(P2_RIGHT)) ? 1 : 0) - (any(P1_LEFT) || (solo && any(P2_LEFT)) ? 1 : 0) + pi.x;
      jump = any(P1_JUMP) || (solo && any(P2_JUMP)) || jumpTouch || pi.up || gamepadJump();
      down = any(P1_DOWN) || (solo && any(P2_DOWN)) || pi.down;
      lane = gamepadBtn(1, 2);
    }
    return { x: Math.max(-1, Math.min(1, x)), jump, down, lane };
  }

  return {
    read(slot) {
      const r = raw(slot);
      const p = prev[slot];
      prev[slot] = r.jump;
      last[slot] = r.jump;
      let lanePressed = r.lane && !prevLane[slot];
      prevLane[slot] = r.lane;
      const q = slot === 1 ? [1] : slot === 0 ? [0] : [0, 1];
      for (const i of q) if (!lanePressed && laneQ[i] > 0) { laneQ[i]--; lanePressed = true; }
      return { x: r.x, jump: r.jump, jumpPressed: r.jump && !p, jumpReleased: !r.jump && p, down: r.down, lanePressed };
    },
    held(slot) { return last[slot]; },
    reset() { clear(); pad.reset(); laneQ[0] = laneQ[1] = 0; prev[-1] = prev[0] = prev[1] = false; prevLane[-1] = prevLane[0] = prevLane[1] = false; jumpEl && jumpEl.classList.remove('down'); },
    resize() { pad.resize(); },
    padAxes() { return pad.read(); },
    get padVersion() { return pad.version; },
  };
}
