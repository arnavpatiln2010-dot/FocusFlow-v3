/**
 * Focusflow/js/studytracker.js — Nexora V10.10 Professional Study Tracker
 * Tabs: Overview (Heatmap, KPIs, Momentum, Subjects) | Syllabus (+ PYQ Counter) | Backlog | Test Scores
 * • 100% offline-first via FF.Storage (state.studyTracker + state.study.sessions)
 * • Accessible from the More sheet & desktop navigation
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const S = () => FF.Storage;
  const U = () => FF.Utils;
  const T = () => window.NexoraThemes;
  const esc = (s) => (U()?.escapeHtml ? U().escapeHtml(s) : String(s ?? ''));
  const todayStr = () => (U()?.todayStr ? U().todayStr() : new Date().toISOString().slice(0, 10));

  let activeTab = 'overview';
  let activeSubject = 'Physics';
  let heatmapRange = '28d';

  const SUBJECTS = ['Physics', 'Chemistry', 'Mathematics'];
  const STAGES = [
    { key: 'theory', label: 'Theory' },
    { key: 'dpp', label: 'DPP / Notes' },
    { key: 'pyq', label: 'PYQs' },
    { key: 'r1', label: 'R1' },
    { key: 'r2', label: 'R2' },
    { key: 'r3', label: 'R3' }
  ];

  function ensureTrackerState() {
    const st = S().getState();
    if (!st.studyTracker) {
      st.studyTracker = {
        chapters: [],
        backlog: [],
        tests: [],
        recoveryDays: {}
      };
    }
    st.studyTracker.chapters = Array.isArray(st.studyTracker.chapters) ? st.studyTracker.chapters : [];
    st.studyTracker.backlog = Array.isArray(st.studyTracker.backlog) ? st.studyTracker.backlog : [];
    st.studyTracker.tests = Array.isArray(st.studyTracker.tests) ? st.studyTracker.tests : [];
    st.studyTracker.recoveryDays = st.studyTracker.recoveryDays || {};
    return st.studyTracker;
  }

  function fmtHrsMins(mins) {
    const m = Math.max(0, Math.round(Number(mins || 0)));
    const h = Math.floor(m / 60);
    const r = m % 60;
    return h > 0 ? `${h}h ${r}m` : `${r}m`;
  }

  function computeStreak(sessions, recoveryDays, minDailyMins = 15) {
    const byDate = {};
    sessions.forEach((s) => {
      if (!s.date) return;
      byDate[s.date] = (byDate[s.date] || 0) + Number(s.durationMinutes || 0);
    });
    const isActive = (d) => (byDate[d] || 0) >= minDailyMins || Boolean(recoveryDays[d]);
    let streak = 0;
    const today = todayStr();
    let cursor = isActive(today) ? today : U().addDays(today, -1);
    while (isActive(cursor)) {
      streak++;
      cursor = U().addDays(cursor, -1);
      if (streak > 365) break;
    }
    return streak;
  }

  function getWeekKey(dateStr) {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const day = dt.getDay();
    const diff = dt.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(dt.setDate(diff));
    return U().todayStr(monday);
  }

  function countRecoveryInWeek(recoveryDays, refDate) {
    const wk = getWeekKey(refDate);
    return Object.keys(recoveryDays || {}).filter((d) => recoveryDays[d] && getWeekKey(d) === wk).length;
  }

  function openQuickLogModal() {
    U().openModal({
      title: 'Log Study Session',
      bodyHtml: `
        <form id="strk-log-form" class="stack-sm">
          <div class="form-group">
            <label class="form-label" for="strk-subj">Subject / Topic</label>
            <input id="strk-subj" class="input-field" placeholder="e.g. Physics • Kinematics" required>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="strk-mins">Minutes</label>
              <input id="strk-mins" type="number" min="5" max="480" class="input-field" value="50" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="strk-date">Date</label>
              <input id="strk-date" type="date" class="input-field" value="${todayStr()}">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="strk-note">Note (Optional)</label>
            <input id="strk-note" class="input-field" placeholder="e.g. Solved 25 PYQs">
          </div>
          <button type="submit" class="btn btn-primary">Save Session</button>
        </form>`,
      onOpen: (body) => {
        body.querySelector('#strk-log-form').onsubmit = (e) => {
          e.preventDefault();
          const subject = body.querySelector('#strk-subj').value.trim() || 'Deep Focus';
          const mins = Math.max(5, Number(body.querySelector('#strk-mins').value) || 50);
          const date = body.querySelector('#strk-date').value || todayStr();
          const note = body.querySelector('#strk-note').value.trim();
          S().updateState((st) => {
            st.study = st.study || {};
            st.study.sessions = st.study.sessions || [];
            st.study.sessions.unshift({
              id: U().uid('sess'), date, durationMinutes: mins, subject, note, completedAt: Date.now()
            });
          });
          S().addXP?.(mins * 2);
          T()?.playThemeSfx?.('check');
          U().closeModal();
          U().showToast(`Logged ${fmtHrsMins(mins)}`);
          render();
        };
      }
    });
  }

  function openAddChapterModal() {
    U().openModal({
      title: 'Add Chapter',
      bodyHtml: `
        <form id="strk-ch-form" class="stack-sm">
          <div class="form-group">
            <label class="form-label" for="strk-ch-sub">Subject</label>
            <select id="strk-ch-sub" class="input-field">
              ${SUBJECTS.map((s) => `<option value="${s}" ${s === activeSubject ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="strk-ch-name">Chapter Name</label>
            <input id="strk-ch-name" class="input-field" placeholder="e.g. Projectile Motion" required>
          </div>
          <button type="submit" class="btn btn-primary">Add to Syllabus</button>
        </form>`,
      onOpen: (body) => {
        body.querySelector('#strk-ch-form').onsubmit = (e) => {
          e.preventDefault();
          const subject = body.querySelector('#strk-ch-sub').value;
          const name = body.querySelector('#strk-ch-name').value.trim();
          if (!name) return;
          S().updateState((st) => {
            st.studyTracker = st.studyTracker || { chapters: [], backlog: [], tests: [], recoveryDays: {} };
            st.studyTracker.chapters.unshift({
              id: U().uid('ch'),
              subject,
              name,
              stages: { theory: false, dpp: false, pyq: false, r1: false, r2: false, r3: false },
              questionsSolved: 0,
              createdAt: Date.now()
            });
          });
          activeSubject = subject;
          U().closeModal();
          U().showToast('Chapter added');
          render();
        };
      }
    });
  }

  function openAddBacklogModal() {
    U().openModal({
      title: 'Add Backlog Item',
      bodyHtml: `
        <form id="strk-bl-form" class="stack-sm">
          <div class="form-group">
            <label class="form-label" for="strk-bl-title">Task / Lecture / DPP</label>
            <input id="strk-bl-title" class="input-field" placeholder="e.g. Inductive Effect Lecture 3" required>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="strk-bl-sub">Subject</label>
              <select id="strk-bl-sub" class="input-field">
                ${SUBJECTS.map((s) => `<option value="${s}">${s}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="strk-bl-due">Target Date</label>
              <input id="strk-bl-due" type="date" class="input-field" value="${U().addDays(todayStr(), 1)}">
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Add to Queue</button>
        </form>`,
      onOpen: (body) => {
        body.querySelector('#strk-bl-form').onsubmit = (e) => {
          e.preventDefault();
          const title = body.querySelector('#strk-bl-title').value.trim();
          if (!title) return;
          S().updateState((st) => {
            st.studyTracker = st.studyTracker || { chapters: [], backlog: [], tests: [], recoveryDays: {} };
            st.studyTracker.backlog.unshift({
              id: U().uid('bl'),
              title,
              subject: body.querySelector('#strk-bl-sub').value,
              dueDate: body.querySelector('#strk-bl-due').value || todayStr(),
              createdAt: Date.now()
            });
          });
          U().closeModal();
          U().showToast('Added to backlog');
          render();
        };
      }
    });
  }

  function openAddTestModal() {
    U().openModal({
      title: 'Log Test Score',
      bodyHtml: `
        <form id="strk-tst-form" class="stack-sm">
          <div class="form-group">
            <label class="form-label" for="strk-tst-name">Test Name</label>
            <input id="strk-tst-name" class="input-field" placeholder="e.g. JEE Mains Maths" required>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="strk-tst-score">Score Obtained</label>
              <input id="strk-tst-score" type="number" step="0.5" class="input-field" placeholder="82" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="strk-tst-max">Max Marks</label>
              <input id="strk-tst-max" type="number" min="1" class="input-field" value="100" required>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="strk-tst-date">Test Date</label>
            <input id="strk-tst-date" type="date" class="input-field" value="${todayStr()}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="strk-tst-cause">Primary Mistake Root-Cause</label>
            <select id="strk-tst-cause" class="input-field">
              <option value="Concept Gap">Concept Gap</option>
              <option value="Silly Error">Silly Error</option>
              <option value="Time Pressure">Time Pressure</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary">Save Score</button>
        </form>`,
      onOpen: (body) => {
        body.querySelector('#strk-tst-form').onsubmit = (e) => {
          e.preventDefault();
          const name = body.querySelector('#strk-tst-name').value.trim();
          const score = Number(body.querySelector('#strk-tst-score').value) || 0;
          const maxScore = Math.max(1, Number(body.querySelector('#strk-tst-max').value) || 100);
          const date = body.querySelector('#strk-tst-date').value || todayStr();
          const rootCause = body.querySelector('#strk-tst-cause')?.value || 'Concept Gap';
          if (!name) return;
          S().updateState((st) => {
            st.studyTracker = st.studyTracker || { chapters: [], backlog: [], tests: [], recoveryDays: {} };
            st.studyTracker.tests.unshift({
              id: U().uid('tst'), name, score, maxScore, date, rootCause, createdAt: Date.now()
            });
          });
          S().addXP?.(30);
          T()?.playThemeSfx?.('check');
          U().closeModal();
          U().showToast('Test score saved');
          render();
        };
      }
    });
  }

  function render() {
    const root = document.getElementById('view-studyTracker');
    if (!root) return;

    const st = S().getState();
    const trk = ensureTrackerState();
    const sessions = Array.isArray(st.study?.sessions) ? st.study.sessions : [];
    const targetMins = Math.max(30, Number(st.study?.dailyTargetMinutes || 360));
    const today = todayStr();

    const todayMins = sessions.filter((s) => s.date === today).reduce((a, b) => a + Number(b.durationMinutes || 0), 0);
    const todayPct = Math.min(100, Math.round((todayMins / targetMins) * 100));
    const totalQuestions = trk.chapters.reduce((a, c) => a + Number(c.questionsSolved || 0), 0);
    const streak = computeStreak(sessions, trk.recoveryDays);
    const isTodayRecovery = Boolean(trk.recoveryDays[today]);
    const recUsedThisWeek = countRecoveryInWeek(trk.recoveryDays, today);

    const primaryActionLabel =
      activeTab === 'syllabus' ? '+ Chapter' :
      activeTab === 'backlog' ? '+ Backlog' :
      activeTab === 'tests' ? '+ Test' : '+ Session';

    root.innerHTML = `
      <div class="section-header">
        <div class="section-title-row">
          <h2 class="section-title">Study Tracker</h2>
          <div class="section-theme-stripe"></div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="strk-primary-btn">${primaryActionLabel}</button>
      </div>

      <div class="segmented-pill-row">
        <button type="button" class="segmented-pill-item ${activeTab === 'overview' ? 'active' : ''}" data-strk-tab="overview">Overview</button>
        <button type="button" class="segmented-pill-item ${activeTab === 'syllabus' ? 'active' : ''}" data-strk-tab="syllabus">Syllabus</button>
        <button type="button" class="segmented-pill-item ${activeTab === 'backlog' ? 'active' : ''}" data-strk-tab="backlog">Backlog${trk.backlog.length ? ` (${trk.backlog.length})` : ''}</button>
        <button type="button" class="segmented-pill-item ${activeTab === 'tests' ? 'active' : ''}" data-strk-tab="tests">Tests</button>
      </div>

      <div id="strk-content" class="stack-md"></div>`;

    root.querySelector('#strk-primary-btn').onclick = () => {
      if (activeTab === 'syllabus') openAddChapterModal();
      else if (activeTab === 'backlog') openAddBacklogModal();
      else if (activeTab === 'tests') openAddTestModal();
      else openQuickLogModal();
    };
    root.querySelectorAll('[data-strk-tab]').forEach((b) => {
      b.onclick = () => { activeTab = b.dataset.strkTab; render(); };
    });

    const content = root.querySelector('#strk-content');

    // ---------------- TAB 1: OVERVIEW (KPIs + 28d/90d Heatmap + Recovery Day + Subjects + History) ----------------
    if (activeTab === 'overview') {
      const hmDays = heatmapRange === '90d' ? 90 : 28;
      const hmCells = [];
      for (let i = hmDays - 1; i >= 0; i--) {
        const d = U().addDays(today, -i);
        const mins = sessions.filter((s) => s.date === d).reduce((a, b) => a + Number(b.durationMinutes || 0), 0);
        const isRec = Boolean(trk.recoveryDays[d]);
        const lvl = isRec ? 'rec' : mins === 0 ? 0 : mins < targetMins * 0.35 ? 1 : mins < targetMins * 0.7 ? 2 : 3;
        const bg =
          lvl === 'rec' ? 'rgba(200,180,142,0.42)' :
          lvl === 3 ? 'var(--accent-primary)' :
          lvl === 2 ? 'rgba(var(--primary-rgb),0.58)' :
          lvl === 1 ? 'rgba(var(--secondary-rgb),0.45)' : 'rgba(255,255,255,0.06)';
        hmCells.push(`<div title="${esc(d)}: ${isRec ? 'Recovery Day' : fmtHrsMins(mins)}" style="aspect-ratio:1/1;border-radius:4px;background:${bg};border:${d === today ? '1.5px solid #FFF' : 'none'};"></div>`);
      }

      const subjectStats = SUBJECTS.map((sub) => {
        const list = trk.chapters.filter((c) => c.subject === sub);
        const totalBoxes = list.length * STAGES.length;
        const doneBoxes = list.reduce((acc, c) => acc + STAGES.filter((stObj) => c.stages?.[stObj.key]).length, 0);
        const pct = totalBoxes ? Math.round((doneBoxes / totalBoxes) * 100) : 0;
        const qCount = list.reduce((acc, c) => acc + Number(c.questionsSolved || 0), 0);
        return { sub, chapters: list.length, pct, qCount };
      });

      const recentSessions = sessions.slice(0, 8);

      content.innerHTML = `
        <div class="grid-2">
          <div class="glass-card card-pad stack-sm">
            ${T()?.renderCardProps?.(undefined, 'strk_k1') || ''}
            <span class="form-label">Today</span>
            <strong class="tabular-nums" style="font-family:var(--font-mono);font-size:1.38rem;">${fmtHrsMins(todayMins)}</strong>
            <span class="tiny-note">${todayPct}% of ${(targetMins / 60).toFixed(1)}h</span>
          </div>
          <div class="glass-card card-pad stack-sm">
            ${T()?.renderCardProps?.(undefined, 'strk_k2') || ''}
            <span class="form-label" style="color:var(--accent-tertiary);">Streak</span>
            <strong class="tabular-nums" style="font-family:var(--font-mono);font-size:1.38rem;color:var(--accent-tertiary);">${streak}d</strong>
            <span class="tiny-note">1 recovery / wk</span>
          </div>
          <div class="glass-card card-pad stack-sm">
            ${T()?.renderCardProps?.(undefined, 'strk_k3') || ''}
            <span class="form-label">Questions Solved</span>
            <strong class="tabular-nums" style="font-family:var(--font-mono);font-size:1.38rem;">${totalQuestions}</strong>
            <span class="tiny-note">Across syllabus</span>
          </div>
          <div class="glass-card card-pad stack-sm">
            ${T()?.renderCardProps?.(undefined, 'strk_k4') || ''}
            <span class="form-label">Backlog</span>
            <strong class="tabular-nums" style="font-family:var(--font-mono);font-size:1.38rem;">${trk.backlog.length}</strong>
            <span class="tiny-note">${trk.backlog.length === 0 ? 'Zero backlog' : 'Pending items'}</span>
          </div>
        </div>

        <div class="glass-card card-pad stack-sm">
          <div class="flex-between" style="flex-wrap:wrap;gap:0.5rem;">
            <span class="badge-pill">CONSISTENCY &amp; RETENTION</span>
            <svg class="nx-ebbinghaus-svg" width="84" height="24" viewBox="0 0 84 24" aria-hidden="true">
              <path d="M2,4 Q22,6 40,14 T82,21" fill="none" stroke="var(--accent-primary)" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <div style="display:flex;gap:0.3rem;">
              <button type="button" class="chip-btn ${heatmapRange === '28d' ? 'active' : ''}" data-hm-rng="28d">28d</button>
              <button type="button" class="chip-btn ${heatmapRange === '90d' ? 'active' : ''}" data-hm-rng="90d">90d</button>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(${heatmapRange === '90d' ? 15 : 7},minmax(0,1fr));gap:5px;padding-top:0.25rem;">
            ${hmCells.join('')}
          </div>
          <div class="flex-between" style="padding-top:0.35rem;flex-wrap:wrap;gap:0.5rem;">
            <span class="tiny-note">${isTodayRecovery ? 'Today marked as Recovery Day.' : `Recovery used this week: ${recUsedThisWeek}/1`}</span>
            <button type="button" class="btn ${isTodayRecovery ? 'btn-sage' : 'btn-ghost'} btn-sm" id="strk-rec-btn">
              ${isTodayRecovery ? 'Recovery Active ✓' : 'Use Recovery Day'}
            </button>
          </div>
        </div>

        <div class="glass-card card-pad stack-sm">
          <div class="flex-between">
            <span class="badge-pill">SYLLABUS PROGRESS</span>
            <button type="button" class="btn btn-ghost btn-sm" data-strk-jump="syllabus">Open →</button>
          </div>
          <div class="stack-sm">
            ${subjectStats.map((s) => `
              <div class="stack-sm" style="gap:0.25rem;">
                <div class="flex-between" style="font-size:0.84rem;">
                  <strong>${esc(s.sub)}</strong>
                  <span class="tiny-note tabular-nums">${s.pct}% • ${s.qCount} Qs</span>
                </div>
                ${T()?.renderBar?.(s.pct) || `<div class="progress-track"><div class="progress-fill" style="width:${s.pct}%;"></div></div>`}
              </div>`).join('')}
          </div>
        </div>

        <div class="glass-card card-pad stack-sm">
          <div class="flex-between">
            <span class="badge-pill">RECENT SESSIONS</span>
            <button type="button" class="btn btn-ghost btn-sm" id="strk-open-timer">Study Timer →</button>
          </div>
          <div class="stack-sm">
            ${recentSessions.length ? recentSessions.map((s) => `
              <div class="glass-subcard flex-between">
                <div style="min-width:0;flex:1;">
                  <strong style="font-size:0.86rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(s.subject || 'Deep Focus')}</strong>
                  <div class="tiny-note tabular-nums">${esc(U().formatDateDisplay(s.date))} • ${fmtHrsMins(s.durationMinutes)}${s.note ? ` • ${esc(s.note)}` : ''}</div>
                </div>
                <button type="button" class="icon-btn" style="min-width:28px;height:28px;" data-strk-del-sess="${esc(s.id)}">×</button>
              </div>`).join('') : '<p class="tiny-note">No focus sessions logged yet.</p>'}
          </div>
        </div>`;

      content.querySelectorAll('[data-hm-rng]').forEach((b) => { b.onclick = () => { heatmapRange = b.dataset.hmRng; render(); }; });
      content.querySelectorAll('[data-strk-jump]').forEach((b) => { b.onclick = () => { activeTab = b.dataset.strkJump; render(); }; });
      content.querySelector('#strk-open-timer').onclick = () => FF.Navigation.goTo('study');
      content.querySelector('#strk-rec-btn').onclick = () => {
        if (!isTodayRecovery && recUsedThisWeek >= 1) {
          U().showToast('1 Recovery Day per week already used');
          return;
        }
        S().updateState((s2) => {
          s2.studyTracker.recoveryDays = s2.studyTracker.recoveryDays || {};
          if (s2.studyTracker.recoveryDays[today]) delete s2.studyTracker.recoveryDays[today];
          else s2.studyTracker.recoveryDays[today] = true;
        });
        render();
      };
      content.querySelectorAll('[data-strk-del-sess]').forEach((b) => {
        b.onclick = () => {
          S().updateState((s2) => { s2.study.sessions = (s2.study.sessions || []).filter((x) => x.id !== b.dataset.strkDelSess); });
          render();
        };
      });
      return;
    }

    // ---------------- TAB 2: CHAPTER-WISE SYLLABUS + PYQ COUNTER ----------------
    if (activeTab === 'syllabus') {
      const ebbOn = st.settings?.features?.ebbinghausDecay !== false;
      const chList = trk.chapters.filter((c) => c.subject === activeSubject);
      const totalBoxes = chList.length * STAGES.length;
      const doneBoxes = chList.reduce((acc, c) => acc + STAGES.filter((stObj) => c.stages?.[stObj.key]).length, 0);
      const subPct = totalBoxes ? Math.round((doneBoxes / totalBoxes) * 100) : 0;
      const subQs = chList.reduce((acc, c) => acc + Number(c.questionsSolved || 0), 0);
      const subStudyHrs = Math.max(1, Math.round(sessions.reduce((a, b) => a + Number(b.durationMinutes || 0), 0) / 60));
      const pyqVelocity = (subQs / subStudyHrs).toFixed(1);

      content.innerHTML = `
        <div class="chip-group">
          ${SUBJECTS.map((s) => `<button type="button" class="chip-btn ${activeSubject === s ? 'active' : ''}" data-sub-pick="${s}">${s}</button>`).join('')}
        </div>

        <div class="glass-card card-pad stack-sm">
          <div class="flex-between">
            <div>
              <strong style="font-size:0.95rem;">${esc(activeSubject)} Completion</strong>
              <div class="tiny-note tabular-nums">${pyqVelocity} Qs/hr velocity • ${subQs} total PYQs</div>
            </div>
            <span class="badge-pill tabular-nums">${subPct}%</span>
          </div>
          ${T()?.renderBar?.(subPct) || `<div class="progress-track"><div class="progress-fill" style="width:${subPct}%;"></div></div>`}
        </div>

        ${chList.length ? chList.map((ch) => {
          const chDone = STAGES.filter((stObj) => ch.stages?.[stObj.key]).length;
          const chPct = Math.round((chDone / STAGES.length) * 100);
          const daysElapsed = ch.lastRevisedAt ? Math.max(0, (Date.now() - new Date(ch.lastRevisedAt).getTime()) / 86400000) : 3;
          const strength = Math.max(2, Number(ch.strengthDays || 5));
          const retention = Math.round(Math.exp(-daysElapsed / strength) * 100);
          const revDue = ebbOn && retention < 65;
          return `
            <article class="glass-card card-pad stack-sm" style="${revDue ? 'border-color:rgba(245,158,11,0.55);' : ''}">
              <div class="flex-between">
                <div style="min-width:0;flex:1;">
                  <strong style="font-size:0.95rem;">${esc(ch.name || ch.title)} ${revDue ? '<span class="badge" style="color:#FCD34D;">REVISION DUE</span>' : ''}</strong>
                  <div class="tiny-note tabular-nums">${chPct}% complete • ${ch.questionsSolved || 0} Qs solved${ebbOn ? ` • Retention ${retention}%` : ''}</div>
                </div>
                <div style="display:flex;gap:0.35rem;align-items:center;">
                  ${ebbOn ? `<button type="button" class="btn btn-ghost btn-sm" data-ch-rev="${esc(ch.id)}">Revise</button>` : ''}
                  <button type="button" class="icon-btn" style="min-width:28px;height:28px;" data-ch-del="${esc(ch.id)}">×</button>
                </div>
              </div>
              <div class="chip-group">
                ${STAGES.map((stObj) => {
                  const on = Boolean(ch.stages?.[stObj.key]);
                  return `<button type="button" class="chip-btn ${on ? 'active' : ''}" data-ch-tog="${esc(ch.id)}" data-ch-stg="${stObj.key}">${on ? '✓ ' : ''}${stObj.label}</button>`;
                }).join('')}
              </div>
              <div class="flex-between" style="padding-top:0.25rem;flex-wrap:wrap;gap:0.4rem;">
                <span class="tiny-note">PYQ / Practice Counter</span>
                <div style="display:flex;gap:0.35rem;">
                  <button type="button" class="btn btn-ghost btn-sm" data-ch-q="${esc(ch.id)}" data-q-add="10">+10 Qs</button>
                  <button type="button" class="btn btn-sage btn-sm" data-ch-q="${esc(ch.id)}" data-q-add="25">+25 Qs</button>
                </div>
              </div>
            </article>`;
        }).join('') : `<div class="glass-card card-pad" style="text-align:center;"><p class="tiny-note">No ${esc(activeSubject)} chapters yet. Tap <strong>+ Chapter</strong> above to add your syllabus.</p></div>`}`;

      content.querySelectorAll('[data-sub-pick]').forEach((b) => { b.onclick = () => { activeSubject = b.dataset.subPick; render(); }; });
      content.querySelectorAll('[data-ch-rev]').forEach((b) => {
        b.onclick = () => {
          S().updateState((s2) => {
            const h = s2.studyTracker.chapters.find((x) => x.id === b.dataset.chRev);
            if (!h) return;
            h.lastRevisedAt = new Date().toISOString();
            h.strengthDays = Math.min(30, Math.round((Number(h.strengthDays || 5)) * 1.5));
          });
          U().showToast('Retention reset to 100%');
          render();
        };
      });
      content.querySelectorAll('[data-ch-tog]').forEach((b) => {
        b.onclick = () => {
          S().updateState((s2) => {
            const h = s2.studyTracker.chapters.find((x) => x.id === b.dataset.chTog);
            if (!h) return;
            h.stages = h.stages || {};
            h.stages[b.dataset.chStg] = !h.stages[b.dataset.chStg];
          });
          T()?.playThemeSfx?.('tap');
          render();
        };
      });
      content.querySelectorAll('[data-ch-q]').forEach((b) => {
        b.onclick = () => {
          const add = Number(b.dataset.qAdd) || 10;
          S().updateState((s2) => {
            const h = s2.studyTracker.chapters.find((x) => x.id === b.dataset.chQ);
            if (h) h.questionsSolved = Number(h.questionsSolved || 0) + add;
          });
          S().addXP?.(add);
          U().showToast(`+${add} questions logged`);
          render();
        };
      });
      content.querySelectorAll('[data-ch-del]').forEach((b) => {
        b.onclick = () => {
          S().updateState((s2) => { s2.studyTracker.chapters = s2.studyTracker.chapters.filter((x) => x.id !== b.dataset.chDel); });
          render();
        };
      });
      return;
    }

    // ---------------- TAB 3: ZERO-BACKLOG QUEUE ----------------
    if (activeTab === 'backlog') {
      content.innerHTML = `
        <div class="glass-card card-pad flex-between">
          <div>
            <span class="badge-pill ${trk.backlog.length === 0 ? 'badge-sage' : ''}">${trk.backlog.length === 0 ? 'ZERO BACKLOG' : 'PENDING QUEUE'}</span>
            <div class="tiny-note" style="margin-top:0.25rem;">${trk.backlog.length} item${trk.backlog.length === 1 ? '' : 's'} waiting to clear.</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="bl-add-inline">+ Add</button>
        </div>

        ${trk.backlog.length ? trk.backlog.map((item) => `
          <div class="glass-card card-pad stack-sm">
            <div class="flex-between">
              <div style="min-width:0;flex:1;">
                <strong style="font-size:0.92rem;">${esc(item.title)}</strong>
                <div class="tiny-note">${esc(item.subject)} • Due ${esc(U().formatDateDisplay(item.dueDate))}</div>
              </div>
              <button type="button" class="icon-btn" style="min-width:28px;height:28px;" data-bl-del="${esc(item.id)}">×</button>
            </div>
            <div class="grid-2">
              <button type="button" class="btn btn-sage btn-sm" data-bl-send="${esc(item.id)}">Send to Timetable</button>
              <button type="button" class="btn btn-primary btn-sm" data-bl-done="${esc(item.id)}">Mark Cleared</button>
            </div>
          </div>`).join('') : `<div class="glass-card card-pad" style="text-align:center;"><p class="tiny-note">Clean slate — zero backlogs right now.</p></div>`}`;

      content.querySelector('#bl-add-inline').onclick = openAddBacklogModal;
      content.querySelectorAll('[data-bl-done]').forEach((b) => {
        b.onclick = () => {
          S().updateState((s2) => { s2.studyTracker.backlog = s2.studyTracker.backlog.filter((x) => x.id !== b.dataset.blDone); });
          S().addXP?.(20);
          U().showToast('Backlog cleared');
          render();
        };
      });
      content.querySelectorAll('[data-bl-del]').forEach((b) => {
        b.onclick = () => {
          S().updateState((s2) => { s2.studyTracker.backlog = s2.studyTracker.backlog.filter((x) => x.id !== b.dataset.blDel); });
          render();
        };
      });
      content.querySelectorAll('[data-bl-send]').forEach((b) => {
        b.onclick = () => {
          const item = trk.backlog.find((x) => x.id === b.dataset.blSend);
          if (!item) return;
          S().updateState((s2) => {
            s2.timetable = s2.timetable || { tasks: [] };
            s2.timetable.tasks.unshift({
              id: U().uid('task'),
              title: `[${item.subject}] ${item.title}`,
              startTime: '17:00',
              endTime: '18:00',
              category: 'Study',
              priority: 'high',
              type: 'fixed',
              date: item.dueDate || today,
              completedDates: {}
            });
            s2.studyTracker.backlog = s2.studyTracker.backlog.filter((x) => x.id !== item.id);
          });
          U().showToast('Sent to Timetable');
          render();
        };
      });
      return;
    }

    // ---------------- TAB 4: TEST SCORES (Manual Name + Date + Score Only) ----------------
    const tests = [...trk.tests].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    content.innerHTML = `
      <div class="glass-card card-pad flex-between">
        <div>
          <span class="badge-pill">TEST SCORES</span>
          <div class="tiny-note" style="margin-top:0.25rem;">${tests.length} test${tests.length === 1 ? '' : 's'} logged (date-wise).</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="tst-add-inline">+ Log Test</button>
      </div>

      ${tests.length ? tests.map((t) => {
        const pct = Math.min(100, Math.round((Number(t.score || 0) / Math.max(1, Number(t.maxScore || 100))) * 100));
        return `
          <div class="glass-card card-pad stack-sm">
            <div class="flex-between">
              <div style="min-width:0;flex:1;">
                <strong style="font-size:0.95rem;">${esc(t.name)}</strong>
                <div class="tiny-note tabular-nums">${esc(U().formatDateDisplay(t.date))}${t.rootCause ? ` • ${esc(t.rootCause)}` : ''}</div>
              </div>
              <div style="display:flex;align-items:center;gap:0.5rem;">
                <span class="badge-pill tabular-nums">${t.score} / ${t.maxScore} (${pct}%)</span>
                <button type="button" class="icon-btn" style="min-width:28px;height:28px;" data-tst-del="${esc(t.id)}">×</button>
              </div>
            </div>
            ${T()?.renderBar?.(pct) || `<div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>`}
          </div>`;
      }).join('') : `<div class="glass-card card-pad" style="text-align:center;"><p class="tiny-note">No test scores logged yet. Tap <strong>+ Log Test</strong> to add exams like JEE Mains Maths or Chemistry.</p></div>`}`;

    content.querySelector('#tst-add-inline').onclick = openAddTestModal;
    content.querySelectorAll('[data-tst-del]').forEach((b) => {
      b.onclick = () => {
        S().updateState((s2) => { s2.studyTracker.tests = s2.studyTracker.tests.filter((x) => x.id !== b.dataset.tstDel); });
        render();
      };
    });
  }

  FF.StudyTracker = { render, openQuickLogModal, openAddChapterModal, openAddBacklogModal, openAddTestModal };
})();
