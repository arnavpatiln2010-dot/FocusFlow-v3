/**
 * Focusflow/js/study.js — Nexora V10.19 Deep Focus & Study Cockpit
 * • Triggers 21-theme cinematic launch sequences on fresh start & Zen launch
 * • Animates timer gauge emerging forward out of clearing smoke/effects (.nx-timer-emerge)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const S = () => FF.Storage;
  const U = () => FF.Utils;
  const T = () => window.NexoraThemes;
  const M = () => FF.Media;
  const esc = (s) => (U()?.escapeHtml ? U().escapeHtml(s) : String(s ?? ''));
  const todayStr = () => (U()?.todayStr ? U().todayStr() : new Date().toISOString().slice(0, 10));

  let tickIv = null;
  let shouldEmergeNextRender = false;

  function fmtMMSS(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function fmtHrsMins(mins) {
    const m = Math.max(0, Math.round(Number(mins || 0)));
    return `${Math.floor(m / 60)}h ${m % 60}m`;
  }

  function ensureTimerLoop() {
    clearInterval(tickIv);
    tickIv = null;
    const t = S()?.getState?.()?.study?.timer;
    if (!t || t.status !== 'running') return;

    tickIv = setInterval(() => {
      const st = S().getState();
      const cur = st.study?.timer;
      if (!cur || cur.status !== 'running') {
        clearInterval(tickIv);
        tickIv = null;
        return;
      }
      const rem = cur.endTimestamp
        ? Math.max(0, Math.ceil((cur.endTimestamp - Date.now()) / 1000))
        : Math.max(0, (cur.remainingSeconds || 0) - 1);

      if (rem <= 0) {
        completeCurrentPhase();
        return;
      }
      S().updateState((s) => { s.study.timer.remainingSeconds = rem; }, true);

      const clockEl = document.getElementById('study-live-clock');
      if (clockEl) clockEl.textContent = fmtMMSS(rem);
      const gaugeSlot = document.getElementById('study-gauge-slot');
      if (gaugeSlot && T()?.renderGauge) {
        const total = Math.max(60, (cur.phase === 'break' ? st.study.breakDurationMinutes : st.study.studyDurationMinutes) * 60);
        const meta = T()?.getMeta?.() || {};
        gaugeSlot.innerHTML = T().renderGauge(Math.min(100, ((total - rem) / total) * 100), {
          size: 168,
          centerText: fmtMMSS(rem),
          subText: cur.phase === 'study' ? (meta.focus || 'DEEP FOCUS') : (meta.rest || 'BREAK')
        });
      }
    }, 1000);
  }

  function syncStudyAppBlocker(active, endTimestamp = 0) {
    try {
      const st = S()?.getState?.();
      const enabled = st?.settings?.features?.autoAppBlocker !== false && st?.study?.distraction?.appBlockingEnabled !== false;
      const blocked = st?.study?.distraction?.blockedApps || [];
      if (active && enabled && blocked.length > 0) {
        FF.Native?.startAppBlocker?.(blocked, endTimestamp);
      } else {
        FF.Native?.stopAppBlocker?.();
      }
    } catch (_) {}
  }

  function completeCurrentPhase() {
    clearInterval(tickIv);
    tickIv = null;
    syncStudyAppBlocker(false);
    const st = S().getState();
    const cur = st.study?.timer;
    if (!cur) return;

    if (cur.phase === 'study') {
      const mins = Math.max(1, Number(st.study.studyDurationMinutes || 25));
      S().updateState((s) => {
        s.study.sessions = s.study.sessions || [];
        s.study.sessions.unshift({
          id: U().uid('sess'),
          date: todayStr(),
          durationMinutes: mins,
          subject: cur.subject || 'Deep Focus',
          completedAt: Date.now()
        });
        s.study.timer.phase = 'break';
        s.study.timer.status = 'idle';
        s.study.timer.endTimestamp = null;
        s.study.timer.remainingSeconds = Math.max(1, Number(s.study.breakDurationMinutes || 5)) * 60;
      });
      S().addXP(mins * 2);
      T()?.playThemeSfx?.('check');
      U().haptic?.(20);
      U().showToast(`Session logged (+${mins}m)`);
    } else {
      S().updateState((s) => {
        s.study.timer.phase = 'study';
        s.study.timer.status = 'idle';
        s.study.timer.endTimestamp = null;
        s.study.timer.remainingSeconds = Math.max(1, Number(s.study.studyDurationMinutes || 25)) * 60;
      });
      U().showToast('Break complete — ready to focus');
    }
    FF.App?.renderLiveFocusPill?.();
    render();
  }

  function startTimer(opts = {}) {
    let endTs = 0;
    let phase = 'study';
    S().updateState((s) => {
      const cur = s.study.timer;
      if (cur.status === 'running') { endTs = cur.endTimestamp || 0; phase = cur.phase; return; }
      const baseSec = cur.remainingSeconds > 0
        ? cur.remainingSeconds
        : Math.max(1, (cur.phase === 'break' ? s.study.breakDurationMinutes : s.study.studyDurationMinutes) || 25) * 60;
      cur.remainingSeconds = baseSec;
      cur.status = 'running';
      cur.endTimestamp = Date.now() + baseSec * 1000;
      endTs = cur.endTimestamp;
      phase = cur.phase;
    });
    if (opts.emerge) shouldEmergeNextRender = true;
    else T()?.playThemeSfx?.('tap');
    ensureTimerLoop();
    if (phase === 'study') syncStudyAppBlocker(true, endTs);
    FF.VoiceAssistant?.startStudyCompanion?.();
    FF.App?.renderLiveFocusPill?.();
    render();
  }

  function pauseTimer() {
    clearInterval(tickIv);
    tickIv = null;
    syncStudyAppBlocker(false);
    S().updateState((s) => {
      const cur = s.study.timer;
      if (cur.status !== 'running') return;
      const rem = cur.endTimestamp ? Math.max(0, Math.ceil((cur.endTimestamp - Date.now()) / 1000)) : cur.remainingSeconds;
      cur.remainingSeconds = rem;
      cur.status = 'paused';
      cur.endTimestamp = null;
    });
    T()?.playThemeSfx?.('tap');
    FF.VoiceAssistant?.stopStudyCompanion?.();
    FF.App?.renderLiveFocusPill?.();
    render();
  }

  function resetTimer() {
    clearInterval(tickIv);
    tickIv = null;
    syncStudyAppBlocker(false);
    S().updateState((s) => {
      s.study.timer.phase = 'study';
      s.study.timer.status = 'idle';
      s.study.timer.endTimestamp = null;
      s.study.timer.remainingSeconds = Math.max(1, Number(s.study.studyDurationMinutes || 25)) * 60;
    });
    FF.VoiceAssistant?.stopStudyCompanion?.();
    FF.App?.renderLiveFocusPill?.();
    render();
  }

  function applyPreset(studyMins, breakMins) {
    clearInterval(tickIv);
    tickIv = null;
    S().updateState((s) => {
      s.study.studyDurationMinutes = studyMins;
      s.study.breakDurationMinutes = breakMins;
      s.study.timer.phase = 'study';
      s.study.timer.status = 'idle';
      s.study.timer.endTimestamp = null;
      s.study.timer.remainingSeconds = studyMins * 60;
    });
    T()?.playThemeSfx?.('tap');
    FF.App?.renderLiveFocusPill?.();
    render();
  }

  function openLogBlockModal() {
    U().openModal({
      title: 'Log Study Block',
      bodyHtml: `
        <form id="st-log-form" class="stack-sm">
          <div class="form-group"><label class="form-label" for="st-l-subj">Subject / Topic</label><input id="st-l-subj" class="input-field" placeholder="e.g. Physics • Mechanics" required></div>
          <div class="form-row">
            <div class="form-group"><label class="form-label" for="st-l-mins">Duration (mins)</label><input id="st-l-mins" type="number" min="5" max="480" class="input-field" value="50" required></div>
            <div class="form-group"><label class="form-label" for="st-l-date">Date</label><input id="st-l-date" type="date" class="input-field" value="${todayStr()}"></div>
          </div>
          <button type="submit" class="btn btn-primary">Save Block</button>
        </form>`,
      onOpen: (body) => {
        body.querySelector('#st-log-form').onsubmit = (e) => {
          e.preventDefault();
          const mins = Math.max(5, Number(body.querySelector('#st-l-mins').value) || 50);
          const subj = body.querySelector('#st-l-subj').value.trim() || 'Study Session';
          const date = body.querySelector('#st-l-date').value || todayStr();
          S().updateState((s) => {
            s.study.sessions = s.study.sessions || [];
            s.study.sessions.unshift({ id: U().uid('sess'), date, durationMinutes: mins, subject: subj, completedAt: Date.now() });
          });
          S().addXP(mins * 2);
          U().closeModal();
          U().showToast(`Logged ${mins}m`);
          render();
        };
      }
    });
  }

  function syncTimerOnLoad() {
    const t = S()?.getState?.()?.study?.timer;
    if (!t || t.status !== 'running') return;
    if (t.endTimestamp && t.endTimestamp <= Date.now()) {
      completeCurrentPhase();
    } else {
      ensureTimerLoop();
    }
  }

  function render() {
    const root = document.getElementById('view-study');
    if (!root) return;

    const st = S().getState();
    const study = st.study || {};
    const t = study.timer || { phase: 'study', status: 'idle', remainingSeconds: (study.studyDurationMinutes || 50) * 60 };
    const meta = T()?.getMeta?.() || {};
    const today = todayStr();

    const targetMins = Math.max(30, Number(study.dailyTargetMinutes || 360));
    const sessionsToday = (study.sessions || []).filter((x) => x.date === today);
    const studiedMins = sessionsToday.reduce((a, b) => a + Number(b.durationMinutes || 0), 0);
    const remainingMins = Math.max(0, targetMins - studiedMins);
    const goalPct = Math.min(100, Math.round((studiedMins / targetMins) * 100));

    const studyPreset = Number(study.studyDurationMinutes || 50);
    const breakPreset = Number(study.breakDurationMinutes || 10);
    const phaseTotalSec = Math.max(60, (t.phase === 'break' ? breakPreset : studyPreset) * 60);
    const timerPct = Math.min(100, Math.max(0, ((phaseTotalSec - (t.remainingSeconds || 0)) / phaseTotalSec) * 100));
    const isRunning = t.status === 'running';
    const emergeCls = shouldEmergeNextRender ? 'nx-timer-emerge' : '';
    shouldEmergeNextRender = false;

    root.innerHTML = `
      <div class="section-header">
        <div class="section-title-row">
          <h2 class="section-title">Deep Focus &amp; Study</h2>
          <div class="section-theme-stripe"></div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="st-log-btn">+ Log Block</button>
      </div>

      <div class="grid-2" style="margin-bottom:0.78rem;">
        <div class="glass-card card-pad stack-sm">
          ${T()?.renderCardProps?.(undefined, 'st_kpi_1') || ''}
          <span class="form-label">Daily Target</span>
          <strong style="font-family:var(--font-mono);font-size:1.35rem;">${(targetMins / 60).toFixed(1)}h</strong>
          <span class="tiny-note tabular-nums">${targetMins} mins planned</span>
        </div>
        <div class="glass-card card-pad stack-sm">
          ${T()?.renderCardProps?.(undefined, 'st_kpi_2') || ''}
          <span class="form-label" style="color:var(--accent-tertiary);">Studied Today</span>
          <strong style="font-family:var(--font-mono);font-size:1.35rem;color:var(--accent-tertiary);">${fmtHrsMins(studiedMins)}</strong>
          <span class="tiny-note tabular-nums">${goalPct}% of goal</span>
        </div>
        <div class="glass-card card-pad stack-sm">
          ${T()?.renderCardProps?.(undefined, 'st_kpi_3') || ''}
          <span class="form-label">Remaining</span>
          <strong style="font-family:var(--font-mono);font-size:1.35rem;">${fmtHrsMins(remainingMins)}</strong>
          <span class="tiny-note">To hit baseline</span>
        </div>
        <div class="glass-card card-pad stack-sm">
          ${T()?.renderCardProps?.(undefined, 'st_kpi_4') || ''}
          <span class="form-label">Sessions</span>
          <strong style="font-family:var(--font-mono);font-size:1.35rem;">${sessionsToday.length}</strong>
          <span class="tiny-note">${goalPct}% daily progress</span>
        </div>
      </div>

      <div class="glass-card card-pad stack-md" style="margin-bottom:0.78rem;align-items:center;text-align:center;">
        ${T()?.renderCardProps?.(undefined, 'st_timer') || ''}
        <div class="flex-between" style="width:100%;">
          <span class="badge-pill">${esc(t.phase === 'break' ? (meta.rest || 'BREAK') : (meta.focus || 'DEEP FOCUS'))} • ${esc(t.status.toUpperCase())}</span>
          <span class="tiny-note tabular-nums">${goalPct}% today</span>
        </div>
        <div style="width:100%;">${T()?.renderBar?.(goalPct) || ''}</div>

        <div id="study-gauge-slot" class="${emergeCls}">
          ${T()?.renderGauge?.(timerPct, {
            size: 168,
            centerText: fmtMMSS(t.remainingSeconds),
            subText: t.phase === 'break' ? (meta.rest || 'BREAK') : (meta.focus || 'DEEP FOCUS')
          }) || `<div id="study-live-clock" style="font-family:var(--font-mono);font-size:2.8rem;font-weight:800;">${fmtMMSS(t.remainingSeconds)}</div>`}
        </div>

        <div class="chip-group" style="justify-content:center;">
          <button type="button" class="chip-btn ${studyPreset === 25 && breakPreset === 5 ? 'active' : ''}" data-st-preset="25,5">25 / 5</button>
          <button type="button" class="chip-btn ${studyPreset === 50 && breakPreset === 10 ? 'active' : ''}" data-st-preset="50,10">50 / 10</button>
          <button type="button" class="chip-btn ${studyPreset === 90 && breakPreset === 15 ? 'active' : ''}" data-st-preset="90,15">90 / 15</button>
        </div>

        <div class="grid-3" style="width:100%;">
          <button type="button" class="btn btn-primary" id="st-toggle-btn">${isRunning ? 'Pause' : esc(meta.focusBtn || 'Start Focus')}</button>
          <button type="button" class="btn btn-ghost" id="st-zen-btn">Zen Mode</button>
          <button type="button" class="btn btn-ghost" id="st-reset-btn">Reset</button>
        </div>
      </div>

      <div class="glass-card card-pad stack-sm" style="margin-bottom:0.78rem;">
        <div class="flex-between">
          <div>
            <strong style="font-size:1.05rem;">Offline PDF Reader</strong>
            <div class="tiny-note">Study textbooks &amp; notes directly inside Nexora (cached locally).</div>
          </div>
          <label class="btn btn-primary btn-sm" style="cursor:pointer;" for="st-pdf-inp">+ Open PDF<input type="file" id="st-pdf-inp" accept="application/pdf" class="hidden"></label>
        </div>
        <div class="tiny-note" id="st-pdf-status">Small PDFs (≤10 MB) are cached offline in NexoraDB.</div>
      </div>

      <div class="glass-card card-pad stack-sm">
        <strong style="font-size:1.05rem;">Target &amp; Timer Settings</strong>
        <form id="st-settings-form" class="stack-sm">
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="st-cfg-target">Daily Target (Hours)</label>
              <input id="st-cfg-target" type="number" step="0.5" min="1" max="16" class="input-field" value="${(targetMins / 60).toFixed(1)}">
            </div>
            <div class="form-group">
              <label class="form-label" for="st-cfg-focus">Focus Block (Mins)</label>
              <input id="st-cfg-focus" type="number" min="5" max="180" class="input-field" value="${studyPreset}">
            </div>
          </div>
          <button type="submit" class="btn btn-sage btn-sm">Save Settings</button>
        </form>
      </div>`;

    root.querySelector('#st-log-btn').onclick = openLogBlockModal;
    root.querySelector('#st-toggle-btn').onclick = () => {
      if (isRunning) {
        pauseTimer();
      } else if (t.status === 'paused') {
        startTimer();
      } else {
        T()?.playLaunchSequence?.(() => startTimer({ emerge: true }));
      }
    };
    root.querySelector('#st-zen-btn').onclick = () => {
      if (!isRunning && t.status === 'idle') {
        T()?.playLaunchSequence?.(() => {
          startTimer({ emerge: true });
          FF.App?.enterZen?.();
        });
      } else {
        if (!isRunning) startTimer();
        FF.App?.enterZen?.();
      }
    };
    root.querySelector('#st-reset-btn').onclick = resetTimer;

    root.querySelectorAll('[data-st-preset]').forEach((b) => {
      b.onclick = () => {
        const [sm, bm] = b.dataset.stPreset.split(',').map(Number);
        applyPreset(sm, bm);
      };
    });

    root.querySelector('#st-pdf-inp').onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const stEl = root.querySelector('#st-pdf-status');
      if (stEl) stEl.textContent = `Loaded: ${f.name} (${(f.size / (1024 * 1024)).toFixed(1)} MB)`;
      if (f.size <= 10 * 1024 * 1024 && M()?.savePdf) {
        const r = new FileReader();
        r.onload = () => M().savePdf(U().uid('pdf'), f.name, r.result).then(() => U().showToast('PDF cached offline')).catch(() => {});
        r.readAsDataURL(f);
      }
    };

    root.querySelector('#st-settings-form').onsubmit = (e) => {
      e.preventDefault();
      const hrs = Math.max(0.5, Math.min(16, Number(root.querySelector('#st-cfg-target').value) || 6));
      const fMins = Math.max(5, Math.min(180, Number(root.querySelector('#st-cfg-focus').value) || 50));
      S().updateState((s) => {
        s.study.dailyTargetMinutes = Math.round(hrs * 60);
        s.study.studyDurationMinutes = fMins;
        if (s.study.timer.status !== 'running') s.study.timer.remainingSeconds = fMins * 60;
      });
      U().showToast('Study settings saved');
      render();
    };
  }

  FF.Study = { render, startTimer, pauseTimer, resetTimer, syncTimerOnLoad, openLogBlockModal };
})();
