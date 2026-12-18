/* Hardlopen: a running plan towards a goal race (5 km, 10 km, half or full marathon), 3 or 4 runs a week.
   v5.3 (Guido: "veel te licht"): volumes, long runs and paces follow the AVERAGE of common published plans
   (Hal Higdon Novice 1/2, FIRST "Run Less, Run Faster", sub-4:00/4:15 3–4×/week plans, Rotterdam group long runs):
   - Marathon, 3 runs: start ~25 km/week, peak ~55 km (4 runs: ~62 km); long run builds to 30–32 km, 2–3 runs ≥ 29 km.
   - Every week from week 1: an interval session, a tempo or race-pace run, and the long run (FIRST-style key runs).
     By time this is still ~80% easy (warm-ups, cool-downs, long run).
   - Paces from your 10 km pace (FIRST): 400 m reps 10K −35 s/km … 1600 m reps −22 s/km, tempo 10K +0…20 s/km,
     long run 10K +40…60 s/km, easy 10K +45…75 s/km. Race pace = goal time.
   - Long run growth: 'avg' (default, like the plans) = max +2 km and +20% above the longest run of the last 30 days;
     'strict' = the 10% rule (Frandsen et al., BJSM 2025).
   - Weekly km adapts to what you logged: at most +25% (or +6 km) above your best of the last 2 weeks.
   - Lighter week every 4th week (×0.75). Taper 2 weeks (marathon) or 1: ×0.7 then ×0.5, same paces (Bosquet 2007).
   - Paces adapt: quality runs clearly faster than planned and "easy/good" → +0.5 fitness; slower and "tough" → −0.5. */
'use strict';

const RUN_DIST = { 5: 5, 10: 10, 21: 21.0975, 42: 42.195 };
const RUN_CFG = {
  42: { peak: { 3: 55, 4: 62 }, peakLong: 32, taper: 2, mp: 16, tempo: [5, 13] },
  21: { peak: { 3: 38, 4: 44 }, peakLong: 19, taper: 1, mp: 10, tempo: [4, 10] },
  10: { peak: { 3: 30, 4: 35 }, peakLong: 15, taper: 1, mp: 0, tempo: [3, 8] },
  5: { peak: { 3: 24, 4: 28 }, peakLong: 12, taper: 1, mp: 0, tempo: [3, 6] },
};
const SLOT_PRIORITY = { race: 0, l: 1, q: 2, m: 3, e: 4 };
// FIRST-style interval rotation: [meters, reps at the start, reps at the peak, seconds per km faster than 10K pace]
const REPS = [[400, 8, 12, 35], [1200, 3, 6, 26], [800, 5, 8, 30], [1600, 3, 4, 22], [1000, 4, 6, 27]];

/* ---------- paces (Daniels & Gilbert for predictions, FIRST offsets for training) ---------- */
function rpVo2(v) { return -4.6 + 0.182258 * v + 0.000104 * v * v; } // v in m/min
function rpPct(t) { return 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t); } // t in min
function vdot(km, sec) { const t = sec / 60; return rpVo2((km * 1000) / t) / rpPct(t); }
function predictSec(v, km) {
  let lo = 5, hi = 900;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (vdot(km, m * 60) > v) lo = m; else hi = m; }
  return Math.round(((lo + hi) / 2) * 60);
}
// Current fitness from the race times you entered (races up to a half marathon say most about speed).
function fitness(g) {
  const rs = (g.races || []).filter((r) => r.km && r.sec);
  const short = rs.filter((r) => r.km <= 21.1);
  const use = short.length ? short : rs;
  let v = use.length ? use.reduce((a, r) => a + vdot(r.km, r.sec), 0) / use.length : 0;
  if (!v && g.goalSec) v = vdot(RUN_DIST[g.dist], g.goalSec) - 1;
  if (!v) v = 33;
  return v + (g.vAdj || 0);
}
function paces(g) {
  const v = fitness(g), km = RUN_DIST[g.dist];
  const p10 = predictSec(v, 10) / 10;
  const mp = g.mode === 'time' && g.goalSec ? g.goalSec / km : predictSec(v, Math.max(km, 21.0975)) / Math.max(km, 21.0975);
  return { v, p10, e: [p10 + 45, p10 + 75], long: [p10 + 40, p10 + 60], m: mp, t: p10 + 10, tRange: [p10, p10 + 20], i: p10 - 28, predicted: predictSec(v, km) };
}
const easyMid = (p) => (p.e[0] + p.e[1]) / 2;
const longMid = (p) => (p.long[0] + p.long[1]) / 2;

