/* Hardlopen: a running plan towards a goal race (5 km, 10 km, half or full marathon), 3 or 4 runs a week.
   The plan is not fixed in advance: every week is worked out again from what was actually run, so missed
   days, a faster goal or a new race time change the plan by themselves.
   Rules (see README "Hardlopen"):
   - About 80% easy running, one quality session a week (intervals or tempo), plus race-pace work for a time goal
     (training-intensity studies of recreational marathon runners; Seiler's 80/20).
   - No single run more than 10% longer than the longest run of the last 30 days
     (Frandsen et al., BJSM 2025, 5,200 runners). The long run grows by at most that much each week.
   - Lighter week every 4th week: the other runs are 30% shorter.
   - Taper: last 2 weeks before a marathon (1 week before shorter races) 30–50% less distance, same paces
     (Bosquet et al. 2007 meta-analysis: 41–60% less volume over 8–14 days, keep intensity).
   - Paces from a recent race time with Daniels' VDOT formulas; race pace from the goal time. */
'use strict';

const RUN_DIST = { 5: 5, 10: 10, 21: 21.0975, 42: 42.195 };
const RUN_CFG = {
  42: { peakLong: 28, taper: 2, q: 10, m: 13, e: 9, mp: 10 },
  21: { peakLong: 18, taper: 1, q: 9, m: 11, e: 8, mp: 7 },
  10: { peakLong: 14, taper: 1, q: 9, m: 9, e: 7, mp: 0 },
  5: { peakLong: 11, taper: 1, q: 8, m: 8, e: 6, mp: 0 },
};
const SLOT_PRIORITY = { race: 0, l: 1, q: 2, m: 3, e: 4, e2: 5 };

/* ---------- paces (Daniels & Gilbert) ---------- */
function rpVo2(v) { return -4.6 + 0.182258 * v + 0.000104 * v * v; } // v in m/min
function rpPct(t) { return 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t); } // t in min
function vdot(km, sec) { const t = sec / 60; return rpVo2((km * 1000) / t) / rpPct(t); }
function rpVel(vo) { const a = 0.000104, b = 0.182258, c = -4.6 - vo; return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); }
function paceAt(vo) { return 60000 / rpVel(vo); } // seconds per km
function predictSec(v, km) {
  let lo = 5, hi = 900;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (vdot(km, m * 60) > v) lo = m; else hi = m; }
  return Math.round(((lo + hi) / 2) * 60);
}
// Current fitness from the race times you entered. Races up to a half marathon say most about speed;
// a marathon run on too little training underestimates it, so it only counts when nothing else is known.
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
  const mp = g.mode === 'time' && g.goalSec ? g.goalSec / km : predictSec(v, Math.max(km, 21.0975)) / Math.max(km, 21.0975);
  return { v, e: [paceAt(v * 0.74), paceAt(v * 0.62)], m: mp, t: paceAt(v * 0.88), i: paceAt(v * 0.975), predicted: predictSec(v, km) };
}
const easyMid = (p) => (p.e[0] + p.e[1]) / 2;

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
function isLightWeek(info, i) { return i <= info.build && i % 4 === 0 && i < info.build; }

/* ---------- what you ran ---------- */
function runsOf(state) { return state.workouts.filter((w) => w.kind === 'run'); }
function runKm(w) { return (w.run && Number(w.run.km)) || 0; }
// Longest run (km) in the 30 days before the given day; the level you entered counts for 30 days after you entered it.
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

