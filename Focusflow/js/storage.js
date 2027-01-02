/**
 * Focusflow/js/storage.js — Nexora V10.16 Persistence, NexoraDB & Full Backup Engine
 * • IndexedDB stores: wardrobeMedia, stealthMedia, wallpaperMedia, pdfMedia
 * • Pure persistence layer (preserves FF.Icons from icons.js & FF.Utils from utils.js)
 * • Full .nexora ZIP Backup/Restore (State + Wardrobe + Stealth Vault + Wallpaper + PDFs)
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const STATE_KEY = 'nexora_v1_state';
  const OLD_STATE_KEY = 'focusflow_v1_state';
  const BACKUPS_KEY = 'nexora_v1_backups';
  const DB_NAME = 'NexoraDB';
  const DB_VERSION = 3;
  const MEDIA_STORE = 'wardrobeMedia';
  const STEALTH_STORE = 'stealthMedia';
  const WALLPAPER_STORE = 'wallpaperMedia';
  const PDF_STORE = 'pdfMedia';

  const uid = (prefix = 'id') =>
    FF.Utils?.uid ? FF.Utils.uid(prefix) : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const todayStr = (d = new Date()) =>
    FF.Utils?.todayStr ? FF.Utils.todayStr(d) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const addDays = (dateStr, delta) => {
    if (FF.Utils?.addDays) return FF.Utils.addDays(dateStr, delta);
    const [y, m, d] = String(dateStr || todayStr()).split('-').map(Number);
    return todayStr(new Date(y, (m || 1) - 1, (d || 1) + delta));
  };

  const ANIMATION_META = [
    { key: 'viewCrossfade', label: 'Theme View Transitions', desc: 'Theme-exclusive tab switching (F1 snap, Web drop, Katana slice, System arise)' },
    { key: 'navPillGlide', label: 'Nav Active Highlight', desc: 'Gliding glow behind active navigation buttons' },
    { key: 'navIconPop', label: 'Nav Icon Micro-Pop', desc: 'Spring pop when tapping Center Study Orb & nav tabs' },
    { key: 'sheetSpring', label: 'Bottom Sheet Spring', desc: 'Momentum slide-up for Explore, Time & Style sheets' },
    { key: 'modalIris', label: 'Modal Iris Bloom', desc: 'Smooth center zoom for dialogs and pickers' },
    { key: 'cardCascade', label: 'Staggered Card Reveal', desc: 'Cards cascade smoothly on dashboard open' },
    { key: 'tactilePress', label: 'Tactile Press Recoil', desc: 'Crisp scale-down feedback on cards & buttons' },
    { key: 'editFloat', label: 'Edit Mode Float', desc: 'Visual highlight while rearranging Home widgets' },
    { key: 'bentoReflow', label: 'Bento Resize Pop', desc: 'Clean settle when resizing or reordering widgets' },
    { key: 'rimShimmer', label: 'Gyro & Touch Specular Light', desc: 'Real-time metallic light tracking finger/tilt across glass' },
    { key: 'ringSweep', label: 'Gauge Perimeter Sweep', desc: 'Arc Reactor coils, Diamond perimeter & 24-LED RPM motion' },
    { key: 'numberRollup', label: 'Telemetry Updates', desc: 'Live numerical readout updates' },
    { key: 'zenPulse', label: 'Zen Launch Sequences', desc: 'F1 5-Light car race, rocket ignition, shoji doors & ARISE' },
    { key: 'miniTimerDot', label: 'Mini-Timer Live Pulse', desc: 'Heartbeat dot on floating mini-timer' },
    { key: 'barWave', label: 'Themed Bar Motion', desc: 'Ammo-clip tracer glow & LED progress bars' },
    { key: 'checkDraw', label: 'Checkmark Stroke Draw', desc: 'Checkmark draw + theme SFX on task completion' },
    { key: 'swipeFollow', label: 'Gesture Tracking', desc: 'Responsive swipe tracking across headers & rows' },
    { key: 'prGlow', label: 'PR & Rank Gold Shimmer', desc: 'Celebration highlight on new PRs & theme ranks' },
    { key: 'setSweep', label: 'Guided Player Transitions', desc: 'Smooth transition into Rest & Next Exercise' },
    { key: 'toggleSpring', label: 'Theme Toggle Physics', desc: 'Custom slider physics per theme (DRS, Web, Reactor, Coin)' },
    { key: 'wheelSnap', label: 'Time Wheel Snap', desc: 'Center highlight scaling in Glass Time Picker' },
    { key: 'outfitStagger', label: 'Style Studio Reveals', desc: 'Lookbook & Discover recommendation stagger' },
    { key: 'toastSlide', label: 'Theme Alerts & Toasts', desc: 'Themed floating alerts slide cleanly' },
    { key: 'orbDrift', label: '120Hz Canvas Particle FX', desc: 'F1 pit smoke, swaying webs, forge embers & shadow smoke' }
  ];

  const DEFAULT_ANIMATIONS = ANIMATION_META.reduce((acc, m) => {
    acc[m.key] = true;
    return acc;
  }, {});

  /* -------------------- IndexedDB Media Engine -------------------- */
  let dbPromise = null;
  function openMediaDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (!window.indexedDB) {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        [MEDIA_STORE, STEALTH_STORE, WALLPAPER_STORE, PDF_STORE].forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName);
          }
        });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return dbPromise;
  }

  async function idbPut(store, key, val) {
    try {
      const db = await openMediaDB();
      if (!db) {
        localStorage.setItem(`nx_idb_${store}_${key}`, typeof val === 'string' ? val : '');
        return;
      }
      await new Promise((resolve) => {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(val, key);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
    } catch (_) {}
  }

  async function idbGet(store, key) {
    try {
      const db = await openMediaDB();
      if (!db) return localStorage.getItem(`nx_idb_${store}_${key}`) || '';
      return await new Promise((resolve) => {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).get(key);
        req.onsuccess = () => resolve(req.result || '');
        req.onerror = () => resolve('');
      });
    } catch (_) {
      return '';
    }
  }

  async function idbDelete(store, key) {
    try {
      const db = await openMediaDB();
      if (!db) {
        localStorage.removeItem(`nx_idb_${store}_${key}`);
        return;
      }
      await new Promise((resolve) => {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).delete(key);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
    } catch (_) {}
  }

  async function idbKeys(store) {
    try {
      const db = await openMediaDB();
      if (!db) return [];
      return await new Promise((resolve) => {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).getAllKeys();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
    } catch (_) {
      return [];
    }
  }

  FF.Media = {
    saveImage: (k, v) => idbPut(MEDIA_STORE, k, v),
    getImage: (k) => idbGet(MEDIA_STORE, k),
    deleteImage: (k) => idbDelete(MEDIA_STORE, k),
    listImageKeys: () => idbKeys(MEDIA_STORE),
    saveStealthImage: (k, v) => idbPut(STEALTH_STORE, k, v),
    getStealthImage: (k) => idbGet(STEALTH_STORE, k),
    deleteStealthImage: (k) => idbDelete(STEALTH_STORE, k),
    listStealthKeys: () => idbKeys(STEALTH_STORE),
    saveWallpaper: (v) => idbPut(WALLPAPER_STORE, 'custom_bg', v),
    getWallpaper: () => idbGet(WALLPAPER_STORE, 'custom_bg'),
    deleteWallpaper: () => idbDelete(WALLPAPER_STORE, 'custom_bg'),
    savePdf: (k, v) => idbPut(PDF_STORE, k, v),
    getPdf: (k) => idbGet(PDF_STORE, k),
    deletePdf: (k) => idbDelete(PDF_STORE, k),
    listPdfKeys: () => idbKeys(PDF_STORE)
  };

  /* -------------------- Default State Schema -------------------- */
  function createDefaultState() {
    const today = todayStr();
    return {
      appVersion: '10.16.0',
      setupCompleted: false,
      lastSavedAt: new Date().toISOString(),
      profile: {
        name: 'Friend',
        appAlias: 'NEXORA',
        primaryFocus: 'Deep Work & Exams',
        headerPersona: 'greeting',
        headerMantra: '',
        examGoal: {
          name: 'JEE 2028',
          targetDate: addDays(today, 365),
          totalChapters: 90,
          completedChapters: 12
        }
      },
      sleep: { targetHours: 8, bedtime: '23:00', wakeTime: '07:00', logs: {} },
      brainDump: [],
      gamification: {
        xp: 0,
        boss: {
          active: false,
          title: 'Weekend Boss Sprint',
          targetStudyMins: 480,
          startDate: today,
          endsOn: addDays(today, 2)
        }
      },
      homeLayout: {
        mode: 'manual',
        widgets: [
          { id: 'w_briefing', type: 'briefing', title: 'Daily Briefing', size: 'full', visible: true, config: {} },
          { id: 'w_score', type: 'daily_score', title: 'Daily Progress Score', size: 'full', visible: true, config: {} },
          { id: 'w_focus_hub', type: 'focus_hub', title: 'Daily Focus Hub', size: 'full', visible: true, config: {} },
          { id: 'w_sleep', type: 'sleep', title: 'Sleep & Readiness', size: 'small', visible: true, config: {} },
          { id: 'w_exam', type: 'exam_goal', title: 'Exam Goal', size: 'small', visible: true, config: {} },
          { id: 'w_study', type: 'study', title: 'Study Dial', size: 'small', visible: true, config: {} },
          { id: 'w_tt_today', type: 'timetable', title: "Today's Timetable", size: 'full', visible: true, config: {} },
          { id: 'w_fitness', type: 'fitness', title: 'Fitness & Recovery', size: 'small', visible: true, config: {} },
          { id: 'w_habits', type: 'habits', title: 'Habit Rhythm', size: 'small', visible: true, config: {} },
          { id: 'w_screentime', type: 'screentime', title: 'Screen Time & Shield', size: 'full', visible: true, config: {} }
        ]
      },
      navigation: { mobileShortcuts: ['home', 'timetable', 'study', 'fitness'] },
      timetable: { tasks: [], selectedDate: today, viewMode: 'list' },
      study: {
        dailyTargetMinutes: 360,
        studyDurationMinutes: 50,
        breakDurationMinutes: 10,
        autoStartNext: false,
        savedPdfs: [],
        timer: {
          status: 'idle',
          phase: 'study',
          remainingSeconds: 3000,
          endTimestamp: null,
          linkedTaskId: null,
          justCompletedPhase: null
        },
        sessions: [],
        distraction: {
          appBlockingEnabled: false,
          websiteBlockingEnabled: false,
          strictExit: false,
          blockedApps: [],
          blockedWebsites: ['instagram.com', 'reddit.com'],
          warningMessage: 'Stay aligned with your focus session.',
          emergencyExits: []
        }
      },
      fitness: {
        restDaysPerWeek: [0],
        freezeTokens: 1,
        streak: 0,
        bodyWeights: [],
        logs: {},
        prRecords: {},
        plans: [
          {
            id: 'plan_push',
            name: 'Push Hypertrophy',
            focus: 'Chest • Shoulders • Triceps',
            duration: '50m',
            exercises: [
              { id: 'ex_1', name: 'Barbell Bench Press - Medium Grip', muscle: 'Chest', mode: 'reps', sets: 4, reps: 8, weight: 50, durationSec: 45, restSec: 90 },
              { id: 'ex_2', name: 'Incline Dumbbell Press', muscle: 'Chest', mode: 'reps', sets: 3, reps: 10, weight: 18, durationSec: 45, restSec: 75 },
              { id: 'ex_3', name: 'Side Lateral Raise', muscle: 'Shoulders', mode: 'reps', sets: 4, reps: 15, weight: 8, durationSec: 45, restSec: 60 },
              { id: 'ex_4', name: 'Triceps Pushdown - Rope Attachment', muscle: 'Triceps', mode: 'reps', sets: 3, reps: 12, weight: 20, durationSec: 45, restSec: 60 }
            ]
          },
          {
            id: 'plan_pull',
            name: 'Pull & Back Density',
            focus: 'Back • Biceps • Forearms',
            duration: '50m',
            exercises: [
              { id: 'ex_5', name: 'One-Arm Dumbbell Row', muscle: 'Back', mode: 'reps', sets: 3, reps: 10, weight: 24, durationSec: 45, restSec: 75 },
              { id: 'ex_6', name: 'Bent Over Two-Dumbbell Row', muscle: 'Back', mode: 'reps', sets: 3, reps: 10, weight: 18, durationSec: 45, restSec: 75 },
              { id: 'ex_7', name: 'Hammer Curls', muscle: 'Biceps', mode: 'reps', sets: 3, reps: 12, weight: 12, durationSec: 45, restSec: 60 },
              { id: 'ex_8', name: 'Seated Palm-Up Barbell Wrist Curl', muscle: 'Forearms', mode: 'reps', sets: 3, reps: 15, weight: 10, durationSec: 45, restSec: 45 }
            ]
          },
          {
            id: 'plan_legs',
            name: 'Legs & Core Ignition',
            focus: 'Legs • Abs & Core',
            duration: '55m',
            exercises: [
              { id: 'ex_9', name: 'Barbell Squat', muscle: 'Legs', mode: 'reps', sets: 4, reps: 8, weight: 60, durationSec: 45, restSec: 120 },
              { id: 'ex_10', name: 'Romanian Deadlift', muscle: 'Legs', mode: 'reps', sets: 3, reps: 10, weight: 50, durationSec: 45, restSec: 90 },
              { id: 'ex_11', name: 'Flat Bench Lying Leg Raise', muscle: 'Abs', mode: 'reps', sets: 3, reps: 15, weight: 0, durationSec: 45, restSec: 60 },
              { id: 'ex_12', name: 'Plank', muscle: 'Abs', mode: 'timer', sets: 1, reps: 1, weight: 0, durationSec: 60, restSec: 45 }
            ]
          }
        ]
      },
      habits: {
        freezeTokens: 1,
        items: [
          { id: 'hab_1', name: 'Hydrate 500ml on waking', anchor: 'After waking up', group: 'Morning', priority: 'high', reminderTime: '07:30', completedDates: {}, missReasons: {} },
          { id: 'hab_2', name: 'Prepare desk before study', anchor: 'Before opening books', group: 'Focus & Study', priority: 'medium', reminderTime: '08:30', completedDates: {}, missReasons: {} },
          { id: 'hab_3', name: '15-min outdoor walk', anchor: 'After evening study', group: 'Health', priority: 'medium', reminderTime: '17:30', completedDates: {}, missReasons: {} }
        ]
      },
      styleStudio: {
        items: [],
        outfits: [],
        fitChecks: [],
        weeklyPlan: {},
        geminiApiKey: '',
        profile: { undertone: 'Warm', depth: 'Wheatish', build: 'Athletic', fit: 'Relaxed', vibe: 'Smart Casual' },
        weatherCity: 'New Delhi',
        weatherCoords: { lat: 28.6139, lon: 77.2090 },
        cachedWeather: null
      },
      analytics: {
        screenTime: { sessionMinutesByDate: {} },
        blockedToday: 0,
        appBudgets: { 'com.instagram.android': 25, 'com.google.android.youtube': 45 },
        stepsByDate: {},
        stepGoal: 8000
      },
      setupCompleted: false,
      settings: {
        palettePreset: 'obsidian-champagne',
        conceptTheme: 'none',
        layoutPreset: 'nebula-bento',
        homeComposition: 'bento-deck',
        themeWidgets: true,
        widgetGlassAlpha: 12,
        videoOpacity: 0.90,
        themeVoice: 'immersive',
        launcherIcon: 'default',
        glassStyle: 'crystal',
        glassFinish: 'shiny',
        cornerStyle: 'editorial',
        fontPreset: 'editorial',
        uiDensity: 'balanced',
        motionSpeed: 'cinema',
        ambientStyle: 'orbs',
        signatureAnimation: 'all',
        soundProfile: 'chimes',
        notifLeadMinutes: 10,
        hasCustomWallpaper: false,
        animations: { ...DEFAULT_ANIMATIONS },
        hapticsEnabled: true,
        hapticTier: 'medium',
        notificationsMaster: true,
        appLockEnabled: false,
        appLockHash: '',
        userManuallyEnabledLock: false,
        features: {
          cinemaLaunch: true,
          virtualCockpit: true,
          physicsEngine: true,
          confettiFx: true,
          smoothScroll: true,
          batterySaver: true,
          oklchEngine: true,
          spatialAudio: true,
          focusSoundscapes: true,
          aiAssistant: true,
          voiceAssistant: true,
          voicePersona: 'auto',
          hapticTier: 'medium',
          semanticSearch: true,
          eyeTracker: false,
          autoGarmentTag: true,
          ebbinghausDecay: true,
          collisionGuard: true,
          overloadMath: true,
          habitFreeze: true,
          videoAutoPlay: true
        }
      },
      stealth: {
        pinHash: '',
        bootHidden: true,
        autoRelock: true,
        vaultNotes: [],
        vaultPhotos: []
      },
      syncMetadata: { queuedMutations: 0, lastSyncAt: null },
      diagnostics: { errors: [] }
    };
  }

  function deepMerge(target, source) {
    if (!source || typeof source !== 'object') return target;
    const out = Array.isArray(target) ? [...target] : { ...target };
    Object.keys(source).forEach((key) => {
      if (
        source[key] &&
        typeof source[key] === 'object' &&
        !Array.isArray(source[key]) &&
        target[key] &&
        typeof target[key] === 'object' &&
        !Array.isArray(target[key])
      ) {
        out[key] = deepMerge(target[key], source[key]);
      } else {
        out[key] = source[key];
      }
    });
    return out;
  }

  function syncAppearanceBootKeys(state) {
    try {
      const s = state?.settings || {};
      localStorage.setItem('nexora_theme', s.palettePreset || 'obsidian-champagne');
      localStorage.setItem('nexora_concept', s.conceptTheme || 'none');
      localStorage.setItem('nexora_layout', s.layoutPreset || 'nebula-bento');
      localStorage.setItem('nexora_home_comp', s.homeComposition || 'bento-deck');
      localStorage.setItem('nexora_glass', s.glassStyle || 'crystal');
      localStorage.setItem('nexora_corners', s.cornerStyle || 'editorial');
      localStorage.setItem('nexora_font', s.fontPreset || 'editorial');
      localStorage.setItem('nexora_density', s.uiDensity || 'balanced');
      localStorage.setItem('nexora_motion', s.motionSpeed || 'cinema');
      localStorage.setItem('nexora_ambient', s.ambientStyle || 'orbs');
      localStorage.setItem('nexora_voice', s.themeVoice || 'immersive');
      localStorage.setItem('nexora_video_bright', String(s.videoOpacity ?? 0.90));
    } catch (_) {}
  }

  let cachedState = null;
  let lastBackupDay = '';

  function loadState() {
    if (cachedState) return cachedState;
    const def = createDefaultState();
    try {
      const raw = localStorage.getItem(STATE_KEY) || localStorage.getItem(OLD_STATE_KEY);
      if (!raw) {
        cachedState = def;
        saveState(cachedState);
        return cachedState;
      }
      cachedState = deepMerge(def, JSON.parse(raw));
      if (cachedState.settings.userManuallyEnabledLock !== true) {
        cachedState.settings.appLockEnabled = false;
        cachedState.settings.appLockHash = '';
      }
      cachedState.settings.animations = {
        ...DEFAULT_ANIMATIONS,
        ...(cachedState.settings.animations || {})
      };
      if (!Array.isArray(cachedState.study.distraction.emergencyExits)) {
        cachedState.study.distraction.emergencyExits = [];
      }
      return cachedState;
    } catch (err) {
      cachedState = def;
      logError('State parse recovery', err);
      return cachedState;
    }
  }

  function saveState(state) {
    cachedState = state;
    state.lastSavedAt = new Date().toISOString();
    syncAppearanceBootKeys(state);
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
      const today = todayStr();
      if (lastBackupDay !== today) {
        lastBackupDay = today;
        const list = JSON.parse(localStorage.getItem(BACKUPS_KEY) || '[]');
        if (list[0]?.date !== today) {
          list.unshift({ id: uid('bak'), date: today, data: state });
          localStorage.setItem(BACKUPS_KEY, JSON.stringify(list.slice(0, 3)));
        }
      }
      return true;
    } catch (err) {
      console.warn('[Nexora Storage] Save warning:', err);
      return false;
    }
  }

  function updateState(mutator, skipSyncMark = false) {
    const st = loadState();
    mutator(st);
    saveState(st);
    if (!skipSyncMark && FF.Sync?.markLocalChange) {
      FF.Sync.markLocalChange();
    }
    return st;
  }

  function addXP(amount) {
    updateState((s) => {
      s.gamification = s.gamification || { xp: 0 };
      s.gamification.xp = Math.max(0, Number(s.gamification.xp || 0) + Number(amount || 0));
    }, true);
  }

  function logError(context, err) {
    try {
      const msg = String(err?.message || err || 'Unknown error');
      const st = loadState();
      st.diagnostics = st.diagnostics || { errors: [] };
      st.diagnostics.errors.unshift({
        time: new Date().toISOString(),
        context: String(context || 'app'),
        message: msg
      });
      st.diagnostics.errors = st.diagnostics.errors.slice(0, 30);
      localStorage.setItem(STATE_KEY, JSON.stringify(st));
    } catch (_) {}
  }

  function getBackups() {
    try {
      return JSON.parse(localStorage.getItem(BACKUPS_KEY) || '[]');
    } catch (_) {
      return [];
    }
  }

  function restoreBackup(backupId) {
    const list = getBackups();
    const hit = list.find((b) => b.id === backupId);
    if (!hit?.data) return false;
    const merged = deepMerge(createDefaultState(), hit.data);
    saveState(merged);
    return true;
  }

  function resetAllData() {
    cachedState = createDefaultState();
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(OLD_STATE_KEY);
    saveState(cachedState);
    return cachedState;
  }

  /* -------------------- Full .nexora ZIP Backup & Restore -------------------- */
  async function loadJSZip() {
    if (window.JSZip) return window.JSZip;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = './assets/vendor/jszip.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('JSZip bundle missing in ./assets/vendor/jszip.min.js'));
      document.head.appendChild(s);
    });
    return window.JSZip;
  }

  async function exportFullZip() {
    const JSZip = await loadJSZip();
    const zip = new JSZip();
    zip.file('state.json', JSON.stringify(loadState(), null, 2));

    const wKeys = await FF.Media.listImageKeys();
    for (const k of wKeys) {
      if (!String(k).startsWith('nexora_exdb')) {
        const v = await FF.Media.getImage(k);
        if (v) zip.file(`wardrobe/${k}.txt`, v);
      }
    }

    const sKeys = await FF.Media.listStealthKeys();
    for (const k of sKeys) {
      const v = await FF.Media.getStealthImage(k);
      if (v) zip.file(`stealth/${k}.txt`, v);
    }

    const wp = await FF.Media.getWallpaper();
    if (wp) zip.file('wallpaper.txt', wp);

    const pKeys = await FF.Media.listPdfKeys();
    for (const k of pKeys) {
      const v = await FF.Media.getPdf(k);
      if (v) zip.file(`pdfs/${k}.txt`, v);
    }

    return await zip.generateAsync({ type: 'blob' });
  }

  async function importFullZip(file) {
    const JSZip = await loadJSZip();
    const zip = await JSZip.loadAsync(file);
    const stateFile = zip.file('state.json');
    if (stateFile) {
      const txt = await stateFile.async('string');
      saveState(deepMerge(createDefaultState(), JSON.parse(txt)));
    }
    for (const [p, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      if (p.startsWith('wardrobe/') && p.endsWith('.txt')) {
        await FF.Media.saveImage(p.slice('wardrobe/'.length, -4), await entry.async('string'));
      } else if (p.startsWith('stealth/') && p.endsWith('.txt')) {
        await FF.Media.saveStealthImage(p.slice('stealth/'.length, -4), await entry.async('string'));
      } else if (p.startsWith('pdfs/') && p.endsWith('.txt')) {
        await FF.Media.savePdf(p.slice('pdfs/'.length, -4), await entry.async('string'));
      } else if (p === 'wallpaper.txt') {
        await FF.Media.saveWallpaper(await entry.async('string'));
      }
    }
    return true;
  }

  FF.Storage = {
    getState: loadState,
    saveState,
    updateState,
    addXP,
    logError,
    getBackups,
    restoreBackup,
    resetAllData,
    syncAppearanceBootKeys,
    ANIMATION_META,
    DEFAULT_ANIMATIONS
  };

  FF.Backup = { exportFullZip, importFullZip };
})();
