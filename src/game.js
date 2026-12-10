// Main gameplay scene. The DOM UI (ui.js) drives it through game.events.
import { GROUND_Y, KILL_Y, DIFF, POWERS, SCORE, PLAYER, PHYS, LANE, laneLook, laneDepth } from './config.js';
import { LEVELS, THEMES, groundAt } from './levels.js';
import { makeStaticTextures, makeThemeTextures } from './textures.js';
import { Parallax } from './background.js';
import { Fx } from './fx.js';
import { controlBand, zoomFor, frameCamera } from './view.js';
import { Player, FRAME_IDS } from './world/player.js';
import { Enemy } from './world/enemies.js';
import { Swing, Seesaw, Ramp, Spring } from './world/props.js';
import { createRecorder, decode, sampleAt, duration } from './ghost.js';

export class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  preload() {
    this.load.atlas('atlas', 'assets/img/atlas.webp', 'assets/img/atlas.json');
  }

  create() {
    makeStaticTextures(this);
    this.app = this.game.registry.get('app');
    this.bgCam = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, 'bg');
    // Cameras render in list order: the parallax camera must draw first, under the world.
    const list = this.cameras.cameras;
    list.splice(list.indexOf(this.bgCam), 1);
    list.unshift(this.bgCam);
    this.cam = this.cameras.main;
    this.cam.transparent = true;
    // Foreground strip camera: added last, so it draws over the world.
    this.fgCam = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, 'fg');
    this.fgObjs = new Set();
    this.skateZoom = 1;
    this.parallax = new Parallax(this);
    this.fx = new Fx(this);
    this.popups = [];
    this.levelObjs = [];
    this.state = 'idle';
    this.paused = false;
    this.frozen = false;
    this.solids = this.physics.add.staticGroup();
    this.oneways = this.physics.add.staticGroup();
    this.moverGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    this.enemyGroup = this.physics.add.group();
    this.players = [];
    this.playerZones = this.physics.add.group();
    const dropOk = (pz) => { const p = pz.player; return !(p && p.dropUntil > p.t) && pz.body.velocity.y >= 0; };
    this.physics.add.collider(this.playerZones, this.solids);
    this.physics.add.collider(this.playerZones, this.oneways, null, (pz) => dropOk(pz));
    this.physics.add.collider(this.playerZones, this.moverGroup, null, (pz) => dropOk(pz));
    this.physics.add.collider(this.enemyGroup, this.solids);
    this.physics.add.collider(this.enemyGroup, this.oneways);
    this.scale.on('resize', () => this.layout());
    this.layout();
    this.game.events.emit('scene-ready', this);
  }

  // ---------- layout / quality ----------
  layout() {
    const W = this.scale.width, H = this.scale.height;
    const dpr = this.app.dpr;
    const cssW = W / dpr, cssH = H / dpr;
    this.band = controlBand(cssW, cssH, this.app.touch);
    this.zoomCss = zoomFor(cssW, cssH, this.band);
    this.zDev = this.zoomCss * dpr;
    this.cam.setSize(W, H);
    this.bgCam.setSize(W, H);
    this.fgCam.setSize(W, H);
    this.cam.setZoom(this.zDev * (this.duoZoom || 1));
    this.snapCam = true;
  }

  worldObj(o) { if (o) { this.bgCam.ignore(o); this.fgCam.ignore(o); } return o; }

  /** Build parallax layers and route them: back layers -> bgCam only, foreground strip -> fgCam only. */
  buildParallax(light) {
    const { bg, fg } = this.parallax.build(light);
    this.cam.ignore(bg); this.fgCam.ignore(bg);
    this.cam.ignore(fg); this.bgCam.ignore(fg);
    this.fgObjs = new Set(fg);
    this.syncCams();
  }
  /** Safety net: anything not routed yet is world -> hide it from the fg camera (never drawn twice). */
  syncCams() {
    const fgBit = this.fgCam.id, bgBit = this.bgCam.id;
    for (const o of this.children.list) {
      if (this.fgObjs.has(o)) continue;
      if (!(o.cameraFilter & fgBit)) this.fgCam.ignore(o);
      if (!(o.cameraFilter & bgBit) && !(o.cameraFilter & this.cam.id)) this.bgCam.ignore(o);
    }
  }
  /** Solo: things in the other lane than Camille fade a bit, so your own path reads first. */
  laneFade(lane) {
    const f = this.laneFocus;
    return f == null ? 1 : 1 - LANE.otherFade * Math.abs(lane - f);
  }
  track(o) { this.levelObjs.push(o); return this.worldObj(o); }

  groundAt(x) { return this.level ? groundAt(this.level, x) : GROUND_Y; }
  groundBelow(x, y) {
    let best = null;
    const L = this.level;
    if (!L) return null;
    const g = groundAt(L, x);
    if (g != null && g >= y - 4) best = g;
    for (const [px, py, pw] of L.plats) if (x >= px && x <= px + pw && py >= y - 4 && (best == null || py < best)) best = py;
    for (const m of this.movers || []) { const b = m.ts; if (x >= b.x && x <= b.x + b.width && b.y >= y - 4 && (best == null || b.y < best)) best = b.y; }
    return best;
  }

  // ---------- level lifecycle ----------
  clearLevel() {
    for (const p of this.players) p.destroy();
    this.players = [];
    for (const e of this.enemies || []) e.destroy();
    this.enemies = [];
    this.solids.clear(true, true);
    this.oneways.clear(true, true);
    this.moverGroup.clear(true, true);
    this.enemyGroup.clear(false, false);
    this.playerZones.clear(false, false);
    for (const o of this.levelObjs) o.destroy();
    this.levelObjs = [];
    for (const p of this.popups) p.destroy();
    this.popups = [];
    this.tweens.killAll();
  }

  /** opts: {level:1-5, diff, duo, attract, ghost (base64)} */
  startLevel(opts) {
    this.clearLevel();
    const L = LEVELS[opts.level - 1];
    this.level = L;
    this.opts = opts;
    this.diff = DIFF[opts.diff] || DIFF.normal;
    this.duo = !!opts.duo && !opts.attract;
    const th = THEMES[L.theme];
    makeThemeTextures(this, th, L.id);
    const light = this.app.light;
    this.buildParallax(light);
    this.fx.light = light;
    this.fx.ambientLeaves(L.theme === 3 ? [0xd9532c, 0xf08a24, 0xe8b93a] : [0x8fd07a, 0x6cc05a, 0xffd6e8], !light);
    if (this.fx.leaves) this.worldObj(this.fx.leaves);
    for (const k of ['dust', 'juice', 'stars', 'spark', 'confetti', 'hearts']) this.worldObj(this.fx[k]);

    this.buildDecor(L, th);
    for (const [x, w, y = GROUND_Y] of L.ground) {
      const ts = this.track(this.add.tileSprite(x, y, w, 700, 'groundTile').setOrigin(0, 0).setDepth(12));
      ts.tilePositionX = x;
      this.solids.add(ts);
      // grass lips at pit edges
      for (const ex of [x, x + w]) this.track(this.add.ellipse(ex, y + 10, 26, 22, Phaser.Display.Color.HexStringToColor(th.grass).color).setDepth(13));
      // Back path strip (lane 1): its upper part is where back-lane feet are drawn.
      const bp = this.track(this.add.tileSprite(x, y - LANE.dy - 10, w, 64, 'backPath').setOrigin(0, 0).setDepth(6));
      bp.tilePositionX = x;
    }
    // Left edge: decorative ground + a hedge wall so the camera can keep Camille off the pad.
    const lead = this.track(this.add.tileSprite(-1400, GROUND_Y, 1400, 700, 'groundTile').setOrigin(0, 0).setDepth(12));
    lead.tilePositionX = -1400;
    this.track(this.add.tileSprite(-1400, GROUND_Y - LANE.dy - 10, 1400, 64, 'backPath').setOrigin(0, 0).setDepth(6));
    const wall = this.track(this.add.zone(-30, GROUND_Y - 600, 60, 1400));
    this.solids.add(wall);
    for (let i = 0; i < 4; i++) this.track(this.add.image(-60 - i * 50, GROUND_Y + 8, 'bigTree').setOrigin(0.5, 1).setScale(0.55 + i * 0.12).setDepth(4 - i * 0.1).setTint(0xdfe9d8));
    for (const [x, y, w] of L.plats) {
      const ts = this.track(this.add.tileSprite(x, y, w, 28, 'plank').setOrigin(0, 0).setDepth(14));
      this.track(this.add.image(x, y - LANE.dy + 2, 'deckTop').setOrigin(0, 0).setDisplaySize(w, LANE.dy).setDepth(6.5));
      this.oneways.add(ts);
      const b = ts.body;
      b.checkCollision.down = false; b.checkCollision.left = false; b.checkCollision.right = false;
    }
    this.movers = L.movers.map(([x, y, w, ax, ay, spd, ph]) => {
      const ts = this.track(this.add.tileSprite(x, y, w, 28, 'plank').setOrigin(0, 0).setDepth(14).setTint(0xfff0c0));
      const deck = this.track(this.add.image(x, y - LANE.dy + 2, 'deckTop').setOrigin(0, 0).setDisplaySize(w, LANE.dy).setDepth(6.5).setTint(0xfff0c0));
      this.moverGroup.add(ts);
      const b = ts.body;
      b.setAllowGravity(false); b.setImmovable(true);
      b.checkCollision.down = false; b.checkCollision.left = false; b.checkCollision.right = false;
      return { ts, deck, x, y, ax: ax * this.diff.plat ** 0.5, ay, spd: spd * this.diff.plat, ph };
    });

    // Pickups (manual overlap checks, no physics cost)
    const back = L.back || { melons: [], enemies: [] };
    this.melons = [...L.melons.map(([x, y]) => [x, y, 0]), ...back.melons.map(([x, y]) => [x, y, 1])].map(([x, y, lane]) => {
      const lk = laneLook(lane);
      const img = this.track(this.add.image(x, y - lk.dy, 'atlas', 'slice').setScale(0.62 * lk.s).setDepth(laneDepth(16, lk.back)).setTint(lk.tint));
      return { x, y, lane, lk, taken: false, img, bob: Math.random() * 6 };
    });
    this.powerItems = L.powers.map(([kind, x, y]) => ({
      kind, x, y, taken: false, respawn: 0,
      halo: this.track(this.add.image(x, y, 'halo').setScale(0.85).setTint(POWERS[kind].color).setDepth(15).setBlendMode('ADD')),
      img: this.track(this.add.image(x, y, 'atlas', kind).setScale(kind === 'skate' ? 0.62 : 0.5).setDepth(16)),
      bob: Math.random() * 6,
    }));
    this.lifeItem = L.life ? { x: L.life[0], y: L.life[1], taken: false, img: this.track(this.add.image(L.life[0], L.life[1], 'icecream').setScale(0.8).setDepth(16)) } : null;
    this.checkpoints = L.checkpoints.map((x) => {
      const gy = groundAt(L, x);
      this.track(this.add.image(x, gy - LANE.dy + 2, 'flag').setOrigin(0.15, 1).setScale(0.8).setDepth(5.5));
      const pen = this.track(this.add.image(x + 6, gy - LANE.dy - 108, 'pennant').setOrigin(0, 0.5).setScale(0.8).setTint(0xb9b1a0).setDepth(5.5));
      return { x, gy, reached: false, pen };
    });
    this.signs = L.signs.map(([x, key]) => { const gy = groundAt(L, x); this.track(this.add.image(x, gy - LANE.dy + 2, 'sign').setOrigin(0.5, 1).setScale(0.7).setDepth(5.5)); return { x, key, shown: false }; });
    this.pets = L.pets.map(([kind, x]) => {
      const gy = groundAt(L, x);
      const s = this.track(this.add.sprite(x, gy + 4, 'atlas', kind + '/sit-1').setOrigin(0.5, 1).setScale(0.62).setDepth(11));
      return { kind, x, gy, s, petted: false, t: Math.random() * 4 };
    });
    const ggy = groundAt(L, L.goal);
    this.track(this.add.image(L.goal + 40, ggy + 6, 'picnic').setOrigin(0.5, 1).setDepth(10));
    this.goalMelon = this.track(this.add.image(L.goal - 20, ggy - 22, 'atlas', 'whole').setScale(0.6).setDepth(11));
    this.goalHalo = this.track(this.add.image(L.goal - 20, ggy - 30, 'halo').setScale(1.6).setTint(0xffe08a).setBlendMode('ADD').setDepth(10).setAlpha(0.4));

    // Props
    this.props = [];
    for (const x of L.swings) this.props.push(new Swing(this, x, groundAt(L, x - 160) ?? GROUND_Y));
    for (const x of L.seesaws) this.props.push(new Seesaw(this, x, groundAt(L, x)));
    for (const [x, dir] of L.ramps) this.props.push(new Ramp(this, x, groundAt(L, x), dir));
    for (const [x] of L.springs) this.props.push(new Spring(this, x, groundAt(L, x)));
    for (const pr of this.props) for (const o of pr.objects()) this.track(o);
    this.swings = this.props.filter((p) => p instanceof Swing);

    // Critters
    let list = L.enemies.slice();
    if (this.diff.dropHedge) list = list.filter((e) => e[0] !== 'hedgehog');
    if (this.diff.extra) list = list.concat(L.extra);
    list = list.map((d) => [d, 0]);
    let backList = back.enemies.slice();
    if (this.diff.dropHedge) backList = backList.filter((e) => e[0] !== 'hedgehog');
    list = list.concat(backList.map((d) => [d, 1]));
    this.laneFocus = null;
    this.enemies = list.map(([def, lane]) => {
      const e = new Enemy(this, def, this.diff.enemy, this.diff.extra, lane);
      this.enemyGroup.add(e.sprite);
      e.sprite.body.setAllowGravity(!e.T.fly);
      this.worldObj(e.sprite); this.worldObj(e.shadow);
      return e;
    });

    // Players
    this.attract = !!opts.attract;
    this.lives = this.diff.lives;
    this.maxLives = this.diff.lives;
    this.collected = 0;
    this.total = this.melons.length; // front + back lane
    this.score = 0;
    this.combo = 0;
    this.comboT = 0;
    this.time = 0;
    this.stomps = 0;
    this.lastCheckpoint = L.spawn;
    this.needT = 0;
    if (!this.attract) {
      const n = this.duo ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const sx = L.spawn + i * 60;
        const p = new Player(this, sx, groundAt(L, sx), this.duo ? i : -1, this.diff);
        p.body.player = p;
        this.playerZones.add(p.body);
        p.body.body.setMaxVelocityY(1700);
        for (const o of [p.body, p.shadow, p.skateImg, p.sprite, p.halo, p.tag]) if (o) this.worldObj(o);
        this.players.push(p);
      }
    }
    // Ghost
    this.ghostData = !this.duo && !this.attract ? decode(opts.ghost) : null;
    this.ghost = this.ghostData ? this.track(this.add.sprite(0, 0, 'atlas', 'camille/idle-1').setOrigin(0.5, 1).setScale(PLAYER.scale).setTint(0x9fd8ff).setAlpha(0.42).setDepth(20)) : null;
    this.ghostTime = this.ghostData ? duration(this.ghostData) : null;
    this.recorder = !this.duo && !this.attract ? createRecorder() : null;

    // Popup pool
    for (let i = 0; i < 8; i++) this.popups.push(this.worldObj(this.add.text(0, 0, '', { fontFamily: 'Nunito, sans-serif', fontSize: '30px', fontStyle: '900', color: '#ffffff', stroke: '#1e2a22', strokeThickness: 6 }).setOrigin(0.5).setDepth(50).setVisible(false)));

    this.attractX = 0;
    this.attractDir = 1;
    this.camC = { x: L.spawn, y: 400 };
    this.look = 0;
    this.duoZoom = 1;
    this.layout();
    this.snapCam = true;
    this.state = this.attract ? 'attract' : 'play';
    this.paused = false;
    this.physics.world.isPaused = false;
    this.hudDirty = true;
    this.fpsAcc = { t: 0, f: 0, warm: 3, bad: 0 };
    if (!this.attract) this.time = 0;
    this.skateZoom = 1;
    this.laneFocus = this.duo || this.attract ? null : 0;
    this.syncCams();
    this.emitHud(true);
  }

  buildDecor(L, th) {
    // Big trees, lamps, benches and flowers on solid ground, seeded per level.
    let s = L.id * 9301 + 49297;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const busy = [...L.swings.map((x) => [x - 200, x + 200]), ...L.seesaws.map((x) => [x - 140, x + 140]), ...L.ramps.map(([x]) => [x - 20, x + 180]), ...L.springs.map(([x]) => [x - 80, x + 80]), [L.goal - 120, L.goal + 220], ...L.powers.map(([, x]) => [x - 90, x + 90]), ...L.pets.map(([, x]) => [x - 90, x + 90]), ...L.signs.map(([x]) => [x - 80, x + 80]), ...L.checkpoints.map((x) => [x - 70, x + 70])];
    const free = (x) => !busy.some(([a, b]) => x > a && x < b);
    for (let x = 260; x < L.width - 100; x += 420 + r() * 380) {
      const gy = groundAt(L, x);
      if (gy == null || !free(x)) continue;
      const kind = r();
      // Decor stands on the far edge of the back path, behind both lanes.
      const by = gy - LANE.dy;
      if (kind < 0.55) this.track(this.add.image(x, by + 2, 'bigTree').setOrigin(0.5, 1).setScale(0.75 + r() * 0.35).setDepth(4).setFlipX(r() < 0.5));
      else if (kind < 0.75) this.track(this.add.image(x, by + 2, 'lamp').setOrigin(0.5, 1).setScale(0.9).setDepth(5));
      else this.track(this.add.image(x, by + 2, 'bench').setOrigin(0.5, 1).setScale(0.8).setDepth(5));
    }
  }

  // ---------- main loop ----------
  update(_t, deltaMs) {
    const realDt = Math.min(deltaMs / 1000, 0.05);
    this.fx.update(realDt);
    if (!this.level) return;
    this.trackFps(realDt);
    if (this.state === 'attract') { this.updateAttract(realDt); return; }
    if (this.paused || this.frozen || this.state === 'idle') { this.updateCamera(0); this.parallaxUpdate(0); return; }
    const dt = realDt;
    const playing = this.state === 'play';
    if (playing) this.time += dt;
    const ev = [];
    const ctl = this.app.controls;
    // Movers: velocity from the analytic path plus drift correction.
    for (const m of this.movers) {
      const t = this.time * m.spd + m.ph;
      const tx = m.x + Math.sin(t) * m.ax, ty = m.y + Math.sin(t * 1.0) * m.ay;
      const b = m.ts.body;
      b.setVelocity(Math.cos(t) * m.ax * m.spd + (tx - m.ts.x) * 6, Math.cos(t) * m.ay * m.spd + (ty - m.ts.y) * 6);
      m.deck.setPosition(m.ts.x, m.ts.y - LANE.dy + 2);
    }
    this.players.forEach((p, i) => {
      const inp = playing ? ctl.read(this.duo ? i : -1) : { x: 0, jump: false, jumpPressed: false, jumpReleased: false, down: false };
      p.update(dt, inp, ev);
      for (const sw of this.swings) if (sw.tryGrab(p)) ev.push({ type: 'grab', p });
    });
    for (const pr of this.props) pr.update(dt, this.players, ev);
    // Playground props stand on the front path: using one brings Camille to the front lane.
    for (const e of ev) if (e.p && (e.type === 'grab' || e.type === 'seesaw' || e.type === 'ramp' || e.type === 'spring')) { e.p.lane = 0; }
    if (!this.duo && this.players[0]) this.laneFocus = this.players[0].laneT;
    for (const e of this.enemies) e.update(dt, this.players);
    if (playing) {
      this.checkEnemies(ev);
      this.checkPickups(ev);
      this.checkFalls(ev);
      this.checkGoal(ev);
    }
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    for (const p of this.players) p.prevFeet = p.y;
    this.updateItems(dt);
    this.updateGhost(dt);
    this.updateCamera(dt);
    for (const p of this.players) p.sync(dt);
    this.parallaxUpdate(dt);
    this.handleEvents(ev);
    this.emitHud(false);
  }

  trackFps(dt) {
    const a = this.fpsAcc;
    if (!a || this.state !== 'play' || this.paused) return;
    if (a.warm > 0) { a.warm -= dt; return; }
    a.t += dt; a.f++;
    if (a.t >= 4) {
      const fps = a.f / a.t;
      this.lastFps = fps;
      a.t = 0; a.f = 0;
      // Two slow windows in a row (8 s) before lightening: one hiccup (loading, GC) is not enough.
      a.bad = fps < 45 ? (a.bad || 0) + 1 : 0;
      if (a.bad >= 2) { a.bad = 0; this.app.lighten(fps); }
    }
  }

  updateAttract(dt) {
    const L = this.level;
    this.attractX += this.attractDir * dt * 70;
    if (this.attractX > L.width - 700) this.attractDir = -1; else if (this.attractX < 300) this.attractDir = 1;
    for (const e of this.enemies) e.update(dt, []);
    for (const pr of this.props) pr.update(dt, [], []);
    this.updateItems(dt);
    this.updateCamera(dt, { x: this.attractX, y: GROUND_Y - 60 });
    this.parallaxUpdate(dt);
  }

  updateItems(dt) {
    const T = this.time + (this.attract ? this.attractX * 0.01 : 0);
    for (const m of this.melons) if (!m.taken) m.img.setY(m.y - m.lk.dy + Math.sin(T * 3 + m.bob) * 5).setAngle(Math.sin(T * 2 + m.bob) * 6).setAlpha(m.lk.alpha * this.laneFade(m.lane));
    const f0 = this.laneFade(0);
    for (const it of this.powerItems) if (!it.taken) it.img.setAlpha(f0);
    if (this.lifeItem && !this.lifeItem.taken) this.lifeItem.img.setAlpha(f0);
    for (const it of this.powerItems) {
      if (it.taken) {
        if (it.respawn > 0 && (it.respawn -= dt) <= 0) { it.taken = false; it.img.setVisible(true).setScale(0); it.halo.setVisible(true); this.tweens.add({ targets: it.img, scale: it.kind === 'skate' ? 0.62 : 0.5, duration: 300, ease: 'Back.out' }); }
        continue;
      }
      const y = it.y + Math.sin(T * 2.4 + it.bob) * 7;
      it.img.setY(y); it.halo.setY(y).setAlpha(0.55 + Math.sin(T * 4 + it.bob) * 0.2);
    }
    if (this.lifeItem && !this.lifeItem.taken) this.lifeItem.img.setY(this.lifeItem.y + Math.sin(T * 2.6) * 6);
    for (const pet of this.pets) { pet.t += dt; pet.s.setFrame(pet.kind + '/sit-' + (1 + (Math.floor(pet.t * 3) % 4))); }
    const allIn = this.collected >= this.total;
    this.goalHalo.setAlpha(allIn ? 0.55 + Math.sin(T * 5) * 0.25 : 0.18);
    this.goalMelon.setY(groundAt(this.level, this.level.goal) - 26 + (allIn ? Math.sin(T * 4) * 6 : 0));
  }

  pBox(p) { return { l: p.x - PLAYER.bodyW / 2, r: p.x + PLAYER.bodyW / 2, t: p.y - PLAYER.bodyH, b: p.y }; }

  checkEnemies(ev) {
    for (const p of this.players) {
      if (p.dead) continue;
      const pb = this.pBox(p);
      for (const e of this.enemies) {
        if (!e.alive || e.lane !== p.laneHit) continue;
        const b = e.body;
        if (pb.r < b.left || pb.l > b.right || pb.b < b.top || pb.t > b.bottom) continue;
        // prevFeet is our own last-frame value (Arcade's body.prev is already synced after the step).
        const prevBottom = p.prevFeet ?? pb.b;
        const falling = p.vel.y > 30 || prevBottom < pb.b - 2;
        const fromAbove = falling && (prevBottom <= b.top + 16 || pb.b - b.top < 24);
        if (fromAbove && (e.T.stomp || p.powers.clover > 0)) {
          if (!e.T.stomp) { p.powers.clover = 0; ev.push({ type: 'shield', p, x: e.sprite.x, y: e.sprite.y }); }
          e.kill(this.fx);
          const held = this.app.controls.held(this.duo ? p.idx : -1);
          p.launch(null, -(held ? PHYS.stompBounceHeld : PHYS.stompBounce), 0.05);
          this.combo++; this.comboT = 2.5; this.stomps++;
          const pts = SCORE.stomp * this.combo;
          this.score += pts;
          ev.push({ type: 'stomp', p, x: e.sprite.x, y: e.sprite.y - 30 * e.look.s, pts });
        } else if (p.invuln <= 0) {
          const dir = Math.sign(p.x - e.sprite.x) || 1;
          if (p.powers.clover > 0) {
            p.powers.clover = 0; p.invuln = 1.0;
            e.bump(-dir);
            ev.push({ type: 'shield', p, x: e.sprite.x, y: e.sprite.y });
          } else this.hurt(p, dir, ev);
        }
      }
    }
  }

  hurt(p, dir, ev) {
    this.lives--;
    p.invuln = this.diff.invuln;
    p.launch(dir * 320, -480, 0.3);
    if (p.swing) { p.swing.rider = null; p.swing = null; p.body.body.setAllowGravity(true); }
    ev.push({ type: 'hurt', p });
    if (this.lives <= 0) this.gameOver();
  }

  checkFalls(ev) {
    for (const p of this.players) {
      if (p.dead || p.y < KILL_Y) continue;
      this.lives--;
      ev.push({ type: 'fall', p });
      if (this.lives <= 0) { this.gameOver(); return; }
      const x = this.lastCheckpoint;
      p.reset(x, groundAt(this.level, x));
      p.invuln = 1.5;
      this.snapCam = !this.duo;
    }
  }

  checkPickups(ev) {
    for (const p of this.players) {
      if (p.dead) continue;
      const cx = p.x, cy = p.y - PLAYER.bodyH / 2;
      const near = (x, y, rx, ry) => Math.abs(cx - x) < rx && Math.abs(cy - y) < ry;
      const lane = p.laneHit;
      for (const m of this.melons) {
        if (m.taken || m.lane !== lane || !near(m.x, m.img.y + m.lk.dy, 44, 66)) continue;
        m.taken = true;
        this.collected++;
        this.score += SCORE.melon;
        this.tweens.add({ targets: m.img, y: m.img.y - 40, scale: 0.9, alpha: 0, duration: 260, ease: 'Quad.out' });
        ev.push({ type: 'melon', p, x: m.x, y: m.img.y });
      }
      for (const it of this.powerItems) {
        if (it.taken || lane !== 0 || !near(it.x, it.img.y, 50, 70)) continue;
        it.taken = true; it.respawn = 12;
        it.img.setVisible(false); it.halo.setVisible(false);
        p.powers[it.kind] = POWERS[it.kind].dur * this.diff.power;
        if (it.kind === 'feather') p.airJumps = 1;
        this.score += SCORE.power;
        ev.push({ type: 'power', p, kind: it.kind, x: it.x, y: it.y });
      }
      if (this.lifeItem && !this.lifeItem.taken && lane === 0 && near(this.lifeItem.x, this.lifeItem.img.y, 46, 70)) {
        this.lifeItem.taken = true; this.lifeItem.img.setVisible(false);
        this.lives = Math.min(this.maxLives + 2, this.lives + 1);
        this.score += SCORE.life;
        ev.push({ type: 'life', p, x: this.lifeItem.x, y: this.lifeItem.y });
      }
      for (const c of this.checkpoints) {
        if (c.reached || p.x < c.x) continue;
        c.reached = true;
        this.lastCheckpoint = c.x;
        c.pen.setTint(0x6cc05a);
        this.tweens.add({ targets: c.pen, scaleX: 1.1, duration: 160, yoyo: true });
        ev.push({ type: 'checkpoint', p, x: c.x, y: c.gy - 120 });
      }
      for (const s of this.signs) if (!s.shown && Math.abs(p.x - s.x) < 120) { s.shown = true; this.game.events.emit('toast', s.key); }
      for (const pet of this.pets) {
        if (pet.petted || lane !== 0 || Math.abs(p.x - pet.x) > 50 || Math.abs(p.y - pet.gy) > 40) continue;
        pet.petted = true;
        this.score += SCORE.pet;
        this.tweens.add({ targets: pet.s, scaleY: 0.56, duration: 120, yoyo: true, repeat: 1 });
        ev.push({ type: 'pet', p, x: pet.x, y: pet.gy - 60 });
      }
    }
  }

  checkGoal(ev) {
    const L = this.level;
    const p = this.players.find((q) => !q.dead && q.x > L.goal - 50);
    if (!p) return;
    if (this.collected >= this.total) { this.complete(); return; }
    this.needT -= 1 / 60;
    if (this.needT <= 0) { this.needT = 3; this.game.events.emit('need', this.total - this.collected); }
  }

  complete() {
    this.state = 'done';
    for (const p of this.players) { p.body.body.setVelocityX(0); }
    this.fx.burst('confetti', this.level.goal, groundAt(this.level, this.level.goal) - 80, 60);
    this.fx.shake(0.2);
    this.app.audio.sfx('win');
    const time = this.time;
    const par = this.level.par.map((v) => v * this.diff.parMul);
    const stars = time <= par[1] ? 3 : time <= par[0] ? 2 : 1;
    const ghost = this.recorder && this.recorder.length > 2 ? this.recorder.encode() : null;
    this.score += Math.max(0, Math.round((par[0] - time) * 10)) + this.lives * 100;
    setTimeout(() => this.game.events.emit('complete', { level: this.level.id, time, stars, score: this.score, melons: this.collected, total: this.total, ghost, ghostTime: this.ghostTime, stomps: this.stomps }), 900);
  }

  gameOver() {
    this.state = 'over';
    this.app.audio.sfx('over');
    setTimeout(() => this.game.events.emit('gameover', { level: this.level.id }), 700);
  }

  updateGhost() {
    const p = this.players[0];
    if (this.recorder && p && this.state === 'play') this.recorder.push(this.game.loop.delta / 1000, p.x, p.y, p.frameIdx, p.facing < 0, p.laneT);
    if (!this.ghost) return;
    const s = sampleAt(this.ghostData, this.time);
    if (!s) { this.ghost.setAlpha(Math.max(0, this.ghost.alpha - 0.02)); return; }
    const lk = laneLook(s.lane);
    this.ghost.setPosition(s.x, s.y - lk.dy + 3).setScale(PLAYER.scale * lk.s).setDepth(laneDepth(20, lk.back)).setFrame('camille/' + (FRAME_IDS[s.frame] || 'idle-1')).setFlipX(s.flip);
  }

  updateCamera(dt, forced) {
    const L = this.level;
    const W = this.scale.width, H = this.scale.height;
    let tx, ty, face = 1;
    const alive = this.players.filter((p) => !p.dead);
    if (forced) { tx = forced.x; ty = forced.y; }
    else if (alive.length) {
      tx = alive.reduce((s, p) => s + p.x, 0) / alive.length;
      ty = Math.min(...alive.map((p) => p.y)) ;
      face = alive[0].facing;
    } else return;
    // Duo: zoom out to keep both in view.
    if (this.duo && alive.length === 2) {
      const spread = Math.abs(alive[0].x - alive[1].x) + 360;
      const baseW = W / this.zDev;
      const want = Math.max(0.62, Math.min(1, baseW / spread));
      this.duoZoom += (want - this.duoZoom) * Math.min(1, dt * 3);
      if (spread > baseW / 0.62) { const [a, b] = alive[0].x < alive[1].x ? alive : [alive[1], alive[0]]; a.reset(b.x - 40, b.y); a.invuln = 1; this.fx.burst('spark', b.x, b.y - 40, 10); }
    }
    // Skate: ease the camera out ~5% while any skate power runs, then ease back.
    const skating = !forced && alive.some((p) => p.powers.skate > 0);
    if (dt) this.skateZoom += ((skating ? 0.95 : 1) - this.skateZoom) * (1 - Math.exp(-dt * 2.5));
    this.cam.setZoom(this.zDev * (this.duo ? this.duoZoom : 1) * this.skateZoom);
    const z = this.cam.zoom;
    const viewW = W / z, viewH = H / z;
    const playH = (H - this.band * this.app.dpr) / z;
    if (!forced) this.look += ((face * 70) - this.look) * Math.min(1, dt * 2.5);
    const f = frameCamera(tx, ty, forced ? 0 : this.look, viewW, viewH, playH, L.width);
    if (this.snapCam || !dt) { if (this.snapCam) { this.camC.x = f.cx; this.camC.y = f.cy; this.snapCam = false; } }
    else {
      this.camC.x += (f.cx - this.camC.x) * (1 - Math.exp(-dt * 7));
      this.camC.y += (f.cy - this.camC.y) * (1 - Math.exp(-dt * 4));
    }
    this.cam.centerOn(this.camC.x + this.fx.offset.x, this.camC.y + this.fx.offset.y);
    this.viewLeft = this.camC.x - viewW / 2;
    this.viewTop = this.camC.y - viewH / 2;
    if (this.fx.leaves) this.fx.leaves.setPosition(this.viewLeft - 100, this.viewTop - 40);
  }

  parallaxUpdate(dt) {
    if (this.viewLeft == null) return;
    const z = this.cam.zoom;
    this.parallax.update(dt, this.viewLeft, (GROUND_Y - this.viewTop) * z, z, this.scale.width, this.scale.height, this.skateZoom);
  }

  popup(x, y, text, color = '#ffffff') {
    const t = this.popups.find((o) => !o.visible);
    if (!t) return;
    t.setText(text).setColor(color).setPosition(x, y).setVisible(true).setAlpha(1).setScale(0.6);
    this.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: t, y: y - 70, alpha: 0, delay: 350, duration: 500, onComplete: () => t.setVisible(false) });
  }

  handleEvents(ev) {
    const A = this.app.audio, fx = this.fx;
    for (const e of ev) {
      const p = e.p && { x: e.p.x, y: e.p.viewY };
      switch (e.type) {
        case 'lane': fx.burst('dust', p.x, p.y, 6); A.sfx('lane'); break;
        case 'jump': fx.burst('dust', p.x, p.y, 5); A.sfx('jump'); break;
        case 'airjump': fx.burst('spark', p.x, p.y - 20, 8); A.sfx('jump2'); break;
        case 'land': if (e.v > 520) { fx.burst('dust', p.x, p.y, 8); fx.shake(0.1); A.sfx('land'); } break;
        case 'melon': fx.burst('juice', e.x, e.y, 12); A.sfx('melon', this.collected); this.popup(e.x, e.y - 30, '+' + SCORE.melon, '#ffe08a'); break;
        case 'stomp': fx.burst('stars', e.x, e.y, 10); fx.shake(0.28); fx.hitStop(55); A.sfx('stomp', this.combo); this.popup(e.x, e.y - 20, (this.combo > 1 ? 'x' + this.combo + ' ' : '') + '+' + e.pts, '#ffd25e'); break;
        case 'hurt': fx.shake(0.55); fx.hitStop(90); A.sfx('hurt'); A.vibrate(60); break;
        case 'fall': fx.shake(0.4); A.sfx('hurt'); A.vibrate(60); break;
        case 'shield': fx.burst('spark', e.x, e.y - 30, 14); fx.shake(0.25); A.sfx('shield'); this.game.events.emit('toast', 'shieldBreak'); break;
        case 'power': fx.burst('spark', e.x, e.y, 16); A.sfx('power'); this.game.events.emit('power', e.kind); break;
        case 'life': fx.burst('hearts', e.x, e.y, 10); A.sfx('life'); this.game.events.emit('toast', 'extraLife'); break;
        case 'checkpoint': fx.burst('confetti', e.x, e.y, 14); A.sfx('checkpoint'); this.game.events.emit('toast', 'checkpoint'); break;
        case 'pet': fx.burst('hearts', e.x, e.y, 6); A.sfx('pet'); this.popup(e.x, e.y - 20, '♥ +' + SCORE.pet, '#ffb3cf'); break;
        case 'spring': case 'seesaw': fx.burst('dust', p.x, p.y, 8); A.sfx('boing'); fx.shake(0.12); break;
        case 'ramp': fx.burst('dust', p.x, p.y, 8); A.sfx(e.big ? 'boing' : 'jump'); if (e.big) { this.score += SCORE.trick; fx.burst('stars', p.x, p.y - 40, 8); this.popup(p.x, p.y - 140, '+' + SCORE.trick, '#ffb547'); } break;
        case 'grab': A.sfx('grab'); break;
        case 'swingJump': A.sfx('whoosh'); fx.burst('spark', p.x, p.y - 30, 6); break;
      }
      if (['hurt', 'fall', 'melon', 'life', 'lane', 'grab', 'seesaw', 'ramp', 'spring'].includes(e.type)) this.hudDirty = true;
    }
  }

  emitHud(force) {
    this.hudT = (this.hudT || 0) - (this.game.loop.delta / 1000);
    if (!force && !this.hudDirty && this.hudT > 0) return;
    this.hudT = 0.1;
    this.hudDirty = false;
    const p = this.players[0];
    const powers = {};
    if (p) for (const k in p.powers) if (p.powers[k] > 0) powers[k] = p.powers[k] / (POWERS[k].dur * this.diff.power);
    this.game.events.emit('hud', { melons: this.collected, total: this.total, lives: this.lives, maxLives: this.maxLives, time: this.time, powers, ghost: this.ghostTime, attract: this.attract, lane: p ? p.lane : 0 });
  }

  setPaused(v) {
    if (this.state !== 'play' && v) return false;
    this.paused = v;
    this.physics.world.isPaused = v || this.frozen;
    if (v) this.app.controls.reset();
    return true;
  }

  // Test hooks (read-only-ish), used by tests/e2e.cjs.
  snapshot() {
    const p = this.players[0];
    return p ? { x: p.x, y: p.y, lane: p.lane, laneT: p.laneT, skateZoom: this.skateZoom, vx: p.vel.x, vy: p.vel.y, onGround: p.onGround, state: this.state, collected: this.collected, total: this.total, lives: this.lives, zoom: this.cam.zoom, fps: this.lastFps || this.game.loop.actualFps } : { state: this.state };
  }
}
