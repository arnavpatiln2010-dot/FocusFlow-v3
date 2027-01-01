/**
 * Focusflow/js/guide.js — Nexora V12.0 Visual App Guide & Driver.js Interactive Spotlight Tour
 * • 4 Visual Gesture Cheat Sheet cards
 * • Strict 3-line dashboard cards (Goal / Shortcut / Try It →)
 * • FF.Guide.startTour(): smooth Driver.js SVG-cutout spotlight tour across 5 key controls (with clean fallback)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const esc = (s) => (FF.Utils?.escapeHtml ? FF.Utils.escapeHtml(s) : String(s ?? ''));

  const GESTURES = [
    { ico: '👆', title: 'Hold & Drag', text: 'Hold any home card for 0.4s to reorder or cycle size (2×1 → 4×2).' },
    { ico: '🛡️', title: 'Header Swipe Panic', text: 'Swipe and double-tap the top header pill to lock into Stealth.' },
    { ico: '📖', title: 'Center Orb', text: 'Tap the floating Study Book orb to launch focus.' },
    { ico: '🔍', title: 'Stealth Search', text: 'Type your 6-digit PIN into search to reveal the Private Vault.' }
  ];

  const GUIDE_CARDS = [
    { id: 'home', tag: 'Overview', title: 'Home Command Deck', goal: 'See daily score, focus progress, readiness, and exam countdown at a glance.', shortcut: 'Hold any tile 0.4s to drag, resize, or hide widgets.' },
    { id: 'timetable', tag: 'Schedule', title: 'Timetable', goal: 'Time-block your day with conflict warnings and decompression buffers.', shortcut: 'Triage missed tasks from yesterday directly into Today or Backlog.' },
    { id: 'study', tag: 'Center Orb', title: 'Study Timer & Zen', goal: 'Run distraction-free Pomodoro sprints with cinematic intros & soundscapes.', shortcut: 'Tap the floating Study Book orb from any screen to jump in.' },
    { id: 'studyTracker', tag: 'Telemetry', title: 'Study Tracker', goal: 'Track syllabus health decay, PYQ velocity, backlogs, and test mistakes.', shortcut: 'Check Revision Due alerts before starting a new chapter.' },
    { id: 'fitness', tag: 'Training', title: 'Fitness Cockpit', goal: 'Log sets with automatic E1RM overload math and 48h muscle recovery.', shortcut: 'Compound sets (≤6 reps) automatically set 120–180s rest timers.' },
    { id: 'habits', tag: 'Rituals', title: 'Habit Rhythm', goal: 'Build daily consistency protected by Never Miss Twice alerts.', shortcut: 'Toggle Low-Energy MVA mode on tired days to save streaks.' },
    { id: 'styleStudio', tag: 'Stylist', title: 'Style Studio', goal: 'Balance 60-30-10 outfits, undertone match, proportions, and Cost-Per-Wear.', shortcut: 'Drag garments with Matter.js physics or run the 5-4-3-2-1 packer.' },
    { id: 'analytics', tag: 'Insights', title: 'Analytics & Readiness', goal: 'Measure Sleep + Study + Workout readiness and Peak Focus Hours.', shortcut: 'Log sleep nightly to unlock accurate PR vs recovery cues.' },
    { id: 'settings', tag: 'System', title: 'Settings & 20 Worlds', goal: '6 executive tiers for worlds, OKLCH optics, physics, audio & offline AI.', shortcut: 'Re-run the 5-Step Setup Wizard or Spotlight Tour anytime.' }
  ];

  const TOUR_STEPS = [
    { view: 'home', selector: '#app-header', title: 'Header Profile & Date Pill', text: 'Swipe and double-tap this header pill anytime to panic-lock Stealth.' },
    { view: 'home', selector: '#nx-center-orb-btn', title: 'Center Study Orb', text: 'Tap the floating Study Book orb from any screen to launch deep focus.' },
    { view: 'home', selector: '#home-bento-grid .bento-card', title: 'Home Bento Widget', text: 'Hold any card for 0.4s to drag, nudge, or resize between 2×1 and 4×2.' },
    { view: 'timetable', selector: '#tt-add-btn', title: 'Timetable + Task', text: 'Schedule blocks with overlap protection and 5–10m decompression buffers.' },
    { view: 'home', selector: '#mobile-nav', title: '5-Slot Navigation Dock', text: 'Customize slots 1, 2, and 4 in Settings while Study Orb stays centered.' }
  ];

  let activeDriver = null;
  let fallbackIdx = -1;

  function renderSection(activeTab = 'all', query = '') {
    const q = String(query || '').trim().toLowerCase();
    const filtered = GUIDE_CARDS.filter((c) => {
      const tabOk = activeTab === 'all' || c.id === activeTab;
      return tabOk && (!q || c.title.toLowerCase().includes(q) || c.goal.toLowerCase().includes(q) || c.shortcut.toLowerCase().includes(q));
    });

    return `
      <div class="stack-md">
        <div class="glass-card card-pad stack-sm">
          <div class="flex-between" style="flex-wrap:wrap;gap:0.45rem;">
            <span class="badge-pill">INTERACTIVE WALKTHROUGH</span>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              <button type="button" class="btn btn-sage btn-sm" id="guide-open-wizard">Setup Wizard</button>
              <button type="button" class="btn btn-primary btn-sm" id="guide-start-tour">Start Tour →</button>
            </div>
          </div>
          <div class="nx-gesture-grid">
            ${GESTURES.map((g) => `
              <div class="nx-gesture-card">
                <span class="nx-gesture-ico">${g.ico}</span>
                <strong style="font-size:0.84rem;">${esc(g.title)}</strong>
                <div class="tiny-note">${esc(g.text)}</div>
              </div>`).join('')}
          </div>
        </div>

        <div class="glass-card card-pad stack-sm">
          <input id="guide-search-inp" class="input-field" value="${esc(query)}" placeholder="Filter dashboards...">
          <div class="segmented-pill-row" style="margin:0;">
            <button type="button" class="segmented-pill-item ${activeTab === 'all' ? 'active' : ''}" data-g-tab="all">All</button>
            ${GUIDE_CARDS.map((m) => `<button type="button" class="segmented-pill-item ${activeTab === m.id ? 'active' : ''}" data-g-tab="${m.id}">${esc(m.tag)}</button>`).join('')}
          </div>
        </div>

        ${filtered.map((item) => `
          <article class="glass-card card-pad stack-sm">
            <div class="flex-between">
              <strong style="font-family:var(--font-display);font-size:1.2rem;">${esc(item.title)}</strong>
              <span class="badge-pill">${esc(item.tag)}</span>
            </div>
            <div class="nx-guide-line"><strong>🎯 Goal:</strong> ${esc(item.goal)}</div>
            <div class="nx-guide-line"><strong>⚡ Shortcut:</strong> ${esc(item.shortcut)}</div>
            <div><button type="button" class="btn btn-primary btn-sm" data-guide-jump="${esc(item.id)}">Try It →</button></div>
          </article>`).join('')}
      </div>`;
  }

  function stopTour() {
    fallbackIdx = -1;
    if (activeDriver) {
      try { activeDriver.destroy(); } catch (_) {}
      activeDriver = null;
    }
    document.getElementById('nx-tour-overlay')?.remove();
  }

  function runFallbackStep() {
    if (fallbackIdx < 0 || fallbackIdx >= TOUR_STEPS.length) { stopTour(); return; }
    const step = TOUR_STEPS[fallbackIdx];
    if (FF.Navigation?.getCurrentView?.() !== step.view) FF.Navigation?.goTo?.(step.view, false);

    setTimeout(() => {
      if (fallbackIdx < 0) return;
      const target = document.querySelector(step.selector);
      let ov = document.getElementById('nx-tour-overlay');
      if (!ov) {
        ov = document.createElement('div');
        ov.id = 'nx-tour-overlay';
        ov.className = 'nx-tour-overlay';
        document.body.appendChild(ov);
      }

      const rect = target ? target.getBoundingClientRect() : { left: 24, top: 120, width: window.innerWidth - 48, height: 64, bottom: 184 };
      const pad = 6;
      const top = Math.max(4, rect.top - pad);
      const left = Math.max(4, rect.left - pad);
      const w = Math.min(window.innerWidth - 8, rect.width + pad * 2);
      const h = rect.height + pad * 2;
      const placeAbove = rect.bottom + 170 > window.innerHeight;
      const tipTop = placeAbove ? Math.max(12, top - 142) : Math.min(window.innerHeight - 148, top + h + 14);

      ov.innerHTML = `
        <div class="nx-tour-ring" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px;"></div>
        <div class="nx-tour-tooltip" style="top:${tipTop}px;">
          <div class="flex-between">
            <span class="badge-pill tabular-nums">TOUR ${fallbackIdx + 1}/${TOUR_STEPS.length}</span>
            <button type="button" class="btn btn-ghost btn-sm" id="nx-tour-skip">Skip</button>
          </div>
          <strong style="font-size:0.95rem;">${esc(step.title)}</strong>
          <div class="tiny-note" style="color:var(--ink-soft);">${esc(step.text)}</div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-primary btn-sm" id="nx-tour-next">${fallbackIdx === TOUR_STEPS.length - 1 ? 'Done ✓' : 'Next →'}</button>
          </div>
        </div>`;

      ov.querySelector('#nx-tour-skip').onclick = stopTour;
      ov.querySelector('#nx-tour-next').onclick = () => {
        fallbackIdx++;
        if (fallbackIdx >= TOUR_STEPS.length) {
          stopTour();
          FF.Utils?.showToast?.('Tour complete');
        } else {
          runFallbackStep();
        }
      };
    }, 180);
  }

  function startTour() {
    stopTour();
    const driverFactory = window.driver?.js?.driver;
    if (typeof driverFactory !== 'function') {
      fallbackIdx = 0;
      runFallbackStep();
      return;
    }

    FF.Navigation?.goTo?.('home', false);
    setTimeout(() => {
      try {
        activeDriver = driverFactory({
          showProgress: true,
          animate: true,
          overlayOpacity: 0.78,
          stagePadding: 8,
          stageRadius: 16,
          popoverClass: 'nx-driver-popover',
          nextBtnText: 'Next →',
          prevBtnText: '← Back',
          doneBtnText: 'Done ✓',
          onDestroyStarted: () => {
            try { activeDriver?.destroy?.(); } catch (_) {}
            activeDriver = null;
          },
          steps: TOUR_STEPS.map((s) => ({
            element: () => {
              if (FF.Navigation?.getCurrentView?.() !== s.view) {
                FF.Navigation?.goTo?.(s.view, false);
              }
              return document.querySelector(s.selector) || document.getElementById('app-header');
            },
            popover: {
              title: s.title,
              description: s.text,
              side: s.selector === '#mobile-nav' || s.selector === '#nx-center-orb-btn' ? 'top' : 'bottom',
              align: 'center'
            }
          }))
        });
        activeDriver.drive();
      } catch (_) {
        activeDriver = null;
        fallbackIdx = 0;
        runFallbackStep();
      }
    }, 140);
  }

  FF.Guide = { GESTURES, GUIDE_CARDS, renderSection, startTour, stopTour };
})();
