// Training: nine short lesson missions (tr1..tr9), each a small hand-built room with two or three mechanics, run one step at
// a time by the prologue runner in js/story.js (HP.story.tut: obj, tip, at, cp, enter, tick, restart from the last step).
// Lessons are not in HP.CAMPAIGN, pay nothing, and are ticked off in HP.profile.train. Listed from the title (Training) and the safehouse.
'use strict';
(function () {
  const T = 48, PI = Math.PI, G = HP.game, U = HP.ui, F = HP.fx, EP = HP.Enemy.prototype;
  const $ = id => document.getElementById(id);
  const P = () => { const p = HP.profile; if (!p.train) p.train = {}; return p.train; };

  // ---------------- map building ----------------
  function grid(W, H, ch) { const g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill(ch)); const b = {
    g, fill(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; return b; },
    rect(x0, y0, x1, y1, c) { for (let x = x0; x <= x1; x++) { g[y0][x] = c; g[y1][x] = c; } for (let y = y0; y <= y1; y++) { g[y][x0] = c; g[y][x1] = c; } return b; },
    h(x0, x1, y, c) { for (let x = x0; x <= x1; x++) g[y][x] = c; return b; }, v(x, y0, y1, c) { for (let y = y0; y <= y1; y++) g[y][x] = c; return b; }, s(x, y, c) { g[y][x] = c; return b; },
    rows() { return g.map(a => a.join('')); } }; return b; }
  // a plain room: wall border, floor inside
  const room = (W, H, fl) => grid(W, H, fl || '.').rect(0, 0, W - 1, H - 1, '#');

  // ---------------- helpers for the steps ----------------
  const near = (tx, ty, r) => { const p = G.player; return HP.dist(p.x, p.y, (tx + .5) * T, (ty + .5) * T) < (r || 58); };
  const spawn = (type, tx, ty, o, lv) => { const e = new HP.Enemy(type, lv || 0, (tx + .5) * T, (ty + .5) * T, (o && o.patrol) || null, Object.assign({ hp: .6 }, o || {})); e.tut = 'tr'; e.nadeN = 0; e.flash = e.torch = false; G.enemies.push(e); try { HP.anim.preload(e.spr); } catch (er) { } return e; };
  const hunt = e => { const p = G.player; e.patrol = null; e.alertTo({ x: p.x, y: p.y, level: p.level }, true); return e; };
  const alive = () => G.enemies.filter(e => e.tut && !e.dead);
  const seen = S => (S.es || [S.g]).some(e => e && !e.dead && e.state === 'combat');
  const latch = (S, k, v) => (S[k] = S[k] || !!v);
  const hidden = e => G.bodies.some(b => (b.e === e || b.e0 === e) && (b.stash || b.tuck || G.lightAt(b.level, b.x, b.y) < .3));
  const give = (k, n) => { const p = G.player; p.util[k] = Math.max(p.util[k] || 0, n || 2); p.utilSel = k; return p.util[k]; };
  const feed = (t, c) => U.addFeed(t, c || '#8fd0ff');
  // a throwable step: the thing left the hand, then a moment for it to work
  const thrown = (S, dt, extra) => { if (S.launched) S.th = (S.th || 0) + dt; return (S.th || 0) > 2.2 || (S.th > 0 && extra); };
  const throwUtil = G.throwUtil;
  G.throwUtil = function (p, kind) {
    const t = HP.story.tut;
    if (G.mission && G.mission.id === 'tr6' && t.S && t.S.kind === kind) t.S.launched = true;
    return throwUtil.apply(this, arguments);
  };
  // fists or bullets: remember how each man went down
  { const k0 = EP.kill; EP.kill = function (o) { if (!this.dead && G.mission && G.mission.training) { this.trKo = !!(o && (o.ko || o.takedown)); this.trFin = !!(o && o.finisher); this.trHit = Object.assign({}, o, {
      cover: !!G.player.cover, flank: o && ('head' in o || o.takedown) && Number.isFinite(o.ang) && Math.cos(this.ang - o.ang - PI) < .25,
      blinded: this.blind > 0, staggered: this.stag > 0, hidden: this.state !== 'combat' }); } return k0.apply(this, arguments); }; }

  function mission(id, name, teach, map, steps, x) {
    const lv = map.levels.length, rep = v => new Array(lv).fill(v);
    return Object.assign({
      id, name, act: 'TRAINING', type: 'TRAINING', training: true, teach, par: 600, art: 'c_keyart', noSeal: true, reserve: 0, brief: teach, intro: 'Training · ' + name,
      rain: 0, ambient: [0.2, 0.22, 0.3], outMul: rep(1.25), visAdd: rep(.04), base: rep('#0b0e14'), levelNames: rep(name), grade: 'rgba(40,60,110,.1)',
      floors: { 0: ['wood', 'concrete', 'marble', 'carpet', 'roof'], 1: ['wood', 'concrete', 'marble', 'carpet', 'roof'] }, links: [], anchors: [], decor: [], bonus: [], events: [], power: [], emergency: [], cameras: [], lasers: [], alarms: [], pickups: [], enemies: [], props: [],
      objectives: [{ id: 'tut', text: '', level: 0, x: 0, y: 0, kind: 'mark' }],
      reinforce: { level: 0, x: 1.5 * T, y: 1.5 * T, squad: ['guard'], banner: ['', ''] },
    }, map, x || {}, { tutorial: { steps, hides: (x && x.hides) || [], endTip: '', endCp: steps[steps.length - 1].cp } });
  }
  const st = o => o;

  const M = HP.missions = HP.missions || {}, L = {};

  // ===== 1 BASICS: move, crouch and shadow, takedown from behind, hide the body =====
  { const b = room(26, 12).v(13, 0, 11, '#').s(13, 6, 'D').h(3, 5, 8, '=').h(20, 21, 9, '=');
    M.tr1 = mission('tr1', 'FIRST STEPS', 'Move, crouch in shadow, take a man down from behind, hide the body.', {
      levels: [b.rows()], start: { level: 0, x: 2.5 * T, y: 5.5 * T, ang: 0 },
      lights: [[0, 5, 3, 4.5, '#ffcf8a', .8, 1], [0, 19, 3, 3.5, '#e8f4ff', .55, 1]], props: [[0, 'crates', 3, 8, 3, 1, 0], [0, 'boxes', 20, 9, 2, 1, 0]],
      allowDisguise: false,
    }, [
      st({ obj: 'Walk to the door', pcTip: 'Move with WASD. Hold Shift while moving to sprint.', tip: 'MOVE with the left stick (WASD). Push it to the edge to SPRINT (hold Shift).', at: [12, 6], cp: [2, 5, 0], tick: () => near(12, 6, 70) }),
      st({ obj: 'Crouch in the shadow', tip: 'CROUCH (C) is quiet and small. In the dark corner a crouched man is near invisible.', at: [11, 10], cp: [11, 6, PI / 2],
        tick(S, a, dt) { const p = G.player; if (p.stance === 'crouch' && G.lightAt(0, p.x, p.y) < .35) S.h = (S.h || 0) + dt; else if (p.stance === 'crouch' && near(11, 10, 90)) a.tip('Further into the corner: the light still reaches you.'); return S.h > 1; } }),
      st({ obj: 'Take him down from behind', tip: 'Stay outside the pale vision cone. Crouch behind him and press MELEE (V). A takedown is silent and only knocks him out.', at: [18, 6], cp: [12, 6, 0], fail: 'HE SAW YOU',
        enter(S) { S.g = L.g1 = spawn('guard', 18, 6, { face: 0 }); }, tick(S) { if (seen(S)) return 'reset'; return S.g.dead ? (S.g.trHit.takedown || 'reset') : false; } }),
      st({ obj: 'Hide the body', tip: 'Search if prompted, then use ACT (E) to DRAG. Drop him in the locker, behind the low crates, or in the dark.', at: [22, 1], cp: [17, 6, 0],
        enter(S) { if (!L.g1 || !L.g1.dead) { L.g1 = spawn('guard', 18, 6, { face: 0 }); L.g1.kill({ takedown: true, silent: true, ang: 0 }); } S.g = L.g1; }, tick(S) { latch(S, 'carried', G.player.drag === S.g); return S.carried && !G.player.drag && hidden(S.g); } }),
    ], { hides: [{ level: 0, x: 22.5 * T, y: 1.5 * T - 12, ex: 22.5 * T, ey: 1.5 * T + 26, open: 0 }] });
  }

  // ===== 2 GUNS: shooting, cover, roll, a firefight, reload =====
  { const b = room(28, 12).v(10, 3, 8, '=').h(19, 20, 2, '=').h(19, 20, 9, '=');
    M.tr2 = mission('tr2', 'GUNPLAY', 'Try suppressed and loud fire, cover, rolling and reloading.', {
      levels: [b.rows()], start: { level: 0, x: 3.5 * T, y: 5.5 * T, ang: 0 }, lights: [[0, 5, 6, 5, '#ffe6c0', .8, 1], [0, 21, 6, 6, '#ffb35c', .7, 1]],
      props: [[0, 'crates', 10, 3, 1, 3, 0], [0, 'crates', 10, 6, 1, 3, 0]], pickups: [['ammo', 0, 4.5, 9.5]],
    }, [
      st({ obj: 'Shoot the man by the crates', pcTip: 'Aim with the mouse and hold the left button to fire. Unsuppressed shots are loud.', tip: 'Drag AIM toward the guard by the crates. Keep the sight on him to fire your suppressed pistol.', at: [15, 2], cp: [3, 5, 0], enter(S) { S.g = spawn('guard', 15, 2, { face: 0 }); }, tick: S => S.g.dead ? (S.g.trHit.silent && !S.g.trKo || 'reset') : false }),
      st({ obj: 'Take cover', pcTip: 'Press Q to take the marked cover. Hold a direction and press Q to switch positions.', tip: 'Tap COVER to take the marked position. Drag COVER toward the next position. The ring marks your landing and arrows mark the peek. Release to go or drag back to stay.', at: [9, 5], cp: [6, 5, 0], tick: () => !!G.player.cover }),
      st({ obj: 'Roll', tip: 'ROLL (Space) while moving. Nothing hits you mid-roll.', at: [6, 8], cp: [8, 5, 0], tick: S => latch(S, 'r', /roll|dive|slide/.test(G.player.state)) }),
      st({ obj: 'Win the firefight', tip: 'Swap to the loud SMG. Watch the brackets widen as you fire. Pause between bursts to tighten them.', at: [9, 5], cp: [8, 5, 0],
        enter(S) { S.shots = G.stats.shots; S.es = [hunt(spawn('guard', 23, 3)), hunt(spawn('guard', 23, 8))]; }, tick(S) { if (!G.player.w.suppressed && G.stats.shots > S.shots) S.loud = true; S.shots = G.stats.shots; return S.es.every(e => e.dead) && (S.loud || 'reset'); } }),
      st({ obj: 'Reload', tip: 'RELOAD (R) between fights, never in the middle of one.', at: [9, 5], cp: [8, 5, 0],
        enter() { const w = G.player.w; if (w.ammo >= w.mag) w.ammo = Math.max(1, Math.floor(w.mag / 3)); if (w.reserve < w.mag) w.reserve = w.mag * 2; }, tick: S => latch(S, 'r', G.player.reloadT > 0) }),
    ]);
  }

  // ===== 3 DEAD EYE and MELEE =====
  { const b = room(28, 12).h(8, 9, 3, '=').h(8, 9, 8, '=');
    M.tr3 = mission('tr3', 'DEAD EYE', 'DEAD EYE: tag, fire, cancel. Melee strikes and finishers. Fists knock out, bullets and finishers kill.', {
      levels: [b.rows()], start: { level: 0, x: 3.5 * T, y: 5.5 * T, ang: 0 }, lights: [[0, 6, 6, 5, '#ffe6c0', .75, 1], [0, 20, 6, 6, '#cfe3ff', .7, 1]],
    }, [
      st({ obj: 'Tag two men in DEAD EYE', pcTip: 'Press F to slow time. Click two guards to mark them.', tip: 'Press DEAD EYE (F): time slows. Tap (click) each man to TAG him. Focus drains while it is open.', at: [18, 6], cp: [4, 5, 0],
        enter(S) { G.player.focus = 100; S.es = [spawn('guard', 20, 3, { face: 0 }), spawn('guard', 21, 6, { face: 0 }), spawn('guard', 20, 9, { face: 0 })]; L.e3 = S.es; },
        tick(S) { const p = G.player; if (p.focus < 30 && !p.focusOn) p.focus = 100; return p.focusOn && (p.tags || []).length >= 2; } }),
      st({ obj: 'Cancel DEAD EYE', pcTip: 'Press Backspace to cancel the marks and recover focus.', tip: 'Press DEAD EYE (F) again to CANCEL. The tags drop and most of the focus comes back.', at: [18, 6], cp: [4, 5, 0],
        tick(S) { const p = G.player; latch(S, 'w', p.focusOn); return S.w && !p.focusOn; } }),
      st({ obj: 'DEAD EYE all three', pcTip: 'Press F, click each of the three guards, then press F again to execute the marks.', tip: 'Tap DEAD EYE, mark all three guards, then tap SHOOT. Each mark gets one round.', at: [18, 6], cp: [4, 5, 0],
        enter(S) { G.player.focus = 100; S.es = (L.e3 || []).filter(e => !e.dead); if (!S.es.length) S.es = [spawn('guard', 20, 3, { face: 0 }), spawn('guard', 21, 6, { face: 0 })]; }, tick: S => S.es.every(e => e.dead) }),
      st({ obj: 'Knock him out with your fists', tip: 'MELEE (V) is instant: strike, strike again for a combo. A beaten man is KNOCKED OUT, not dead.', at: [15, 6], cp: [10, 6, 0], fail: 'THAT KILLED HIM',
        enter(S) { S.g = hunt(spawn('guard', 15, 6, { hp: .35 })); }, tick: S => S.g.dead ? (S.g.trKo ? true : 'reset') : false }),
      st({ obj: 'FINISH a reeling man', tip: 'Hurt him (a shot or a strike) until he reels, then MELEE close: a FINISHER. Finishers kill and refill focus.', at: [15, 6], cp: [10, 6, 0], fail: 'NO FINISHER',
        enter(S) { S.g = hunt(spawn('guard', 16, 6)); }, tick: S => S.g.dead ? (S.g.trFin ? true : 'reset') : false }),
      st({ obj: 'One with fists, one with a gun', tip: 'Knock out the man on the LEFT with MELEE, SHOOT the one on the RIGHT. Knocked out men can wake if found; dead men stay down.', at: [16, 6], cp: [10, 6, 0], fail: 'WRONG WAY ROUND',
        enter(S) { S.a = spawn('guard', 15, 3, { face: -PI / 2 }); S.b = spawn('guard', 15, 9, { face: PI / 2 }); },
        tick(S) { if ((S.a.dead && !S.a.trKo) || (S.b.dead && S.b.trKo)) return 'reset'; return S.a.dead && S.b.dead; } }),
    ]);
  }

  // ===== 4 SECURITY: panels, cameras, tripwires, the shout and the radio =====
  { const b = room(30, 14).v(11, 0, 13, '#').s(11, 6, 'D').v(19, 0, 13, '#').s(19, 6, 'D').h(14, 15, 9, '=');
    M.tr4 = mission('tr4', 'SECURITY', 'Alarm panels (all must be cut), cameras, tripwires, and the guard who shouts first and radios after.', {
      levels: [b.rows()], start: { level: 0, x: 2.5 * T, y: 6.5 * T, ang: 0 },
      lights: [[0, 5, 6, 5, '#ffe6c0', .7, 1], [0, 15, 3, 4, '#cfe3ff', .6, 1], [0, 25, 6, 5, '#ffb35c', .6, 1]],
      alarms: [{ level: 0, x: 3.5 * T, y: 1.4 * T }, { level: 0, x: 8.5 * T, y: 12.6 * T }], cameras: [[0, 15.5, 1.2, PI / 2, .8]], lasers: [[0, 22.5, 1, 22.5, 13, 4.4]],
    }, [
      st({ obj: 'Cut both alarm panels', tip: 'Stand at a red PANEL and press ACT (E). One live panel is enough to ring the whole building: cut them ALL.', at: [3, 1], cp: [2, 6, 0],
        tick(S) { const n = G.panels.filter(p => !p.dead).length; if (S.n != null && n < S.n && n) feed('1 PANEL LEFT  the alarm still works while any panel lives', '#ff9a80'); S.n = n; if (n === 1) { const pn = G.panels.find(p => !p.dead); Object.assign(G.mission.objectives[0], {x:pn.x,y:pn.y}); } return n === 0; } }),
      st({ obj: 'Cross under the camera', tip: 'The CAMERA sweeps. Move while its cone looks away. Shooting it out works but is loud.', at: [15, 11], cp: [10, 6, 0], fail: 'THE CAMERA HAS YOU',
        tick() { if (G.cams.some(c => !c.dead && c.det > .9)) return 'reset'; return near(15, 11, 70); } }),
      st({ obj: 'Pass the tripwire', tip: 'A TRIPWIRE blinks on and off. Watch the beam and cross while it is dark.', at: [26, 6], cp: [18, 6, 0], fail: 'TRIPPED',
        enter(S) { S.h = G.lasers.reduce((s, l) => s + (l.hit || 0), 0); }, tick(S) { const h = G.lasers.reduce((s, l) => s + (l.hit || 0), 0); if (h > S.h + .01) return 'reset'; return near(26, 6, 70); } }),
      st({ obj: 'Drop him before he radios', tip: 'He has seen you. He SHOUTS first, then the ring over his head closes on his RADIO. Drop, flash or stagger him before it does.', at: [26, 11], cp: [24, 4, PI / 2], fail: 'HE GOT ON THE RADIO',
        enter(S) { S.g = spawn('guard', 26, 11, { face: -PI / 2 }); S.began = G.time; G.gd.rattled = true; G.gd.radioAt = -100; S.g.spot(); },
        tick(S) { if (G.gd.radioAt >= S.began) return 'reset'; if (S.g.dead) return true; latch(S, 'c', S.g.gdCall0 > 0); return S.c && !(S.g.gdCall0 > 0) ? 'reset' : false; } }),
      st({ obj: 'Open the sealed exit', tip: 'During an alarm, exfil is sealed for 45 seconds. Cut the reset panel beside this exit and step onto the marker.', at: [27, 3], cp: [25, 8, 0],
        enter() { const pn = G.panels[0]; pn.x = 27.5*T; pn.y = 2.4*T; pn.dead = false; spawn('guard', 3, 6, {face: PI}); G.raiseAlarm(); },
        tick: () => (!G.alarm.on || G.alarm.t >= 45) && near(27, 3, 66) }),
    ]);
  }

  // ===== 5 LIGHTS: lamps, the breaker, torches, the generator =====
  { const b = room(30, 14).v(15, 0, 13, '#').s(15, 7, 'D').h(6, 7, 10, '=').h(21, 22, 4, '=');
    M.tr5 = mission('tr5', 'LIGHTS OUT', 'Shoot out lamps, pull the breaker, beat a torch in the dark, kill the backup generator.', {
      levels: [b.rows()], start: { level: 0, x: 2.5 * T, y: 7.5 * T, ang: 0 },
      lights: [[0, 8, 4, 4.5, '#fff0d8', .95, 1], [0, 4, 11, 3.5, '#ffcf8a', .6, 1], [0, 22, 7, 6, '#ffe6c0', .8, 1], [0, 27, 11, 3.5, '#ffb35c', .6, 1]],
      power: [{ level: 0, x: 12.5 * T, y: 1.14 * T, sx: 12.5 * T, sy: 1.6 * T }], generator: { level: 0, x: 27 * T, y: 2.4 * T }, cameras: [[0, 28.5, 12.6, -PI * .75, .5]],
    }, [
      st({ obj: 'Shoot out the lamp', pcTip: 'Click the bright lamp to shoot it out. Darkness is your cover.', tip: 'Tap the bright LAMP to shoot it out (click it). Darkness is your cover.', at: [8, 4], cp: [3, 7, 0],
        tick() { const l = G.levels[0].lights.find(l => Math.abs(l.x - 8 * T) < 2 && Math.abs(l.y - 4 * T) < 2); return !l || !l.on; } }),
      st({ obj: 'Pull the breaker', tip: 'At the BREAKER press ACT (E). The building goes dark: without a torch they cannot see you. Someone will come to fix it.', at: [12, 1], cp: [9, 6, 0], tick: () => !G.power.on }),
      st({ obj: 'Slip past the torch', tip: 'He carries a TORCH: in the dark, only its beam finds you. Stay out of it and reach the far corner.', at: [27, 11], cp: [14, 7, 0], fail: 'THE TORCH FOUND YOU',
        enter(S) { if (G.power.on) try { G.cutPower(null); } catch (e) { } S.g = spawn('guard', 22, 9, { patrol: [[18, 9], [26, 9], [26, 5]] }); S.g.flash = S.g.torch = true; }, tick: S => seen(S) ? 'reset' : near(27, 11, 70) }),
      st({ obj: 'Sabotage the backup generator', tip: 'The BACKUP GENERATOR keeps cameras, tripwires and the alarm alive in a blackout. ACT (E) on it to SABOTAGE.', at: [27, 2], cp: [26, 9, -PI / 2], tick: () => G.power.gen && G.power.gen.dead }),
    ]);
  }

  // ===== 6 THROWABLES =====
  { const b = room(30, 14).v(14, 0, 13, '#').s(14, 4, 'D').s(14, 10, 'D').h(20, 21, 7, '=');
    const two = S => { S.es = alive(); while (S.es.length < 2) S.es.push(spawn('guard', 19 + S.es.length * 4, 5 + S.es.length * 3, { face: PI })); };
    const T6 = (k, obj, tip, ok) => st({ obj, tip, at: [14, k === 'coin' ? 10 : 4], cp: [7, 7, 0], enter(S) { two(S); S.kind = k; give(k); }, tick: (S, a, dt) => thrown(S, dt, ok && ok(S)) });
    M.tr6 = mission('tr6', 'THROWN', 'Flashbang, frag, smoke, sleep gas and the coin: what each one does and when.', {
      levels: [b.rows()], start: { level: 0, x: 3.5 * T, y: 7.5 * T, ang: 0 }, lights: [[0, 7, 7, 5, '#ffe6c0', .7, 1], [0, 21, 4, 4, '#cfe3ff', .7, 1], [0, 22, 11, 4, '#ffb35c', .6, 1]],
    }, [
      T6('flash', 'Flash the room', 'Hold THROW (G) to aim, release to throw. A FLASHBANG blinds everyone it sees: blind men cannot aim.', S => S.es.some(e => e.blind > 0)),
      T6('frag', 'Throw a frag', 'A FRAG kills what is close and is heard by everyone. Cycle utility (Tab, or 1-4) to pick it.', S => S.es.some(e => e.dead)),
      T6('smoke', 'Throw smoke', 'SMOKE blocks sight lines. Throw it into a lit lane and cross inside the cloud.'),
      T6('gas', 'Throw sleep gas', 'SLEEP GAS puts a room to sleep, quietly. Men who sleep count as knocked out, not killed.', S => S.es.some(e => e.dead)),
      T6('coin', 'Pull a man with a coin', 'A COIN makes a sound where it lands. He walks over to look: slip behind him.', S => S.es.some(e => e.state === 'investigate' || e.state === 'suspicious')),
    ]);
  }

  // ===== 7 VERTICAL: perch, hang, drop, windows, vents =====
  { const W = 24, H = 16, roof = grid(W, H, ' ').fill(4, 3, 15, 11, 'o').s(12, 5, '#'), gr = grid(W, H, 'a').rect(0, 0, W - 1, H - 1, '#').rect(4, 3, 15, 11, '#').fill(5, 4, 14, 10, '.').v(10, 4, 10, '#').s(4, 7, 'g').s(15, 9, 'D');
    M.tr7 = mission('tr7', 'HIGH AND LOW', 'Perch on tall furniture, hang off a ledge, drop or rappel, break in through a window, crawl a vent.', {
      levels: [gr.rows(), roof.rows()], start: { level: 1, x: 7.5 * T, y: 7.5 * T, ang: 0 },
      lights: [[1, 9, 7, 5, '#cfe3ff', .6, 1], [0, 2, 7, 4, '#ffa040', .6, 1], [0, 7, 7, 3.5, '#ffe6c0', .6, 1], [0, 12, 7, 3.5, '#ffb35c', .6, 1], [0, 19, 9, 4, '#ffa040', .5, 1]],
      props: [[1, 'crates', 12, 5, 1, 1, 0]],
    }, [
      st({ obj: 'Climb up and PERCH', tip: 'Crouch against the marked crate, then press ACT (E) to CLIMB and PERCH. You see over it, but men can see and shoot you up there.', at: [12, 5], cp: [8, 7, 0], enter() { G.mission.objectives[0].level = 1; }, tick: S => latch(S, 'p', G.player.state === 'perch') }),
      st({ obj: 'Drop onto the lookout', tip: 'On the crate, wait for DROP ON HIM, then press MELEE.', at: [12, 6], cp: [11, 5, 0],
        enter(S) { S.g = spawn('guard', 12, 6, { face: PI / 2 }, 1); }, tick(S) { latch(S, 'drop', G.player.state === 'mvdk'); return S.g.dead ? (S.drop || 'reset') : false; } }),
      st({ obj: 'Hang off the roof edge', tip: 'Walk to the roof edge and press ACT (E) to HANG. Move sideways along it until you can see the street below.', at: [4, 7], cp: [7, 7, PI], tick: () => G.player.state === 'ledge' && G.player.mvm.land && G.player.mvm.sh >= 25 }),
      st({ obj: 'Rappel to the street', pcTip: 'Hang above the street. Release WASD and press E for a quiet rope descent.', tip: 'Hang above the street. Release the stick, then press ACT for a quiet rope descent.', at: [3, 7], cp: [5, 7, PI],
        tick(S) { const p = G.player; latch(S, 'roped', p.state === 'rappel'); return p.level === 0 && p.state === 'normal' && (S.roped || 'reset'); } }),
      st({ obj: 'Climb the rope', tip: 'Use CLIMB ROPE at the foot of the line. The rope stays for the return trip.', at: [3, 7], cp: [3, 7, 0],
        enter() { const a = G.mvS.ropes[0], o = G.mission.objectives[0]; o.level = 0; if (a) { o.x=a.land.x; o.y=a.land.y; } }, tick: () => G.player.level === 1 && G.player.state === 'normal' }),
      st({ obj: 'Drop to the street', pcTip: 'Hang clear of the rope. Move away from the roof with WASD and press E to drop.', tip: 'Hang a few steps clear of the rope. Hold the stick away from the roof and press ACT to drop.', at: [4, 9], cp: [5, 9, PI],
        enter() { G.mission.objectives[0].level = 1; }, tick(S) { const p = G.player; latch(S, 'dropped', p.state === 'mvdrop'); return p.level === 0 && p.state === 'normal' && (S.dropped || 'reset'); } }),
      st({ obj: 'Go in through the window', tip: 'At the WINDOW press ACT (E): BREAK IN fast and loud, or CUT the glass slowly and quietly.', at: [3, 7], cp: [2, 7, 0], enter() { G.mission.objectives[0].level = 0; },
        tick: S => latch(S, 'w', /mvbreak|mvthru|mvcut/.test(G.player.state)) || !G.levels[0].P(4, 7).glass }),
      st({ obj: 'Crawl through the vent', tip: 'A floor VENT joins two rooms under the patrols. Stand on it and press ACT (E).', at: [7, 7], cp: [6, 7, 0],
        enter(S) { const v = ((G.s2 && G.s2.vents) || []).filter(q => q.level === 0); if (v[0]) { const o = G.mission.objectives[0]; o.x = v[0].x; o.y = v[0].y; }  },
        tick(S) { if (G.player.s2vent) S.exit = G.player.s2vent.to;
          return S.exit && !G.player.s2vent && S.exit.use && HP.dist(G.player.x, G.player.y, S.exit.x, S.exit.y) < 40; } }),
    ]);
  }

  // ===== 8 GUARD TYPES: one arena each =====
  {
    const types = HP.GTYPE;
    const kinds = Object.keys(types).filter(k => !types[k].post);   // a post (the security operator) is a job, not a type to drill against
    // Each booth is its own floor. Reaching the next booth resets only the drill equipment.
    const arenas = kinds.map((kind, n) => {
      const b = room(23, 13).h(6, 8, 4, '=').h(6, 8, 8, '=');
      if (kind === 'rifle' || kind === 'hunter') b.v(11, 4, 8, '#');
      else if (kind === 'sniper' || kind === 'boss') b.h(10, 12, 6, '=');
      else b.s(12, n % 2 ? 4 : 8, '=');
      return b.rows();
    });
    const counters = {
      guard: s => s.hit.takedown || (s.hit.silent && s.hit.head),
      rifle: s => s.crossed,
      heavy: s => s.hit.flank || s.hit.blinded || s.hit.finisher,
      shield: s => s.hit.flank || s.hit.blinded || s.hit.staggered || s.hit.finisher,
      striker: s => s.hit.cover,
      officer: s => !(G.gd.radioAt >= s.began),
      sniper: s => s.crossed,
      medic: s => !s.partner.dead && !s.g.healN,
      hunter: s => s.crossed,
      droneop: s => s.g.dead || (s.g.drone && s.g.drone.dead),
      handler: s => s.dog.mourn && !s.dog.dead,
      dog: s => s.dog.mourn && !s.dog.dead || near(19, 10, 48) && !s.dog.dead && !s.dog.seen,
      boss: s => s.counterHit || s.hit.blinded || s.hit.flank || s.hit.cover && s.focusShot
    };
    const shadowExit = () => near(19, 10, 2*T);
    const steps = kinds.map((k, i) => {
      const type = types[k];
      const escape = ['rifle','sniper','hunter','dog'].includes(k);
      const task = { rifle:'Break the rifleman’s sight line', sniper:'Cross the marksman’s lane', hunter:'Lose the hunter', dog:'Pass the hound' };
      return { obj: task[k] || 'Counter the ' + type.n, tip: type.how,
        at: escape ? [19, 10] : [16, 6], cp: [3, 6, 0], fail: 'TRY THE COUNTER',
        enter(S) {
          const p = G.player;
          G.enemies = G.enemies.filter(e => !e.tut);
          G.bodies = G.bodies.filter(b => !(b.e || b.e0 || {}).tut);
          G.bullets.length = 0;
          p.leaveCover(); if (p.focusOn) p.endFocus(true); p.execSeq = null;
          p.state = 'normal'; p.victim = null; p.drag = null; p.hostage = null; p.invuln = 1;
          p.level = i; p.x = 3.5*T; p.y = 6.5*T; p.hp = p.maxHp; p.focus = 100;
          p.w.ammo = p.w.mag; p.w.reserve = p.w.mag*4; give('flash', 3);
          G.gd.radioAt = -100; G.alarm.on = false; G.alert = 0; G.cautionT = 0;
          G.mission.objectives[0].level = i;
          S.began = G.time;
          S.g = spawn(k === 'dog' ? 'handler' : k, 16, 6, { face: k === 'guard' ? 0 : PI, hp: k === 'boss' ? .3 : .6 }, i);
          S.previousHp = S.g.hp;
          if (k === 'handler' || k === 'dog') {
            S.dog = spawn('dog', 16, 8, { face: PI }, i);
            S.dog.handler = S.g; S.g.dog = S.dog;
          }
          if (k === 'medic') S.partner = spawn('guard', 18, 6, { face: 0 }, i);
          if (k === 'striker') hunt(S.g);
          if (k === 'hunter') S.g.alertTo({x:p.x, y:p.y, level:i}, true);
          feed(type.n + '  ' + type.how, type.col);
        },
        tick(S) {
          const p = G.player, g = S.g;
          if (!g.dead) {
            const sees = G.levels[p.level].los(g.x, g.y, p.x, p.y);
            if (k === 'rifle' || k === 'hunter') {
              if (sees && g.canSee(p, G.levels[p.level]) > 0) S.seen = true;
              if (S.seen && !sees) S.crossed = true;
            } else if (k === 'sniper' && (p.cover || shadowExit() && p.light < .3)) S.crossed = true;
            if (p.focusOn || p.execSeq) S.focusShot = true;
            if (k === 'boss' && g.hp < S.previousHp && (g.blind > 0 || p.cover && S.focusShot)) S.counterHit = true;
            S.previousHp = g.hp;
          }
          S.hit = g.trHit || {};
          if (k === 'dog' || k === 'droneop') return !!counters[k](S);
          if (escape) return S.crossed && shadowExit() || (g.dead ? 'reset' : false);
          if (k === 'medic' && S.partner.dead) return 'reset';
          if (k === 'officer' && G.gd.radioAt >= S.began) return 'reset';
          return g.dead ? (counters[k](S) || 'reset') : false;
        } };
    });
    M.tr8 = mission('tr8', 'KNOW THEM', 'Enter a separate arena for each badge. Use its listed counter to move on.', {
      levels: arenas, start: { level: 0, x: 3.5*T, y: 6.5*T, ang: 0 },
      lights: kinds.flatMap((k, i) => [[i, 15, 6, 5, '#cfe3ff', .6, 1], [i, 5, 4, 3, '#ffe6c0', .6, 1]])
    }, steps);
  }

  // ===== 9 THE APPROACH: ghost, knockout, hunter, rampage, going quiet, disguise, objectives, a running target =====
  { const b = room(32, 14).v(12, 0, 13, '#').s(12, 4, 'D').s(12, 10, 'D').v(22, 0, 13, '#').s(22, 7, 'D').h(5, 6, 10, '=').h(16, 17, 3, '=').h(26, 27, 10, '=');
    const tier = (n, c, why) => { F.text(G.player.x, G.player.y - 60, n, c, G.player.level, true); feed(n + '  ' + why, c); };
    M.tr9 = mission('tr9', 'THE APPROACH', 'GHOST > KNOCKOUT > HUNTER > RAMPAGE, going quiet again, disguises, objective kinds, a target who runs.', {
      levels: [b.rows()], start: { level: 0, x: 2.5 * T, y: 7.5 * T, ang: 0 },
      lights: [[0, 6, 4, 4, '#ffe6c0', .7, 1], [0, 17, 7, 5, '#cfe3ff', .6, 1], [0, 27, 4, 4, '#ffb35c', .65, 1], [0, 30, 12, 3, '#7fe0a0', .5, 1]],
    }, [
      st({ obj: 'Reach the middle room unseen', tip: 'Every contract starts as a GHOST: nobody touched but the target, never seen. Pays best. Wait for his back.', at: [16, 7], cp: [3, 7, 0], fail: 'SEEN',
        enter(S) { tier('GHOST', '#7fd0a0', 'never seen, nobody touched'); S.g = spawn('guard', 8, 7, { patrol: [[8, 3], [8, 11]] }); }, tick: S => seen(S) ? 'reset' : near(16, 7, 80) }),
      st({ obj: 'Knock a man out', tip: 'Touch a guard and you drop to KNOCKOUT: hands only. Takedowns and fists knock out; bullets and finishers kill.', at: [19, 11], cp: [16, 7, 0], fail: 'THAT KILLED HIM',
        enter(S) { S.g = L.k9 = spawn('guard', 19, 11, { face: PI / 2 }); }, tick: S => S.g.dead ? (S.g.trKo ? (tier('KNOCKOUT', '#8fd0ff', 'a guard was touched'), true) : 'reset') : false }),
      st({ obj: 'Kill one, quietly', tip: 'A dead guard makes you a HUNTER: one at a time, no alarm. Hide the evidence and silence every witness to return to GHOST.', at: [19, 3], cp: [16, 7, 0], fail: 'HE GOT AWAY',
        enter(S) { S.g = L.h9 = spawn('guard', 19, 2, { face: -PI / 2 }); }, tick: S => S.g.dead ? (S.g.trKo || !S.g.trHit.silent ? 'reset' : (tier('HUNTER', '#ffd060', 'a guard is dead'), true)) : false }),
      st({ obj: 'Go quiet again', tip: 'To go QUIET again: no living witness, no body left in the light, and the building settled. Hide him and wait.', at: [16, 7], cp: [18, 4, 0],
        enter(S) { if (!L.h9 || !L.h9.dead) { L.h9 = spawn('guard', 19, 2); L.h9.kill({ ang: 0 }); } S.g = L.h9; S.q = 0; },
        tick(S, a, dt) { if (G.bodies.every(b => hidden(b.e || b.e0)) && !G.enemies.some(e => !e.dead && e.gknow) && !G.alarm.on && G.alert === 0) S.q += dt; else S.q = 0; return S.q > 2.5; } }),
      st({ obj: 'Take his uniform', tip: 'Search a quiet knockout, then crouch beside him and use DISGUISE. Guards ignore you at a distance; up close, or in a fight, the cover is blown.', at: [19, 11], cp: [16, 7, 0],
        enter(S) { if (!L.k9 || !L.k9.dead || L.k9.gdStash) { L.k9 = spawn('guard', 19, 11); L.k9.kill({ takedown: true, silent: true, ang: 0 }); } }, tick: () => !!G.player.disguised }),
      st({ obj: 'Question the surrendered guard', tip: 'Use ACT beside the kneeling guard. His intel shows patrol routes. An officer can give you access to locked objectives.', at: [17, 8], cp: [16, 7, 0],
        enter(S) { S.g = spawn('officer', 17, 8, { face: PI }); S.g.setState('gdsurr'); S.g.gdSurr = true; },
        tick: S => S.g.talked || (S.g.dead ? 'reset' : false) }),
      st({ obj: 'Pick up the ledger', tip: 'Objectives come in kinds: KILL a man, PICK UP a thing, REACH a place, and a ZONE to get out. Use ACT at the ledger.', at: [28, 3], cp: [21, 7, 0],
        enter() { Object.assign(G.mission.objectives[0], {kind:'pickup', verb:'TAKE LEDGER', label:'LEDGER'}); },
        tick() { if (!G.obj.tut.done) return false; G.obj.tut.done = false; G.mission.objectives[0].kind = 'mark'; return true; } }),
      st({ obj: 'Stop the running target', tip: 'Some targets RUN for their car when shooting starts. Cut him off before he reaches the green light.', at: [30, 12], cp: [24, 4, PI / 2], fail: 'HE GOT AWAY',
        enter(S) { S.g = spawn('guard', 25, 7, { hp: .5 }); S.g.fleeTo = { x: 30.5 * T, y: 12.5 * T }; try { S.g.setState('flee'); } catch (e) { } feed('TARGET RUNNING  he heads for his car', '#ff6a5a'); },
        tick(S) { const g = S.g; if (g.dead) return true; if (g.state !== 'flee' && !(g.stag > 0)) try { g.setState('flee'); } catch (e) { } return HP.dist(g.x, g.y, g.fleeTo.x, g.fleeTo.y) < 60 ? 'reset' : false; } }),
      st({ obj: 'Survive the RAMPAGE', tip: 'Alarm up or an open firefight is RAMPAGE: pays least, finish it standing. Hold COVER, DEAD EYE them as they bunch.', at: [26, 10], cp: [26, 11, -PI / 2],
        enter(S) { G.player.disguised = false; tier('RAMPAGE', '#ff6a5a', 'open firefight'); G.player.focus = 100; const pn = { level: 0, x: 28.5*T, y: 2.5*T, dead: false }; G.panels.push(pn); G.raiseAlarm();
          S.es = [hunt(spawn('guard', 24, 3)), hunt(spawn('striker', 28, 3))]; S.es.forEach(e => e.reinforce = true); feed('KILL SQUAD  two reinforcements at the east entrance', '#ff9a80'); }, tick: S => S.es.every(e => e.dead) }),
    ]);
  }

  // These two grates are placed on opposite sides of the interior partition.
  const levelStart = G.start;
  G.start = function (m) {
    levelStart(m);
    if (m.id !== 'tr7') return;
    const a = { level: 0, x: 7.5*T, y: 7.5*T, use: 0 };
    const b = { level: 0, x: 12.5*T, y: 7.5*T, use: 0 };
    a.o = b; b.o = a; G.s2.vents = [a, b];
  };

  // Returning to the entrance mat resets the targets. The player decides which
  // drill to repeat and can leave through Pause at any time.
  {
    const b = room(29, 19).v(13, 1, 17, '#').s(13, 5, 'D').s(13, 14, 'D')
      .h(1, 27, 9, '#').s(5, 9, 'D').s(23, 9, 'D').v(18, 3, 5, '=').h(20, 22, 15, '=');
    const locker = { level: 0, x: 25.5*T, y: 16.5*T, ex: 25.5*T, ey: 15.9*T, open: 0 };
    function resetRange() {
      const p = G.player;
      G.enemies = G.enemies.filter(e => !e.tut);
      G.bodies = []; G.bullets.length = 0;
      G.pickups = G.pickups.filter(v => !v.data);
      G.hides = [Object.assign({}, locker)];
      G.gd.q.length = 0; p.focus = 100; p.hp = p.maxHp; p.w.ammo = p.w.mag; p.w.reserve = p.w.mag*4;
      for (const [x, y] of [[23, 3],[24, 6],[22, 13]]) {
        const target = spawn('guard', x, y, { face: 0, hp: .45 });
        target.rangeTarget = true;
      }
    }
    M.range = mission('range', 'PRACTICE RANGE', 'Practice cover and Dead Eye in the north bay. Practice takedowns and body hiding in the south bay.', {
      levels: [b.rows()], start: { level: 0, x: 5.5*T, y: 5.5*T, ang: 0 },
      lights: [[0, 5, 5, 4, '#7fe0a0', .7, 1], [0, 23, 4, 5, '#cfe3ff', .85, 1], [0, 22, 13, 4, '#ffa067', .55, 1]],
      props: [[0, 'crates', 18, 3, 1, 3, 0], [0, 'boxes', 20, 15, 3, 1, 0]]
    }, [{ obj: 'Practice freely · return to the green mat to reset', at: [5, 5], cp: [5, 5, 0],
      tip: 'North bay: practice aiming and Dead Eye. South bay: use melee and hide a body. Pause to leave.',
      enter: resetRange,
      tick(S) {
        if (!near(5, 5, 3*T)) S.away = true;
        if (S.away && near(5, 5, .9*T) && !G.player.drag) { resetRange(); S.away = false; feed('RANGE RESET  targets, ammo and focus restored'); }
        return false;
      }
    }], { hides: [locker] });
    const see = EP.canSee;
    EP.canSee = function () { return this.rangeTarget ? 0 : see.apply(this, arguments); };
    const alert = EP.alertTo;
    EP.alertTo = function () { if (!this.rangeTarget) return alert.apply(this, arguments); };
    const spot = EP.spot;
    EP.spot = function () { if (!this.rangeTarget) return spot.apply(this, arguments); };
  }

  const LIST = ['tr1', 'tr2', 'tr3', 'tr4', 'tr5', 'tr6', 'tr7', 'tr8', 'tr9'];
  HP.TRAINING = LIST;

  // ---------------- running a lesson ----------------
  const Tut = () => HP.story && HP.story.tut;
  const isTr = id => !!(HP.missions[id] && HP.missions[id].training);
  let prev = null, session = null;
  // Other systems retain references to HP.profile. Preserve that identity and
  // withhold campaign saves while a practice inventory is active.
  const save = HP.save;
  HP.save = function (key, value) {
    if (session && (key === 'profile' || key === 'resume')) return;
    return save.apply(this, arguments);
  };
  function start(id) {
    if (!isTr(id)) return;
    if (U.screen === 'safe') from = 'safe';
    const P0 = HP.profile; if (!isTr(P0.mission) && P0.mission !== 'prologue') prev = P0.mission || 'tower'; const t = Tut(); if (t) t.prev = prev || 'tower';
    if (!session) session = JSON.parse(JSON.stringify(P0));
    P0.mission = id; HP.go('play');
  }
  function leave(completed) {
    const t = Tut(); if (t) t.on = false;
    U.tip = null;
    if (session) {
      const profile = HP.profile;
      for (const key of Object.keys(profile)) delete profile[key];
      Object.assign(profile, session);
      session = null;
    } else HP.profile.mission = prev || 'tower';
    if (completed) P()[completed] = 1;
    HP.saveProfile();
  }
  HP.training = { start, list: LIST };
  const show = U.show;
  U.show = function (name) {
    show.apply(this, arguments);
    if (name !== 'pause') return;
    const button = $('ps-skiptut');
    if (button) button.textContent = G.mission?.returnBrief ? 'Leave rehearsal' : G.mission?.training ? 'Leave training' : 'Skip tutorial';
  };
  const retry = Tut().fail;
  Tut().fail = function () {
    if (G.mission && G.mission.id === 'tr7') {
      const roof = [0,1,2,3,5].includes(this.i);
      G.player.level = roof ? 1 : 0; G.player.z = 0; G.player.mvm = null; G.player.vaulting = false;
    }
    return retry.apply(this, arguments);
  };
  { const st0 = G.start; G.start = m => { st0(m); if (m.training && Tut()) { const p = G.player;
      if (m.id !== 'range') { p.weapons = ['pistol', 'smg'].map(id => p.tune(HP.makeWeapon(id, 0))); p.wi = 0; }
      m.objectives[0].kind = 'mark'; m.objectives[0].level = m.start.level; Tut().begin(); Tut().said.p11 = 1; } }; }
  { const us0 = G.updateSecurity; G.updateSecurity = dt => { us0(dt); const t = Tut(); if (G.mission && G.mission.training && t && t.on && t.over && !G.done) { G.player.coins = 0; HP.endMission(true); U.banner('LESSON DONE', G.mission.name, '#7fe0a0', 2.2); } }; }
  { const res0 = U.results; U.results = function (win) { if (G.mission && G.mission.training) { leave(win && Tut().over ? G.mission.id : null); HP.go('training'); return; } return res0.apply(this, arguments); }; }
  { const ax = HP.addXP; HP.addXP = function () { if (G.mission && G.mission.training && !G.done) return; return ax.apply(this, arguments); }; }

  // ---------------- the TRAINING list ----------------
  function listHTML() {
    const completed = P(), count = LIST.filter(id => completed[id]).length;
    const next = LIST.find(id => !completed[id]);
    const lessons = LIST.map((id, i) => {
      const mission = HP.missions[id];
      const state = completed[id] ? 'Completed · replay' : id === next ? 'Up next' : '';
      return `<button class="sf-card can lesson-card" data-train="${id}" ${id === next ? 'aria-current="step"' : ''}>
        <span class="lesson-meta">Lesson ${i + 1}${state ? ' · ' + state : ''}</span>
        <b>${mission.name}</b><em>${mission.teach}</em></button>`;
    }).join('');
    return `<div class="lesson-progress"><span>${count} of ${LIST.length} lessons complete</span>
      <progress max="${LIST.length}" value="${count}" aria-label="Course completion"></progress></div>
      <div class="lesson-grid">${lessons}</div>
      <button class="sf-card can lesson-card" data-train="range"><b>Practice range</b>
      <em>Rehearse cover, Dead Eye and takedowns. Return to the green mat to reset.</em></button>`;
  }
  { const d = document.createElement('div'); d.id = 'scr-training'; d.className = 'screen scr-x';
    d.innerHTML = '<header class="ox-top"><h2>Training</h2><button class="primary" id="tr-exit" data-go="trainback">Done</button></header><div id="tr-body"></div>';
    document.body.insertBefore(d, $('rot'));
    if (HP.addSfTab) HP.addSfTab('training', 'Training', { html: listHTML }); }
  let from = 'title';
  function openCourse() {
    const body = $('tr-body');
    body.innerHTML = listHTML();
    $('tr-exit').textContent = from === 'campaign' ? 'Continue campaign' : 'Done';
    U.show('training');
    body.scrollTop = 0;
    const next = body.querySelector('[aria-current="step"]');
    if (next && next.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom)
      next.scrollIntoView({block: 'center'});
  }
  { const go0 = HP.go; HP.go = function (w) {
      if (w === 'trainintro') { from = 'campaign'; openCourse(); return; }
      if (w === 'training') { if (U.screen !== 'training' && U.screen !== 'play') from = U.screen === 'safe' ? 'safe' : 'title'; openCourse(); return; }
      if (w === 'trainback') { if (from === 'campaign') HP.go('brief'); else go0(from === 'safe' ? 'safe' : 'title'); return; }
      if (w === 'skiptut' && G.mission && G.mission.training) {
        const origin = from, briefing = G.mission.returnBrief;
        G.done = true; leave(); go0('title');
        if (briefing) { HP.profile.mission = briefing; HP.go('brief'); return; }
        HP.go('training'); from = origin;
        $('tr-exit').textContent = from === 'campaign' ? 'Continue campaign' : 'Done';
        return;
      }
      if (w === 'title' && G.mission && G.mission.training && Tut() && Tut().on) leave();
      return go0.apply(this, arguments);
    }; }
  document.body.addEventListener('click', e => { const c = e.target.closest('[data-train]'); if (!c) return; try { HP.audio.init(); HP.audio.play('ui'); } catch (er) { } start(c.dataset.train); });
})();
