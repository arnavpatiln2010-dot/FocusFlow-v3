/**
 * Focusflow/js/setupwizard.js — Nexora V13.1 5-Step Visual Setup Wizard
 * • Auto-launches when !st.setupCompleted (or from Settings → 01 Command & Identity)
 * • Top progress bar, GSAP transitions, Skip to Dashboard
 * • 1. Call-Sign & Identity  2. Primary Mission  3. World Calibration  4. Daily Energy  5. Style Baseline
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  const MISSIONS = [
    { id: 'jee', name: 'JEE', goal: 'JEE 2028', days: 365, focusMins: 480, chapters: ['Rotational Mechanics', 'Electrostatics', 'Chemical Bonding', 'Calculus — Integration'] },
    { id: 'neet', name: 'NEET', goal: 'NEET UG', days: 300, focusMins: 480, chapters: ['Human Physiology', 'Genetics & Evolution', 'Organic Chemistry', 'Optics'] },
    { id: 'gate', name: 'GATE / Academics', goal: 'GATE CS', days: 240, focusMins: 360, chapters: ['Algorithms & Complexity', 'Operating Systems', 'Computer Networks', 'Linear Algebra'] },
    { id: 'career', name: 'Career / Coding', goal: 'Staff / FAANG Prep', days: 120, focusMins: 240, chapters: ['Dynamic Programming', 'Distributed Systems', 'Concurrency', 'API Architecture'] },
    { id: 'glowup', name: 'Glow-Up & Style', goal: 'Peak Aesthetics & Fitness', days: 90, focusMins: 240, chapters: ['Capsule Wardrobe Audit', 'Hypertrophy Block', 'Sleep Optimization'] }
  ];

  const SKIN_DEPTHS = [
    { id: 'Fair', hex: '#F3D4C0' },
    { id: 'Light-Medium', hex: '#DFB695' },
    { id: 'Wheatish', hex: '#C6926B' },
    { id: 'Olive-Tan', hex: '#A97652' },
    { id: 'Deep', hex: '#6E4632' }
  ];

  let currentStep = 1;
  let draft = {};

  function calcSleepHours(bed, wake) {
    const [bh, bm] = String(bed || '23:00').split(':').map(Number);
    const [wh, wm] = String(wake || '07:00').split(':').map(Number);
    let diff = (wh * 60 + wm) - (bh * 60 + bm);
    if (diff <= 0) diff += 24 * 60;
    return Number((diff / 60).toFixed(1));
  }

  function renderStep() {
    const container = document.getElementById('nx-wizard-body');
    const prog = document.getElementById('nx-wizard-progress');
    if (!container) return;
    if (prog) prog.style.width = `${(currentStep / 2) * 100}%`;

    let html = '';

    if (currentStep === 1) {
      const initial = (draft.name || 'N').trim().charAt(0).toUpperCase() || 'N';
      html = `
        <div class="nx-wiz-step" style="display:flex;flex-direction:column;gap:1.15rem;padding:0.25rem 0;">
          <div class="nx-wiz-preview glass-card" style="padding:1.1rem 1.15rem;gap:0.95rem;">
            <span class="avatar-circle" id="wiz-prev-avatar">${FF.Utils.escapeHtml(initial)}</span>
            <div>
              <div class="tiny-note" id="wiz-prev-alias" style="letter-spacing:0.12em;font-weight:700;">${FF.Utils.escapeHtml(draft.appAlias || 'NEXORA')}</div>
              <strong id="wiz-prev-name" style="font-size:1.02rem;display:block;margin-top:0.15rem;">Command ready, ${FF.Utils.escapeHtml(draft.name || 'Friend')}</strong>
            </div>
          </div>
          <div class="form-group" style="gap:0.48rem;margin:0;">
            <label class="form-label" for="wiz-name">Call-Sign / Name</label>
            <input type="text" id="wiz-name" class="input-field" value="${FF.Utils.escapeHtml(draft.name)}" placeholder="e.g. Arnav" />
          </div>
          <div class="form-group" style="gap:0.48rem;margin:0;">
            <label class="form-label" for="wiz-alias">App Wordmark</label>
            <input type="text" id="wiz-alias" class="input-field" value="${FF.Utils.escapeHtml(draft.appAlias)}" placeholder="NEXORA" />
          </div>
        </div>`;
    } else {
      html = `
        <div class="nx-wiz-step" style="display:flex;flex-direction:column;gap:1.05rem;padding:0.25rem 0;">
          <p class="muted-text" style="font-size:0.82rem;margin:0;">Select your Primary Mission — auto-calibrates target date, daily focus quota, and starter syllabus.</p>
          <div class="nx-wiz-grid" style="display:grid;grid-template-columns:1fr;gap:0.75rem;">
            ${MISSIONS.map((m) => `
              <button type="button" class="nx-wiz-card glass-card ${draft.missionId === m.id ? 'active' : ''}" data-wiz-mission="${m.id}" style="padding:1rem 1.1rem;text-align:left;display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:0.95rem;">${m.name}</strong>
                <span class="tiny-note">${m.goal} • ${(m.focusMins / 60).toFixed(0)}h/day</span>
              </button>
            `).join('')}
          </div>
        </div>`;
    }

    container.innerHTML = html;
    if (window.gsap) {
      try { window.gsap.fromTo(container.firstElementChild, { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.28, ease: 'power2.out' }); } catch (_) {}
    }
    bindStepEvents();
  }

  function bindStepEvents() {
    document.getElementById('wiz-name')?.addEventListener('input', (e) => {
      draft.name = e.target.value;
      const av = document.getElementById('wiz-prev-avatar');
      const nm = document.getElementById('wiz-prev-name');
      if (av) av.textContent = (draft.name || 'N').trim().charAt(0).toUpperCase() || 'N';
      if (nm) nm.textContent = `Command ready, ${draft.name || 'Friend'}`;
    });
    document.getElementById('wiz-alias')?.addEventListener('input', (e) => {
      draft.appAlias = e.target.value.toUpperCase();
      const al = document.getElementById('wiz-prev-alias');
      if (al) al.textContent = draft.appAlias || 'NEXORA';
    });

    document.querySelectorAll('[data-wiz-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.missionId = btn.getAttribute('data-wiz-mission');
        const m = MISSIONS.find((x) => x.id === draft.missionId);
        if (m) draft.focusHours = Math.round(m.focusMins / 60);
        renderStep();
      });
    });
  }

  function finishWizard(skipped = false) {
    const mission = MISSIONS.find((m) => m.id === draft.missionId);
    FF.Storage?.updateState?.((s) => {
      s.setupCompleted = true;
      if (!skipped) {
        s.profile.name = (draft.name || 'Friend').trim() || 'Friend';
        s.profile.appAlias = (draft.appAlias || 'NEXORA').trim() || 'NEXORA';
        if (mission) {
          s.profile.primaryFocus = mission.name;
          s.profile.examGoal.name = mission.goal;
          s.profile.examGoal.targetDate = FF.Utils?.addDays?.(FF.Utils.todayStr(), mission.days) || s.profile.examGoal.targetDate;
          s.study.dailyTargetMinutes = mission.focusMins;
          s.studyTracker = s.studyTracker || { chapters: [], tests: [] };
          if (!s.studyTracker.chapters?.length) {
            s.studyTracker.chapters = mission.chapters.map((title, i) => ({
              id: `ch_init_${i}`,
              subject: mission.name,
              title,
              status: 'pending',
              pyqsSolved: 0,
              pyqsTarget: 40,
              strengthDays: 4,
              lastRevisedAt: new Date().toISOString()
            }));
          }
        }
      }
    });
    FF.Utils?.closeModal?.();
    FF.App?.applyAllAppearance?.();
    FF.App?.renderHeader?.();
    FF.Navigation?.renderNavigation?.();
    FF.App?.renderHome?.();
    if (!skipped) {
      setTimeout(() => FF.Guide?.startTour?.(), 260);
    } else {
      setTimeout(() => FF.Native?.openPermissionsOnboarding?.(), 260);
    }
  }

  function open() {
    const st = FF.Storage?.getState?.() || {};
    currentStep = 1;
    draft = {
      name: st.profile?.name || 'Friend',
      appAlias: st.profile?.appAlias || 'NEXORA',
      missionId: 'jee',
      focusHours: Math.round((st.study?.dailyTargetMinutes || 360) / 60)
    };

    const html = `
      <div class="nx-wizard-shell" style="padding:0.25rem 0.1rem;">
        <div class="nx-wiz-progress-track"><div id="nx-wizard-progress" class="nx-wiz-progress-bar" style="width:50%;"></div></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:0.85rem 0 1.15rem;">
          <span class="badge accent" id="nx-wiz-step-badge">STEP 1 OF 2</span>
          <button type="button" id="nx-wiz-skip-btn" class="btn btn-ghost btn-sm">Skip to Dashboard</button>
        </div>
        <div id="nx-wizard-body" style="min-height:220px;"></div>
        <div style="display:flex;justify-content:space-between;gap:0.85rem;margin-top:1.5rem;padding-top:0.85rem;border-top:1px solid rgba(255,255,255,0.08);">
          <button type="button" id="nx-wiz-prev-btn" class="btn btn-ghost" disabled style="min-width:92px;">Back</button>
          <button type="button" id="nx-wiz-next-btn" class="btn btn-primary" style="flex:1;">Continue</button>
        </div>
      </div>`;

    FF.Utils?.openModal?.({
      title: 'Nexora Setup Wizard',
      bodyHtml: html,
      onOpen: () => {
        renderStep();

        const prevBtn = document.getElementById('nx-wiz-prev-btn');
        const nextBtn = document.getElementById('nx-wiz-next-btn');
        const badge = document.getElementById('nx-wiz-step-badge');
        const syncNav = () => {
          if (badge) badge.textContent = `STEP ${currentStep} OF 2`;
          if (prevBtn) prevBtn.disabled = currentStep <= 1;
          if (nextBtn) nextBtn.textContent = currentStep >= 2 ? 'Continue to Tour' : 'Continue';
        };

        document.getElementById('nx-wiz-skip-btn')?.addEventListener('click', () => finishWizard(true));
        prevBtn?.addEventListener('click', () => {
          if (currentStep > 1) { currentStep--; renderStep(); syncNav(); }
        });
        nextBtn?.addEventListener('click', () => {
          if (currentStep < 2) { currentStep++; renderStep(); syncNav(); }
          else finishWizard(false);
        });
      }
    });
  }

  FF.SetupWizard = { open };
})();
