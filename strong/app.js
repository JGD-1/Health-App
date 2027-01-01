/* +❤️ (folder strong/): a short machine workout twice a week plus a walking log. Rules are in rules.js, data stays on the phone. */
'use strict';
const APP_VERSION = '1.4.0';
const LS = 'stronger-app-state';
const TRACKER_INBOX = 'dagtracker-sport-inbox'; // the daily tracker on the same address marks these days as "sport"

/* ---------- state ---------- */
const fresh = () => ({ schema: 3, plan: DEFAULT_PLAN.map((p) => ({ ...p })), settings: { goalWorkouts: 2, goalWalk: 0, stepCm: 72, tracker: false, sound: true }, workouts: [], walks: [], active: null, walkStart: null, tips: [] });
const num = (v, lo, hi, def) => { const n = Number(String(v).replace(',', '.')); return v === '' || v === null || v === undefined || !Number.isFinite(n) ? def : Math.min(hi, Math.max(lo, n)); };
const isDay = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && dayKey(parseDay(k)) === k;
// Used for stored data and for backups, so nothing unexpected reaches the screens
function clean(raw) {
  const f = fresh(), s = raw && typeof raw === 'object' ? raw : {}, arr = (x) => (Array.isArray(x) ? x : []);
  const items = (xs) => arr(xs).filter((i) => i && EX_BY_ID[i.ex]).map((i) => ({ ex: i.ex, tooHeavy: !!i.tooHeavy, why: String(i.why || '').replace(/\W/g, ''), sets: arr(i.sets).map((x) => ({ kg: num(x.kg, 0, 500, 0), reps: num(x.reps, 0, 999, 0), done: !!x.done, ...([0, 2, 5].includes(x.left) ? { left: x.left } : {}), ...(x.typed ? { typed: true } : {}) })) }));
  const g = s.settings || {};
  f.settings = { goalWorkouts: num(g.goalWorkouts, 1, 7, 2), goalWalk: num(g.goalWalk, 0, 2000, 0), stepCm: num(g.stepCm, 40, 110, 72), tracker: !!g.tracker, sound: g.sound !== false };
  const plan = arr(s.plan).filter((p) => p && EX_BY_ID[p.ex]).map((p) => ({ ex: p.ex, sets: num(p.sets, 1, 6, 3), ...(p.extra ? { extra: true } : {}) }));
  if (plan.length) f.plan = plan;
  if (!(s.schema >= 3) && OLD_PLANS.includes(f.plan.map((p) => p.ex).join(' '))) f.plan = fresh().plan;
  f.workouts = arr(s.workouts).filter((w) => w && isDay(w.date)).map((w) => ({ id: num(w.id, 0, 1e15, 0), date: w.date, secs: num(w.secs, 0, 86400, 0), items: items(w.items) }));
  f.walks = arr(s.walks).filter((w) => w && isDay(w.date)).map((w) => ({ id: num(w.id, 0, 1e15, 0), date: w.date, min: num(w.min, 1, 1440, 1), km: num(w.km, 0, 200, null), steps: num(w.steps, 0, 200000, null) }));
  if (s.active && arr(s.active.items).length) f.active = { start: num(s.active.start, 0, 1e15, Date.now()), open: num(s.active.open, 0, 50, 0), restEnd: num(s.active.restEnd, 0, 1e15, 0), ask: s.active.ask ? { i: num(s.active.ask.i, 0, 50, 0), n: num(s.active.ask.n, 0, 7, 0) } : null, items: items(s.active.items) };
  f.tips = arr(s.tips).filter((x) => x === 'goblet');
  if (!(s.schema >= 2)) { // before 1.2.0: take over her wishes, unless something was already changed by hand
    if (f.settings.goalWalk === 150) f.settings.goalWalk = 0;
    if (s.tipDone) f.tips = ['goblet'];
  }
  f.walkStart = num(s.walkStart, 1, 1e15, null);
  return f;
}
let state = fresh();
try { const raw = localStorage.getItem(LS); if (raw) state = clean(JSON.parse(raw)); } catch (e) { /* start fresh, keep the stored text until the next save */ }
function save() {
  try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) { toast('Could not save. Is the phone storage full?'); }
}

/* ---------- helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => dayKey(new Date());
const fmt = (n) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
const day = (k, o) => parseDay(k).toLocaleDateString('en-GB', o || { weekday: 'short', day: 'numeric', month: 'short' });
const clock = (s) => `${Math.floor(s / 60)}:${pad2(Math.floor(s % 60))}`;
const name = (id) => esc(EX_BY_ID[id].en);
const newId = () => Date.now();
const P = {
  gym: '<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>', walk: '<path d="M8 4c2 0 3 2 3 5s-1 4-3 4-3-1-3-4 1-5 3-5zM6 16h4v1a2 2 0 0 1-4 0zM16 8c2 0 3 2 3 5s-1 4-3 4-3-1-3-4 1-5 3-5zM14 20h4"/>', prog: '<path d="M4 20V11M10 20V5M16 20v-7M21 20H2"/>',
  up: '<path d="M12 21V4M5 11l7-7 7 7"/>', down: '<path d="M12 3v17M5 13l7 7 7-7"/>', tick: '<path d="M4 13l5 5L20 6"/>', gear: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  x: '<path d="M5 5l14 14M19 5L5 19"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
};
const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3200); }
const sheet = $('#sheet');
function openSheet(html) { sheet.innerHTML = `<div class="stack">${html}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; figures(sheet); }
function closeSheet() { if (sheet.open) sheet.close(); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });
function figures(root) { for (const el of root.querySelectorAll('[data-fig]')) el.prepend(ANIM.figure(EX_BY_ID[el.dataset.fig], null, { style: 'detail' })); }
const steps = (id) => { const g = GUIDE[id]; return g ? `<div><h3 style="font-size:19px">Set it up</h3><ol class="steps">${g.set.map((x) => `<li>${x}</li>`).join('')}</ol><h3 style="font-size:19px">Do it</h3><ol class="steps">${g.go.map((x) => `<li>${x}</li>`).join('')}</ol></div>` : ''; };
const figure = (id) => `<div class="fig" data-fig="${id}"><p>${esc(EX_BY_ID[id].cen)}</p></div>`;
const kgText = (ex, kg) => (EX_BY_ID[ex].w ? `${fmt(kg)} kg` : 'bodyweight');

/* ---------- the +heart ---------- */
// An own chime, made here. Someone can pick a sound file instead; that file stays on the phone, outside the backup.
const SOUND_LS = 'stronger-app-sound';
let audio = null;
function chime() {
  if (!state.settings.sound) return;
  try {
    const own = localStorage.getItem(SOUND_LS);
    if (own && own.startsWith('data:')) { new Audio(own).play().catch(() => {}); return; }
    audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
    [[659.3, 0], [830.6, 0.09], [987.8, 0.18], [1318.5, 0.3]].forEach(([f, at]) => [1, 2].forEach((h) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
      o.type = 'sine'; o.frequency.value = f * h; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 / (h * h), t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.75);
    }));
  } catch (e) { /* no sound on this phone */ }
}
function heart() {
  const el = document.createElement('div'); el.className = 'heart'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg viewBox="0 0 64 40"><path d="M9 11v18M0 20h18" transform="translate(2 0)" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M44 35C32 27 27 21 27 14a8.500 8.500 0 0 1 17-2 8.500 8.500 0 0 1 17 2c0 7-5 13-17 21z" fill="#ff5f8f"/></svg>';
  (sheet.open ? sheet : document.body).append(el); setTimeout(() => el.remove(), 2400); chime();
}

