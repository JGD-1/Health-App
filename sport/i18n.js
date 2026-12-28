/* Translations. English text is the key; Dutch is the default language.
   tr('Hello {name}', { name }) returns the text in the chosen language with {placeholders} filled in. */
'use strict';

const NL = {
  // navigation + general
  'Training': 'Training', 'Log': 'Logboek', 'Skills': 'Skills', 'Settings': 'Instellingen',
  'Level {n}': 'Level {n}', 'Back': 'Terug', 'Cancel': 'Annuleren', 'Close': 'Sluiten', 'Continue': 'Verder', 'Done': 'Klaar',
  'Save': 'Opslaan', 'Saved': 'Opgeslagen', 'Delete': 'Verwijderen', 'Deleted': 'Verwijderd', 'Start': 'Start', 'Stop': 'Stoppen',
  'Skip': 'Overslaan', 'Pause': 'Pauze', 'Resume': 'Verder', 'optional': 'optioneel', 'Date': 'Datum', 'Minutes': 'Minuten',
  'today': 'vandaag', 'yesterday': 'gisteren', '{n} days ago': '{n} dagen geleden',

  // train screen
  'Workout in progress': 'Training bezig', 'New workout': 'Nieuwe training', 'Where are you?': 'Waar ben je?',
  'Gym': 'Gym', 'Home': 'Thuis', 'Home, no equipment': 'Thuis', 'Bodyweight': 'Eigen gewicht', 'Run': 'Hardlopen',
  'What do you want to do?': 'Wat wil je doen?', 'How much time do you have?': 'Hoeveel tijd heb je?', 'Make my workout': 'Maak mijn training',
  'At home without equipment, pulling is done as a row under a sturdy table.': 'Thuis zonder spullen doe je de trekoefening als roeien onder een stevige tafel.',
  'Log another sport': 'Andere sport loggen', 'Last workout: {what}, {when}': 'Laatste training: {what}, {when}',
  'Run-walk': 'Hardlopen-wandelen', 'Easy run': 'Rustige duurloop', 'Intervals': 'Intervallen', 'Long run': 'Lange duurloop',
  'Other sport': 'Andere sport', 'Home workout': 'Thuistraining',
  'Week goal': 'Weekdoel', 'Exercise': 'Oefening', 'of': 'van', 'Set': 'set', 'Watch how': 'Bekijk hoe', 'Short session: 2 sets per exercise. Choose 30 minutes or more for 3 sets.': 'Korte training: 2 sets per oefening. Kies 30 minuten of meer voor 3 sets.', 'Progress': 'Voortgang', 'Today': 'Vandaag', 'Base workout': 'Basisworkout', 'Varied workout': 'Afwisselende workout', 'Start workout': 'Start training',
  'Other time or exercises? Tap here': 'Andere tijd of oefeningen? Tik hier', '{n} min running in total': 'In totaal {n} min hardlopen',
  'Lighter week: fewer sets, no weight jumps.': 'Lichtere week: minder sets, geen zwaardere gewichten.', '{n} of {m} done': '{n} van {m} gedaan', 'Week goal reached': 'Weekdoel gehaald', 'Latest record': 'Laatste record',
  'Workouts': 'Trainingen', 'Records': 'Records', 'Your best sets show up here after your first workout.': 'Je beste sets komen hier na je eerste training.', 'Exercise levels': 'Oefeningniveaus',
  'When you pass a test in a workout, the next workout uses the harder version.': 'Haal je de test in een training, dan krijg je de volgende keer de zwaardere variant.', 'Workout done': 'Training klaar', 'Base': 'Basis', 'Which exercises?': 'Welke oefeningen?', 'My base (6 fixed)': 'Mijn basis (6 vast)', 'Varied': 'Afwisselend',
  'Squat, deadlift, bench press, pull-up, overhead press and kettlebell swing, every time. The weights go up as you get stronger.': 'Elke keer squat, deadlift, bankdrukken, pull-up, overhead press en kettlebell swing. De gewichten gaan omhoog als je sterker wordt.',
  'Different exercises each time, chosen by what you trained least recently.': 'Elke keer andere oefeningen, gekozen op wat je het langst niet hebt getraind.', 'Goal done': 'Doel gehaald', 'On track': 'Op schema', '{n} to go': 'Nog {n} te gaan', 'Volume': 'Volume', 'Streak': 'Streak', 'wk': 'wk',
  'Recovery': 'Herstel', '100 = fully rested': '100 = uitgerust', 'Chest': 'Borst', 'Back muscles': 'Rug', 'Shoulders': 'Schouders', 'Legs': 'Benen',
  'This week': 'Deze week', '{n} wk': '{n} wk', 'Strength': 'Kracht', 'Running': 'Hardlopen', 'guideline 150': 'richtlijn 150',
  'Week goal done. Nice!': 'Weekdoel gehaald. Top!',
  'One session to go. If it doesn’t happen, your rest token saves the streak.': 'Nog één training. Lukt dat niet, dan redt je rusttoken je reeks.',
  '{n} sessions to go, {d} days left.': 'Nog {n} trainingen, nog {d} dagen.',

  // workout
  'About {n} min': 'Ongeveer {n} min', 'started {t}': 'gestart {t}', 'Warm-up': 'Warming-up',
  'Then 1–2 light warm-up sets of your first exercise.': 'Daarna 1–2 lichte opwarmsets van je eerste oefening.',
  'Cardio': 'Cardio', 'Brisk walk or easy jog. You should still be able to talk.': 'Stevig wandelen of rustig joggen. Je kunt nog praten.',
  'Bike, rower or treadmill at an easy, steady pace.': 'Fiets, roeimachine of loopband in een rustig, gelijkmatig tempo.',
  'Finish workout': 'Training afronden', 'Stop without saving': 'Stoppen zonder opslaan', 'Rest': 'Rust',
  'Rest is over. Next set!': 'Rust voorbij. Volgende set!',
  'Main lift': 'Hoofdoefening', 'Superset': 'Superset', 'Extra superset': 'Extra superset', 'Core finisher': 'Romp als afsluiter',
  'Alternate the two, {s} s rest after each round': 'Wissel de twee af, {s} s rust na elke ronde', '{s} s rest between sets': '{s} s rust tussen de sets', '{t} rest between sets': '{t} min rust tussen de sets',
  'Heavier than last time 💪': 'Zwaarder dan vorige keer 💪', 'A bit lighter to reset, then build up again': 'Iets lichter om opnieuw op te bouwen',
  'First time: pick a weight you could lift 2–3 more times': 'Eerste keer: kies een gewicht waarmee je er nog 2–3 meer had gekund',
  'Top of the range: try the level-up test': 'Bovenkant bereikt: probeer de level-up test',
  'reps': 'herh.', 'Set done': 'Set klaar', 'level {n}': 'niveau {n}', 'Now {name}': 'Nu: {name}',
  'How many more could you have done?': 'Hoeveel had je er nog in?', 'Hold': 'Vasthouden',
  '/leg': '/been', '/side': '/kant', '/arm': '/arm', 'each way': 'elke kant op',
  'Sets × reps': 'Sets × herhalingen', 'Equipment': 'Benodigd', 'Ladder': 'Ladder', 'Level-up test': 'Level-up test', 'Swap for': 'Wisselen voor',
  'Move up when it feels easy': 'Ga door als het makkelijk voelt', 'with {kg} kg': 'met {kg} kg', 'with {x}× bodyweight': 'met {x}× je lichaamsgewicht',
  'with +{p}% bodyweight': 'met +{p}% lichaamsgewicht', 'clean reps': 'nette herhalingen',
  'How hard was it?': 'Hoe zwaar was het?', 'Easy': 'Licht', 'Moderate': 'Gemiddeld', 'Hard': 'Zwaar', 'Distance (km)': 'Afstand (km)',
  'You haven’t ticked any sets yet. Tick the sets you did, so the next workout can build on them.': 'Je hebt nog geen sets afgevinkt. Vink aan wat je gedaan hebt, dan bouwt de volgende training erop voort.',
  'Well done!': 'Goed gedaan!', 'Level up! {ladder}: next time {ex}': 'Level omhoog! {ladder}: volgende keer {ex}',
  '{ladder} mastered!': '{ladder} onder de knie!', 'New record: {ex}': 'Nieuw record: {ex}', 'First time: {ex}': 'Eerste keer: {ex}', '{n} new exercises tried': '{n} nieuwe oefeningen geprobeerd',
  'Running level {n} unlocked!': 'Hardloopniveau {n} vrijgespeeld!', 'Week goal reached!': 'Weekdoel gehaald!',
  'This week: {s} of {gs} strength, {r} of {gr} runs.': 'Deze week: {s} van {gs} kracht, {r} van {gr} hardlopen.',
  'Dagtracker will show this day as “sport: yes”.': 'In Dagtracker staat deze dag op “gesport”.',
  'Stop without saving?': 'Stoppen zonder opslaan?', 'This workout will not be logged.': 'Deze training wordt niet bewaard.',

  // run
  'Walk': 'Wandelen', 'Finish run': 'Loopje afronden', 'Plan': 'Schema', 'Done!': 'Klaar!', 'Last part': 'Laatste stuk', 'Then: {what} {t}': 'Daarna: {what} {t}',
  'Shortened to {to} min: never more than 10% longer than your longest run of the last 30 days ({l} min).': 'Ingekort tot {to} min: nooit meer dan 10% langer dan je langste loopje van de laatste 30 dagen ({l} min).',
  'Beginner programme: sessions last about 30 min.': 'Beginnersschema: een training duurt ongeveer 30 min.',
  'You ran yesterday. Beginners do best with a rest day between runs.': 'Je liep gisteren al. Als beginner werkt een rustdag ertussen het best.',
  'Run-walk programme, week {w} of 9.': 'Hardlopen-wandelen, week {w} van 9.',
  'You trained legs today, so this is an easy run instead of intervals.': 'Je hebt vandaag benen getraind, dus dit wordt een rustige loop in plaats van intervallen.',

  // other sport
  'What did you do?': 'Wat heb je gedaan?', 'e.g. football, cycling, swimming': 'bijv. voetbal, fietsen, zwemmen',

  // log
  'No workouts yet. Your first one will show up here.': 'Nog geen trainingen. Je eerste verschijnt hier.',
  'Week of {d}': 'Week van {d}', 'goal': 'doel', 'in progress': 'bezig', 'rest token': 'rusttoken', 'Tap again to delete': 'Tik nog eens om te verwijderen',

  // skills
  'Character level': 'Karakterlevel',
  'The sum of all your skill levels. A level goes up when you pass its test in a workout.': 'De som van al je skill-levels. Een level gaat omhoog als je de test haalt tijdens een training.',
  'level {n} of {m}': 'niveau {n} van {m}', 'Test: {t}': 'Test: {t}', 'Next: {t}': 'Volgende: {t}', 'Top level': 'Hoogste niveau', 'Top level reached': 'Hoogste niveau bereikt', 'Mastered!': 'Onder de knie!',
  'Needs equipment, not in home workouts': 'Heeft spullen nodig, niet in thuistrainingen',
  'Run 30 minutes without walking': '30 minuten hardlopen zonder te wandelen', 'Do 5 runs at an easy pace': '5 loopjes in rustig tempo', 'Do one run of 45 minutes or more': 'Eén loopje van 45 minuten of langer',
  'Weight tiers': 'Gewichtsniveaus', 'Fill in your weight (in Dagtracker or Settings) to see your tiers.': 'Vul je gewicht in (in Dagtracker of bij Instellingen) om je niveaus te zien.',
  'Based on your bodyweight of {kg} kg and your best set of 5+ reps.': 'Op basis van je lichaamsgewicht van {kg} kg en je beste set van 5+ herhalingen.',
  'next: {kg} kg': 'volgende: {kg} kg', 'all tiers!': 'alle niveaus!',
  'Already further? Tap the level you can do now. The app then starts there.': 'Ben je al verder? Tik op het niveau dat je nu kunt. De app begint dan daar.',
  'Squat': 'Squat', 'Deadlift': 'Deadlift', 'Bench press': 'Bankdrukken', 'Overhead press': 'Overhead press', 'Barbell row': 'Roeien met stang',
  // ladders
  'Squat (gym)': 'Squat (gym)', 'Swing (KB)': 'Swing (kettlebell)', 'Lunge (gym)': 'Lunge (gym)', 'Hinge (gym)': 'Heupscharnier (gym)', 'Push (gym)': 'Drukken (gym)',
  'Overhead (gym)': 'Boven je hoofd (gym)', 'Row (gym)': 'Roeien (gym)', 'Vertical pull (gym)': 'Optrekken (gym)',
  'Push-up': 'Push-up', 'Dip': 'Dips', 'Pull-up': 'Optrekken', 'Single-leg squat': 'Eenbenige squat', 'Hinge (bodyweight)': 'Heupscharnier',
  'Core': 'Romp', 'Handstand': 'Handstand',

  // settings
  'Weekly goal': 'Weekdoel', 'Strength workouts': 'Krachttrainingen', 'Runs': 'Hardlooptrainingen',
  'Dutch guideline: at least 150 minutes of moderate exercise a week, with muscle-strengthening at least twice. One rest token per week covers one missed session.':
    'Beweegrichtlijn: minstens 150 minuten matig intensief bewegen per week, en minstens 2 keer spierversterkend. Eén rusttoken per week vangt één gemiste training op.',
  'About you': 'Over jou', 'Bodyweight (kg)': 'Lichaamsgewicht (kg)', 'Empty = your latest weight from Dagtracker ({kg} kg).': 'Leeg = je laatste gewicht uit Dagtracker ({kg} kg).',
  'Used for level-up tests and weight tiers.': 'Nodig voor level-up tests en gewichtsniveaus.',
  'Beginner (run-walk)': 'Beginner (lopen + wandelen)', 'I can run 30 min': 'Ik kan 30 min hardlopen',
  'Turn on “sport” in Dagtracker after a workout': 'Zet “gesport” aan in Dagtracker na een training',
  'Works on this phone, also offline. Dagtracker picks it up the next time you open it.': 'Werkt op deze telefoon, ook offline. Dagtracker neemt het over zodra je hem opent.',
  'Your data': 'Je gegevens', 'Everything is stored on this phone only. {n} workouts logged.': 'Alles staat alleen op deze telefoon. {n} trainingen gelogd.',
  'Download backup (JSON)': 'Back-up downloaden (JSON)', 'Restore from backup': 'Back-up terugzetten', 'Delete all data': 'Alle gegevens wissen',
  'Tap again to delete everything': 'Tik nog eens om alles te wissen', 'All data deleted.': 'Alle gegevens gewist.',
  'Backup restored.': 'Back-up teruggezet.', 'That file is not a Training backup.': 'Dat bestand is geen Training-back-up.',
  'Photos: Free Exercise DB (public domain)': 'Foto’s: Free Exercise DB (publiek domein)', 'Open Dagtracker': 'Dagtracker openen',

  // equipment
  'Barbell + rack': 'Stang + rek', 'Dumbbell or kettlebell': 'Dumbbell of kettlebell', 'Machine': 'Machine', 'Dumbbells': 'Dumbbells',
  'Dumbbells + box': 'Dumbbells + kist', 'Barbell': 'Stang', 'Trap bar': 'Trap bar', 'Barbell + bench': 'Stang + bank', 'Dumbbells + bench': 'Dumbbells + bank',
  'Barbell + incline bench': 'Stang + schuine bank', 'Dip bars': 'Dipstation', 'Dumbbell + bench': 'Dumbbell + bank', 'Cable': 'Kabelstation',
  'Pull-up bar': 'Optrekstang', 'Dumbbells or kettlebells': 'Dumbbells of kettlebells', 'Ab wheel': 'Ab wheel', '1 kettlebell': '1 kettlebell',
  '2 kettlebells': '2 kettlebells', '1-2 kettlebells': '1–2 kettlebells', '1 light kettlebell': '1 lichte kettlebell', 'Bench or table': 'Bank of tafel',
  'None': 'Niets', 'Bench': 'Bank (thuis: bank of stoel)', 'Low bar or table': 'Lage stang of stevige tafel', 'Pull-up bar + band': 'Optrekstang + elastiek',
  'Pull-up bar + kettlebell/belt': 'Optrekstang + kettlebell/riem', 'Parallel bars or 2 chairs': 'Brugleggers of 2 stoelen', 'Parallel bars': 'Brugleggers',
  'Gymnastic rings': 'Turnringen', 'Bench or box': 'Bank of kist', 'Door frame or pole': 'Deurpost of paal', 'Anchor for feet': 'Iets om je voeten onder te haken',
  'Bar or parallel bars': 'Stang of brugleggers', 'Parallel bars or floor': 'Brugleggers of vloer', 'Wall': 'Muur', 'Open floor / soft surface': 'Vrije ruimte, zachte ondergrond',
  'Jump rope': 'Springtouw', 'Band': 'Elastiek',
  // v2: ranks, badges, weights
  'Rank': 'Rang', 'Rookie': 'Rookie', 'Athlete': 'Sporter', 'Strong': 'Atleet', 'Powerhouse': 'Krachtpatser', 'Beast': 'Beest', 'Legend': 'Legende',
  '{n} levels to {rank}': 'Nog {n} levels tot {rank}', 'Highest rank!': 'Hoogste rang!', '{n} weeks in a row': '{n} weken op rij',
  'Your weights, roughly': 'Je gewichten, ongeveer', 'Just guess': 'Schat maar', 'Your weights': 'Je gewichten', 'Change': 'Aanpassen',
  'What could you lift about 8 times? Fill in what you know; the grey numbers are a guess for a regular gym-goer of {kg} kg. The app suggests all other weights from these and adjusts after every workout.':
    'Wat kun je ongeveer 8 keer tillen? Vul in wat je weet; de grijze getallen zijn een schatting voor een vaste sportschoolganger van {kg} kg. De app rekent hiermee alle andere gewichten uit en past ze na elke training aan.',
  '* = estimate. Used only for exercises you haven’t logged yet; after that, your own sets count.': '* = schatting. Alleen gebruikt voor oefeningen die je nog niet gelogd hebt; daarna tellen je eigen sets.',
  'Lowered. Next time you start at this weight.': 'Verlaagd. Volgende keer begin je op dit gewicht.',
  'Suggested weight. Too heavy? Tap “Too heavy”.': 'Voorgesteld gewicht. Te zwaar? Tik op “Te zwaar”.',
  'Lighter after last time, build up from here': 'Lichter na vorige keer, vanaf hier weer opbouwen',
  'Too heavy': 'Te zwaar', 'Lowered to {kg} kg': 'Verlaagd naar {kg} kg',
  'New rank: {rank}!': 'Nieuwe rang: {rank}!', '{ex}: next time {kg} kg': '{ex}: volgende keer {kg} kg',
  'Huge!': 'Knap gedaan!', 'minutes': 'minuten', 'kg lifted': 'kg getild', 'sets': 'sets', 'Badge unlocked': 'Badge verdiend', 'Badges': 'Badges',
  'Character level: the sum of all your skill levels. A level goes up when you pass its test in a workout.': 'Karakterlevel: de som van al je skill-levels. Een level gaat omhoog als je de test haalt tijdens een training.',
  'First workout': 'Eerste training', 'Finish 1 workout': 'Rond 1 training af', 'Ten down': 'Tien gedaan', 'Finish 10 workouts': 'Rond 10 trainingen af',
  'Regular': 'Vaste klant', 'Finish 50 workouts': 'Rond 50 trainingen af', 'Centurion': 'Honderdklapper', 'Finish 100 workouts': 'Rond 100 trainingen af',
  'On fire': 'On fire', 'Reach your week goal 4 weeks in a row': 'Haal je weekdoel 4 weken op rij', 'Unstoppable': 'Niet te stoppen', 'Reach your week goal 12 weeks in a row': 'Haal je weekdoel 12 weken op rij',
  'Level up': 'Level up', 'Pass your first level-up test': 'Haal je eerste level-up test', 'Climber': 'Klimmer', 'Pass 10 level-up tests': 'Haal 10 level-up tests',
  'Record breaker': 'Recordbreker', 'Set 10 personal records': 'Zet 10 persoonlijke records', 'One tonne': 'Eén ton', 'Lift 1,000 kg in one workout': 'Til 1.000 kg in één training',
  'Five tonnes': 'Vijf ton', 'Lift 5,000 kg in one workout': 'Til 5.000 kg in één training', 'Brick by brick': 'Steen voor steen', 'Tick off 500 sets': 'Vink 500 sets af',
  '30 minutes non-stop': '30 minuten non-stop', 'All-rounder': 'Allrounder', 'Strength and a run in the same week': 'Kracht en hardlopen in dezelfde week',
  'Home gym': 'Thuisgym', 'Finish a home workout': 'Rond een thuistraining af', 'Early bird': 'Vroege vogel', 'Start a workout before 8:00': 'Start een training voor 8:00',
  'Night owl': 'Nachtuil', 'Start a workout after 21:00': 'Start een training na 21:00',
  // trainer checks (v3.1)
  'Stuck for 3 sessions: 10% lighter with more reps, then build back up': '3 keer niet vooruit: 10% lichter met meer herhalingen, daarna weer opbouwen',
  'Lighter week: same weight, fewer sets, stop well before failure': 'Lichtere week: zelfde gewicht, minder sets, stop ruim voor je grens',
  'Your trainer report is ready': 'Je trainersrapport staat klaar',
  'How last week went and what to focus on': 'Hoe vorige week ging en waar je nu op let',
  'Open': 'Openen',
  'Sets per muscle': 'Sets per spier',
  'last 7 days · goal 10': 'laatste 7 dagen · doel 10',
  'Trainer report': 'Trainersrapport',
  'Lighter week: your last sessions were very heavy (0 reps left, “too heavy”, or lifts stuck). Fewer sets and no weight jumps this week, then you build up again.': 'Lichtere week: je laatste trainingen waren erg zwaar (0 herhalingen over, “te zwaar” of oefeningen die vastzitten). Deze week minder sets en geen zwaarder gewicht, daarna bouw je weer op.',
  'Lighter week, as you chose. Fewer sets and no weight jumps.': 'Lichtere week, zoals je koos. Minder sets en geen zwaarder gewicht.',
  'Lighter week: you trained 6 weeks in a row. Fewer sets and no weight jumps this week, so your body can catch up. You come back stronger.': 'Lichtere week: je hebt 6 weken op rij getraind. Deze week minder sets en geen zwaarder gewicht, zodat je lichaam kan bijkomen. Daarna kom je sterker terug.',
  'Lunge': 'Lunge',
  'Hip hinge (deadlift)': 'Heupscharnier (deadlift)',
  'Pushing (bench / push-up)': 'Duwen (bankdrukken / push-up)',
  'Overhead pressing': 'Boven je hoofd drukken',
  'Rows': 'Roeien',
  'Pull-ups / pulldowns': 'Optrekken / pulldown',
  'Low this week: {list}. Your next workout puts these first.': 'Weinig deze week: {list}. Je volgende training zet deze voorop.',
  'With sessions under 45 min, 10 sets per muscle is hard to reach: pick 45 min now and then, or add a session.': 'Met trainingen korter dan 45 min haal je moeilijk 10 sets per spier: kies af en toe 45 min, of train een keer extra.',
  'Last 2 weeks you pushed more than you pulled ({push} vs {pull} sets). Pulling goes first next time.': 'De laatste 2 weken duwde je meer dan je trok ({push} tegen {pull} sets). Volgende keer gaat trekken voor.',
  'Last 2 weeks you pulled more than you pushed ({pull} vs {push} sets). Pushing goes first next time.': 'De laatste 2 weken trok je meer dan je duwde ({pull} tegen {push} sets). Volgende keer gaat duwen voor.',
  'Last 2 weeks your legs got less work than your upper body. Legs go first next time.': 'De laatste 2 weken kregen je benen minder werk dan je bovenlichaam. Volgende keer gaan benen voor.',
  '{what}: not trained for {n} days.': '{what}: {n} dagen niet getraind.',
  'No pull-ups or pulldowns for {n} days (not possible at home). Do a gym session when you can.': '{n} dagen geen optrekken of pulldown (kan thuis niet). Ga naar de gym als het kan.',
  '{ex} has not gone up in 3 sessions. Next time it starts 10% lighter with more reps, then builds back up.': '{ex} ging 3 trainingen niet vooruit. Volgende keer begin je 10% lichter met meer herhalingen en bouw je weer op.',
  'Week goal reached': 'Weekdoel gehaald',
  'One session short, saved by your rest token': 'Eén training te weinig, gered door je rusttoken',
  '{n} sessions short of your goal': '{n} trainingen te weinig voor je doel',
  'so far': 'tot nu toe',
  'the Dutch guideline is 150 min a week': 'de Nederlandse richtlijn is 150 min per week',
  'Hard sets per muscle': 'Zware sets per spier',
  'Aim for about 10 hard sets per muscle per week (6 for arms, calves and core). When a muscle only helps, the set counts as half.': 'Mik op ongeveer 10 zware sets per spier per week (6 voor armen, kuiten en romp). Helpt een spier alleen mee, dan telt de set half.',
  'Your lifts': 'Je oefeningen',
  'Stronger: {list}': 'Sterker: {list}',
  'Same as before: {list}': 'Gelijk gebleven: {list}',
  'New: {list}': 'Nieuw: {list}',
  'Records: {prs} · Level-ups: {n}': 'Records: {prs} · Level-ups: {n}',
  'No strength workouts this week.': 'Geen krachttraining deze week.',
  'Focus': 'Focus',
  'Focus this week': 'Focus deze week',
  'More sets for: {list}. The generator puts these first.': 'Meer sets voor: {list}. De generator zet deze voorop.',
  'Every big muscle group reached its goal.': 'Elke grote spiergroep haalde zijn doel.',
  'You skipped the lighter week.': 'Je hebt de lichtere week overgeslagen.',
  'Next lighter week in about {n} training weeks.': 'Volgende lichtere week over ongeveer {n} trainingsweken.',
  'Normal week then. Listen to your body.': 'Dan een gewone week. Luister naar je lichaam.',
  'Skip the lighter week': 'Lichtere week overslaan',
  'Quads': 'Quadriceps',
  'Hamstrings': 'Hamstrings',
  'Glutes': 'Billen',
  'Biceps': 'Biceps',
  'Triceps': 'Triceps',
  'Calves': 'Kuiten',
  // v5 (Hevy-style logging, scoreboard look)
  'Time': 'Tijd', 'Sets': 'Sets', 'Kilo': 'Kilo', 'sets': 'sets', 'reps': 'herh.', 'How to': 'Uitleg', '{t} rest': '{t} rust',
  'Heavier: {kg} kg': 'Zwaarder: {kg} kg', 'Last time {sets} at {kg} kg. All reps done, so the weight goes up.': 'Vorige keer {sets} bij {kg} kg. Alles gehaald, dus het gewicht gaat omhoog.',
  'Same weight, aim for {n} reps. Reach {hi} on every set and the weight goes up.': 'Zelfde gewicht, probeer {n} herhalingen. Haal je {hi} bij elke set, dan gaat het gewicht omhoog.',
  'Aim for {n} reps today.': 'Probeer vandaag {n} herhalingen.',
  'SET': 'SET', 'PREVIOUS': 'VORIGE', 'REPS': 'HERH', 'SEC': 'SEC', 'Set deleted': 'Set verwijderd',
  'Tap “previous” to copy it · swipe a set to the left to delete it': 'Tik op "vorige" om over te nemen · veeg een set naar links om te wissen',
  'Next exercise': 'Volgende oefening', 'weight': 'gewicht', 'seconds': 'seconden',
  'Lighter than the empty bar (20 kg)': 'Lichter dan de lege stang (20 kg)', 'Not possible with standard plates': 'Niet te maken met gewone schijven',
  'Per side: {list} · bar 20 kg': 'Per kant: {list} · stang 20 kg', 'Just the empty bar (20 kg)': 'Alleen de lege stang (20 kg)',
  'Rest between sets': 'Rust tussen de sets', '{ex}. The app remembers this for next time.': '{ex}. De app onthoudt dit voor de volgende keer.',
  'The chart appears after your second session.': 'De grafiek verschijnt na je tweede keer.', 'Heaviest weight': 'Zwaarste gewicht', 'Most reps': 'Meeste herhalingen',
  'Heaviest': 'Zwaarste', 'Best set': 'Beste set', 'Estimated max': 'Geschat max', 'Sessions': 'Keren', 'Earlier sessions': 'Eerdere keren',
  'Your history for this exercise shows up here after your first session.': 'Je geschiedenis van deze oefening verschijnt hier na de eerste keer.',
  'Swap for (today only)': 'Vervangen door (alleen vandaag)', 'Next time': 'Volgende keer', '{d} kg compared with last time': '{d} kg ten opzichte van vorige keer',
  '↑ all reps done, so heavier · ↓ “too heavy” or stuck, so lighter': '↑ alles gehaald, dus zwaarder · ↓ "te zwaar" of vastgelopen, dus lichter', 'new': 'nieuw',
  'Edit': 'Aanpassen', 'Your history': 'Jouw geschiedenis', 'these muscles work': 'deze spieren werken', 'the movement': 'de beweging', 'Add exercise': 'Oefening toevoegen', 'Search, e.g. curl or row': 'Zoek, bijv. curl of roeien', '{ex} added': '{ex} toegevoegd', 'Nothing found.': 'Niets gevonden.', 'Edit workout': 'Training aanpassen',
};

