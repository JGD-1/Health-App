/* Training — the sports app next to Dagtracker. Generates gym / bodyweight / run sessions, logs them,
   and levels up skills. Data lives on the phone (IndexedDB + localStorage mirror). */
'use strict';
ANIM.style.v = 'detail'; // detailed figures: clothes, working muscles in orange, movement path (v5.2)

const APP_VERSION = '5.5.0';
const SCHEMA = 1;
const TRACKER_LS = 'daily-log-state'; // Dagtracker's data (same web address, so readable here)
const TRACKER_INBOX = 'dagtracker-sport-inbox'; // days the tracker should mark as "sport: yes"

function freshState() {
  return {
    schema: SCHEMA, createdAt: new Date().toISOString(),
    settings: { lang: 'nl', place: 'gym', type: 'gym', minutes: 30, goals: { strength: 2, runs: 1 }, bodyweight: null, runner: 'beginner', tracker: true, base: true },
    ladders: {}, runLevel: null, ladderUsed: {},
    workouts: [], // { id, date, start, end, kind: gym|cali|run|other, place, minutes, planned, effort 1-3, items, patterns, run, what, events }
    active: null, // workout in progress
  };
}

/* ---------- Storage ---------- */
const DB_NAME = 'sport-app', LS_KEY = 'sport-app-state';
let db = null, state = null;
function openDb() {
  return new Promise((resolve) => {
    if (!('indexedDB' in window)) return resolve(null);
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}
function idbGet(key) {
  return new Promise((resolve) => {
    if (!db) return resolve(undefined);
    const r = db.transaction('kv', 'readonly').objectStore('kv').get(key);
    r.onsuccess = () => resolve(r.result); r.onerror = () => resolve(undefined);
  });
}
function idbPut(key, value) {
  return new Promise((resolve) => {
    if (!db) return resolve();
    const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(value, key);
    tx.oncomplete = () => resolve(); tx.onerror = () => resolve();
  });
}
async function loadState() {
  db = await openDb();
  let s = await idbGet('state');
  if (!s) { try { const raw = localStorage.getItem(LS_KEY); if (raw) s = JSON.parse(raw); } catch (e) { /* ignore */ } }
  return migrate(s || freshState());
}
function migrate(s) {
  const f = freshState();
  s.settings = Object.assign(f.settings, s.settings || {});
  s.settings.goals = Object.assign({ strength: 2, runs: 1 }, s.settings.goals || {});
  s.ladders = s.ladders || {}; s.workouts = s.workouts || []; s.ladderUsed = s.ladderUsed || {};
  s.schema = SCHEMA;
  return s;
}
let saveTimer = null;
function save(now) {
  clearTimeout(saveTimer);
  const run = async () => { await idbPut('state', JSON.parse(JSON.stringify(state))); try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } };
  if (now) run(); else saveTimer = setTimeout(run, 150);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

/* ---------- Dagtracker link ---------- */
function readTrackerWeight() {
  try {
    const t = JSON.parse(localStorage.getItem(TRACKER_LS) || 'null');
    if (!t || !t.days) return null;
    const keys = Object.keys(t.days).filter((k) => t.days[k] && t.days[k].weight).sort();
    return keys.length ? Number(t.days[keys[keys.length - 1]].weight) : null;
  } catch (e) { return null; }
}
function markTrackerSport(day) {
  if (!state.settings.tracker) return;
  try {
    const inbox = JSON.parse(localStorage.getItem(TRACKER_INBOX) || '{}');
    inbox[day] = new Date().toISOString();
    localStorage.setItem(TRACKER_INBOX, JSON.stringify(inbox));
  } catch (e) { /* ignore */ }
}

/* ---------- UI helpers ---------- */
const $ = (sel) => document.querySelector(sel);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) { if (v) e.addEventListener(k.slice(2), v); }
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
};
function openSheet(content) { const sh = $('#sheet'); sh.innerHTML = ''; sh.append(content); $('#sheetBackdrop').hidden = false; sh.scrollTop = 0; }
function closeSheet() { $('#sheetBackdrop').hidden = true; $('#sheet').innerHTML = ''; }
let toastTimer = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600); }
const todayKey = () => dayKey(new Date());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function fmtDate(k, opts) { return parseDay(k).toLocaleDateString(LOC(), opts || { weekday: 'short', day: 'numeric', month: 'short' }); }
function exName(ex) { return lang() === 'nl' ? ex.nl : ex.en; }
function exCue(ex) { return lang() === 'nl' ? ex.cnl : ex.cen; }
// A technique video search for the exercise (English name finds the best videos)
function videoUrl(ex) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.en + ' proper form'); }
function ladderName(l) { return tr(l); }
function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } }
let audioCtx = null;
function beep(n = 1, hi) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = hi ? 1180 : 880; o.connect(g); g.connect(audioCtx.destination);
      const t0 = audioCtx.currentTime + i * 0.22;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.start(t0); o.stop(t0 + 0.18);
    }
  } catch (e) { /* ignore */ }
}
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { /* ignore */ }
}
function mmss(sec) { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }

// Small neon animation of the movement (anim.js), in place of the old start/end photos
function photo(ex, cls = '') {
  return el('div', { class: `ph fig ${cls}` }, ANIM.figure(ex));
}
function iconFor(ex) {
  const p = ex.p;
  return { hpush: '💪', vpush: '🙌', hpull: '🚣', vpull: '🧗', squat: '🦵', lunge: '🦵', hinge: '🍑', core: '🧱', run: '🏃', warm: '🔥' }[p] || '🏋️';
}
function repsText(ex, item) {
  const r = parseReps(ex.x);
  const n = item ? item.target : r.lo === r.hi ? r.lo : `${r.lo}–${r.hi}`;
  const unit = r.unit === 's' ? ' s' : r.unit === 'm' ? ' m' : r.unit === 'min' ? ' min' : '';
  const side = r.side === 'leg' ? tr('/leg') : r.side === 'side' ? tr('/side') : r.side === 'arm' ? tr('/arm') : r.side === 'way' ? ' ' + tr('each way') : '';
  return `${n}${unit}${side}`;
}
function testText(ex) {
  const t = parseTest(ex.up);
  if (!t) return ex.up ? tr('Move up when it feels easy') : '';
  const bw = bodyweight(state);
  let s = `${t.sets} × ${t.val}${t.unit === 's' ? ' s' : ''}`;
  const r = parseReps(ex.x);
  if (r.side === 'leg') s += tr('/leg'); else if (r.side === 'side') s += tr('/side'); else if (r.side === 'arm') s += tr('/arm');
  if (t.kg) s += ' ' + tr('with {kg} kg', { kg: t.kg });
  if (t.bw) s += ' ' + tr('with {x}× bodyweight', { x: String(t.bw).replace('.', lang() === 'nl' ? ',' : '.') }) + (bw ? ` (${Math.round(t.bw * bw)} kg)` : '');
  if (t.bwExtra) s += ' ' + tr('with +{p}% bodyweight', { p: Math.round(t.bwExtra * 100) });
  if (/clean/.test(ex.up)) s += ' ' + tr('clean reps');
  return s;
}

/* ---------- Views ---------- */
let view = 'train';
function setView(v) {
  view = v;
  for (const name of ['train', 'run', 'workout', 'log', 'skills', 'settings']) $(`#view-${name}`).hidden = name !== v;
  document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.view === v || (v === 'workout' && b.dataset.view === (state.active && state.active.plan.run && state.active.plan.run.goal ? 'run' : 'train'))));
  render();
  window.scrollTo(0, 0);
}
function render() {
  applyStatic();
  state.trackerWeight = readTrackerWeight();
  $('#title').textContent = view === 'workout' && state.active ? planTitle(state.active.plan) : tr({ train: 'Training', run: 'Running', workout: 'Training', log: 'Log', skills: 'Progress', settings: 'Settings' }[view]);
  $('#lvlChip').textContent = tr('Level {n}', { n: characterLevel(state) });
  if (view === 'train') renderTrain();
  else if (view === 'run') renderRunTab();
  else if (view === 'workout') renderWorkout();
  else if (view === 'log') renderLog();
  else if (view === 'skills') renderSkills();
  else renderSettings();
}
function planTitle(p) {
  const k = p.kind === 'run' ? tr('Run') : p.fixed ? tr('Base') : p.mode === 'gym' ? tr('Gym') : p.mode === 'home' ? tr('Home') : tr('Bodyweight');
  return p.kind === 'run' && p.run.goal ? `${runTypeName(p.run.type)}` : `${k} · ${p.minutes} min`;
}

