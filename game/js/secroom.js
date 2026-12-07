// Security room (gated off, not built yet) + wall-mounted camera fix: a camera placed inside a wall tile is moved to the wall face it looks out of, so it can be shot.
'use strict';
(function () {
  const G = HP.game, T = HP.T;
  HP.secroom = { on: false, camFix: true, moved: 0 };
  const blocks = (L, x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= L.w || ty >= L.h) return true; return !!L.blocksSight(tx, ty, false); };
  HP.secroom.mountCams = () => {
    let n = 0;
    for (const c of G.cams || []) {
      const L = G.levels[c.level]; if (!L || !blocks(L, c.x, c.y)) continue;
      // try the way it looks first, then swing either side, stepping out until the housing is clear of the wall
      let done = false;
      for (const da of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.57, -1.57]) {
        const a = c.base + da, cx = Math.cos(a), cy = Math.sin(a);
        for (let d = 4; d <= T * 2 && !done; d += 4) {
          const x = c.x + cx * d, y = c.y + cy * d;
          if (!blocks(L, x, y) && !blocks(L, x + cx * 9, y + cy * 9)) { c.wallX = c.x; c.wallY = c.y; c.x = x + cx * 9; c.y = y + cy * 9; done = true; n++; }
        }
        if (done) break;
      }
    }
    HP.secroom.moved = n; return n;
  };
  const is0 = G.initSecurity; G.initSecurity = m => { is0(m); if (HP.secroom.camFix) { try { HP.secroom.mountCams(); } catch (e) { console.warn('secroom camFix', e); } } };
})();

