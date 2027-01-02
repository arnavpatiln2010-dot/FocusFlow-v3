/**
 * Focusflow/js/cockpit.js — Nexora V13.1 Interactive Virtual Cockpit (Zen Mode)
 * • Gyroscope-linked (deviceorientation + pointer fallback) canvas inside #zen-curtain
 * • DPR strictly capped at 1.5; uses FF.Engines.clampDt & 30fps lowPower throttle
 * • F1/Porsche 15-LED RPM telemetry wheel, Kyoto water ripples & cedar leaves, Stark wireframe rings, & universal reticle
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  let canvas = null;
  let rafId = 0;
  let tiltX = 0;
  let tiltY = 0;
  let targetTiltX = 0;
  let targetTiltY = 0;
  let orientHandler = null;
  let pointerHandler = null;

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (orientHandler) { window.removeEventListener('deviceorientation', orientHandler); orientHandler = null; }
    if (pointerHandler) { window.removeEventListener('pointermove', pointerHandler); pointerHandler = null; }
    if (canvas) { canvas.remove(); canvas = null; }
  }

  function mount() {
    unmount();
    const st = FF.Storage?.getState?.();
    if (st?.settings?.features?.virtualCockpit === false) return;
    const curtain = document.getElementById('zen-curtain');
    if (!curtain) return;

    const perf = FF.Engines?.getPerfProfile?.() || { dpr: Math.min(1.5, window.devicePixelRatio || 1), lowPower: false, frameIntervalMs: 16.67 };
    const dpr = Math.min(1.5, perf.dpr || 1.5);
    const W = window.innerWidth || 390;
    const H = window.innerHeight || 844;

    canvas = document.createElement('canvas');
    canvas.className = 'nx-cockpit-canvas';
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    curtain.insertBefore(canvas, curtain.firstChild);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const theme = FF.Themes?.getTheme?.() || { id: 'none', dot: '#C8B48E', sec: '#4D9E81' };
    const id = theme.id;

    orientHandler = (e) => {
      const g = Number(e.gamma || 0);
      const b = Number(e.beta || 45) - 45;
      targetTiltX = Math.max(-1, Math.min(1, g / 35));
      targetTiltY = Math.max(-1, Math.min(1, b / 35));
    };
    pointerHandler = (e) => {
      targetTiltX = ((e.clientX / Math.max(1, W)) - 0.5) * 1.4;
      targetTiltY = ((e.clientY / Math.max(1, H)) - 0.5) * 1.4;
    };
    window.addEventListener('deviceorientation', orientHandler, { passive: true });
    window.addEventListener('pointermove', pointerHandler, { passive: true });

    const ripples = Array.from({ length: 6 }, (_, i) => ({
      x: W * (0.2 + (i * 0.14)),
      y: H * (0.3 + ((i * 23) % 50) / 100),
      r: (i * 22) % 90,
      maxR: 90 + (i % 3) * 30
    }));
    const leaves = Array.from({ length: 14 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: -12 + Math.random() * 24,
      vy: 24 + Math.random() * 28,
      rot: Math.random() * Math.PI * 2,
      sz: 4 + Math.random() * 4
    }));
    const motes = Array.from({ length: 28 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1 + Math.random() * 1.8,
      spd: 12 + Math.random() * 22,
      depth: 0.4 + Math.random() * 0.8
    }));

    let last = performance.now();
    let lastDraw = 0;
    let time = 0;

    const tick = (now) => {
      if (!canvas || !canvas.isConnected) { unmount(); return; }
      if (perf.lowPower && lastDraw && (now - lastDraw) < perf.frameIntervalMs) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastDraw = now;
      const dt = FF.Engines?.clampDt?.(now, last) ?? Math.min(0.1, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      tiltX += (targetTiltX - tiltX) * Math.min(1, dt * 6);
      tiltY += (targetTiltY - tiltY) * Math.min(1, dt * 6);

      ctx.clearRect(0, 0, W, H);
      const cx = W * 0.5 + tiltX * 26;
      const cy = H * 0.5 + tiltY * 22;

      if (id === 'f1-pitwall' || id === 'porsche-gt') {
        // F1 Steering Wheel Telemetry Cockpit + 15 Live Sweeping RPM LEDs
        ctx.save();
        ctx.translate(cx, H * 0.78 + tiltY * 14);
        ctx.rotate(tiltX * 0.14);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.roundRect(-140, -72, 280, 144, 34);
        ctx.stroke();

        const rpmPhase = 0.5 + 0.5 * Math.sin(time * 2.1);
        const activeLeds = Math.round(rpmPhase * 15);
        for (let i = 0; i < 15; i++) {
          const lx = -105 + i * 15;
          const ly = -52;
          const lit = i < activeLeds;
          const col = i < 5 ? '#22C55E' : (i < 10 ? '#EF4444' : '#3B82F6');
          ctx.fillStyle = lit ? col : 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.arc(lx, ly, lit ? 4.2 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (id === 'kyoto-bamboo') {
        // Rainy garden water ripples + falling cedar leaves
        ctx.strokeStyle = 'rgba(124, 184, 150, 0.25)';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          rp.r += dt * 36;
          if (rp.r > rp.maxR) {
            rp.r = 2;
            rp.x = Math.random() * W;
            rp.y = H * 0.25 + Math.random() * H * 0.6;
          }
          ctx.globalAlpha = Math.max(0, 1 - rp.r / rp.maxR) * 0.45;
          ctx.beginPath();
          ctx.ellipse(rp.x + tiltX * 14, rp.y + tiltY * 10, rp.r, rp.r * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = '#7CB896';
        for (let i = 0; i < leaves.length; i++) {
          const lf = leaves[i];
          lf.x += (lf.vx + tiltX * 25) * dt;
          lf.y += lf.vy * dt;
          lf.rot += dt * 1.4;
          if (lf.y > H + 10) { lf.y = -10; lf.x = Math.random() * W; }
          ctx.save();
          ctx.translate(lf.x, lf.y);
          ctx.rotate(lf.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, lf.sz * 1.6, lf.sz * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      } else if (id === 'crimson-alloy') {
        // Dark workshop rotating holographic wireframe rings
        ctx.save();
        ctx.translate(cx, cy);
        [118, 156, 198].forEach((rad, idx) => {
          ctx.save();
          ctx.rotate(time * (idx % 2 === 0 ? 0.35 : -0.25) + tiltX * 0.4);
          ctx.strokeStyle = idx === 1 ? 'rgba(212, 166, 74, 0.28)' : 'rgba(91, 169, 230, 0.26)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([14, 10, 4, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
        ctx.restore();
      } else {
        // Universal Parallax Reticle + Drifting Ambient Particles
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = theme.dot || '#C8B48E';
        ctx.globalAlpha = 0.18;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 138, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-160, 0); ctx.lineTo(-124, 0);
        ctx.moveTo(124, 0); ctx.lineTo(160, 0);
        ctx.moveTo(0, -160); ctx.lineTo(0, -124);
        ctx.moveTo(0, 124); ctx.lineTo(0, 160);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = theme.dot || '#C8B48E';
        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          m.y -= m.spd * dt;
          if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
          ctx.globalAlpha = 0.28;
          ctx.beginPath();
          ctx.arc(m.x + tiltX * 24 * m.depth, m.y + tiltY * 18 * m.depth, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }

  FF.Cockpit = { mount, unmount };
})();