/* ---------- Train (home screen) ---------- */
function renderTrain() {
  const root = $('#view-train'); root.innerHTML = '';
  if (state.active) {
    root.append(el('div', { class: 'card resume' },
      el('div', {}, el('b', {}, tr('Workout in progress')), el('div', { class: 'muted small' }, planTitle(state.active.plan))),
      el('button', { class: 'btn primary', onclick: () => setView('workout') }, tr('Continue'))));
  }
  const rw = reportWeek();
  if (rw) root.append(el('div', { class: 'card resume' },
    el('div', {}, el('b', {}, '📋 ' + tr('Your trainer report is ready')), el('div', { class: 'muted small' }, tr('How last week went and what to focus on'))),
    el('button', { class: 'btn primary', onclick: () => openReport(rw) }, tr('Open'))));
  root.append(todayCard());
  root.append(weekCard2());
}
function buildPlan() {
  const s = state.settings;
  fixType();
  if (s.type === 'run') return generateRun(state, { minutes: s.minutes });
  if (s.type === 'gym' && s.base) return generateFixed(state, { minutes: s.minutes });
  return generateStrength(state, { mode: s.type === 'gym' ? 'gym' : s.place === 'home' ? 'home' : 'cali', minutes: s.minutes });
}
// Today: the workout you are about to do, as a plain list
function todayCard() {
  const s = state.settings;
  const plan = buildPlan();
  const title = plan.kind === 'run' ? kindLabel({ kind: 'run', run: plan.run }) : plan.fixed ? tr('Base workout') : s.type === 'gym' ? tr('Varied workout') : tr('Bodyweight');
  const where = plan.kind === 'run' ? tr('Run') : s.place === 'home' ? tr('Home') : tr('Gym');
  const rows = plan.kind === 'run'
    ? [el('div', { class: 'ex-row' }, el('span', {}, runSummary(plan)), el('span', {}, ''))]
    : plan.blocks.flatMap((bl) => bl.items).map((it) => {
      const ex = EX_BY_ID[it.ex];
      const r = parseReps(ex.x);
      const sets = `${it.sets.length}×${it.target}${r.unit === 's' ? ' s' : ''}`;
      return el('button', { class: 'ex-row', onclick: () => openExercise(ex) }, el('span', {}, exName(ex), el('em', { class: 'info' }, ' ⓘ')), el('span', {}, it.kg ? `${fmtKg(it.kg)} kg · ${sets}` : sets, it.note === 'up' ? el('em', { class: 'upa' }, ' ↑') : null));
    });
  return el('div', { class: 'card today' },
    el('div', { class: 'lbl' }, tr('Today')),
    el('div', { class: 'today-head' }, el('b', {}, title), el('span', {}, `${plan.minutes} min · ${where}`)),
    plan.light ? el('p', { class: 'muted small' }, tr('Lighter week: fewer sets, no weight jumps.')) : null,
    el('div', { class: 'ex-list' }, rows),
    el('button', { class: 'btn primary wide big go', onclick: makeWorkout }, tr('Start workout')),
    el('button', { class: 'linkbtn', onclick: openPickSheet }, tr('Other time or exercises? Tap here')));
}
function runSummary(plan) {
  const runs = plan.run.segments.filter((x) => x.k !== 'walk');
  const runMin = Math.round(runs.reduce((a, x) => a + x.s, 0) / 60);
  return tr('{n} min running in total', { n: runMin });
}
// This week: which days you trained, how far the goal is, your latest record
function weekCard2() {
  const st = streak(state, new Date());
  const w = st.thisWeek, g = state.settings.goals;
  const start = weekStart(new Date());
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start); d.setDate(d.getDate() + i);
    const k = dayKey(d);
    const did = state.workouts.some((x) => x.date === k);
    days.push(el('div', {}, el('i', { class: did ? 'on' : k === todayKey() ? 'today' : '' }, did ? '✓' : ''), ['M', 'D', 'W', 'D', 'V', 'Z', 'Z'][i]));
  }
  const goal = g.strength + g.runs, done = Math.min(goal, Math.min(w.strength, g.strength) + Math.min(w.runs, g.runs));
  let rec = null;
  for (const x of [...state.workouts].reverse()) { const e = (x.events || []).find((y) => y.k === 'pr'); if (e) { rec = e; break; } }
  return el('div', { class: 'card' },
    el('div', { class: 'week-head' }, el('span', { class: 'lbl' }, tr('This week')), el('span', { class: 'muted small' }, tr('{n} of {m} done', { n: done, m: goal }))),
    el('div', { class: 'days7' }, days),
    st.weeks ? el('div', { class: 'kv' }, el('span', { class: 'muted' }, tr('Week goal reached')), el('span', {}, tr('{n} weeks in a row', { n: st.weeks }))) : null,
    rec ? el('div', { class: 'kv' }, el('span', { class: 'muted' }, tr('Latest record')), el('span', {}, `${exName(EX_BY_ID[rec.ex])} ${rec.kg ? fmtKg(rec.kg) + ' kg' : rec.reps ? '× ' + rec.reps : ''}`)) : null);
}
function relDay(k) {
  const d = daysBetween(k, new Date());
  if (d === 0) return tr('today'); if (d === 1) return tr('yesterday');
  return tr('{n} days ago', { n: d });
}
function kindLabel(w) {
  if (w.kind === 'run') return runTypeName(w.run && w.run.type);
  if (w.kind === 'other') return w.what || tr('Other sport');
  return w.place === 'home' ? tr('Home workout') : w.kind === 'gym' ? tr('Gym') : tr('Bodyweight');
}
function seg(options, value, onchange, cls = '') {
  return el('div', { class: 'seg ' + cls }, options.map(([v, l]) => el('button', { class: value === v ? 'on' : '', onclick: () => onchange(v) }, l)));
}
function fixType() {
  const s = state.settings;
  const ok = s.place === 'home' ? ['cali', 'run'] : ['gym', 'cali', 'run'];
  if (!ok.includes(s.type)) s.type = ok[0];
}
// Gym/home, type and time in one sheet, opened from the three small buttons
function openPickSheet() {
  const s = state.settings;
  const body = el('div', {});
  const draw = () => {
    fixType();
    const types = s.place === 'home' ? [['cali', 'Bodyweight'], ['run', 'Run']] : [['gym', 'Gym'], ['cali', 'Bodyweight'], ['run', 'Run']];
    body.innerHTML = '';
    body.append(
      el('h3', {}, tr('New workout')),
      el('div', { class: 'lbl' }, tr('Where are you?')),
      seg([['gym', '🏋️ ' + tr('Gym')], ['home', '🏠 ' + tr('Home, no equipment')]], s.place, (v) => { s.place = v; save(); draw(); }),
      el('div', { class: 'lbl' }, tr('What do you want to do?')),
      el('div', { class: 'types n' + types.length }, types.map(([v, l]) => el('button', { class: 'type' + (s.type === v ? ' on' : ''), onclick: () => { s.type = v; save(); draw(); } },
        el('span', { class: 'type-ic' }, { gym: '🏋️', cali: '🤸', run: '🏃' }[v]), el('span', {}, tr(l))))),
      s.type === 'gym' ? el('div', {}, el('div', { class: 'lbl' }, tr('Which exercises?')),
        seg([[true, tr('My base (6 fixed)')], [false, tr('Varied')]], !!s.base, (v) => { s.base = v; save(); draw(); }),
        el('p', { class: 'muted small' }, s.base ? tr('Squat, deadlift, bench press, pull-up, overhead press and kettlebell swing, every time. The weights go up as you get stronger.') : tr('Different exercises each time, chosen by what you trained least recently.'))) : null,
      el('div', { class: 'lbl' }, tr('How much time do you have?')),
      el('div', { class: 'chips' }, TIMES.map((m) => el('button', { class: 'chip' + (s.minutes === m ? ' on' : ''), onclick: () => { s.minutes = m; save(); draw(); } }, `${m} min`))),
      el('div', { class: 'sheet-actions' }, el('button', { class: 'btn primary', onclick: () => { closeSheet(); render(); } }, tr('Done'))));
  };
  draw(); openSheet(body);
}
// Week goal as three neon rings + rank bar + stats + recovery (the "Neon + Data" design)
function dashboard() {
  const lvl = characterLevel(state), rk = rankFor(lvl);
  const xp = rk.next ? Math.round(100 * (lvl - rk.from) / (rk.next.at - rk.from)) : 100;
  const st = streak(state, new Date());
  const w = st.thisWeek, g = state.settings.goals;
  const parts = [[w.strength, g.strength], [w.runs, g.runs], [w.minutes, 150]].map(([v, goal]) => (goal ? Math.min(1, v / goal) : 1));
  const pct = Math.round(100 * parts.reduce((x, y) => x + y, 0) / 3);
  const dayIdx = (new Date().getDay() + 6) % 7; // 0 = Monday
  const onTrack = pct >= Math.round(100 * dayIdx / 7);
  const status = w.met ? ['good', tr('Goal done')] : onTrack ? ['good', tr('On track')] : ['warn', tr('{n} to go', { n: w.short })];
  const R = [118, 99, 80];
  const arcs = parts.map((p, i) => {
    const C = 2 * Math.PI * R[i];
    return `<circle cx="131" cy="131" r="${R[i]}" class="g-bg"/>` + (p > 0 ? `<circle cx="131" cy="131" r="${R[i]}" stroke="url(#gg${i})" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}"/>` : '');
  }).join('');
  const svg = `<svg viewBox="0 0 262 262" aria-hidden="true"><defs>
    <linearGradient id="gg0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7b61ff"/><stop offset="1" stop-color="#b05cff"/></linearGradient>
    <linearGradient id="gg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5ca8"/><stop offset="1" stop-color="#ff8fc6"/></linearGradient>
    <linearGradient id="gg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fc3ff"/><stop offset="1" stop-color="#8f7cff"/></linearGradient>
    </defs><g fill="none" stroke-width="12" stroke-linecap="round" transform="rotate(-90 131 131)">${arcs}</g></svg>`;
  const got = Object.keys(state.badges || {}).length;
  const vol = weekVolume(state, new Date());
  const rec = recovery(state, new Date());
  return el('div', { class: 'dash' },
    el('button', { class: 'rankbar', onclick: () => setView('skills') },
      el('span', { class: 'rb-ic' }, rk.icon), el('b', {}, tr(rk.name)),
      el('div', { class: 'rb-xp' }, el('div', { style: `width:${xp}%` })),
      el('span', { class: 'rb-next' }, rk.next ? '→ ' + tr(rk.next.name) : tr('Highest rank!'))),
    el('div', { class: 'gauge' }, el('div', { class: 'g-svg', html: svg }),
      el('div', { class: 'g-mid' }, el('div', { class: 'g-lbl' }, tr('Week goal')), el('div', { class: 'g-big' }, String(pct), el('small', {}, '%')), el('div', { class: 'g-st gs-' + status[0] }, status[1]))),
    el('div', { class: 'glegend' },
      el('span', {}, el('i', { class: 'c0' }), `${tr('Strength')} ${w.strength}/${g.strength}`),
      el('span', {}, el('i', { class: 'c1' }), `${tr('Running')} ${w.runs}/${g.runs}`),
      el('span', {}, el('i', { class: 'c2' }), `${w.minutes}/150 min`)),
    el('div', { class: 'stats3' },
      el('div', {}, el('div', { class: 'g-lbl' }, tr('Volume')), el('div', { class: 'sv' }, vol.toLocaleString(LOC()), el('em', {}, 'kg'))),
      el('div', {}, el('div', { class: 'g-lbl' }, tr('Streak')), el('div', { class: 'sv' }, (st.weeks ? '🔥' : '') + st.weeks, el('em', {}, tr('wk')))),
      el('button', { onclick: () => setView('skills') }, el('div', { class: 'g-lbl' }, tr('Badges')), el('div', { class: 'sv' }, String(got), el('em', {}, '/' + BADGES.length)))),
    el('div', { class: 'rec-h' }, el('span', {}, tr('Recovery')), el('small', {}, tr('100 = fully rested'))),
    rec.map((r) => el('div', { class: 'rec' }, el('span', {}, tr(r.name)),
      el('div', { class: 'rec-bar' }, el('div', { class: r.pct >= 80 ? 'ok' : r.pct >= 50 ? 'mid' : 'low', style: `width:${Math.max(3, r.pct)}%` })),
      el('span', { class: 'rec-n' }, String(r.pct)))));
}

