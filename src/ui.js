// DOM screens + HUD. Talks to the scene via game.events and app helpers.
import { t, setLang, getLang, fmtTime, fmtNum } from './i18n.js';
import { LEVELS, THEMES } from './levels.js';
import { DIFFS, VERSION } from './config.js';
import { recordRun, writeSave, loadGhost, writeGhost } from './save.js';
import { sampleAt } from './ghost.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const STAR = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${on ? 'star-on' : 'star-off'}" d="m12 2.6 2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5-4.8-4.5 6.5-.8z"/></svg>`;
const HEART = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${on ? 'heart-on' : 'heart-off'}" d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.7 3.8 4.5 7 4.5c2 0 3.6 1.2 5 3 1.4-1.8 3-3 5-3 3.2 0 5.4 3.2 4.2 6.7-1.7 4.7-9.2 9.3-9.2 9.3z"/></svg>`;
const POWER_ICON = { skate: 'skate', acorn: 'acorn', clover: 'clover', feather: 'feather' };

export function createUI(app) {
  const S = app.save;
  let screen = null, lastScreen = 'sTitle';
  let current = null; // {level, diff, duo}
  let hud = {};
  let toastTimer = null;
  const icons = {};

  // Power icons are cut from the atlas once, as data URLs.
  function powerIcon(kind) {
    if (icons[kind]) return icons[kind];
    const tex = app.scene.textures.get('atlas'), fr = tex.get(kind);
    const c = document.createElement('canvas'); c.width = fr.cutWidth; c.height = fr.cutHeight;
    c.getContext('2d').drawImage(tex.getSourceImage(), fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
    return (icons[kind] = c.toDataURL());
  }

  function applyTexts() {
    for (const el of $$('[data-t]')) el.textContent = t(el.dataset.t);
    $('#creditLine').textContent = t('credits', { v: VERSION });
    $('#bMute').setAttribute('aria-label', app.audio.muted ? t('soundOff') : t('soundOn'));
    $('#bPause').setAttribute('aria-label', t('pause'));
    $('#bFull').setAttribute('aria-label', t('fullscreen'));
    $('#bJump').setAttribute('aria-label', t('jump'));
    $('#joyL').setAttribute('aria-label', t('pad'));
    $('#loading p').textContent = t('loading');
    document.title = t('title');
    refreshSegs();
  }

  function refreshSegs() {
    for (const b of $$('#segDiff button')) b.setAttribute('aria-pressed', String(b.dataset.diff === S.diff));
    $('#diffBlurb').textContent = t(S.diff + 'Blurb');
    const duoOk = !app.touchOnly;
    for (const b of $$('#segMode button')) { b.setAttribute('aria-pressed', String((b.dataset.mode === 'duo') === (S.duo && duoOk))); if (b.dataset.mode === 'duo') b.disabled = !duoOk; }
    $('#modeHint').textContent = duoOk ? (S.duo ? t('duoHint') : t('keysHelp')) : t('duoTouch');
    for (const b of $$('#segLang button')) b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
    for (const b of $$('#segQuality button')) b.setAttribute('aria-pressed', String(b.dataset.q === S.quality));
    for (const b of $$('[data-snd]')) b.setAttribute('aria-pressed', String((b.dataset.snd === 'off') === app.audio.muted));
    $('#bMute').setAttribute('aria-pressed', String(app.audio.muted));
  }

  function show(id) {
    for (const s of $$('.screen')) s.hidden = s.id !== id;
    if (id && id !== 'sPause') lastScreen = screen && screen !== 'sPause' ? screen : lastScreen;
    screen = id;
    const playing = !id;
    $('#hud').hidden = !(playing || id === 'sPause');
    $('#touch').hidden = !(playing && app.touch);
    app.audio.duck(!!id && id !== 'sTitle');
    if (id) { const f = document.querySelector(`#${id} .btn.primary, #${id} button`); if (f && !app.touch) f.focus({ preventScroll: true }); }
    else if (document.activeElement) document.activeElement.blur();
  }

  function renderLevels() {
    $('#levelsDiff').textContent = t(S.diff);
    const list = $('#levelList');
    list.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const n = i + 1, locked = n > S.unlocked, rec = S.levels[n] || { stars: 0, best: {} };
      const th = THEMES[L.theme];
      const li = document.createElement('li');
      const best = rec.best[S.diff];
      li.innerHTML = `<button class="level-card" type="button" ${locked ? 'disabled' : ''} data-level="${n}">
        <span class="level-num" style="background:linear-gradient(${th.skyTop},${th.tree[0]})">${n}</span>
        <span><span class="level-name">${t(L.key)}</span><br><span class="level-meta">${locked ? t('locked') : best ? t('bestTime', { t: fmtTime(best) }) : t('noTime')} · <span class="nowrap">${L.melons.length} <img class="mini-slice" src="assets/img/slice-ui.webp" alt="${t('melons')}" width="18" height="14"></span></span></span>
        <span class="mini-stars" role="img" aria-label="${t('stars', { n: rec.stars })}">${STAR(rec.stars > 0)}${STAR(rec.stars > 1)}${STAR(rec.stars > 2)}</span></button>`;
      list.appendChild(li);
    });
  }

  function persist() { writeSave(S); }

  function start(level) {
    app.audio.unlock();
    app.audio.music(true);
    app.audio.sayTitle();
    const duo = S.duo && !app.touchOnly;
    current = { level, diff: S.diff, duo };
    const ghost = duo ? null : loadGhost(level, S.diff);
    app.scene.startLevel({ level, diff: S.diff, duo, ghost });
    show(null);
    app.controls.reset();
    toast(t(LEVELS[level - 1].key), 1800);
  }

  function nextPlayable() { for (let i = 1; i <= LEVELS.length; i++) if (!S.levels[i] && i <= S.unlocked) return i; return Math.min(S.unlocked, LEVELS.length); }

  function toast(msg, ms = 2200) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function pause(v) {
    if (v && screen) return;
    if (!app.scene.setPaused(v)) return;
    show(v ? 'sPause' : null);
  }

  // ----- wiring -----
  $('#bPlay').addEventListener('click', () => { app.audio.sfx('ui'); start(nextPlayable()); });
  $('#bLevels').addEventListener('click', () => { renderLevels(); show('sLevels'); });
  $('#bSettings').addEventListener('click', () => show('sSettings'));
  for (const b of $$('[data-back]')) b.addEventListener('click', () => show('sTitle'));
  $('#levelList').addEventListener('click', (e) => { const b = e.target.closest('[data-level]'); if (b && !b.disabled) start(+b.dataset.level); });
  $('#segDiff').addEventListener('click', (e) => { const b = e.target.closest('[data-diff]'); if (!b) return; S.diff = b.dataset.diff; persist(); refreshSegs(); });
  $('#segMode').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (!b || b.disabled) return; S.duo = b.dataset.mode === 'duo'; persist(); refreshSegs(); });
  $('#segLang').addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (!b) return; S.lang = b.dataset.lang; setLang(S.lang); persist(); applyTexts(); });
  $('#segQuality').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (!b) return; S.quality = b.dataset.q; persist(); app.applyQuality(); refreshSegs(); });
  for (const seg of ['#segSound', '#segSound2']) $(seg).addEventListener('click', (e) => { const b = e.target.closest('[data-snd]'); if (!b) return; setMuted(b.dataset.snd === 'off'); });
  function setMuted(m) { app.audio.unlock(); app.audio.setMuted(m); S.muted = m; persist(); applyTexts(); }
  $('#bMute').addEventListener('click', () => setMuted(!app.audio.muted));
  $('#bPause').addEventListener('click', () => pause(true));
  // Fullscreen (hidden where the API is missing, e.g. iPhone Safari).
  const root = document.documentElement;
  if (root.requestFullscreen) {
    $('#bFull').hidden = false;
    $('#bFull').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    });
    document.addEventListener('fullscreenchange', () => $('#bFull').setAttribute('aria-pressed', String(!!document.fullscreenElement)));
  }
  $('#bResume').addEventListener('click', () => pause(false));
  $('#bRestart').addEventListener('click', () => start(current.level));
  for (const b of $$('[data-to-levels]')) b.addEventListener('click', () => { app.scene.startLevel({ level: 1, attract: true }); renderLevels(); show('sLevels'); });
  $('#bNext').addEventListener('click', () => start(Math.min(LEVELS.length, current.level + 1)));
  $('#bReplay').addEventListener('click', () => start(current.level));
  $('#bRetry').addEventListener('click', () => start(current.level));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!screen) pause(true); else if (screen === 'sPause') pause(false); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !screen) pause(true); });

  const G = app.game.events;
  G.on('hud', (h) => {
    if (h.attract) return;
    if (h.melons !== hud.melons || h.total !== hud.total) { $('#hMelonTxt').textContent = `${h.melons}/${h.total}`; if (hud.melons != null && h.melons > hud.melons) { const c = $('#hMelons'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } }
    if (h.lives !== hud.lives || h.maxLives !== hud.maxLives) {
      const n = Math.max(h.maxLives, h.lives);
      // Up to 3 heart icons; more lives (Easy, ice cream) collapse to "♥ ×N" so the HUD fits 360 px.
      $('#hLives').innerHTML = n <= 3 ? Array.from({ length: n }, (_, i) => HEART(i < h.lives)).join('') : `${HEART(h.lives > 0)}<span>×${h.lives}</span>`;
      $('#hLives').setAttribute('aria-label', `${t('lives')} ${h.lives}`);
    }
    $('#hTime').textContent = fmtTime(h.time);
    const keys = Object.keys(h.powers).join();
    if (keys !== hud.pkeys) {
      $('#hPowers').innerHTML = Object.keys(h.powers).map((k) => `<div class="power" data-p="${k}" title="${t(k)}"><img src="${powerIcon(POWER_ICON[k])}" alt="${t(k)}"><svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="24" stroke="${app.powerCss[k]}" stroke-dasharray="150.8" stroke-dashoffset="0"/></svg></div>`).join('');
    }
    for (const k in h.powers) { const c = document.querySelector(`.power[data-p="${k}"] circle`); if (c) c.setAttribute('stroke-dashoffset', String(150.8 * (1 - h.powers[k]))); }
    hud = { ...h, pkeys: keys };
  });
  G.on('toast', (key) => toast(t(key)));
  G.on('need', (n) => toast(t('need', { n })));
  G.on('power', (k) => toast(`${t(k)} · ${t(k + 'Hint')}`));
  G.on('complete', (r) => {
    const { save, newBest, prev } = recordRun(S, r.level, current.diff, r.time, r.stars);
    Object.assign(S, save);
    persist();
    if (r.ghost && newBest && !current.duo) writeGhost(r.level, current.diff, r.ghost);
    $('#doneLevel').textContent = `${r.level} · ${t(LEVELS[r.level - 1].key)} · ${t(current.diff)}`;
    $('#doneStars').innerHTML = STAR(r.stars > 0) + STAR(r.stars > 1) + STAR(r.stars > 2);
    $('#doneStars').setAttribute('aria-label', t('stars', { n: r.stars }));
    $('#doneStats').innerHTML = `<dt>${t('time')}</dt><dd>${fmtTime(r.time)}</dd><dt>${t('melons')}</dt><dd>${r.melons}/${r.total}</dd><dt>${t('score', { n: '' }).trim()}</dt><dd>${r.score}</dd>`;
    $('#doneBadge').hidden = !(newBest && prev != null);
    $('#doneBadge').textContent = t('newBest');
    let g = '';
    if (!current.duo) {
      if (r.ghostTime == null) g = t('ghostFirst');
      else { const d = Math.abs(r.ghostTime - r.time).toFixed(1); g = r.time < r.ghostTime ? t('ghostBeat', { d: fmtNum(d) }) : t('ghostLost', { d: fmtNum(d) }); }
    }
    $('#doneGhost').textContent = g;
    $('#bNext').hidden = r.level >= LEVELS.length;
    show('sDone');
  });
  G.on('gameover', () => show('sOver'));

  applyTexts();
  return { show, start, toast, applyTexts, refreshSegs, get screen() { return screen; } };
}
