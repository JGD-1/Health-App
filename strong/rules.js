/* Training rules for +❤️ (strong/): no screens in here, so they can be tested with node.
   - Weeks 1-2: 2 sets of everything. From day 15 after the first workout: the full plan. The barbell deadlift is in from the start.
   - Double progression: every set at the top of the rep range -> one step heavier, back to the bottom of the range.
   - After each set she says how many more she could have done (`left`: 0, 2 or 5). 5 or more -> about 20% heavier, straight away.
   - "Too heavy", or a set well below the range -> about 10% lighter next time.
   - Two weeks or more without that exercise -> restart about 10% lighter. */
'use strict';
const EX_BY_ID = Object.fromEntries(EXERCISES.map((x) => [x.id, x]));
// `extra`: only in the full version, not in weeks 1-2 or the short version
// (her answers, 2027-01-01: twice a week, 40 minutes at most, a mix of machines and weights, learn the deadlift)
const DEFAULT_PLAN = [
  { ex: 'EX008', sets: 3 }, { ex: 'EX004', sets: 3 }, { ex: 'EX016', sets: 3 },
  { ex: 'EX023', sets: 3 }, { ex: 'EX109', sets: 2 }, { ex: 'EX025', sets: 3 },
];
const OLD_PLANS = ['EX004 EX016 EX023 EX109 EX025 EX012', 'EX112 EX004 EX016 EX023 EX109 EX025']; // standard workouts before 1.3.0
const NOT_FOR_HER = new Set(['EX064', 'EX053', 'EX054']); // "no thanks": only shown when searched for
// Setting up and doing it, step by step
const GUIDE = {
  EX004: { set: ['Put the pin in the weight you want.', 'Slide the seat so your knees are bent about 90 degrees.', 'Feet hip-width, in the middle of the plate. Back and hips against the pad.'], go: ['Push through your whole foot until your legs are almost straight.', 'Come back slowly, in about 2 seconds.', 'If your hips lift off the pad, you go too deep.'] },
  EX016: { set: ['Put the pin in the weight you want.', 'Set the seat so the handles are level with the middle of your chest.', 'Sit with your back against the pad and both feet flat.'], go: ['Push the handles forward until your arms are almost straight.', 'Come back slowly until you feel your chest stretch.', 'Keep your shoulders low, away from your ears.'] },
  EX023: { set: ['Put the pin in the weight you want and hook on the V-shaped handle.', 'Put your feet on the plates with your knees slightly bent.', 'Take the handle and sit up tall with your arms straight.'], go: ['Pull the handle to your belly and squeeze your shoulder blades together.', 'Let your arms go straight again slowly.', 'Keep your upper body still. Swinging means it is too heavy.'] },
  EX109: { set: ['Set the weight you want. On some machines you hang on plates.', 'Put your upper back against the pad and the belt or roll over your hips.', 'Feet hip-width and flat. Your shins are upright when your hips are up.'], go: ['Release the safety lever if there is one.', 'Push your hips up until your body is straight, and hold for 1 second.', 'Lower slowly. Keep your chin tucked in.'] },
  EX025: { set: ['Put the pin in the weight you want.', 'Set the knee pad so it presses lightly on your thighs.', 'Stand up to take the bar, a bit wider than your shoulders, and sit down with it.'], go: ['Pull the bar to the top of your chest, elbows down.', 'Let it go up slowly until your arms are straight.', 'Always bring the bar in front of you, never behind your neck.'] },
  EX112: { set: ['Put the kettlebell on the floor between your feet, level with your ankles.', 'Feet hip-width. Push your hips back, as if closing a door with them.', 'Take the handle with both hands. Back flat, arms straight.'], go: ['Push the floor away and stand up tall, squeezing your glutes.', 'Put it back the same way: hips back first, then bend your knees.', 'You should feel it in your legs and glutes. If you feel it in your lower back, take a lighter one.'] },
  EX008: { set: ['Put plates on both sides and lock them with clips. The bar alone is usually 20 kg.', 'Stand with the bar over the middle of your feet.', 'With small plates the bar lies low. Put it on two steps or blocks, at mid-shin height.'], go: ['Hips back, hands just outside your legs, back flat. Take a breath and tighten your belly.', 'Push the floor away and keep the bar close to your legs.', 'Put it back down the same way. It is fine to start each rep from a stop.'] },
  EX003: { set: ['Take one dumbbell and hold it upright against your chest, hands under the top end.', 'Feet a bit wider than your hips, toes slightly out.'], go: ['Sit down between your knees, chest up.', 'Push through your whole foot to stand up.', 'Going less deep is fine as long as your heels stay down.'] },
  EX012: { set: ['Put the pin in the weight you want.', 'Lie down with your knees just past the edge of the bench.', 'Set the roll just above your heels.'], go: ['Pull your heels towards your bottom.', 'Lower slowly, in about 2 seconds.', 'Keep your hips on the bench.'] },
};
const SHORT_SETS = 2, INTRO_DAYS = 14, BREAK_DAYS = 14;
// First guesses in kg, on the light side; the question after each set finds the right weight. Everything else goes by equipment.
const START_KG = { EX004: 50, EX016: 15, EX023: 20, EX109: 30, EX025: 20, EX012: 10, EX110: 5, EX111: 10, EX112: 12, EX003: 6, EX024: 5, EX032: 5, EX008: 30, EX010: 20, EX011: 20 };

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
// "Too easy": at least one step, about 10% for bigger weights
function heavier(kg, ex) {
  const st = kgStep(ex, kg);
  return Math.max(kg + st, Math.round((kg * 1.1) / st) * st);
}
// 5 or more reps left: about 20%, at least one step
const EASY_LEFT = 5;
function jump(kg, ex) {
  const st = kgStep(ex, kg);
  return Math.max(kg + st, Math.round((kg * 1.2) / st) * st);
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
// What to do today: { kg, reps, why: 'first'|'up'|'easy'|'down'|'break'|'same', last }
function prescribe(state, exId, today) {
  const ex = EX_BY_ID[exId], r = repRange(ex), hist = historyOf(state, exId), last = hist[hist.length - 1];
  if (!last) return { kg: startKg(ex), reps: r.lo, why: 'first', last: null };
  const kg = Math.max(...last.sets.map((s) => s.kg));
  // only the sets at the heaviest weight count: lighter ones before a raise say nothing about it
  const top = last.sets.filter((s) => s.kg >= kg), end = last.sets[last.sets.length - 1];
  const min = Math.min(...top.map((s) => s.reps));
  if (ex.w && daysBetween(last.date, today) >= BREAK_DAYS) return { kg: lighter(kg, ex), reps: r.lo, why: 'break', last };
  if (ex.w && (last.tooHeavy || min < r.lo - 2)) {
    const low = Math.min(...last.sets.map((s) => s.kg)); // the remaining sets were already lowered in the workout
    return { kg: last.tooHeavy && low < kg ? low : lighter(kg, ex), reps: r.lo, why: 'down', last };
  }
  if (ex.w && end.kg >= kg && end.left >= EASY_LEFT) return { kg: jump(kg, ex), reps: r.lo, why: 'easy', last };
  // one lucky set is not enough to go up
  if (ex.w && last.sets.length >= 2 && last.sets.every((s) => s.reps >= r.hi && s.kg >= kg)) return { kg: kg + kgStep(ex, kg), reps: r.lo, why: 'up', last };
  return { kg: ex.w ? kg : 0, reps: Math.min(r.hi, Math.max(r.lo, min + 1)), why: 'same', last };
}
function inIntro(state, today) {
  if (!state.workouts.length) return true;
  const first = state.workouts.reduce((a, w) => (w.date < a ? w.date : a), state.workouts[0].date);
  return daysBetween(first, today) < INTRO_DAYS;
}
// One offer at a time, each made once: { id, from, to }
function nextStep(state, today) {
  const has = (id) => state.plan.some((p) => p.ex === id), gone = (id) => state.tips.includes(id);
  if (!gone('goblet') && state.workouts.length >= 12 && has('EX004') && !has('EX003')) {
    const first = state.workouts.reduce((a, w) => (w.date < a ? w.date : a), today);
    if (daysBetween(first, today) >= 56) return { id: 'goblet', from: 'EX004', to: 'EX003' };
  }
  return null;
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
if (typeof module !== 'undefined') module.exports = { EXERCISES, EX_BY_ID, DEFAULT_PLAN, prescribe, planFor, minutesFor, repRange, rangeText, inIntro, streak, weekStats, weekOf, kmFromSteps, lighter, jump, addDays, startKg };
