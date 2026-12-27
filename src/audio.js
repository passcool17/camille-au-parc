// Sound: nothing before the first gesture. Music = streamed <audio>, SFX = tiny Web Audio synth,
// Camille's voice (v1.3.0) = decoded MP3s on one voice channel (one clip at a time, cooldowns, priorities).

// Voice rules (v1.3.0). priority: a clip only cuts another one with a LOWER priority; otherwise it is skipped.
// cooldown: seconds since the last clip of the same category started. chance: probability to speak.
export const VOICE = {
  title:   { clips: ['title_parc'], priority: 3, cooldown: 0,   chance: 1 },
  jump:    { clips: ['jump1', 'jump2'], priority: 1, cooldown: 2.5, chance: 0.4 },
  high:    { clips: ['jump3'], priority: 1, cooldown: 2.5, chance: 0.75, group: 'jump' },
  collect: { clips: ['collect1', 'collect2'], priority: 1, cooldown: 3.0, chance: 0.5 },
  pet:     { clips: ['pet'], priority: 2, cooldown: 4.0, chance: 1 },
  powerup: { clips: ['powerup'], priority: 3, cooldown: 2.0, chance: 1 },
  hurt:    { clips: ['hurt1', 'hurt2'], priority: 4, cooldown: 1.8, chance: 1 },
  win:     { clips: ['win1', 'win2'], priority: 5, cooldown: 0, chance: 1 },
};
const VOICE_FILES = ['title_parc', 'jump1', 'jump2', 'jump3', 'collect1', 'collect2', 'pet', 'powerup', 'hurt1', 'hurt2', 'win1', 'win2'];
const VOICE_VOL = 0.58; // v1.3.2: softer, sits with the music and SFX (was 0.9)
const MUSIC_VOL = 0.4, MUSIC_DUCK = 0.26, MUSIC_MENU = 0.16; // v1.3.2: gentler duck (was 0.16)
const DUCK_DOWN_MS = 180, DUCK_UP_MS = 450;

