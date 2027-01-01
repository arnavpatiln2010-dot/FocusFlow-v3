/**
 * Focusflow/js/navigation.js — Nexora V10.21 Non-Shuffling 5-Slot Dock
 * • Wired to Study Tracker in More sheet & sidebar
 * • Updates floating mini-timer visibility on view switch (hidden on Study tab)
 * • Smart Typer Stealth Trigger:
 *   - First time (before configured): typing "stealth mode" opens Stealth setup
 *   - Once configured: opens ONLY when the set 6-digit PIN is typed into the search bar
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  function getDashboards() {
    const I = FF.Icons || {};
    return {
      home: { label: 'Home', short: 'Home', icon: I.home || '' },
      timetable: { label: 'Timetable', short: 'Schedule', icon: I.timetable || '' },
      study: { label: 'Study Timer', short: 'Study', icon: I.study || '' },
      studyTracker: { label: 'Study Tracker', short: 'Tracker', icon: I.studyTracker || I.analytics || '' },
      fitness: { label: 'Fitness', short: 'Fitness', icon: I.fitness || '' },
      habits: { label: 'Habits', short: 'Habits', icon: I.habits || '' },
      styleStudio: { label: 'Style Studio', short: 'Style', icon: I.styleStudio || '' },
      analytics: { label: 'Analytics', short: 'Stats', icon: I.analytics || '' },
      settings: { label: 'Settings', short: 'Settings', icon: I.settings || '' }
    };
  }

  let currentView = 'home';
  const navHistory = ['home'];

  function getCurrentView() { return currentView; }

  function goTo(viewId, pushHistory = true) {
    const DASH = getDashboards();
    if (!DASH[viewId]) return;

    if (pushHistory && viewId !== currentView) {
      navHistory.push(viewId);
      if (navHistory.length > 20) navHistory.shift();
    }
    const changed = viewId !== currentView;
    currentView = viewId;

    document.querySelectorAll('.dashboard-view').forEach((el) => el.classList.remove('active'));
    document.getElementById(`view-${viewId}`)?.classList.add('active');

    if (changed) {
      window.NexoraThemes?.triggerTransitionFx?.();
      window.NexoraThemes?.playThemeSfx?.('tap');
    }

    renderNavigation();
    refreshActiveView();
    FF.App?.renderLiveFocusPill?.();
    const activeViewEl = document.getElementById(`view-${viewId}`);
    if (changed && activeViewEl) {
      FF.Motion?.animateViewEnter?.(activeViewEl);
    }
    if (FF.Motion?.scrollToTop) FF.Motion.scrollToTop();
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goBackInApp() {
    const picker = document.getElementById('ff-glass-picker-backdrop');
    if (picker && !picker.classList.contains('hidden')) { picker.classList.add('hidden'); return true; }
    const zen = document.getElementById('zen-curtain');
    if (zen && !zen.classList.contains('hidden')) { FF.App?.exitZen?.(); return true; }
    const pin = document.getElementById('pin-lock-overlay');
    if (pin && !pin.classList.contains('hidden')) { FF.App?.cancelPinOverlay?.(); return true; }
    const modal = document.getElementById('modal-backdrop');
    if (modal && !modal.classList.contains('hidden')) { FF.Utils.closeModal(); return true; }
    const moreSheet = document.getElementById('more-sheet-backdrop');
    if (moreSheet && !moreSheet.classList.contains('hidden')) { closeMoreSheet(); return true; }
    if (currentView === 'settings' && FF.Settings?.isSubPageOpen?.()) { FF.Settings.closeSubPage(); return true; }
    if (navHistory.length > 1) { navHistory.pop(); goTo(navHistory[navHistory.length - 1], false); return true; }
    if (currentView !== 'home') { goTo('home', false); return true; }
    return false;
  }

  function refreshActiveView() {
    const target = document.getElementById(`view-${currentView}`);
    try {
      if (currentView === 'home') FF.App?.renderHome?.();
      else if (currentView === 'timetable') FF.Timetable?.render?.();
      else if (currentView === 'study') FF.Study?.render?.();
      else if (currentView === 'studyTracker') FF.StudyTracker?.render?.();
      else if (currentView === 'fitness') (window.NexoraFitness?.render || window.NexoraFitness?.init)?.();
      else if (currentView === 'habits') FF.Habits?.render?.();
      else if (currentView === 'styleStudio') FF.StyleStudio?.render?.();
      else if (currentView === 'analytics') FF.Analytics?.render?.();
      else if (currentView === 'settings') FF.Settings?.render?.();
    } catch (err) {
      FF.Storage?.logError?.(`render:${currentView}`, err);
      if (target) target.innerHTML = `<div class="glass-card card-pad"><strong style="color:#F5A3A3;">View failed to render</strong><p class="tiny-note">${FF.Utils.escapeHtml(err?.message || err)}</p></div>`;
    }
  }

  function getExplicitSlots() {
    const DASH = getDashboards();
    const st = FF.Storage?.getState?.();
    const raw = st?.navigation?.dockSlots || {};
    const arr = Array.isArray(st?.navigation?.mobileShortcuts) ? st.navigation.mobileShortcuts : [];
    const pick = (val, fallback) => (val && val !== 'study' && DASH[val] ? val : fallback);
    return {
      slot1: pick(raw.slot1, pick(arr[0], 'home')),
      slot2: pick(raw.slot2, pick(arr[1], 'timetable')),
      slot4: pick(raw.slot4, pick(arr[2], 'fitness'))
    };
  }

  function syncMobileShortcuts() {
    const row = document.getElementById('mobile-nav-buttons');
    if (!row) return;

    const DASH = getDashboards();
    const slots = getExplicitSlots();
    const bookSvg = window.NexoraThemes?.STUDY_BOOK_SVG || FF.Icons?.study || '';

    const sideBtn = (k) => {
      const d = DASH[k] || DASH.home;
      return `<button type="button" class="mobile-nav-btn ${k === currentView ? 'active' : ''}" data-view="${k}" aria-label="${FF.Utils.escapeHtml(d.label)}">
        ${d.icon}
        <span>${FF.Utils.escapeHtml(d.short)}</span>
      </button>`;
    };

    row.innerHTML = `
      ${sideBtn(slots.slot1)}
      ${sideBtn(slots.slot2)}
      <button type="button" class="mobile-nav-btn center-orb-btn ${currentView === 'study' ? 'active' : ''}" id="nx-center-orb-btn" data-view="study" aria-label="Study">
        <span class="center-orb-ring" id="nx-center-orb-icon">${bookSvg}</span>
        <span class="center-orb-label">Study</span>
      </button>
      ${sideBtn(slots.slot4)}
      <button type="button" class="mobile-nav-btn" id="open-more-tab-btn" aria-label="More">
        ${FF.Icons.more}
        <span>More</span>
      </button>`;

    row.querySelectorAll('[data-view]').forEach((btn) => {
      btn.onclick = () => {
        FF.Utils.haptic?.(7);
        if (btn.id === 'nx-center-orb-btn') FF.Motion?.animateOrbPulse?.(btn);
        else FF.Motion?.animateNavPop?.(btn);
        goTo(btn.dataset.view);
      };
    });
    const moreBtn = document.getElementById('open-more-tab-btn');
    if (moreBtn) moreBtn.onclick = () => { FF.Motion?.animateNavPop?.(moreBtn); openMoreSheet(); };

    const nanoLabel = document.getElementById('nano-nav-label');
    if (nanoLabel) {
      const alias = FF.Storage?.getState?.()?.profile?.appAlias || 'NEXORA';
      nanoLabel.textContent = `${alias.toUpperCase()} • ${(DASH[currentView]?.short || 'HOME').toUpperCase()}`;
    }
    const nanoPill = document.getElementById('nano-nav-pill');
    if (nanoPill) nanoPill.onclick = openMoreSheet;
  }

  function renderNavigation() {
    const DASH = getDashboards();
    const desktopNav = document.getElementById('desktop-nav-links');
    const inlineNav = document.getElementById('header-inline-nav');

    if (desktopNav) {
      desktopNav.innerHTML = Object.entries(DASH).map(([k, v]) => `<button type="button" class="nav-item-btn ${k === currentView ? 'active' : ''}" data-nav-to="${k}">${v.icon}<span>${FF.Utils.escapeHtml(v.label)}</span></button>`).join('');
      desktopNav.querySelectorAll('[data-nav-to]').forEach((btn) => { btn.onclick = () => { FF.Utils.haptic?.(7); goTo(btn.dataset.navTo); }; });
    }
    if (inlineNav) {
      inlineNav.innerHTML = Object.keys(DASH).map((k) => `<button type="button" class="chip-btn ${k === currentView ? 'active' : ''}" data-nav-to="${k}">${FF.Utils.escapeHtml(DASH[k].short)}</button>`).join('');
      inlineNav.querySelectorAll('[data-nav-to]').forEach((btn) => { btn.onclick = () => { FF.Utils.haptic?.(7); goTo(btn.dataset.navTo); }; });
    }

    syncMobileShortcuts();

    const closeMore = document.getElementById('close-more-sheet');
    if (closeMore) closeMore.onclick = closeMoreSheet;
    const moreBd = document.getElementById('more-sheet-backdrop');
    if (moreBd) moreBd.onclick = (e) => { if (e.target === moreBd) closeMoreSheet(); };
  }

  function openMoreSheet() {
    const backdrop = document.getElementById('more-sheet-backdrop');
    const grid = document.getElementById('more-sheet-grid');
    if (!backdrop || !grid) return;
    const DASH = getDashboards();
    grid.innerHTML = Object.entries(DASH).map(([k, v]) => `<button type="button" class="nav-item-btn glass-subcard ${k === currentView ? 'active' : ''}" style="justify-content:flex-start;" data-more-to="${k}"><span style="color:var(--accent-primary);display:flex;">${v.icon}</span><span>${FF.Utils.escapeHtml(v.label)}</span></button>`).join('');
    backdrop.classList.remove('hidden');
    FF.Motion?.animateSheetOpen?.(backdrop.querySelector('.more-sheet'));
    grid.querySelectorAll('[data-more-to]').forEach((btn) => { btn.onclick = () => { closeMoreSheet(); FF.Utils.haptic?.(7); goTo(btn.dataset.moreTo); }; });
  }

  function closeMoreSheet() { document.getElementById('more-sheet-backdrop')?.classList.add('hidden'); }

  function openGlobalSearch() {
    FF.Utils.openModal({
      title: 'Smart Typer Search',
      bodyHtml: `<div class="stack-sm"><input type="text" id="g-search-inp" class="input-field" placeholder="Search tasks, habits, workouts, or views..." autocomplete="off"><div id="g-search-results" class="stack-sm" style="max-height:52vh;overflow-y:auto;"><p class="tiny-note">Type to jump across Timetable, Habits, Fitness, and Dashboards.</p></div></div>`,
      onOpen: (body) => {
        const inp = body.querySelector('#g-search-inp');
        const res = body.querySelector('#g-search-results');
        inp?.focus();

        const triggerIfMatch = (rawVal) => {
          const val = String(rawVal || '').trim();
          const low = val.toLowerCase();
          if (!low) return false;
          const st = FF.Storage.getState();
          const cfg = st?.stealth || {};
          const configured = Boolean(cfg.configured && cfg.pinHash);

          if (!configured && low === 'stealth mode') {
            inp.value = '';
            FF.Utils.closeModal();
            FF.App?.openStealthVaultFlow?.(true);
            return true;
          }
          if (configured && /^\d{6}$/.test(val) && FF.Utils.hashPin(val) === cfg.pinHash) {
            inp.value = '';
            FF.Utils.closeModal();
            FF.App?.unlockStealthFromSearch?.(val);
            return true;
          }
          return false;
        };

        inp?.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && triggerIfMatch(inp.value)) e.preventDefault();
        });

        inp?.addEventListener('input', () => {
          if (triggerIfMatch(inp.value)) return;
          const q = inp.value.trim();
          if (!q) {
            res.innerHTML = '<p class="tiny-note">Type to jump across Timetable, Habits, Fitness, Wardrobe, and Dashboards.</p>';
            return;
          }
          const st = FF.Storage.getState();
          const DASH = getDashboards();
          const semanticOn = FF.Engines?.isEnabled?.('semanticSearch') !== false;
          if (semanticOn) FF.Engines?.tryWarmTransformers?.();
          const scoreFn = (text) => FF.Engines?.semanticScore ? FF.Engines.semanticScore(q, text) : (String(text).toLowerCase().includes(q.toLowerCase()) ? 1 : 0);

          const pool = [];
          Object.entries(DASH).forEach(([k, v]) => pool.push({ title: `Open ${v.label}`, sub: 'Dashboard', go: k, text: `${v.label} ${v.short} ${k}` }));
          (st.timetable?.tasks || []).forEach((t) => pool.push({ title: t.title, sub: `Task • ${t.date || 'Today'}`, go: 'timetable', text: `${t.title || ''} ${t.category || ''} ${t.notes || ''} task schedule timetable` }));
          (st.habits?.items || []).forEach((h) => pool.push({ title: h.name, sub: `Habit • ${h.group || 'Daily'}`, go: 'habits', text: `${h.name || ''} ${h.group || ''} ${h.mva || ''} habit ritual streak` }));
          (st.fitness?.plans || []).forEach((p) => pool.push({ title: p.name, sub: `Workout • ${p.focus || 'Split'}`, go: 'fitness', text: `${p.name || ''} ${p.focus || ''} ${(p.exercises || []).map((e) => e.name).join(' ')} gym workout fitness` }));
          (st.styleStudio?.wardrobe || []).forEach((g) => pool.push({ title: g.name || 'Garment', sub: `Wardrobe • ${g.category || 'Piece'}`, go: 'styleStudio', text: `${g.name || ''} ${g.category || ''} ${g.color || ''} ${g.fabric || ''} outfit style wardrobe` }));
          (st.studyTracker?.chapters || []).forEach((ch) => pool.push({ title: ch.name, sub: `Chapter • ${ch.subject || 'Study'}`, go: 'studyTracker', text: `${ch.name || ''} ${ch.subject || ''} study chapter syllabus pyq revision` }));

          const matches = pool
            .map((item) => ({ ...item, score: scoreFn(item.text) }))
            .filter((item) => item.score >= 0.30)
            .sort((a, b) => b.score - a.score)
            .slice(0, 12);

          const modeBadge = semanticOn ? '<span class="badge-pill" style="align-self:flex-start;margin-bottom:0.15rem;">Semantic Match</span>' : '';
          res.innerHTML = matches.length
            ? `${modeBadge}${matches.map((m) => `<button type="button" class="glass-subcard flex-between" style="cursor:pointer;text-align:left;width:100%;" data-g-go="${m.go}"><div class="nx-set-text"><strong>${FF.Utils.escapeHtml(m.title)}</strong><div class="tiny-note">${FF.Utils.escapeHtml(m.sub)}</div></div><span style="color:var(--taupe);">${FF.Icons.chevronRight}</span></button>`).join('')}`
            : '<p class="muted-text">No matching items found.</p>';
          res.querySelectorAll('[data-g-go]').forEach((el) => { el.onclick = () => { FF.Utils.closeModal(); goTo(el.dataset.gGo); }; });
        });
      }
    });
  }

  function openCommandCentre() { openMoreSheet(); }

  window.addEventListener('nx-hardware-back-pressed', () => {
    const handled = goBackInApp();
    if (!handled && FF.Native?.isNativeAndroid?.()) FF.Native.callNative?.('exitApp');
  });

  FF.Navigation = {
    get DASHBOARDS() { return getDashboards(); },
    getExplicitSlots, getCurrentView, goTo, goBackInApp, renderNavigation,
    syncMobileShortcuts, refreshActiveView, openMoreSheet, closeMoreSheet,
    openGlobalSearch, openCommandCentre
  };
})();