/* ---------- screens ---------- */
let view = 'home', logWalk = null, editing = false;
function render(top) {
  const v = state.active ? 'workout' : view;
  $('#app').innerHTML = ({ home: editing ? editView : homeView, walk: logWalk ? walkForm : walkView, progress: progressView, workout: workoutView })[v]();
  figures($('#app'));
  if (top) window.scrollTo(0, 0);
  tick(); lockScreen();
}
const nav = (v) => `<nav aria-label="Main">${[['home', 'gym', 'Workout'], ['walk', 'walk', 'Walking'], ['progress', 'prog', 'Progress']].map(([k, i, t]) => `<button data-act="go" data-v="${k}"${k === v ? ' aria-current="page"' : ''}>${icon(i)}${t}</button>`).join('')}</nav>`;

function tipCard(t) {
  const n = nextStep(state, t); if (!n) return '';
  const h = 'Next step: a goblet squat', p = 'You have been training for eight weeks. This is a squat with one dumbbell, in place of the leg press. You can try it for one workout.';
  return `<section class="card"><h2>${h}</h2><p class="muted" style="margin:4px 0 6px">${p}</p><button class="link" data-act="info" data-ex="${n.to}">See how it works</button><div class="btns" style="margin-top:6px"><button class="btn line2" data-act="takeTip">Start with it</button><button class="btn line2" data-act="noTip">Not now</button></div></section>`;
}
function homeView() {
  const t = today(), intro = inIntro(state, t), items = planFor(state, intro), st = weekStats(state, weekOf(t)), run = streak(state, t);
  const shortMin = minutesFor(planFor(state, true)), sets = [...new Set(items.map((i) => i.sets))];
  const rows = items.map((i) => { const p = prescribe(state, i.ex, t); return `<li><button class="line" data-act="info" data-ex="${i.ex}"><span>${name(i.ex)}</span><span class="num${/up|easy/.test(p.why) ? ' up' : ''}">${/up|easy/.test(p.why) ? icon('up') : ''}${kgText(i.ex, p.kg)}</span></button></li>`; }).join('');
  const days = [...'MTWTFSS'].map((l, n) => {
    const k = addDays(weekOf(t), n), g = state.workouts.some((w) => w.date === k), w = state.walks.some((x) => x.date === k);
    return `<div class="day${g ? ' gym' : w ? ' walked' : ''}${k === t ? ' today' : ''}" role="img" aria-label="${day(k, { weekday: 'long' })}: ${g ? 'workout' : ''}${g && w ? ' and ' : ''}${w ? 'walk' : ''}${!g && !w ? 'nothing logged' : ''}">${l}</div>`;
  }).join('');
  const doneToday = state.workouts.some((w) => w.date === t);
  return `<header class="head"><div><div class="lab">${day(t, { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>Today</h1></div><button class="icon" data-act="settings" aria-label="Settings">${icon('gear')}</button></header>
  <main><section class="card"><div class="row"><h2>Full body</h2><span class="num" style="font-size:20px">About ${minutesFor(items)} min</span></div>
  <p class="muted small" style="margin:2px 0 10px">${items.length} exercises, ${sets.length === 1 ? sets[0] : Math.min(...sets) + ' or ' + Math.max(...sets)} sets each${intro ? '. Short for the first two weeks, to get used to it' : ''}</p>
  <ul class="list">${rows}</ul>
  <button class="btn" style="margin-top:12px" data-act="start">${doneToday ? 'Start another workout' : 'Start workout'}</button>
  <div class="row" style="margin-top:4px">${intro ? '<span></span>' : `<button class="link" data-act="start" data-short="1">Short version, ${shortMin} min</button>`}<button class="link" data-act="edit">Change exercises</button></div></section>
  ${tipCard(t)}
  <section><div class="row"><h2>This week</h2><span class="muted small">${run ? `${run} ${run === 1 ? 'week' : 'weeks'} in a row` : ''}</span></div><div class="days">${days}</div>
  <div class="two"><div><div class="lab">Workouts</div><div class="num">${st.workouts}<span class="unit"> of ${state.settings.goalWorkouts}</span></div></div><div><div class="lab">Walking</div><div class="num">${fmt(st.min)}<span class="unit">${state.settings.goalWalk ? ` of ${fmt(state.settings.goalWalk)}` : ''} min</span></div></div></div></section></main>${nav('home')}`;
}

