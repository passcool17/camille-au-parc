// Sound: nothing before the first gesture. Music = streamed <audio> (low memory), SFX = tiny Web Audio synth.
export function createAudio({ muted }) {
  let ctx = null, master = null, unlocked = false, isMuted = muted;
  const music = new Audio();
  music.src = 'assets/audio/eyes-of-the-lynx.mp3';
  music.loop = true;
  music.preload = 'none';
  music.volume = 0.4;
  let musicWanted = false;

  function playMusic() { if (unlocked && !isMuted && musicWanted && !document.hidden) music.play().catch(() => {}); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) music.pause(); else playMusic(); if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });

  function unlock() {
    if (unlocked) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = isMuted ? 0 : 0.7;
      master.connect(ctx.destination);
      ctx.resume().catch(() => {});
    } catch (_) { ctx = null; }
    unlocked = true;
    playMusic();
  }

  function tone(type, f0, f1, dur, vol = 0.2, delay = 0) {
    if (!ctx || isMuted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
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
    checkpoint: () => notes([660, 990], 'triangle', 0.1, 0.14),
    pet: () => { tone('sine', 1200, 1700, 0.09, 0.08); tone('sine', 1300, 1800, 0.09, 0.08, 0.12); },
    boing: () => { tone('sine', 160, 560, 0.28, 0.2); },
    grab: () => noise(0.05, 0.14, 2500, 2),
    whoosh: () => noise(0.28, 0.12, 900, 0.5),
    lane: () => noise(0.12, 0.09, 1800, 1.2),
    win: () => { notes([523, 659, 784, 1047, 784, 1047, 1319], 'triangle', 0.11, 0.16); },
    over: () => notes([523, 440, 392, 262], 'triangle', 0.16, 0.14),
    ui: () => tone('sine', 700, 900, 0.05, 0.08),
  };

  return {
    unlock,
    get unlocked() { return unlocked; },
    get muted() { return isMuted; },
    setMuted(m) {
      isMuted = m;
      if (master) master.gain.value = m ? 0 : 0.7;
      if (m) music.pause(); else playMusic();
    },
    music(on) { musicWanted = on; if (on) playMusic(); else music.pause(); },
    duck(v) { music.volume = v ? 0.16 : 0.4; },
    sfx(name, arg) { try { SFX[name] && SFX[name](arg); } catch (_) {} },
    vibrate(ms) { if (!isMuted && navigator.vibrate) try { navigator.vibrate(ms); } catch (_) {} },
    get musicEl() { return music; },
  };
}
