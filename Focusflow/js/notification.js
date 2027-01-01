/**
 * Focusflow/js/notification.js — Nexora Reminders & Live Study Notifications (V10.4)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  let watchTimer = null;
  const firedKeys = new Set();

  function isSupported() {
    return ('Notification' in window) || Boolean(FF.Native?.isNativeAndroid?.());
  }

  async function requestBrowserPermission() {
    if (FF.Native?.isNativeAndroid?.()) {
      const res = await FF.Native.requestNotificationPermission();
      return res?.granted ? 'granted' : 'denied';
    }
    if (!('Notification' in window)) return 'unsupported';
    try {
      return await Notification.requestPermission();
    } catch (_) {
      return 'denied';
    }
  }

  function sendBrowserNotification(title, body, tag = 'nexora_alert', taskId = '') {
    const st = FF.Storage?.getState?.();
    if (st?.settings?.notificationsMaster === false) return;

    if (FF.Native?.isNativeAndroid?.()) {
      FF.Native.scheduleReminder({
        id: Math.floor(Math.random() * 80000) + 1000,
        title: title || 'Nexora',
        body: body || '',
        triggerAtMs: Date.now() + 600,
        taskId: taskId || '',
        category: 'reminder'
      });
      return;
    }

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title || 'Nexora', {
          body: body || '',
          tag,
          icon: './assets/icons/icon-192.png'
        });
      } catch (_) {}
    } else {
      FF.Utils?.showToast?.(`${title}: ${body}`);
    }
  }

  function syncAllReminders() {
    const st = FF.Storage?.getState?.();
    if (!st || st.settings?.notificationsMaster === false) return;
    if (!FF.Native?.isNativeAndroid?.()) return;

    const today = FF.Utils.todayStr();
    const leadMins = Number(st.settings?.notifLeadMinutes || 10);
    const tasks = (st.timetable?.tasks || []).filter((t) => (t.date || today) === today && !t.completedDates?.[today]);

    tasks.slice(0, 12).forEach((task, idx) => {
      if (!task.startTime || !/^\d{2}:\d{2}$/.test(task.startTime)) return;
      const [h, m] = task.startTime.split(':').map(Number);
      const fireDate = new Date();
      fireDate.setHours(h, m - leadMins, 0, 0);
      const triggerAtMs = fireDate.getTime();
      if (triggerAtMs > Date.now() + 15000) {
        FF.Native.scheduleReminder({
          id: 3000 + idx,
          title: `Upcoming: ${task.title}`,
          body: `Starts at ${FF.Utils.formatTime12h(task.startTime)} (${leadMins}m lead)`,
          triggerAtMs,
          taskId: task.id,
          category: 'task'
        });
      }
    });
  }

  function checkDueWebReminders() {
    const st = FF.Storage?.getState?.();
    if (!st || st.settings?.notificationsMaster === false) return;
    const today = FF.Utils.todayStr();
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const lead = Number(st.settings?.notifLeadMinutes || 10);

    (st.timetable?.tasks || []).forEach((t) => {
      if ((t.date || today) !== today || t.completedDates?.[today]) return;
      if (!t.startTime || !/^\d{2}:\d{2}$/.test(t.startTime)) return;
      const startMins = FF.Utils.parseTimeToMins(t.startTime);
      const key = `${today}_${t.id}`;
      if (!firedKeys.has(key) && nowMins === startMins - lead) {
        firedKeys.add(key);
        sendBrowserNotification(`Upcoming Task`, `${t.title} at ${FF.Utils.formatTime12h(t.startTime)}`, key, t.id);
      }
    });
  }

  function start() {
    syncAllReminders();
    if (watchTimer) clearInterval(watchTimer);
    watchTimer = setInterval(checkDueWebReminders, 30000);
  }

  FF.Notifications = {
    isSupported,
    requestBrowserPermission,
    sendBrowserNotification,
    syncAllReminders,
    start
  };
})();