/* plan editor */
function editView() {
  return `<header class="head"><h1>Your exercises</h1></header><main><p class="muted">Changes here count for every next workout. In a workout you can also swap an exercise just for that day.</p>
  <ul class="list">${state.plan.map((p, i) => `<li class="edit"><div class="row"><button class="name" style="text-align:left;min-height:44px" data-act="info" data-ex="${p.ex}">${name(p.ex)}${p.extra ? '<br><span class="muted small" style="font-weight:400">Not in the short version</span>' : ''}</button><div class="step"><button class="icon" data-act="sets" data-i="${i}" data-n="-1" aria-label="One set less" ${p.sets <= 1 ? 'disabled' : ''}>${icon('minus')}</button><span class="num">${p.sets} ${p.sets === 1 ? 'set' : 'sets'}</span><button class="icon" data-act="sets" data-i="${i}" data-n="1" aria-label="One set more" ${p.sets >= 6 ? 'disabled' : ''}>${icon('plus')}</button></div></div>
  <div class="row"><button class="link" data-act="pick" data-i="${i}">Swap</button><div><button class="icon" data-act="move" data-i="${i}" data-n="-1" aria-label="Move ${name(p.ex)} up" ${i ? '' : 'disabled'}>${icon('up')}</button><button class="icon" data-act="move" data-i="${i}" data-n="1" aria-label="Move ${name(p.ex)} down" ${i < state.plan.length - 1 ? '' : 'disabled'}>${icon('down')}</button><button class="icon" data-act="remove" data-i="${i}" aria-label="Remove ${name(p.ex)}" ${state.plan.length > 1 ? '' : 'disabled'}>${icon('x')}</button></div></div></li>`).join('')}</ul>
  <div class="stack"><button class="btn line2" data-act="pick" data-i="-1">Add an exercise</button><button class="btn" data-act="editDone">Done</button><button class="link" data-act="resetPlan">Back to the standard workout</button></div></main>`;
}
const GROUPS = { squat: 'Legs: squat and press', lunge: 'Legs: lunge', hinge: 'Glutes and hamstrings', hpush: 'Chest', vpush: 'Shoulders', hpull: 'Back: rowing', vpull: 'Back: pulling down', core: 'Core', carry: 'Carrying', arms: 'Arms', calves: 'Calves' };
let picking = null; // { where: 'plan'|'active', i }
const pickable = EXERCISES.filter((x) => x.t !== 'Run' && x.t !== 'Warm-up' && GROUPS[x.p]);
function pickSheet(where, i) {
  picking = { where, i };
  openSheet(`<div class="row"><h2>${i < 0 ? 'Add an exercise' : 'Swap exercise'}</h2><button class="icon" data-act="close" aria-label="Close">${icon('x')}</button></div>
  ${where === 'active' ? '<p class="muted small">Only for today. Your standard workout stays the same.</p>' : ''}
  <input class="search" id="q" type="search" placeholder="Search all exercises" aria-label="Search all exercises" autocomplete="off"><div id="results"></div>`);
  results('');
}
function results(q) {
  const list = picking.where === 'plan' ? state.plan : state.active.items;
  const cur = picking.i >= 0 ? EX_BY_ID[list[picking.i].ex] : null, used = new Set(list.map((p) => p.ex));
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const ok = pickable.filter((x) => !used.has(x.id) && (words.length || !NOT_FOR_HER.has(x.id)) && words.every((w) => `${x.en} ${x.e} ${GROUPS[x.p]} ${x.t}`.toLowerCase().includes(w)));
  const rank = (x) => (/Machine|Cable/.test(x.e) ? 0 : x.t === 'Gym' ? 1 : 2);
  const keys = Object.keys(GROUPS).sort((a, b) => (cur ? (b === cur.p) - (a === cur.p) : 0));
  const html = keys.map((k) => { const xs = ok.filter((x) => x.p === k).sort((a, b) => rank(a) - rank(b)); return xs.length ? `<h3 style="font-size:19px;margin:16px 0 6px">${cur && k === cur.p ? 'Works about the same muscles' : GROUPS[k]}</h3><ul class="list">${xs.map((x) => `<li><button class="line" data-act="choose" data-ex="${x.id}"><span>${esc(x.en)}<br><span class="muted small">${x.e === 'None' ? 'No equipment' : esc(x.e)}</span></span></button></li>`).join('')}</ul>` : ''; }).join('');
  $('#results').innerHTML = html || '<p class="muted" style="padding:12px 0">Nothing found. Try a shorter word, such as "row" or "dumbbell".</p>';
}
function infoSheet(id) {
  const ex = EX_BY_ID[id], h = historyOf(state, id).slice(-8).reverse();
  openSheet(`<div class="row"><h2>${esc(ex.en)}</h2><button class="icon" data-act="close" aria-label="Close">${icon('x')}</button></div>${figure(id)}${steps(id)}
  <p class="muted small">${rangeText(ex)}. Stop when you could still do about 2 more.</p>
  <a class="link" style="display:flex;align-items:center" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(ex.en + ' proper form')}">Watch how on YouTube</a>
  ${h.length ? `<h3 style="font-size:19px">Last times</h3><ul class="list">${h.map((x) => `<li class="line"><span class="muted">${day(x.date)}</span><span class="num">${ex.w ? fmt(Math.max(...x.sets.map((s) => s.kg))) + ' kg × ' : ''}${x.sets.map((s) => s.reps).join(', ')}</span></li>`).join('')}</ul>` : ''}`);
}

