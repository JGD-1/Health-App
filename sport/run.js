/* Hardlopen tab: goal, this week's runs (you pick which one today), the whole plan, logging from your watch.
   The plan itself comes from runplan.js. Uses the helpers in app.js (el, tr, openSheet, save, ...). */
'use strict';

const RUN_TYPE_NAMES = {
  easy: 'Easy run', long: 'Long run', longmp: 'Long run + race pace', intervals: 'Intervals', tempo: 'Tempo run', strides: 'Easy + strides',
  fartlek: 'Fartlek', hills: 'Hill repeats', mp: 'Race pace', race: 'Race', runwalk: 'Run-walk', free: 'Run',
};
const PART_NAMES = { long: 'Long run', warm: 'Warm up', cool: 'Cool down', easy: 'Easy running', hard: 'Fast', tempo: 'Tempo', mp: 'Race pace', rest: 'Jog', walk: 'Walk', run: 'Run' };
const DIST_NAMES = { 5: '5 km', 10: '10 km', 21: 'Half marathon', 42: 'Marathon' };
const FEELS = [['easy', 'Easy going'], ['good', 'Good'], ['hard', 'Tough'], ['pain', 'Pain']];
let runPick = null; // slot picked on the Hardlopen tab
let planOpenWk = null;

const fmtPace = (s) => (s ? mmss(s) : '');
function fmtKm(x) { return (Math.round(x * 10) / 10).toLocaleString(LOC(), { maximumFractionDigits: 1 }); }
function fmtDur(sec) {
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
function fmtGoal(sec) { const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return `${h}:${String(m).padStart(2, '0')}`; }
// "26:03", "26.03" or "1:47:30" → seconds. hm = true reads two parts as h:mm (marathon, goal time).
function parseDur(str, hm) {
  const p = String(str || '').trim().split(/[:.,\s]+/).filter(Boolean).map(Number);
  if (!p.length || p.some((x) => Number.isNaN(x))) return null;
  if (p.length === 1) return hm ? p[0] * 3600 : p[0] * 60;
  if (p.length === 2) return hm ? p[0] * 3600 + p[1] * 60 : p[0] * 60 + p[1];
  return p[0] * 3600 + p[1] * 60 + p[2];
}
function runTypeName(t) { return tr(RUN_TYPE_NAMES[t] || 'Run'); }
function easyRange(pc) { return `${fmtPace(pc.e[0])}–${fmtPace(pc.e[1])}`; }
function longRange(pc) { return `${fmtPace(pc.long[0])}–${fmtPace(pc.long[1])}`; }
function goalName(g) { return g.name ? `${tr(DIST_NAMES[g.dist])} ${g.name}` : tr(DIST_NAMES[g.dist]); }

// One line under the run's name
function runSub(r, pc) {
  const i = r.info || {};
  if (r.type === 'intervals') return tr('{n} × {m} m at {p} /km · {j} m jog between', { n: i.n, m: i.m, p: fmtPace(i.pace), j: i.m <= 400 ? 200 : 400 });
  if (r.type === 'tempo') return tr('{k} km tempo at {p} /km', { k: i.tkm, p: fmtPace(i.pace) });
  if (r.type === 'fartlek') return tr('10 × 1 min fast, 1 min easy');
  if (r.type === 'hills') return tr('8 × 75 s uphill (bridge or slope), jog down');
  if (r.type === 'long') return tr('steady · {p} /km', { p: longRange(pc) });
  if (r.type === 'strides') return tr('{p} /km, then 6 × 20 s fast', { p: easyRange(pc) });
  if (r.type === 'mp') return tr('{k} km at race pace {p} /km', { k: fmtKm(i.mpKm), p: fmtPace(pc.m) });
  if (r.type === 'longmp') return tr('{p} /km, last {k} km at race pace {m} /km', { k: i.mpKm, p: longRange(pc), m: fmtPace(pc.m) });
  if (r.type === 'race') return tr('Race day! Start at {p} /km', { p: fmtPace(pc.m) });
  return tr('easy · {p} /km', { p: easyRange(pc) });
}
// The big box under the week list: what to do, in plain steps
function runSteps(r, pc) {
  const out = [];
  for (const p of r.parts) {
    if (p.k === 'rest') continue;
    const what = tr(PART_NAMES[p.k]);
    const amount = p.km ? `${fmtKm(p.km)} km` : p.s >= 60 ? `${Math.round(p.s / 60)} min` : `${p.s} s`;
    const pace = p.pace ? fmtPace(p.pace) + ' /km' : p.k === 'long' ? longRange(pc) + ' /km' : p.k === 'easy' || p.k === 'warm' || p.k === 'cool' ? easyRange(pc) + ' /km' : p.hill ? tr('hard, uphill') : p.stride ? tr('fast, not a sprint') : '';
    out.push({ what, amount, pace });
  }
  // fold repeats
  const folded = [];
  for (const s of out) {
    const l = folded[folded.length - 1];
    if (l && l.what === s.what && l.amount === s.amount && l.pace === s.pace) l.n++; else folded.push({ ...s, n: 1 });
  }
  return folded.map((s) => `${s.n > 1 ? s.n + ' × ' : ''}${s.amount} ${s.what.toLowerCase()}${s.pace ? ' · ' + s.pace : ''}`);
}
function noteLine(n) {
  if (n.k === 'restart') return tr('No runs in the last 30 days, so the plan starts carefully again.');
  if (n.k === 'hold') return tr('Your last run felt hard, so the long run stays the same length this week.');
  if (n.k === 'pain') return tr('You marked pain. The rest of this week is easy and 20% shorter. Pain that gets worse while running: stop and rest.');
  if (n.k === 'skip') return tr('Not enough days left for every run. Skip the grey one(s); don’t cram them in.');
  if (n.k === 'yesterday') return tr('You ran yesterday, so an easy run is best today.');
  return '';
}

/* ---------- the tab ---------- */
function renderRunTab() {
  const root = $('#view-run'); root.innerHTML = '';
  const g = state.runGoal;
  if (state.active && state.active.plan.kind === 'run') {
    root.append(el('div', { class: 'card resume' }, el('div', {}, el('b', {}, tr('Run in progress'))),
      el('button', { class: 'btn primary', onclick: () => setView('workout') }, tr('Continue'))));
  }
  if (!g) {
    root.append(el('div', { class: 'card' },
      el('div', { class: 'today-head' }, el('b', {}, tr('Running goal'))),
      el('p', {}, tr('Pick a race and a date. You get a plan with 3 or 4 runs a week that adjusts itself to what you actually run.')),
      el('button', { class: 'btn primary wide big', onclick: () => openGoalSheet() }, tr('Set a goal')),
      el('button', { class: 'linkbtn', onclick: () => openRunLog({}) }, tr('Log a run without a plan'))));
    return;
  }
  const today = new Date();
  const info = weeksInfo(g, today);
  const pc = paces(g);
  if (daysBetween(g.date, today) > 0) {
    root.append(el('div', { class: 'card' },
      el('div', { class: 'today-head' }, el('b', {}, goalName(g))),
      el('p', {}, tr('Your race day has passed. How did it go? Set your next goal when you are ready.')),
      el('button', { class: 'btn primary wide big', onclick: () => openGoalSheet() }, tr('New goal')),
      el('button', { class: 'linkbtn', onclick: () => openRunLog({}) }, tr('Log a run without a plan'))));
    return;
  }
  root.append(goalCard(g, info, pc));
  root.append(el('div', { class: 'seg2' },
    el('button', { class: runView === 'week' ? 'on' : '', onclick: () => { runView = 'week'; render(); } }, tr('Week')),
    el('button', { class: runView === 'month' ? 'on' : '', onclick: () => { runView = 'month'; render(); } }, tr('Month'))));
  root.append(runView === 'month' ? monthCard(g, pc, today) : weekCalCard(g, pc, today));
  root.append(el('button', { class: 'btn wide ghost', onclick: () => openPlanSheet() }, tr('See the whole plan')));
  root.append(el('button', { class: 'linkbtn', onclick: () => openRunLog({}) }, tr('Ran something else? Log a run')));
}
function goalCard(g, info, pc) {
  const weeksLeft = Math.max(0, Math.ceil(daysBetween(new Date(), g.date) / 7));
  const phases = ['base', 'build', 'peak', 'taper'];
  const count = { base: 0, build: 0, peak: 0, taper: 0 };
  for (let i = 1; i <= info.total; i++) { const ph = phaseOf(info, i); count[ph === 'race' ? 'taper' : ph]++; }
  const curPh = phaseOf(info, info.idx) === 'race' ? 'taper' : phaseOf(info, info.idx);
  const curIdx = phases.indexOf(curPh);
  return el('div', { class: 'card rgoal' },
    el('div', { class: 'rg-head' }, el('b', {}, goalName(g)), el('button', { class: 'lnk', onclick: () => openGoalSheet(g) }, tr('Change'))),
    el('div', { class: 'muted small' }, fmtDate(g.date, { weekday: 'long', day: 'numeric', month: 'long' })),
    el('div', { class: 'wk-stats' },
      el('div', {}, tr('Goal'), el('b', {}, g.mode === 'time' && g.goalSec ? fmtGoal(g.goalSec) : tr('Finish'))),
      el('div', {}, tr('To go'), el('b', {}, `${weeksLeft} ${tr('wk')}`)),
      el('div', {}, tr('Race pace'), el('b', {}, fmtPace(pc.m)))),
    el('div', { class: 'rphase' }, phases.map((p, i) => el('div', { class: i < curIdx ? 'done' : i === curIdx ? 'cur' : '', style: `flex:${Math.max(1, count[p])}` }))),
    el('div', { class: 'rphl' }, phases.map((p) => el('span', {}, tr({ base: 'Base', build: 'Build', peak: 'Peak', taper: 'Taper' }[p])))),
    g.mode === 'time' && g.goalSec && pc.predicted > g.goalSec * 1.04 ? el('p', { class: 'muted small' }, tr('Your race times now predict about {t}. The plan works on closing that gap.', { t: fmtGoal(pc.predicted) })) : null);
}
function weekRunsCard(g, plan, pc, today) {
  const sug = suggestRun(plan, today);
  if (!runPick || !plan.runs.some((r) => r.slot === runPick && !r.done)) runPick = sug ? sug.slot : null;
  const sel = plan.runs.find((r) => r.slot === runPick);
  const open = plan.runs.filter((r) => !r.done).length;
  const tag = plan.phase === 'race' ? tr('Race week') : plan.light ? tr('Lighter week') : plan.phase === 'taper' ? tr('Taper') : null;
  const rows = plan.runs.map((r, i) => {
    const done = r.done;
    const cls = 'rday' + (r.slot === runPick && !done ? ' today' : '') + (r.skip ? ' skip' : '') + (done ? ' done' : '');
    const right = done ? `${fmtKm(done.run.km || 0)} km` : r.slot === 'race' ? `${fmtKm(r.km)} km` : `${fmtKm(r.km)} km`;
    const sub = done ? `${fmtDate(done.date)}${done.run.sec && done.run.km ? ' · ' + fmtPace(done.run.sec / done.run.km) + ' /km' : ''}` : r.skip ? tr('skip this week') : runSub(r, pc);
    return el('button', { class: cls, onclick: () => { if (done) openLogItem(done); else { runPick = r.slot; renderKeepScroll(); } } },
      el('span', { class: 'd' }, done ? el('i', { class: 'rtick' }, '✓') : String(i + 1)),
      el('span', { class: 'dt' }, el('b', {}, runTypeName(r.type) + (r.eased ? ' · ' + tr('eased') : '')), el('small', {}, sub)),
      el('span', { class: 'v' }, right));
  });
  for (const x of plan.extra) rows.push(el('button', { class: 'rday done', onclick: () => openLogItem(x) }, el('span', { class: 'd' }, el('i', { class: 'rtick' }, '✓')),
    el('span', { class: 'dt' }, el('b', {}, tr('Extra run')), el('small', {}, fmtDate(x.date))), el('span', { class: 'v' }, `${fmtKm(runKm(x))} km`)));
  const ranKm = runsOf(state).filter((w) => weekKey(w.date) === plan.wk).reduce((a, w) => a + runKm(w), 0);
  const box = sel && !sel.done ? el('div', { class: 'rzone' },
    el('b', {}, sel.type === 'intervals' || sel.type === 'tempo' ? runSub(sel, pc).split(' · ')[0] : sel.type === 'race' ? fmtPace(pc.m) + ' /km' : sel.type === 'mp' || sel.type === 'longmp' ? `${fmtPace(pc.m)} /km` : sel.type === 'long' ? `${longRange(pc)} /km` : `${easyRange(pc)} /km`),
    el('ol', { class: 'steps' }, runSteps(sel, pc).map((s) => el('li', {}, s))),
    el('span', { class: 'small' }, tr('About {t} in total', { t: fmtDur(sel.sec) }))) : null;
  return el('div', { class: 'card rweek' },
    el('div', { class: 'week-head' }, el('span', { class: 'lbl' }, tr('Week {i} of {n}', { i: plan.i, n: plan.total }) + (tag ? ' · ' + tag : '')),
      el('span', { class: 'muted small' }, `${fmtKm(ranKm)} / ${fmtKm(plan.km)} km`)),
    el('div', { class: 'lbl sub' }, open ? tr('Pick the run you do today') : tr('All runs of this week done')),
    rows,
    plan.notes.map((n) => noteLine(n)).filter(Boolean).map((t) => el('p', { class: 'note' }, t)),
    box,
    sel && !sel.done ? el('button', { class: 'btn primary wide big go', onclick: () => startGoalRun(g, plan, sel) }, tr('Start {what}', { what: runTypeName(sel.type).toLowerCase() })) : null,
    sel && !sel.done ? el('div', { class: 'rbtns' },
      el('button', { class: 'lnk', onclick: () => openRunLog({ planned: sel, wk: plan.wk }) }, tr('Already ran? Fill it in')),
      ['q', 'm', 'e'].includes(sel.slot) ? el('button', { class: 'lnk', onclick: () => openSwapSheet(g, plan, sel) }, tr('Other workout')) : null) : null);
}

/* ---------- swap a run for another kind (this week only) ---------- */
function openSwapSheet(g, plan, sel) {
  const opts = ['intervals', 'tempo', 'fartlek', 'hills', 'easy'];
  if (g.mode === 'time' && RUN_CFG[g.dist].mp) opts.splice(4, 0, 'mp');
  const pc = paces(g);
  openSheet(el('div', {},
    el('h3', {}, tr('Other workout')),
    el('p', { class: 'muted small' }, tr('For this week only. Next week the plan picks again.')),
    opts.map((t) => el('button', { class: 'addrow', onclick: () => {
      g.swaps = g.swaps || {}; g.swaps[plan.wk] = Object.assign({}, g.swaps[plan.wk], { [sel.slot]: t });
      save(); closeSheet(); render();
    } }, el('span', {}, runTypeName(t)), el('small', {}, { intervals: fmtPace(pc.i) + ' /km', tempo: fmtPace(pc.t) + ' /km', fartlek: tr('on feel'), hills: tr('strength for your legs'), mp: fmtPace(pc.m) + ' /km', easy: easyRange(pc) + ' /km' }[t]))),
    el('div', { class: 'sheet-actions' }, el('button', { class: 'btn', onclick: closeSheet }, tr('Cancel')))));
}

/* ---------- run with the timer ---------- */
function startGoalRun(g, plan, r) {
  if (state.active) { toast(tr('Finish or stop the workout in progress first.')); setView('workout'); return; }
  const pc = paces(g);
  const segs = runSegments(r, pc);
  state.active = { id: uid(), plan: { kind: 'run', minutes: Math.round(r.sec / 60), estimate: Math.round(r.sec / 60), notes: [], run: { type: r.type, segments: segs, goal: { wk: plan.wk, slot: r.slot, km: r.km, sec: r.sec } } }, created: new Date().toISOString(), started: null, rest: null, run: null };
  save(); setView('workout');
}

/* ---------- log a run (after the timer, or typed over from the watch) ---------- */
function openRunLog(o) {
  const a = o.active;
  const w0 = o.edit;
  const planned = o.planned || (a && a.plan.run.goal ? { km: a.plan.run.goal.km, sec: a.plan.run.goal.sec, type: a.plan.run.type, slot: a.plan.run.goal.slot } : null);
  const date = el('input', { type: 'date', value: w0 ? w0.date : todayKey(), max: todayKey() });
  const km = el('input', { type: 'text', inputmode: 'decimal', placeholder: planned ? fmtKm(planned.km) : 'km', value: w0 && w0.run.km ? fmtKm(w0.run.km) : '' });
  const secGuess = w0 ? w0.run.sec || w0.minutes * 60 : a && a.started && Date.now() - new Date(a.started) > 5 * 60000 ? Math.round((Date.now() - new Date(a.started)) / 1000) : null;
  const time = el('input', { type: 'text', inputmode: 'decimal', placeholder: planned ? fmtDur(planned.sec) : 'u:mm:ss', value: secGuess ? fmtDur(secGuess) : '' });
  let feel = w0 ? w0.run.feel || 'good' : 'good';
  const paceOut = el('b', {}, '–');
  const readKm = () => Number(String(km.value || (planned ? planned.km : '')).replace(',', '.')) || 0;
  const readSec = () => { const v = time.value || (planned ? fmtDur(planned.sec) : ''); const p = String(v).split(/[:.,\s]+/).filter(Boolean); return parseDur(v, false) && p.length === 2 && Number(p[0]) < 10 && readKm() > 12 ? parseDur(v, true) : parseDur(v, false); };
  const upd = () => { const k = readKm(), s = readSec(); paceOut.textContent = k && s ? fmtPace(s / k) : '–'; };
  km.oninput = upd; time.oninput = upd; upd();
  const feelSeg = el('div', { class: 'rchips' });
  const drawFeel = () => { feelSeg.innerHTML = ''; FEELS.forEach(([v, l]) => feelSeg.append(el('button', { class: 'rchip' + (feel === v ? ' on' : ''), onclick: () => { feel = v; drawFeel(); } }, tr(l)))); };
  drawFeel();
  const title = planned ? runTypeName(planned.type) : w0 ? runTypeName(w0.run.type) : tr('Run');
  openSheet(el('div', {},
    el('h3', {}, w0 ? tr('Edit run') : tr('Run done')),
    el('p', { class: 'muted small' }, title + (planned ? ' · ' + tr('planned {k} km', { k: fmtKm(planned.km) }) : '')),
    el('div', { class: 'lbl' }, tr('From your watch')),
    el('div', { class: 'g2' }, el('label', { class: 'inp' }, km, el('small', {}, 'km')), el('label', { class: 'inp' }, time, el('small', {}, tr('time')))),
    el('div', { class: 'stat3' }, el('div', {}, tr('Pace'), paceOut), planned ? el('div', {}, tr('Planned'), el('b', {}, planned.type === 'intervals' || planned.type === 'tempo' ? fmtPace(planned.sec / planned.km) : fmtPace(planned.sec / planned.km))) : null),
    el('div', { class: 'lbl' }, tr('How did it feel?')), feelSeg,
    el('div', { class: 'field' }, el('label', {}, tr('Date')), date),
    el('div', { class: 'sheet-actions' }, el('button', { class: 'btn', onclick: closeSheet }, tr('Back')),
      el('button', { class: 'btn primary', onclick: () => {
        const k = readKm(), s = readSec();
        if (!k || !s) { toast(tr('Fill in km and time.')); return; }
        saveRun({ a, w0, planned, wk: o.wk, date: date.value || todayKey(), km: k, sec: s, feel });
      } }, tr('Save')))));
}
function saveRun(x) {
  const g = state.runGoal;
  const effort = { easy: 1, good: 2, hard: 3, pain: 3 }[x.feel];
  let w = x.w0;
  if (w) {
    Object.assign(w, { date: x.date, minutes: Math.max(1, Math.round(x.sec / 60)), effort });
    Object.assign(w.run, { km: x.km, sec: x.sec, feel: x.feel });
    if (w.run.week) w.run.week = weekKey(x.date);
  } else {
    const p = x.planned;
    w = { id: x.a ? x.a.id : uid(), date: x.date, start: x.a ? x.a.started : null, end: new Date().toISOString(), kind: 'run', place: null, planned: p ? Math.round(p.sec / 60) : null, minutes: Math.max(1, Math.round(x.sec / 60)), effort, patterns: [], completed: true,
      run: { type: p ? p.type : 'free', slot: p ? p.slot : null, week: p ? weekKey(x.date) : null, km: x.km, sec: x.sec, feel: x.feel, plannedKm: p ? p.km : null, plannedSec: p ? p.sec : null, segments: x.a ? x.a.plan.run.segments : [] } };
    state.workouts.push(w);
    try { w.events = applyProgress(state, w); } catch (e) { w.events = []; }
    if (g && p) w.run.paceChange = adaptPaces(g, w);
  }
  state.workouts.sort((p, q) => (p.date + (p.end || '')).localeCompare(q.date + (q.end || '')));
  if (x.a) { state.active = null; keepAwake(false); }
  save(true); markTrackerSport(x.date);
  closeSheet();
  runPick = null;
  if (x.a) setView('run'); else render();
  if (!x.w0) showRunSummary(w, g);
}
function showRunSummary(w, g) {
  const nx = g ? afterRun(state, g, w) : [];
  const pc = g ? paces(g) : null;
  const longest = Math.max(0, ...runsOf(state).filter((x) => x.id !== w.id).map(runKm));
  // what's next: the runs left this week, or next week's long run and quality run
  let nextLbl = tr('Still this week'), rows = [];
  if (g) {
    const cur = weekPlan(state, g, weekKey(w.date), new Date());
    const left = cur ? cur.runs.filter((r) => !r.done && !r.skip) : [];
    if (left.length) rows = left.map((r) => el('div', { class: 'nx' }, el('span', {}, runTypeName(r.type)), el('b', { class: 'pill ' + (r.slot === 'l' ? 'up' : 'eq') }, `${fmtKm(r.km)} km`)));
    else {
      nextLbl = tr('Next week');
      rows = nx.map((n) => {
        if (n.k === 'long') return el('div', { class: 'nx' }, el('span', {}, tr('Next long run')), el('b', { class: 'pill up' }, `${fmtKm(n.km)} km`));
        if (n.k === 'q') return el('div', { class: 'nx' }, el('span', {}, runTypeName(n.type)), el('b', { class: 'pill eq' }, n.pace ? fmtPace(n.pace) + ' /km' : easyRange(pc)));
        return null;
      }).filter(Boolean);
    }
  }
  openSheet(el('div', { class: 'summary' },
    el('h3', { class: 'sum-title' }, tr('Run done')),
    el('p', { class: 'muted small' }, `${fmtDate(w.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${runTypeName(w.run.type)}`),
    el('div', { class: 'stat3' },
      el('div', {}, 'Km', el('b', {}, fmtKm(w.run.km))),
      el('div', {}, tr('Time'), el('b', {}, fmtDur(w.run.sec))),
      el('div', {}, tr('Pace'), el('b', {}, fmtPace(w.run.sec / w.run.km)))),
    w.run.km > longest && longest > 0 ? el('p', { class: 'muted small' }, tr('Your longest run so far.')) : null,
    w.run.paceChange === 'up' ? el('p', { class: 'note' }, tr('Faster than planned and it felt fine: all your paces are now a little faster.')) : null,
    w.run.paceChange === 'down' ? el('p', { class: 'note' }, tr('Slower than planned and it felt tough: your paces are a little easier for now.')) : null,
    w.run.feel === 'pain' ? el('p', { class: 'note' }, tr('Pain marked: the rest of this week is easy and shorter. If it still hurts after a few days, see a physio.')) : null,
    w.run.feel === 'hard' ? el('p', { class: 'note' }, tr('Felt hard: the long run does not grow next week.')) : null,
    rows.length ? el('div', { class: 'lbl' }, nextLbl) : null,
    rows,
    nx.some((n) => n.k === 'faster') ? el('div', { class: 'why' }, tr('Your last two hard runs felt easy. Faster? Set a sharper goal time or enter a new race time.'),
      el('button', { class: 'lnk', onclick: () => { closeSheet(); openGoalSheet(g); } }, tr('Change goal'))) : null,
    state.settings.tracker ? el('p', { class: 'muted small' }, tr('Dagtracker will show this day as “sport: yes”.')) : null,
    el('button', { class: 'btn primary wide', onclick: closeSheet }, tr('Done'))));
}

/* ---------- goal ---------- */
function openGoalSheet(old) {
  const g = JSON.parse(JSON.stringify(old || { dist: 42, mode: 'time', perWeek: 3, noWeekend: false, races: [], start: {} }));
  g.longRule = g.longRule || 'avg';
  g.quality = g.quality || 'tempo';
  const race = (km) => (g.races || []).find((r) => Math.abs(r.km - km) < 0.2);
  const inTxt = (v, ph) => el('input', { type: 'text', inputmode: 'decimal', value: v || '', placeholder: ph });
  const name = el('input', { type: 'text', value: g.name || '', placeholder: tr('e.g. Rotterdam') });
  const date = el('input', { type: 'date', value: g.date || '', min: todayKey() });
  const goalT = inTxt(g.goalSec ? fmtGoal(g.goalSec) : '', 'u:mm');
  const r5 = inTxt(race(5) ? fmtDur(race(5).sec) : '', 'mm:ss'), r10 = inTxt(race(10) ? fmtDur(race(10).sec) : '', 'mm:ss');
  const r21 = inTxt(race(21.0975) ? fmtDur(race(21.0975).sec) : '', 'u:mm:ss'), r42 = inTxt(race(42.195) ? fmtDur(race(42.195).sec) : '', 'u:mm:ss');
  const wkKm = inTxt(g.start.weekKm || '', '15'), lng = inTxt(g.start.longestKm || '', '8');
  const body = el('div', {});
  const draw = () => {
    body.innerHTML = '';
    body.append(
      el('h3', {}, old ? tr('Change goal') : tr('New goal')),
      el('div', { class: 'lbl' }, tr('Distance')),
      el('div', { class: 'rchips' }, [5, 10, 21, 42].map((d) => el('button', { class: 'rchip' + (g.dist === d ? ' on' : ''), onclick: () => { g.dist = d; draw(); } }, tr(DIST_NAMES[d])))),
      el('div', { class: 'field' }, el('label', {}, tr('Name (optional)')), name),
      el('div', { class: 'field' }, el('label', {}, tr('Race date')), date),
      el('div', { class: 'lbl' }, tr('Goal')),
      el('div', { class: 'rchips' }, [['finish', 'Finish'], ['time', 'Time goal']].map(([v, l]) => el('button', { class: 'rchip' + (g.mode === v ? ' on' : ''), onclick: () => { g.mode = v; draw(); } }, tr(l)))),
      g.mode === 'time' ? el('div', { class: 'field' }, el('label', {}, tr('Goal time ({f})', { f: g.dist >= 21 ? 'u:mm' : 'mm:ss' })), goalT) : null,
      el('div', { class: 'lbl' }, tr('Runs per week')),
      el('div', { class: 'rchips' }, [3, 4].map((n) => el('button', { class: 'rchip' + (g.perWeek === n ? ' on' : ''), onclick: () => { g.perWeek = n; draw(); } }, tr('{n}× a week', { n })))),
      el('div', { class: 'lbl' }, tr('Long run build-up')),
      el('div', { class: 'rchips' }, [['avg', 'Like most plans'], ['strict', 'Careful']].map(([v, l]) => el('button', { class: 'rchip' + (g.longRule === v ? ' on' : ''), onclick: () => { g.longRule = v; draw(); } }, tr(l)))),
      el('p', { class: 'muted small' }, g.longRule === 'avg' ? tr('Up to 2 km longer each week, to about 30 km for a marathon.') : tr('Never more than 10% longer than your longest run of the last 30 days. Lower injury risk, shorter long runs.')),
      el('div', { class: 'lbl' }, tr('Fast run')),
      el('div', { class: 'rchips' }, [['tempo', 'Extra tempo run'], ['intervals', 'Intervals']].map(([v, l]) => el('button', { class: 'rchip' + (g.quality === v ? ' on' : ''), onclick: () => { g.quality = v; draw(); } }, tr(l)))),
      el('p', { class: 'muted small' }, g.quality === 'tempo' ? tr('Two tempo runs a week, no intervals. For a marathon almost as effective.') : tr('One interval session and one tempo run a week. Best for speed on 5 and 10 km.')),
      el('label', { class: 'toggle' }, el('input', { type: 'checkbox', checked: !!g.noWeekend, onchange: (e) => { g.noWeekend = e.target.checked; } }), tr('Rather not on the weekend')),
      el('div', { class: 'lbl' }, tr('Where are you now?')),
      el('p', { class: 'muted small' }, tr('Recent race or test times, as far as you know them. They set your paces.')),
      el('div', { class: 'g2' }, el('label', { class: 'inp' }, r5, el('small', {}, '5 km')), el('label', { class: 'inp' }, r10, el('small', {}, '10 km'))),
      el('div', { class: 'g2' }, el('label', { class: 'inp' }, r21, el('small', {}, tr('half'))), el('label', { class: 'inp' }, r42, el('small', {}, tr('marathon')))),
      el('div', { class: 'g2' }, el('label', { class: 'inp' }, wkKm, el('small', {}, tr('km/week now'))), el('label', { class: 'inp' }, lng, el('small', {}, tr('longest km, last month')))),
      el('div', { class: 'sheet-actions' }, el('button', { class: 'btn', onclick: closeSheet }, tr('Cancel')),
        el('button', { class: 'btn primary', onclick: saveGoal }, old ? tr('Save') : tr('Make my plan'))),
      old ? el('button', { class: 'btn wide ghost', onclick: () => { state.runGoal = null; save(true); closeSheet(); render(); toast(tr('Goal removed')); } }, tr('Remove goal')) : null);
  };
  const saveGoal = () => {
    if (!date.value || daysBetween(new Date(), date.value) < 7) { toast(tr('Pick a race date at least a week away.')); return; }
    const races = [];
    const add = (inp, km, hm) => { const s = parseDur(inp.value, hm && String(inp.value).split(/[:.,\s]+/).filter(Boolean).length === 2); if (s) races.push({ km, sec: s }); };
    add(r5, 5, false); add(r10, 10, false); add(r21, 21.0975, true); add(r42, 42.195, true);
    const gs = g.mode === 'time' ? parseDur(goalT.value, g.dist >= 21) : null;
    if (g.mode === 'time' && !gs) { toast(tr('Fill in a goal time, or pick “Finish”.')); return; }
    const num = (i) => Number(String(i.value).replace(',', '.')) || null;
    const st = { weekKm: num(wkKm), longestKm: num(lng) };
    const levelChanged = !old || st.weekKm !== old.start.weekKm || st.longestKm !== old.start.longestKm;
    const racesChanged = !old || JSON.stringify(races) !== JSON.stringify(old.races || []);
    const ng = {
      dist: g.dist, name: name.value.trim(), date: date.value, mode: g.mode, longRule: g.longRule, quality: g.quality, goalSec: gs, perWeek: g.perWeek, noWeekend: !!g.noWeekend, races,
      created: old ? old.created : todayKey(), swaps: old ? old.swaps || {} : {}, moves: old ? old.moves || {} : {}, vAdj: racesChanged ? 0 : (old && old.vAdj) || 0,
      start: { ...st, at: levelChanged ? todayKey() : (old.start.at || old.created) },
    };
    // a new race date far from the old plan: start the weeks again from today
    if (old && old.date !== ng.date && weeksInfo(ng, new Date()).idx < 1) ng.created = todayKey();
    state.runGoal = ng;
    state.settings.goals.runs = ng.perWeek;
    runPick = null;
    save(true); closeSheet(); setView('run');
    toast(old ? tr('Plan updated') : tr('Your plan is ready'));
  };
  draw(); openSheet(body);
}

/* ---------- the whole plan ---------- */
function openPlanSheet() {
  const g = state.runGoal;
  const weeks = projectPlan(state, g, new Date());
  const max = Math.max(1, ...weeks.map((w) => Math.max(w.km, w.planned)));
  const peak = Math.max(...weeks.map((w) => w.planned));
  const longest = Math.max(...weeks.map((w) => w.long));
  // share of easy running (by time) over the plan
  const pc = paces(g);
  let easyS = 0, allS = 0;
  for (const w of weeks) for (const r of w.runs) for (const p of r.parts) { const s = p.s || p.km * (p.pace || (p.k === 'long' ? (pc.long[0] + pc.long[1]) / 2 : easyMid(pc))); allS += s; if (['easy', 'long', 'warm', 'cool', 'rest'].includes(p.k)) easyS += s; }
  const pctEasy = allS ? Math.round((100 * easyS) / allS) : 0;
  const months = [];
  for (const w of weeks) { const m = fmtDate(w.wk, { month: 'short' }); if (!months.length || months[months.length - 1].m !== m) months.push({ m, i: w.i }); }
  const draw = () => {
    const box = el('div', { class: 'plan' },
      el('h3', {}, tr('Plan')),
      el('p', { class: 'muted small' }, `${goalName(g)} · ${fmtDate(g.date, { day: 'numeric', month: 'long' })}`),
      el('div', { class: 'lbl' }, tr('Km per week')),
      el('div', { class: 'rbars' }, weeks.map((w) => el('div', { class: (w.cur ? 'c' : w.past ? 'p' : w.phase === 'taper' || w.phase === 'race' ? 't' : w.light ? 'l' : ''), style: `height:${Math.max(3, (100 * (w.past ? w.km : w.planned)) / max)}%`, onclick: () => { planOpenWk = w.wk; draw(); } }))),
      el('div', { class: 'rbx' }, months.map((m) => el('span', {}, m.m))),
      el('div', { class: 'rleg' }, el('span', {}, el('i', { style: 'background:var(--sig)' }), tr('now')), el('span', {}, el('i', { style: 'background:#b9b7b0' }), tr('lighter week')), el('span', {}, el('i', { style: 'background:var(--accent)' }), tr('taper + race'))),
      el('div', { class: 'stat3' }, el('div', {}, tr('Peak'), el('b', {}, `${fmtKm(peak)} km`)), el('div', {}, tr('Longest'), el('b', {}, `${fmtKm(longest)} km`)), el('div', {}, tr('Easy share'), el('b', {}, `${pctEasy}%`))),
      el('p', { class: 'muted small' }, tr('The plan adjusts every week to what you actually ran. Weeks ahead assume you do the long runs as planned.')),
      weeks.map((w) => {
        const isOpen = planOpenWk ? planOpenWk === w.wk : w.cur;
        const tag = w.phase === 'race' ? tr('Race week') : w.light ? tr('Lighter') : tr({ base: 'Base', build: 'Build', peak: 'Peak', taper: 'Taper' }[w.phase]);
        return el('div', { class: 'pwk' + (isOpen ? ' open' : '') + (w.past ? ' past' : '') },
          el('button', { class: 'rwk', onclick: () => { planOpenWk = isOpen ? '-' : w.wk; draw(); } },
            el('span', {}, el('b', {}, tr('Wk {i}', { i: w.i })), el('span', { class: 'rtag' + (w.light ? ' y' : w.phase === 'taper' || w.phase === 'race' ? ' g' : '') }, tag), el('small', {}, fmtDate(w.wk, { day: 'numeric', month: 'short' }))),
            el('span', {}, w.past ? `${fmtKm(w.km)} km ${tr('run')}` : `${fmtKm(w.planned)} km`)),
          isOpen ? w.runs.map((r) => el('div', { class: 'rday' }, el('span', { class: 'd' }, r.done ? '✓' : ''), el('span', { class: 'dt' }, el('b', {}, runTypeName(r.type)), el('small', {}, runSub(r, pc))), el('span', { class: 'v' }, `${fmtKm(r.km)} km`))) : null);
      }),
      el('button', { class: 'btn primary wide', onclick: closeSheet }, tr('Close')));
    openSheet(box);
  };
  planOpenWk = null;
  draw();
}


/* ---------- week and month view (v5.4): every run on a day ---------- */
let runView = 'week', weekOff = 0, monthOff = 0;
const SHORT_NAMES = { intervals: 'Interval', tempo: 'Tempo', mp: 'Race pace (short)', long: 'Long', longmp: 'Long', easy: 'Easy run (short)', strides: 'Strides', race: 'Race', fartlek: 'Fartlek', hills: 'Hills', free: 'Run' };
// Default days: Mon/Wed/Fri (+Tue) without weekend runs, else Tue/Thu/Sun (+Wed). Long run last, hard runs not back to back.
function slotDays(g) { return g.noWeekend ? { q: 0, e: 1, m: 2, l: 4 } : { q: 1, e: 2, m: 3, l: 6 }; }
// Put the week's runs on days: done runs on the day you ran them, moved runs where you put them,
// and runs whose day has passed onto the free days left this week.
function placeRuns(g, plan, today) {
  const wk = plan.wk, off = slotDays(g), moves = (g.moves || {})[wk] || {};
  const tk = dayKey(today), cur = weekKey(today) === wk;
  const items = [], skipped = [];
  for (const r of plan.runs) {
    if (r.done) { items.push({ date: r.done.date, r }); continue; }
    if (r.skip) { skipped.push(r); continue; }
    let date = r.slot === 'race' ? g.date : moves[r.slot] || addDays(wk, r.slot === 'race' ? 6 : off[r.slot]);
    if (plan.phase === 'race' && r.slot !== 'race' && date >= g.date) date = addDays(g.date, r.slot === 'q' ? -5 : -3);
    items.push({ date, r });
  }
  for (const x of plan.extra || []) items.push({ date: x.date, extra: x });
  if (cur) {
    const overdue = items.filter((it) => it.r && !it.r.done && it.r.slot !== 'race' && it.date < tk);
    if (overdue.length) {
      const taken = new Set(items.filter((it) => !overdue.includes(it)).map((it) => it.date));
      const free = [], loose = [];
      for (let d = tk; weekKey(parseDay(d)) === wk; d = addDays(d, 1)) {
        if (taken.has(d)) continue;
        const we = [0, 6].includes(parseDay(d).getDay());
        (g.noWeekend && we ? loose : free).push(d);
      }
      const days = free; // weekend days only when you move a run there yourself
      overdue.sort((a, b) => SLOT_PRIORITY[a.r.slot] - SLOT_PRIORITY[b.r.slot]);
      const chosen = days.slice(0, overdue.length).sort();
      // keep the long run on the last of the chosen days
      const order = overdue.slice().sort((a, b) => (a.r.slot === 'l') - (b.r.slot === 'l'));
      order.forEach((it, j) => { if (chosen[j]) { it.date = chosen[j]; it.shifted = true; } else { items.splice(items.indexOf(it), 1); skipped.push(it.r); } });
    }
  }
  return { items, skipped };
}
function dayLabel(k) { return parseDay(k).toLocaleDateString(LOC(), { weekday: 'short' }).replace('.', ''); }
function weekPlanAt(g, wk, today, weeks) {
  if (wk === weekKey(today)) return weekPlan(state, g, wk, today);
  const w = (weeks || projectPlan(state, g, today)).find((x) => x.wk === wk);
  return w ? { wk, i: w.i, total: weeksInfo(g, today).total, phase: w.phase, light: w.light, runs: w.runs, extra: runsOf(state).filter((x) => weekKey(x.date) === wk && !w.runs.some((r) => r.done === x)), notes: [], km: w.planned } : null;
}
function weekCalCard(g, pc, today) {
  const info = weeksInfo(g, today);
  const curWk = weekKey(today);
  const wk = addDays(curWk, weekOff * 7);
  const plan = weekPlanAt(g, wk, today);
  const tk = dayKey(today);
  const head = el('div', { class: 'wnav' },
    el('button', { class: 'lnk', onclick: () => { weekOff--; render(); }, disabled: info.idx + weekOff <= 1 }, '‹'),
    el('span', { class: 'lbl' }, plan ? tr('Week {i} of {n}', { i: plan.i, n: plan.total }) + ' · ' + fmtDate(wk, { day: 'numeric', month: 'short' }) : fmtDate(wk, { day: 'numeric', month: 'short' })),
    el('button', { class: 'lnk', onclick: () => { weekOff++; render(); }, disabled: info.idx + weekOff >= info.total }, '›'));
  if (!plan) return el('div', { class: 'card rweek' }, head, el('p', { class: 'muted small' }, tr('No plan for this week.')));
  const { items, skipped } = placeRuns(g, plan, today);
  const ranKm = runsOf(state).filter((w) => weekKey(w.date) === wk).reduce((a, w) => a + runKm(w), 0);
  const tag = plan.phase === 'race' ? tr('Race week') : plan.light ? tr('Lighter week') : plan.phase === 'taper' ? tr('Taper') : null;
  const rows = [];
  let todayRun = null;
  for (let j = 0; j < 7; j++) {
    const d = addDays(wk, j);
    const here = items.filter((it) => it.date === d);
    const dd = el('span', { class: 'dd' }, dayLabel(d), el('small', {}, fmtDate(d, { day: 'numeric', month: 'short' })));
    if (!here.length) { rows.push(el('div', { class: 'wrow rest' + (d === tk ? ' now' : '') }, dd, el('span', {}, tr('Rest')), el('span', { class: 'v' }, d === tk ? tr('today') : ''))); continue; }
    for (const it of here) {
      if (it.extra) { rows.push(el('button', { class: 'wrow' + (d === tk ? ' now' : ''), onclick: () => openLogItem(it.extra) }, dd, el('span', {}, el('i', { class: 'rtick' }, '✓'), ' ', el('b', {}, tr('Extra run'))), el('span', { class: 'v' }, `${fmtKm(runKm(it.extra))} km`))); continue; }
      const r = it.r, done = r.done, missed = !done && d < tk;
      if (!done && d === tk) todayRun = r;
      const sub = done ? `${done.run.sec && done.run.km ? fmtPace(done.run.sec / done.run.km) + ' /km' : ''}${done.run.feel ? ' · ' + tr((FEELS.find((f) => f[0] === done.run.feel) || ['', ''])[1]).toLowerCase() : ''}` : missed ? tr('missed') : runSub(r, pc);
      rows.push(el('button', { class: 'wrow' + (d === tk ? ' now' : '') + (missed ? ' missed' : '') + (done ? ' done' : ''), onclick: () => (done ? openLogItem(done) : openDaySheet(g, plan, r, d, today)) },
        dd, el('span', {}, done ? el('i', { class: 'rtick' }, '✓') : null, done ? ' ' : null, el('b', {}, runTypeName(r.type) + (r.eased ? ' · ' + tr('eased') : '')), el('small', {}, sub)),
        el('span', { class: 'v' }, `${fmtKm(done ? runKm(done) : r.km)} km`)));
    }
  }
  for (const r of skipped) rows.push(el('div', { class: 'wrow rest' }, el('span', { class: 'dd' }, '–'), el('span', {}, el('b', {}, runTypeName(r.type)), el('small', {}, tr('skip this week'))), el('span', { class: 'v' }, `${fmtKm(r.km)} km`)));
  const isCur = wk === curWk;
  const box = isCur && todayRun ? [
    el('div', { class: 'rzone' },
      el('b', {}, runSub(todayRun, pc).split(' · ')[0]),
      el('ol', { class: 'steps' }, runSteps(todayRun, pc).map((t) => el('li', {}, t))),
      el('span', { class: 'small' }, tr('About {t} in total', { t: fmtDur(todayRun.sec) }))),
    el('button', { class: 'btn primary wide big go', onclick: () => startGoalRun(g, plan, todayRun) }, tr('Start {what}', { what: runTypeName(todayRun.type).toLowerCase() })),
    el('div', { class: 'rbtns' }, el('button', { class: 'lnk', onclick: () => openRunLog({ planned: todayRun, wk }) }, tr('Already ran? Fill it in')),
      el('button', { class: 'lnk', onclick: () => openDaySheet(g, plan, todayRun, tk, today) }, tr('Other day'))),
  ] : isCur ? [el('p', { class: 'note' }, tr('Rest day. Want to run today anyway? Tap a run and move it to today.'))] : [];
  return el('div', { class: 'card rweek' },
    head,
    el('div', { class: 'week-head' }, el('span', { class: 'muted small' }, tag || ''), el('span', { class: 'muted small' }, `${fmtKm(ranKm)} / ${fmtKm(plan.km)} km`)),
    rows,
    isCur ? plan.notes.filter((n) => n.k !== 'skip').map((n) => noteLine(n)).filter(Boolean).map((t) => el('p', { class: 'note' }, t)) : null,
    !isCur && wk > curWk ? el('p', { class: 'muted small' }, tr('Weeks ahead are an estimate: the plan adjusts to what you run.')) : null,
    box);
}
// One run on a day: what to do, start it, fill it in, or move it to another day this week
function openDaySheet(g, plan, r, date, today) {
  const pc = paces(g), wk = plan.wk, tk = dayKey(today), cur = weekKey(today) === wk;
  const first = cur ? tk : wk;
  const choices = [];
  for (let d = first; weekKey(parseDay(d)) === wk; d = addDays(d, 1)) choices.push(d);
  const { items } = placeRuns(g, plan, today);
  const occupied = (d) => items.find((it) => it.date === d && it.r && it.r !== r && !it.r.done);
  let pick = date;
  const note = el('p', { class: 'muted small' });
  const chips = el('div', { class: 'rchips' });
  const longIt = items.find((it) => it.r && (it.r.slot === 'l') && it.r !== r);
  const drawChips = () => {
    chips.innerHTML = '';
    choices.forEach((d) => chips.append(el('button', { class: 'rchip' + (pick === d ? ' on' : ''), onclick: () => { pick = d; drawChips(); } }, `${dayLabel(d)} ${parseDay(d).getDate()}`)));
    const o = occupied(pick);
    const hard = ['intervals', 'tempo', 'mp', 'fartlek', 'hills'].includes(r.type);
    const nextToLong = longIt && Math.abs(daysBetween(longIt.date, pick)) === 1;
    note.textContent = pick === date ? '' : o ? tr('{what} is on that day; they swap days.', { what: runTypeName(o.r.type) }) : hard && nextToLong ? tr('Right next to your long run. Possible, but keep one of them relaxed.') : '';
  };
  drawChips();
  const doMove = () => {
    g.moves = g.moves || {}; const mv = g.moves[wk] = Object.assign({}, g.moves[wk]);
    const o = occupied(pick);
    if (o && o.r.slot !== 'race') mv[o.r.slot] = date;
    mv[r.slot] = pick;
    state.runGoal = g; save(true); closeSheet(); render(); toast(tr('Moved'));
  };
  openSheet(el('div', {},
    el('h3', {}, fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' })),
    el('div', { class: 'today-head' }, el('b', { class: 'dsh' }, runTypeName(r.type)), el('span', {}, `${fmtKm(r.km)} km`)),
    el('p', { class: 'muted small' }, runSub(r, pc)),
    el('div', { class: 'rzone' }, el('ol', { class: 'steps' }, runSteps(r, pc).map((t) => el('li', {}, t))), el('span', { class: 'small' }, tr('About {t} in total', { t: fmtDur(r.sec) }))),
    r.slot !== 'race' && choices.length > 1 ? [el('div', { class: 'lbl' }, tr('Move to')), chips, note,
      el('button', { class: 'btn wide', onclick: () => { if (pick === date) { closeSheet(); return; } doMove(); } }, tr('Move'))] : null,
    cur ? el('button', { class: 'btn primary wide big', onclick: () => { closeSheet(); startGoalRun(g, plan, r); } }, tr('Start {what}', { what: runTypeName(r.type).toLowerCase() })) : null,
    el('div', { class: 'rbtns' },
      cur ? el('button', { class: 'lnk', onclick: () => openRunLog({ planned: r, wk }) }, tr('Already ran? Fill it in')) : el('span', {}),
      ['q', 'm', 'e'].includes(r.slot) ? el('button', { class: 'lnk', onclick: () => openSwapSheet(g, plan, r) }, tr('Other workout')) : null)));
}
function monthCard(g, pc, today) {
  const base = new Date(today.getFullYear(), today.getMonth() + monthOff, 1);
  const mStart = dayKey(base), mEnd = dayKey(new Date(base.getFullYear(), base.getMonth() + 1, 0));
  const gridStart = weekKey(base);
  const weeks = projectPlan(state, g, today);
  const info = weeksInfo(g, today);
  const tk = dayKey(today);
  const byDay = {};
  for (let w = gridStart; w <= mEnd; w = addDays(w, 7)) {
    const plan = weekPlanAt(g, w, today, weeks);
    if (plan) for (const it of placeRuns(g, plan, today).items) (byDay[it.date] = byDay[it.date] || []).push({ it, plan });
  }
  // runs logged outside the plan's weeks
  for (const x of runsOf(state)) if (x.date >= gridStart && x.date <= addDays(mEnd, 7) && !(byDay[x.date] || []).some((y) => (y.it.r && y.it.r.done === x) || y.it.extra === x)) (byDay[x.date] = byDay[x.date] || []).push({ it: { date: x.date, extra: x } });
  const cells = ['MA', 'DI', 'WO', 'DO', 'VR', 'ZA', 'ZO'].map((d, j) => el('div', { class: 'h' }, lang() === 'nl' ? d : ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][j]));
  let d = gridStart;
  while (d <= mEnd || weekKey(parseDay(d)) === weekKey(parseDay(mEnd))) {
    const list = byDay[d] || [];
    const wkLbl = parseDay(d).getDay() === 1 ? (() => { const i = Math.round((parseDay(d) - weekStart(parseDay(g.created))) / WEEK_MS) + 1; return i >= 1 && i <= info.total ? el('span', { class: 'wk' }, `wk ${i}`) : null; })() : null;
    const kids = list.slice(0, 2).map(({ it, plan }) => {
      if (it.extra) return el('div', { class: 'r d' }, tr('Run'), ' ', fmtKm(runKm(it.extra)));
      const r = it.r, done = r.done;
      const cls = 'r' + (done ? ' d' : '') + (r.slot === 'race' ? ' race' : r.slot === 'l' ? ' l' : ['intervals', 'tempo', 'fartlek', 'hills'].includes(r.type) ? ' q' : '') + (!done && d < tk ? ' miss' : '');
      return el('div', { class: cls }, tr(SHORT_NAMES[r.type] || 'Run'), ' ', fmtKm(done ? runKm(done) : r.km));
    });
    const dd = d;
    const tap = list[0] ? () => { const { it, plan } = list[0]; if (it.extra) openLogItem(it.extra); else if (it.r.done) openLogItem(it.r.done); else openDaySheet(g, plan, it.r, dd, today); } : null;
    cells.push(el('div', { class: 'c' + (d < mStart || d > mEnd ? ' o' : '') + (d === tk ? ' t' : ''), onclick: tap }, el('span', { class: 'n' }, String(parseDay(d).getDate())), wkLbl, kids));
    d = addDays(d, 1);
  }
  const title = base.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
  return el('div', { class: 'rmonth' },
    el('div', { class: 'mh' }, el('button', { class: 'lnk', onclick: () => { monthOff--; render(); } }, '‹'), el('b', {}, title), el('button', { class: 'lnk', onclick: () => { monthOff++; render(); } }, '›')),
    el('div', { class: 'cal' }, cells),
    el('div', { class: 'rleg' },
      el('span', {}, el('i', { style: 'background:var(--ink)' }), tr('done')),
      el('span', {}, el('i', { style: 'border:1.5px solid var(--accent)' }), tr('fast')),
      el('span', {}, el('i', { style: 'background:var(--accent-soft);border:1.5px solid var(--accent)' }), tr('long run')),
      el('span', {}, el('i', { style: 'border:1.5px solid var(--ink)' }), tr('easy / race pace'))),
    el('p', { class: 'muted small' }, tr('Tap a day for the details. Weeks ahead are an estimate: the plan adjusts to what you run.')));
}
