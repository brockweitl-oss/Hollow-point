// feel.js: the reflex window, tracked men, noise reach and hearers, DEAD EYE refunds, clean rooms, honest cones and the loud-fight tells.
// The game loop keeps running between awaits, so sight, slow motion and the drawing passes are the real ones.
module.exports = async (page) => {
  const out = await page.evaluate(async () => {
    const G = HP.game, T = HP.T, F = HP.fx, U = HP.ui, EP = HP.Enemy.prototype, lines = [];
    const check = (pass, label) => { if (!pass) throw Error(label); };
    const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const until = async (fn, ms, label) => { const t0 = performance.now(); while (!fn()) { if (performance.now() - t0 > ms) throw Error('timed out: ' + (typeof label === 'function' ? label() : label)); await frames(1); } return performance.now() - t0; };
    const plain = e => e.weapon && !e.vip && !e.tag && !e.def.boss && !e.def.hold && e.type !== 'sniper';
    // a walkable point at a given distance from the player, with or without a line to him, near enough to the screen row to be drawn
    const point = (d, los, taken = []) => { const p = G.player, L = G.levels[p.level], px = Math.floor(p.x / T), py = Math.floor(p.y / T); let best = null, bd = 1e9;
      for (let ty = py - 3; ty <= py + 3; ty++) for (let tx = px - 14; tx <= px + 14; tx++) { const x = (tx + .5) * T, y = (ty + .5) * T, r = Math.hypot(x - p.x, y - p.y); if (r < d || r >= bd) continue;
        let ok = true; for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1 && ok; i++) if (!L.walkable(tx + i, ty + j) || L.P(tx + i, ty + j).door) ok = false; if (!ok && los) continue; if (!L.walkable(tx, ty) || L.P(tx, ty).door || L.P(tx, ty).low) continue;
        if ([[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]].some(([i, j]) => L.los(p.x, p.y, x + i, y + j) !== los) || taken.some(q => Math.hypot(q.x - x, q.y - y) < 90)) continue; best = { x, y, a: Math.atan2(y - p.y, x - p.x) }; bd = r; }
      if (!best) throw Error('no ' + (los ? 'open' : 'hidden') + ' point at ' + d); return best; };
    const put = (e, q, aim) => { const p = G.player; e.level = p.level; e.x = q.x; e.y = q.y; e.vx = e.vy = 0; e.patrol = null; e.path = null; e.dest = null; e.state = 'idle'; e.st = 0; e.sus = 0; e.hostileT = 0; e.gh = null; e.gw = null; e.aim = e.ang = aim; e.home = { x: q.x, y: q.y, ang: aim }; return e; };
    const fresh = inside => { G.start(HP.missions.tower); const p = G.player; if (inside) { p.level = 0; p.x = 20.5 * T; p.y = 22.5 * T; HP.render.cam.x = p.x; HP.render.cam.y = p.y; } G.cams = []; G.lasers = []; if (G.ob) G.ob.grace = 0; U.feed = []; F.timeScale = 1; F.slowT = 0; F.slowTarget = 1; p.hp = p.maxHp = 9999; for (const e of G.enemies) e.level = 1 - p.level; return G.enemies.filter(plain); };
    const feedHas = s => U.feed.some(f => f.s.includes(s));
    HP.profile.mission = 'tower'; HP.go('play'); await frames(3);
    check(HP.FEEL && Object.keys(HP.FEEL).length === 12 && G.feel, 'feel.js did not load');

    // ---- 2. reflex window: dropped inside it ----
    {
      const [g, l, g2] = fresh(), p = G.player, X = G.feel, R = G.rt, q = point(72, true);
      put(g, q, q.a + Math.PI); const ql = point(200, true, [q]); put(l, ql, ql.a); l.blind = 99;       // l stands in earshot of a shout with his back turned
      await frames(2); g.sus = .995;
      await until(() => X.rx, 3000, 'reflex window did not open'); const opened = performance.now();
      check(X.rx.e === g && g.frx && g.state !== 'combat' && G.stats.spotted === 0 && !g.gknow, 'window opened but the spot already counted');
      await until(() => X.rx && X.rx.t < .55, 2000, 'window did not run'); const scale = F.timeScale;
      check(scale < .5, 'no slow motion in the window: ' + scale);
      check(g.state !== 'combat' && !(g.callT > 0) && !(g.gdShout > 0) && G.alert < 3 && R.key === 'ghost' && !R.history.some(h => h.kind === 'sight'), 'guard acted inside the window');
      p.focus = 0; g.kill({ silent: true, weaponKind: 'pistol', ang: 0 });
      const gain = p.focus, want = 4 + HP.M.killFocus + HP.FEEL_N.refund;
      check(g.dead && !X.rx && X.rxWon === 1, 'kill inside the window did not close it');
      check(gain === want, 'reflex kill refund ' + gain + ' != ' + want);
      await new Promise(r => setTimeout(r, 1600));
      check(G.stats.spotted === 0, 'spotted counted after a reflex kill');
      check(!l.gknow && !l.dead && l.state !== 'combat' && l.state !== 'search' && G.alert < 3, 'second guard learned of it: ' + l.state);
      check(!R.history.some(h => h.kind === 'sight' || h.kind === 'shout' || h.kind === 'radio' || h.kind === 'interrupt'), 'witness chain has an entry: ' + R.history.map(h => h.kind));
      check(R.key === 'hunter' && R.reason === 'A guard died during this phase of the contract.' && !R.history.some(h => /seen/.test(h.message)), 'approach grade moved for being seen: ' + R.key + ' / ' + R.reason);
      check(feedHas('REFLEX  +' + HP.FEEL_N.refund + ' DEAD EYE'), 'no reflex feed line');
      // cooldown: the next man to make him inside 20 s gets no window
      const q2 = point(72, true); put(g2, q2, q2.a + Math.PI); g2.gdCh = true; await frames(2); g2.sus = .995;
      await until(() => g2.state === 'combat', 3000, 'second spotter never turned');
      check(X.rxN === 1 && !g2.frx && G.stats.spotted === 1, 'window reopened inside the cooldown');
      lines.push('reflex: window ' + HP.FEEL_N.reflexT + ' s at x' + scale.toFixed(2) + ', killed inside: spotted 0, witness chain empty, second guard calm, grade ' + R.key + ' (for the death only), +' + gain + ' DEAD EYE, no second window inside the cooldown');
    }
    // ---- 2. reflex window: it lapses and the usual chain runs ----
    {
      const [g, l] = fresh(), X = G.feel, R = G.rt, q = point(72, true);
      put(g, q, q.a + Math.PI); const ql = point(200, true, [q]); put(l, ql, ql.a); l.blind = 99;
      await frames(2); g.sus = .995;
      await until(() => X.rx, 3000, 'reflex window did not open (lapse case)'); const t0 = performance.now();
      await until(() => !X.rx, 3000, 'window never lapsed'); const real = (performance.now() - t0) / 1000;
      check(real > .9 && real < 1.7, 'window lasted ' + real.toFixed(2) + ' s of real time');
      check(g.state === 'combat' && G.stats.spotted === 1 && g.gknow && g.witnessVia === 'sight' && R.history.some(h => h.kind === 'sight'), 'lapsed window did not hand over to the normal spot');
      await until(() => l.gknow, 6000, 'shout never reached the second guard');
      check(l.witnessVia === 'shout' && R.history.some(h => h.kind === 'shout'), 'second guard told by ' + l.witnessVia);
      await until(() => R.tier >= 1, 2000, 'approach grade did not move');
      lines.push('reflex lapse: ' + real.toFixed(2) + ' s real, then spotted 1, sight + shout on the witness record, second guard told by shout, grade ' + R.key);
    }
    // ---- 4. tracked men, 1. the warning wedge, 7a. reload marker, 5. the cone asks coneRange ----
    {
      const [g] = fresh(true), p = G.player, X = G.feel, q = point(150, true); put(g, q, q.a);       // back to the player
      let asked = 0; const cr = HP.coneRange; HP.coneRange = (...a) => { asked++; return cr(...a); };
      await until(() => HP.feel.tracked(g), 3000, 'guard in clear sight was never tracked'); const left = g.ftT - G.time;
      check(left > 11 && left <= 12.01 && !HP.feel.trackedShown(g), 'track length ' + left);
      check(asked > 0, 'render.js never asked HP.coneRange'); HP.coneRange = cr;
      g.sus = .5; await frames(3); check(X.drawn.warn === 1, 'no warning wedge for a suspicious guard'); g.sus = 0; await frames(3); check(X.drawn.warn === 0, 'warning wedge stayed at zero suspicion');
      g.reloadT = 2; await frames(3); check(HP.feel.reloadShown(g) && X.drawn.reload === 1, 'no reload marker'); g.reloadT = 0; await frames(3); check(!HP.feel.reloadShown(g) && X.drawn.reload === 0, 'reload marker stayed');
      const h = point(120, false); put(g, h, h.a); g.blind = 99;
      await until(() => g.shownA < .5, 3000, () => 'guard behind the wall still shown ' + JSON.stringify({ h, g: [g.x, g.y, g.state, g.level], p: [p.x, p.y], los: G.levels[p.level].los(p.x, p.y, g.x, g.y), see: G.canSeePoint(p, g.x, g.y), a: g.shownA, fog: G.fog.range, nv: p.nv, td: p.state }));
      check(!G.canSeePoint(p, g.x, g.y) && HP.feel.tracked(g) && HP.feel.trackedShown(g), 'tracked guard not flagged behind a wall'); await frames(2);
      check(X.drawn.track === 1, 'tracked marker not drawn');
      g.ftT = G.time + .2; await until(() => !HP.feel.tracked(g), 3000, 'track never expired'); await frames(2);
      check(!HP.feel.trackedShown(g) && X.drawn.track === 0 && U.feed.length === 0, 'expired track still shown, or it said something');
      lines.push('tracked: set after sustained sight (' + left.toFixed(1) + ' s left), flagged and drawn behind a wall, expired silently; warning wedge and reload marker follow suspicion and reloadT; cones drawn through HP.coneRange');
    }
    // ---- 3. noise: the real radius, and the "?" set is the set whose hear fired ----
    {
      const gs = fresh().slice(0, 4), p = G.player, X = G.feel, L = G.levels[p.level], taken = [];
      [90, 220, 380, 640].forEach((d, i) => { let q; try { q = point(d, i !== 2, taken); } catch (e) { q = point(d, true, taken); } taken.push(q); put(gs[i], q, q.a).blind = 99; });
      const fired = new Set(), h0 = EP.hear; EP.hear = function (...a) { const s = this.sus, st = this.state; const r = h0.apply(this, a); if (this.sus !== s || this.state !== st) fired.add(this); return r; };
      let res;
      try {
        const rings0 = X.rings.filter(g => g.on).length; G.noise(p.x, p.y, p.level, 62, 'step', p);
        check(X.rings.filter(g => g.on).length === rings0, 'a footstep drew a loud-noise ring'); fired.clear(); for (const e of gs) { e.sus = 0; e.state = 'idle'; e.fq = 0; }
        G.noise(p.x, p.y, p.level, 400, 'shot', p);
        const n = G.noises[G.noises.length - 1], ring = X.rings.find(g => g.on && g.t === 0), marked = G.enemies.filter(e => e.fq > G.time);
        check(ring && ring.r === n.r && ring.x === n.x, 'ring radius ' + (ring && ring.r) + ' is not the noise radius ' + n.r);
        check(fired.size > 0 && fired.size < gs.length, 'test needs some guards in and some out of earshot: ' + fired.size);
        check(marked.length === fired.size && marked.every(e => fired.has(e)) && X.heard.length === fired.size && ring.n === fired.size, '"?" set ' + marked.length + ' != hearers ' + fired.size);
        const geo = gs.filter(e => Math.hypot(e.x - p.x, e.y - p.y) * (L.los(p.x, p.y, e.x, e.y) ? 1 : 1.45) < n.r);
        check(geo.length === marked.length && geo.every(e => marked.includes(e)), '"?" set does not match distance and walls');
        res = { r: n.r, asked: 400, heard: marked.length, of: gs.length };
      } finally { EP.hear = h0; }
      await frames(2); check(X.drawn.ring >= 1 && X.drawn.q === res.heard, 'ring or "?" not drawn: ' + X.drawn.ring + ' / ' + X.drawn.q);
      // the ring at his feet uses the same numbers the footstep does
      const near = gs[0]; for (const e of gs) { e.sus = 0; e.state = 'idle'; } p.noiseR = 140; G.updateSecurity(.001);
      const run = HP.feel.stepReach(p), base = 140 * HP.M.stepNoise * (G.mission.rain && L.at(p.x, p.y).outside ? .65 : 1);
      check(Math.abs(run - base) < 1e-6 && X.stepShow && X.stepTo === run, 'run ring ' + run + ' / ' + base + ' show ' + X.stepShow);
      const before = G.noises.length; G.noise(p.x, p.y, p.level, 140, 'step', p); check(G.noises[before].r === run, 'ring ' + run + ' is not what the footstep made: ' + G.noises[before].r);
      p.noiseR = 30; G.updateSecurity(.001); const crouch = HP.feel.stepReach(p); check(crouch < run && crouch > 0, 'crouch ring not smaller');
      p.noiseR = 200; G.updateSecurity(.001); const sprint = HP.feel.stepReach(p); check(sprint > run && X.stepShow, 'sprint ring not larger');
      near.state = 'combat'; G.updateSecurity(.001); check(!X.stepShow, 'step ring shown in combat'); near.state = 'idle'; near.role = null;
      for (const e of gs) e.level = 1 - p.level; G.updateSecurity(.001); check(!X.stepShow, 'step ring shown with nobody near');
      lines.push('noise: asked 400, real reach ' + res.r.toFixed(0) + ', ring uses it; "?" on ' + res.heard + ' of ' + res.of + ' guards = the set whose hear fired = distance and walls; step ring crouch ' + crouch.toFixed(0) + ' < run ' + run.toFixed(0) + ' < sprint ' + sprint.toFixed(0) + ', hidden in combat and with nobody near');
    }
    // ---- 6a. DEAD EYE refunds and the chain ----
    {
      const gs = fresh().slice(0, 7), p = G.player, kf = HP.M.killFocus, B = HP.FEEL_N.refund, taken = [];
      for (const e of gs) { const q = point(120, true, taken); taken.push(q); put(e, q, q.a).blind = 99; e.froom = null; }   // room bonus is tested on its own below
      const hit = (e, o) => { for (const q of gs) if (!q.dead) { q.sus = 0; q.hostileT = 0; q.state = q === e && o.seen ? 'combat' : 'idle'; } p.focus = 0; e.kill(Object.assign({ silent: true, ang: 0 }, o)); return p.focus - 4 - kf; };
      const a = hit(gs[0], { weaponKind: 'pistol' }), b = hit(gs[1], { weaponKind: 'pistol' }), line = U.feed[0] && U.feed[0].s, c = hit(gs[2], { weaponKind: 'pistol' }), d = hit(gs[3], { weaponKind: 'pistol' });
      check(a === B && b === B * 1.5 && c === B * 2 && d === B * 2, 'chain paid ' + [a, b, c, d]);
      check(line === 'UNSEEN x1.5  +' + B * 1.5 + ' DEAD EYE', 'chain feed line: ' + line);
      const td = hit(gs[4], { takedown: true }); check(td === B, 'takedown in a run should add only the run bonus (' + B + '): ' + td);
      G.time += HP.FEEL_N.chainT + 1; const seen = hit(gs[5], { weaponKind: 'pistol', seen: true }); check(seen === 0, 'a man who saw him paid ' + seen);
      G.time += HP.FEEL_N.chainT + 1; const tdFirst = hit(gs[6], { takedown: true }); check(tdFirst === 0, 'a lone takedown already pays 25 where it is made; feel added ' + tdFirst);
      lines.push('refund: unseen kills +' + [a, b, c, d].join(' +') + ' DEAD EYE (x1, x1.5, x2 cap) on top of ' + (4 + kf) + ' base; takedown in a run +' + td + ', lone takedown +' + tdFirst + ', seen man +' + seen + '; feed "' + line + '"');
    }
    // ---- 6b. clean room ----
    {
      G.start(HP.missions.tower); U.feed = []; const p = G.player, X = G.feel; G.cams = []; G.lasers = [];
      const rooms = X.rooms.filter(r => r.list.length >= HP.FEEL_N.roomMin); check(rooms.length >= 1, 'no named room with two posts on this map: ' + X.rooms.map(r => r.name + ':' + r.list.length));
      for (const e of G.enemies) e.blind = 99;
      const rm = rooms[0], paid = [], ax = HP.addXP; HP.addXP = (n, why, quiet) => { if (!why) paid.push(n); return ax(n, why, quiet); };
      try {
        const coins = p.coins; for (const e of rm.list) e.kill({ silent: true, takedown: true, ang: 0 });
        const n = rm.list.length, xp = Math.min(60, 20 + 10 * n), gold = Math.min(30, 10 + 5 * n), row = U.feed.filter(f => f.s.startsWith('CLEAN ROOM'));
        check(rm.paid && paid.length === 1 && paid[0] === xp && p.coins - coins === gold && row.length === 1 && row[0].s === 'CLEAN ROOM  ' + rm.name + '  +' + xp + ' XP  +' + gold + ' GOLD', 'clean room pay: ' + JSON.stringify(paid) + ' gold ' + (p.coins - coins) + ' feed ' + row.map(f => f.s));
        const e = rm.list[0]; e.dead = false; e.state = 'idle'; e.hp = 10; e.kill({ silent: true, takedown: true, ang: 0 });
        check(paid.length === 1 && p.coins - coins === gold && U.feed.filter(f => f.s.startsWith('CLEAN ROOM')).length === 1, 'clean room paid twice');
        // a room where one of them was alerted pays nothing
        const rest = G.enemies.filter(q => !q.dead && plain(q)).slice(0, 2), r2 = rooms[1] || { name: 'TEST ROOM', list: rest, dirty: 0, paid: 0 }; for (const q of r2.list) q.froom = r2;
        r2.list[0].state = 'combat'; for (const q of r2.list) q.kill({ silent: true, takedown: true, ang: 0 });
        check(r2.list.length >= 2 && !r2.paid && r2.dirty && paid.length === 1, 'alerted room paid');
        lines.push('clean room: ' + rm.name + ' (' + n + ' posts) paid +' + xp + ' XP +' + gold + ' gold once, not again when a man was revived and dropped; ' + r2.name + ' with an alerted man paid nothing');
      } finally { HP.addXP = ax; }
    }
    // ---- 7b. grenade marker, 7c. calls, 7d. squad entry ----
    {
      const [g] = fresh(), p = G.player, X = G.feel, q = point(240, true); put(g, q, q.a + Math.PI).blind = 99;
      const tx = p.x + Math.cos(q.a) * 70, ty = p.y + Math.sin(q.a) * 70;
      G.throwUtil(p, 'flash', q.x, q.y); check(HP.feel.nadeMark(G.nades[0]) === null, 'his own grenade got an enemy marker'); G.nades.length = 0;
      G.throwUtil(g, 'flash', tx, ty); const n = G.nades[0]; check(n && n.team === 1 && HP.feel.nadeMark(n) === n, 'enemy grenade has no marker the moment it is thrown');
      const aim = Math.hypot(n.fmx - tx, n.fmy - ty), f0 = n.ff0; let last = { x: n.x, y: n.y }, drawn = 0, shrink = false;
      const pred = { x: n.fmx, y: n.fmy };
      while (G.nades.includes(n)) { last = { x: n.x, y: n.y }; drawn = Math.max(drawn, X.drawn.nade); if (n.fuse < f0 * .6) shrink = true; await frames(1); }
      const off = Math.hypot(pred.x - last.x, pred.y - last.y);
      check(aim < 30 && f0 > 0 && drawn === 1 && shrink, 'grenade marker: aim error ' + aim.toFixed(0) + ', drawn ' + drawn + ', fuse ' + f0);
      check(off < 90, 'first landing mark was ' + off.toFixed(0) + ' px from where it went off'); await frames(2); check(X.drawn.nade === 0, 'marker outlived the grenade');
      // a guard given a flank by the squad logic gets the callout
      G.whiteout = 0; g.state = 'combat'; g.role = 'flank'; G.updateSecurity(.001); const flank = g.fcall > G.time && g.fcallK === 'FLANK'; g.role = 'assault'; G.updateSecurity(.001); const push = g.fcallK === 'PUSH'; g.role = 'hold'; g.fcall = 0; G.updateSecurity(.001);
      check(flank && push && !(g.fcall > G.time), 'flank / push callout: ' + flank + ' ' + push); g.state = 'idle'; g.role = null;
      // alarm up: the squad's way in is marked before they are there
      const A = G.alarm; G.stats.alarms = 1; A.on = true; A.count = 1; A.reinforced = false; A.t = 1; X.entT = 0; G.updateSecurity(.001); check(X.entN === 0, 'entry marked too early');
      A.t = 5 - 2; X.entT = 0; G.updateSecurity(.001); const want = G.squadEntry(G.mission.reinforce);
      check(X.entN === 1 && want && X.ent[0].x === want.x && X.ent[0].y === want.y && X.entEta > 1.5 && X.entEta <= 2.5, 'entry marker: ' + X.entN + ' eta ' + X.entEta);
      const n0 = G.enemies.length; await until(() => A.reinforced, 6000, 'kill squad never arrived'); const sq = G.enemies.slice(n0);
      check(sq.length > 0 && sq.every(e => e.level === X.ent[0].level && Math.hypot(e.x - X.ent[0].x, e.y - X.ent[0].y) < 10 * T), 'squad did not come in at the marked entrance');
      X.entT = 0; G.updateSecurity(.001); check(X.entN === 0, 'entry marker stayed after the squad arrived');
      lines.push('grenade: marked at the throw, ' + aim.toFixed(0) + ' px from the aim point, ' + off.toFixed(0) + ' px from where it went off, fuse ring shrank, gone with the blast; flank and push callouts set; squad entry marked ' + (5 - 3) + ' s ahead at the entrance the ' + sq.length + ' men then used');
    }
    // ---- 5. honest cones: the reach render.js is given is the reach canSee has ----
    {
      fresh(); const p = G.player, rows = []; for (let y = 0; y < 7; y++) rows.push(y === 0 || y === 6 ? '#'.repeat(34) : '#' + '.'.repeat(32) + '#'); const room = new HP.Level(rows, p.level), res = [];
      const save = { x: p.x, y: p.y, vis: p.vis, light: p.light, power: G.power.on, dis: p.disguised, torch: p.torch, alert: G.alert, stance: p.stance };
      const edgeOf = (e, visK) => { const boost = G.alert >= 2 ? 1.12 : 1, R = HP.coneRange(e, p, visK, boost); p.y = e.y; p.x = e.x + R - 5; const inside = e.canSee(p, room); p.x = e.x + R + 5; const outside = e.canSee(p, room); return { R, ok: inside > 0 && outside === 0, old: e.def.vision * HP.lerp(.2, 1, visK) * boost }; };
      try {
        p.stance = 'stand'; p.torch = false; G.alert = 0;
        const g = new HP.Enemy('guard', p.level, 1.5 * T, 3.5 * T, null, { face: 0 }), s = new HP.Enemy('sniper', p.level, 1.5 * T, 3.5 * T, null, { face: 0 });
        p.vis = .5; p.light = .5; let r = edgeOf(g, .5); check(r.ok, 'guard cone ' + r.R); res.push('guard ' + r.R.toFixed(0));
        p.vis = .04; p.light = .04; r = edgeOf(s, .04); check(r.ok && r.R > r.old + 100, 'marksman cone ' + r.R + ' (was ' + r.old + ')'); res.push('marksman in the dark ' + r.R.toFixed(0) + ' (was drawn ' + r.old.toFixed(0) + ')');
        G.alert = 2; p.vis = .5; p.light = .5; r = edgeOf(g, .5); check(r.ok, 'searching cone ' + r.R); res.push('searching ' + r.R.toFixed(0)); G.alert = 0;
        G.power.on = false; p.light = .1; p.vis = .5; r = edgeOf(g, .5); check(r.ok && r.R === 105, 'blackout cone ' + r.R); res.push('power cut ' + r.R + ' (was drawn ' + r.old.toFixed(0) + ')'); G.power.on = true;
        p.light = .5; p.disguised = true; p.disguiseRank = 'guard'; r = edgeOf(g, .5); check(r.ok && r.R === 150, 'disguise cone ' + r.R); res.push('in uniform ' + r.R + ' (was drawn ' + r.old.toFixed(0) + ')'); p.disguised = false;
        HP.FEEL.cones = 0; check(HP.coneRange(s, p, .04, 1) === s.def.vision * HP.lerp(.2, 1, .04), 'switch does not restore the old cone'); HP.FEEL.cones = 1;
      } finally { p.x = save.x; p.y = save.y; p.vis = save.vis; p.light = save.light; G.power.on = save.power; p.disguised = save.dis; p.torch = save.torch; G.alert = save.alert; p.stance = save.stance; }
      lines.push('cones: canSee is positive 5 px inside and zero 5 px outside the drawn reach: ' + res.join(', '));
    }
    // ---- every switch off: nothing of feel.js acts ----
    {
      const keep = Object.assign({}, HP.FEEL); for (const k in HP.FEEL) HP.FEEL[k] = 0;
      try {
        const [g, h] = fresh(), p = G.player, X = G.feel, q = point(72, true); put(g, q, q.a + Math.PI); g.gdCh = true; await frames(2); g.sus = .995;
        await until(() => g.state === 'combat', 3000, 'guard never turned with the switches off'); check(!X.rx && X.rxN === 0 && G.stats.spotted === 1, 'reflex ran with its switch off');
        const q2 = point(200, true, [q]); put(h, q2, q2.a).blind = 99; p.focus = 0; h.kill({ silent: true, weaponKind: 'pistol', ang: 0 }); check(p.focus === 4 + HP.M.killFocus, 'refund paid with its switch off');
        G.noise(p.x, p.y, p.level, 400, 'shot', p); await frames(3); check(!X.rings.some(r => r.on) && X.drawn.warn + X.drawn.q + X.drawn.track + X.drawn.reload + X.drawn.step + X.drawn.ring === 0, 'something drew with every switch off');
        lines.push('switches: with all twelve off there is no window, no refund and nothing drawn');
      } finally { Object.assign(HP.FEEL, keep); }
    }
    return lines;
  });
  for (const l of out) console.log(l);
};
