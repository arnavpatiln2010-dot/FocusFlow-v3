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
      return {
        native: false,
        usageStats: false,
        overlay: false,
        accessibility: false,
        notifications: false
      };
    }
    const res = await callNative('checkPermissions');
    return {
      native: true,
      usageStats: Boolean(res?.usage),
      overlay: Boolean(res?.overlay),
      accessibility: Boolean(res?.accessibility),
      notifications: Boolean(res?.notifications)
    };
  }

  const openUsageStatsSettings = () => callNative('openUsageSettings');
  const openOverlaySettings = () => callNative('openOverlaySettings');
  const openAccessibilitySettings = () => callNative('openAccessibilitySettings');
  const requestNotificationPermission = () => callNative('requestNotificationPermission');
  const requestStepPermission = () => callNative('requestStepPermission');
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

  FF.Native = {
    isNativeAndroid,
    callNative,
    getPermissionStatuses,
    openUsageStatsSettings,
    openOverlaySettings,
    openAccessibilitySettings,
    requestNotificationPermission,
    requestStepPermission,
    getInstalledApps,
    getAppUsageToday,
    getDailySteps,
    getShieldStats,
    consumePendingLaunchAction,
    startFocusBlocker,
    stopFocusBlocker,
    updateWidgetStats,
    scheduleReminder,
    cancelReminder,
    showStudyNotification,
    clearStudyNotification,
    setStatusBarTheme,
    handleNativeAction
  };
})();