/* ---------- workout ---------- */
function makeItem(ex, n) {
  const p = prescribe(state, ex, today());
  return { ex, why: p.why, tooHeavy: false, sets: Array.from({ length: n }, () => ({ kg: p.kg, reps: p.reps, done: false })) };
}
const itemDone = (it) => it.sets.every((s) => s.done);
function bannerFor(it) {
  const ex = EX_BY_ID[it.ex], p = prescribe(state, it.ex, today()), kg = `${fmt(p.kg)} kg`;
  if (!ex.w) return '';
  const txt = {
    up: [`${icon('up')}Go heavier: ${kg}`, `You did ${repRange(ex).hi} in every set last time.`, 'go'],
    easy: [`${icon('up')}Go heavier: ${kg}`, 'You had 5 or more left last time.', 'go'],
    down: [`A bit lighter: ${kg}`, 'Last time was too heavy. Build up again from here.'],
    break: [`Welcome back: ${kg}`, 'It has been a while, so this starts a little lighter.'],
    first: [`First time: try ${kg}`, 'After each set, say how many more you could have done. The app then finds your weight.'],
  }[it.why];
  return txt ? `<div class="banner ${txt[2] || ''}"><div class="num">${txt[0]}</div><div class="small">${txt[1]}</div></div>` : '';
}
// Under the set that was just ticked: the reps, and how many more were possible
function askPanel(it, ex, r, n) {
  const s = it.sets[n], from = Math.max(1, r.lo - 2), chips = r.hi - from < 9 ? Array.from({ length: r.hi - from + 1 }, (_, k) => from + k) : [];
  return `<div class="ask">${chips.length ? `<div class="lab" id="askR">Reps you did</div><div class="chips" role="group" aria-labelledby="askR">${chips.map((k) => `<button data-act="did" data-r="${k}" aria-pressed="${s.reps === k}">${k}</button>`).join('')}</div>` : ''}
  ${ex.w ? `<div class="lab" id="askL">How many more could you have done?</div><div class="chips" role="group" aria-labelledby="askL">${[[0, '0–1'], [2, '2–4'], [5, '5 or more']].map(([k, t]) => `<button data-act="left" data-l="${k}">${t}</button>`).join('')}</div>` : ''}</div>`;
}
function workoutView() {
  const a = state.active, it = a.items[a.open] || a.items[0], i = a.items.indexOf(it), ex = EX_BY_ID[it.ex], r = repRange(ex);
  const all = a.items.flatMap((x) => x.sets), done = all.filter((s) => s.done).length, last = (historyOf(state, it.ex).pop() || { sets: [] }).sets;
  const unit = { reps: 'Reps', s: 'Seconds', m: 'Metres', min: 'Minutes' }[r.unit], cls = ex.w ? 'set' : 'set nokg';
  const goal = r.lo === r.hi ? String(r.lo) : `${r.lo}–${r.hi}`, ask = a.ask && a.ask.i === i && it.sets[a.ask.n] && it.sets[a.ask.n].done && r.unit === 'reps' ? a.ask.n : -1;
  const rows = it.sets.map((s, n) => `<div class="${cls}${s.done ? ' done' : ''}"><span class="muted" style="font-weight:700">${n + 1}</span><span class="muted" style="font-size:15px">${last[n] ? (ex.w ? `${fmt(last[n].kg)} × ` : '') + last[n].reps : '–'}</span>${ex.w ? `<input inputmode="decimal" data-set="${n}" data-k="kg" value="${s.kg}" aria-label="Set ${n + 1}, kilos">` : ''}<input inputmode="numeric" data-set="${n}" data-k="reps" value="${s.done || s.typed ? s.reps : ''}" placeholder="${goal}" aria-label="Set ${n + 1}, ${unit.toLowerCase()}"><button class="tick" data-act="tick" data-n="${n}" aria-pressed="${s.done}" aria-label="Set ${n + 1} done">${icon('tick')}</button></div>${n === ask ? askPanel(it, ex, r, n) : ''}`).join('');
  const others = a.items.map((o, n) => (n === i ? '' : `<li><button class="line" data-act="open" data-i="${n}"><span${itemDone(o) ? ' class="muted"' : ''}>${name(o.ex)}</span><span class="num${itemDone(o) ? ' up' : ''}">${itemDone(o) ? icon('tick') + 'Done' : `${o.sets.length} × ${kgText(o.ex, o.sets[0].kg)}`}</span></button></li>`)).join('');
  return `<header class="stats"><div><div class="lab">Time</div><div class="num" id="time">0:00</div></div><div><div class="lab">Sets</div><div class="num">${done} of ${all.length}</div></div><div><div class="lab">Exercise</div><div class="num">${i + 1} of ${a.items.length}</div></div><button class="link" data-act="stop">Stop</button></header>
  <main class="wo"><div class="row" style="align-items:baseline"><h1 style="font-size:30px">${name(it.ex)}</h1></div>
  ${figure(it.ex)}${GUIDE[it.ex] ? `<details class="how"${last.length ? '' : ' open'}><summary>How to set it up</summary>${steps(it.ex)}</details>` : ''}${bannerFor(it)}
  ${i === 0 && done === 0 && ex.w ? `<p class="small muted">Do one easy set first ${it.ex === 'EX008' ? 'with only the bar' : 'with about half the weight'}. You don’t have to log it.</p>` : ''}
  <p><strong>Goal: ${rangeText(ex)} per set.</strong>${r.unit === 'reps' && r.hi > r.lo ? ` <span class="muted">${it.ex === 'EX008' ? 'Stop when you have about 2 left, or when your back no longer stays flat.' : 'Stop when you have about 2 left.'}</span>` : ''}</p>
  <div class="${cls} lab"><span>Set</span><span>Last time</span>${ex.w ? '<span style="text-align:center">kg</span>' : ''}<span style="text-align:center">${unit}</span><span></span></div>${rows}
  <div class="acts">${ex.w ? '<button class="plain" data-act="heavy">Too heavy</button>' + (itemDone(it) ? '' : '<button class="plain" data-act="easy">Too easy</button>') : ''}<button class="plain" data-act="swap">In use? Swap</button><button class="plain" data-act="addSet">Add set</button>${it.sets.length > 1 && !it.sets[it.sets.length - 1].done ? '<button class="plain" data-act="dropSet">Remove set</button>' : ''}</div>
  ${done === all.length ? '<button class="btn" data-act="finish">Finish workout</button>' : itemDone(it) ? '<button class="btn" data-act="next">Next exercise</button>' : ''}
  ${others ? `<div><div class="lab" style="margin-bottom:4px">Other exercises</div><ul class="list">${others}</ul></div>` : ''}</main>
  <footer class="rest" id="rest" hidden><span>Rest</span><span class="num" id="restT"></span><button data-act="more">+15 s</button><button data-act="skip">Skip</button></footer>`;
}
function tick() {
  const a = state.active;
  if (a) {
    $('#time').textContent = clock((Date.now() - a.start) / 1000);
    const left = Math.ceil((a.restEnd - Date.now()) / 1000), el = $('#rest');
    if (a.restEnd && left <= 0) { a.restEnd = 0; save(); if (left > -3 && navigator.vibrate) navigator.vibrate([200, 100, 200]); }
    el.hidden = !(a.restEnd && left > 0);
    if (!el.hidden) $('#restT').textContent = clock(left);
  }
  const w = $('#walkTime'); if (w && state.walkStart) w.textContent = clock((Date.now() - state.walkStart) / 1000);
}
setInterval(tick, 500);
let lock = null;
async function lockScreen() {
  try {
    if (state.active && !lock && document.visibilityState === 'visible' && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    else if (!state.active && lock) await lock.release();
  } catch (e) { lock = null; }
}
let shownDay = today();
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; lockScreen(); tick(); if (today() !== shownDay && !state.active && !logWalk) { shownDay = today(); render(); } });

