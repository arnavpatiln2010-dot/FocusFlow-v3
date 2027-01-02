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

  function toggleHabit(habitId, dateStr) {
    let becameDone = false;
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
      }
    });
    if (becameDone) {
      FF.Storage.addXP(15);
      T()?.playThemeSfx?.('check');
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-hab-toggle="${habitId}"]`);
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
            <input id="hab-name" class="input-field" value="${esc(habitToEdit?.name || '')}" placeholder="e.g., Hydrate 500ml on waking" required autocomplete="off">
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
                h.anchor = body.querySelector('#hab-anchor').value.trim();
                h.group = body.querySelector('#hab-group').value;
                h.priority = body.querySelector('#hab-priority').value;
                h.reminderTime = body.querySelector('#hab-time').value || '07:30';
              }
            } else {
              s.habits.items.push({
                id: FF.Utils.uid('hab'),
                name,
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
        <div class="flex-between">
          <div>
            <span class="badge-pill badge-sage">Daily Rituals • 🛡️ ${freezeTokens} Freeze</span>
            <div class="tabular-nums" style="font-size:1.7rem;font-weight:700;font-family:var(--font-display);margin-top:0.25rem;">
              ${prog.done} of ${prog.total} Completed
            </div>
          </div>
          <span class="badge-pill tabular-nums" style="font-size:0.9rem;padding:0.35rem 0.78rem;">${prog.pct}%</span>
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
                const yday = FF.Utils.addDays(today, -1);
                const rulesOn = st.settings?.features?.habitFreeze !== false;
                const neverMissTwice = rulesOn && !isDone && !h.completedDates?.[yday] && (h.priority === 'high' || streak === 0);
                const mvaLabel = h.mvaText || '2-min Minimum Viable Action';
                return `
                  <div class="glass-card card-pad stack-sm ${isDone ? 'habit-completed' : ''}" style="${neverMissTwice ? 'border-color:rgba(245,158,11,0.58);' : ''}">
                    <div class="flex-between">
                      <div class="flex-center" style="gap:0.75rem;flex:1;min-width:0;">
                        <button type="button" class="tt-check-circle ${isDone ? 'checked' : ''}" data-hab-check="${esc(h.id)}" aria-label="Toggle habit">
                          ${isDone ? FF.Icons.check : ''}
                        </button>
                        <div class="habit-info-col">
                          <div class="habit-title-text">${esc(h.name)} ${neverMissTwice ? '<span class="badge" style="color:#FCD34D;">NEVER MISS TWICE</span>' : ''}</div>
                          <div class="habit-time-sub">
                            ${h.anchor ? `Cue: ${esc(h.anchor)} • ` : ''}${esc(h.reminderTime ? FF.Utils.formatTime12h(h.reminderTime) : '')}${rulesOn ? ` • MVA: ${esc(mvaLabel)}` : ''}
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

    root.querySelectorAll('[data-hab-check]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.habCheck;
        FF.Engines?.playSpatialTap?.(e.clientX, 'check');
        FF.Utils.haptic?.(8);
        toggleHabit(id, today);
        render();
        const freshBtn = root.querySelector(`[data-hab-check="${id}"]`);
        if (freshBtn) FF.Motion?.animateCheckmark?.(freshBtn);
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
