/**
 * Focusflow/js/habits.js — Nexora Habits, Trigger Chains & 28-Day Heatmap (V10.4)
 * • Anchor cues ("After waking up → Hydrate 500ml")
 * • 28-day visual completion heatmap per habit + Streak Freeze tokens
 * • Themed progress bar, checkmarks & micro-SFX
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const T = () => window.NexoraThemes;
  const esc = (s) => FF.Utils.escapeHtml(s);

  function calculateStreak(habit, today) {
    let currentStreak = 0;
    let checkDate = today;
    if (!habit.completedDates?.[checkDate]) {
      checkDate = FF.Utils.addDays(today, -1);
    }
    while (habit.completedDates?.[checkDate]) {
      currentStreak++;
      checkDate = FF.Utils.addDays(checkDate, -1);
    }
    return currentStreak;
  }

  function getTodayHabitProgress() {
    const st = FF.Storage.getState();
    const today = FF.Utils.todayStr();
    const items = st.habits?.items || [];
    const done = items.filter((h) => h.completedDates?.[today]).length;
    return {
      done,
      total: items.length,
      pct: items.length ? Math.round((done / items.length) * 100) : 0
    };
  }

  function computePerfectAdherenceDays(items, today) {
    if (!items.length) return 0;
    let count = 0;
    for (let i = 0; i < 60; i++) {
      const ds = FF.Utils.addDays(today, -i);
      const allDone = items.every((h) => Boolean(h.completedDates?.[ds]));
      if (allDone) count++;
      else if (i > 0) break;
    }
    return count;
  }

  function isMissedYesterday(habit, today) {
    if (FF.Engines?.isEnabled && !FF.Engines.isEnabled('habitRules')) return false;
    const yest = FF.Utils.addDays(today, -1);
    return !habit.completedDates?.[yest] && !habit.completedDates?.[today];
  }

  function toggleHabit(habitId, dateStr) {
    let becameDone = false;
    let earnedFreeze = false;
    FF.Storage.updateState((s) => {
      s.habits = s.habits || { items: [] };
      const h = s.habits.items.find((x) => x.id === habitId);
      if (!h) return;
      h.completedDates = h.completedDates || {};
      if (h.completedDates[dateStr]) {
        delete h.completedDates[dateStr];
      } else {
        h.completedDates[dateStr] = true;
        becameDone = true;
        const perfectDays = computePerfectAdherenceDays(s.habits.items, dateStr);
        if (perfectDays >= 7 && perfectDays % 7 === 0 && s.habits.lastFreezeEarnedDate !== dateStr) {
          s.habits.freezeTokens = Number(s.habits.freezeTokens || 0) + 1;
          s.habits.lastFreezeEarnedDate = dateStr;
          earnedFreeze = true;
        }
      }
    });
    if (becameDone) {
      FF.Storage.addXP(15);
      T()?.playThemeSfx?.('check');
      if (earnedFreeze) FF.Utils.showToast('🛡️ +1 Streak Freeze earned (7d 100%)');
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-hab-check="${habitId}"]`);
        if (el) FF.Motion?.animateCheckmark?.(el);
      });
    }
    window.dispatchEvent(new CustomEvent('nexora:data-updated'));
  }

  function renderHeatmap28(habit, today) {
    const cells = [];
    for (let i = 27; i >= 0; i--) {
      const ds = FF.Utils.addDays(today, -i);
      const on = Boolean(habit.completedDates?.[ds]);
      cells.push(`<span class="hab-hm-cell ${on ? 'on' : ''}" title="${ds}"></span>`);
    }
    return `<div class="hab-heatmap">${cells.join('')}</div>`;
  }

  function openHabitModal(habitToEdit = null) {
    const isEdit = Boolean(habitToEdit);
    const groups = ['Morning', 'Focus & Study', 'Health', 'Evening'];
    const currentGroup = habitToEdit?.group || 'Morning';
    const currentPriority = habitToEdit?.priority || 'medium';

    FF.Utils.openModal({
      title: isEdit ? 'Edit Habit' : 'New Habit',
      bodyHtml: `
        <div class="stack-sm">
          <div class="form-group">
            <label class="form-label" for="hab-name">Habit Name *</label>
            <input id="hab-name" class="input-field" value="${esc(habitToEdit?.name || '')}" placeholder="e.g., Read 30 mins" required autocomplete="off">
          </div>
          <div class="form-group">
            <label class="form-label" for="hab-mva">Low-Energy MVA (Optional)</label>
            <input id="hab-mva" class="input-field" value="${esc(habitToEdit?.mva || '')}" placeholder="e.g., Read 1 page (keeps streak alive)">
          </div>
          <div class="form-group">
            <label class="form-label" for="hab-anchor">Trigger Chain Anchor Cue</label>
            <input id="hab-anchor" class="input-field" value="${esc(habitToEdit?.anchor || '')}" placeholder="e.g., After brushing teeth">
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="hab-group">Routine Group</label>
              <select id="hab-group" class="input-field">
                ${groups.map((g) => `<option value="${g}" ${g === currentGroup ? 'selected' : ''}>${g}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="hab-priority">Priority</label>
              <select id="hab-priority" class="input-field">
                <option value="high" ${currentPriority === 'high' ? 'selected' : ''}>High Priority</option>
                <option value="medium" ${currentPriority === 'medium' ? 'selected' : ''}>Medium</option>
                <option value="low" ${currentPriority === 'low' ? 'selected' : ''}>Low</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="hab-time">Reminder Time</label>
            <input id="hab-time" type="time" class="input-field" value="${esc(habitToEdit?.reminderTime || '07:30')}">
          </div>
        </div>`,
      footerHtml: `
        <div class="flex-between" style="width:100%;">
          ${isEdit ? '<button type="button" class="btn btn-danger btn-sm" id="hab-del-btn">Delete</button>' : '<span></span>'}
          <button type="button" class="btn btn-primary btn-sm" id="hab-save-btn">${isEdit ? 'Save Changes' : 'Create Habit'}</button>
        </div>`,
      onOpen: (body, footer) => {
        footer.querySelector('#hab-save-btn')?.addEventListener('click', () => {
          const name = body.querySelector('#hab-name').value.trim();
          if (!name) {
            FF.Utils.showToast('Please enter a habit name.');
            return;
          }
          FF.Storage.updateState((s) => {
            s.habits = s.habits || { items: [] };
            if (isEdit) {
              const h = s.habits.items.find((x) => x.id === habitToEdit.id);
              if (h) {
                h.name = name;
                h.mva = body.querySelector('#hab-mva').value.trim();
                h.anchor = body.querySelector('#hab-anchor').value.trim();
                h.group = body.querySelector('#hab-group').value;
                h.priority = body.querySelector('#hab-priority').value;
                h.reminderTime = body.querySelector('#hab-time').value || '07:30';
              }
            } else {
              s.habits.items.push({
                id: FF.Utils.uid('hab'),
                name,
                mva: body.querySelector('#hab-mva').value.trim(),
                anchor: body.querySelector('#hab-anchor').value.trim(),
                group: body.querySelector('#hab-group').value,
                priority: body.querySelector('#hab-priority').value,
                reminderTime: body.querySelector('#hab-time').value || '07:30',
                completedDates: {},
                missReasons: {}
              });
            }
          });
          FF.Utils.closeModal();
          FF.Utils.haptic?.(10);
          window.dispatchEvent(new CustomEvent('nexora:data-updated'));
          render();
        });

        footer.querySelector('#hab-del-btn')?.addEventListener('click', () => {
          FF.Storage.updateState((s) => {
            s.habits.items = (s.habits.items || []).filter((x) => x.id !== habitToEdit.id);
          });
          FF.Utils.closeModal();
          window.dispatchEvent(new CustomEvent('nexora:data-updated'));
          render();
        });
      }
    });
  }

  function render() {
    const root = document.getElementById('view-habits');
    if (!root) return;

    const st = FF.Storage.getState();
    const today = FF.Utils.todayStr();
    const prog = getTodayHabitProgress();
    const items = st.habits?.items || [];
    const freezeTokens = Number(st.habits?.freezeTokens || 0);
    const mvaMode = Boolean(st.habits?.mvaMode);
    const perfectDays = computePerfectAdherenceDays(items, today);
    const meta = T()?.getMeta?.() || {};
    const groups = ['Morning', 'Focus & Study', 'Health', 'Evening'];

    const grouped = {};
    groups.forEach((g) => { grouped[g] = []; });
    items.forEach((h) => {
      const g = h.group || 'Morning';
      if (!grouped[g]) grouped[g] = [];
      grouped[g].push(h);
    });

    root.innerHTML = `
      <div class="section-header">
        <div class="section-title-row">
          <h2 class="section-title">Habit Rhythm</h2>
          <div class="section-theme-stripe"></div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="hab-add-btn">+ New Habit</button>
      </div>

      <div class="glass-card card-pad stack-sm" style="margin-bottom:1rem;">
        ${T()?.renderCardProps?.(undefined, 'habits_overview') || ''}
        <div class="flex-between" style="flex-wrap:wrap;gap:0.45rem;">
          <div>
            <span class="badge-pill badge-sage">🛡️ ${freezeTokens} Freeze • ${perfectDays % 7}/7d to +1</span>
            <div class="tabular-nums" style="font-size:1.7rem;font-weight:700;font-family:var(--font-display);margin-top:0.25rem;">
              ${prog.done} of ${prog.total} Completed
            </div>
          </div>
          <button type="button" class="btn ${mvaMode ? 'btn-primary' : 'btn-ghost'} btn-sm" id="hab-mva-toggle">${mvaMode ? 'MVA Mode ON' : 'Low-Energy MVA'}</button>
        </div>
        ${T()?.renderBar?.(prog.pct) || ''}
      </div>

      <div class="stack-md">
        ${Object.keys(grouped).map((grpName) => {
          const list = grouped[grpName] || [];
          if (!list.length) return '';
          return `
            <div class="stack-sm">
              <div class="flex-between" style="padding:0 0.2rem;">
                <span style="font-weight:800;font-size:0.74rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--accent-primary);">${esc(grpName)}</span>
                <span class="tiny-note tabular-nums">${list.filter((x) => x.completedDates?.[today]).length}/${list.length}</span>
              </div>

              ${list.map((h) => {
                const isDone = Boolean(h.completedDates?.[today]);
                const streak = calculateStreak(h, today);
                const nmt = isMissedYesterday(h, today);
                const label = (mvaMode && h.mva) ? `MVA: ${h.mva}` : h.name;
                return `
                  <div class="glass-card card-pad stack-sm ${isDone ? 'habit-completed' : ''} ${nmt ? 'nx-hab-nmt' : ''}">
                    <div class="flex-between">
                      <div class="flex-center" style="gap:0.75rem;flex:1;min-width:0;">
                        <button type="button" class="tt-check-circle ${isDone ? 'checked' : ''}" data-hab-check="${esc(h.id)}" aria-label="Toggle habit">
                          ${isDone ? FF.Icons.check : ''}
                        </button>
                        <div class="habit-info-col">
                          <div class="habit-title-text">${esc(label)}</div>
                          <div class="habit-time-sub">
                            ${nmt ? '<span style="color:#FCA5A5;font-weight:800;">NEVER MISS TWICE</span> • ' : ''}${h.anchor ? `Cue: ${esc(h.anchor)} • ` : ''}${esc(h.reminderTime ? FF.Utils.formatTime12h(h.reminderTime) : '')}
                          </div>
                        </div>
                      </div>
                      <div class="flex-center" style="gap:0.35rem;flex-shrink:0;">
                        <span class="habit-streak-pill tabular-nums ${streak > 0 ? 'active' : ''}">✦ ${streak}d</span>
                        <button type="button" class="icon-btn" style="border:none;background:transparent;min-width:30px;height:30px;" data-hab-edit="${esc(h.id)}" aria-label="Edit habit">
                          ${FF.Icons.chevronRight}
                        </button>
                      </div>
                    </div>
                    ${renderHeatmap28(h, today)}
                  </div>`;
              }).join('')}
            </div>`;
        }).join('')}
        ${!items.length ? `<div class="glass-card card-pad" style="text-align:center;"><p class="tiny-note">${esc(meta.emptyTitle || 'No habits yet. Tap "+ New Habit" to start.')}</p></div>` : ''}
      </div>`;

    root.querySelector('#hab-add-btn').onclick = () => openHabitModal();
    root.querySelector('#hab-mva-toggle')?.addEventListener('click', () => {
      FF.Storage.updateState((s) => { s.habits.mvaMode = !s.habits.mvaMode; });
      FF.Utils.showToast(!mvaMode ? 'Low-Energy MVA Mode ON' : 'Full Habit Targets ON');
      render();
    });

    root.querySelectorAll('[data-hab-check]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        FF.Utils.haptic?.(8);
        toggleHabit(btn.dataset.habCheck, today);
        render();
      };
    });

    root.querySelectorAll('[data-hab-edit]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const habit = items.find((x) => x.id === btn.dataset.habEdit);
        if (habit) openHabitModal(habit);
      };
    });
  }

  FF.Habits = {
    render,
    getTodayHabitProgress,
    toggleHabit,
    openHabitModal
  };
})();