/* ---------- one run ---------- */
const r1 = (x) => Math.max(0, Math.round(x * 10) / 10);
const lerp = (a, b, p) => a + (b - a) * p;
// Build a run: parts with distance or time, so the app can show the structure and run the timer.
function makeRun(slot, type, km, pc, opts = {}) {
  const E = easyMid(pc);
  const parts = [];
  const warm = 2, cool = 1.5;
  let left;
  if (type === 'intervals') {
    const rep = opts.rep || 3, repKm = (rep * 60) / pc.i, restKm = 120 / pc.e[1];
    const n = Math.max(3, Math.min(6, Math.round((km - warm - cool) / (repKm + restKm))));
    parts.push({ k: 'warm', km: warm });
    for (let j = 0; j < n; j++) { parts.push({ k: 'hard', s: rep * 60, pace: pc.i }); if (j < n - 1) parts.push({ k: 'rest', s: 120 }); }
    parts.push({ k: 'cool', km: cool });
    return finishRun(slot, type, parts, pc, { n, rep });
  }
  if (type === 'tempo') {
    const total = Math.round(opts.tmin || 20);
    const nb = total <= 16 ? 2 : total <= 24 ? (total % 3 === 0 ? 3 : 2) : 3;
    const each = Math.round(total / nb);
    parts.push({ k: 'warm', km: warm });
    for (let j = 0; j < nb; j++) { parts.push({ k: 'tempo', s: each * 60, pace: pc.t }); if (j < nb - 1) parts.push({ k: 'rest', s: 120 }); }
    parts.push({ k: 'cool', km: cool });
    return finishRun(slot, type, parts, pc, { n: nb, rep: each });
  }
  if (type === 'fartlek') {
    parts.push({ k: 'warm', km: warm });
    for (let j = 0; j < 8; j++) { parts.push({ k: 'hard', s: 60, pace: (pc.t + pc.i) / 2 }); parts.push({ k: 'rest', s: 60 }); }
    parts.pop();
    parts.push({ k: 'cool', km: Math.max(cool, r1(km - warm - (16 * 60) / E)) });
    return finishRun(slot, type, parts, pc, { n: 8, rep: 1 });
  }
  if (type === 'hills') {
    parts.push({ k: 'warm', km: warm });
    for (let j = 0; j < 7; j++) { parts.push({ k: 'hard', s: 60, hill: true }); if (j < 6) parts.push({ k: 'rest', s: 90 }); }
    parts.push({ k: 'cool', km: cool });
    return finishRun(slot, type, parts, pc, { n: 7, rep: 1 });
  }
  if (type === 'strides') {
    parts.push({ k: 'easy', km: r1(Math.max(2, km - 0.8)) });
    for (let j = 0; j < 6; j++) { parts.push({ k: 'hard', s: 20, stride: true }); parts.push({ k: 'rest', s: 60 }); }
    parts.pop();
    return finishRun(slot, type, parts, pc, { n: 6 });
  }
  if (type === 'mp') {
    const mpKm = Math.max(2, Math.min(opts.mpKm || 4, km - warm - 1));
    parts.push({ k: 'warm', km: warm }, { k: 'mp', km: r1(mpKm), pace: pc.m }, { k: 'cool', km: r1(Math.max(1, km - warm - mpKm)) });
    return finishRun(slot, type, parts, pc, { mpKm: r1(mpKm) });
  }
  if (type === 'longmp') {
    const mpKm = Math.min(opts.mpKm || 4, Math.round(km * 0.3));
    parts.push({ k: 'easy', km: r1(km - mpKm) }, { k: 'mp', km: mpKm, pace: pc.m });
    return finishRun(slot, type, parts, pc, { mpKm });
  }
  if (type === 'race') {
    parts.push({ k: 'mp', km: r1(km), pace: pc.m });
    return finishRun(slot, type, parts, pc, {});
  }
  left = km;
  parts.push({ k: 'easy', km: r1(left) });
  return finishRun(slot, type, parts, pc, {});
}
function partSec(p, pc) {
  if (p.s) return p.s;
  const pace = p.pace || (p.k === 'easy' || p.k === 'warm' || p.k === 'cool' ? easyMid(pc) : pc.m);
  return Math.round(p.km * pace);
}
function partKm(p, pc) {
  if (p.km) return p.km;
  const pace = p.pace || (p.k === 'rest' ? pc.e[1] : p.hill ? pc.t : p.stride ? pc.i : pc.e[1]);
  return p.s / pace;
}
function finishRun(slot, type, parts, pc, info) {
  const km = r1(parts.reduce((a, p) => a + partKm(p, pc), 0));
  const sec = parts.reduce((a, p) => a + partSec(p, pc), 0);
  return { slot, type, km, sec, parts, info };
}
// Seconds-based segments for the run timer (kinds: warm, easy, hard, tempo, mp, rest, cool)
function runSegments(run, pc) { return run.parts.map((p) => ({ k: p.k, s: partSec(p, pc), pace: p.pace || null, km: p.km || null })); }

