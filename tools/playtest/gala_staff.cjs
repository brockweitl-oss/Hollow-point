// Provenance staff: every guard has a job on reachable ground, the gallery pair misses a partner, a guest's report
// runs gasp -> walk -> tell -> radio ring and stops at each step, and a quiet incident moves the sale for the rest of the run.
module.exports = async function galaStaff(page) {
  const result = await page.evaluate(() => {
    const G = HP.game, T = HP.T, I = HP.input, X = HP.gala, dist = HP.dist, dt = 1 / 30;
    const check = (ok, why) => { if (!ok) throw Error(why); };
    const noError = () => check(!X.staffError, 'gala_staff threw: ' + X.staffError);
    const fresh = () => { HP.vary.forId = 'gala'; HP.vary.next = null; HP.profile.mission = 'gala'; G.start(HP.missions.gala); noError(); check(G.staff, 'Staff state missing'); return G.staff; };
    const park = () => { const p = G.player; p.level = 0; p.x = 57.5 * T; p.y = 41.5 * T; p.guest = true; p.state = 'normal'; p.stance = 'stand'; p.sprinting = false; };
    const world = () => { G.time += dt; G.updateDoors(dt); for (const e of G.enemies.slice()) if (!e.dead) e.update(dt); if (G.gala) for (const e of Object.values(G.gala.who)) if (e && !e.dead && !G.enemies.includes(e)) e.update(dt); G.player.guest = true; G.updateSecurity(dt); };
    const quiet = () => { G.time += dt; G.updateSecurity(dt); };
    const run = (seconds, step, until) => { for (let i = 0; i < seconds / dt; i++) { step(); if (until && until()) return true; } return !until; };
    const tile = o => [Math.floor(o.x / T), Math.floor(o.y / T)];
    const inRect = (o, r) => { const [x, y] = tile(o); return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; };
    const out = [];

    // ---- 1. the roster ----
    let S = fresh(); park();
    const guards = G.enemies.filter(e => e.weapon && e.type !== 'dog' && !e.reinforce);
    check(guards.length >= 24 && guards.length <= 32, 'Unexpected guard count ' + guards.length);
    const count = {};
    for (const e of guards) {
      check(e.job && e.job.n, 'Guard without a job at ' + tile(e));
      count[e.job.k] = (count[e.job.k] || 0) + 1;
      const L = G.levels[e.level];
      check(L.walkable(...tile(e.home)) && L.walkable(...tile(e)), e.job.n + ' stands in a wall');
      if (e.galaT || e.job.owner) continue;
      if (e.patrol) {
        check(e.jobSpots && e.jobSpots.length === e.patrol.length, e.job.n + ' walks without a purpose');
        e.patrol.forEach((q, i) => {
          check(L.walkable(...tile(q)), e.job.n + ' patrol point in a wall ' + tile(q));
          const next = e.patrol[(i + 1) % e.patrol.length];
          if (e.patrol.length > 1) check((L.path(q.x, q.y, next.x, next.y, e) || []).length, e.job.n + ' cannot walk leg ' + i);
        });
        if (e.patrol.length > 1) check(e.jobSpots.some(s => s && s.look && s.wait > 0), e.job.n + ' never stops at anything');
      }
    }
    check(count.door === 2 && count.rostrum === 1 && count.floor === 1 && count.pair === 1 && count.pair2 === 1 && count.runner === 1 && count.smoker === 1, 'Named jobs missing ' + JSON.stringify(count));
    { const st = guards.filter(e => !e.patrol); for (const e of st) for (const o of st) check(e === o || e.level !== o.level || dist(e.x, e.y, o.x, o.y) > 30, 'Two guards share a post: ' + e.job.n + ' and ' + o.job.n + ' at ' + tile(e)); }
    for (const k of ['corvin', 'hale', 'man']) check(G.gala.who[k].job?.n, 'Schedule actor without a job');
    const runner = guards.find(e => e.job.k === 'runner');
    check(runner.patrol.some(q => inRect(q, [7, 4, 17, 9])) && runner.patrol.some(q => inRect(q, [42, 14, 52, 18])), 'Service runner does not link kitchen and receiving');
    check(HP.gtypeBrief(HP.missions.gala).includes('DOOR STAFF'), 'Briefing does not list the posts');
    out.push(guards.length + ' guards with jobs');

    // door staff watch a guest who walks straight past
    const doors = guards.filter(e => e.job.k === 'door'), p = G.player;
    p.x = 30 * T; p.y = 42 * T; p.guest = true;
    run(4, () => { p.y = Math.max(34 * T, p.y - 70 * dt); world(); });
    check(S.passed >= 1 && !S.greeted, 'Door staff did not notice a guest walking past');
    for (const e of doors) check(Math.abs(HP.angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x))) < .5, 'Door staff did not turn to watch');
    // ...and wave through one who stops
    S = fresh(); park(); const p2 = G.player; p2.x = 30 * T; p2.y = 40.6 * T;
    run(1.5, world); check(S.greeted, 'Door staff did not greet a guest who stopped');
    out.push('door staff');

    // the smoker keeps a clock
    S = fresh(); park();
    const smoke = S.smoke; check(smoke && smoke.out && dist(smoke.e.x, smoke.e.y, smoke.spot.x, smoke.spot.y) < 30, 'Smoker is not on his break spot');
    smoke.t = .5; check(run(30, world, () => !smoke.out && smoke.e.state === 'idle' && dist(smoke.e.x, smoke.e.y, smoke.post.x, smoke.post.y) < 30), 'Smoker did not walk back to the yard door');

    // ---- 2. the pair ----
    const { a, b } = S.pair; check(a && b && a.job.n === b.job.n, 'Pair missing');
    const a0 = { x: a.x, y: a.y }; let far = 0;
    run(40, () => { world(); if (S.t > 6 && calmE(a) && calmE(b)) far = Math.max(far, dist(a.x, a.y, b.x, b.y)); });
    function calmE(e) { return e.state === 'patrol' || e.state === 'idle'; }
    check(dist(a.x, a.y, a0.x, a0.y) > 3 * T || a.pi > 1, 'Pair did not walk its round');
    check(far > 0 && far < 3 * T, 'Pair broke formation: ' + Math.round(far)); out.push('pair max gap ' + Math.round(far));
    b.kill({ ko: true, takedown: true, silent: true, ang: 0 });
    const body = G.bodies.find(q => q.e === b); check(body, 'No body for the partner'); body.tuck = true;
    const t0 = G.time;
    check(run(6, quiet, () => a.gw && a.gw.who === b), 'Partner was not missed');
    check(G.time - t0 < 4, 'Partner missed too slowly');
    check(run(8, quiet, () => a.state === 'investigate' || a.state === 'search'), 'Partner did not go looking');
    noError(); out.push('pair');

    // ---- 3. the witness chain ----
    const scene = () => {
      const S = fresh(); park();
      const pool = G.enemies.filter(e => !e.patrol && !e.job.owner && e.type === 'guard' && e.job.k !== 'door' && e.job.k !== 'spare'), g = pool[0], victim = pool[1], v = G.civs.find(c => c.mode === 'idle');
      check(g && victim && v, 'Scene cast missing: ' + JSON.stringify(G.enemies.filter(e => !e.patrol).map(e => [e.job && e.job.k, e.idx, Math.round(e.home.x / T * 10) / 10, Math.round(e.home.y / T * 10) / 10, e.level, e.type, e.secOp ? 'op' : e.secDoor ? 'door' : e.galaT ? 'gala' : ''])));
      G.enemies = [g, victim]; G.civs = [v]; G.drones = []; G.foes = null;
      g.gdRadK = 1; g.x = 13.5 * T; g.y = 15.5 * T; g.level = 0; g.home = { x: g.x, y: g.y, ang: 0 }; g.setState('idle');
      v.x = 12.5 * T; v.y = 24.6 * T; v.level = 0; v.state = 'calm';
      victim.x = 14.3 * T; victim.y = 24.6 * T; victim.level = 0; victim.kill({ ko: true, takedown: true, silent: true, ang: 0 });
      check(G.bodies.some(q => q.e === victim), 'No body for the witness'); G.cautionT = 0; G.noises.length = 0; g.setState('idle'); g.sus = 0; g.hostileT = 0;
      return { S, g, v, victim };
    };
    const aimAt = (v, on) => { const p = G.player; I.mode = 'twin'; I.aim.active = on; if (!on) return; p.level = v.level; p.x = v.x + 110; p.y = v.y + 6; p.ang = Math.atan2(v.y - p.y, v.x - p.x); I.aim.x = Math.cos(p.ang); I.aim.y = Math.sin(p.ang); };
    const mode0 = I.mode;
    {
      const { S, g, v } = scene(); quiet();
      check(v.state === 'witness' && v.wit.stage === 'gasp' && v.wit.carry, 'Guest did not gasp at the body');
      check(HP.pendingWitnesses() === 1 && X.witnesses().length === 1, 'Carried report is not counted');
      const start = { x: v.x, y: v.y }; let hop = 0, last = { x: v.x, y: v.y };
      const track = () => { quiet(); hop = Math.max(hop, dist(v.x, v.y, last.x, last.y)); last = { x: v.x, y: v.y }; };
      run(1.3, track); check(v.wit.stage === 'gasp' && dist(v.x, v.y, start.x, start.y) > 12, 'Gasp ended early or the guest did not back away');
      run(.4, track); check(v.wit.stage === 'walk', 'Guest did not set off after 1.5 seconds');
      const tw = G.time; check(run(30, track, () => v.wit.stage === 'tell'), 'Guest never reached the guard');
      check(G.time - tw > 2 && hop < 8, 'Guest teleported to the guard');
      check(v.wit.guard === g && dist(v.x, v.y, g.x, g.y) < 60, 'Guest told the wrong man');
      run(1.8, quiet); check(!(g.gdCall0 > 0) && g.state === 'idle' && !v.reported, 'Guard reacted before the guest finished talking');
      run(.4, quiet); check(v.reported && g.gdCall0 > 0 && g.callT > 0 && g.state !== 'idle', 'Guard was not told');
      check(HP.pendingWitnesses() === 0, 'Report still counted after it was delivered');
      const ring = g.gdCall0; check(Math.abs(ring - 4.5) < .01 || Math.abs(ring - 7) < .01, 'Unexpected radio ring ' + ring);
      run(ring - .6, quiet); check(g.gdCall0 > 0, 'Radio ring filled early');
      run(1, quiet); check(!(g.gdCall0 > 0) && G.cautionT >= 30, 'Guard never radioed it in');
      check(S.log.some(q => q.k === 'told' && q.kind === 'body'), 'Chain not logged');
    }
    {   // stopped before they move: a weapon pointed at them
      const { g, v } = scene(); quiet(); run(.5, quiet); aimAt(v, true); run(.6, quiet);
      check(v.state === 'cower' && v.wit.stage === 'cowed' && HP.pendingWitnesses() === 0, 'Pointing a weapon did not cow the guest');
      aimAt(v, false); park(); run(12, quiet); check(!v.reported && !(g.gdCall0 > 0) && g.state === 'idle', 'A cowed guest still talked');
    }
    {   // stopped before they move: knocked out
      const { g, v } = scene(); quiet(); const p = G.player; p.level = 0; p.x = v.x + 30; p.y = v.y; p.ang = Math.PI; p.state = 'melee'; p.st = .2; p.ml = {};
      quiet(); p.state = 'normal'; check(v.state === 'dead' && v.ko && !G.stats.civ, 'Guest was not knocked out');
      park(); run(10, quiet); check(!(g.gdCall0 > 0) && g.state === 'idle', 'A knocked-out guest still talked');
    }
    {   // intercepted on the way
      const { g, v } = scene(); quiet(); run(3, quiet); check(v.wit.stage === 'walk', 'Guest is not on the way');
      aimAt(v, true); run(.6, quiet); aimAt(v, false); park();
      check(v.state === 'cower', 'Guest was not stopped on the way'); run(10, quiet); check(!v.reported && !(g.gdCall0 > 0), 'Intercepted guest still talked');
    }
    {   // the told guard goes down before his ring fills
      const { g, v } = scene(); quiet(); check(run(40, quiet, () => v.reported), 'Guest never told the guard'); check(g.gdCall0 > 0, 'No ring to interrupt');
      G.cautionT = 0; g.kill({ ko: true, takedown: true, silent: true, ang: 0 }); G.bodies.forEach(q => { q.tuck = true; });
      run(9, quiet); check(!(G.cautionT >= 30) && G.alert < 3, 'A silenced guard still radioed');
    }
    {   // odd behaviour is stared at and remembered, nothing more
      const { S, g, v, victim } = scene(); G.bodies.length = 0; G.enemies = [g]; victim.hidden = true;
      const p = G.player; p.level = 0; p.x = v.x + 90; p.y = v.y; p.stance = 'crouch'; let odd = 0; const hook = X.odd; X.odd = (x, y) => { odd++; if (hook) hook(x, y); };
      run(1, quiet); X.odd = hook;
      check(S.odd >= 1 && odd >= 1 && X.state.odd >= 1 && v.state === 'calm' && v.remember >= 1 && !HP.pendingWitnesses(), 'Odd behaviour was not stared at');
    }
    I.mode = mode0; I.aim.active = false; noError(); out.push('witness chain and four interruptions');

    // ---- 4. the sale moves ----
    S = fresh(); park();
    const A = G.gala, cv = A.who.corvin, rostrum = { x: cv.gs.stop.x, y: cv.gs.stop.y };
    check(!X.state.relocated && X.hallGuards().length >= 2, 'Hall should start with its staff');
    const hallGuests = G.civs.filter(v => inRect(v, [19, 14, 40, 29])).length; check(hallGuests > 16, 'Hall should start full');
    const lost = G.enemies.find(e => e.level === 1 && !e.patrol && !e.job.owner); lost.kill({ ko: true, takedown: true, silent: true, ang: 0 }); G.bodies.find(q => q.e === lost).found = true;
    let hop = 0; const lastAt = new Map(G.civs.map(v => [v, { x: v.x, y: v.y }]));
    const watch = () => { world(); for (const v of G.civs) { const q = lastAt.get(v); hop = Math.max(hop, dist(v.x, v.y, q.x, q.y)); q.x = v.x; q.y = v.y; } };
    check(run(12, watch, () => X.state.relocated), 'A found body did not move the sale');
    check(HP.ui.feed.some(f => f.s.startsWith('AUCTION MOVED')) && G.obj.corvin.def.text.includes('print room'), 'Move was not announced');
    const room = X.salon.rect, stop = cv.gs.stop;
    check(inRect(stop, room) && stop.x !== rostrum.x && !stop.rig, 'Corvin\'s stop did not move');
    const settled = () => { const R = S.rel, seated = G.civs.filter(v => R.seats[v.witnessId] && v.mode === 'idle'); return seated.length >= 12 && seated.every(v => v.state === 'calm' && inRect(v, room)) && G.enemies.filter(e => e.job.k === 'salon').every(e => e.state === 'idle') && dist(cv.x, cv.y, stop.x, stop.y) < 60; };
    check(run(150, watch, settled), 'Guests, door guards or Corvin did not reach the print room');
    check(hop < 8, 'A guest teleported during the move');
    const posts = G.enemies.filter(e => e.job.k === 'salon'); check(posts.length === 2 && posts.every(e => X.salon.doors.some(d => dist(e.x, e.y, d.x, d.y) < 40)), 'Two guards did not post at the salon doors');
    check(X.hallGuards().length === 1 && X.hallGuards()[0].job.k === 'hall', 'Hall should be left to one guard, has ' + X.hallGuards().length);
    check(G.civs.filter(v => inRect(v, [19, 14, 40, 29]) && v.state !== 'dead').length <= 3, 'Guests stayed in the hall');
    const seats = Object.keys(S.rel.seats).length;
    // ...and it holds through a checkpoint retry
    HP.snapshot(); HP.go('checkpoint'); noError();
    const S2 = G.staff, cv2 = G.gala.who.corvin;
    check(S2 && S2 !== S && S2.rel && X.state.relocated, 'Move lost on retry');
    check(inRect(cv2.gs.stop, room) && G.obj.corvin.def.text.includes('print room'), 'Corvin\'s stop lost on retry');
    const posts2 = G.enemies.filter(e => !e.dead && e.job?.k === 'salon'); check(posts2.length === 2 && posts2.every(e => X.salon.doors.some(d => dist(e.x, e.y, d.x, d.y) < 40)), 'Salon door guards lost on retry');
    check(X.hallGuards().length === 1, 'Hall guard count changed on retry');
    check(G.civs.filter(v => S2.rel.seats[v.witnessId] && v.mode === 'idle' && inRect(v, room)).length >= 12 && Object.keys(S2.rel.seats).length === seats, 'Guests lost their places on retry');
    // the other two causes: a quiet panic, and an accident on the auction floor
    S = fresh(); park(); G.panic(30 * T, 22 * T, 0, 260);
    check(run(14, world, () => X.state.relocated) && S.rel.why.includes('fright') && !G.stats.alarms, 'A quiet panic did not move the sale');
    S = fresh(); park();
    { const e = G.enemies.find(e => e.job.k === 'rostrum'); e.kill({ ko: true, takedown: true, silent: true, ang: 0 }); Object.assign(G.bodies.find(q => q.e === e), { found: true, stash: true, acc: true, gd: 1 }); }
    check(run(14, world, () => X.state.relocated) && S.rel.why.includes('accident'), 'An accident on the floor did not move the sale');
    check(X.hallGuards().length === 1, 'Hall has no keeper after the rostrum guard is lost: ' + JSON.stringify(X.hallGuards().map(e => [e.job.k, e.idx, e.state, !!e.patrol, tile(e.home)])) + JSON.stringify(S.rel.doors) + S.rel.keeper);
    // an alarm is the lockdown's business: no move
    S = fresh(); park(); { const e = G.enemies.find(e => e.level === 1 && !e.patrol && !e.job.owner); e.kill({ ko: true, takedown: true, silent: true, ang: 0 }); G.bodies.find(q => q.e === e).found = true; } G.stats.alarms = 1;
    run(10, quiet); check(!X.state.relocated, 'The sale moved during a full alarm');
    // a new run starts in the hall again
    S = fresh(); check(!X.state.relocated && G.gala.who.corvin.gs.stop.x === rostrum.x && G.gala.who.corvin.gs.stop.rig === 'winch' && !G.obj.corvin.def.text.includes('print room'), 'Move leaked into a new run');
    G.start(HP.missions.tower); check(!G.staff, 'Staff state leaked into another contract');
    noError(); out.push('relocation and retry');
    return out.join(', ');
  });
  console.log('Provenance staff passed:', result);
};
