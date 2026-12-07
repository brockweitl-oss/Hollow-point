// The security room on Provenance: the operator takes camera sightings first and sends a man, the room dies with him
// (cameras, tripwires, drones, site-wide radio), KILL FEEDS makes that permanent, a relief wakes or replaces him,
// and a contract without a security room behaves exactly as it always did.
module.exports = async function secroom(page) {
  const result = await page.evaluate(() => {
    const G = HP.game, T = HP.T, SR = HP.secroom, I = HP.input, dist = HP.dist;
    const check = (ok, why) => { if (!ok) throw Error(why); };
    const fed = s => HP.ui.feed.some(f => f.s.includes(s));
    const tick = (dt, player) => {
      G.time += dt; if (player) G.player.update(dt, dt);
      for (const e of G.enemies) e.update(dt);
      G.updateDoors(dt); G.updateSecurity(dt);
      let a = 0;
      for (const e of G.enemies) { if (e.dead) continue; if (e.state === 'combat' || e.state === 'alarmrun') a = 3; else if (e.state === 'search') a = Math.max(a, 2); else if (['suspicious', 'investigate', 'challenge'].includes(e.state)) a = Math.max(a, 1); }
      G.cautionT = (G.cautionT || 0) - dt; if (G.cautionT > 0) a = Math.max(a, 2); G.alert = a;
    };
    const run = (seconds, until, player) => { for (let t = 0; t < seconds; t += 1 / 30) { tick(1 / 30, player); if (until && until()) return true; } return !until; };
    // a fresh museum. blind = nobody perceives anything, so only the system under test moves people
    const fresh = blind => {
      HP.ui.feed.length = 0; G.start(HP.missions.gala);
      if (blind) for (const e of G.enemies) e.perceive = () => {};
      const p = G.player; p.vis = 1; return G.sr;
    };
    const place = (tx, ty) => { const p = G.player; p.level = 0; p.x = tx * T; p.y = ty * T; p.vis = 1; p.vx = p.vy = 0; };
    const ko = e => e.kill({ ko: true, takedown: true, silent: true, ang: 0 });
    const out = {};

    // ---- 1. the room as built ----
    let S = fresh(false); const d = HP.missions.gala.secroom;
    check(S && SR.on && SR.state() === 'up', 'Provenance has no security room');
    check(S.op && S.op.secOp && HP.gtypeOf(S.op) === 'operator' && HP.GTYPE.operator.how, 'operator has no type badge');
    check(dist(S.op.x, S.op.y, (d.post[0] + .5) * T, (d.post[1] + .5) * T) < 2 && !S.op.patrol && S.op.def.hold, 'operator is not seated at the console');
    check(S.doorG && S.doorG.secDoor && dist(S.doorG.x, S.doorG.y, 50.5 * T, 11.5 * T) < 2, 'nobody is posted on the door');
    const L = G.levels[0];
    check(!L.walkable(d.console[0], d.console[1]) && L.walkable(d.post[0], d.post[1]) && L.P(d.door[0], d.door[1]).door, 'console, chair or door is on the wrong tile');
    check(HP.missions.gala.intel.rooms.some(r => r.name === 'SECURITY ROOM') && HP.missions.gala.options.some(o => o[0] === 'THE SECURITY ROOM'), 'briefing does not name the room');
    G.player.vanishT = 1e9;   // the driver does not run the player, so nobody should read him as a trespasser on the kerb
    S.op.alertTo({ x: 10 * T, y: 12 * T, level: 0 }, true);
    run(25);
    check(SR.state() === 'up' && dist(S.op.x, S.op.y, S.seat.x, S.seat.y) < 30 && G.alert === 0, 'operator left his chair or the site is not calm after 25s: ' + S.op.state + ' alert ' + G.alert + ' ' + G.enemies.filter(e => !e.dead && !['idle','patrol','return'].includes(e.state)).map(e => e.name + ':' + e.state + '@' + Math.round(e.x / T) + ',' + Math.round(e.y / T)).join(' '));

    // ---- 2. camera -> operator -> one man walks to the spot; a second sighting is the alarm ----
    S = fresh(true); const cam = G.cams[1]; place(30.5, 12.4);
    check(run(6, () => S.q.length > 0), 'camera 2 never reported to the operator');
    check(G.sec.strikes === 0 && !G.alarm.on, 'camera acted before the operator did');
    run(1.5); check(G.sec.strikes === 0 && S.q.length === 1, 'operator answered in under three seconds');
    const spot = { x: S.q[0].at.x, y: S.q[0].at.y };
    place(42, 40);
    check(run(3, () => G.sec.strikes === 1), 'operator never sent anyone');
    check(fed('SECURITY: camera 2, sending a man') && !G.alarm.on, 'missing dispatch line, or the alarm went on the first sighting');
    const sent = G.enemies.filter(e => !e.dead && e.state === 'investigate');
    check(sent.length === 1 && sent[0] !== S.op && !sent[0].tag && !sent[0].gs, 'expected exactly one guard sent, got ' + sent.map(e => e.name));
    check(run(40, () => dist(sent[0].x, sent[0].y, spot.x, spot.y) < 70), 'the man never reached the spot');
    out.dispatch = 'camera 2 -> ' + sent[0].name + ' walked to the spot';
    cam.det = 0; place(30.5, 12.4);
    check(run(12, () => G.alarm.on), 'a confirmed sighting did not raise the alarm');
    check(fed('confirms an intruder'), 'missing confirmation line');

    // ---- 3. operator knocked out: cameras, tripwires, drones, radio ----
    S = fresh(true);
    const drone = { x: 20 * T, y: 22 * T, level: 0, hp: 30, op: S.doorG, pts: [{ x: 20 * T, y: 22 * T }, { x: 22 * T, y: 22 * T }], pi: 0, vx: 0, vy: 0, ang: 0, see: 0, cd: 0, track: 0, goal: null, goalT: 0, path: null, pk: 0, pT: 0, pd: null, a: 0, t: 0, dead: false, fall: 0, spin: 0, wait: 0, tapT: 0, marks: 0, R: 92 }; G.drones.push(drone);
    run(4.5); check(G.lasers.some(l => l.on), 'tripwires should cycle on while the room is up');
    ko(S.op); run(.2);
    check(SR.down() && SR.state() === 'down' && fed('SECURITY ROOM DOWN: cameras, tripwires, drones and radios are dead'), 'room stayed up with the operator out');
    check(SR.tag().includes('SECURITY ROOM DOWN'), 'no HUD state');
    check(drone.dead, 'drone kept flying'); run(1.5); check(!G.drones.length, 'the dropped drone never came down'); for (const e of G.enemies) if (!e.dead && e !== S.op) e.setState(e.patrol ? 'patrol' : 'idle');
    place(30.5, 12.4); S.doorT = 1e9; S.relT = 1e9;
    run(6);
    check(G.cams.every(c => !c.live && c.det === 0) && G.sec.strikes === 0 && !G.alarm.on && !S.q.length, 'a camera still works');
    check(G.lasers.every(l => !l.on), 'a tripwire is still live');
    place(42.7 * 1, 16); run(1); check(!G.alarm.on && G.sec.strikes === 0, 'dead tripwire raised the alarm');
    // radio: the same shout-then-radio chain as the witnesses fixture
    place(42, 40);
    const men = G.enemies.filter(e => !e.dead && e.weapon && !e.tag && !e.vip && !e.gs && e !== S.doorG && e.level === 0 && !e.patrol);
    const [seer, nearMan, farMan] = men;
    for (const e of [seer, nearMan, farMan]) e.def = { ...e.def, radio: 1 };
    seer.x = 30 * T; seer.y = 11.6 * T; nearMan.x = 33 * T; nearMan.y = 11.6 * T; farMan.x = 10 * T; farMan.y = 11.6 * T;
    for (const e of [seer, nearMan, farMan]) e.setState('idle');
    const far0 = farMan.state; G.player.level = 0; G.player.x = seer.x + 30; G.player.y = seer.y;
    seer.gdCh = true; seer.hostileT = 20; seer.spot();   // already hostile: no challenge first, straight to the shout
    seer.gdShout = .001; seer.react = 0; seer.s_combat(.016, L);
    check(nearMan.state !== 'idle', 'a shout no longer alerts the man beside him: ' + [seer.name, seer.state, seer.gdCall0, seer.gdShout, nearMan.name, nearMan.state, G.gd.off, G.gd.radioAt, G.alarm.on, G.time].join(' '));
    check(farMan.state === far0, 'the shout carried the length of the corridor');
    seer.react = 0; seer.callT = .001; seer.gdCall0 = 1; seer.s_combat(.016, L);
    check(farMan.state === far0 && !farMan.gknow, 'a dead radio still alerted a distant guard');
    check(fed('RADIO DEAD'), 'no dead-air line');
    out.down = 'cameras, tripwires, drone and radio dead; shout still carries';

    // ---- 3b. the same call with the room up reaches him ----
    S = fresh(true);
    { const m2 = G.enemies.filter(e => !e.dead && e.weapon && !e.tag && !e.vip && !e.gs && e !== S.doorG && e !== S.op && e.level === 0 && !e.patrol), [a, b] = m2;
      for (const e of [a, b]) { e.def = { ...e.def, radio: 1 }; e.setState('idle'); }
      a.x = 30 * T; a.y = 11.6 * T; b.x = 10 * T; b.y = 11.6 * T; a.reportContact = true; a.radio({ x: a.x, y: a.y, level: 0 }, 950);
      check(b.state !== 'idle', 'site-wide radio does not work while the room is up'); }

    // ---- 4. KILL FEEDS: ACT at the console, a short hold; the alarm panel beside it still outranks it ----
    S = fresh(true); const p = G.player; S.op.x = 51 * T; S.op.y = 8 * T; S.op.home = { x: S.op.x, y: S.op.y, ang: 0 };   // chair empty for this one
    run(2.5); check(SR.down(), 'an empty chair should take the room down');
    place(49.2, 5.4); I.held = {}; I.pressed = {}; tick(1 / 30, true);
    check(p.ctx && p.ctx.label === 'KILL FEEDS', 'no KILL FEEDS prompt at the console: ' + (p.ctx && p.ctx.label));
    place(48, 5.2); tick(1 / 30, true);
    check(p.ctx && p.ctx.label === 'CUT ALARM', 'the console prompt outranked the alarm panel: ' + (p.ctx && p.ctx.label));
    place(49.2, 5.4); tick(1 / 30, true);
    I.held.action = 1; run(.8, null, true); check(!S.dead && S.hold > .5, 'KILL FEEDS should need a hold');
    run(1.2, null, true); I.held = {};
    check(S.dead && SR.state() === 'destroyed' && SR.tag().includes('DESTROYED'), 'KILL FEEDS did not destroy the console');
    tick(1 / 30, true); check(!p.ctx || p.ctx.label !== 'KILL FEEDS', 'prompt still offered on a dead console');
    // nobody can bring it back: the operator sits down again and nothing returns
    S.op.x = S.seat.x; S.op.y = S.seat.y; S.op.home = { x: S.seat.x, y: S.seat.y, ang: S.face }; place(42, 40);
    run(20); check(SR.down() && G.cams.every(c => !c.live), 'feeds came back after KILL FEEDS');
    ko(S.op); S.doorT = 1; run(70); check(SR.down() && !S.woke && !S.replaced, 'relief restored a destroyed console');
    out.kill = 'hold destroys the console for good';

    // ---- 5. recovery: the door man wakes a knocked-out operator; the systems return ----
    S = fresh(true); const op1 = S.op; ko(op1); run(.2); check(SR.down(), 'room should be down');
    place(49.2, 5.4); I.held = {}; I.pressed = {}; tick(1 / 30, true); check(G.player.ctx && G.player.ctx.label === 'KILL FEEDS', 'the man on the floor hides the console prompt: ' + (G.player.ctx && G.player.ctx.label));
    place(48.5, 6.9); tick(1 / 30, true); check(!G.player.ctx || G.player.ctx.label !== 'KILL FEEDS', 'console prompt reaches too far');
    place(42, 40); G.player.ctx = null;
    check(run(110, () => SR.state() === 'up'), 'nobody brought the room back after a knockout (finder ' + (S.finder && S.finder.state) + ', fix ' + S.fixT.toFixed(1) + ', door ' + (S.doorG && S.doorG.state) + ')');
    check(S.woke === 1 && S.op === op1 && !op1.dead && fed('SECURITY ROOM BACK UP'), 'operator was not woken');
    G.power.on = true; run(1); check(G.cams.some(c => c.live), 'cameras did not come back: ' + JSON.stringify({ st: SR.state(), op: S.op.state, d: Math.round(dist(S.op.x, S.op.y, S.seat.x, S.seat.y)), away: S.awayT, pw: G.secPower(), cams: G.cams.map(c => [c.dead, c.live, Math.round(c.loop)]) }));
    out.wake = 'woken and back at the desk ' + Math.round(G.time) + 's into the run';
    // killed outright: the man who finds him takes the chair
    S = fresh(true); const op2 = S.op, dg = S.doorG; op2.kill({}); run(.2); check(SR.down(), 'room should be down');
    check(run(110, () => SR.state() === 'up'), 'nobody replaced a dead operator');
    check(S.replaced === 1 && S.op !== op2 && S.op.secOp && !op2.secOp && !S.op.tag && HP.gtypeOf(S.op) === 'operator' && dist(S.op.x, S.op.y, S.seat.x, S.seat.y) < 56, 'nobody took the desk: ' + S.op.name);
    out.replace = (S.op === dg ? 'the door man' : 'the relief') + ' took the desk';
    // the two-minute check-in is a quiet walk, not a search
    S = fresh(true); S.relT = .1; run(.5);
    const rel = S.relief; check(rel && rel.state === 'secvisit', 'no relief guard set out');
    let worst = 0; check(run(90, () => { worst = Math.max(worst, G.alert); return dist(rel.x, rel.y, S.visit.x, S.visit.y) < 40; }), 'relief never reached the room');
    run(6); check(rel.state !== 'secvisit' && worst === 0 && SR.state() === 'up', 'check-in raised suspicion or never ended');
    check(S.relT > 100, 'next check-in is not two minutes out');
    out.relief = rel.name + ' checked in and went back to his round';

    // ---- 6. a destroyed console survives a checkpoint ----
    S = fresh(true); HP.profile.mission = 'gala'; SR.kill(); run(.2); HP.snapshot(); run(.2); HP.go('checkpoint'); run(.2);
    check(G.sr && SR.state() === 'destroyed', 'checkpoint brought the console back');

    // ---- 7. a contract with no security room is untouched ----
    for (const id of ['tower', 'grid']) {
      HP.ui.feed.length = 0; G.start(HP.missions[id]);
      check(!HP.missions[id].secroom && !G.sr && !SR.on && !SR.down() && SR.tag() === '' && SR.state() === 'none', id + ' grew a security room');
      check(!G.enemies.some(e => e.secOp || e.secDoor || e.def.hold && e.type === 'guard'), id + ' guard roster changed');
      check(SR.route('cam', G.cams[0], G.player, () => {}) === false, id + ' cameras are being routed');
      for (const e of G.enemies) e.perceive = () => {};
      const c = G.cams[0]; if (c) { const q = G.player; q.level = c.level; q.x = c.x + Math.cos(c.ang) * 90; q.y = c.y + Math.sin(c.ang) * 90; q.vis = 1; c.det = .99; c.loop = 0;   // the nightly variation may have looped this camera
        if (G.levels[c.level].los(c.x, c.y, q.x, q.y)) { tick(1 / 30); tick(1 / 30); check(G.sec.strikes === 1, id + ' camera no longer reports at once: ' + JSON.stringify({ pw: G.secPower(), dead: c.dead, loop: c.loop, det: c.det, sees: c.sees, st: q.state, van: q.vanishT, lv: [q.level, c.level] })); check(G.enemies.some(e => e.state === 'investigate'), id + ' camera no longer sends anyone'); } }
      const [a, b] = G.enemies.filter(e => !e.dead && e.weapon && !e.tag && !e.vip && !e.def.boss && e.state !== 'investigate');
      for (const e of [a, b]) { e.def = { ...e.def, radio: 1 }; e.setState('idle'); }
      b.x = a.x; b.y = a.y; b.level = a.level; a.reportContact = true; a.radio({ x: a.x, y: a.y, level: a.level }, 950);
      check(b.state !== 'idle', id + ' radio stopped working');
    }
    return out;
  });
  console.log('Security room passed:', JSON.stringify(result));
};
