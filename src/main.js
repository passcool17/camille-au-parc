// Boot: save, language, Phaser game at device resolution, controls, audio, UI.
import { VERSION, PHYS, POWERS } from './config.js';
import { setLang } from './i18n.js';
import { loadSave, writeSave, purgeOldGhosts } from './save.js';
import { createControls } from './input.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { GameScene } from './game.js';
import { controlBand } from './view.js';
import { MAX_TIER, LIGHT_FROM, tierFor, dprFor } from './quality.js';

purgeOldGhosts();
const save = loadSave();
setLang(save.lang);
const coarse = matchMedia('(pointer: coarse)').matches;
const touch = coarse || 'ontouchstart' in window;
const app = {
  version: VERSION,
  save,
  touch,
  touchOnly: coarse && !matchMedia('(pointer: fine)').matches,
  powerCss: Object.fromEntries(Object.entries(POWERS).map(([k, v]) => [k, v.css])),
  dpr: 1,
  light: false,
  tier: 0,
};

function tier() { return tierFor(save.quality, save.autoTier); }
function computeDpr() { return dprFor(tier(), window.devicePixelRatio); }
app.dpr = computeDpr();
app.tier = tier();
app.light = app.tier >= LIGHT_FROM;

const size = () => ({ w: Math.max(1, Math.round(window.innerWidth)), h: Math.max(1, Math.round(window.innerHeight)) });
const s0 = size();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#7ec8e3',
  scale: { mode: Phaser.Scale.NONE, width: Math.round(s0.w * app.dpr), height: Math.round(s0.h * app.dpr), zoom: 1 / app.dpr },
  render: { antialias: true, powerPreference: 'high-performance' },
  fps: { target: 60, limit: 60 },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: PHYS.gravity }, debug: false } },
  input: { activePointers: 3 },
  banner: false,
  scene: [GameScene],
});
app.game = game;
game.registry.set('app', app);
window.__game = app; // test hook (tests/e2e.cjs)

function resize() {
  const { w, h } = size();
  app.dpr = computeDpr();
  document.documentElement.style.setProperty('--band', controlBand(w, h, app.touch) + 'px');
  game.scale.resize(Math.round(w * app.dpr), Math.round(h * app.dpr));
  game.scale.setZoom(1 / app.dpr);
  // Guard: the canvas always covers the CSS viewport exactly, whatever the backing resolution.
  game.canvas.style.width = w + 'px';
  game.canvas.style.height = h + 'px';
  game.scale.updateBounds();
  if (app.scene) app.scene.layout();
  if (app.controls) app.controls.resize();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));

app.applyQuality = () => {
  const was = app.tier;
  app.tier = tier();
  app.light = app.tier >= LIGHT_FROM;
  resize();
  if (app.scene && app.tier !== was && app.scene.level) {
    const s = app.scene;
    s.buildParallax();
    s.fx.light = app.light;
    s.fx.ambientLeaves([0x8fd07a, 0x6cc05a], !app.light);
    s.syncCams();
  }
};
app.lighten = (fps) => {
  if (save.quality !== 'auto' || save.autoTier >= MAX_TIER) return;
  save.autoTier++;
  writeSave(save);
  app.lastLighten = { fps, tier: save.autoTier };
  app.applyQuality();
};

app.audio = createAudio({ muted: save.muted });
const gesture = () => app.audio.unlock();
for (const ev of ['pointerdown', 'touchstart', 'keydown']) window.addEventListener(ev, gesture, { passive: true });
app.controls = createControls({
  padEl: document.getElementById('joyL'),
  jumpEl: document.getElementById('bJump'),
  onGesture: gesture,
  isPlaying: () => app.ui && !app.ui.screen,
});

game.events.once('scene-ready', (scene) => {
  app.scene = scene;
  resize();
  app.ui = createUI(app);
  scene.startLevel({ level: 1, attract: true });
  app.ui.show('sTitle');
  document.getElementById('loading').classList.add('gone');
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
