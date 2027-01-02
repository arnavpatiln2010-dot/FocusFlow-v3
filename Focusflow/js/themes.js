/**
 * Focusflow/js/themes.js — Nexora Original Theme Runtime
 * • Pure, clean Nexora Original aesthetic with adaptive Dark & Light palette support
 * • Zero third-party theme photos, videos, or pre-study launch delays
 */
(function () {
  'use strict';

  const ORIGINAL_THEME = {
    id: 'none',
    name: 'Nexora Original',
    sub: 'Pure obsidian & porcelain glass',
    bg: '#08090C',
    dot: '#C8B48E',
    sec: '#4D9E81',
    toast: 'NEXORA',
    focus: 'DEEP FOCUS',
    rest: 'RECOVERY',
    focusBtn: 'Start Focus',
    sleepTag: 'READINESS',
    emptyTitle: 'Clean slate.'
  };

  const CATALOG = [ORIGINAL_THEME];
  const STUDY_BOOK_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 5h6.5a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H2.5zM21.5 5H15a3 3 0 0 0-3 3v12a2.5 2.5 0 0 1 2.5-2.5h7z"/></svg>';

  let svgSeq = 0;
  let audioCtx = null;

  function getCatalog() { return CATALOG; }
  function getTheme() { return { ...ORIGINAL_THEME, wallpaper: '', briefing: '', zen: '', texture: '', video: '', launchVideo: '' }; }
  function getMeta() { return ORIGINAL_THEME; }
  function getRankInfo(xp = 0) {
    const n = Math.max(0, Number(xp) || 0);
    const level = Math.floor(n / 250) + 1;
    const titles = ['Initiate', 'Focused', 'Disciplined', 'Architect', 'Commander', 'Vanguard', 'Master'];
    return { level, title: titles[Math.min(titles.length - 1, level - 1)] };
  }

  function getAudioCtx() {
    if (window.FF?.Storage?.getState?.()?.settings?.soundProfile === 'silent') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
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

  function mountEffects() {
    const wp = document.getElementById('ambient-theme-wallpaper');
    const vid = document.getElementById('ambient-theme-video');
    const gProps = document.getElementById('ambient-global-props');
    if (wp) { wp.style.backgroundImage = ''; wp.classList.remove('active'); }
    if (vid) {
      vid.classList.remove('video-ready');
      try { vid.pause(); } catch (_) {}
      vid.removeAttribute('src');
      vid.dataset.src = '';
      vid.dataset.themeId = '';
    }
    if (gProps) gProps.innerHTML = '';
  }

  function applyTheme() {
    const root = document.documentElement;
    root.setAttribute('data-concept', 'none');
    try { localStorage.setItem('nexora_concept', 'none'); } catch (_) {}
    root.style.removeProperty('--accent-primary');
    root.style.removeProperty('--accent-secondary');
    root.style.removeProperty('--primary-rgb');
    root.style.removeProperty('--secondary-rgb');

    const isLight = document.body.classList.contains('theme-light');
    const metaTheme = document.getElementById('nx-meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', isLight ? '#F4F5F8' : '#08090C');

    window.FF?.Motion?.syncThemePhysics?.('none');
    window.FF?.Engines?.applyOklchPalette?.();
    mountEffects();
    window.FF?.Navigation?.syncMobileShortcuts?.();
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

  // No pre-study theme launch animations: start focus immediately
  function playLaunchSequence(onDone) {
    onDone?.();
  }

  function renderWorldWidgetBg() { return ''; }

  function renderCrest(id = 'none', size = 24) {
    return `<svg class="nx-hw-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 21 12 12 22 3 12 12 2"/><circle cx="12" cy="12" r="3"/></svg>`;
  }

  function renderSymbol(kind = 'fitness', id, size = 18) {
    return (kind === 'fitness' && window.FF?.Icons?.fitness) ? window.FF.Icons.fitness : renderCrest('none', size);
  }

  function renderGauge(pct = 0, opts = {}) {
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    const size = Number(opts.size || 106);
    const r = 40, circ = 2 * Math.PI * r, dash = circ - (p / 100) * circ;
    const centerText = opts.centerText !== undefined ? String(opts.centerText) : `${Math.round(p)}%`;
    const subText = opts.subText ? String(opts.subText) : '';
    const u = `nxg_gauge_${++svgSeq}`;
    return `<svg class="nx-gauge-svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--accent-primary)"/><stop offset="100%" stop-color="var(--accent-secondary)"/></linearGradient></defs><circle cx="50" cy="50" r="45.5" fill="none" stroke="var(--accent-primary)" stroke-opacity="0.18" stroke-width="0.9"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--glass-border)" stroke-width="6.5"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="url(#${u})" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dash.toFixed(1)}" transform="rotate(-90 50 50)"/><text x="50" y="${subText ? 48 : 54}" text-anchor="middle" fill="var(--ink)" font-family="var(--font-mono)" font-size="${centerText.length > 4 ? 13.5 : 17.5}" font-weight="800">${centerText}</text>${subText ? `<text x="50" y="63" text-anchor="middle" fill="var(--taupe)" font-family="var(--font-mono)" font-size="8" font-weight="700">${subText}</text>` : ''}</svg>`;
  }

  function renderBar(pct = 0) {
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    return `<div class="progress-track"><div class="progress-fill" style="width:${p}%;background:var(--nx-oklch-grad, linear-gradient(90deg, var(--accent-primary), var(--accent-secondary)));"></div></div>`;
  }

  function renderCardProps() { return ''; }
  function renderBlueprint() { return ''; }
  function nextAssetFallback(imgEl) { if (imgEl) imgEl.style.display = 'none'; }

  window.NexoraThemes = {
    STUDY_BOOK_SVG, getCatalog, getTheme, getMeta, getRankInfo,
    applyTheme, apply: applyTheme, mountEffects, triggerTransitionFx, playThemeSfx, playLaunchSequence,
    renderCrest, renderSymbol, renderGauge, renderBar, renderCardProps, renderBlueprint,
    renderWorldWidgetBg, nextAssetFallback
  };
})();
