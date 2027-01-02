/**
 * Focusflow/js/guide.js — Nexora V13.1 Visual Cheat Sheet, 12 Strict 3-Line Cards & Driver.js Spotlight Tour
 * • 4 Visual Gesture Cheat Sheet cards
 * • 12 strict 3-line cards (Goal, Shortcut, Try It ->) covering all V13.1 modules
 * • Driver.js SVG Spotlight Tour with frosted-glass popover styling + built-in fallback
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  const GESTURES = [
    { title: 'Hold & Drag', desc: 'Long-press any Home bento tile to reorder, resize (2×1–4×2), or hide.' },
    { title: 'Header Swipe Panic', desc: 'Swipe header horizontally then double-tap to instantly engage Stealth Lock.' },
    { title: 'Center Orb', desc: 'Tap the raised center Study Orb from anywhere to open the Focus Timer.' },
    { title: 'Stealth Search', desc: 'Enter your 6-digit PIN or "stealth mode" inside Smart Typer Search.' }
  ];

  const GUIDE_CARDS = [
    { id: 'home', title: 'Home Command Deck', goal: 'Live briefing, score index & modular bento tiles.', shortcut: 'Long-press any tile to drag or resize.', tryAction: 'home' },
    { id: 'timetable', title: 'Timetable & Collision Guard', goal: 'Schedule blocks with overlap protection & +10m buffers.', shortcut: 'Tap + Task or use Midnight Triage.', tryAction: 'timetable' },
    { id: 'study', title: 'Study Timer & Zen', goal: 'Deep focus presets, Zen curtain & offline PDFs.', shortcut: 'Tap Center Orb or Zen Mode.', tryAction: 'study' },
    { id: 'zen_cockpit', title: 'Virtual Cockpit & Eye-Tracker', goal: 'Gyroscope F1/Kyoto/Stark cockpit & 1-min drift alert.', shortcut: 'Toggle in Settings → 03/05 & enter Zen.', tryAction: 'zen_cockpit' },
    { id: 'voice_ai', title: 'Multilingual AI Assistant', goal: 'Hindi, Marathi, Hinglish & Manglish voice/text tools.', shortcut: 'Tap floating Mic FAB to schedule & log.', tryAction: 'voice_ai' },
    { id: 'studyTracker', title: 'Study Tracker & Ebbinghaus', goal: 'Forgetting-curve retention decay, PYQs & mistake tags.', shortcut: 'Revise chapters flagged Revision Due.', tryAction: 'studyTracker' },
    { id: 'fitness', title: 'Fitness & Recovery Radar', goal: 'Epley E1RM PRs, 48h muscle recovery & rest timers.', shortcut: 'Hit a PR for confetti & coin tumble.', tryAction: 'fitness' },
    { id: 'habits', title: 'Habit Rhythm & Freezes', goal: 'Never Miss Twice escalation & Streak Freeze tokens.', shortcut: 'Earn +1 Freeze per 7 consecutive 100% days.', tryAction: 'habits' },
    { id: 'styleStudio', title: 'Style Studio & Physics', goal: '60-30-10 balance, CPW, 5-4-3-2-1 packing & Matter.js.', shortcut: 'Upload garments for auto color/fabric tags.', tryAction: 'styleStudio' },
    { id: 'analytics', title: 'Analytics & Readiness', goal: 'Daily Readiness Index & Peak Focus Hours heatmap.', shortcut: 'Log sleep to calibrate readiness.', tryAction: 'analytics' },
    { id: 'recap', title: 'Blockbuster 15s Daily Recap', goal: 'Compile a 9:16 vertical reel with Time Conversion.', shortcut: 'Launch from Settings → 06 Telemetry.', tryAction: 'recap' },
    { id: 'settings', title: '6-Tier Settings & Galaxy F23', goal: '21 worlds, OKLCH, 24 motion channels & 60fps profiler.', shortcut: 'Tune hardware & feature toggles anytime.', tryAction: 'settings' }
  ];

  function runTryAction(actionId) {
    if (actionId === 'voice_ai') {
      FF.VoiceAssistant?.open?.();
    } else if (actionId === 'recap') {
      FF.CinemaTrailer?.open?.();
    } else if (actionId === 'zen_cockpit') {
      FF.Navigation?.navigate?.('study');
      setTimeout(() => FF.App?.enterZen?.(), 180);
    } else {
      FF.Navigation?.navigate?.(actionId);
    }
  }

  function renderHtml() {
    return `
      <div class="nx-guide-wrap">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.6rem;margin-bottom:0.85rem;">
          <div>
            <h3 style="margin:0;">Interactive Field Guide</h3>
            <span class="tiny-note">Gestures, 12 modules &amp; Spotlight Tour</span>
          </div>
          <button type="button" id="nx-start-spotlight-tour" class="btn btn-primary btn-sm">Start Spotlight Tour</button>
        </div>

        <div class="nx-gesture-grid">
          ${GESTURES.map((g) => `
            <div class="nx-gesture-card glass-card">
              <strong>${g.title}</strong>
              <span class="tiny-note">${g.desc}</span>
            </div>
          `).join('')}
        </div>

        <div class="nx-guide-grid" style="margin-top:0.85rem;">
          ${GUIDE_CARDS.map((c) => `
            <div class="nx-guide-card glass-card">
              <div class="nx-guide-title"><strong>${c.title}</strong></div>
              <div class="nx-guide-line">🎯 ${c.goal}</div>
              <div class="nx-guide-line">⚡ ${c.shortcut}</div>
              <button type="button" class="btn btn-ghost btn-sm nx-guide-try" data-guide-try="${c.tryAction}">Try It →</button>
            </div>
          `).join('')}
        </div>
      </div>`;
  }

  function bindEvents(root = document) {
    root.querySelectorAll('[data-guide-try]').forEach((btn) => {
      btn.addEventListener('click', () => runTryAction(btn.getAttribute('data-guide-try')));
    });
    root.querySelector('#nx-start-spotlight-tour')?.addEventListener('click', () => startTour());
  }

  function startTour() {
    FF.Navigation?.navigate?.('home');
    setTimeout(() => {
      const steps = [
        { element: '#app-header', popover: { title: 'Command Header', description: 'Swipe horizontally then double-tap for instant Stealth Panic Lock.' } },
        { element: '#nx-center-orb-btn', popover: { title: 'Center Study Orb', description: 'Launch your Focus Timer and Zen Virtual Cockpit from anywhere.' } },
        { element: '#header-ai-btn', popover: { title: 'AI Guardian Orb', description: 'Tap the glowing header orb to talk or type in Hindi, Marathi, or English.' } },
        { element: '#home-bento-grid .bento-card', popover: { title: 'Modular Bento Deck', description: 'Long-press any tile to drag, resize, or customize your cockpit.' } },
        { element: '#tt-add-btn', popover: { title: 'Quick Timetable Slot', description: 'Schedule tasks with real-time collision guard & +10m buffers.' } },
        { element: '#mobile-nav', popover: { title: '5-Slot Navigation Dock', description: 'Your pinned views stay locked — tap More for all 9 dashboards.' } }
      ].filter((s) => document.querySelector(s.element));

      const onTourFinished = () => {
        setTimeout(() => FF.Native?.openPermissionsOnboarding?.(), 220);
      };

      const driverFn = window.driver?.js?.driver || window.driver;
      if (typeof driverFn === 'function' && steps.length) {
        try {
          const drv = driverFn({
            showProgress: true,
            animate: true,
            allowClose: true,
            popoverClass: 'nx-driver-popover',
            steps,
            onDestroyed: onTourFinished
          });
          drv.drive();
          return;
        } catch (_) {}
      }

      // Clean built-in fallback if Driver.js unavailable
      FF.Utils?.openModal?.({
        title: 'Nexora Spotlight Tour',
        bodyHtml: `
        <div style="display:grid;gap:0.55rem;">
          ${steps.map((s, i) => `<div class="glass-card" style="padding:0.6rem;"><strong>${i + 1}. ${s.popover.title}</strong><div class="tiny-note">${s.popover.description}</div></div>`).join('')}
        </div>`,
        onClose: onTourFinished
      });
    }, 220);
  }

  FF.Guide = { renderHtml, bindEvents, startTour, runTryAction, GUIDE_CARDS };
})();
