/**
 * Focusflow/js/icons.js — Nexora V10.18 Ultra-Minimalist App Icons & Realistic Theme Material Defs
 * • Pure 1.6px architectural linework for Home, Schedule, Study, Fitness, Settings, etc. (zero bulky boxes)
 * • Shared photorealistic <defs> mounted once in document.body for 20 Worlds theme crests
 */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  function ensureSharedDefs() {
    if (document.getElementById('nx-hw-shared-defs')) return;
    const mount = () => {
      if (document.getElementById('nx-hw-shared-defs') || !document.body) return;
      const wrap = document.createElement('div');
      wrap.id = 'nx-hw-shared-defs';
      wrap.setAttribute('aria-hidden', 'true');
      wrap.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none;left:-9999px;top:-9999px;';
      wrap.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" viewBox="0 0 48 48">
          <defs>
            <linearGradient id="nxg-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#FFF7E2"/>
              <stop offset="28%" stop-color="#E2C78E"/>
              <stop offset="68%" stop-color="#9A763D"/>
              <stop offset="100%" stop-color="#4A3617"/>
            </linearGradient>
            <linearGradient id="nxg-gold-v" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FCEFD4"/>
              <stop offset="50%" stop-color="#C2A066"/>
              <stop offset="100%" stop-color="#463317"/>
            </linearGradient>
            <linearGradient id="nxg-brass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#F7E8C2"/>
              <stop offset="45%" stop-color="#BA934F"/>
              <stop offset="100%" stop-color="#3F2F14"/>
            </linearGradient>
            <linearGradient id="nxg-steel" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#FFFFFF"/>
              <stop offset="30%" stop-color="#CBD5E1"/>
              <stop offset="68%" stop-color="#64748B"/>
              <stop offset="100%" stop-color="#1E293B"/>
            </linearGradient>
            <linearGradient id="nxg-darkmetal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#586377"/>
              <stop offset="46%" stop-color="#1C212C"/>
              <stop offset="100%" stop-color="#07090D"/>
            </linearGradient>
            <linearGradient id="nxg-emerald" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#D1FAE5"/>
              <stop offset="42%" stop-color="#34A87F"/>
              <stop offset="100%" stop-color="#0B2E22"/>
            </linearGradient>
            <linearGradient id="nxg-crimson" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#FECACA"/>
              <stop offset="38%" stop-color="#DC2626"/>
              <stop offset="100%" stop-color="#4A0808"/>
            </linearGradient>
            <linearGradient id="nxg-cyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#F0F9FF"/>
              <stop offset="45%" stop-color="#38BDF8"/>
              <stop offset="100%" stop-color="#064E78"/>
            </linearGradient>
            <linearGradient id="nxg-violet" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#EDE9FE"/>
              <stop offset="48%" stop-color="#8B5CF6"/>
              <stop offset="100%" stop-color="#310657"/>
            </linearGradient>
            <linearGradient id="nxg-amber" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#FEF3C7"/>
              <stop offset="45%" stop-color="#EA8B26"/>
              <stop offset="100%" stop-color="#612507"/>
            </linearGradient>
            <radialGradient id="nxg-orb-earth" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stop-color="#BAE6FD"/>
              <stop offset="32%" stop-color="#2563EB"/>
              <stop offset="68%" stop-color="#0F172A"/>
              <stop offset="100%" stop-color="#020408"/>
            </radialGradient>
            <radialGradient id="nxg-drop" cx="30%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#FFFFFF"/>
              <stop offset="20%" stop-color="#94A3B8"/>
              <stop offset="56%" stop-color="#1E2430"/>
              <stop offset="86%" stop-color="#040507"/>
              <stop offset="100%" stop-color="#CBD5E1"/>
            </radialGradient>
            <radialGradient id="nxg-lens" cx="36%" cy="34%" r="64%">
              <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.70"/>
              <stop offset="42%" stop-color="#312E81" stop-opacity="0.90"/>
              <stop offset="78%" stop-color="#090B12"/>
              <stop offset="100%" stop-color="#020305"/>
            </radialGradient>
            <radialGradient id="nxg-ruby-glass" cx="38%" cy="34%" r="65%">
              <stop offset="0%" stop-color="#FCA5A5" stop-opacity="0.62"/>
              <stop offset="48%" stop-color="#991B1B" stop-opacity="0.86"/>
              <stop offset="100%" stop-color="#090608"/>
            </radialGradient>
            <radialGradient id="nxg-nixie-glow" cx="50%" cy="54%" r="54%">
              <stop offset="0%" stop-color="#FDBA74" stop-opacity="0.78"/>
              <stop offset="48%" stop-color="#EA580C" stop-opacity="0.32"/>
              <stop offset="100%" stop-color="#18100C" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="nxg-silk-bg" cx="50%" cy="50%" r="54%">
              <stop offset="0%" stop-color="#7F1D1D" stop-opacity="0.55"/>
              <stop offset="65%" stop-color="#1E1018" stop-opacity="0.35"/>
              <stop offset="100%" stop-color="#090A0D" stop-opacity="0"/>
            </radialGradient>
            <pattern id="nxg-carbon" width="4" height="4" patternUnits="userSpaceOnUse">
              <rect width="4" height="4" fill="#0F1116"/>
              <path d="M0 0h2v2H0zM2 2h2v2H2z" fill="#252A36"/>
              <path d="M2 0h2v2H2z" fill="#171B23"/>
            </pattern>
            <pattern id="nxg-damascus" width="10" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
              <rect width="10" height="6" fill="#334155"/>
              <path d="M0 2Q5 0 10 2M0 5Q5 3 10 5" fill="none" stroke="#CBD5E1" stroke-width="0.9"/>
              <path d="M0 3.5Q5 5.5 10 3.5" fill="none" stroke="#0F172A" stroke-width="0.9"/>
            </pattern>
          </defs>
        </svg>`;
      document.body.appendChild(wrap);
    };
    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount, { once: true });
  }

  ensureSharedDefs();

  const min = (body, sz = 20) =>
    `<svg class="nx-hw-svg nx-min-svg" viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  const micro = (body, sz = 16) =>
    `<svg class="nx-micro-svg" viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  FF.Icons = {
    ensureSharedDefs,

    /* Ultra-Minimalist Geometric Navigation & UI Icons */
    home: min('<path d="M3.5 10.5L12 3.5l8.5 7"/><path d="M5.5 9.5V19.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/>'),
    timetable: min('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v3.5M16 3v3.5M3.5 10h17"/>'),
    study: min('<path d="M2.5 5h6.5a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H2.5zM21.5 5H15a3 3 0 0 0-3 3v12a2.5 2.5 0 0 1 2.5-2.5h7z"/>'),
    studyTracker: min('<rect x="4.5" y="3.5" width="15" height="17" rx="2.5"/><path d="M8.5 8.5h7M8.5 12.5h4.5M14.5 16.5l1.5 1.5 2.5-3"/>'),
    fitness: min('<path d="M6.5 7.5v9M17.5 7.5v9M3.5 10v4M20.5 10v4M6.5 12h11"/>'),
    habits: min('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.3 2.3 4.7-5"/>'),
    styleStudio: min('<path d="M12 6.5a2 2 0 1 0-2-2"/><path d="M12 6.5v2L3.8 15.8a1.4 1.4 0 0 0 .9 2.5h14.6a1.4 1.4 0 0 0 .9-2.5L12 8.5z"/>'),
    hanger: min('<path d="M12 6.5a2 2 0 1 0-2-2"/><path d="M12 6.5v2L3.8 15.8a1.4 1.4 0 0 0 .9 2.5h14.6a1.4 1.4 0 0 0 .9-2.5L12 8.5z"/>'),
    analytics: min('<path d="M4.5 20h15M7 20v-6M12 20V9M17 20V4.5"/>'),
    settings: min('<circle cx="12" cy="12" r="2.8"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
    more: min('<circle cx="5.5" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.25" fill="currentColor" stroke="none"/>'),

    /* Header & Settings Minimal Line Icons */
    search: min('<circle cx="11" cy="11" r="6.5"/><path d="M19.5 19.5l-3.6-3.6"/>', 17),
    edit: min('<path d="M11 4.5H5a2 2 0 0 0-2 2v12.5a2 2 0 0 0 2 2h12.5a2 2 0 0 0 2-2v-6"/><path d="M18 3a2 2 0 0 1 2.8 2.8L12 14.6l-3.6.8.8-3.6z"/>', 17),
    profile: min('<circle cx="12" cy="8.5" r="3.2"/><path d="M5.5 19.5c1.3-3 3.7-4.2 6.5-4.2s5.2 1.2 6.5 4.2"/>', 18),
    sparkle: min('<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8-1.8 5.2-1.8-5.2-5.2-1.8 5.2-1.8z"/>', 18),
    palette: min('<circle cx="12" cy="12" r="8.5"/><circle cx="9.5" cy="9.5" r="0.9" fill="currentColor" stroke="none"/><circle cx="14.5" cy="9.5" r="0.9" fill="currentColor" stroke="none"/><circle cx="9.5" cy="14.5" r="0.9" fill="currentColor" stroke="none"/>', 18),
    layers: min('<polygon points="12 3.5 20.5 8 12 12.5 3.5 8"/><path d="M3.5 12.5L12 17l8.5-4.5M3.5 17L12 21.5 20.5 17"/>', 18),
    font: min('<path d="M5.5 6V4.5h13V6M12 4.5v15M9 19.5h6"/>', 18),
    zap: min('<polygon points="13 2.5 4.5 13.5 11.5 13.5 10.5 21.5 19.5 10.5 12.5 10.5"/>', 18),
    bell: min('<path d="M18 8.5a6 6 0 0 0-12 0c0 6-2.5 8-2.5 8h17S18 14.5 18 8.5z"/><path d="M10.4 20a1.8 1.8 0 0 0 3.2 0"/>', 18),
    shield: min('<path d="M12 3.5l7.5 3v5.5c0 4.6-3.2 7.8-7.5 9.5-4.3-1.7-7.5-4.9-7.5-9.5V6.5z"/>', 18),
    lock: min('<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/>', 18),
    database: min('<ellipse cx="12" cy="6" rx="7.5" ry="2.5"/><path d="M4.5 6v12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V6M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5"/>', 18),
    book: min('<path d="M5 4.5h12a2 2 0 0 1 2 2v12.5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6A1.5 1.5 0 0 1 5 4.5z"/><path d="M8 4.5v16"/>', 18),
    camera: min('<path d="M4.5 8.5h2.8l1.6-2.3h6.2l1.6 2.3h2.8a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18v-8a1.5 1.5 0 0 1 1.5-1.5z"/><circle cx="12" cy="14" r="3"/>', 18),

    /* Crisp Micro-Control Glyphs */
    close: micro('<path d="M18 6L6 18M6 6l12 12"/>', 15),
    check: micro('<path d="M5 12.5l4.2 4.2L19 7"/>', 14),
    chevronLeft: micro('<path d="M15 18l-6-6 6-6"/>', 17),
    chevronRight: micro('<path d="M9 18l6-6-6-6"/>', 16),
    chevronDown: micro('<path d="M6 9l6 6 6-6"/>', 15),
    clock: micro('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 15),
    calendar: micro('<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 9.5h18"/>', 15),
    trash: micro('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>', 16),
    flame: micro('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>', 16),
    trophy: micro('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>', 16),
    sleep: micro('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>', 16)
  };
})();
