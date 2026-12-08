// "Provenance" staff: every guard at the Aldermoor has a named job, guests who see something behave like people,
// and a quiet incident moves the sale to the print room for the rest of the run.
//   1. JOBS      door staff, a rostrum man, a floor officer, a gallery pair, a service runner, a smoker on a timer. Patrols stop at things worth checking.
//   2. WITNESSES gasp (1.5s) -> walk to the nearest guard -> tell him (2s) -> his radio ring fills. Cow them, knock them out or drop the guard to stop it.
//   3. RELOCATION a found body, an accident on the auction floor or a quiet panic pauses the sale and moves it to the PRINT ROOM.
// Everything is gala-only and reaches the engine through wraps. Hooks for the other gala files are on HP.gala (see the bottom of this file).
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, T = 48, PI = Math.PI, EP = HP.Enemy.prototype, dist = HP.dist, rand = HP.rand, pick = HP.pick;
  const M = HP.missions && HP.missions.gala; if (!M) return;
  const X = HP.gala = HP.gala || {}; X.state = X.state || {}; X.state.relocated = false;
  const AMB = '#ffcf70', JOBC = '#d8c9a0';
  const on = () => !!(G.staff && G.gala && G.mission && G.mission.id === 'gala');
  const calm = e => e.state === 'idle' || e.state === 'patrol' || e.state === 'return';
  const line = (o, s, col, life) => F.texts.push({ x: o.x, y: o.y - 42, s, color: col || '#c9d2dc', t: 0, life: life || 2.4, level: o.level, big: false });
  const nearP = (o, r) => G.player.level === o.level && dist(G.player.x, G.player.y, o.x, o.y) < (r || 560);
  const HALL = [19, 14, 40, 29];
  const inRect = (o, r) => { const tx = o.x / T, ty = o.y / T; return tx >= r[0] && tx < r[2] + 1 && ty >= r[1] && ty < r[3] + 1; };

  // ================= 1. the roster =================
  // Coordinates here are real tile units (a tile centre is n + .5). `at` is the authored entry it replaces.
  const JOBS = {
    door: { n: 'DOOR STAFF', d: 'front steps, checking invitations. They watch anyone who walks past without stopping.' },
    rostrum: { n: 'ROSTRUM GUARD', d: 'stands at the rostrum side and does not leave it.' },
    floor: { n: 'FLOOR OFFICER', d: 'circulates the grand gallery: both staff doors, the bronzes, the back rows.' },
    pair: { n: 'GALLERY PATROL', d: 'two men walking the side galleries together. Each notices within seconds if the other is gone.' },
    pair2: { n: 'GALLERY PATROL', d: '' },
    runner: { n: 'SERVICE RUNNER', d: 'walks the service corridor between the kitchen and the receiving bay.' },
    smoker: { n: 'YARD DOORMAN', d: 'yard door. Steps outside for a cigarette on a timer, alone.' },
    rope: { n: 'STAIR ROPE', d: 'entrance hall, keeps guests off the grand stair.' },
    alley: { n: 'ALLEY PATROL', d: 'west alley' }, yard: { n: 'YARD PATROL', d: 'north alley and loading yard' },
    kitchen: { n: 'KITCHEN DOOR', d: 'kitchen' }, stairs: { n: 'STAFF STAIRS', d: 'staff stairs' }, resto: { n: 'RESTORATION WATCH', d: 'restoration' },
    desk: { n: 'SECURITY DESK', d: 'security office' }, lot: { n: 'LOT GUARD', d: 'the crate in receiving' }, clerk: { n: 'RECEIVING CLERK', d: 'receiving bay' },
    upper: { n: 'OFFICE CORRIDOR', d: 'upper corridor' }, booth: { n: 'LIGHTING BOOTH', d: 'lighting booth' }, mezz: { n: 'MEZZANINE WATCH', d: 'mezzanine' },
    stairhead: { n: 'STAIR HEAD', d: 'grand stair head' }, lounge: { n: 'LOUNGE STEWARD', d: 'members\' lounge' }, terrace: { n: 'TERRACE WATCH', d: 'sculpture terrace' },
    tbar: { n: 'TERRACE STEWARD', d: 'terrace' }, roof: { n: 'ROOF WATCH', d: 'east roof plant' },
    salon: { n: 'SALON DOOR', d: 'print room doors' }, hall: { n: 'HALL WATCH', d: 'the emptied grand gallery' }, spare: { n: 'SECURITY', d: '' },
  };
  const at = (x, y, s, wait) => ({ look: { x: x * T, y: y * T }, say: s, wait: wait || 2.4 });   // a stop with a reason
  const ROSTER = [
    { at: [0, 'guard', 27.8, 38.4], k: 'door' }, { at: [0, 'guard', 31.2, 38.4], k: 'door' },
    { at: [0, 'rifle', 3, 6], k: 'alley', route: [[5.5, 8.5, at(6.5, 8.5, '*tries the kitchen door*')], [4.5, 23.5, at(5.5, 24.5, '*looks up the fire escape*')], [3.5, 34.5, at(4.5, 36.5, '*checks behind the crates*')]] },
    { at: [0, 'rifle', 12, 1.4], k: 'yard', route: [[12.5, 1.9, at(4, 1.9, '*looks down the alley*')], [50.5, 1.9], [56.5, 5.5, at(53.5, 5.5, '*checks the office window*')], [56.5, 28.5, at(56.5, 39, '*looks at the service gate*')], [56.5, 5.5]] },
    { at: [0, 'guard', 54.4, 12.4], k: 'smoker' },
    { at: [0, 'guard', 23.6, 14.6], k: 'rostrum', pos: [27.5, 16.6], face: PI / 2 },
    { at: [0, 'guard', 38.6, 15.4], k: 'floor', pos: [37.5, 15.5], route: [[37.5, 15.5, at(37.5, 13.5, '*tries the staff door*')], [39.5, 21.5, at(39.5, 20.5, '*looks over the bronze*')], [37.5, 29.4, at(36, 24, '*watches the back rows*')], [30.5, 29.5, at(30.5, 16, '*watches the rostrum*', 3)],
      [22.5, 29.4, at(24, 24, '*watches the back rows*')], [20.5, 21.5, at(20.5, 20.5, '*looks over the bronze*')], [22.5, 15.5, at(22.5, 13.5, '*tries the staff door*')]] },
    { at: [0, 'guard', 27.6, 32.6], k: 'rope' },
    { at: [0, 'guard', 13, 15.6], k: 'pair', route: [[13.5, 16.5, at(16.5, 14.5, '*looks over the bronze*')], [8.6, 20.5, at(7.5, 19.5, '*checks the case lock*')], [9.5, 27.5, at(8.5, 29.5, '*looks over the bronze*')], [15.5, 27.5], [30.5, 29.6, at(30.5, 22, '*looks over the room*', 1.6)],
      [43.5, 22.6], [50.5, 22.5, at(52.5, 22.5, '*checks the case lock*')], [50.5, 27.6, at(52.5, 27.5, '*checks the case lock*')], [45.5, 27.5, at(44.5, 28.5, '*looks over the bronze*')], [43.5, 22.6], [30.5, 29.6]] },
    { at: [0, 'guard', 50, 24.6], k: 'pair2', pos: [14.6, 17.2], route: [[14.6, 17.2]] },
    { at: [0, 'guard', 9, 11.4], k: 'runner', route: [[12.5, 8.5, at(9.5, 9.5, '*checks the kitchen trolley*', 3)], [47.5, 11.6], [47.5, 14.6, at(46, 15.5, '*counts the crates*', 3)], [47.5, 11.6]] },
    { at: [0, 'guard', 15, 8], k: 'kitchen' }, { at: [0, 'guard', 21.4, 6.4], k: 'stairs' },
    { at: [0, 'guard', 31.4, 5.4], k: 'resto', route: [[31.9, 5.9, at(32.5, 4.5, '*checks the solvent shelf*')], [25.9, 8.5, at(24.5, 9.5, '*shuts the toolbox*')], [22.5, 7.9, at(19.5, 8.5, '*looks in on the staff room*')], [25.9, 6.5]] },
    { at: [0, 'guard', 47.6, 8], k: 'desk' }, { at: [0, 'heavy', 49.5, 15.6], k: 'lot' },
    { at: [0, 'guard', 43.6, 14.6], k: 'clerk', route: [[44.1, 15.1, at(46, 15.5, '*reads the crate label*')], [51.5, 15.9, at(53.5, 15.9, '*tries the dock doors*')], [50.6, 17.5, at(49, 18.5, '*ticks the manifest*')], [44.6, 17.5, at(43.5, 18.5, '*straightens the cart*')]] },
    { at: [1, 'guard', 22, 11.4], k: 'upper', route: [[20.5, 11.6, at(18.5, 11.5, '*tries the terrace door*')], [28.5, 11.6, at(28.5, 10.5, '*tries the director\'s door*')], [37.5, 11.6, at(37.5, 10.5, '*tries the booth door*')], [39.6, 12.4, at(41.5, 12.5, '*tries the roof door*')]] },
    { at: [1, 'guard', 37.5, 6.4], k: 'booth' },
    { at: [1, 'guard', 20, 15], k: 'mezz', route: [[20.5, 15.5, at(22, 20, '*looks over the rail*')], [39.5, 15.9, at(40.5, 14.5, '*looks over the bronze*')], [39.5, 28.5], [30.5, 28.5, at(30.5, 22, '*looks down at the sale*', 3)], [20.5, 28.4, at(19.5, 29.5, '*looks over the bronze*')]] },
    { at: [1, 'guard', 27.4, 33.6], k: 'stairhead' }, { at: [1, 'guard', 34.6, 34], k: 'lounge' },
    { at: [1, 'rifle', 9, 6.6], k: 'terrace', route: [[9.5, 7.1, at(11.5, 3.5, '*looks at the open ledge*')], [16.1, 9.5], [16.5, 33.5, at(18.5, 33.5, '*tries the lounge door*')], [9.5, 34.5, at(12, 28, '*watches the fountain*')], [8.9, 20.5, at(7.5, 24.5, '*looks down the fire escape*')]] },
    { at: [1, 'guard', 15.6, 30], k: 'tbar' },
    { at: [1, 'rifle', 45, 12], k: 'roof', route: [[45.5, 12.5, at(44, 5, '*looks at the roof hatch*')], [51.5, 12.5, at(49.6, 13.6, '*checks the generator*')], [51.5, 33.5], [44.5, 34.5, at(47.5, 37, '*looks over the edge*')], [43.9, 20.5, at(47, 24.5, '*looks down the skylight*')]] },
  ];
  const SPOTS = {};
  for (const q of ROSTER) {
    const en = M.enemies.find(e => e[0] === q.at[0] && e[1] === q.at[1] && e[2] === q.at[2] && e[3] === q.at[3]); if (!en) continue;
    en[5] = Object.assign(en[5] || {}, { job: q.k }); if (q.face != null) en[5].face = q.face;
    if (q.pos) { en[2] = q.pos[0] - .5; en[3] = q.pos[1] - .5; }
    if (q.route) { en[4] = q.route.map(p => [p[0] - .5, p[1] - .5]); SPOTS[q.k] = q.route.map(p => p[2] || null); }
  }
  // the sale's second room
  const SALON = { name: 'PRINT ROOM', level: 0, rect: [43, 31, 52, 36], lectern: { x: 48 * T, y: 34.5 * T, face: -PI / 2 }, bg: { x: 45.5 * T, y: 34.5 * T, face: -PI / 2 }, aisle: { x: 50.5 * T, y: 32.5 * T, face: PI },
    doors: [{ x: 46.5 * T, y: 29.5 * T, ang: -PI / 2 - .3 }, { x: 49.5 * T, y: 29.5 * T, ang: -PI / 2 + .3 }],
    seats: [[46.5, 32.5], [49.5, 32.5], [45.5, 32.5], [50.5, 32.5], [47.5, 32.5], [48.5, 32.5], [44.5, 32.5], [51.5, 32.5], [45.5, 31.5], [50.5, 31.5], [46.5, 31.5], [49.5, 31.5], [44.5, 33.5], [51.5, 33.5], [43.5, 33.5], [52.5, 33.5]],
    bidders: [[46.6, 33.5], [49.4, 33.5]], rest: [[46.4, 25.7], [48.2, 25.7]], cloak: [20.5, 34.5],
    officer: [[43.5, 24.5, at(41.5, 22.5, '*watches the arch to the hall*', 3)], [48, 27.6, at(48, 31, '*looks in on the sale*', 3)], [51.5, 24.5, at(52.5, 22.5, '*checks the case lock*')]] };
  X.salon = SALON;

  // the director's rostrum stop and his man's aisle post live inside mission_gala; the live objects are reached through the actors
  let STOP = null, STOP0 = null, AISLE = null, AISLE0 = null;
  const OBJ0 = (M.objectives.find(o => o.id === 'corvin') || {}).text;
  function restoreStops() {
    if (STOP && STOP0) { const bg = STOP.bg; Object.assign(STOP, STOP0); STOP.bg = bg; if (bg) Object.assign(bg, STOP0.bg); }
    if (AISLE && AISLE0) Object.assign(AISLE, AISLE0);
    const o = M.objectives.find(o => o.id === 'corvin'); if (o && OBJ0) o.text = OBJ0;
  }

  function give(e, k) { e.job = Object.assign({ k }, JOBS[k] || JOBS.spare); e.jobHome = e.home; }
  function setup(m) {
    const S = G.staff = { t: 0, smoke: null, pair: null, greeted: false, passed: 0, keys: {}, odd: 0, oddCd: 0, aimT: 0, rel: null, relT: 0, relWhy: null, reports: [], log: [], sweep: 0, tick: 0 };
    const cv = G.gala.who.corvin; if (cv && cv.gs && cv.gs.stop && cv.gs.stop.n === 'podium') { STOP = cv.gs.stop; if (!STOP0) STOP0 = Object.assign({}, STOP, { bg: Object.assign({}, STOP.bg) }); }
    const spawn = en => ({ x: (en[2] + .5) * T, y: (en[3] + .5) * T, ang: en[5] && en[5].face != null ? en[5].face : null });
    const put = (e, q) => { if (dist(e.x, e.y, q.x, q.y) > 8 || dist(e.home.x, e.home.y, q.x, q.y) > 8) { e.x = q.x; e.y = q.y; e.vx = e.vy = 0; e.path = null; } const ang = q.ang != null ? q.ang : e.home.ang; e.home = { x: q.x, y: q.y, ang }; e.ang = e.aim = e.lookBase = ang; };
    let a = null, b = null; const free = [], mine = [], held = {};
    for (const e of G.enemies) {
      if (e.reinforce || e.type === 'dog') continue;
      const en = e.idx != null ? m.enemies[e.idx] : null, own = en && en[5] && en[5].job;
      if (e.secOp || e.secDoor) { e.job = { k: 'sec', n: e.secOp ? 'SECURITY OPERATOR' : 'SECURITY ROOM DOOR', d: 'security room', owner: 'secroom' }; continue; }
      if (e.galaT) {
        e.job = { k: 'name', n: e.tag === 'corvin' ? 'AUCTIONEER' : e.tag === 'hale' ? 'HEAD OF SECURITY' : 'DIRECTOR\'S BODYGUARD', d: '', owner: 'schedule' };
        // a bodyguard without a schedule of his own that run variation stood on somebody else's post goes back to where he was written
        if (!e.tag && !e.gs && en && !en[4] && e.patrol && e.patrol.length === 1) { const q = spawn(en); if (dist(e.home.x, e.home.y, q.x, q.y) > 8) { put(e, q); e.patrol[0].x = q.x; e.patrol[0].y = q.y; } }
        continue;
      }
      if (own && en[4]) {                                                    // a route is authored: run variation may not reverse it
        e.patrol = en[4].map(p => ({ x: (p[0] + .5) * T, y: (p[1] + .5) * T })); e.pi = 0; e.jobSpots = SPOTS[own]; give(e, own);
        if (own === 'pair') a = e; if (own === 'pair2') { b = e; e.def = Object.assign({}, e.def, { walk: e.def.walk * 1.2 }); }   // the second man closes up when he falls behind
        continue;
      }
      if (!own) {                                                            // somebody else's standing guard: run variation may have stood him elsewhere, he goes back too
        give(e, 'spare');
        if (en && !en[4] && !e.patrol) { const q = spawn(en);
          if (dist(e.home.x, e.home.y, q.x, q.y) > 8) { if (G.enemies.some(o => o !== e && (o.secOp || o.secDoor) && o.level === e.level && dist(o.x, o.y, q.x, q.y) < 40)) { mine.push(e); free.push(e); } else put(e, q); } }   // his post went to the security room: he takes the one that emptied
        continue;
      }
      // a standing post. Run variation shuffles who stands where: every man goes back to the post his job is written for
      if (e.patrol) { e.patrol = null; e.pi = 0; if (e.state === 'patrol') e.setState('idle'); }
      mine.push(e);
      if (own === 'desk' && G.enemies.some(o => o.secOp && o !== e)) { free.push(e); continue; }      // his chair went to the operator
      put(e, spawn(en)); give(e, own); held[e.idx] = 1;
    }
    // posts left empty (their man took the security room, or the house is short tonight) are filled by whoever that left without one;
    // the jobs the floor depends on borrow a man from a quiet post rather than go unfilled
    const KEY = ['door', 'rostrum', 'smoker', 'rope'], QUIET = ['stairs', 'kitchen', 'lounge', 'tbar', 'stairhead', 'booth'];
    const empty = []; m.enemies.forEach((en, i) => { const k = en[5] && en[5].job; if (k && !en[4] && k !== 'desk' && !held[i]) empty.push({ en, k }); });
    empty.sort((p, q) => (KEY.includes(q.k) ? 1 : 0) - (KEY.includes(p.k) ? 1 : 0));
    for (const { en, k } of empty) {
      let n = free.findIndex(e => e.level === en[0]), e = n >= 0 ? free.splice(n, 1)[0] : null;
      if (!e && KEY.includes(k)) e = mine.find(o => o.job && o.level === en[0] && QUIET.includes(o.job.k)) || null;
      if (e) { put(e, spawn(en)); give(e, k); }
    }
    { const desk = m.enemies.find(en => en[5] && en[5].job === 'desk'); for (const e of free) { put(e, spawn(desk || m.enemies[e.idx])); give(e, 'desk'); } }
    // idle habits were dealt before the men were put back: deal them again (same rule as guards.js)
    for (const e of mine) e.gh = null;
    for (const e of mine) {
      if (e.gh || e.job.k === 'door' || e.job.k === 'smoker') continue; const L = G.levels[e.level];
      const q = mine.find(o => o !== e && !o.gh && o.job.k !== 'door' && o.job.k !== 'smoker' && o.level === e.level && dist(o.x, o.y, e.x, e.y) < 180 && L.los(e.x, e.y, o.x, o.y));
      if (q) { e.gh = { kind: 'chat', partner: q, lead: true, on: false, t: rand(2, 6), say: 1 }; q.gh = { kind: 'chat', partner: e, on: false, t: 0 }; }
      else e.gh = { kind: pick(['smoke', 'phone', 'bored', 'smoke']), on: false, t: rand(2, 9), p: 0 };
    }
    for (const e of mine) {
      if (e.job.k !== 'smoker') continue;
      e.gh = { kind: 'smoke', on: true, t: 1e9, p: 0 };
      const spot = { x: e.home.x, y: e.home.y, ang: PI / 2 }, post = { x: 52.3 * T, y: 12.6 * T, ang: PI };
      e.home = e.jobHome = spot; S.smoke = { e, out: true, t: rand(14, 22), spot, post };
    }
    for (const e of mine) e.jobHome = e.home;
    if (a || b) S.pair = { a, b, posted: false };
  }
  X.setJob = (e, name, desc) => { e.job = { k: 'ext', n: name, d: desc || '', owner: 'ext' }; };

  // patrols stop where there is something to check, and nowhere else
  const pat0 = EP.s_patrol; EP.s_patrol = function (dt, L) {
    const sp = this.jobSpots; if (!sp || !on() || this.galaT || this.gw || !this.patrol || !this.patrol.length) return pat0.call(this, dt, L);
    if (this.pause > 0) { this.pause -= dt; this.vx *= .8; this.vy *= .8; this.look(this.lookBase + Math.sin(this.st * 1.3) * (this.jobAt != null ? .4 : .9), 2, dt); return; }
    this.jobAt = null; const pi = this.pi % this.patrol.length;
    if (!this.goTo(this.patrol[pi], this.def.walk, dt, L)) return;
    this.pi = (pi + 1) % this.patrol.length; this.path = null; this.lookBase = this.aim;
    const s = sp[pi];
    if (!s) { this.pause = this.patrol.length > 1 ? .12 : .25; return; }                             // a corner on the way, not a stop
    this.pause = s.wait; this.lookBase = Math.atan2(s.look.y - this.y, s.look.x - this.x); this.jobAt = pi;
    if (this.playAnim) this.playAnim('idle_look', s.wait);
    if (s.say && nearP(this, 460) && Math.random() < .6) line(this, s.say, '#9fb0c2', 1.8);
  };
  // door staff: face the people coming up the steps; turn and watch anyone who goes by without stopping
  const idle0 = EP.s_idle; EP.s_idle = function (dt) {
    const j = this.job; if (!j || j.k !== 'door' || !on() || this.gw || this.sus > .2 || this.hostileT > 0 || G.alert >= 2 || G.cautionT > 0) return idle0.call(this, dt);
    const S = G.staff, p = G.player, D = this.jobDoor || (this.jobDoor = { still: 0, pass: 0, px: p.x, py: p.y });
    const d = p.level === this.level && !p.dead ? dist(this.x, this.y, p.x, p.y) : 1e9, sp = dt > 0 ? dist(p.x, p.y, D.px, D.py) / dt : 0; D.px = p.x; D.py = p.y;
    this.vx *= .8; this.vy *= .8; const toP = Math.atan2(p.y - this.y, p.x - this.x);
    if (d < 210 && !S.greeted) {
      D.still = sp < 14 ? D.still + dt : 0;
      if (D.still > .6 && d < 140) { S.greeted = true; line(this, pick(['Good evening, sir. Go right in.', 'Thank you, sir. Lot four is up.'])); if (this.playAnim) this.playAnim('idle_shift', 1.4); }
      else {
        if (!D.asked && d < 150) { D.asked = true; line(this, 'Invitation, sir?'); }
        if (!D.called && p.y < this.y - 26 && Math.abs(p.x - 30 * T) < 2.5 * T) { D.called = true; D.pass = 5; S.passed++; line(this, pick(['Sir? ...Sir.', 'He did not stop.']), '#ffd9a0'); }
        this.jobLook = 'player'; this.look(toP, 5, dt); return;
      }
    }
    if (D.pass > 0) { D.pass -= dt; if (d < 520) { this.jobLook = 'player'; this.look(toP, 5, dt); return; } }
    this.jobLook = 'street'; this.look(this.home.ang + Math.sin(this.st * .45 + this.x) * .5, 1.5, dt);
  };
  // the job is named the first time you get a quiet look at the man (same moment types.js names his type)
  const up0 = EP.update; EP.update = function (dt) {
    const seen = this.gtSeen, r = up0.apply(this, arguments);
    if (!seen && this.gtSeen && this.job && !this.dead && on()) F.texts.push({ x: this.x, y: this.y - (HP.gtypeOf && HP.gtypeOf(this) !== 'guard' ? 64 : 50), s: this.job.n, color: JOBC, t: 0, life: 2.2, level: this.level, big: false });
    return r;
  };
  const gb0 = HP.gtypeBrief; HP.gtypeBrief = m => {
    const s = gb0 ? gb0(m) : ''; if (!m || m.id !== 'gala') return s;
    const n = {}; for (const e of m.enemies) { const k = e[5] && e[5].job; if (k) { const key = k === 'pair2' ? 'pair' : k; n[key] = (n[key] || 0) + 1; } }
    const lead = ['door', 'rostrum', 'floor', 'pair', 'runner', 'smoker', 'rope'].filter(k => n[k]), rest = Object.keys(n).filter(k => !lead.includes(k));
    return s + '<div class="rt-h">POSTS TONIGHT</div>' + lead.map(k => `<p class="rt-p"><b style="color:${JOBC}">${n[k] > 1 ? n[k] + ' × ' : ''}${JOBS[k].n}</b>${JOBS[k].d}</p>`).join('') +
      (rest.length ? `<p class="rt-p"><b style="color:${JOBC}">${rest.reduce((t, k) => t + n[k], 0)} MORE ON FIXED POSTS AND ROUNDS</b>${rest.map(k => JOBS[k].d).join(', ')}. Every round stops at a door, a case or a ledge: nobody wanders.</p>` : '');
  };

  function staffTick(S, dt) {
    // posts that trade places (a shift change) trade jobs with them
    S.tick -= dt; if (S.tick <= 0) { S.tick = 1;
      for (const e of G.enemies) { if (e.dead || !e.job || e.patrol || e.job.owner || !e.jobHome || e.home === e.jobHome) continue;
        const o = G.enemies.find(o => o !== e && !o.dead && o.job && o.home === e.jobHome);
        if (o && o.jobHome === e.home) { const j = e.job; e.job = o.job; o.job = j; o.jobHome = o.home; if (S.smoke && S.smoke.e === e) { S.smoke.e = o; o.gh = e.gh; e.gh = null; } else if (S.smoke && S.smoke.e === o) { S.smoke.e = e; e.gh = o.gh; o.gh = null; } }
        e.jobHome = e.home; } }
    // the smoker: half a minute at the yard door, then a cigarette outside, on a clock
    const k = S.smoke;
    if (k && !k.e.dead) { const e = k.e;
      if (e.gh && e.gh.kind === 'smoke') e.gh.on = k.out && e.state === 'idle' && dist(e.x, e.y, k.spot.x, k.spot.y) < 22;
      if (calm(e) && !e.gw && G.alert < 2 && !(G.cautionT > 0) && !G.gala.lock && !G.alarm.on && (e.home === k.spot || e.home === k.post)) { k.t -= dt;
        if (k.t <= 0) { k.out = !k.out; k.t = k.out ? 26 : 34; e.home = e.jobHome = k.out ? k.spot : k.post; if (e.state === 'idle') e.setState('return'); if (nearP(e, 420)) line(e, k.out ? 'Five minutes. Stepping out.' : '*stubs it out*', '#9fb0c2', 1.8); } } }
    // the pair: one leads the round, the other keeps a pace behind his shoulder
    const P = S.pair; if (!P) return; const a = P.a, b = P.b;
    for (const [e, o] of [[a, b], [b, a]]) {
      if (!e || !o || e.dead || !o.dead || e.pairKnown) continue; e.pairT = (e.pairT || 0) + dt;
      if (e.pairT > 2.5 && calm(e) && !e.gw) {                                // reuse the watcher: he calls out, waits, then goes to look
        e.pairKnown = true; line(e, pick(['Where did he go?', 'He was right behind me.']), '#ffd060'); e.gw = { who: o, pos: { x: o.x, y: o.y }, t: 7.01, s: 0 }; if (e.gh) e.gh.on = false; e.pause = Math.max(e.pause || 0, .3);
        S.log.push({ k: 'pair', t: G.time, idx: e.idx });
      }
    }
    if (P.posted || !a || !b) return;
    if (a.dead && !b.dead) { if (!P.promoted && b.pairKnown && calm(b) && !b.gw && b.sus < .2) { P.promoted = true; b.patrol = a.patrol.map(p => ({ x: p.x, y: p.y })); b.jobSpots = a.jobSpots; b.pi = a.pi % b.patrol.length; if (b.state !== 'patrol') b.setState('patrol'); } return; }
    if (a.dead || b.dead || a.level !== b.level) return;
    if (b.state === 'patrol' && !b.gw && b.patrol && b.patrol.length === 1) {
      const h = a.moveAng != null ? a.moveAng : a.aim, L = G.levels[a.level], ok = (x, y) => L.walkable(Math.floor(x / T), Math.floor(y / T));
      let sx = a.x - Math.cos(h) * 40 - Math.sin(h) * 18, sy = a.y - Math.sin(h) * 40 + Math.cos(h) * 18;
      if (!ok(sx, sy)) { sx = a.x - Math.cos(h) * 36; sy = a.y - Math.sin(h) * 36; if (!ok(sx, sy)) { sx = a.x; sy = a.y; } }
      b.patrol[0].x = sx; b.patrol[0].y = sy; b.pi = 0; const d = dist(b.x, b.y, sx, sy);
      if (d > 28) { if (b.pause > 0) { b.pause = 0; b.path = null; } } else if (d < 22 || b.pause > 0) { b.pause = Math.max(b.pause, .25); b.lookBase = (a.pause > 0 ? a.lookBase : a.aim) + .9; }
    }
    if (a.state === 'patrol' && calm(b) && dist(a.x, a.y, b.x, b.y) > 112) a.pause = Math.max(a.pause, .4);
  }

  // ================= 2. witnesses =================
  const LIVE = { gasp: 1, walk: 1, tell: 1 };
  const carrying = v => !!(v.wit && v.wit.carry && LIVE[v.wit.stage] && v.state === 'witness');
  const pw0 = HP.pendingWitnesses; HP.pendingWitnesses = () => (pw0 ? pw0() : 0) + (on() ? (G.civs || []).filter(carrying).length : 0);
  X.witnesses = () => on() ? (G.civs || []).filter(carrying) : [];
  const outfit = p => p.disguised ? (p.disguiseRank || 'guard') + ' uniform' : 'evening clothes';
  function aiming(p) {
    if ((I.touchAimMode || I.mode === 'twin') && I.aim && I.aim.active) return true;
    return G.time - (p.an && p.an.fireAt != null ? p.an.fireAt : -9) < 1.2;
  }
  function move(v, L, dt) {
    const x = v.x, y = v.y; v.x += v.vx * dt; v.y += v.vy * dt; L.collide(v);
    const d = Math.min(Math.hypot(v.x - x, v.y - y), Math.hypot(v.vx, v.vy) * dt); v.walk = (v.walk || 0) + d; v.groundSpeed = dt > 0 ? d / dt : 0; if (d > .01) v.travelAngle = Math.atan2(v.y - y, v.x - x);
  }
  function step(v, L, dt, speed) {
    const w = v.wit; let n = w.path && w.path[w.pk]; while (n && dist(v.x, v.y, n.x, n.y) < 9) n = w.path[++w.pk];
    if (!n) { v.vx = v.vy = 0; move(v, L, dt); return true; }
    const a = Math.atan2(n.y - v.y, n.x - v.x), s = Math.min(speed, dist(v.x, v.y, n.x, n.y) / Math.max(dt, .001));
    v.ang = HP.turnTo(v.ang, a, dt * 8); v.vx = Math.cos(a) * s; v.vy = Math.sin(a) * s;
    const door = L.doors.get(Math.floor((v.y + Math.sin(a) * 20) / T) * L.w + Math.floor((v.x + Math.cos(a) * 20) / T)); if (door) door.hold = .8;
    move(v, L, dt); return false;
  }
  const okGuard = (e, v) => !e.dead && e.weapon && e.type !== 'dog' && !e.gdSurr && !e.galaT && !e.tag && !e.secOp && e.level === v.level && e.state !== 'combat' && e.state !== 'alarmrun' && !e.grabbed;
  function nearestGuard(v, L) {
    const c = G.enemies.filter(e => okGuard(e, v)).sort((a, b) => dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y));
    for (const e of c.slice(0, 4)) { const p = L.path(v.x, v.y, e.x, e.y, null); if (p && p.length) return [e, p]; if (dist(e.x, e.y, v.x, v.y) < 60) return [e, []]; }
    return null;
  }
  function begin(S, v, e) {
    const n = S.keys[e.key] = (S.keys[e.key] || 0) + 1, p = G.player; v.seen = v.seen || {}; v.seen[e.key] = 1;
    v.state = 'witness'; v.appointment = null; v.vx = v.vy = 0; v.stare = 0;
    v.wit = { kind: e.kind, at: { x: e.x, y: e.y, level: e.level }, hostile: e.kind !== 'body' || !e.acc, id: !!e.id, outfit: e.id ? outfit(p) : undefined, stage: 'gasp', t: 0, carry: n <= 2, key: e.key, t0: G.time, body: e.who || null, rep: 0 };
    if (n <= 3) line(v, pick(e.kind === 'body' ? ['*gasps*', '"Oh my god."', '"Is he...?"'] : e.kind === 'weapon' ? ['*gasps*', '"He has a gun."'] : ['*gasps*', '"What is he doing?"']), '#e8e2d0', 1.5);
    if (n === 1) { S.log.push({ k: 'gasp', kind: e.kind, id: v.witnessId, t: G.time }); if (!S.tip) { S.tip = 1; U.addFeed('WITNESS  a guest is going for the nearest guard. Point a weapon at them, knock them out, or reach the guard first', AMB); } }
  }
  function cow(S, v) {
    const was = v.wit; v.state = 'cower'; v.t = 0; v.vx = v.vy = 0; v.groundSpeed = 0; v.appointment = null;
    v.wit = { stage: 'cowed', kind: was ? was.kind : 'weapon', carry: false, t: 0 }; line(v, pick(['"Please. I saw nothing."', '"Don\'t. I won\'t say a word."']), '#e8e2d0', 1.8);
    S.log.push({ k: 'cowed', id: v.witnessId, t: G.time });
  }
  function knockOut(S, v, p) {
    v.state = 'dead'; v.t = 0; v.ko = true; v.wit = null; v.vx = v.vy = 0; v.ang = p.ang + PI; HP.audio.play('bodyfall', v.x, v.y, .5); F.text(v.x, v.y - 38, 'OUT COLD', '#c9d2dc', v.level);
    S.log.push({ k: 'ko', id: v.witnessId, t: G.time });
  }
  // what a guest can see this frame. Runs before the crowd update so a quiet sighting never becomes a stampede.
  function sense(S, dt) {
    const p = G.player, cs = G.civs; if (!cs || !cs.length) return;
    const ev = [];
    for (const e of G.enemies) { if (!e.dead || e.hidden || e.gdStash) continue; const b = G.bodies.find(q => q.e === e); if (b && b.tuck) continue; ev.push({ kind: 'body', x: e.x, y: e.y, level: e.level, r: 130, key: 'b' + (e.idx != null ? e.idx : e.name), acc: !!(b && b.acc), who: e }); }
    let aim = false, target = null;
    if (!p.dead) {
      if (p.state === 'melee' || p.state === 'takedown' || p.hostage) ev.push({ kind: 'violence', x: p.x, y: p.y, level: p.level, r: 190, id: true, key: 'v' + Math.floor(G.time / 8) });
      aim = aiming(p); S.aimT = aim ? S.aimT + dt : 0;
      // a swing that lands on a guest puts them on the floor
      if (p.state === 'melee' && p.ml && !p.ml.civ && p.st > .1) {
        let best = null, bd = 48; for (const v of cs) { if (v.state === 'dead' || v.level !== p.level) continue; const d = dist(v.x, v.y, p.x, p.y); if (d < bd && Math.abs(HP.angDiff(p.ang, Math.atan2(v.y - p.y, v.x - p.x))) < 1.1) { bd = d; best = v; } }
        if (best) { p.ml.civ = true; knockOut(S, best, p); }
      }
      if (aim && S.aimT > .25) {
        let bd = 210; const L = G.levels[p.level];
        for (const v of cs) { if (v.level !== p.level || v.state === 'dead' || v.state === 'flee' || v.state === 'scared') continue; const d = dist(v.x, v.y, p.x, p.y); if (d < bd && Math.abs(HP.angDiff(p.ang, Math.atan2(v.y - p.y, v.x - p.x))) < .3 && L.los(p.x, p.y, v.x, v.y)) { bd = d; target = v; } }
        if (target && (target.state === 'calm' || (target.state === 'witness' && target.wit && target.wit.stage !== 'usher'))) cow(S, target);
        if (target || G.time - (p.an.fireAt != null ? p.an.fireAt : -9) < 1.2) ev.push({ kind: 'weapon', x: p.x, y: p.y, level: p.level, r: 170, id: true, key: 'w' + Math.floor(G.time / 8) });
      }
    }
    // odd, not criminal: they stare and remember
    S.oddCd -= dt;
    const zones = M.guest && M.guest.zones, tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
    const odd = !p.dead && p.level === 0 && p.state === 'normal' && !p.hidden && (p.stance !== 'stand' || p.sprinting) && zones && zones.some(z => tx >= z[0] && ty >= z[1] && tx <= z[2] && ty <= z[3]);
    let stared = 0;
    for (const v of cs) {
      if (v.state !== 'calm') continue; const L = G.levels[v.level];
      if (v.stare > 0) { v.stare -= dt; v.ang = HP.turnTo(v.ang, Math.atan2(p.y - v.y, p.x - v.x), dt * 6); if (v.stare <= 0) v.back = 1.2; }
      else if (v.back > 0) { v.back -= dt; if (v.ang0 != null) v.ang = HP.turnTo(v.ang, v.ang0, dt * 4); }
      let hit = null, old = null;
      for (const e of ev) { if (e.level !== v.level || target === v || dist(e.x, e.y, v.x, v.y) >= e.r || !L.los(v.x, v.y, e.x, e.y)) continue; if (v.seen && v.seen[e.key]) { if (e.who) old = e; continue; } hit = e; break; }
      if (hit) { begin(S, v, hit); continue; }
      if (old) { v.state = 'witness'; v.appointment = null; v.vx = v.vy = 0; v.wit = { kind: 'body', at: { x: old.x, y: old.y, level: old.level }, stage: 'shaken', t: 0, rep: 0, carry: false, t0: G.time, body: old.who }; continue; }   // a body they already know about: they keep their distance
      if (odd && S.oddCd <= 0 && stared < 3 && v.level === p.level && !v.appointment && dist(v.x, v.y, p.x, p.y) < 150 && L.los(v.x, v.y, p.x, p.y)) {
        if (v.ang0 == null || !(v.back > 0)) v.ang0 = v.ang; v.stare = 1.8; v.back = 0; v.remember = (v.remember || 0) + 1; if (!stared) F.text(v.x, v.y - 38, '?', '#e8e2d0', v.level); stared++;
      }
    }
    if (stared) { S.oddCd = 3; S.odd++; X.state.odd = S.odd; try { if (X.odd) X.odd(p.x, p.y); } catch (err) { console.warn('gala odd', err); } }
  }
  function deliver(S, v, g) {
    const w = v.wit; w.stage = 'done'; w.t = 0; w.carry = false; v.reported = true;
    const o = v.observation = { x: w.at.x, y: w.at.y, level: w.at.level, outfit: w.outfit }; if (w.id) o.identified = true;
    if (w.hostile) {
      g.alertTo(o, true); if (w.id) HP.contactMemory(g, 'civilian report', v, o, w.outfit);
      if (!(g.gdCall0 > 0) && g.state !== 'combat') g.callT = g.gdCall0 = (g.def.radio ? 4.5 : 7) * (g.gdRadK || 1);     // his radio ring: stop him before it fills
    } else g.alertTo(o, false);
    const msg = 'A guest told ' + g.name + (w.kind === 'body' ? (w.hostile ? ' about a body' : ' about the accident') : w.kind === 'weapon' ? ' about a man with a gun' : ' about an attack');
    if (HP.witnessEvent) HP.witnessEvent('civilian', msg, o, v, [g]); U.addFeed(msg, '#ffcd80');
    line(g, w.hostile ? 'Stay here. I am calling it in.' : 'Stay back. I will take a look.', '#ffd060', 2);
    S.reports.push({ kind: w.kind, hostile: w.hostile, guard: g.idx, t: G.time }); S.log.push({ k: 'told', kind: w.kind, guard: g.idx, id: v.witnessId, t: G.time });
  }
  function witnessTick(S, dt) {
    const cs = G.civs, p = G.player;
    for (let i = cs.length - 1; i >= 0; i--) {
      const v = cs[i], w = v.wit, L = G.levels[v.level];
      if (!w) { if (v.state === 'witness') v.state = 'calm'; continue; }
      if (v.state === 'dead') { v.wit = null; continue; }
      if (w.stage === 'cowed') { w.t += dt; if (v.state !== 'cower') { v.wit = null; continue; } if (w.t > 15 && !nearP(v, 420)) { v.state = 'calm'; v.wit = null; v.witDone = true; } continue; }
      if (v.state !== 'witness') { v.wit = null; continue; }
      if (G.panicAt && G.panicAt.t >= (w.t0 || 0) && G.panicAt.level === v.level) {                 // it got loud: they run like everyone else
        if (w.at) { v.observation = { x: w.at.x, y: w.at.y, level: w.at.level }; if (w.id) { v.observation.identified = true; v.observation.outfit = w.outfit; } }
        v.state = 'scared'; v.delay = .15; v.wit = null; continue;
      }
      w.t += dt;
      if (w.stage === 'gasp') {
        const a = Math.atan2(v.y - w.at.y, v.x - w.at.x), k = w.t < 1.1 ? 42 : 0; v.ang = HP.turnTo(v.ang, a + PI, dt * 10); v.vx = Math.cos(a) * k; v.vy = Math.sin(a) * k; move(v, L, dt);
        if (w.t >= 1.5) { w.stage = w.carry ? 'walk' : 'shaken'; w.t = 0; w.rep = 0; }
      } else if (w.stage === 'shaken') {
        v.vx = v.vy = 0; v.groundSpeed = 0; w.rep -= dt;
        if (w.rep <= 0) { w.rep = .5; const b = w.body; const vis = b ? b.dead && !b.hidden && !b.gdStash && dist(b.x, b.y, v.x, v.y) < 190 && L.los(v.x, v.y, b.x, b.y) : w.t < 6; if (!vis) { v.state = 'calm'; v.wit = null; } }
      } else if (w.stage === 'walk') {
        w.rep -= dt;
        if (w.rep <= 0 || !w.guard || !okGuard(w.guard, v)) { w.rep = 1.2; const q = nearestGuard(v, L); if (q) { w.guard = q[0]; w.path = q[1]; w.pk = 0; } else { w.guard = null; w.path = null; if (!w.lost) { w.lost = 1; line(v, '"Security? Anyone?"', '#e8e2d0', 1.8); } } }
        const g = w.guard;
        if (!g) { v.vx = v.vy = 0; v.groundSpeed = 0; }
        else if (dist(v.x, v.y, g.x, g.y) < 58 && L.los(v.x, v.y, g.x, g.y)) {
          w.stage = 'tell'; w.t = 0; v.vx = v.vy = 0; v.groundSpeed = 0;
          line(v, w.kind === 'body' ? (w.hostile ? '"There is a man on the floor back there!"' : '"Something fell. A man is hurt!"') : w.kind === 'weapon' ? '"That man has a gun!"' : '"He attacked someone. I saw it!"', '#fff0d0', 2);
          S.log.push({ k: 'tell', id: v.witnessId, guard: g.idx, t: G.time });
        } else step(v, L, dt, 104);
      } else if (w.stage === 'tell') {
        const g = w.guard; v.vx = v.vy = 0; v.groundSpeed = 0;
        if (!g || g.dead || g.gdSurr) { w.stage = 'gasp'; w.t = .9; w.guard = null; line(v, '"No..."', '#e8e2d0', 1.2); continue; }   // the man they were telling went down: they look for another
        if (g.state === 'combat' || g.state === 'alarmrun') { w.stage = 'done'; w.t = 0; w.carry = false; continue; }
        if (dist(v.x, v.y, g.x, g.y) > 96) { w.stage = 'walk'; w.t = 0; w.rep = 0; continue; }
        v.ang = HP.turnTo(v.ang, Math.atan2(g.y - v.y, g.x - v.x), dt * 8);
        if (calm(g)) { g.vx *= .5; g.vy *= .5; g.pause = Math.max(g.pause || 0, .3); g.lookBase = Math.atan2(v.y - g.y, v.x - g.x); g.look(g.lookBase, 6, dt); if (g.gh) g.gh.on = false; }
        if (w.t >= 2) deliver(S, v, g);
      } else if (w.stage === 'done') {
        v.vx = v.vy = 0; v.groundSpeed = 0; if (w.t > 4) { v.state = 'calm'; v.wit = null; v.witDone = true; }
      } else if (w.stage === 'usher') {
        if (w.delay > 0) { w.delay -= dt; w.t = 0; v.vx = v.vy = 0; v.groundSpeed = 0; continue; }
        const done = !w.path || step(v, L, dt, 68) || (w.t > 60 && v.a < .05);
        if (done) {
          if (w.leave) { cs.splice(i, 1); continue; }
          if (dist(v.x, v.y, w.to.x, w.to.y) > 30 && (v.a < .05 || !w.path)) { v.x = w.to.x; v.y = w.to.y; }
          v.state = 'calm'; v.wit = null; v.ang = w.face; v.ang0 = null; v.hx = v.x; v.hy = v.y; v.vx = v.vy = 0; v.groundSpeed = 0;
        }
      }
    }
  }
  const POSE = {};
  const dc0 = G.drawCivs; G.drawCivs = (c, level, dead) => {
    if (!on() || dead || !dc0) return dc0 && dc0(c, level, dead);
    const sw = [];
    for (const v of G.civs) { const w = v.wit; if (!w || v.level !== level || v.state !== 'witness') continue; sw.push(v); if (w.stage === 'usher') { v.state = 'calm'; v.appointment = POSE; } else v.state = w.stage === 'done' ? 'calm' : 'flee'; }
    try { dc0(c, level, dead); } finally { for (const v of sw) { v.state = 'witness'; v.appointment = null; } }
    // a guest carrying a report: a small speech mark over the head
    for (const v of sw) {
      if (!carrying(v) || v.a < .05) continue; const x = v.x, y = v.y - 36 + Math.sin(G.time * 5 + v.ph) * 1.5;
      c.save(); c.globalAlpha *= v.a; c.fillStyle = 'rgba(22,17,10,.9)'; c.strokeStyle = AMB; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x - 8, y - 8); c.lineTo(x + 8, y - 8); c.lineTo(x + 8, y + 3); c.lineTo(x + 2, y + 3); c.lineTo(x, y + 7); c.lineTo(x - 2, y + 3); c.lineTo(x - 8, y + 3); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = AMB; c.fillRect(x - 1, y - 6, 2, 5); c.fillRect(x - 1, y, 2, 2); c.restore();
    }
  };

  // ================= 3. the sale moves =================
  function usher(v, x, y, face, leave, delay) {
    const L = G.levels[v.level]; v.state = 'witness'; v.appointment = null; v.stare = 0;
    v.wit = { stage: 'usher', to: { x, y }, face, leave: !!leave, path: L.path(v.x, v.y, x, y, null), pk: 0, t: 0, delay: delay || 0, carry: false };
  }
  function moveStop() {
    if (!STOP || !STOP0 || STOP.x !== STOP0.x || STOP.y !== STOP0.y) return;                       // the schedule file already moved it
    Object.assign(STOP, { x: SALON.lectern.x, y: SALON.lectern.y, face: SALON.lectern.face, room: 'the print room', rig: null });
    if (STOP.bg) Object.assign(STOP.bg, SALON.bg);
  }
  const hallGuards = () => G.enemies.filter(e => !e.dead && e.weapon && !e.galaT && !e.reinforce && e.level === 0 && e.job && (e.patrol ? e.patrol.some(q => inRect(q, HALL)) : inRect(e.home, HALL)));
  X.hallGuards = () => on() ? hallGuards() : [];
  function repost(S, R, instant) {
    const by = k => G.enemies.find(e => !e.dead && e.job && e.job.k === k), id = i => i == null ? null : G.enemies.find(e => !e.dead && e.idx === i);
    const P = S.pair || {}, rost = by('rostrum'), flo = by('floor');
    const keeper = (R.keeper != null && id(R.keeper)) || rost || flo || null;
    const doors = (R.doors ? R.doors.map(id) : [P.a, P.b, flo, by('rope')]).filter(e => e && !e.dead && e !== keeper).slice(0, 2);
    R.keeper = keeper ? keeper.idx : null; R.doors = doors.map(e => e.idx);
    if (S.pair) S.pair.posted = true;
    doors.forEach((e, i) => { const q = SALON.doors[i]; e.patrol = null; e.jobSpots = null; e.pi = 0; e.home = { x: q.x, y: q.y, ang: q.ang }; give(e, 'salon'); e.gtSeen = 0; if (e.gh) e.gh.on = false;
      if (instant) { e.x = q.x; e.y = q.y; e.ang = e.aim = q.ang; e.vx = e.vy = 0; if (calm(e)) e.setState('idle'); } else if (calm(e)) e.setState('return'); });
    if (keeper) { const home = keeper.patrol ? { x: 27.5 * T, y: 16.6 * T, ang: PI / 2 } : keeper.home; keeper.patrol = null; keeper.jobSpots = null; keeper.home = home; give(keeper, 'hall'); keeper.gtSeen = 0; if (keeper.state === 'patrol') keeper.setState('return'); }
    if (flo && flo !== keeper && !doors.includes(flo)) {                                          // the floor officer follows the crowd
      flo.patrol = SALON.officer.map(q => ({ x: q[0] * T, y: q[1] * T })); flo.jobSpots = SALON.officer.map(q => q[2] || null); flo.pi = 0; flo.job.d = 'circulates the east gallery outside the print room';
      if (instant) { flo.x = flo.patrol[0].x; flo.y = flo.patrol[0].y; flo.path = null; } if (calm(flo)) flo.setState('patrol');
    }
  }
  function relocate(S, why, saved) {
    if (S.rel) return false;
    const R = S.rel = saved || { why, t: G.time, seats: {}, left: [], n: 0, phase: null }; X.state.relocated = true; X.state.salon = SALON.name;
    try { if (typeof X.relocate === 'function') X.relocate('salon'); } catch (err) { console.warn('gala relocate', err); }
    moveStop(); repost(S, R, !!saved);
    const o = G.obj && G.obj.corvin; if (o && !o.done && o.def) o.def.text = 'Eliminate Ansel Corvin: the sale has moved to the print room';
    if (saved) {
      for (let i = G.civs.length - 1; i >= 0; i--) { const v = G.civs[i], s = R.seats[v.witnessId];
        if (R.left.includes(v.witnessId)) { G.civs.splice(i, 1); continue; }
        if (s && v.state !== 'dead') { v.x = v.hx = s[0]; v.y = v.hy = s[1]; v.ang = s[2]; v.state = 'calm'; v.wit = null; v.appointment = null; v.vx = v.vy = 0; } }
      R.phase = null;
    } else {
      U.addFeed('AUCTION MOVED  ' + why + '. The sale goes on in the print room; the grand gallery is left to one guard', AMB);
      S.log.push({ k: 'relocate', why, t: G.time });
    }
    return true;
  }
  function relocTick(S, dt) {
    const A = G.gala, R = S.rel;
    if (!R) {
      if (A.lock || G.alarm.on || G.stats.alarms > 0) { S.relT = 0; return; }                       // a full alarm is the lockdown's business, not ours
      if (!S.relWhy) {
        if (G.bodies.some(b => b.found && !b.stash && !b.acc)) S.relWhy = 'a body was found';
        else if (G.bodies.some(b => b.acc && b.level === 0 && inRect(b, HALL))) S.relWhy = 'there was an accident on the auction floor';
        else if (G.panicAt) S.relWhy = 'the room took fright';
        else if (S.reports.length) S.relWhy = 'a guest raised a complaint';
        if (!S.relWhy) return;
      }
      if (G.alert < 3) S.relT += dt;
      if (S.relT > 6) relocate(S, S.relWhy);
      return;
    }
    // his man's aisle post for the final bid follows the lectern
    const man = A.who.man, st = man && man.gs && man.gs.stop;
    if (st && !AISLE && st.level === 0 && st.x === 36.5 * T && st.y === 16.5 * T && st.n == null) { AISLE = st; AISLE0 = Object.assign({}, st); }
    if (AISLE && AISLE.x === AISLE0.x) Object.assign(AISLE, SALON.aisle);
    if (A.lock || G.alarm.on) return;                                                              // a lockdown takes the building over
    // guests still in the hall are walked across; the room holds sixteen, the rest call for their coats
    S.sweep -= dt;
    if (S.sweep <= 0) { S.sweep = 1.5;
      const exit = (M.civExit || [])[0];
      for (const v of G.civs) {
        if (v.level !== 0 || R.seats[v.witnessId] || R.left.includes(v.witnessId) || !(v.state === 'calm' || v.state === 'cower') || !inRect(v, HALL)) continue;
        if (v.mode === 'porter') { usher(v, SALON.cloak[0] * T, SALON.cloak[1] * T, 0, false, rand(0, 2)); R.seats[v.witnessId] = [SALON.cloak[0] * T, SALON.cloak[1] * T, 0]; continue; }
        const bi = v.mode === 'bidder' ? A.bidders.indexOf(v) : -1, s = bi >= 0 ? SALON.bidders[bi] : SALON.seats[R.n];
        if (s) { if (bi < 0) R.n++; R.seats[v.witnessId] = [s[0] * T, s[1] * T, PI / 2]; usher(v, s[0] * T, s[1] * T, PI / 2, false, rand(0, 3)); }
        else if (exit) { R.left.push(v.witnessId); usher(v, exit.x + rand(-20, 20), exit.y, PI / 2, true, rand(0, 4)); }
      }
    }
    // the cast's cues: bidders stand in the print room for a lot and out in the east gallery between lots; the porter has no errand in the hall
    if (A.phase !== R.phase) { R.phase = A.phase;
      const live = A.phase === 'bids' || A.phase === 'hammer';
      (A.bidders || []).forEach((v, i) => { if (!v || v.state !== 'calm') return; const s = live ? SALON.bidders[i] : SALON.rest[i]; if (s) G.sendCivilian(v, s[0] * T, s[1] * T, live ? PI / 2 : -PI / 2); });
      if (A.porter && A.porter.state === 'calm' && A.phase === 'bids') G.sendCivilian(A.porter, SALON.cloak[0] * T, SALON.cloak[1] * T, 0);
    }
  }

  // ================= wiring =================
  const fail = err => { console.error('gala_staff', err); X.staffError = String(err && err.stack || err); G.staff = null; };
  const st0 = G.start; G.start = m => {
    const r = st0(m); restoreStops(); G.staff = null; X.state.relocated = false; X.state.salon = null; X.state.odd = 0; X.staffError = null;
    if (!m || m.id !== 'gala' || !G.gala) return r;
    try { setup(m); } catch (err) { fail(err); }
    return r;
  };
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    const S = on() && !G.done ? G.staff : null;
    if (S) { try { sense(S, dt); } catch (err) { fail(err); } }
    us0(dt);
    if (!S || G.staff !== S || G.done) return;
    try { S.t += dt; staffTick(S, dt); witnessTick(S, dt); relocTick(S, dt); } catch (err) { fail(err); }
  };
  // checkpoints: the move, the door greeting, the smoker's clock and any guest still carrying a report
  const ss0 = M.saveState, rs0 = M.restoreState;
  M.saveState = () => {
    const o = ss0 ? ss0() : {}, S = G.staff; if (!S || !o) return o;
    o.staff = structuredClone({ rel: S.rel, relWhy: S.relWhy, relT: S.relT, greeted: S.greeted, passed: S.passed, keys: S.keys, odd: S.odd, reports: S.reports, smoke: S.smoke ? { out: S.smoke.out, t: S.smoke.t } : null,
      pairKnown: S.pair ? [S.pair.a, S.pair.b].filter(e => e && e.pairKnown).map(e => e.idx) : [],
      carriers: (G.civs || []).filter(carrying).map(v => ({ id: v.witnessId, kind: v.wit.kind, at: v.wit.at, hostile: v.wit.hostile, wid: v.wit.id, outfit: v.wit.outfit, key: v.wit.key })),
      cowed: (G.civs || []).filter(v => v.wit && v.wit.stage === 'cowed').map(v => v.witnessId) });
    return o;
  };
  M.restoreState = saved => {
    const mine = saved && saved.staff; let rest = saved; if (mine) { rest = Object.assign({}, saved); delete rest.staff; }
    if (rs0) rs0(rest); const S = G.staff; if (!mine || !S) return;
    try {
      const q = structuredClone(mine); Object.assign(S, { relWhy: q.relWhy, relT: q.relT, greeted: q.greeted, passed: q.passed, keys: q.keys || {}, odd: q.odd || 0, reports: q.reports || [] }); X.state.odd = S.odd;
      if (q.smoke && S.smoke) { const k = S.smoke, e = k.e; k.out = q.smoke.out; k.t = q.smoke.t; e.home = e.jobHome = k.out ? k.spot : k.post; if (calm(e)) { e.x = e.home.x; e.y = e.home.y; e.setState('idle'); } }
      if (S.pair) for (const e of [S.pair.a, S.pair.b]) if (e && (q.pairKnown || []).includes(e.idx)) e.pairKnown = true;
      for (const v of G.civs) { if (v.state === 'witness') v.state = 'calm'; v.wit = null; }
      for (const c of q.carriers || []) { const v = G.civs.find(v => v.witnessId === c.id); if (!v || v.state !== 'calm') continue; v.state = 'witness'; v.appointment = null; v.wit = { kind: c.kind, at: c.at, hostile: c.hostile, id: c.wid, outfit: c.outfit, stage: 'gasp', t: 1, carry: true, key: c.key, t0: G.time, rep: 0 }; }
      for (const id of q.cowed || []) { const v = G.civs.find(v => v.witnessId === id); if (v && v.state !== 'dead') { v.state = 'cower'; v.wit = { stage: 'cowed', carry: false, t: 0 }; } }
      if (q.rel) relocate(S, q.rel.why, q.rel);
    } catch (err) { fail(err); }
  };

  // ---- hooks for the other gala files ----
  // HP.gala.state.relocated   true once the sale has moved (the porter has no reason to be in the hall after that)
  // HP.gala.state.salon       'PRINT ROOM' once moved;  HP.gala.salon: the room's rect, lectern and door posts
  // HP.gala.state.odd         how many times guests have stared at odd behaviour; HP.gala.odd(x, y) is called each time if another file defines it
  // HP.gala.relocate('salon') called, if another file defines it, at the moment of the move (before this file moves the rostrum stop itself)
  // HP.gala.staff.relocate(why) forces the move; .witnesses() guests carrying a report; .hallGuards(); HP.gala.setJob(e, name, desc) names an added guard
  X.staff = { JOBS, SALON, relocate: why => on() ? relocate(G.staff, why || 'security moved the sale') : false, witnesses: X.witnesses, hallGuards: X.hallGuards, carrying };
})();
