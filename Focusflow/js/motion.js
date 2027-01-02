/**
 * Focusflow/js/motion.js — Nexora V11.0 Theme-Aware GSAP + Lenis + DotLottie Motion Engine
 * • Registers GSAP Flip, SplitText, DrawSVGPlugin, CustomEase, MotionPathPlugin
 * • Distinct physics & CustomEase curves for all 21 worlds (none + 20 worlds)
 * • Lenis smooth inertia scrolling synced with gsap.ticker (safe with sticky headers, modals, pickers, widget drag)
 * • Offline DotLottie helper pre-configured with local WASM path
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const registered = { gsap: false, plugins: false, eases: false };
  let lenis = null;
  let lenisRafFn = null;
  let headerSplit = null;
  let flipState = null;
  let rimBound = false;

  /* -------------------- 21 Distinct Theme Physics Profiles -------------------- */
  const PHYSICS = {
    'none':             { ease: 'nxCrystal',   curve: 'M0,0 C0.18,0.88 0.28,1 1,1', dur: 0.42, stagger: 0.045, y: 12, scale: 0.985, orbScale: 0.90, checkDur: 0.34, lenisLerp: 0.095, flavor: 'Crystal Glide' },
    'f1-pitwall':       { ease: 'nxRaceSnap',  curve: 'M0,0 C0.08,0.96 0.14,1 1,1', dur: 0.26, stagger: 0.025, y: 14, scale: 0.97,  orbScale: 0.86, checkDur: 0.20, lenisLerp: 0.14,  flavor: 'Race Snap' },
    'porsche-gt':       { ease: 'nxRaceSnap',  curve: 'M0,0 C0.08,0.96 0.14,1 1,1', dur: 0.29, stagger: 0.028, y: 12, scale: 0.975, orbScale: 0.87, checkDur: 0.22, lenisLerp: 0.13,  flavor: 'Weissach Snap' },
    'f22-stealth':      { ease: 'nxVector',    curve: 'M0,0 C0.12,0.92 0.2,1 1,1',  dur: 0.30, stagger: 0.028, y: 10, scale: 0.98,  orbScale: 0.88, checkDur: 0.22, lenisLerp: 0.125, flavor: 'Vector Lock' },
    'mission-control':  { ease: 'nxOrbital',   curve: 'M0,0 C0.26,0.1 0.22,1 1,1',  dur: 0.50, stagger: 0.050, y: 16, scale: 0.975, orbScale: 0.92, checkDur: 0.38, lenisLerp: 0.08,  flavor: 'Orbital Inertia' },
    'spider-man':       { ease: 'nxSilk',      curve: 'M0,0 C0.16,1.18 0.34,0.98 1,1', dur: 0.44, stagger: 0.036, y: 18, scale: 0.955, orbScale: 0.84, checkDur: 0.30, lenisLerp: 0.105, flavor: 'Damped Silk' },
    'crimson-alloy':    { ease: 'nxServo',     curve: 'M0,0 C0.14,0.88 0.24,1.04 1,1', dur: 0.34, stagger: 0.032, y: 12, scale: 0.97,  orbScale: 0.87, checkDur: 0.26, lenisLerp: 0.12,  flavor: 'Servo Lock' },
    'crimson-tactical': { ease: 'nxKatana',    curve: 'M0,0 C0.05,0.98 0.18,1 1,1', dur: 0.24, stagger: 0.022, y: 16, scale: 0.965, orbScale: 0.84, checkDur: 0.19, lenisLerp: 0.15,  flavor: 'Ballistic Snap' },
    'noir-kevlar':      { ease: 'nxWeighted',  curve: 'M0,0 C0.22,0.72 0.28,1 1,1', dur: 0.44, stagger: 0.042, y: 14, scale: 0.98,  orbScale: 0.90, checkDur: 0.32, lenisLerp: 0.085, flavor: 'Weighted Shadow' },
    'velvet-coin':      { ease: 'nxBrass',     curve: 'M0,0 C0.2,0.82 0.26,1.02 1,1', dur: 0.42, stagger: 0.040, y: 10, scale: 0.98, orbScale: 0.90, checkDur: 0.32, lenisLerp: 0.09,  flavor: 'Medallion Weight' },
    'liquid-obsidian':  { ease: 'nxMercury',   curve: 'M0,0 C0.3,0.02 0.18,1 1,1',  dur: 0.52, stagger: 0.048, y: 14, scale: 0.97,  orbScale: 0.89, checkDur: 0.38, lenisLerp: 0.075, flavor: 'Mercury Tension' },
    'swiss-horology':   { ease: 'nxDetent',    curve: 'M0,0 C0.1,0.94 0.3,1.06 1,1', dur: 0.32, stagger: 0.032, y: 8,  scale: 0.985, orbScale: 0.90, checkDur: 0.22, lenisLerp: 0.115, flavor: 'Mechanical Detent' },
    'rangefinder-brass':{ ease: 'nxDetent',    curve: 'M0,0 C0.1,0.94 0.3,1.06 1,1', dur: 0.30, stagger: 0.030, y: 8,  scale: 0.982, orbScale: 0.89, checkDur: 0.20, lenisLerp: 0.118, flavor: 'Shutter Detent' },
    'nixie-lab':        { ease: 'nxWarm',      curve: 'M0,0 C0.24,0.68 0.3,1 1,1',  dur: 0.40, stagger: 0.040, y: 10, scale: 0.98,  orbScale: 0.90, checkDur: 0.30, lenisLerp: 0.095, flavor: 'Cathode Warmth' },
    'titanium-studio':  { ease: 'nxDetent',    curve: 'M0,0 C0.1,0.94 0.3,1.06 1,1', dur: 0.30, stagger: 0.030, y: 7,  scale: 0.988, orbScale: 0.91, checkDur: 0.22, lenisLerp: 0.12,  flavor: 'Precision Detent' },
    'event-horizon':    { ease: 'nxGravity',   curve: 'M0,0 C0.38,0.02 0.14,1 1,1', dur: 0.58, stagger: 0.056, y: 16, scale: 0.965, orbScale: 0.91, checkDur: 0.42, lenisLerp: 0.07,  flavor: 'Gravity Dilation' },
    'damascus-forge':   { ease: 'nxImpact',    curve: 'M0,0 C0.08,0.92 0.22,1.05 1,1', dur: 0.32, stagger: 0.032, y: 15, scale: 0.965, orbScale: 0.86, checkDur: 0.24, lenisLerp: 0.115, flavor: 'Hammer Impact' },
    'obsidian-iron':    { ease: 'nxImpact',    curve: 'M0,0 C0.08,0.92 0.22,1.05 1,1', dur: 0.34, stagger: 0.034, y: 14, scale: 0.97,  orbScale: 0.87, checkDur: 0.26, lenisLerp: 0.11,  flavor: 'Hydraulic Lock' },
    'amber-dune':       { ease: 'nxDune',      curve: 'M0,0 C0.28,0.45 0.22,1 1,1', dur: 0.54, stagger: 0.052, y: 12, scale: 0.982, orbScale: 0.92, checkDur: 0.38, lenisLerp: 0.078, flavor: 'Wind Drift' },
    'kyoto-bamboo':     { ease: 'nxInkGlide',  curve: 'M0,0 C0.28,0.16 0.2,1 1,1',  dur: 0.62, stagger: 0.058, y: 10, scale: 0.988, orbScale: 0.93, checkDur: 0.46, lenisLerp: 0.07,  flavor: 'Calm Ink Glide' },
    'abyssal-monarch':  { ease: 'nxSystem',    curve: 'M0,0 C0.12,0.95 0.18,1.08 1,1', dur: 0.36, stagger: 0.034, y: 14, scale: 0.96,  orbScale: 0.85, checkDur: 0.24, lenisLerp: 0.115, flavor: 'Holographic Pulse' }
  };

  function getMotionMode() {
    return document.documentElement.getAttribute('data-motion') || 'cinema';
  }

  function animEnabled(key) {
    const mode = getMotionMode();
    if (mode === 'zero') return false;
    const anims = FF.Storage?.getState?.()?.settings?.animations;
    if (!anims) return true;
    return anims[key] !== false;
  }

  function activeThemeId() {
    return document.documentElement.getAttribute('data-concept')
      || FF.Storage?.getState?.()?.settings?.conceptTheme
      || 'none';
  }

  function getProfile(id) {
    const key = id || activeThemeId();
    const base = PHYSICS[key] || PHYSICS.none;
    if (getMotionMode() === 'calm') {
      return { ...base, dur: Math.max(0.18, base.dur * 0.7), stagger: base.stagger * 0.6, y: Math.min(8, base.y * 0.55), scale: 0.992 };
    }
    return base;
  }

  function ensureGsap() {
    const gsap = window.gsap;
    if (!gsap) return null;
    if (!registered.plugins) {
      const plugins = [window.Flip, window.SplitText, window.DrawSVGPlugin, window.CustomEase, window.MotionPathPlugin].filter(Boolean);
      if (plugins.length) {
        try { gsap.registerPlugin(...plugins); } catch (_) {}
      }
      registered.plugins = true;
    }
    if (!registered.eases && window.CustomEase) {
      const seen = new Set();
      Object.values(PHYSICS).forEach((p) => {
        if (seen.has(p.ease)) return;
        seen.add(p.ease);
        try { window.CustomEase.create(p.ease, p.curve); } catch (_) {}
      });
      registered.eases = true;
    }
    registered.gsap = true;
    return gsap;
  }

  function resolveEase(profile) {
    if (window.CustomEase && registered.eases) return profile.ease;
    return 'power3.out';
  }

  /* -------------------- Lenis Smooth Inertia Scrolling Synced to GSAP -------------------- */
  function shouldPreventLenis(node) {
    if (!node || typeof node.closest !== 'function') return false;
    if (document.body.classList.contains('home-edit-active')) return true;
    if (document.body.classList.contains('workout-cockpit-active')) return true;
    if (node.closest('#modal-backdrop:not(.hidden), #more-sheet-backdrop:not(.hidden), #ff-glass-picker-backdrop:not(.hidden), #zen-curtain:not(.hidden), #pin-lock-overlay:not(.hidden), #nx-launch-stage:not(.hidden)')) {
      return true;
    }
    if (node.closest('[data-w-drag], .ff-picker-list, .nx-wheel-col, .ss-chat-log, .modal-body, .segmented-pill-row, .horizon-control, textarea, input[type="range"]')) {
      return true;
    }
    return false;
  }

  function destroyLenis() {
    if (lenisRafFn && window.gsap) {
      try { window.gsap.ticker.remove(lenisRafFn); } catch (_) {}
      lenisRafFn = null;
    }
    if (lenis) {
      try { lenis.destroy(); } catch (_) {}
      lenis = null;
    }
  }

  function syncLenis() {
    const mode = getMotionMode();
    const smoothOn = FF.Storage?.getState?.()?.settings?.features?.smoothScroll !== false;
    if (mode === 'zero' || !smoothOn || !window.Lenis) {
      destroyLenis();
      return;
    }
    const p = getProfile();
    const gsap = ensureGsap();
    if (!lenis) {
      try {
        lenis = new window.Lenis({
          lerp: mode === 'calm' ? Math.max(0.14, p.lenisLerp) : p.lenisLerp,
          smoothWheel: true,
          syncTouch: false, // Keep native touch feel & zero conflict with drag/sticky/pickers on Android WebView
          wheelMultiplier: 0.95,
          prevent: shouldPreventLenis
        });
        if (gsap) {
          gsap.ticker.lagSmoothing(0);
          lenisRafFn = (time) => lenis?.raf(time * 1000);
          gsap.ticker.add(lenisRafFn);
        }
      } catch (_) {
        lenis = null;
      }
    } else if (lenis.options) {
      lenis.options.lerp = mode === 'calm' ? Math.max(0.14, p.lenisLerp) : p.lenisLerp;
    }
  }

  function scrollToTop() {
    if (lenis && getMotionMode() !== 'zero') {
      try { lenis.scrollTo(0, { immediate: false, duration: 0.45 }); return; } catch (_) {}
    }
    window.scrollTo({ top: 0, behavior: getMotionMode() === 'zero' ? 'auto' : 'smooth' });
  }

  /* -------------------- Theme CSS Physics Token Sync -------------------- */
  function syncThemePhysics(themeId) {
    const p = getProfile(themeId);
    const root = document.documentElement;
    root.style.setProperty('--nx-motion-dur', `${p.dur.toFixed(2)}s`);
    const bezMap = {
      'f1-pitwall': 'cubic-bezier(0.08, 0.96, 0.14, 1)',
      'porsche-gt': 'cubic-bezier(0.08, 0.96, 0.14, 1)',
      'crimson-tactical': 'cubic-bezier(0.05, 0.98, 0.18, 1)',
      'spider-man': 'cubic-bezier(0.16, 1.18, 0.34, 0.98)',
      'swiss-horology': 'cubic-bezier(0.1, 0.94, 0.3, 1.06)',
      'titanium-studio': 'cubic-bezier(0.1, 0.94, 0.3, 1.06)',
      'rangefinder-brass': 'cubic-bezier(0.1, 0.94, 0.3, 1.06)',
      'kyoto-bamboo': 'cubic-bezier(0.28, 0.16, 0.2, 1)',
      'abyssal-monarch': 'cubic-bezier(0.12, 0.95, 0.18, 1.08)',
      'event-horizon': 'cubic-bezier(0.38, 0.02, 0.14, 1)',
      'liquid-obsidian': 'cubic-bezier(0.3, 0.02, 0.18, 1)'
    };
    root.style.setProperty('--spring-easing', bezMap[themeId || activeThemeId()] || 'cubic-bezier(0.16, 1, 0.3, 1)');
    syncLenis();
  }

  /* -------------------- Header Typography Reveal (SplitText) -------------------- */
  function animateHeaderReveal() {
    if (!animEnabled('cardCascade')) return;
    const gsap = ensureGsap();
    if (!gsap) return;
    const greet = document.getElementById('header-greeting');
    const dt = document.getElementById('header-date');
    const p = getProfile();
    const ease = resolveEase(p);

    if (dt) {
      gsap.fromTo(dt, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: p.dur * 0.85, ease, clearProps: 'transform,opacity' });
    }
    if (!greet) return;
    try {
      headerSplit?.revert?.();
      if (window.SplitText && greet.textContent.trim().length > 0 && greet.textContent.trim().length <= 42) {
        headerSplit = new window.SplitText(greet, { type: 'chars', reduceWhiteSpace: false });
        gsap.fromTo(
          headerSplit.chars,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: p.dur * 0.85,
            stagger: Math.min(0.018, p.stagger * 0.45),
            ease,
            clearProps: 'transform,opacity',
            onComplete: () => { try { headerSplit?.revert?.(); headerSplit = null; } catch (_) {} }
          }
        );
        return;
      }
    } catch (_) {}
    gsap.fromTo(greet, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: p.dur, ease, clearProps: 'transform,opacity' });
  }

  /* -------------------- Staggered View / Card / Gauge / Bar Cascades -------------------- */
  function animateProgressBars(container) {
    if (!animEnabled('barWave') && !animEnabled('ringSweep')) return;
    const gsap = ensureGsap();
    if (!gsap || !container) return;
    const p = getProfile();
    const ease = resolveEase(p);

    if (animEnabled('barWave')) {
      const fills = container.querySelectorAll('.progress-fill, .score-bar-fill, .nx-rank-fill, .nx-bar-system-fill, .nx-bar-web-fill, .nx-bar-horo-fill, .nx-bar-space-fill, .nx-bar-dune-fill, .nx-bar-tube-fill');
      if (fills.length) {
        gsap.fromTo(
          fills,
          { scaleX: 0, transformOrigin: '0% 50%' },
          { scaleX: 1, duration: Math.min(0.85, p.dur * 1.45), stagger: 0.03, ease, clearProps: 'transform' }
        );
      }
    }

    if (animEnabled('ringSweep')) {
      const rings = container.querySelectorAll('.nx-gauge-svg circle[stroke-dasharray]');
      rings.forEach((ring) => {
        const dashArr = Number(ring.getAttribute('stroke-dasharray')) || 0;
        const dashOff = Number(ring.getAttribute('stroke-dashoffset')) || 0;
        if (dashArr <= 0) return;
        gsap.fromTo(
          ring,
          { attr: { 'stroke-dashoffset': dashArr } },
          { attr: { 'stroke-dashoffset': dashOff }, duration: Math.min(0.95, p.dur * 1.85), ease }
        );
      });
      const drawPaths = container.querySelectorAll('.nx-draw-svg path, .nx-ebbinghaus-svg path, .nx-radar-svg polygon, .nx-radar-svg path');
      if (drawPaths.length && window.DrawSVGPlugin) {
        try {
          gsap.fromTo(drawPaths, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.65, stagger: 0.05, ease });
        } catch (_) {}
      }
    }
  }

  function animateCards(container) {
    if (!animEnabled('cardCascade')) return;
    const gsap = ensureGsap();
    if (!gsap || !container) return;
    const p = getProfile();
    const ease = resolveEase(p);

    const cards = container.querySelectorAll('.glass-card, .bento-card, .nx-theme-showcase');
    if (cards.length) {
      gsap.killTweensOf(cards);
      gsap.fromTo(
        cards,
        { opacity: 0, y: 12, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.26,
          stagger: { each: 0.03, from: 'start' },
          ease,
          clearProps: 'transform,opacity'
        }
      );
    }
    const stripe = container.querySelector('.section-theme-stripe');
    if (stripe) {
      gsap.fromTo(stripe, { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.3, ease, clearProps: 'transform' });
    }
    animateProgressBars(container);
  }

  function animateViewEnter(viewEl) {
    if (!viewEl) return;
    if (!animEnabled('viewCrossfade')) {
      animateCards(viewEl);
      return;
    }
    const gsap = ensureGsap();
    if (!gsap) return;
    const p = getProfile();
    const ease = resolveEase(p);
    gsap.killTweensOf(viewEl);
    gsap.fromTo(
      viewEl,
      { opacity: 0, y: p.y * 0.65 },
      { opacity: 1, y: 0, duration: p.dur * 0.9, ease, clearProps: 'transform,opacity' }
    );
    const title = viewEl.querySelector('.section-title');
    if (title && window.SplitText) {
      try {
        const sp = new window.SplitText(title, { type: 'words' });
        gsap.fromTo(sp.words, { opacity: 0, y: 10 }, {
          opacity: 1, y: 0, duration: p.dur * 0.85, stagger: 0.04, ease, clearProps: 'transform,opacity',
          onComplete: () => { try { sp.revert(); } catch (_) {} }
        });
      } catch (_) {}
    }
    requestAnimationFrame(() => animateCards(viewEl));
  }

  /* -------------------- Modal, Sheet, Picker, Checkmark & Orb -------------------- */
  function animateModalOpen(dialogEl) {
    if (!animEnabled('modalIris')) return;
    const gsap = ensureGsap();
    if (!gsap || !dialogEl) return;
    const p = getProfile();
    const ease = resolveEase(p);
    gsap.killTweensOf(dialogEl);
    gsap.fromTo(
      dialogEl,
      { opacity: 0, scale: 0.94, y: 14 },
      { opacity: 1, scale: 1, y: 0, duration: Math.min(0.38, p.dur), ease, clearProps: 'transform,opacity' }
    );
  }

  function animatePickerOpen(dialogEl) {
    if (!animEnabled('sheetSpring')) return;
    const gsap = ensureGsap();
    if (!gsap || !dialogEl) return;
    const p = getProfile();
    const ease = resolveEase(p);
    gsap.killTweensOf(dialogEl);
    gsap.fromTo(
      dialogEl,
      { opacity: 0, scale: 0.92, y: 20 },
      { opacity: 1, scale: 1, y: 0, duration: Math.min(0.34, p.dur), ease, clearProps: 'transform,opacity' }
    );
  }

  function animateSheetOpen(sheetEl) {
    if (!animEnabled('sheetSpring')) return;
    const gsap = ensureGsap();
    if (!gsap || !sheetEl) return;
    const p = getProfile();
    const ease = resolveEase(p);
    gsap.killTweensOf(sheetEl);
    gsap.fromTo(
      sheetEl,
      { y: '18%', opacity: 0.4 },
      { y: '0%', opacity: 1, duration: Math.min(0.42, p.dur * 1.05), ease, clearProps: 'transform,opacity' }
    );
    const items = sheetEl.querySelectorAll('.nav-item-btn');
    if (items.length) {
      gsap.fromTo(items, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.28, stagger: 0.025, ease, clearProps: 'transform,opacity' });
    }
  }

  function animateCheckmark(btnEl) {
    if (!animEnabled('checkDraw') || !btnEl) return;
    const gsap = ensureGsap();
    if (!gsap) return;
    const p = getProfile();
    const ease = resolveEase(p);
    gsap.fromTo(btnEl, { scale: 0.72 }, { scale: 1, duration: p.checkDur + 0.08, ease });
    const path = btnEl.querySelector('svg path');
    if (path && window.DrawSVGPlugin) {
      try {
        gsap.fromTo(path, { drawSVG: '0%' }, { drawSVG: '100%', duration: p.checkDur, ease });
      } catch (_) {}
    }
  }

  function animateOrbPulse(btnEl) {
    if (!animEnabled('navIconPop')) return;
    const orb = btnEl || document.getElementById('nx-center-orb-btn');
    const ring = orb?.querySelector?.('.center-orb-ring');
    const gsap = ensureGsap();
    if (!gsap || !ring) return;
    const p = getProfile();
    const ease = resolveEase(p);
    gsap.killTweensOf(ring);
    gsap.fromTo(ring, { scale: p.orbScale }, { scale: 1, duration: Math.max(0.28, p.dur * 1.05), ease, clearProps: 'transform' });
  }

  function animateNavPop(btnEl) {
    if (!animEnabled('navIconPop') || !btnEl) return;
    const gsap = ensureGsap();
    if (!gsap) return;
    const icon = btnEl.querySelector('svg');
    if (!icon) return;
    const p = getProfile();
    gsap.fromTo(icon, { scale: 0.80, y: 2 }, { scale: 1, y: 0, duration: Math.max(0.24, p.dur * 0.78), ease: resolveEase(p), clearProps: 'transform' });
  }

  function animateToastIn(el) {
    if (!animEnabled('toastSlide') || !el) return;
    const gsap = ensureGsap();
    if (!gsap) return;
    const p = getProfile();
    gsap.fromTo(el, { opacity: 0, y: -14, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: resolveEase(p), clearProps: 'transform,opacity' });
  }

  /* -------------------- Home Widget Drag/Resize Morph (GSAP Flip) -------------------- */
  function captureHomeFlip() {
    if (!animEnabled('bentoReflow') || !window.Flip) { flipState = null; return null; }
    const grid = document.getElementById('home-bento-grid');
    if (!grid) { flipState = null; return null; }
    const items = grid.querySelectorAll('.bento-card[data-w-id]');
    if (!items.length) { flipState = null; return null; }
    try {
      ensureGsap();
      flipState = window.Flip.getState(items);
    } catch (_) {
      flipState = null;
    }
    return flipState;
  }

  function playHomeFlip() {
    if (!flipState || !window.Flip) { flipState = null; return; }
    const state = flipState;
    flipState = null;
    const gsap = ensureGsap();
    if (!gsap) return;
    const p = getProfile();
    try {
      window.Flip.from(state, {
        duration: Math.max(0.28, Math.min(0.55, p.dur * 1.1)),
        ease: resolveEase(p),
        absolute: false,
        nested: true,
        prune: true,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.28, ease: resolveEase(p) }),
        onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.92, duration: 0.2 })
      });
    } catch (_) {}
  }

  /* -------------------- Pointer-Driven Rim Shimmer -------------------- */
  function bindRimShimmer() {
    if (rimBound) return;
    rimBound = true;
    let raf = null;
    let lastE = null;
    window.addEventListener('pointermove', (e) => {
      if (!animEnabled('rimShimmer')) return;
      if (e.pointerType === 'touch' && document.body.classList.contains('home-edit-active')) return;
      lastE = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        if (!lastE) return;
        const card = lastE.target?.closest?.('.glass-card, .bento-card');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const mx = ((lastE.clientX - rect.left) / rect.width) * 100;
        const my = ((lastE.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mx', `${mx.toFixed(1)}%`);
        card.style.setProperty('--my', `${my.toFixed(1)}%`);
      });
    }, { passive: true });
  }

  /* -------------------- Offline DotLottie Loader -------------------- */
  function loadLottie(canvas, src, opts = {}) {
    if (!canvas || !src || !window.DotLottie) return null;
    try {
      return new window.DotLottie({
        canvas,
        src,
        autoplay: opts.autoplay !== false,
        loop: Boolean(opts.loop),
        speed: opts.speed || 1
      });
    } catch (_) {
      return null;
    }
  }

  /* -------------------- Bottom Dock Sliding Pill & Tactile Touch Physics -------------------- */
  let tactileBound = false;
  function bindTactilePress() {
    if (tactileBound) return;
    tactileBound = true;
    window.addEventListener('pointerdown', (e) => {
      if (!animEnabled('tactilePress')) return;
      if (document.body.classList.contains('home-edit-active')) return;
      const target = e.target?.closest?.('.bento-card, .mobile-nav-btn');
      if (!target) return;
      const gsap = ensureGsap();
      if (gsap) {
        gsap.to(target, { scale: 0.97, duration: 0.09, ease: 'power2.out', overwrite: 'auto' });
      }
      FF.Utils?.haptic?.(4);
      FF.Engines?.playSpatialClick?.(e.clientX);
    }, { passive: true });
    const release = (e) => {
      const target = e.target?.closest?.('.bento-card, .mobile-nav-btn');
      const gsap = window.gsap;
      if (gsap && target) {
        gsap.to(target, { scale: 1, duration: 0.22, ease: 'back.out(1.7)', overwrite: 'auto', clearProps: 'transform' });
      }
    };
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('pointercancel', release, { passive: true });
  }

  function animateDockIndicator() {
    const row = document.getElementById('mobile-nav-buttons');
    const pill = row?.querySelector?.('.mobile-nav-pill-indicator');
    const activeBtn = row?.querySelector?.('.mobile-nav-btn.active:not(.center-orb-btn)');
    if (!pill) return;
    if (!activeBtn) {
      pill.style.opacity = '0';
      return;
    }
    const rowRect = row.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const targetX = btnRect.left - rowRect.left;
    const targetW = btnRect.width;
    const gsap = ensureGsap();
    if (gsap && animEnabled('navPillGlide')) {
      gsap.to(pill, { x: targetX, width: targetW, opacity: 1, duration: 0.28, ease: 'back.out(1.3)' });
    } else {
      pill.style.transform = `translate3d(${targetX}px,0,0)`;
      pill.style.width = `${targetW}px`;
      pill.style.opacity = '1';
    }
  }

  /* -------------------- Boot -------------------- */
  function init() {
    ensureGsap();
    syncThemePhysics(activeThemeId());
    bindRimShimmer();
    bindTactilePress();
    setTimeout(() => animateHeaderReveal(), 60);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  function applySettings() {
    const mode = FF.Storage?.getState?.()?.settings?.motionSpeed || 'cinema';
    document.documentElement.setAttribute('data-motion', mode);
    syncThemePhysics(activeThemeId());
    syncLenis();
  }

  FF.Motion = {
    PHYSICS,
    getProfile,
    applySettings,
    syncThemePhysics,
    syncLenis,
    scrollToTop,
    animateHeaderReveal,
    animateViewEnter,
    animateCards,
    animateProgressBars,
    animateModalOpen,
    animatePickerOpen,
    animateSheetOpen,
    animateCheckmark,
    animateOrbPulse,
    animateNavPop,
    animateToastIn,
    animateDockIndicator,
    captureHomeFlip,
    playHomeFlip,
    loadLottie,
    isLenisActive: () => Boolean(lenis)
  };
})();
