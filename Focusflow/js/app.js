/**
 * Focusflow/js/app.js — Nexora V10.21 Orchestrator
 * • Cached-rect 60fps GPU translate3d Home widget drag + 1-tap nudge + centered SVG ×
 * • Floating mini-timer auto-hides while on Study tab (shows on all other tabs)
 * • Stealth/Panic:
 *   - First time: type "stealth mode" in Smart Typer to set a 6-digit PIN
 *   - After setup: type the set 6-digit PIN in Smart Typer to open Stealth Settings & Vault
 *   - 1 swipe + double tap on header locks immediately
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const S = () => window.FF?.Storage;
  const M = () => window.FF?.Media;
  const U = () => window.FF?.Utils;
  const T = () => window.NexoraThemes;
  const esc = (s) => (U()?.escapeHtml ? U().escapeHtml(s) : String(s ?? ''));
  const todayStr = () => (U()?.todayStr ? U().todayStr() : new Date().toISOString().slice(0, 10));

  const PIN_LEN = 6;
  const WIDGET_SIZES = [
    { key: '2x1', label: '2×1', cls: 'bento-2x1', isFull: false, compact: true },
    { key: '2x2', label: '2×2', cls: 'bento-2x2', isFull: false, compact: true },
    { key: '4x1', label: '4×1', cls: 'bento-4x1', isFull: true, compact: false },
    { key: '4x2', label: '4×2', cls: 'bento-4x2', isFull: true, compact: false }
  ];

  const SVG_X = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  const SVG_GRIP = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><circle cx="9" cy="7" r="1.5"/><circle cx="15" cy="7" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="17" r="1.5"/><circle cx="15" cy="17" r="1.5"/></svg>';
  const SVG_PREV = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const SVG_NEXT = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';

  let editHomeMode = false;
  let stealthUnlocked = false;
  let isPickingExternalFile = false;
  let filePickerResetTimer = null;
  let miniTimerIv = null;
  let bootComplete = false;

  let pinBuffer = '';
  let pinMode = null;
  let pinDraftHash = '';
  let pinOnSuccess = null;
  let pinOnCancel = null;

  function showBootError(err) {
    try {
      const box = document.getElementById('nx-boot-error');
      const msg = document.getElementById('nx-boot-error-msg');
      const retry = document.getElementById('nx-boot-retry-btn');
      if (msg) msg.textContent = String(err?.message || err || 'Startup error detected.');
      if (box) box.classList.remove('hidden');
      if (retry && !retry.dataset.bound) {
        retry.dataset.bound = '1';
        retry.onclick = () => {
          try {
            localStorage.setItem('nexora_concept', 'none');
            localStorage.setItem('nexora_motion', 'calm');
            S()?.updateState?.((st) => { st.settings.conceptTheme = 'none'; st.settings.motionSpeed = 'calm'; }, true);
          } catch (_) {}
          location.reload();
        };
      }
    } catch (_) {}
  }

  window.addEventListener('error', (e) => {
    S()?.logError?.('window.error', e?.error || e?.message);
    if (!bootComplete) showBootError(e?.error || e?.message);
  });
  window.addEventListener('unhandledrejection', (e) => {
    S()?.logError?.('unhandledrejection', e?.reason);
  });

  function hideAllBlockingOverlays() {
    ['nx-launch-stage', 'nx-fx-transition', 'zen-curtain', 'pin-lock-overlay', 'modal-backdrop', 'more-sheet-backdrop', 'ff-glass-picker-backdrop']
      .forEach((id) => document.getElementById(id)?.classList.add('hidden'));
  }

  function markPickingExternalFile(durationMs = 25000) {
    isPickingExternalFile = true;
    clearTimeout(filePickerResetTimer);
    filePickerResetTimer = setTimeout(() => { isPickingExternalFile = false; }, durationMs);
  }

  function setupExternalFilePickerGuard() {
    document.addEventListener('click', (e) => {
      const fileInp = e.target?.closest?.('input[type="file"]');
      if (fileInp) { markPickingExternalFile(30000); return; }
      const lbl = e.target?.closest?.('label');
      if (lbl) {
        const linked = lbl.htmlFor ? document.getElementById(lbl.htmlFor) : lbl.querySelector('input[type="file"]');
        if (linked && linked.type === 'file') markPickingExternalFile(30000);
      }
    }, true);

    document.addEventListener('change', (e) => {
      if (e.target?.matches?.('input[type="file"]')) {
        clearTimeout(filePickerResetTimer);
        setTimeout(() => { isPickingExternalFile = false; }, 700);
      }
    }, true);

    document.addEventListener('visibilitychange', () => {
      const st = S()?.getState?.();
      if (document.hidden && !isPickingExternalFile && stealthUnlocked && st?.stealth?.autoRelock !== false) {
        lockStealthNow(false);
      }
    });
  }

  async function applyAllAppearance() {
    const st = S().getState();
    const s = st.settings || {};
    const root = document.documentElement;

    root.setAttribute('data-ui', s.palettePreset || 'obsidian-champagne');
    root.setAttribute('data-concept', s.conceptTheme || 'none');
    root.setAttribute('data-layout', s.layoutPreset || 'nebula-bento');
    root.setAttribute('data-home-comp', s.homeComposition || 'bento-deck');
    root.setAttribute('data-glass', s.glassStyle || 'crystal');
    root.setAttribute('data-glass-finish', s.glassFinish || 'shiny');
    root.setAttribute('data-corners', s.cornerStyle || 'editorial');
    root.setAttribute('data-font', s.fontPreset || 'editorial');
    root.setAttribute('data-density', s.uiDensity || 'balanced');
    root.setAttribute('data-motion', s.motionSpeed || 'cinema');
    root.setAttribute('data-ambient', s.ambientStyle || 'orbs');
    root.setAttribute('data-voice', s.themeVoice || 'immersive');

    const vOp = Number.isFinite(Number(s.videoOpacity)) ? Number(s.videoOpacity) : 0.90;
    root.style.setProperty('--video-opacity', String(Math.max(0.30, Math.min(1.0, vOp))));

    try {
      FF.Settings?.applyPalettePreset?.();
      FF.Settings?.applyGlassAndCornerStyle?.();
      FF.Settings?.applyFontPreset?.();
    } catch (_) {}

    const cw = document.getElementById('ambient-custom-wallpaper');
    if (cw) {
      if (s.hasCustomWallpaper) {
        const data = await M()?.getWallpaper?.();
        if (data) { cw.style.backgroundImage = `url("${data}")`; cw.classList.add('active'); }
        else { cw.style.backgroundImage = ''; cw.classList.remove('active'); }
      } else {
        cw.style.backgroundImage = ''; cw.classList.remove('active');
      }
    }

    const th = T()?.getTheme?.(s.conceptTheme || 'none');
    const bgHex = th?.bg || getComputedStyle(root).getPropertyValue('--cream').trim() || '#08090C';
    const metaTheme = document.getElementById('nx-meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', bgHex);
    FF.Native?.setStatusBarTheme?.(bgHex, !document.body.classList.contains('theme-light'));

    FF.Motion?.syncThemePhysics?.(s.conceptTheme || 'none');
    T()?.mountEffects?.(s.conceptTheme || 'none');
    syncHeaderPersona();
  }

  function computeDailyScore(dateStr = todayStr()) {
    const st = S().getState();
    const tasks = (st.timetable?.tasks || []).filter((t) => (t.date || todayStr()) === dateStr);
    const tasksTotal = tasks.length;
    const tasksDone = tasks.filter((t) => t.completedDates?.[dateStr]).length;
    const studyMins = (st.study?.sessions || []).filter((x) => x.date === dateStr).reduce((a, b) => a + Number(b.durationMinutes || 0), 0);
    const studyTarget = Math.max(30, Number(st.study?.dailyTargetMinutes || 360));
    const studyPct = Math.min(100, Math.round((studyMins / studyTarget) * 100));
    const habits = st.habits?.items || [];
    const habDone = habits.filter((h) => h.completedDates?.[dateStr]).length;
    const habitPct = habits.length ? Math.round((habDone / habits.length) * 100) : 0;
    const fitActive = Boolean(st.fitness?.logs?.[dateStr]);
    const taskPct = tasksTotal ? (tasksDone / tasksTotal) * 100 : (studyMins >= 25 ? 60 : 0);
    const total = Math.max(0, Math.min(100, Math.round(taskPct * 0.30 + studyPct * 0.35 + habitPct * 0.20 + (fitActive ? 15 : 0))));
    return { total, tasksDone, tasksTotal, studyMins, studyTarget, studyPct, habDone, habitsTotal: habits.length, habitPct, fitActive };
  }

  function computeReadiness(dateStr = todayStr()) {
    const st = S().getState();
    const sleepLog = st.sleep?.logs?.[dateStr];
    const targetHrs = Math.max(4, Number(st.sleep?.targetHours || 8));
    if (!sleepLog) return { label: 'Log Sleep', badge: 'STEADY', color: 'var(--accent-primary)', note: `Target ${targetHrs}h • tap to log`, pct: 62 };
    const hrs = Number(sleepLog.hours || 0);
    const ratio = hrs / targetHrs;
    if (ratio >= 0.90) return { label: 'Peak Readiness', badge: 'PEAK', color: '#4ADE80', note: `${hrs.toFixed(1)}h logged • primed`, pct: Math.min(100, Math.round(ratio * 96)) };
    if (ratio >= 0.72) return { label: 'Steady', badge: 'STEADY', color: 'var(--accent-primary)', note: `${hrs.toFixed(1)}h logged • pace blocks`, pct: Math.round(ratio * 88) };
    return { label: 'Recovery Day', badge: 'RECOVERY', color: '#E59B52', note: `${hrs.toFixed(1)}h logged • lighter load`, pct: Math.max(25, Math.round(ratio * 80)) };
  }

  function getBossProgress() {
    const st = S().getState();
    const boss = st.gamification?.boss;
    if (!boss || !boss.active) return null;
    const start = boss.startDate || todayStr();
    const end = boss.endsOn || U().addDays(start, 2);
    const doneMins = (st.study?.sessions || []).filter((s) => s.date >= start && s.date <= end).reduce((a, b) => a + Number(b.durationMinutes || 0), 0);
    const target = Math.max(60, Number(boss.targetStudyMins || 480));
    return { title: boss.title || 'Boss Sprint', doneMins, target, pct: Math.min(100, Math.round((doneMins / target) * 100)), endsOn: end, defeated: doneMins >= target };
  }

  function nextFutureDate(month1Based, day) {
    const now = new Date();
    const y = now.getFullYear();
    const cand = new Date(y, month1Based - 1, day, 9, 0, 0);
    if (cand.getTime() - now.getTime() < 7 * 86400000) cand.setFullYear(y + 1);
    return U().todayStr(cand);
  }

  function offlineExamEstimate(examName) {
    const q = String(examName || '').toLowerCase();
    if (/jee\s*adv/.test(q)) return { name: examName || 'JEE Advanced', targetDate: nextFutureDate(5, 24), source: 'Offline cycle estimate (May)' };
    if (/jee/.test(q)) {
      const jan = nextFutureDate(1, 22);
      const apr = nextFutureDate(4, 2);
      return { name: examName || 'JEE Main', targetDate: (new Date(jan) - Date.now()) / 86400000 >= 20 ? jan : apr, source: 'Offline cycle estimate (Jan/Apr)' };
    }
    if (/neet/.test(q)) return { name: examName || 'NEET UG', targetDate: nextFutureDate(5, 3), source: 'Offline cycle estimate (May)' };
    if (/gate/.test(q)) return { name: examName || 'GATE', targetDate: nextFutureDate(2, 7), source: 'Offline cycle estimate (Feb)' };
    return { name: examName || 'Target Exam', targetDate: U().addDays(todayStr(), 180), source: 'Default 6-month estimate' };
  }

  async function lookupExamDateAI(examName) {
    const est = offlineExamEstimate(examName);
    const key = S().getState().styleStudio?.geminiApiKey?.trim();
    if (!key || !navigator.onLine) return est;
    try {
      const prompt = `Return ONLY strict JSON {"targetDate":"YYYY-MM-DD","note":"short note"} for the next official exam date of "${examName}" after ${todayStr()}.`;
      const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
      for (const model of models) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        if (!res.ok) continue;
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const match = text.match(/\{[\s\S]*\}/);
        if (!match) continue;
        const parsed = JSON.parse(match[0]);
        if (/^\d{4}-\d{2}-\d{2}$/.test(parsed.targetDate || '')) {
          return { name: examName, targetDate: parsed.targetDate, source: `AI (${model}): ${parsed.note || 'verified'}` };
        }
      }
      return est;
    } catch (_) { return est; }
  }

  function syncHeaderPersona() {
    const st = S().getState();
    const meta = T()?.getMeta?.() || {};
    const rank = T()?.getRankInfo?.(st.gamification?.xp || 0) || { level: 1, title: 'Starter', nextPct: 0 };
    const name = st.profile?.name || 'Friend';
    const alias = (st.profile?.appAlias || 'NEXORA').toUpperCase();
    const hr = new Date().getHours();
    const greetWord = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';

    const av = document.getElementById('header-avatar');
    const bav = document.getElementById('brand-avatar-badge');
    const bw = document.getElementById('brand-wordmark');
    const dt = document.getElementById('header-date');
    const gr = document.getElementById('header-greeting');
    const navTel = document.getElementById('nav-live-telemetry');

    if (av) av.textContent = (name.trim()[0] || 'N').toUpperCase();
    if (bav) bav.textContent = (alias[0] || 'N').toUpperCase();
    if (bw) bw.textContent = alias;
    if (dt) {
      const shortDate = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();
      dt.textContent = `${shortDate} • ${meta.sub || 'COMMAND'}`;
    }
    if (gr) {
      gr.textContent = (st.profile?.headerPersona === 'mantra' && st.profile?.headerMantra)
        ? st.profile.headerMantra
        : `${greetWord}, ${name}`;
    }
    if (navTel) {
      const score = computeDailyScore(todayStr());
      navTel.innerHTML = `
        <div class="glass-subcard" style="padding:0.5rem 0.65rem;">
          <div class="flex-between" style="font-size:0.64rem;font-weight:700;color:var(--accent-primary);">
            <span>${esc(rank.title)}</span><span>LVL ${rank.level}</span>
          </div>
          <div class="nx-rank-track" style="height:4px;margin-top:0.3rem;"><div class="nx-rank-fill" style="width:${rank.nextPct}%;"></div></div>
          <div class="tiny-note" style="margin-top:0.25rem;">${score.total}/100 • ${(score.studyMins / 60).toFixed(1)}h</div>
        </div>`;
    }
  }

  function renderHeader() {
    syncHeaderPersona();
    const prof = document.getElementById('header-profile-btn');
    const search = document.getElementById('header-search-btn');
    const aiBtn = document.getElementById('header-ai-btn');

    if (search) search.innerHTML = FF.Icons?.search || '⌕';
    if (aiBtn) {
      aiBtn.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/></svg>';
      aiBtn.onclick = (e) => {
        FF.Engines?.playSpatialTap?.(e.clientX, 'tap');
        FF.Utils?.haptic?.(10);
        FF.VoiceAssistant?.open?.();
      };
      FF.VoiceAssistant?.syncVisibility?.();
    }

    if (prof) {
      prof.onclick = () => {
        const st = S().getState();
        const rank = T()?.getRankInfo?.(st.gamification?.xp || 0) || { level: 1, title: 'Starter', xp: 0, nextPct: 0, xpToNext: 250 };
        U().openModal({
          title: `${st.profile?.name || 'Friend'}`,
          bodyHtml: `
            <div class="glass-subcard stack-sm">
              <div class="flex-between">
                <span class="badge-pill">LVL ${rank.level} • ${esc(rank.title)}</span>
                <span class="tiny-note tabular-nums">${rank.xp} XP</span>
              </div>
              <div class="nx-rank-track"><div class="nx-rank-fill" style="width:${rank.nextPct}%;"></div></div>
              <div class="tiny-note tabular-nums">${rank.xpToNext} XP to next rank</div>
            </div>
            <div class="grid-2">
              <button type="button" class="btn btn-ghost btn-sm" id="hp-edit">Edit Profile</button>
              <button type="button" class="btn btn-primary btn-sm" id="hp-guide">Quick Guide</button>
            </div>`,
          onOpen: (body) => {
            body.querySelector('#hp-edit').onclick = () => { U().closeModal(); FF.Navigation.goTo('settings'); setTimeout(() => FF.Settings?.openSubPage?.('profile'), 40); };
            body.querySelector('#hp-guide').onclick = () => { U().closeModal(); FF.Navigation.goTo('settings'); setTimeout(() => FF.Settings?.openSubPage?.('guide'), 40); };
          }
        });
      };
    }
    if (search) search.onclick = () => FF.Navigation?.openGlobalSearch?.();
  }

  function openBrainDumpModal() {
    const draw = () => {
      const notes = S().getState().brainDump || [];
      U().openModal({
        title: 'Quick Notes',
        bodyHtml: `
          <form id="bd-form" class="stack-sm">
            <textarea id="bd-inp" class="input-field" placeholder="Capture a formula, idea, or reminder..." required></textarea>
            <div class="grid-2">
              <button type="submit" class="btn btn-primary btn-sm">+ Save</button>
              <button type="button" class="btn btn-sage btn-sm" id="bd-pin-chk">Pin to Home</button>
            </div>
          </form>
          <div class="stack-sm">
            ${notes.map((n) => `
              <div class="glass-subcard stack-sm">
                <div class="flex-between">
                  <div style="font-size:0.84rem;flex:1;">${n.pinned ? '📌 ' : ''}${esc(n.text)}</div>
                  <button type="button" class="icon-btn" style="min-width:26px;height:26px;" data-bd-del="${esc(n.id)}">${FF.Icons.close}</button>
                </div>
                <div style="display:flex;gap:0.35rem;">
                  <button type="button" class="btn btn-ghost btn-sm" data-bd-pin="${esc(n.id)}">${n.pinned ? 'Unpin' : 'Pin'}</button>
                  <button type="button" class="btn btn-sage btn-sm" data-bd-task="${esc(n.id)}">→ Task</button>
                </div>
              </div>`).join('') || '<p class="tiny-note">No notes yet.</p>'}
          </div>`,
        onOpen: (body) => {
          const saveNote = (pin) => {
            const txt = body.querySelector('#bd-inp').value.trim();
            if (!txt) return;
            S().updateState((st) => {
              st.brainDump = st.brainDump || [];
              st.brainDump.unshift({ id: U().uid('note'), text: txt, pinned: Boolean(pin), createdAt: Date.now() });
            });
            S().addXP(10); T()?.playThemeSfx?.('tap'); draw(); renderHome();
          };
          body.querySelector('#bd-form').onsubmit = (e) => { e.preventDefault(); saveNote(false); };
          body.querySelector('#bd-pin-chk').onclick = () => saveNote(true);
          body.querySelectorAll('[data-bd-del]').forEach((b) => { b.onclick = () => { S().updateState((st) => { st.brainDump = st.brainDump.filter((x) => x.id !== b.dataset.bdDel); }); draw(); renderHome(); }; });
          body.querySelectorAll('[data-bd-pin]').forEach((b) => { b.onclick = () => { S().updateState((st) => { const h = st.brainDump.find((x) => x.id === b.dataset.bdPin); if (h) h.pinned = !h.pinned; }); draw(); renderHome(); }; });
          body.querySelectorAll('[data-bd-task]').forEach((b) => {
            b.onclick = () => {
              const h = (S().getState().brainDump || []).find((x) => x.id === b.dataset.bdTask);
              if (!h) return;
              S().updateState((st) => {
                st.timetable.tasks.unshift({ id: U().uid('task'), title: h.text.slice(0, 80), startTime: '18:00', endTime: '19:00', category: 'Personal', priority: 'medium', type: 'fixed', date: todayStr(), completedDates: {} });
                st.brainDump = st.brainDump.filter((x) => x.id !== h.id);
              });
              U().showToast('Converted to task'); draw(); renderHome();
            };
          });
        }
      });
    };
    draw();
  }

  function openSleepModal() {
    const st = S().getState(); const today = todayStr();
    const sl = st.sleep || { targetHours: 8, bedtime: '23:00', wakeTime: '07:00', logs: {} };
    U().openModal({
      title: 'Sleep & Readiness',
      bodyHtml: `<form id="slp-form" class="stack-sm"><div class="form-row"><div class="form-group"><label class="form-label" for="slp-hrs">Hours Slept</label><input id="slp-hrs" type="number" step="0.5" min="1" max="14" class="input-field" value="${sl.logs?.[today]?.hours ?? 7.5}"></div><div class="form-group"><label class="form-label" for="slp-tgt">Target Hours</label><input id="slp-tgt" type="number" step="0.5" min="4" max="12" class="input-field" value="${sl.targetHours || 8}"></div></div><button type="submit" class="btn btn-primary">Save Log</button></form>`,
      onOpen: (body) => { body.querySelector('#slp-form').onsubmit = (e) => { e.preventDefault(); const hrs = Math.max(1, Math.min(14, Number(body.querySelector('#slp-hrs').value) || 7.5)); S().updateState((s) => { s.sleep.targetHours = Math.max(4, Number(body.querySelector('#slp-tgt').value) || 8); s.sleep.logs[today] = { hours: hrs, loggedAt: Date.now() }; }); S().addXP(20); U().closeModal(); renderHome(); }; }
    });
  }

  function openExamGoalModal() {
    const goal = S().getState().profile?.examGoal || { name: 'JEE 2028', targetDate: U().addDays(todayStr(), 365), totalChapters: 90, completedChapters: 0 };
    U().openModal({
      title: 'Exam Goal',
      bodyHtml: `<form id="exg-form" class="stack-sm"><div class="form-group"><label class="form-label" for="exg-name">Exam</label><input id="exg-name" class="input-field" value="${esc(goal.name)}"></div><div class="grid-2"><button type="button" class="btn btn-ghost btn-sm" id="exg-off">Offline Estimate</button><button type="button" class="btn btn-sage btn-sm" id="exg-ai">AI Date Check</button></div><div id="exg-src-note" class="tiny-note"></div><div class="form-group"><label class="form-label" for="exg-date">Target Date</label><input id="exg-date" type="date" class="input-field" value="${esc(goal.targetDate || todayStr())}"></div><div class="form-row"><div class="form-group"><label class="form-label" for="exg-done">Done</label><input id="exg-done" type="number" min="0" class="input-field" value="${goal.completedChapters || 0}"></div><div class="form-group"><label class="form-label" for="exg-tot">Total</label><input id="exg-tot" type="number" min="1" class="input-field" value="${goal.totalChapters || 90}"></div></div><button type="submit" class="btn btn-primary">Save</button></form>`,
      onOpen: (body) => {
        const note = body.querySelector('#exg-src-note'); const dateEl = body.querySelector('#exg-date'); const nameEl = body.querySelector('#exg-name');
        const setDate = (val) => { dateEl.value = val; U().syncPickerTrigger?.(dateEl); };
        body.querySelector('#exg-off').onclick = () => { const est = offlineExamEstimate(nameEl.value.trim()); setDate(est.targetDate); note.textContent = est.source; };
        body.querySelector('#exg-ai').onclick = async () => { note.textContent = 'Checking...'; const est = await lookupExamDateAI(nameEl.value.trim()); setDate(est.targetDate); note.textContent = est.source; };
        body.querySelector('#exg-form').onsubmit = (e) => { e.preventDefault(); S().updateState((s) => { s.profile.examGoal = { name: nameEl.value.trim() || 'Exam Goal', targetDate: dateEl.value || U().addDays(todayStr(), 180), completedChapters: Math.max(0, Number(body.querySelector('#exg-done').value) || 0), totalChapters: Math.max(1, Number(body.querySelector('#exg-tot').value) || 90) }; }); U().closeModal(); renderHome(); };
      }
    });
  }

  function openBossBattleModal() {
    const boss = S().getState().gamification?.boss || { active: false, title: 'Weekend Sprint', targetStudyMins: 480 };
    U().openModal({
      title: 'Boss Sprint',
      bodyHtml: `<form id="boss-form" class="stack-sm"><div class="form-group"><label class="form-label" for="bs-title">Title</label><input id="bs-title" class="input-field" value="${esc(boss.title)}" required></div><div class="form-row"><div class="form-group"><label class="form-label" for="bs-hrs">Hours</label><input id="bs-hrs" type="number" min="2" max="40" class="input-field" value="${Math.round((boss.targetStudyMins || 480) / 60)}"></div><div class="form-group"><label class="form-label" for="bs-days">Days</label><input id="bs-days" type="number" min="1" max="14" class="input-field" value="3"></div></div><div class="grid-2"><button type="submit" class="btn btn-primary">${boss.active ? 'Update' : 'Start'}</button>${boss.active ? '<button type="button" class="btn btn-danger" id="bs-end">End</button>' : ''}</div></form>`,
      onOpen: (body) => {
        body.querySelector('#bs-end')?.addEventListener('click', () => { S().updateState((s) => { s.gamification.boss.active = false; }); U().closeModal(); renderHome(); });
        body.querySelector('#boss-form').onsubmit = (e) => { e.preventDefault(); const today = todayStr(); S().updateState((s) => { s.gamification.boss = { active: true, title: body.querySelector('#bs-title').value.trim() || 'Boss Sprint', targetStudyMins: Math.max(120, (Number(body.querySelector('#bs-hrs').value) || 8) * 60), startDate: today, endsOn: U().addDays(today, Math.max(1, Number(body.querySelector('#bs-days').value) || 3) - 1) }; }); U().closeModal(); renderHome(); };
      }
    });
  }

  function getWidgetSizeSpec(w) {
    const key = w.sizeKey || (w.size === 'full' ? '4x1' : '2x1');
    return WIDGET_SIZES.find((x) => x.key === key) || WIDGET_SIZES[0];
  }

  function setWidgetSize(widgetId, sizeKey) {
    const next = WIDGET_SIZES.find((x) => x.key === sizeKey);
    if (!next) return;
    FF.Motion?.captureHomeFlip?.();
    S().updateState((s) => {
      const h = s.homeLayout.widgets.find((x) => x.id === widgetId);
      if (!h) return;
      h.sizeKey = next.key;
      h.size = next.isFull ? 'full' : 'small';
    });
    U().haptic?.(8);
    renderHome();
    FF.Motion?.playHomeFlip?.();
  }

  function cycleWidgetSize(widgetId) {
    const st = S().getState();
    const h = st.homeLayout.widgets.find((x) => x.id === widgetId);
    if (!h) return;
    const cur = getWidgetSizeSpec(h);
    const idx = WIDGET_SIZES.findIndex((x) => x.key === cur.key);
    const next = WIDGET_SIZES[(idx + 1) % WIDGET_SIZES.length];
    setWidgetSize(widgetId, next.key);
  }

  function nudgeWidgetOrder(widgetId, delta) {
    FF.Motion?.captureHomeFlip?.();
    S().updateState((s) => {
      const all = s.homeLayout.widgets;
      const visibleIds = all.filter((w) => w.visible !== false).map((w) => w.id);
      const vIdx = visibleIds.indexOf(widgetId);
      const swapIdx = vIdx + delta;
      if (vIdx < 0 || swapIdx < 0 || swapIdx >= visibleIds.length) return;
      const targetId = visibleIds[swapIdx];
      const i = all.findIndex((w) => w.id === widgetId);
      const j = all.findIndex((w) => w.id === targetId);
      if (i >= 0 && j >= 0) {
        const tmp = all[i];
        all[i] = all[j];
        all[j] = tmp;
      }
    });
    U().haptic?.(8);
    renderHome();
    FF.Motion?.playHomeFlip?.();
  }

  function swapWidgetsById(idA, idB) {
    if (!idA || !idB || idA === idB) return;
    FF.Motion?.captureHomeFlip?.();
    S().updateState((s) => {
      const arr = s.homeLayout.widgets;
      const i = arr.findIndex((x) => x.id === idA);
      const j = arr.findIndex((x) => x.id === idB);
      if (i >= 0 && j >= 0) {
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
    });
    U().haptic?.(12);
    renderHome();
    FF.Motion?.playHomeFlip?.();
  }

  function renderWidgetHtml(w, ctx) {
    const { st, today, score, meta, theme, ready, boss, steps, rank } = ctx;
    const spec = getWidgetSizeSpec(w);
    const spanCls = `${spec.cls} ${spec.compact ? 'widget-compact bento-small' : 'widget-wide bento-full'}`;
    const props = T()?.renderCardProps?.(undefined, w.id) || '';
    const bp = w.type === 'daily_score' ? (T()?.renderBlueprint?.() || '') : '';
    const editControls = editHomeMode
      ? `<div class="nx-edit-bar">
           <div class="nx-edit-left">
             <span class="nx-drag-handle" data-w-drag="${esc(w.id)}" title="Drag">${SVG_GRIP}</span>
             <div class="nx-size-seg" role="group" aria-label="Widget size">
               ${WIDGET_SIZES.map((sz) => `<button type="button" class="nx-size-pill ${spec.key === sz.key ? 'active' : ''}" data-w-id-sz="${esc(w.id)}" data-w-size="${sz.key}">${sz.label}</button>`).join('')}
             </div>
           </div>
           <div class="nx-edit-right">
             <button type="button" class="nx-widget-remove-btn" data-w-hide="${esc(w.id)}" aria-label="Remove widget">${SVG_X}</button>
           </div>
         </div>`
      : '';

    let inner = '';
    if (w.type === 'briefing') {
      const briefBg = theme.briefing ? `<div class="home-briefing-bg" style="background-image:url('${theme.briefing}');"></div>` : '';
      const texBg = theme.texture ? `<div class="home-briefing-tex" style="background-image:url('${theme.texture}');"></div>` : '';
      const running = st.study?.timer?.status === 'running';
      inner = `${briefBg}${texBg}<div class="stack-sm"><div class="flex-between"><span class="badge-pill">${esc(meta.toast)}</span><span class="tiny-note tabular-nums">LVL ${rank.level} • ${esc(rank.title)}</span></div><h2 style="margin:0;font-family:var(--font-display);font-size:${spec.compact ? '1.25rem' : '1.62rem'};line-height:1.12;">${running ? esc(meta.focus) : esc(meta.sub)}</h2><p class="muted-text" style="margin:0;${spec.compact ? 'font-size:0.78rem;' : 'max-width:78%;'}">${score.tasksTotal - score.tasksDone > 0 ? `${score.tasksTotal - score.tasksDone} left • ${(score.studyMins / 60).toFixed(1)}h focused.` : `${esc(meta.emptyTitle)} ${(score.studyMins / 60).toFixed(1)}h today.`}</p><div style="display:flex;gap:0.45rem;flex-wrap:wrap;"><button type="button" class="btn btn-primary btn-sm" id="home-launch-focus">${running ? 'Zen Focus' : esc(meta.focusBtn)}</button><button type="button" class="btn btn-ghost btn-sm" id="home-quick-task">+ Task</button></div></div>`;
    } else if (w.type === 'daily_score') {
      inner = spec.compact
        ? `<div class="stack-sm"><span class="badge-pill">INDEX</span><div class="tabular-nums" style="font-family:var(--font-display);font-size:1.85rem;font-weight:700;line-height:1;">${score.total}<span style="font-size:0.85rem;color:var(--taupe);">/100</span></div>${T()?.renderBar?.(score.total) || ''}<div class="tiny-note tabular-nums">Tasks ${score.tasksDone}/${score.tasksTotal}</div></div>`
        : `${bp}<div class="flex-between" style="gap:0.75rem;flex-wrap:wrap;"><div style="flex:1;min-width:140px;" class="stack-sm"><span class="badge-pill">${esc(meta.toast)} • INDEX</span><div class="tabular-nums" style="font-family:var(--font-display);font-size:2rem;font-weight:700;line-height:1;">${score.total} <span style="font-size:0.92rem;color:var(--taupe);">/ 100</span></div>${T()?.renderBar?.(score.total) || ''}<div class="tiny-note tabular-nums">Tasks ${score.tasksDone}/${score.tasksTotal} • Study ${score.studyPct}% • Habits ${score.habitPct}%</div></div><div>${T()?.renderGauge?.(score.total, { size: 96 }) || ''}</div></div>`;
    } else if (w.type === 'focus_hub') {
      const pinned = (st.brainDump || []).filter((n) => n.pinned).slice(0, 2);
      inner = `<div class="stack-sm"><div class="flex-between"><span class="widget-label-badge">FOCUS HUB</span><button type="button" class="btn btn-ghost btn-sm" id="home-boss-btn">${boss ? 'Boss' : '+ Boss'}</button></div>${boss ? `<div class="glass-subcard stack-sm"><div class="flex-between"><strong>${esc(boss.title)}</strong><span class="badge-pill tabular-nums">${(boss.doneMins / 60).toFixed(1)}h/${(boss.target / 60).toFixed(1)}h</span></div>${T()?.renderBar?.(boss.pct) || ''}</div>` : ''}<div style="display:flex;gap:0.38rem;flex-wrap:wrap;"><button type="button" class="btn btn-sage btn-sm" data-hq-go="study">Study</button><button type="button" class="btn btn-ghost btn-sm" data-hq-go="fitness">Train</button><button type="button" class="btn btn-ghost btn-sm" data-hq-go="habits">Habits</button><button type="button" class="btn btn-ghost btn-sm" data-hq-go="styleStudio">Style</button><button type="button" class="btn btn-ghost btn-sm" id="home-brain-dump-btn">Notes</button></div>${pinned.map((n) => `<div class="glass-subcard" style="font-size:0.78rem;">📌 ${esc(n.text)}</div>`).join('')}</div>`;
    } else if (w.type === 'sleep') {
      inner = `<div class="stack-sm" data-home-sleep="1"><span class="badge-pill">${esc(meta.sleepTag)}</span><strong style="font-size:1.05rem;color:${ready.color};">${esc(ready.label)}</strong>${T()?.renderBar?.(ready.pct) || ''}<div class="tiny-note">${esc(ready.note)}</div></div>`;
    } else if (w.type === 'exam_goal') {
      const g = st.profile?.examGoal || { name: 'JEE 2028', targetDate: U().addDays(today, 365), totalChapters: 90, completedChapters: 0 };
      const daysLeft = Math.max(0, Math.ceil((new Date(`${g.targetDate}T09:00:00`) - Date.now()) / 86400000));
      const chPct = Math.min(100, Math.round(((g.completedChapters || 0) / Math.max(1, g.totalChapters || 1)) * 100));
      inner = `<div class="stack-sm" data-home-exam="1"><span class="badge-pill">${esc(g.name)}</span><div class="tabular-nums" style="font-family:var(--font-mono);font-size:1.5rem;font-weight:800;">${daysLeft}d</div>${T()?.renderBar?.(chPct) || ''}<div class="tiny-note tabular-nums">${g.completedChapters || 0}/${g.totalChapters || 90} (${chPct}%)</div></div>`;
    } else if (w.type === 'study') {
      const hrs = (score.studyMins / 60).toFixed(1); const tgt = (score.studyTarget / 60).toFixed(1);
      inner = `<div class="stack-sm" style="align-items:center;text-align:center;"><span class="badge-pill">STUDY DIAL</span>${T()?.renderGauge?.(score.studyPct, { size: spec.compact ? 84 : 96, centerText: `${hrs}h`, subText: `/ ${tgt}h` }) || ''}<div class="tiny-note tabular-nums">${score.studyPct}% of goal</div></div>`;
    } else if (w.type === 'timetable') {
      const tasks = (st.timetable?.tasks || []).filter((t) => (t.date || today) === today).slice(0, spec.key === '2x1' ? 2 : 4);
      inner = `<div class="stack-sm"><div class="flex-between"><span class="widget-label-badge">SCHEDULE</span><button type="button" class="btn btn-ghost btn-sm" data-hq-go="timetable">All</button></div>${tasks.length ? tasks.map((t) => { const done = Boolean(t.completedDates?.[today]); return `<div class="glass-subcard flex-between" style="padding:0.44rem 0.6rem;"><div class="flex-center" style="min-width:0;flex:1;"><button type="button" class="tt-check-circle ${done ? 'checked' : ''}" data-ht-chk="${esc(t.id)}">${done ? FF.Icons.check : ''}</button><div style="min-width:0;"><div style="font-weight:700;font-size:0.82rem;${done ? 'text-decoration:line-through;opacity:0.55;' : ''}white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(t.title)}</div><div class="tiny-note tabular-nums">${esc(U().formatTime12h(t.startTime))}</div></div></div></div>`; }).join('') : `<div class="tiny-note">${esc(meta.emptyTitle)}</div>`}</div>`;
    } else if (w.type === 'fitness') {
      const streak = st.fitness?.streak || 0; const done = Boolean(st.fitness?.logs?.[today]); const goal = st.analytics?.stepGoal || 8000;
      inner = `<div class="stack-sm"><div class="flex-center"><span class="nx-symbol-chip">${T()?.renderSymbol?.('fitness', undefined, 24) || ''}</span><span class="badge-pill">FITNESS</span></div><strong style="font-size:1.02rem;">${done ? 'Logged' : `${streak}d Streak`}</strong><div class="tiny-note tabular-nums">${steps.toLocaleString()}/${goal.toLocaleString()} steps</div>${T()?.renderBar?.(Math.min(100, Math.round((steps / Math.max(1, goal)) * 100))) || ''}</div>`;
    } else if (w.type === 'habits') {
      const habs = (st.habits?.items || []).slice(0, spec.key === '2x1' ? 2 : 3);
      inner = `<div class="stack-sm"><div class="flex-between"><span class="badge-pill">HABITS</span><span class="tiny-note tabular-nums">${score.habDone}/${score.habitsTotal}</span></div>${T()?.renderBar?.(score.habitPct) || ''}${habs.map((h) => { const ok = Boolean(h.completedDates?.[today]); return `<button type="button" class="glass-subcard flex-between" style="padding:0.35rem 0.5rem;cursor:pointer;font-size:0.74rem;text-align:left;" data-hh-chk="${esc(h.id)}"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${ok ? 'text-decoration:line-through;opacity:0.6;' : ''}">${esc(h.name)}</span><span style="color:var(--accent-primary);font-weight:800;">${ok ? '✓' : '○'}</span></button>`; }).join('')}</div>`;
    } else if (w.type === 'screentime') {
      const scrMins = Number(st.analytics?.screenTime?.sessionMinutesByDate?.[today] || 0);
      const shieldOn = Boolean(st.study?.distraction?.appBlockingEnabled || st.study?.distraction?.websiteBlockingEnabled);
      inner = `<div class="stack-sm"><div class="flex-between"><span class="widget-label-badge">SHIELD</span><span class="badge-pill ${shieldOn ? 'badge-sage' : ''}">${shieldOn ? 'ARMED' : 'STANDBY'}</span></div><div class="flex-between"><strong class="tabular-nums" style="font-family:var(--font-mono);font-size:1.2rem;">${Math.floor(scrMins / 60)}h ${scrMins % 60}m</strong><button type="button" class="btn btn-ghost btn-sm" data-hq-go="study">Rules</button></div>${T()?.renderBar?.(Math.min(100, Math.round((scrMins / 240) * 100))) || ''}</div>`;
    }
    return `<article class="bento-card card-pad ${w.type === 'focus_hub' && boss ? 'boss-card' : ''} ${spanCls}" data-w-id="${esc(w.id)}">${props}${editControls}<div class="nx-widget-body">${inner}</div></article>`;
  }

  function bindSmoothEditDrag(root) {
    let activeCard = null;
    let activeId = null;
    let startX = 0;
    let startY = 0;
    let curX = 0;
    let curY = 0;
    let hoveredCard = null;
    let cachedRects = [];
    let rafId = null;

    const clearHover = () => {
      if (hoveredCard) {
        hoveredCard.classList.remove('nx-drop-target');
        hoveredCard = null;
      }
    };

    const updateFrame = () => {
      rafId = null;
      if (!activeCard) return;
      activeCard.style.transform = `translate3d(${curX - startX}px, ${curY - startY}px, 0) scale(1.025)`;
      let hit = null;
      for (let i = 0; i < cachedRects.length; i++) {
        const r = cachedRects[i];
        if (r.id === activeId) continue;
        if (curX >= r.left && curX <= r.right && curY >= r.top && curY <= r.bottom) {
          hit = r.el;
          break;
        }
      }
      if (hit !== hoveredCard) {
        clearHover();
        if (hit) {
          hoveredCard = hit;
          hoveredCard.classList.add('nx-drop-target');
        }
      }
    };

    const endDrag = () => {
      if (!activeCard) return;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      const targetId = hoveredCard?.dataset?.wId || null;
      const sourceId = activeId;
      activeCard.classList.remove('nx-dragging-card');
      activeCard.style.transform = '';
      clearHover();
      activeCard = null;
      activeId = null;
      cachedRects = [];
      if (targetId && targetId !== sourceId) swapWidgetsById(sourceId, targetId);
    };

    const grid = root.querySelector('#home-bento-grid');
    if (window.Sortable && grid) {
      if (grid._nxSortable) { try { grid._nxSortable.destroy(); } catch (_) {} }
      grid._nxSortable = window.Sortable.create(grid, {
        draggable: '.bento-card[data-w-id]',
        filter: 'button, a, input, select, textarea',
        preventOnFilter: false,
        animation: 220,
        ghostClass: 'nx-dragging-card',
        chosenClass: 'nx-drop-target',
        swapThreshold: 0.65,
        delay: 0,
        onStart: () => U().haptic?.(10),
        onEnd: () => {
          const orderedIds = Array.from(grid.querySelectorAll('.bento-card[data-w-id]')).map((el) => el.dataset.wId);
          FF.Motion?.captureHomeFlip?.();
          S().updateState((s) => {
            const list = s.homeLayout?.widgets || [];
            const byId = new Map(list.map((w) => [w.id, w]));
            const reordered = orderedIds.map((id) => byId.get(id)).filter(Boolean);
            const hidden = list.filter((w) => !orderedIds.includes(w.id));
            s.homeLayout.widgets = [...reordered, ...hidden];
          });
          U().haptic?.(10);
          renderHome();
          FF.Motion?.playHomeFlip?.();
        }
      });
      return;
    }

    root.querySelectorAll('[data-w-drag]').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const card = handle.closest('.bento-card[data-w-id]');
        if (!card) return;
        activeCard = card;
        activeId = card.dataset.wId;
        startX = curX = e.clientX;
        startY = curY = e.clientY;
        cachedRects = Array.from(root.querySelectorAll('.bento-card[data-w-id]')).map((el) => {
          const rect = el.getBoundingClientRect();
          return { id: el.dataset.wId, el, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
        });
        card.classList.add('nx-dragging-card');
        handle.setPointerCapture?.(e.pointerId);
        U().haptic?.(8);
      });

      handle.addEventListener('pointermove', (e) => {
        if (!activeCard) return;
        e.preventDefault();
        curX = e.clientX;
        curY = e.clientY;
        if (!rafId) rafId = requestAnimationFrame(updateFrame);
      });

      handle.addEventListener('pointerup', endDrag);
      handle.addEventListener('pointercancel', endDrag);
    });
  }

  function renderHome() {
    const root = document.getElementById('view-home');
    if (!root) return;
    document.body.classList.toggle('home-edit-active', editHomeMode);

    const st = S().getState(); const today = todayStr(); const score = computeDailyScore(today);
    const meta = T()?.getMeta?.() || {}; const theme = T()?.getTheme?.() || {};
    const ready = computeReadiness(today); const boss = getBossProgress();
    const steps = Number(st.analytics?.stepsByDate?.[today] || 0);
    const rank = T()?.getRankInfo?.(st.gamification?.xp || 0) || { level: 1, title: 'Starter' };
    const widgets = st.homeLayout?.widgets || [];
    const visibleWidgets = widgets.filter((w) => w.visible !== false);
    const hiddenWidgets = widgets.filter((w) => w.visible === false);

    root.innerHTML = `
      ${editHomeMode ? `<div class="nx-home-edit-pill" style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
        <span class="tiny-note" style="font-weight:700;letter-spacing:0.04em;">HOLD & DRAG ANY WIDGET</span>
        <div style="display:flex;gap:0.45rem;align-items:center;">
          ${hiddenWidgets.length ? `<button type="button" class="btn btn-ghost btn-sm" id="home-add-widget-btn">+ Widget (${hiddenWidgets.length})</button>` : ''}
          <button type="button" class="btn btn-ghost btn-sm" id="home-reset-widgets-btn">Reset</button>
          <button type="button" class="btn btn-primary btn-sm" id="home-edit-done">Done</button>
        </div>
      </div>` : ''}
      <div class="home-bento-grid" id="home-bento-grid">${visibleWidgets.map((w) => renderWidgetHtml(w, { st, today, score, meta, theme, ready, boss, steps, rank })).join('')}</div>`;

    root.querySelector('#home-edit-done')?.addEventListener('click', () => { editHomeMode = false; renderHome(); });
    root.querySelector('#home-reset-widgets-btn')?.addEventListener('click', () => {
      FF.Motion?.captureHomeFlip?.();
      S().updateState((s) => { (s.homeLayout?.widgets || []).forEach((w) => { w.visible = true; }); });
      U().showToast('Home widgets restored');
      renderHome();
      FF.Motion?.playHomeFlip?.();
    });
    root.querySelector('#home-add-widget-btn')?.addEventListener('click', () => {
      U().openModal({
        title: 'Android Widget Gallery',
        bodyHtml: `<div class="stack-sm">${hiddenWidgets.map((hw) => `<button type="button" class="ff-select-opt" data-w-show="${esc(hw.id)}"><div><strong>${esc(hw.title)}</strong><div class="tiny-note">Size ${esc(hw.size || '2x1')} • Tap to pin to Home</div></div><span class="badge accent">+ Pin</span></button>`).join('')}</div>`,
        onOpen: (body) => {
          body.querySelectorAll('[data-w-show]').forEach((b) => {
            b.onclick = () => { FF.Motion?.captureHomeFlip?.(); S().updateState((s) => { const h = s.homeLayout.widgets.find((x) => x.id === b.dataset.wShow); if (h) h.visible = true; }); U().closeModal(); renderHome(); FF.Motion?.playHomeFlip?.(); };
          });
        }
      });
    });

    root.querySelector('#home-launch-focus')?.addEventListener('click', () => {
      if (editHomeMode) return;
      if (st.study?.timer?.status === 'running') enterZen();
      else T()?.playLaunchSequence?.(() => { FF.Study?.startTimer?.({ emerge: true }); enterZen(); });
    });
    root.querySelector('#home-quick-task')?.addEventListener('click', () => { if (!editHomeMode) FF.Timetable?.openTaskModal?.(null, today); });
    root.querySelector('#home-boss-btn')?.addEventListener('click', () => { if (!editHomeMode) openBossBattleModal(); });
    root.querySelector('#home-brain-dump-btn')?.addEventListener('click', () => { if (!editHomeMode) openBrainDumpModal(); });
    root.querySelector('[data-home-sleep]')?.addEventListener('click', (e) => { if (!editHomeMode && !e.target.closest('button')) openSleepModal(); });
    root.querySelector('[data-home-exam]')?.addEventListener('click', (e) => { if (!editHomeMode && !e.target.closest('button')) openExamGoalModal(); });

    root.querySelectorAll('[data-hq-go]').forEach((el) => { el.onclick = (e) => { if (!editHomeMode) { e.stopPropagation(); FF.Navigation.goTo(el.dataset.hqGo); } }; });
    root.querySelectorAll('[data-ht-chk]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); if (!editHomeMode) { FF.Timetable?.toggleTaskComplete?.(b.dataset.htChk, today); syncNativeWidgets(); renderHome(); FF.Motion?.animateCheckmark?.(root.querySelector(`[data-ht-chk="${b.dataset.htChk}"]`)); } }; });
    root.querySelectorAll('[data-hh-chk]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); if (!editHomeMode) { FF.Habits?.toggleHabit?.(b.dataset.hhChk, today); syncNativeWidgets(); renderHome(); FF.Motion?.animateCheckmark?.(root.querySelector(`[data-hh-chk="${b.dataset.hhChk}"]`)); } }; });

    if (editHomeMode) {
      root.querySelectorAll('[data-w-hide]').forEach((b) => {
        b.onclick = (e) => { e.stopPropagation(); FF.Motion?.captureHomeFlip?.(); S().updateState((s) => { const h = s.homeLayout.widgets.find((x) => x.id === b.dataset.wHide); if (h) h.visible = false; }); U().haptic?.(8); renderHome(); FF.Motion?.playHomeFlip?.(); };
      });
      root.querySelectorAll('[data-w-size]').forEach((b) => {
        b.onclick = (e) => { e.stopPropagation(); setWidgetSize(b.dataset.wIdSz, b.dataset.wSize); };
      });
      root.querySelectorAll('[data-w-resize]').forEach((b) => {
        b.onclick = (e) => { e.stopPropagation(); cycleWidgetSize(b.dataset.wResize); };
      });
      root.querySelectorAll('[data-w-move]').forEach((b) => {
        b.onclick = (e) => { e.stopPropagation(); nudgeWidgetOrder(b.dataset.wMove, Number(b.dataset.wDir) || 0); };
      });
      bindSmoothEditDrag(root);
    } else {
      root.querySelectorAll('.bento-card[data-w-id]').forEach((card) => {
        let holdTimer = null; let sx = 0; let sy = 0;
        card.addEventListener('pointerdown', (e) => {
          if (e.target.closest('button, a, input')) return;
          sx = e.clientX; sy = e.clientY;
          holdTimer = setTimeout(() => { editHomeMode = true; U().haptic?.(16); T()?.playThemeSfx?.('toggle'); renderHome(); }, 450);
        });
        card.addEventListener('pointermove', (e) => {
          if (holdTimer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(holdTimer); holdTimer = null; }
        });
        const cancelHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
        card.addEventListener('pointerup', cancelHold);
        card.addEventListener('pointercancel', cancelHold);
      });
    }

    syncHeaderPersona();
  }

  function fmtMMSS(sec) { const s = Math.max(0, Math.floor(sec || 0)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

  function renderLiveFocusPill() {
    const pill = document.getElementById('floating-mini-timer'); if (!pill) return;
    const t = S().getState().study?.timer; const meta = T()?.getMeta?.() || {};
    if (!t || t.status === 'idle') {
      pill.classList.add('hidden');
      clearInterval(miniTimerIv);
      miniTimerIv = null;
      return;
    }

    const onStudyTab = FF.Navigation?.getCurrentView?.() === 'study';
    const wasHidden = pill.classList.contains('hidden');
    pill.classList.toggle('hidden', onStudyTab);
    if (wasHidden && !onStudyTab && window.gsap) {
      window.gsap.fromTo(pill, { opacity: 0, y: 12, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: 'back.out(1.4)', clearProps: 'transform,opacity' });
    }

    const syncRing = (cur) => {
      const arc = document.getElementById('mini-timer-ring-arc');
      if (!arc) return;
      const st = S().getState();
      const total = Math.max(60, ((cur.phase === 'break' ? st.study.breakDurationMinutes : st.study.studyDurationMinutes) || 25) * 60);
      const rem = cur.status === 'running' && cur.endTimestamp ? Math.max(0, Math.ceil((cur.endTimestamp - Date.now()) / 1000)) : (cur.remainingSeconds || 0);
      const pct = Math.max(0, Math.min(1, (total - rem) / total));
      arc.setAttribute('stroke-dashoffset', (56.55 * (1 - pct)).toFixed(2));
    };
    syncRing(t);

    document.getElementById('mini-timer-clock').textContent = fmtMMSS(t.remainingSeconds);
    document.getElementById('mini-timer-label').textContent = t.phase === 'study' ? (meta.focus || 'FOCUS') : (meta.rest || 'BREAK');
    const tog = document.getElementById('mini-timer-toggle'); tog.textContent = t.status === 'running' ? 'Pause' : 'Resume';
    tog.onclick = () => (S().getState().study.timer.status === 'running' ? FF.Study?.pauseTimer?.() : FF.Study?.startTimer?.());
    document.getElementById('mini-timer-zen').onclick = enterZen;

    if (!miniTimerIv) {
      miniTimerIv = setInterval(() => {
        const cur = S().getState().study?.timer;
        if (!cur || cur.status === 'idle') {
          pill.classList.add('hidden');
          clearInterval(miniTimerIv);
          miniTimerIv = null;
          return;
        }
        const curOnStudy = FF.Navigation?.getCurrentView?.() === 'study';
        pill.classList.toggle('hidden', curOnStudy);
        syncRing(cur);

        const rem = cur.status === 'running' && cur.endTimestamp ? Math.max(0, Math.ceil((cur.endTimestamp - Date.now()) / 1000)) : cur.remainingSeconds;
        const f = fmtMMSS(rem);
        const c1 = document.getElementById('mini-timer-clock'); if (c1) c1.textContent = f;
        const zSlot = document.getElementById('zen-gauge-slot'); const zenEl = document.getElementById('zen-curtain');
        if (zSlot && zenEl && !zenEl.classList.contains('hidden')) {
          const total = Math.max(60, (cur.phase === 'break' ? S().getState().study.breakDurationMinutes : S().getState().study.studyDurationMinutes) * 60);
          zSlot.innerHTML = T()?.renderGauge?.(Math.min(100, ((total - rem) / total) * 100), { size: 220, centerText: f, subText: cur.phase === 'study' ? meta.focus : meta.rest }) || `<div class="zen-time-display tabular-nums">${f}</div>`;
        }
      }, 1000);
    }
  }

  let zenIdleTimer = null;
  let zenWakeHandler = null;

  function resetZenIdle() {
    const zen = document.getElementById('zen-curtain');
    if (!zen || zen.classList.contains('hidden')) return;
    zen.classList.remove('zen-idle');
    clearTimeout(zenIdleTimer);
    zenIdleTimer = setTimeout(() => {
      const z = document.getElementById('zen-curtain');
      if (z && !z.classList.contains('hidden')) z.classList.add('zen-idle');
    }, 4000);
  }

  function enterZen() {
    const zen = document.getElementById('zen-curtain'); if (!zen) return;
    const st = S().getState(); const meta = T()?.getMeta?.() || {}; const th = T()?.getTheme?.() || {};
    const bg = document.getElementById('zen-bg-photo'); if (bg) bg.style.backgroundImage = (th.zen || th.wallpaper) ? `url("${th.zen || th.wallpaper}")` : '';
    document.getElementById('zen-theme-badge').textContent = `${meta.toast || 'NEXORA'} • ZEN`;
    const tog = document.getElementById('zen-toggle-btn'); tog.textContent = st.study.timer.status === 'running' ? 'Pause' : 'Start';
    tog.onclick = () => { if (S().getState().study.timer.status === 'running') FF.Study?.pauseTimer?.(); else FF.Study?.startTimer?.(); tog.textContent = S().getState().study.timer.status === 'running' ? 'Pause' : 'Start'; };
    document.getElementById('zen-finish-btn').onclick = () => { exitZen(); FF.Study?.resetTimer?.(); U().showToast('Session finished'); };
    document.getElementById('zen-exit-btn').onclick = exitZen;
    const scBtn = document.getElementById('zen-soundscape-btn');
    if (scBtn) {
      scBtn.onclick = () => {
        const next = FF.Engines?.cycleSoundscape?.();
        if (next) U().showToast(`Soundscape: ${next.label}`);
      };
    }
    zen.classList.remove('hidden', 'zen-idle');
    if (!zenWakeHandler) {
      zenWakeHandler = () => resetZenIdle();
      zen.addEventListener('pointerdown', zenWakeHandler, { passive: true });
      zen.addEventListener('pointermove', zenWakeHandler, { passive: true });
    }
    resetZenIdle();
    renderLiveFocusPill();
    FF.Cockpit?.mount?.();
    FF.EyeTracker?.start?.();
    FF.VoiceAssistant?.startStudyCompanion?.();
  }

  function exitZen() {
    clearTimeout(zenIdleTimer);
    zenIdleTimer = null;
    const zen = document.getElementById('zen-curtain');
    if (zen) {
      zen.classList.add('hidden');
      zen.classList.remove('zen-idle');
      if (zenWakeHandler) {
        zen.removeEventListener('pointerdown', zenWakeHandler);
        zen.removeEventListener('pointermove', zenWakeHandler);
        zenWakeHandler = null;
      }
    }
    FF.Cockpit?.unmount?.();
    FF.EyeTracker?.stop?.();
    FF.Engines?.stopSoundscape?.();
    FF.VoiceAssistant?.stopStudyCompanion?.();
  }

  /* -------------------- 6-Digit PIN & Stealth/Panic Engine -------------------- */
  function updatePinDots() {
    const dots = document.getElementById('pin-dots');
    if (!dots) return;
    dots.innerHTML = Array.from({ length: PIN_LEN }, (_, i) => `<span class="${i < pinBuffer.length ? 'filled' : ''}"></span>`).join('');
  }

  function openPinOverlay({ mode, badge = 'STEALTH', title = 'Enter 6-Digit PIN', sub = '6 digits required', onSuccess = null, onCancel = null }) {
    const ov = document.getElementById('pin-lock-overlay'); if (!ov) return;
    pinMode = mode; pinBuffer = ''; pinOnSuccess = onSuccess; pinOnCancel = onCancel;
    document.getElementById('pin-lock-badge').textContent = badge;
    document.getElementById('pin-lock-title').textContent = title;
    document.getElementById('pin-lock-sub').textContent = sub;
    updatePinDots(); ov.classList.remove('hidden');
  }

  function cancelPinOverlay() {
    if (pinMode === 'applock') return;
    document.getElementById('pin-lock-overlay')?.classList.add('hidden');
    pinBuffer = ''; pinMode = null;
    if (typeof pinOnCancel === 'function') pinOnCancel();
  }

  function handlePinSubmit() {
    if (pinBuffer.length !== PIN_LEN) return;
    const h = U().hashPin(pinBuffer); const st = S().getState(); const ov = document.getElementById('pin-lock-overlay');
    if (pinMode === 'applock') {
      if (h === st.settings.appLockHash) { ov.classList.add('hidden'); pinBuffer = ''; pinMode = null; pinOnSuccess?.(); }
      else { pinBuffer = ''; updatePinDots(); U().haptic?.(30); document.getElementById('pin-lock-sub').textContent = 'Incorrect PIN'; }
      return;
    }
    if (pinMode === 'stealth_setup') { pinDraftHash = h; pinMode = 'stealth_confirm'; pinBuffer = ''; updatePinDots(); document.getElementById('pin-lock-title').textContent = 'Confirm 6-Digit PIN'; return; }
    if (pinMode === 'stealth_confirm') {
      if (h === pinDraftHash) { S().updateState((s) => { s.stealth.pinHash = h; s.stealth.configured = true; }, true); ov.classList.add('hidden'); pinBuffer = ''; pinMode = null; stealthUnlocked = true; pinOnSuccess?.(); }
      else { pinBuffer = ''; pinMode = 'stealth_setup'; updatePinDots(); document.getElementById('pin-lock-sub').textContent = 'Mismatch — try again'; }
      return;
    }
    if (pinMode === 'stealth_unlock') {
      if (h === st.stealth?.pinHash) { ov.classList.add('hidden'); pinBuffer = ''; pinMode = null; stealthUnlocked = true; pinOnSuccess?.(); }
      else { pinBuffer = ''; updatePinDots(); U().haptic?.(30); document.getElementById('pin-lock-sub').textContent = 'Incorrect PIN'; }
    }
  }

  function setupPinKeypad() {
    document.querySelectorAll('[data-pin-key]').forEach((b) => {
      b.onclick = () => { if (pinBuffer.length >= PIN_LEN) return; pinBuffer += b.dataset.pinKey; updatePinDots(); if (pinBuffer.length === PIN_LEN) setTimeout(handlePinSubmit, 80); };
    });
    document.getElementById('pin-back-btn')?.addEventListener('click', () => { pinBuffer = pinBuffer.slice(0, -1); updatePinDots(); });
    document.getElementById('pin-cancel-btn')?.addEventListener('click', cancelPinOverlay);
  }

  function lockStealthNow(showToastMsg = true) {
    stealthUnlocked = false;
    document.getElementById('pin-lock-overlay')?.classList.add('hidden');
    U().closeModal?.();
    if (FF.Navigation?.getCurrentView?.() === 'styleStudio') FF.StyleStudio?.render?.();
    if (showToastMsg) U().showToast?.('Locked');
  }

  function openStealthSetupModal(onDone) {
    const isConfigured = Boolean(S().getState().stealth?.configured);
    U().openModal({
      title: isConfigured ? 'Change Stealth PIN' : 'Stealth Mode Setup',
      bodyHtml: `
        <form id="st-setup-form" class="stack-sm">
          <div class="form-group"><label class="form-label" for="st-pin">6-Digit PIN</label><input id="st-pin" type="password" inputmode="numeric" maxlength="6" class="input-field" placeholder="••••••" required></div>
          <div class="form-group"><label class="form-label" for="st-pin2">Confirm 6-Digit PIN</label><input id="st-pin2" type="password" inputmode="numeric" maxlength="6" class="input-field" placeholder="••••••" required></div>
          <div class="tiny-note">Type this 6-digit PIN directly into the header search bar anytime to open Stealth Mode &amp; Vault. 1 swipe + double tap on the header locks immediately.</div>
          <button type="submit" class="btn btn-primary">Save &amp; Unlock</button>
        </form>`,
      onOpen: (body) => {
        body.querySelector('#st-setup-form').onsubmit = (e) => {
          e.preventDefault();
          const p1 = body.querySelector('#st-pin').value.trim();
          const p2 = body.querySelector('#st-pin2').value.trim();
          if (!/^\d{6}$/.test(p1) || p1 !== p2) { U().showToast('Enter matching 6-digit PINs'); return; }
          S().updateState((s) => {
            s.stealth = s.stealth || {};
            s.stealth.triggerWord = '';
            s.stealth.pinHash = U().hashPin(p1);
            s.stealth.configured = true;
          }, true);
          stealthUnlocked = true;
          U().closeModal();
          U().showToast('Stealth PIN saved');
          onDone?.();
        };
      }
    });
  }

  async function openPrivateVaultModal() {
    const draw = async () => {
      const st = S().getState();
      const notes = st.stealth?.vaultNotes || [];
      const keys = await M()?.listStealthKeys?.() || [];
      const photos = [];
      for (const k of keys) {
        const d = await M().getStealthImage(k);
        if (d) photos.push({ key: k, data: d });
      }
      U().openModal({
        title: 'Stealth Settings & Vault',
        bodyHtml: `
          <div class="flex-between"><span class="badge-pill badge-sage">STEALTH • UNLOCKED</span><button type="button" class="btn btn-danger btn-sm" id="pv-lock">Lock</button></div>
          <div class="glass-subcard flex-between"><div><strong>Change 6-Digit PIN</strong><div class="tiny-note">Used in header search bar to open Stealth</div></div><button type="button" class="btn btn-ghost btn-sm" id="pv-repin">Change</button></div>
          <label class="glass-subcard switch-row" style="padding:0.72rem 0.95rem;"><div><strong style="font-size:0.86rem;">Auto-Relock on Background</strong><div class="tiny-note">Lock automatically when leaving app</div></div><span class="switch"><input type="checkbox" id="pv-autorelock" ${st.stealth?.autoRelock !== false ? 'checked' : ''}><span class="switch-slider"></span></span></label>
          <form id="pv-note-form" class="stack-sm"><textarea id="pv-note-inp" class="input-field" placeholder="Private note..." required></textarea><button type="submit" class="btn btn-primary btn-sm">+ Save Note</button></form>
          <div class="stack-sm">${notes.map((n) => `<div class="glass-subcard flex-between"><span style="font-size:0.84rem;">${esc(n.text)}</span><button type="button" class="icon-btn" style="min-width:26px;height:26px;" data-pv-ndel="${esc(n.id)}">${FF.Icons.close}</button></div>`).join('')}</div>
          <div class="glass-subcard stack-sm"><div class="flex-between"><strong style="font-size:0.84rem;">Photos (${photos.length})</strong><label class="btn btn-ghost btn-sm" style="cursor:pointer;" for="pv-photo-inp">+ Photo</label><input type="file" id="pv-photo-inp" accept="image/*" class="hidden"></div><div class="grid-2">${photos.map((p) => `<div style="position:relative;border-radius:10px;overflow:hidden;"><img src="${p.data}" alt="" style="width:100%;height:110px;object-fit:cover;display:block;"><button type="button" class="nx-widget-remove-btn" style="position:absolute;top:6px;right:6px;" data-pv-pdel="${esc(p.key)}" aria-label="Delete photo">${SVG_X}</button></div>`).join('')}</div></div>`,
        onOpen: (body) => {
          body.querySelector('#pv-lock').onclick = () => lockStealthNow(true);
          body.querySelector('#pv-repin').onclick = () => openStealthSetupModal(() => draw());
          body.querySelector('#pv-autorelock').onchange = (e) => { S().updateState((s) => { s.stealth.autoRelock = e.target.checked; }, true); };
          body.querySelector('#pv-note-form').onsubmit = (e) => { e.preventDefault(); const t = body.querySelector('#pv-note-inp').value.trim(); if (!t) return; S().updateState((s) => { s.stealth.vaultNotes.unshift({ id: U().uid('vn'), text: t, createdAt: Date.now() }); }, true); draw(); };
          body.querySelectorAll('[data-pv-ndel]').forEach((b) => { b.onclick = () => { S().updateState((s) => { s.stealth.vaultNotes = s.stealth.vaultNotes.filter((x) => x.id !== b.dataset.pvNdel); }, true); draw(); }; });
          body.querySelector('#pv-photo-inp').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = async () => { await M().saveStealthImage(U().uid('sp'), r.result); draw(); }; r.readAsDataURL(f); };
          body.querySelectorAll('[data-pv-pdel]').forEach((b) => { b.onclick = async () => { await M().deleteStealthImage(b.dataset.pvPdel); draw(); }; });
        }
      });
    };
    draw();
  }

  function unlockStealthFromSearch(rawPin) {
    const st = S().getState().stealth || {};
    if (!st.configured || !st.pinHash) return false;
    if (U().hashPin(String(rawPin || '').trim()) !== st.pinHash) return false;
    stealthUnlocked = true;
    U().haptic?.(12);
    openPrivateVaultModal();
    if (FF.Navigation?.getCurrentView?.() === 'styleStudio') FF.StyleStudio?.render?.();
    return true;
  }

  function openStealthVaultFlow(fromFirstTimeSetup = false) {
    if (stealthUnlocked) { openPrivateVaultModal(); return; }
    const st = S().getState().stealth || {};
    const configured = Boolean(st.configured && st.pinHash);
    if (!configured && fromFirstTimeSetup) {
      openStealthSetupModal(() => { openPrivateVaultModal(); if (FF.Navigation.getCurrentView() === 'styleStudio') FF.StyleStudio?.render?.(); });
      return;
    }
    if (!configured) { openStealthSetupModal(() => openPrivateVaultModal()); return; }
    openPinOverlay({
      mode: 'stealth_unlock', badge: 'STEALTH', title: 'Enter 6-Digit PIN', sub: 'Unlock Stealth Settings & Vault',
      onSuccess: () => { openPrivateVaultModal(); if (FF.Navigation.getCurrentView() === 'styleStudio') FF.StyleStudio?.render?.(); }
    });
  }

  function setupStealthGestures() {
    const header = document.getElementById('app-header');
    if (!header) return;
    let sx = 0, sy = 0, st = 0, armedPanicAt = 0, taps = [];
    const ignored = (el) => Boolean(el?.closest?.('button, input, textarea, select, a, #header-profile-btn'));

    header.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || ignored(e.target)) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      st = Date.now();
    }, { passive: true });

    header.addEventListener('touchend', (e) => {
      if (!st || ignored(e.target)) return;
      const t = e.changedTouches[0];
      const now = Date.now();
      const dt = now - st;
      const dx = Math.abs(t.clientX - sx);
      const dy = Math.abs(t.clientY - sy);
      st = 0;

      if (dx >= 32 && dx > dy * 1.15 && dt < 1200) {
        armedPanicAt = now;
        taps = [];
        return;
      }

      if (dx < 16 && dy < 16 && dt < 450 && armedPanicAt && now - armedPanicAt <= 4000) {
        const prev = taps[taps.length - 1] || 0;
        if (!prev || now - prev >= 90) taps.push(now);
        if (taps.length >= 2) {
          armedPanicAt = 0;
          taps = [];
          U().haptic?.(22);
          lockStealthNow(true);
        }
      }
    }, { passive: true });
  }

  function syncNativeWidgets() {
    if (!FF.Native?.isNativeAndroid?.()) return;
    try {
      const st = S().getState(); const today = todayStr(); const score = computeDailyScore(today);
      const tasks = (st.timetable?.tasks || []).filter((t) => (t.date || today) === today && !t.completedDates?.[today]);
      const next = tasks[0];
      const weekHabitDots = []; const weekStudyPct = []; let fitMins7d = 0;
      for (let i = 6; i >= 0; i--) {
        const d = U().addDays(today, -i);
        const hItems = st.habits?.items || []; const hOk = hItems.filter((h) => h.completedDates?.[d]).length;
        weekHabitDots.push(hItems.length ? Math.round((hOk / hItems.length) * 100) : 0);
        const sm = (st.study?.sessions || []).filter((s) => s.date === d).reduce((a, b) => a + Number(b.durationMinutes || 0), 0);
        weekStudyPct.push(Math.min(100, Math.round((sm / Math.max(1, score.studyTarget)) * 100)));
        fitMins7d += Number(st.fitness?.logs?.[d]?.durationMins || 0);
      }
      const concept = st.settings?.conceptTheme || 'none'; const th = T()?.getTheme?.(concept) || {};
      FF.Native.updateWidgetStats({
        score: String(score.total), studyLabel: `${(score.studyMins / 60).toFixed(1)}h / ${(score.studyTarget / 60).toFixed(1)}h`,
        studyMins: score.studyMins, studyTargetMins: score.studyTarget, nextTaskTitle: next ? next.title : 'All tasks complete', nextTaskTime: next ? (next.startTime || '') : '',
        topTasksJson: JSON.stringify(tasks.slice(0, 3).map((t) => ({ title: t.title || '', time: t.startTime || '' }))),
        habitPct: score.habitPct, habitLabel: `${score.habDone}/${score.habitsTotal}`,
        weekHabitDotsJson: JSON.stringify(weekHabitDots), weekStudyPctJson: JSON.stringify(weekStudyPct),
        screenMins: Number(st.analytics?.screenTime?.sessionMinutesByDate?.[today] || 0), fitnessLabel: score.fitActive ? 'Done' : `${st.fitness?.streak || 0}d`, fitnessMins7d,
        themeWidgets: st.settings?.themeWidgets !== false, glassAlpha: Number.isFinite(Number(st.settings?.widgetGlassAlpha)) ? Number(st.settings?.widgetGlassAlpha) : 12,
        themeAccent: th.dot || '#C8B48E', themeSecondary: th.sec || '#4D9E81', themeBg: th.bg || '#08090C', themeConcept: concept
      });
    } catch (_) {}
  }

  async function bootApp() {
    try {
      hideAllBlockingOverlays();
      setupExternalFilePickerGuard();
      setupPinKeypad();

      const modalClose = document.getElementById('modal-close-btn');
      if (modalClose) {
        if (FF.Icons?.close) modalClose.innerHTML = FF.Icons.close;
        modalClose.addEventListener('click', () => U().closeModal());
      }
      const moreClose = document.getElementById('close-more-sheet');
      if (moreClose && FF.Icons?.close) moreClose.innerHTML = FF.Icons.close;

      document.getElementById('modal-backdrop')?.addEventListener('click', (e) => { if (e.target.id === 'modal-backdrop') U().closeModal(); });

      const st = S().getState();
      await applyAllAppearance();
      FF.Engines?.applyOklchPalette?.();
      FF.Engines?.syncHowlerVolume?.();
      renderHeader();
      FF.Navigation?.renderNavigation?.();
      setupStealthGestures();
      renderHome();
      FF.Motion?.animateHeaderReveal?.();
      FF.Motion?.animateCards?.(document.getElementById('view-home'));
      FF.Study?.syncTimerOnLoad?.();
      renderLiveFocusPill();
      FF.Notifications?.start?.();
      FF.Sync?.init?.();
      FF.VoiceAssistant?.init?.();

      if (FF.Native?.isNativeAndroid?.()) {
        FF.Native.getDailySteps?.().then((res) => { if (res?.steps >= 0) { S().updateState((s) => { s.analytics.stepsByDate[todayStr()] = res.steps; }, true); syncNativeWidgets(); } });
        FF.Native.consumePendingLaunchAction?.().then((launch) => {
          if (launch?.taskId) FF.Timetable?.toggleTaskComplete?.(launch.taskId, todayStr());
          if (launch?.action) FF.Native.handleNativeAction(launch.action);
        });
      }
      syncNativeWidgets();

      if (st.settings?.appLockEnabled && st.settings?.userManuallyEnabledLock && st.settings?.appLockHash) {
        openPinOverlay({ mode: 'applock', badge: 'LOCK', title: 'App Locked', sub: 'Enter 6-digit PIN' });
      } else if (!st.setupCompleted) {
        setTimeout(() => FF.SetupWizard?.open?.(), 350);
      }
      bootComplete = true;
    } catch (err) { S()?.logError?.('bootApp', err); showBootError(err); }
  }

  window.addEventListener('nexora:data-updated', () => { syncHeaderPersona(); syncNativeWidgets(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootApp);
  else bootApp();

  FF.App = {
    renderHome, renderHeader, syncHeaderPersona, applyAllAppearance, computeDailyScore,
    computeReadiness, getBossProgress, offlineExamEstimate, lookupExamDateAI,
    openBrainDumpModal, openSleepModal, openExamGoalModal, openBossBattleModal,
    renderLiveFocusPill, enterZen, exitZen, openPinOverlay, cancelPinOverlay,
    openStealthVaultFlow, openStealthSetupModal, unlockStealthFromSearch, lockStealthNow,
    isStealthUnlocked: () => stealthUnlocked,
    isPickingExternalFile: () => isPickingExternalFile, markPickingExternalFile, syncNativeWidgets
  };
})();
