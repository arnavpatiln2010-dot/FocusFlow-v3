/**
 * Focusflow/js/voiceassistant.js — J.A.R.V.I.S. Zero-Window Edge-Glow AI Companion
 * • Tapping #header-ai-btn (#nx-ai-orb) toggles J.A.R.V.I.S. ON/OFF with a custom screen-edge glow aura (NO chat drawer/keyboard)
 * • Double-tapping #header-ai-btn immediately triggers Safety Kill Switch (aborts macros, stops TTS & mic)
 * • Offloads phonetic Hinglish/Manglish normalization, TEACHER_KB & emotion analysis to js/ai-worker.js
 * • Dual-Mood Engine + 5-turn RAM context + batched NexoraDB episodic memory (30s + visibilitychange/pagehide)
 * • Self-Echo Guard (mutes mic during TTS + 250ms tail cooldown) & Whole-Phone Control with Safety Gate
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  let recognition = null;
  let worker = null;
  let workerReqId = 0;
  const workerPending = new Map();

  let jarvisActive = false;
  let isListening = false;
  let isSpeaking = false;
  let echoCooldownUntil = 0;
  let handsFree = true;
  let companionTimer = null;
  let studyCompanionActive = false;
  let studyStartedAt = 0;
  let lastOrbTapTs = 0;
  let pendingConfirmAction = null;

  // 5-turn short-term RAM context & batched episodic memory
  const turnHistory = [];
  let memoryBuffer = [];
  let memoryDirty = false;
  let memoryFlushTimer = null;

  // Edge-Glow Aura State
  let edgeCanvas = null;
  let edgeCtx = null;
  let edgeRaf = 0;
  let lastEdgeDraw = 0;
  let edgeMood = 'teal'; // teal | amber | violet | coral
  let micLevel = 0;
  let ttsLevel = 0;
  let micAudioCtx = null;
  let micAnalyser = null;
  let micStream = null;
  let micDataArr = null;

  const MOOD_COLORS = {
    teal:   { r: 45,  g: 212, b: 191, label: 'Focus Flow' },
    amber:  { r: 245, g: 158, b: 11,  label: 'Hyped' },
    violet: { r: 167, g: 139, b: 250, label: 'Late-Night Empathy' },
    coral:  { r: 251, g: 113, b: 133, label: 'Distraction Nudge' }
  };

  /* -------------------- Web Worker Bridge -------------------- */
  function getWorker() {
    if (worker) return worker;
    try {
      worker = new Worker('./js/ai-worker.js');
      worker.onmessage = (e) => {
        const msg = e.data || {};
        const cb = workerPending.get(msg.id);
        if (cb) {
          workerPending.delete(msg.id);
          cb(msg);
        }
      };
      worker.onerror = () => { worker = null; };
    } catch (_) {
      worker = null;
    }
    return worker;
  }

  function analyzeInWorker(text) {
    return new Promise((resolve) => {
      const w = getWorker();
      if (!w) {
        resolve(null);
        return;
      }
      const id = ++workerReqId;
      const timer = setTimeout(() => {
        workerPending.delete(id);
        resolve(null);
      }, 300);
      workerPending.set(id, (res) => {
        clearTimeout(timer);
        resolve(res);
      });
      w.postMessage({ type: 'analyze', id, text });
    });
  }

  /* -------------------- Batched NexoraDB Episodic Memory -------------------- */
  function recordMemory(userText, jarvisReply, emotion, buddyMood) {
    turnHistory.push({ role: 'user', text: userText, emotion, ts: Date.now() });
    turnHistory.push({ role: 'jarvis', text: jarvisReply, mood: buddyMood, ts: Date.now() });
    while (turnHistory.length > 10) turnHistory.shift();

    memoryBuffer.push({
      ts: Date.now(),
      date: FF.Utils?.todayStr?.() || new Date().toISOString().slice(0, 10),
      emotion,
      buddyMood,
      summary: userText.slice(0, 140)
    });
    if (memoryBuffer.length > 40) memoryBuffer = memoryBuffer.slice(-40);
    memoryDirty = true;
  }

  function flushMemory() {
    if (!memoryDirty || !memoryBuffer.length) return;
    memoryDirty = false;
    const batch = memoryBuffer.slice();
    FF.Storage?.updateState?.((s) => {
      s.jarvisMemory = Array.isArray(s.jarvisMemory) ? s.jarvisMemory : [];
      s.jarvisMemory = s.jarvisMemory.concat(batch).slice(-80);
    }, true);
    memoryBuffer = [];
  }

  function startMemoryBatcher() {
    if (memoryFlushTimer) return;
    memoryFlushTimer = setInterval(flushMemory, 30000);
    window.addEventListener('visibilitychange', () => {
      if (document.hidden) flushMemory();
    });
    window.addEventListener('pagehide', flushMemory);
  }

  /* -------------------- Custom Screen-Edge Glow Aura (DPR <= 1.5, 12-15fps idle) -------------------- */
  function ensureEdgeCanvas() {
    if (edgeCanvas && document.body.contains(edgeCanvas)) return edgeCanvas;
    edgeCanvas = document.createElement('canvas');
    edgeCanvas.id = 'nx-edge-glow';
    edgeCanvas.className = 'nx-edge-glow hidden';
    edgeCanvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(edgeCanvas);
    edgeCtx = edgeCanvas.getContext('2d', { alpha: true });
    return edgeCanvas;
  }

  function resizeEdgeCanvas() {
    if (!edgeCanvas) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    edgeCanvas.width = Math.floor(w * dpr);
    edgeCanvas.height = Math.floor(h * dpr);
    if (edgeCtx) edgeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function sampleMicAmplitude() {
    if (!micAnalyser || !micDataArr || !isListening || isSpeaking) {
      micLevel *= 0.82;
      return;
    }
    try {
      micAnalyser.getByteFrequencyData(micDataArr);
      let sum = 0;
      const n = Math.min(24, micDataArr.length);
      for (let i = 0; i < n; i++) sum += micDataArr[i];
      const norm = Math.min(1, sum / (n * 110));
      micLevel = micLevel * 0.55 + norm * 0.45;
    } catch (_) {
      micLevel *= 0.85;
    }
  }

  function drawEdgeAura(now) {
    if (!jarvisActive && !studyCompanionActive) {
      edgeRaf = 0;
      return;
    }
    edgeRaf = requestAnimationFrame(drawEdgeAura);

    const activeAudio = isListening || isSpeaking || micLevel > 0.04 || ttsLevel > 0.04;
    const interval = activeAudio ? (1000 / 60) : (1000 / 14);
    if (now - lastEdgeDraw < interval) return;
    lastEdgeDraw = now;

    if (!edgeCanvas || !edgeCtx) return;
    sampleMicAmplitude();
    if (isSpeaking) {
      ttsLevel = 0.48 + Math.sin(now * 0.012) * 0.25 + Math.cos(now * 0.021) * 0.15;
    } else {
      ttsLevel *= 0.84;
    }

    const W = window.innerWidth;
    const H = window.innerHeight;
    if (edgeCanvas.width !== Math.floor(W * Math.min(1.5, window.devicePixelRatio || 1))) {
      resizeEdgeCanvas();
    }
    const ctx = edgeCtx;
    ctx.clearRect(0, 0, W, H);

    const col = MOOD_COLORS[edgeMood] || MOOD_COLORS.teal;
    const isLight = document.body.classList.contains('theme-light');
    const finish = document.documentElement.getAttribute('data-glass-finish') || 'shiny';
    const baseAlpha = (isLight ? 0.34 : 0.46) * (finish === 'matte' ? 0.82 : 1.0);
    const breath = 0.5 + 0.5 * Math.sin(now * 0.0022);

    // 1. Bottom edge: ripples dynamically with user's mic voice amplitude
    const botAmp = Math.max(0.08, micLevel * 1.15 + breath * 0.12);
    const botH = 28 + botAmp * 58;
    const botGrad = ctx.createLinearGradient(0, H, 0, H - botH);
    botGrad.addColorStop(0, `rgba(${col.r},${col.g},${col.b},${(baseAlpha * (0.55 + botAmp * 0.45)).toFixed(3)})`);
    botGrad.addColorStop(1, `rgba(${col.r},${col.g},${col.b},0)`);
    ctx.fillStyle = botGrad;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 24) {
      const wave = Math.sin(x * 0.022 + now * 0.009) * (4 + micLevel * 26);
      ctx.lineTo(x, H - botH * 0.55 + wave);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // 2. Top & Side edges: smooth liquid light pulse with J.A.R.V.I.S. voice output
    const topAmp = Math.max(0.06, ttsLevel * 0.95 + breath * 0.10);
    const topH = 18 + topAmp * 42;
    const topGrad = ctx.createLinearGradient(0, 0, 0, topH);
    topGrad.addColorStop(0, `rgba(${col.r},${col.g},${col.b},${(baseAlpha * (0.42 + topAmp * 0.5)).toFixed(3)})`);
    topGrad.addColorStop(1, `rgba(${col.r},${col.g},${col.b},0)`);
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, topH);

    const sideW = 10 + topAmp * 22;
    const leftGrad = ctx.createLinearGradient(0, 0, sideW, 0);
    leftGrad.addColorStop(0, `rgba(${col.r},${col.g},${col.b},${(baseAlpha * 0.45).toFixed(3)})`);
    leftGrad.addColorStop(1, `rgba(${col.r},${col.g},${col.b},0)`);
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, sideW, H);

    const rightGrad = ctx.createLinearGradient(W, 0, W - sideW, 0);
    rightGrad.addColorStop(0, `rgba(${col.r},${col.g},${col.b},${(baseAlpha * 0.45).toFixed(3)})`);
    rightGrad.addColorStop(1, `rgba(${col.r},${col.g},${col.b},0)`);
    ctx.fillStyle = rightGrad;
    ctx.fillRect(W - sideW, 0, sideW, H);
  }

  function syncEdgeGlowOverlay() {
    const enabled = isEnabled();
    const show = enabled && (jarvisActive || isListening || isSpeaking);
    const canvas = ensureEdgeCanvas();
    canvas.classList.toggle('hidden', !show);
    if (show && !edgeRaf) {
      resizeEdgeCanvas();
      edgeRaf = requestAnimationFrame(drawEdgeAura);
    } else if (!show && edgeRaf) {
      cancelAnimationFrame(edgeRaf);
      edgeRaf = 0;
    }
    if (FF.Native?.isNativeAndroid?.()) {
      FF.Native.callNative?.('setEdgeGlowState', {
        active: show,
        mood: edgeMood,
        speaking: isSpeaking,
        listening: isListening
      });
    }
  }

  /* -------------------- Helper: Timetable & Mood -------------------- */
  function parseMin(hhmm) {
    const [h, m] = String(hhmm || '09:00').split(':').map(Number);
    return (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
  }

  function fmtMin(mins) {
    const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(mins)));
    return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
  }

  function findNextFreeSlot(dateStr, durationMins = 60, preferredStartMins = null) {
    const st = FF.Storage?.getState?.();
    const existing = (st?.timetable?.tasks || [])
      .filter((t) => (t.date || dateStr) === dateStr)
      .map((t) => ({ s: parseMin(t.startTime), e: parseMin(t.endTime) }))
      .sort((a, b) => a.s - b.s);

    const now = new Date();
    const isToday = dateStr === FF.Utils?.todayStr?.();
    const floorMin = isToday ? Math.ceil((now.getHours() * 60 + now.getMinutes() + 15) / 15) * 15 : 8 * 60;
    let cursor = Math.max(floorMin, preferredStartMins ?? floorMin);

    for (const slot of existing) {
      if (cursor + durationMins <= slot.s) break;
      if (cursor < slot.e + 10) cursor = slot.e + 10;
    }
    if (cursor + durationMins > 23 * 60 + 30) cursor = 22 * 60;
    return { start: fmtMin(cursor), end: fmtMin(cursor + durationMins) };
  }

  /* -------------------- Core J.A.R.V.I.S. Intent & Tool Engine -------------------- */
  async function parseIntents(rawText) {
    const text = String(rawText || '').trim();
    const wRes = await analyzeInWorker(text);
    const lower = wRes?.normalized || text.toLowerCase();
    const lang = wRes?.lang || 'english';
    const emotion = wRes?.emotion || 'focused';
    const doubtAns = wRes?.doubtAnswer || null;
    const actions = [];

    const today = FF.Utils?.todayStr?.() || new Date().toISOString().slice(0, 10);
    const targetDate = /\b(tomorrow|kal|udya)\b/.test(lower) ? (FF.Utils?.addDays?.(today, 1) || today) : today;

    // Update Edge Mood Color
    const hr = new Date().getHours();
    if (emotion === 'distracted') edgeMood = 'coral';
    else if (emotion === 'hyped') edgeMood = 'amber';
    else if (emotion === 'tired' || emotion === 'stressed' || hr >= 22 || hr < 5) edgeMood = 'violet';
    else edgeMood = 'teal';

    // Safety Gate Confirmation Check
    if (pendingConfirmAction) {
      if (/\b(yes|haan|ha|confirm|do it|kar de|send|bhej|ho)\b/.test(lower)) {
        const act = pendingConfirmAction;
        pendingConfirmAction = null;
        await FF.Native?.executePhoneAction?.(act);
        const msg = 'Confirmed, sir. Executing now.';
        recordMemory(text, msg, emotion, 'Chill Partner');
        return { reply: msg, actions: [act.label || 'Executed'], lang, emotion, buddyMood: 'Chill Partner', persona: 'J.A.R.V.I.S.' };
      }
      if (/\b(no|cancel|mat|ruko|nako|stop|abort)\b/.test(lower)) {
        pendingConfirmAction = null;
        const msg = 'Cancelled, sir. Standing by.';
        recordMemory(text, msg, emotion, 'Chill Partner');
        return { reply: msg, actions: ['Cancelled'], lang, emotion, buddyMood: 'Chill Partner', persona: 'J.A.R.V.I.S.' };
      }
    }

    // 1. Whole-Phone Control (Hybrid: Intents First, Accessibility Second)
    const openAppMatch = lower.match(/\b(?:open|launch|khol|chalu)\s+(whatsapp|youtube|chrome|spotify|settings|notes|instagram|camera|clock)\b/i);
    if (openAppMatch) {
      const appName = openAppMatch[1].toLowerCase();
      FF.Native?.executePhoneAction?.({ type: 'open_app', target: appName });
      actions.push(`Opening ${appName}`);
    }

    const searchWebMatch = text.match(/\b(?:search|google|look up|dhund)\s+(?:for\s+)?(.+)/i);
    if (searchWebMatch && !/\b(task|habit|chapter)\b/i.test(lower)) {
      const q = searchWebMatch[1].trim();
      FF.Native?.executePhoneAction?.({ type: 'web_search', query: q });
      actions.push(`Searching "${q}"`);
    }

    const alarmMatch = lower.match(/\b(?:alarm|wake me)\b.*?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (alarmMatch) {
      let h = Number(alarmMatch[1]) || 7;
      const m = Number(alarmMatch[2]) || 0;
      if (alarmMatch[3] === 'pm' && h < 12) h += 12;
      if (alarmMatch[3] === 'am' && h === 12) h = 0;
      FF.Native?.executePhoneAction?.({ type: 'set_alarm', hour: h, minute: m, label: 'Nexora J.A.R.V.I.S.' });
      actions.push(`Alarm set for ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }

    if (/\b(dnd on|do not disturb on|silent mode on|focus dnd)\b/.test(lower)) {
      FF.Native?.executePhoneAction?.({ type: 'set_dnd', enabled: true });
      actions.push('Do Not Disturb enabled');
    } else if (/\b(dnd off|do not disturb off)\b/.test(lower)) {
      FF.Native?.executePhoneAction?.({ type: 'set_dnd', enabled: false });
      actions.push('Do Not Disturb disabled');
    }

    if (/\b(go back|navigate back|piche jao)\b/.test(lower)) {
      FF.Native?.executePhoneAction?.({ type: 'back' });
      actions.push('Navigated back');
    } else if (/\b(go home|home screen)\b/.test(lower)) {
      FF.Native?.executePhoneAction?.({ type: 'home' });
      actions.push('Returned home');
    } else if (/\b(scroll down|niche scroll)\b/.test(lower)) {
      FF.Native?.executePhoneAction?.({ type: 'scroll', direction: 'down' });
      actions.push('Scrolled down');
    } else if (/\b(scroll up|upar scroll)\b/.test(lower)) {
      FF.Native?.executePhoneAction?.({ type: 'scroll', direction: 'up' });
      actions.push('Scrolled up');
    } else if (/^tap\s+(.+)/i.test(lower)) {
      const m = text.match(/^tap\s+(.+)/i);
      if (m?.[1]) {
        FF.Native?.executePhoneAction?.({ type: 'click_node', target: m[1].trim() });
        actions.push(`Tapped "${m[1].trim()}"`);
      }
    } else if (/^type\s+(.+)/i.test(lower)) {
      const m = text.match(/^type\s+(.+)/i);
      if (m?.[1]) {
        FF.Native?.executePhoneAction?.({ type: 'type_text', text: m[1].trim() });
        actions.push(`Typed "${m[1].trim()}"`);
      }
    }

    if (/\b(read screen|screen pe kya hai|what is on screen)\b/.test(lower)) {
      const scr = await FF.Native?.readScreenText?.();
      const snippet = scr?.text ? scr.text.slice(0, 180) : 'Screen reader requires Accessibility permission in Settings.';
      recordMemory(text, snippet, emotion, 'Chill Partner');
      return { reply: snippet, actions: ['Read screen'], lang, emotion, buddyMood: 'Chill Partner', persona: 'J.A.R.V.I.S.' };
    }

    const waMatch = text.match(/\b(?:send|message|whatsapp)\s+(?:to\s+)?([a-zA-Z]+)\s*(?:saying|that|:)?\s*(.+)?/i);
    if (waMatch && /\b(whatsapp|message|send)\b/i.test(lower)) {
      const contact = waMatch[1];
      const msgBody = (waMatch[2] || 'Hey!').trim();
      pendingConfirmAction = { type: 'whatsapp_send', contact, text: msgBody, label: `WhatsApp to ${contact}` };
      const ask = `Ready to send "${msgBody}" to ${contact} on WhatsApp. Say "yes" to confirm or "cancel".`;
      recordMemory(text, ask, emotion, 'Chill Partner');
      return { reply: ask, actions: [], lang, emotion, buddyMood: 'Chill Partner', persona: 'J.A.R.V.I.S.' };
    }

    // 2. Multi-intent Timetable Scheduling
    const wantsSchedule = /\b(schedule|plan|add|slot|timetable|kar de|kara|rakh|set|complete|padhai|abhyas|chapter|chapters|gym|workout)\b/.test(lower);
    const chapterMatch = lower.match(/(\d+)\s*(chapter|chapters|ch|topic|topics|lesson)/i);
    const subjectMatch = lower.match(/\b(physics|chemistry|maths|math|biology|coding|dsa|system design|english|history|revision)\b/i);

    if (wantsSchedule && !alarmMatch && !openAppMatch) {
      if (chapterMatch || subjectMatch || /\b(study|padhai|abhyas|revision|mock)\b/.test(lower)) {
        const count = chapterMatch ? Math.min(4, Math.max(1, Number(chapterMatch[1]))) : 1;
        const subj = subjectMatch ? subjectMatch[1].charAt(0).toUpperCase() + subjectMatch[1].slice(1) : 'Deep Study';
        const dur = count >= 2 ? 90 : 60;
        const slot = findNextFreeSlot(targetDate, dur);
        FF.Storage?.updateState?.((s) => {
          s.timetable = s.timetable || { tasks: [] };
          s.timetable.tasks = s.timetable.tasks || [];
          s.timetable.tasks.push({
            id: FF.Utils?.uid?.('tt') || `tt_${Date.now()}`,
            title: `${subj}${count > 1 ? ` (${count} Chapters)` : ' Session'}`,
            category: 'Study',
            date: targetDate,
            startTime: slot.start,
            endTime: slot.end,
            priority: 'high',
            type: 'fixed',
            completedDates: {}
          });
        });
        actions.push(`Scheduled ${subj} at ${slot.start}–${slot.end}`);
      }
      if (/\b(gym|workout|lift|training|vyayam|exercise)\b/.test(lower)) {
        const slot = findNextFreeSlot(targetDate, 60, 17 * 60 + 30);
        FF.Storage?.updateState?.((s) => {
          s.timetable = s.timetable || { tasks: [] };
          s.timetable.tasks = s.timetable.tasks || [];
          s.timetable.tasks.push({
            id: FF.Utils?.uid?.('tt') || `tt_${Date.now()}_g`,
            title: 'Gym & Strength Session',
            category: 'Fitness',
            date: targetDate,
            startTime: slot.start,
            endTime: slot.end,
            priority: 'medium',
            type: 'fixed',
            completedDates: {}
          });
        });
        actions.push(`Scheduled Gym at ${slot.start}–${slot.end}`);
      }
    }

    // 3. Start Focus / Zen Timer
    if (/\b(start focus|start timer|pomodoro|zen mode|focus start|timer start|abhyas start)\b/.test(lower)) {
      const minsMatch = lower.match(/(\d+)\s*(min|mins|minute|minutes)/);
      const mins = minsMatch ? Math.min(180, Math.max(5, Number(minsMatch[1]))) : 50;
      FF.Navigation?.goTo?.('study');
      setTimeout(() => {
        if (FF.Study?.startTimer) FF.Study.startTimer({ emerge: true });
      }, 220);
      actions.push(`Started ${mins}m Focus Timer`);
    }

    // 4. Habit & Workout Quick Logs
    if (/\b(habit done|complete habit|mark habit|habit complete|habit ho gaya|habit zala)\b/i.test(lower)) {
      const st = FF.Storage?.getState?.();
      const pending = (st?.habits?.items || []).find((h) => !h.completedDates?.[today]);
      if (pending) {
        FF.Habits?.toggleHabit?.(pending.id, today);
        actions.push(`Marked "${pending.name}" complete`);
      }
    }

    // 5. Dual-Mood Response Generation (J.A.R.V.I.S.)
    const stNow = FF.Storage?.getState?.() || {};
    const userName = (stNow.profile?.name || 'Sir').split(' ')[0];
    const studyToday = (stNow.study?.sessions || []).filter((x) => x.date === today).reduce((a, b) => a + (Number(b.durationMinutes) || 0), 0);
    const tasksLeft = (stNow.timetable?.tasks || []).filter((t) => (t.date || today) === today && !t.completedDates?.[today]).length;
    const chapters = stNow.studyTracker?.chapters || [];
    const doneChapters = chapters.filter((c) => c.status === 'completed').length;

    let buddyMood = 'Chill Partner';
    if (emotion === 'tired' || emotion === 'stressed' || hr >= 22) buddyMood = 'Late-Night Empathy';
    else if (emotion === 'distracted') buddyMood = 'Playful Strict Coach';

    let reply = '';
    if (doubtAns) {
      reply = `${userName}, ${doubtAns}`;
    } else if (actions.length) {
      reply = lang === 'hinglish'
        ? `Done ${userName}! ${actions.join(' aur ')}. Aur kuch chahiye toh bolo.`
        : (lang === 'manglish'
          ? `Ho ${userName}, ${actions.join(' ani ')}. Ajun kahitari hava ka?`
          : `Right away, ${userName}. ${actions.join(', ')}.`);
    } else if (/\b(plan|status|kya baki|kya baaki|how is my day|aaj ka plan)\b/.test(lower)) {
      reply = lang === 'hinglish'
        ? `${userName}, aaj ${(studyToday / 60).toFixed(1)}h padhai ho chuki hai, ${tasksLeft} tasks baaki hain aur ${doneChapters}/${chapters.length} chapters mastered hain. Next block lock karein?`
        : `${userName}, you're at ${(studyToday / 60).toFixed(1)} hours of focus today with ${tasksLeft} tasks remaining and ${doneChapters} of ${chapters.length} chapters mastered.`;
    } else if (emotion === 'distracted') {
      reply = `${userName}, focus drift detected. Give me just one 15-minute sprint right now—I'll guard the timer.`;
    } else if (emotion === 'tired' || emotion === 'stressed') {
      reply = lang === 'hinglish'
        ? `Relax ${userName}, main yahin hoon. Paani piyo, 5 minute saans lo, phir ek light block karte hain.`
        : `Easy, ${userName}. Take five minutes to hydrate and breathe—we'll tackle one small step at a time.`;
    } else {
      reply = lang === 'hinglish'
        ? `Haan ${userName}, J.A.R.V.I.S. online hai. Padhai, schedule, doubt ya phone control—bas bolo.`
        : `J.A.R.V.I.S. online, ${userName}. Ready for study doubts, scheduling, or device control.`;
    }

    if (actions.length) {
      try { window.dispatchEvent(new CustomEvent('nexora:data-updated')); } catch (_) {}
      FF.Navigation?.refreshActiveView?.();
    }

    recordMemory(text, reply, emotion, buddyMood);
    return { reply, actions, lang, emotion, buddyMood, persona: 'J.A.R.V.I.S.' };
  }

  /* -------------------- Bulletproof Audio Pipeline + Self-Echo Guard -------------------- */
  function setVoiceVisualState(mode, statusText) {
    const zenBar = document.getElementById('zen-ai-bar');
    const zenStatus = document.getElementById('zen-ai-status');
    const headerBtn = document.getElementById('header-ai-btn');

    [zenBar, headerBtn].forEach((el) => {
      if (!el) return;
      el.classList.toggle('listening', mode === 'listening');
      el.classList.toggle('speaking', mode === 'speaking');
      el.classList.toggle('jarvis-on', jarvisActive);
    });
    if (zenStatus && statusText) zenStatus.textContent = statusText;
    syncEdgeGlowOverlay();
  }

  function speak(text, emotion = 'focused', onDone) {
    try {
      const st = FF.Storage?.getState?.();
      if (st?.settings?.soundProfile === 'silent') { onDone?.(); return; }

      // Self-Echo Guard: mute recognition while speaking
      if (isListening && recognition) {
        try { recognition.abort(); } catch (_) {}
        isListening = false;
      }

      if (FF.Native?.isNativeAndroid?.()) {
        isSpeaking = true;
        setVoiceVisualState('speaking', 'J.A.R.V.I.S. Speaking...');
        FF.Native.callNative?.('speakTts', {
          text: String(text || ''),
          lang: 'en-IN',
          rate: (emotion === 'tired' || emotion === 'stressed') ? 0.92 : 1.03,
          pitch: (emotion === 'hyped') ? 1.06 : 0.96
        }).then(() => {
          isSpeaking = false;
          echoCooldownUntil = Date.now() + 250; // 250ms tail cooldown
          setVoiceVisualState('idle', studyCompanionActive ? 'J.A.R.V.I.S. Watching • Tap to Talk' : 'J.A.R.V.I.S. Standing By');
          setTimeout(() => onDone?.(), 260);
        });
        return;
      }

      if (!('speechSynthesis' in window)) { onDone?.(); return; }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text || ''));
      utter.lang = 'en-IN';
      utter.rate = (emotion === 'tired' || emotion === 'stressed') ? 0.92 : 1.03;
      utter.pitch = (emotion === 'hyped') ? 1.06 : 0.96;
      isSpeaking = true;
      setVoiceVisualState('speaking', 'J.A.R.V.I.S. Speaking...');
      const finish = () => {
        isSpeaking = false;
        echoCooldownUntil = Date.now() + 250; // 250ms tail cooldown
        setVoiceVisualState('idle', studyCompanionActive ? 'J.A.R.V.I.S. Watching • Tap to Talk' : 'J.A.R.V.I.S. Standing By');
        setTimeout(() => onDone?.(), 260);
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      isSpeaking = false;
      onDone?.();
    }
  }

  async function ensureMicAnalyser() {
    if (micAnalyser || !navigator.mediaDevices?.getUserMedia) return;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      micAudioCtx = new Ctx();
      const src = micAudioCtx.createMediaStreamSource(micStream);
      micAnalyser = micAudioCtx.createAnalyser();
      micAnalyser.fftSize = 64;
      src.connect(micAnalyser);
      micDataArr = new Uint8Array(micAnalyser.frequencyBinCount);
    } catch (_) {}
  }

  function stopMicAnalyser() {
    if (micStream) {
      micStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
      micStream = null;
    }
    if (micAudioCtx) {
      try { micAudioCtx.close(); } catch (_) {}
      micAudioCtx = null;
    }
    micAnalyser = null;
    micDataArr = null;
    micLevel = 0;
  }

  function startListening({ onResult, onUnavailable } = {}) {
    try {
      if (isSpeaking || Date.now() < echoCooldownUntil) return false;

      if (FF.Native?.isNativeAndroid?.()) {
        if (isListening) return false;
        isListening = true;
        setVoiceVisualState('listening', 'J.A.R.V.I.S. Listening...');
        FF.Native.callNative?.('listenOfflineSpeech', { lang: 'en-IN' }).then((res) => {
          isListening = false;
          if (!jarvisActive && !studyCompanionActive) return;
          if (res?.permissionMissing) {
            setVoiceVisualState('idle', 'Mic permission needed');
            onUnavailable?.();
            return;
          }
          if (res?.text) {
            onResult?.(res.text);
          } else if (jarvisActive && handsFree) {
            setVoiceVisualState('idle', 'J.A.R.V.I.S. Standing By');
            setTimeout(() => {
              if (jarvisActive && !isSpeaking && !isListening) startListening({ onResult, onUnavailable });
            }, 350);
          } else {
            setVoiceVisualState('idle', 'J.A.R.V.I.S. Standing By');
          }
        }).catch(() => {
          isListening = false;
          setVoiceVisualState('idle', 'J.A.R.V.I.S. Standing By');
        });
        return true;
      }

      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        onUnavailable?.();
        return false;
      }
      if (isListening && recognition) {
        try { recognition.stop(); } catch (_) {}
        return false;
      }

      ensureMicAnalyser();
      recognition = new SR();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      isListening = true;
      setVoiceVisualState('listening', 'J.A.R.V.I.S. Listening...');

      let finalTranscript = '';
      recognition.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const tr = ev.results[i][0]?.transcript || '';
          if (ev.results[i].isFinal) finalTranscript += tr + ' ';
          else interim += tr;
        }
        const preview = (finalTranscript + interim).trim();
        if (preview) setVoiceVisualState('listening', `"${preview}"`);
        if (finalTranscript.trim()) {
          const doneTxt = finalTranscript.trim();
          finalTranscript = '';
          try { recognition.stop(); } catch (_) {}
          onResult?.(doneTxt);
        }
      };
      recognition.onerror = () => {
        isListening = false;
        setVoiceVisualState('idle', 'J.A.R.V.I.S. Standing By');
      };
      recognition.onend = () => {
        isListening = false;
        if (!isSpeaking) {
          setVoiceVisualState('idle', jarvisActive ? 'J.A.R.V.I.S. Online' : 'J.A.R.V.I.S. Off');
        }
      };
      recognition.start();
      return true;
    } catch (_) {
      isListening = false;
      setVoiceVisualState('idle', 'J.A.R.V.I.S. Standing By');
      onUnavailable?.();
      return false;
    }
  }

  /* -------------------- Zero-Window Orb Toggle & Safety Kill Switch -------------------- */
  function killAllJarvis() {
    jarvisActive = false;
    isListening = false;
    isSpeaking = false;
    pendingConfirmAction = null;
    if (recognition) { try { recognition.abort(); } catch (_) {} }
    try { window.speechSynthesis?.cancel?.(); } catch (_) {}
    stopMicAnalyser();
    FF.Native?.abortMacro?.();
    setVoiceVisualState('idle', 'J.A.R.V.I.S. Stopped');
    FF.Utils?.showToast?.('J.A.R.V.I.S. stopped');
  }

  function toggleOrb() {
    if (!isEnabled()) {
      FF.Utils?.showToast?.('Enable J.A.R.V.I.S. in Settings → 04 Spatial Audio & Haptic Studio');
      return;
    }
    const now = Date.now();
    if (now - lastOrbTapTs < 340) {
      lastOrbTapTs = 0;
      killAllJarvis();
      return;
    }
    lastOrbTapTs = now;

    jarvisActive = !jarvisActive;
    FF.Utils?.haptic?.(jarvisActive ? 14 : 6);
    if (!jarvisActive) {
      killAllJarvis();
      return;
    }

    edgeMood = 'teal';
    syncEdgeGlowOverlay();
    const runCycle = () => {
      if (!jarvisActive) return;
      startListening({
        onResult: async (transcript) => {
          const res = await parseIntents(transcript);
          FF.Utils?.showToast?.(`J.A.R.V.I.S.: ${res.reply}`, { duration: 4200 });
          speak(res.reply, res.emotion, () => {
            if (jarvisActive && handsFree) setTimeout(runCycle, 260);
          });
        },
        onUnavailable: () => {
          FF.Utils?.showToast?.('J.A.R.V.I.S. Edge-Glow Active (Mic permission needed for voice)');
          setVoiceVisualState('idle', 'J.A.R.V.I.S. Edge-Glow Active');
        }
      });
    };
    runCycle();
  }

  function open() {
    toggleOrb();
  }

  /* -------------------- Study Companion (Permanent Presence) -------------------- */
  function isEnabled() {
    const f = FF.Storage?.getState?.()?.settings?.features;
    if (!f) return true;
    return f.aiAssistant !== false && f.voiceAssistant !== false;
  }

  function bindZenVoiceBar() {
    const zenBar = document.getElementById('zen-ai-bar');
    const micBtn = document.getElementById('zen-ai-mic-btn');
    const autoBtn = document.getElementById('zen-ai-handsfree-btn');
    if (!zenBar) return;
    zenBar.classList.toggle('hidden', !isEnabled() || !studyCompanionActive);
    if (autoBtn) {
      autoBtn.classList.toggle('active', handsFree);
      autoBtn.textContent = handsFree ? 'Auto: ON' : 'Auto: OFF';
      autoBtn.onclick = () => {
        handsFree = !handsFree;
        autoBtn.classList.toggle('active', handsFree);
        autoBtn.textContent = handsFree ? 'Auto: ON' : 'Auto: OFF';
      };
    }
    if (micBtn) micBtn.onclick = toggleOrb;
  }

  function startStudyCompanion() {
    if (!isEnabled()) return;
    stopStudyCompanion();
    studyCompanionActive = true;
    studyStartedAt = Date.now();
    document.getElementById('header-ai-btn')?.classList.add('study-active');
    bindZenVoiceBar();
    checkInStudyStart();

    if (FF.Native?.isNativeAndroid?.()) {
      FF.Native.callNative?.('startStudyForegroundService', { title: 'J.A.R.V.I.S. Study Companion', body: 'Focus session locked in' });
    }

    let lastCheckInMin = 0;
    let envNudged = false;
    companionTimer = setInterval(async () => {
      try {
        if (!studyCompanionActive || !isEnabled()) { stopStudyCompanion(); return; }
        const st = FF.Storage?.getState?.();
        const phase = st?.study?.timer?.phase || 'study';
        const uName = (st?.profile?.name || 'Sir').split(' ')[0];
        const elapsedMins = Math.max(1, Math.floor((Date.now() - studyStartedAt) / 60000));

        const zenStatus = document.getElementById('zen-ai-status');
        if (zenStatus && !isListening && !isSpeaking) {
          zenStatus.textContent = `J.A.R.V.I.S. Watching • ${elapsedMins}m locked in`;
        }

        if (!envNudged && FF.Native?.isNativeAndroid?.()) {
          const env = await FF.Native.callNative?.('getEnvironmentContext');
          if (env && Number(env.lux) >= 0 && Number(env.lux) < 10) {
            envNudged = true;
            speak(`Room lighting looks quite dim, ${uName}. Consider turning on a desk lamp to avoid eye strain.`, 'tired');
          } else if (env && !env.charging && Number(env.batteryPct) <= 18) {
            envNudged = true;
            speak(`Battery is at ${env.batteryPct} percent, ${uName}. Plug in when convenient so telemetry stays uninterrupted.`, 'focused');
          }
        }

        if (phase === 'break' && elapsedMins !== lastCheckInMin) {
          lastCheckInMin = elapsedMins;
          checkInBreak();
        } else if (elapsedMins >= 10 && elapsedMins % 10 === 0 && elapsedMins !== lastCheckInMin) {
          lastCheckInMin = elapsedMins;
          const msg = `${elapsedMins} minutes locked in, ${uName}. Telemetry steady—I'm right here if you need anything.`;
          FF.Utils?.showToast?.(`J.A.R.V.I.S.: ${msg}`, { duration: 3800 });
          speak(msg, 'focused');
        }
      } catch (_) {}
    }, 30000);
  }

  function stopStudyCompanion() {
    studyCompanionActive = false;
    if (companionTimer) { clearInterval(companionTimer); companionTimer = null; }
    document.getElementById('header-ai-btn')?.classList.remove('study-active');
    document.getElementById('zen-ai-bar')?.classList.add('hidden');
    if (FF.Native?.isNativeAndroid?.()) {
      FF.Native.callNative?.('stopStudyForegroundService');
    }
    syncEdgeGlowOverlay();
  }

  function checkInStudyStart() {
    if (!isEnabled() || !studyCompanionActive) return;
    const st = FF.Storage?.getState?.();
    const uName = (st?.profile?.name || 'Sir').split(' ')[0];
    const msg = `Systems online, ${uName}. J.A.R.V.I.S. standing by for your focus block.`;
    FF.Utils?.showToast?.(`J.A.R.V.I.S.: ${msg}`, { duration: 3500 });
    speak(msg, 'focused');
  }

  function checkInBreak() {
    if (!isEnabled() || !studyCompanionActive) return;
    const msg = 'Solid block complete. Take a 10-minute stretch and hydrate.';
    FF.Utils?.showToast?.(`J.A.R.V.I.S.: ${msg}`, { duration: 4000 });
    speak(msg, 'tired');
  }

  function warnDistraction(reason = '') {
    if (!isEnabled()) return;
    edgeMood = 'coral';
    syncEdgeGlowOverlay();
    const msg = reason
      ? `Attention drift detected (${reason}). Let's lock back into the objective.`
      : 'Attention drift detected. Realign with the objective.';
    FF.Utils?.showToast?.(`J.A.R.V.I.S.: ${msg}`, { duration: 4000 });
    speak(msg, 'distracted');
  }

  function checkOfflineVoicePacks() {
    if (FF.Native?.isNativeAndroid?.()) {
      return FF.Native.callNative?.('checkOfflineTtsPacks', { langs: ['en-IN', 'hi-IN', 'mr-IN'] });
    }
    const voices = window.speechSynthesis?.getVoices?.() || [];
    const hasEn = voices.some((v) => /en[-_]in/i.test(v.lang));
    const hasHi = voices.some((v) => /hi[-_]in/i.test(v.lang));
    const hasMr = voices.some((v) => /mr[-_]in/i.test(v.lang));
    return Promise.resolve({ enIN: hasEn, hiIN: hasHi, mrIN: hasMr });
  }

  function installOfflineVoicePacks() {
    if (FF.Native?.isNativeAndroid?.()) {
      return FF.Native.callNative?.('installTtsData');
    }
    FF.Utils?.showToast?.('Offline TTS pack installer is available in the Android APK');
    return Promise.resolve({ available: false });
  }

  function syncVisibility() {
    const enabled = isEnabled();
    const btn = document.getElementById('header-ai-btn');
    if (btn) {
      btn.classList.toggle('hidden', !enabled);
      btn.classList.toggle('study-active', enabled && studyCompanionActive);
    }
    if (!enabled) {
      killAllJarvis();
      stopStudyCompanion();
    } else {
      bindZenVoiceBar();
    }
    document.getElementById('nx-voice-fab')?.remove();
  }

  function init() {
    startMemoryBatcher();
    syncVisibility();
  }

  FF.VoiceAssistant = {
    init,
    open,
    toggleOrb,
    killAllJarvis,
    processCommand: parseIntents,
    syncVisibility,
    syncSettings: syncVisibility,
    startStudyCompanion,
    stopStudyCompanion,
    checkInStudyStart,
    checkInBreak,
    warnDistraction,
    checkOfflineVoicePacks,
    installOfflineVoicePacks,
    getTurnHistory: () => turnHistory.slice()
  };
})();
