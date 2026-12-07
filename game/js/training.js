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
  const thrown = (S, k, dt, extra) => { if (G.player.util[k] < S.n) S.th = (S.th || 0) + dt; return (S.th || 0) > 2.2 || (S.th > 0 && extra); };
  // fists or bullets: remember how each man went down
  { const k0 = EP.kill; EP.kill = function (o) { if (!this.dead && G.mission && G.mission.training) { this.trKo = !!(o && (o.ko || o.takedown)); this.trFin = !!(o && o.finisher); } return k0.apply(this, arguments); }; }

  function mission(id, name, teach, map, steps, x) {
    const lv = map.levels.length, rep = v => new Array(lv).fill(v);
    for (const s of steps) { const t0 = s.tick; s.tick = (S, a, dt) => S.force ? true : t0(S, a, dt); } // S.force: the regression scenario skips a step
    return Object.assign({
      id, name, act: 'TRAINING', type: 'TRAINING', training: true, teach, par: 600, art: 'c_keyart', noSeal: true, reserve: 0, brief: teach, intro: 'Training · ' + name,
      rain: 0, ambient: [0.2, 0.22, 0.3], outMul: rep(1.25), visAdd: rep(.04), base: rep('#0b0e14'), levelNames: rep(name), grade: 'rgba(40,60,110,.1)',
      floors: { 0: ['wood', 'concrete', 'marble', 'carpet', 'roof'], 1: ['wood', 'concrete', 'marble', 'carpet', 'roof'] }, links: [], anchors: [], decor: [], bonus: [], events: [], power: [], emergency: [], cameras: [], lasers: [], alarms: [], pickups: [], enemies: [], props: [],
      objectives: [{ id: 'tut', text: '', level: 0, x: 0, y: 0, kind: 'mark' }],
      reinforce: { level: 0, x: 1.5 * T, y: 1.5 * T, squad: ['guard'], banner: ['', ''] },
    }, map, x || {}, { tutorial: { steps, hides: (x && x.hides) || [], endTip: '', endCp: steps[steps.length - 1].cp } });
  }
  const st = (o) => o; // readability

  const M = HP.missions = HP.missions || {}, L = {};

  // ===== 1 BASICS: move, crouch and shadow, takedown from behind, hide the body =====
  { const b = room(26, 12).v(13, 0, 11, '#').s(13, 6, 'D').h(3, 5, 8, '=').h(20, 21, 9, '=');
    M.tr1 = mission('tr1', 'FIRST STEPS', 'Move, crouch in shadow, take a man down from behind, hide the body.', {
      levels: [b.rows()], start: { level: 0, x: 2.5 * T, y: 5.5 * T, ang: 0 },
      lights: [[0, 5, 3, 4.5, '#ffcf8a', .8, 1], [0, 19, 3, 3.5, '#e8f4ff', .55, 1]], props: [[0, 'crates', 3, 8, 3, 1, 0], [0, 'boxes', 20, 9, 2, 1, 0]],
    }, [
      st({ obj: 'Walk to the door', tip: 'MOVE with the left stick (WASD). Push it to the edge to SPRINT (hold Shift).', at: [12, 6], cp: [2, 5, 0], tick: () => near(12, 6, 70) }),
      st({ obj: 'Crouch in the shadow', tip: 'CROUCH (C) is quiet and small. In the dark corner a crouched man is near invisible.', at: [11, 10], cp: [11, 6, PI / 2],
        tick(S, a, dt) { const p = G.player; if (p.stance === 'crouch' && G.lightAt(0, p.x, p.y) < .35) S.h = (S.h || 0) + dt; else if (p.stance === 'crouch' && near(11, 10, 90)) a.tip('Further into the corner: the light still reaches you.'); return S.h > 1; } }),
      st({ obj: 'Take him down from behind', tip: 'Come up behind him, crouched, and press MELEE (V). A takedown is silent and only knocks him out.', at: [18, 6], cp: [12, 6, 0], fail: 'HE SAW YOU',
        enter(S) { S.g = L.g1 = spawn('guard', 18, 6, { face: 0 }); }, tick(S) { if (seen(S)) return 'reset'; return S.g.dead; } }),
      st({ obj: 'Hide the body', tip: 'Hold ACT (E) on him to DRAG. Drop him in the locker, behind the low crates, or in the dark.', at: [22, 1], cp: [17, 6, 0],
        enter(S) { if (!L.g1 || !L.g1.dead) { L.g1 = spawn('guard', 18, 6, { face: 0 }); L.g1.kill({ takedown: true, silent: true, ang: 0 }); } S.g = L.g1; }, tick(S) { return hidden(S.g); } }),
    ], { hides: [{ level: 0, x: 22.5 * T, y: 1.5 * T - 12, ex: 22.5 * T, ey: 1.5 * T + 26, open: 0 }] });
  }

  // ===== 2 GUNS: shooting, cover, roll, a firefight, reload =====
  { const b = room(28, 12).v(10, 3, 8, '=').h(19, 20, 2, '=').h(19, 20, 9, '=');
    M.tr2 = mission('tr2', 'GUNPLAY', 'Aim and fire, snap to cover, roll through fire, win a firefight, reload between fights.', {
      levels: [b.rows()], start: { level: 0, x: 3.5 * T, y: 5.5 * T, ang: 0 }, lights: [[0, 5, 6, 5, '#ffe6c0', .8, 1], [0, 21, 6, 6, '#ffb35c', .7, 1]],
      props: [[0, 'crates', 10, 3, 1, 3, 0], [0, 'crates', 10, 6, 1, 3, 0]], pickups: [['ammo', 0, 4.5, 9.5]],
    }, [
      st({ obj: 'Shoot the man by the crates', tip: 'Aim where you face. Hold FIRE (mouse). Every shot is loud unless suppressed.', at: [20, 4], cp: [3, 5, 0], enter(S) { S.g = spawn('guard', 20, 4, { face: -PI / 2 }); }, tick: S => S.g.dead }),
      st({ obj: 'Take cover', tip: 'Walk to the crates and press COVER (Q). Low cover stops bullets; lean out to shoot.', at: [9, 5], cp: [6, 5, 0], tick: () => !!G.player.cover }),
      st({ obj: 'Roll', tip: 'ROLL (Space) while moving. Nothing hits you mid-roll.', at: [6, 8], cp: [8, 5, 0], tick: S => latch(S, 'r', /roll|dive|slide/.test(G.player.state)) }),
      st({ obj: 'Win the firefight', tip: 'They know where you are. Stay in COVER, fire when they stop to aim, ROLL if they rush.', at: [9, 5], cp: [8, 5, 0],
        enter(S) { S.es = [hunt(spawn('guard', 23, 3)), hunt(spawn('guard', 23, 8))]; }, tick: S => S.es.every(e => e.dead) }),
      st({ obj: 'Reload', tip: 'RELOAD (R) between fights, never in the middle of one.', at: [9, 5], cp: [8, 5, 0],
        enter() { const w = G.player.w; if (w.ammo >= w.mag) w.ammo = Math.max(1, Math.floor(w.mag / 3)); if (w.reserve < w.mag) w.reserve = w.mag * 2; }, tick: S => latch(S, 'r', G.player.reloadT > 0) }),
    ]);
  }

  // ===== 3 DEAD EYE and MELEE =====
  { const b = room(28, 12).h(8, 9, 3, '=').h(8, 9, 8, '=');
    M.tr3 = mission('tr3', 'DEAD EYE', 'DEAD EYE: tag, fire, cancel. Melee strikes and finishers. Fists knock out, bullets and finishers kill.', {
      levels: [b.rows()], start: { level: 0, x: 3.5 * T, y: 5.5 * T, ang: 0 }, lights: [[0, 6, 6, 5, '#ffe6c0', .75, 1], [0, 20, 6, 6, '#cfe3ff', .7, 1]],
    }, [
      st({ obj: 'Tag two men in DEAD EYE', tip: 'Press DEAD EYE (F): time slows. Tap (click) each man to TAG him. Focus drains while it is open.', at: [18, 6], cp: [4, 5, 0],
        enter(S) { G.player.focus = 100; S.es = [spawn('guard', 20, 3, { face: 0 }), spawn('guard', 21, 6, { face: 0 }), spawn('guard', 20, 9, { face: 0 })]; L.e3 = S.es; },
        tick(S) { const p = G.player; if (p.focus < 30 && !p.focusOn) p.focus = 100; return p.focusOn && (p.tags || []).length >= 2; } }),
      st({ obj: 'Cancel DEAD EYE', tip: 'Press DEAD EYE (F) again to CANCEL. The tags drop and most of the focus comes back.', at: [18, 6], cp: [4, 5, 0],
        tick(S) { const p = G.player; latch(S, 'w', p.focusOn); return S.w && !p.focusOn; } }),
      st({ obj: 'DEAD EYE all three', tip: 'DEAD EYE (F), TAG them, then FIRE: one round goes to every tag, fast. Kills refill focus.', at: [18, 6], cp: [4, 5, 0],
        enter(S) { G.player.focus = 100; S.es = (L.e3 || []).filter(e => !e.dead); if (!S.es.length) S.es = [spawn('guard', 20, 3, { face: 0 }), spawn('guard', 21, 6, { face: 0 })]; }, tick: S => S.es.every(e => e.dead) }),
      st({ obj: 'Knock him out with your fists', tip: 'MELEE (V) is instant: strike, strike again for a combo. A beaten man is KNOCKED OUT, not dead.', at: [15, 6], cp: [10, 6, 0], fail: 'THAT KILLED HIM',
        enter(S) { S.g = hunt(spawn('guard', 15, 6, { hp: .35 })); S.g.weapon = S.g.weapon; }, tick: S => S.g.dead ? (S.g.trKo ? true : 'reset') : false }),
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
        tick(S) { const n = G.panels.filter(p => !p.dead).length; if (S.n != null && n < S.n && n) feed('1 PANEL LEFT  the alarm still works while any panel lives', '#ff9a80'); S.n = n; if (n === 1) G.mission.objectives[0].y = 12.5 * T, G.mission.objectives[0].x = 8.5 * T; return n === 0; } }),
      st({ obj: 'Cross under the camera', tip: 'The CAMERA sweeps. Move while its cone looks away. Shooting it out works but is loud.', at: [15, 11], cp: [10, 6, 0], fail: 'THE CAMERA HAS YOU',
        tick() { if (G.cams.some(c => !c.dead && c.det > .9)) return 'reset'; return near(15, 11, 70); } }),
      st({ obj: 'Pass the tripwire', tip: 'A TRIPWIRE blinks on and off. Watch the beam and cross while it is dark.', at: [26, 6], cp: [18, 6, 0], fail: 'TRIPPED',
        enter(S) { S.h = G.lasers.reduce((s, l) => s + (l.hit || 0), 0); }, tick(S) { const h = G.lasers.reduce((s, l) => s + (l.hit || 0), 0); if (h > S.h + .01) return 'reset'; return near(26, 6, 70); } }),
      st({ obj: 'Drop him before he radios', tip: 'He has seen you. He SHOUTS first, then the ring over his head closes on his RADIO. Drop, flash or stagger him before it does.', at: [26, 11], cp: [24, 4, PI / 2], fail: 'HE GOT ON THE RADIO',
        enter(S) { S.g = spawn('guard', 26, 11, { face: -PI / 2 }); try { S.g.spot(); } catch (e) { hunt(S.g); } },
        tick(S) { if (S.g.dead) return true; latch(S, 'c', S.g.gdCall0 > 0); return S.c && !(S.g.gdCall0 > 0) ? 'reset' : false; } }),
    ]);
  }

  // ===== 5 LIGHTS: lamps, the breaker, torches, the generator =====
  { const b = room(30, 14).v(15, 0, 13, '#').s(15, 7, 'D').h(6, 7, 10, '=').h(21, 22, 4, '=');
    M.tr5 = mission('tr5', 'LIGHTS OUT', 'Shoot out lamps, pull the breaker, beat a torch in the dark, kill the backup generator.', {
      levels: [b.rows()], start: { level: 0, x: 2.5 * T, y: 7.5 * T, ang: 0 },
      lights: [[0, 8, 4, 4.5, '#fff0d8', .95, 1], [0, 4, 11, 3.5, '#ffcf8a', .6, 1], [0, 22, 7, 6, '#ffe6c0', .8, 1], [0, 27, 11, 3.5, '#ffb35c', .6, 1]],
      power: [{ level: 0, x: 12.5 * T, y: 1.14 * T, sx: 12.5 * T, sy: 1.6 * T }], generator: { level: 0, x: 27 * T, y: 2.4 * T }, cameras: [[0, 28.5, 12.6, -PI * .75, .5]],
    }, [
      st({ obj: 'Shoot out the lamp', tip: 'Tap the bright LAMP to shoot it out (click it). Darkness is your cover.', at: [8, 4], cp: [3, 7, 0],
        tick() { const l = G.levels[0].lights.find(l => Math.abs(l.x - 8 * T) < 2 && Math.abs(l.y - 4 * T) < 2); return !l || !l.on; } }),
      st({ obj: 'Pull the breaker', tip: 'At the BREAKER press ACT (E). The building goes dark: without a torch they cannot see you. Someone will come to fix it.', at: [12, 1], cp: [9, 6, 0], tick: () => !G.power.on }),
      st({ obj: 'Slip past the torch', tip: 'He carries a TORCH: in the dark, only its beam finds you. Stay out of it and reach the far corner.', at: [27, 11], cp: [14, 7, 0], fail: 'THE TORCH FOUND YOU',
        enter(S) { if (G.power.on) try { G.cutPower(null); } catch (e) { } S.g = spawn('guard', 22, 9, { patrol: [[18, 9], [26, 9], [26, 5]] }); S.g.flash = S.g.torch = true; }, tick: S => seen(S) ? 'reset' : near(27, 11, 70) }),
      st({ obj: 'Sabotage the backup generator', tip: 'The BACKUP GENERATOR keeps cameras, tripwires and the alarm alive in a blackout. ACT (E) on it to SABOTAGE.', at: [27, 2], cp: [26, 9, -PI / 2], tick: () => !G.power.gen || G.power.gen.dead }),
    ]);
  }

  // ===== 6 THROWABLES =====
  { const b = room(30, 14).v(14, 0, 13, '#').s(14, 4, 'D').s(14, 10, 'D').h(20, 21, 7, '=');
    const two = S => { S.es = alive(); while (S.es.length < 2) S.es.push(spawn('guard', 19 + S.es.length * 4, 5 + S.es.length * 3, { face: PI })); };
    const T6 = (k, n, obj, tip, ok) => st({ obj, tip, at: [14, k === 'coin' ? 10 : 4], cp: [7, 7, 0], enter(S) { two(S); S.n = give(k); }, tick: (S, a, dt) => thrown(S, k, dt, ok && ok(S)) });
    M.tr6 = mission('tr6', 'THROWN', 'Flashbang, frag, smoke, sleep gas and the coin: what each one does and when.', {
      levels: [b.rows()], start: { level: 0, x: 3.5 * T, y: 7.5 * T, ang: 0 }, lights: [[0, 7, 7, 5, '#ffe6c0', .7, 1], [0, 21, 4, 4, '#cfe3ff', .7, 1], [0, 22, 11, 4, '#ffb35c', .6, 1]],
    }, [
      T6('flash', 2, 'Flash the room', 'Hold THROW (G) to aim, release to throw. A FLASHBANG blinds everyone it sees: blind men cannot aim.', S => S.es.some(e => e.blind > 0)),
      T6('frag', 1, 'Throw a frag', 'A FRAG kills what is close and is heard by everyone. Cycle utility (Tab, or 1-4) to pick it.', S => S.es.some(e => e.dead)),
      T6('smoke', 1, 'Throw smoke', 'SMOKE blocks sight lines. Throw it into a lit lane and cross inside the cloud.'),
      T6('gas', 1, 'Throw sleep gas', 'SLEEP GAS puts a room to sleep, quietly. Men who sleep count as knocked out, not killed.', S => S.es.some(e => e.dead)),
      T6('coin', 1, 'Pull a man with a coin', 'A COIN makes a sound where it lands. He walks over to look: slip behind him.', S => S.es.some(e => e.state === 'investigate' || e.state === 'suspicious')),
    ]);
  }

  // ===== 7 VERTICAL: perch, hang, drop, windows, vents =====
  { const W = 24, H = 16, roof = grid(W, H, ' ').fill(4, 3, 15, 11, 'o').s(12, 5, '#'), gr = grid(W, H, 'a').rect(0, 0, W - 1, H - 1, '#').rect(4, 3, 15, 11, '#').fill(5, 4, 14, 10, '.').v(10, 4, 10, '#').s(4, 7, 'g').s(15, 9, 'D');
    M.tr7 = mission('tr7', 'HIGH AND LOW', 'Perch on tall furniture, hang off a ledge, drop or rappel, break in through a window, crawl a vent.', {
      levels: [gr.rows(), roof.rows()], start: { level: 1, x: 7.5 * T, y: 7.5 * T, ang: 0 },
      lights: [[1, 9, 7, 5, '#cfe3ff', .6, 1], [0, 2, 7, 4, '#ffa040', .6, 1], [0, 7, 7, 3.5, '#ffe6c0', .6, 1], [0, 12, 7, 3.5, '#ffb35c', .6, 1], [0, 19, 9, 4, '#ffa040', .5, 1]],
      props: [[1, 'crates', 12, 5, 1, 1, 0]],
    }, [
      st({ obj: 'Climb up and PERCH', tip: 'At tall furniture press ACT (E) to CLIMB and PERCH. You see over it, but men can see and shoot you up there.', at: [12, 5], cp: [8, 7, 0], tick: S => latch(S, 'p', G.player.state === 'perch') }),
      st({ obj: 'Hang off the roof edge', tip: 'Walk to the roof edge and press ACT (E) to HANG. Shimmy along it; nobody on the roof sees you there.', at: [4, 7], cp: [7, 7, PI], tick: S => latch(S, 'h', G.player.state === 'ledge') }),
      st({ obj: 'Get down to the street', tip: 'From the hang, DROP to the street below, or at the edge pick RAPPEL for a quiet rope down.', at: [2, 7], cp: [5, 7, PI], enter() { G.mission.objectives[0].level = 1; }, tick: () => G.player.level === 0 }),
      st({ obj: 'Go in through the window', tip: 'At the WINDOW press ACT (E): BREAK IN fast and loud, or CUT the glass slowly and quietly.', at: [3, 7], cp: [2, 7, 0], enter() { G.mission.objectives[0].level = 0; },
        tick: S => latch(S, 'w', /mvbreak|mvthru|mvcut/.test(G.player.state)) || !G.levels[0].P(4, 7).glass }),
      st({ obj: 'Crawl through the vent', tip: 'A floor VENT joins two rooms under the patrols. Stand on it and press ACT (E).', at: [7, 7], cp: [6, 7, 0],
        enter(S) { const v = ((G.s2 && G.s2.vents) || []).filter(q => q.level === 0); S.v0 = v.map(q => q.use); if (v[0]) { const o = G.mission.objectives[0]; o.x = v[0].x; o.y = v[0].y; } else S.none = 1; },
        tick(S) { const v = ((G.s2 && G.s2.vents) || []).filter(q => q.level === 0); return S.none ? S.t > 3 : v.some((q, i) => q.use && !S.v0[i]) || !!G.player.s2vent; } }),
    ]);
  }

  // ===== 8 GUARD TYPES: one arena each =====
  { const b = room(30, 16).h(9, 10, 4, '=').h(9, 10, 11, '=').v(16, 6, 9, '=').h(22, 23, 3, '=').h(22, 23, 12, '=');
    const TY = HP.GTYPE || {}, kinds = ['rifle', 'heavy', 'shield', 'striker', 'officer', 'sniper', 'medic', 'hunter', 'droneop', 'handler'];
    M.tr8 = mission('tr8', 'KNOW THEM', 'Every guard type, one at a time, and how each one is beaten.', {
      levels: [b.rows()], start: { level: 0, x: 3.5 * T, y: 7.5 * T, ang: 0 }, lights: [[0, 6, 8, 5, '#ffe6c0', .7, 1], [0, 16, 3, 4, '#cfe3ff', .6, 1], [0, 16, 13, 4, '#cfe3ff', .6, 1], [0, 24, 8, 5, '#ffb35c', .65, 1]],
      pickups: [['ammo', 0, 4.5, 3.5], ['medkit', 0, 4.5, 12.5], ['ammo', 0, 12.5, 7.5]],
    }, kinds.map(k => { const t = TY[k] || { n: k.toUpperCase(), how: '' }; return st({ obj: 'Beat the ' + t.n, tip: t.n + ': ' + t.how + (k === 'handler' ? ' ' + ((TY.dog && TY.dog.how) || '') : ''), at: [23, 7], cp: [4, 7, 0],
      enter(S) { S.g = spawn(k, 23, 7, { face: 0 }); if (k === 'sniper' || k === 'rifle') S.g.face = PI; feed(t.n + '  ' + t.how, t.col); }, tick: S => S.g.dead }); }));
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
      st({ obj: 'Kill one, quietly', tip: 'A dead guard makes you a HUNTER: one at a time, no alarm. The ladder only goes down: GHOST > KNOCKOUT > HUNTER > RAMPAGE.', at: [19, 3], cp: [16, 7, 0], fail: 'HE GOT AWAY',
        enter(S) { S.g = L.h9 = spawn('guard', 19, 2, { face: -PI / 2 }); }, tick: S => S.g.dead ? (S.g.trKo ? 'reset' : (tier('HUNTER', '#ffd060', 'a guard is dead'), true)) : false }),
      st({ obj: 'Go quiet again', tip: 'To go QUIET again: no living witness, no body left in the light, and the building settled. Hide him and wait.', at: [16, 7], cp: [18, 4, 0],
        enter(S) { if (!L.h9 || !L.h9.dead) { L.h9 = spawn('guard', 19, 2); L.h9.kill({ ang: 0 }); } S.g = L.h9; S.q = 0; },
        tick(S, a, dt) { if (hidden(S.g) && G.alert === 0) S.q += dt; else S.q = 0; return S.q > 2.5; } }),
      st({ obj: 'Take his uniform', tip: 'At a body press ACT (E) and hold to DRESS in his jacket. Guards ignore you at a distance; up close, or in a fight, the cover is blown.', at: [19, 11], cp: [16, 7, 0],
        enter(S) { if (!L.k9 || !L.k9.dead) { L.k9 = spawn('guard', 19, 11); L.k9.kill({ takedown: true, silent: true, ang: 0 }); } }, tick: () => !!G.player.disguised }),
      st({ obj: 'Pick up the ledger', tip: 'Objectives come in kinds: KILL a man, PICK UP a thing, REACH a place, and a ZONE to get out. Walk onto the ledger.', at: [28, 3], cp: [21, 7, 0], tick: () => near(28, 3, 50) }),
      st({ obj: 'Stop the running target', tip: 'Some targets RUN for their car when shooting starts. Cut him off before he reaches the green light.', at: [30, 12], cp: [24, 4, PI / 2], fail: 'HE GOT AWAY',
        enter(S) { S.g = spawn('guard', 25, 7, { hp: .5 }); S.g.vip = 1; S.g.fleeTo = { x: 30.5 * T, y: 12.5 * T }; try { S.g.setState('flee'); } catch (e) { } feed('TARGET RUNNING  he heads for his car', '#ff6a5a'); },
        tick(S) { const g = S.g; if (g.dead) return true; if (g.state !== 'flee' && !(g.stag > 0)) try { g.setState('flee'); } catch (e) { } return HP.dist(g.x, g.y, g.fleeTo.x, g.fleeTo.y) < 60 ? 'reset' : false; } }),
      st({ obj: 'Survive the RAMPAGE', tip: 'Alarm up or an open firefight is RAMPAGE: pays least, finish it standing. Hold COVER, DEAD EYE them as they bunch.', at: [26, 10], cp: [26, 11, -PI / 2],
        enter(S) { G.player.disguised = false; tier('RAMPAGE', '#ff6a5a', 'open firefight'); G.player.focus = 100; S.es = [hunt(spawn('guard', 24, 3)), hunt(spawn('striker', 28, 3))]; }, tick: S => S.es.every(e => e.dead) }),
    ]);
  }

  const LIST = ['tr1', 'tr2', 'tr3', 'tr4', 'tr5', 'tr6', 'tr7', 'tr8', 'tr9'];
  HP.TRAINING = LIST;

  // ---------------- running a lesson ----------------
  const Tut = () => HP.story && HP.story.tut;
  const isTr = id => !!(HP.missions[id] && HP.missions[id].training);
  let prev = null;
  function start(id) {
    const P0 = HP.profile; if (!isTr(P0.mission) && P0.mission !== 'prologue') prev = P0.mission || 'tower'; const t = Tut(); if (t) t.prev = prev || 'tower';
    P0.mission = id; HP.go('play');
  }
  function leave() { const t = Tut(); if (t) { t.on = false; } U.tip = null; HP.profile.mission = prev || (t && t.prev) || 'tower'; HP.save('resume', null); HP.saveProfile(); }
  HP.training = { start, list: LIST };
  { const st0 = G.start; G.start = m => { st0(m); if (m.training && Tut()) { Tut().said.p11 = 1; } }; }
  { const us0 = G.updateSecurity; G.updateSecurity = dt => { us0(dt); const t = Tut(); if (G.mission && G.mission.training && t && t.on && t.over && !G.done) { P()[G.mission.id] = 1; HP.saveProfile(); G.player.coins = 0; HP.endMission(true); U.banner('LESSON DONE', G.mission.name, '#7fe0a0', 2.2); } }; }
  { const res0 = U.results; U.results = function (win) { if (G.mission && G.mission.training) { leave(); HP.go('training'); return; } return res0.apply(this, arguments); }; }
  { const ax = HP.addXP; HP.addXP = function () { if (G.mission && G.mission.training && !G.done) return; return ax.apply(this, arguments); }; }

  // ---------------- the TRAINING list ----------------
  function listHTML() {
    const tr = P(); let h = '<div class="st-h">TRAINING · ' + LIST.filter(id => tr[id]).length + ' / ' + LIST.length + ' DONE</div><div class="st-grid">';
    LIST.forEach((id, i) => { const m = HP.missions[id]; h += `<div class="sf-card can" data-train="${id}"><b>${i + 1} · ${m.name}${tr[id] ? ' <span style="color:#58ff86">✔</span>' : ''}</b><em>${m.teach}</em><i>▸ ${tr[id] ? 'AGAIN' : 'START'}</i></div>`; });
    return h + '</div><p style="max-width:none;font-size:11px;color:#7c8794">Lessons pay nothing and do not count toward the campaign. Fail a step and it starts again.</p>';
  }
  { const d = document.createElement('div'); d.id = 'scr-training'; d.className = 'screen scr-x';
    d.innerHTML = '<div class="ox-top"><div><div class="kicker">TRAINING</div><div class="small" style="margin:0">One mechanic at a time, against weak guards.</div></div><button class="primary" data-go="trainback">Done</button></div><div id="tr-body"></div>';
    document.body.insertBefore(d, $('rot'));
    const row = document.querySelectorAll('#scr-title .row')[2]; if (row) { const bt = document.createElement('button'); bt.dataset.go = 'training'; bt.textContent = 'Training'; row.appendChild(bt); }
    if (HP.addSfTab) HP.addSfTab('training', 'Training', { html: listHTML }); }
  let from = 'title';
  { const go0 = HP.go; HP.go = function (w) {
      if (w === 'training') { if (U.screen !== 'training' && U.screen !== 'play') from = U.screen === 'safe' ? 'safe' : 'title'; $('tr-body').innerHTML = listHTML(); U.show('training'); return; }
      if (w === 'trainback') { go0(from === 'safe' ? 'safe' : 'title'); return; }
      if (w === 'skiptut' && G.mission && G.mission.training) { G.done = true; leave(); go0('title'); HP.go('training'); return; }
      if (w === 'title' && G.mission && G.mission.training && Tut() && Tut().on) leave();
      return go0.apply(this, arguments);
    }; }
  document.body.addEventListener('click', e => { const c = e.target.closest('[data-train]'); if (!c) return; try { HP.audio.init(); HP.audio.play('ui'); } catch (er) { } start(c.dataset.train); });
})();