function finish() {
  const a = state.active, items = a.items.map((i) => ({ ex: i.ex, tooHeavy: i.tooHeavy, sets: i.sets.filter((s) => s.done).map(({ typed, ...s }) => s) })).filter((i) => i.sets.length);
  const secs = Math.round((Date.now() - a.start) / 1000), date = dayKey(new Date(a.start));
  state.active = null;
  if (!items.length) { save(); closeSheet(); render(true); return toast('Nothing was ticked, so nothing is saved.'); }
  state.workouts.push({ id: newId(), date, secs: Math.min(secs, 4 * 3600), items });
  if (state.settings.tracker) markTracker(date);
  save(); view = 'home'; render(true);
  const tomorrow = addDays(today(), 1);
  openSheet(`<h2 style="font-size:32px">Workout done</h2><p class="muted">${items.reduce((n, i) => n + i.sets.length, 0)} sets in ${Math.max(1, Math.round(secs / 60))} min. ${weekStats(state, weekOf(date)).workouts} of ${state.settings.goalWorkouts} workouts this week.</p>
  <h3 style="font-size:19px">Next time</h3><ul class="list">${items.map((i) => { const p = prescribe(state, i.ex, tomorrow); return `<li class="line"><span>${name(i.ex)}</span><span class="num${/up|easy/.test(p.why) ? ' up' : ''}">${/up|easy/.test(p.why) ? icon('up') : ''}${EX_BY_ID[i.ex].w ? kgText(i.ex, p.kg) : p.reps + ' ' + (repRange(EX_BY_ID[i.ex]).unit === 's' ? 'sec' : 'reps')}</span></li>`; }).join('')}</ul><button class="btn" data-act="close">Done</button>`);
  heart();
}
function markTracker(date) {
  try { const box = JSON.parse(localStorage.getItem(TRACKER_INBOX) || '{}') || {}; box[date] = true; localStorage.setItem(TRACKER_INBOX, JSON.stringify(box)); } catch (e) { /* tracker not in use */ }
}

/* ---------- walking ---------- */
const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id);
function walkRow(w) {
  const c = (v, u) => `<span class="num">${v === null ? '–' : fmt(v)}<span class="unit"> ${v === null ? '' : u}</span></span>`;
  return `<li><button class="walk" data-act="editWalk" data-id="${w.id}"><span>${w.date === today() ? 'Today' : day(w.date, daysBetween(w.date, today()) < 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })}</span>${c(w.min, 'min')}${c(w.km === null ? null : Math.round(w.km * 10) / 10, 'km')}${c(w.steps, 'steps')}</button></li>`;
}
function walkView() {
  const st = weekStats(state, weekOf(today())), goal = state.settings.goalWalk, left = goal - st.min, walks = state.walks.slice().sort(byDate).slice(0, 7);
  const prev = weekStats(state, addDays(weekOf(today()), -7)).min, n = state.walks.filter((w) => w.date >= weekOf(today())).length;
  const line = !goal ? `${n} ${n === 1 ? 'walk' : 'walks'} this week. Last week: ${fmt(prev)} minutes.` : left <= 0 ? 'Goal reached.' : `${fmt(left)} minutes to go.`;
  return `<header class="head"><div><div class="lab">This week</div><h1>Walking</h1></div></header><main>
  ${state.walkStart ? `<section class="card"><div class="lab">Walking now</div><div class="num huge" id="walkTime">0:00</div><p class="muted small" style="margin:10px 0 16px">You can lock your phone. The time keeps running.</p><div class="btns"><button class="btn" data-act="stopWalk">Stop and save</button><button class="btn line2" data-act="cancelWalk">Discard</button></div></section>` : ''}
  <section class="card"><div class="num huge">${fmt(st.min)}<span class="unit">${goal ? ` of ${fmt(goal)}` : ''} min</span></div>${goal ? `<div class="track"><i style="width:${Math.min(100, st.min / goal * 100)}%"></i></div>` : '<div style="height:12px"></div>'}<p class="muted" style="font-size:15px">${line}</p>
  <div class="btns" style="margin-top:18px">${state.walkStart ? '' : '<button class="btn" data-act="startWalk">Start walk</button>'}<button class="btn line2" data-act="addWalk">Add a walk</button></div></section>
  <section class="two"><div><div class="lab">Distance this week</div><div class="num">${fmt(Math.round(st.km * 10) / 10)}<span class="unit"> km</span></div></div><div><div class="lab">Steps on walks</div><div class="num">${fmt(st.steps)}</div></div></section>
  <section><h2 style="margin-bottom:8px">Your walks</h2>${walks.length ? `<ul class="list">${walks.map(walkRow).join('')}</ul>` : '<p class="muted">Your walks show up here.</p>'}</section></main>${nav('walk')}`;
}
function walkForm() {
  const w = logWalk, t = today(), y = addDays(t, -1), other = w.date !== t && w.date !== y || w.other;
  const f = (id, l, v, u, note, mode) => `<div class="field"><label for="${id}">${l}</label><div class="inp"><input id="${id}" value="${v === null ? '' : v}" inputmode="${mode}" autocomplete="off"><span>${u}</span></div><p class="muted small" id="${id}Note">${note}</p></div>`;
  return `<header class="head" style="display:block"><button class="link" data-act="closeWalk">Cancel</button><h1>${w.id ? 'Edit walk' : 'Add a walk'}</h1></header><main>
  <div class="opts"><button data-act="walkDay" data-d="${t}" aria-pressed="${w.date === t && !other}">Today</button><button data-act="walkDay" data-d="${y}" aria-pressed="${w.date === y && !other}">Yesterday</button><button data-act="walkDay" data-d="" aria-pressed="${!!other}">Other day</button></div>
  ${other ? `<div class="field"><label for="wDate">Date</label><div class="inp"><input id="wDate" type="date" max="${t}" value="${w.date}"></div></div>` : ''}
  ${f('wMin', 'Time', w.min, 'min', 'This is the only one you have to fill in.', 'numeric')}
  <div class="opts quick">${[10, 15, 20, 30, 45].map((m) => `<button data-act="quick" data-m="${m}">${m} min</button>`).join('')}</div>
  ${f('wSteps', 'Steps', w.steps, 'steps', 'Optional. You can find them in your Ultrahuman app.', 'numeric')}
  ${f('wKm', 'Distance', w.km, 'km', 'Optional. Filled in from your steps if you leave it empty.', 'decimal')}
  <div class="stack" style="margin-top:auto"><button class="btn" data-act="saveWalk">Save walk</button>${w.id ? '<button class="btn danger" data-act="deleteWalk">Delete walk</button>' : ''}</div></main>`;
}
function readWalkForm() {
  const g = (id) => { const el = $('#' + id); return el ? el.value.trim() : ''; }, whole = (s) => s.replace(/[.,\s](?=\d{3}\b)/g, '');
  logWalk.min = g('wMin') === '' ? null : g('wMin'); logWalk.km = g('wKm') === '' ? null : g('wKm'); logWalk.steps = g('wSteps') === '' ? null : whole(g('wSteps'));
  if ($('#wDate')) logWalk.date = $('#wDate').value || logWalk.date;
}

