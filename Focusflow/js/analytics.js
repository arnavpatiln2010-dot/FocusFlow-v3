/**
 * Focusflow/js/analytics.js — Nexora Analytics, Ranks, Boss Battles, Sleep & Screen Budgets (V10.4)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const T = () => window.NexoraThemes;
  const esc = (s) => FF.Utils.escapeHtml(s);

  function renderScoreBreakdown(today) {
    const score = FF.App?.computeDailyScore ? FF.App.computeDailyScore(today) : { total: 0, tasksDone: 0, tasksTotal: 0, studyMins: 0, habitPct: 0, fitActive: false };
    const meta = T()?.getMeta?.() || {};
    return `
      <div class="glass-card card-pad stack-md" style="margin-bottom:0.95rem;">
        ${T()?.renderBlueprint?.() || ''}
        ${T()?.renderCardProps?.(undefined, 'analytics_score') || ''}
        <div class="flex-between" style="flex-wrap:wrap;gap:0.8rem;">
          <div style="flex:1;min-width:165px;">
            <span class="badge-pill badge-sage">${esc(meta.toast || 'NEXORA')} • INDEX</span>
            <div class="tabular-nums" style="font-size:2.6rem;font-weight:700;font-family:var(--font-display);color:var(--accent-primary);margin-top:0.25rem;line-height:1;">
              ${score.total} <span style="font-size:1rem;color:var(--taupe);">/ 100</span>
            </div>
            <div class="tiny-note" style="margin-top:0.2rem;">${today}</div>
          </div>
          <div>${T()?.renderGauge?.(score.total, { size: 108 }) || ''}</div>
        </div>
        ${T()?.renderBar?.(score.total) || ''}
        <div class="grid-2">
          <div class="glass-subcard"><div class="tiny-note">Tasks Done</div><strong style="font-size:1.1rem;">${score.tasksDone} / ${score.tasksTotal}</strong></div>
          <div class="glass-subcard"><div class="tiny-note">Study Time</div><strong style="font-size:1.1rem;color:var(--accent-primary);">${(score.studyMins / 60).toFixed(1)}h</strong></div>
          <div class="glass-subcard"><div class="tiny-note">Habit Score</div><strong style="font-size:1.1rem;color:var(--accent-tertiary);">${score.habitPct}%</strong></div>
          <div class="glass-subcard"><div class="tiny-note">Movement</div><strong style="font-size:1.1rem;">${score.fitActive ? 'Done ✓' : 'Pending'}</strong></div>
        </div>
      </div>`;
  }

  function renderRankAndBossCard() {
    const st = FF.Storage.getState();
    const rank = T()?.getRankInfo?.(st.gamification?.xp || 0) || { xp: 0, level: 1, title: 'Starter', nextPct: 0, xpToNext: 250 };
    const boss = FF.App?.getBossProgress?.();
    return `
      <div class="glass-card card-pad stack-sm" style="margin-bottom:0.95rem;">
        <div class="flex-between">
          <div>
            <span class="badge-pill">THEME RANK &amp; XP</span>
            <h3 style="margin:0.3rem 0 0;font-family:var(--font-display);font-size:1.35rem;">LVL ${rank.level} • ${esc(rank.title)}</h3>
          </div>
          <span class="pr-badge tabular-nums">${rank.xp} XP</span>
        </div>
        ${T()?.renderBar?.(rank.nextPct) || ''}
        <div class="tiny-note">${rank.xpToNext} XP until next level</div>

        <div class="glass-subcard stack-sm" style="margin-top:0.3rem;">
          <div class="flex-between">
            <strong>${boss ? `⚔ ${esc(boss.title)}` : '⚔ Boss Battle Sprint'}</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="an-boss-btn">${boss ? 'Manage' : 'Start'}</button>
          </div>
          ${boss ? `
            <div class="tiny-note tabular-nums">${(boss.doneMins / 60).toFixed(1)}h / ${(boss.target / 60).toFixed(1)}h • ends ${esc(boss.endsOn)}${boss.defeated ? ' • 🏆 DEFEATED!' : ''}</div>
            ${T()?.renderBar?.(boss.pct) || ''}` : '<div class="tiny-note">Launch a multi-day study boss sprint for bonus XP.</div>'}
        </div>
      </div>`;
  }

  function computeCompositeReadiness(today) {
    const st = FF.Storage.getState();
    const tgtSleep = Math.max(4, Number(st.sleep?.targetHours || 8));
    const sleepHrs = Number(st.sleep?.logs?.[today]?.hours || 0);
    const sleepScore = sleepHrs > 0 ? Math.min(100, (sleepHrs / tgtSleep) * 100) : 65;

    const tgtStudy = Math.max(60, Number(st.study?.dailyTargetMinutes || 360));
    const yest = FF.Utils.addDays(today, -1);
    const strainMins = (st.study?.sessions || [])
      .filter((s) => s.date === today || s.date === yest)
      .reduce((a, b) => a + Number(b.durationMinutes || 0), 0);
    const studyRatio = strainMins / (tgtStudy * 2);
    const studyScore = studyRatio > 1.15 ? 45 : studyRatio > 0.85 ? 72 : 90;

    const fitLog = st.fitness?.logs?.[today] || st.fitness?.logs?.[yest];
    const fitVol = Number(fitLog?.volume || 0);
    const fitScore = fitVol > 8000 ? 48 : fitVol > 3500 ? 74 : 92;

    const score = Math.round(sleepScore * 0.45 + studyScore * 0.30 + fitScore * 0.25);
    const status = score >= 80
      ? { badge: 'PEAK PR DAY', color: '#4ADE80', note: 'Primed for heavy sets & deep blocks.' }
      : score >= 62
        ? { badge: 'STEADY BUILD', color: 'var(--accent-primary)', note: 'Hold baseline pace and clean form.' }
        : { badge: 'ACTIVE RECOVERY', color: '#F59E0B', note: 'Favor light mobility, revision & sleep.' };
    return { score, sleepHrs, strainHrs: (strainMins / 60).toFixed(1), fitVol, ...status };
  }

  function renderPeakFocusHeatmap() {
    const sessions = FF.Storage.getState().study?.sessions || [];
    const buckets = { Morning: 0, Afternoon: 0, Night: 0 };
    sessions.forEach((s) => {
      const mins = Number(s.durationMinutes || 0);
      const hr = s.completedAt ? new Date(Number(s.completedAt)).getHours() : 10;
      if (hr >= 5 && hr < 12) buckets.Morning += mins;
      else if (hr >= 12 && hr < 18) buckets.Afternoon += mins;
      else buckets.Night += mins;
    });
    const maxVal = Math.max(1, buckets.Morning, buckets.Afternoon, buckets.Night);
    const bestKey = Object.entries(buckets).sort((a, b) => b[1] - a[1])[0][0];
    const windows = [
      { key: 'Morning', span: '5 AM – 12 PM' },
      { key: 'Afternoon', span: '12 PM – 6 PM' },
      { key: 'Night', span: '6 PM – 5 AM' }
    ];
    return `
      <div class="glass-card card-pad stack-sm" style="margin-bottom:0.95rem;">
        <div class="flex-between">
          <span class="badge-pill">PEAK FOCUS HOURS</span>
          <span class="tiny-note">${sessions.length ? `Best: ${bestKey}` : 'Log sessions to map'}</span>
        </div>
        <div class="nx-peak-grid">
          ${windows.map((w) => {
            const m = buckets[w.key];
            const isBest = sessions.length > 0 && w.key === bestKey;
            const pct = Math.round((m / maxVal) * 100);
            return `
              <div class="nx-peak-cell ${isBest ? 'best' : ''}">
                <strong style="font-size:0.8rem;">${w.key}</strong>
                <span class="tiny-note" style="font-size:0.62rem;">${w.span}</span>
                <strong class="tabular-nums" style="color:var(--accent-primary);font-family:var(--font-mono);">${(m / 60).toFixed(1)}h</strong>
                <div class="nx-health-bar"><div class="nx-health-fill" style="width:${pct}%;background:var(--accent-primary);"></div></div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  function renderSleepCard(today) {
    const st = FF.Storage.getState();
    const ready = computeCompositeReadiness(today);
    const logs = st.sleep?.logs || {};
    const tgt = Number(st.sleep?.targetHours || 8);

    const bars = Array.from({ length: 7 }, (_, i) => {
      const d = FF.Utils.addDays(today, i - 6);
      const hrs = Number(logs[d]?.hours || 0);
      const h = Math.max(8, Math.min(64, Math.round((hrs / Math.max(tgt, 10)) * 64)));
      const dayLbl = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
      return `
        <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:0.28rem;">
          <div style="height:68px;display:flex;align-items:flex-end;width:100%;">
            <div style="width:100%;height:${h}px;border-radius:5px;background:${hrs >= tgt * 0.9 ? '#4ADE80' : hrs > 0 ? 'var(--accent-primary)' : 'rgba(255,255,255,0.1)'};"></div>
          </div>
          <span class="tiny-note" style="font-size:0.65rem;">${dayLbl}</span>
        </div>`;
    }).join('');

    return `
      <div class="glass-card card-pad stack-sm" style="margin-bottom:0.95rem;">
        <div class="flex-between">
          <div>
            <span class="badge-pill" style="color:${ready.color};border-color:${ready.color};">READINESS • ${ready.badge}</span>
            <h3 style="margin:0.28rem 0 0;font-size:1.35rem;color:${ready.color};">${ready.score}<span style="font-size:0.85rem;color:var(--taupe);"> / 100</span></h3>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="an-sleep-btn">Log Sleep</button>
        </div>
        <div class="tiny-note">${esc(ready.note)} • Sleep ${ready.sleepHrs ? `${ready.sleepHrs}h` : '—'} • 48h Study ${ready.strainHrs}h • Vol ${ready.fitVol.toLocaleString()}kg</div>
        <div style="display:flex;gap:0.4rem;padding-top:0.45rem;">${bars}</div>
      </div>`;
  }

  function renderStudyMomentum(today) {
    const st = FF.Storage.getState();
    const sessions = st.study?.sessions || [];
    const targetMins = Math.max(60, st.study?.dailyTargetMinutes || 360);

    const bars = Array.from({ length: 7 }, (_, i) => {
      const d = FF.Utils.addDays(today, i - 6);
      const dayName = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
      const mins = sessions.filter((s) => s.date === d).reduce((a, b) => a + Number(b.durationMinutes || 0), 0);
      const h = Math.max(10, Math.min(76, Math.round((mins / targetMins) * 76)));
      const met = mins >= targetMins;
      return `
        <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:0.4rem;">
          <div style="height:80px;display:flex;align-items:flex-end;width:100%;">
            <div style="width:100%;height:${h}px;border-radius:6px;background:${met ? 'var(--accent-primary)' : 'var(--accent-secondary)'};opacity:${mins > 0 ? 0.95 : 0.22};"></div>
          </div>
          <span class="tiny-note" style="font-size:0.72rem;font-weight:700;">${dayName}</span>
        </div>`;
    }).join('');

    return `
      <div class="glass-card card-pad stack-md" style="margin-bottom:0.95rem;">
        <div class="flex-between">
          <div>
            <h3 style="font-size:1.15rem;margin:0;">7-Day Study Momentum</h3>
            <div class="tiny-note">Daily focus blocks vs baseline target</div>
          </div>
          <span class="badge-pill">Goal ${(targetMins / 60).toFixed(1)}h/d</span>
        </div>
        <div style="display:flex;gap:0.5rem;padding-top:0.5rem;">${bars}</div>
      </div>`;
  }

  async function renderAppBudgetsCard(container, today) {
    const st = FF.Storage.getState();
    const budgets = st.analytics?.appBudgets || {};
    const steps = Number(st.analytics?.stepsByDate?.[today] || 0);
    const stepGoal = Number(st.analytics?.stepGoal || 8000);
    let usageMap = {};
    let permMissing = false;

    if (FF.Native?.isNativeAndroid?.()) {
      try {
        const res = await FF.Native.getAppUsageToday();
        permMissing = Boolean(res?.permissionMissing);
        if (typeof res?.totalMinutes === 'number') {
          FF.Storage.updateState((s) => {
            s.analytics.screenTime.sessionMinutesByDate[today] = res.totalMinutes;
          }, true);
        }
        (res?.apps || []).forEach((a) => { usageMap[a.package] = a; });
      } catch (_) {}
    }

    const entries = Object.entries(budgets);
    container.innerHTML = `
      <div class="glass-card card-pad stack-sm">
        <div class="flex-between" style="flex-wrap:wrap;">
          <div>
            <h3 style="font-size:1.15rem;margin:0;">Distraction Budgets &amp; Steps</h3>
            <div class="tiny-note">Daily minute limits per app • UsageStats synced on Android</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="an-add-budget">+ Budget</button>
        </div>

        <div class="glass-subcard flex-between">
          <span class="tiny-note">👟 Steps Today</span>
          <strong class="tabular-nums">${steps.toLocaleString()} / ${stepGoal.toLocaleString()}</strong>
        </div>

        ${permMissing ? `
          <div class="glass-subcard flex-between">
            <span class="tiny-note">Enable Usage Access to read live app screen time.</span>
            <button type="button" class="btn btn-primary btn-sm" id="an-grant-usage">Enable</button>
          </div>` : ''}

        ${entries.map(([pkg, limit]) => {
          const used = Number(usageMap[pkg]?.minutes || 0);
          const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
          const label = usageMap[pkg]?.name || pkg.split('.').pop();
          return `
            <div class="glass-subcard stack-sm" style="gap:0.3rem;">
              <div class="flex-between">
                <strong style="font-size:0.84rem;text-transform:capitalize;">${esc(label)}</strong>
                <div style="display:flex;gap:0.4rem;align-items:center;">
                  <span class="tiny-note tabular-nums" style="color:${used > limit ? '#FCA5A5' : 'var(--taupe)'};">${used}m / ${limit}m</span>
                  <button type="button" class="icon-btn" style="min-width:26px;height:26px;" data-bdg-del="${esc(pkg)}">${FF.Icons.close}</button>
                </div>
              </div>
              ${T()?.renderBar?.(pct) || ''}
            </div>`;
        }).join('') || '<div class="tiny-note">No daily app budgets added yet.</div>'}
      </div>`;

    container.querySelector('#an-grant-usage')?.addEventListener('click', () => FF.Native.openUsageStatsSettings());
    container.querySelector('#an-add-budget')?.addEventListener('click', () => {
      FF.Utils.openModal({
        title: 'Add App Screen-Time Budget',
        bodyHtml: `
          <form id="bdg-form" class="stack-sm">
            <div class="form-group">
              <label class="form-label" for="bdg-pkg">Package Name</label>
              <input id="bdg-pkg" class="input-field" placeholder="e.g., com.instagram.android" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="bdg-min">Daily Limit (Minutes)</label>
              <input id="bdg-min" type="number" min="5" max="360" class="input-field" value="30" required>
            </div>
            <button type="submit" class="btn btn-primary">Save Budget</button>
          </form>`,
        onOpen: (body) => {
          body.querySelector('#bdg-form').onsubmit = (e) => {
            e.preventDefault();
            const pkg = body.querySelector('#bdg-pkg').value.trim();
            const mins = Math.max(5, Number(body.querySelector('#bdg-min').value) || 30);
            if (!pkg) return;
            FF.Storage.updateState((s) => {
              s.analytics.appBudgets = s.analytics.appBudgets || {};
              s.analytics.appBudgets[pkg] = mins;
            });
            FF.Utils.closeModal();
            renderAppBudgetsCard(container, today);
          };
        }
      });
    });
    container.querySelectorAll('[data-bdg-del]').forEach((btn) => {
      btn.onclick = () => {
        FF.Storage.updateState((s) => { delete s.analytics.appBudgets[btn.dataset.bdgDel]; });
        renderAppBudgetsCard(container, today);
      };
    });
  }

  function render() {
    const root = document.getElementById('view-analytics');
    if (!root) return;
    const today = FF.Utils.todayStr();

    root.innerHTML = `
      <div class="section-header">
        <div class="section-title-row">
          <h2 class="section-title">Analytics &amp; Insights</h2>
          <div class="section-theme-stripe"></div>
        </div>
      </div>
      ${renderScoreBreakdown(today)}
      ${renderRankAndBossCard()}
      ${renderSleepCard(today)}
      ${renderPeakFocusHeatmap()}
      ${renderStudyMomentum(today)}
      <div id="analytics-budgets-slot"></div>`;

    root.querySelector('#an-boss-btn')?.addEventListener('click', () => FF.App?.openBossBattleModal?.());
    root.querySelector('#an-sleep-btn')?.addEventListener('click', () => FF.App?.openSleepModal?.());
    const slot = root.querySelector('#analytics-budgets-slot');
    if (slot) renderAppBudgetsCard(slot, today);
  }

  FF.Analytics = { render };
})();