/* ---------- Trainer: sets per muscle, coach notes, weekly report ---------- */
function setBar(m) {
  const f = m.sets / m.target;
  return el('div', { class: 'rec' }, el('span', {}, tr(m.name)),
    el('div', { class: 'rec-bar' }, el('div', { class: f >= 1 ? 'ok' : f >= 0.6 ? 'mid' : 'low', style: `width:${Math.max(3, Math.min(100, Math.round(100 * f)))}%` })),
    el('span', { class: 'rec-n' }, `${Math.floor(m.sets)}/${m.target}`));
}
function trainerSection() {
  const list = muscleList(setsPerMuscle(state, new Date(), 7)).filter((m) => m.big);
  const notes = coachNotes(state, new Date(), state.settings.place).slice(0, 2);
  return el('div', {},
    el('div', { class: 'rec-h' }, el('span', {}, tr('Sets per muscle')), el('small', {}, tr('last 7 days · goal 10'))),
    list.map(setBar),
    notes.map((n) => el('p', { class: 'note' }, noteText(n))),
    el('button', { class: 'btn wide ghost', onclick: () => openReport(weekKey(new Date())) }, '📋 ' + tr('Trainer report')));
}
function lightText(reason) {
  if (reason === 'tired') return tr('Lighter week: your last sessions were very heavy (0 reps left, “too heavy”, or lifts stuck). Fewer sets and no weight jumps this week, then you build up again.');
  if (reason === 'chosen') return tr('Lighter week, as you chose. Fewer sets and no weight jumps.');
  return tr('Lighter week: you trained 6 weeks in a row. Fewer sets and no weight jumps this week, so your body can catch up. You come back stronger.');
}
const PATTERN_NAMES = { squat: 'Squat', lunge: 'Lunge', hinge: 'Hip hinge (deadlift)', hpush: 'Pushing (bench / push-up)', vpush: 'Overhead pressing', hpull: 'Rows', vpull: 'Pull-ups / pulldowns' };
function noteText(n) {
  const list = (xs) => xs.map((x) => tr(x).toLowerCase()).join(', ');
  if (n.k === 'light') return '🌙 ' + lightText(n.reason);
  if (n.k === 'low') return '🎯 ' + tr('Low this week: {list}. Your next workout puts these first.', { list: list(n.muscles) }) + (n.short ? ' ' + tr('With sessions under 45 min, 10 sets per muscle is hard to reach: pick 45 min now and then, or add a session.') : '');
  if (n.k === 'morepull') return '⚖️ ' + tr('Last 2 weeks you pushed more than you pulled ({push} vs {pull} sets). Pulling goes first next time.', n);
  if (n.k === 'morepush') return '⚖️ ' + tr('Last 2 weeks you pulled more than you pushed ({pull} vs {push} sets). Pushing goes first next time.', n);
  if (n.k === 'morelegs') return '⚖️ ' + tr('Last 2 weeks your legs got less work than your upper body. Legs go first next time.');
  if (n.k === 'skipped') return '⏰ ' + tr('{what}: not trained for {n} days.', { what: tr(PATTERN_NAMES[n.pattern] || n.pattern), n: n.days });
  if (n.k === 'novpull') return '🧗 ' + tr('No pull-ups or pulldowns for {n} days (not possible at home). Do a gym session when you can.', { n: n.days });
  if (n.k === 'stall') return '📉 ' + tr('{ex} has not gone up in 3 sessions. Next time it starts 10% lighter with more reps, then builds back up.', { ex: exName(EX_BY_ID[n.ex]) });
  return '';
}
// The report for last week, if it had workouts and has not been opened yet
function reportWeek() {
  const d = weekStart(new Date()); d.setDate(d.getDate() - 7);
  const wk = dayKey(d);
  if (state.reportSeen === wk) return null;
  return state.workouts.some((w) => weekKey(w.date) === wk) ? wk : null;
}
function openReport(wk) {
  const cur = weekKey(new Date());
  if (wk !== cur) { state.reportSeen = wk; save(); }
  const r = trainerReport(state, wk), g = state.settings.goals, res = r.res;
  const fmtD = (k) => parseDay(k).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' });
  const goal = res.met ? '✅ ' + tr('Week goal reached') : res.token ? '🪙 ' + tr('One session short, saved by your rest token') : '❌ ' + tr('{n} sessions short of your goal', { n: res.short });
  const up = r.lifts.filter((l) => l.trend === 'up'), flat = r.lifts.filter((l) => l.trend === 'flat'), fresh = r.lifts.filter((l) => l.trend === 'new');
  const names = (xs) => xs.map((l) => exName(EX_BY_ID[l.ex])).join(', ');
  const lw = wk === cur ? lightWeek(state, new Date()) : r.light;
  const thisWeek = wk === cur;
  const draw = () => {
    const box = el('div', {},
      el('h3', {}, '📋 ' + tr('Trainer report')),
      el('p', { class: 'muted small' }, `${fmtD(wk)} – ${fmtD(r.to)}` + (thisWeek ? ' · ' + tr('so far') : '')),
      el('div', { class: 'lbl' }, tr('Week goal')),
      el('p', { class: 'small' }, goal),
      el('p', { class: 'muted small' }, `${tr('Strength')} ${res.strength}/${g.strength} · ${tr('Running')} ${res.runs}/${g.runs} · ${r.minutes}/150 min` + (r.minutes < 150 ? ' · ' + tr('the Dutch guideline is 150 min a week') : ' ✓')),
      el('div', { class: 'lbl' }, tr('Hard sets per muscle')),
      r.muscles.map(setBar),
      el('p', { class: 'muted small' }, tr('Aim for about 10 hard sets per muscle per week (6 for arms, calves and core). When a muscle only helps, the set counts as half.')),
      el('div', { class: 'lbl' }, tr('Your lifts')),
      r.lifts.length ? el('div', { class: 'small' },
        up.length ? el('p', {}, '⬆ ' + tr('Stronger: {list}', { list: names(up) })) : null,
        flat.length ? el('p', {}, '→ ' + tr('Same as before: {list}', { list: names(flat) })) : null,
        fresh.length ? el('p', {}, '✨ ' + tr('New: {list}', { list: names(fresh) })) : null,
        el('p', { class: 'muted' }, tr('Records: {prs} · Level-ups: {n}', { prs: r.prs, n: r.levelups }))) : el('p', { class: 'muted small' }, tr('No strength workouts this week.')),
      el('div', { class: 'lbl' }, thisWeek ? tr('Focus') : tr('Focus this week')),
      r.focus.length ? el('p', { class: 'small' }, '🎯 ' + tr('More sets for: {list}. The generator puts these first.', { list: r.focus.map((m) => tr(m).toLowerCase()).join(', ') })) : el('p', { class: 'small' }, '✅ ' + tr('Every big muscle group reached its goal.')),
      r.notes.filter((n) => n.k !== 'low' && n.k !== 'light').map((n) => el('p', { class: 'note' }, noteText(n))),
      lw.active ? el('p', { class: 'note' }, '🌙 ' + lightText(lw.reason)) : el('p', { class: 'muted small' }, lw.skipped ? tr('You skipped the lighter week.') : tr('Next lighter week in about {n} training weeks.', { n: lw.nextIn })),
      lw.active && lw.reason !== 'chosen' && !state.workouts.some((w) => w.light && weekKey(w.date) === lw.wk) ? el('button', { class: 'btn wide ghost', onclick: () => { state.lightWeeks = state.lightWeeks || {}; state.lightWeeks[lw.wk] = 'skip'; save(); closeSheet(); render(); toast(tr('Normal week then. Listen to your body.')); } }, tr('Skip the lighter week')) : null,
      el('div', { class: 'sheet-actions' }, el('button', { class: 'btn primary', onclick: () => { closeSheet(); render(); } }, tr('Close'))));
    openSheet(box);
  };
  draw();
}

function makeWorkout() {
  const s = state.settings;
  if (s.type === 'gym' && !s.startWeightsAsked) return openStartWeights(makeWorkout);
  const plan = buildPlan();
  const rs = s.rest || {};
  if (plan.blocks) for (const bl of plan.blocks) for (const it of bl.items) if (rs[it.ex]) it.rest = rs[it.ex];
  state.active = { id: uid(), plan, created: new Date().toISOString(), started: null, rest: null, run: null };
  save(); setView('workout');
}

// Rough 8-rep weights for five lifts. Everything else is suggested from these.
function openStartWeights(then) {
  const s = state.settings;
  const bw = bodyweight(state) || 80;
  const inputs = {};
  const rows = ANCHORS.map((a) => {
    const guess = Math.round(anchorKg(state, a.key) / 2.5) * 2.5;
    const i = el('input', { type: 'number', inputmode: 'decimal', placeholder: fmtKg(guess), value: (s.startWeights && s.startWeights[a.key]) || '' });
    inputs[a.key] = i;
    return el('div', { class: 'sw-row' }, el('span', {}, tr(a.name)), el('label', { class: 'sw-in' }, i, el('small', {}, 'kg')));
  });
  const done = (useInputs) => {
    s.startWeights = {};
    if (useInputs) for (const a of ANCHORS) { const v = Number(String(inputs[a.key].value).replace(',', '.')); if (v > 0) s.startWeights[a.key] = v; }
    s.startWeightsAsked = true; save(); closeSheet(); if (then) then(); else render();
  };
  openSheet(el('div', {},
    el('h3', {}, tr('Your weights, roughly')),
    el('p', { class: 'muted small' }, tr('What could you lift about 8 times? Fill in what you know; the grey numbers are a guess for a regular gym-goer of {kg} kg. The app suggests all other weights from these and adjusts after every workout.', { kg: fmtKg(bw) })),
    rows,
    el('div', { class: 'sheet-actions' },
      el('button', { class: 'btn', onclick: () => done(false) }, tr('Just guess')),
      el('button', { class: 'btn primary', onclick: () => done(true) }, tr('Save')))));
}

