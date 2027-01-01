/* Exercise animations: a small neon figure that moves between the start and end position.
   Side view, facing right. Each motion = two poses (A, B); the figure eases A → B → A.
   A pose: hip [x,y], t = torso angle, hand/hand2 + foot/foot2 targets (solved with 2-bone IK),
   eb/kb = elbow/knee bend side (+1 / -1). Angles: 0 = down, 90 = right, 180 = up, -90 = left.
   viewBox 120 × 80, floor at y = 74. */
'use strict';

const ANIM = (() => {
  const ANIM_STYLE = { v: 'neon' }; // 'neon' (stick figure), 'solid' (body shapes) or 'detail' (clothes, working muscles, movement path)
  const L = { torso: 24, neck: 8, ua: 13, fa: 12, th: 17, sh: 16, head: 5 };
  const FLOOR = 74;
  const dir = (a) => [Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)];
  const add = (p, a, len) => { const d = dir(a); return [p[0] + d[0] * len, p[1] + d[1] * len]; };
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

  // 2-bone IK: joint between root and target, bent to one side
  function ik(root, target, l1, l2, bend) {
    const dx = target[0] - root[0], dy = target[1] - root[1];
    const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
    const base = Math.atan2(dy, dx);
    const off = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
    const a = base + bend * off;
    const j = [root[0] + Math.cos(a) * l1, root[1] + Math.sin(a) * l1];
    const b = Math.atan2(target[1] - j[1], target[0] - j[0]);
    return [j, [j[0] + Math.cos(b) * l2, j[1] + Math.sin(b) * l2]];
  }

  // Standard poses to keep motion definitions short
  const STAND = (x, extra) => Object.assign({ hip: [x, FLOOR - 3 - L.th - L.sh], t: 180, foot: [x, FLOOR - 3], hang: true }, extra || {});

  /* ---------- motions ---------- */
  const M = {};
  // Squat: hips back and down, chest forward, feet planted
  const squatA = STAND(58), squatB = { hip: [46, 52], t: 145, foot: [59, FLOOR - 3] };
  M.squat = { A: Object.assign({}, squatA, { hand: [74, 40], hang: false, eb: 1 }), B: Object.assign({}, squatB, { hand: [76, 42], eb: 1 }) };
  M.backsquat = { load: 'back', A: Object.assign({}, squatA, { hand: [55, 19], eb: -1, hang: false }), B: Object.assign({}, squatB, { handRel: [-3, 1], eb: -1 }) };
  M.backsquat.A.handRel = [-3, 1];
  M.frontsquat = { load: 'chest', A: Object.assign({}, squatA, { handRel: [5, 3], eb: 1, hang: false }), B: Object.assign({}, squatB, { t: 158, handRel: [5, 3], eb: 1 }) };
  M.goblet = Object.assign({}, M.frontsquat, { load: 'kbchest' });
  // Deadlift: hinge with bar from floor to hips
  M.deadlift = { load: 'bar', A: { hip: [46, 46], t: 122, foot: [59, FLOOR - 3], kb: 1, hang: true }, B: Object.assign(STAND(55), { foot: [59, FLOOR - 3] }) };
  M.rdl = { load: 'bar', A: { hip: [44, 44], t: 105, foot: [56, FLOOR - 3], hang: true }, B: Object.assign(STAND(55), { foot: [56, FLOOR - 3] }) };
  M.kbswing = { load: 'kb', A: { hip: [44, 44], t: 120, foot: [56, FLOOR - 3], handRel: [-2, 26], eb: 1 }, B: Object.assign(STAND(55), { foot: [56, FLOOR - 3], hang: false, handRel: [24, 0], eb: 1 }) };
  // Lying press on a bench
  M.bench = { load: 'bar', prop: 'bench', A: { hip: [72, 50], t: -90, foot: [86, FLOOR - 3], kb: 1, handRel: [8, -22], eb: 1 }, B: { hip: [72, 50], t: -90, foot: [86, FLOOR - 3], kb: 1, handRel: [9, -7], eb: 1 } };
  M.dbbench = Object.assign({}, M.bench, { load: 'db' });
  M.floorpress = { load: 'kb', prop: 'floor', A: { hip: [66, 66], t: -90, foot: [84, FLOOR - 2], kb: -1, handRel: [4, -22], eb: 1 }, B: { hip: [66, 66], t: -90, foot: [84, FLOOR - 2], kb: -1, handRel: [6, -6], eb: 1 } };
  // Push-ups: rigid plank pivoting on the toes, hands planted
  const pu = (top, hands, footX) => {
    const ang = (rise) => 90 + Math.asin(rise / (L.th + L.sh + L.torso)) * 180 / Math.PI;
    const mk = (rise) => { const a = ang(rise); const foot = [footX, FLOOR - 2]; const hip = add(foot, a, L.th + L.sh); return { hip, t: a, foot, hand: hands, eb: 1, kb: 1 }; };
    return { A: mk(top), B: mk(top - 14) };
  };
  M.pushup = pu(24, [80, FLOOR - 1], 26);
  M.inclinepush = Object.assign(pu(34, [84, 50], 24), { prop: 'box' });
  M.pikepush = { A: { hip: [56, 30], t: 25, foot: [40, FLOOR - 2], hand: [76, FLOOR - 1], eb: -1, kb: 1 }, B: { hip: [54, 36], t: 52, foot: [40, FLOOR - 2], hand: [76, FLOOR - 1], eb: -1, kb: 1 } };
  // Dips
  M.dip = { prop: 'dipbars', A: { hip: [58, 26], t: 178, foot: [54, 58], kb: 1, hand: [62, 26], eb: -1 }, B: { hip: [57, 38], t: 168, foot: [52, 70], kb: 1, hand: [62, 26], eb: -1 } };
  // Overhead press
  M.ohp = { load: 'bar', A: Object.assign(STAND(58), { hang: false, handRel: [4, -1], eb: 1 }), B: Object.assign(STAND(58), { hang: false, handRel: [1, -24], eb: 1 }) };
  M.dbpress = Object.assign({}, M.ohp, { load: 'db' });
  M.kbpress = Object.assign({}, M.ohp, { load: 'kb' });
  M.thruster = { load: 'kb', A: Object.assign({}, squatB, { handRel: [5, 2], eb: 1, t: 155 }), B: Object.assign(STAND(58), { foot: [59, FLOOR - 3], hang: false, handRel: [1, -24], eb: 1 }) };
  M.lateral = { load: 'db', A: Object.assign(STAND(58), { hang: false, handRel: [2, 24], eb: 1 }), B: Object.assign(STAND(58), { hang: false, handRel: [23, 2], eb: 1 }) };
  // Rows
  M.row = { load: 'bar', A: { hip: [46, 44], t: 118, foot: [58, FLOOR - 3], handRel: [2, 24], eb: -1 }, B: { hip: [46, 44], t: 118, foot: [58, FLOOR - 3], handRel: [-6, 12], eb: -1 } };
  M.dbrow = Object.assign({}, M.row, { load: 'db' });
  M.invrow = { prop: 'lowbar', A: { hip: [58.4, 65.6], t: 101, foot: [26, 72], kb: 1, hand: [82, 36], eb: 1 }, B: { hip: [55.1, 56.5], t: 118, foot: [26, 72], kb: 1, hand: [82, 36], eb: 1 } };
  M.cablerow = { prop: 'seat', load: 'cablelow', A: { hip: [48, 58], t: 160, foot: [82, 62], kb: -1, handRel: [24, 6], eb: -1 }, B: { hip: [48, 58], t: 175, foot: [82, 62], kb: -1, handRel: [4, 10], eb: -1 } };
  M.facepull = { prop: 'cable', A: Object.assign(STAND(52), { hang: false, handRel: [24, 0], eb: 1 }), B: Object.assign(STAND(52), { hang: false, handRel: [9, -6], eb: -1 }) };
  // Vertical pulls
  M.pullup = { prop: 'bar', A: { hip: [60, 42.5], t: 180, foot: [55, 72], kb: -1, hand: [62, -6], eb: -1 }, B: { hip: [60, 27], t: 176, foot: [55, 56], kb: -1, hand: [62, -6], eb: -1 } };
  M.hang = { prop: 'bar', A: M.pullup.A, B: Object.assign({}, M.pullup.A, { hip: [60, 39.5], foot: [55, 69] }) };
  M.pulldown = { prop: 'seatonly', load: 'cabletop', A: { hip: [52, 58], t: 180, foot: [74, FLOOR - 2], kb: 1, handRel: [6, -24], eb: -1 }, B: { hip: [52, 58], t: 172, foot: [74, FLOOR - 2], kb: 1, handRel: [6, -2], eb: -1 } };
  M.legraise = { prop: 'bar', A: { hip: [60, 42.5], t: 180, foot: [61, 75.5], kb: 1, hand: [62, -6], eb: -1 }, B: { hip: [59, 42], t: 176, foot: [92, 40], kb: 1, hand: [62, -6], eb: -1 } };
  // Lunges / split squats
  M.split = { A: { hip: [58, 40], t: 180, foot: [70, FLOOR - 3], foot2: [42, FLOOR - 3], kb: 1, hang: true }, B: { hip: [57, 51], t: 176, foot: [70, FLOOR - 3], foot2: [42, FLOOR - 3], kb: 1, hang: true } };
  M.dbsplit = Object.assign({}, M.split, { load: 'db' });
  M.stepup = { load: 'db', prop: 'box', A: { hip: [52, 40], t: 172, foot: [70, 54], foot2: [50, FLOOR - 3], kb: 1, hang: true }, B: { hip: [68, 22], t: 180, foot: [70, 54], foot2: [64, 54], kb: 1, hang: true } };
  M.pistol = { A: Object.assign(STAND(56), { foot2: [70, FLOOR - 20], hang: false, handRel: [20, 4], eb: 1 }), B: { hip: [46, 58], t: 150, foot: [57, FLOOR - 3], foot2: [82, FLOOR - 10], kb: 1, handRel: [22, 4], eb: 1 } };
  // Hips / glutes
  M.bridge = { prop: 'floor', A: { hip: [58, FLOOR - 5], t: -90, foot: [80, FLOOR - 2], kb: 1, hand: [44, FLOOR - 1], eb: 1 }, B: { hip: [60, FLOOR - 17], t: -72, foot: [80, FLOOR - 2], kb: 1, hand: [44, FLOOR - 1], eb: 1 } };
  M.hipthrust = { load: 'hipbar', prop: 'hipbench', A: { hip: [57, 64], t: -120, foot: [80, FLOOR - 3], kb: 1, handRel: [14, 3], eb: 1 }, B: { hip: [59, 50], t: -92, foot: [80, FLOOR - 3], kb: 1, handRel: [16, -4], eb: 1 } };
  M.legcurl = { prop: 'benchlow', A: { hip: [58, 50], t: 90, foot: [28, 50], foot2: [28, 50], kb: 1, hand: [90, 54], eb: -1 }, B: { hip: [58, 50], t: 90, foot: [42, 32], foot2: [42, 32], kb: 1, hand: [90, 54], eb: -1 } };
  M.slrdl = { A: { hip: [50, 40], t: 112, foot: [54, FLOOR - 3], foot2: [19, 46], kb: 1, hang: true }, B: Object.assign(STAND(54), { foot2: [50, FLOOR - 5] }) };
  M.kbdeadlift = Object.assign({}, M.deadlift, { load: 'kb' });
  M.slrdlkb = Object.assign({}, M.slrdl, { load: 'kb' });
  M.nordic = { prop: 'floor', A: { hip: [52, 55], t: 180, foot: [36, 72], kb: 1, handRel: [7, 12], eb: -1 }, B: { hip: [66.7, 63.5], t: 120, foot: [36, 72], kb: 1, hand: [94, 73], eb: 1 } };
  // Core
  M.plank = { prop: 'floor', A: { hip: [60.3, 65.1], t: 102, foot: [28, 72], kb: 1, hand: [95, 72], eb: 1 }, B: { hip: [60.3, 63.6], t: 103, foot: [28, 72], kb: 1, hand: [95, 72], eb: 1 } };
  M.abwheel = { prop: 'wheel', A: { hip: [54, 56], t: 150, foot: [40, FLOOR - 2], kb: 1, hand: [66, FLOOR - 3], eb: 1 }, B: { hip: [60, 62], t: 100, foot: [40, FLOOR - 2], kb: 1, hand: [94, FLOOR - 3], eb: 1 } };
  M.deadbug = { prop: 'floor', A: { hip: [64, FLOOR - 5], t: -90, foot: [72, 52], foot2: [72, 52], kb: 1, handRel: [2, -24], eb: 1 }, B: { hip: [64, FLOOR - 5], t: -90, foot: [86, FLOOR - 8], foot2: [72, 52], kb: 1, handRel: [-22, -6], hand2Rel: [2, -24], eb: 1 } };
  M.hollow = { prop: 'floor', A: { hip: [62, FLOOR - 5], t: -80, foot: [94, FLOOR - 10], kb: 1, handRel: [-22, -8], eb: 1 }, B: { hip: [62, FLOOR - 5], t: -78, foot: [94, FLOOR - 12], kb: 1, handRel: [-22, -10], eb: 1 } };
  M.lsit = { prop: 'parallettes', A: { hip: [56, 52], t: 180, foot: [80, 52], kb: 1, hand: [58, 64], eb: -1 }, B: { hip: [56, 51], t: 180, foot: [80, 50], kb: 1, hand: [58, 64], eb: -1 } };
  M.mountain = { prop: 'floor', A: { hip: [52, 54], t: 102, foot: [28, FLOOR - 2], foot2: [46, FLOOR - 8], kb: 1, hand: [78, FLOOR - 1], eb: -1 }, B: { hip: [52, 54], t: 102, foot: [46, FLOOR - 8], foot2: [28, FLOOR - 2], kb: 1, hand: [78, FLOOR - 1], eb: -1 }, speed: 0.45 };
  M.handstand = { prop: 'wall', A: { hip: [72, 30], t: 0, foot: [76, 0], kb: -1, hand: [72, FLOOR - 1], eb: 1 }, B: { hip: [72, 34], t: 0, foot: [76, 4], kb: -1, hand: [72, FLOOR - 1], eb: 1 } };
  M.windmill = { load: 'kb', A: Object.assign(STAND(56), { hang: false, handRel: [0, -25], eb: 1 }), B: { hip: [50, 42], t: 115, foot: [58, FLOOR - 3], handRel: [0, -25], hand2Rel: [0, 24], eb: 1 } };
  // Arms + calves + carry
  M.curl = { load: 'db', A: Object.assign(STAND(56), { hang: false, handRel: [3, 24], eb: -1 }), B: Object.assign(STAND(56), { hang: false, handRel: [8, 2], eb: -1 }) };
  M.pushdown = { prop: 'cablehigh', A: Object.assign(STAND(52), { hang: false, handRel: [10, 4], eb: -1 }), B: Object.assign(STAND(52), { hang: false, handRel: [5, 24], eb: -1 }) };
  M.calf = Object.assign({}, { A: Object.assign(STAND(58), { hand: null }), B: Object.assign(STAND(58), { hip: [58, STAND(58).hip[1] - 7], foot: [60, FLOOR - 10] }) });
  M.carry = { load: 'db', A: { hip: [58, 37], t: 180, foot: [66, FLOOR - 3], foot2: [50, FLOOR - 3], kb: 1, hang: true }, B: { hip: [58, 37], t: 180, foot: [50, FLOOR - 3], foot2: [66, FLOOR - 3], kb: 1, hang: true }, speed: 0.6 };
  // Running + warm-ups
  M.run = { A: { hip: [58, 36], t: 168, foot: [72, 62], foot2: [42, 56], kb: 1, handRel: [10, 8], hand2Rel: [-8, 16], eb: -1 }, B: { hip: [58, 34], t: 168, foot: [42, 56], foot2: [72, 62], kb: 1, handRel: [-8, 16], hand2Rel: [10, 8], eb: -1 }, speed: 0.4 };
  M.walk = Object.assign({}, M.carry, { load: null, speed: 0.7 });
  M.armcircle = { A: Object.assign(STAND(58), { hang: false, handRel: [24, 0], eb: 1 }), B: Object.assign(STAND(58), { hang: false, handRel: [0, -25], eb: 1 }) };
  M.catcow = { prop: 'floor', A: { hip: [44, 52], t: 90, foot: [30, FLOOR - 2], kb: -1, hand: [70, FLOOR - 1], eb: 1, back: -4 }, B: { hip: [44, 52], t: 90, foot: [30, FLOOR - 2], kb: -1, hand: [70, FLOOR - 1], eb: 1, back: 4 } };
  M.getup = { load: 'kb', prop: 'floor', A: { hip: [56, FLOOR - 5], t: -90, foot: [80, FLOOR - 2], kb: -1, handRel: [0, -25], eb: 1 }, B: { hip: [58, 58], t: -150, foot: [80, FLOOR - 2], kb: -1, handRel: [0, -25], hand2: [36, FLOOR - 1], eb: 1 } };
  M.highpull = { load: 'kb', A: { hip: [48, 46], t: 130, foot: [58, FLOOR - 3], handRel: [2, 24], eb: -1 }, B: Object.assign(STAND(56), { foot: [58, FLOOR - 3], hang: false, handRel: [8, 2], eb: -1 }) };
  M.clean = { load: 'kb', A: { hip: [46, 46], t: 125, foot: [58, FLOOR - 3], handRel: [2, 24], eb: 1 }, B: Object.assign(STAND(56), { foot: [58, FLOOR - 3], hang: false, handRel: [6, 4], eb: 1 }) };
  // Machines (strong/ only)
  M.legpress = { prop: 'recline', load: 'sled', A: { hip: [42, 58], t: -150, foot: [73, 46], kb: 1, handRel: [13, 19], eb: -1 }, B: { hip: [42, 58], t: -150, foot: [60, 47], kb: 1, handRel: [13, 19], eb: -1 } };
  const SEATED = { hip: [46, 55], t: 180, foot: [64, FLOOR - 3], kb: 1 };
  M.chestpress = { prop: 'chair', load: 'handle', A: Object.assign({}, SEATED, { handRel: [9, 7], eb: 1 }), B: Object.assign({}, SEATED, { handRel: [24, 5], eb: 1 }) };
  M.shoulderpress = { prop: 'chair', load: 'handle', A: Object.assign({}, SEATED, { handRel: [7, -2], eb: 1 }), B: Object.assign({}, SEATED, { handRel: [4, -24], eb: 1 }) };
  M.legcurlseated = { prop: 'chair', A: Object.assign({}, SEATED, { foot: [78, 55], handRel: [10, 20], eb: -1 }), B: Object.assign({}, SEATED, { foot: [58, 70], handRel: [10, 20], eb: -1 }) };

  // Which motion each exercise uses (by id); anything missing falls back to its pattern
  const BY_ID = {
    EX001: 'backsquat', EX002: 'frontsquat', EX003: 'goblet', EX004: 'legpress', EX005: 'dbsplit', EX006: 'dbsplit', EX007: 'stepup',
    EX008: 'deadlift', EX009: 'deadlift', EX010: 'rdl', EX011: 'hipthrust', EX012: 'legcurl', EX013: 'bench', EX014: 'dbbench', EX015: 'bench',
    EX016: 'chestpress', EX017: 'dip', EX018: 'ohp', EX019: 'dbpress', EX020: 'lateral', EX021: 'row', EX022: 'dbrow', EX023: 'cablerow', EX024: 'facepull',
    EX025: 'pulldown', EX026: 'pullup', EX027: 'pullup', EX028: 'carry', EX029: 'legraise', EX030: 'abwheel', EX031: 'curl', EX032: 'pushdown',
    EX033: 'calf', EX034: 'goblet', EX035: 'frontsquat', EX036: 'pistol', EX037: 'getup', EX038: 'kbswing', EX039: 'slrdlkb', EX040: 'clean', EX041: 'clean',
    EX042: 'kbpress', EX043: 'kbpress', EX044: 'floorpress', EX045: 'dbrow', EX046: 'dbrow', EX047: 'highpull', EX048: 'thruster', EX049: 'windmill',
    EX050: 'armcircle', EX051: 'kbswing', EX052: 'carry', EX053: 'inclinepush', EX054: 'pushup', EX055: 'pushup', EX056: 'pushup', EX057: 'pushup',
    EX058: 'pushup', EX059: 'pushup', EX060: 'hang', EX061: 'hang', EX062: 'invrow', EX063: 'pullup', EX064: 'pullup', EX065: 'pullup', EX066: 'pullup',
    EX067: 'pullup', EX068: 'pullup', EX069: 'dip', EX070: 'dip', EX071: 'dip', EX072: 'dip', EX073: 'squat', EX074: 'split', EX075: 'split',
    EX076: 'pistol', EX077: 'pistol', EX078: 'pistol', EX079: 'bridge', EX080: 'bridge', EX081: 'slrdl', EX082: 'nordic', EX083: 'plank', EX084: 'deadbug',
    EX085: 'hollow', EX086: 'legraise', EX087: 'lsit', EX088: 'legraise', EX089: 'lsit', EX090: 'pikepush', EX091: 'pikepush', EX092: 'handstand',
    EX093: 'handstand', EX094: 'handstand', EX095: 'armcircle', EX096: 'pikepush', EX097: 'catcow', EX098: 'split', EX099: 'mountain', EX100: 'run',
    EX101: 'facepull', EX102: 'armcircle', EX103: 'squat', EX104: 'walk', EX105: 'run', EX106: 'run', EX107: 'run', EX108: 'run', EX109: 'hipthrust', EX110: 'shoulderpress', EX111: 'legcurlseated', EX112: 'kbdeadlift',
  };
  const BY_PATTERN = { squat: 'squat', lunge: 'split', hinge: 'rdl', hpush: 'pushup', vpush: 'ohp', hpull: 'row', vpull: 'pullup', core: 'plank', run: 'run', carry: 'carry', arms: 'curl', calves: 'calf', warm: 'armcircle' };
  const motionFor = (ex) => (ex && (BY_ID[ex.id] || BY_PATTERN[ex.p])) || 'squat';

  /* ---------- solve one frame ---------- */
  function solve(P) {
    const hip = P.hip, S = add(hip, P.t, L.torso);
    const head = add(S, P.t + (P.h || 0), L.neck);
    const arm = (rel, abs) => {
      if (P.hang && !abs && !rel) return [add(S, 4, L.ua), add(add(S, 4, L.ua), 0, L.fa)];
      const target = abs || [S[0] + rel[0], S[1] + rel[1]];
      return ik(S, target, L.ua, L.fa, P.eb || 1);
    };
    const leg = (target) => ik(hip, target, L.th, L.sh, -(P.kb || 1));
    const a1 = arm(P.handRel, P.hand), a2 = arm(P.hand2Rel || P.handRel, P.hand2 || P.hand);
    const l1 = leg(P.foot), l2 = leg(P.foot2 || P.foot);
    return { hip, S, head, a1, a2, l1, l2, back: P.back || 0 };
  }
  function mix(A, B, k) {
    const out = {};
    for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const a = A[key], b = B[key];
      if (Array.isArray(a) && Array.isArray(b)) out[key] = lerpP(a, b, k);
      else if (typeof a === 'number' && typeof b === 'number') out[key] = lerp(a, b, k);
      else out[key] = k < 0.5 ? (a !== undefined ? a : b) : (b !== undefined ? b : a);
    }
    return out;
  }
  // Rel targets are relative to the shoulder; resolve them per pose before mixing so the hand path is smooth
  function absolutise(P) {
    const Q = Object.assign({}, P);
    const S = add(P.hip, P.t, L.torso);
    if (P.handRel && !P.hand) { Q.hand = [S[0] + P.handRel[0], S[1] + P.handRel[1]]; }
    if (P.hand2Rel && !P.hand2) { Q.hand2 = [S[0] + P.hand2Rel[0], S[1] + P.hand2Rel[1]]; }
    if (Q.hand && !P.hand2 && !P.hand2Rel) Q.hand2 = Q.hand;
    delete Q.handRel; delete Q.hand2Rel;
    if (P.hang && !Q.hand) { Q.hand = add(add(S, 4, L.ua), 0, L.fa); Q.hand2 = Q.hand; Q.eb = Q.eb || 1; }
    delete Q.hang;
    return Q;
  }

  /* ---------- drawing ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  let gid = 0;
  const f1 = (n) => n.toFixed(1);
  const line = (p, q) => `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`;
  const path2 = (a, j, b) => `M${f1(a[0])} ${f1(a[1])}L${f1(j[0])} ${f1(j[1])}L${f1(b[0])} ${f1(b[1])}`;
  function propSvg(prop) {
    const st = 'fill="none" stroke="var(--prop, #4a4e66)" stroke-width="2.4" stroke-linecap="round"';
    const fl = 'fill="var(--prop-fill, #2a2d40)"';
    switch (prop) {
      case 'bench': return `<rect x="38" y="53" width="48" height="5" rx="2" ${fl}/><path d="M44 58v16M80 58v16" ${st}/>`;
      case 'benchlow': return `<rect x="24" y="55" width="72" height="5" rx="2" ${fl}/><path d="M30 60v14M90 60v14" ${st}/>`;
      case 'box': return `<rect x="60" y="54" width="34" height="20" rx="2" ${fl}/>`;
      case 'bar': return `<path d="M30 -6H94" stroke="var(--metal, #c9cad8)" stroke-width="2.6" stroke-linecap="round"/><path d="M34 -6V-22M90 -6V-22" ${st}/>`;
      case 'lowbar': return `<path d="M70 36H100" stroke="var(--metal, #c9cad8)" stroke-width="2.6" stroke-linecap="round"/><path d="M96 36V74" ${st}/>`;
      case 'dipbars': return `<path d="M61 26H86" stroke="var(--metal, #c9cad8)" stroke-width="2.6" stroke-linecap="round"/><path d="M82 26V74" ${st}/>`;
      case 'parallettes': return `<path d="M48 64H70" stroke="var(--metal, #c9cad8)" stroke-width="2.6" stroke-linecap="round"/><path d="M52 64V74M66 64V74" ${st}/>`;
      case 'hipbench': return `<rect x="18" y="56" width="20" height="18" rx="2" ${fl}/>`;
      case 'recline': return `<path d="M36 61L24 35" stroke="var(--prop-fill, #2a2d40)" stroke-width="6" stroke-linecap="round"/><path d="M37 65H52" stroke="var(--prop-fill, #2a2d40)" stroke-width="5" stroke-linecap="round"/><path d="M42 67V74" ${st}/>`;
      case 'chair': return `<path d="M37 30V58" stroke="var(--prop-fill, #2a2d40)" stroke-width="5" stroke-linecap="round"/><path d="M39 64H57" stroke="var(--prop-fill, #2a2d40)" stroke-width="5" stroke-linecap="round"/><path d="M47 66V74" ${st}/>`;
      case 'seatonly': return `<path d="M44 67H62" stroke="var(--prop-fill, #2a2d40)" stroke-width="5" stroke-linecap="round"/><path d="M53 69V74" ${st}/>`;
      case 'seat': return `<rect x="36" y="58" width="22" height="5" rx="2" ${fl}/><path d="M47 63V74" ${st}/><path d="M100 -20V74" ${st}/>`;
      case 'cable': case 'cablehigh': return `<path d="M104 -20V74" ${st}/><circle cx="102" cy="${prop === 'cable' ? 22 : 0}" r="2.4" fill="var(--prop, #4a4e66)"/>`;
      case 'wall': return `<path d="M80 -24V74" stroke="var(--prop, #4a4e66)" stroke-width="3"/>`;
      case 'wheel': return '';
      case 'press': return `<rect x="30" y="54" width="22" height="5" rx="2" ${fl} transform="rotate(-20 41 56)"/><path d="M72 22L88 44" stroke="var(--metal, #c9cad8)" stroke-width="3" stroke-linecap="round"/>`;
      default: return '';
    }
  }
  function loadSvg(load, F, def) {
    const w = F.a1[1], w2 = F.a2[1];
    const plate = (p, r = 8) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="var(--plate, #1b1d2b)" stroke="var(--metal, #c9cad8)" stroke-width="2"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="1.6" fill="var(--metal, #c9cad8)"/>`;
    const db = (p) => `<rect x="${f1(p[0] - 4.5)}" y="${f1(p[1] - 2.2)}" width="9" height="4.4" rx="1.6" fill="var(--metal, #c9cad8)"/>`;
    const kb = (p) => `<circle cx="${f1(p[0])}" cy="${f1(p[1] + 4.2)}" r="3.6" fill="var(--metal, #c9cad8)"/><path d="M${f1(p[0] - 2)} ${f1(p[1] + 1)}Q${f1(p[0])} ${f1(p[1] - 2.4)} ${f1(p[0] + 2)} ${f1(p[1] + 1)}" stroke="var(--metal, #c9cad8)" stroke-width="1.4" fill="none"/>`;
    switch (load) {
      case 'bar': return plate(w, def && def.prop === 'bench' ? 6.5 : 8);
      case 'back': { const p = add(F.S, -90 + (F.t || 0) * 0, 0); return plate([F.S[0] - 2, F.S[1] - 1]); }
      case 'chest': return plate([F.S[0] + 4, F.S[1] + 1], 6.5);
      case 'kbchest': return kb([F.S[0] + 6, F.S[1]]);
      case 'handle': return `<circle cx="${f1(w[0])}" cy="${f1(w[1])}" r="3" fill="var(--metal, #c9cad8)"/>`;
      case 'sled': { const q = F.l1[1]; return `<path d="M${f1(q[0] + 4)} ${f1(q[1] - 15)}L${f1(q[0] + 11)} ${f1(q[1] + 11)}" stroke="var(--metal, #c9cad8)" stroke-width="4" stroke-linecap="round"/>`; }
      case 'cablelow': return `<path d="M${f1(w[0])} ${f1(w[1])}L100 46" stroke="var(--metal, #c9cad8)" stroke-width="1.2"/><circle cx="${f1(w[0])}" cy="${f1(w[1])}" r="2.8" fill="var(--metal, #c9cad8)"/>`;
      case 'cabletop': return `<path d="M${f1(w[0])} ${f1(w[1])}V-22" stroke="var(--metal, #c9cad8)" stroke-width="1.2"/><path d="M${f1(w[0] - 5)} ${f1(w[1])}H${f1(w[0] + 5)}" stroke="var(--metal, #c9cad8)" stroke-width="3" stroke-linecap="round"/>`;
      case 'hipbar': return plate([F.hip[0], F.hip[1] - 4], 7);
      case 'db': return db(w2) + db(w);
      case 'kb': return kb(w);
      default: return '';
    }
  }
  function draw(svg, F, def, id) {
    const near = (pts) => pts;
    const limbs = (o) => ({ arm: (a) => path2(F.S, a[0], a[1]), leg: (l) => path2(F.hip, l[0], l[1]) });
    const { arm, leg } = limbs();
    // torso with optional back curve (cat-cow)
    const mid = [(F.hip[0] + F.S[0]) / 2, (F.hip[1] + F.S[1]) / 2 + F.back];
    const torso = `M${f1(F.hip[0])} ${f1(F.hip[1])}Q${f1(mid[0])} ${f1(mid[1])} ${f1(F.S[0])} ${f1(F.S[1])}`;
    const prop = def.prop === 'wheel' ? `<circle cx="${f1(F.a1[1][0])}" cy="${f1(F.a1[1][1] + 1)}" r="4" fill="none" stroke="var(--metal, #c9cad8)" stroke-width="2"/>` : '';
    svg.querySelector('.fig').innerHTML =
      `<g opacity=".42"><path d="${leg(F.l2)}"/><path d="${arm(F.a2)}"/></g>` +
      `<path d="${torso}" stroke-width="6"/><path d="${leg(F.l1)}"/>` +
      `<circle cx="${f1(F.head[0])}" cy="${f1(F.head[1])}" r="${L.head}" fill="url(#ag${id})" stroke="none"/>` +
      `<path d="${arm(F.a1)}"/>`;
    svg.querySelector('.load').innerHTML = prop + loadSvg(def.load, F, def);
  }


  // "solid" style: full body shapes (tapered limbs) in one calm colour; colours come from CSS variables
  function seg(p, q, w1, w2) {
    const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    const a = [p[0] + nx * w1 / 2, p[1] + ny * w1 / 2], b = [q[0] + nx * w2 / 2, q[1] + ny * w2 / 2], c = [q[0] - nx * w2 / 2, q[1] - ny * w2 / 2], e = [p[0] - nx * w1 / 2, p[1] - ny * w1 / 2];
    return `<path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}L${f1(c[0])} ${f1(c[1])}L${f1(e[0])} ${f1(e[1])}Z"/>` +
      `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(w1 / 2)}"/><circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="${f1(w2 / 2)}"/>`;
  }
  function drawSolid(svg, F, def) {
    const arm = (a) => seg(F.S, a[0], 7, 5.4) + seg(a[0], a[1], 5.4, 4.2);
    const leg = (l) => seg(F.hip, l[0], 10, 7) + seg(l[0], l[1], 7, 5) + seg(l[1], add(l[1], 90, 4), 4.2, 3.4);
    const neck = add(F.S, Math.atan2(F.head[0] - F.S[0], F.head[1] - F.S[1]) * 180 / Math.PI, 3);
    svg.querySelector('.fig').innerHTML =
      `<g fill="var(--fig-far, #6b6f7d)">${leg(F.l2)}${arm(F.a2)}</g>` +
      `<g fill="var(--fig, #e9e7e2)">${seg(F.hip, F.S, 11, 13)}${seg(F.S, neck, 5, 5)}<circle cx="${f1(F.head[0])}" cy="${f1(F.head[1])}" r="6.2"/>${leg(F.l1)}${arm(F.a1)}</g>`;
    const prop = def.prop === 'wheel' ? `<circle cx="${f1(F.a1[1][0])}" cy="${f1(F.a1[1][1] + 1)}" r="4" fill="none" stroke="var(--metal, #c9cad8)" stroke-width="2"/>` : '';
    svg.querySelector('.load').innerHTML = prop + loadSvg(def.load, F, def);
  }

  /* ---------- "detail" style (v6): skin, clothes, hands, shoes, the muscles that work (orange) and the path of the movement ---------- */
  const WORK = {
    squat: ['quad', 'glute'], backsquat: ['quad', 'glute'], frontsquat: ['quad', 'glute'], goblet: ['quad', 'glute'], split: ['quad', 'glute'], dbsplit: ['quad', 'glute'],
    stepup: ['quad', 'glute'], pistol: ['quad', 'glute'], legpress: ['quad', 'glute'], thruster: ['quad', 'glute', 'shoulder'],
    deadlift: ['glute', 'ham', 'lowback'], rdl: ['ham', 'glute', 'lowback'], kbswing: ['glute', 'ham'], clean: ['glute', 'ham'], highpull: ['glute', 'back'],
    bench: ['chest', 'tricep', 'shoulder'], dbbench: ['chest', 'tricep', 'shoulder'], floorpress: ['chest', 'tricep'], pushup: ['chest', 'tricep', 'abs'],
    inclinepush: ['chest', 'tricep'], dip: ['chest', 'tricep'], pikepush: ['shoulder', 'tricep'], ohp: ['shoulder', 'tricep'], dbpress: ['shoulder', 'tricep'],
    kbpress: ['shoulder', 'tricep'], handstand: ['shoulder', 'tricep'], lateral: ['shoulder'], armcircle: ['shoulder'],
    row: ['back', 'bicep'], dbrow: ['back', 'bicep'], invrow: ['back', 'bicep'], cablerow: ['back', 'bicep'], facepull: ['back', 'shoulder'],
    pullup: ['back', 'bicep'], pulldown: ['back', 'bicep'], hang: ['back', 'forearm'],
    legraise: ['abs'], abwheel: ['abs'], deadbug: ['abs'], hollow: ['abs'], lsit: ['abs'], plank: ['abs'], mountain: ['abs'], windmill: ['abs', 'shoulder'],
    getup: ['abs', 'shoulder'], catcow: ['lowback'], bridge: ['glute', 'ham'], hipthrust: ['glute', 'ham'], legcurl: ['ham'], slrdl: ['ham', 'glute'], kbdeadlift: ['glute', 'ham', 'lowback'], slrdlkb: ['ham', 'glute'], legcurlseated: ['ham'], chestpress: ['chest', 'tricep', 'shoulder'], shoulderpress: ['shoulder', 'tricep'], nordic: ['ham'],
    curl: ['bicep'], pushdown: ['tricep'], calf: ['calf'], carry: ['forearm', 'abs'], run: ['quad', 'calf'], walk: ['quad', 'calf'],
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const nrm = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / d, (q[0] - p[0]) / d]; };
  // which side of segment p→q the point r lies on (+1 / -1); fallback vector when r is on the line
  const sideOf = (p, q, r, fb) => { const n = nrm(p, q); const v = dot(n, sub(r, p)); return Math.abs(v) > 0.6 ? Math.sign(v) : (Math.sign(dot(n, fb)) || 1); };
  // a limb with a muscle bulge on one side: w1 → w2, bulge b on side s, centred around t = m
  function limb(p, q, w1, w2, b, s, m, fill) {
    const n = nrm(p, q), L1 = [], R1 = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, c = lerpP(p, q, t), w = lerp(w1, w2, t) / 2;
      const bump = b * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - (m - 0.4)) / 0.8))));
      const l = w + (s > 0 ? bump : 0), r = w + (s < 0 ? bump : 0);
      L1.push([c[0] + n[0] * l, c[1] + n[1] * l]); R1.push([c[0] - n[0] * r, c[1] - n[1] * r]);
    }
    const pts = L1.concat(R1.reverse());
    return `<path fill="${fill}" d="M${pts.map((x) => f1(x[0]) + ' ' + f1(x[1])).join('L')}Z"/>` +
      `<circle fill="${fill}" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(w1 / 2)}"/><circle fill="${fill}" cx="${f1(q[0])}" cy="${f1(q[1])}" r="${f1(w2 / 2)}"/>`;
  }
  // a muscle: ellipse along p→q at t, pushed to side s
  function muscle(p, q, t, s, off, rx, ry) {
    const c = lerpP(p, q, t), n = nrm(p, q), a = Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI;
    return `<ellipse cx="${f1(c[0] + n[0] * s * off)}" cy="${f1(c[1] + n[1] * s * off)}" rx="${f1(rx)}" ry="${f1(ry)}" transform="rotate(${f1(a)} ${f1(c[0] + n[0] * s * off)} ${f1(c[1] + n[1] * s * off)})"/>`;
  }
  const C = { skin: 'var(--skin, #e2b896)', shirt: 'var(--shirt, #1f6b52)', shorts: 'var(--shorts, #2b302d)', shoe: 'var(--shoe, #f4f3ef)', sole: 'var(--sole, #2b302d)', hair: 'var(--hair, #3b2d23)', work: 'var(--work, #ff6a3d)' };
  function drawDetail(svg, F, def, key) {
    const td = sub(F.S, F.hip), tl = Math.hypot(td[0], td[1]) || 1, up = [td[0] / tl, td[1] / tl];
    const front = [-up[1], up[0]], back = [-front[0], -front[1]];
    const work = new Set(WORK[key] || []);
    const legParts = (l, far) => {
      const knee = l[0], ank = l[1];
      const hs = sideOf(F.hip, knee, ank, back); // hamstring side
      const cs = sideOf(knee, ank, F.hip, back); // calf side
      const sd = sub(ank, knee); const sl = Math.hypot(sd[0], sd[1]) || 1;
      let toe = [-sd[1] / sl, sd[0] / sl]; if (toe[0] < -0.2 || (Math.abs(toe[0]) <= 0.2 && toe[1] > 0)) toe = [-toe[0], -toe[1]];
      const tip = [ank[0] + toe[0] * 6.4, ank[1] + toe[1] * 6.4], heel = [ank[0] - toe[0] * 1.6, ank[1] - toe[1] * 1.6];
      const shortsEnd = lerpP(F.hip, knee, 0.93);
      let out = limb(F.hip, knee, 10.5, 7.4, 1.6, -hs, 0.45, C.skin) + limb(F.hip, shortsEnd, 11, 9.8, 1.2, -hs, 0.5, C.shorts) +
        limb(knee, ank, 7, 4.6, 1.8, cs, 0.3, C.skin) + limb(heel, tip, 4.8, 3.6, 0, 1, 0.5, C.shoe) +
        (() => { let nn = [-toe[1], toe[0]]; if (dot(nn, sub(knee, ank)) > 0) nn = [-nn[0], -nn[1]]; return `<path d="${line(heel, tip)}" stroke="${C.sole}" stroke-width="1.3" stroke-linecap="round" transform="translate(${f1(nn[0] * 1.9)} ${f1(nn[1] * 1.9)})"/>`; })();
      if (!far) {
        let m = '';
        if (work.has('quad')) m += muscle(F.hip, knee, 0.5, -hs, 1.6, 6.2, 3);
        if (work.has('ham')) m += muscle(F.hip, knee, 0.5, hs, 1.8, 6, 2.6);
        if (work.has('calf')) m += muscle(knee, ank, 0.32, cs, 1.6, 4.4, 2.3);
        out += `<g fill="${C.work}" opacity=".88">${m}</g>`;
      }
      return out;
    };
    const armParts = (a, far) => {
      const el = a[0], hand = a[1];
      const bs = sideOf(F.S, el, hand, front);
      const sleeve = lerpP(F.S, el, 0.45);
      let out = limb(F.S, el, 5.8, 4.4, .7, bs, 0.55, C.skin) + limb(F.S, sleeve, 6.6, 5.6, 0.3, bs, 0.5, C.shirt) +
        limb(el, hand, 4.4, 3.2, .5, -bs, 0.3, C.skin) + `<circle cx="${f1(hand[0])}" cy="${f1(hand[1])}" r="2.6" fill="${C.skin}"/>`;
      if (!far) {
        let m = '';
        if (work.has('bicep')) m += muscle(F.S, el, 0.6, bs, 1.4, 3.6, 2);
        if (work.has('tricep')) m += muscle(F.S, el, 0.58, -bs, 1.4, 3.8, 2);
        if (work.has('forearm')) m += muscle(el, hand, 0.35, -bs, 0.6, 3.4, 1.7);
        if (work.has('shoulder')) m += `<circle cx="${f1(F.S[0])}" cy="${f1(F.S[1])}" r="3.9"/>`;
        out += `<g fill="${C.work}" opacity=".88">${m}</g>`;
      }
      return out;
    };
    // torso: hips → chest, chest bulge in front, glutes behind
    const mid = [(F.hip[0] + F.S[0]) / 2, (F.hip[1] + F.S[1]) / 2 + F.back];
    const torso = limb(F.hip, mid, 12, 8.8, 0, 1, 0.5, C.shirt) + limb(mid, F.S, 8.8, 10.4, 1, 1, 0.6, C.shirt);
    const chestBulge = muscle(mid, F.S, 0.5, 1, 3.8, 4.2, 3);
    const glute = `<circle cx="${f1(F.hip[0] + back[0] * 3.6 - up[0] * 0.5)}" cy="${f1(F.hip[1] + back[1] * 3.6 - up[1] * 0.5)}" r="6" fill="${C.shorts}"/>`;
    const hipCap = `<circle cx="${f1(F.hip[0])}" cy="${f1(F.hip[1])}" r="6.2" fill="${C.shorts}"/>`;
    let tm = '';
    if (work.has('chest')) tm += `<ellipse cx="${f1(F.S[0] - up[0] * 4.5 + front[0] * 3.6)}" cy="${f1(F.S[1] - up[1] * 4.5 + front[1] * 3.6)}" rx="3.6" ry="2.6" transform="rotate(${f1(Math.atan2(up[1], up[0]) * 180 / Math.PI)} ${f1(F.S[0] - up[0] * 4.5 + front[0] * 3.6)} ${f1(F.S[1] - up[1] * 4.5 + front[1] * 3.6)})"/>`;
    if (work.has('abs')) tm += `<ellipse cx="${f1(mid[0] + front[0] * 4.2)}" cy="${f1(mid[1] + front[1] * 4.2)}" rx="5" ry="2.2" transform="rotate(${f1(Math.atan2(up[1], up[0]) * 180 / Math.PI)} ${f1(mid[0] + front[0] * 4.2)} ${f1(mid[1] + front[1] * 4.2)})"/>`;
    if (work.has('back')) tm += `<ellipse cx="${f1(F.S[0] - up[0] * 6 + back[0] * 4.4)}" cy="${f1(F.S[1] - up[1] * 6 + back[1] * 4.4)}" rx="5.6" ry="2.4" transform="rotate(${f1(Math.atan2(up[1], up[0]) * 180 / Math.PI)} ${f1(F.S[0] - up[0] * 6 + back[0] * 4.4)} ${f1(F.S[1] - up[1] * 6 + back[1] * 4.4)})"/>`;
    if (work.has('lowback')) tm += `<ellipse cx="${f1(mid[0] + back[0] * 4.4)}" cy="${f1(mid[1] + back[1] * 4.4)}" rx="4.6" ry="1.9" transform="rotate(${f1(Math.atan2(up[1], up[0]) * 180 / Math.PI)} ${f1(mid[0] + back[0] * 4.4)} ${f1(mid[1] + back[1] * 4.4)})"/>`;
    if (work.has('glute')) tm += `<circle cx="${f1(F.hip[0] + back[0] * 3.8 - up[0] * 0.5)}" cy="${f1(F.hip[1] + back[1] * 3.8 - up[1] * 0.5)}" r="4.6"/>`;
    // head: hair at the back, face in front, nose
    const hc = F.head, hd = sub(hc, F.S), hl = Math.hypot(hd[0], hd[1]) || 1, hu = [hd[0] / hl, hd[1] / hl], hf = [-hu[1], hu[0]];
    const neck = limb(F.S, lerpP(F.S, hc, 0.7), 3.8, 3.6, 0, 1, 0.5, C.skin);
    const pb=[hc[0]-hf[0]*6.2+hu[0]*3.5,hc[1]-hf[1]*6.2+hu[1]*3.5]; const head = (Math.abs(hu[0]) > 0.8 ? '' : limb(pb,[pb[0]-hf[0]*4,pb[1]-hf[1]*4+11],4.6,1.8,1.4,1,.5,C.hair)) + `<circle cx="${f1(hc[0] - hf[0] * 1 + hu[0] * 0.8)}" cy="${f1(hc[1] - hf[1] * 1 + hu[1] * 0.8)}" r="6.4" fill="${C.hair}"/>` +
      `<circle cx="${f1(hc[0] + hf[0] * 0.7 - hu[0] * 0.4)}" cy="${f1(hc[1] + hf[1] * 0.7 - hu[1] * 0.4)}" r="5.7" fill="${C.skin}"/>` +
      `<circle cx="${f1(hc[0] + hf[0] * 6 - hu[0] * 0.6)}" cy="${f1(hc[1] + hf[1] * 6 - hu[1] * 0.6)}" r="1.3" fill="${C.skin}"/>` +
      `<circle cx="${f1(hc[0] - hf[0] * 0.6)}" cy="${f1(hc[1] - hf[1] * 0.6)}" r="1.3" fill="var(--ear, #c99a78)"/>`;
    svg.querySelector('.fig').innerHTML =
      `<g style="filter:brightness(.72)">${legParts(F.l2, true)}${armParts(F.a2, true)}</g>` +
      legParts(F.l1) + glute + hipCap + torso + `<g fill="${C.shirt}">${chestBulge}</g>` + `<g fill="${C.work}" opacity=".88">${tm}</g>` + neck + head + armParts(F.a1);
    const prop = def.prop === 'wheel' ? `<circle cx="${f1(F.a1[1][0])}" cy="${f1(F.a1[1][1] + 1)}" r="4" fill="none" stroke="var(--metal, #c9cad8)" stroke-width="2"/>` : '';
    svg.querySelector('.load').innerHTML = prop + loadSvg(def.load, F, def);
  }
  // where the movement happens: the load, or else the part that moves most
  function trailPoint(F, def, A, B) {
    if (['back', 'chest', 'kbchest'].includes(def.load)) return (G) => G.S;
    if (def.load === 'hipbar') return (G) => G.hip;
    if (def.load) return (G) => G.a1[1];
    const mv = (c) => { const a = c(A), b = c(B); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    const cand = [(G) => G.hip, (G) => G.S, (G) => G.a1[1]];
    let best = cand[0], bd = -1;
    for (const c of cand) { const d = mv(c); if (d > bd + 2) { bd = d; best = c; } }
    const foot = (G) => G.l1[1];
    return mv(foot) > bd * 1.5 ? foot : best;
  }
  function trailSvg(item) {
    const FA = solve(item.A), FB = solve(item.B);
    const get = trailPoint(FA, item.def, FA, FB);
    const pts = []; for (let i = 0; i <= 14; i++) pts.push(get(solve(mix(item.A, item.B, i / 14))));
    const a = pts[0], b = pts[pts.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 6) return '';
    const head = (p, q) => { const d = sub(p, q), l = Math.hypot(d[0], d[1]) || 1, u = [d[0] / l, d[1] / l], n = [-u[1], u[0]];
      return `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(p[0] - u[0] * 3.4 + n[0] * 2.2)} ${f1(p[1] - u[1] * 3.4 + n[1] * 2.2)}L${f1(p[0] - u[0] * 3.4 - n[0] * 2.2)} ${f1(p[1] - u[1] * 3.4 - n[1] * 2.2)}Z" fill="var(--trail, #ff6a3d)"/>`; };
    const off = (p) => [p[0] + 9, p[1]];
    const P = pts.map(off);
    return `<g opacity=".7"><path d="M${P.map((x) => f1(x[0]) + ' ' + f1(x[1])).join('L')}" fill="none" stroke="var(--trail, #ff6a3d)" stroke-width="1.2" stroke-dasharray="2.2 2"/>` + head(P[0], P[2]) + head(P[P.length - 1], P[P.length - 3]) + '</g>';
  }

  /* ---------- public: build an animated figure ---------- */
  const live = new Set();
  let raf = null;
  const ease = (x) => x * x * (3 - 2 * x);
  function frame(now) {
    raf = null;
    for (const item of live) {
      if (!item.svg.isConnected) { live.delete(item); continue; }
      const period = 2600 * (item.def.speed || 1);
      const ph = ((now + item.offset) % period) / period;
      const k = ph < 0.42 ? ease(ph / 0.42) : ph < 0.5 ? 1 : ph < 0.92 ? 1 - ease((ph - 0.5) / 0.42) : 0;
      if (item.detail) drawDetail(item.svg, solve(mix(item.A, item.B, k)), item.def, item.key); else (item.solid ? drawSolid : draw)(item.svg, solve(mix(item.A, item.B, k)), item.def, item.id);
    }
    if (live.size) raf = requestAnimationFrame(frame);
  }
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  function shell(svg, def, id, solid) {
    svg.innerHTML = (solid ? '' : `<defs><linearGradient id="ag${id}" gradientUnits="userSpaceOnUse" x1="10" y1="-20" x2="110" y2="76"><stop offset="0" stop-color="#8f7cff"/><stop offset="1" stop-color="#ff5ca8"/></linearGradient></defs>`) +
      `<path d="M-10 ${FLOOR + 1}H130" stroke="${solid ? 'var(--floor, #2a2c33)' : '#23263a'}" stroke-width="1.5"/>` + propSvg(def.prop) +
      (solid ? `<g class="trail"></g><g class="fig" stroke="none"></g>` : `<g class="fig" fill="none" stroke="url(#ag${id})" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"></g>`) + `<g class="load"></g>`;
  }
  function figure(ex, motionKey, opts) {
    opts = opts || {};
    const st = opts.style || ANIM_STYLE.v;
    const detail = st === 'detail', solid = st === 'solid' || detail;
    const key = motionKey || motionFor(ex);
    const def = M[key] || M.squat;
    const id = ++gid;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', detail ? '4 -23 106 102' : solid ? '6 -22 108 98' : '-15 -24 150 100');
    svg.setAttribute('class', 'anim' + (solid ? ' solid' : ''));
    svg.setAttribute('aria-hidden', 'true');
    shell(svg, def, id, solid);
    const item = { svg, def, id, solid, detail, key: M[key] ? key : 'squat', A: absolutise(def.A), B: absolutise(def.B), offset: Math.random() * 400 };
    if (detail) { svg.querySelector('.trail').innerHTML = trailSvg(item); svg.setAttribute('class', 'anim solid detail'); drawDetail(svg, solve(item.A), def, item.key); }
    else (solid ? drawSolid : draw)(svg, solve(item.A), def, id);
    if (!reduced()) { live.add(item); if (!raf) raf = requestAnimationFrame(frame); }
    return svg;
  }
  function still(key, k, opts) {
    const def = M[key]; const id = ++gid; const stl = (opts || {}).style || ANIM_STYLE.v, solid = stl === 'solid' || stl === 'detail';
    if (stl === 'detail') {
      const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '4 -23 106 102'); svg.setAttribute('class', 'anim solid detail');
      shell(svg, def, id, true);
      const item = { def, A: absolutise(def.A), B: absolutise(def.B) };
      svg.querySelector('.trail').innerHTML = trailSvg(item);
      drawDetail(svg, solve(mix(item.A, item.B, k)), def, key);
      return svg;
    }
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-15 -24 150 100'); svg.setAttribute('class', 'anim');
    shell(svg, def, id, solid);
    (solid ? drawSolid : draw)(svg, solve(mix(absolutise(def.A), absolutise(def.B), k)), def, id);
    return svg;
  }
  return { figure, still, motionFor, MOTIONS: M, BY_ID, WORK, style: ANIM_STYLE };
})();
if (typeof module !== 'undefined') module.exports = ANIM;
