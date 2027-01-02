/**
 * Focusflow/js/eyetracker.js — Battery-Safe Burst Vision Eye & Fatigue Tracker
 * • Samples MediaPipe face_landmarker.task in short ~1.5s bursts every 25s (zero continuous camera drain)
 * • Detects gaze drift, prolonged eye closure (drowsiness), and yawns
 * • Cleanly releases camera MediaStream tracks after every burst and on exit
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  let active = false;
  let burstTimer = null;
  let landmarker = null;
  let consecutiveDriftBursts = 0;

  const BURST_INTERVAL_MS = 25 * 1000;
  const BURST_DURATION_MS = 1500;

  function showHudAlert(show, text = 'ATTENTION DRIFT DETECTED — REALIGN WITH OBJECTIVE') {
    let el = document.getElementById('nx-eye-hud-alert');
    if (!show) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'nx-eye-hud-alert';
      el.className = 'nx-eye-hud-alert glass-card';
      const curtain = document.getElementById('zen-curtain') || document.body;
      curtain.appendChild(el);
    }
    el.innerHTML = `<strong>${FF.Utils?.escapeHtml?.(text) || text}</strong>`;
  }

  async function ensureLandmarker() {
    if (landmarker) return landmarker;
    try {
      const mod = await import('../assets/mediapipe/vision_bundle.mjs');
      const { FaceLandmarker, FilesetResolver } = mod;
      const vision = await FilesetResolver.forVisionTasks('./assets/mediapipe/wasm');
      landmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: './assets/mediapipe/face_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numFaces: 1
      });
      return landmarker;
    } catch (_) {
      return null;
    }
  }

  function analyzeLandmarks(result) {
    const lm = result?.faceLandmarks?.[0];
    if (!lm || !lm.length) return { away: true, drowsy: false, yawn: false };
    const nose = lm[1];
    const leftEye = lm[33];
    const rightEye = lm[263];
    const upperLip = lm[13];
    const lowerLip = lm[14];
    const topEye = lm[159];
    const botEye = lm[145];

    const eyeMidX = (leftEye && rightEye) ? (leftEye.x + rightEye.x) * 0.5 : 0.5;
    const yawOffset = nose ? Math.abs(nose.x - eyeMidX) : 0;
    const mouthOpen = (upperLip && lowerLip) ? Math.abs(lowerLip.y - upperLip.y) : 0;
    const eyeOpen = (topEye && botEye) ? Math.abs(botEye.y - topEye.y) : 0.02;

    return {
      away: yawOffset > 0.088,
      drowsy: eyeOpen < 0.007,
      yawn: mouthOpen > 0.055
    };
  }

  async function runSingleBurst() {
    if (!active || !navigator.mediaDevices?.getUserMedia) return;
    let stream = null;
    let videoEl = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 240, height: 180 }, audio: false });
      if (!active) return;
      videoEl = document.createElement('video');
      videoEl.playsInline = true;
      videoEl.muted = true;
      videoEl.srcObject = stream;
      await videoEl.play();

      const lm = await ensureLandmarker();
      if (!active || !lm) return;

      const samples = [];
      const endTs = Date.now() + BURST_DURATION_MS;
      while (active && Date.now() < endTs) {
        if (videoEl.readyState >= 2) {
          const res = lm.detectForVideo(videoEl, performance.now());
          samples.push(analyzeLandmarks(res));
        }
        await new Promise((r) => setTimeout(r, 300));
      }

      if (!samples.length) return;
      const awayCount = samples.filter((s) => s.away).length;
      const drowsyOrYawn = samples.some((s) => s.drowsy || s.yawn);

      if (drowsyOrYawn) {
        showHudAlert(true, 'FATIGUE DETECTED — HYDRATE OR TAKE A 5M BREATHER');
        FF.VoiceAssistant?.warnDistraction?.('fatigue detected');
      } else if (awayCount >= Math.ceil(samples.length * 0.75)) {
        consecutiveDriftBursts++;
        if (consecutiveDriftBursts >= 2) {
          showHudAlert(true);
          FF.Utils?.haptic?.(30);
          FF.VoiceAssistant?.warnDistraction?.('looking away');
        }
      } else {
        consecutiveDriftBursts = 0;
        showHudAlert(false);
      }
    } catch (_) {
    } finally {
      if (stream) stream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
      if (videoEl) { try { videoEl.srcObject = null; } catch (_) {} }
    }
  }

  async function start() {
    const st = FF.Storage?.getState?.();
    if (st?.settings?.features?.eyeTracker !== true) return false;
    if (active) return true;
    active = true;
    consecutiveDriftBursts = 0;

    setTimeout(() => { if (active) runSingleBurst(); }, 3500);
    burstTimer = setInterval(() => {
      if (active) runSingleBurst();
    }, BURST_INTERVAL_MS);
    return true;
  }

  function stop() {
    active = false;
    if (burstTimer) { clearInterval(burstTimer); burstTimer = null; }
    consecutiveDriftBursts = 0;
    showHudAlert(false);
  }

  FF.EyeTracker = { start, stop, isActive: () => active };
})();
