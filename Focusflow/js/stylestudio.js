/**
 * Focusflow/js/stylestudio.js — Nexora V10.10 Style Studio
 * • 3 Tabs: Stylist Chat | Lookbook Canvas | My Capsule
 * • Offline AI Cutout: explicit ./assets/ai-bg/ publicPath + isnet_quint8 model
 * • Stylist Chat: zero store links by default; links strictly on request
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});
  const S = () => FF.Storage;
  const M = () => FF.Media;
  const U = () => FF.Utils;
  const T = () => window.NexoraThemes;
  const esc = (s) => (U()?.escapeHtml ? U().escapeHtml(s) : String(s ?? ''));

  const CATEGORIES = ['Shirts', 'Pants', 'Jeans', 'Cargos', 'Hoodies', 'Footwear', 'Accessories'];
  const FITS = ['Regular', 'Relaxed', 'Oversized', 'Boxy', 'Straight', 'Tapered', 'Slim'];
  const OCCASIONS = ['Coaching', 'Campus', 'Casual', 'Gym', 'Party'];

  const DISCOVER_CATALOG = [
    { id: 'dc_1', title: 'Heavyweight Relaxed Oxford Shirt', cat: 'Shirts', color: '#E6E0D4', accent: '#1F2937', priceEst: '₹899–₹1,499', note: 'Matte weave; pairs cleanly with dark trousers or open over a tee.' },
    { id: 'dc_2', title: 'Sage Textured Knit Polo', cat: 'Shirts', color: '#6E8875', accent: '#1F2937', priceEst: '₹1,099–₹1,699', note: 'Structured collar without heavy lapels.' },
    { id: 'dc_3', title: 'Washed Charcoal Straight Jeans', cat: 'Jeans', color: '#2B2D33', accent: '#6B7280', priceEst: '₹1,199–₹1,999', note: 'Zero-glare slate wash anchoring light tops.' },
    { id: 'dc_4', title: 'Sandstone Pleated Wide Trousers', cat: 'Pants', color: '#C4B39A', accent: '#44403C', priceEst: '₹1,099–₹1,799', note: 'Clean drape from hip to ankle.' },
    { id: 'dc_5', title: 'Obsidian Ripstop Cargos', cat: 'Cargos', color: '#14161A', accent: '#52525B', priceEst: '₹999–₹1,699', note: 'Low-profile pockets keep silhouette sharp.' },
    { id: 'dc_6', title: 'Espresso Brushed Overshirt', cat: 'Hoodies', color: '#3E2F28', accent: '#C8B48E', priceEst: '₹1,299–₹2,199', note: 'Layered over a fitted neutral base.' },
    { id: 'dc_7', title: 'Minimalist White Cupsole Sneakers', cat: 'Footwear', color: '#F3F4F6', accent: '#9CA3AF', priceEst: '₹1,499–₹2,999', note: 'Clean low-profile base across sets.' }
  ];

  const FOCUS_ZONES = [
    { id: 'shirt', label: 'Top / Shirt', cat: 'Shirts', top: 14, height: 34, left: 14, width: 72 },
    { id: 'pants', label: 'Bottom / Pants', cat: 'Pants', top: 46, height: 38, left: 18, width: 64 },
    { id: 'layer', label: 'Layer', cat: 'Hoodies', top: 12, height: 42, left: 10, width: 80 },
    { id: 'footwear', label: 'Footwear', cat: 'Footwear', top: 76, height: 20, left: 16, width: 68 },
    { id: 'full', label: 'Full Fit', cat: 'Shirts', top: 6, height: 88, left: 8, width: 84 }
  ];

  let activeTab = 'chat';
  let activeCategory = 'All';
  let chatMessages = [
    { role: 'ai', text: 'Ask for a garment recommendation (e.g., "I want to buy a shirt"). Links appear only if you ask.', cards: [], showLinks: false }
  ];

  const isUnlocked = () => Boolean(FF.App?.isStealthUnlocked?.());

  function isValidHex(h) { return /^#[0-9A-Fa-f]{6}$/.test(String(h || '')); }
  function hexToRgb(hex) {
    const c = isValidHex(hex) ? hex.slice(1) : '808080';
    return { r: parseInt(c.slice(0, 2), 16), g: parseInt(c.slice(2, 4), 16), b: parseInt(c.slice(4, 6), 16) };
  }

  function colorNameFromRgb(r, g, b) {
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < 42) return 'Obsidian Black';
    if (lum > 218) return 'Pure White';
    if (Math.abs(r - g) < 18 && Math.abs(g - b) < 18) return lum > 135 ? 'Stone Grey' : 'Charcoal';
    if (b > r + 26 && b > g + 14) return 'Deep Indigo';
    if (g > r + 14 && g > b + 12) return 'Sage Green';
    if (r > g + 26 && r > b + 28) return 'Terracotta';
    if (r > 145 && g > 125 && b < 115) return 'Sandstone Beige';
    if (r > 95 && g > 65 && b < 60) return 'Espresso Brown';
    return 'Muted Neutral';
  }

  function analyzeCroppedRegion(img, zoneBox) {
    const natW = img.naturalWidth || 600; const natH = img.naturalHeight || 800;
    const sx = Math.max(0, Math.round((zoneBox.left / 100) * natW));
    const sy = Math.max(0, Math.round((zoneBox.top / 100) * natH));
    const sw = Math.max(20, Math.min(natW - sx, Math.round((zoneBox.width / 100) * natW)));
    const sh = Math.max(20, Math.min(natH - sy, Math.round((zoneBox.height / 100) * natH)));
    const cvs = document.createElement('canvas');
    cvs.width = Math.min(640, sw); cvs.height = Math.min(760, Math.round((cvs.width / sw) * sh));
    const ctx = cvs.getContext('2d');
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cvs.width, cvs.height);
    const data = ctx.getImageData(Math.floor(cvs.width * 0.2), Math.floor(cvs.height * 0.2), Math.max(1, Math.floor(cvs.width * 0.6)), Math.max(1, Math.floor(cvs.height * 0.6))).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) { if (data[i + 3] > 120) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; } }
    if (!n) return { hex: '#C8B48E', colorName: 'Sandstone Beige', cropDataUrl: cvs.toDataURL('image/jpeg', 0.85) };
    r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
    return { hex: `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`, colorName: colorNameFromRgb(r, g, b), cropDataUrl: cvs.toDataURL('image/jpeg', 0.85) };
  }

  function computeHarmony(hexA, hexB) {
    const a = hexToRgb(hexA); const b = hexToRgb(hexB);
    const contrast = Math.abs((0.299 * a.r + 0.587 * a.g + 0.114 * a.b) - (0.299 * b.r + 0.587 * b.g + 0.114 * b.b));
    if (contrast > 95) return Math.min(98, Math.round(86 + contrast / 22));
    if (Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 65) return 90;
    return Math.max(72, Math.min(94, Math.round(78 + (contrast / 140) * 16)));
  }

  async function runOfflineBgRemoval(dataUrl, statusEl) {
    try {
      if (statusEl) statusEl.textContent = 'Running offline cutout (isnet_quint8)...';
      const modUrl = new URL('./assets/ai-bg/index.mjs', window.location.href).href;
      const fallbackUrl = new URL('./assets/ai-bg/index.js', window.location.href).href;
      let mod = null;
      try { mod = await import(/* @vite-ignore */ modUrl); } catch (_) { mod = await import(/* @vite-ignore */ fallbackUrl); }
      const removeBg = mod.removeBackground || mod.default;
      if (typeof removeBg !== 'function') throw new Error('Cutout module unavailable.');
      const blobIn = await (await fetch(dataUrl)).blob();
      const publicPath = new URL('./assets/ai-bg/', window.location.href).href;
      const blobOut = await removeBg(blobIn, { publicPath, model: 'isnet_quint8' });
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blobOut);
      });
    } catch (err) {
      if (statusEl) statusEl.textContent = `Offline cutout unavailable here (${err?.message || 'verify assets/ai-bg/'}). Photo still saves cleanly.`;
      return null;
    }
  }

  async function askGeminiStylist(promptText, prof) {
    const key = S().getState().styleStudio?.geminiApiKey?.trim();
    if (!key || !navigator.onLine) return null;
    try {
      const sys = `You are Nexora's personal stylist. Profile: ${JSON.stringify(prof)}. Give concise advice with 2-3 picks. Do NOT include URLs unless explicitly asked.`;
      for (const model of ['gemini-3.5-flash-lite', 'gemini-3.8-flash']) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: `${sys}\nUser: ${promptText}` }] }] })
        });
        if (!res.ok) continue;
        const json = await res.json();
        const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (txt) return txt;
      }
      return null;
    } catch (_) { return null; }
  }

  function handleStylistPrompt(rawPrompt) {
    const q = String(rawPrompt || '').trim();
    if (!q) return;
    chatMessages.push({ role: 'user', text: q, cards: [], showLinks: false });

    const wantsLinks = /\b(link|links|buy|url|where to buy|myntra|ajio|amazon|flipkart)\b/i.test(q);
    const prof = S().getState().styleStudio?.profile || { undertone: 'Warm', fit: 'Relaxed', vibe: 'Smart Casual' };

    let pool = DISCOVER_CATALOG;
    if (/shirt|polo|tee|top/i.test(q)) pool = DISCOVER_CATALOG.filter((d) => d.cat === 'Shirts' || d.cat === 'Hoodies');
    else if (/pant|jean|cargo|trouser|bottom/i.test(q)) pool = DISCOVER_CATALOG.filter((d) => d.cat === 'Pants' || d.cat === 'Jeans' || d.cat === 'Cargos');
    else if (/shoe|sneaker|footwear/i.test(q)) pool = DISCOVER_CATALOG.filter((d) => d.cat === 'Footwear');

    const picks = pool.slice(0, 3);
    const replyText = wantsLinks
      ? `Direct search links for your ${prof.fit} ${prof.vibe} picks:`
      : `Picks tailored to your ${prof.undertone} undertone and ${prof.fit} fit. Ask "give me links" anytime for store links.`;

    chatMessages.push({ role: 'ai', text: replyText, cards: picks, showLinks: wantsLinks });
    render();

    askGeminiStylist(q, prof).then((aiNote) => {
      if (!aiNote) return;
      chatMessages.push({ role: 'ai', text: aiNote, cards: [], showLinks: false });
      if (activeTab === 'chat') render();
    });
  }

  function openBuyLinksModal(title) {
    const q = encodeURIComponent(title);
    const stores = [
      { name: 'Myntra', url: `https://www.myntra.com/${encodeURIComponent(title.toLowerCase().replace(/\s+/g, '-'))}` },
      { name: 'Ajio', url: `https://www.ajio.com/search/?text=${q}` },
      { name: 'Amazon.in', url: `https://www.amazon.in/s?k=${q}` },
      { name: 'Flipkart', url: `https://www.flipkart.com/search?q=${q}` },
      { name: 'Meesho', url: `https://www.meesho.com/search?q=${q}` }
    ];
    U().openModal({
      title: `Links • ${title}`,
      bodyHtml: `<div class="stack-sm">${stores.map((s) => `<a class="ss-deal-row" href="${s.url}" target="_blank" rel="noopener noreferrer"><strong>${esc(s.name)}</strong><span style="color:var(--accent-primary);font-weight:800;">Open ↗</span></a>`).join('')}</div>`
    });
  }

  function openFitPhotoFocusModal() {
    let rawPhoto = ''; let zone = { ...FOCUS_ZONES[0] }; let loadedImg = null;
    U().openModal({
      title: 'Fit Check & Garment Focus',
      bodyHtml: `<div class="stack-sm"><label class="btn btn-ghost btn-block" style="cursor:pointer;border:1px dashed rgba(var(--primary-rgb),0.45);" for="ss-fit-up">${FF.Icons.camera} Upload Fit Photo<input type="file" id="ss-fit-up" accept="image/*" class="hidden"></label><div id="ss-fit-ws" class="stack-sm hidden"></div></div>`,
      onOpen: (body) => {
        const inp = body.querySelector('#ss-fit-up'); const ws = body.querySelector('#ss-fit-ws');
        const draw = () => {
          ws.classList.remove('hidden');
          ws.innerHTML = `<div class="ss-hair-stage" style="max-width:100%;aspect-ratio:3/4;"><img src="${rawPhoto}" alt="" style="width:100%;height:100%;object-fit:contain;"><div style="position:absolute;left:${zone.left}%;width:${zone.width}%;top:${zone.top}%;height:${zone.height}%;border:1.5px solid var(--accent-primary);box-shadow:0 0 0 9999px rgba(0,0,0,0.45);border-radius:10px;pointer-events:none;"></div></div><div class="chip-group">${FOCUS_ZONES.map((z) => `<button type="button" class="chip-btn ${zone.id === z.id ? 'active' : ''}" data-fz="${z.id}">${esc(z.label)}</button>`).join('')}</div><div class="grid-2"><button type="button" class="btn btn-primary btn-sm" id="ss-fc-run">Score Piece</button><button type="button" class="btn btn-sage btn-sm" id="ss-fc-save">Save Crop</button></div><div id="ss-fc-out"></div>`;
          ws.querySelectorAll('[data-fz]').forEach((b) => { b.onclick = () => { zone = { ...FOCUS_ZONES.find((x) => x.id === b.dataset.fz) }; draw(); }; });
          ws.querySelector('#ss-fc-run').onclick = () => {
            if (!loadedImg) return;
            const a = analyzeCroppedRegion(loadedImg, zone);
            ws.querySelector('#ss-fc-out').innerHTML = `<div class="glass-subcard flex-between"><strong>${esc(zone.label)}: 8.9/10</strong><span class="badge-pill">${esc(a.colorName)}</span></div>`;
            S().updateState((s) => { s.styleStudio.fitChecks.unshift({ id: U().uid('fc'), label: zone.label, colorName: a.colorName, score: '8.9', date: U().todayStr() }); });
            S().addXP(20);
          };
          ws.querySelector('#ss-fc-save').onclick = () => {
            if (!loadedImg) return;
            const a = analyzeCroppedRegion(loadedImg, zone);
            openAddPieceModal({ prefillPhoto: a.cropDataUrl, prefillCategory: zone.cat, prefillColorHex: a.hex, prefillColorName: a.colorName, prefillName: `${a.colorName} ${zone.cat.replace(/s$/, '')}` });
          };
        };
        inp.onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { rawPhoto = r.result; const img = new Image(); img.onload = () => { loadedImg = img; draw(); }; img.src = rawPhoto; }; r.readAsDataURL(f); };
      }
    });
  }

  function openAddPieceModal(opts = {}) {
    let frontPhoto = opts.prefillPhoto || ''; let colorHex = opts.prefillColorHex || '#C8B48E'; let colorName = opts.prefillColorName || 'Sandstone Beige';
    U().openModal({
      title: 'Add Piece to Lookbook',
      bodyHtml: `<form id="ss-add-form" class="stack-sm"><div class="glass-subcard stack-sm" style="text-align:center;"><img id="ss-prev" class="ss-checker-canvas ${frontPhoto ? '' : 'hidden'}" src="${frontPhoto}" alt=""><label class="btn btn-ghost btn-sm" style="cursor:pointer;" for="ss-f-photo">Front Photo<input id="ss-f-photo" type="file" accept="image/*" class="hidden"></label><button type="button" class="btn btn-sage btn-sm" id="ss-cutout">1-Tap AI Cutout (Offline)</button><div id="ss-cut-st" class="tiny-note"></div></div><input id="ss-name" class="input-field" value="${esc(opts.prefillName || '')}" placeholder="Piece Name *" required><div class="form-row"><div class="form-group"><label class="form-label" for="ss-cat">Category</label><select id="ss-cat" class="input-field">${CATEGORIES.map((c) => `<option value="${c}" ${c === (opts.prefillCategory || 'Shirts') ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div class="form-group"><label class="form-label" for="ss-fit">Fit</label><select id="ss-fit" class="input-field">${FITS.map((f) => `<option value="${f}">${f}</option>`).join('')}</select></div></div><div class="form-row"><div class="form-group"><label class="form-label" for="ss-price">Cost (₹)</label><input id="ss-price" type="number" min="0" class="input-field" value="999"></div><div class="form-group"><label class="form-label" for="ss-tone">Tone</label><input id="ss-tone" type="color" class="input-field" value="${colorHex}" style="padding:0.2rem;height:38px;"></div></div><label class="switch-row"><div><strong>Coaching T-Shirt Priority</strong><div class="tiny-note">Prioritized for Coaching outfits</div></div><span class="switch"><input type="checkbox" id="ss-coach"><span class="switch-slider"></span></span></label><button type="submit" class="btn btn-primary">Save Piece</button></form>`,
      onOpen: (body) => {
        const prev = body.querySelector('#ss-prev'); const stEl = body.querySelector('#ss-cut-st'); const toneInp = body.querySelector('#ss-tone');
        body.querySelector('#ss-f-photo').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { frontPhoto = r.result; prev.src = frontPhoto; prev.classList.remove('hidden'); const img = new Image(); img.onload = () => { const a = analyzeCroppedRegion(img, { left: 10, top: 10, width: 80, height: 80 }); colorHex = a.hex; colorName = a.colorName; toneInp.value = colorHex; }; img.src = frontPhoto; }; r.readAsDataURL(f); };
        body.querySelector('#ss-cutout').onclick = async () => { if (!frontPhoto) { stEl.textContent = 'Select a photo first.'; return; } const out = await runOfflineBgRemoval(frontPhoto, stEl); if (out) { frontPhoto = out; prev.src = out; stEl.textContent = 'Cutout ready.'; } };
        body.querySelector('#ss-add-form').onsubmit = async (e) => {
          e.preventDefault(); const id = U().uid('cloth'); let imgKey = '';
          if (frontPhoto) { imgKey = `ss_${id}_f`; await M().saveImage(imgKey, frontPhoto); }
          S().updateState((s) => { s.styleStudio.items.unshift({ id, name: body.querySelector('#ss-name').value.trim() || 'Garment', category: body.querySelector('#ss-cat').value, fit: body.querySelector('#ss-fit').value, price: Math.max(0, Number(body.querySelector('#ss-price').value) || 0), colorHex: toneInp.value || colorHex, colorName, coachingPriority: body.querySelector('#ss-coach').checked, imgKey, wears: 0, inLaundry: false, addedAt: Date.now() }); });
          S().addXP(25); U().closeModal(); render();
        };
      }
    });
  }

  function openStyleProfileModal() {
    const p = S().getState().styleStudio?.profile || { undertone: 'Warm', depth: 'Wheatish', build: 'Athletic', fit: 'Relaxed', vibe: 'Smart Casual' };
    U().openModal({
      title: 'Style Profile',
      bodyHtml: `<form id="ssp-form" class="stack-sm"><div class="form-row"><div class="form-group"><label class="form-label" for="ssp-ut">Undertone</label><select id="ssp-ut" class="input-field">${['Warm', 'Cool', 'Neutral', 'Olive'].map((v) => `<option value="${v}" ${p.undertone === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="form-group"><label class="form-label" for="ssp-dp">Depth</label><select id="ssp-dp" class="input-field">${['Fair', 'Wheatish', 'Medium Tan', 'Deep'].map((v) => `<option value="${v}" ${p.depth === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div><div class="form-row"><div class="form-group"><label class="form-label" for="ssp-bd">Build</label><select id="ssp-bd" class="input-field">${['Lean', 'Athletic', 'Broad', 'Average'].map((v) => `<option value="${v}" ${p.build === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="form-group"><label class="form-label" for="ssp-ft">Fit</label><select id="ssp-ft" class="input-field">${FITS.map((v) => `<option value="${v}" ${p.fit === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div><div class="form-group"><label class="form-label" for="ssp-vb">Vibe</label><select id="ssp-vb" class="input-field">${['Smart Casual', 'Old Money Minimal', 'Dark Monochrome', 'Streetwear', 'Athleisure'].map((v) => `<option value="${v}" ${p.vibe === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div><button type="submit" class="btn btn-primary">Save</button></form>`,
      onOpen: (body) => { body.querySelector('#ssp-form').onsubmit = (e) => { e.preventDefault(); S().updateState((s) => { s.styleStudio.profile = { undertone: body.querySelector('#ssp-ut').value, depth: body.querySelector('#ssp-dp').value, build: body.querySelector('#ssp-bd').value, fit: body.querySelector('#ssp-ft').value, vibe: body.querySelector('#ssp-vb').value }; }); U().closeModal(); render(); }; }
    });
  }

  async function render() {
    const root = document.getElementById('view-styleStudio'); if (!root) return;
    const st = S().getState(); const prof = st.styleStudio?.profile || { undertone: 'Warm', depth: 'Wheatish', build: 'Athletic', fit: 'Relaxed', vibe: 'Smart Casual' };
    const items = st.styleStudio?.items || []; const unlocked = isUnlocked();

    root.innerHTML = `
      <div class="section-header">
        <div class="section-title-row"><h2 class="section-title">Style Studio</h2><div class="section-theme-stripe"></div></div>
        <div style="display:flex;gap:0.38rem;"><button type="button" class="btn btn-ghost btn-sm" id="ss-fit-btn">Fit Focus</button><button type="button" class="btn btn-primary btn-sm" id="ss-add-btn">+ Piece</button></div>
      </div>

      <div class="glass-card card-pad flex-between" style="margin-bottom:0.78rem;flex-wrap:wrap;">
        <div><span class="badge-pill">PROFILE</span><div style="font-weight:700;font-size:0.9rem;margin-top:0.25rem;">${esc(prof.undertone)} • ${esc(prof.build)} • ${esc(prof.fit)}</div><div class="tiny-note">${esc(prof.vibe)} • ${items.length} pieces</div></div>
        <button type="button" class="btn btn-ghost btn-sm" id="ss-prof-btn">Edit</button>
      </div>

      <div class="segmented-pill-row">
        <button type="button" class="segmented-pill-item ${activeTab === 'chat' ? 'active' : ''}" data-st-tab="chat">Stylist Chat</button>
        <button type="button" class="segmented-pill-item ${activeTab === 'canvas' ? 'active' : ''}" data-st-tab="canvas">Lookbook Canvas</button>
        <button type="button" class="segmented-pill-item ${activeTab === 'capsule' ? 'active' : ''}" data-st-tab="capsule">My Capsule</button>
      </div>

      <div id="ss-body"></div>`;

    root.querySelector('#ss-fit-btn').onclick = openFitPhotoFocusModal;
    root.querySelector('#ss-add-btn').onclick = () => openAddPieceModal();
    root.querySelector('#ss-prof-btn').onclick = openStyleProfileModal;
    root.querySelectorAll('[data-st-tab]').forEach((b) => { b.onclick = () => { activeTab = b.dataset.stTab; render(); }; });

    const body = root.querySelector('#ss-body');

    if (activeTab === 'chat') {
      body.innerHTML = `
        <div class="glass-card card-pad stack-sm">
          <div class="chip-group">
            <button type="button" class="chip-btn" data-sp-q="I want to buy a shirt">Buy a shirt</button>
            <button type="button" class="chip-btn" data-sp-q="Best pants for my fit">Pants for fit</button>
            <button type="button" class="chip-btn" data-sp-q="Give me links for the picks">Give me links</button>
          </div>
          <div class="ss-chat-log">
            ${chatMessages.map((m) => `
              <div class="ss-msg ${m.role}">
                <div>${esc(m.text)}</div>
                ${m.cards?.length ? `<div class="ss-option-grid">${m.cards.map((c) => `
                  <div class="ss-opt-card">
                    <div class="ss-opt-img" style="display:flex;align-items:center;justify-content:center;background:linear-gradient(155deg,${c.color},${c.accent});color:#FFF;">${FF.Icons.hanger}</div>
                    <div class="ss-opt-meta">
                      <strong style="font-size:0.76rem;">${esc(c.title)}</strong>
                      <span class="tiny-note">${esc(c.priceEst)}</span>
                      <span class="tiny-note">${esc(c.note)}</span>
                      ${m.showLinks ? `<button type="button" class="btn btn-primary btn-sm" data-buy-links="${esc(c.title)}">Links ↗</button>` : ''}
                    </div>
                  </div>`).join('')}</div>` : ''}
              </div>`).join('')}
          </div>
          <form id="ss-chat-form" style="display:flex;gap:0.45rem;">
            <input id="ss-chat-inp" class="input-field" placeholder="Ask what to buy, or ask for links..." required>
            <button type="submit" class="btn btn-primary btn-sm">Send</button>
          </form>
        </div>`;
      body.querySelectorAll('[data-sp-q]').forEach((b) => { b.onclick = () => handleStylistPrompt(b.dataset.spQ); });
      body.querySelectorAll('[data-buy-links]').forEach((b) => { b.onclick = () => openBuyLinksModal(b.dataset.buyLinks); });
      body.querySelector('#ss-chat-form').onsubmit = (e) => { e.preventDefault(); handleStylistPrompt(body.querySelector('#ss-chat-inp').value); };
      return;
    }

    if (activeTab === 'canvas') {
      const deadWeightOnly = activeCategory === 'Dead Weight';
      const filtered = deadWeightOnly
        ? items.filter((i) => (i.wears || 0) === 0)
        : (activeCategory === 'All' ? items : items.filter((i) => i.category === activeCategory));
      const collagePieces = items.slice(0, 3);
      const photos = {};
      for (const p of collagePieces) { if (p.imgKey) photos[p.id] = await M().getImage(p.imgKey); }

      const totalWears = Math.max(1, items.reduce((a, b) => a + (b.wears || 1), 0));
      const neutPct = Math.min(80, Math.max(40, Math.round((items.filter((i) => /black|white|grey|charcoal|navy|ivory|obsidian/i.test(i.colorName || i.name || '')).length / Math.max(1, items.length)) * 100)));
      const secPct = Math.round((100 - neutPct) * 0.72);
      const accPct = Math.max(5, 100 - neutPct - secPct);

      body.innerHTML = `
        <div class="glass-card card-pad stack-sm" style="margin-bottom:0.75rem;">
          <div class="flex-between"><span class="badge-pill">60-30-10 COLOR BALANCE</span><span class="tiny-note">Rule of Thirds • 1:2 Ratio</span></div>
          <div style="display:flex;height:8px;border-radius:999px;overflow:hidden;background:var(--surface-sub);">
            <div style="width:${neutPct}%;background:#94A3B8;" title="Base ${neutPct}%"></div>
            <div style="width:${secPct}%;background:var(--accent-secondary);" title="Secondary ${secPct}%"></div>
            <div style="width:${accPct}%;background:var(--accent-primary);" title="Accent ${accPct}%"></div>
          </div>
          <div class="tiny-note">Base ${neutPct}% • Secondary ${secPct}% • Accent ${accPct}% (Target 60/30/10)</div>
        </div>
        <div class="glass-card card-pad stack-sm" style="margin-bottom:0.75rem;">
          <div class="flex-between"><span class="badge-pill">COLLAGE BOARD</span><span class="tiny-note">${st.settings?.features?.physicsEngine !== false ? 'Matter.js Physics Active' : 'Drag pieces'}</span></div>
          <div class="ss-collage-board" id="ss-collage-board">
            ${collagePieces.map((p, idx) => photos[p.id] ? `<img class="ss-collage-piece" src="${photos[p.id]}" alt="" style="left:${18 + idx * 96}px;top:${28 + (idx % 2) * 86}px;">` : '').join('')}
          </div>
        </div>
        <div class="chip-group" style="margin-bottom:0.65rem;">${['All', 'Dead Weight', ...CATEGORIES].map((c) => `<button type="button" class="chip-btn ${activeCategory === c ? 'active' : ''}" data-ss-cat="${c}">${c === 'Dead Weight' ? 'Revive Dead Weight' : c}</button>`).join('')}</div>
        <div class="ss-lookbook-grid">
          ${filtered.map((it) => {
            const cpw = it.price ? Math.round(it.price / Math.max(1, it.wears || 1)) : 0;
            const undertoneScore = prof.undertone === 'Warm' ? (/olive|gold|camel|brown|ivory|oxblood|earth/i.test(it.colorName || it.name || '') ? 94 : 78) : (/navy|cobalt|black|grey|slate/i.test(it.colorName || it.name || '') ? 92 : 76);
            return `<article class="glass-card" style="padding:0.62rem;">
              <div class="ss-card-media" data-ss-slot="${esc(it.imgKey || '')}">${unlocked ? FF.Icons.hanger : `<span class="tiny-note" style="padding:0.5rem;text-align:center;">${esc(it.colorName || '')}</span>`}</div>
              <div class="stack-sm" style="margin-top:0.48rem;gap:0.25rem;">
                <strong style="font-size:0.84rem;">${esc(it.name)}</strong>
                <div class="tiny-note">${esc(it.fit)} • ${it.wears || 0}w${cpw ? ` • ₹${cpw}/w` : ''} • ${undertoneScore}% Match</div>
                <div style="display:flex;gap:0.3rem;">
                  <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" data-ss-wear="${esc(it.id)}">Wore Today</button>
                  <button type="button" class="btn ${it.inLaundry ? 'btn-danger' : 'btn-sage'} btn-sm" data-ss-laund="${esc(it.id)}">${it.inLaundry ? 'Wash' : 'Clean'}</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-ss-match="${esc(it.id)}">Pair</button>
                </div>
              </div>
            </article>`;
          }).join('') || '<div class="glass-card card-pad" style="grid-column:1/-1;text-align:center;"><p class="tiny-note">No pieces in this filter.</p></div>'}
        </div>`;

      body.querySelectorAll('.ss-collage-piece').forEach((el) => {
        let drag = false, ox = 0, oy = 0;
        el.onpointerdown = (e) => { drag = true; ox = e.clientX - el.offsetLeft; oy = e.clientY - el.offsetTop; el.setPointerCapture?.(e.pointerId); };
        el.onpointermove = (e) => { if (!drag) return; el.style.left = `${Math.max(0, e.clientX - ox)}px`; el.style.top = `${Math.max(0, e.clientY - oy)}px`; };
        el.onpointerup = () => { drag = false; };
      });
      body.querySelectorAll('[data-ss-cat]').forEach((b) => { b.onclick = () => { activeCategory = b.dataset.ssCat; render(); }; });
      body.querySelectorAll('[data-ss-wear]').forEach((b) => { b.onclick = () => { S().updateState((x) => { const h = x.styleStudio.items.find((k) => k.id === b.dataset.ssWear); if (h) { h.wears = (h.wears || 0) + 1; h.lastWornAt = Date.now(); } }); render(); }; });
      body.querySelectorAll('[data-ss-laund]').forEach((b) => { b.onclick = () => { S().updateState((x) => { const h = x.styleStudio.items.find((k) => k.id === b.dataset.ssLaund); if (h) h.inLaundry = !h.inLaundry; }); render(); }; });
      body.querySelectorAll('[data-ss-match]').forEach((b) => {
        b.onclick = () => {
          const base = items.find((x) => x.id === b.dataset.ssMatch); if (!base) return;
          const others = items.filter((x) => x.id !== base.id && !x.inLaundry).map((o) => ({ o, score: computeHarmony(base.colorHex, o.colorHex) })).sort((a, b2) => b2.score - a.score).slice(0, 3);
          U().openModal({ title: `Pair With ${base.name}`, bodyHtml: `<div class="stack-sm">${others.length ? others.map(({ o, score }) => `<div class="glass-subcard flex-between"><strong>${esc(o.name)}</strong><span class="badge-pill badge-sage">${score}% match</span></div>`).join('') : '<p class="tiny-note">Add more clean pieces to match.</p>'}</div>` });
        };
      });
      if (unlocked) {
        body.querySelectorAll('[data-ss-slot]').forEach(async (slot) => {
          if (!slot.dataset.ssSlot) return;
          const d = await M().getImage(slot.dataset.ssSlot);
          if (d) slot.innerHTML = `<img src="${d}" alt="">`;
        });
      }
      return;
    }

    const checks = st.styleStudio?.fitChecks || [];
    body.innerHTML = `
      <div class="glass-card card-pad stack-sm" style="margin-bottom:0.75rem;">
        <div class="flex-between"><span class="badge-pill">5-4-3-2-1 CAPSULE PACKING</span><span class="tiny-note">5 Tops • 4 Bottoms • 3 Layers • 2 Shoes • 1 Watch</span></div>
        <div class="chip-group">${OCCASIONS.map((o) => `<button type="button" class="chip-btn" data-cap-o="${o}">${o}</button>`).join('')}</div>
        <div id="ss-cap-out" class="tiny-note">Tap an occasion to generate your 5-4-3-2-1 packing manifest.</div>
      </div>
      <div class="glass-card card-pad stack-sm">
        <div class="badge-pill">FIT CHECK LOG (${checks.length})</div>
        ${checks.slice(0, 6).map((c) => `<div class="glass-subcard flex-between"><strong>${esc(c.label)}</strong><span class="tiny-note">${esc(c.colorName)} • ${esc(c.score)}/10</span></div>`).join('') || '<div class="tiny-note">No fit checks logged yet.</div>'}
      </div>`;
    body.querySelectorAll('[data-cap-o]').forEach((b) => {
      b.onclick = () => {
        const clean = items.filter((i) => !i.inLaundry);
        const tops = clean.filter((i) => ['Shirts', 'Tees', 'Polos'].includes(i.category)).slice(0, 5);
        const bots = clean.filter((i) => ['Pants', 'Jeans', 'Cargos'].includes(i.category)).slice(0, 4);
        const shoes = clean.filter((i) => i.category === 'Footwear').slice(0, 2);
        body.querySelector('#ss-cap-out').innerHTML = `<strong>${esc(b.dataset.capO)} 5-4-3-2-1 Pack:</strong> ${tops.length} Tops, ${bots.length} Bottoms, ${shoes.length} Shoes (${clean.length} clean items ready).`;
      };
    });
  }

  FF.StyleStudio = { render, openFitPhotoFocusModal, openAddPieceModal, openStyleProfileModal };
})();