/* ---------- weeks and phases ---------- */
const WEEK_MS = 7 * 86400000;
function weeksInfo(g, day) {
  const start = weekStart(parseDay(g.created)), race = weekStart(parseDay(g.date));
  const total = Math.max(1, Math.round((race - start) / WEEK_MS) + 1);
  const idx = Math.round((weekStart(day) - start) / WEEK_MS) + 1;
  const taper = Math.min(RUN_CFG[g.dist].taper, Math.max(0, total - 3));
  return { total, idx, taper, build: Math.max(1, total - taper - 1) };
}
function phaseOf(info, i) {
  if (i >= info.total) return 'race';
  if (i > info.build) return 'taper';
  const f = i / info.build;
  return f <= 0.3 ? 'base' : f <= 0.75 ? 'build' : 'peak';
}
function isLightWeek(info, i) { return i <= info.build && i % 4 === 0 && i < info.build - 1; }

/* ---------- what you ran ---------- */
function runsOf(state) { return state.workouts.filter((w) => w.kind === 'run'); }
function runKm(w) { return (w.run && Number(w.run.km)) || 0; }
function longest30(state, g, key) {
  let m = 0;
  for (const w of runsOf(state)) { const d = daysBetween(w.date, key); if (d >= 1 && d <= 30) m = Math.max(m, runKm(w)); }
  const st = g.start || {};
  if (st.longestKm && daysBetween(st.at || g.created, key) <= 30) m = Math.max(m, Number(st.longestKm));
  return m;
}
function lastRunBefore(state, key) {
  const rs = runsOf(state).filter((w) => w.date < key);
  return rs[rs.length - 1] || null;
}
function weekKmRan(state, wk) { return runsOf(state).filter((w) => weekKey(w.date) === wk).reduce((a, w) => a + runKm(w), 0); }
function addDays(k, n) { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); }

