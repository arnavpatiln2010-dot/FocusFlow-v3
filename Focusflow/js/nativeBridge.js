/**
 * Focusflow/js/nativeBridge.js — Nexora Capacitor Native Android Bridge (V10.4)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  function isNativeAndroid() {
    try {
      return Boolean(
        window.Capacitor &&
        typeof window.Capacitor.isNativePlatform === 'function' &&
        window.Capacitor.isNativePlatform()
      );
    } catch (_) {
      return false;
    }
  }

  function getPlugin() {
    if (!isNativeAndroid()) return null;
    return window.Capacitor?.Plugins?.NexoraNative || null;
  }

  async function callNative(method, payload = {}) {
    const plugin = getPlugin();
    if (!plugin || typeof plugin[method] !== 'function') {
      return { available: false };
    }
    try {
      const res = await plugin[method](payload);
      return { available: true, ...(res || {}) };
    } catch (err) {
      return { available: true, error: String(err?.message || err) };
    }
  }

  async function getPermissionStatuses() {
    if (!isNativeAndroid()) {
      let mic = false;
      let camera = false;
      try {
        if (navigator.permissions?.query) {
          const [m, c] = await Promise.all([
            navigator.permissions.query({ name: 'microphone' }).catch(() => null),
            navigator.permissions.query({ name: 'camera' }).catch(() => null)
          ]);
          mic = m?.state === 'granted';
          camera = c?.state === 'granted';
        }
      } catch (_) {}
      return {
        native: false,
        usageStats: false,
        overlay: false,
        accessibility: false,
        notifications: ('Notification' in window) ? Notification.permission === 'granted' : false,
        steps: false,
        mic,
        camera,
        battery: false
      };
    }
    const res = await callNative('checkPermissions');
    return {
      native: true,
      usageStats: Boolean(res?.usage),
      overlay: Boolean(res?.overlay),
      accessibility: Boolean(res?.accessibility),
      notifications: Boolean(res?.notifications),
      steps: Boolean(res?.steps),
      mic: Boolean(res?.mic),
      camera: Boolean(res?.camera),
      battery: Boolean(res?.battery)
    };
  }

  const openUsageStatsSettings = () => callNative('openUsageSettings');
  const openOverlaySettings = () => callNative('openOverlaySettings');
  const openAccessibilitySettings = () => callNative('openAccessibilitySettings');
  const requestNotificationPermission = () => callNative('requestNotificationPermission');
  const requestStepPermission = () => callNative('requestStepPermission');
  const requestMicPermission = () => callNative('requestMicPermission');
  const requestCameraPermission = () => callNative('requestCameraPermission');
  const getInstalledApps = () => callNative('getInstalledApps');
  const getAppUsageToday = () => callNative('getAppUsageToday');
  const getDailySteps = () => callNative('getDailySteps');
  const getShieldStats = () => callNative('getShieldStats');
  const consumePendingLaunchAction = () => callNative('consumePendingLaunch');

  function startFocusBlocker(dist) {
    return callNative('startFocusBlocker', {
      blockedPackages: (dist?.blockedApps || []).map((a) => a.packageName || a.package || a.name).filter(Boolean),
      warningMessage: dist?.warningMessage || 'Stay aligned with your focus session.',
      blockedWebsites: dist?.blockedWebsites || [],
      websiteBlockingEnabled: Boolean(dist?.websiteBlockingEnabled),
      appBlockingEnabled: Boolean(dist?.appBlockingEnabled),
      strictExit: Boolean(dist?.strictExit)
    });
  }

  const stopFocusBlocker = () => callNative('stopFocusBlocker');

  function startAppBlocker(blockedPackages = [], sessionEndTimestamp = 0) {
    const st = FF.Storage?.getState?.();
    const isDark = !document.body.classList.contains('theme-light');
    const missionTitle = st?.profile?.primaryFocus || st?.study?.timer?.subject || 'Deep Focus';
    const pkgs = (blockedPackages || []).map((a) => (typeof a === 'string' ? a : (a.packageName || a.package || a.name))).filter(Boolean);
    return callNative('startAppBlocker', {
      blockedPackages: pkgs,
      sessionEndTimestamp: Number(sessionEndTimestamp) || 0,
      isDark,
      missionTitle
    });
  }

  const stopAppBlocker = () => callNative('stopAppBlocker');

  async function openAppBlockerPicker() {
    const st = FF.Storage?.getState?.() || {};
    const existing = (st.study?.distraction?.blockedApps || []).map((a) => (typeof a === 'string' ? a : (a.packageName || a.package || '')));
    const selected = new Set(existing.filter(Boolean));
    let apps = [];
    if (isNativeAndroid()) {
      const res = await getInstalledApps();
      apps = Array.isArray(res?.apps) ? res.apps : [];
    } else {
      apps = [
        { name: 'Instagram', package: 'com.instagram.android', icon: '' },
        { name: 'YouTube', package: 'com.google.android.youtube', icon: '' },
        { name: 'WhatsApp', package: 'com.whatsapp', icon: '' },
        { name: 'Chrome', package: 'com.android.chrome', icon: '' },
        { name: 'X / Twitter', package: 'com.twitter.android', icon: '' }
      ];
    }

    const esc = (v) => FF.Utils?.escapeHtml?.(v) || String(v ?? '');
    const bodyHtml = `
      <div class="stack-md">
        <input type="text" id="nx-app-search" class="input-field" placeholder="Search installed apps..." autocomplete="off">
        <div id="nx-app-list" class="stack-sm" style="max-height:50vh;overflow-y:auto;"></div>
        <div class="flex-between">
          <span id="nx-app-count" class="tiny-note tabular-nums">${selected.size} apps selected</span>
          <button type="button" id="nx-app-save" class="btn btn-primary btn-sm">Save Blocklist</button>
        </div>
      </div>`;

    FF.Utils?.openModal?.({
      title: 'Select Blocked Apps',
      bodyHtml,
      onOpen: (body) => {
        const listEl = body.querySelector('#nx-app-list');
        const searchEl = body.querySelector('#nx-app-search');
        const countEl = body.querySelector('#nx-app-count');
        const renderList = (q = '') => {
          const low = q.trim().toLowerCase();
          const filtered = low ? apps.filter((a) => a.name.toLowerCase().includes(low) || a.package.toLowerCase().includes(low)) : apps;
          listEl.innerHTML = filtered.length ? filtered.map((a) => `
            <label class="glass-subcard flex-between" style="padding:0.55rem 0.75rem;cursor:pointer;gap:0.65rem;">
              <div class="flex-center" style="min-width:0;flex:1;gap:0.6rem;">
                ${a.icon ? `<img src="${a.icon}" alt="" width="28" height="28" style="border-radius:7px;flex-shrink:0;">` : `<span class="badge-pill" style="width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;padding:0;">${esc(a.name.charAt(0))}</span>`}
                <div style="min-width:0;">
                  <strong style="font-size:0.84rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(a.name)}</strong>
                  <div class="tiny-note" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(a.package)}</div>
                </div>
              </div>
              <input type="checkbox" data-blk-pkg="${esc(a.package)}" data-blk-name="${esc(a.name)}" ${selected.has(a.package) ? 'checked' : ''}>
            </label>`).join('') : '<p class="tiny-note">No matching apps found.</p>';

          listEl.querySelectorAll('[data-blk-pkg]').forEach((chk) => {
            chk.onchange = () => {
              const p = chk.dataset.blkPkg;
              if (chk.checked) selected.add(p);
              else selected.delete(p);
              if (countEl) countEl.textContent = `${selected.size} apps selected`;
            };
          });
        };
        renderList();
        searchEl?.addEventListener('input', () => renderList(searchEl.value));
        body.querySelector('#nx-app-save')?.addEventListener('click', () => {
          const picked = apps.filter((a) => selected.has(a.package)).map((a) => ({ name: a.name, packageName: a.package }));
          selected.forEach((p) => { if (!picked.some((x) => x.packageName === p)) picked.push({ name: p, packageName: p }); });
          FF.Storage?.updateState?.((s) => {
            s.study = s.study || {};
            s.study.distraction = s.study.distraction || {};
            s.study.distraction.blockedApps = picked;
            s.study.distraction.appBlockingEnabled = s.settings?.features?.autoAppBlocker !== false && picked.length > 0;
          });
          const curTimer = FF.Storage?.getState?.()?.study?.timer;
          if (curTimer?.status === 'running' && curTimer?.phase === 'study' && picked.length > 0) {
            startAppBlocker(picked, curTimer.endTimestamp || 0);
          }
          FF.Utils?.closeModal?.();
          FF.Utils?.showToast?.(`Saved ${picked.length} blocked app(s)`);
          FF.Navigation?.refreshActiveView?.();
        });
      }
    });
  }

  function updateWidgetStats(payload = {}) {
    return callNative('updateWidgetStats', payload);
  }

  function scheduleReminder(payload = {}) {
    return callNative('scheduleReminder', payload);
  }

  function cancelReminder(id) {
    return callNative('cancelReminder', { id: Number(id) || 101 });
  }

  function showStudyNotification(title, body) {
    return callNative('showStudyNotification', { title, body });
  }

  const clearStudyNotification = () => callNative('clearStudyNotification');

  function setStatusBarTheme(colorHex, isDark) {
    return callNative('setStatusBarTheme', { color: colorHex, isDark: Boolean(isDark) });
  }

  function handleNativeAction(action) {
    if (!action) return;
    if (action.startsWith('go_')) {
      FF.Navigation?.goTo?.(action.slice(3));
      return;
    }
    if (action === 'add_task') {
      FF.Navigation?.goTo?.('timetable');
      setTimeout(() => FF.Timetable?.openTaskModal?.(), 90);
    } else if (action === 'start_focus') {
      FF.Navigation?.goTo?.('study');
      setTimeout(() => FF.Study?.startTimer?.(), 90);
    } else if (action === 'log_workout') {
      FF.Navigation?.goTo?.('fitness');
    } else if (action === 'open_style') {
      FF.Navigation?.goTo?.('styleStudio');
    } else if (action === 'study_pause') {
      FF.Study?.pauseTimer?.();
    } else if (action === 'study_finish') {
      FF.Study?.completeCurrentPhase?.();
    }
  }

  window.addEventListener('nx-native-action', (ev) => {
    handleNativeAction(ev?.detail?.action);
  });

  window.addEventListener('nx-native-task-complete', (ev) => {
    const taskId = ev?.detail?.taskId;
    if (!taskId) return;
    FF.Timetable?.toggleTaskComplete?.(taskId, FF.Utils.todayStr());
    FF.Navigation?.refreshActiveView?.();
    FF.Utils.showToast?.('Task marked done from notification');
  });

  async function openPermissionsOnboarding() {
    const buildRows = async () => {
      const s = await getPermissionStatuses();
      return [
        { id: 'notif', title: 'Notifications & Study Alerts', sub: 'Timetable reminders, break alerts & live timer status', granted: s.notifications, kind: 'notif' },
        { id: 'mic', title: 'Microphone (J.A.R.V.I.S. Voice)', sub: 'Talk hands-free with J.A.R.V.I.S. & Personal Teacher', granted: s.mic, kind: 'mic' },
        { id: 'cam', title: 'Camera (Burst Eye-Tracker)', sub: 'Battery-safe 1.5s burst distraction detection in Zen Mode', granted: s.camera, kind: 'cam' },
        { id: 'steps', title: 'Physical Activity / Steps', sub: 'Galaxy F23 hardware step counter for Readiness Score', granted: s.steps, kind: 'steps' },
        { id: 'overlay', title: 'Display Over Other Apps', sub: 'Edge-Glow Aura & Focus Shield overlay across all apps', granted: s.overlay, kind: 'overlay' },
        { id: 'usage', title: 'Usage Access', sub: 'Screen-time telemetry & app-blocker detection', granted: s.usageStats, kind: 'usage' },
        { id: 'acc', title: 'Accessibility Service', sub: 'Whole-Phone Control & strict Focus Shield', granted: s.accessibility, kind: 'acc' },
        { id: 'battery', title: 'Unrestricted Battery (One UI)', sub: 'Keeps J.A.R.V.I.S. Study Service alive during long blocks', granted: s.battery, kind: 'battery' }
      ];
    };

    const rows = await buildRows();
    const bodyHtml = `
      <div class="stack-md" style="padding:0.25rem 0;">
        <p class="muted-text" style="margin:0;">Allow essential permissions so J.A.R.V.I.S., Focus Shield, and Reminders work seamlessly.</p>
        <button type="button" id="nx-perm-all-btn" class="btn btn-primary btn-block">Allow Notifications, Mic, Camera &amp; Steps</button>
        <div class="stack-sm" style="gap:0.65rem;">
          ${rows.map((r) => `
            <div class="glass-subcard flex-between" style="padding:0.78rem 0.9rem;gap:0.75rem;">
              <div style="min-width:0;flex:1;">
                <strong style="font-size:0.86rem;display:block;">${r.title}</strong>
                <div class="tiny-note">${r.sub}</div>
              </div>
              <button type="button" class="btn ${r.granted ? 'btn-sage' : 'btn-ghost'} btn-sm" data-perm-req="${r.kind}">${r.granted ? 'Granted' : 'Allow'}</button>
            </div>
          `).join('')}
        </div>
        <button type="button" id="nx-perm-done-btn" class="btn btn-primary btn-block" style="margin-top:0.35rem;">Continue to Nexora</button>
      </div>`;

    let capListener = null;
    let focusHandler = null;
    let visHandler = null;

    FF.Utils?.openModal?.({
      title: 'Essential App Permissions',
      bodyHtml,
      onOpen: (body) => {
        const refreshBadges = async () => {
          const latest = await buildRows();
          latest.forEach((r) => {
            const b = body.querySelector(`[data-perm-req="${r.kind}"]`);
            if (!b) return;
            b.textContent = r.granted ? 'Granted' : 'Allow';
            b.classList.toggle('btn-sage', r.granted);
            b.classList.toggle('btn-ghost', !r.granted);
          });
        };

        const reqOne = async (kind) => {
          if (kind === 'notif') {
            await requestNotificationPermission();
            if ('Notification' in window) { try { await Notification.requestPermission(); } catch (_) {} }
          } else if (kind === 'mic') {
            if (isNativeAndroid()) {
              await requestMicPermission();
            } else {
              try {
                const s = await navigator.mediaDevices?.getUserMedia?.({ audio: true });
                s?.getTracks?.().forEach((t) => t.stop());
              } catch (_) { FF.Utils?.showToast?.('Allow Microphone in Browser/App Settings'); }
            }
          } else if (kind === 'cam') {
            if (isNativeAndroid()) {
              await requestCameraPermission();
            } else {
              try {
                const s = await navigator.mediaDevices?.getUserMedia?.({ video: true });
                s?.getTracks?.().forEach((t) => t.stop());
              } catch (_) { FF.Utils?.showToast?.('Allow Camera in Browser/App Settings'); }
            }
          } else if (kind === 'steps') {
            await requestStepPermission();
          } else if (kind === 'overlay') {
            await openOverlaySettings();
          } else if (kind === 'usage') {
            await openUsageStatsSettings();
          } else if (kind === 'acc') {
            await openAccessibilitySettings();
          } else if (kind === 'battery') {
            await callNative('requestIgnoreBatteryOptimizations');
          }
          await refreshBadges();
        };

        body.querySelectorAll('[data-perm-req]').forEach((btn) => {
          btn.addEventListener('click', () => reqOne(btn.getAttribute('data-perm-req')));
        });
        body.querySelector('#nx-perm-all-btn')?.addEventListener('click', async () => {
          await reqOne('notif');
          await reqOne('mic');
          await reqOne('cam');
          await reqOne('steps');
          await refreshBadges();
          FF.Utils?.showToast?.('Core permissions requested');
        });
        body.querySelector('#nx-perm-done-btn')?.addEventListener('click', () => {
          FF.Utils?.closeModal?.();
          FF.Utils?.showToast?.('Nexora Armed & Ready');
        });

        focusHandler = () => refreshBadges();
        visHandler = () => { if (!document.hidden) refreshBadges(); };
        window.addEventListener('focus', focusHandler);
        document.addEventListener('visibilitychange', visHandler);
        try {
          const appPlugin = window.Capacitor?.Plugins?.App;
          if (appPlugin?.addListener) {
            capListener = appPlugin.addListener('appStateChange', (st) => {
              if (st?.isActive) refreshBadges();
            });
          }
        } catch (_) {}
      },
      onClose: () => {
        if (focusHandler) window.removeEventListener('focus', focusHandler);
        if (visHandler) document.removeEventListener('visibilitychange', visHandler);
        try { capListener?.remove?.(); } catch (_) {}
      }
    });
  }

  const executePhoneAction = (payload) => callNative('executePhoneAction', payload);
  const readScreenText = () => callNative('readScreenText');
  const abortMacro = () => callNative('abortMacro');
  const checkBatteryOptimization = () => callNative('checkBatteryOptimization');
  const requestIgnoreBatteryOptimizations = () => callNative('requestIgnoreBatteryOptimizations');

  FF.Native = {
    isNativeAndroid,
    callNative,
    getPermissionStatuses,
    openUsageStatsSettings,
    openOverlaySettings,
    openAccessibilitySettings,
    requestNotificationPermission,
    requestStepPermission,
    requestMicPermission,
    requestCameraPermission,
    openPermissionsOnboarding,
    getInstalledApps,
    getAppUsageToday,
    getDailySteps,
    getShieldStats,
    consumePendingLaunchAction,
    startFocusBlocker,
    stopFocusBlocker,
    startAppBlocker,
    stopAppBlocker,
    openAppBlockerPicker,
    updateWidgetStats,
    scheduleReminder,
    cancelReminder,
    showStudyNotification,
    clearStudyNotification,
    setStatusBarTheme,
    handleNativeAction,
    executePhoneAction,
    readScreenText,
    abortMacro,
    checkBatteryOptimization,
    requestIgnoreBatteryOptimizations
  };
})();
