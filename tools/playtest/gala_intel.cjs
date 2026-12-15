// Provenance intel: target routines are learned by watching or by intel, the forecast matches the routine that actually runs,
// each of the three facts is earned once through play, and the porter's code opens the coded staff door.
module.exports = async function galaIntel(page) {
  const fs = require('node:fs'), path = require('node:path');
  const out = process.env.HP_GALA_SHOTS;
  if (out) fs.mkdirSync(out, { recursive: true });
  // Replay the same museum shift while comparing forecasts against a simulated clock.
  const result = await page.evaluate(() => {
    const random = Math.random;
    let seed = 0x47414c41;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    try { return runShift(); } finally { Math.random = random; }
    function runShift() {
    const G = HP.game, T = HP.T, I = HP.input, A = HP.gala, dist = HP.dist;
    const check = (ok, why) => { if (!ok) throw Error(why); };
    check(A && A.learn && A.facts && A.schedule, 'HP.gala intel hooks are missing');
    const table = JSON.stringify(Object.values(A.intel.PLAN).map(q => q.stops.map(s => [s.n, s.level, s.x, s.y, s.dwell])));
    G.start(HP.missions.tower);
    check(!G.galaIntel && A.schedule('corvin') === null && !A.door.locked, 'Intel is active outside the museum');
    G.start(HP.missions.gala);
    const S = G.gala, p = G.player, L0 = G.levels[0], cv = S.who.corvin, hl = S.who.hale, PLAN = A.intel.PLAN;
    const log = [], feed = rx => log.filter(q => rx.test(q)).length;   // the on-screen feed only keeps five lines
    let seenFeeds = { learned: 0, intel: 0 };
    const addFeed = HP.ui.addFeed; HP.ui.addFeed = (s, col) => { log.push(s); if (/^ROUTINE LEARNED/.test(s)) seenFeeds.learned++; if (/^INTEL  /.test(s)) seenFeeds.intel++; addFeed(s, col); };
    check(JSON.stringify(Object.values(PLAN).map(q => q.stops.map(s => [s.n, s.level, s.x, s.y, s.dwell]))) === table, 'Built-in route table drifted from the mission schedule');
    check(PLAN.corvin.stops[0] === cv.gs.stop && PLAN.hale.stops[0] === hl.gs.stop && cv.gs.i === 0 && cv.gs.phase === 'dwell' && !cv.gs.spooked, 'Reading the schedule disturbed it');
    check(!A.learned.corvin && !A.learned.hale, 'Routine known before it was learned');
    for (const k of ['corvin', 'hale']) check(A.schedule(k).text === 'WATCH HIM TO LEARN HIS ROUTINE' && A.schedule(k).eta === null, k + ' forecast shown before it was learned');
    // the coded door: shut to the player, open to staff, and nothing depends on it
    const door = L0.doors.get(A.door.ty * L0.w + A.door.tx), dx = (A.door.tx + .5) * T, dy = (A.door.ty + .5) * T;
    check(A.door.locked && door && !L0.walkable(A.door.tx, A.door.ty, p) && L0.walkable(A.door.tx, A.door.ty), 'Coded door is not locked for the player only');
    check(L0.path(37.5 * T, 11.5 * T, 38.5 * T, 6.5 * T) && L0.path(p.x, p.y, 44.5 * T, 6.5 * T), 'A room behind the coded door has no other way in');
    // A quiet building: only the cast and the two posts being overheard are driven, as in the auction fixture, and nothing electronic is watching.
    let clash = 0, driven = Object.values(S.who).filter(Boolean);
    G.cams.length = 0; if (G.drones) G.drones.length = 0;
    S.gos = S.gos.filter(q => !/Every round/.test(q.q.feed));                 // the mission's own overheard line about the round is driven on its own below
    const tick = (n, each) => { for (let i = 0; i < n; i++) { const dt = 1 / 30; G.time += dt; p.update(dt, dt); for (const e of driven) if (!e.dead) e.update(dt); G.updateDoors(dt); G.updateAlarm(dt); G.updateTactics(dt); G.updateSecurity(dt); G.noises.length = 0;
      let a = 0; for (const e of G.enemies) { if (e.dead) continue; if (e.state === 'combat' || e.state === 'alarmrun') a = 3; else if (e.state === 'search') a = Math.max(a, 2); else if (e.state === 'suspicious' || e.state === 'investigate' || e.state === 'challenge') a = Math.max(a, 1); } G.alert = a;
      if (!hl.dead && hl.gs.stop.n === 'floor' && hl.gs.phase === 'dwell' && hl.gs.t > 2.5 && cv.gs.stop.n === 'podium') clash++;
      if (each && each() === true) return true; } return false; };
    const put = (x, y, level) => { p.level = level || 0; p.x = x; p.y = y; p.vx = p.vy = 0; };
    const act = () => { I.pressed.action = true; tick(1); delete I.pressed.action; };
    // a spot with a clear look at him from outside his arc, as far back as the room allows
    const vantage = e => { const L = G.levels[e.level]; let best = null; for (let ty = 1; ty < L.h - 1; ty++) for (let tx = 1; tx < L.w - 1; tx++) { const x = (tx + .5) * T, y = (ty + .5) * T, d = dist(x, y, e.x, e.y); if (d < 150 || d > 430 || !L.walkable(tx, ty) || L.P(tx, ty).door || !L.los(x, y, e.x, e.y)) continue; if (Math.abs(HP.angDiff(e.ang, Math.atan2(y - e.y, x - e.x))) < 2.2) continue; if (G.enemies.some(g => g !== e && !g.dead && g.level === e.level && dist(g.x, g.y, x, y) < 260 && L.los(g.x, g.y, x, y))) continue; if (!best || d > best.d) best = { x, y, d }; } return best; };

    // ---- two guards talking ----
    const pairUp = () => G.enemies.find(e => !e.dead && !e.galaT && e.state === 'idle' && e.gh && e.gh.kind === 'chat' && e.gh.lead && e.gh.partner && e.gh.partner.gh && e.gh.partner.gh.partner === e && !e.gh.partner.galaT && e.gh.partner.state === 'idle' && dist(e.x, e.y, e.gh.partner.x, e.gh.partner.y) < 260);
    tick(400, () => !!pairUp()); const lead = pairUp();
    check(lead, 'No talking guards on the map: ' + G.enemies.filter(e => !e.galaT && e.weapon).map(e => e.state + ':' + (e.gh && e.gh.kind) + '@' + e.level + ':' + Math.round(e.x / T) + ',' + Math.round(e.y / T)).join(' ')); driven.push(lead, lead.gh.partner);
    {
      // Stand behind cover, or blend in on the legal public floor. The two
      // speakers can watch the listener just like any other guard.
      const L = G.levels[lead.level], partner = lead.gh.partner;
      const guards = G.enemies.filter(e => !e.dead && e.level === lead.level);
      let spot = null, best = Infinity;
      for (let ty = 1; ty < L.h - 1; ty++) for (let tx = 1; tx < L.w - 1; tx++) {
        if (!L.walkable(tx, ty, p) || L.P(tx, ty).door) continue;
        const x = (tx + .5) * T, y = (ty + .5) * T;
        const hearing = Math.min(dist(x, y, lead.x, lead.y), dist(x, y, partner.x, partner.y));
        if (hearing >= 224 || hearing < 48) continue;
        const guest = lead.level === 0 && HP.missions.gala.guest.zones.some(([x0, y0, x1, y1]) =>
          tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1);
        const visible = guards.some(g => dist(g.x, g.y, x, y) < 500 && L.los(g.x, g.y, x, y));
        if (visible && !guest) continue;
        const score = (visible ? 500 : 0) + Math.abs(hearing - 150);
        if (score < best) { best = score; spot = { x, y }; }
      }
      check(spot, 'No concealed listening position beside ' + lead.name + ' and ' + partner.name);
      put(spot.x, spot.y, lead.level);
    }
    check(G.alert === 0 && !A.facts.relief.got && lead.state === 'idle', 'Overheard from across the building'); tick(60); check(!A.facts.relief.got, 'Overheard in two seconds'); const h0 = S.t - 2;
    check(tick(600, () => A.facts.relief.got), 'Nothing overheard (alert ' + G.alert + ' ' + [lead, lead.gh.partner].map(e => e.name + ':' + e.state + ':' + e.sus.toFixed(2) + ':' + (e.gh && e.gh.kind) + ':' + e.level + ':' + Math.round(dist(e.x, e.y, p.x, p.y))).join(' ') + ' hear ' + G.galaIntel.hearT.toFixed(1) + ')');
    check(S.t - h0 > 3.5 && S.t - h0 < 6 && seenFeeds.intel === 1 && G.alert === 0, 'Overhearing took ' + (S.t - h0).toFixed(1) + 's');
    const ci = A.checkIn(); check(ci != null && ci >= 0 && ci < 400, 'No check-in forecast');
    tick(200); check(seenFeeds.intel === 1 && A.grant('relief') === false, 'The overheard fact was granted twice');


    // ---- watching: one appointment is a start, the next one in a row is the routine ----
    put(30 * T, 22.5 * T);
    tick(90);
    check(G.alert === 0 && feed(/^CORVIN  at ROSTRUM/) === 1 && !A.learned.corvin, 'First sighting did not register, or learned the routine too early (alert ' + G.alert + ', feeds ' + feed(/^CORVIN  at ROSTRUM/) + ', ' + cv.gs.phase + ' ' + cv.state + ' ' + cv.gs.stop.n + ' p ' + [p.level, (p.x / T).toFixed(1), (p.y / T).toFixed(1), p.dead] + ' cv ' + [cv.level, (cv.x / T).toFixed(1), (cv.y / T).toFixed(1)] + ' los ' + L0.los(p.x, p.y, cv.x, cv.y) + ' tr ' + JSON.stringify(G.galaIntel.tr.corvin) + ' learned ' + A.learned.corvin + ')');
    tick(60); check(feed(/^CORVIN  at ROSTRUM/) === 1 && !A.learned.corvin, 'The same appointment counted twice');
    put(42.5 * T, 40.5 * T);                                                   // out of sight for the rest of the lot
    check(tick(3000, () => cv.gs.stop.n !== 'podium'), 'Corvin never left the rostrum');
    // out of sight for the workshop: the chain breaks, and the office after it starts a new one
    check(tick(3000, () => cv.gs.phase === 'dwell' && cv.gs.stop.n === 'workshop'), 'Corvin never reached restoration');
    check(tick(4000, () => cv.gs.phase === 'dwell' && cv.gs.stop.n === 'office'), 'Corvin never reached his office');
    const watch = (e, room) => { let v = vantage(e); for (let n = 0; !v && n < 30; n++) { tick(15); v = vantage(e); } check(v && e.gs.phase === 'dwell', 'No place to watch ' + room + ' from'); put(v.x, v.y, e.level); tick(70); };
    watch(cv, 'the office');
    check(!A.learned.corvin && feed(/^CORVIN  at OFFICE/) === 1, 'A missed appointment still counted as consecutive (alert ' + G.alert + ')');
    put(42.5 * T, 40.5 * T, 0);
    check(tick(4000, () => cv.gs.phase === 'dwell' && cv.gs.stop.n === 'terrace'), 'Corvin never reached the terrace');
    watch(cv, 'the terrace');
    check(A.learned.corvin && G.galaIntel.how.corvin === 'watched' && seenFeeds.learned === 1 && G.alert === 0, 'Two appointments in a row did not teach the routine (alert ' + G.alert + ')');
    check(!A.learned.hale, 'Watching Corvin taught Hale');
    check(A.learn('corvin') === false && seenFeeds.learned === 1, 'A routine was learned twice');
    put(42.5 * T, 40.5 * T, 0);

    // ---- the forecast against the routine that actually runs ----
    const laps = [];
    const follow = (k, e, legs) => { for (let n = 0; n < legs; n++) {
      check(tick(6000, () => e.gs.phase === 'dwell' && !e.gs.lure && e.gs.t > .5 && e.gs.t < 1), k + ' never settled');
      const sc = A.schedule(k), t0 = S.t, from = e.gs.stop;
      check(sc.learned && sc.at === A.schedule(k).stops.find(q => q.n === from.n).name && /^AT .+ · NEXT: .+ in \d+:\d\d$/.test(sc.text), k + ' forecast line is malformed: ' + sc.text);
      check(Math.abs(sc.leaveIn - (from.dwell - e.gs.t)) < .05, k + ' dwell time is not the routine\'s');
      let upset = false; const steady = () => { if (e.state !== 'idle' && e.state !== 'patrol') upset = true; };
      check(tick(6000, () => { steady(); return e.gs.phase === 'go'; }), k + ' never left ' + from.n); const left = S.t - t0;
      tick(1); if (upset) { tick(6000, () => e.gs.phase === 'dwell' && (e.state === 'idle' || e.state === 'patrol')); continue; }   // called away mid-appointment: the clock stops while he is gone
      if (e.gs.stop === from) continue;                                       // jostled off his mark by the crowd: he walks back and starts the appointment again
      check(Math.abs(left - sc.leaveIn) < .6, k + ' left ' + from.n + ' after ' + left.toFixed(1) + 's, forecast ' + sc.leaveIn.toFixed(1));
      const mid = A.schedule(k); check(/^NEXT: .+ in \d+:\d\d$/.test(mid.text), k + ' walking line is malformed: ' + mid.text);
      check(tick(6000, () => { steady(); return e.gs.phase === 'dwell'; }), k + ' never arrived'); const took = S.t - t0; if (upset) continue;
      check(e.gs.stop.n === sc.nextN, k + ' went to ' + e.gs.stop.n + ', forecast ' + sc.nextN);
      const slack = Math.max(6, (took - left) * .35);
      check(Math.abs(took - sc.eta) < slack, k + ' reached ' + e.gs.stop.n + ' in ' + took.toFixed(1) + 's, forecast ' + sc.eta.toFixed(1));
      laps.push(k + ' ' + from.n + '>' + e.gs.stop.n + ' ' + took.toFixed(0) + '/' + sc.eta.toFixed(0)); } };
    follow('corvin', cv, 5); check(laps.length >= 3, 'Corvin kept being pushed off his marks');
    check(Object.keys(A.intel.LEG).filter(q => q.startsWith('corvin:')).length >= 4, 'Walk times were not measured');
    { // a measured leg is forecast closely
      check(tick(6000, () => cv.gs.phase === 'dwell' && cv.gs.t > .5 && cv.gs.t < 1), 'Corvin never settled'); const sc = A.schedule('corvin'), t0 = S.t;
      check(tick(6000, () => cv.gs.phase === 'go') && tick(6000, () => cv.gs.phase === 'dwell'), 'Corvin stopped his round');
      check(Math.abs(S.t - t0 - sc.eta) < 3, 'Measured leg forecast is off by ' + (S.t - t0 - sc.eta).toFixed(1) + 's'); }

    // ---- shift board: Hale's lockdown room and his round ----
    const B = A.intel.PROPS.shift, C = A.intel.PROPS.code;
    check(L0.walkable(Math.floor(B.x / T - .6), Math.floor(B.y / T)), 'Shift board cannot be reached');
    put(B.x - 30, B.y + 6); tick(1);
    check(p.ctx && p.ctx.label === 'READ SHIFT BOARD', 'Shift board offers no ACT (' + (p.ctx && p.ctx.label) + ')');
    act();
    check(A.facts.shift.got && /security office/.test(A.facts.shift.text) && A.learned.hale && G.galaIntel.how.hale === 'shift board' && seenFeeds.intel === 2 && seenFeeds.learned === 2, 'Shift board did not give Hale away');
    tick(2); check(!p.ctx || p.ctx.label !== 'READ SHIFT BOARD', 'Shift board can be read twice');
    check(A.grant('shift') === false && seenFeeds.intel === 2, 'A fact was granted twice');
    put(42.5 * T, 40.5 * T);
    follow('hale', hl, 5); check(laps.length >= 6, 'Hale kept being pushed off his marks');
    check(clash === 0, 'Hale stood in the hall while Corvin was at the rostrum');

    // ---- porter's clipboard and the coded door ----
    put(dx + 40, dy); tick(8);
    check(p.ctx && p.ctx.label === 'TRY DOOR' && door.open <= .6, 'Locked door opened or offers no ACT');
    act(); check(A.door.locked && feed(/^LOCKED  /) === 1, 'Door opened without the code');
    p.vx = -300; tick(12); check(p.x > dx + 10 && door.open <= .6, 'Walked through the locked door');
    put(C.x + 20, C.y - 40); tick(1);
    check(p.ctx && p.ctx.label === 'READ CLIPBOARD', 'Clipboard offers no ACT (' + (p.ctx && p.ctx.label) + ')');
    act(); check(A.facts.code.got && /^\d{4}$/.test(A.door.code) && A.facts.code.text.includes(A.door.code) && seenFeeds.intel === 3, 'Clipboard did not give the code');
    put(dx + 40, dy); tick(2); check(p.ctx && p.ctx.label === 'ENTER CODE', 'Door does not take the code (' + (p.ctx && p.ctx.label) + ', locked ' + A.door.locked + ', alert ' + G.alert + ')');
    act(); tick(30);
    check(!A.door.locked && door.open > .6 && L0.walkable(A.door.tx, A.door.ty, p), 'The code did not open the door');
    check(seenFeeds.intel === 3 && Object.values(A.facts).every(f => f.got && f.at != null), 'Facts are not each granted once');

    // ---- checkpoint keeps it; a new visit keeps the routines but not the facts ----
    HP.profile.mission = 'gala'; HP.snapshot(); const code = A.door.code; HP.go('checkpoint');
    check(G.galaIntel && A.learned.corvin && A.learned.hale && A.facts.code.got && A.facts.relief.got && !A.door.locked && A.door.code === code, 'Checkpoint lost the intel');
    HP.ui.addFeed = addFeed;
    return { laps, code };
    }
  });
  // pause screen and pause map, with the play screen behind them
  await page.evaluate(() => { const G = HP.game, p = G.player; p.level = 0; p.x = 30 * HP.T; p.y = 26.5 * HP.T; G.levels.forEach(L => L.seen.fill(1)); HP.ui.show('play'); });
  await new Promise(r => setTimeout(r, 700));
  if (out) await page.screenshot({ path: path.join(out, 'gala-hud.png') });
  await page.evaluate(() => {
    HP.pause(); const q = sel => document.querySelector(sel);
    if (HP.ui.screen !== 'pause' || !q('#pz-gi')) throw Error('Pause screen has no intel list');
    for (const id of ['relief', 'shift', 'code']) if (!q('#pz-gi [data-gi="' + id + '"]').textContent.startsWith('✓')) throw Error('Pause list is missing the tick for ' + id);
    if (!/NEXT: .+ in \d+:\d\d|ROUTINE BROKEN/.test(q('#pz-gi [data-gi="corvin"]').textContent)) throw Error('Pause list has no forecast');
  });
  if (out) await page.screenshot({ path: path.join(out, 'gala-pause.png') });
  await page.evaluate(() => { HP.gala.mapDrawn = null; HP.go('map'); if (!HP.gala.mapDrawn || HP.gala.mapDrawn.lv !== 0) throw Error('Pause map has no route overlay'); const key = document.querySelector('#gi-key').textContent; if (!/CORVIN · .*NEXT: .+ in \d+:\d\d/.test(key) || !/HALE · /.test(key)) throw Error('Pause map key has no forecast: ' + key); });
  if (out) await page.screenshot({ path: path.join(out, 'gala-map-0.png') });
  await page.click('#map-lv button:nth-child(2)');
  await page.evaluate(() => { if (HP.gala.mapDrawn.lv !== 1) throw Error('Route overlay did not follow the floor change'); });
  if (out) await page.screenshot({ path: path.join(out, 'gala-map-1.png') });
  // the briefing map shows what an earlier visit taught; a clean profile shows nothing
  await page.evaluate(() => { HP.go('back'); HP.go('title'); HP.profile.mission = 'gala'; HP.gala.briefDrawn = null; HP.go('brief'); });
  await page.click('#mission-info [data-info=map]');
  await page.waitForSelector('#rt-map',{visible:true});
  await page.waitForFunction(()=>HP.gala.briefDrawn!=null,{timeout:4500});
  await page.evaluate(() => { if (HP.gala.briefDrawn == null) throw Error('Briefing map has no learned route'); });
  if (out) { const el = await page.$('#rt-map'); await el.scrollIntoView(); await page.screenshot({ path: path.join(out, 'gala-brief.png') }); }
  await page.evaluate(() => {
    const G = HP.game, A = HP.gala, check = (ok, why) => { if (!ok) throw Error(why); };
    G.start(HP.missions.gala);
    check(A.learned.corvin && A.learned.hale && !A.facts.code.got && !A.facts.shift.got && !A.facts.relief.got && A.door.locked, 'A new visit did not keep the routines and reset the facts');
    A.forget(); G.start(HP.missions.gala);
    check(!A.learned.corvin && !A.learned.hale && A.schedule('hale').text === 'WATCH HIM TO LEARN HIS ROUTINE', 'Forgetting did not reset the routines');
    // the mission's overheard line about the director's round teaches it
    const round = G.gala.gos.find(q => /Every round/.test(q.q.feed)); check(round && round.s < 3, 'The overheard round line is gone'); round.s = 3; G.updateSecurity(1 / 30);
    check(A.learned.corvin && G.galaIntel.how.corvin === 'overheard' && !A.learned.hale, 'The overheard round did not teach the director routine');
    A.forget(); G.start(HP.missions.gala);
    // intel from another system teaches it at once
    check(A.learn('hale', 'test') && A.learned.hale && /NEXT: /.test(A.schedule('hale').text) && !A.learned.corvin, 'learn() hook failed');
    HP.ui.show('play'); HP.go('map'); const key = document.querySelector('#gi-key').textContent;
    check(/HALE · .*NEXT: /.test(key) && key.includes('CORVIN · WATCH HIM TO LEARN HIS ROUTINE'), 'Pause map key is wrong before a routine is learned: ' + key);
    HP.go('back'); G.start(HP.missions.tower); HP.ui.show('play'); HP.go('map'); check(!document.querySelector('#gi-key'), 'Museum key leaked onto another map'); HP.go('back');
    HP.gala.briefDrawn = null; A.forget(); HP.go('title'); HP.profile.mission = 'gala'; HP.go('brief');
    check(HP.gala.briefDrawn == null, 'Briefing map shows a route nobody learned');
    HP.go('title');
  });
  console.log('Gala intel passed: watched and told routines, forecast vs routine (' + result.laps.join(', ') + '), three facts once each, door code ' + result.code + '.');
};
