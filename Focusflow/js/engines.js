/**
 * Focusflow/js/engines.js — Nexora V12.0 Offline Flagship Engine Runtime
 * • Culori OKLCH perceptual gradient engine (eliminates muddy sRGB banding)
 * • Canvas-Confetti themed GPU celebrations (F1 carbon, Stark arc, Spider-Man silk, Velvet Coin gold)
 * • Matter.js 2D rigid-body closet canvas physics & Continental gold coin tumble
 * • 3D Spatial Audio (StereoPannerNode touch panning) & looping theme Focus Soundscapes (Howler-compatible)
 * • Offline Semantic Search (Transformers.js lazy loader + instant zero-network synonym vector engine)
 * • Offline Auto Garment Tagger (offscreen canvas dominant color, undertone & texture estimator)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  const DEFAULT_FEATURES = {
    videoAutoplay: true,
    oklchEngine: true,
    cinemaLaunch: true,
    physicsEngine: true,
    confettiFx: true,
    smoothScroll: true,
    spatialAudio: true,
    focusSoundscapes: false,
    hapticTier: 'medium', // 'off' | 'light' | 'medium' | 'crisp'
    semanticSearch: true,
    autoGarmentTag: true,
    studyTelemetry: true,
    scheduleGuard: true,
    fitnessOverload: true,
    habitRules: true
  };

  function getFeatures() {
    const st = FF.Storage?.getState?.();
    return { ...DEFAULT_FEATURES, ...(st?.settings?.features || {}) };
  }

  function isEnabled(key) {
    const f = getFeatures();
    if (key === 'hapticTier') return f.hapticTier || 'medium';
    return f[key] !== false;
  }

  function setFeature(key, val) {
    FF.Storage?.updateState?.((x) => {
      x.settings = x.settings || {};
      x.settings.features = { ...DEFAULT_FEATURES, ...(x.settings.features || {}), [key]: val };
      if (key === 'hapticTier') {
        x.settings.hapticsEnabled = val !== 'off';
      }
    });
    if (key === 'oklchEngine') applyOklchEngine();
    if (key === 'smoothScroll') FF.Motion?.syncLenis?.();
    if (key === 'focusSoundscapes') syncSoundscape();
    if (key === 'videoAutoplay') syncBackgroundVideo();
  }

  function syncBackgroundVideo() {
    const vid = document.getElementById('ambient-theme-video');
    if (!vid) return;
    if (!isEnabled('videoAutoplay')) {
      try { vid.pause(); } catch (_) {}
      vid.style.opacity = '0';
    } else {
      vid.style.opacity = '';
      if (vid.getAttribute('src')) {
        vid.play?.().catch(() => {});
      }
    }
  }

  /* -------------------- 1. Culori OKLCH True-Color Gradient Engine -------------------- */
  function readCssVar(name, fallback) {
    try {
      return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    } catch (_) {
      return fallback;
    }
  }

  function applyOklchEngine() {
    const root = document.documentElement;
    const on = isEnabled('oklchEngine');
    root.setAttribute('data-oklch', on ? 'on' : 'off');
    if (!on) {
      root.style.removeProperty('--nx-oklch-grad');
      root.style.removeProperty('--nx-oklch-track');
      root.style.removeProperty('--nx-oklch-glow');
      return;
    }
    const c = window.culori;
    const p = readCssVar('--accent-primary', '#C8B48E');
    const s = readCssVar('--accent-secondary', '#4D9E81');
    const t = readCssVar('--accent-tertiary', '#7CCFB2');
    if (!c || typeof c.interpolate !== 'function' || typeof c.formatHex !== 'function') {
      root.style.setProperty('--nx-oklch-grad', `linear-gradient(120deg in oklch, ${p}, ${s}, ${t})`);
      root.style.setProperty('--nx-oklch-track', `linear-gradient(90deg in oklch, ${p}, ${s})`);
      return;
    }
    try {
      const ramp = c.interpolate([p, s, t], 'oklch');
      const stops = [0, 0.25, 0.5, 0.75, 1].map((u) => c.formatHex(ramp(u))).filter(Boolean);
      const trackRamp = c.interpolate([p, s], 'oklch');
      const tStops = [0, 0.35, 0.7, 1].map((u) => c.formatHex(trackRamp(u))).filter(Boolean);
      if (stops.length >= 3) {
        root.style.setProperty('--nx-oklch-grad', `linear-gradient(120deg, ${stops.join(', ')})`);
      }
      if (tStops.length >= 2) {
        root.style.setProperty('--nx-oklch-track', `linear-gradient(90deg, ${tStops.join(', ')})`);
      }
      const oklchFn = typeof c.converter === 'function' ? c.converter('oklch') : null;
      const pOk = oklchFn ? oklchFn(p) : null;
      if (pOk && Number.isFinite(pOk.l)) {
        const brighter = c.formatHex({ mode: 'oklch', l: Math.min(0.92, pOk.l + 0.14), c: Math.min(0.32, (pOk.c || 0.1) * 1.15), h: pOk.h || 0 });
        if (brighter) root.style.setProperty('--nx-oklch-glow', brighter);
      }
    } catch (_) {
      root.style.setProperty('--nx-oklch-grad', `linear-gradient(120deg, ${p}, ${s})`);
    }
  }

  /* -------------------- 2. Canvas-Confetti Themed Celebrations -------------------- */
  const THEME_CONFETTI = {
    'f1-pitwall':       { colors: ['#E10600', '#FFFFFF', '#27272A', '#FF4D4D'], shapes: ['square'], spread: 80, scalar: 0.9 },
    'porsche-gt':       { colors: ['#D4AF37', '#F4F4F5', '#E11D48', '#1F2937'], shapes: ['square', 'circle'], spread: 72, scalar: 0.9 },
    'crimson-alloy':    { colors: ['#38BDF8', '#E0F2FE', '#F59E0B', '#B91C1C'], shapes: ['circle', 'square'], spread: 85, scalar: 1.0 },
    'spider-man':       { colors: ['#E23636', '#2563EB', '#F8FAFC', '#EF4444'], shapes: ['circle'], spread: 95, scalar: 0.95 },
    'velvet-coin':      { colors: ['#F5C563', '#D4AF37', '#FEF08A', '#92400E'], shapes: ['circle'], spread: 75, scalar: 1.1 },
    'kyoto-bamboo':     { colors: ['#86EFAC', '#FDE68A', '#F5F5F4', '#16A34A'], shapes: ['circle'], spread: 60, scalar: 0.85 },
    'crimson-tactical': { colors: ['#DC2626', '#18181B', '#F97316', '#E4E4E7'], shapes: ['square'], spread: 88, scalar: 0.95 },
    'event-horizon':    { colors: ['#F59E0B', '#FDE68A', '#FFFFFF', '#0F172A'], shapes: ['circle'], spread: 100, scalar: 0.85 },
    'abyssal-monarch':  { colors: ['#60A5FA', '#A78BFA', '#E0E7FF', '#22D3EE'], shapes: ['circle', 'square'], spread: 90, scalar: 1.0 },
    'mission-control':  { colors: ['#F97316', '#E0F2FE', '#FFFFFF', '#38BDF8'], shapes: ['circle'], spread: 82, scalar: 0.95 }
  };

  function celebrate(kind = 'target', opts = {}) {
    if (!isEnabled('confettiFx')) return;
    if ((document.documentElement.getAttribute('data-motion') || 'cinema') === 'zero') return;
    const themeId = document.documentElement.getAttribute('data-concept') || 'none';
    const pal = THEME_CONFETTI[themeId] || {
      colors: [readCssVar('--accent-primary', '#C8B48E'), readCssVar('--accent-secondary', '#4D9E81'), '#FFFFFF'],
      shapes: ['circle', 'square'],
      spread: 74,
      scalar: 0.95
    };

    if (kind === 'pr' || kind === 'boss' || themeId === 'velvet-coin') {
      dropCoins({ count: kind === 'boss' ? 24 : 14, themeId });
    }

    if (typeof window.confetti !== 'function') return;
    const base = {
      particleCount: kind === 'boss' ? 95 : kind === 'pr' ? 68 : 44,
      spread: opts.spread || pal.spread,
      origin: opts.origin || { y: 0.62 },
      colors: pal.colors,
      shapes: pal.shapes,
      scalar: pal.scalar,
      ticks: 160,
      disableForReducedMotion: true,
      zIndex: 99990
    };
    try {
      window.confetti(base);
      if (kind === 'boss' || kind === 'pr') {
        setTimeout(() => {
          window.confetti({ ...base, particleCount: 38, angle: 60, origin: { x: 0.08, y: 0.72 } });
          window.confetti({ ...base, particleCount: 38, angle: 120, origin: { x: 0.92, y: 0.72 } });
        }, 180);
      }
    } catch (_) {}
  }

  /* -------------------- 3. Matter.js 2D Rigid-Body Closet & Coin Physics -------------------- */
  let activeCoinRaf = null;
  let activeClosetCleanup = null;

  function dropCoins(opts = {}) {
    if (!isEnabled('physicsEngine')) return;
    const Matter = window.Matter;
    if (!Matter || !Matter.Engine || !Matter.Bodies || !Matter.Composite) return;

    if (activeCoinRaf) cancelAnimationFrame(activeCoinRaf);
    document.getElementById('nx-coin-physics-canvas')?.remove();

    const cv = document.createElement('canvas');
    cv.id = 'nx-coin-physics-canvas';
    cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:99991;';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    document.body.appendChild(cv);

    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);

    const engine = Matter.Engine.create();
    engine.gravity.y = 1.25;

    const floor = Matter.Bodies.rectangle(W / 2, H + 20, W * 2, 40, { isStatic: true, restitution: 0.52 });
    const leftW = Matter.Bodies.rectangle(-20, H / 2, 40, H * 2, { isStatic: true });
    const rightW = Matter.Bodies.rectangle(W + 20, H / 2, 40, H * 2, { isStatic: true });
    Matter.Composite.add(engine.world, [floor, leftW, rightW]);

    const count = Math.min(28, Math.max(8, Number(opts.count) || 18));
    const themeId = opts.themeId || document.documentElement.getAttribute('data-concept') || 'none';
    const isGold = themeId === 'velvet-coin' || themeId === 'swiss-horology' || themeId === 'rangefinder-brass' || opts.gold;
    const c1 = isGold ? '#F7D57E' : readCssVar('--accent-primary', '#F5C563');
    const c2 = isGold ? '#9A6F1D' : readCssVar('--accent-secondary', '#B48324');

    const coins = [];
    for (let i = 0; i < count; i++) {
      const r = 11 + Math.random() * 6;
      const body = Matter.Bodies.circle(
        W * 0.2 + Math.random() * W * 0.6,
        -30 - Math.random() * 190,
        r,
        { restitution: 0.58 + Math.random() * 0.14, friction: 0.08, frictionAir: 0.008 }
      );
      Matter.Body.setVelocity(body, { x: (Math.random() - 0.5) * 6, y: Math.random() * 3 });
      Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.25);
      coins.push({ body, r, spin: Math.random() * Math.PI * 2 });
      Matter.Composite.add(engine.world, body);
    }

    const start = performance.now();
    const lifeMs = 3100;

    function tick(now) {
      const elapsed = now - start;
      Matter.Engine.update(engine, 16.67);
      ctx.clearRect(0, 0, W, H);
      const fade = elapsed > lifeMs - 650 ? Math.max(0, (lifeMs - elapsed) / 650) : 1;
      ctx.globalAlpha = fade;

      for (const c of coins) {
        const { x, y } = c.body.position;
        c.spin += Math.abs(c.body.angularVelocity) * 1.4 + 0.06;
        const sx = Math.max(0.28, Math.abs(Math.cos(c.spin)));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(c.body.angle);
        ctx.scale(sx, 1);
        const grad = ctx.createRadialGradient(-c.r * 0.3, -c.r * 0.3, 1, 0, 0, c.r);
        grad.addColorStop(0, '#FFF8D6');
        grad.addColorStop(0.55, c1);
        grad.addColorStop(1, c2);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, c.r * 0.68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (elapsed < lifeMs) {
        activeCoinRaf = requestAnimationFrame(tick);
      } else {
        activeCoinRaf = null;
        cv.remove();
        Matter.Composite.clear(engine.world, false);
        Matter.Engine.clear(engine);
      }
    }
    activeCoinRaf = requestAnimationFrame(tick);
  }

  function attachClosetPhysics(containerEl) {
    if (activeClosetCleanup) {
      activeClosetCleanup();
      activeClosetCleanup = null;
    }
    if (!containerEl || !isEnabled('physicsEngine')) return null;
    const Matter = window.Matter;
    if (!Matter || !Matter.Engine) return null;

    const pieces = Array.from(containerEl.querySelectorAll('[data-ss-phys-item]'));
    if (!pieces.length) return null;

    const rect = containerEl.getBoundingClientRect();
    const W = Math.max(240, rect.width);
    const H = Math.max(220, rect.height);
    containerEl.style.position = 'relative';
    containerEl.style.minHeight = `${Math.max(230, H)}px`;
    containerEl.style.overflow = 'hidden';

    const engine = Matter.Engine.create();
    engine.gravity.y = 0.85;
    const walls = [
      Matter.Bodies.rectangle(W / 2, H + 16, W * 2, 32, { isStatic: true, restitution: 0.45 }),
      Matter.Bodies.rectangle(W / 2, -16, W * 2, 32, { isStatic: true }),
      Matter.Bodies.rectangle(-16, H / 2, 32, H * 2, { isStatic: true }),
      Matter.Bodies.rectangle(W + 16, H / 2, 32, H * 2, { isStatic: true })
    ];
    Matter.Composite.add(engine.world, walls);

    const items = pieces.map((el, idx) => {
      const bw = Math.min(130, Math.max(76, el.offsetWidth || 104));
      const bh = Math.min(82, Math.max(46, el.offsetHeight || 60));
      const x = Math.min(W - bw / 2 - 8, Math.max(bw / 2 + 8, (W / (pieces.length + 1)) * (idx + 1)));
      const y = 38 + (idx % 2) * 32;
      const body = Matter.Bodies.rectangle(x, y, bw, bh, {
        restitution: 0.42,
        friction: 0.25,
        frictionAir: 0.025,
        chamfer: { radius: 12 }
      });
      el.style.position = 'absolute';
      el.style.left = '0';
      el.style.top = '0';
      el.style.width = `${bw}px`;
      el.style.margin = '0';
      el.style.cursor = 'grab';
      el.style.touchAction = 'none';
      el.style.willChange = 'transform';
      Matter.Composite.add(engine.world, body);
      return { el, body, bw, bh };
    });

    let dragItem = null;
    let lastPos = null;
    const onDown = (e, it) => {
      dragItem = it;
      it.el.style.cursor = 'grabbing';
      Matter.Body.setStatic(it.body, true);
      lastPos = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e) => {
      if (!dragItem) return;
      const r = containerEl.getBoundingClientRect();
      const nx = Math.max(dragItem.bw / 2, Math.min(W - dragItem.bw / 2, e.clientX - r.left));
      const ny = Math.max(dragItem.bh / 2, Math.min(H - dragItem.bh / 2, e.clientY - r.top));
      Matter.Body.setPosition(dragItem.body, { x: nx, y: ny });
      Matter.Body.setAngle(dragItem.body, Math.max(-0.22, Math.min(0.22, (e.clientX - (lastPos?.x || e.clientX)) * 0.012)));
      lastPos = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      if (!dragItem) return;
      Matter.Body.setStatic(dragItem.body, false);
      dragItem.el.style.cursor = 'grab';
      dragItem = null;
    };

    items.forEach((it) => {
      it.el.addEventListener('pointerdown', (e) => onDown(e, it));
    });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });

    let rafId = null;
    let dead = false;
    function loop() {
      if (dead || !document.body.contains(containerEl)) { cleanup(); return; }
      Matter.Engine.update(engine, 16.67);
      for (const it of items) {
        const tx = it.body.position.x - it.bw / 2;
        const ty = it.body.position.y - it.bh / 2;
        it.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${(it.body.angle * 0.65).toFixed(3)}rad)`;
      }
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    function cleanup() {
      if (dead) return;
      dead = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      try {
        Matter.Composite.clear(engine.world, false);
        Matter.Engine.clear(engine);
      } catch (_) {}
    }

    activeClosetCleanup = cleanup;
    return cleanup;
  }

  /* -------------------- 4. 3D Spatial Audio & Focus Soundscapes -------------------- */
  let spatialCtx = null;
  let soundscapeNodes = null;
  let soundscapeTheme = null;
  let pointerBound = false;

  function ensureAudioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!spatialCtx) spatialCtx = new Ctx();
    if (spatialCtx.state === 'suspended') spatialCtx.resume().catch(() => {});
    return spatialCtx;
  }

  function playSpatialTap(clientX, _clientY, kind = 'tap') {
    const st = FF.Storage?.getState?.();
    if (st?.settings?.soundProfile === 'silent') return;
    if (!isEnabled('spatialAudio')) return;
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const panVal = Math.max(-0.85, Math.min(0.85, ((Number(clientX) || window.innerWidth / 2) / Math.max(1, window.innerWidth)) * 2 - 1));

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

      osc.type = kind === 'orb' ? 'triangle' : 'sine';
      const baseFreq = kind === 'orb' ? 320 : kind === 'check' ? 620 : 440;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'check' ? baseFreq * 1.35 : baseFreq * 0.72, now + 0.048);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      if (panner) {
        panner.pan.setValueAtTime(panVal, now);
        osc.connect(gain);
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        osc.connect(gain);
        gain.connect(ctx.destination);
      }
      osc.start(now);
      osc.stop(now + 0.06);
    } catch (_) {}
  }

  function bindGlobalSpatialTaps() {
    if (pointerBound) return;
    pointerBound = true;
    document.addEventListener('pointerdown', (e) => {
      const btn = e.target?.closest?.('button, .bento-card, .chip-btn, .settings-row-btn');
      if (!btn) return;
      const isOrb = btn.id === 'nx-center-orb-btn';
      playSpatialTap(e.clientX, e.clientY, isOrb ? 'orb' : 'tap');
    }, { passive: true });
  }

  function stopSoundscape() {
    if (!soundscapeNodes) return;
    try {
      soundscapeNodes.gain.gain.setTargetAtTime(0.0001, soundscapeNodes.ctx.currentTime, 0.15);
      const nodes = soundscapeNodes;
      setTimeout(() => {
        nodes.stopList.forEach((n) => { try { n.stop?.(); n.disconnect?.(); } catch (_) {} });
        try { nodes.gain.disconnect(); } catch (_) {}
      }, 450);
    } catch (_) {}
    soundscapeNodes = null;
    soundscapeTheme = null;
  }

  function startSoundscape(themeId) {
    const id = themeId || document.documentElement.getAttribute('data-concept') || 'none';
    if (soundscapeNodes && soundscapeTheme === id) return;
    stopSoundscape();
    const st = FF.Storage?.getState?.();
    if (st?.settings?.soundProfile === 'silent') return;

    const ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
      const bufLen = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(2, bufLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let last = 0;
        for (let i = 0; i < bufLen; i++) {
          const white = Math.random() * 2 - 1;
          // Brown/pink noise blend based on world
          if (id === 'kyoto-bamboo') {
            last = (last + 0.04 * white) / 1.04;
            data[i] = (last * 2.2 + white * 0.22);
          } else if (id === 'nixie-lab' || id === 'rangefinder-brass') {
            last = (last + 0.02 * white) / 1.02;
            const crackle = Math.random() > 0.9994 ? (Math.random() * 0.65) : 0;
            data[i] = last * 2.8 + crackle;
          } else {
            last = (last + 0.025 * white) / 1.025;
            data[i] = last * 3.1;
          }
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      if (id === 'kyoto-bamboo') { filter.type = 'bandpass'; filter.frequency.value = 1100; filter.Q.value = 0.55; }
      else if (id === 'mission-control' || id === 'event-horizon') { filter.type = 'lowpass'; filter.frequency.value = 210; }
      else if (id === 'nixie-lab' || id === 'rangefinder-brass') { filter.type = 'bandpass'; filter.frequency.value = 680; filter.Q.value = 0.7; }
      else if (id === 'f1-pitwall' || id === 'porsche-gt') { filter.type = 'lowpass'; filter.frequency.value = 420; }
      else { filter.type = 'lowpass'; filter.frequency.value = 340; }

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.setTargetAtTime(0.075, ctx.currentTime, 0.35);

      src.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);
      src.start();

      const stopList = [src, filter];
      if (id === 'mission-control' || id === 'event-horizon' || id === 'abyssal-monarch') {
        const hum = ctx.createOscillator();
        const humGain = ctx.createGain();
        hum.type = 'sine';
        hum.frequency.value = id === 'event-horizon' ? 54 : id === 'abyssal-monarch' ? 62 : 68;
        humGain.gain.value = 0.04;
        hum.connect(humGain);
        humGain.connect(master);
        hum.start();
        stopList.push(hum, humGain);
      }

      soundscapeNodes = { ctx, gain: master, stopList };
      soundscapeTheme = id;
    } catch (_) {}
  }

  function getSoundscapeLabel(themeId) {
    const id = themeId || document.documentElement.getAttribute('data-concept') || 'none';
    if (id === 'kyoto-bamboo') return 'Binaural Rain';
    if (id === 'mission-control' || id === 'event-horizon') return 'Station Hum';
    if (id === 'nixie-lab' || id === 'rangefinder-brass') return 'Tape Vinyl';
    if (id === 'f1-pitwall' || id === 'porsche-gt') return 'Wind Tunnel';
    if (id === 'abyssal-monarch' || id === 'liquid-obsidian') return 'Deep Ocean';
    return 'Calm Sanctuary';
  }

  function syncSoundscape() {
    if (isEnabled('focusSoundscapes')) startSoundscape();
    else stopSoundscape();
  }

  function toggleSoundscape() {
    const next = !isEnabled('focusSoundscapes');
    setFeature('focusSoundscapes', next);
    return next;
  }

  /* -------------------- 5. Offline Semantic Search (Transformers.js + Local Synonym Vectors) -------------------- */
  const SYNONYM_CLUSTERS = [
    ['gym', 'workout', 'fitness', 'lift', 'train', 'training', 'bench', 'squat', 'deadlift', 'muscle', 'push', 'pull', 'legs', 'chest', 'back', 'arms', 'pr', 'protein', 'strength', 'cardio'],
    ['study', 'focus', 'pomodoro', 'timer', 'deep', 'work', 'zen', 'sprint', 'session', 'exam', 'jee', 'neet', 'gate', 'syllabus', 'pyq', 'chapter', 'revision', 'test', 'score', 'backlog', 'math', 'physics', 'chemistry'],
    ['schedule', 'timetable', 'plan', 'calendar', 'block', 'task', 'todo', 'today', 'routine', 'time', 'morning', 'night', 'reminder'],
    ['habit', 'ritual', 'streak', 'daily', 'discipline', 'water', 'read', 'journal', 'meditate', 'walk', 'mva', 'freeze'],
    ['style', 'outfit', 'wardrobe', 'clothes', 'shirt', 'pant', 'trouser', 'jean', 'shoe', 'jacket', 'blazer', 'lookbook', 'capsule', 'fashion', 'drip', 'color', 'undertone', 'fit', 'wear'],
    ['stats', 'analytics', 'readiness', 'sleep', 'recovery', 'fatigue', 'progress', 'heatmap', 'report', 'trend', 'hours'],
    ['settings', 'theme', 'world', 'palette', 'glass', 'font', 'dock', 'backup', 'export', 'audio', 'sound', 'physics', 'motion', 'animation', 'guide', 'tour', 'wizard']
  ];

  let transformersMod = null;
  let transformersTried = false;

  async function tryWarmTransformers() {
    if (transformersTried) return transformersMod;
    transformersTried = true;
    try {
      // Only load local ES module when running offline in app; never fetch remote HuggingFace weights
      const modUrl = new URL('assets/vendor/transformers/transformers.min.js', location.href).href;
      const mod = await import(modUrl);
      if (mod?.env) {
        mod.env.allowRemoteModels = false;
        mod.env.allowLocalModels = true;
        mod.env.localModelPath = './assets/vendor/models/';
      }
      transformersMod = mod;
    } catch (_) {
      transformersMod = null;
    }
    return transformersMod;
  }

  function tokenize(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  }

  function expandConcepts(tokens) {
    const out = new Set(tokens);
    const clusterIds = new Set();
    tokens.forEach((tok) => {
      SYNONYM_CLUSTERS.forEach((cluster, idx) => {
        if (cluster.some((w) => w === tok || (tok.length >= 3 && w.startsWith(tok)) || (w.length >= 4 && tok.includes(w)))) {
          clusterIds.add(idx);
          cluster.forEach((c) => out.add(c));
        }
      });
    });
    return { tokens: out, clusterIds };
  }

  function semanticScore(query, text) {
    const qLow = String(query || '').trim().toLowerCase();
    const tLow = String(text || '').trim().toLowerCase();
    if (!qLow || !tLow) return 0;
    if (tLow.includes(qLow)) return 1.0;

    if (!isEnabled('semanticSearch')) return 0;

    const qt = tokenize(qLow);
    const tt = tokenize(tLow);
    if (!qt.length || !tt.length) return 0;

    let direct = 0;
    for (const q of qt) {
      if (tt.some((w) => w.includes(q) || q.includes(w))) direct++;
    }
    if (direct > 0) return 0.55 + (direct / qt.length) * 0.4;

    // Synonym/intent cluster similarity
    const qc = expandConcepts(qt);
    const tc = expandConcepts(tt);
    let sharedClusters = 0;
    qc.clusterIds.forEach((id) => { if (tc.clusterIds.has(id)) sharedClusters++; });
    if (sharedClusters > 0) return 0.42 + Math.min(0.3, sharedClusters * 0.14);

    // Character trigram overlap fallback
    const grams = (s) => {
      const g = new Set();
      const pad = ` ${s} `;
      for (let i = 0; i <= pad.length - 3; i++) g.add(pad.slice(i, i + 3));
      return g;
    };
    const qg = grams(qLow);
    const tg = grams(tLow);
    let inter = 0;
    qg.forEach((x) => { if (tg.has(x)) inter++; });
    return inter / Math.max(1, Math.min(qg.size, tg.size)) * 0.5;
  }

  /* -------------------- 6. Offline Auto Garment Tagger -------------------- */
  function analyzeGarmentImage(dataUrl) {
    return new Promise((resolve) => {
      if (!isEnabled('autoGarmentTag') || !dataUrl) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const cv = document.createElement('canvas');
          const S = 48;
          cv.width = S; cv.height = S;
          const ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, S, S);
          const data = ctx.getImageData(0, 0, S, S).data;
          let rSum = 0, gSum = 0, bSum = 0, count = 0;
          let lumSum = 0, edgeDiff = 0;

          for (let y = 8; y < S - 8; y++) {
            for (let x = 8; x < S - 8; x++) {
              const i = (y * S + x) * 4;
              const a = data[i + 3];
              if (a < 140) continue;
              const r = data[i], g = data[i + 1], b = data[i + 2];
              rSum += r; gSum += g; bSum += b;
              const lum = 0.299 * r + 0.587 * g + 0.114 * b;
              lumSum += lum;
              const ni = i + 4;
              if (ni < data.length) {
                edgeDiff += Math.abs(lum - (0.299 * data[ni] + 0.587 * data[ni + 1] + 0.114 * data[ni + 2]));
              }
              count++;
            }
          }
          if (!count) { resolve(null); return; }
          const r = Math.round(rSum / count), g = Math.round(gSum / count), b = Math.round(bSum / count);
          const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
          const hex = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
          const avgLum = lumSum / count;
          const variance = edgeDiff / count;
          const warmth = (r - b) > 16 ? 'Warm' : (b - r) > 16 ? 'Cool' : 'Neutral';
          const fabric = variance > 16 ? 'Knit / Textured' : variance > 10 ? 'Denim / Structured' : avgLum > 180 ? 'Linen / Crisp' : 'Cotton / Smooth';
          resolve({ hex, warmth, fabric, lum: Math.round(avgLum) });
        } catch (_) {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  function init() {
    applyOklchEngine();
    bindGlobalSpatialTaps();
    syncBackgroundVideo();
    // Warm Howler mute setting without failing if missing
    try { if (window.Howler) window.Howler.volume(1.0); } catch (_) {}
  }

  FF.Engines = {
    DEFAULT_FEATURES,
    getFeatures,
    isEnabled,
    setFeature,
    applyOklchEngine,
    celebrate,
    dropCoins,
    attachClosetPhysics,
    playSpatialTap,
    startSoundscape,
    stopSoundscape,
    syncSoundscape,
    toggleSoundscape,
    getSoundscapeLabel,
    syncBackgroundVideo,
    tryWarmTransformers,
    semanticScore,
    analyzeGarmentImage,
    init
  };
})();
