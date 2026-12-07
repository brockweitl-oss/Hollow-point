'use strict';
// Contract "Provenance", the loud side. Everything here is a no-op unless the running mission is the gala.
//  5. LOCKDOWN  steel shutters on the auction hall's main openings, Hale walked to the security office by two guards and kept in the
//     corner no doorway shows, the ways out cut to two. A hand-cut panel or the alarm standing down lifts the shutters.
//  6. LOUD      Corvin has two bodyguards who walk him out to the loading yard on the first shot; a response team of four comes up the
//     front steps twelve seconds after the alarm, a second wave only after a minute of fighting; once both names are dead and the
//     alarm has rung, the only way out is the service gate, on a clock.
// 12. ARENA     the grand gallery gets stone piers, plinths and glass cases, a second flanking door, and doorways that light whoever
//     comes through them from behind.
// Mission data is changed by mutating HP.missions.gala (rows, props, lights, enemies); systems are reached through wraps only.
(function () {
  const M = HP.missions && HP.missions.gala, X = HP.gala; if (!M || !X || !X.SCHED || !X.EXITS) return;
  const G = HP.game, T = HP.T, F = HP.fx, U = HP.ui, EP = HP.Enemy.prototype, dist = HP.dist, PI = Math.PI;
  const SCHED = X.SCHED, EXITS = X.EXITS;
  const c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), fl = Math.floor;
  const on = () => !!(G.galaLoud && G.mission && G.mission.id === 'gala');
  const calm = e => e.state === 'idle' || e.state === 'patrol';
  const say = (e, s, col) => F.texts.push({ x: e.x, y: e.y - 42, s, color: col || '#ffd060', t: 0, life: 2.6, level: e.level, big: false });
  const RED = '#ff9040', GRN = '#7fe0a0';

  // ============================================================ data ============================================================
  const HALL = [19, 14, 40, 29];                                   // the grand gallery, tile rect
  const inHall = (x, y) => { const tx = fl(x / T), ty = fl(y / T); return tx >= HALL[0] && tx <= HALL[2] && ty >= HALL[1] && ty <= HALL[3]; };
  // cover added to the auction floor: [tx, ty, tile, prop]. piers break the long lanes, glass cases shatter, plinths are low cover
  const ARENA = [
    [27, 20, '#'], [32, 20, '#'], [28, 24, '#'], [31, 24, '#'], [29, 22, '#'], [30, 22, '#'],
    [29, 18, 'g'], [30, 18, 'g'], [29, 26, 'g'], [30, 26, 'g'], [22, 22, 'g'], [22, 23, 'g'], [37, 22, 'g'], [37, 23, 'g'],
    [26, 17, '=', 'sculpture'], [33, 17, '=', 'sculpture'], [26, 28, '=', 'sculpture'], [33, 28, '=', 'sculpture'],
  ].map(([x, y, ch, key]) => ({ x, y, ch, key, o: null, p: null, live: false }));
  const NEWDOOR = { x: 39, y: 30, o: null };                        // washrooms into the gallery: the second flanking door
  const DOORS = [[22, 13, 'north-west'], [37, 13, 'north-east'], [41, 16, 'receiving'], [20, 30, 'cloakroom flank'], [39, 30, 'washroom flank'], [41, 27, 'east arch']];
  // shutter lines: the real public openings of the hall. The east gallery keeps its side arch, or it would be a sealed box
  const SHUT = [
    { id: 'main doors', tiles: [[29, 30], [30, 30]], horiz: 1 },
    { id: 'west arch (north)', tiles: [[18, 17], [18, 18]] },
    { id: 'west arch (south)', tiles: [[18, 25], [18, 26]] },
    { id: 'east arch', tiles: [[41, 22], [41, 23]] },
  ];
  HP.TILE.Z = { name: 'shutter', solid: 1, sight: 1, shot: 1, wall: 1, shutter: 1 };
  const DROP = 1.5, LIFT = 1.1, TEAM = ['shield', 'officer', 'rifle', 'rifle'], WAVE2 = ['rifle', 'striker', 'guard'];
  const TEAM_AT = 12, WAVE2_AFTER = 60, CORDON = 75, CLEAR = 12 * T;
  const EVAC = { level: 0, ...c(56, 33), face: -PI / 2, room: 'the loading yard' }, EVAC_BG = [{ level: 0, ...c(55, 31), face: -PI / 2 }, { level: 0, ...c(57, 32), face: -PI / 2 }];
  const AUCTION_TILES = [[23, 15], [28, 23], [31, 23], [26, 8], [28, 20], [31, 21], [28, 8], [26, 32], [33, 33], [45, 17], [19, 23], [39, 25], [27, 35], [32, 35], [20, 34], [36, 16]];

  // ============================================================ mission data, changed at load ============================================================
  const rows = M.levels[0];
  const getT = (x, y) => rows[y][x], setT = (x, y, ch) => { rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1); };
  // tiles somebody is authored to stand on: a cover piece never lands under a guard, a guest, a schedule stop or a thing you can pick up
  function busyTiles() {
    const s = new Set(), add = (x, y) => s.add(fl(x) + ',' + fl(y));
    for (const [lv, , tx, ty, patrol] of M.enemies) { if (lv !== 0) continue; add(tx + .5, ty + .5); for (const q of patrol || []) add(q[0] + .5, q[1] + .5); }
    for (const v of M.civs || []) if (v[0] === 0) add(v[1] / T, v[2] / T);
    for (const k of ['corvin', 'hale']) for (const st of SCHED[k].stops.concat(SCHED[k].safe)) { if (st.level === 0) add(st.x / T, st.y / T); if (st.bg && st.bg.level === 0) add(st.bg.x / T, st.bg.y / T); }
    for (const q of M.pickups || []) if (q[1] === 0) add(q[2], q[3]);
    for (const it of X.ITEMS || []) if (it.level === 0) add(it.x / T, it.y / T);
    for (const [x, y] of AUCTION_TILES) add(x, y);
    return s;
  }
  function applyArena() {
    const busy = busyTiles();
    for (const a of ARENA) {
      const cur = getT(a.x, a.y); if (a.o == null) a.o = cur;
      const want = !busy.has(a.x + ',' + a.y) && !(HP.TILE[a.o] || {}).solid && (cur === a.o || cur === a.ch);
      if (want && cur !== a.ch) { setT(a.x, a.y, a.ch); if (a.key) M.props.push(a.p = [0, a.key, a.x, a.y, 1, 1, 0]); }
      else if (!want && cur === a.ch && a.o !== a.ch) { setT(a.x, a.y, a.o); if (a.p) { const i = M.props.indexOf(a.p); if (i >= 0) M.props.splice(i, 1); a.p = null; } }
      a.live = getT(a.x, a.y) === a.ch && a.o !== a.ch;
    }
    const d = NEWDOOR, cur = getT(d.x, d.y); if (d.o == null) d.o = cur;
    if (cur === '#' && !(HP.TILE[getT(d.x, d.y - 1)] || {}).solid && !(HP.TILE[getT(d.x, d.y + 1)] || {}).solid) setT(d.x, d.y, 'D');
  }
  applyArena();
  if (!M._glData) {
    M._glData = 1;
    // doorway light: a hard warm pool just outside each flanking door, so whoever comes through is lit from behind
    M.lights.push([0, 20.5, 31.3, 2.6, '#fff2d6', .95, 0], [0, 39.5, 31.3, 2.6, '#fff2d6', .95, 0], [0, 22.5, 12.4, 2.2, '#eaf2ff', .8, 0], [0, 37.5, 12.4, 2.2, '#eaf2ff', .8, 0]);
    // the washroom door is on the public floor
    try { for (const r of M.guest.zones) if (r[0] === 36 && r[1] === 31 && r[2] === 41 && r[3] === 36) r[1] = 30; } catch (e) { }
    // Corvin's second bodyguard, mirrored on the first at the rostrum
    // both of his men are the kind that fight from cover and stay by their principal, not the kind that run at you
    for (const q of M.enemies) if (q[5] && q[5].name === 'CORVIN\'S MAN' && q[1] === 'striker') { q[1] = 'guard'; q[5].hp = 1.5; }
    M.enemies.push([0, 'guard', 25.6, 14.6, null, { name: 'CORVIN\'S GUARD', face: PI / 2, hp: 1.5 }]);
    // the response team: four, by the front steps. Other ways in for when you are standing on those steps
    M.reinforce.squad = TEAM.slice(); M.reinforce.banner = ['FRONT STEPS', 'Response team: shield, officer, two rifles'];
    M.reinforce.alt = [{ level: 0, ...c(56, 39), name: 'SERVICE GATE' }, { level: 0, ...c(3, 2), name: 'NORTH ALLEY' }, { level: 0, ...c(3, 30), name: 'WEST ALLEY' }];
    // what the briefing says about it
    const swap = (list, find, text) => { const i = (list || []).findIndex(s => typeof s === 'string' && s.indexOf(find) === 0); if (i >= 0) list[i] = text; };
    swap(M.intel && M.intel.notes, 'Raise the alarm and both', 'Raise the alarm and steel shutters seal the auction hall. Hale is walked to the security office and kept out of sight of its door; Corvin is walked out through receiving to the loading yard, by the service gate. Only the service gate and the north alley stay open. Raise it twice and they are gone.');
    for (const o of M.options || []) if (o[0] === 'THE ALARM') swap(o[1], 'one alarm sends both', 'one alarm drops the shutters: Hale goes to ground in security, Corvin to the loading yard. Cut a panel by hand and the shutters lift');
    for (const o of M.options || []) if (o[0] === 'THE GUARDS') swap(o[1], 'if it goes loud', 'if it goes loud: Corvin is walked out to the loading yard behind two bodyguards, four men come up the front steps twelve seconds after the alarm, and the service gate is your only way out');
    const r = M.story && M.story.radio && M.story.radio.find(q => q.at === 'alarm'); if (r) r.text = 'Alarm. Shutters are coming down. Hale is going to ground, Corvin is being walked out the back. One more and they are gone.';
    // where the shutters fall is painted on the floor
    const paint0 = M.paint; M.paint = function (lv, d, TT, L) {
      paint0.apply(this, arguments); if (lv !== 0) return;
      for (const s of SHUT) for (const [x, y] of s.tiles) { d.save(); d.beginPath(); d.rect(x * TT, y * TT, TT, TT); d.clip(); d.strokeStyle = 'rgba(225,185,60,.3)'; d.lineWidth = 4; for (let i = -TT; i < TT * 2; i += 14) { d.beginPath(); if (s.horiz) { d.moveTo(x * TT + i, y * TT + TT / 2 + 5); d.lineTo(x * TT + i + 10, y * TT + TT / 2 - 5); } else { d.moveTo(x * TT + TT / 2 - 5, y * TT + i); d.lineTo(x * TT + TT / 2 + 5, y * TT + i + 10); } d.stroke(); } d.restore(); }
    };
  }

  // ============================================================ reach: who can still get out ============================================================
  let linkMap = null;
  function links() { if (linkMap) return linkMap; linkMap = new Map(); for (const k of M.links || []) for (const [a, b] of [[k.a, k.b], [k.b, k.a]]) { const key = a.level + ':' + fl(a.x / T) + ',' + fl(a.y / T); if (!linkMap.has(key)) linkMap.set(key, []); linkMap.get(key).push(b); } return linkMap; }
  // every tile you can walk to from a point, across stairs, with some ground-floor tiles treated as shut
  function flood(blocked, from) {
    const seen = new Set(), q = [], lm = links();
    const push = (lv, tx, ty) => { const L = G.levels[lv]; if (!L || !L.walkable(tx, ty) || (lv === 0 && blocked.has(tx + ',' + ty))) return; const k = lv * 10000 + ty * L.w + tx; if (seen.has(k)) return; seen.add(k); q.push(lv, tx, ty); };
    push(from.level, fl(from.x / T), fl(from.y / T));
    while (q.length) { const ty = q.pop(), tx = q.pop(), lv = q.pop(); push(lv, tx + 1, ty); push(lv, tx - 1, ty); push(lv, tx, ty + 1); push(lv, tx, ty - 1); for (const b of lm.get(lv + ':' + tx + ',' + ty) || []) push(b.level, fl(b.x / T), fl(b.y / T)); }
    return seen;
  }
  // a shutter line is used only if, with it down, both lockdown exits can still be walked to from everywhere they could be before
  function planShutters(S) {
    const exits = S.lockExits, base = exits.map(e => flood(new Set(), e)); let blocked = new Set();
    for (const s of S.sh) {
      const trial = new Set(blocked); for (const [x, y] of s.tiles) trial.add(x + ',' + y);
      const w = G.levels[0].w, mine = k => k < 10000 && trial.has((k % w) + ',' + fl(k / w));
      s.ok = s.tiles.every(([x, y]) => G.levels[0].walkable(x, y)) && exits.every((e, i) => { const r = flood(trial, e); for (const k of base[i]) if (!r.has(k) && !mine(k)) return false; return true; });
      if (s.ok) blocked = trial;
    }
    S.blocked = blocked;
  }
  // from every tile you can stand on: how many of the open exits can you still walk to with the shutters as they are
  function check() {
    const S = G.galaLoud; if (!S) return null; const none = new Set(), reach = S.lockExits.map(e => flood(none, e)), all = flood(none, G.mission.start);
    let worst = 9, stuck = 0; for (const k of all) { const n = reach.reduce((a, r) => a + (r.has(k) ? 1 : 0), 0); if (n < worst) worst = n; if (n < 2) stuck++; }
    return { tiles: all.size, minExits: worst, stuck, shutters: S.sh.map(s => ({ id: s.id, ok: s.ok, state: s.state })) };
  }

  // ============================================================ shutters ============================================================
  function tileClear(x, y, others) {   // others: guards and guests in the opening hold it too, for a few seconds. The player holds it for as long as he stands there
    const x0 = x * T, y0 = y * T, hit = (a, r) => a.x > x0 - r && a.x < x0 + T + r && a.y > y0 - r && a.y < y0 + T + r, p = G.player;
    if (p && !p.dead && p.level === 0 && hit(p, (p.r || 12) + 4)) return false;
    if (others) for (const e of G.enemies) if (!e.dead && e.level === 0 && hit(e, (e.r || 13) + 2)) return false;
    if (others) for (const v of G.civs || []) if (v.level === 0 && v.state !== 'gone' && v.a !== 0 && hit(v, 10)) return false;
    return true;
  }
  function relight(L, tiles) { L.redraw = L.redraw || []; for (const t of tiles) L.redraw.push(t); for (const l of L.lights) l.poly = null; G.bakeLight(L); }
  function dropShutters(instant) {
    const S = G.galaLoud; if (!S) return 0; let n = 0;
    for (const s of S.sh) { if (!s.ok || s.state === 'down' || s.state === 'drop') continue; s.state = 'drop'; s.k = instant ? 1 : Math.max(0, s.k || 0); s.t = 0; n++; const m = c(s.tiles[0][0], s.tiles[0][1]); HP.audio.play('power_down', m.x, m.y, .7, 1.5); HP.audio.play('door', m.x, m.y, .8, .45); }
    if (n) S.down = true; if (instant) tickShutters(0);
    return n;
  }
  function liftShutters(why) {
    const S = G.galaLoud; if (!S) return 0; const L = G.levels[0]; let n = 0; const ch = [];
    for (const s of S.sh) { if (s.state !== 'down' && s.state !== 'drop') continue; n++;
      for (const t of s.tiles) { const k = t[0] + ',' + t[1]; if (s.shut[k]) { L.set(t[0], t[1], s.shut[k]); delete s.shut[k]; ch.push(t); } }
      s.state = 'lift'; s.k = Math.min(1, s.k); const m = c(s.tiles[0][0], s.tiles[0][1]); HP.audio.play('door', m.x, m.y, .8, .5); HP.audio.play('power_up', m.x, m.y, .6, 1.3); }
    if (ch.length) relight(L, ch); S.down = false; S.alarmSeen = false;
    if (n && why) U.addFeed('SHUTTERS  ' + why, '#8fd0ff');
    return n;
  }
  function tickShutters(dt) {
    const S = G.galaLoud, L = G.levels[0];
    for (const s of S.sh) {
      if (s.state === 'drop') {
        s.k = Math.min(1, s.k + dt / DROP); if (s.k < 1) continue; s.t += dt; const ch = [];
        // steel meets the floor only where nobody is standing: it waits for you, and for anyone else in the opening
        for (const t of s.tiles) { const k = t[0] + ',' + t[1]; if (s.shut[k]) continue; if (!tileClear(t[0], t[1], s.t < 5)) continue; s.shut[k] = L.get(t[0], t[1]); L.set(t[0], t[1], 'Z'); ch.push(t); }
        if (ch.length) { relight(L, ch); const m = c(ch[0][0], ch[0][1]); HP.audio.play('impact', m.x, m.y, .9, .55); HP.audio.play('door_latch', m.x, m.y, .7, .6); F.dust && F.dust(m.x, m.y, 0, 5); if (G.player.level === 0 && dist(G.player.x, G.player.y, m.x, m.y) < 420) F.addShake(4); }
        if (s.tiles.every(t => s.shut[t[0] + ',' + t[1]])) s.state = 'down';
      } else if (s.state === 'lift') { s.k -= dt / LIFT; if (s.k <= 0) { s.k = 0; s.state = 'up'; } }
    }
  }
  const shutterAt = (tx, ty) => { const S = G.galaLoud; if (!S) return null; for (const s of S.sh) for (const t of s.tiles) if (t[0] === tx && t[1] === ty) return s; return null; };

  // ============================================================ rooms: the corner no doorway shows ============================================================
  function roomOf(L, tx, ty, cap) {
    const seen = new Set(), out = [], q = [[tx, ty]]; seen.add(tx + ',' + ty);
    while (q.length) { const [x, y] = q.pop(); out.push([x, y]); if (out.length > cap) return null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (seen.has(k) || !L.walkable(nx, ny) || L.P(nx, ny).door) continue; seen.add(k); q.push([nx, ny]); } }
    return out;
  }
  const withDoorsOpen = (L, fn) => { const keep = []; for (const [, d] of L.doors) { keep.push([d, d.open]); d.open = 1; } try { return fn(); } finally { for (const [d, o] of keep) d.open = o; } };
  // can any point outside the room draw a line to this spot, every door standing open?
  function exposure(L, room, x, y) {
    const inside = room.set || (room.set = new Set(room.map(t => t[0] + ',' + t[1]))); let n = 0;
    for (let i = 0; i < 720; i++) { let hit = false; L.ray(x, y, i / 720 * HP.TAU, 30 * T, (tx, ty) => { if (L.blocksSight(tx, ty, false)) return true; if (!inside.has(tx + ',' + ty) && L.walkable(tx, ty)) { hit = true; return true; } return false; }); if (hit) n++; }
    return n;
  }
  function planVault(S) {
    const L = G.levels[0], home = SCHED.hale.stops[0], room = home.level === 0 ? roomOf(L, fl(home.x / T), fl(home.y / T), 90) : null;
    S.vault = { room: room || [], spot: null, posts: [], doors: [] }; if (!room) return;
    const V = S.vault, doors = new Map(); for (const [x, y] of room) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.P(x + dx, y + dy).door) doors.set((x + dx) + ',' + (y + dy), c(x + dx, y + dy));
    V.doors = [...doors.values()];
    const dd = (x, y) => V.doors.reduce((m, d) => Math.min(m, dist(x, y, d.x, d.y)), 1e9);
    withDoorsOpen(L, () => {
      let best = null, bs = 1e9;
      for (const [tx, ty] of room) { const p = c(tx, ty); if (dd(p.x, p.y) < 1.5 * T) continue; let n = 0; for (const [ox, oy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) n += exposure(L, room, p.x + ox, p.y + oy); const score = n * 1000 - dd(p.x, p.y) / T; if (score < bs) { bs = score; best = { ...p, tx, ty, seen: n }; } }
      V.spot = best;
    });
    if (!V.spot) return;
    // two posts inside, well back from the door so nobody holds it open, where the men can see the door
    const cand = room.map(([tx, ty]) => ({ ...c(tx, ty), tx, ty })).filter(q => dd(q.x, q.y) >= 1.7 * T && !(q.tx === V.spot.tx && q.ty === V.spot.ty) && dist(q.x, q.y, V.spot.x, V.spot.y) > 1.2 * T)
      .sort((a, b) => dd(a.x, a.y) - dd(b.x, b.y));
    for (const q of cand) { if (V.posts.length >= 2) break; if (V.posts.some(o => dist(o.x, o.y, q.x, q.y) < 1.9 * T)) continue; const d0 = V.doors[0] || V.spot; V.posts.push({ level: 0, x: q.x, y: q.y, face: Math.atan2(d0.y - q.y, d0.x - q.x) }); }
  }

  // ============================================================ per-run state ============================================================
  let PR = null;   // pristine copies of the shared mission tables this file rewrites during a run
  function pristine() {
    if (!PR) { const ex = M.objectives.find(o => o.id === 'exfil'); PR = { exits: EXITS.map(x => ({ ...x })), cSafe: { ...SCHED.corvin.safe, bg: { ...SCHED.corvin.safe.bg } }, hSafe: { ...SCHED.hale.safe }, exText: ex ? ex.text : '' }; return; }
    EXITS.length = 0; for (const x of PR.exits) EXITS.push({ ...x });
    Object.assign(SCHED.corvin.safe, PR.cSafe, { bg: { ...PR.cSafe.bg } }); Object.assign(SCHED.hale.safe, PR.hSafe);
    const ex = M.objectives.find(o => o.id === 'exfil'); if (ex) ex.text = PR.exText;
  }
  const exitNamed = n => PR.exits.find(x => x.n === n);
  const st0 = G.start; G.start = (m) => {
    if (m && m.id === 'gala') { pristine(); try { applyArena(); } catch (e) { console.warn('gala_loud arena', e); } }
    st0(m); G.galaLoud = null; if (!m || m.id !== 'gala' || !G.gala) return;
    const gate = exitNamed('the service gate') || PR.exits[1] || PR.exits[0], alley = exitNamed('the north alley') || PR.exits[2] || PR.exits[0];
    const S = G.galaLoud = { t: 0, locked: false, down: false, alarmSeen: false, prevOn: false, evac: false, evacAt: null, arrived: false, haleIn: false, team: [], teamAt: null, teamEntry: null, wave2: false, wave2At: null, fightT: 0, queue: [], tryAt: 0,
      cordon: false, cd: 0, shots0: 0, silN: 0, told: {}, lockExits: [gate, alley], gate, sh: SHUT.map(s => ({ id: s.id, tiles: s.tiles, horiz: !!s.horiz, state: 'up', k: 0, t: 0, ok: false, shut: {} })), esc: { hale: [], corvin: [] } };
    const L = G.levels[0];
    // nearest floor to an authored point, in case somebody else has since put furniture there
    const snap = (q) => { if (L.walkable(fl(q.x / T), fl(q.y / T))) return q; for (let r = 1; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const tx = fl(q.x / T) + dx, ty = fl(q.y / T) + dy; if (L.walkable(tx, ty) && !L.P(tx, ty).door) return { ...q, ...c(tx, ty) }; } return q; };
    S.evacPt = snap(EVAC); S.evacBg = EVAC_BG.map(snap);
    try { planShutters(S); planVault(S); } catch (e) { console.warn('gala_loud plan', e); }
    S.guard2 = G.enemies.find(e => e.name === 'CORVIN\'S GUARD') || null;
    if (S.guard2) { const e = S.guard2; e.galaT = true; e.gh = null; e.flash = e.torch = false; e.patrol = [{ x: e.x, y: e.y }]; e.pi = 0; e.home = { x: e.x, y: e.y, ang: PI / 2 }; e.state = 'idle'; }
  };
  // checkpoints carry the lockdown with them
  const ss0 = M.saveState; M.saveState = function () { const o = ss0.apply(this, arguments), S = G.galaLoud; if (o && S) o.glSave = { locked: S.locked, down: S.down, evac: S.evac, arrived: S.arrived, wave2: S.wave2, fightT: S.fightT, cordon: S.cordon, cd: S.cd, fought: S.fought, teamAt: S.teamAt, told: { ...S.told }, haleIn: S.haleIn } ; return o; };
  const rs0 = M.restoreState; M.restoreState = function (saved) {
    const r = rs0.apply(this, arguments), S = G.galaLoud, q = saved && saved.glSave; if (G.gala) delete G.gala.glSave; if (!S || !q) return r;
    Object.assign(S, { fought: q.fought, arrived: q.arrived, wave2: q.wave2, fightT: q.fightT, teamAt: q.teamAt, told: q.told || {} });
    if (q.locked) lockdown(S, true); if (q.locked && !q.down) liftShutters(); if (q.evac) startEvac(S, true); if (q.cordon) { startCordon(S, true); S.cd = q.cd; }
    return r;
  };

  // ============================================================ escorts ============================================================
  // a man being walked somewhere, and the men walking him: one state for both, driven from here
  EP.s_glwalk = function (dt, L) {
    const d = this.glDest; if (!d) { this.setState(this.patrol ? 'patrol' : 'return'); return; }
    if (dist(this.x, this.y, d.x, d.y) < 18 || this.goTo(d, this.glSpeed || this.def.walk, dt, L)) { this.vx *= .7; this.vy *= .7; }
    const look = this.glLook; this.look(look ? Math.atan2(look.y - this.y, look.x - this.x) : (isFinite(this.moveAng) ? this.moveAng : this.aim), 6, dt);
  };
  const at0 = EP.alertTo; EP.alertTo = function (pos, hostile) { if (this.glEscort && this.state === 'glwalk' && on()) { this.hostileT = Math.max(this.hostileT, hostile ? 16 : 0); return; } return at0.apply(this, arguments); };
  const free = e => !e.dead && !e.grabbed && !(e.stag > 0) && !e.gdSurr;
  function walk(e, dest, speed, look) { if (e.state !== 'glwalk') e.setState('glwalk'); e.glDest = dest; e.glSpeed = speed; e.glLook = look || null; }
  function release(e, post) {
    e.glEscort = null; e.held = false; e.glDest = null;
    if (post && !e.gs) { e.patrol = null; e.home = { x: post.x, y: post.y, ang: post.face || 0 }; if (e.state === 'glwalk') e.setState('return'); }
    else if (e.state === 'glwalk') e.setState(e.patrol ? 'patrol' : 'return');
  }
  const hop = (e, to) => { let best = null, bd = 1e9; for (const k of M.links || []) for (const [a, b] of [[k.a, k.b], [k.b, k.a]]) if (a.level === e.level && b.level === to) { const d = dist(e.x, e.y, a.x, a.y); if (d < bd) { bd = d; best = [a, b]; } } return best; };
  // walk a name to a point at a brisk pace with up to two men round him. returns true once he is standing there
  function escort(S, vip, dest, speed, men, posts, dt) {
    const p = G.player, L = G.levels[vip.level], same = vip.level === dest.level, d = same ? dist(vip.x, vip.y, dest.x, dest.y) : 1e9, there = same && d < 30;
    if (same && free(vip)) {
      if (!there) walk(vip, dest, speed);
      else if (vip.state === 'glwalk') { vip.x = dest.x; vip.y = dest.y; vip.vx = vip.vy = 0; vip.setState('idle'); vip.home = { x: dest.x, y: dest.y, ang: dest.face || 0 }; vip.aim = vip.ang = dest.face || 0; if (vip.gs) { vip.gs.phase = 'dwell'; vip.gs.t = 0; } }
    }
    // the threat: where you are if you are on this floor, else behind him
    const ta = p.level === vip.level && !p.dead ? Math.atan2(p.y - vip.y, p.x - vip.x) : (isFinite(vip.moveAng) ? vip.moveAng + PI : 0), known = p.level === vip.level && G.alert >= 2;
    men.forEach((e, i) => {
      if (e.dead || !free(e) || !e.glEscort) return;
      if (there && e.level === vip.level) { release(e, posts[i]); return; }
      e.held = true;
      if (e.state === 'combat') { const far = e.level !== vip.level || dist(e.x, e.y, vip.x, vip.y) > 8 * T; if ((e.seen || e.lostT < 1.5) && !far) return; }   // he fights from cover while he has you; he does not leave his man for it
      let tgt;
      if (e.level !== vip.level) {   // he is on another floor: take the nearest stair to it
        const h = hop(e, vip.level); if (!h) return;
        if (dist(e.x, e.y, h[0].x, h[0].y) < 34) { e.level = h[1].level; e.x = h[1].x; e.y = h[1].y + (h[1].y < 6 * T ? 30 : 0); e.vx = e.vy = 0; e.path = null; e.pathT = 0; return; }
        tgt = h[0];
      } else { const a = ta + (i ? (i % 2 ? .95 : -.95) : 0), r = 46, fx = vip.x + Math.cos(a) * r, fy = vip.y + Math.sin(a) * r; tgt = L.walkable(fl(fx / T), fl(fy / T)) ? { x: fx, y: fy } : { x: vip.x, y: vip.y }; }
      if (!tgt) return;
      const gap = dist(e.x, e.y, tgt.x, tgt.y);
      walk(e, tgt, gap > 150 ? e.def.run * .85 : gap > 40 ? speed * 1.3 : speed, known && i === 0 ? p : null);
    });
    return there;
  }
  function pickHaleGuards(S, hl) {
    const pool = G.enemies.filter(e => free(e) && e.level === 0 && e.type === 'guard' && e.weapon && !e.galaT && !e.tag && !e.vip && !e.reinforce && !e.glEscort && !e.def.boss)
      .sort((a, b) => dist(a.x, a.y, hl.x, hl.y) - dist(b.x, b.y, hl.x, hl.y)).slice(0, 2);
    for (const e of pool) { e.glEscort = 'hale'; e.held = true; } S.esc.hale = pool;
  }
  function startEvac(S, quiet) {
    if (S.evac) return; const cv = G.gala.who.corvin; S.evac = true; S.evacAt = G.time; if (!cv || cv.dead) return;
    Object.assign(SCHED.corvin.safe, { level: S.evacPt.level, x: S.evacPt.x, y: S.evacPt.y, face: S.evacPt.face, room: EVAC.room, bg: { ...S.evacBg[0] } });
    cv.gs.spooked = true; S.esc.corvin = [G.gala.who.man, S.guard2].filter(e => e && !e.dead); for (const e of S.esc.corvin) { e.glEscort = 'corvin'; e.held = true; }
    if (quiet) return;
    say(cv, 'Get me out of here!'); if (S.esc.corvin[0]) say(S.esc.corvin[0], 'On me, sir. The yard. Move.', '#ff9a80');
    U.addFeed('CORVIN  two bodyguards are walking him out to the loading yard. Catch him on the way or take him at the gate', RED);
  }
  // the second bodyguard keeps the director's appointments with him while the night is quiet
  function shadow(S, e, cv, dt) {
    if (cv.dead) { if (!e.glFreed) { e.glFreed = 1; e.patrol = null; e.home = { x: e.x, y: e.y, ang: e.ang }; if (calm(e)) e.setState('idle'); } return; }
    const bg = cv.gs && cv.gs.stop && cv.gs.stop.bg; if (!bg || !e.patrol) return;
    if (S.bg2For !== bg) { S.bg2For = bg; const L = G.levels[bg.level]; let best = null, bd = 1e9; const bx = fl(bg.x / T), by = fl(bg.y / T);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (!dx && !dy) continue; const tx = bx + dx, ty = by + dy; if (!L.walkable(tx, ty) || L.P(tx, ty).door || L.P(tx, ty).stairs) continue; const q = c(tx, ty), d = dist(q.x, q.y, bg.x, bg.y) + (L.los(q.x, q.y, bg.x, bg.y) ? 0 : 200) + (dist(q.x, q.y, cv.gs.stop.x, cv.gs.stop.y) < 60 ? 300 : 0); if (d < bd) { bd = d; best = q; } }
      S.bg2 = { level: bg.level, x: (best || bg).x, y: (best || bg).y, face: bg.face }; }
    const post = S.bg2, there = post.level === e.level; let wp = post, far = null;
    if (!there) { const k = M.links[SCHED.corvin.via]; if (!k) return; [wp, far] = k.a.level === e.level ? [k.a, k.b] : [k.b, k.a]; }
    e.patrol[0].x = wp.x; e.patrol[0].y = wp.y; e.pi = 0; if (!calm(e)) { e.glGoT = 0; return; }
    const d = dist(e.x, e.y, wp.x, wp.y), p = G.player;
    if (d > 34) { if (e.state === 'idle') e.setState('patrol'); e.pause = 0; e.glGoT = (e.glGoT || 0) + dt; if (!(e.glGoT > 70 && (e.level !== p.level || dist(e.x, e.y, p.x, p.y) > 900))) return; if (there) { e.x = wp.x; e.y = wp.y; e.path = null; } }
    e.glGoT = 0;
    if (!there) { e.level = far.level; e.x = far.x; e.y = far.y + (far.y < 6 * T ? 30 : 0); e.vx = e.vy = 0; e.path = null; e.pathT = 0; return; }
    if (e.state === 'patrol') e.setState('idle'); e.home = { x: wp.x, y: wp.y, ang: post.face };
  }

  // ============================================================ lockdown, cordon ============================================================
  function lockdown(S, quiet) {
    if (S.locked) return; S.locked = true; const hl = G.gala.who.hale;
    EXITS.length = 0; for (const x of S.lockExits) EXITS.push({ ...x });
    const ex = M.objectives.find(o => o.id === 'exfil'); if (ex) ex.text = 'Leave: the service gate or the north alley';
    if (S.vault && S.vault.spot) Object.assign(SCHED.hale.safe, { level: 0, x: S.vault.spot.x, y: S.vault.spot.y, face: Math.atan2((S.vault.doors[0] || S.vault.spot).y - S.vault.spot.y, (S.vault.doors[0] || S.vault.spot).x - S.vault.spot.x) });
    if (hl && !hl.dead) { hl.gs.spooked = true; pickHaleGuards(S, hl); if (!quiet) say(hl, 'Shutters. Two of you, with me.'); }
    const n = dropShutters(!!quiet); startEvac(S, quiet);
    if (quiet) return;
    U.addFeed('LOCKDOWN  steel shutters are coming down on the auction hall' + (n < S.sh.length ? ' (' + n + ' of ' + S.sh.length + ')' : '') + '. Hale is being walked to the security office', RED);
    U.addFeed('WAY OUT  two exits left: ' + S.lockExits.map(x => x.n).join(' or ') + '. The street front is sealed', GRN);
  }
  function startCordon(S, quiet) {
    if (S.cordon) return; S.cordon = true; S.cd = CORDON; EXITS.length = 0; EXITS.push({ ...S.gate });
    const ex = M.objectives.find(o => o.id === 'exfil'); if (ex) ex.text = 'Reach the service gate before the cordon closes';
    if (quiet) return;
    U.banner('BOTH NAMES DOWN', 'Service gate. ' + CORDON + ' seconds before the block is sealed', '#ffb040', 3.2);
    U.addFeed('CORDON  police are closing the block. The service gate is the only way out: ' + CORDON + ' seconds', RED); HP.audio.play('alert', null, null, .6);
  }
  // put a squad on the street: never inside twelve tiles of you, never where you can see it arrive
  function spawnSquad(S, types, relax, tag) {
    const p = G.player, R0 = M.reinforce, far = q => q.level !== p.level ? 1e6 : dist(q.x, q.y, p.x, p.y), sees = q => q.level === p.level && G.levels[q.level].los(p.x, p.y, q.x, q.y);
    const order = [R0].concat(R0.alt || []).filter(q => G.levels[q.level]).sort((a, b) => (a === R0 ? -1 : b === R0 ? 1 : far(b) - far(a)));
    for (const q of order) {
      if (far(q) < CLEAR) continue; const out = [];
      for (const type of types) { const pos = G.arrivalPoint(q, CLEAR); if (!pos || (!relax && sees(pos))) break;
        const e = new HP.Enemy(type, q.level, pos.x, pos.y, null, { reinforce: 1 }); e.glTeam = tag; G.enemies.push(e); HP.anim.preload(e.spr); e.alertTo(G.lkp || p, true); out.push(e); }
      if (!out.length) continue;
      if (out.length < types.length) S.queue.push({ types: types.slice(out.length), tag, at: G.alarm.t + 1.5 });
      return { entry: q, men: out, first: q === R0 };
    }
    return null;
  }
  const ua0 = G.updateAlarm; G.updateAlarm = (dt) => {
    if (on() && !G.done) { const A = G.alarm, S = G.galaLoud;
      if (A.on) {
        if (!A.reinforced) { A.entryRetry = A.t + 99;   // the engine's own squad never comes: this one does, at twelve seconds
          if (A.t >= TEAM_AT && A.t >= S.tryAt) { const r = spawnSquad(S, TEAM, A.t > TEAM_AT + 18, 1);
            if (r) { A.reinforced = true; S.team = r.men; S.teamAt = A.t; S.teamEntry = { x: r.entry.x, y: r.entry.y, level: r.entry.level, name: r.first ? 'FRONT STEPS' : (r.entry.name || 'SECOND ENTRANCE') }; U.banner(S.teamEntry.name, 'Response team: shield, officer, two rifles', '#ff8040'); U.addFeed('RESPONSE TEAM  four men in by ' + S.teamEntry.name.toLowerCase() + ', sweeping toward the auction hall', RED); HP.audio.play('alert'); }
            else S.tryAt = A.t + 1.5; } }
        for (let i = S.queue.length - 1; i >= 0; i--) { const q = S.queue[i]; if (A.t < q.at) continue; S.queue.splice(i, 1); const r = spawnSquad(S, q.types, A.t > TEAM_AT + 18, q.tag); if (r) { if (q.tag === 1) S.team.push(...r.men); } else { q.at = A.t + 1.5; S.queue.push(q); } }
      }
      // a second wave only if the fight is still going a minute after the first men arrived
      if (S.teamAt != null && !S.wave2) { if (G.alert >= 3) S.fightT += dt; if (S.fightT > WAVE2_AFTER) { const r = spawnSquad(S, WAVE2, true, 2); if (r) { S.wave2 = true; S.wave2At = G.time; S.wave2Men = r.men; U.banner('SECOND WAVE', 'Three more by ' + (r.first ? 'the front steps' : (r.entry.name || 'a second entrance').toLowerCase()), '#ff8040'); HP.audio.play('alert'); } else S.fightT = WAVE2_AFTER - 2; } }
    }
    ua0(dt);
  };
  // the mission's own lockdown line talks about the old plan
  const af0 = U.addFeed; U.addFeed = function (s, col) { if (typeof s === 'string' && s.indexOf('LOCKDOWN  both names') === 0 && on()) return; return af0.apply(this, arguments); };
  // a panel cut by hand drops the shutter circuit with it
  const cp0 = G.cutPanel; G.cutPanel = function (pn, by) { const r = cp0.apply(this, arguments); if (on() && G.galaLoud.down) liftShutters('the panel you cut released them. The hall is open again'); return r; };

  // ============================================================ per frame ============================================================
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    us0(dt); if (!on() || G.done) return;
    const S = G.galaLoud, GS = G.gala, p = G.player, A = G.alarm, cv = GS.who.corvin, hl = GS.who.hale, man = GS.who.man; S.t += dt;
    // ---- lockdown: on the first alarm. shutters follow the alarm after that ----
    if (!S.locked && (GS.lock || G.stats.alarms >= 1)) lockdown(S);
    if (S.locked) { if (A.on && !S.prevOn && !S.down) dropShutters(); if (A.on && S.down) S.alarmSeen = true; if (S.down && S.alarmSeen && !A.on) liftShutters('the alarm has stood down. The hall is open again'); }
    S.prevOn = A.on; tickShutters(dt);
    // ---- the first shot near the director, or anything that scares him: his men walk him out ----
    if (!S.evac && cv && !cv.dead) {
      const n = G.stats.shots | 0; let go = cv.gs.spooked || cv.hp < cv.maxHp || [man, S.guard2].some(e => e && !e.dead && e.state === 'combat');
      if (n > S.shots0 && p.level === cv.level && p.w) { const d = dist(p.x, p.y, cv.x, cv.y); if (d < (p.w.suppressed ? 6 : 17) * T || (inHall(p.x, p.y) && inHall(cv.x, cv.y))) go = true; }
      if (go) startEvac(S);
    }
    S.shots0 = G.stats.shots | 0;
    if (S.evac && cv && !cv.dead && !S.arrived) { const was = S.arrived; S.arrived = escort(S, cv, SCHED.corvin.safe, 108, S.esc.corvin, S.evacBg, dt);   // once he is there he is a man with a pistol and two guards, not a parcel
      if (S.arrived) S.esc.corvin.forEach((e, i) => { if (e.glEscort && !e.dead) release(e, e.level === 0 ? S.evacBg[i] : null); });
      if (S.arrived && !was) { if (S.guard2 && !S.guard2.dead) { S.guard2.patrol = null; } U.addFeed('CORVIN  is in the loading yard behind his bodyguards, waiting for a car', RED); }
      if (S.arrived && man && !man.dead && man.state === 'glwalk') man.setState('patrol'); }
    else if (S.evac && cv && cv.dead && !S.arrived) { for (const e of S.esc.corvin) if (e.glEscort) release(e, null); }
    if (!S.evac && S.guard2 && !S.guard2.dead && cv) shadow(S, S.guard2, cv, dt);
    // ---- Hale: two guards, the security office, the corner no doorway shows ----
    if (S.locked && hl && !hl.dead && S.vault && S.vault.spot && !S.haleIn) { const was = S.haleIn; S.haleIn = escort(S, hl, SCHED.hale.safe, 104, S.esc.hale, S.vault.posts, dt);
      if (S.haleIn) S.esc.hale.forEach((e, i) => { if (e.glEscort && !e.dead) release(e, e.level === 0 ? S.vault.posts[i] : null); }); if (S.haleIn && !was) U.addFeed('HALE  is shut in the security office with two guards. The vent from receiving and the office window still lead in', RED); }
    else if (S.locked && hl && hl.dead && !S.haleIn) { for (const e of S.esc.hale) if (e.glEscort) release(e, null); }
    // ---- both names dead after the alarm rang: one gate, one clock ----
    if (G.alert >= 3) S.fought = true;   // loud is an alarm, or a gunfight that sent the director running
    if (!S.cordon && (G.stats.alarms >= 1 || (S.evac && S.fought)) && G.obj.corvin && G.obj.corvin.done && G.obj.hale && G.obj.hale.done) startCordon(S);
    if (S.cordon && !G.obj.exfil.done) { S.cd -= dt; if (G.dir) G.dir.timer = S.cd > 0 ? { t: S.cd, text: 'CORDON CLOSES', fail: null, gl: 1 } : null;
      if (S.cd <= 0) { G.failWhy = 'The cordon closed with you still inside it.'; U.banner('CORDON CLOSED', 'Contract void', '#ff4a3a', 3); HP.endMission(false); return; } }
    // ---- doorways: a man coming into the hall is lit from behind for a moment ----
    if (p.level === 0) for (const e of G.enemies) { if (e.dead || e.level !== 0) { continue; } const inside = inHall(e.x, e.y);
      if (inside && e.glIn === false && !calm(e) && e.type !== 'dog') { let door = null, bd = 2.2 * T; for (const d of DOORS) { const q = c(d[0], d[1]), dd = dist(e.x, e.y, q.x, q.y); if (dd < bd) { bd = dd; door = q; } }
        if (door) { e.glSil = 1.5; e.glSilAt = door; S.silN++; if (!S.told.sil && inHall(p.x, p.y)) { S.told.sil = 1; U.addFeed('DOORWAY  they come through lit from behind. Dead Eye catches them in the frame', '#8fd0ff'); } } }
      e.glIn = inside; if (e.glSil > 0) { e.glSil -= dt; e.shownA = 1; } }
  };
  // caught in the frame: every round you put into a silhouette is a clean one, and the kill gives focus back
  const hit0 = EP.hit; EP.hit = function (b, hx, hy) {
    const lit = this.glSil > 0 && b && b.team === 0 && on() && !this.dead; if (lit) b.crit = true;
    const r = hit0.apply(this, arguments);
    if (lit && this.dead) { const p = G.player; p.focus = Math.min(100, (p.focus || 0) + 12); F.text(this.x, this.y - 54, 'FRAMED', '#8fd0ff', this.level, true); this.glSil = 0; }
    return r;
  };

  // ============================================================ drawing ============================================================
  // floor layer: exits that are still open, the cases, the light a doorway throws round the man standing in it
  const dh0 = G.drawHides; G.drawHides = (cx, level, t) => {
    if (dh0) dh0(cx, level, t); if (!on()) return; const S = G.galaLoud, p = G.player, pl = .5 + Math.sin(t * 3.2) * .5;
    if (level === 0) {
      for (const a of ARENA) { if (!a.live || a.ch !== 'g' || dist(p.x, p.y, (a.x + .5) * T, (a.y + .5) * T) > 620) continue; const L = G.levels[0], x = a.x * T, y = a.y * T, whole = L.get(a.x, a.y) === 'g';
        cx.fillStyle = 'rgba(28,26,24,.9)'; cx.fillRect(x + 5, y + 5, T - 10, T - 10); cx.fillStyle = 'rgba(92,24,30,.9)'; cx.fillRect(x + 8, y + 8, T - 16, T - 16);
        cx.fillStyle = whole ? '#d9b45a' : '#8a744a'; cx.beginPath(); cx.ellipse(x + T / 2, y + T / 2, 7, 5, (a.x + a.y) * .7, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,240,200,.5)'; cx.fillRect(x + T / 2 - 3, y + T / 2 - 3, 3, 2);
        if (whole) { cx.strokeStyle = 'rgba(190,225,240,.55)'; cx.lineWidth = 1.5; cx.strokeRect(x + 4, y + 4, T - 8, T - 8); cx.fillStyle = 'rgba(200,230,245,.1)'; cx.fillRect(x + 4, y + 4, T - 8, T - 8); cx.fillStyle = 'rgba(255,255,255,.28)'; cx.fillRect(x + 8, y + 7, T * .34, 1.5); } }
      for (const e of G.enemies) { if (!(e.glSil > 0) || e.dead || e.level !== 0 || !e.glSilAt) continue; const k = Math.min(1, e.glSil / .5), d = e.glSilAt;
        const g = cx.createRadialGradient(d.x, d.y, 4, d.x, d.y, 96); g.addColorStop(0, `rgba(255,244,214,${.85 * k})`); g.addColorStop(.45, `rgba(255,236,190,${.42 * k})`); g.addColorStop(1, 'rgba(255,236,190,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(d.x, d.y, 96, 0, 7); cx.fill();
        const a = Math.atan2(e.y - d.y, e.x - d.x) || 0; cx.save(); cx.translate(e.x, e.y); cx.rotate(a); cx.fillStyle = `rgba(0,0,0,${.5 * k})`; cx.beginPath(); cx.moveTo(4, -11); cx.lineTo(120, -20); cx.lineTo(120, 20); cx.lineTo(4, 11); cx.closePath(); cx.fill(); cx.restore(); }
    }
    if (S.locked || S.cordon) { const o = G.objective(), ex = o && o.id === 'exfil';
      for (const x of EXITS) { if (x.level !== level || dist(p.x, p.y, x.x, x.y) > 1100) continue;
        if (!ex) { cx.strokeStyle = `rgba(127,224,160,${.3 + pl * .3})`; cx.lineWidth = 2; cx.setLineDash([9, 7]); cx.lineDashOffset = -t * 18; cx.beginPath(); cx.arc(x.x, x.y, x.r * .8, 0, 7); cx.stroke(); cx.setLineDash([]); }
        cx.font = '700 9px system-ui,sans-serif'; cx.textAlign = 'center'; const s = S.cordon ? 'ONLY EXIT' : 'EXIT OPEN', w = cx.measureText(s).width + 10; cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(x.x - w / 2, x.y - x.r * .8 - 16, w, 12); cx.fillStyle = 'rgba(127,224,160,.95)'; cx.fillText(s, x.x, x.y - x.r * .8 - 7); }
      if (level === 0) for (const x of PR.exits) { if (EXITS.some(q => q.x === x.x && q.y === x.y) || x.level !== 0 || dist(p.x, p.y, x.x, x.y) > 900) continue; cx.strokeStyle = 'rgba(255,90,64,.6)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(x.x - 16, x.y - 16); cx.lineTo(x.x + 16, x.y + 16); cx.moveTo(x.x + 16, x.y - 16); cx.lineTo(x.x - 16, x.y + 16); cx.stroke(); cx.font = '700 9px system-ui,sans-serif'; cx.textAlign = 'center'; cx.fillStyle = 'rgba(255,120,96,.9)'; cx.fillText('SEALED', x.x, x.y - 24); }
    }
  };
  // top layer: the steel itself, and a rim on a man caught in a doorway
  const ds0 = G.drawSecurity; G.drawSecurity = (cx, p, L, onS, t) => {
    if (ds0) ds0(cx, p, L, onS, t); if (!on() || p.level !== 0) return; const S = G.galaLoud;
    for (const s of S.sh) { if (!(s.k > 0)) continue;
      for (const [tx, ty] of s.tiles) { const x = tx * T, y = ty * T; if (!onS(x + T / 2, y + T / 2, 60)) continue; const k = HP.clamp(s.k, 0, 1), shut = !!s.shut[tx + ',' + ty];
        cx.save(); cx.beginPath(); if (s.horiz) cx.rect(x, y, T, T * k); else cx.rect(x, y, T * k, T); cx.clip();
        const g = s.horiz ? cx.createLinearGradient(x, y, x, y + T) : cx.createLinearGradient(x, y, x + T, y); g.addColorStop(0, '#59626c'); g.addColorStop(.5, '#3c444d'); g.addColorStop(1, '#2a3037'); cx.fillStyle = g; cx.fillRect(x, y, T, T);
        cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = 1.2; for (let i = 5; i < T; i += 7) { cx.beginPath(); if (s.horiz) { cx.moveTo(x, y + i); cx.lineTo(x + T, y + i); } else { cx.moveTo(x + i, y); cx.lineTo(x + i, y + T); } cx.stroke(); }
        cx.strokeStyle = 'rgba(210,220,230,.16)'; for (let i = 3; i < T; i += 7) { cx.beginPath(); if (s.horiz) { cx.moveTo(x, y + i); cx.lineTo(x + T, y + i); } else { cx.moveTo(x + i, y); cx.lineTo(x + i, y + T); } cx.stroke(); }
        cx.restore();
        // leading edge: hazard bar while it travels or waits on somebody standing under it
        if (!shut) { const e = T * k; cx.fillStyle = '#e0b020'; if (s.horiz) cx.fillRect(x, y + e - 4, T, 4); else cx.fillRect(x + e - 4, y, 4, T); cx.fillStyle = '#16181b'; for (let i = 0; i < T; i += 12) { if (s.horiz) cx.fillRect(x + i, y + e - 4, 6, 4); else cx.fillRect(x + e - 4, y + i, 4, 6); } }
        else { cx.strokeStyle = 'rgba(0,0,0,.7)'; cx.lineWidth = 2; cx.strokeRect(x + 1, y + 1, T - 2, T - 2); cx.fillStyle = Math.sin(t * 5) > 0 ? '#ff4a3a' : '#5a1a14'; cx.fillRect(x + T / 2 - 2, y + T / 2 - 2, 4, 4); } } }
    for (const e of G.enemies) { if (!(e.glSil > 0) || e.dead || e.level !== 0 || !onS(e.x, e.y, 60)) continue; const k = Math.min(1, e.glSil / .5), a = e.glSilAt ? Math.atan2(e.glSilAt.y - e.y, e.glSilAt.x - e.x) : 0;
      cx.strokeStyle = `rgba(255,246,220,${.85 * k})`; cx.lineWidth = 2.2; cx.beginPath(); cx.arc(e.x, e.y, (e.r || 13) + 5, a - 1.25, a + 1.25); cx.stroke(); }
  };

  // ============================================================ hooks for the other gala files ============================================================
  X.loud = {
    HALL, ARENA, DOORS, SHUT, TEAM, WAVE2, TEAM_AT, WAVE2_AFTER, CORDON,
    get state() { return G.galaLoud; },
    solid: (tx, ty) => ARENA.some(a => a.live && a.x === tx && a.y === ty),     // is this hall tile one of the added cover pieces
    shutterAt, dropShutters: () => dropShutters(false), liftShutters, check,
    lockdown: () => { if (on()) lockdown(G.galaLoud); }, startEvac: () => { if (on()) startEvac(G.galaLoud); }, startCordon: () => { if (on()) startCordon(G.galaLoud); },
    get evacPoint() { return G.galaLoud && G.galaLoud.evacPt; }, get vault() { return G.galaLoud && G.galaLoud.vault; },
    get escorts() { return G.galaLoud && G.galaLoud.esc; }, get exits() { return EXITS.map(x => ({ ...x })); },
    isEscort: e => !!(e && e.glEscort),
  };
})();
