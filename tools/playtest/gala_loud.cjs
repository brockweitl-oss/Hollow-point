// Provenance, loud side: the reworked gallery, the lockdown shutters, Hale's safe corner, Corvin's escort, the response team and the cordon clock.
module.exports = async function galaLoud(page) {
  const result = await page.evaluate(() => {
    const G = HP.game, T = HP.T, dist = HP.dist, fl = Math.floor;
    const check = (ok, why) => { if (!ok) throw Error(why); };
    const c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T });
    const dt = 1 / 30;
    const tick = (seconds, each) => { for (let i = 0, n = Math.round(seconds / dt); i < n; i++) { G.time += dt; for (const e of G.enemies) e.update(dt); G.updateDoors(dt); G.updateAlarm(dt); G.updateTactics(dt); G.updateSecurity(dt); if (each && each() === false) return false; } return true; };
    const place = (tx, ty) => { const p = G.player, q = c(tx, ty); p.level = 0; p.x = q.x; p.y = q.y; p.vanishT = 1e9; };   // nobody sees the tester: this is about the building
    const loud = HP.gala.loud, out = {};
    check(loud, 'HP.gala.loud hooks are missing');

    // ---------------- the gallery ----------------
    G.start(HP.missions.gala);
    let S = loud.state, L = G.levels[0];
    check(S && G.gala, 'Loud state was not created for the gala');
    const walk = (lv, x, y) => G.levels[lv].walkable(fl(x / T), fl(y / T));
    for (const e of G.enemies) {
      check(walk(e.level, e.x, e.y), e.name + ' stands inside an obstacle at ' + (e.x / T).toFixed(1) + ',' + (e.y / T).toFixed(1));
      const pts = e.patrol || [];
      pts.forEach((q, i) => { check(walk(e.level, q.x, q.y), e.name + ' patrol point ' + i + ' is inside an obstacle'); const n = pts[(i + 1) % pts.length]; if (pts.length > 1) check(G.levels[e.level].path(q.x, q.y, n.x, n.y, e), e.name + ' cannot walk patrol leg ' + i); });
    }
    for (const v of G.civs) check(walk(v.level, v.x, v.y), 'A guest stands inside an obstacle at ' + (v.x / T).toFixed(1) + ',' + (v.y / T).toFixed(1));
    for (const k of ['corvin', 'hale']) for (const st of HP.gala.SCHED[k].stops) { check(walk(st.level, st.x, st.y), k + ' stop ' + st.n + ' is blocked'); if (st.bg) check(walk(st.bg.level, st.bg.x, st.bg.y), k + ' bodyguard post ' + st.n + ' is blocked'); }
    for (const p of G.levels[0].props.concat(G.levels[1].props.map(q => ({ ...q, up: 1 })))) for (let y = p.ty; y < p.ty + p.h; y++) for (let x = p.tx; x < p.tx + p.w; x++) check(!G.levels[p.up ? 1 : 0].walkable(x, y), 'Prop ' + p.key + ' floats on open floor at ' + x + ',' + y);
    const live = loud.ARENA.filter(a => a.live);
    check(live.length >= 14, 'Only ' + live.length + ' arena cover pieces were placed');
    check(live.filter(a => a.ch === 'g').every(a => L.P(a.x, a.y).glass) && live.some(a => a.ch === 'g'), 'Display cases are not glass');
    check(live.filter(a => a.ch === '=').every(a => L.props.some(p => p.tx === a.x && p.ty === a.y)), 'A plinth has no sculpture on it');
    check(L.P(20, 30).door && L.P(39, 30).door, 'The two flanking doors are missing');
    // every hall door reaches every other, and the response team's route from the front steps reaches the floor
    const doors = loud.DOORS.map(d => ({ ...c(d[0], d[1]), n: d[2] }));
    for (const a of doors) for (const b of doors) if (a !== b) check(L.path(a.x, a.y, b.x, b.y, null)?.length, 'No path through the gallery from ' + a.n + ' to ' + b.n);
    check(L.path(c(30, 40).x, c(30, 40).y, c(30, 22).x, c(30, 21).y, null)?.length, 'Front steps cannot reach the auction floor');
    // cover to cover: every piece of cover on the floor has another within a roll
    const [hx0, hy0, hx1, hy1] = loud.HALL, cover = [];
    for (let y = hy0; y <= hy1; y++) for (let x = hx0; x <= hx1; x++) { const p = L.P(x, y); if (p.low || p.wall || p.glass) cover.push([x, y]); }
    for (const [x, y] of cover) check(cover.some(([ox, oy]) => { const d = Math.hypot(ox - x, oy - y); return d > 1.5 && d <= 3.5; }), 'Cover at ' + x + ',' + y + ' has no next piece within a roll');
    // long lanes are broken: no north-south sight run down the aisle longer than eleven tiles
    let longest = 0; for (let x = 27; x <= 32; x++) { let run = 0; for (let y = hy0; y <= hy1; y++) { run = L.blocksSight(x, y, false) ? 0 : run + 1; longest = Math.max(longest, run); } }
    check(longest <= 11, 'An aisle sight line runs ' + longest + ' tiles unbroken');
    // glass cases use the engine's glass: one round and the pane is gone
    { const g = live.find(a => a.ch === 'g'), p = G.player; G.bullets.push({ x: (g.x + .5) * T, y: (g.y - 1.5) * T, px: 0, py: 0, vx: 0, vy: 1900, level: 0, dmg: 10, owner: p, team: 0, w: HP.WEAPONS.pdw, dist: 0, max: 600, crit: false, a: Math.PI / 2 });
      for (let i = 0; i < 6; i++) G.updateBullets(dt); check(L.P(g.x, g.y).broken, 'A display case did not shatter when shot'); G.bullets.length = 0; }
    const before = loud.check();
    check(before.minExits === 2 && before.stuck === 0, 'Lockdown exits are not both reachable before the alarm');
    check(S.sh.every(s => s.ok), 'A shutter line was rejected: ' + S.sh.filter(s => !s.ok).map(s => s.id));
    out.arena = live.length + ' cover pieces, longest aisle lane ' + longest;

    // ---------------- lockdown ----------------
    G.start(HP.missions.gala); S = loud.state; L = G.levels[0];
    const hale = G.gala.who.hale, corvin = G.gala.who.corvin, man = G.gala.who.man;
    place(18, 17);                                   // standing in the west arch when it goes
    check(L.los(c(29, 28).x, c(29, 28).y, c(29, 33).x, c(29, 33).y), 'Main doors should be open before the alarm');
    G.raiseAlarm(); check(G.alarm.on, 'The alarm did not start');
    tick(1);
    check(S.locked && S.evac && S.sh.every(s => s.state === 'drop'), 'Lockdown did not start the shutters');
    check(L.walkable(29, 30), 'Shutter was solid before it finished coming down');
    const tiles = S.sh.flatMap(s => s.tiles);
    tick(.7); check(!L.walkable(29, 30) || !L.walkable(30, 30) || G.enemies.some(e => !e.dead && dist(e.x, e.y, c(29.5, 30).x, c(29.5, 30).y) < 2 * T) || G.civs.some(v => dist(v.x, v.y, c(29.5, 30).x, c(29.5, 30).y) < 2 * T), 'Main door shutter is not down 1.7s after the alarm with the doorway empty');
    tick(6, () => !tiles.every(([x, y]) => (x === 18 && y === 17) || !L.walkable(x, y)));   // guards and guests running through an opening hold it a few seconds too
    for (const [x, y] of tiles) { if (x === 18 && y === 17) continue; check(!L.walkable(x, y) && L.blocksSight(x, y, false) && L.blocksShot(x, y), 'Shutter at ' + x + ',' + y + ' is not solid steel'); }
    check(L.walkable(18, 17), 'A shutter closed on the tile the player is standing in');
    check(!L.los(c(29, 28).x, c(29, 28).y, c(29, 33).x, c(29, 33).y), 'Sight passes through the main door shutter');
    const round = L.path(c(30, 28).x, c(30, 28).y, c(30, 33).x, c(30, 33).y, null);
    check(round?.length, 'The hall is sealed: no way round the main door shutter');
    let len = 0, px = c(30, 28).x, py = c(30, 28).y; for (const q of round) { len += dist(px, py, q.x, q.y); px = q.x; py = q.y; check(!tiles.some(([x, y]) => fl(q.x / T) === x && fl(q.y / T) === y), 'A path walks through a shutter'); }
    check(len > 10 * T, 'Path from hall to entrance did not detour round the shutter');
    place(12, 20); tick(7, () => L.walkable(18, 17));       // it waits for anyone else in the opening too, guests for five seconds at most
    check(!L.walkable(18, 17), 'The held shutter never closed once the player stepped clear');
    const after = loud.check();
    check(after.minExits === 2 && after.stuck === 0, 'With shutters down ' + after.stuck + ' standable tiles cannot reach two exits');
    check(HP.gala.EXITS.length === 2 && HP.gala.EXITS.every(x => /service gate|north alley/.test(x.n)), 'Exits did not shrink to the service gate and the north alley');
    check(HP.ui.feed.some(f => /two exits left: the service gate or the north alley/.test(f.s)), 'No feed line names the two exits');
    for (const x of HP.gala.EXITS) check(L.path(c(30, 22).x, c(30, 22).y, x.x, x.y, null)?.length, 'Auction floor cannot reach ' + x.n);
    out.shutters = tiles.length + ' tiles, ' + after.tiles + ' standable tiles all reach 2 exits';

    // ---------------- Corvin's escort, the response team ----------------
    check(S.esc.corvin.length === 2 && S.esc.corvin.includes(man), 'Corvin does not have two bodyguards');
    check(S.esc.hale.length === 2, 'Hale was not given two escorts');
    const startD = dist(corvin.x, corvin.y, S.evacPt.x, S.evacPt.y); let gap = 0, t0 = G.time, arrive = null, teamSeen = null, haleAt = null, early = 0;
    tick(70, () => {
      if (!S.arrived && corvin.level === 0) for (const e of S.esc.corvin) if (!e.dead && e.level === 0) gap = Math.max(gap, dist(e.x, e.y, corvin.x, corvin.y));
      if (S.arrived && arrive == null) arrive = G.time - t0;
      if (S.haleIn && haleAt == null) haleAt = G.time - t0;
      if (G.alarm.t < 11.5) early += G.enemies.filter(e => e.reinforce).length;
      if (S.teamAt != null && teamSeen == null) teamSeen = S.team.map(e => ({ type: e.type, x: e.x, y: e.y, level: e.level }));
      return !(S.arrived && S.haleIn && S.teamAt != null && G.time - t0 > 20);
    });
    check(arrive != null, 'Corvin never reached the evacuation point');
    check(dist(corvin.x, corvin.y, S.evacPt.x, S.evacPt.y) < 60 && !corvin.dead, 'Corvin is not at the evacuation point');
    check(gap < 5 * T, 'A bodyguard fell ' + (gap / T).toFixed(1) + ' tiles behind Corvin');
    const pace = startD / (arrive + 2);
    check(pace < 195, 'Corvin outruns the player: he cannot be caught');
    check(S.esc.corvin.every(e => !e.dead && dist(e.x, e.y, corvin.x, corvin.y) < 6 * T), 'Bodyguards did not hold with Corvin at the dock');
    check(early === 0, 'Reinforcements arrived before the twelve second mark');
    check(S.teamAt >= 12 && S.teamAt < 13.6, 'Response team arrived at ' + S.teamAt);
    check(teamSeen.length === 4 && teamSeen.map(e => e.type).sort().join() === 'officer,rifle,rifle,shield', 'Response team is ' + teamSeen.map(e => e.type));
    const steps = c(30, 40), pl = G.player;
    for (const e of teamSeen) { check(e.level === 0 && dist(e.x, e.y, steps.x, steps.y) < 9 * T, 'Response team did not arrive by the front steps'); check(dist(e.x, e.y, pl.x, pl.y) >= 12 * T && !L.los(pl.x, pl.y, e.x, e.y), 'Response team spawned near or in sight of the player'); }
    check(G.enemies.filter(e => e.reinforce).length === 4 && !S.wave2, 'Unexpected extra reinforcements');
    out.loud = 'Corvin ' + (startD / T).toFixed(0) + ' tiles in ' + arrive.toFixed(1) + 's, team at ' + S.teamAt.toFixed(1) + 's';

    // ---------------- Hale in the safe corner ----------------
    check(haleAt != null && !hale.dead, 'Hale never reached the security office corner');
    tick(12);
    const V = S.vault, room = new Set(V.room.map(t => t[0] + ',' + t[1]));
    check(dist(hale.x, hale.y, V.spot.x, V.spot.y) < 30, 'Hale left his corner: ' + (hale.x / T).toFixed(1) + ',' + (hale.y / T).toFixed(1));
    check(S.esc.hale.every(e => !e.dead && room.has(fl(e.x / T) + ',' + fl(e.y / T))), 'Hale\'s escorts are not in the room with him');
    const keep = []; for (const [, d] of L.doors) { keep.push([d, d.open]); d.open = 1; }       // every door standing open: he must still be out of sight
    let seen = 0, corridor = 0;
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { if (!L.walkable(tx, ty) || room.has(tx + ',' + ty) || V.doors.some(d => fl(d.x / T) === tx && fl(d.y / T) === ty)) continue;   // a man in the door frame is in the room
      for (const [ox, oy] of [[.5, .5], [.15, .15], [.85, .15], [.15, .85], [.85, .85]]) { if (ty === 11 || ty === 12) corridor++; if (L.los((tx + ox) * T, (ty + oy) * T, hale.x, hale.y)) { seen++; if (ty === 11 || ty === 12) throw Error('Hale is visible from the corridor at ' + tx + ',' + ty); } } }
    for (const [d, o] of keep) d.open = o;
    check(seen === 0, 'Hale is visible from ' + seen + ' points outside the security office');
    const od = V.doors[0], door = L.doors.get(fl(od.y / T) * L.w + fl(od.x / T));
    if (!G.enemies.some(e => !e.dead && e.level === 0 && dist(e.x, e.y, od.x, od.y) < T * 1.3)) check(door.open < .6, 'The security office door is standing open with nobody at it');
    check(S.esc.hale.every(e => dist(e.x, e.y, od.x, od.y) > T * 1.3), 'An escort is holding the office door open');
    out.hale = 'corner ' + V.spot.tx + ',' + V.spot.ty + ' unseen from ' + corridor + ' corridor points';

    // ---------------- second wave, the shutters lifting ----------------
    S.fightT = 59; tick(.5); check(!S.wave2, 'Second wave came without a fight');
    S.fightT = 60.5; tick(.2); check(S.wave2 && S.wave2Men.length >= 1, 'Second wave did not come after a minute of fighting');
    for (const e of S.wave2Men) check(dist(e.x, e.y, pl.x, pl.y) >= 12 * T, 'Second wave spawned on the player');
    G.alarm.on = false; tick(1.6);
    for (const [x, y] of tiles) check(L.walkable(x, y) && !L.blocksSight(x, y, false), 'Shutter at ' + x + ',' + y + ' did not lift when the alarm stood down');
    check(L.los(c(29, 28).x, c(29, 28).y, c(29, 33).x, c(29, 33).y) && HP.gala.EXITS.length === 2, 'Hall did not reopen, or the exits came back');

    // ---------------- both names dead: the cordon ----------------
    corvin.kill({ ang: 0 }); hale.kill({ ang: 0 }); tick(.3);
    check(G.obj.corvin.done && G.obj.hale.done, 'Kills did not complete the objectives');
    check(S.cordon && HP.gala.EXITS.length === 1 && /service gate/.test(HP.gala.EXITS[0].n), 'Cordon did not leave the service gate as the only exit');
    check(G.dir.timer && Math.abs(G.dir.timer.t - (loud.CORDON - .3)) < 1 && /CORDON/.test(G.dir.timer.text), 'No visible cordon countdown');
    check(G.objective().id === 'exfil' && /service gate/.test(G.objective().text), 'Exit objective does not name the service gate');
    const cd0 = S.cd; tick(2); check(Math.abs(cd0 - S.cd - 2) < .1 && !G.done, 'Countdown is not running in real seconds');
    S.cd = .05; tick(.2);
    check(G.done && G.result === false, 'Running out the cordon clock did not void the contract');

    // ---------------- a hand-cut panel lifts them; a man in a doorway is lit; the next run starts clean ----------------
    G.start(HP.missions.gala); S = loud.state; L = G.levels[0];
    check(HP.gala.EXITS.length === 3 && HP.gala.SCHED.corvin.safe.room === 'the security office', 'A new run kept the last run\'s lockdown');
    place(12, 20); G.raiseAlarm(); tick(2.2);
    check(S.down && !L.walkable(29, 30), 'Second run: shutters did not come down');
    G.cutPanel(G.panels[0], G.player); tick(.2);
    check(!G.alarm.on, 'Cutting an intact panel did not silence the siren');
    check(tiles.every(([x, y]) => L.walkable(x, y)), 'Cutting a panel by hand did not lift the shutters');
    const e = G.enemies.find(q => !q.dead && q.level === 0 && q.type === 'guard' && !q.glEscort && !q.galaT);
    e.setState('search'); e.dest = { x: e.x, y: e.y }; e.x = c(20, 31).x; e.y = c(20, 31).y; G.updateSecurity(dt); e.x = c(20, 29).x; e.y = c(20, 29).y; G.updateSecurity(dt);
    check(e.glSil > 0 && e.shownA === 1, 'A man coming through the flank door was not silhouetted');
    const hp = e.hp; let crit = null; e.hit({ dmg: 1, team: 0, a: 0, w: HP.WEAPONS.pistol, owner: G.player, get crit() { return crit; }, set crit(v) { crit = v; } }, e.x, e.y);
    check(crit === true && e.hp < hp, 'A round into a silhouette was not a clean hit');
    HP.profile.mission = 'gala'; HP.snapshot(); HP.go('checkpoint');
    check(loud.state && loud.state.locked && HP.gala.EXITS.length === 2, 'Checkpoint lost the lockdown');
    G.start(HP.missions.grid); check(!loud.state, 'Loud state leaked into another contract'); tick(.2);
    return out;
  });
  console.log('Gala loud route passed:', JSON.stringify(result));
};
