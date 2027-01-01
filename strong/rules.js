/* Training rules for Stronger: no screens in here, so they can be tested with node.
   - Weeks 1-2: 5 machines x 2 sets. From day 15 after the first workout: the full plan (3 sets, plus the leg curl).
   - Double progression: every set at the top of the rep range -> one step heavier, back to the bottom of the range.
   - "Too heavy", or a set well below the range -> about 10% lighter next time.
   - Two weeks or more without that exercise -> restart about 10% lighter. */
'use strict';
const EX_BY_ID = Object.fromEntries(EXERCISES.map((x) => [x.id, x]));
// `extra`: only in the full version, not in weeks 1-2 or the short version
const DEFAULT_PLAN = [
  { ex: 'EX004', sets: 3 }, { ex: 'EX016', sets: 3 }, { ex: 'EX023', sets: 3 },
  { ex: 'EX109', sets: 3 }, { ex: 'EX025', sets: 3 }, { ex: 'EX012', sets: 2, extra: true },
];
const SHORT_SETS = 2, INTRO_DAYS = 14, BREAK_DAYS = 14;
// Light first guesses in kg. Everything else goes by equipment.
const START_KG = { EX004: 30, EX016: 10, EX023: 15, EX109: 20, EX025: 15, EX012: 10, EX110: 5, EX111: 10, EX003: 6, EX024: 5, EX032: 5, EX008: 30, EX010: 20, EX011: 20 };

const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parseDay = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
const weekOf = (k) => addDays(k, -((parseDay(k).getDay() + 6) % 7)); // Monday

// '8-12/leg' -> { lo: 8, hi: 12, unit: 'reps', side: 'leg' }
function repRange(ex) {
  const m = String(ex.x || '').match(/^(\d+)(?:-(\d+))?(?:x)?\s*(s|m|min)?\b(?:\/(leg|side|arm))?/);
  const side = (String(ex.x || '').match(/\/(leg|side|arm)/) || [])[1] || '';
  if (!m) return { lo: 1, hi: 5, unit: 'reps', side };
  return { lo: Number(m[1]), hi: Number(m[2] || m[1]), unit: m[3] || 'reps', side };
}
function rangeText(ex) {
  const r = repRange(ex), u = { reps: 'reps', s: 'seconds', m: 'metres', min: 'minutes' }[r.unit];
  return `${r.lo === r.hi ? r.lo : r.lo + '–' + r.hi} ${u}${r.side ? ' per ' + r.side : ''}`;
}
function kgStep(ex, kg) {
  if (/kettlebell/i.test(ex.e) && !/dumbbell/i.test(ex.e)) return 4;
  if (/dumbbell/i.test(ex.e)) return kg < 10 ? 1 : 2;
  if (ex.id === 'EX004') return 5; // leg press stacks go up in bigger plates
  return 2.5;
}
function lighter(kg, ex) {
  const st = kgStep(ex, kg);
  return Math.max(0, Math.min(kg - st, Math.round((kg * 0.9) / st) * st));
}
function startKg(ex) {
  if (!ex.w) return 0;
  if (START_KG[ex.id] !== undefined) return START_KG[ex.id];
  if (/kettlebell/i.test(ex.e)) return 8;
  if (/dumbbell/i.test(ex.e)) return 4;
  if (/barbell|trap bar/i.test(ex.e)) return 20; // the empty bar
  return 10;
}
// Oldest first, only sets that were ticked
function historyOf(state, exId) {
  return state.workouts.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id)
    .map((w) => { const it = w.items.find((i) => i.ex === exId); return it && { date: w.date, tooHeavy: !!it.tooHeavy, sets: it.sets.filter((s) => s.done) }; })
    .filter((h) => h && h.sets.length);
}
// What to do today: { kg, reps, why: 'first'|'up'|'down'|'break'|'same', last }
function prescribe(state, exId, today) {
  const ex = EX_BY_ID[exId], r = repRange(ex), hist = historyOf(state, exId), last = hist[hist.length - 1];
  if (!last) return { kg: startKg(ex), reps: r.lo, why: 'first', last: null };
  const kg = Math.max(...last.sets.map((s) => s.kg));
  const min = Math.min(...last.sets.map((s) => s.reps));
  if (ex.w && daysBetween(last.date, today) >= BREAK_DAYS) return { kg: lighter(kg, ex), reps: r.lo, why: 'break', last };
  if (ex.w && (last.tooHeavy || min < r.lo - 2)) {
    const low = Math.min(...last.sets.map((s) => s.kg)); // the remaining sets were already lowered in the workout
    return { kg: last.tooHeavy && low < kg ? low : lighter(kg, ex), reps: r.lo, why: 'down', last };
  }
  // one lucky set is not enough to go up
  if (ex.w && last.sets.length >= 2 && last.sets.every((s) => s.reps >= r.hi && s.kg >= kg)) return { kg: kg + kgStep(ex, kg), reps: r.lo, why: 'up', last };
  return { kg: ex.w ? kg : 0, reps: Math.min(r.hi, Math.max(r.lo, min + 1)), why: 'same', last };
}
function inIntro(state, today) {
  if (!state.workouts.length) return true;
  const first = state.workouts.reduce((a, w) => (w.date < a ? w.date : a), state.workouts[0].date);
  return daysBetween(first, today) < INTRO_DAYS;
}
// After about 8 weeks: offer a dumbbell exercise once, as a next step away from the machines
function dumbbellTip(state, today) {
  if (state.tipDone || state.workouts.length < 12) return false;
  const first = state.workouts.reduce((a, w) => (w.date < a ? w.date : a), today), has = (id) => state.plan.some((p) => p.ex === id);
  return daysBetween(first, today) >= 56 && has('EX004') && !has('EX003');
}
function planFor(state, short) {
  const items = state.plan.filter((p) => !(short && p.extra)).map((p) => ({ ex: p.ex, sets: short ? Math.min(SHORT_SETS, p.sets) : p.sets }));
  return items.length ? items : state.plan.map((p) => ({ ex: p.ex, sets: Math.min(SHORT_SETS, p.sets) }));
}
// Rough minutes: 40 s per set, the rest after it, and 45 s to change machines
const restFor = (ex) => Math.min(70, Math.max(45, ex.rest || 60));
function minutesFor(items) {
  return Math.round(items.reduce((a, i) => a + 45 + i.sets * (40 + restFor(EX_BY_ID[i.ex])), 0) / 60);
}
function weekStats(state, monday) {
  const end = addDays(monday, 6), inWeek = (x) => x.date >= monday && x.date <= end;
  const walks = state.walks.filter(inWeek);
  const sum = (k) => walks.reduce((a, w) => a + (w[k] || 0), 0);
  return { workouts: state.workouts.filter(inWeek).length, min: sum('min'), km: sum('km'), steps: sum('steps') };
}
// Weeks in a row with the workout goal reached; the current week only counts once it is reached
function streak(state, today) {
  let wk = weekOf(today), n = 0;
  const hit = (w) => weekStats(state, w).workouts >= state.settings.goalWorkouts;
  if (hit(wk)) n++;
  for (wk = addDays(wk, -7); hit(wk); wk = addDays(wk, -7)) n++;
  return n;
}
const kmFromSteps = (steps, stepCm) => Math.round(steps * stepCm / 10000) / 10;
if (typeof module !== 'undefined') module.exports = { EXERCISES, EX_BY_ID, DEFAULT_PLAN, prescribe, planFor, minutesFor, repRange, rangeText, inIntro, streak, weekStats, weekOf, kmFromSteps, lighter, addDays, startKg };
