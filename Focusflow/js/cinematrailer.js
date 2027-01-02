/**
 * Focusflow/js/cinematrailer.js — Nexora V13.1 Blockbuster 15s Daily Recap Compiler
 * • Compiles 15-second 9:16 vertical reel (720x1280) via Canvas + MediaRecorder (.mp4/.webm + ffmpeg.wasm hook)
 * • WebAudio sub-bass drops synced to scene cuts
 * • Includes Time Conversion (Cumulative Study Hours -> Full Uninterrupted Days)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  function getRecapMetrics() {
    const st = FF.Storage?.getState?.() || {};
    const th = FF.Themes?.getTheme?.() || { name: 'Palette Pure', dot: '#C8B48E', sec: '#4D9E81', bg: '#08090C' };
    const totalStudyMins = (st.study?.sessions || []).reduce((acc, x) => acc + Number(x.durationMinutes || 0), 0);
    const totalHours = totalStudyMins / 60;
    const equivDays = totalHours / 24;
    const prCount = Object.keys(st.fitness?.prRecords || {}).length;
    const today = FF.Utils?.todayStr?.() || '';
    const habitsDone = (st.habits?.items || []).filter((h) => h.completedDates?.[today]).length;
    const score = Math.min(100, Math.round(55 + Math.min(25, totalStudyMins / 12) + Math.min(15, habitsDone * 4) + Math.min(5, prCount * 2)));

    return {
      userName: st.profile?.name || 'Commander',
      themeName: th.name,
      accent: th.dot || '#C8B48E',
      sec: th.sec || '#4D9E81',
      bg: th.bg || '#08090C',
      totalHours: totalHours.toFixed(1),
      equivDays: equivDays.toFixed(1),
      dailyScore: score,
      prCount,
      habitsDone
    };
  }

  function playSubBassDrop() {
    try {
      const st = FF.Storage?.getState?.();
      if (st?.settings?.soundProfile === 'silent') return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.65);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    } catch (_) {}
  }

  function drawRecapFrame(ctx, W, H, p, m) {
    ctx.fillStyle = m.bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial glow
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.36, 30, W * 0.5, H * 0.36, W * 0.9);
    grad.addColorStop(0, `${m.accent}33`);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = m.accent;
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(`NEXORA • ${m.themeName.toUpperCase()}`, W * 0.5, 130);

    if (p < 0.33) {
      // Scene 1: Call-Sign & Daily Score
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 54px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(m.userName.toUpperCase(), W * 0.5, H * 0.38);
      ctx.fillStyle = m.accent;
      ctx.font = '800 132px "JetBrains Mono", monospace';
      ctx.fillText(`${m.dailyScore}%`, W * 0.5, H * 0.52);
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('DAILY COMMAND READINESS', W * 0.5, H * 0.58);
    } else if (p < 0.70) {
      // Scene 2: Time Conversion Highlight
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 92px "JetBrains Mono", monospace';
      ctx.fillText(`${m.totalHours}h`, W * 0.5, H * 0.42);
      ctx.fillStyle = m.accent;
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${m.totalHours} Hours Studied`, W * 0.5, H * 0.49);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Equivalent to ${m.equivDays} Full Days of`, W * 0.5, H * 0.56);
      ctx.fillText('Absolute Uninterrupted Focus', W * 0.5, H * 0.60);
    } else {
      // Scene 3: Gym PRs & Habits Sign-off
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 46px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${m.prCount} GYM PRs • ${m.habitsDone} HABITS`, W * 0.5, H * 0.46);
      ctx.fillStyle = m.sec;
      ctx.font = '700 30px "JetBrains Mono", monospace';
      ctx.fillText('MISSION LOCKED • 100% OFFLINE', W * 0.5, H * 0.54);
    }

    // Bottom progress bar
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(60, H - 90, W - 120, 8);
    ctx.fillStyle = m.accent;
    ctx.fillRect(60, H - 90, (W - 120) * p, 8);
  }

  async function compile(onProgress) {
    const m = getRecapMetrics();
    const W = 720;
    const H = 1280;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const mimeTypes = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const supportedMime = typeof MediaRecorder !== 'undefined'
      ? mimeTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
      : '';

    const durMs = 15000;
    const startTs = performance.now();
    let lastTs = startTs;
    let dropped2 = false;
    let dropped3 = false;
    playSubBassDrop();

    if (!supportedMime || !canvas.captureStream) {
      // Clean deterministic fallback preview frame
      drawRecapFrame(ctx, W, H, 0.5, m);
      onProgress?.(100);
      return { url: canvas.toDataURL('image/png'), ext: 'png', metrics: m };
    }

    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: supportedMime, videoBitsPerSecond: 2_500_000 });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };

    return new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: supportedMime });
        const ext = supportedMime.includes('mp4') ? 'mp4' : 'webm';
        resolve({ url: URL.createObjectURL(blob), ext, metrics: m, blob });
      };
      recorder.start(250);

      const step = (now) => {
        FF.Engines?.clampDt?.(now, lastTs);
        lastTs = now;
        const p = Math.min(1, (now - startTs) / durMs);
        if (p >= 0.33 && !dropped2) { dropped2 = true; playSubBassDrop(); }
        if (p >= 0.70 && !dropped3) { dropped3 = true; playSubBassDrop(); }
        drawRecapFrame(ctx, W, H, p, m);
        onProgress?.(Math.round(p * 100));
        if (p < 1) {
          requestAnimationFrame(step);
        } else {
          try { recorder.stop(); } catch (_) { resolve(null); }
        }
      };
      requestAnimationFrame(step);
    });
  }

  function triggerBlobDownload(blob, filename) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (_) {}
      }, 2000);
      return;
    } catch (_) {}

    // Fallback: Data URI download for WebViews that restrict blob: <a download>
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (!reader.result) return;
        const a = document.createElement('a');
        a.href = String(reader.result);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { try { document.body.removeChild(a); } catch (_) {} }, 1500);
      };
      reader.readAsDataURL(blob);
    } catch (_) {}
  }

  function open() {
    const m = getRecapMetrics();
    const html = `
      <div class="nx-recap-modal">
        <div class="nx-recap-preview" id="nx-recap-preview-box" style="display:flex;justify-content:center;">
          <canvas id="nx-recap-preview-cvs" width="360" height="640" style="width:180px;height:320px;border-radius:16px;border:1px solid var(--glass-border);background:${m.bg};"></canvas>
          <video id="nx-recap-video" class="hidden" controls autoplay playsinline loop style="width:190px;height:338px;border-radius:16px;border:1px solid var(--glass-border);background:#000;object-fit:cover;"></video>
        </div>
        <div class="nx-recap-stats">
          <div class="badge accent">9:16 VERTICAL REEL • IN-APP PREVIEW</div>
          <p class="tiny-note" style="margin-top:0.45rem;"><strong>${m.totalHours} Hours Studied</strong> — Equivalent to <strong>${m.equivDays} Full Days</strong> of Absolute Uninterrupted Focus.</p>
          <p class="tiny-note">Daily Score: <strong>${m.dailyScore}%</strong> • Gym PRs: <strong>${m.prCount}</strong></p>
        </div>
        <div style="display:flex;gap:0.6rem;justify-content:center;flex-wrap:wrap;margin-top:0.85rem;">
          <button type="button" id="nx-recap-compile-btn" class="btn btn-primary">Preview 15s Reel</button>
          <button type="button" id="nx-recap-download-btn" class="btn btn-ghost hidden">Download Video</button>
        </div>
        <div id="nx-recap-status" class="tiny-note" style="text-align:center;margin-top:0.55rem;">Tap Preview to watch your 15s reel in-app. Downloading is optional.</div>
      </div>`;

    let compiledResult = null;

    FF.Utils?.openModal?.({
      title: '15s Daily Recap Preview',
      bodyHtml: html,
      onOpen: () => {
        const pCvs = document.getElementById('nx-recap-preview-cvs');
        const vidEl = document.getElementById('nx-recap-video');
        const btn = document.getElementById('nx-recap-compile-btn');
        const dlBtn = document.getElementById('nx-recap-download-btn');
        const statusEl = document.getElementById('nx-recap-status');

        if (pCvs) {
          const pCtx = pCvs.getContext('2d');
          pCtx.save();
          pCtx.scale(0.5, 0.5);
          drawRecapFrame(pCtx, 720, 1280, 0.45, m);
          pCtx.restore();
        }

        btn?.addEventListener('click', async () => {
          btn.disabled = true;
          btn.textContent = 'Generating Preview...';
          dlBtn?.classList.add('hidden');
          const res = await compile((pct) => {
            if (statusEl) statusEl.textContent = `Rendering 9:16 In-App Preview: ${pct}%`;
          });
          compiledResult = res;
          if (res?.url && res.ext !== 'png' && vidEl) {
            pCvs?.classList.add('hidden');
            vidEl.classList.remove('hidden');
            vidEl.src = res.url;
            vidEl.play?.().catch(() => {});
            dlBtn?.classList.remove('hidden');
            dlBtn.textContent = `Download .${res.ext.toUpperCase()} (Optional)`;
            if (statusEl) statusEl.textContent = 'Playing in-app preview. Tap Download Video if you want to save a copy.';
            FF.Utils?.showToast?.('15s Daily Recap Ready to Watch');
          } else if (res?.url) {
            dlBtn?.classList.remove('hidden');
            dlBtn.textContent = 'Download Snapshot';
            if (statusEl) statusEl.textContent = 'Preview ready.';
          } else if (statusEl) {
            statusEl.textContent = 'Video preview unavailable on this device.';
          }
          btn.disabled = false;
          btn.textContent = 'Replay / Re-Compile';
        });

        dlBtn?.addEventListener('click', async () => {
          if (!compiledResult?.blob && !compiledResult?.url) return;
          const filename = `nexora-recap-${FF.Utils?.todayStr?.() || 'today'}.${compiledResult.ext || 'webm'}`;
          if (compiledResult.blob) {
            triggerBlobDownload(compiledResult.blob, filename);
            FF.Utils?.showToast?.(`Downloading ${filename}`);
          } else {
            const a = document.createElement('a');
            a.href = compiledResult.url;
            a.download = filename;
            a.click();
          }
        });
      },
      onClose: () => {
        if (compiledResult?.url && compiledResult.url.startsWith('blob:')) {
          try { URL.revokeObjectURL(compiledResult.url); } catch (_) {}
        }
      }
    });
  }

  FF.CinemaTrailer = { open, compile, getRecapMetrics };
})();