export function createAudio({ muted }) {
  let ctx = null, master = null, unlocked = false, isMuted = muted;
  let menuDuck = false;
  const music = new Audio();
  music.src = 'assets/audio/eyes-of-the-lynx.mp3';
  music.loop = true;
  music.preload = 'none';
  music.volume = MUSIC_VOL;
  let musicWanted = false;

  // ---------- voice channel ----------
  const buffers = {};
  let voiceGain = null, voiceSrc = null, current = null; // current = { cat, prio, clip }
  let loading = null, titleSaid = false, pendingTitle = false;
  const lastAt = {};   // cooldown group -> time (s)
  const lastClip = {}; // category -> last clip name
  const log = [];      // test hook: every decision
  const now = () => performance.now() / 1000;
  const note = (cat, clip, result) => { log.push({ t: +now().toFixed(3), cat, clip: clip || null, result }); if (log.length > 200) log.shift(); };

  // Music volume glides to its target (HTMLMediaElement.volume has no AudioParam ramp).
  let fadeRaf = 0, fadeFrom = MUSIC_VOL, fadeTo = MUSIC_VOL, fadeStart = 0, fadeDur = 1;
  function musicTarget() {
    const base = menuDuck ? MUSIC_MENU : MUSIC_VOL;
    return current ? Math.min(base, MUSIC_DUCK) : base;
  }
  function stepFade(t) {
    const k = Math.min(1, (t - fadeStart) / fadeDur);
    const e = k * k * (3 - 2 * k);
    music.volume = Math.max(0, Math.min(1, fadeFrom + (fadeTo - fadeFrom) * e));
    fadeRaf = k < 1 ? requestAnimationFrame(stepFade) : 0;
    if (!fadeRaf) music.volume = fadeTo;
  }
  function musicLevel(immediate) {
    const to = musicTarget();
    if (fadeRaf) { cancelAnimationFrame(fadeRaf); fadeRaf = 0; }
    if (immediate || Math.abs(to - music.volume) < 0.001) { music.volume = to; return; }
    fadeFrom = music.volume; fadeTo = to; fadeStart = performance.now();
    fadeDur = to < fadeFrom ? DUCK_DOWN_MS : DUCK_UP_MS;
    fadeRaf = requestAnimationFrame(stepFade);
  }
  function playMusic() {
    if (unlocked && !isMuted && musicWanted && !document.hidden) music.play().catch(() => {});
  }
  function stopVoice(reason) {
    if (voiceSrc) { try { voiceSrc.onended = null; voiceSrc.stop(); } catch (_) {} voiceSrc = null; }
    if (current) note(current.cat, current.clip, reason || 'stopped');
    current = null;
    musicLevel();
  }
  function loadVoices() {
    if (loading || !ctx) return loading;
    loading = Promise.all(VOICE_FILES.map(async (name) => {
      try {
        const r = await fetch('assets/voices/' + name + '.mp3');
        if (!r.ok) return;
        const data = await r.arrayBuffer();
        buffers[name] = await new Promise((res, rej) => { const p = ctx.decodeAudioData(data, res, rej); if (p && p.then) p.then(res, rej); });
      } catch (_) { /* a missing clip is simply skipped */ }
    })).then(() => {
      if (pendingTitle) { pendingTitle = false; sayTitle(); }
    });
    return loading;
  }
  function pick(cat, list) {
    if (list.length === 1) return list[0];
    const opts = list.filter((c) => c !== lastClip[cat] && buffers[c]);
    const pool = opts.length ? opts : list.filter((c) => buffers[c]);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function startClip(cat, rule, clip) {
    const src = ctx.createBufferSource();
    src.buffer = buffers[clip]; src.__voice = true;
    src.connect(voiceGain);
    src.onended = () => { if (voiceSrc === src) { voiceSrc = null; current = null; musicLevel(); } };
    voiceSrc = src; current = { cat, prio: rule.priority, clip };
    lastClip[cat] = clip;
    lastAt[rule.group || cat] = now();
    try { src.start(); } catch (_) { voiceSrc = null; current = null; }
    musicLevel();
    note(cat, clip, 'play');
  }
  /** Try to say a line of category cat. Returns true if a clip started. */
  function voice(cat) {
    const rule = VOICE[cat];
    if (!rule) return false;
    if (!unlocked || !ctx) { note(cat, null, 'locked'); return false; }
    if (isMuted) { note(cat, null, 'muted'); return false; }
    if (document.hidden) { note(cat, null, 'hidden'); return false; }
    const group = rule.group || cat;
    if (rule.cooldown && lastAt[group] != null && now() - lastAt[group] < rule.cooldown) { note(cat, null, 'cooldown'); return false; }
    if (current && rule.priority <= current.prio) { note(cat, null, 'busy'); return false; }
    if (rule.chance < 1 && Math.random() >= rule.chance) { note(cat, null, 'chance'); return false; }
    const clip = pick(cat, rule.clips);
    if (!clip || !buffers[clip]) { note(cat, null, 'notloaded'); return false; }
    if (current) stopVoice('interrupted');
    startClip(cat, rule, clip);
    return true;
  }
  /** Title line: once per page load, after the first gesture, never before. */
  function sayTitle() {
    if (titleSaid) return false;
    if (!unlocked) return false;
    if (!buffers.title_parc) { if (loading) pendingTitle = true; return false; }
    titleSaid = true;
    return voice('title');
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { music.pause(); stopVoice('hidden'); }
    else playMusic();
    if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
  });

  function unlock() {
    if (unlocked) { if (ctx && ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {}); return; }
    unlocked = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = isMuted ? 0 : 0.7;
      master.connect(ctx.destination);
      voiceGain = ctx.createGain();
      voiceGain.gain.value = VOICE_VOL;
      voiceGain.connect(ctx.destination); // dry: no filter on the voice bus
      ctx.resume().catch(() => {});
      // Play a silent buffer inside the gesture: fully unlocks output on mobile Safari/Chrome.
      const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
      loadVoices();
    } catch (_) { ctx = null; }
    playMusic();
  }

  function tone(type, f0, f1, dur, vol = 0.2, delay = 0) {
    if (!ctx || isMuted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  let noiseBuf = null;
  function noise(dur, vol = 0.2, freq = 1200, q = 0.8, delay = 0) {
    if (!ctx || isMuted) return;
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }
  const notes = (list, type = 'triangle', len = 0.09, vol = 0.16) => list.forEach((f, i) => tone(type, f, f, len * 1.6, vol, i * len));

  const SFX = {
    jump: () => tone('square', 320, 640, 0.12, 0.08),
    jump2: () => { tone('sine', 520, 980, 0.14, 0.14); noise(0.12, 0.05, 3000); },
    land: () => noise(0.09, 0.18, 400, 0.6),
    melon: (n = 0) => { const f = 880 * Math.pow(2, Math.min(n, 18) / 36); tone('sine', f, f, 0.08, 0.16); tone('sine', f * 1.5, f * 1.5, 0.12, 0.12, 0.06); },
    stomp: (c = 1) => { tone('square', 260 + c * 30, 90, 0.14, 0.12); noise(0.08, 0.14, 800); },
    hurt: () => { tone('sawtooth', 320, 110, 0.3, 0.12); noise(0.2, 0.08, 500); },
    shield: () => { tone('triangle', 600, 1300, 0.2, 0.14); tone('sine', 1300, 1700, 0.25, 0.08, 0.08); },
    power: () => notes([523, 659, 784, 1047]),
    life: () => notes([523, 659, 784, 1047, 1319, 1568], 'sine', 0.07),
    checkpoint: () => notes([660, 990]),
    pet: () => { tone('sine', 1200, 1700, 0.09, 0.08); tone('sine', 1300, 1800, 0.09, 0.08, 0.12); },
    boing: () => tone('sine', 160, 560, 0.28, 0.2),
    grab: () => noise(0.05, 0.14, 2500, 2),
    whoosh: () => noise(0.28, 0.12, 900, 0.5),
    win: () => notes([523, 659, 784, 1047, 784, 1047, 1319]),
    over: () => notes([523, 440, 392, 262]),
    ui: () => tone('sine', 700, 900, 0.05, 0.08),
  };

  return {
    unlock,
    get unlocked() { return unlocked; },
    get muted() { return isMuted; },
    setMuted(m) {
      isMuted = m;
      if (master) master.gain.value = m ? 0 : 0.7;
      if (m) { music.pause(); stopVoice('muted'); } else playMusic();
    },
    music(on) { musicWanted = on; if (on) playMusic(); else music.pause(); },
    duck(v) { menuDuck = !!v; musicLevel(); },
    sfx(name, arg) { try { SFX[name] && SFX[name](arg); } catch (_) {} },
    voice,
    sayTitle,
    stopVoice,
    vibrate(ms) { if (!isMuted && navigator.vibrate) { try { navigator.vibrate(ms); } catch (_) {} } },
    get musicEl() { return music; },
    // Test hook (tests/proof-voices.cjs)
    voiceState() {
      return { unlocked, muted: isMuted, ctx: ctx ? ctx.state : null, loaded: Object.keys(buffers).length, current: current ? { ...current } : null,
        titleSaid, musicVolume: music.volume, log: log.slice() };
    },
  };
}