/* ---------- Workout (v5: one open exercise, table with "previous", number pad, plates) ---------- */
let tick = null;
function planItems(p) { return p.blocks.flatMap((b, bi) => b.items.map((it, ii) => ({ b, bi, it, ii }))); }
function setsDone(it) { return it.sets.every((s) => s.done); }
function liveTotals(p) {
  let sets = 0, done = 0, kg = 0;
  for (const { it } of planItems(p)) for (const s of it.sets) { sets++; if (s.done) { done++; kg += (Number(s.kg) || 0) * (Number(s.reps) || 0); } }
  return { sets, done, kg: Math.round(kg) };
}
function openIndex(a) {
  const xs = planItems(a.plan);
  if (a.open != null && a.open >= 0 && a.open < xs.length) return a.open;
  const i = xs.findIndex((x) => !setsDone(x.it));
  return i < 0 ? xs.length - 1 : i;
}
function advance(a) {
  const xs = planItems(a.plan);
  const cur = openIndex(a);
  let i = xs.findIndex((x, k) => k > cur && !setsDone(x.it));
  if (i < 0) i = xs.findIndex((x) => !setsDone(x.it));
  if (i >= 0) a.open = i;
}
function renderWorkout() {
  const root = $('#view-workout'); root.innerHTML = '';
  const a = state.active;
  if (!a) { setView('train'); return; }
  clearInterval(tick); tick = null;
  if (a.plan.kind === 'run') return renderRun(root, a);
  const p = a.plan;
  const t = liveTotals(p);
  root.append(el('div', { class: 'wk-head' },
    el('div', { class: 'wk-stats' },
      el('div', {}, tr('Time'), el('b', { id: 'clock' }, a.started ? '0:00' : '–')),
      el('div', {}, tr('Sets'), el('b', {}, `${t.done}/${t.sets}`)),
      el('div', {}, tr('Kilo'), el('b', {}, t.kg.toLocaleString(LOC())))),
    el('div', { class: 'wk-prog' }, el('i', { style: `width:${t.sets ? Math.round(100 * t.done / t.sets) : 0}%` })),
    a.started ? null : el('button', { class: 'btn primary wide big', onclick: () => { a.started = new Date().toISOString(); save(); keepAwake(true); render(); } }, tr('Start'))));
  if (p.light) root.append(el('p', { class: 'note' }, '🌙 ' + lightText(p.lightReason)));
  if (p.short) root.append(el('p', { class: 'note' }, tr('Short session: 2 sets per exercise. Choose 30 minutes or more for 3 sets.')));
  const open = openIndex(a);
  const list = el('div', { class: 'xlist' });
  planItems(p).forEach((x, k) => list.append(k === open ? itemView(a, x.b, x.it, null, x.bi, x.ii, k) : miniRow(a, x, k)));
  root.append(list);
  if (p.cardio) root.append(el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', {}, tr('Cardio')), el('span', { class: 'muted' }, `${p.cardio.minutes} min`)),
    el('p', { class: 'small' }, p.cardio.what === 'walk' ? tr('Brisk walk or easy jog. You should still be able to talk.') : tr('Bike, rower or treadmill at an easy, steady pace.'))));
  root.append(el('button', { class: 'btn wide addex', onclick: openAddExercise }, '+ ' + tr('Add exercise')));
  root.append(el('button', { class: 'btn primary wide big', onclick: openFinishSheet }, tr('Finish workout')));
  root.append(el('button', { class: 'btn wide ghost', onclick: openDiscardSheet }, tr('Stop without saving')));
  if (a.rest) root.append(restBar(a));
  startClock(a);
}
function miniRow(a, x, k) {
  const ex = EX_BY_ID[x.it.ex], it = x.it, done = setsDone(it);
  const up = it.note === 'up' && !it.tooHeavy;
  return el('button', { class: 'xrow' + (done ? ' done' : ''), onclick: () => { a.open = k; save(); renderKeepScroll(); } },
    el('span', { class: 'xn' }, k + 1), el('span', { class: 'xname' }, exName(ex)),
    el('small', {}, `${it.sets.length} × ${it.kg ? fmtKg(it.kg) + ' kg' : repsText(ex, it)}`, up ? el('em', { class: 'upa' }, ' ↑') : null));
}
function startClock(a) {
  const upd = () => {
    const c = $('#clock'); if (c && a.started) c.textContent = mmss((Date.now() - new Date(a.started)) / 1000);
    const rb = $('#restLeft');
    if (rb && a.rest) {
      const left = (a.rest.until - Date.now()) / 1000;
      if (left <= 0) { a.rest = null; save(); vibrate([200, 100, 200]); beep(2, true); const bar = $('#restBar'); if (bar) bar.remove(); toast(tr('Rest is over. Next set!')); }
      else { rb.textContent = mmss(left); const f = $('#restFill'); if (f) f.style.width = `${100 * left / a.rest.total}%`; }
    }
  };
  upd(); tick = setInterval(upd, 500);
}
function restBar(a) {
  return el('div', { class: 'restbar', id: 'restBar' },
    el('div', { class: 'rest-fill', id: 'restFill' }),
    el('span', {}, tr('Rest')), el('b', { id: 'restLeft' }, mmss((a.rest.until - Date.now()) / 1000)),
    el('button', { onclick: () => { a.rest.until += 15000; a.rest.total += 15; save(); } }, '+15 s'),
    el('button', { onclick: () => { a.rest = null; save(); $('#restBar').remove(); } }, tr('Skip')));
}
// "3 × 10" when all equal, else "10 · 10 · 9"
function repsList(sets) {
  const r = sets.map((s) => s.reps);
  return r.every((x) => x === r[0]) ? `${r.length} × ${r[0]}` : r.join(' · ');
}
function rangeText(ex) {
  const r = parseReps(ex.x);
  return (r.lo === r.hi ? `${r.lo}` : `${r.lo}–${r.hi}`) + (r.unit === 's' ? ' s' : ' ' + tr('reps'));
}
function itemView(a, b, it, label, bi, ii, k) {
  const ex = EX_BY_ID[it.ex];
  const r = parseReps(ex.x);
  const timed = r.unit === 's';
  const prev = lastLog(state, ex.id);
  const prevSets = prev ? prev.sets : [];
  const up = it.note === 'up' && !it.tooHeavy;
  let banner = null;
  if (up && prev) {
    const pk = Math.max(...prevSets.map((s) => Number(s.kg) || 0));
    banner = el('div', { class: 'upbar' }, el('b', {}, '↑ ' + tr('Heavier: {kg} kg', { kg: fmtKg(it.kg) })),
      el('span', {}, tr('Last time {sets} at {kg} kg. All reps done, so the weight goes up.', { sets: repsList(prevSets.filter((s) => (Number(s.kg) || 0) === pk)), kg: fmtKg(pk) })));
  }
  const noteTxt = it.tooHeavy ? tr('Lowered. Next time you start at this weight.') : up ? null : { deload: tr('A bit lighter to reset, then build up again'), first: tr('First time: pick a weight you could lift 2–3 more times'), estimate: tr('Suggested weight. Too heavy? Tap “Too heavy”.'), lighter: tr('Lighter after last time, build up from here'), top: tr('Top of the range: try the level-up test'), reset: tr('Stuck for 3 sessions: 10% lighter with more reps, then build back up'), light: tr('Lighter week: same weight, fewer sets, stop well before failure'), same: prev && ex.w ? tr('Same weight, aim for {n} reps. Reach {hi} on every set and the weight goes up.', { n: it.target, hi: r.hi }) : prev ? tr('Aim for {n} reps today.', { n: it.target }) : null }[it.note];
  const rows = it.sets.map((s, si) => setRow(a, b, it, ex, s, si, prevSets[si], timed, ii));
  const allDone = setsDone(it);
  const xs = planItems(a.plan);
  const hasNext = xs.some((x, j) => j !== k && !setsDone(x.it));
  return el('div', { class: 'xopen' },
    el('div', { class: 'xo-head' }, el('h2', {}, el('span', { class: 'xn' }, k + 1), exName(ex)),
      el('button', { class: 'lnk', onclick: () => openExercise(ex, it, bi, ii) }, tr('How to') + ' ›')),
    el('div', { class: 'xo-sub' }, `${it.sets.length} ${tr('sets')} · ${rangeText(ex)} · `,
      el('button', { class: 'lnk', onclick: () => openRestSheet(it) }, tr('{t} rest', { t: mmss(it.rest) }))),
    banner,
    noteTxt ? el('p', { class: 'xnote' }, noteTxt) : null,
    el('div', { class: 'stab' },
      el('div', { class: 'srow sh' }, el('span', {}, tr('SET')), el('span', {}, tr('PREVIOUS')), el('span', {}, ex.w ? 'KG' : ''), el('span', {}, timed ? tr('SEC') : tr('REPS')), el('span', {})),
      rows),
    el('div', { class: 'setbtns' },
      el('button', { onclick: () => { const last = it.sets[it.sets.length - 1]; it.sets.push({ reps: last ? last.reps : it.target, kg: last ? last.kg : it.kg, done: false }); save(); renderKeepScroll(); } }, '+ ' + tr('Set')),
      ex.w && !allDone ? el('button', { class: 'heavy', onclick: () => tooHeavy(ex, it) }, '↓ ' + tr('Too heavy')) : null),
    !allDone && it.sets.length > 1 ? el('p', { class: 'hint' }, tr('Tap “previous” to copy it · swipe a set to the left to delete it')) : null,
    allDone ? rirRow(a, it) : null,
    allDone && hasNext ? el('button', { class: 'btn wide nextex', onclick: () => { advance(a); save(); renderKeepScroll(); } }, tr('Next exercise') + ' →') : null);
}
function setRow(a, b, it, ex, s, si, pv, timed, ii) {
  const unit = timed ? 's' : '';
  const cell = (val, onclick, cls) => el('button', { class: 'cell ' + (cls || ''), onclick }, val == null || val === '' ? '–' : val);
  const kgCell = ex.w ? cell(s.kg == null ? null : fmtKg(s.kg), () => openPad(ex, s, 'kg')) : el('span', { class: 'cell none' }, '');
  const repCell = cell(s.reps == null ? null : s.reps + unit, () => openPad(ex, s, 'reps', timed));
  const prevTxt = pv ? (ex.w && pv.kg ? `${fmtKg(pv.kg)}×${pv.reps}` : `${pv.reps}${unit}`) : '–';
  const row = el('div', { class: 'srow' + (s.done ? ' done' : '') },
    el('span', { class: 'sn' }, si + 1),
    el('button', { class: 'prev', disabled: !pv, onclick: () => { if (ex.w && pv.kg) s.kg = Number(pv.kg); s.reps = pv.reps; save(); renderKeepScroll(); } }, prevTxt),
    kgCell, repCell,
    el('span', { class: 'tk' },
      timed && !s.done ? el('button', { class: 'hold', onclick: () => holdTimer(s) }, '⏱') : null,
      el('button', { class: 'tick', 'aria-label': tr('Set done'), onclick: () => toggleSet(a, b, it, s, ii) }, s.done ? '✓' : '')),
    el('button', { class: 'sdel', onclick: () => { it.sets.splice(si, 1); save(); renderKeepScroll(); toast(tr('Set deleted')); } }, tr('Delete')));
  // swipe left to show "delete" (only for a set that is not the last one left)
  let x0 = null, y0 = null;
  row.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  row.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      document.querySelectorAll('.srow.swiped').forEach((r) => { if (r !== row) r.classList.remove('swiped'); });
      if (dx < 0 && it.sets.length > 1) row.classList.add('swiped'); else row.classList.remove('swiped');
    }
    x0 = null;
  });
  return row;
}
// "I can't make it": 10% lighter for the sets still to do; next workout starts there.
function tooHeavy(ex, it) {
  let to = null;
  for (const st of it.sets) if (!st.done) { const base = Number(st.kg) || Number(it.kg) || 0; if (base) { st.kg = Math.max(0, roundKg(base * 0.9, ex)); to = st.kg; } }
  if (to != null) it.kg = to;
  it.tooHeavy = true; save(); renderKeepScroll();
  if (to != null) toast(tr('Lowered to {kg} kg', { kg: fmtKg(to) }));
}
function fmtKg(v) { return String(Math.round(v * 10) / 10).replace('.', lang() === 'nl' ? ',' : '.'); }