/* ---------- one run ---------- */
const r1 = (x) => Math.max(0, Math.round(x * 10) / 10);
const lerp = (a, b, p) => a + (b - a) * Math.max(0, Math.min(1, p));
// A run is a list of parts with distance (km) or time (s), so the app can show the structure and run the timer.
function makeRun(slot, type, km, pc, opts = {}) {
  const parts = [];
  const warm = 2;
  if (type === 'intervals') {
    const [m, lo, hi, off] = REPS[(opts.rot || 0) % REPS.length];
    let n = Math.round(lerp(lo, hi, opts.p || 0));
    if (opts.short) n = Math.max(lo - 1, Math.round(n * 0.6));
    const pace = pc.p10 - off;
    const rjog = m <= 400 ? 0.2 : 0.4;
    const core = n * (m / 1000) + (n - 1) * rjog;
    const cool = Math.max(1.5, r1(km - warm - core));
    parts.push({ k: 'warm', km: warm });
    for (let j = 0; j < n; j++) { parts.push({ k: 'hard', km: m / 1000, pace }); if (j < n - 1) parts.push({ k: 'rest', km: rjog }); }
    parts.push({ k: 'cool', km: cool });
    return finishRun(slot, type, parts, pc, { n, m, pace });
  }
  if (type === 'tempo') {
    const tk = Math.max(2, Math.round(opts.tkm || 5));
    const pace = tk <= 5 ? pc.tRange[0] : tk <= 9 ? pc.t : pc.tRange[1];
    parts.push({ k: 'warm', km: warm }, { k: 'tempo', km: tk, pace }, { k: 'cool', km: Math.max(1.5, r1(km - warm - tk)) });
    return finishRun(slot, type, parts, pc, { tkm: tk, pace });
  }
  if (type === 'fartlek') {
    parts.push({ k: 'warm', km: warm });
    for (let j = 0; j < 10; j++) { parts.push({ k: 'hard', s: 60, pace: pc.i }); parts.push({ k: 'rest', s: 60 }); }
    parts.pop();
    parts.push({ k: 'cool', km: Math.max(1.5, r1(km - warm - (20 * 60) / easyMid(pc))) });
    return finishRun(slot, type, parts, pc, { n: 10, pace: pc.i });
  }
  if (type === 'hills') {
    parts.push({ k: 'warm', km: warm });
    for (let j = 0; j < 8; j++) { parts.push({ k: 'hard', s: 75, hill: true }); if (j < 7) parts.push({ k: 'rest', s: 90 }); }
    parts.push({ k: 'cool', km: Math.max(1.5, r1(km - warm - 3.5)) });
    return finishRun(slot, type, parts, pc, { n: 8 });
  }
  if (type === 'strides') {
    parts.push({ k: 'easy', km: r1(Math.max(2, km - 0.8)) });
    for (let j = 0; j < 6; j++) { parts.push({ k: 'hard', s: 20, stride: true }); parts.push({ k: 'rest', s: 60 }); }
    parts.pop();
    return finishRun(slot, type, parts, pc, { n: 6 });
  }
  if (type === 'mp') {
    const mpKm = Math.max(3, Math.min(Math.round(opts.mpKm || 6), Math.floor(km - warm - 1)));
    parts.push({ k: 'warm', km: warm }, { k: 'mp', km: mpKm, pace: pc.m }, { k: 'cool', km: Math.max(1, r1(km - warm - mpKm)) });
    return finishRun(slot, type, parts, pc, { mpKm, pace: pc.m });
  }
  if (type === 'longmp') {
    const mpKm = Math.min(Math.round(opts.mpKm || 5), Math.round(km * 0.35));
    parts.push({ k: 'long', km: r1(km - mpKm) }, { k: 'mp', km: mpKm, pace: pc.m });
    return finishRun(slot, type, parts, pc, { mpKm, pace: pc.m });
  }
  if (type === 'long') { parts.push({ k: 'long', km: r1(km) }); return finishRun(slot, type, parts, pc, {}); }
  if (type === 'race') { parts.push({ k: 'mp', km: r1(km), pace: pc.m }); return finishRun(slot, type, parts, pc, {}); }
  parts.push({ k: 'easy', km: r1(km) });
  return finishRun(slot, type, parts, pc, {});
}
function partPace(p, pc) {
  if (p.pace) return p.pace;
  if (p.k === 'long') return longMid(pc);
  if (p.k === 'rest') return pc.e[1] + 30;
  if (p.hill) return pc.t;
  if (p.stride) return pc.i;
  return easyMid(pc);
}
function partSec(p, pc) { return p.s ? p.s : Math.round(p.km * partPace(p, pc)); }
function partKm(p, pc) { return p.km ? p.km : p.s / partPace(p, pc); }
function finishRun(slot, type, parts, pc, info) {
  const km = r1(parts.reduce((a, p) => a + partKm(p, pc), 0));
  const sec = parts.reduce((a, p) => a + partSec(p, pc), 0);
  return { slot, type, km, sec, parts, info };
}
// Seconds-based segments for the run timer (kinds: warm, easy, hard, tempo, mp, rest, cool)
function runSegments(run, pc) { return run.parts.map((p) => ({ k: p.k === 'long' ? 'easy' : p.k, s: partSec(p, pc), pace: p.pace || null, km: p.km || null })); }

