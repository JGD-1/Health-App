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
- Base workout (v4.1): gym default is a fixed session of 6 exercises (`BASE` / `generateFixed()` in engine.js), straight sets, 3 each (2 at 15–20 min): squat, deadlift, bench press, pull-up, overhead press, kettlebell swing. The chosen time sets the rest between sets. Sets can be added or removed per exercise during the workout. Swaps only change that day. "Afwisselend" keeps the old generator.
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

## Hardlopen tab (v5.2) — `sport/runplan.js` (rules) + `sport/run.js` (screens)
Goal race (5 km / 10 km / half / marathon, date, finish or time goal, 3 or 4 runs a week, optionally no weekend runs) → a plan that is
recomputed every week from what was actually run, so missed days, a new goal time or a new race time change it automatically.
- Paces from recent race times (Daniels VDOT, mean of races ≤ half marathon); race pace = goal time / distance.
- Week = long run + one quality run (strides in base, then intervals/tempo alternating) + medium run (race pace for a time goal, else easy) [+ easy run if 4×].
- No run more than 10% longer than the longest run of the last 30 days (Frandsen et al., BJSM 2025). The long run grows by at most that much every week, peak 28 km marathon / 18 half / 14 10K / 11 5K.
- Every 4th week lighter (other runs −30%). Taper 2 weeks (marathon) or 1 week: −30% then −50% distance, same paces (Bosquet 2007). Race week: 2 short runs + race.
- You pick which run you do today. Ran yesterday → easy run suggested. Fewer days left than runs → least important ones greyed out (not crammed in).
- Feel after a run: hard → long run doesn't grow next week; pain → rest of the week easy and 20% shorter. Two quality runs "easy" in a row → suggests a faster goal.
- No runs for 30 days → restart at half the longest run of the 60 days before (min 5 km).
- Logged run: `workouts[]` item kind `run`, `run: { type, slot (l|q|m|e|race|null), week, km, sec, feel, segments }`. Goal: `state.runGoal`.