/* ---------- one week ---------- */
// The plan for the week that starts on Monday wk. Stable for the whole week: it only looks at runs before Monday,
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
    // nothing in 30 days: restart at half of the longest run of the 60 days before, at least 5 km
    let m60 = 0;
    for (const w of runsOf(state)) { const d = daysBetween(w.date, wk); if (d >= 1 && d <= 60) m60 = Math.max(m60, runKm(w)); }
    L = Math.max(5, Math.round(m60 * 5) / 10); notes.push({ k: 'restart' });
  }
  const prev = lastRunBefore(state, wk);
  const hold = prev && prev.run && ['hard', 'pain'].includes(prev.run.feel) && daysBetween(prev.date, wk) <= 7;
  if (hold) notes.push({ k: 'hold' });
  const p = info.build > 1 ? Math.min(1, (i - 1) / (info.build - 1)) : 1;
  const st = g.start || {};
  const base = Math.max(4, Math.min(6.5, ((Number(st.weekKm) || 15) * 1.15 - (Number(st.longestKm) || 8) * 1.1) / (per - 1)));
  const sc = light ? 0.7 : 1;
  const cap = (x) => Math.min(x, L * 1.1); // 10% rule for every run
  const time = g.mode === 'time' && cfg.mp > 0;
  const runs = [];
  if (phase === 'race') {
    runs.push(makeRun('e', 'easy', cap(Math.min(6, base)), pc));
    runs.push(makeRun('q', 'strides', cap(Math.min(5, base)), pc));
    runs.push(Object.assign(makeRun('race', 'race', RUN_DIST[g.dist], pc), { date: g.date }));
    if (g.dist <= 10) runs.splice(1, 1);
  } else {
    const tk = phase === 'taper' ? (info.total - i === 1 ? 0.5 : 0.7) : 1; // taper factor
    // long run
    let long = phase === 'taper' ? Math.min(cfg.peakLong * tk, L) : Math.min(cfg.peakLong, hold ? L : L * 1.1);
    long = Math.max(4, Math.floor(long * 10) / 10);
    const longType = time && (phase === 'peak' || phase === 'build') && !light && i % 2 === 0 && long >= 14 ? 'longmp' : 'long';
    runs.push(makeRun('l', longType, long, pc, { mpKm: Math.round(lerp(3, 6, p)) }));
    // quality
    let qType = phase === 'base' ? 'strides' : phase === 'taper' ? 'intervals' : i % 2 ? 'intervals' : 'tempo';
    if (phase === 'peak') qType = i % 2 ? 'tempo' : 'intervals';
    const sw = (g.swaps || {})[wk];
    if (sw && sw.q) qType = sw.q;
    const qKm = cap(lerp(base + 1, cfg.q, p) * sc * tk);
    runs.push(makeRun('q', qType, qKm, pc, { rep: p < 0.5 ? 3 : 4, tmin: lerp(16, 30, p) * (phase === 'taper' ? 0.6 : 1) }));
    // medium: race pace for a time goal once the base is laid, else easy
    const mKm = cap(lerp(base, cfg.m, p) * sc * tk);
    const mType = sw && sw.m ? sw.m : time && phase !== 'base' && !light ? 'mp' : 'easy';
    runs.push(makeRun('m', mType, mKm, pc, { mpKm: Math.round(lerp(4, cfg.mp, p) * tk) }));
    if (per === 4) runs.push(makeRun('e', 'easy', cap(lerp(base, cfg.e, p) * sc * tk), pc));
  }
  // done?
  const done = runsOf(state).filter((w) => weekKey(w.date) === wk);
  for (const r of runs) {
    const w = done.find((x) => x.run && x.run.slot === r.slot && x.run.week === wk);
    if (w) r.done = w;
  }
  const extra = done.filter((x) => !(x.run && x.run.week === wk && runs.some((r) => r.slot === x.run.slot)));
  // pain → the rest of this week easy and 20% shorter
  const pain = done.slice().reverse().find((x) => x.run && x.run.feel);
  if (pain && pain.run.feel === 'pain') {
    notes.push({ k: 'pain' });
    for (const r of runs) if (!r.done && r.slot !== 'race') Object.assign(r, makeRun(r.slot, 'easy', r1(r.km * 0.8), pc), { eased: true });
  }
  // fewer days left than runs → skip the least important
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
// Which run to suggest today: after a run yesterday an easy one, otherwise the most important one left.
function suggestRun(plan, today) {
  const open = plan.runs.filter((r) => !r.done && !r.skip);
  if (!open.length) return null;
  const race = open.find((r) => r.slot === 'race');
  if (race && race.date === dayKey(today)) return race;
  const notRace = open.filter((r) => r.slot !== 'race');
  if (!notRace.length) return race;
  if (plan.notes.some((n) => n.k === 'yesterday')) {
    const easy = notRace.find((r) => ['easy', 'strides'].includes(r.type)) || notRace.find((r) => r.type === 'long');
    if (easy) return easy;
  }
  const order = ['q', 'm', 'e', 'l'];
  return notRace.slice().sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot))[0];
}

