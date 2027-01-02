/**
 * Focusflow/js/engines.js — Nexora V13.1 Offline Flagship Engine Runtime
 * • Galaxy F23 5G (Snapdragon 750G / Adreno 619) Perf Profile & dt Clamping
 * • Culori OKLCH True-Color Gradient Engine
 * • Canvas-Confetti & Matter.js Coin Tumble Physics
 * • 3D Spatial Audio (StereoPannerNode) & 6 Synthesized Zen Focus Soundscapes
 * • Offline Zero-Network Semantic Search & Auto Garment Tagger
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  /* -------------------- 1. Galaxy F23 5G Perf Profile & dt Clamping -------------------- */
  let batteryLow = false;
  let batteryInitStarted = false;

  function initBatteryMonitor() {
    if (batteryInitStarted) return;
    batteryInitStarted = true;
    try {
      if (typeof navigator.getBattery === 'function') {
        navigator.getBattery().then((bat) => {
          const sync = () => {
            batteryLow = Boolean(!bat.charging && bat.level <= 0.22);
          };
          sync();
          bat.addEventListener?.('levelchange', sync);
          bat.addEventListener?.('chargingchange', sync);
        }).catch(() => {});
      }
    } catch (_) {}
  }

  function isFeatureOn(key, fallback = true) {
    const f = FF.Storage?.getState?.()?.settings?.features;
    if (!f || typeof f[key] === 'undefined') return fallback;
    return Boolean(f[key]);
  }

  function clampDt(now, last) {
    return Math.min(0.1, Math.max(0.001, (Number(now || 0) - Number(last || 0)) / 1000));
  }

  function getPerfProfile() {
    initBatteryMonitor();
    const saverEnabled = isFeatureOn('batterySaver', true);
    const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
    const lowPower = saverEnabled && (lowCores || batteryLow);
    return {
      lowPower,
      batteryLow,
      lowCores,
      maxDpr: 1.5,
      dpr: Math.min(1.5, window.devicePixelRatio || 1),
      fbmOctaves: lowPower ? 3 : 5,
      targetFps: lowPower ? 30 : 60,
      frameIntervalMs: lowPower ? 1000 / 30 : 1000 / 60
    };
  }

  /* -------------------- 2. Culori OKLCH True-Color Gradient Engine -------------------- */
  function applyOklchPalette(primaryHex, secondaryHex) {
    const root = document.documentElement;
    const enabled = isFeatureOn('oklchEngine', true);
    root.setAttribute('data-oklch', enabled ? 'on' : 'off');
    if (!enabled) {
      root.style.removeProperty('--nx-oklch-grad');
      root.style.removeProperty('--nx-oklch-track');
      root.style.removeProperty('--nx-oklch-glow');
      return;
    }

    const pHex = primaryHex || getComputedStyle(root).getPropertyValue('--accent-primary').trim() || '#C8B48E';
    const sHex = secondaryHex || getComputedStyle(root).getPropertyValue('--accent-secondary').trim() || '#4D9E81';

    try {
      const c = window.culori;
      if (c && typeof c.oklch === 'function' && typeof c.formatCss === 'function') {
        const p = c.oklch(pHex) || { mode: 'oklch', l: 0.76, c: 0.08, h: 80 };
        const s = c.oklch(sHex) || { mode: 'oklch', l: 0.65, c: 0.1, h: 165 };
        const mid = {
          mode: 'oklch',
          l: Math.min(0.88, ((p.l || 0.7) + (s.l || 0.65)) * 0.52),
          c: Math.min(0.22, ((p.c || 0.08) + (s.c || 0.08)) * 0.58),
          h: (((p.h || 60) + (s.h || 160)) * 0.5) % 360
        };
        const c1 = c.formatCss({ mode: 'oklch', l: p.l ?? 0.75, c: p.c ?? 0.1, h: p.h ?? 75 });
        const c2 = c.formatCss(mid);
        const c3 = c.formatCss({ mode: 'oklch', l: s.l ?? 0.65, c: s.c ?? 0.1, h: s.h ?? 160 });
        const glow = c.formatCss({ mode: 'oklch', l: Math.min(0.85, (p.l ?? 0.75) + 0.06), c: p.c ?? 0.12, h: p.h ?? 75, alpha: 0.28 });
        const lightCanvas = c.formatCss({ mode: 'oklch', l: 0.968, c: Math.min(0.014, (p.c ?? 0.05) * 0.16), h: p.h ?? 240 });
        const lightCard = c.formatCss({ mode: 'oklch', l: 0.992, c: Math.min(0.006, (p.c ?? 0.04) * 0.08), h: p.h ?? 240, alpha: 0.88 });
        root.style.setProperty('--nx-oklch-grad', `linear-gradient(135deg, ${c1}, ${c2}, ${c3})`);
        root.style.setProperty('--nx-oklch-track', `linear-gradient(90deg, ${c1}, ${c3})`);
        root.style.setProperty('--nx-oklch-glow', glow);
        root.style.setProperty('--nx-light-canvas', lightCanvas);
        root.style.setProperty('--nx-light-card', lightCard);
        root.style.setProperty('--nx-light-shadow', 'rgba(15, 23, 42, 0.08)');
        return;
      }
    } catch (_) {}

    root.style.setProperty('--nx-oklch-grad', `linear-gradient(135deg, ${pHex}, ${sHex})`);
    root.style.setProperty('--nx-oklch-track', `linear-gradient(90deg, ${pHex}, ${sHex})`);
    root.style.setProperty('--nx-oklch-glow', pHex);
    root.style.setProperty('--nx-light-canvas', '#F3F5FA');
    root.style.setProperty('--nx-light-card', 'rgba(255, 255, 255, 0.88)');
    root.style.setProperty('--nx-light-shadow', 'rgba(15, 23, 42, 0.08)');
  }

  /* -------------------- 3. Canvas-Confetti & Matter.js Coin Tumble -------------------- */
  let activeCoinCleanup = null;

  function spawnCoinTumble(count = 14) {
    if (!isFeatureOn('physicsEngine', true)) return;
    if (!window.Matter) return;
    if (activeCoinCleanup) activeCoinCleanup();

    const { Engine, World, Bodies, Body } = window.Matter;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const W = window.innerWidth;
    const H = window.innerHeight;

    const canvas = document.createElement('canvas');
    canvas.className = 'nx-coin-canvas';
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:99990;';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const engine = Engine.create({ gravity: { x: 0, y: 1.35 } });
    const floor = Bodies.rectangle(W / 2, H + 28, W * 2, 56, { isStatic: true, restitution: 0.62 });
    const wallL = Bodies.rectangle(-25, H / 2, 50, H * 2, { isStatic: true });
    const wallR = Bodies.rectangle(W + 25, H / 2, 50, H * 2, { isStatic: true });
    World.add(engine.world, [floor, wallL, wallR]);

    const coins = [];
    const safeCount = Math.min(18, Math.max(6, Number(count) || 12));
    for (let i = 0; i < safeCount; i++) {
      const r = 11 + (i % 4) * 2.5;
      const body = Bodies.circle(
        W * (0.18 + Math.random() * 0.64),
        -30 - Math.random() * 140,
        r,
        { restitution: 0.66, friction: 0.12, density: 0.004 }
      );
      Body.setVelocity(body, { x: (Math.random() - 0.5) * 8, y: 2 + Math.random() * 4 });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.35);
      coins.push({ body, r });
      World.add(engine.world, body);
    }

    let rafId = 0;
    let last = performance.now();
    const start = last;
    let disposed = false;

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      try { World.clear(engine.world, false); Engine.clear(engine); } catch (_) {}
      canvas.remove();
      if (activeCoinCleanup === cleanup) activeCoinCleanup = null;
    };
    activeCoinCleanup = cleanup;

    const tick = (now) => {
      if (disposed) return;
      const elapsed = now - start;
      if (elapsed > 2900) {
        cleanup();
        return;
      }
      const dt = clampDt(now, last);
      last = now;
      Engine.update(engine, dt * 1000);

      ctx.clearRect(0, 0, W, H);
      const fade = elapsed > 2300 ? Math.max(0, 1 - (elapsed - 2300) / 600) : 1;
      ctx.globalAlpha = fade;

      for (let i = 0; i < coins.length; i++) {
        const { body, r } = coins[i];
        ctx.save();
        ctx.translate(body.position.x, body.position.y);
        ctx.rotate(body.angle);
        const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
        grad.addColorStop(0, '#FFF1B8');
        grad.addColorStop(0.55, '#D4AF37');
        grad.addColorStop(1, '#7A5C18');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 240, 180, 0.7)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }

  function celebrate(kind = 'pr', origin = { x: 0.5, y: 0.6 }) {
    if (isFeatureOn('confettiFx', true) && typeof window.confetti === 'function') {
      const th = FF.Themes?.getTheme?.() || { dot: '#C8B48E', sec: '#4D9E81' };
      const colors = [th.dot || '#C8B48E', th.sec || '#4D9E81', '#F5E6C4', '#FFFFFF'];
      try {
        window.confetti({
          particleCount: kind === 'boss' ? 70 : 45,
          spread: kind === 'boss' ? 85 : 64,
          origin,
          colors,
          disableForReducedMotion: true
        });
      } catch (_) {}
    }
    if (isFeatureOn('physicsEngine', true)) {
      spawnCoinTumble(kind === 'boss' ? 16 : 10);
    }
  }

  /* -------------------- 4. 3D Spatial Audio & Zen Focus Soundscapes -------------------- */
  let spatialCtx = null;
  let activeSoundscape = { mode: 'off', nodes: [], timer: null };

  const SOUNDSCAPES = [
    { id: 'off', label: 'Off' },
    { id: 'rain', label: 'Binaural Rain' },
    { id: 'station', label: 'Station Hum' },
    { id: 'vinyl', label: 'Tape Vinyl' },
    { id: 'wind', label: 'Wind Tunnel' },
    { id: 'ocean', label: 'Deep Ocean' },
    { id: 'sanctuary', label: 'Calm Sanctuary' }
  ];

  function getSpatialAudioCtx() {
    const s = FF.Storage?.getState?.()?.settings;
    if (s?.soundProfile === 'silent') return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!spatialCtx) spatialCtx = new Ctx();
    if (spatialCtx.state === 'suspended') spatialCtx.resume().catch(() => {});
    return spatialCtx;
  }

  function syncHowlerVolume() {
    try {
      const s = FF.Storage?.getState?.()?.settings;
      if (window.Howler && typeof window.Howler.volume === 'function') {
        window.Howler.volume(s?.soundProfile === 'silent' ? 0 : 0.7);
      }
    } catch (_) {}
  }

  function playSpatialTap(clientX, kind = 'tap') {
    if (!isFeatureOn('spatialAudio', true)) {
      FF.Themes?.playThemeSfx?.(kind);
      return;
    }
    try {
      const ctx = getSpatialAudioCtx();
      if (!ctx) return;
      const w = Math.max(1, window.innerWidth || 390);
      const x = Number.isFinite(clientX) ? clientX : w * 0.5;
      const panVal = Math.max(-0.85, Math.min(0.85, (x / w) * 2 - 1));

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panner) panner.pan.setValueAtTime(panVal, ctx.currentTime);

      const now = ctx.currentTime;
      const freq = kind === 'check' ? 640 : (kind === 'toggle' ? 430 : 340);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.055);
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

      osc.connect(gain);
      if (panner) {
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        gain.connect(ctx.destination);
      }
      osc.start(now);
      osc.stop(now + 0.075);
    } catch (_) {}
  }

  function stopSoundscape() {
    if (activeSoundscape.timer) clearInterval(activeSoundscape.timer);
    activeSoundscape.nodes.forEach((n) => {
      try { n.stop?.(); } catch (_) {}
      try { n.disconnect?.(); } catch (_) {}
    });
    activeSoundscape = { mode: 'off', nodes: [], timer: null };
    const btn = document.getElementById('zen-soundscape-btn');
    if (btn) btn.textContent = 'Soundscape: Off';
  }

  function startSoundscape(mode = 'rain') {
    stopSoundscape();
    if (!mode || mode === 'off' || !isFeatureOn('focusSoundscapes', true)) return;
    const ctx = getSpatialAudioCtx();
    if (!ctx) return;

    const nodes = [];
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 0.8);
    master.connect(ctx.destination);
    nodes.push(master);

    const makeNoise = (pink = false) => {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (pink) {
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.950 * b2 + w * 0.048;
          data[i] = (b0 + b1 + b2 + w * 0.12) * 0.35;
        } else {
          data[i] = w * 0.25;
        }
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      return src;
    };

    if (mode === 'rain' || mode === 'ocean' || mode === 'wind') {
      const src = makeNoise(true);
      const filter = ctx.createBiquadFilter();
      filter.type = mode === 'wind' ? 'bandpass' : 'lowpass';
      filter.frequency.setValueAtTime(mode === 'ocean' ? 320 : (mode === 'wind' ? 540 : 1200), ctx.currentTime);
      filter.Q.setValueAtTime(mode === 'wind' ? 1.8 : 0.7, ctx.currentTime);
      src.connect(filter);
      filter.connect(master);
      src.start();
      nodes.push(src, filter);
    }

    if (mode === 'station' || mode === 'sanctuary' || mode === 'rain') {
      const baseFreq = mode === 'station' ? 78 : (mode === 'sanctuary' ? 174 : 200);
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      const g = ctx.createGain();
      g.gain.setValueAtTime(mode === 'rain' ? 0.16 : 0.28, ctx.currentTime);
      oscL.type = 'sine';
      oscR.type = 'sine';
      oscL.frequency.setValueAtTime(baseFreq, ctx.currentTime);
      oscR.frequency.setValueAtTime(baseFreq + (mode === 'station' ? 4 : 6), ctx.currentTime);
      oscL.connect(g);
      oscR.connect(g);
      g.connect(master);
      oscL.start();
      oscR.start();
      nodes.push(oscL, oscR, g);
    }

    if (mode === 'vinyl') {
      const src = makeNoise(false);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800, ctx.currentTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, ctx.currentTime);
      src.connect(hp);
      hp.connect(g);
      g.connect(master);
      src.start();
      nodes.push(src, hp, g);
    }

    activeSoundscape = { mode, nodes, timer: null };
    const meta = SOUNDSCAPES.find((s) => s.id === mode);
    const btn = document.getElementById('zen-soundscape-btn');
    if (btn) btn.textContent = meta ? meta.label : mode;
  }

  function cycleSoundscape() {
    const idx = SOUNDSCAPES.findIndex((s) => s.id === activeSoundscape.mode);
    const next = SOUNDSCAPES[(idx + 1) % SOUNDSCAPES.length];
    if (next.id === 'off') {
      stopSoundscape();
    } else {
      startSoundscape(next.id);
    }
    return next;
  }

  /* -------------------- 5. Offline Semantic Search & Auto Garment Tagger -------------------- */
  let transformersLoaded = false;
  let transformersPromise = null;

  function ensureTransformers() {
    if (transformersLoaded && window.transformers) return Promise.resolve(window.transformers);
    if (transformersPromise) return transformersPromise;
    transformersPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = './assets/vendor/transformers/transformers.min.js';
      script.async = true;
      script.onload = () => {
        transformersLoaded = true;
        try {
          if (window.transformers?.env) {
            window.transformers.env.allowRemoteModels = false;
            window.transformers.env.allowLocalModels = true;
            window.transformers.env.localModelPath = './assets/vendor/transformers/';
            if (window.transformers.env.backends?.onnx?.wasm) {
              window.transformers.env.backends.onnx.wasm.wasmPaths = './assets/vendor/transformers/';
            }
          }
        } catch (_) {}
        resolve(window.transformers || null);
      };
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });
    return transformersPromise;
  }

  const SYNONYMS = {
    study: ['focus', 'pomodoro', 'timer', 'zen', 'exam', 'jee', 'neet', 'gate', 'chapter', 'syllabus', 'revision', 'pyq'],
    gym: ['workout', 'fitness', 'lift', 'pr', 'bench', 'squat', 'deadlift', 'muscle', 'recovery', 'protein', 'push', 'pull'],
    habit: ['streak', 'routine', 'daily', 'discipline', 'freeze', 'mva', 'morning', 'sleep'],
    style: ['wardrobe', 'outfit', 'clothes', 'shirt', 'jacket', 'pant', 'shoe', 'lookbook', 'capsule', 'color', 'closet'],
    schedule: ['timetable', 'plan', 'calendar', 'slot', 'task', 'deadline', 'tomorrow', 'today'],
    analytics: ['stats', 'score', 'readiness', 'sleep', 'heatmap', 'report', 'recap', 'trailer', 'video'],
    settings: ['theme', 'world', 'sound', 'haptic', 'motion', 'backup', 'guide', 'tour', 'wizard', 'voice']
  };

  function expandTokens(text) {
    const base = String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    const vec = new Map();
    base.forEach((tok) => {
      vec.set(tok, (vec.get(tok) || 0) + 1);
      Object.entries(SYNONYMS).forEach(([group, words]) => {
        if (tok === group || words.includes(tok)) {
          vec.set(`_g_${group}`, (vec.get(`_g_${group}`) || 0) + 0.72);
        }
      });
    });
    return vec;
  }

  function cosineSim(vecA, vecB) {
    let dot = 0, magA = 0, magB = 0;
    vecA.forEach((v, k) => {
      magA += v * v;
      if (vecB.has(k)) dot += v * vecB.get(k);
    });
    vecB.forEach((v) => { magB += v * v; });
    if (!magA || !magB) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
  }

  function semanticSearch(query, items = []) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    const qVec = expandTokens(q);
    return items
      .map((item) => {
        const text = `${item.title || ''} ${item.sub || ''} ${item.tags || ''}`.toLowerCase();
        let score = cosineSim(qVec, expandTokens(text));
        if (text.includes(q)) score += 0.65;
        return { ...item, score };
      })
      .filter((x) => x.score > 0.14)
      .sort((a, b) => b.score - a.score);
  }

  function classifyColorName(r, g, b) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const lum = (max + min) / 2;
    if (lum < 42) return { name: 'Obsidian Black', hex: '#14161A', warmth: 'neutral' };
    if (lum > 218 && max - min < 22) return { name: 'Crisp Ivory', hex: '#F2F0EC', warmth: 'neutral' };
    if (max - min < 20) return { name: 'Slate Grey', hex: '#6E747E', warmth: 'neutral' };
    if (r > g + 35 && r > b + 35) return { name: lum < 110 ? 'Oxblood Crimson' : 'Terracotta Red', hex: '#9E3232', warmth: 'warm' };
    if (r > 165 && g > 125 && b < 110) return { name: 'Camel Gold', hex: '#C8A46B', warmth: 'warm' };
    if (b > r + 25 && b > g + 10) return { name: lum < 95 ? 'Midnight Navy' : 'Cobalt Blue', hex: '#26426E', warmth: 'cool' };
    if (g > r + 15 && g >= b) return { name: 'Olive Sage', hex: '#4E6B56', warmth: 'cool' };
    return { name: 'Earth Espresso', hex: '#5A4638', warmth: 'warm' };
  }

  function analyzeGarmentImage(imgSrc) {
    return new Promise((resolve) => {
      if (!imgSrc || !isFeatureOn('autoGarmentTag', true)) {
        resolve({ color: 'Charcoal', colorHex: '#2C3038', warmth: 'neutral', fabric: 'Cotton Knit' });
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const size = 64;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, size, size);
          const { data } = ctx.getImageData(0, 0, size, size);
          let rSum = 0, gSum = 0, bSum = 0, count = 0, variance = 0, prevL = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 40) continue;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            rSum += r; gSum += g; bSum += b; count++;
            const l = 0.299 * r + 0.587 * g + 0.114 * b;
            if (count > 1) variance += Math.abs(l - prevL);
            prevL = l;
          }
          if (!count) {
            resolve({ color: 'Charcoal', colorHex: '#2C3038', warmth: 'neutral', fabric: 'Cotton Knit' });
            return;
          }
          const rAvg = Math.round(rSum / count);
          const gAvg = Math.round(gSum / count);
          const bAvg = Math.round(bSum / count);
          const avgVar = variance / count;
          const cInfo = classifyColorName(rAvg, gAvg, bAvg);
          const fabric = avgVar > 16 ? 'Denim / Textured' : (avgVar > 9 ? 'Cotton Knit' : (bAvg > rAvg + 20 ? 'Technical Nylon' : 'Silk / Fine Weave'));
          const toHex = (n) => n.toString(16).padStart(2, '0');
          resolve({
            color: cInfo.name,
            colorHex: `#${toHex(rAvg)}${toHex(gAvg)}${toHex(bAvg)}`,
            warmth: cInfo.warmth,
            fabric
          });
        } catch (_) {
          resolve({ color: 'Charcoal', colorHex: '#2C3038', warmth: 'neutral', fabric: 'Cotton Knit' });
        }
      };
      img.onerror = () => resolve({ color: 'Charcoal', colorHex: '#2C3038', warmth: 'neutral', fabric: 'Cotton Knit' });
      img.src = imgSrc;
    });
  }

  function extractDominantPalette(imgEl) {
    try {
      if (window.ColorThief && imgEl && imgEl.complete) {
        const ct = new window.ColorThief();
        const rgb = ct.getColor(imgEl);
        const pal = ct.getPalette(imgEl, 4);
        return { dominant: rgb, palette: pal };
      }
    } catch (_) {}
    return null;
  }

  FF.Engines = {
    clampDt,
    getPerfProfile,
    applyOklchPalette,
    spawnCoinTumble,
    celebrate,
    playSpatialTap,
    syncHowlerVolume,
    startSoundscape,
    stopSoundscape,
    cycleSoundscape,
    SOUNDSCAPES,
    ensureTransformers,
    semanticSearch,
    analyzeGarmentImage,
    extractDominantPalette
  };
})();