function lang() {
  try { return (state && state.settings && state.settings.lang) || 'nl'; } catch (e) { return 'nl'; }
}
const LOC = () => (lang() === 'nl' ? 'nl-NL' : 'en-GB');
function tr(text, vars) {
  let out = lang() === 'nl' && Object.prototype.hasOwnProperty.call(NL, text) ? NL[text] : text;
  if (lang() === 'nl' && !Object.prototype.hasOwnProperty.call(NL, text) && window.__i18nMissing) window.__i18nMissing.add(text);
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}
// Static texts in index.html carry data-t; their English original is kept in data-en.
function applyStatic() {
  document.documentElement.lang = lang();
  document.querySelectorAll('[data-t]').forEach((node) => {
    if (!node.dataset.en) node.dataset.en = node.textContent.trim();
    node.textContent = tr(node.dataset.en);
  });
  document.title = tr('Training');
}

// v5.2 Hardlopen tab
Object.assign(NL, {
  'Running': 'Hardlopen', 'Easy running': 'Rustig', 'Fast': 'Snel', 'Warm up': 'Inlopen', 'Cool down': 'Uitlopen', 'Tempo': 'Tempo', 'Race pace': 'Racetempo', 'Jog': 'Dribbelen',
  '{n} × {m} min at {p} /km · 2 min jog between': '{n} × {m} min op {p} /km · 2 min dribbelen ertussen',
  '8 × 1 min fast, 1 min easy': '8 × 1 min vlot, 1 min rustig', '7 × 60 s uphill (bridge or slope), jog down': '7 × 60 s bergop (brug of helling), rustig terug',
  '{p} /km, then 6 × 20 s fast': '{p} /km, daarna 6 × 20 s versnellen', '{k} km at race pace {p} /km': '{k} km op racetempo {p} /km',
  'easy, last {k} km at race pace {p} /km': 'rustig, laatste {k} km op racetempo {p} /km', 'Race day! Start at {p} /km': 'Wedstrijd! Start op {p} /km',
  'easy · {p} /km': 'rustig · {p} /km', 'hard, uphill': 'stevig, bergop', 'fast, not a sprint': 'vlot, geen sprint',
  'No runs in the last 30 days, so the plan starts carefully again.': 'Geen lopen in de afgelopen 30 dagen, dus het schema begint weer voorzichtig.',
  'Your last run felt hard, so the long run stays the same length this week.': 'Je laatste loop voelde zwaar, dus de lange duurloop blijft deze week even lang.',
  'You marked pain. The rest of this week is easy and 20% shorter. Pain that gets worse while running: stop and rest.': 'Je gaf een pijntje aan. De rest van deze week is rustig en 20% korter. Wordt de pijn erger tijdens het lopen: stop en rust.',
  'Not enough days left for every run. Skip the grey one(s); don’t cram them in.': 'Te weinig dagen over voor alle lopen. Sla de grijze over; niet alles inhalen.',
  'You ran yesterday, so an easy run is best today.': 'Je liep gisteren, dus vandaag is een rustige loop het beste.',
  'Run in progress': 'Loop bezig', 'Running goal': 'Hardloopdoel',
  'Pick a race and a date. You get a plan with 3 or 4 runs a week that adjusts itself to what you actually run.': 'Kies een wedstrijd en een datum. Je krijgt een schema met 3 of 4 lopen per week dat zich aanpast aan wat je echt loopt.',
  'Set a goal': 'Doel instellen', 'Log a run without a plan': 'Loop invullen zonder schema',
  'Your race day has passed. How did it go? Set your next goal when you are ready.': 'Je wedstrijd is voorbij. Hoe ging het? Stel je volgende doel in wanneer je er klaar voor bent.',
  'New goal': 'Nieuw doel', 'See the whole plan': 'Bekijk het hele schema', 'Ran something else? Log a run': 'Iets anders gelopen? Vul het in',
  'Goal': 'Doel', 'Finish': 'Uitlopen', 'To go': 'Nog', 'Peak': 'Piek', 'Build': 'Opbouw', 'Taper': 'Afbouw',
  'Your race times now predict about {t}. The plan works on closing that gap.': 'Je huidige tijden voorspellen ongeveer {t}. Het schema werkt aan dat verschil.',
  'Race week': 'Wedstrijdweek', 'Lighter week': 'Lichtere week', 'Lighter': 'Lichter', 'skip this week': 'sla deze week over', 'eased': 'lichter gemaakt', 'Extra run': 'Extra loop',
  'About {t} in total': 'Ongeveer {t} in totaal', 'Week {i} of {n}': 'Week {i} van {n}', 'Pick the run you do today': 'Kies de loop van vandaag', 'All runs of this week done': 'Alle lopen van deze week gedaan',
  'Start {what}': 'Start {what}', 'Already ran? Fill it in': 'Al gelopen? Invullen', 'Other workout': 'Andere training',
  'For this week only. Next week the plan picks again.': 'Alleen voor deze week. Volgende week kiest het schema weer.', 'on feel': 'op gevoel', 'strength for your legs': 'kracht voor je benen',
  'Finish or stop the workout in progress first.': 'Rond eerst de training die bezig is af, of stop hem.',
  'Edit run': 'Loop aanpassen', 'Run done': 'Loop klaar', 'planned {k} km': 'gepland {k} km', 'From your watch': 'Overnemen van je horloge', 'time': 'tijd',
  'Pace': 'Tempo', 'Planned': 'Gepland', 'How did it feel?': 'Hoe voelde het?', 'Fill in km and time.': 'Vul km en tijd in.',
  'Easy going': 'Makkelijk', 'Good': 'Goed', 'Tough': 'Zwaar', 'Pain': 'Pijntje', 'Felt: {f}': 'Voelde: {f}',
  'Next long run': 'Volgende lange duurloop', 'Your longest run so far.': 'Je langste loop tot nu toe.',
  'Pain marked: the rest of this week is easy and shorter. If it still hurts after a few days, see a physio.': 'Pijntje aangegeven: de rest van deze week is rustig en korter. Doet het na een paar dagen nog pijn, ga dan naar een fysio.',
  'Felt hard: the long run does not grow next week.': 'Voelde zwaar: de lange duurloop wordt volgende week niet langer.', 'Next week': 'Volgende week',
  'Your last two hard runs felt easy. Faster? Set a sharper goal time or enter a new race time.': 'Je laatste twee snelle trainingen voelden makkelijk. Sneller? Stel een scherpere doeltijd in of vul een nieuwe tijd in.',
  'Change goal': 'Doel aanpassen', 'e.g. Rotterdam': 'bijv. Rotterdam', 'Distance': 'Afstand', 'Name (optional)': 'Naam (mag leeg)', 'Race date': 'Datum wedstrijd',
  'Goal time ({f})': 'Doeltijd ({f})', 'Runs per week': 'Hoe vaak per week', '{n}× a week': '{n}× per week', 'Rather not on the weekend': 'Liefst niet in het weekend',
  'Where are you now?': 'Waar sta je nu?', 'Recent race or test times, as far as you know them. They set your paces.': 'Recente tijden, voor zover je ze weet. Hiermee bepaalt de app je tempo’s.',
  'half': 'halve', 'marathon': 'marathon', 'km/week now': 'km/week nu', 'longest km, last month': 'langste km, laatste maand',
  'Make my plan': 'Maak schema', 'Goal removed': 'Doel verwijderd', 'Remove goal': 'Doel verwijderen', 'Pick a race date at least a week away.': 'Kies een wedstrijddatum minstens een week vooruit.',
  'Fill in a goal time, or pick “Finish”.': 'Vul een doeltijd in, of kies “Uitlopen”.', 'Plan updated': 'Schema bijgewerkt', 'Your plan is ready': 'Je schema staat klaar',
  'Km per week': 'Km per week', 'now': 'nu', 'lighter week': 'lichtere week', 'taper + race': 'afbouw + wedstrijd', 'Longest': 'Langste', 'Easy share': 'Rustig',
  'The plan adjusts every week to what you actually ran. Weeks ahead assume you do the long runs as planned.': 'Het schema past zich elke week aan op wat je echt liep. De weken vooruit gaan ervan uit dat je de lange duurlopen doet zoals gepland.',
  'Wk {i}': 'Wk {i}', 'run': 'gelopen', 'Long run + race pace': 'Lange duurloop + racetempo', 'Tempo run': 'Tempoloop', 'Easy + strides': 'Rustig + versnellingen',
  'Fartlek': 'Fartlek', 'Hill repeats': 'Heuveltraining', 'Race': 'Wedstrijd', 'Half marathon': 'Halve marathon', 'Marathon': 'Marathon', 'Time goal': 'Tijd',
});
Object.assign(NL, { 'Still this week': 'Nog deze week' });
Object.assign(NL, { 'about {n} min': 'ca. {n} min', 'easy jog': 'rustig dribbelen' });
Object.assign(NL, {
  '{n} × {m} m at {p} /km · {j} m jog between': '{n} × {m} m op {p} /km · {j} m dribbelen ertussen', '{k} km tempo at {p} /km': '{k} km tempo op {p} /km',
  '10 × 1 min fast, 1 min easy': '10 × 1 min vlot, 1 min rustig', '8 × 75 s uphill (bridge or slope), jog down': '8 × 75 s bergop (brug of helling), rustig terug',
  'steady · {p} /km': 'rustig doorlopen · {p} /km', '{p} /km, last {k} km at race pace {m} /km': '{p} /km, laatste {k} km op racetempo {m} /km',
  'Faster than planned and it felt fine: all your paces are now a little faster.': 'Sneller dan gepland en het voelde goed: al je tempo’s zijn nu iets sneller.',
  'Slower than planned and it felt tough: your paces are a little easier for now.': 'Langzamer dan gepland en het voelde zwaar: je tempo’s zijn voorlopig iets rustiger.',
  'Long run build-up': 'Opbouw lange duurloop', 'Like most plans': 'Zoals de meeste schema’s', 'Careful': 'Voorzichtig', 'Fast run': 'Snelle training', 'Extra tempo run': 'Extra tempoloop', 'Intervals': 'Intervallen', 'Two tempo runs a week, no intervals. For a marathon almost as effective.': 'Twee tempolopen per week, geen intervallen. Voor een marathon bijna net zo effectief.', 'One interval session and one tempo run a week. Best for speed on 5 and 10 km.': 'Eén intervaltraining en één tempoloop per week. Het beste voor snelheid op 5 en 10 km.',
  'Up to 2 km longer each week, to about 30 km for a marathon.': 'Elke week tot 2 km langer, naar ongeveer 30 km voor een marathon.',
  'Never more than 10% longer than your longest run of the last 30 days. Lower injury risk, shorter long runs.': 'Nooit meer dan 10% langer dan je langste loop van de afgelopen 30 dagen. Minder blessurerisico, kortere lange duurlopen.',
  'Long run': 'Lange duurloop',
});
Object.assign(NL, {
  'Week': 'Week', 'Month': 'Maand', 'Rest': 'Rust', 'missed': 'gemist', 'No plan for this week.': 'Geen schema voor deze week.',
  'Other day': 'Andere dag', 'Rest day. Want to run today anyway? Tap a run and move it to today.': 'Rustdag. Toch vandaag lopen? Tik op een loop en verplaats hem naar vandaag.',
  'Weeks ahead are an estimate: the plan adjusts to what you run.': 'Weken vooruit zijn een schatting: het schema past zich aan op wat je loopt.',
  'Move to': 'Verplaats naar', 'Move': 'Verplaatsen', 'Moved': 'Verplaatst',
  '{what} is on that day; they swap days.': 'Op die dag staat {what}; ze ruilen van dag.',
  'Right next to your long run. Possible, but keep one of them relaxed.': 'Vlak naast je lange duurloop. Kan, maar doe er dan één rustig.',
  'Interval': 'Interval', 'Long': 'Lang', 'Long + RP': 'Lang + RT', 'Easy run (short)': 'Rustig', 'Strides': 'Versn.', 'Hills': 'Heuvels',
  'done': 'gedaan', 'fast': 'snel', 'long run': 'lange duurloop', 'easy / race pace': 'rustig / racetempo',
  'Tap a day for the details. Weeks ahead are an estimate: the plan adjusts to what you run.': 'Tik een dag voor de details. Weken vooruit zijn een schatting: het schema past zich aan op wat je loopt.',
});
Object.assign(NL, { 'Race pace (short)': 'Race\u00adtempo' });
