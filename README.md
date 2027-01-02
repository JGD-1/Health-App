# Daily Tracker

Guido's daily tracker (PWA for Android): food score 1–5, mood 1–5, weight, and drink counts (beer / wine / liquor).
Overviews per week, month and year. Optional sharing with a partner. The sports app is a separate project.

Live: https://jgd-1.github.io/Health-App/ (GitHub Pages from `main`, root).

## Files
Plain HTML/CSS/JS, no build step: `index.html`, `styles.css`, `app.js`, `sw.js` (offline cache), `manifest.webmanifest`, `icons/`.
When changing files, bump `CACHE` in `sw.js` and `APP_VERSION` in `app.js` so phones pick up the update.

## Data (on the phone, schema 2)
```
state = {
  days: { 'YYYY-MM-DD': { food: 1..5|null, mood: 1..5|null, weight: kg|null, beer, wine, liquor, u: last-change ISO time } },
  settings: { name },
  sync: { secret, lastPull, lastSync, dirty: { day: changeTime }, shareWeight, partner: { name, shareWeight, days } | null }
}
```

## Sharing (Supabase project `daily-tracker`, eu-central-1)
- No email/password. Each phone makes a random 32-byte key; the server stores only its SHA-256 hash.
- Tables live in the private `app` schema (not exposed by the API, RLS on, no policies).
  The app only calls `public.tracker_*` RPC functions (SECURITY DEFINER), which check the key.
- Pairing: one person creates an 8-character code (valid 24 h), the other enters it.
- Sync: changed days are pushed; newest edit per day wins. Partner's days are pulled read-only;
  partner weight is only returned if that partner enabled "share my weight".
- Moving phones: Settings → More options → Show my key; on the new phone "I already use the app on another phone".

## Reminders
- Settings → Reminders: daily (food/mood/drinks) at a chosen time, weekly weight on a chosen day + time. Needs online sync.
- The phone registers a Web Push subscription (`tracker_save_push`); times + time zone are stored per account (`tracker_set_reminders`).
- pg_cron job `send-reminders` calls the edge function `send-reminders` every 5 minutes. It asks `tracker_due_reminders()`
  (service role only) what is due, sends with web-push (VAPID keys in `app.config`), and marks it sent so each reminder
  goes out once per day. A day already filled in (food + mood, or weight for the weekly one) gets no reminder.

# Training (sports app) — `sport/`

Separate PWA next to the tracker: https://jgd-1.github.io/Health-App/sport/ (installs as its own app, "Training").
Plain HTML/CSS/JS: `index.html`, `styles.css`, `i18n.js` (Dutch default), `exercises.js` (108 exercises, photos in `img/` from
Free Exercise DB, public domain), `engine.js` (generator + progression, no DOM), `app.js` (screens), `sw.js`, `manifest.webmanifest`.
When changing files, bump `CACHE` in `sport/sw.js` and `APP_VERSION` in `sport/app.js`.