/* ---------- the whole plan, for the Schema screen ---------- */
// Past weeks: what you ran. This week and later: the plan, assuming every long run is done as planned.
function projectPlan(state, g, today) {
  const info = weeksInfo(g, today);
  const out = [];
  const start = weekStart(parseDay(g.created));
  const ghost = { workouts: state.workouts.slice(), settings: state.settings };
  for (let i = 1; i <= info.total; i++) {
    const d = new Date(start); d.setDate(d.getDate() + (i - 1) * 7);
    const wk = dayKey(d);
    const past = i < info.idx;
    const actual = r1(runsOf(state).filter((w) => weekKey(w.date) === wk).reduce((a, w) => a + runKm(w), 0));
    const plan = weekPlan(ghost, g, wk, null);
    if (!plan) continue;
    if (!past) {
      // pretend the long run of this week is done, so later weeks build on it
      const l = plan.runs.find((r) => r.slot === 'l');
      if (l && !l.done) { const day = new Date(d); day.setDate(day.getDate() + 3); ghost.workouts.push({ kind: 'run', date: dayKey(day), run: { km: l.km } }); }
    }
    out.push({ i, wk, phase: plan.phase, light: plan.light, km: past ? actual : plan.km, planned: plan.km, long: (plan.runs.find((r) => r.slot === 'l') || {}).km || 0, runs: plan.runs, past, cur: i === info.idx });
  }
  return out;
}
// After a run: what changes next time
function afterRun(state, g, w) {
  const out = [];
  const nextWk = (() => { const d = weekStart(parseDay(w.date)); d.setDate(d.getDate() + 7); return dayKey(d); })();
  const next = weekPlan(state, g, nextWk, null);
  if (next) {
    const l = next.runs.find((r) => r.slot === 'l');
    if (l) out.push({ k: 'long', km: l.km });
    const q = next.runs.find((r) => r.slot === 'q');
    if (q) out.push({ k: 'q', type: q.type, pace: q.type === 'tempo' ? next.paces.t : q.type === 'strides' ? null : next.paces.i });
  }
  // two quality runs in a row that felt easy → suggest a faster goal
  const qs = runsOf(state).filter((x) => x.run && ['intervals', 'tempo', 'fartlek', 'hills', 'mp'].includes(x.run.type) && x.run.feel);
  const last2 = qs.slice(-2);
  if (last2.length === 2 && last2.every((x) => x.run.feel === 'easy')) out.push({ k: 'faster' });
  return out;
}

if (typeof module !== 'undefined') module.exports = { vdot, paces, predictSec, fitness, weeksInfo, phaseOf, weekPlan, suggestRun, projectPlan, afterRun, longest30, runSegments, RUN_DIST, RUN_CFG };
