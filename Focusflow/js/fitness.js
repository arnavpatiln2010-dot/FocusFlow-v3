/**
 * Focusflow/js/fitness.js — Nexora V10.7 Workout Cockpit & Guided 1-Exercise Player
 */
const NexoraFitness = (function () {
  'use strict';

  const LOCAL_CATALOG = 'assets/exercises/db/exercises.json';
  const LOCAL_IMG_BASE = 'assets/exercises/db/exercises/';
  const CATALOG_CDN = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/dist/exercises.json';
  const IMG_CDN_BASE = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/';
  const CATALOG_CACHE_KEY = 'nexora_exdb_catalog_v2';

  let activeHorizon = 'date', activeSession = null, summaryData = null;
  let elapsedIv = null, restIv = null, holdIv = null, animIv = null, frameIdx = 0;
  let catalogPromise = null, catalogCache = null, lastStepSyncMs = 0;

  const S = () => window.FF?.Storage; const M = () => window.FF?.Media; const U = () => window.FF?.Utils; const T = () => window.NexoraThemes;
  const esc = (v) => (U()?.escapeHtml ? U().escapeHtml(v) : String(v ?? ''));
  const todayKeyStr = (d = new Date()) => (U()?.todayStr ? U().todayStr(d) : d.toISOString().slice(0, 10));
  const syncCockpitChrome = () => document.body.classList.toggle('workout-cockpit-active', Boolean(activeSession));

  function inferMuscle(name) {
    const t = String(name || '').toLowerCase();
    if (/bench|chest|pec|fly|push.?up|dip|crossover/.test(t)) return 'Chest';
    if (/row|deadlift|pull.?up|lat|chin|back/.test(t)) return 'Back';
    if (/shoulder|delt|overhead|ohp|lateral|raise|face.?pull/.test(t)) return 'Shoulders';
    if (/wrist|forearm|grip|bicep|hammer|preacher|curl|tricep|skull|pushdown|extension|kickback/.test(t) && !/leg|ham/.test(t)) return 'Arms';
    if (/squat|leg|lunge|calf|quad|ham|rdl|glute/.test(t)) return 'Legs';
    if (/ab|crunch|plank|core|sit.?up|leg raise/.test(t)) return 'Core';
    return 'Chest';
  }

  function calcE1RM(weight, reps) {
    const w = Math.max(0, Number(weight) || 0);
    const r = Math.max(1, Number(reps) || 1);
    return w > 0 ? Math.round(w * (1 + r / 30) * 10) / 10 : 0;
  }

  function isCompoundLift(name, reps = 8) {
    if (Number(reps) <= 6) return true;
    return /squat|deadlift|bench|press|row|pull.?up|rdl|overhead|ohp/i.test(String(name || ''));
  }

  function defaultRestForExercise(name, reps = 8) {
    if (Number(reps) <= 6) return 150;
    return isCompoundLift(name, reps) ? 120 : 60;
  }

  const RADAR_MUSCLES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core'];
  function getMuscleRecoveryRadar() {
    const logs = S()?.getState?.()?.fitness?.logs || {};
    const now = Date.now();
    const lastHit = {};
    Object.entries(logs).forEach(([dateKey, log]) => {
      const ts = Number(log?.completedAt || new Date(`${dateKey}T12:00:00`).getTime() || 0);
      (log?.exercises || []).forEach((ex) => {
        const done = (ex.sets || []).some((s) => s.done);
        if (!done) return;
        const m = ex.muscle && RADAR_MUSCLES.includes(ex.muscle) ? ex.muscle : inferMuscle(ex.name);
        if (!lastHit[m] || ts > lastHit[m]) lastHit[m] = ts;
      });
    });
    return RADAR_MUSCLES.map((m) => {
      const ts = lastHit[m] || 0;
      const hrsAgo = ts ? (now - ts) / 3600000 : 999;
      const fatigued = hrsAgo < 48;
      return { muscle: m, fatigued, hrsAgo: ts ? Math.round(hrsAgo) : null };
    });
  }

  async function loadCatalog() {
    if (catalogCache) return catalogCache;
    if (catalogPromise) return catalogPromise;
    catalogPromise = (async () => {
      for (const url of [LOCAL_CATALOG, CATALOG_CDN]) {
        try {
          const res = await fetch(url); if (!res.ok) continue;
          const data = await res.json(); if (!Array.isArray(data)) continue;
          const slim = data.filter((e) => e?.name && Array.isArray(e.images) && e.images.length).map((e) => ({ id: e.id, name: e.name, imgs: e.images.slice(0, 2), local: url === LOCAL_CATALOG }));
          if (slim.length) { catalogCache = slim; return slim; }
        } catch (_) {}
      }
      return [];
    })();
    return catalogPromise;
  }

  function startFrameLoop() {
    if (animIv) clearInterval(animIv);
    animIv = setInterval(() => {
      if (document.hidden) return;
      frameIdx = frameIdx === 0 ? 1 : 0;
      document.querySelectorAll('img[data-f0][data-f1]').forEach((img) => { const next = frameIdx === 0 ? img.dataset.f0 : img.dataset.f1; if (next && img.getAttribute('src') !== next) img.setAttribute('src', next); });
    }, 900);
  }

  async function resolveVisualForElement(el, name, muscle, customKey, withVignette = false) {
    if (!el) return;
    const badge = esc((muscle || inferMuscle(name)).slice(0, 2).toUpperCase());
    const vig = withVignette ? '<div class="wf-media-vignette"></div>' : '';
    if (customKey) { try { const u = await M()?.getImage?.(customKey); if (u) { el.innerHTML = `<img src="${u}" alt="${esc(name)}"/>${vig}`; return; } } catch (_) {} }
    const slug = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const c0 = `assets/exercises/${slug}-0.png`; const c1 = `assets/exercises/${slug}-1.png`;
    const p3 = new Image();
    p3.onload = () => { el.innerHTML = `<img src="${c0}" data-f0="${c0}" data-f1="${c1}" alt="${esc(name)}"/>${vig}`; };
    p3.onerror = async () => {
      const cat = await loadCatalog();
      const q = String(name || '').toLowerCase().split(/\s+/)[0];
      const match = cat.find((e) => e.name.toLowerCase().includes(q));
      if (match?.imgs?.length) { const base = match.local ? LOCAL_IMG_BASE : IMG_CDN_BASE; el.innerHTML = `<img src="${base + match.imgs[0]}" alt="${esc(name)}"/>${vig}`; }
      else el.textContent = badge;
    };
    p3.src = c0;
  }

  function hydrateThumbnails() {
    startFrameLoop();
    document.querySelectorAll('.ex-thumb-circle[data-ex-name]').forEach((node) => {
      node.onclick = (e) => { e.stopPropagation(); openExerciseDetailModal(node.dataset.exName, node.dataset.exMuscle, node.dataset.exCustom); };
      resolveVisualForElement(node, node.dataset.exName, node.dataset.exMuscle, node.dataset.exCustom, false);
    });
  }

  function openExerciseDetailModal(name, muscle, customKey) {
    const m = muscle || inferMuscle(name);
    U()?.openModal?.({ title: name, bodyHtml: `<div style="display:flex;flex-direction:column;align-items:center;gap:0.8rem;text-align:center;"><div id="nx-ex-big" class="wf-media-frame" style="max-width:230px;">${esc(m.slice(0, 2).toUpperCase())}</div><span class="workout-tag-pill">Target: ${esc(m)}</span></div>`, onOpen: (b) => resolveVisualForElement(b.querySelector('#nx-ex-big'), name, m, customKey, true) });
  }

  function thumbHtml(ex) { const m = ex.muscle || inferMuscle(ex.name); return `<div class="ex-thumb-circle" data-ex-name="${esc(ex.name)}" data-ex-muscle="${esc(m)}" ${ex.customImgKey ? `data-ex-custom="${esc(ex.customImgKey)}"` : ''}>${esc(m.slice(0, 2).toUpperCase())}</div>`; }

  function clearTimers() { clearInterval(elapsedIv); clearInterval(restIv); clearInterval(holdIv); elapsedIv = restIv = holdIv = null; }

  function startPlanWorkout(planId) {
    const f = S().getState().fitness; const plan = (f.plans || []).find((p) => p.id === planId);
    if (!plan || !plan.exercises?.length) { U()?.showToast?.('Add exercises first.'); return; }
    const prs = f.prRecords || {}; summaryData = null;
    activeSession = {
      planId: plan.id, planName: plan.name, startedAt: Date.now(), exIdx: 0, setIdx: 0, phase: 'exercise', restRem: 0, restTotal: 60, holdRem: 0, holdRunning: false,
      exercises: plan.exercises.map((ex) => {
        const mode = ex.mode === 'timer' || /plank|hold/i.test(ex.name) ? 'timer' : 'reps';
        const setCount = mode === 'timer' ? Math.max(1, Number(ex.sets) || 1) : Math.max(1, Number(ex.sets) || 3);
        return {
          name: ex.name,
          muscle: ex.muscle || inferMuscle(ex.name),
          mode,
          customImgKey: ex.customImgKey || '',
          durationSec: Math.max(10, Number(ex.durationSec) || 60),
          restSec: Number(ex.restSec) > 0 ? Number(ex.restSec) : defaultRestForExercise(ex.name, Number(ex.reps) || 10),
          prevPr: Number(prs[ex.name] || 0),
          prevE1rm: Number(f.e1rmRecords?.[ex.name] || 0),
          sets: Array.from({ length: setCount }, () => ({ weight: Number(ex.weight) || 0, reps: Math.max(1, Number(ex.reps) || 10), done: false }))
        };
      })
    };
    activeSession.holdRem = activeSession.exercises[0].durationSec;
    syncCockpitChrome(); clearTimers();
    elapsedIv = setInterval(() => { const el = document.getElementById('wf-live-clock'); if (!el || !activeSession) return; const secs = Math.floor((Date.now() - activeSession.startedAt) / 1000); el.textContent = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`; }, 1000);
    T()?.playThemeSfx?.('tap'); render();
  }

  function advanceAfterSet() {
    if (!activeSession) return;
    const ex = activeSession.exercises[activeSession.exIdx];
    const doneSet = ex.sets[activeSession.setIdx];
    if (activeSession.setIdx >= ex.sets.length - 1 && activeSession.exIdx >= activeSession.exercises.length - 1) { finishWorkoutLog(activeSession.planId, activeSession.planName, activeSession.exercises, 'workout'); return; }
    const dynRest = ex.mode === 'timer' ? ex.restSec : defaultRestForExercise(ex.name, doneSet?.reps || 10);
    activeSession.phase = 'rest'; activeSession.restTotal = Math.max(10, dynRest || ex.restSec || 60); activeSession.restRem = activeSession.restTotal;
    clearInterval(holdIv); holdIv = null; activeSession.holdRunning = false;
    clearInterval(restIv);
    restIv = setInterval(() => {
      if (!activeSession || activeSession.phase !== 'rest') return;
      activeSession.restRem--;
      const dial = document.getElementById('wf-rest-dial-slot');
      if (dial && T()?.renderGauge) dial.innerHTML = T().renderGauge(Math.max(0, (activeSession.restRem / activeSession.restTotal) * 100), { size: 196, centerText: `${Math.max(0, activeSession.restRem)}s`, subText: 'REST' });
      if (activeSession.restRem <= 0) skipRestAndAdvance();
    }, 1000);
    render();
  }

  function skipRestAndAdvance() {
    clearInterval(restIv); restIv = null; if (!activeSession) return;
    const curEx = activeSession.exercises[activeSession.exIdx];
    if (activeSession.setIdx < curEx.sets.length - 1) activeSession.setIdx++;
    else if (activeSession.exIdx < activeSession.exercises.length - 1) { activeSession.exIdx++; activeSession.setIdx = 0; }
    activeSession.phase = 'exercise'; activeSession.holdRunning = false; activeSession.holdRem = activeSession.exercises[activeSession.exIdx].durationSec || 60;
    T()?.playThemeSfx?.('tap'); render();
  }

  function renderGuidedPlayer(container) {
    syncCockpitChrome();
    const ex = activeSession.exercises[activeSession.exIdx]; const set = ex.sets[activeSession.setIdx];
    const secs = Math.floor((Date.now() - activeSession.startedAt) / 1000);
    const clock = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    const totalPct = ((activeSession.exIdx + activeSession.setIdx / Math.max(1, ex.sets.length)) / Math.max(1, activeSession.exercises.length)) * 100;
    const meta = T()?.getMeta?.() || {};

    if (activeSession.phase === 'rest') {
      const nextEx = activeSession.setIdx < ex.sets.length - 1 ? ex : activeSession.exercises[activeSession.exIdx + 1];
      const upNext = activeSession.setIdx < ex.sets.length - 1 ? `${ex.name} • Set ${activeSession.setIdx + 2}/${ex.sets.length}` : (nextEx ? nextEx.name : 'Finish');
      container.innerHTML = `<div class="wf-cockpit-shell"><div class="wf-topbar"><button type="button" class="btn btn-danger btn-sm" id="wf-leave">Leave</button><span class="badge-pill tabular-nums">${esc(meta.rest || 'REST')} • <span id="wf-live-clock">${clock}</span></span><button type="button" class="btn btn-primary btn-sm" id="wf-r-skip">Skip →</button></div><div class="glass-card nx-rest-screen" style="flex:1;justify-content:center;">${T()?.renderCardProps?.(undefined, 'rest_stage') || ''}<div id="wf-rest-dial-slot">${T()?.renderGauge?.((activeSession.restRem / activeSession.restTotal) * 100, { size: 196, centerText: `${activeSession.restRem}s`, subText: 'REST' }) || ''}</div><div class="glass-subcard" style="width:100%;"><div class="tiny-note">UP NEXT • ${isCompoundLift(ex.name, set.reps) ? 'COMPOUND REST' : 'ISOLATION REST'}</div><strong style="font-size:1rem;">${esc(upNext)}</strong></div><div style="display:flex;gap:0.5rem;"><button type="button" class="btn btn-ghost btn-sm" id="wf-r-m">-15s</button><button type="button" class="btn btn-ghost btn-sm" id="wf-r-p">+15s</button></div></div></div>`;
      document.getElementById('wf-leave').onclick = confirmLeaveWorkout;
      document.getElementById('wf-r-skip').onclick = skipRestAndAdvance;
      document.getElementById('wf-r-m').onclick = () => { activeSession.restRem = Math.max(3, activeSession.restRem - 15); render(); };
      document.getElementById('wf-r-p').onclick = () => { activeSession.restRem += 15; activeSession.restTotal = Math.max(activeSession.restTotal, activeSession.restRem); render(); };
      return;
    }

    const liveE1rm = calcE1RM(set.weight, set.reps);
    const beatsE1rm = ex.prevE1rm > 0 && liveE1rm > ex.prevE1rm;
    const dotsHtml = ex.sets.map((s, i) => `<span class="wf-set-dot ${s.done ? 'done' : i === activeSession.setIdx ? 'cur' : ''}"></span>`).join('');
    container.innerHTML = `<div class="wf-cockpit-shell"><div class="wf-topbar"><button type="button" class="btn btn-danger btn-sm" id="wf-leave">Leave</button><span class="badge-pill tabular-nums">EX ${activeSession.exIdx + 1}/${activeSession.exercises.length} • <span id="wf-live-clock">${clock}</span></span><span class="badge-pill">SET ${activeSession.setIdx + 1}/${ex.sets.length}</span></div>${T()?.renderBar?.(totalPct) || ''}<div class="glass-card wf-stage-card">${T()?.renderCardProps?.(undefined, `wf_${activeSession.exIdx}`) || ''}<div><span class="workout-tag-pill">${esc(ex.muscle)}${liveE1rm ? ` • E1RM ${liveE1rm}kg` : ''}${beatsE1rm ? ' 🏆 NEW E1RM' : ''}</span><h3 class="wf-ex-title">${esc(ex.name)}</h3></div><div id="nx-guide-visual" class="wf-media-frame">${esc(ex.muscle.slice(0, 2).toUpperCase())}<div class="wf-media-vignette"></div></div><div class="wf-set-overlay"><span>SET ${activeSession.setIdx + 1}/${ex.sets.length}</span><span class="wf-set-dots">${dotsHtml}</span></div>${ex.mode === 'timer' ? `<div style="width:100%;display:flex;flex-direction:column;align-items:center;gap:0.65rem;"><div id="wf-hold-gauge">${T()?.renderGauge?.(Math.max(0, (activeSession.holdRem / Math.max(1, ex.durationSec)) * 100), { size: 148, centerText: `${String(Math.floor(activeSession.holdRem / 60)).padStart(2, '0')}:${String(activeSession.holdRem % 60).padStart(2, '0')}`, subText: 'HOLD' }) || ''}</div><div style="display:flex;gap:0.55rem;width:100%;"><button type="button" class="btn btn-ghost" style="flex:1;" id="wf-hold-toggle">${activeSession.holdRunning ? 'Pause' : 'Start'}</button><button type="button" class="btn btn-primary" style="flex:1.4;" id="wf-hold-done">Complete ✓</button></div></div>` : `<div class="wf-stepper-row"><div class="wf-stepper"><span class="form-label">Weight (kg)</span><div class="wf-stepper-ctrl"><button type="button" class="wf-step-btn" id="wf-w-dec">−</button><input type="number" id="wf-w-inp" class="wf-step-val tabular-nums" value="${set.weight}" min="0" step="0.5"/><button type="button" class="wf-step-btn" id="wf-w-inc">+</button></div></div><div class="wf-stepper"><span class="form-label">Reps</span><div class="wf-stepper-ctrl"><button type="button" class="wf-step-btn" id="wf-r-dec">−</button><input type="number" id="wf-r-inp" class="wf-step-val tabular-nums" value="${set.reps}" min="1"/><button type="button" class="wf-step-btn" id="wf-r-inc">+</button></div></div></div><div class="wf-cta-bar"><button type="button" class="btn btn-primary" id="wf-set-done" style="width:100%;min-height:48px;">Complete Set ${activeSession.setIdx + 1} →</button></div>`}</div></div>`;

    startFrameLoop(); resolveVisualForElement(document.getElementById('nx-guide-visual'), ex.name, ex.muscle, ex.customImgKey, true);
    document.getElementById('wf-leave').onclick = confirmLeaveWorkout;
    if (ex.mode === 'timer') {
      document.getElementById('wf-hold-toggle').onclick = () => {
        activeSession.holdRunning = !activeSession.holdRunning;
        if (activeSession.holdRunning) {
          clearInterval(holdIv);
          holdIv = setInterval(() => {
            if (!activeSession || !activeSession.holdRunning) return;
            activeSession.holdRem = Math.max(0, activeSession.holdRem - 1);
            if (activeSession.holdRem <= 0) { set.done = true; T()?.playThemeSfx?.('check'); advanceAfterSet(); }
          }, 1000);
        } else { clearInterval(holdIv); holdIv = null; }
        render();
      };
      document.getElementById('wf-hold-done').onclick = () => { set.done = true; T()?.playThemeSfx?.('check'); advanceAfterSet(); };
    } else {
      const wInp = document.getElementById('wf-w-inp'); const rInp = document.getElementById('wf-r-inp');
      document.getElementById('wf-w-dec').onclick = () => { set.weight = Math.max(0, (Number(wInp.value) || 0) - 2.5); wInp.value = set.weight; T()?.playThemeSfx?.('tap'); render(); };
      document.getElementById('wf-w-inc').onclick = () => { set.weight = (Number(wInp.value) || 0) + 2.5; wInp.value = set.weight; T()?.playThemeSfx?.('tap'); render(); };
      document.getElementById('wf-r-dec').onclick = () => { set.reps = Math.max(1, (Number(rInp.value) || 1) - 1); rInp.value = set.reps; T()?.playThemeSfx?.('tap'); render(); };
      document.getElementById('wf-r-inc').onclick = () => { set.reps = (Number(rInp.value) || 1) + 1; rInp.value = set.reps; T()?.playThemeSfx?.('tap'); render(); };
      document.getElementById('wf-set-done').onclick = () => { set.weight = Math.max(0, Number(wInp.value) || 0); set.reps = Math.max(1, Number(rInp.value) || 1); set.done = true; if (calcE1RM(set.weight, set.reps) > ex.prevE1rm && ex.prevE1rm > 0) U()?.showToast?.(`🏆 New E1RM: ${calcE1RM(set.weight, set.reps)} kg`); T()?.playThemeSfx?.('check'); advanceAfterSet(); };
    }
  }

  function confirmLeaveWorkout() {
    U()?.openModal?.({ title: 'Leave Workout?', bodyHtml: '<p class="muted-text">Save completed sets or discard?</p><div class="grid-2"><button type="button" class="btn btn-primary" id="lw-sv">Save</button><button type="button" class="btn btn-danger" id="lw-ds">Discard</button></div>', onOpen: (b) => { b.querySelector('#lw-sv').onclick = () => { U()?.closeModal?.(); finishWorkoutLog(activeSession.planId, activeSession.planName, activeSession.exercises, 'workout'); }; b.querySelector('#lw-ds').onclick = () => { U()?.closeModal?.(); activeSession = null; syncCockpitChrome(); clearTimers(); render(); }; } });
  }

  function finishWorkoutLog(planId, planName, exercises = null, type = 'workout') {
    const today = todayKeyStr(); const elapsedMins = activeSession ? Math.max(1, Math.round((Date.now() - activeSession.startedAt) / 60000)) : 20;
    let prsBroken = 0; const volume = (exercises || []).reduce((s, ex) => s + (ex.sets || []).reduce((a, st) => (!st.done ? a : a + ((Number(st.weight) || 0) > 0 ? st.weight * st.reps : st.reps * 10)), 0), 0);
    const setsDone = (exercises || []).reduce((a, ex) => a + (ex.sets || []).filter((s) => s.done).length, 0);
    S().updateState((st) => {
      const f = st.fitness; f.logs = f.logs || {}; f.prRecords = f.prRecords || {}; f.e1rmRecords = f.e1rmRecords || {}; const already = Boolean(f.logs[today]);
      if (exercises) exercises.forEach((ex) => (ex.sets || []).forEach((set) => {
        if (!set.done) return;
        const w = Number(set.weight) || 0;
        const e1 = calcE1RM(w, set.reps);
        if (w > Number(f.prRecords[ex.name] || 0)) { f.prRecords[ex.name] = w; prsBroken++; }
        if (e1 > Number(f.e1rmRecords[ex.name] || 0)) f.e1rmRecords[ex.name] = e1;
      }));
      f.logs[today] = { planId, planName: planName || 'Session', type, volume, setsDone, durationMins: elapsedMins, exercises: exercises || [], completedAt: Date.now() };
      if (!already) { f.streak = (f.streak || 0) + 1; if (f.streak % 7 === 0) f.freezeTokens = (f.freezeTokens || 0) + 1; }
    });
    S().addXP(120 + prsBroken * 80);
    FF.Engines?.celebrate?.(prsBroken > 0 ? 'pr' : 'target');
    activeSession = null; syncCockpitChrome(); clearTimers();
    summaryData = { planName: planName || 'Session', volume, setsDone, elapsedMins, prsBroken, calories: Math.round(elapsedMins * 6.8 + volume * 0.015) };
    window.dispatchEvent(new CustomEvent('nexora:data-updated')); render();
  }

  function exportProofCardPng(data) {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1120; const ctx = c.getContext('2d'); const th = T()?.getTheme?.() || {}; const meta = T()?.getMeta?.() || {};
    ctx.fillStyle = th.bg || '#08090C'; ctx.fillRect(0, 0, 900, 1120); ctx.strokeStyle = th.dot || '#C8B48E'; ctx.lineWidth = 4; ctx.strokeRect(30, 30, 840, 1060);
    ctx.fillStyle = th.dot || '#C8B48E'; ctx.font = 'bold 26px monospace'; ctx.fillText(meta.toast || 'NEXORA', 72, 110);
    ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 50px sans-serif'; ctx.fillText(meta.trophyTitle || 'SESSION COMPLETE', 72, 190);
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `nexora-proof-${todayKeyStr()}.png`; a.click();
  }

  function renderHorizon(horizon, plans, logs, prs) {
    const tk = todayKeyStr();
    if (horizon === 'date') {
      return plans.map((p) => `<div class="glass-card" style="padding:0.95rem;margin-bottom:0.76rem;">${T()?.renderCardProps?.(undefined, p.id) || ''}<div class="flex-between" style="margin-bottom:0.6rem;"><div><div style="font-weight:700;font-size:1rem;">${esc(p.name)}</div><span class="workout-tag-pill">${esc(p.focus || 'Strength')}</span></div><div style="display:flex;gap:0.32rem;"><button type="button" class="btn btn-primary btn-sm" data-start-plan="${esc(p.id)}">${logs[tk]?.planId === p.id ? 'Again' : 'Start'}</button><button type="button" class="icon-btn" data-del-plan="${esc(p.id)}" style="min-width:32px;height:32px;">${window.FF?.Icons?.trash || '×'}</button></div></div><div class="stack-sm">${(p.exercises || []).map((ex) => `<div style="display:flex;align-items:center;gap:0.68rem;padding:0.42rem 0.52rem;border-radius:var(--radius-sm);background:var(--surface-sub);">${thumbHtml(ex)}<div style="min-width:0;flex:1;"><div style="font-weight:700;font-size:0.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ex.name)}</div><div class="tiny-note">${ex.mode === 'timer' ? `${ex.durationSec || 60}s` : `${ex.sets}×${ex.reps}${ex.weight ? ` • ${ex.weight} kg` : ''}`}</div></div></div>`).join('')}</div></div>`).join('') || '<div class="glass-card card-pad" style="text-align:center;color:var(--taupe);">Tap "+ Split" to build a workout.</div>';
    }
    if (horizon === 'weeks') {
      const now = new Date(); let done = 0;
      const cells = Array.from({ length: 7 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i)); const log = logs[todayKeyStr(d)]; if (log) done++; return `<div class="fitness-day-cell"><span class="tiny-note">${d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span><span style="font-size:0.6rem;margin-top:0.25rem;font-weight:800;color:${log ? 'var(--accent-tertiary)' : 'var(--ink-muted)'};">${log ? 'OK' : '—'}</span></div>`; }).join('');
      return `<div class="fitness-week-grid">${cells}</div><div class="glass-card card-pad stack-sm"><strong>Adherence: ${done}/7 days</strong>${T()?.renderBar?.(Math.round((done / 7) * 100)) || ''}</div>`;
    }
    const prList = Object.entries(prs);
    const e1rms = S().getState().fitness?.e1rmRecords || {};
    return `<div class="glass-card card-pad stack-sm"><div class="widget-label-badge">PR Vault &amp; E1RM (Epley)</div>${prList.length ? prList.map(([n, w]) => `<div class="flex-between" style="padding:0.38rem 0;border-bottom:1px solid var(--surface-border);"><strong style="min-width:0;overflow:hidden;text-overflow:ellipsis;">${esc(n)}</strong><span class="pr-badge tabular-nums">${w}kg${e1rms[n] ? ` • E1RM ${e1rms[n]}` : ''}</span></div>`).join('') : '<div class="tiny-note">Complete sets to log PRs &amp; E1RM records.</div>'}</div>`;
  }

  function render() {
    const container = document.getElementById('view-fitness'); if (!container) return;
    if (activeSession) { renderGuidedPlayer(container); return; }
    syncCockpitChrome();
    if (summaryData) {
      const meta = T()?.getMeta?.() || {};
      container.innerHTML = `<div class="glass-card nx-trophy-card"><div class="widget-label-badge">${esc(meta.toast)}</div><h2 style="margin:0;font-family:var(--font-display);font-size:1.85rem;">${esc(meta.trophyTitle)}</h2><div class="tiny-note">${esc(summaryData.planName)}</div><div class="grid-2" style="width:100%;"><div class="glass-subcard"><div class="form-label">Volume</div><strong>${summaryData.volume.toLocaleString()} kg</strong></div><div class="glass-subcard"><div class="form-label">Duration</div><strong>${summaryData.elapsedMins} min</strong></div></div><div style="display:flex;gap:0.5rem;"><button type="button" class="btn btn-primary" id="wf-proof">Save Proof PNG</button><button type="button" class="btn btn-ghost" id="wf-done-sum">Done</button></div></div>`;
      document.getElementById('wf-proof').onclick = () => exportProofCardPng(summaryData);
      document.getElementById('wf-done-sum').onclick = () => { summaryData = null; render(); };
      return;
    }
    const st = S().getState(); const f = st.fitness || {}; const plans = f.plans || []; const logs = f.logs || {}; const tk = todayKeyStr();
    const todayLog = logs[tk]; const steps = Number(st.analytics?.stepsByDate?.[tk] || 0); const stepGoal = Number(st.analytics?.stepGoal || 8000);
    const radarOn = FF.Engines?.isEnabled ? FF.Engines.isEnabled('fitnessOverload') : true;
    const radar = radarOn ? getMuscleRecoveryRadar() : [];
    const radarCard = radarOn ? `<div class="glass-card card-pad stack-sm" style="margin-bottom:0.8rem;"><div class="flex-between"><span class="badge-pill">48H RECOVERY RADAR</span><span class="tiny-note">Fatigued vs Recovered</span></div><div class="nx-radar-grid">${radar.map((r) => `<div class="nx-radar-cell ${r.fatigued ? 'fatigued' : 'recovered'}"><strong style="font-size:0.74rem;">${esc(r.muscle)}</strong><span style="font-size:0.62rem;font-weight:800;">${r.fatigued ? `Fatigued` : 'Recovered'}</span></div>`).join('')}</div></div>` : '';
    container.innerHTML = `<div class="home-section-header"><div class="section-title-row"><h2 class="home-section-title">Fitness</h2><div class="section-theme-stripe"></div></div><button type="button" class="btn btn-primary btn-sm" id="btn-add-workout">+ Split</button></div><div class="accountability-card glass-card"><div><div class="accountability-badge">${f.streak || 0}d STREAK • ${steps.toLocaleString()}/${stepGoal.toLocaleString()}</div><h4 style="margin:0.12rem 0;font-family:var(--font-display);font-size:1.25rem;">${todayLog ? `${esc(todayLog.planName)} Done` : 'Ready to Train'}</h4></div>${!todayLog ? '<button type="button" class="btn btn-primary btn-sm" id="btn-log-rec">Recovery</button>' : '<span class="workout-tag-pill">Secured</span>'}</div>${radarCard}<div class="horizon-control"><button type="button" class="horizon-btn ${activeHorizon === 'date' ? 'active' : ''}" data-horizon="date">Routines</button><button type="button" class="horizon-btn ${activeHorizon === 'weeks' ? 'active' : ''}" data-horizon="weeks">7-Day</button><button type="button" class="horizon-btn ${activeHorizon === 'months' ? 'active' : ''}" data-horizon="months">PRs</button></div><div id="fitness-horizon-slot">${renderHorizon(activeHorizon, plans, logs, f.prRecords || {})}</div>`;
    document.querySelectorAll('.horizon-btn').forEach((b) => { b.onclick = () => { activeHorizon = b.dataset.horizon; render(); }; });
    document.getElementById('btn-log-rec')?.addEventListener('click', () => finishWorkoutLog('recovery', 'Active Recovery', null, 'recovery'));
    document.getElementById('btn-add-workout')?.addEventListener('click', () => openNewWorkoutModal());
    document.querySelectorAll('[data-start-plan]').forEach((b) => { b.onclick = () => startPlanWorkout(b.dataset.startPlan); });
    document.querySelectorAll('[data-del-plan]').forEach((b) => { b.onclick = () => { S().updateState((x) => { x.fitness.plans = x.fitness.plans.filter((p) => p.id !== b.dataset.delPlan); }); render(); }; });
    hydrateThumbnails();
  }

  function openNewWorkoutModal() {
    U()?.openModal?.({
      title: 'Create Split',
      bodyHtml: `<form id="fpw" class="stack-sm"><input id="wn" class="input-field" placeholder="Split Name *" required/><input id="we" class="input-field" placeholder="First Exercise (e.g. Incline Dumbbell Press)" required/><div class="form-row"><input id="ws" type="number" class="input-field" value="3" min="1"/><input id="wr" type="number" class="input-field" value="10" min="1"/></div><button type="submit" class="btn btn-primary">Save Split</button></form>`,
      onOpen: (b) => { b.querySelector('#fpw').onsubmit = (e) => { e.preventDefault(); const name = b.querySelector('#wn').value.trim(); const exName = b.querySelector('#we').value.trim() || 'Pushups'; S().updateState((st) => { st.fitness.plans.unshift({ id: U().uid('plan'), name, focus: 'Strength', duration: '45m', exercises: [{ id: U().uid('ex'), name: exName, muscle: inferMuscle(exName), mode: 'reps', sets: Math.max(1, Number(b.querySelector('#ws').value) || 3), reps: Math.max(1, Number(b.querySelector('#wr').value) || 10), weight: 0, restSec: 75 }] }); }); U()?.closeModal?.(); render(); }; }
    });
  }

  return { init: render, render, getStreak: () => S().getState().fitness.streak || 0, getLogs: () => S().getState().fitness.logs || {}, todayKeyStr, openNewWorkoutModal, startPlanWorkout, finishWorkoutLog };
})();

window.NexoraFitness = NexoraFitness;
window.FF = window.FF || {};
window.FF.Fitness = NexoraFitness;