- Generator: gym / bodyweight (gym or home without equipment) / run, 15–60 min. No warm-up (Guido's choice). Patterns by least recently trained,
  always push + pull + legs, antagonist supersets, main lift from 30 min, extra superset + core from 45, cardio at 60. Trimmed to time.
- Progression from the last session: top of the rep range on every set → heavier (double step if RIR ≥ 3); 3 sessions short → −10%.
- Skill ladders (`l`/`lv` in exercises.js) level up when the exercise's test is passed in a workout; level can be set by hand.
  Character level = sum of ladder levels + running level + weight tiers (bodyweight multiples).
- Runs: beginner run-walk (Couch to 5K, max 30 min), else easy; intervals max 1 in 5 runs and not on a leg day; long run on weekends;
  never > 10% longer than the longest run in the last 30 days.
- Weekly goal (default 2 strength + 1 run); a week one session short is saved by the rest token.
- Data: `sport-app-state` (IndexedDB + localStorage). After a workout the app writes the date to localStorage `dagtracker-sport-inbox`;
  Dagtracker turns "sport" on for those days when it opens (setting can be turned off in Training).
- Weights (v2): five anchor lifts (8-rep weight) asked once before the first gym workout, or guessed from bodyweight for a regular
  gym-goer. Other weighted exercises are ratios of an anchor (`EST` in engine.js), aimed at 2 reps in reserve. "Too heavy" lowers the
  remaining sets 10% and the next workout starts there. Gym ladders start at the barbell lifts (`DEFAULT_LEVELS`).
- Gamification (v2): ranks from character level, 17 badges (`BADGES`), celebration screen with kg lifted. No coins, shop or leaderboards.
- Design (v3, "Neon + Data"): start screen is one week-goal ring (strength, runs, minutes), a thin rank bar, a stats row (volume this week, streak, badges) and a recovery list per muscle group (`recovery()` in engine.js: 48 h after strength, 24 h for legs after a run). Gym/home, type and time sit in one sheet behind three small buttons.
- Base workout (v4.1): gym default is a fixed session of 7 exercises (`BASE` / `generateFixed()` in engine.js), straight sets, 3 each (2 at 15–20 min): squat, deadlift, bench press, pull-up, seated cable row (added 2026-12-30 to balance pushing and pulling), overhead press, kettlebell swing. The chosen time sets the rest between sets. Sets can be added or removed per exercise during the workout. Swaps only change that day. "Afwisselend" keeps the old generator.
- Workout screen (v5): one exercise open at a time, a set table with the previous session (tap to copy), number pad with plate calculator for barbell lifts, swipe left to delete a set, rest per exercise (remembered in `settings.rest`). A green "Heavier" bar shows when the weight goes up; the summary lists what happens next time per exercise. Exercise page shows a chart and history; saved workouts can be edited. Look: "Licht + Scorebord" (Archivo condensed, off-white, forest green, hard black rules).
- Trainer checks (v3.1, `engine.js`): every exercise maps to muscles (`PATTERN_MUSCLES` + `MUSCLE_OVERRIDES`; helper muscle = half a set).
  Weekly hard sets per muscle (target 10 for chest, back, shoulders, quads, hamstrings, glutes; 6 for biceps, triceps, calves, core).
  The generator ranks patterns by how far their muscles are below target (last 7 days), then by days since trained; gym accessories
  go to the most-needed pair. Stall: a weighted lift with 3 sessions (7+ days) without a higher estimated max or heavier weight
  starts 10% lighter at the top of its rep range (`state.resets`). Lighter week (`lightWeek()`): after 6 training weeks, or from 3 weeks
  when 4+ sets rated 0 reps left / 3+ "too heavy" / 2+ stalled lifts in the 2 weeks before; 2 sets per exercise, no weight jumps, not
  padded to time; can be skipped (`state.lightWeeks`). `coachNotes()`: low muscles, push/pull and legs balance (horizontal only at home;
  rows get +1 set at home), pattern not trained 10+ days, no vertical pull at home 14+ days, stalls. `trainerReport(wk)`: weekly report,
  offered on the start screen once per finished week (`state.reportSeen`).

## Hardlopen tab (v5.3) — `sport/runplan.js` (rules, see header comment) + `sport/run.js` (screens)
Goal race (5 km–marathon, date, finish or time goal, 3 or 4 runs a week, optionally no weekend runs) → a plan recomputed every week from the runs you logged.
v5.3 follows the average of common plans (Higdon Novice 1/2, FIRST, sub-4:00/4:15 3–4×/week plans): marathon 3× ~25 → ~55 km/week (4×: ~62),
long run to ~30 km, every week a fast run + tempo/race-pace + long run. Fast run = goal setting `quality`: "tempo" (default since 5.5, a second, shorter tempo run; no intervals) or "intervals" (400–1600 m, FIRST rotation). Paces from 10K pace (FIRST offsets).
Long run growth: `runGoal.longRule` 'avg' (+2 km and max +20% over the longest run of the last 30 days, default) or 'strict' (10% rule, BJSM 2025).
Weekly km max +25% (or +6 km) above your best of the last 2 weeks. Paces nudge ±0.5 VDOT after quality runs (faster + felt fine / slower + tough).
Lighter week every 4th, 1–2 week taper. Feel: tough → long run holds; pain → rest of week easy and 20% shorter.
Logged run: `workouts[]` kind `run`, `run: { type, slot, week, km, sec, feel, plannedKm, plannedSec, paceChange }`. Goal: `state.runGoal`.

# +❤️ (workouts + walking; earlier "Stronger") — `strong/`
Separate PWA for Guido's partner, in English: https://jgd-1.github.io/Health-App/strong/ (installs as its own app).
Plain HTML/CSS/JS: `exercises.js` (copy of the Training database plus EX109–EX112, deadlift at 6–8 reps), `anim.js` (copy of the Training figures, female figure + machine
motions), `rules.js` (plan, progression, week stats; no DOM), `app.js` (screens), `styles.css`, `sw.js`. Nothing is shared with Training, so changes in one don't touch the other.
When changing files, bump `CACHE` in `strong/sw.js` and `APP_VERSION` in `strong/app.js`.
Manifest `id`: browsers resolve it against the site's origin, not the folder, so `"./"` gives every app here the same identity and Android then treats them as one app.
Always write the full path (`/Health-App/strong/`). Dagtracker uses `/Health-App/`, the identity it had before December 2026; Training still has the bare origin.

- Standard workout (1.2, from her questionnaire): barbell deadlift, leg press, chest press, seated row, lat pulldown 3 sets, hip thrust machine 2 sets
  (~36 min, max 40). First 14 days and the "Short version": the same exercises, 2 sets each (~27 min). Exercises can be swapped for one day, or changed, added, removed and reordered for good.
- Progression: every set (2+) at the top of the rep range → one step heavier, reps back to the bottom. "Too heavy" or 3+ reps under the range → ~10% lighter.
  14+ days without the exercise → ~10% lighter. First weights are guesses (`START_KG`).
- After each set the app asks for the reps and "How many more could you have done?" (`left`: 0, 2 or 5). 5 or more → about 20% heavier (`jump`), for the sets
  that are left and for next time (why `easy`). Without this the first weights stayed too light for months. Rep goals show as a range, never as one number.
- After 8 weeks and 12 workouts the home screen offers a goblet squat once (`nextStep`). Saving a workout or walk shows a +heart with a chime made in code
  (`heart()`); a sound file picked in Settings stays in that phone's localStorage. Don't put game audio in this public repo. `GUIDE` in rules.js holds the step-by-step set-up texts. `NOT_FOR_HER` exercises only show up when searched for.
- No walking goal by default (`settings.goalWalk` 0).
- Walking: timer (start time is stored, so it survives locking or closing) or manual entry; time required, steps and distance optional. Distance is worked out from steps
  (`settings.stepCm`). No Ultrahuman ring connection yet: steps are typed in.
- Data: localStorage `stronger-app-state` on the phone only; backup and restore in Settings. Marking workout days in Dagtracker is off by default.

## Wishes questionnaire — `wishes/`
One page for the Stronger user: https://jgd-1.github.io/Health-App/wishes/ . Questions are in `FORM` in `wishes/index.html`. Answers stay in that phone's localStorage (`stronger-wishes-draft`) and are copied or shared as text; nothing is sent to a server.
