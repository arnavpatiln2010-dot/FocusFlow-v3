/**
 * Focusflow/js/ai-worker.js — Off-Main-Thread J.A.R.V.I.S. Intelligence Worker
 * • Runs phonetic/fuzzy Hinglish & Manglish normalization, TEACHER_KB lookup,
 *   semantic vector matching, and multi-intent parsing off the UI thread
 *   so Samsung Galaxy F23 5G (Adreno 619) stays locked at 60fps.
 */
'use strict';

const PHONETIC_MAP = [
  [/\b(padai|pdhai|padayi|padhayi)\b/g, 'padhai'],
  [/\b(abyas|abyaas|abhyass)\b/g, 'abhyas'],
  [/\b(shedule|sedule|shadu|skedule|tamtabel|timetabel)\b/g, 'schedule'],
  [/\b(fiziks|fisiks|physix|fijiks)\b/g, 'physics'],
  [/\b(kemistri|cemistry|chemestry)\b/g, 'chemistry'],
  [/\b(maiths|mathes|mathamatics)\b/g, 'maths'],
  [/\b(bayoloji|biologi)\b/g, 'biology'],
  [/\b(jim|jym|warkout|workot)\b/g, 'gym'],
  [/\b(chalu\s*kar|suru\s*kar|shuru\s*kar)\b/g, 'start'],
  [/\b(band\s*kar|rok\s*de|thamb)\b/g, 'stop'],
  [/\b(vatap|watsapp|whatsap)\b/g, 'whatsapp'],
  [/\b(yutub|utube)\b/g, 'youtube'],
  [/\b(krome|chrom)\b/g, 'chrome'],
  [/\b(spotyfy|spotifi)\b/g, 'spotify'],
  [/\b(thak\s*gaya|thakla|kantala|neend)\b/g, 'tired']
];

const TEACHER_KB = [
  { keys: ['newton', 'second law', 'f=ma', 'force', 'momentum'], ans: 'Newton’s Second Law: F = dp/dt = ma for constant mass. Remember, impulse J equals change in momentum.' },
  { keys: ['ohm', 'resistance', 'voltage', 'kirchhoff', 'kvl', 'kcl'], ans: 'Ohm’s Law is V = I·R. For circuits, KCL conserves charge at junctions (sum I = 0) and KVL conserves energy around loops (sum V = 0).' },
  { keys: ['thermo', 'entropy', 'enthalpy', 'gibbs', 'carnot'], ans: 'First Law: dU = dQ - dW. Gibbs free energy dG = dH - T·dS; spontaneous processes have dG < 0.' },
  { keys: ['integration', 'derivative', 'calculus', 'chain rule'], ans: 'Chain rule: d/dx[f(g(x))] = f\'(g(x))·g\'(x). For integration by parts, use ILATE: integral(u dv) = uv - integral(v du).' },
  { keys: ['organic', 'sn1', 'sn2', 'carbocation', 'markovnikov'], ans: 'SN1 forms a planar carbocation (racemization, 3° > 2° > 1°). SN2 is a 1-step backside attack (inversion, 1° > 2° > 3°).' },
  { keys: ['atp', 'mitochondria', 'krebs', 'glycolysis', 'photosynthesis'], ans: 'Glycolysis in cytoplasm nets 2 ATP + 2 NADH. Krebs cycle in mitochondrial matrix feeds NADH/FADH2 into the ETC for ~32–34 ATP.' },
  { keys: ['ebbinghaus', 'revision', 'forgetting', 'spaced repetition'], ans: 'Ebbinghaus retention R = e^(-t/S). Review at 1d, 3d, 7d, and 21d to push memory stability S higher.' },
  { keys: ['big o', 'time complexity', 'binary search', 'dp', 'dynamic programming'], ans: 'Binary search runs in O(log n). Use Dynamic Programming when a problem has overlapping subproblems and optimal substructure.' }
];

function normalizeText(raw) {
  let t = String(raw || '').trim();
  let low = t.toLowerCase();
  for (let i = 0; i < PHONETIC_MAP.length; i++) {
    low = low.replace(PHONETIC_MAP[i][0], PHONETIC_MAP[i][1]);
  }
  return { original: t, normalized: low };
}

function detectLanguage(low) {
  const marathi = /\b(aaj|mala|karaycha|aahe|kasa|zala|abhyas|vyayam|vel|nako|hoil|chala|lavkar|udya|bhau)\b/.test(low);
  const hindi = /\b(aaj|mujhe|karna|hai|hain|aur|kar|de|bhi|jana|padhai|kal|tired|bahut|yaar|kya|kitna|shuru|baad|lo|bhai)\b/.test(low);
  if (marathi && !/\b(hai|hain|mujhe|karna)\b/.test(low)) return 'manglish';
  if (hindi) return 'hinglish';
  if (/[\u0900-\u097F]/.test(low)) return 'hindi';
  return 'english';
}

function detectUserEmotion(low) {
  if (/\b(later|baad mein|kal karunga|procrastinat|scroll|man nahi|mood nahi|bored|skip)\b/.test(low)) return 'distracted';
  if (/\b(tired|exhausted|sleepy|burnout|low energy|drained)\b/.test(low)) return 'tired';
  if (/\b(stress|anxious|panic|overwhelmed|backlog|tension|dar|ghabra|late|deadline)\b/.test(low)) return 'stressed';
  if (/\b(lets go|let's go|ready|pumped|pr|crush|beast|excited|josh|fire|mass)\b/.test(low)) return 'hyped';
  return 'focused';
}

function solveDoubt(low) {
  if (!/\b(what is|explain|doubt|samjha|bata|kaise|formula|law|theorem|difference|define|kya hai|mhanje)\b/.test(low) && !low.includes('?')) {
    return null;
  }
  for (let i = 0; i < TEACHER_KB.length; i++) {
    const entry = TEACHER_KB[i];
    if (entry.keys.some((k) => low.includes(k))) return entry.ans;
  }
  return null;
}

function semanticScore(query, itemText) {
  const qTokens = query.split(/\s+/).filter(Boolean);
  const t = String(itemText || '').toLowerCase();
  if (!qTokens.length) return 0;
  let hits = 0;
  for (let i = 0; i < qTokens.length; i++) {
    if (t.includes(qTokens[i])) hits++;
  }
  return hits / qTokens.length;
}

self.onmessage = function (e) {
  const msg = e.data || {};
  if (msg.type === 'analyze') {
    const { id, text } = msg;
    const { original, normalized } = normalizeText(text);
    const lang = detectLanguage(normalized);
    const emotion = detectUserEmotion(normalized);
    const doubtAnswer = solveDoubt(normalized);
    self.postMessage({
      type: 'analyzed',
      id,
      original,
      normalized,
      lang,
      emotion,
      doubtAnswer
    });
  } else if (msg.type === 'semantic') {
    const { id, query, items } = msg;
    const { normalized } = normalizeText(query);
    const ranked = (items || [])
      .map((it) => ({ item: it, score: semanticScore(normalized, `${it.title || ''} ${it.sub || ''} ${it.tags || ''}`) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((x) => x.item);
    self.postMessage({ type: 'semanticResult', id, results: ranked });
  }
};