// ---------------------------------------------------------------------------------------------------------------------
// The security room. A mission may carry  secroom: { level, console:[tx,ty], post:[tx,ty], door:[tx,ty], guard:[tx,ty]? }
//   console = the tile of the monitor desk, post = the operator's chair, door = the room's door, guard = where the door man stands.
// One operator sits at the console and never leaves it. While he is alive, awake and in his chair the room is UP:
//   camera sightings go to him first (a 3 second ring, then he sends the nearest man; a second sighting is the alarm),
//   and site-wide radio works. Put him down, drag him off, or KILL FEEDS at the console and the room is DOWN:
//   cameras and tripwires dark, drones drop, radios only carry as far as a shout. A relief guard walks in every two minutes;
//   he or the door man will wake / replace the operator in 12 seconds unless the console itself was destroyed.
// A mission without the field never builds G.sr and every hook below answers "not here".
(function () {
  const G = HP.game, T = HP.T, F = HP.fx, U = HP.ui, I = HP.input, EP = HP.Enemy.prototype, PP = HP.Player.prototype, dist = HP.dist, SR = HP.secroom;
  const BLUE = '#8fd0ff', HOLD = 1.6, FIX = 12, RELIEF = 120, RING = 3;
  const ctr = q => ({ x: (q[0] + .5) * T, y: (q[1] + .5) * T });
  const say = (e, s, col) => F.text(e.x, e.y - 40, s, col || '#c9d2dc', e.level);
  const plain = e => e && !e.dead && e.weapon && e.type !== 'dog' && !e.vip && !e.tag && !e.def.boss && !e.gs && !e.reinforce && !e.gdSurr;
  const idle = e => e.state === 'idle' || e.state === 'patrol' || e.state === 'return';
  SR.down = () => !!(G.sr && !G.sr.up);
  SR.state = () => { const S = G.sr; return !S ? 'none' : S.up ? 'up' : S.dead ? 'destroyed' : 'down'; };
  SR.tag = () => { const S = G.sr; if (!S || S.up) return ''; return S.dead ? '   SECURITY ROOM DESTROYED' : '   SECURITY ROOM DOWN' + (S.fixT > 0 ? ' · BACK IN ' + Math.ceil(FIX - S.fixT) : ''); };

  function seatOp(S, e) {
    e.secOp = true; e.patrol = null; e.def = Object.assign({}, e.def, { hold: 1, radio: 1 }); e.home = { x: S.seat.x, y: S.seat.y, ang: S.face }; e.flash = e.torch = false; e.gtSeen = 0; S.op = e;
  }
  function setup(m) {
    G.sr = null; SR.on = false; const d = m.secroom; if (!d || m.raid || m.training || !G.levels[d.level]) return;
    const L = G.levels[d.level], seat = ctr(d.post), con = ctr(d.console), door = ctr(d.door), face = Math.atan2(con.y - seat.y, con.x - seat.x);
    // where the door man stands: given, else the open tile next to the door that is farthest from the chair
    let out = d.guard ? ctr(d.guard) : null;
    if (!out) { let bd = -1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = d.door[0] + dx, y = d.door[1] + dy; if (!L.walkable(x, y) || L.P(x, y).door) continue; const q = ctr([x, y]), dd = dist(q.x, q.y, seat.x, seat.y); if (dd > bd) { bd = dd; out = q; } } }
    // where a visitor stands: the open tile beside the chair nearest the door
    let visit = seat; { let bd = 1e9; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = d.post[0] + dx, y = d.post[1] + dy; if (!L.walkable(x, y) || L.P(x, y).door) continue; const q = ctr([x, y]), dd = dist(q.x, q.y, door.x, door.y); if (dd < bd && L.los(q.x, q.y, seat.x, seat.y)) { bd = dd; visit = q; } } }
    const S = G.sr = { d, lv: d.level, seat, con, door, out, visit, face, up: true, dead: false, q: [], awayT: 0, backT: 0, hold: 0, relT: RELIEF * .5, relief: null, finder: null, fixT: 0, doorT: 0, t: 0, strikes: 0 };
    const desk = e => plain(e) && e.level === S.lv && !e.patrol && !e.def.hold && !e.def.frontArmor && !e.def.shield && !e.def.droneop && !e.def.handler;   // a man who can be moved to a chair or a door
    const near = (pt, r, skip) => G.enemies.filter(e => desk(e) && e !== skip && dist(e.x, e.y, pt.x, pt.y) < r).sort((a, b) => dist(a.x, a.y, pt.x, pt.y) - dist(b.x, b.y, pt.x, pt.y))[0];
    const add = (pt, ang) => { const e = new HP.Enemy('guard', S.lv, pt.x, pt.y, null, { face: ang }); if (G.enemies.some(q => q.idx != null)) e.idx = G.enemies.reduce((n, q) => Math.max(n, q.idx == null ? -1 : q.idx), -1) + 1; G.enemies.push(e); try { HP.anim.preload(e.spr); } catch (err) { } return e; };
    // the operator: a man already posted in the room takes the chair, else one is added
    let op = G.enemies.filter(e => desk(e) && dist(e.x, e.y, seat.x, seat.y) < 5 * T && L.los(e.x, e.y, seat.x, seat.y)).sort((a, b) => (a.type === 'guard' ? 0 : 1e4) + dist(a.x, a.y, seat.x, seat.y) - (b.type === 'guard' ? 0 : 1e4) - dist(b.x, b.y, seat.x, seat.y))[0] || add(seat, face);
    if (op.type !== 'guard') { op.type = 'guard'; op.def = HP.ENEMY.guard; op.spr = op.def.spr || 'guard'; op.trait = null; try { HP.anim.preload(op.spr); } catch (err) { } }   // a specialist posted in the room is the operator tonight, nothing else
    seatOp(S, op); op.x = seat.x; op.y = seat.y; op.ang = op.aim = op.lookBase = face; op.name = 'Security Operator'; op.setState('idle');
    // the door man
    if (out) { const g = near(out, 2.2 * T, op) || add(out, Math.atan2(out.y - door.y, out.x - door.x)); g.secDoor = true; S.doorG = g; }
    try { HP.decal(S.lv, c => { c.save(); c.translate(seat.x, seat.y); c.rotate(face); c.fillStyle = 'rgba(14,17,22,.9)'; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); c.fillStyle = 'rgba(38,46,58,.95)'; c.fillRect(-17, -12, 7, 24); c.strokeStyle = 'rgba(90,104,120,.7)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.stroke(); c.restore(); }); } catch (err) { }
    SR.on = true;
  }
  const st0 = G.start; G.start = m => { const r = st0(m); try { setup(m); } catch (e) { G.sr = null; SR.on = false; console.warn('secroom', e); } return r; };

  // ---------- state ----------
  const manned = S => { const e = S.op; return !!e && !e.dead && !e.grabbed && !e.held && !e.gdSurr && e.level === S.lv && G.enemies.includes(e) && dist(e.x, e.y, S.seat.x, S.seat.y) < 56; };
  function goDown(S, why) {
    if (!S.up) return; S.up = false; S.q.length = 0; S.fixT = 0; S.finder = null; S.doorT = 28; S.backT = 0;
    for (const c of G.cams || []) { c.det = 0; c.sees = false; c.live = false; }
    for (const l of G.lasers || []) l.on = false;
    for (const d of G.drones || []) if (!d.dead) { d.dead = true; d.fall = 0; d.quiet = true; d.srDrop = 1; if (G.player.shotLight === d) G.player.shotLight = null; F.sparks?.(d.x, d.y, 0, d.level, 6); }
    U.addFeed('SECURITY ROOM DOWN: cameras, tripwires, drones and radios are dead', BLUE); F.text(S.con.x, S.con.y - 22, why || 'FEEDS DOWN', BLUE, S.lv, true); HP.audio.play('power_down', S.con.x, S.con.y, .5, 1.5);
    if (!S.paid) { S.paid = 1; HP.addXP?.(60, 'Sabotage'); }
  }
  function goUp(S, why) {
    if (S.up || S.dead) return; S.up = true; S.awayT = 0; S.fixT = 0; S.finder = null; S.relT = Math.max(S.relT, 40);
    for (const e of G.enemies) if (!e.dead && e.droneInit && (!e.drone || e.drone.dead || e.drone.srDrop)) { e.drone = null; e.droneInit = 0; }
    U.addFeed('SECURITY ROOM BACK UP: ' + (why || 'the operator is at his desk') + '. Cameras, tripwires and radios are live', '#ff9040'); HP.audio.play('radio', S.con.x, S.con.y, .6);
  }
  SR.kill = () => { const S = G.sr; if (!S || S.dead) return false; S.dead = true; S.hold = 0; if (S.up) goDown(S, 'FEEDS KILLED'); else { F.text(S.con.x, S.con.y - 22, 'FEEDS KILLED', BLUE, S.lv, true); U.addFeed('CONSOLE DESTROYED: nobody can bring the feeds back', BLUE); } S.finder = null; S.fixT = 0;
    for (let i = 0; i < 14; i++) { const a = HP.rand(0, 7), s = HP.rand(40, 240); F.p({ x: S.con.x, y: S.con.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.2, .6), size: 1.6, color: '160,210,255', layer: 2, kind: 'spark', level: S.lv, drag: 4 }); }
    HP.audio.play('light', S.con.x, S.con.y, .7); G.noise(S.con.x, S.con.y, S.lv, 150, 'impact', G.player); return true; };
  // a camera has something. true = the room has it (now or never); false = no room on this job, do what you always did
  SR.route = (kind, c, who, go) => {
    const S = G.sr; if (!S) return false; if (!S.up) return true;
    if (S.q.some(q => q.kind === kind && (kind === 'cam' ? q.c === c : q.who === who))) return true;
    const first = kind === 'cam' && !G.sec.strikes && !G.alarm.on && G.alert < 3;
    S.q.push({ kind, c, who, go, t: 0, need: kind === 'cam' && !first ? RING * .5 : RING, at: { x: who.x, y: who.y, level: c.level } });
    F.ring(c.x, c.y, 60, '255,208,96', c.level, .5); HP.audio.play('alert', c.x, c.y, .5, 1.3); if (S.op) S.op.radioT = Math.max(S.op.radioT || 0, .4);
    return true;
  };
  function resolve(S, q) {
    const n = q.c.n;
    if (q.kind === 'body') { U.addFeed('SECURITY: camera ' + n + ', man down on the feed, sending men', '#ff9040'); q.go(); }
    else { const first = !G.sec.strikes && !G.alarm.on && G.alert < 3; U.addFeed(first ? 'SECURITY: camera ' + n + ', sending a man' : 'SECURITY: camera ' + n + ' confirms an intruder', first ? '#ffd060' : '#ff6a5a'); q.go(first ? q.at : null); }
    if (S.op) { S.op.radioT = 1.2; if (S.op.playAnim) try { S.op.playAnim('radio', 2); } catch (e) { } }
  }
  // routine check-in: a calm man walks to the room, looks in, walks back
  function sendRelief(S) {
    const L = G.levels[S.lv];
    const g = G.enemies.filter(e => plain(e) && e !== S.op && e !== S.doorG && e.level === S.lv && !e.def.hold && (e.state === 'idle' || e.state === 'patrol') && !e.gw && !(e.stag > 0))
      .sort((a, b) => (a.patrol ? 0 : 400) + dist(a.x, a.y, S.visit.x, S.visit.y) - (b.patrol ? 0 : 400) - dist(b.x, b.y, S.visit.x, S.visit.y))
      .find(e => { const p = L.path(e.x, e.y, S.visit.x, S.visit.y, e); return p && p.length; });
    if (!g) return null; visit(S, g, 'Checking in with control.'); S.relief = g;
    if (!S.told) { S.told = 1; U.addFeed('CHECK-IN  every two minutes a guard walks to the security room', '#ffd060'); }
    return g;
  }
  function visit(S, g, line) { g.setState('secvisit'); g.srV = { x: S.visit.x, y: S.visit.y, t: 0, w: 0, at: 0 }; if (line) say(g, line); }
  EP.s_secvisit = function (dt, L) {
    const S = G.sr, v = this.srV, end = () => { this.srV = null; this.setState(this.patrol ? 'patrol' : 'return'); };
    if (!S || !v) return end(); v.t += dt; if (v.t > 80) return end();
    if (!v.at) { if (this.goTo(v, this.def.walk, dt, L) || dist(this.x, this.y, v.x, v.y) < 26) v.at = 1; else if (isFinite(this.moveAng)) this.look(this.moveAng, 5, dt); return; }
    this.vx *= .7; this.vy *= .7; this.look(Math.atan2(S.seat.y - this.y, S.seat.x - this.x), 5, dt); v.w += dt;
    if (v.w > 3.5) { if (S.up && this.shownA > .3) say(this, HP.pick(['All quiet, control.', 'Nothing on my side.', 'Feeds look fine.'])); end(); }
  };
  EP.s_secfix = function (dt) { const S = G.sr; if (!S || S.finder !== this || S.up || S.dead) return this.setState(this.patrol ? 'patrol' : 'return'); this.vx *= .6; this.vy *= .6; this.look(Math.atan2(S.con.y - this.y, S.con.x - this.x), 5, dt); this.radioT = Math.max(this.radioT || 0, .2); };

  function update(dt) {
    const S = G.sr; if (!S || G.done) return; const L = G.levels[S.lv], D = G.gd; S.t += dt;
    // checkpoint: carry a destroyed console across a retry
    if (G.cp && S.cp !== G.cp) { S.cp = G.cp; if (G.cp.secroom) { if (G.cp.secroom.dead && !S.dead) { S.dead = true; S.up = false; S.paid = 1; } } else G.cp.secroom = { dead: S.dead }; }
    if (D && D.radioAt !== G.time) S.radioAt = D.radioAt;
    const man = manned(S);
    if (S.up) {
      if (man) S.awayT = 0; else { S.awayT += dt; const e = S.op; if (!e || e.dead || e.grabbed || e.held || S.awayT > 1.5) goDown(S, !e || e.dead ? 'OPERATOR DOWN' : 'DESK EMPTY'); }
    }
    if (S.up) {
      // sightings waiting on the operator
      for (let i = S.q.length - 1; i >= 0; i--) { const q = S.q[i]; if (S.op.stag > 0 || S.op.blind > 0 || S.op.state === 'combat') continue; q.t += dt; if (q.t >= q.need) { S.q.splice(i, 1); resolve(S, q); } }
      // routine check-in
      if (G.alert < 2 && !G.alarm.on) { S.relT -= dt; if (S.relT <= 0) S.relT = sendRelief(S) ? RELIEF : 15; }
      return;
    }
    // ---- down ----
    for (const c of G.cams || []) c.det = 0;
    if (D && D.q) for (const c of D.q) if (c.s < 2) c.t = Math.max(c.t, 6);   // nobody is calling the posts
    if (S.dead) return;
    const op = S.op, out = !op || op.dead || !G.enemies.includes(op);
    if (!out) { if (man && !(op.stag > 0) && op.state !== 'combat') { S.backT += dt; if (S.backT > 1) goUp(S); } else S.backT = 0; return; }
    // the operator is on the floor. the door man goes in after half a minute of silence, the relief on his round
    const calmSite = G.alert < 3;
    if (calmSite) { S.doorT -= dt; S.relT -= dt; }
    if (S.doorT <= 0) { S.doorT = 45; const g = S.doorG; if (g && plain(g) && idle(g) && !(g.stag > 0)) visit(S, g, 'Control is not answering. Going in.'); }
    if (S.relT <= 0) S.relT = sendRelief(S) ? RELIEF : 15;
    let f = S.finder; const fit = g => plain(g) && g !== op && g.level === S.lv && g.state !== 'combat' && g.state !== 'alarmrun' && !(g.stag > 0) && !g.grabbed && !g.held && dist(g.x, g.y, S.seat.x, S.seat.y) < 110 && L.los(g.x, g.y, S.seat.x, S.seat.y);
    if (f && (!fit(f) || f.state !== 'secfix')) { f = S.finder = null; }
    if (!f) { f = G.enemies.find(g => fit(g) && (g.state === 'secvisit' || g.state === 'investigate' || g.state === 'search' || idle(g)) && dist(g.x, g.y, S.seat.x, S.seat.y) < 84); if (f) { S.finder = f; f.srV = null; f.setState('secfix'); say(f, op && op.gko ? 'Control is out cold! Getting him up.' : 'Control is down! Taking the desk.', '#ffb060'); G.cautionT = Math.max(G.cautionT || 0, 20); } }
    if (!f) { S.fixT = Math.max(0, S.fixT - dt * .5); return; }
    S.fixT += dt; if (S.fixT < FIX) return;
    const bi = op ? G.bodies.findIndex(b => b.e === op) : -1, b = G.bodies[bi];
    if (op && op.gko && b && !b.stash && !b.tuck && G.player.drag !== op && !op.grabbed && dist(b.x, b.y, S.seat.x, S.seat.y) < 200) {
      // bring him round: he goes back to his chair
      G.bodies.splice(bi, 1); Object.assign(op, { dead: false, gko: false, hp: Math.max(20, op.maxHp * .5), pose: null, deadT: 0, stag: 1.2, sus: .6, hostileT: 20, gknow: true }); op.witnessVia ||= 'revived'; op.setState('return');
      say(op, HP.pick(['Ugh. Somebody hit me.', 'He came from behind...']), '#ff9a80'); S.finder = null; f.setState(f.patrol ? 'patrol' : 'return'); S.fixT = 0; S.woke = (S.woke || 0) + 1;
    } else {
      // nobody to wake: the man who found him takes the chair
      if (op) op.secOp = false; if (S.doorG === f) S.doorG = null; f.secDoor = false; seatOp(S, f); f.name = 'Security Operator'; f.setState('return'); S.finder = null; S.fixT = 0; S.replaced = (S.replaced || 0) + 1;
    }
    G.cautionT = Math.max(G.cautionT || 0, 40);
  }
  const us0 = G.updateSecurity; G.updateSecurity = dt => { us0(dt); if (G.sr) update(dt); };

  // the operator does not leave his desk for a call; the room's radios only carry while it is up
  const at0 = EP.alertTo; EP.alertTo = function (pos, hostile) {
    if (this.secOp && G.sr && G.sr.op === this && !this.dead && this.state !== 'combat') { this.sus = Math.max(this.sus, .4); if (hostile) this.hostileT = Math.max(this.hostileT, 12); if (pos && dist(pos.x, pos.y, this.x, this.y) < 200 && (pos.level == null || pos.level === this.level)) this.aim = Math.atan2(pos.y - this.y, pos.x - this.x); if (this.state !== 'idle' && this.state !== 'return') this.setState('return'); return; }
    return at0.call(this, pos, hostile);
  };
  const rd0 = EP.radio; EP.radio = function (pos, range) {
    const S = G.sr; if (!S || S.up) return rd0.call(this, pos, range);
    // dead air: it carries as far as his voice
    this.radioT = .5; const L = G.levels[this.level], wide = range > 800 || this.reportContact;
    if (this.reportContact) { this.reportContact = false; if (G.gd && G.gd.radioAt === G.time) G.gd.radioAt = S.radioAt; }
    for (const e of G.enemies) { if (e === this || e.dead || e.gdSurr || e.level !== this.level) continue; const d = dist(e.x, e.y, this.x, this.y); if (d > Math.min(range, 340) || (d > 190 && !L.los(this.x, this.y, e.x, e.y))) continue; e.alertTo(pos, true); }
    if (wide) { if (this.shownA > .3) say(this, HP.pick(['Radio is dead!', 'Control? Control!', 'Nothing on the radio!']), '#8fd0ff'); if (!(S.deadAirT > G.time)) { S.deadAirT = G.time + 12; U.addFeed('RADIO DEAD  his call reached nobody outside shouting range', BLUE); } }
  };

  // ---------- the console: ACT, hold to kill the feeds ----------
  const up0 = PP.update; PP.update = function (dt, rdt) {
    const S = G.sr; if (!S) return up0.call(this, dt, rdt);
    const c0 = this.ctx;
    if (!S.dead && c0 && c0.kind === 'secroom' && I.held.action && this.state === 'normal' && !this.dead && !this.hidden) {
      delete I.pressed.action; const h0 = S.hold; S.hold += rdt || dt; this.vx *= .5; this.vy *= .5;
      if (Math.floor(h0 / .4) !== Math.floor(S.hold / .4)) { HP.audio.play('ui', S.con.x, S.con.y, .5, .8 + S.hold * .3); F.p({ x: S.con.x + HP.rand(-10, 10), y: S.con.y, vx: HP.rand(-40, 40), vy: HP.rand(-60, 0), life: .3, size: 1.4, color: '160,210,255', layer: 2, kind: 'spark', level: S.lv, drag: 4 }); }
      if (S.hold >= HOLD) SR.kill();
    } else if (S.hold > 0) S.hold = Math.max(0, S.hold - dt * 2);
    up0.call(this, dt, rdt);
    if (S.dead || this.level !== S.lv || this.state !== 'normal' || this.dead || this.hidden || this.hostage || this.drag) return;
    // objectives, panels, rigs and every other prompt outrank the console. only the man lying at its foot does not: right at the desk it is the desk
    const c1 = this.ctx, dc = dist(this.x, this.y, S.con.x, S.con.y), body = c1 && (c1.kind === 'loot' || c1.kind === 'drag') && c1.e && c1.e.dead;
    if (c1 && c1.kind !== 'vault' && !(body && dc < 57)) return;
    if (dc < 64) this.ctx = { label: 'KILL FEEDS', kind: 'secroom' };
  };

  // ---------- drawing ----------
  const ds0 = G.drawSecurity; G.drawSecurity = (c, p, L, onS, t) => {
    ds0(c, p, L, onS, t); const S = G.sr; if (!S || p.level !== S.lv) return;
    const seen = (x, y) => L.seen[Math.floor(y / T) * L.w + Math.floor(x / T)], x = S.con.x, y = S.con.y;
    if (onS(x, y) && (seen(x, y) || seen(S.seat.x, S.seat.y))) {
      c.save(); c.translate(x, y); c.rotate(S.face + Math.PI / 2);
      // the desk faces the chair: three monitors along its back edge
      c.translate(0, -5); c.fillStyle = '#10141a'; c.fillRect(-21, -12, 42, 21); c.strokeStyle = '#39424d'; c.lineWidth = 1; c.strokeRect(-21, -12, 42, 21);   // kept back from the chair so his badge stays readable
      for (let i = 0; i < 3; i++) { const mx = -19 + i * 13.5, fl = .72 + .28 * Math.sin(t * (5 + i * 1.7) + i * 2);
        c.fillStyle = '#05070a'; c.fillRect(mx, -10, 11.5, 9);
        if (S.up) { c.fillStyle = `rgba(${i === 1 ? '120,225,255' : '110,200,245'},${.55 + fl * .35})`; c.fillRect(mx + 1, -9, 9.5, 7); c.fillStyle = 'rgba(8,20,30,.55)'; c.fillRect(mx + 1, -9 + ((t * 9 + i * 3) % 7), 9.5, 1); c.fillRect(mx + 5.4, -9, .8, 7); }
        else if (!S.dead) { c.fillStyle = `rgba(150,160,170,${.12 + .1 * Math.random()})`; c.fillRect(mx + 1, -9, 9.5, 7); }
        else { c.strokeStyle = 'rgba(120,140,160,.5)'; c.lineWidth = .8; c.beginPath(); c.moveTo(mx + 2, -8); c.lineTo(mx + 6, -4); c.lineTo(mx + 4, -3); c.lineTo(mx + 9, -2); c.stroke(); } }
      c.fillStyle = '#1b222b'; c.fillRect(-16, 1, 32, 6); c.fillStyle = S.up ? (t % 1 < .5 ? '#58ff86' : '#2c7a44') : S.dead ? '#39414b' : '#ff5a4a'; c.fillRect(13, 2.5, 2.5, 2.5);
      c.restore();
      if (S.up) { const pl = .5 + .5 * Math.sin(t * 2.3); c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 4, x, y, 78); g.addColorStop(0, `rgba(90,190,255,${.16 + pl * .05})`); g.addColorStop(1, 'rgba(90,190,255,0)'); c.fillStyle = g; c.fillRect(x - 78, y - 78, 156, 156); c.restore(); }
      if (S.hold > 0 && !S.dead) { c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 20, 0, 7); c.stroke(); c.strokeStyle = BLUE; c.lineWidth = 3.5; c.beginPath(); c.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + Math.min(1, S.hold / HOLD) * HP.TAU); c.stroke(); }
      if (!S.dead && dist(p.x, p.y, x, y) < 230) { const pl = .5 + Math.sin(t * 4) * .5; c.strokeStyle = `rgba(143,208,255,${.18 + pl * .3})`; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 26 + pl * 4, 0, 7); c.stroke(); c.fillStyle = 'rgba(143,208,255,.85)'; c.font = '700 8px system-ui'; c.textAlign = 'center'; c.fillText(S.up ? 'SECURITY FEEDS' : 'FEEDS DOWN', x, y - 32); }
    }
    const ring = (e, k, col, yo, xo) => { if (!e || e.dead || !(e.shownA > .1) || !onS(e.x, e.y)) return; const ex = e.x + (xo || 0), ey = e.y - (yo || 48); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(ex, ey, 8, 0, 7); c.stroke(); c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(ex, ey, 8, -Math.PI / 2, -Math.PI / 2 + HP.clamp(k, 0, 1) * HP.TAU); c.stroke(); c.fillStyle = col; c.fillRect(ex - 3.5, ey - 2.5, 7, 4.5); c.fillRect(ex - 1, ey + 2, 2, 2); };
    if (S.up && S.q.length) { const q = S.q.reduce((a, b) => (b.t / b.need > a.t / a.need ? b : a)); ring(S.op, q.t / q.need, q.t / q.need > .66 ? '#ff5a4a' : '#ffd060', 30, 22); }   // beside his badge, clear of the monitors
    if (!S.up && S.finder && S.fixT > 0) ring(S.finder, S.fixT / FIX, BLUE, 50);
  };
  // HUD: the state rides on the approach row (routes.js); a chip of its own only where that row is not shown
  const ud0 = U.draw; U.draw = function (c, W, H, rdt) {
    const r = ud0.apply(U, arguments); const s = SR.tag(); if (!s || U.screen !== 'play' || (G.rt && G.rt.on)) return r;
    const k = I.uiScale || 1, y = (U.hudNext != null ? U.hudNext : 60 * k) + 4 * k, str = s.trim(); c.save(); c.font = `600 ${9.5 * k}px system-ui,-apple-system,Segoe UI,sans-serif`; c.textAlign = 'center'; const w = c.measureText(str).width + 16 * k;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(W / 2 - w / 2, y - 10 * k, w, 14 * k); c.fillStyle = BLUE; c.fillRect(W / 2 - w / 2, y - 10 * k, 2, 14 * k); c.fillText(str, W / 2 + 1, y); c.restore(); return r;
  };
  // ---------- maps ----------
  const icon = (c, x, y, r, live) => { c.fillStyle = '#0d1a24'; c.fillRect(x - r, y - r, r * 2, r * 2); c.strokeStyle = live ? BLUE : '#5d6a76'; c.lineWidth = r * .22; c.strokeRect(x - r, y - r, r * 2, r * 2); c.fillStyle = live ? BLUE : '#5d6a76'; c.fillRect(x - r * .62, y - r * .58, r * 1.24, r * .78); c.fillRect(x - r * .12, y + r * .2, r * .24, r * .3); c.fillRect(x - r * .45, y + r * .48, r * .9, r * .16); };
  // the room's floor on a plan: flood from the chair, stopping at doors
  function roomTiles(d, open) { const out = [], seen = new Set(), todo = [d.post]; while (todo.length && out.length < 90) { const [x, y] = todo.pop(), k = x + ',' + y; if (seen.has(k)) continue; seen.add(k); if (!open(x, y)) continue; out.push([x, y]); todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); } return out; }
  SR.intelMark = (c, m, lv) => {
    const d = m.secroom; if (!d || d.level !== lv) return; const rows = m.levels[lv];
    const open = (x, y) => { if (x === d.console[0] && y === d.console[1]) return false; const t = HP.TILE[(rows[y] || '')[x] || ' ']; return !!t && !t.solid && !t.door && !t.void; };
    c.fillStyle = 'rgba(110,200,255,.2)'; for (const [x, y] of roomTiles(d, open)) c.fillRect(x, y, 1.03, 1.03);
    icon(c, d.console[0] + .5, d.console[1] + .5, .8, true);
  };
  SR.mapMark = (c, lv, k, width, L) => {
    const S = G.sr; if (!S || S.lv !== lv) return; const d = S.d, sx = d.post[0], sy = d.post[1]; if (!L.seen[d.post[1] * L.w + d.post[0]] && !L.seen[d.console[1] * L.w + d.console[0]] && !G.mission.intel) return;
    c.fillStyle = S.up ? 'rgba(110,200,255,.2)' : 'rgba(140,150,160,.16)'; for (const [x, y] of roomTiles(d, (x, y) => L.walkable(x, y) && !L.P(x, y).door)) c.fillRect(x * k, y * k, k + .3, k + .3);
    const mx = (d.console[0] + .5) * k, my = (d.console[1] + .5) * k; icon(c, mx, my, Math.max(5, k * .7), S.up);
    const s = 'SECURITY ROOM' + (S.up ? '' : S.dead ? ' · DESTROYED' : ' · DOWN'); c.font = 'bold 10px system-ui'; c.fillStyle = S.up ? BLUE : '#aab4be'; c.strokeStyle = '#081017'; c.lineWidth = 3; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const tx = HP.clamp(mx + k, 2, width - c.measureText(s).width - 2), ty = Math.max(12, my - Math.max(7, k)); c.strokeText(s, tx, ty); c.fillText(s, tx, ty);
  };
})();
