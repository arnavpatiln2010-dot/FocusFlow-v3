/**
 * Focusflow/js/utils.js — Nexora V10.16 Utilities, Formatters & Aesthetic Glass Pickers
 * • Self-healing picker backdrop mounted directly on document.body at z-index: 999999
 * • Automatic idempotent hydration across modals & inline views (no native Android pickers/icons)
 * • Exports full utility set + compatibility aliases (parseTimeToMins, playTone, playChime, upgradeAllControls)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  let activeModalOnClose = null;
  let audioCtx = null;
  let obsStarted = false;

  const SVG_CHEVRON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const SVG_CLOCK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const SVG_CAL = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 9.5h18"/></svg>';
  const SVG_CLOSE = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  const SVG_CHECK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  const SVG_PREV = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const SVG_NEXT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, Number(v) || 0));
  }

  function todayStr(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(dateStr, delta) {
    const [y, m, d] = String(dateStr || todayStr()).split('-').map(Number);
    const dt = new Date(y || 2027, (m || 1) - 1, (d || 1) + Number(delta || 0));
    return todayStr(dt);
  }

  function formatDateDisplay(dateStr) {
    if (!dateStr) return 'Select Date';
    const [y, m, d] = String(dateStr).split('-').map(Number);
    if (!y || !m || !d) return String(dateStr);
    const dt = new Date(y, m - 1, d);
    const today = todayStr();
    const short = dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    if (dateStr === today) return `Today • ${short}`;
    if (dateStr === addDays(today, 1)) return `Tomorrow • ${short}`;
    if (dateStr === addDays(today, -1)) return `Yesterday • ${short}`;
    return dt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatTime12h(hhmm) {
    const [hRaw, mRaw] = String(hhmm || '09:00').split(':').map(Number);
    const h = Number.isFinite(hRaw) ? hRaw : 9;
    const m = Number.isFinite(mRaw) ? mRaw : 0;
    const suf = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suf}`;
  }

  function parseTimeToMinutes(hhmm) {
    const [h, m] = String(hhmm || '00:00').split(':').map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  }

  function formatDuration(mins) {
    const m = Math.max(0, Math.round(Number(mins || 0)));
    const h = Math.floor(m / 60);
    const r = m % 60;
    return h > 0 ? `${h}h ${r}m` : `${r}m`;
  }

  function hashPin(pin) {
    const s = `nx_salt_${String(pin || '')}`;
    let h1 = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h1 ^= s.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193);
    }
    return `nx_${(h1 >>> 0).toString(16).padStart(8, '0')}`;
  }

  function haptic(ms = 8) {
    try {
      const st = FF.Storage?.getState?.();
      if (st?.settings?.hapticsEnabled === false || st?.settings?.soundProfile === 'silent') return;
      const tier = st?.settings?.features?.hapticTier || st?.settings?.hapticTier || 'medium';
      if (tier === 'off') return;
      const mult = tier === 'light' ? 0.55 : (tier === 'crisp' ? 1.55 : 1);
      const dur = Math.max(3, Math.round((Number(ms) || 8) * mult));
      navigator.vibrate?.(dur);
    } catch (_) {}
  }

  function playTone() {
    try {
      const st = FF.Storage?.getState?.();
      if (st?.settings?.soundProfile === 'silent') return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.linearRampToValueAtTime(0.085, now + idx * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.12 + 0.48);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.52);
      });
    } catch (_) {}
  }

  function showToast(msg, opts = {}, action = null) {
    const duration = typeof opts === 'number' ? opts : (opts?.duration || 2400);
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    const span = document.createElement('span');
    span.textContent = String(msg || '');
    el.appendChild(span);
    const act = action || opts?.action;
    if (act?.label && typeof act.onClick === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost btn-sm';
      btn.textContent = act.label;
      btn.onclick = () => {
        act.onClick();
        el.remove();
      };
      el.appendChild(btn);
    }
    container.appendChild(el);
    let sx = 0, swiped = false;
    el.addEventListener('pointerdown', (e) => { sx = e.clientX; swiped = false; }, { passive: true });
    el.addEventListener('pointermove', (e) => {
      if (!sx) return;
      const dx = e.clientX - sx;
      if (Math.abs(dx) > 10) {
        el.style.transform = `translate3d(${dx}px, 0, 0)`;
        el.style.opacity = String(Math.max(0.15, 1 - Math.abs(dx) / 160));
      }
      if (Math.abs(dx) > 64 && !swiped) {
        swiped = true;
        el.style.transition = 'transform 0.18s ease, opacity 0.18s ease';
        el.style.transform = `translate3d(${dx > 0 ? 240 : -240}px, 0, 0)`;
        el.style.opacity = '0';
        setTimeout(() => el.remove(), 180);
      }
    }, { passive: true });
    el.addEventListener('pointerup', () => {
      if (!swiped) { el.style.transform = ''; el.style.opacity = ''; }
      sx = 0;
    }, { passive: true });
    FF.Motion?.animateToastIn?.(el);
    setTimeout(() => { if (el.isConnected) el.remove(); }, duration);
  }

  /* -------------------- Self-Healing Frosted Glass Pickers -------------------- */
  function ensurePickerOverlay() {
    let bd = document.getElementById('ff-glass-picker-backdrop');
    if (!bd) {
      bd = document.createElement('div');
      bd.id = 'ff-glass-picker-backdrop';
      bd.className = 'modal-backdrop hidden';
      document.body.appendChild(bd);
    } else if (bd.parentElement !== document.body) {
      document.body.appendChild(bd);
    }

    let dlg = document.getElementById('ff-glass-picker-dialog');
    if (!dlg) {
      dlg = document.createElement('div');
      dlg.id = 'ff-glass-picker-dialog';
      dlg.className = 'ff-glass-picker-dialog glass-card';
      dlg.setAttribute('role', 'dialog');
      dlg.setAttribute('aria-modal', 'true');
      bd.appendChild(dlg);
    }

    bd.style.zIndex = '999999';
    if (!bd.dataset.ffBound) {
      bd.dataset.ffBound = '1';
      bd.addEventListener('click', (e) => {
        if (e.target === bd) closeGlassPicker();
      });
    }
    return { bd, dlg };
  }

  function closeGlassPicker() {
    document.getElementById('ff-glass-picker-backdrop')?.classList.add('hidden');
  }

  function getDisplayTextForControl(el) {
    if (!el) return 'Select';
    if (el.tagName === 'SELECT') {
      const opt = el.options[el.selectedIndex];
      return opt ? opt.textContent.trim() : (el.value || 'Select');
    }
    if (el.type === 'date') return formatDateDisplay(el.value || todayStr());
    if (el.type === 'time') return formatTime12h(el.value || '09:00');
    return el.value || 'Select';
  }

  function syncPickerTrigger(el) {
    if (!el) return;
    const trig = el.nextElementSibling;
    if (!trig || !trig.classList.contains('ff-select-trigger')) return;
    const valNode = trig.querySelector('.ff-trig-val');
    if (valNode) valNode.textContent = getDisplayTextForControl(el);
  }

  function dispatchControlChange(el) {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function openSelectPicker(selectEl) {
    if (!selectEl) return;
    const { bd, dlg } = ensurePickerOverlay();
    const options = Array.from(selectEl.options || []);
    const label = selectEl.getAttribute('aria-label') || selectEl.closest('.form-group')?.querySelector('label')?.textContent || 'Select Option';

    dlg.innerHTML = `
      <div class="modal-header" style="padding:0 0 0.6rem;">
        <h3>${escapeHtml(label)}</h3>
        <button type="button" class="icon-btn" id="ff-pk-close" aria-label="Close">${SVG_CLOSE}</button>
      </div>
      <div class="ff-picker-list">
        ${options.map((o) => {
          const active = o.value === selectEl.value;
          return `<button type="button" class="ff-select-opt ${active ? 'active' : ''}" data-pk-val="${escapeHtml(o.value)}">
            <span>${escapeHtml(o.textContent)}</span>
            <span style="display:inline-flex;color:var(--accent-primary);flex-shrink:0;">${active ? SVG_CHECK : ''}</span>
          </button>`;
        }).join('')}
      </div>`;

    bd.classList.remove('hidden');
    FF.Motion?.animatePickerOpen?.(dlg);
    dlg.querySelector('#ff-pk-close').onclick = closeGlassPicker;
    dlg.querySelector('.ff-select-opt.active')?.scrollIntoView({ block: 'nearest' });
    dlg.querySelectorAll('[data-pk-val]').forEach((btn) => {
      btn.onclick = () => {
        selectEl.value = btn.dataset.pkVal;
        syncPickerTrigger(selectEl);
        dispatchControlChange(selectEl);
        haptic(6);
        closeGlassPicker();
      };
    });
  }

  function openDatePicker(inputEl) {
    if (!inputEl) return;
    const { bd, dlg } = ensurePickerOverlay();
    const curVal = /^\d{4}-\d{2}-\d{2}$/.test(inputEl.value) ? inputEl.value : todayStr();
    let [yr, mo] = curVal.split('-').map(Number);

    const applyDate = (iso) => {
      inputEl.value = iso;
      syncPickerTrigger(inputEl);
      dispatchControlChange(inputEl);
      haptic(6);
      closeGlassPicker();
    };

    const draw = () => {
      const firstDay = new Date(yr, mo - 1, 1).getDay();
      const daysInMo = new Date(yr, mo, 0).getDate();
      const moLabel = new Date(yr, mo - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      const today = todayStr();
      const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const cells = [];
      for (let i = 0; i < firstDay; i++) cells.push('<div></div>');
      for (let d = 1; d <= daysInMo; d++) {
        const iso = `${yr}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isSel = iso === inputEl.value;
        const isTod = iso === today;
        cells.push(`<button type="button" class="ff-cal-cell ${isSel ? 'active' : ''} ${!isSel && isTod ? 'today' : ''}" data-cal-iso="${iso}">${d}</button>`);
      }

      dlg.innerHTML = `
        <div class="modal-header" style="padding:0 0 0.45rem;">
          <h3>Select Date</h3>
          <button type="button" class="icon-btn" id="ff-cal-close" aria-label="Close">${SVG_CLOSE}</button>
        </div>
        <div class="ff-cal-header">
          <div style="display:flex;gap:0.25rem;">
            <button type="button" class="icon-btn" id="ff-cal-prev-yr" aria-label="Previous year" title="Previous Year">«</button>
            <button type="button" class="icon-btn" id="ff-cal-prev" aria-label="Previous month">${SVG_PREV}</button>
          </div>
          <strong style="font-size:0.95rem;text-align:center;">${escapeHtml(moLabel)}</strong>
          <div style="display:flex;gap:0.25rem;">
            <button type="button" class="icon-btn" id="ff-cal-next" aria-label="Next month">${SVG_NEXT}</button>
            <button type="button" class="icon-btn" id="ff-cal-next-yr" aria-label="Next year" title="Next Year">»</button>
          </div>
        </div>
        <div class="ff-cal-grid" style="margin-bottom:-2px;">
          ${weekdays.map((w) => `<div class="tiny-note" style="text-align:center;font-weight:700;">${w}</div>`).join('')}
        </div>
        <div class="ff-cal-grid">${cells.join('')}</div>
        <div class="grid-2" style="margin-top:0.2rem;">
          <button type="button" class="btn btn-sage btn-sm" id="ff-cal-today">Today</button>
          <button type="button" class="btn btn-ghost btn-sm" id="ff-cal-tmr">Tomorrow</button>
        </div>`;

      dlg.querySelector('#ff-cal-prev-yr').onclick = () => { yr--; draw(); };
      dlg.querySelector('#ff-cal-next-yr').onclick = () => { yr++; draw(); };
      dlg.querySelector('#ff-cal-prev').onclick = () => { mo--; if (mo < 1) { mo = 12; yr--; } draw(); };
      dlg.querySelector('#ff-cal-next').onclick = () => { mo++; if (mo > 12) { mo = 1; yr++; } draw(); };
      dlg.querySelector('#ff-cal-close').onclick = closeGlassPicker;
      dlg.querySelector('#ff-cal-today').onclick = () => applyDate(today);
      dlg.querySelector('#ff-cal-tmr').onclick = () => applyDate(addDays(today, 1));
      dlg.querySelectorAll('[data-cal-iso]').forEach((b) => {
        b.onclick = () => applyDate(b.dataset.calIso);
      });
    };

    bd.classList.remove('hidden');
    FF.Motion?.animatePickerOpen?.(dlg);
    draw();
  }

  function openTimePicker(inputEl, _trig, onSel = null) {
    const { bd, dlg } = ensurePickerOverlay();
    const parts = String(inputEl?.value || '09:00').split(':');
    const h24Init = clamp(parts[0], 0, 23);
    const mInit = clamp(parts[1], 0, 59);

    let ampm = h24Init >= 12 ? 'PM' : 'AM';
    let h12 = h24Init % 12 || 12;
    let mm = mInit;

    const to24h = () => {
      let h = h12 % 12;
      if (ampm === 'PM') h += 12;
      return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    };

    const draw = () => {
      const hrs = Array.from({ length: 12 }, (_, i) => i + 1);
      const mins = Array.from({ length: 60 }, (_, i) => i);
      const preview = `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${ampm}`;
      const hhmm24 = to24h();

      dlg.innerHTML = `
        <div class="modal-header" style="padding:0 0 0.45rem;">
          <h3 class="tabular-nums">${preview}</h3>
          <button type="button" class="icon-btn" id="ff-tm-close" aria-label="Close">${SVG_CLOSE}</button>
        </div>
        <div class="nx-time-presets">
          ${['07:00', '09:00', '12:00', '15:00', '18:00', '21:00'].map((p) =>
            `<button type="button" class="chip-btn ${hhmm24 === p ? 'active' : ''}" data-tm-pre="${p}">${formatTime12h(p)}</button>`
          ).join('')}
        </div>
        <div class="segmented-pill-row" style="margin:0.1rem 0;">
          <button type="button" class="segmented-pill-item ${ampm === 'AM' ? 'active' : ''}" data-tm-ap="AM">AM</button>
          <button type="button" class="segmented-pill-item ${ampm === 'PM' ? 'active' : ''}" data-tm-ap="PM">PM</button>
        </div>
        <div class="nx-time-wheel-grid">
          <div class="nx-wheel-col" id="ff-tm-hcol">
            <div class="nx-wheel-head">HOUR</div>
            ${hrs.map((h) => `<button type="button" class="ff-select-opt ${h === h12 ? 'active' : ''}" style="justify-content:center;" data-tm-h="${h}">${String(h).padStart(2, '0')}</button>`).join('')}
          </div>
          <div class="nx-wheel-col" id="ff-tm-mcol">
            <div class="nx-wheel-head">MIN</div>
            ${mins.map((m) => `<button type="button" class="ff-select-opt ${m === mm ? 'active' : ''}" style="justify-content:center;" data-tm-m="${m}">${String(m).padStart(2, '0')}</button>`).join('')}
          </div>
        </div>
        <button type="button" class="btn btn-primary" id="ff-tm-ok">Apply ${preview}</button>`;

      dlg.querySelector('#ff-tm-close').onclick = closeGlassPicker;
      dlg.querySelectorAll('[data-tm-pre]').forEach((b) => {
        b.onclick = () => {
          const [ph, pm] = b.dataset.tmPre.split(':').map(Number);
          ampm = ph >= 12 ? 'PM' : 'AM';
          h12 = ph % 12 || 12;
          mm = pm;
          draw();
        };
      });
      dlg.querySelectorAll('[data-tm-ap]').forEach((b) => { b.onclick = () => { ampm = b.dataset.tmAp; draw(); }; });
      dlg.querySelectorAll('[data-tm-h]').forEach((b) => { b.onclick = () => { h12 = Number(b.dataset.tmH); draw(); }; });
      dlg.querySelectorAll('[data-tm-m]').forEach((b) => { b.onclick = () => { mm = Number(b.dataset.tmM); draw(); }; });
      dlg.querySelector('#ff-tm-ok').onclick = () => {
        const val = to24h();
        if (inputEl) {
          inputEl.value = val;
          syncPickerTrigger(inputEl);
          dispatchControlChange(inputEl);
        }
        if (typeof onSel === 'function') onSel(val);
        haptic(6);
        closeGlassPicker();
      };

      dlg.querySelector('#ff-tm-hcol .active')?.scrollIntoView({ block: 'center' });
      dlg.querySelector('#ff-tm-mcol .active')?.scrollIntoView({ block: 'center' });
    };

    bd.classList.remove('hidden');
    FF.Motion?.animatePickerOpen?.(dlg);
    draw();
  }

  function hydrateGlassPickers(container = document.body) {
    if (!container) return;
    ensurePickerOverlay();

    container.querySelectorAll('select, input[type="date"], input[type="time"]').forEach((el) => {
      if (el.dataset.noGlass === '1' || el.closest('#ff-glass-picker-backdrop')) return;
      if (el.classList.contains('hidden') && !el.classList.contains('ff-native-hidden')) return;

      let next = el.nextElementSibling;
      let existingTrig = null;
      while (next && next.classList.contains('ff-select-trigger')) {
        const following = next.nextElementSibling;
        if (!existingTrig) existingTrig = next;
        else next.remove();
        next = following;
      }

      const bindTrigger = (trig) => {
        trig.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (el.tagName === 'SELECT') openSelectPicker(el);
          else if (el.type === 'date') openDatePicker(el);
          else openTimePicker(el);
        };
      };

      el.dataset.ffHydrated = '1';
      el.classList.add('ff-native-hidden');
      el.style.display = 'none';

      if (existingTrig) {
        syncPickerTrigger(el);
        bindTrigger(existingTrig);
        return;
      }

      const iconSvg = el.type === 'time' ? SVG_CLOCK : (el.type === 'date' ? SVG_CAL : SVG_CHEVRON);
      const trig = document.createElement('button');
      trig.type = 'button';
      trig.className = 'ff-select-trigger';
      trig.innerHTML = `<span class="ff-trig-val">${escapeHtml(getDisplayTextForControl(el))}</span><span class="ff-trig-icon">${iconSvg}</span>`;
      bindTrigger(trig);
      el.insertAdjacentElement('afterend', trig);
    });
  }

  function initGlassControlObserver() {
    if (obsStarted || !document.body) return;
    obsStarted = true;
    hydrateGlassPickers(document.body);
    let raf = null;
    new MutationObserver((mutations) => {
      const onlyPicker = mutations.every((m) => m.target?.closest?.('#ff-glass-picker-backdrop'));
      if (onlyPicker || raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        hydrateGlassPickers(document.body);
      });
    }).observe(document.body, { childList: true, subtree: true });
  }

  function openModal({ title = 'Dialog', bodyHtml = '', footerHtml = '', onOpen = null, onClose = null } = {}) {
    const bd = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const footEl = document.getElementById('modal-footer');
    if (!bd || !bodyEl) return;

    ensurePickerOverlay();
    activeModalOnClose = onClose || null;
    if (titleEl) titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    if (footEl) {
      footEl.innerHTML = footerHtml;
      footEl.classList.toggle('hidden', !footerHtml);
    }
    bd.classList.remove('hidden');
    FF.Motion?.animateModalOpen?.(bd.querySelector('.modal-dialog'));
    hydrateGlassPickers(bodyEl);
    if (typeof onOpen === 'function') onOpen(bodyEl, footEl);
  }

  function closeModal() {
    document.getElementById('modal-backdrop')?.classList.add('hidden');
    closeGlassPicker();
    if (typeof activeModalOnClose === 'function') {
      const fn = activeModalOnClose;
      activeModalOnClose = null;
      fn();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGlassControlObserver);
  } else {
    initGlassControlObserver();
  }

  FF.Utils = {
    escapeHtml, uid, clamp, todayStr, addDays, formatDateDisplay, formatTime12h,
    parseTimeToMinutes, parseTimeToMins: parseTimeToMinutes, formatDuration, hashPin,
    haptic, playTone, playChime: playTone, showToast,
    openModal, closeModal, hydrateGlassPickers, upgradeAllControls: hydrateGlassPickers,
    syncPickerTrigger, openSelectPicker, openDatePicker, openTimePicker, closeGlassPicker
  };
})();
