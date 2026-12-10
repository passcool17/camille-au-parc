// Tuning in one place. World units: ground top is y = 640, y grows down.
export const VERSION = '1.2.2';
export const GROUND_Y = 640;
export const KILL_Y = 980;

// Jump feel (platformer skill targets): ~3.2 player-widths high, apex ~0.36 s, heavier fall.
export const PHYS = {
  gravity: 2500,
  fallMul: 1.65,
  apexHang: 0.55,      // gravity multiplier near the apex while jump is held
  apexThresh: 300,     // |vy| under this counts as "near the apex"
  jumpV: 900,          // launch speed -> ~165 px rise (+ apex hang)
  jumpCut: 0.45,       // release while rising keeps 45% of vy (short hop)
  airJumpMul: 0.9,     // feather double jump
  maxFall: 1150,
  run: 330,
  accelGround: 4200,
  decelGround: 3800,
  accelAir: 2700,
  buffer: 0.13,
  stompBounce: 640,
  stompBounceHeld: 860,
};

export const DIFFS = ['facile', 'normal', 'defi'];
export const DIFF = {
  facile: { lives: 5, enemy: 0.7, plat: 0.65, power: 1.4, invuln: 1.7, coyote: 0.16, parMul: 1.25, dropHedge: true, extra: false },
  normal: { lives: 3, enemy: 1, plat: 1, power: 1, invuln: 1.25, coyote: 0.12, parMul: 1, dropHedge: false, extra: false },
  defi: { lives: 2, enemy: 1.35, plat: 1.25, power: 0.8, invuln: 0.9, coyote: 0.09, parMul: 0.85, dropHedge: false, extra: true },
};

// The 4 powers of the original game, same sprites and durations (seconds).
export const POWERS = {
  skate: { dur: 8, color: 0xffb547, css: '#ffb547' },   // speed x1.55, big ramp launches
  acorn: { dur: 8, color: 0xc98a4b, css: '#c98a4b' },   // jump x1.3
  clover: { dur: 14, color: 0x58c46a, css: '#58c46a' }, // absorbs one hit
  feather: { dur: 12, color: 0x7cc6ec, css: '#7cc6ec' },// one extra jump in the air
};
export const SKATE_MUL = 1.55;
export const ACORN_MUL = 1.3;

export const SCORE = { melon: 100, stomp: 150, pet: 50, power: 50, life: 200, trick: 250 };

// Visual scale of atlas frames in the world.
export const PLAYER = { scale: 0.64, bodyW: 38, bodyH: 96 };
