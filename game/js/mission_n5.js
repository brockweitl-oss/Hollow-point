// Prologue: "The Burn". A playable tutorial: the routine job that was a setup. Not part of HP.CAMPAIGN.
// The map and the lesson steps live here; js/story.js runs them (gating, prompts, restart from the last step).
'use strict';
(function () {
  const T = 48, PI = Math.PI, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T });
  HP.missions = HP.missions || {};
  const W = 45, H = 16, g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill(' '));
  const b = { fill(x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; return b; }, rect(x0, y0, x1, y1, ch) { for (let x = x0; x <= x1; x++) { g[y0][x] = ch; g[y1][x] = ch; } for (let y = y0; y <= y1; y++) { g[y][x0] = ch; g[y][x1] = ch; } return b; },
    h(x0, x1, y, ch) { for (let x = x0; x <= x1; x++) g[y][x] = ch; return b; }, v(x, y0, y1, ch) { for (let y = y0; y <= y1; y++) g[y][x] = ch; return b; }, s(x, y, ch) { g[y][x] = ch; return b; } };
  // the lot and the alleys around the counting house
  b.fill(1, 1, 43, 14, 'a').rect(0, 0, 44, 15, '#');
  // the building: six rooms in a line, west to east
  b.fill(5, 3, 40, 12, '.').rect(5, 3, 40, 12, '#');
  b.v(11, 3, 12, '#').v(16, 3, 12, '#').v(23, 3, 12, '#').v(29, 3, 12, '#').v(35, 3, 12, '#');
  b.fill(12, 4, 15, 11, 't').fill(17, 4, 22, 11, 'w').fill(30, 4, 34, 11, 'r').fill(36, 4, 39, 11, 'w');
  b.s(5, 4, 'D').s(11, 5, 'D').s(16, 5, 'D').s(23, 9, 'D').s(29, 9, 'D').s(35, 8, 'D').s(40, 8, 'D');
  // storeroom crates, front desk, corridor crates, back-room crates, count table, office desk, alley bins
  b.h(7, 9, 7, '=').h(13, 14, 11, '=').v(20, 8, 10, '=').h(26, 27, 5, '=').h(32, 33, 8, '=').h(37, 38, 5, '=').v(43, 3, 4, '=').h(20, 21, 14, '=');

  const near = (tx, ty, r) => { const p = HP.game.player; return HP.dist(p.x, p.y, (tx + .5) * T, (ty + .5) * T) < (r || 58); };
  const spawn = (step, type, tx, ty, patrol, o) => { const G = HP.game, e = new HP.Enemy(type, 0, (tx + .5) * T, (ty + .5) * T, patrol || null, Object.assign({ hp: .6 }, o || {})); e.tut = step; e.nadeN = 0; e.flash = e.torch = false; G.enemies.push(e); HP.anim.preload(e.spr); return e; };
  const alive = () => HP.game.enemies.filter(e => e.tut && !e.dead);
  const hunt = (e) => { const p = HP.game.player; e.patrol = null; e.alertTo({ x: p.x, y: p.y, level: 0 }, true); };
  const LAMP = { x: 20 * T, y: 6.4 * T };
  const lamp = () => HP.game.levels[0].lights.find(l => Math.abs(l.x - LAMP.x) < 2 && Math.abs(l.y - LAMP.y) < 2);

  // Each step: obj (HUD objective), tip (small prompt), line (Juno, see story.js), at (marker tile), cp (restart tile + facing),
  // enter(S) sets it up, tick(S, dt) returns true when the lesson is learned or 'reset' to run it again.
  const steps = [
    { id: 'move', obj: 'Reach the service door', pcTip: 'Move with WASD. Hold Shift while moving to sprint.', tip: 'MOVE with the left stick (WASD). Push it to the edge to SPRINT (hold Shift).', line: 'p1', at: [3, 4], cp: [2, 13, -PI / 2],
      tick(S, api) { const p = HP.game.player; S.spr = S.spr || p.sprinting; if (!near(3, 4, 76)) return false; if (!S.spr) { api.tip(HP.input.desktop ? 'Hold Shift while moving to sprint past the service door.' : 'SPRINT once to go on: push the stick to its edge (hold Shift).'); return false; } return true; } },
    { id: 'crouch', obj: 'Cross the storeroom unseen', tip: 'CROUCH (C) is quiet. Stay behind him and out of the pale cone.', line: 'p2', at: [10, 5], cp: [3, 4, 0], fail: 'HE SAW YOU',
      enter(S) { S.g = spawn('crouch', 'guard', 8, 10, null, { face: PI / 2 }); },
      tick(S) { const p = HP.game.player; S.cr = S.cr || p.stance === 'crouch'; if (!S.g.dead && S.g.state === 'combat') return 'reset'; return near(10, 5, 60) && S.cr; } },
    { id: 'takedown', obj: 'Take down the guard', tip: 'Come up behind him and press MELEE (V) for a silent takedown.', line: 'p3', at: [13.5, 9], cp: [12, 5, 0],
      enter(S) { S.g = spawn('takedown', 'guard', 13.5, 9, null, { face: PI / 2 }); },
      tick(S) { return S.g.dead; } },
    { id: 'lamp', obj: 'Shoot out the lamp', tip: 'Tap the lamp to shoot it out (click it). Dark rooms hide you.', line: 'p4', at: [19.5, 5.9], cp: [17, 5, 0],
      tick() { const l = lamp(); return !l || !l.on; } },
    { id: 'locker', obj: 'Hide in the locker', tip: 'Stand at the locker and press ACT (E). Nobody sees you inside.', line: 'p5', at: [21, 4], cp: [19, 5, PI / 2], fail: 'HE SAW YOU',
      enter(S) { S.g = spawn('locker', 'guard', 27, 9, [[18, 6], [27, 9]]); S.h = 0; },
      tick(S, api, dt) { const p = HP.game.player; if (!S.g.dead && S.g.state === 'combat') return 'reset'; if (p.hidden) S.h += dt; return S.h > 1.4 || S.g.dead; } },
    { id: 'fight', obj: 'Take cover and return fire', tip: 'Step out. COVER (Q) snaps you to the crates.', line: 'p6', at: [19, 9], cp: [18.6, 9, 0],
      enter(S) { S.es = alive(); let n = 0; while (S.es.length < 2) S.es.push(spawn('fight', 'guard', 27, 7 + (n++) * 2)); for (const e of S.es) { e.tut = 'fight'; hunt(e); } },
      tick(S, api) { const p = HP.game.player; if (!S.cov && (p.cover || S.es.some(e => e.dead))) { S.cov = 1; api.tip(HP.input.desktop ? 'Aim at the guard with the mouse and hold the left button to fire from cover.' : 'Drag AIM toward a guard. Keep the sight on him to peek and fire. Release to duck back.'); } return S.es.every(e => e.dead); } },
    { id: 'reload', obj: 'Reload', tip: 'RELOAD (R) between fights, never in the middle of one.', line: 'p7', at: [26, 8], cp: [18.6, 9, 0],
      enter() { const w = HP.game.player.w; if (w.ammo >= w.mag) w.ammo = Math.max(1, Math.floor(w.mag / 3)); if (w.reserve < w.mag) w.reserve = w.mag * 2; },
      tick(S) { const p = HP.game.player; S.r = S.r || p.reloadT > 0; return !!S.r; } },
    { id: 'roll', obj: 'Roll', tip: 'ROLL (Space) while moving. Nothing hits you mid-roll.', line: 'p8', at: [28, 9], cp: [25, 9, 0],
      tick() { const s = HP.game.player.state; return s === 'roll' || s === 'dive' || s === 'slide'; } },
    { id: 'flash', obj: 'Flash the count room', tip: 'Hold THROW (G) to aim a flashbang, release to throw it through the door.', line: 'p9', at: [29, 9], cp: [27, 9, 0],
      enter(S) { const p = HP.game.player; p.util.flash = Math.max(p.util.flash || 0, 2); p.utilSel = 'flash'; S.n = p.util.flash; S.es = [spawn('flash', 'guard', 33, 5, null, { face: PI / 2 }), spawn('flash', 'guard', 31, 10, null, { face: 0 }), spawn('flash', 'guard', 34, 10, null, { face: PI })]; },
      tick(S) { const p = HP.game.player; return p.util.flash < S.n || S.es.some(e => e.blind > 0) || S.es.every(e => e.dead); } },
    { id: 'clear', obj: 'Clear the count room', tip: 'Blind men cannot aim. Put them down.', at: [32, 6], cp: [27, 9, 0],
      enter(S) { S.es = alive(); if (!S.es.length) S.es = [spawn('clear', 'guard', 33, 5, null, { face: PI / 2 }), spawn('clear', 'guard', 31, 10, null, { face: 0 })]; for (const e of S.es) e.tut = 'clear'; },
      tick(S) { return S.es.every(e => e.dead); } },
    { id: 'office', obj: 'Find the skimmer in the back office', tip: 'The office is through the east door.', at: [37.5, 8], cp: [33, 6, 0],
      tick() { return near(37.5, 8, 66); } },
    { id: 'ambush', obj: 'Survive the second team', tip: 'They come through the count room. Use the door frame. ROLL if they rush you.', line: 'p10', at: [37.5, 8], cp: [38, 9, PI],
      enter(S) { S.es = [spawn('ambush', 'striker', 26, 8), spawn('ambush', 'guard', 27, 9), spawn('ambush', 'guard', 25, 7), spawn('ambush', 'striker', 26, 10)]; for (const e of S.es) hunt(e); HP.ui.banner('AMBUSH', 'The second team was sent before you were', '#ff4a3a', 2.6); HP.audio.play('alert'); },
      tick(S) { return S.es.filter(e => e.dead).length >= 2 || S.t > 16; } },
  ];

  HP.missions.prologue = {
    id: 'prologue', name: 'THE BURN', act: 'PROLOGUE', type: 'TUTORIAL', par: 300, art: 'c_keyart', noSeal: true, reserve: 0,
    brief: 'Three weeks ago. A counting house on Harrow Street, one man skimming from the Table, a routine cleaning. Dispatch talks you through the door.',
    intro: 'Harrow Street. 01:40 AM. Three weeks ago.',
    rain: 1, ambient: [0.2, 0.22, 0.3], outMul: [1.25], visAdd: [.04], base: ['#0b0e14'], levelNames: ['HARROW STREET'], grade: 'rgba(40,60,110,.14)',
    levels: [g.map(a => a.join(''))], start: { level: 0, ...c(2, 13), ang: -PI / 2 }, floors: { 0: ['wood', 'concrete', 'marble', 'carpet', 'roof'] }, links: [], anchors: [],
    lights: [
      [0, 2.5, 2.2, 4, '#ffa040', .6, 1], [0, 2.5, 11, 3.5, '#ffa040', .45, 1], [0, 14, 13.6, 4, '#ffa040', .4, 1], [0, 30, 13.6, 4, '#ffa040', .4, 1], [0, 42.5, 6, 4.5, '#cfe3ff', .65, 1, 1], [0, 42.5, 13, 3.5, '#ffa040', .5, 1],
      [0, 8.5, 10.4, 3.2, '#ffcf8a', .7, 1], [0, 13.8, 10, 3.2, '#e8f4ff', .7, 1], [0, 20, 6.4, 5, '#fff0d8', .95, 1], [0, 26.5, 7, 4, '#ffb35c', .6, 1], [0, 32.5, 7, 4.5, '#ffe6c0', .85, 1], [0, 37.8, 6.4, 3.4, '#ff5a40', .6, 1],
    ],
    props: [[0, 'crates', 7, 7, 2, 1, 0], [0, 'boxes', 9, 7, 1, 1, 0], [0, 'desk', 13, 11, 2, 1, 0], [0, 'crates', 20, 8, 1, 2, 0], [0, 'boxes', 20, 10, 1, 1, 0], [0, 'crates', 26, 5, 2, 1, 0], [0, 'dining', 32, 8, 2, 1, 0], [0, 'desk', 37, 5, 2, 1, 0], [0, 'crates', 43, 3, 1, 2, 0], [0, 'crates', 20, 14, 2, 1, 0]],
    decor: [[0, 'lampf', 36.6, 4.6]],
    objectives: [{ id: 'tut', text: 'Reach the service door', level: 0, ...c(3, 4), kind: 'mark' }, { id: 'exfil', text: 'Get out through the east alley', level: 0, ...c(42, 13), kind: 'zone', r: 1.6 * T, after: 'tut' }],
    bonus: [], events: [], power: [], emergency: [], cameras: [], lasers: [], alarms: [], pickups: [['medkit', 0, 27.5, 10.5], ['ammo', 0, 24.6, 4.6]],
    reinforce: { level: 0, ...c(42, 2), squad: ['guard', 'striker'], banner: ['SECOND TEAM', ''] },
    enemies: [],
    tutorial: { steps, hides: [{ level: 0, x: 21.5 * T, y: 4.5 * T - 12, ex: 21.5 * T, ey: 4.5 * T + 26, open: 0 }], endTip: 'Run for the east alley. Do not stop to fight.', endCp: [38, 9, 0] },
  };
})();