/* ---------- one week ---------- */
// Target long run for week i: template (like the published plans) capped by the growth rule.
function longFor(g, info, i, L, hold) {
  const cfg = RUN_CFG[g.dist];
  const st = g.start || {};
  const startLong = Math.max(Number(st.longestKm) || 8, cfg.peakLong * 0.35);
  const peakAt = Math.max(2, info.build - 1);
  let tpl = lerp(startLong, cfg.peakLong, (i - 1) / (peakAt - 1));
  const strict = g.longRule === 'strict';
  const cap = strict ? L * 1.1 : Math.min(L + 2, L * 1.2);
  return Math.max(4, Math.min(tpl, hold ? L : cap, cfg.peakLong));
}
// The plan for the week that starts on Monday wk. Stable for the week: it looks at runs before Monday,
// except that a run marked "pain" makes the rest of the week easy and shorter.
function weekPlan(state, g, wk, today) {
  const info = weeksInfo(g, parseDay(wk));
  const i = info.idx;
  if (i < 1 || i > info.total) return null;
  const cfg = RUN_CFG[g.dist], pc = paces(g), per = g.perWeek === 4 ? 4 : 3;
  const phase = phaseOf(info, i), light = isLightWeek(info, i);
  const notes = [];
  let L = longest30(state, g, wk);
  if (!L) {
    let m60 = 0;
    for (const w of runsOf(state)) { const d = daysBetween(w.date, wk); if (d >= 1 && d <= 60) m60 = Math.max(m60, runKm(w)); }
    L = Math.max(5, Math.round(m60 * 5) / 10); notes.push({ k: 'restart' });
  }
  const prev = lastRunBefore(state, wk);
  const hold = prev && prev.run && ['hard', 'pain'].includes(prev.run.feel) && daysBetween(prev.date, wk) <= 7;
  if (hold) notes.push({ k: 'hold' });
  const p = info.build > 2 ? (i - 1) / (info.build - 2) : 1;
  const st = g.start || {};
  const peak = cfg.peak[per];
  const W0 = Math.max(Number(st.weekKm) || 15, peak * 0.45);
  let W = lerp(W0, peak, p);
  // adapt to what you actually ran: at most +25% (or +6 km) above your best of the last 2 weeks
  if (i > 1) {
    const ref = Math.max(weekKmRan(state, addDays(wk, -7)), weekKmRan(state, addDays(wk, -14)));
    const lim = Math.max(ref * 1.25, ref + 6);
    if (W > lim) { W = lim; notes.push({ k: 'catchup' }); }
  } else {
    const ref = Number(st.weekKm) || 15;
    W = Math.min(W, Math.max(ref * 1.25, ref + 8));
  }
  if (light) W *= 0.75;
  const tk = phase === 'taper' ? (info.total - i === 1 ? 0.5 : 0.7) : 1;
  const runs = [];
  const time = g.mode === 'time' && cfg.mp > 0;
  const sw = (g.swaps || {})[wk] || {};
  if (phase === 'race') {
    runs.push(g.quality === 'intervals' ? makeRun('q', 'intervals', 6, pc, { rot: 4, p: 0, short: true }) : makeRun('q', 'tempo', 6, pc, { tkm: 3 }));
    runs.push(makeRun('e', 'strides', 5, pc));
    runs.push(Object.assign(makeRun('race', 'race', RUN_DIST[g.dist], pc), { date: g.date }));
    if (g.dist <= 10) runs.splice(1, 1);
  } else {
    let long = phase === 'taper' ? Math.min(cfg.peakLong * (tk === 0.5 ? 0.4 : 0.6), L) : longFor(g, info, i, L, hold);
    if (light) long = Math.min(long, Math.max(L * 0.75, 4));
    long = Math.floor(long * 10) / 10;
    W *= tk;
    const longType = time && phase === 'peak' && !light && long >= cfg.peakLong * 0.8 && i !== info.build ? 'longmp' : 'long';
    runs.push(makeRun('l', longType, long, pc, { mpKm: Math.round(lerp(5, 10, p)) }));
    const rest = Math.max(per === 4 ? 15 : 10, W - long);
    const share = per === 4 ? [0.32, 0.4, 0.28] : [0.42, 0.58];
    const capR = (x) => Math.max(5, Math.min(x, L * 1.1, Math.max(long, 8)));
    // quality slot: intervals only when chosen; default (since 5.5) a second tempo run instead
    const qType = sw.q || (g.quality === 'intervals' ? 'intervals' : 'tempo');
    const mDefault = time && phase !== 'base' && i % 2 === 0 ? 'mp' : 'tempo';
    const mType = sw.m || mDefault;
    const tr0 = cfg.tempo;
    const tLenAt = (j) => [lerp(tr0[0], tr0[1] * 0.6, p), lerp(tr0[0] + 2, tr0[1], p), lerp(tr0[0], tr0[1] * 0.75, p)][j % 3] * (light ? 0.7 : 1) * tk;
    const tLen = tLenAt(i);
    const qKm = capR(rest * share[0]);
    // second tempo: a different length from the rotation than the other tempo run, a bit shorter, at the faster end of the range
    runs.push(makeRun('q', qType, qKm, pc, { rot: i - 1, p, short: phase === 'taper' || light, tkm: Math.min(tLenAt(i + 1) * 0.85, qKm - 3) }));
    const mKm = capR(rest * share[1]);
    runs.push(makeRun('m', mType, mKm, pc, { tkm: Math.min(tLen, mKm - 3), mpKm: Math.min(lerp(6, cfg.mp, p) * tk, mKm - 3) }));
    if (per === 4) runs.push(makeRun('e', sw.e || 'easy', capR(rest * share[2]), pc));
  }
  const done = runsOf(state).filter((w) => weekKey(w.date) === wk);
  for (const r of runs) {
    const w = done.find((x) => x.run && x.run.slot === r.slot && x.run.week === wk);
    if (w) r.done = w;
  }
  const extra = done.filter((x) => !(x.run && x.run.week === wk && runs.some((r) => r.slot === x.run.slot)));
  const pain = done.slice().reverse().find((x) => x.run && x.run.feel);
  if (pain && pain.run.feel === 'pain') {
    notes.push({ k: 'pain' });
    for (const r of runs) if (!r.done && r.slot !== 'race') Object.assign(r, makeRun(r.slot, 'easy', r1(r.km * 0.8), pc), { eased: true });
  }
  if (today) {
    const t = parseDay(dayKey(today));
    let days = 0;
    for (let d = new Date(t); weekKey(d) === wk; d.setDate(d.getDate() + 1)) if (!(g.noWeekend && [0, 6].includes(d.getDay()))) days++;
    if (!days && weekKey(t) === wk) days = 1;
    const open = runs.filter((r) => !r.done && r.slot !== 'race').sort((a, b) => SLOT_PRIORITY[a.slot] - SLOT_PRIORITY[b.slot]);
    const ranYesterday = runsOf(state).some((w) => daysBetween(w.date, t) === 1);
    if (weekKey(t) === wk && open.length > days) {
      open.slice(days).forEach((r) => { r.skip = true; });
      notes.push({ k: 'skip', n: open.length - days });
    }
    if (ranYesterday) notes.push({ k: 'yesterday' });
  }
  const km = r1(runs.reduce((a, r) => a + (r.slot === 'race' ? 0 : r.km), 0));
  return { wk, i, total: info.total, phase, light, runs, extra, notes, km, longest: L, paces: pc };
}
// Which run to suggest today: after a run yesterday the least hard one, otherwise the most important one left.
function suggestRun(plan, today) {
  const open = plan.runs.filter((r) => !r.done && !r.skip);
  if (!open.length) return null;
  const race = open.find((r) => r.slot === 'race');
  if (race && race.date === dayKey(today)) return race;
  const notRace = open.filter((r) => r.slot !== 'race');
  if (!notRace.length) return race;
  if (plan.notes.some((n) => n.k === 'yesterday')) {
    const easy = notRace.find((r) => ['easy', 'strides'].includes(r.type)) || notRace.find((r) => r.type === 'long' || r.type === 'longmp');
    if (easy) return easy;
  }
  const order = ['q', 'm', 'e', 'l'];
  return notRace.slice().sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot))[0];
}

