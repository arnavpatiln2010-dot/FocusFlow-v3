/**
 * Focusflow/js/setupwizard.js — Nexora V11.1 Interactive 5-Step Visual Setup Wizard
 * • Zero text walls: chips, swatches, sliders, dual-time wheels, theme carousel & live preview card
 * • Auto-launches on first boot (!st.setupCompleted) or anytime from Settings
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const S = () => FF.Storage;
  const U = () => FF.Utils;
  const T = () => window.NexoraThemes;
  const esc = (s) => (U()?.escapeHtml ? U().escapeHtml(s) : String(s ?? ''));

  const MISSIONS = [
    {
      id: 'jee', icon: '⚡', label: 'JEE (Engineering)', tag: '6h/day • PCM',
      focusHours: 6, examName: 'JEE Main', daysOut: 270,
      chapters: [
        { subject: 'Physics', name: 'Kinematics' },
        { subject: 'Physics', name: 'Laws of Motion' },
        { subject: 'Physics', name: 'Electrostatics' },
        { subject: 'Chemistry', name: 'Chemical Bonding' },
        { subject: 'Chemistry', name: 'Thermodynamics' },
        { subject: 'Chemistry', name: 'General Organic Chem' },
        { subject: 'Mathematics', name: 'Calculus Limits' },
        { subject: 'Mathematics', name: 'Matrices & Determinants' },
        { subject: 'Mathematics', name: 'Coordinate Geometry' }
      ]
    },
    {
      id: 'neet', icon: '🧬', label: 'NEET (Medical)', tag: '6h/day • PCB',
      focusHours: 6, examName: 'NEET UG', daysOut: 240,
      chapters: [
        { subject: 'Physics', name: 'Optics & Waves' },
        { subject: 'Physics', name: 'Current Electricity' },
        { subject: 'Chemistry', name: 'Equilibrium' },
        { subject: 'Chemistry', name: 'Biomolecules' },
        { subject: 'Mathematics', name: 'Cell Biology (Bio)' },
        { subject: 'Mathematics', name: 'Human Physiology (Bio)' }
      ]
    },
    {
      id: 'gate', icon: '🎓', label: 'GATE / Academics', tag: '5h/day • Mastery',
      focusHours: 5, examName: 'GATE', daysOut: 210, chapters: []
    },
    {
      id: 'career', icon: '💼', label: 'Career / Coding', tag: '4h/day • Deep Work',
      focusHours: 4, examName: 'Portfolio Sprint', daysOut: 90, chapters: []
    },
    {
      id: 'glowup', icon: '🔥', label: 'Glow-Up & Style', tag: '4h/day • Aesthetics',
      focusHours: 4, examName: '90-Day Transform', daysOut: 90, chapters: []
    }
  ];

  const FEATURED_WORLDS = [
    'f1-pitwall', 'porsche-gt', 'spider-man', 'crimson-alloy',
    'kyoto-bamboo', 'event-horizon', 'abyssal-monarch', 'none'
  ];

  const TONES = [
    { id: 'Fair', hex: '#F1D2B6' },
    { id: 'Wheatish', hex: '#D6A87C' },
    { id: 'Medium Tan', hex: '#B47E52', label: 'Tan' },
    { id: 'Deep', hex: '#6F4529' }
  ];

  const FITS = ['Slim', 'Regular', 'Relaxed', 'Oversized'];
  const VIBES = ['Smart Casual', 'Old Money Minimal', 'Streetwear', 'Dark Monochrome'];
  const SPLITS = [
    { id: 'ppl', label: 'Push/Pull/Legs' },
    { id: 'ul', label: 'Upper/Lower' },
    { id: 'fb', label: 'Full Body' },
    { id: 'cardio', label: 'Cardio' }
  ];

  let step = 1;
  let draft = null;

  function calcSleepHours(bed, wake) {
    const p = (t) => {
      const [h, m] = String(t || '00:00').split(':').map(Number);
      return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
    };
    let diff = p(wake) - p(bed);
    if (diff <= 0) diff += 1440;
    return Math.max(1, Math.min(14, Math.round((diff / 60) * 2) / 2));
  }

  function initDraft() {
    const st = S().getState();
    const ss = st.styleStudio?.profile || {};
    draft = {
      name: st.profile?.name && st.profile.name !== 'Friend' ? st.profile.name : '',
      alias: st.profile?.appAlias || 'NEXORA',
      missionId: 'jee',
      worldId: st.settings?.conceptTheme || 'none',
      videoOpacity: Math.round((st.settings?.videoOpacity ?? 0.90) * 100),
      focusHours: Math.round((st.study?.dailyTargetMinutes || 360) / 60),
      splitId: 'ppl',
      bedtime: st.sleep?.bedtime || '23:00',
      wakeTime: st.sleep?.wakeTime || '07:00',
      depth: ss.depth || 'Wheatish',
      undertone: ss.undertone || 'Warm',
      build: ss.build || 'Athletic',
      fit: ss.fit || 'Relaxed',
      vibe: ss.vibe || 'Smart Casual'
    };
  }

  function ensureOverlay() {
    let ov = document.getElementById('nx-setup-wizard');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'nx-setup-wizard';
      ov.className = 'nx-wizard-overlay hidden';
      document.body.appendChild(ov);
    }
    return ov;
  }

  function close() {
    const ov = document.getElementById('nx-setup-wizard');
    if (ov) {
      ov.classList.add('hidden');
      ov.innerHTML = '';
    }
  }

  function commitWizard(skipped = false) {
    const mission = MISSIONS.find((m) => m.id === draft?.missionId) || MISSIONS[0];
    const sleepHrs = calcSleepHours(draft?.bedtime || '23:00', draft?.wakeTime || '07:00');
    const today = U().todayStr();

    S().updateState((st) => {
      st.setupCompleted = true;
      if (skipped) return;

      st.profile.name = (draft.name || '').trim() || 'Friend';
      st.profile.appAlias = ((draft.alias || '').trim() || 'NEXORA').toUpperCase();
      st.profile.primaryFocus = mission.label;
      st.profile.examGoal = {
        ...(st.profile.examGoal || {}),
        name: mission.examName,
        targetDate: U().addDays(today, mission.daysOut)
      };

      st.settings.conceptTheme = draft.worldId || 'none';
      st.settings.videoOpacity = Math.max(0.30, Math.min(1.0, (draft.videoOpacity || 90) / 100));

      st.study.dailyTargetMinutes = Math.max(60, (draft.focusHours || 6) * 60);
      st.sleep.bedtime = draft.bedtime || '23:00';
      st.sleep.wakeTime = draft.wakeTime || '07:00';
      st.sleep.targetHours = sleepHrs;

      st.styleStudio.profile = {
        ...(st.styleStudio.profile || {}),
        depth: draft.depth || 'Wheatish',
        undertone: draft.undertone || 'Warm',
        build: draft.build || 'Athletic',
        fit: draft.fit || 'Relaxed',
        vibe: draft.vibe || 'Smart Casual'
      };

      // Seed initial Study Tracker chapters cleanly only when empty
      st.studyTracker = st.studyTracker || { chapters: [], backlog: [], tests: [], recoveryDays: {} };
      if (mission.chapters.length && (!st.studyTracker.chapters || !st.studyTracker.chapters.length)) {
        st.studyTracker.chapters = mission.chapters.map((c) => ({
          id: U().uid('ch'),
          subject: c.subject,
          name: c.name,
          stages: { theory: false, dpp: false, pyq: false, r1: false, r2: false, r3: false },
          questionsSolved: 0,
          accuracySum: 0,
          accuracyCount: 0,
          timeSpentMins: 0,
          lastRevisedAt: null,
          createdAt: Date.now()
        }));
      }

      // Configure starter workout split preference
      st.fitness.selectedSplit = draft.splitId || 'ppl';
    });

    close();
    T()?.applyTheme?.(draft?.worldId || S().getState().settings.conceptTheme || 'none');
    FF.App?.applyAllAppearance?.();
    FF.App?.renderHeader?.();
    FF.Navigation?.renderNavigation?.();
    FF.App?.renderHome?.();
    FF.Motion?.animateHeaderReveal?.();
    if (!skipped) U().showToast('Command deck calibrated');
  }

  function renderStepBody() {
    if (step === 1) {
      const nameShow = (draft.name || '').trim() || 'Friend';
      const aliasShow = ((draft.alias || '').trim() || 'NEXORA').toUpperCase();
      return `
        <h3 style="margin:0;font-family:var(--font-display);font-size:1.4rem;">Call-Sign &amp; Identity</h3>
        <div class="nx-wiz-live-preview">
          <div class="avatar-circle" id="wz-prev-av" style="width:42px;height:42px;font-size:1.05rem;">${esc(nameShow[0].toUpperCase())}</div>
          <div class="header-text-stack">
            <span class="header-date" id="wz-prev-alias">${esc(aliasShow)} • DAILY COMMAND</span>
            <span class="header-greeting" id="wz-prev-greet" style="font-size:1.05rem;">Ready, ${esc(nameShow)}</span>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="wz-name">Your Name</label>
          <input id="wz-name" class="input-field" value="${esc(draft.name)}" placeholder="e.g. Arnav" autocomplete="off">
        </div>
        <div class="form-group">
          <label class="form-label" for="wz-alias">App Alias</label>
          <input id="wz-alias" class="input-field" value="${esc(draft.alias)}" placeholder="NEXORA" maxlength="16" autocomplete="off">
        </div>`;
    }

    if (step === 2) {
      return `
        <h3 style="margin:0;font-family:var(--font-display);font-size:1.4rem;">Primary Mission</h3>
        <div class="nx-wiz-mission-grid">
          ${MISSIONS.map((m, idx) => `
            <button type="button" class="nx-wiz-mission-card ${idx === MISSIONS.length - 1 ? 'full' : ''} ${draft.missionId === m.id ? 'active' : ''}" data-wz-mission="${m.id}">
              <span style="font-size:1.45rem;line-height:1;">${m.icon}</span>
              <div>
                <div style="font-weight:800;font-size:0.86rem;">${esc(m.label)}</div>
                <div class="tiny-note">${esc(m.tag)}</div>
              </div>
            </button>`).join('')}
        </div>`;
    }

    if (step === 3) {
      const cat = T()?.getCatalog?.() || [];
      const worlds = FEATURED_WORLDS.map((id) => cat.find((w) => w.id === id)).filter(Boolean);
      return `
        <h3 style="margin:0;font-family:var(--font-display);font-size:1.4rem;">World Calibration</h3>
        <div class="nx-wiz-carousel">
          ${worlds.map((w) => {
            const meta = T()?.getTheme?.(w.id) || w;
            const img = meta.briefing || meta.wallpaper || meta.zen || '';
            return `
              <button type="button" class="nx-wiz-world-card ${draft.worldId === w.id ? 'active' : ''}" data-wz-world="${w.id}" style="--wt-dot:${esc(w.dot)};">
                ${img ? `<img src="${img}" alt="">` : ''}
                <span style="display:flex;align-items:center;gap:0.4rem;">${T()?.renderCrest?.(w.id, 26) || ''}<strong style="font-size:0.86rem;">${esc(w.name)}</strong></span>
                <span class="tiny-note" style="color:rgba(244,245,247,0.82);">${esc(w.sub)}</span>
              </button>`;
          }).join('')}
        </div>
        <div class="glass-subcard stack-sm">
          <div class="flex-between">
            <strong style="font-size:0.82rem;">Glass Clarity</strong>
            <span class="badge-pill tabular-nums" id="wz-clar-val">${draft.videoOpacity}%</span>
          </div>
          <input type="range" id="wz-clar-slider" min="30" max="100" step="2" value="${draft.videoOpacity}" style="width:100%;accent-color:var(--accent-primary);">
        </div>`;
    }

    if (step === 4) {
      const sleepHrs = calcSleepHours(draft.bedtime, draft.wakeTime);
      return `
        <h3 style="margin:0;font-family:var(--font-display);font-size:1.4rem;">Daily Energy &amp; Routine</h3>
        <div class="stack-sm">
          <span class="form-label">Daily Focus Target</span>
          <div class="chip-group">
            ${[4, 6, 8, 10].map((h) => `<button type="button" class="chip-btn ${draft.focusHours === h ? 'active' : ''}" style="flex:1;justify-content:center;" data-wz-fh="${h}">${h}h</button>`).join('')}
          </div>
        </div>
        <div class="stack-sm">
          <span class="form-label">Workout Split</span>
          <div class="grid-2">
            ${SPLITS.map((sp) => `<button type="button" class="chip-btn ${draft.splitId === sp.id ? 'active' : ''}" style="justify-content:center;" data-wz-sp="${sp.id}">${esc(sp.label)}</button>`).join('')}
          </div>
        </div>
        <div class="glass-subcard stack-sm">
          <div class="flex-between">
            <span class="form-label">Sleep Target</span>
            <span class="badge-pill badge-sage tabular-nums" id="wz-slp-hrs">${sleepHrs.toFixed(1)}h</span>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="wz-bed">Bedtime</label>
              <input id="wz-bed" type="time" class="input-field" value="${esc(draft.bedtime)}">
            </div>
            <div class="form-group">
              <label class="form-label" for="wz-wake">Wake Time</label>
              <input id="wz-wake" type="time" class="input-field" value="${esc(draft.wakeTime)}">
            </div>
          </div>
        </div>`;
    }

    return `
      <h3 style="margin:0;font-family:var(--font-display);font-size:1.4rem;">Style Studio Baseline</h3>
      <div class="stack-sm">
        <span class="form-label">Skin Depth</span>
        <div class="nx-wiz-swatch-row">
          ${TONES.map((t) => `
            <button type="button" class="nx-wiz-swatch ${draft.depth === t.id ? 'active' : ''}" data-wz-tone="${t.id}">
              <span class="nx-wiz-dot" style="background:${t.hex};"></span>
              <span>${esc(t.label || t.id)}</span>
            </button>`).join('')}
        </div>
      </div>
      <div class="stack-sm">
        <span class="form-label">Undertone</span>
        <div class="grid-2">
          ${['Warm', 'Cool', 'Neutral', 'Olive'].map((u) => `<button type="button" class="chip-btn ${draft.undertone === u ? 'active' : ''}" style="justify-content:center;" data-wz-ut="${u}">${u}</button>`).join('')}
        </div>
      </div>
      <div class="stack-sm">
        <span class="form-label">Build Silhouette</span>
        <div class="grid-2">
          ${['Slim', 'Athletic', 'Broad', 'Relaxed'].map((b) => `<button type="button" class="chip-btn ${draft.build === b ? 'active' : ''}" style="justify-content:center;" data-wz-build="${b}">${b}</button>`).join('')}
        </div>
      </div>`;
  }

  function render() {
    const ov = ensureOverlay();
    const pct = (step / 5) * 100;
    ov.classList.remove('hidden');
    ov.innerHTML = `
      <div class="nx-wiz-card" role="dialog" aria-modal="true" aria-label="Setup Wizard">
        <div class="nx-wiz-top">
          <span class="badge-pill tabular-nums">STEP ${step} OF 5</span>
          <button type="button" class="btn btn-ghost btn-sm" id="wz-skip">Skip to Dashboard</button>
        </div>
        <div class="nx-wiz-progress"><div class="nx-wiz-progress-fill" style="width:${pct}%;"></div></div>
        <div class="nx-wiz-body" id="wz-body">${renderStepBody()}</div>
        <div class="nx-wiz-footer">
          <button type="button" class="btn btn-ghost btn-sm" id="wz-back" ${step === 1 ? 'disabled style="opacity:0.4;"' : ''}>← Back</button>
          <button type="button" class="btn btn-primary" id="wz-next">${step === 5 ? 'Launch Nexora →' : 'Next →'}</button>
        </div>
      </div>`;

    const body = ov.querySelector('#wz-body');
    U().hydrateGlassPickers?.(body);
    if (window.gsap) {
      window.gsap.fromTo(body, { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: 0.24, ease: 'power3.out', clearProps: 'transform,opacity' });
    }

    ov.querySelector('#wz-skip').onclick = () => commitWizard(true);
    ov.querySelector('#wz-back').onclick = () => { if (step > 1) { step--; render(); } };
    ov.querySelector('#wz-next').onclick = () => {
      if (step < 5) { step++; render(); }
      else commitWizard(false);
    };

    // Step 1 bindings
    body.querySelector('#wz-name')?.addEventListener('input', (e) => {
      draft.name = e.target.value;
      const n = draft.name.trim() || 'Friend';
      body.querySelector('#wz-prev-av').textContent = n[0].toUpperCase();
      body.querySelector('#wz-prev-greet').textContent = `Ready, ${n}`;
    });
    body.querySelector('#wz-alias')?.addEventListener('input', (e) => {
      draft.alias = e.target.value;
      const a = (draft.alias.trim() || 'NEXORA').toUpperCase();
      body.querySelector('#wz-prev-alias').textContent = `${a} • DAILY COMMAND`;
    });

    // Step 2 bindings
    body.querySelectorAll('[data-wz-mission]').forEach((b) => {
      b.onclick = () => {
        draft.missionId = b.dataset.wzMission;
        const m = MISSIONS.find((x) => x.id === draft.missionId);
        if (m) draft.focusHours = m.focusHours;
        U().haptic?.(6);
        render();
      };
    });

    // Step 3 bindings
    body.querySelectorAll('[data-wz-world]').forEach((b) => {
      b.onclick = () => {
        draft.worldId = b.dataset.wzWorld;
        document.documentElement.setAttribute('data-concept', draft.worldId);
        T()?.mountEffects?.(draft.worldId);
        U().haptic?.(6);
        render();
      };
    });
    body.querySelector('#wz-clar-slider')?.addEventListener('input', (e) => {
      draft.videoOpacity = Number(e.target.value);
      body.querySelector('#wz-clar-val').textContent = `${draft.videoOpacity}%`;
      document.documentElement.style.setProperty('--video-opacity', (draft.videoOpacity / 100).toFixed(2));
    });

    // Step 4 bindings
    body.querySelectorAll('[data-wz-fh]').forEach((b) => {
      b.onclick = () => { draft.focusHours = Number(b.dataset.wzFh); render(); };
    });
    body.querySelectorAll('[data-wz-sp]').forEach((b) => {
      b.onclick = () => { draft.splitId = b.dataset.wzSp; render(); };
    });
    const syncSleep = () => {
      const bed = body.querySelector('#wz-bed')?.value || draft.bedtime;
      const wake = body.querySelector('#wz-wake')?.value || draft.wakeTime;
      draft.bedtime = bed; draft.wakeTime = wake;
      const out = body.querySelector('#wz-slp-hrs');
      if (out) out.textContent = `${calcSleepHours(bed, wake).toFixed(1)}h`;
    };
    body.querySelector('#wz-bed')?.addEventListener('change', syncSleep);
    body.querySelector('#wz-wake')?.addEventListener('change', syncSleep);

    // Step 5 bindings
    body.querySelectorAll('[data-wz-tone]').forEach((b) => { b.onclick = () => { draft.depth = b.dataset.wzTone; render(); }; });
    body.querySelectorAll('[data-wz-ut]').forEach((b) => { b.onclick = () => { draft.undertone = b.dataset.wzUt; render(); }; });
    body.querySelectorAll('[data-wz-build]').forEach((b) => { b.onclick = () => { draft.build = b.dataset.wzBuild; render(); }; });
  }

  function open() {
    step = 1;
    initDraft();
    render();
  }

  function maybeAutoLaunch() {
    const st = S()?.getState?.();
    if (st && st.setupCompleted !== true) {
      setTimeout(() => open(), 220);
    }
  }

  FF.SetupWizard = { open, close, maybeAutoLaunch };
})();
