/**
 * Focusflow/js/timetable.js — Nexora V10.14 Schedule & Task Engine
 * • Semantic select/date/time controls hydrated strictly once by FF.Utils.openModal
 * • Zero duplicate dropdowns; instant date switcher & category filter
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const S = () => FF.Storage;
  const U = () => FF.Utils;
  const T = () => window.NexoraThemes;
  const esc = (s) => (U()?.escapeHtml ? U().escapeHtml(s) : String(s ?? ''));
  const todayStr = () => (U()?.todayStr ? U().todayStr() : new Date().toISOString().slice(0, 10));

  const CATEGORIES = ['Study', 'Fitness', 'Revision', 'Personal', 'Coaching'];
  const PRIORITIES = [
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' }
  ];
  const TYPES = [
    { value: 'fixed', label: 'Fixed Time Slot' },
    { value: 'flex', label: 'Flexible Block' }
  ];

  let selectedDate = todayStr();
  let activeCategory = 'All';

  function getTasksForDate(dateStr) {
    const tasks = S().getState().timetable?.tasks || [];
    return tasks
      .filter((t) => (t.date || todayStr()) === dateStr)
      .filter((t) => activeCategory === 'All' || (t.category || 'Study') === activeCategory)
      .sort((a, b) => U().parseTimeToMinutes(a.startTime) - U().parseTimeToMinutes(b.startTime));
  }

  function toggleTaskComplete(taskId, dateStr = selectedDate) {
    let becameDone = false;
    S().updateState((st) => {
      const t = (st.timetable?.tasks || []).find((x) => x.id === taskId);
      if (!t) return;
      t.completedDates = t.completedDates || {};
      if (t.completedDates[dateStr]) {
        delete t.completedDates[dateStr];
        becameDone = false;
      } else {
        t.completedDates[dateStr] = true;
        becameDone = true;
      }
    });
    if (becameDone) {
      S().addXP?.(15);
      T()?.playThemeSfx?.('check');
      U().haptic?.(10);
    } else {
      T()?.playThemeSfx?.('tap');
    }
    render();
    if (becameDone) {
      const btn = document.querySelector(`[data-tt-check="${taskId}"]`);
      if (btn) FF.Motion?.animateCheckmark?.(btn);
    }
  }

  function deleteTask(taskId) {
    S().updateState((st) => {
      st.timetable.tasks = (st.timetable?.tasks || []).filter((x) => x.id !== taskId);
    });
    U().showToast('Task removed');
    render();
  }

  function openTaskModal(editId = null, defaultDate = selectedDate) {
    const existing = editId ? (S().getState().timetable?.tasks || []).find((x) => x.id === editId) : null;
    const t = existing || {
      title: '',
      startTime: '09:00',
      endTime: '10:00',
      category: 'Study',
      priority: 'medium',
      type: 'fixed',
      date: defaultDate || todayStr()
    };

    U().openModal({
      title: existing ? 'Edit Timetable Task' : 'New Timetable Task',
      bodyHtml: `
        <form id="tt-task-form" class="stack-sm">
          <div class="form-group">
            <label class="form-label" for="tt-f-title">Task Title *</label>
            <input id="tt-f-title" class="input-field" value="${esc(t.title)}" placeholder="e.g., Physics Mechanics Revision" required>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="tt-f-start">Start Time</label>
              <input id="tt-f-start" type="time" class="input-field" value="${esc(t.startTime || '09:00')}">
            </div>
            <div class="form-group">
              <label class="form-label" for="tt-f-end">End Time</label>
              <input id="tt-f-end" type="time" class="input-field" value="${esc(t.endTime || '10:00')}">
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="tt-f-cat">Category</label>
              <select id="tt-f-cat" class="input-field">
                ${CATEGORIES.map((c) => `<option value="${c}" ${c === (t.category || 'Study') ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="tt-f-pri">Priority</label>
              <select id="tt-f-pri" class="input-field">
                ${PRIORITIES.map((p) => `<option value="${p.value}" ${p.value === (t.priority || 'medium') ? 'selected' : ''}>${p.label}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="tt-f-type">Schedule Type</label>
              <select id="tt-f-type" class="input-field">
                ${TYPES.map((tp) => `<option value="${tp.value}" ${tp.value === (t.type || 'fixed') ? 'selected' : ''}>${tp.label}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="tt-f-date">Date</label>
              <input id="tt-f-date" type="date" class="input-field" value="${esc(t.date || defaultDate || todayStr())}">
            </div>
          </div>

          <div class="flex-between" style="margin-top:0.35rem;">
            ${existing ? '<button type="button" class="btn btn-danger btn-sm" id="tt-f-del">Delete</button>' : '<span></span>'}
            <button type="submit" class="btn btn-primary">${existing ? 'Save Changes' : 'Create Task'}</button>
          </div>
        </form>`,
      onOpen: (body) => {
        body.querySelector('#tt-f-del')?.addEventListener('click', () => {
          U().closeModal();
          deleteTask(existing.id);
        });

        body.querySelector('#tt-task-form').onsubmit = (e) => {
          e.preventDefault();
          const title = body.querySelector('#tt-f-title').value.trim();
          if (!title) return;
          const payload = {
            title,
            startTime: body.querySelector('#tt-f-start').value || '09:00',
            endTime: body.querySelector('#tt-f-end').value || '10:00',
            category: body.querySelector('#tt-f-cat').value || 'Study',
            priority: body.querySelector('#tt-f-pri').value || 'medium',
            type: body.querySelector('#tt-f-type').value || 'fixed',
            date: body.querySelector('#tt-f-date').value || todayStr()
          };

          S().updateState((st) => {
            st.timetable = st.timetable || { tasks: [] };
            if (existing) {
              const target = st.timetable.tasks.find((x) => x.id === existing.id);
              if (target) Object.assign(target, payload);
            } else {
              st.timetable.tasks.unshift({
                id: U().uid('task'),
                ...payload,
                completedDates: {}
              });
            }
          });

          selectedDate = payload.date;
          T()?.playThemeSfx?.('check');
          U().closeModal();
          U().showToast(existing ? 'Task updated' : 'Task created');
          render();
          FF.App?.renderHome?.();
        };
      }
    });
  }

  function render() {
    const root = document.getElementById('view-timetable');
    if (!root) return;

    const st = S().getState();
    const tasks = getTasksForDate(selectedDate);
    const doneCount = tasks.filter((t) => Boolean(t.completedDates?.[selectedDate])).length;
    const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

    root.innerHTML = `
      <div class="section-header">
        <div class="section-title-row">
          <h2 class="section-title">Timetable</h2>
          <div class="section-theme-stripe"></div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="tt-add-btn">+ Task</button>
      </div>

      <div class="glass-card card-pad stack-sm" style="margin-bottom:0.85rem;">
        <div class="flex-between">
          <button type="button" class="icon-btn" id="tt-prev-day" aria-label="Previous day">${FF.Icons.chevronLeft}</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tt-pick-day" style="flex:1;max-width:240px;">${esc(U().formatDateDisplay(selectedDate))}</button>
          <button type="button" class="icon-btn" id="tt-next-day" aria-label="Next day">${FF.Icons.chevronRight}</button>
        </div>
        <input type="date" id="tt-hidden-date" class="hidden" data-no-glass="1" value="${esc(selectedDate)}">
        <div class="flex-between" style="padding-top:0.2rem;">
          <span class="tiny-note tabular-nums">${doneCount}/${tasks.length} blocks done</span>
          <span class="badge-pill tabular-nums">${pct}%</span>
        </div>
        ${T()?.renderBar?.(pct) || `<div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>`}
      </div>

      <div class="chip-group" style="margin-bottom:0.85rem;">
        ${['All', ...CATEGORIES].map((c) => `<button type="button" class="chip-btn ${activeCategory === c ? 'active' : ''}" data-tt-cat="${c}">${c}</button>`).join('')}
      </div>

      ${(() => {
        const today = U().todayStr();
        const guardOn = st.settings?.features?.collisionGuard !== false;
        const overdue = guardOn ? (st.timetable?.tasks || []).filter((t) => (t.date || today) < today && !t.completedDates?.[t.date] && !t.triaged) : [];
        if (!overdue.length) return '';
        return `
          <div class="glass-card card-pad stack-sm" style="margin-bottom:0.85rem;border-color:rgba(245,158,11,0.45);">
            <div class="flex-between">
              <strong style="font-size:0.86rem;">Midnight Triage (${overdue.length} Overdue)</strong>
              <div style="display:flex;gap:0.35rem;">
                <button type="button" class="btn btn-primary btn-sm" id="tt-triage-today">Reschedule Today</button>
                <button type="button" class="btn btn-ghost btn-sm" id="tt-triage-dismiss">Dismiss</button>
              </div>
            </div>
          </div>`;
      })()}

      <div class="stack-sm">
        ${tasks.length ? tasks.map((t, idx) => {
          const done = Boolean(t.completedDates?.[selectedDate]);
          const priColor = t.priority === 'high' ? '#F5A3A3' : (t.priority === 'low' ? 'var(--taupe)' : 'var(--accent-primary)');
          const guardOn = st.settings?.features?.collisionGuard !== false;
          const prev = idx > 0 ? tasks[idx - 1] : null;
          const overlaps = guardOn && prev && U().parseTimeToMinutes(t.startTime) < U().parseTimeToMinutes(prev.endTime);
          return `
            <article class="glass-card card-pad flex-between" style="gap:0.7rem;${overlaps ? 'border-color:rgba(239,68,68,0.55);' : ''}">
              <div class="flex-center" style="min-width:0;flex:1;gap:0.72rem;">
                <button type="button" class="tt-check-circle ${done ? 'checked' : ''}" data-tt-chk="${esc(t.id)}" aria-label="Toggle complete">${done ? FF.Icons.check : ''}</button>
                <div style="min-width:0;flex:1;" data-tt-edit="${esc(t.id)}">
                  <strong style="font-size:0.92rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${done ? 'text-decoration:line-through;opacity:0.55;' : ''}">${esc(t.title)} ${overlaps ? '<span class="badge" style="color:#FCA5A5;">OVERLAP</span>' : ''}</strong>
                  <div class="tiny-note tabular-nums" style="margin-top:0.15rem;">
                    ${esc(U().formatTime12h(t.startTime))} – ${esc(U().formatTime12h(t.endTime))} • ${esc(t.category || 'Study')} • <span style="color:${priColor};">${esc((t.priority || 'medium').toUpperCase())}</span>
                  </div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:0.3rem;">
                ${guardOn ? `<button type="button" class="btn btn-ghost btn-sm" data-tt-buf="${esc(t.id)}" title="Add 10m buffer">+10m Buf</button>` : ''}
                <button type="button" class="icon-btn" style="min-width:30px;height:30px;" data-tt-edit="${esc(t.id)}" aria-label="Edit task">${FF.Icons.edit}</button>
              </div>
            </article>`;
        }).join('') : `
          <div class="glass-card card-pad" style="text-align:center;">
            <p class="muted-text" style="margin-bottom:0.65rem;">No blocks scheduled for ${esc(U().formatDateDisplay(selectedDate))}.</p>
            <button type="button" class="btn btn-primary btn-sm" id="tt-empty-add">+ Add First Block</button>
          </div>`}
      </div>`;

    root.querySelector('#tt-add-btn').onclick = () => openTaskModal(null, selectedDate);
    root.querySelector('#tt-empty-add')?.addEventListener('click', () => openTaskModal(null, selectedDate));
    root.querySelector('#tt-prev-day').onclick = () => { selectedDate = U().addDays(selectedDate, -1); render(); };
    root.querySelector('#tt-next-day').onclick = () => { selectedDate = U().addDays(selectedDate, 1); render(); };
    root.querySelector('#tt-triage-today')?.addEventListener('click', () => {
      const today = U().todayStr();
      S().updateState((s) => {
        (s.timetable?.tasks || []).forEach((t) => {
          if ((t.date || today) < today && !t.completedDates?.[t.date]) t.date = today;
        });
      });
      render();
      U().showToast('Overdue blocks moved to Today');
    });
    root.querySelector('#tt-triage-dismiss')?.addEventListener('click', () => {
      const today = U().todayStr();
      S().updateState((s) => {
        (s.timetable?.tasks || []).forEach((t) => {
          if ((t.date || today) < today && !t.completedDates?.[t.date]) t.triaged = true;
        });
      });
      render();
    });

    const hiddenDate = root.querySelector('#tt-hidden-date');
    hiddenDate.onchange = () => { if (hiddenDate.value) { selectedDate = hiddenDate.value; render(); } };
    root.querySelector('#tt-pick-day').onclick = () => U().openDatePicker(hiddenDate);

    root.querySelectorAll('[data-tt-cat]').forEach((b) => { b.onclick = () => { activeCategory = b.dataset.ttCat; render(); }; });
    root.querySelectorAll('[data-tt-chk]').forEach((b) => {
      b.onclick = (e) => {
        FF.Engines?.playSpatialTap?.(e.clientX, 'check');
        toggleTaskComplete(b.dataset.ttChk, selectedDate);
        const freshBtn = root.querySelector(`[data-tt-chk="${b.dataset.ttChk}"]`);
        if (freshBtn) FF.Motion?.animateCheckmark?.(freshBtn);
      };
    });
    root.querySelectorAll('[data-tt-buf]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.ttBuf;
        S().updateState((s) => {
          const t = (s.timetable?.tasks || []).find((x) => x.id === id);
          if (!t) return;
          const mins = U().parseTimeToMinutes(t.endTime) + 10;
          t.endTime = `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
        });
        render();
        U().showToast('+10m decompression buffer added');
      };
    });
    root.querySelectorAll('[data-tt-edit]').forEach((b) => { b.onclick = () => openTaskModal(b.dataset.ttEdit, selectedDate); });
  }

  FF.Timetable = { render, openTaskModal, toggleTaskComplete, deleteTask };
})();
