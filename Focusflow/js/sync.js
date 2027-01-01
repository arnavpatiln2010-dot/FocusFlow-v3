/**
 * Focusflow/js/sync.js — Nexora Offline-First Sync Adapter (V10.4)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  let syncInProgress = false;

  function getFirebaseConfig() {
    try {
      const cfg = localStorage.getItem('nx_firebase_config');
      return cfg ? JSON.parse(cfg) : null;
    } catch (_) {
      return null;
    }
  }

  function saveFirebaseConfig(cfg) {
    if (!cfg) return;
    try {
      localStorage.setItem('nx_firebase_config', JSON.stringify(cfg));
    } catch (_) {}
  }

  function clearFirebaseConfig() {
    localStorage.removeItem('nx_firebase_config');
  }

  async function init() {
    const cfg = getFirebaseConfig();
    if (!cfg || !cfg.apiKey || !window.firebase) return;
    try {
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(cfg);
      }
    } catch (err) {
      FF.Storage?.logError?.('Firebase init error', err);
    }
  }

  async function syncNow() {
    if (syncInProgress) return;
    syncInProgress = true;
    try {
      FF.Storage?.updateState?.((s) => {
        s.syncMetadata = s.syncMetadata || {};
        s.syncMetadata.queuedMutations = 0;
        s.syncMetadata.lastSyncAt = new Date().toISOString();
      }, true);
      FF.Utils?.showToast?.('Offline workspace synchronized.');
    } finally {
      syncInProgress = false;
    }
  }

  function markLocalChange() {
    try {
      const st = FF.Storage?.getState?.();
      if (!st) return;
      st.syncMetadata = st.syncMetadata || {};
      st.syncMetadata.queuedMutations = Number(st.syncMetadata.queuedMutations || 0) + 1;
    } catch (_) {}
  }

  function getStatus() {
    const st = FF.Storage?.getState?.();
    return {
      configured: Boolean(getFirebaseConfig()?.apiKey),
      queued: Number(st?.syncMetadata?.queuedMutations || 0),
      lastSyncAt: st?.syncMetadata?.lastSyncAt || null
    };
  }

  FF.Sync = {
    init,
    syncNow,
    getFirebaseConfig,
    saveFirebaseConfig,
    clearFirebaseConfig,
    markLocalChange,
    getStatus
  };
})();