/* ---------- progress ---------- */
function progressView() {
  const ids = [...new Set(state.plan.map((p) => p.ex).concat(state.workouts.slice().sort(byDate).flatMap((w) => w.items.map((i) => i.ex))))].filter((id) => EX_BY_ID[id].w);
  const top = (h) => Math.max(...h.sets.map((s) => s.kg));
  const rows = ids.map((id) => ({ id, h: historyOf(state, id) })).filter((x) => x.h.length).map(({ id, h }) => { const a = top(h[0]), b = top(h[h.length - 1]), d = Math.round((b - a) * 100) / 100; return { id, a, b, d }; });
  const up = rows.filter((r) => r.d > 0).length, wk0 = weekOf(today());
  const weeks = [5, 4, 3, 2, 1, 0].map((n) => addDays(wk0, -7 * n)).map((k) => ({ k, ...weekStats(state, k) })), goal = state.settings.goalWalk;
  const chart = (key, line) => { const max = Math.max(line, 1, ...weeks.map((w) => w[key])), H = 124; return `<div class="chart">${line ? `<div class="goal" style="bottom:${line / max * H}px"></div>` : ''}${weeks.map((w) => `<div class="bar" title="Week of ${day(w.k)}: ${fmt(w[key])}"><span class="num">${fmt(w[key])}</span><i style="height:${w[key] / max * H}px"></i></div>`).join('')}</div><div class="xlab">${weeks.map((w, n) => `<span>${n === 5 ? 'Now' : day(w.k, { day: 'numeric', month: 'short' })}</span>`).join('')}</div>`; };
  const all = state.workouts.map((w) => ({ ...w, type: 'w' })).concat(state.walks.map((w) => ({ ...w, type: 'k' }))).sort(byDate);
  return `<header class="head"><h1>Progress</h1></header><main>
  <section class="card"><h2>Weights you lift</h2>${rows.length ? `<p class="muted small" style="margin:4px 0 8px">${up} of ${rows.length} ${rows.length === 1 ? 'exercise' : 'exercises'} went up since you started.</p>
  <div class="gain lab" style="min-height:28px"><span>Exercise</span><span>Start</span><span>Now</span><span>Gain</span></div><ul class="list">${rows.map((r) => `<li><button class="gain" data-act="info" data-ex="${r.id}"><span>${name(r.id)}</span><span class="muted">${fmt(r.a)}</span><span class="num">${fmt(r.b)} kg</span><b>${r.d > 0 ? '+' + fmt(r.d) : r.d < 0 ? '−' + fmt(-r.d) : '–'}</b></button></li>`).join('')}</ul>` : '<p class="muted" style="margin-top:6px">After your first workout you see here how your weights grow.</p>'}</section>
  <section><h2>Walking, minutes per week</h2>${goal ? `<p class="muted small">The line is your goal of ${fmt(goal)} minutes.</p>` : ''}${chart('min', goal)}</section>
  <section><h2>Steps on walks, per week</h2>${chart('steps', 0)}</section>
  <section><h2 style="margin-bottom:8px">All workouts and walks</h2>${all.length ? `<ul class="list">${all.slice(0, shown).map((x) => `<li><button class="line" data-act="${x.type === 'w' ? 'editWorkout' : 'editWalk'}" data-id="${x.id}"><span>${x.type === 'w' ? 'Workout' : 'Walk'}<br><span class="muted small">${day(x.date)}</span></span><span class="num">${x.type === 'w' ? `${x.items.reduce((n, i) => n + i.sets.length, 0)} sets, ${Math.max(1, Math.round(x.secs / 60))} min` : `${fmt(x.min)} min`}</span></button></li>`).join('')}</ul>${all.length > shown ? '<button class="link" data-act="showMore">Show more</button>' : ''}` : '<p class="muted">Nothing logged yet.</p>'}</section></main>${nav('progress')}`;
}
let shown = 12, editW = null;
function workoutSheet(id) {
  editW = JSON.parse(JSON.stringify(state.workouts.find((w) => w.id === id)));
  openSheet(`<div class="row"><h2>Workout, ${day(editW.date)}</h2><button class="icon" data-act="close" aria-label="Close">${icon('x')}</button></div>${editW.items.map((it, i) => { const w = EX_BY_ID[it.ex].w; return `<div class="stack" style="gap:8px"><strong>${name(it.ex)}</strong>${it.sets.map((s, n) => `<div class="row"><span class="muted" style="width:20px">${n + 1}</span>${w ? `<div class="inp" style="flex:1"><input style="height:50px;font-size:22px" data-e="${i}.${n}.kg" inputmode="decimal" value="${s.kg}" aria-label="Kilos"><span style="top:14px">kg</span></div>` : ''}<div class="inp" style="flex:1"><input style="height:50px;font-size:22px" data-e="${i}.${n}.reps" inputmode="numeric" value="${s.reps}" aria-label="Reps"><span style="top:14px">${repRange(EX_BY_ID[it.ex]).unit === 's' ? 'sec' : 'reps'}</span></div></div>`).join('')}</div>`; }).join('')}
  <button class="btn" data-act="saveWorkout">Save changes</button><button class="btn danger" data-act="deleteWorkout">Delete workout</button>`);
}

/* ---------- settings ---------- */
function settingsSheet() {
  const s = state.settings, f = (k, l, u, note) => `<div class="field"><label for="s_${k}">${l}</label><div class="inp"><input id="s_${k}" data-setting="${k}" inputmode="numeric" value="${s[k]}"><span>${u}</span></div>${note ? `<p class="muted small">${note}</p>` : ''}</div>`;
  openSheet(`<div class="row"><h2>Settings</h2><button class="icon" data-act="close" aria-label="Close">${icon('x')}</button></div>
  ${f('goalWorkouts', 'Workouts per week', '')}${f('goalWalk', 'Walking per week', 'min', '0 means no goal.')}${f('stepCm', 'Length of one step', 'cm', 'Used to work out the distance from your steps.')}
  <label class="row" style="min-height:44px"><span>Also mark workout days in the Daily Tracker<br><span class="muted small">Only if you use that app on this phone.</span></span><input class="switch" type="checkbox" data-setting="tracker" ${s.tracker ? 'checked' : ''}></label>
  <label class="row" style="min-height:44px"><span>Sound with the heart<br><span class="muted small">After a workout and after a walk.</span></span><input class="switch" type="checkbox" data-setting="sound" ${s.sound ? 'checked' : ''}></label>
  <div class="row"><button class="link" data-act="playHeart">Play it</button>${localStorage.getItem(SOUND_LS) ? '<button class="link" data-act="ownOff">Back to the standard sound</button>' : '<label class="link" style="display:flex;align-items:center;cursor:pointer;position:relative">Use your own sound<input type="file" id="ownSound" accept="audio/*" style="position:absolute;opacity:0;width:1px;height:1px"></label>'}</div>
  <p class="muted small">Everything stays on this phone. Make a backup before you change phones.</p>
  <button class="btn line2" data-act="backup">Save a backup</button><label class="btn line2" style="display:flex;align-items:center;justify-content:center;cursor:pointer">Restore a backup<input type="file" id="restore" accept="application/json,.json" style="position:absolute;opacity:0;width:1px;height:1px"></label>
  <p class="muted small">Version ${APP_VERSION}</p>`);
}
const confirmSheet = (title, text, act, label) => openSheet(`<h2>${title}</h2><p class="muted">${text}</p><button class="btn danger" data-act="${act}">${label}</button><button class="btn line2" data-act="close">Cancel</button>`);