/* number pad for kg / reps, with the plates for barbell lifts */
const PLATES = [[25, '#c8372d'], [20, '#2f5fa8'], [15, '#d7a92a'], [10, '#3b8a4b'], [5, '#e9e7e1'], [2.5, '#c8372d'], [1.25, '#8d8f93']];
function isBarbell(ex) { return /barbell/i.test(ex.e || ''); }
function platesFor(kg, bar = 20) {
  let side = (kg - bar) / 2; const out = [];
  if (side < 0) return null;
  for (const [p] of PLATES) while (side >= p - 1e-9) { out.push(p); side = Math.round((side - p) * 100) / 100; }
  return side > 0.01 ? null : out;
}
function plateView(kg) {
  const ps = platesFor(kg);
  if (!ps) return el('p', { class: 'muted small center' }, kg < 20 ? tr('Lighter than the empty bar (20 kg)') : tr('Not possible with standard plates'));
  const col = Object.fromEntries(PLATES);
  const h = (p) => Math.round(30 + 70 * Math.min(1, p / 20));
  const side = (rev) => (rev ? [...ps].reverse() : ps).map((p) => el('i', { class: 'pl' + (p === 5 ? ' light' : ''), style: `height:${h(p)}px;width:${p >= 10 ? 15 : 10}px;background:${col[p]}` }, fmtKg(p)));
  return el('div', {},
    el('div', { class: 'plates' }, side(true), el('i', { class: 'collar' }), el('i', { class: 'rod' }), el('i', { class: 'collar' }), side(false)),
    el('p', { class: 'muted small center' }, ps.length ? tr('Per side: {list} · bar 20 kg', { list: ps.map(fmtKg).join(' + ') }) : tr('Just the empty bar (20 kg)')));
}
function openPad(ex, s, field, timed) {
  let txt = s[field] == null ? '' : String(field === 'kg' ? fmtKg(s[field]) : s[field]);
  let fresh = true; // first key replaces the value
  const step = field === 'kg' ? kgStep(ex) : timed ? 5 : 1;
  const big = el('div', { class: 'padval' });
  const plates = el('div', {});
  const num = () => { const v = Number(String(txt).replace(',', '.')); return isFinite(v) ? v : 0; };
  const draw = () => {
    big.textContent = (txt === '' ? '0' : txt) + (field === 'kg' ? ' kg' : timed ? ' s' : ' ' + tr('reps'));
    plates.innerHTML = '';
    if (field === 'kg' && isBarbell(ex)) plates.append(plateView(num()));
  };
  const press = (k) => {
    if (k === '⌫') { txt = fresh ? '' : txt.slice(0, -1); }
    else if (k === ',') { if (field === 'kg' && !txt.includes(',')) txt = (fresh || txt === '' ? '0' : txt) + ','; }
    else txt = (fresh ? '' : txt) + k;
    fresh = false; draw();
  };
  const bump = (d) => { const v = Math.max(0, Math.round((num() + d) * 100) / 100); txt = field === 'kg' ? fmtKg(v) : String(v); fresh = true; draw(); };
  const ok = () => { const v = txt === '' ? null : num(); s[field] = field === 'kg' ? v : v == null ? null : Math.round(v); save(); closeSheet(); renderKeepScroll(); };
  draw();
  openSheet(el('div', { class: 'pad' },
    el('div', { class: 'muted small' }, `${exName(ex)} · ${field === 'kg' ? tr('weight') : timed ? tr('seconds') : tr('reps')}`),
    big, plates,
    el('div', { class: 'keys' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', field === 'kg' ? ',' : '', '0', '⌫'].map((k) => k ? el('button', { onclick: () => press(k) }, k) : el('span', {}))),
    el('div', { class: 'padacts' },
      el('button', { onclick: () => bump(-step) }, '− ' + fmtKg(step)), el('button', { onclick: () => bump(step) }, '+ ' + fmtKg(step)),
      el('button', { class: 'okb', onclick: ok }, 'OK'))));
}
// rest per exercise, remembered for next time
function openRestSheet(it) {
  const opts = [45, 60, 90, 120, 150, 180, 240];
  const ex = EX_BY_ID[it.ex];
  openSheet(el('div', {}, el('h3', {}, tr('Rest between sets')), el('p', { class: 'muted small' }, tr('{ex}. The app remembers this for next time.', { ex: exName(ex) })),
    el('div', { class: 'chips' }, opts.map((sec) => el('button', { class: 'chip' + (it.rest === sec ? ' on' : ''), onclick: () => {
      it.rest = sec; state.settings.rest = state.settings.rest || {}; state.settings.rest[it.ex] = sec; save(); closeSheet(); renderKeepScroll();
    } }, mmss(sec)))),
    el('div', { class: 'sheet-actions' }, el('button', { class: 'btn', onclick: closeSheet }, tr('Close')))));
}
function toggleSet(a, b, it, s, ii) {
  s.done = !s.done;
  if (s.done) {
    if (!a.started) { a.started = new Date().toISOString(); keepAwake(true); }
    vibrate(30);
    const lastInRound = ii === b.items.length - 1;
    const roundLeft = b.items.some((x) => x.sets.some((y) => !y.done));
    if (lastInRound && roundLeft) a.rest = { until: Date.now() + it.rest * 1000, total: it.rest };
    else if (!lastInRound) toast(tr('Now {name}', { name: exName(EX_BY_ID[b.items[ii + 1].ex]) }));
  }
  save(); renderKeepScroll();
}
function renderKeepScroll() { const y = window.scrollY; render(); window.scrollTo(0, y); }
function rirRow(a, it) {
  return el('div', { class: 'rir' },
    el('span', {}, tr('How many more could you have done?')),
    el('div', { class: 'seg mini' }, [0, 1, 2, 3].map((n) => el('button', { class: it.rir === n ? 'on' : '', onclick: () => { it.rir = n; if (a) advance(a); save(); renderKeepScroll(); } }, n === 3 ? '3+' : String(n)))));
}
function holdTimer(s) {
  let left = Number(s.reps) || 30;
  const n = el('div', { class: 'bigtime' }, mmss(left));
  let t = null;
  const stop = () => { clearInterval(t); closeSheet(); };
  openSheet(el('div', {}, el('h3', {}, tr('Hold')), n, el('div', { class: 'sheet-actions' },
    el('button', { class: 'btn', onclick: stop }, tr('Cancel')))));
  beep(1);
  t = setInterval(() => {
    left -= 1; n.textContent = mmss(left);
    if (left <= 0) { clearInterval(t); vibrate([200, 100, 200]); beep(2, true); s.done = true; save(); closeSheet(); renderKeepScroll(); }
  }, 1000);
}

/* ---------- exercise page: history, chart, how-to, swap ---------- */
function exHistory(exId) {
  const out = [];
  for (const w of state.workouts) for (const it of w.items || []) if (it.ex === exId) {
    const done = it.sets.filter((s) => s.done);
    if (done.length) out.push({ date: w.date, sets: done, top: Math.max(...done.map((s) => Number(s.kg) || 0)), reps: Math.max(...done.map((s) => Number(s.reps) || 0)) });
  }
  return out;
}
const e1rm = (kg, reps) => kg * (1 + reps / 30); // Epley estimate
function historyChart(hist, weighted) {
  const pts = hist.slice(-12).map((h) => (weighted ? h.top : h.reps));
  if (pts.length < 2) return el('p', { class: 'muted small' }, tr('The chart appears after your second session.'));
  const W = 300, H = 120, lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
  const x = (i) => 14 + (i * (W - 28)) / (pts.length - 1), y = (v) => 14 + (H - 28) * (1 - (v - lo) / span);
  const line = pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const dots = pts.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : 3}"/>`).join('');
  const lab = (v) => (weighted ? fmtKg(v) : String(v));
  return el('div', { class: 'chart', html: `<svg viewBox="0 0 ${W} ${H + 4}" width="100%" aria-hidden="true">
    <g class="grid"><line x1="0" y1="14" x2="${W}" y2="14"/><line x1="0" y1="${H - 14}" x2="${W}" y2="${H - 14}"/></g>
    <g class="lab"><text x="0" y="10">${lab(hi)}</text><text x="0" y="${H}">${lab(lo)}</text></g>
    <polyline class="ln" points="${line}"/><g class="pt">${dots}</g></svg>` });
}
function openExercise(ex, it, bi, ii) {
  const hist = exHistory(ex.id);
  const kids = [el('h3', {}, exName(ex))];
  kids.push(photo(ex, 'big'), el('p', { class: 'figleg' }, el('i', {}), tr('these muscles work'), el('em', {}), tr('the movement')), el('p', {}, exCue(ex)),
    el('p', {}, el('a', { class: 'vid', href: videoUrl(ex), target: '_blank', rel: 'noopener' }, tr('Watch how') + ' ↗')),
    el('div', { class: 'facts' },
      el('div', {}, el('b', {}, tr('Equipment')), tr(ex.e)),
      ex.l ? el('div', {}, el('b', {}, tr('Ladder')), `${ladderName(ex.l)} · ${ex.lv}`) : null,
      ex.up ? el('div', { class: 'wide' }, el('b', {}, tr('Level-up test')), testText(ex)) : null));
  kids.push(el('div', { class: 'lbl' }, tr('Your history')));
  if (hist.length) {
    const best = hist.reduce((b, h) => { for (const s of h.sets) { const v = ex.w ? e1rm(Number(s.kg) || 0, Number(s.reps) || 0) : Number(s.reps) || 0; if (!b || v > b.v) b = { v, s }; } return b; }, null);
    kids.push(historyChart(hist, !!ex.w),
      el('div', { class: 'stat3' },
        el('div', {}, ex.w ? tr('Heaviest') : tr('Most reps'), el('b', {}, ex.w ? fmtKg(Math.max(...hist.map((h) => h.top))) + ' kg' : String(Math.max(...hist.map((h) => h.reps))))),
        el('div', {}, tr('Best set'), el('b', {}, ex.w ? `${fmtKg(best.s.kg)}×${best.s.reps}` : String(best.s.reps))),
        ex.w ? el('div', {}, tr('Estimated max'), el('b', {}, Math.round(best.v) + ' kg')) : el('div', {}, tr('Sessions'), el('b', {}, String(hist.length)))),
      el('div', { class: 'lbl' }, tr('Earlier sessions')),
      el('div', { class: 'hist' }, hist.slice(-8).reverse().map((h) => el('div', {}, el('span', {}, fmtDate(h.date)), el('b', {}, (ex.w && h.top ? fmtKg(h.top) + ' × ' : '') + h.sets.map((s) => s.reps).join(' · '))))));
  } else kids.push(el('p', { class: 'muted small' }, tr('Your history for this exercise shows up here after your first session.')));

  if (it && state.active) {
    const alts = (it.alts ? it.alts.map((id) => EX_BY_ID[id]).filter(Boolean) : alternatives(ex, state.active.plan.mode)).filter((x) => x.id !== ex.id);
    if (alts.length) {
      kids.push(el('div', { class: 'lbl' }, tr('Swap for (today only)')));
      kids.push(el('div', { class: 'alts' }, alts.map((x) => el('button', { class: 'alt', onclick: () => {
        const fresh = prescribe(state, x, it.sets.length, it.role);
        if (it.alts) fresh.alts = it.alts;
        state.active.plan.blocks[bi].items[ii] = fresh; save(); closeSheet(); renderKeepScroll();
      } }, photo(x, 'sm'), el('span', {}, exName(x)), x.l ? el('small', {}, tr('level {n}', { n: x.lv })) : null))));
    }
  }
  kids.push(el('button', { class: 'btn wide', onclick: closeSheet }, tr('Close')));
  openSheet(el('div', { class: 'expage' }, kids));
}
// Add any exercise to the workout, before or during it
function openAddExercise() {
  const a = state.active; if (!a) return;
  const mode = a.plan.mode || (state.settings.place === 'home' ? 'home' : 'gym');
  const inPlan = new Set(planItems(a.plan).map((x) => x.it.ex));
  const pool = EXERCISES.filter((x) => x.t !== 'Run' && x.t !== 'Warm-up' && (mode === 'home' ? x.home : true) && !inPlan.has(x.id))
    .sort((x, y) => exName(x).localeCompare(exName(y), LOC()));
  const list = el('div', { class: 'addlist' });
  const q = el('input', { type: 'search', placeholder: tr('Search, e.g. curl or row'), class: 'addq' });
  const draw = () => {
    const t = q.value.trim().toLowerCase();
    list.innerHTML = '';
    pool.filter((x) => !t || (x.nl + ' ' + x.en + ' ' + x.e).toLowerCase().includes(t)).forEach((x) => list.append(
      el('button', { class: 'addrow', onclick: () => {
        const it = prescribe(state, x, 3, 'main');
        const rs = state.settings.rest || {};
        if (rs[x.id]) it.rest = rs[x.id];
        a.plan.blocks.push({ kind: 'single', patterns: [x.p], items: [it] });
        a.open = planItems(a.plan).length - 1;
        save(); closeSheet(); render();
        setTimeout(() => { const o = document.querySelector('.xopen'); if (o) o.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 50);
        toast(tr('{ex} added', { ex: exName(x) }));
      } }, el('b', {}, exName(x)), el('small', {}, tr(x.e)))));
    if (!list.children.length) list.append(el('p', { class: 'muted small' }, tr('Nothing found.')));
  };
  q.oninput = draw; draw();
  openSheet(el('div', {}, el('h3', {}, tr('Add exercise')), q, list,
    el('div', { class: 'sheet-actions' }, el('button', { class: 'btn', onclick: closeSheet }, tr('Close')))));
}
function alternatives(ex, mode) {
  const avail = (x) => (mode === 'home' ? x.home : mode === 'cali' ? x.t === 'Calisthenics' : x.t !== 'Run' && x.t !== 'Warm-up');
  const same = EXERCISES.filter((x) => x.p === ex.p && avail(x) && x.t !== 'Warm-up');
  // keep ladder exercises at or below the person's level
  return same.filter((x) => !x.l || x.lv <= ladderLevel(state, x.l) + (x.l === ex.l ? 0 : 0)).slice(0, 12);
}

/* ---------- finishing ---------- */
function elapsedMin(a) { return a.started ? Math.max(1, Math.round((Date.now() - new Date(a.started)) / 60000)) : a.plan.estimate || a.plan.minutes; }
function openFinishSheet() {
  const a = state.active;
  if (a.plan.kind === 'run' && a.plan.run.goal) return openRunLog({ active: a });
  const done = a.plan.kind === 'run' ? true : a.plan.blocks.some((b) => b.items.some((it) => it.sets.some((s) => s.done)));
  let effort = 2;
  const min = el('input', { type: 'number', inputmode: 'numeric', value: Math.min(180, elapsedMin(a)) });
  const km = a.plan.kind === 'run' ? el('input', { type: 'number', inputmode: 'decimal', placeholder: tr('optional') }) : null;
  const effSeg = el('div', { class: 'seg' });
  const drawEff = () => { effSeg.innerHTML = ''; [[1, 'Easy'], [2, 'Moderate'], [3, 'Hard']].forEach(([v, l]) => effSeg.append(el('button', { class: effort === v ? 'on' : '', onclick: () => { effort = v; drawEff(); } }, tr(l)))); };
  drawEff();
  openSheet(el('div', {},
    el('h3', {}, tr('Finish workout')),
    !done ? el('p', { class: 'warn' }, tr('You haven’t ticked any sets yet. Tick the sets you did, so the next workout can build on them.')) : null,
    el('div', { class: 'field' }, el('div', { class: 'lbl' }, tr('How hard was it?')), effSeg),
    el('div', { class: 'field' }, el('label', {}, tr('Minutes')), min),
    km ? el('div', { class: 'field' }, el('label', {}, tr('Distance (km)')), km) : null,
    el('div', { class: 'sheet-actions' },
      el('button', { class: 'btn', onclick: closeSheet }, tr('Back')),
      el('button', { class: 'btn primary', onclick: () => finish(effort, Number(min.value) || elapsedMin(a), km ? Number(String(km.value).replace(',', '.')) || null : null) }, tr('Save')))));
}
function finish(effort, minutes, km) {
  const a = state.active, p = a.plan;
  const date = dayKey(a.started || new Date());
  const w = { id: a.id, date, start: a.started, end: new Date().toISOString(), kind: p.kind, place: p.place || null, mode: p.mode || null, planned: p.minutes, minutes, effort };
  if (p.kind === 'run') {
    w.run = { type: p.run.type, segments: p.run.segments, km };
    w.completed = !!(a.run && a.run.finished);
    w.patterns = [];
  } else {
    w.items = p.blocks.flatMap((b) => b.items).map((it) => ({ ex: it.ex, sets: it.sets.map((s) => ({ reps: s.reps, kg: s.kg, done: !!s.done })), rir: it.rir ?? null, tooHeavy: !!it.tooHeavy, note: it.note || null }));
    if (p.light) { w.light = true; w.lightReason = p.lightReason || null; }
    if (p.fixed) w.base = true;
    w.patterns = [...new Set(p.blocks.filter((b) => b.items.some((it) => it.sets.some((s) => s.done))).flatMap((b) => b.patterns))];
  }
  const before = characterLevel(state);
  state.workouts.push(w);
  state.workouts.sort((x, y) => (x.date + (x.end || '')).localeCompare(y.date + (y.end || '')));
  w.events = applyProgress(state, w);
  const after = characterLevel(state);
  if (rankFor(after).name !== rankFor(before).name) w.events.unshift({ k: 'rank', name: rankFor(after).name, icon: rankFor(after).icon });
  w.volume = volume(w);
  w.badges = checkBadges(state, w.date);
  state.active = null;
  save(true); keepAwake(false);
  markTrackerSport(date);
  closeSheet(); setView('train');
  showSummary(w);
}
// What the app will ask next time, per exercise (same rules as the workout generator)
function nextTimeRows(w) {
  return (w.items || []).filter((it) => it.sets.some((s) => s.done)).map((it) => {
    const ex = EX_BY_ID[it.ex];
    const nx = prescribe(state, ex, it.sets.length, 'main');
    let cls = 'eq', txt;
    if (ex.w && nx.kg) {
      if (nx.note === 'up') { cls = 'up'; txt = '↑ ' + fmtKg(nx.kg) + ' kg'; }
      else if (['lighter', 'deload', 'reset'].includes(nx.note)) { cls = 'dn'; txt = '↓ ' + fmtKg(nx.kg) + ' kg'; }
      else txt = `${fmtKg(nx.kg)} kg · ${nx.target} ${tr('reps')}`;
    } else txt = `${nx.target}${isTimed(ex) ? ' s' : ' ' + tr('reps')}`;
    return el('div', { class: 'nx' }, el('span', {}, exName(ex)), el('b', { class: 'pill ' + cls }, txt));
  });
}
function showSummary(w) {
  const prs = (w.events || []).filter((e) => e.k === 'pr');
  const other = (w.events || []).map((e) => {
    if (e.k === 'levelup') return tr('Level up! {ladder}: next time {ex}', { ladder: ladderName(e.ladder), ex: exName(EX_BY_ID[e.to]) });
    if (e.k === 'mastered') return tr('{ladder} mastered!', { ladder: ladderName(e.ladder) });
    if (e.k === 'runlevel') return tr('Running level {n} unlocked!', { n: e.to });
    return null;
  }).filter(Boolean);
  const prevW = [...state.workouts].reverse().find((x) => x.id !== w.id && x.kind === w.kind && x.volume && (x.date + (x.end || '')) < (w.date + (w.end || '')));
  const diff = w.volume && prevW ? w.volume - prevW.volume : null;
  const wk = weekResult(state, weekKey(w.date));
  const sets = w.items ? w.items.reduce((n, it) => n + it.sets.filter((x) => x.done).length, 0) : null;
  const nx = nextTimeRows(w);
  openSheet(el('div', { class: 'summary' },
    el('h3', { class: 'sum-title' }, tr('Workout done')),
    el('p', { class: 'muted small' }, fmtDate(w.date, { weekday: 'long', day: 'numeric', month: 'long' })),
    el('div', { class: 'stat3' },
      el('div', {}, tr('Time'), el('b', {}, `${w.minutes} min`)),
      sets != null ? el('div', {}, tr('Sets'), el('b', {}, String(sets))) : null,
      w.volume ? el('div', {}, tr('Kilo'), el('b', {}, w.volume.toLocaleString(LOC()))) : null),
    diff != null ? el('p', { class: 'muted small' }, tr('{d} kg compared with last time', { d: (diff >= 0 ? '+' : '−') + Math.abs(diff).toLocaleString(LOC()) })) : null,
    nx.length ? el('div', { class: 'lbl' }, tr('Next time')) : null,
    nx.length ? el('div', { class: 'nxlist' }, nx) : null,
    nx.length ? el('p', { class: 'muted small' }, tr('↑ all reps done, so heavier · ↓ “too heavy” or stuck, so lighter')) : null,
    prs.length ? el('div', { class: 'lbl' }, tr('Records')) : null,
    prs.map((e) => el('div', { class: 'kv' }, el('span', {}, exName(EX_BY_ID[e.ex])), el('span', {}, (e.kg ? fmtKg(e.kg) + ' kg' : '× ' + e.reps) + ' · ' + tr('new')))),
    other.map((t) => el('p', { class: 'small' }, t)),
    el('p', { class: 'small' }, wk.met ? tr('Week goal reached!') : tr('This week: {s} of {gs} strength, {r} of {gr} runs.', { s: wk.strength, gs: state.settings.goals.strength, r: wk.runs, gr: state.settings.goals.runs })),
    state.settings.tracker ? el('p', { class: 'muted small' }, tr('Dagtracker will show this day as “sport: yes”.')) : null,
    el('button', { class: 'btn primary wide', onclick: closeSheet }, tr('Done'))));
}
function burst(big) {
  const wrap = el('div', { class: 'burst' + (big ? ' big' : '') }, el('div', { class: 'burst-ic' }, big ? '🏆' : '💪'));
  const colors = ['#8f7cff', '#ff5ca8', '#3ddc84', '#ffd23f', '#4cc9f0'];
  for (let i = 0; i < (big ? 36 : 18); i++) {
    const a = (i / (big ? 36 : 18)) * Math.PI * 2, d = 70 + Math.random() * 70;
    wrap.append(el('i', { style: `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.15}s` }));
  }
  vibrate(big ? [80, 60, 80, 60, 200] : 60);
  return wrap;
}
function openDiscardSheet() {
  openSheet(el('div', {}, el('h3', {}, tr('Stop without saving?')), el('p', { class: 'muted' }, tr('This workout will not be logged.')),
    el('div', { class: 'sheet-actions' }, el('button', { class: 'btn', onclick: closeSheet }, tr('Back')),
      el('button', { class: 'btn danger', onclick: () => { state.active = null; save(); keepAwake(false); closeSheet(); setView('train'); } }, tr('Stop')))));
}

/* ---------- run session with a segment timer ---------- */
const SEG_LABEL = { walk: 'Walk', run: 'Run', easy: 'Easy running', hard: 'Fast', warm: 'Warm up', cool: 'Cool down', tempo: 'Tempo', mp: 'Race pace', rest: 'Jog' };
function runPos(a) {
  const segs = a.plan.run.segments;
  const r = a.run;
  if (!r) return { i: 0, left: segs[0].s, elapsed: 0 };
  const el2 = (r.pausedAt ? r.pausedAt : Date.now()) - r.startedAt - r.pausedMs;
  let t = el2 / 1000;
  for (let i = 0; i < segs.length; i++) { if (t < segs[i].s) return { i, left: segs[i].s - t, elapsed: el2 / 1000 }; t -= segs[i].s; }
  return { i: segs.length, left: 0, elapsed: el2 / 1000 };
}
function renderRun(root, a) {
  const p = a.plan, segs = p.run.segments;
  const typeName = runTypeName(p.run.type);
  const ex = EX_BY_ID[{ runwalk: 'EX104', easy: 'EX105', intervals: 'EX106', long: 'EX108' }[p.run.type] || (['long', 'longmp', 'race'].includes(p.run.type) ? 'EX108' : ['easy', 'strides'].includes(p.run.type) ? 'EX105' : 'EX106')];
  const notes = (p.notes || []).map((n) => {
    if (n.k === 'capped') return tr('Shortened to {to} min: never more than 10% longer than your longest run of the last 30 days ({l} min).', { to: n.to, l: n.longest });
    if (n.k === 'beginnercap') return tr('Beginner programme: sessions last about 30 min.');
    if (n.k === 'restday') return tr('You ran yesterday. Beginners do best with a rest day between runs.');
    if (n.k === 'week') return tr('Run-walk programme, week {w} of 9.', { w: n.week });
    if (n.k === 'legs') return tr('You trained legs today, so this is an easy run instead of intervals.');
    return null;
  }).filter(Boolean);
  const total = segs.reduce((x, s) => x + s.s, 0);
  root.append(el('div', { class: 'card' },
    el('div', { class: 'run-head' }, photo(ex, 'sm'), el('div', {}, el('b', {}, typeName), el('div', { class: 'muted small' }, p.run.goal ? `${fmtKm(p.run.goal.km)} km · ${tr('about {n} min', { n: Math.round(total / 60) })}` : `${Math.round(total / 60)} min · ${exCue(ex)}`))),
    notes.map((n) => el('p', { class: 'note' }, n))));
  const pos = runPos(a);
  const cur = segs[Math.min(pos.i, segs.length - 1)];
  const started = !!a.run, paused = a.run && a.run.pausedAt, finished = pos.i >= segs.length;
  const big = el('div', { class: 'card runner ' + (finished ? 'fin' : cur.k) },
    el('div', { class: 'r-what', id: 'rWhat' }, finished ? tr('Done!') : tr(SEG_LABEL[cur.k])),
    el('div', { class: 'r-time', id: 'rTime' }, mmss(finished ? 0 : pos.left)),
    !finished && (cur.pace || (p.run.goal && state.runGoal)) ? el('div', { class: 'r-pace' }, cur.pace ? `${mmss(cur.pace)} /km` : cur.k === 'rest' ? tr('easy jog') : `${easyRange(paces(state.runGoal))} /km`) : null,
    el('div', { class: 'r-next', id: 'rNext' }, nextText(segs, pos.i)),
    el('div', { class: 'r-bar' }, el('div', { id: 'rFill', style: `width:${100 * Math.min(1, pos.elapsed / total)}%` })),
    el('div', { class: 'r-tot muted small', id: 'rTot' }, `${mmss(pos.elapsed)} / ${mmss(total)}`),
    el('div', { class: 'sheet-actions' },
      !started ? el('button', { class: 'btn primary', onclick: () => { a.run = { startedAt: Date.now(), pausedMs: 0, pausedAt: null, lastI: 0 }; a.started = new Date().toISOString(); save(); keepAwake(true); beep(1); vibrate(200); render(); } }, tr('Start'))
        : finished ? null
          : el('button', { class: 'btn', onclick: () => { if (a.run.pausedAt) { a.run.pausedMs += Date.now() - a.run.pausedAt; a.run.pausedAt = null; } else a.run.pausedAt = Date.now(); save(); render(); } }, paused ? tr('Resume') : tr('Pause')),
      started && !finished ? el('button', { class: 'btn', onclick: () => { const ps = runPos(a); a.run.startedAt -= ps.left * 1000; save(); render(); } }, tr('Skip')) : null));
  root.append(big);
  root.append(el('div', { class: 'card' }, el('h2', {}, tr('Plan')),
    el('div', { class: 'segs' }, segs.map((s, i) => el('div', { class: `sg ${s.k}${i === pos.i ? ' cur' : ''}${i < pos.i ? ' past' : ''}`, style: `flex:${s.s}` }))),
    el('ol', { class: 'seglist' }, compactSegs(segs).map((t) => el('li', {}, t)))));
  root.append(el('button', { class: 'btn primary wide big', onclick: openFinishSheet }, tr('Finish run')));
  root.append(el('button', { class: 'btn wide ghost', onclick: openDiscardSheet }, tr('Stop without saving')));
  if (started && !paused && !finished) {
    tick = setInterval(() => {
      const ps = runPos(a);
      if (ps.i !== a.run.lastI) {
        a.run.lastI = ps.i;
        if (ps.i >= segs.length) { a.run.finished = true; vibrate([300, 150, 300, 150, 300]); beep(3, true); save(); render(); return; }
        const k = segs[ps.i].k; vibrate(k === 'run' || k === 'hard' ? [400, 100, 400] : [200]); beep(k === 'run' || k === 'hard' ? 2 : 1, k === 'run' || k === 'hard');
        save(); render(); return;
      }
      $('#rTime').textContent = mmss(ps.left);
      $('#rTot').textContent = `${mmss(ps.elapsed)} / ${mmss(total)}`;
      $('#rFill').style.width = `${100 * Math.min(1, ps.elapsed / total)}%`;
    }, 500);
  }
}
function nextText(segs, i) {
  if (i >= segs.length - 1) return i >= segs.length ? '' : tr('Last part');
  const n = segs[i + 1];
  return tr('Then: {what} {t}', { what: tr(SEG_LABEL[n.k]).toLowerCase(), t: mmss(n.s) });
}
function compactSegs(segs) {
  const out = [];
  let i = 0;
  while (i < segs.length) {
    const a = segs[i], b = segs[i + 1];
    if (b && (a.k === 'run' || a.k === 'hard')) {
      let n = 0, j = i;
      while (segs[j] && segs[j + 1] && segs[j].k === a.k && segs[j].s === a.s && segs[j + 1].k === b.k && segs[j + 1].s === b.s) { n++; j += 2; }
      if (n > 1) { out.push(`${n} × (${mmss(a.s)} ${tr(SEG_LABEL[a.k]).toLowerCase()} + ${mmss(b.s)} ${tr(SEG_LABEL[b.k]).toLowerCase()})`); i = j; continue; }
    }
    out.push(`${mmss(a.s)} ${tr(SEG_LABEL[a.k]).toLowerCase()}`); i++;
  }
  return out;
}

/* ---------- other sport ---------- */
function openOtherSheet() {
  let effort = 2;
  const what = el('input', { type: 'text', placeholder: tr('e.g. football, cycling, swimming') });
  const min = el('input', { type: 'number', inputmode: 'numeric', value: 45 });
  const date = el('input', { type: 'date', value: todayKey(), max: todayKey() });
  const effSeg = el('div', { class: 'seg' });
  const drawEff = () => { effSeg.innerHTML = ''; [[1, 'Easy'], [2, 'Moderate'], [3, 'Hard']].forEach(([v, l]) => effSeg.append(el('button', { class: effort === v ? 'on' : '', onclick: () => { effort = v; drawEff(); } }, tr(l)))); };
  drawEff();
  openSheet(el('div', {}, el('h3', {}, tr('Log another sport')),
    el('div', { class: 'field' }, el('label', {}, tr('What did you do?')), what),
    el('div', { class: 'field' }, el('label', {}, tr('Minutes')), min),
    el('div', { class: 'field' }, el('div', { class: 'lbl' }, tr('How hard was it?')), effSeg),
    el('div', { class: 'field' }, el('label', {}, tr('Date')), date),
    el('div', { class: 'sheet-actions' }, el('button', { class: 'btn', onclick: closeSheet }, tr('Cancel')),
      el('button', { class: 'btn primary', onclick: () => {
        const d = date.value || todayKey();
        const w = { id: uid(), date: d, end: new Date().toISOString(), kind: 'other', what: what.value.trim(), minutes: Number(min.value) || 0, effort, patterns: [] };
        state.workouts.push(w); state.workouts.sort((x, y) => (x.date + (x.end || '')).localeCompare(y.date + (y.end || '')));
        save(true); markTrackerSport(d); closeSheet(); render(); toast(tr('Saved'));
      } }, tr('Save')))));
}

/* ---------- Log ---------- */
function renderLog() {
  const root = $('#view-log'); root.innerHTML = '';
  root.append(el('button', { class: 'btn wide addex', onclick: openOtherSheet }, '+ ' + tr('Log another sport')));
  if (!state.workouts.length) { root.append(el('div', { class: 'card empty' }, el('div', { class: 'big-emoji' }, '📒'), el('p', {}, tr('No workouts yet. Your first one will show up here.')))); return; }
  const weeks = {};
  for (const w of state.workouts) (weeks[weekKey(w.date)] = weeks[weekKey(w.date)] || []).push(w);
  const cur = weekKey(new Date());
  for (const wk of Object.keys(weeks).sort().reverse()) {
    const r = weekResult(state, wk);
    const status = r.met ? '✓ ' + tr('goal') : wk === cur ? tr('in progress') : r.token ? '🛟 ' + tr('rest token') : '';
    root.append(el('div', { class: 'card' },
      el('div', { class: 'card-head' }, el('h2', {}, tr('Week of {d}', { d: fmtDate(wk, { day: 'numeric', month: 'short' }) })), el('span', { class: 'muted' }, `${r.minutes} min ${status ? '· ' + status : ''}`)),
      weeks[wk].slice().reverse().map((w) => el('button', { class: 'logrow', onclick: () => openLogItem(w) },
        el('span', { class: 'li-ic' }, w.kind === 'run' ? '🏃' : w.kind === 'other' ? '⚽' : w.place === 'home' ? '🏠' : '🏋️'),
        el('span', { class: 'li-t' }, el('b', {}, kindLabel(w)), el('small', {}, fmtDate(w.date))),
        w.run && w.run.km && w.run.sec ? el('span', { class: 'li-m' }, `${fmtKm(w.run.km)} km`, el('small', {}, `${fmtPace(w.run.sec / w.run.km)} /km`)) : el('span', { class: 'li-m' }, `${w.minutes} min`, el('small', {}, tr(['', 'Easy', 'Moderate', 'Hard'][w.effort] || '')))))));
  }
}
function openLogItem(w) {
  const kids = [el('h3', {}, kindLabel(w)), el('p', { class: 'muted' }, `${fmtDate(w.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${w.minutes} min · ${tr(['', 'Easy', 'Moderate', 'Hard'][w.effort] || '')}`)];
  if (w.items) {
    for (const it of w.items) {
      const ex = EX_BY_ID[it.ex]; const done = it.sets.filter((s) => s.done);
      if (!done.length) continue;
      kids.push(el('div', { class: 'logex' }, el('b', {}, exName(ex)), el('span', {}, done.map((s) => (s.kg ? `${fmtKg(s.kg)}×` : '') + s.reps + (isTimed(ex) ? 's' : '')).join(' · '))));
    }
  }
  if (w.run && w.run.sec && w.run.km) kids.push(el('div', { class: 'stat3' }, el('div', {}, 'Km', el('b', {}, fmtKm(w.run.km))), el('div', {}, tr('Time'), el('b', {}, fmtDur(w.run.sec))), el('div', {}, tr('Pace'), el('b', {}, fmtPace(w.run.sec / w.run.km)))),
    w.run.feel ? el('p', { class: 'muted small' }, tr('Felt: {f}', { f: tr((FEELS.find((f) => f[0] === w.run.feel) || ['', ''])[1]).toLowerCase() })) : null);
  else if (w.run) kids.push(el('p', {}, compactSegs(w.run.segments || []).join(', ') + (w.run.km ? ` · ${fmtKg(w.run.km)} km` : '')));
  let armed = false;
  const del = el('button', { class: 'btn danger', onclick: () => {
    if (!armed) { armed = true; del.textContent = tr('Tap again to delete'); return; }
    state.workouts = state.workouts.filter((x) => x.id !== w.id); save(true); closeSheet(); render(); toast(tr('Deleted'));
  } }, tr('Delete'));
  kids.push(el('div', { class: 'sheet-actions' }, el('button', { class: 'btn', onclick: closeSheet }, tr('Close')),
    w.items || w.kind !== 'run' ? el('button', { class: 'btn', onclick: () => openEditWorkout(w) }, tr('Edit')) : w.run && w.run.sec ? el('button', { class: 'btn', onclick: () => openRunLog({ edit: w }) }, tr('Edit')) : null, del));
  openSheet(el('div', {}, kids));
}
// Change a saved workout afterwards: minutes, effort, and every set's weight / reps / done
function openEditWorkout(w) {
  const copy = JSON.parse(JSON.stringify({ minutes: w.minutes, effort: w.effort, items: w.items || [] }));
  const num = (v, on, dec) => { const i = el('input', { type: 'number', inputmode: dec ? 'decimal' : 'numeric', value: v ?? '' }); i.onchange = () => on(i.value === '' ? null : Number(String(i.value).replace(',', '.'))); return i; };
  const effSeg = el('div', { class: 'seg' });
  const drawEff = () => { effSeg.innerHTML = ''; [[1, 'Easy'], [2, 'Moderate'], [3, 'Hard']].forEach(([v, l]) => effSeg.append(el('button', { class: copy.effort === v ? 'on' : '', onclick: () => { copy.effort = v; drawEff(); } }, tr(l)))); };
  drawEff();
  const items = copy.items.map((it) => {
    const ex = EX_BY_ID[it.ex];
    return el('div', { class: 'edex' }, el('b', {}, exName(ex)),
      el('div', { class: 'edrow eh' }, el('span', {}, tr('SET')), el('span', {}, ex.w ? 'KG' : ''), el('span', {}, tr('REPS')), el('span', {}, '✓')),
      it.sets.map((s, si) => el('div', { class: 'edrow' }, el('span', {}, si + 1),
        ex.w ? num(s.kg, (v) => { s.kg = v; }, true) : el('span', {}),
        num(s.reps, (v) => { s.reps = v; }),
        el('input', { type: 'checkbox', checked: !!s.done, onchange: (e) => { s.done = e.target.checked; } }))));
  });
  openSheet(el('div', {},
    el('h3', {}, tr('Edit workout')),
    el('p', { class: 'muted small' }, fmtDate(w.date, { weekday: 'long', day: 'numeric', month: 'long' })),
    el('div', { class: 'field' }, el('label', {}, tr('Minutes')), num(copy.minutes, (v) => { copy.minutes = v; })),
    el('div', { class: 'field' }, el('div', { class: 'lbl' }, tr('How hard was it?')), effSeg),
    items,
    el('div', { class: 'sheet-actions' },
      el('button', { class: 'btn', onclick: () => openLogItem(w) }, tr('Back')),
      el('button', { class: 'btn primary', onclick: () => {
        w.minutes = Number(copy.minutes) || w.minutes; w.effort = copy.effort;
        if (w.items) { w.items = copy.items; w.volume = volume(w); }
        save(true); closeSheet(); render(); toast(tr('Saved'));
      } }, tr('Save')))));
}

/* ---------- Skills ---------- */
function renderSkills() {
  const root = $('#view-skills'); root.innerHTML = '';
  const wk = weekKey(new Date());
  const ws = state.workouts.filter((w) => weekKey(w.date) === wk);
  const vol = weekVolume(state, new Date());
  root.append(el('div', { class: 'card' },
    el('div', { class: 'lbl' }, tr('This week')),
    el('div', { class: 'kv' }, el('span', { class: 'muted' }, tr('Workouts')), el('span', {}, String(ws.length))),
    el('div', { class: 'kv' }, el('span', { class: 'muted' }, tr('Minutes')), el('span', {}, `${ws.reduce((a, w) => a + (w.minutes || 0), 0)} / 150`)),
    el('div', { class: 'kv' }, el('span', { class: 'muted' }, tr('kg lifted')), el('span', {}, vol.toLocaleString(LOC())))));
  // personal records for the base lifts (and anything else trained)
  const best = {};
  for (const w of state.workouts) for (const it of w.items || []) for (const x of it.sets) if (x.done && Number(x.kg) > 0) {
    const b0 = best[it.ex]; if (!b0 || x.kg > b0.kg || (x.kg === b0.kg && x.reps > b0.reps)) best[it.ex] = { kg: Number(x.kg), reps: x.reps, date: w.date };
  }
  const order = BASE.map((sl) => sl.id);
  const ids = [...order.filter((id) => best[id]), ...Object.keys(best).filter((id) => !order.includes(id))].slice(0, 10);
  root.append(el('div', { class: 'card' },
    el('div', { class: 'lbl' }, tr('Records')),
    ids.length ? ids.map((id) => el('button', { class: 'kv rowbtn', onclick: () => openExercise(EX_BY_ID[id]) }, el('span', {}, exName(EX_BY_ID[id])), el('span', {}, `${fmtKg(best[id].kg)} kg × ${best[id].reps} ›`)))
      : el('p', { class: 'muted small' }, tr('Your best sets show up here after your first workout.'))));
  root.append(el('div', { class: 'card' }, trainerSection()));
  root.append(el('div', { class: 'card' },
    el('div', { class: 'rec-h' }, el('span', {}, tr('Recovery')), el('small', {}, tr('100 = fully rested'))),
    recovery(state, new Date()).map((r) => el('div', { class: 'rec' }, el('span', {}, tr(r.name)),
      el('div', { class: 'rec-bar' }, el('div', { class: r.pct >= 80 ? 'ok' : r.pct >= 50 ? 'mid' : 'low', style: `width:${Math.max(3, r.pct)}%` })),
      el('span', { class: 'rec-n' }, String(r.pct))))));
  root.append(el('h2', { class: 'sec' }, tr('Exercise levels')));
  root.append(el('p', { class: 'muted small' }, tr('When you pass a test in a workout, the next workout uses the harder version.')));
  const sec = (title, ladders, mode) => {
    root.append(el('h2', { class: 'sec' }, title));
    for (const l of ladders) root.append(ladderCard(l, mode));
  };
  sec(tr('Bodyweight'), SKILL_LADDERS.bodyweight, state.settings.place === 'home' ? 'home' : 'cali');
  sec(tr('Gym'), SKILL_LADDERS.gym, 'gym');
  // running
  const rl = runLevel(state);
  const runSteps = ['EX104', 'EX105', 'EX106', 'EX108'].map((id) => EX_BY_ID[id]);
  const runNext = [tr('Run 30 minutes without walking'), tr('Do 5 runs at an easy pace'), tr('Do one run of 45 minutes or more'), ''][rl - 1];
  root.append(el('h2', { class: 'sec' }, tr('Running')));
  root.append(el('div', { class: 'card ladder' },
    el('div', { class: 'card-head' }, el('h2', {}, tr('Running')), el('span', { class: 'lv' }, tr('level {n} of {m}', { n: rl, m: 4 }))),
    dots(rl, 4),
    el('div', { class: 'cur' }, photo(runSteps[rl - 1], 'sm'), el('div', {}, el('b', {}, exName(runSteps[rl - 1])), runNext ? el('small', {}, tr('Next: {t}', { t: runNext })) : el('small', {}, tr('Top level reached'))))));
}
function dots(n, max, small) {
  return el('div', { class: 'dots' + (small ? ' sm' : '') }, Array.from({ length: max }, (_, i) => el('span', { class: i < n ? 'on' : '' })));
}
function ladderCard(l, mode) {
  const lv = ladderLevel(state, l), max = maxLevel(l);
  const xs = ladderExercises(l);
  const cur = xs.filter((x) => x.lv <= lv).pop() || xs[0];
  const next = xs.find((x) => x.lv > cur.lv);
  const athome = mode === 'home' && !cur.home;
  return el('button', { class: 'card ladder', onclick: () => openLadder(l) },
    el('div', { class: 'card-head' }, el('h2', {}, ladderName(l)), el('span', { class: 'lv' }, tr('level {n} of {m}', { n: lv, m: max }))),
    dots(lv, max),
    el('div', { class: 'cur' }, photo(cur, 'sm'), el('div', {},
      el('b', {}, exName(cur)),
      cur.up && next ? el('small', {}, tr('Test: {t}', { t: testText(cur) })) : el('small', {}, next ? '' : (state.ladders[l] && state.ladders[l].mastered) ? tr('Mastered!') : tr('Top level')),
      athome ? el('small', { class: 'warn-t' }, tr('Needs equipment, not in home workouts')) : null)));
}
function openLadder(l) {
  const lv = ladderLevel(state, l);
  openSheet(el('div', {}, el('h3', {}, ladderName(l)),
    el('p', { class: 'muted small' }, tr('Already further? Tap the level you can do now. The app then starts there.')),
    el('div', { class: 'levels' }, ladderExercises(l).map((x) => el('button', { class: 'lvl' + (x.lv === lv ? ' cur' : x.lv < lv ? ' past' : ''), onclick: () => {
      state.ladders[l] = { level: x.lv, at: todayKey(), manual: true }; save(); closeSheet(); render();
    } }, el('span', { class: 'lvl-n' }, x.lv), photo(x, 'sm'), el('span', { class: 'lvl-t' }, el('b', {}, exName(x)), x.up ? el('small', {}, tr('Test: {t}', { t: testText(x) })) : null)))),
    el('button', { class: 'btn wide', onclick: closeSheet }, tr('Close'))));
}

/* ---------- Settings ---------- */
function renderSettings() {
  const root = $('#view-settings'); root.innerHTML = '';
  const s = state.settings;
  const num = (val, step, min, max, on) => {
    const n = el('b', {}, val);
    return el('div', { class: 'num' }, el('button', { class: 'cb', onclick: () => { const v = Math.max(min, Math.min(max, (Number(n.textContent) || 0) - step)); n.textContent = v; on(v); } }, '−'), n,
      el('button', { class: 'cb plus', onclick: () => { const v = Math.max(min, Math.min(max, (Number(n.textContent) || 0) + step)); n.textContent = v; on(v); } }, '+'));
  };
  root.append(el('div', { class: 'card' }, el('h2', {}, tr('Weekly goal')),
    el('div', { class: 'goal' }, el('span', {}, tr('Strength workouts')), num(s.goals.strength, 1, 0, 7, (v) => { s.goals.strength = v; save(); })),
    el('div', { class: 'goal' }, el('span', {}, tr('Runs')), num(s.goals.runs, 1, 0, 7, (v) => { s.goals.runs = v; save(); })),
    el('p', { class: 'muted small' }, tr('Dutch guideline: at least 150 minutes of moderate exercise a week, with muscle-strengthening at least twice. One rest token per week covers one missed session.'))));
  const sw = s.startWeights || {};
  root.append(el('div', { class: 'card' }, el('h2', {}, tr('Your weights')),
    el('p', { class: 'muted small' }, ANCHORS.map((a) => `${tr(a.name)} ${fmtKg(Math.round(anchorKg(state, a.key) / 2.5) * 2.5)} kg${sw[a.key] ? '' : '*'}`).join(' · ')),
    el('p', { class: 'muted small' }, tr('* = estimate. Used only for exercises you haven’t logged yet; after that, your own sets count.')),
    el('button', { class: 'btn wide', onclick: () => openStartWeights(null) }, tr('Change'))));
  const bwIn = el('input', { type: 'number', inputmode: 'decimal', value: s.bodyweight ?? '', placeholder: state.trackerWeight ? fmtKg(state.trackerWeight) : 'kg' });
  bwIn.onchange = () => { s.bodyweight = bwIn.value ? Number(String(bwIn.value).replace(',', '.')) : null; save(); };
  root.append(el('div', { class: 'card' }, el('h2', {}, tr('About you')),
    el('div', { class: 'field' }, el('label', {}, tr('Bodyweight (kg)')), bwIn,
      el('small', { class: 'muted' }, state.trackerWeight ? tr('Empty = your latest weight from Dagtracker ({kg} kg).', { kg: fmtKg(state.trackerWeight) }) : tr('Used for level-up tests and weight tiers.'))),
    el('div', { class: 'lbl' }, tr('Running')),
    seg([['beginner', tr('Beginner (run-walk)')], ['runner', tr('I can run 30 min')]], s.runner, (v) => { s.runner = v; if (v === 'runner' && (state.runLevel || 1) < 2) state.runLevel = 2; save(); render(); })));
  root.append(el('div', { class: 'card' }, el('h2', {}, 'Dagtracker'),
    el('label', { class: 'toggle' }, el('input', { type: 'checkbox', checked: s.tracker, onchange: (e) => { s.tracker = e.target.checked; save(); } }), tr('Turn on “sport” in Dagtracker after a workout')),
    el('p', { class: 'muted small' }, tr('Works on this phone, also offline. Dagtracker picks it up the next time you open it.'))));
  root.append(el('div', { class: 'card' }, el('h2', {}, 'Taal / Language'),
    seg([['nl', 'Nederlands'], ['en', 'English']], s.lang, (v) => { s.lang = v; save(); render(); })));
  const file = el('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: (e) => { const f = e.target.files[0]; if (f) importJson(f); e.target.value = ''; } });
  let armed = false;
  const delBtn = el('button', { class: 'btn danger wide', onclick: () => {
    if (!armed) { armed = true; delBtn.textContent = tr('Tap again to delete everything'); return; }
    state = freshState(); save(true); try { localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ } render(); toast(tr('All data deleted.'));
  } }, tr('Delete all data'));
  root.append(el('div', { class: 'card' }, el('h2', {}, tr('Your data')),
    el('p', { class: 'muted small' }, tr('Everything is stored on this phone only. {n} workouts logged.', { n: state.workouts.length })),
    el('button', { class: 'btn wide', onclick: exportJson }, tr('Download backup (JSON)')),
    el('label', { class: 'btn wide file-btn' }, el('span', {}, tr('Restore from backup')), file),
    delBtn));
  root.append(el('p', { class: 'muted small center' }, `${tr('Training')} v${APP_VERSION} · ${tr('Photos: Free Exercise DB (public domain)')}`));
  root.append(el('p', { class: 'center' }, el('a', { href: '../', class: 'small' }, tr('Open Dagtracker'))));
}
function exportJson() {
  const blob = new Blob([JSON.stringify({ app: 'sport', ...state, active: null }, null, 1)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `training-backup-${todayKey()}.json` });
  document.body.append(a); a.click(); a.remove();
}
function importJson(f) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!Array.isArray(s.workouts)) throw new Error('bad');
      state = migrate(s); save(true); render(); toast(tr('Backup restored.'));
    } catch (e) { toast(tr('That file is not a Training backup.')); }
  };
  r.readAsText(f);
}

/* ---------- start ---------- */
function bind() {
  document.querySelectorAll('.tabbar button').forEach((b) => (b.onclick = () => setView(b.dataset.view === 'train' && state.active && view !== 'workout' ? 'workout' : b.dataset.view)));
  $('#sheetBackdrop').addEventListener('click', (e) => { if (e.target.id === 'sheetBackdrop') closeSheet(); });
  $('#lvlChip').onclick = () => setView('skills');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (state.active && state.active.started) keepAwake(true);
    if ($('#sheetBackdrop').hidden) renderKeepScroll();
  });
}
(async function init() {
  state = await loadState();
  save(); bind();
  setView(state.active ? 'workout' : 'train');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
