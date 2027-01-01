/**
 * Focusflow/js/themes.js — Nexora V10.23 Flagship WebGL Shader + Real Media + Hardware HUD Engine
 * • GLSL ES 1.00 safe (zero pow(negative, 2.0) NaN bugs on Adreno/Mali Android GPUs)
 * • Dynamic katana split angle matched to phone viewport aspect ratio
 * • Movie-accurate Iron Man Mark 85 Arc Reactor, 8-leg Spider-Man silk web emblem, F1 5-light gantry
 * • Automatic WebGL context cleanup on finish/skip
 */
(function () {
  'use strict';

  const CATALOG = [
    { id: 'none', name: 'Palette Pure', sub: 'Obsidian glass & champagne prism', bg: '#08090C', dot: '#C8B48E', sec: '#4D9E81', toast: 'NEXORA', focus: 'DEEP FOCUS', rest: 'RECOVERY', focusBtn: 'Start Focus', sleepTag: 'READINESS', emptyTitle: 'Clean slate.' },
    { id: 'f1-pitwall', name: 'Apex Pit Wall', sub: 'Carbon aero, kerb lines & race telemetry', bg: '#08090C', dot: '#D93838', sec: '#D4B44C', toast: 'PIT WALL', focus: 'QUALIFYING LAP', rest: 'PIT STOP', focusBtn: 'Lights Out', sleepTag: 'RACE FIT', emptyTitle: 'Track clear.' },
    { id: 'porsche-gt', name: 'Porsche GT', sub: 'Alcantara cockpit & Weissach chrono', bg: '#090B09', dot: '#93C442', sec: '#C84040', toast: 'WEISSACH', focus: 'TRACK PACE', rest: 'COOL DOWN', focusBtn: 'Launch Control', sleepTag: 'DRIVER READY', emptyTitle: 'Pit lane ready.' },
    { id: 'f22-stealth', name: 'F-22 Stealth', sub: 'Hex radar mesh & avionics HUD', bg: '#070B0A', dot: '#39AD85', sec: '#D4A13B', toast: 'RAPTOR HUD', focus: 'INTERCEPT', rest: 'LOITER', focusBtn: 'Engage Sortie', sleepTag: 'FLIGHT READY', emptyTitle: 'Airspace clear.' },
    { id: 'mission-control', name: 'Mission Control', sub: 'Orbital telemetry & low-earth trajectory', bg: '#060A10', dot: '#5BA9E6', sec: '#CBD5E1', toast: 'ORBITAL', focus: 'BURN PHASE', rest: 'COAST', focusBtn: 'Initiate Burn', sleepTag: 'CREW STATUS', emptyTitle: 'All systems nominal.' },
    { id: 'spider-man', name: 'Spider-Man', sub: 'Mask weave, crimson accents & city dusk', bg: '#09070A', dot: '#C43B3B', sec: '#5B8DB8', toast: 'WEB NET', focus: 'PATROL MODE', rest: 'PERCH', focusBtn: 'Swing In', sleepTag: 'SENSE READY', emptyTitle: 'City quiet.' },
    { id: 'crimson-alloy', name: 'Stark Alloy', sub: 'Machined titanium-gold & arc telemetry', bg: '#0B0808', dot: '#D4A64A', sec: '#5BA9E6', toast: 'MARK OS', focus: 'ARC OUTPUT', rest: 'RECHARGE', focusBtn: 'Power Core', sleepTag: 'DIAGNOSTICS', emptyTitle: 'Workshop clear.' },
    { id: 'crimson-tactical', name: 'Crimson Tactical', sub: 'Ballistic slate & precision reticle', bg: '#090708', dot: '#B83232', sec: '#C7C7CC', toast: 'TACTICAL', focus: 'LOCKED IN', rest: 'STAND DOWN', focusBtn: 'Deploy', sleepTag: 'COMBAT READY', emptyTitle: 'Sector clear.' },
    { id: 'noir-kevlar', name: 'Noir Kevlar', sub: 'Matte weave & shadowed Gotham steel', bg: '#08090B', dot: '#B8C0CA', sec: '#C48231', toast: 'NOIR OPS', focus: 'NIGHT WATCH', rest: 'SAFEHOUSE', focusBtn: 'Go Dark', sleepTag: 'STAMINA', emptyTitle: 'Streets quiet.' },
    { id: 'velvet-coin', name: 'Velvet Coin', sub: 'Continental gold & burgundy medallion', bg: '#0B0809', dot: '#C8B48E', sec: '#8F223B', toast: 'CONTINENTAL', focus: 'CONTRACT', rest: 'SANCTUARY', focusBtn: 'Begin', sleepTag: 'POISE', emptyTitle: 'Ledger clear.' },
    { id: 'liquid-obsidian', name: 'Liquid Obsidian', sub: 'Monolith glass & brushed mercury', bg: '#060709', dot: '#E4E4E7', sec: '#8A94A3', toast: 'OBSIDIAN', focus: 'FLOW STATE', rest: 'STILLNESS', focusBtn: 'Enter Flow', sleepTag: 'CLARITY', emptyTitle: 'Pure focus.' },
    { id: 'swiss-horology', name: 'Swiss Horology', sub: 'Tourbillon brass & sapphire crystal', bg: '#090807', dot: '#D4B48C', sec: '#9898A0', toast: 'CHRONO', focus: 'CALIBRE RUN', rest: 'RESERVE', focusBtn: 'Start Chrono', sleepTag: 'POWER RESERVE', emptyTitle: 'Dial clear.' },
    { id: 'rangefinder-brass', name: 'Rangefinder Brass', sub: 'Vintage optics & crimson shutter dot', bg: '#0A0909', dot: '#DCDCE0', sec: '#C43232', toast: 'OPTICS', focus: 'EXPOSURE', rest: 'DARKROOM', focusBtn: 'Open Shutter', sleepTag: 'SHARPNESS', emptyTitle: 'Frame clear.' },
    { id: 'nixie-lab', name: 'Nixie Lab', sub: 'Warm cathode glow & analog meters', bg: '#0B0806', dot: '#CC7226', sec: '#D4A13B', toast: 'NIXIE LAB', focus: 'WARM SIGNAL', rest: 'IDLE TUBE', focusBtn: 'Ignite Tubes', sleepTag: 'VOLTAGE', emptyTitle: 'Bench clear.' },
    { id: 'titanium-studio', name: 'Titanium Studio', sub: 'Dieter Rams precision & bead-blasted alloy', bg: '#08090B', dot: '#E8E8EC', sec: '#4C84D4', toast: 'STUDIO', focus: 'DEEP WORK', rest: 'PAUSE', focusBtn: 'Start Timer', sleepTag: 'BASELINE', emptyTitle: 'Desk clear.' },
    { id: 'event-horizon', name: 'Event Horizon', sub: 'Accretion gold & deep-space gravity', bg: '#060609', dot: '#D49547', sec: '#8A94A3', toast: 'HORIZON', focus: 'SINGULARITY', rest: 'DRIFT', focusBtn: 'Cross Horizon', sleepTag: 'TIME DILATION', emptyTitle: 'Void calm.' },
    { id: 'damascus-forge', name: 'Damascus Forge', sub: 'Folded carbon steel & ember glow', bg: '#0A0706', dot: '#C85B26', sec: '#9898A0', toast: 'FORGE', focus: 'TEMPERING', rest: 'QUENCH', focusBtn: 'Strike Iron', sleepTag: 'FORGE HEAT', emptyTitle: 'Anvil ready.' },
    { id: 'obsidian-iron', name: 'Obsidian Iron', sub: 'Heavy matte iron & crimson-ice inlay', bg: '#08080A', dot: '#B83232', sec: '#7FAAD4', toast: 'IRON WORKS', focus: 'HEAVY SET', rest: 'RESET', focusBtn: 'Lock In', sleepTag: 'RECOVERY', emptyTitle: 'Ready to lift.' },
    { id: 'amber-dune', name: 'Amber Dune', sub: 'Desert basalt & warm spice horizon', bg: '#0B0805', dot: '#D49428', sec: '#B46A20', toast: 'ARRAKIS', focus: 'STILLSUIT', rest: 'SHADE', focusBtn: 'Walk Dunes', sleepTag: 'HYDRATION', emptyTitle: 'Horizon calm.' },
    { id: 'kyoto-bamboo', name: 'Kyoto Bamboo', sub: 'Sumi ink, rain stone & quiet cedar', bg: '#070A08', dot: '#7CB896', sec: '#C8B48E', toast: 'KYOTO ZEN', focus: 'MEDITATION', rest: 'TEA PAUSE', focusBtn: 'Begin Calm', sleepTag: 'SERENITY', emptyTitle: 'Garden still.' },
    { id: 'abyssal-monarch', name: 'Abyssal Monarch', sub: 'System HUD violet & monarch cyan', bg: '#07060C', dot: '#9368D9', sec: '#3BAAC2', toast: 'SYSTEM', focus: 'QUEST ACTIVE', rest: 'SAFE ZONE', focusBtn: 'Accept Quest', sleepTag: 'MANA REGEN', emptyTitle: 'Daily quest ready.' }
  ];

  const STUDY_BOOK_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 5h6.5a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H2.5zM21.5 5H15a3 3 0 0 0-3 3v12a2.5 2.5 0 0 1 2.5-2.5h7z"/></svg>';

  let svgSeq = 0;
  let audioCtx = null;
  let gestureUnlockBound = false;
  let activeLaunchCancel = null;

  function activeConcept() {
    return document.documentElement.getAttribute('data-concept') || window.FF?.Storage?.getState?.()?.settings?.conceptTheme || 'none';
  }

  function getManifestEntry(id) {
    return window.NX_THEME_ASSETS?.[id] || { briefings: [], wallpapers: [], zen: [], textures: [], videos: [], launchVideos: [] };
  }

  function hexToRgb01(hex) {
    const h = String(hex || '#C8B48E').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    if (!Number.isFinite(n)) return [0.78, 0.71, 0.56];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function hasManifest() {
    return Boolean(window.NX_THEME_ASSETS && Object.keys(window.NX_THEME_ASSETS).length > 0);
  }

  function buildBriefingCandidates(th) {
    const m = getManifestEntry(th.id);
    if (hasManifest() && Object.prototype.hasOwnProperty.call(window.NX_THEME_ASSETS, th.id)) {
      return [...new Set([...(m.briefings || []), ...(m.wallpapers || []), ...(m.zen || [])].filter(Boolean))];
    }
    const id = th.id;
    const snake = id.replace(/-/g, '_');
    const pascal = th.name.replace(/[^a-zA-Z0-9]+/g, '');
    const pascalSnake = th.name.trim().replace(/[^a-zA-Z0-9]+/g, '_');
    return [...new Set([
      ...(m.briefings || []),
      `./assets/themes/${id}/photos/${id}-briefing.png`,
      `./assets/themes/${id}/${id}_Briefing.png`, `./assets/themes/${id}/photos/${id}_Briefing.png`,
      `./assets/themes/${id}/${snake}_Briefing.png`, `./assets/themes/${id}/${pascal}_Briefing.png`,
      `./assets/themes/${id}/${pascalSnake}_Briefing.png`, `./assets/themes/${id}/briefing.png`,
      `./assets/themes/${id}/photos/briefing.png`, `./assets/themes/${id}/photos/briefing.jpg`,
      ...(m.wallpapers || []), ...(m.zen || [])
    ].filter(Boolean))];
  }

  function buildMediaCandidates(th) {
    const m = getManifestEntry(th.id);
    if (hasManifest() && Object.prototype.hasOwnProperty.call(window.NX_THEME_ASSETS, th.id)) {
      return [...new Set([...(m.wallpapers || []), ...(m.zen || []), ...(m.briefings || [])].filter(Boolean))];
    }
    return [...new Set([
      ...(m.wallpapers || []),
      `./assets/themes/${th.id}/photos/${th.id}-wallpaper.png`,
      `./assets/themes/${th.id}/photos/wallpaper.png`,
      `./assets/themes/${th.id}/wallpaper.png`,
      `./assets/themes/${th.id}/photos/wallpaper.jpg`,
      ...(m.zen || []),
      ...buildBriefingCandidates(th)
    ].filter(Boolean))];
  }

  function getCatalog() { return CATALOG; }
  function getTheme(id) {
    const th = CATALOG.find((x) => x.id === (id || activeConcept())) || CATALOG[0];
    const m = getManifestEntry(th.id);
    const bList = buildBriefingCandidates(th);
    const wList = m.wallpapers || [];
    const zList = m.zen || [];
    const tList = m.textures || [];
    const vList = m.videos || [];
    const lvList = m.launchVideos || [];
    return {
      ...th,
      briefing: bList[0] || '',
      wallpaper: wList[0] || zList[0] || bList[0] || '',
      zen: zList[0] || wList[0] || bList[0] || '',
      texture: tList[0] || '',
      video: vList[0] || '',
      videos: vList,
      launchVideos: lvList
    };
  }
  function getMeta(id) { return getTheme(id); }

  function getRankInfo(xp = 0) {
    const val = Math.max(0, Number(xp) || 0);
    const level = Math.floor(val / 250) + 1;
    const inLevel = val % 250;
    const titles = ['Initiate', 'Focused', 'Disciplined', 'Vanguard', 'Architect', 'Apex', 'Monarch'];
    return { xp: val, level, title: titles[Math.min(titles.length - 1, Math.floor((level - 1) / 2))], nextPct: Math.round((inLevel / 250) * 100), xpToNext: 250 - inLevel };
  }

  /* -------------------- Procedural WebAudio Sound Engine -------------------- */
  function getAudioCtx() {
    const s = window.FF?.Storage?.getState?.()?.settings;
    if (s?.soundProfile === 'silent') return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playThemeSfx(kind = 'tap') {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const now = ctx.currentTime;
      const freq = kind === 'check' ? 620 : (kind === 'toggle' ? 420 : 340);
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.055);
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.07);
    } catch (_) {}
  }

  function createNoiseBuffer(ctx, durSec = 1.6) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function synthTone(ctx, t, f0, f1, dur, type = 'sine', vol = 0.06) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.04, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function synthNoise(ctx, t, dur, filterType, f0, f1, q, vol) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, dur + 0.08);
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.Q.setValueAtTime(q, t);
    flt.frequency.setValueAtTime(Math.max(40, f0), t);
    if (f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.06, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(t); src.stop(t + dur + 0.02);
  }

  function playLaunchAudio(themeId, durSec) {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const t0 = ctx.currentTime + 0.02;
      const s = durSec / 3.0;
      const S = (sec) => t0 + sec * s;

      if (themeId === 'f1-pitwall') {
        [0.08, 0.34, 0.60, 0.86, 1.12].forEach((dt, i) => synthTone(ctx, S(dt), 620 + i * 28, 620 + i * 28, 0.11, 'sine', 0.07));
        synthTone(ctx, S(1.42), 110, 480, 0.90 * s, 'sawtooth', 0.048);
        synthTone(ctx, S(1.44), 220, 760, 0.85 * s, 'triangle', 0.036);
        synthNoise(ctx, S(1.52), 0.78 * s, 'bandpass', 2500, 1400, 7.5, 0.095);
        synthNoise(ctx, S(1.75), 1.05 * s, 'lowpass', 1800, 200, 1.2, 0.075);
      } else if (themeId === 'porsche-gt') {
        synthTone(ctx, S(0.08), 85, 420, 1.15 * s, 'sawtooth', 0.052);
        synthTone(ctx, S(1.24), 420, 185, 0.12, 'sawtooth', 0.05);
        synthTone(ctx, S(1.38), 230, 560, 0.88 * s, 'sawtooth', 0.055);
        synthNoise(ctx, S(1.48), 0.90 * s, 'bandpass', 2200, 1150, 6.2, 0.075);
      } else if (themeId === 'mission-control') {
        [0.08, 0.45, 0.82].forEach((dt) => synthTone(ctx, S(dt), 980, 980, 0.08, 'sine', 0.052));
        synthNoise(ctx, S(1.05), 1.85 * s, 'lowpass', 420, 125, 0.9, 0.13);
        synthTone(ctx, S(1.08), 82, 42, 1.75 * s, 'triangle', 0.075);
      } else if (themeId === 'spider-man') {
        synthNoise(ctx, S(0.22), 0.16, 'bandpass', 2800, 880, 3.8, 0.10);
        synthNoise(ctx, S(0.58), 0.16, 'bandpass', 3000, 980, 3.8, 0.10);
        synthNoise(ctx, S(0.92), 1.45 * s, 'bandpass', 1150, 280, 1.5, 0.085);
      } else if (themeId === 'crimson-alloy') {
        synthTone(ctx, S(0.10), 170, 80, 0.10, 'square', 0.04);
        synthTone(ctx, S(0.28), 180, 920, 1.38 * s, 'sine', 0.058);
        synthTone(ctx, S(0.28), 360, 1380, 1.38 * s, 'triangle', 0.032);
        synthTone(ctx, S(1.66), 920, 460, 0.65 * s, 'sine', 0.05);
      } else if (themeId === 'crimson-tactical') {
        synthNoise(ctx, S(0.28), 0.22, 'highpass', 3600, 5600, 4.5, 0.085);
        synthTone(ctx, S(0.30), 1480, 2350, 0.16, 'triangle', 0.045);
        synthTone(ctx, S(0.68), 130, 38, 0.60, 'sine', 0.10);
        synthNoise(ctx, S(0.85), 1.25 * s, 'lowpass', 880, 210, 1.2, 0.065);
      } else if (themeId === 'f22-stealth') {
        synthTone(ctx, S(0.10), 1320, 1320, 0.09, 'square', 0.024);
        synthTone(ctx, S(0.36), 1760, 1760, 0.16, 'square', 0.03);
        synthNoise(ctx, S(0.92), 1.50 * s, 'bandpass', 3400, 220, 2.2, 0.105);
        synthTone(ctx, S(1.06), 140, 48, 0.95 * s, 'sine', 0.08);
      } else if (themeId === 'velvet-coin') {
        synthTone(ctx, S(0.22), 2180, 2165, 1.05 * s, 'sine', 0.052);
        synthTone(ctx, S(0.22), 3260, 3240, 0.85 * s, 'sine', 0.032);
        synthTone(ctx, S(1.30), 125, 44, 0.36, 'sine', 0.09);
      } else if (themeId === 'swiss-horology') {
        for (let i = 0; i < 8; i++) synthTone(ctx, S(0.10 + i * 0.14), 1650 + i * 50, 1200, 0.038, 'square', 0.024);
        synthTone(ctx, S(1.35), 523.25, 523.25, 0.95 * s, 'sine', 0.052);
        synthTone(ctx, S(1.55), 659.25, 659.25, 0.85 * s, 'sine', 0.045);
      } else if (themeId === 'rangefinder-brass') {
        synthTone(ctx, S(0.55), 900, 240, 0.045, 'square', 0.05);
        synthNoise(ctx, S(0.58), 0.06, 'highpass', 2900, 1800, 2.2, 0.08);
        synthTone(ctx, S(0.70), 1150, 310, 0.045, 'square', 0.042);
      } else if (themeId === 'damascus-forge') {
        synthTone(ctx, S(0.52), 1180, 1140, 0.95 * s, 'triangle', 0.062);
        synthNoise(ctx, S(1.05), 1.35 * s, 'highpass', 3200, 1300, 1.4, 0.075);
      } else if (themeId === 'obsidian-iron') {
        synthNoise(ctx, S(0.32), 0.70, 'highpass', 2200, 880, 1.5, 0.065);
        synthTone(ctx, S(1.10), 108, 38, 0.58, 'sine', 0.10);
      } else if (themeId === 'kyoto-bamboo') {
        synthNoise(ctx, S(0.15), 0.70, 'bandpass', 950, 460, 2, 0.05);
        synthTone(ctx, S(0.95), 740, 620, 0.09, 'triangle', 0.06);
        synthTone(ctx, S(1.25), 432, 432, 1.35 * s, 'sine', 0.055);
      } else if (themeId === 'abyssal-monarch') {
        synthTone(ctx, S(0.16), 784, 1174.6, 0.32, 'sine', 0.055);
        synthTone(ctx, S(0.82), 92, 40, 1.40 * s, 'sawtooth', 0.045);
        synthNoise(ctx, S(0.88), 1.35 * s, 'lowpass', 720, 180, 1.6, 0.085);
      } else if (themeId === 'event-horizon') {
        synthTone(ctx, S(0.08), 55, 48, 2.2 * s, 'sawtooth', 0.045);
        synthTone(ctx, S(0.18), 110, 96, 2.0 * s, 'triangle', 0.04);
      } else if (themeId === 'amber-dune') {
        synthNoise(ctx, S(0.08), 2.1 * s, 'bandpass', 620, 260, 1.4, 0.09);
        synthTone(ctx, S(0.32), 96, 90, 1.7 * s, 'sawtooth', 0.028);
      } else if (themeId === 'nixie-lab') {
        synthTone(ctx, S(0.14), 160, 95, 0.07, 'square', 0.045);
        synthTone(ctx, S(0.25), 120, 120, 1.45 * s, 'sine', 0.03);
        synthTone(ctx, S(1.15), 523.25, 659.25, 0.75 * s, 'sine', 0.045);
      } else {
        synthTone(ctx, S(0.18), 440, 660, 0.95 * s, 'sine', 0.042);
        synthTone(ctx, S(0.42), 660, 880, 0.95 * s, 'sine', 0.032);
      }
    } catch (_) {}
  }

  /* -------------------- Asset & Ambient Video Engine -------------------- */
  function nextAssetFallback(imgEl) {
    if (!imgEl) return;
    const list = String(imgEl.dataset.fallbacks || '').split('|').filter(Boolean);
    if (!list.length) { imgEl.style.display = 'none'; return; }
    imgEl.src = list.shift();
    imgEl.dataset.fallbacks = list.join('|');
  }

  function loadWallpaperWithFallback(wpEl, th) {
    if (!wpEl) return;
    const candidates = buildMediaCandidates(th);
    let idx = 0;
    const tryNext = () => {
      if (idx >= candidates.length) { wpEl.style.backgroundImage = ''; wpEl.classList.remove('active'); return; }
      const url = candidates[idx++];
      const probe = new Image();
      probe.onload = () => { if (activeConcept() === th.id) { wpEl.style.backgroundImage = `url("${url}")`; wpEl.classList.add('active'); } };
      probe.onerror = tryNext;
      probe.src = url;
    };
    tryNext();
  }

  function bindVideoGestureUnlock() {
    if (gestureUnlockBound) return;
    gestureUnlockBound = true;
    const retry = () => {
      const vid = document.getElementById('ambient-theme-video');
      if (!vid || !vid.getAttribute('src')) return;
      vid.muted = true;
      vid.play?.().then(() => vid.classList.add('video-ready')).catch(() => {});
    };
    window.addEventListener('pointerdown', retry, { passive: true });
    window.addEventListener('touchstart', retry, { passive: true });
  }

  function mountEffects(id) {
    const th = getTheme(id);
    const wp = document.getElementById('ambient-theme-wallpaper');
    const vid = document.getElementById('ambient-theme-video');
    const gProps = document.getElementById('ambient-global-props');
    const motion = document.documentElement.getAttribute('data-motion') || 'cinema';
    const m = getManifestEntry(th.id);

    loadWallpaperWithFallback(wp, th);

    if (vid) {
      bindVideoGestureUnlock();
      if (motion !== 'zero') {
        const videoCandidates = (hasManifest() && Object.prototype.hasOwnProperty.call(window.NX_THEME_ASSETS, th.id))
          ? [...new Set((m.videos || []).filter(Boolean))]
          : [...new Set([
              ...(m.videos || []),
              `./assets/themes/${th.id}/video/loop.mp4`, `./assets/themes/${th.id}/loop.mp4`,
              `./assets/themes/${th.id}/video.mp4`, `./assets/themes/${th.id}/bg.mp4`,
              `./assets/themes/${th.id}/video/bg.mp4`, `./assets/themes/${th.id}/video/loop.webm`,
              `./assets/themes/${th.id}/loop.webm`
            ])];
        if (!videoCandidates.length) {
          vid.classList.remove('video-ready'); vid.removeAttribute('src'); vid.dataset.src = ''; vid.dataset.themeId = th.id;
        } else if (vid.dataset.themeId !== th.id || !vid.getAttribute('src')) {
          vid.dataset.themeId = th.id;
          let vIdx = 0;
          vid.classList.remove('video-ready');
          vid.muted = true; vid.defaultMuted = true; vid.loop = true; vid.playsInline = true; vid.autoplay = true;
          vid.preload = 'auto'; vid.disableRemotePlayback = true;
          vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', '');
          vid.setAttribute('autoplay', ''); vid.setAttribute('loop', ''); vid.setAttribute('disableremoteplayback', '');
          const markReady = () => { if (vid.dataset.themeId === th.id) vid.classList.add('video-ready'); };
          const tryNextVideo = () => {
            if (vid.dataset.themeId !== th.id) return;
            if (vIdx >= videoCandidates.length) { vid.classList.remove('video-ready'); vid.removeAttribute('src'); vid.dataset.src = ''; return; }
            vid.dataset.src = videoCandidates[vIdx++];
            vid.src = vid.dataset.src;
            vid.load();
            const pr = vid.play?.();
            if (pr && typeof pr.then === 'function') pr.then(markReady).catch(() => {});
          };
          vid.onloadeddata = markReady; vid.oncanplay = markReady; vid.onplaying = markReady; vid.onerror = tryNextVideo;
          tryNextVideo();
        } else {
          vid.muted = true;
          const pr = vid.play?.();
          if (pr && typeof pr.then === 'function') pr.then(() => vid.classList.add('video-ready')).catch(() => {});
        }
      } else {
        vid.classList.remove('video-ready'); vid.removeAttribute('src'); vid.dataset.src = ''; vid.dataset.themeId = '';
      }
    }

    if (gProps) {
      if (th.id === 'spider-man') {
        const webSvg = '<svg viewBox="0 0 120 120" fill="none" stroke="rgba(220,225,235,0.34)" stroke-width="1"><path d="M0 0L120 0M0 0L110 42M0 0L85 85M0 0L42 110M0 0L0 120"/><path d="M28 0A28 28 0 0 1 0 28M56 0A56 56 0 0 1 0 56M86 0A86 86 0 0 1 0 86"/></svg>';
        gProps.innerHTML = `<div class="nx-global-web tr">${webSvg}</div><div class="nx-global-web bl">${webSvg}</div>`;
      } else {
        gProps.innerHTML = '';
      }
    }
  }

  function applyTheme(id = 'none') {
    document.documentElement.setAttribute('data-concept', id);
    try { localStorage.setItem('nexora_concept', id); } catch (_) {}
    const vid = document.getElementById('ambient-theme-video');
    if (vid) { vid.dataset.themeId = ''; vid.dataset.src = ''; }
    window.FF?.Motion?.syncThemePhysics?.(id);
    window.FF?.Engines?.applyOklchEngine?.();
    if (window.FF?.Engines?.isEnabled?.('focusSoundscapes')) window.FF.Engines.startSoundscape(id);
    mountEffects(id);
    window.FF?.App?.applyAllAppearance?.();
  }

  function triggerTransitionFx() {
    if ((document.documentElement.getAttribute('data-motion') || 'cinema') === 'zero') return;
    const fx = document.getElementById('nx-fx-transition');
    if (!fx) return;
    fx.classList.remove('hidden', 'play');
    void fx.offsetWidth;
    fx.classList.add('play');
    setTimeout(() => fx.classList.add('hidden'), 340);
  }

  /* -------------------- Master Flagship Launch Orchestrator (Delegated to NexoraCinema) -------------------- */
  function playLaunchSequence(onDone) {
    const th = getTheme();
    if (window.NexoraCinema?.playLaunch) {
      window.NexoraCinema.playLaunch({
        theme: th,
        mediaCandidates: buildMediaCandidates(th),
        onAudio: playLaunchAudio,
        onDone,
        renderCrest
      });
      return;
    }
    onDone?.();
  }

  /* -------------------- 20 Worlds Card Background (*_Briefing.png + Widget Backdrop) -------------------- */
  function renderWorldWidgetBg(id = 'none') {
    const th = getTheme(id);
    const candidates = buildBriefingCandidates(th);
    return `
      <svg class="nx-theme-widget-svg" viewBox="0 0 320 96" preserveAspectRatio="none" aria-hidden="true">
        <defs><radialGradient id="wbg_glow_${th.id}" cx="85%" cy="35%" r="62%"><stop offset="0%" stop-color="${th.dot}" stop-opacity="0.22"/><stop offset="55%" stop-color="${th.sec}" stop-opacity="0.10"/><stop offset="100%" stop-color="${th.bg}" stop-opacity="0"/></radialGradient></defs>
        <rect width="320" height="96" fill="url(#wbg_glow_${th.id})"/>
      </svg>
      ${candidates[0] ? `<img class="nx-theme-showcase-photo" src="${candidates[0]}" data-fallbacks="${candidates.slice(1).join('|')}" alt="" loading="lazy" onerror="window.NexoraThemes?.nextAssetFallback?.(this)">` : ''}
      <div class="nx-theme-showcase-scrim"></div>`;
  }

  /* -------------------- 21 Freestanding Realistic Theme Emblems -------------------- */
  function renderCrest(id = 'none', size = 48) {
    window.FF?.Icons?.ensureSharedDefs?.();
    const th = getTheme(id);
    const art = {
      'none': `<polygon points="24,3 45,24 24,45 3,24" fill="#0F131A" stroke="url(#nxg-gold)" stroke-width="2.2"/><polygon points="24,10 36,24 24,38 12,24" fill="url(#nxg-emerald)" stroke="#D1FAE5" stroke-width="0.9"/><polygon points="24,10 36,24 24,24" fill="#FFF" fill-opacity="0.42"/><polygon points="24,24 36,24 24,38" fill="#062C20" fill-opacity="0.68"/>`,
      'f1-pitwall': `<circle cx="24" cy="24" r="20.5" fill="url(#nxg-steel)"/><circle cx="24" cy="24" r="18.2" fill="url(#nxg-carbon)"/><path d="M16 10.5h2.2v1.8H16zM19.5 9.6h2.2v1.8h-2.2zM23 9.2h2.2v1.8H23zM26.5 9.6h2.2v1.8h-2.2zM30 10.5h2.2v1.8H30z" fill="#EF4444"/><path d="M24 9a15 15 0 0 1 13.8 20.5" fill="none" stroke="#F97316" stroke-width="2.6"/><path d="M37.5 18.5a15 15 0 0 1 .4 11" fill="none" stroke="#EF4444" stroke-width="3.2"/><path d="M24 24l11.2-9.5" stroke="#F8FAFC" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="24" r="4" fill="url(#nxg-steel)"/>`,
      'porsche-gt': `<rect x="20.8" y="2.2" width="6.4" height="3.6" rx="1.4" fill="url(#nxg-steel)"/><circle cx="24" cy="25.5" r="19" fill="url(#nxg-steel)"/><circle cx="24" cy="25.5" r="16.8" fill="#12151B" stroke="#84CC16" stroke-width="2"/><circle cx="24" cy="25.5" r="13.8" fill="#181B22" stroke="rgba(255,255,255,0.48)" stroke-width="1.3" stroke-dasharray="1 4.2"/><path d="M24 25.5V12.2" stroke="#EF4444" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="25.5" r="2.8" fill="url(#nxg-crimson)"/>`,
      'f22-stealth': `<circle cx="24" cy="24" r="20" fill="none" stroke="#34D399" stroke-opacity="0.22" stroke-dasharray="3 3"/><polygon points="24,3.5 28,12.8 43,29 43,33.5 31.2,30.2 35,40.5 27.8,38.5 24,44.5 20.2,38.5 13,40.5 16.8,30.2 5,33.5 5,29 20,12.8" fill="url(#nxg-darkmetal)" stroke="url(#nxg-steel)" stroke-width="1.2"/><ellipse cx="24" cy="15.5" rx="2.1" ry="5.2" fill="url(#nxg-emerald)"/>`,
      'mission-control': `<circle cx="24" cy="24" r="14.5" fill="url(#nxg-orb-earth)"/><ellipse cx="24" cy="24" rx="22" ry="7.2" transform="rotate(-26 24 24)" fill="none" stroke="url(#nxg-cyan)" stroke-width="2.2"/><circle cx="36" cy="25.2" r="3" fill="url(#nxg-gold)"/>`,
      'spider-man': `<circle cx="24" cy="24" r="20.5" fill="url(#nxg-silk-bg)"/><g stroke="#CBD5E1" fill="none"><path d="M24 3v42M3 24h42M8.5 8.5l31 31M39.5 8.5l-31 31M14 4.8l20 38.4M34 4.8l-20 38.4M4.8 14l38.4 20M4.8 34l38.4-20" stroke-opacity="0.62" stroke-width="0.95"/><path d="M24 14.5Q28 16.5 30.8 17.2Q32.5 20.5 33.5 24Q32.5 27.5 30.8 30.8Q28 31.5 24 33.5Q20 31.5 17.2 30.8Q15.5 27.5 14.5 24Q15.5 20.5 17.2 17.2Q20 16.5 24 14.5Z" stroke="#FFF" stroke-opacity="0.82"/><path d="M24 7.5Q31 11 35.6 12.4Q39 17.5 40.5 24Q39 30.5 35.6 35.6Q31 37 24 40.5Q17 37 12.4 35.6Q9 30.5 7.5 24Q9 17.5 12.4 12.4Q17 11 24 7.5Z" stroke="#E2E8F0" stroke-opacity="0.58"/></g><ellipse cx="24" cy="25.2" rx="3.4" ry="4.6" fill="url(#nxg-crimson)"/><circle cx="24" cy="19.6" r="2.2" fill="url(#nxg-crimson)"/><path d="M21 21l-4-4.5-1.5 2M27 21l4-4.5 1.5 2M20.5 23.5l-5.5-1.5-2 2.5M27.5 23.5l5.5-1.5 2 2.5M20.8 26.5l-5 3-1 3.5M27.2 26.5l5 3 1 3.5M22 29l-3 5.5M26 29l3 5.5" stroke="#090A0D" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M21 21l-4-4.5-1.5 2M27 21l4-4.5 1.5 2M20.5 23.5l-5.5-1.5-2 2.5M27.5 23.5l5.5-1.5 2 2.5M20.8 26.5l-5 3-1 3.5M27.2 26.5l5 3 1 3.5M22 29l-3 5.5M26 29l3 5.5" stroke="#F8FAFC" stroke-width="1" stroke-linecap="round" fill="none"/>`,
      'crimson-alloy': `<circle cx="24" cy="24" r="20.5" fill="#0B1320" stroke="url(#nxg-gold)" stroke-width="4"/><circle cx="24" cy="24" r="14.8" fill="none" stroke="#38BDF8" stroke-width="3.6" stroke-dasharray="2.8 4.8"/><polygon points="24,36.8 35.6,16.6 12.4,16.6" fill="url(#nxg-cyan)" fill-opacity="0.58" stroke="#F0F9FF" stroke-width="1.6"/><polygon points="24,31 30,20 18,20" fill="#F0F9FF"/>`,
      'crimson-tactical': `<circle cx="24" cy="24" r="20.2" fill="url(#nxg-darkmetal)" stroke="url(#nxg-steel)" stroke-width="2.4"/><circle cx="24" cy="24" r="15.4" fill="url(#nxg-ruby-glass)"/><path d="M24 7v11M24 30v11M7 24h11M30 24h11" stroke="#E2E8F0" stroke-width="1.4"/><circle cx="24" cy="24" r="2.6" fill="#EF4444"/>`,
      'noir-kevlar': `<path d="M24 4.5L41.5 11.8v12.4c0 9.8-7 16.4-17.5 19.8C13.5 40.6 6.5 34 6.5 24.2V11.8z" fill="url(#nxg-carbon)" stroke="url(#nxg-steel)" stroke-width="2"/><path d="M12.5 21.5l6.5 3.6 5-3 5 3 6.5-3.6M24 10v28" fill="none" stroke="url(#nxg-amber)" stroke-width="1.8"/>`,
      'velvet-coin': `<circle cx="24" cy="24" r="20.5" fill="url(#nxg-gold)"/><circle cx="24" cy="24" r="15.2" fill="#4C0D1B" stroke="url(#nxg-gold)" stroke-width="1.8"/><polygon points="24,10.5 34.5,24 24,37.5 13.5,24" fill="url(#nxg-gold)"/>`,
      'liquid-obsidian': `<path d="M24 4.5c9.2 12.6 14.6 19.4 14.6 25.8a14.6 14.6 0 1 1-29.2 0c0-6.4 5.4-13.2 14.6-25.8z" fill="url(#nxg-drop)" stroke="#E2E8F0" stroke-width="1.2"/><ellipse cx="18" cy="23.5" rx="2.7" ry="5.6" transform="rotate(-16 18 23.5)" fill="#FFF" fill-opacity="0.72"/>`,
      'swiss-horology': `<circle cx="24" cy="24" r="19.5" fill="url(#nxg-gold)"/><circle cx="24" cy="24" r="16.5" fill="#0E0D0C"/><circle cx="29.5" cy="18.5" r="5.8" fill="none" stroke="url(#nxg-brass)" stroke-width="2.2" stroke-dasharray="2.2 1.3"/><path d="M24 24l10-8.8M24 24l-7.2-4.2" stroke="#F8FAFC" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="24" r="2.4" fill="url(#nxg-gold)"/>`,
      'rangefinder-brass': `<circle cx="24" cy="24" r="20" fill="url(#nxg-brass)"/><circle cx="24" cy="24" r="17.6" fill="#101216"/><circle cx="24" cy="24" r="13.4" fill="url(#nxg-lens)" stroke="url(#nxg-steel)" stroke-width="1.6"/><circle cx="24" cy="24" r="5.8" fill="#030508"/><circle cx="39.5" cy="9.5" r="2.8" fill="url(#nxg-crimson)"/>`,
      'nixie-lab': `<rect x="13" y="4.5" width="22" height="33" rx="11" fill="#140E0B" stroke="url(#nxg-steel)" stroke-width="1.6"/><rect x="13" y="4.5" width="22" height="33" rx="11" fill="url(#nxg-nixie-glow)"/><rect x="11" y="35.5" width="26" height="7.5" rx="2.6" fill="url(#nxg-brass)"/><path d="M18.5 14h11M18.5 19h11M18.5 24h11M18.5 29h11" stroke="#FB923C" stroke-width="2.6" stroke-linecap="round"/>`,
      'titanium-studio': `<rect x="5" y="5" width="38" height="38" rx="9" fill="url(#nxg-steel)"/><circle cx="24" cy="27.5" r="9" fill="url(#nxg-darkmetal)" stroke="#CBD5E1" stroke-width="1.3"/><circle cx="15.5" cy="13.5" r="2.6" fill="#2563EB"/><circle cx="24" cy="13.5" r="2.6" fill="#F8FAFC"/><circle cx="32.5" cy="13.5" r="2.6" fill="#EA580C"/>`,
      'event-horizon': `<ellipse cx="24" cy="24" rx="21.5" ry="7.4" transform="rotate(-18 24 24)" fill="none" stroke="url(#nxg-amber)" stroke-width="4.4"/><circle cx="24" cy="24" r="10.4" fill="#020305" stroke="#FDE68A" stroke-width="1.6"/>`,
      'damascus-forge': `<path d="M4.5 34.5c6.8-9.2 14.4-17.8 23.2-18.8 5.2-.5 8.2 2.2 9.2 5.6-5.4-1.2-10.8 2.8-16.2 10-4.2 5.8-8.8 9.2-16.2 9.8z" fill="url(#nxg-damascus)" stroke="#E2E8F0"/><path d="M9.5 35.6c6.8-1.9 12.4-6.6 17-11 4-3.8 8.6-5.2 14.8-3.4" fill="none" stroke="#F97316" stroke-width="2.2"/>`,
      'obsidian-iron': `<polygon points="24,4.5 41.2,14.4 41.2,33.6 24,43.5 6.8,33.6 6.8,14.4" fill="url(#nxg-darkmetal)" stroke="url(#nxg-steel)" stroke-width="2"/><path d="M14.5 18.6v10.8M15 30.2l7.5 4.2" stroke="url(#nxg-cyan)" stroke-width="2.4"/><path d="M33.5 18.6v10.8M33 17.8l-7.5-4.2" stroke="url(#nxg-crimson)" stroke-width="2.4"/>`,
      'amber-dune': `<circle cx="24" cy="24" r="20" fill="#1C1006" stroke="url(#nxg-gold)" stroke-width="1.4"/><circle cx="24" cy="15.5" r="7.4" fill="url(#nxg-gold)"/><path d="M4.5 29c7.5-5.6 14-7.4 20.5-3.4 6 3.6 11.8 1.6 18.5-2.6A20 20 0 0 1 4.5 29z" fill="url(#nxg-amber)"/>`,
      'kyoto-bamboo': `<circle cx="24" cy="24" r="18.2" fill="#0B130E" stroke="url(#nxg-emerald)" stroke-width="3.6"/><path d="M19.8 8l2 32M28.2 8l-2 32" stroke="url(#nxg-emerald)" stroke-width="3.6"/><path d="M18.2 18.5h4.5M24.8 29h4.5" stroke="url(#nxg-gold)" stroke-width="1.7"/>`,
      'abyssal-monarch': `<polygon points="24,4 39.5,24 24,44 8.5,24" fill="#131022" stroke="url(#nxg-violet)" stroke-width="2.2"/><polygon points="24,11.5 33,24 24,36.5 15,24" fill="url(#nxg-cyan)" stroke="#E0F2FE" stroke-width="1.3"/><circle cx="24" cy="24" r="2.4" fill="#F0F9FF"/>`
    };
    return `<svg class="nx-hw-svg" viewBox="0 0 48 48" width="${size}" height="${size}" style="width:${size}px;height:${size}px;display:block;flex-shrink:0;" aria-hidden="true">${art[th.id] || art.none}</svg>`;
  }

  function renderSymbol(kind = 'fitness', id, size = 18) {
    return (kind === 'fitness' && window.FF?.Icons?.fitness) ? window.FF.Icons.fitness : renderCrest(id, size);
  }

  function renderGauge(pct = 0, opts = {}) {
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    const size = Number(opts.size || 106);
    const th = getTheme(opts.themeId);
    const r = 42, circ = 2 * Math.PI * r, dash = circ - (p / 100) * circ;
    const centerText = opts.centerText !== undefined ? String(opts.centerText) : `${Math.round(p)}%`;
    const subText = opts.subText ? String(opts.subText) : '';
    const u = `nxg_gauge_${++svgSeq}`;
    return `<svg class="nx-gauge-svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${th.dot}"/><stop offset="100%" stop-color="${th.sec}"/></linearGradient></defs><circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="7"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="url(#${u})" stroke-width="7" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dash.toFixed(1)}" transform="rotate(-90 50 50)"/><text x="50" y="${subText ? 48 : 54}" text-anchor="middle" fill="var(--ink)" font-family="var(--font-mono)" font-size="${centerText.length > 4 ? 14 : 18}" font-weight="800">${centerText}</text>${subText ? `<text x="50" y="63" text-anchor="middle" fill="var(--taupe)" font-family="var(--font-mono)" font-size="8.5" font-weight="700">${subText}</text>` : ''}</svg>`;
  }

  function renderBar(pct = 0, id) {
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    const c = id || activeConcept();
    if (c === 'f1-pitwall' || c === 'porsche-gt') return `<div class="nx-bar-f1">${Array.from({ length: 12 }, (_, i) => `<span class="nx-f1-cell ${((i + 1) / 12) * 100 <= p + 2 ? `lit ${i >= 9 ? 'red' : i >= 6 ? 'amb' : ''}` : ''}"></span>`).join('')}</div>`;
    if (c === 'crimson-alloy') return `<div class="nx-bar-stark">${Array.from({ length: 10 }, (_, i) => `<span class="${((i + 1) / 10) * 100 <= p + 2 ? 'lit' : ''}"></span>`).join('')}</div>`;
    if (c === 'abyssal-monarch') return `<div class="nx-bar-system"><div class="nx-bar-system-fill" style="width:${p}%;"></div></div>`;
    if (c === 'spider-man') return `<div class="nx-bar-web"><div class="nx-bar-web-fill" style="width:${p}%;"></div><span class="nx-bar-web-node" style="left:${p}%;"></span></div>`;
    if (c === 'swiss-horology') return `<div class="nx-bar-horo"><div class="nx-bar-horo-fill" style="width:${p}%;"></div><div class="nx-bar-horo-ticks"><span>0</span><span>50</span><span>100</span></div></div>`;
    if (c === 'mission-control' || c === 'f22-stealth') return `<div class="nx-bar-space"><div class="nx-bar-space-fill" style="width:${p}%;"></div><span class="nx-bar-caret" style="left:${p}%;"></span></div>`;
    if (c === 'amber-dune') return `<div class="nx-bar-dune"><div class="nx-bar-dune-fill" style="width:${p}%;"></div><span class="nx-bar-sun" style="left:${p}%;"></span></div>`;
    if (c === 'nixie-lab' || c === 'damascus-forge') return `<div class="nx-bar-tube"><div class="nx-bar-tube-fill" style="width:${p}%;"></div></div>`;
    if (c === 'crimson-tactical') return `<div class="nx-mag-frame">${Array.from({ length: 10 }, (_, i) => `<span class="nx-mag-round ${((i + 1) / 10) * 100 <= p + 2 ? (i === 9 ? 'loaded tracer' : 'loaded') : ''}"></span>`).join('')}</div>`;
    return `<div class="progress-track"><div class="progress-fill" style="width:${p}%;"></div></div>`;
  }

  function renderCardProps(id) {
    const c = id || activeConcept();
    if (c === 'f22-stealth' || c === 'mission-control' || c === 'abyssal-monarch') return '<div class="nx-prop-layer"><div class="nx-prop-brackets"></div></div>';
    if (c === 'velvet-coin') return '<div class="nx-prop-layer"><div class="nx-prop-wax"></div></div>';
    if (c === 'crimson-tactical') return '<div class="nx-prop-layer"><div class="nx-prop-slash"></div></div>';
    return '';
  }

  function renderBlueprint() { return ''; }

  window.NexoraThemes = {
    STUDY_BOOK_SVG, getCatalog, getTheme, getMeta, getRankInfo,
    applyTheme, mountEffects, triggerTransitionFx, playThemeSfx, playLaunchSequence,
    renderCrest, renderSymbol, renderGauge, renderBar, renderCardProps, renderBlueprint,
    renderWorldWidgetBg, nextAssetFallback
  };
})();