/* ---------- actions ---------- */
const A = {
  playHeart: () => { const was = state.settings.sound; state.settings.sound = true; heart(); state.settings.sound = was; },
  ownOff: () => { localStorage.removeItem(SOUND_LS); settingsSheet(); },
  go: (d) => { view = d.v; logWalk = null; editing = false; render(true); },
  close: closeSheet, settings: settingsSheet, info: (d) => infoSheet(d.ex),
  edit: () => { editing = true; render(true); }, editDone: () => { editing = false; render(true); },
  sets: (d) => { const p = state.plan[d.i]; p.sets = Math.min(6, Math.max(1, p.sets + Number(d.n))); save(); render(); },
  move: (d) => { const i = Number(d.i), j = i + Number(d.n); [state.plan[i], state.plan[j]] = [state.plan[j], state.plan[i]]; save(); render(); },
  remove: (d) => { const [p] = state.plan.splice(d.i, 1); save(); render(); toast(`${EX_BY_ID[p.ex].en} removed`); },
  resetPlan: () => confirmSheet('Back to the standard workout?', 'Your own choice of exercises is replaced. Your history stays.', 'resetPlanYes', 'Replace my exercises'),
  resetPlanYes: () => { state.plan = fresh().plan; save(); closeSheet(); render(true); },
  pick: (d) => pickSheet('plan', Number(d.i)),
  swap: () => pickSheet('active', state.active.open),
  choose: (d) => {
    const { where, i } = picking;
    if (where === 'active') {
      const old = state.active.items[i], doneSets = old.sets.filter((s) => s.done), left = Math.max(1, old.sets.length - doneSets.length);
      if (doneSets.length) { old.sets = doneSets; state.active.items.splice(i + 1, 0, makeItem(d.ex, left)); state.active.open = i + 1; } else state.active.items[i] = makeItem(d.ex, old.sets.length);
    } else if (i < 0) state.plan.push({ ex: d.ex, sets: 2, extra: true });
    else state.plan[i].ex = d.ex;
    save(); closeSheet(); render(where === 'active');
  },
  start: (d) => { const items = planFor(state, d.short || inIntro(state, today())); state.active = { start: Date.now(), open: 0, restEnd: 0, items: items.map((i) => makeItem(i.ex, i.sets)) }; save(); render(true); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); },
  takeTip: () => {
    const n = nextStep(state, today()); if (!n) return; state.tips.push(n.id);
    A.start({}); state.active.items = state.active.items.map((i) => (i.ex === n.from ? makeItem(n.to, i.sets.length) : i)); save(); render(true);
  },
  noTip: () => { const n = nextStep(state, today()); if (n) state.tips.push(n.id); save(); render(); toast('You can always swap it under Change exercises.'); },
  open: (d) => { state.active.open = Number(d.i); save(); render(true); },
  next: () => { const a = state.active, n = a.items.length; for (let k = 1; k <= n; k++) { const j = (a.open + k) % n; if (!itemDone(a.items[j])) { a.open = j; break; } } save(); render(true); },
  tick: (d) => { const a = state.active, it = a.items[a.open], s = it.sets[d.n]; s.done = !s.done; delete s.left; a.ask = s.done ? { i: a.open, n: Number(d.n) } : null; if (s.done) a.restEnd = a.items.every(itemDone) ? 0 : Date.now() + restFor(EX_BY_ID[it.ex]) * 1000; else a.restEnd = 0; save(); render(); },
  did: (d) => { const a = state.active, it = a.items[a.ask.i]; it.sets[a.ask.n].reps = Number(d.r); if (!EX_BY_ID[it.ex].w) a.ask = null; save(); render(); },
  left: (d) => {
    const a = state.active, it = a.items[a.ask.i], ex = EX_BY_ID[it.ex], s = it.sets[a.ask.n], todo = it.sets.filter((x) => !x.done);
    s.left = Number(d.l); a.ask = null;
    if (s.left >= EASY_LEFT) { it.tooHeavy = false; const kg = jump(s.kg, ex); todo.forEach((x) => { x.kg = Math.max(x.kg, kg); }); toast(todo.length ? `Next set: ${fmt(todo[0].kg)} kg` : `Next time: ${fmt(kg)} kg`); }
    save(); render();
  },
  more: () => { state.active.restEnd += 15000; save(); tick(); }, skip: () => { state.active.restEnd = 0; save(); tick(); },
  heavy: () => { const it = state.active.items[state.active.open], ex = EX_BY_ID[it.ex], todo = it.sets.filter((s) => !s.done); it.tooHeavy = it.sets.some((s) => s.done); if (!todo.length) { save(); return toast('Next time starts a bit lighter.'); } const kg = lighter(todo[0].kg, ex); todo.forEach((s) => { s.kg = kg; }); save(); render(); toast(`Lowered to ${fmt(kg)} kg`); },
  easy: () => { const it = state.active.items[state.active.open], todo = it.sets.filter((s) => !s.done); if (!todo.length) return; const kg = heavier(todo[0].kg, EX_BY_ID[it.ex]); todo.forEach((s) => { s.kg = kg; }); it.tooHeavy = false; save(); render(); toast(`Raised to ${fmt(kg)} kg`); },
  addSet: () => { const it = state.active.items[state.active.open], l = it.sets[it.sets.length - 1]; if (it.sets.length < 8) it.sets.push({ kg: l.kg, reps: l.reps, done: false }); save(); render(); },
  dropSet: () => { state.active.items[state.active.open].sets.pop(); save(); render(); },
  stop: () => { const n = state.active.items.flatMap((i) => i.sets).filter((s) => s.done).length; openSheet(`<h2>Stop the workout?</h2><p class="muted">${n ? `You did ${n} ${n === 1 ? 'set' : 'sets'}. Those are saved.` : 'You have not ticked a set yet.'}</p>${n ? '<button class="btn" data-act="finish">Stop and save</button>' : ''}<button class="btn line2" data-act="close">Keep going</button><button class="btn danger" data-act="discard">Discard workout</button>`); },
  finish, discard: () => { state.active = null; save(); closeSheet(); view = 'home'; render(true); },
  startWalk: () => { state.walkStart = Date.now(); save(); render(true); },
  stopWalk: () => { const d = dayKey(new Date(state.walkStart)); logWalk = { date: d, min: Math.max(1, Math.round((Date.now() - state.walkStart) / 60000)), km: null, steps: null, timed: true }; render(true); },
  cancelWalk: () => confirmSheet('Discard this walk?', 'The time is not saved.', 'cancelWalkYes', 'Discard walk'),
  cancelWalkYes: () => { state.walkStart = null; save(); closeSheet(); render(true); },
  addWalk: () => { logWalk = { date: today(), min: null, km: null, steps: null }; render(true); },
  editWalk: (d) => { const w = state.walks.find((x) => x.id === Number(d.id)); logWalk = { ...w, back: view }; view = 'walk'; render(true); },
  closeWalk: () => { view = logWalk.back || 'walk'; logWalk = null; render(true); },
  walkDay: (d) => { readWalkForm(); logWalk.other = !d.d; if (d.d) logWalk.date = d.d; render(); },
  quick: (d) => { $('#wMin').value = d.m; const n = $('#wMinNote'); n.textContent = 'This is the only one you have to fill in.'; n.className = 'muted small'; },
  saveWalk: () => {
    readWalkForm(); const w = logWalk, min = Math.round(num(w.min, 0, 1440, 0)), bad = (t) => { const n = $('#wMinNote'); n.textContent = t; n.className = 'err small'; $('#wMin').focus(); };
    if (min < 1) return bad('Fill in how many minutes you walked.');
    if (!isDay(w.date) || w.date > today()) return toast('Choose today or an earlier day.');
    const steps = w.steps === null ? null : Math.round(num(w.steps, 0, 200000, 0)) || null;
    const km = w.km === null ? (steps ? kmFromSteps(steps, state.settings.stepCm) : null) : num(w.km, 0, 200, null);
    const rec = { id: w.id || newId(), date: w.date, min, km, steps }, i = state.walks.findIndex((x) => x.id === w.id);
    if (i >= 0) state.walks[i] = rec; else state.walks.push(rec);
    if (w.timed) state.walkStart = null;
    save(); A.closeWalk(); if (i >= 0) toast('Walk saved'); else heart();
  },
  deleteWalk: () => confirmSheet('Delete this walk?', 'This can’t be undone.', 'deleteWalkYes', 'Delete walk'),
  deleteWalkYes: () => { state.walks = state.walks.filter((x) => x.id !== logWalk.id); save(); closeSheet(); A.closeWalk(); },
  showMore: () => { shown += 30; render(); },
  editWorkout: (d) => workoutSheet(Number(d.id)),
  saveWorkout: () => { for (const el of sheet.querySelectorAll('[data-e]')) { const [i, n, k] = el.dataset.e.split('.'), s = editW.items[i].sets[n]; s[k] = num(el.value, 0, k === 'kg' ? 500 : 999, s[k]); } state.workouts = state.workouts.map((w) => (w.id === editW.id ? editW : w)); save(); closeSheet(); render(); toast('Changes saved'); },
  deleteWorkout: () => confirmSheet('Delete this workout?', 'This can’t be undone.', 'deleteWorkoutYes', 'Delete workout'),
  deleteWorkoutYes: () => { state.workouts = state.workouts.filter((w) => w.id !== editW.id); save(); closeSheet(); render(); },
  backup: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })); a.download = `stronger-backup-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) A[b.dataset.act](b.dataset); });
document.addEventListener('focusin', (e) => { if (e.target.matches('.set input, [data-e], [data-setting]:not([type=checkbox])')) e.target.select(); });
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') results(t.value);
  if (t.id === 'wMin') { const n = $('#wMinNote'); n.textContent = 'This is the only one you have to fill in.'; n.className = 'muted small'; }
  if (t.dataset.set !== undefined && state.active) {
    const sets = state.active.items[state.active.open].sets, n = Number(t.dataset.set), k = t.dataset.k, v = num(t.value, 0, k === 'kg' ? 500 : 999, null);
    if (v === null) return;
    sets[n][k] = k === 'kg' ? v : Math.round(v);
    if (k === 'reps') { sets[n].typed = true; document.querySelectorAll('[data-act=did]').forEach((b) => { if (state.active.ask && state.active.ask.n === n) b.setAttribute('aria-pressed', Number(b.dataset.r) === sets[n].reps); }); }
    // a new weight also counts for the sets that follow
    if (k === 'kg') sets.forEach((s, j) => { if (j > n && !s.done) { s.kg = v; $(`[data-set="${j}"][data-k="kg"]`).value = v; } });
    save();
  }
});
let restoring = null;
A.restoreYes = () => { state = restoring; save(); closeSheet(); view = 'home'; render(true); toast('Backup restored'); };
document.addEventListener('change', async (e) => {
  const t = e.target, k = t.dataset.setting;
  if (k) { if (k === 'tracker' || k === 'sound') state.settings[k] = t.checked; else { const lim = { goalWorkouts: [1, 7], goalWalk: [0, 2000], stepCm: [40, 110] }[k]; state.settings[k] = Math.round(num(t.value, ...lim, state.settings[k])); t.value = state.settings[k]; } save(); render(); }
  if (t.id === 'ownSound' && t.files[0]) {
    const file = t.files[0]; if (file.size > 700000) return toast('That file is too big. Pick a clip of a few seconds.');
    const rd = new FileReader(); rd.onload = () => { const au = new Audio(rd.result); au.onerror = () => toast('This phone cannot play that file.'); au.oncanplaythrough = () => { au.oncanplaythrough = null; try { localStorage.setItem(SOUND_LS, rd.result); } catch (err) { return toast('There is no room to save that sound.'); } settingsSheet(); heart(); }; au.load(); }; rd.readAsDataURL(file);
  }
  if (t.id === 'restore' && t.files[0]) {
    try { const raw = JSON.parse(await t.files[0].text()); if (!Array.isArray(raw.workouts) || !Array.isArray(raw.walks)) throw 0; restoring = clean(raw); confirmSheet('Restore this backup?', `It has ${restoring.workouts.length} workouts and ${restoring.walks.length} walks. It replaces what is on this phone now.`, 'restoreYes', 'Replace with backup'); } catch (err) { toast('That file is not a backup of this app.'); }
  }
});
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