/* ---------- the whole plan, for the Schema screen ---------- */
// Past weeks: what you ran. This week and later: the plan, assuming you run every week as planned.
function projectPlan(state, g, today) {
  const info = weeksInfo(g, today);
  const out = [];
  const start = weekStart(parseDay(g.created));
  const ghost = { workouts: state.workouts.slice(), settings: state.settings };
  for (let i = 1; i <= info.total; i++) {
    const d = new Date(start); d.setDate(d.getDate() + (i - 1) * 7);
    const wk = dayKey(d);
    const past = i < info.idx;
    const actual = r1(weekKmRan(state, wk));
    const plan = weekPlan(ghost, g, wk, null);
    if (!plan) continue;
    if (!past) plan.runs.forEach((r, j) => { if (!r.done && r.slot !== 'race') ghost.workouts.push({ kind: 'run', date: addDays(wk, j * 2), run: { km: r.km } }); });
    out.push({ i, wk, phase: plan.phase, light: plan.light, km: past ? actual : plan.km, planned: plan.km, long: (plan.runs.find((r) => r.slot === 'l') || {}).km || 0, runs: plan.runs, past, cur: i === info.idx });
  }
  return out;
}
// After a quality run: nudge your paces from how it went.
function adaptPaces(g, w) {
  const r = w.run;
  if (!r || !r.plannedSec || !r.plannedKm || !r.sec || !r.km) return null;
  if (!['intervals', 'tempo', 'mp', 'longmp'].includes(r.type)) return null;
  const planned = r.plannedSec / r.plannedKm, ran = r.sec / r.km;
  const adj = g.vAdj || 0;
  if (ran < planned * 0.98 && ['easy', 'good'].includes(r.feel) && adj < 3) { g.vAdj = Math.round((adj + 0.5) * 10) / 10; return 'up'; }
  if (ran > planned * 1.03 && r.feel === 'hard' && adj > -3) { g.vAdj = Math.round((adj - 0.5) * 10) / 10; return 'down'; }
  return null;
}
function afterRun(state, g, w) {
  const out = [];
  const nextWk = (() => { const d = weekStart(parseDay(w.date)); d.setDate(d.getDate() + 7); return dayKey(d); })();
  const next = weekPlan(state, g, nextWk, null);
  if (next) {
    const l = next.runs.find((r) => r.slot === 'l');
    if (l) out.push({ k: 'long', km: l.km });
    const q = next.runs.find((r) => r.slot === 'q');
    if (q) out.push({ k: 'q', type: q.type, pace: q.info && q.info.pace });
  }
  const qs = runsOf(state).filter((x) => x.run && ['intervals', 'tempo', 'fartlek', 'hills', 'mp'].includes(x.run.type) && x.run.feel);
  const last2 = qs.slice(-2);
  if (last2.length === 2 && last2.every((x) => x.run.feel === 'easy')) out.push({ k: 'faster' });
  return out;
}

if (typeof module !== 'undefined') module.exports = { vdot, paces, predictSec, fitness, weeksInfo, phaseOf, weekPlan, suggestRun, projectPlan, afterRun, adaptPaces, longest30, runSegments, RUN_DIST, RUN_CFG };
