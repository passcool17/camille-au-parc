// Controls: shared touch pad (touch + gamepad) + jump button + keyboard split for duo.
// Sign rule (same as the shared module): pad up / W / arrow up = up on screen = jump; down = drop.
import { createMoveInput } from '../vendor/touch-controls/touch-controls.js';

const P1_LEFT = ['KeyA', 'KeyQ'], P1_RIGHT = ['KeyD'], P1_JUMP = ['Space', 'KeyW', 'KeyZ'], P1_DOWN = ['KeyS'];
const P2_LEFT = ['ArrowLeft'], P2_RIGHT = ['ArrowRight'], P2_JUMP = ['ArrowUp', 'Enter', 'ShiftRight', 'Numpad0'], P2_DOWN = ['ArrowDown'];
export const GAME_KEYS = new Set([...P1_LEFT, ...P1_RIGHT, ...P1_JUMP, ...P1_DOWN, ...P2_LEFT, ...P2_RIGHT, ...P2_JUMP, ...P2_DOWN]);
export const PAD_UP = 0.62;      // pad y above this (and mostly vertical) = jump
export const PAD_DOWN = -0.62;

/** Pure mapping from pad axes (module space: y=+1 up) to platformer intents. */
export function padIntent(x, y) {
  const vertical = Math.abs(y) > Math.abs(x) * 0.75;
  return { x, up: y > PAD_UP && vertical, down: y < PAD_DOWN && vertical };
}

export function createControls({ padEl, jumpEl, onGesture, isPlaying }) {
  const pad = createMoveInput({ element: padEl, keyboard: false, gamepad: true, deadzone: 0.12, onStart: onGesture });
  const keys = new Set();
  let jumpTouch = false;
  const prev = { '-1': false, 0: false, 1: false };
  const last = { '-1': false, 0: false, 1: false };
  const any = (list) => list.some((k) => keys.has(k));

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code) && isPlaying()) e.preventDefault();
    keys.add(e.code);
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
  function gamepadJump() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads || []) if (p && p.buttons && p.buttons[0] && p.buttons[0].pressed) return true;
    return false;
  }

  function raw(slot) {
    const m = pad.read();
    const pi = padIntent(m.x, m.y);
    let x = 0, jump = false, down = false;
    if (slot === 1) {
      x = (any(P2_RIGHT) ? 1 : 0) - (any(P2_LEFT) ? 1 : 0);
      jump = any(P2_JUMP);
      down = any(P2_DOWN);
    } else {
      const solo = slot === -1;
      x = (any(P1_RIGHT) || (solo && any(P2_RIGHT)) ? 1 : 0) - (any(P1_LEFT) || (solo && any(P2_LEFT)) ? 1 : 0) + pi.x;
      jump = any(P1_JUMP) || (solo && any(P2_JUMP)) || jumpTouch || pi.up || gamepadJump();
      down = any(P1_DOWN) || (solo && any(P2_DOWN)) || pi.down;
    }
    return { x: Math.max(-1, Math.min(1, x)), jump, down };
  }

  return {
    read(slot) {
      const r = raw(slot);
      const p = prev[slot];
      prev[slot] = r.jump;
      last[slot] = r.jump;
      return { x: r.x, jump: r.jump, jumpPressed: r.jump && !p, jumpReleased: !r.jump && p, down: r.down };
    },
    held(slot) { return last[slot]; },
    reset() { clear(); pad.reset(); prev[-1] = prev[0] = prev[1] = false; jumpEl && jumpEl.classList.remove('down'); },
    resize() { pad.resize(); },
    padAxes() { return pad.read(); },
    get padVersion() { return pad.version; },
  };
}
