// "Provenance" story layer: the three signature accidents (clue, two-step setup, accident, no alert) on the real routines,
// the truss over the hall end to end (climb, cross, ladder down, rope down, rope up, drop on the bodyguard),
// and a debrief timeline that matches what happened in two different runs, with a checkpoint retry in the first.
const path = require('node:path');
const fs = require('node:fs');
const out = process.env.HP_TEST_OUTPUT;

// helpers that live in the page for the whole fixture
const install = () => {
  const G = HP.game, I = HP.input, T = HP.T, EP = HP.Enemy.prototype;
  const K = window.GS = { feed: [], realSee: EP.canSee, maxAlert: 0 };
  const add0 = HP.ui.addFeed; HP.ui.addFeed = (s, col) => { K.feed.push({ t: G.time || 0, s: String(s) }); return add0(s, col); };
  K.check = (ok, why) => { if (!ok) throw Error(why); };
  K.unseen = on => { EP.canSee = on ? function () { return 0; } : K.realSee; };
  K.begin = () => { G.start(HP.missions.gala); K.feed.length = 0; K.maxAlert = 0; for (const cm of G.cams) { cm.dead = true; cm.live = false; } Object.assign(I.move, { x: 0, y: 0, mag: 0 }); };
  K.step = (seconds, until) => {
    const dt = 1 / 30;
    for (let n = Math.ceil(seconds * 30); n > 0; n--) {
      const p = G.player; G.time += dt; p.update(dt, dt); for (const e of G.enemies) e.update(dt);
      G.updateBullets(dt); G.updateDoors(dt); G.updateAlarm(dt); G.updateTactics(dt); G.updateSecurity(dt);
      let a = 0; for (const e of G.enemies) { if (e.dead) continue; if (e.state === 'combat' || e.state === 'alarmrun') a = 3; else if (e.state === 'search') a = Math.max(a, 2); else if (e.state === 'suspicious' || e.state === 'investigate' || e.state === 'challenge') a = Math.max(a, 1); }
      G.alert = a; K.maxAlert = Math.max(K.maxAlert, a);
      if (until && until()) return true;
    }
    return !until;
  };
  K.warp = (x, y, level, stance) => { const p = G.player; Object.assign(p, { x: x * T, y: y * T, level: level || 0, vx: 0, vy: 0, state: 'normal', stance: stance || 'stand', ctx: null, mvm: null, mvH: 0, z: 0, vaulting: false }); Object.assign(I.move, { x: 0, y: 0, mag: 0 }); };
  K.stick = (x, y) => Object.assign(I.move, { x, y, mag: Math.hypot(x, y) });
  // wait for the ACT (or MELEE) prompt to read `label`, then press it
  K.act = (label, slot) => {
    const p = G.player, read = () => (slot === 'melee' ? p.meleeCtx : p.ctx)?.label;
    K.check(K.step(2, () => read() === label), 'No ' + label + ' prompt, saw ' + read() + ' at ' + (p.x / T).toFixed(1) + ',' + (p.y / T).toFixed(1));
    I.pressed[slot || 'action'] = true; K.step(1 / 30); delete I.pressed[slot || 'action'];
  };
  K.said = (re, since) => K.feed.some(q => q.t >= (since || 0) && re.test(q.s));
  K.quiet = why => { K.check(!G.stats.alarms, why + ': an alarm was raised'); K.check(!G.stats.spotted, why + ': Wraith was spotted'); K.check(K.maxAlert < 3 && !G.enemies.some(e => !e.dead && e.state === 'combat'), why + ': guards went hostile'); };
  K.pauseLines = () => Array.from(document.querySelectorAll('#gs-opps div')).map(d => d.textContent);
  K.fmt = t => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  K.storyLines = () => Array.from(document.querySelectorAll('#res-story span')).map(d => d.textContent);
  // the debrief is the truth: at most five lines, in the order they happened, every one of them in the run's own log at that time,
  // and the lines this run must have (in `want`, in order) are all there
  K.truth = (L, want, run) => {
    const log = HP.gala.story.log.map(q => K.fmt(q.t) + q.s), secs = L.map(s => { const m = /^(\d+):(\d\d)/.exec(s); return m[1] * 60 + +m[2]; });
    K.check(L.length >= want.length && L.length <= 5, run + ' debrief has ' + L.length + ' lines: ' + L.join(' · '));
    K.check(L.every(s => log.includes(s)), run + ' debrief says something the run did not: ' + L.join(' · ') + ' vs ' + log.join(' · '));
    K.check(secs.every((t, i) => !i || t >= secs[i - 1]), run + ' debrief is out of order: ' + L.join(' · '));
    let at = -1; for (const w of want) { const i = L.findIndex((s, j) => j > at && s.replace(/^\d+:\d\d/, '') === w); K.check(i > at, run + ' debrief is missing "' + w + '": ' + L.join(' · ')); at = i; }
  };
};

module.exports = async function galaStory(page) {
  await page.evaluate(install);
  await page.evaluate(() => {
    const G = HP.game;
    function cutAt(index) {
      GS.begin();
      const box = G.power.boxes[index], p = G.player, hale = G.gala.who.hale;
      Object.assign(p, { x: box.sx, y: box.sy, level: box.level });
      hale.level = box.level;
      hale.setState('idle');
      G.cutPower(p, box);
      GS.check(G.power.cutBox === box, 'Gala recorded wrong breaker');
      return { box, hale };
    }
    const booth = cutAt(1);
    G.power.wait = 0;
    G.updateTactics(.1);
    GS.check(G.power.fixer && G.power.fixer !== booth.hale && G.power.fixer.fixBox === booth.box,
      'The lighting booth needs a local guard, not the plant room accident');
    const plant = cutAt(0);
    GS.check(G.power.fixer === plant.hale && plant.hale.fixBox === plant.box,
      'Hale must still respond to the plant room breaker');
  });
  const shot = async name => { if (!out) return; fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, 'gala_story-' + name + '.png') }); };

  // ---------------------------------------------------------------- run one: the hoist and the extractor
  const one = await page.evaluate(() => {
    const G = HP.game, T = HP.T, K = GS, check = K.check, GA = HP.gala;
    K.begin(); K.unseen(true); HP.profile.mission = 'gala';
    const S = G.gala, cv = S.who.corvin, hl = S.who.hale, facts = {};
    check(GA.story && Array.isArray(GA.kills) && !GA.kills.length && !K.pauseLines().length, 'Story state did not start clean');
    // the cloakroom: the porter grumbles about the hoist, a note sits with the director's bottle
    K.warp(21.5, 34.5); K.step(1.2);
    check(K.said(/^PORTER .*hoist/) && K.said(/^NOTE .*decanter/), 'Cloakroom clues did not read');
    check(GA.story.opp.hoist.known && GA.story.opp.decanter.known && !GA.story.opp.extractor.known, 'Wrong opportunities known after the cloakroom');
    check(hl.gs.stop.n !== 'dock' && cv.gs.i === 0, 'A clue arrived after its man reached the stop');
    check(K.pauseLines().some(s => /RECEIVING BAY/.test(s) && /safety pin/.test(s)) && K.pauseLines().some(s => /DIRECTOR'S OFFICE/.test(s)), 'Pause screen is missing an opportunity: ' + K.pauseLines().join(' | '));
    K.warp(20.5, 34.5); K.act('TAKE PASS'); check(G.obj.porter.done, 'Porter pass not taken');
    // receiving: the brake is pinned until the pin is pulled
    K.warp(52.5, 17.3); K.act('CHECK BRAKE'); check(!S.armed.hoist && K.said(/safety pin holds the hoist/), 'Hoist was not gated on the pin');
    K.warp(51.5, 16.6); K.act('PULL SAFETY PIN'); check(GA.story.opp.hoist.s1, 'Pin not pulled');
    K.warp(52.5, 17.3); K.act('SLIP HOIST BRAKE'); check(S.armed.hoist, 'Brake not slipped');
    check(K.pauseLines().some(s => /RECEIVING BAY/.test(s) && /waits for Hale/.test(s)), 'Pause entry did not follow the setup');
    facts.hoistSet = G.time;
    // the service corridor: the tag on the workshop door, before Corvin has left the rostrum
    K.warp(25.5, 11.6); K.step(.8);
    check(K.said(/^TAG .*DO NOT SWITCH OFF WHILE ROOM OCCUPIED/) && GA.story.opp.extractor.known, 'Extractor tag did not read');
    check(cv.gs.i === 0, 'Extractor clue arrived after Corvin reached the workshop');
    K.warp(32.5, 8.4); K.act('CHECK EXTRACTOR'); check(!S.armed.extractor, 'Extractor was not gated on the key');
    K.warp(25.5, 9.5); K.act('TAKE LOCKOUT KEY');
    K.warp(32.5, 8.4); K.act('KILL EXTRACTOR'); check(S.armed.extractor, 'Extractor still running');
    facts.extSet = G.time;
    // wait in the west gallery, a guest among guests, and let the routines run
    K.warp(12.5, 24.5);
    check(K.step(150, () => hl.dead), 'Hale did not die under the hoist: stop ' + hl.gs.stop.n + ' ' + hl.gs.phase);
    facts.haleT = G.time; K.step(6); K.quiet('Hoist accident');
    check(S.acc.hale === 'crush' && GA.kills.length === 1 && GA.kills[0].who === 'hale' && GA.kills[0].how === 'hoist' && GA.kills[0].accident, 'Hoist kill not recorded: ' + JSON.stringify(GA.kills));
    check(G.stats.accidents === 1 && G.bodies.some(b => b.acc), 'Hoist death not counted as an accident');
    check(K.said(/^ACCIDENT .*hoist/), 'No accident line');
    // the checkpoint taken at Hale's death; whatever is logged after it must not survive a retry
    check(G.cp && G.cp.missionState && G.cp.missionState.gstory, 'No story state in the checkpoint');
    const kept = GA.story.log.length; GA.note('Scratch line that never happened', 10); check(GA.story.log.length === kept + 1, 'note() hook failed');
    HP.go('checkpoint'); HP.pause();
    check(GA.story.log.length === kept && !GA.story.log.some(q => /Scratch/.test(q.s)), 'Events after the checkpoint survived the retry');
    check(GA.kills === GA.story.kills && GA.kills.length === 1 && GA.kills[0].how === 'hoist' && GA.story.opp.extractor.s1 && G.gala.armed.extractor, 'Checkpoint lost the story so far');
    for (const cm of G.cams) { cm.dead = true; cm.live = false; }
    return facts;
  });
  await shot('pause-opportunities');
  const oneEnd = await page.evaluate((facts) => {
    const G = HP.game, K = GS, check = K.check, GA = HP.gala, S = G.gala, cv = S.who.corvin;
    K.maxAlert = 0; K.warp(12.5, 24.5);
    check(K.step(260, () => cv.dead), 'Corvin did not die at the bench: stop ' + cv.gs.stop.n + ' ' + cv.gs.phase + ' i' + cv.gs.i + ' st ' + cv.state + ' lv' + cv.level + ' at ' + (cv.x/48).toFixed(1) + ',' + (cv.y/48).toFixed(1) + ' lock ' + S.lock + ' sp ' + cv.gs.spooked + ' dead ' + cv.dead + ' in ' + G.enemies.includes(cv) + ' same ' + (G.gala === S) + ' al ' + G.stats.alarms + ' feed ' + K.feed.slice(-6).map(q => q.s).join(' // '));
    facts.corvinT = G.time; K.step(6); K.quiet('Extractor accident');
    check(S.acc.corvin === 'fumes' && GA.kills.length === 2 && GA.kills[1].who === 'corvin' && GA.kills[1].how === 'extractor' && GA.kills[1].accident && G.stats.accidents === 2, 'Extractor kill not recorded: ' + JSON.stringify(GA.kills));
    K.warp(56, 39.8); K.step(.5); check(G.done && G.result, 'Did not leave by the service gate');
    facts.exitT = G.stats.time; facts.kills = GA.kills.map(k => ({ ...k })); K.saved = JSON.parse(JSON.stringify(GA.story.log));
    return facts;
  }, one);
  await page.waitForSelector('#scr-result.on #res-story span', { timeout: 8000 });
  const lines1 = await page.evaluate((f) => {
    const K = GS, L = K.storyLines();
    const want = ['Porter\'s pass taken', 'Hoist brake slipped', 'Hale: hoist load (accident)', 'Corvin: fume extractor (accident)', 'Out by the service gate'];
    K.truth(L, want, 'Run one');
    K.check([-1, 0, 1].some(d => L.includes(K.fmt(f.kills[0].t + d) + want[2])) && [-1, 0, 1].some(d => L.includes(K.fmt(f.kills[1].t + d) + want[3])) && [-1, 0, 1].some(d => L.includes(K.fmt(f.exitT + d) + want[4])), 'Run one debrief times are wrong: ' + L.join(' · '));
    const box = document.getElementById('res-story').getBoundingClientRect(), stats = document.getElementById('res-stats').getBoundingClientRect(), sub = document.getElementById('res-sub').getBoundingClientRect();
    K.check(box.bottom <= stats.top + 1 && box.top >= sub.bottom - 1 && box.left >= 0 && box.right <= innerWidth, 'Debrief overlaps at ' + innerWidth + 'x' + innerHeight + ': ' + JSON.stringify([box.top, box.bottom, stats.top]));
    return L;
  }, oneEnd);
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, hasTouch: true });
  await page.evaluate(() => {
    const K = GS, box = document.getElementById('res-story').getBoundingClientRect(), stats = document.getElementById('res-stats').getBoundingClientRect();
    K.check(box.bottom <= stats.top + 1 && box.left >= 0 && box.right <= innerWidth + 1, 'Debrief overlaps in portrait: ' + JSON.stringify([box.left, box.right, box.bottom, stats.top]));
    const rows = Array.from(document.querySelectorAll('#res-story span')).map(s => s.getBoundingClientRect());
    K.check(rows.every((r, i) => !i || r.top >= rows[i - 1].bottom - 1), 'Portrait debrief lines collide');
  });
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, hasTouch: true });

  // ---------------------------------------------------------------- run two: the decanter, a uniform, a bullet, the alley
  const two = await page.evaluate(() => {
    const G = HP.game, T = HP.T, K = GS, check = K.check, GA = HP.gala;
    K.begin(); K.unseen(true);
    const S = G.gala, cv = S.who.corvin, hl = S.who.hale, p = G.player, facts = {};
    check(!GA.kills.length && !GA.story.log.length && !K.pauseLines().length, 'Second run inherited the first');
    K.warp(22.5, 34.6); K.step(.8); check(GA.story.opp.decanter.known && cv.gs.i < 2, 'Decanter note did not read in time');
    p.disguised = true; p.disguiseRank = 'guard';
    K.warp(32.5, 6.3, 1); K.act('DOSE DECANTER'); check(!S.armed.decanter, 'Decanter dosed with nothing');
    K.warp(32.6, 5.7, 0); K.act('TAKE SOLVENT'); check(S.solvent === 2, 'No solvent');
    check(K.pauseLines().some(s => /DIRECTOR'S OFFICE/.test(s)), 'Decanter entry missing');
    K.warp(32.5, 7.3, 1); K.act('DOSE DECANTER'); check(S.armed.decanter, 'Decanter not dosed');
    K.warp(12.5, 24.5, 0);
    check(K.step(330, () => cv.dead), 'Corvin did not drink: stop ' + cv.gs.stop.n + ' ' + cv.gs.phase);
    const died = G.time; K.step(6); K.quiet('Decanter accident');
    check(S.acc.corvin === 'poison' && GA.kills.length === 1 && GA.kills[0].how === 'decanter' && GA.kills[0].accident && G.stats.accidents === 1, 'Decanter kill not recorded: ' + JSON.stringify(GA.kills));
    // nothing about Corvin is hinted once he is dead: walk past every place that would have said so
    for (const [x, y, lv] of [[15, 9.6, 0], [22.5, 7.6, 0], [25.5, 11.6, 0], [31.5, 7.8, 0], [29.5, 8.6, 0], [30, 31.5, 0], [22.5, 34.6, 0], [30.5, 14.6, 1], [15.6, 27, 1], [32.5, 7.3, 1]]) { K.warp(x, y, lv); K.step(2.2); }
    const late = K.feed.filter(q => q.t > died + .5 && /^(OPPORTUNITY|OVERHEARD|NOTED|TAG|NOTE|NOTICE|PROGRAM)\b/.test(q.s) && /corvin|director|extractor|decanter|winch|mobile|rostrum|intercom|bench/i.test(q.s));
    check(!late.length, 'Hints about a dead man: ' + late.map(q => q.s).join(' | '));
    check(!GA.opps().some(o => /Corvin|OFFICE|WORKSHOP/.test(o.text) && o.state !== 'done'), 'A dead man still has an open opportunity');
    // Hale is shot; out through the north alley
    K.warp(48.5, 6.6, 0); G.stats.shots++; hl.kill({ ang: 0 }); K.step(.4);
    check(GA.kills.length === 2 && GA.kills[1].who === 'hale' && GA.kills[1].how === 'shot' && !GA.kills[1].accident && G.stats.accidents === 1, 'Shot not recorded: ' + JSON.stringify(GA.kills));
    K.warp(3, 1.6, 0); K.step(.5); check(G.done && G.result, 'Did not leave by the north alley');
    facts.kills = GA.kills.map(k => ({ ...k })); facts.exitT = G.stats.time; return facts;
  });
  await page.waitForFunction(() => GS.storyLines().some(s => /north alley/.test(s)), { timeout: 8000 });
  const lines2 = await page.evaluate((f) => {
    const K = GS, L = K.storyLines();
    const want = ['Guard\'s uniform taken', 'Decanter dosed', 'Corvin: dosed decanter (accident)', 'Hale: shot', 'Out by the north alley'];
    K.truth(L, want, 'Run two');
    K.check([-1, 0, 1].some(d => L.includes(K.fmt(f.kills[0].t + d) + want[2])) && [-1, 0, 1].some(d => L.includes(K.fmt(f.kills[1].t + d) + want[3])), 'Run two debrief times are wrong: ' + L.join(' · '));
    return L;
  }, two);

  // ---------------------------------------------------------------- run three: the truss
  const three = await page.evaluate(() => {
    const G = HP.game, T = HP.T, K = GS, check = K.check, GA = HP.gala, I = HP.input, R = GA.rafters;
    K.begin(); K.unseen(true);
    const S = G.gala, p = G.player, L1 = G.levels[1], L0 = G.levels[0], man = S.who.man, cv = S.who.corvin, tiles = R.tiles(), has = (x, y) => tiles.some(q => q[0] === x && q[1] === y);
    // nobody paths onto it, nobody is stranded on it, and both ladders are reached from real rooms
    check(tiles.length > 15 && tiles.every(([x, y]) => !L1.walkable(x, y) && L1.P(x, y).low), 'Truss tiles can be walked by guards');
    check(R.ends.every(e => L1.walkable(e.fx, e.fy) && has(e.tx, e.ty)), 'A ladder foot is not on the floor');
    const seen = new Set([R.ends[0].tx + ',' + R.ends[0].ty]), q = [[R.ends[0].tx, R.ends[0].ty]];
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (has(x + dx, y + dy) && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } } }
    check(seen.size === tiles.length, 'The truss is not one piece');
    check(L1.path(37.5 * T, 7.5 * T, (R.ends[0].fx + .5) * T, (R.ends[0].fy + .5) * T), 'North ladder cannot be reached from the lighting booth');
    check(L1.path(8.5 * T, 24.5 * T, (R.ends[1].fx + .5) * T, (R.ends[1].fy + .5) * T), 'West ladder cannot be reached from the fire escape');
    check(L1.path(26 * T, 32.5 * T, (R.ends[2].fx + .5) * T, (R.ends[2].fy + .5) * T), 'South ladder cannot be reached from the grand stair');
    check(L0.walkable(R.rope.tx, R.rope.ty) && L0.walkable(R.post.tx, R.post.ty), 'Rope or drop lands in furniture');
    // the map marks it only once it has been seen
    const probe = () => { const calls = []; const cx = new Proxy({}, { get: (o, k) => k === 'strokeText' || k === 'fillText' ? s => calls.push(s) : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|stroke|fill|arc|setLineDash)$/.test(k) ? () => { } : undefined, set: () => true }); HP.secroom.mapMark(cx, 1, 8, 480, L1); return calls; };
    check(!probe().includes('RAFTERS'), 'Truss on the map before it was seen');
    // the bodyguard takes his post under the well
    check(K.step(20, () => man.gs.phase === 'dwell' && HP.dist(man.x, man.y, (R.post.tx + .5) * T, (R.post.ty + .5) * T) < 40), 'Bodyguard never reached the foot of the rostrum: ' + (man.x / T).toFixed(1) + ',' + (man.y / T).toFixed(1));
    // up the north ladder
    const N = R.ends[0], W = R.ends[1];
    K.warp(N.fx + .5, N.ty - (p.r + 2) / T, 1, 'crouch'); p.ang = Math.PI / 2; K.act('CLIMB');
    check(K.step(2, () => p.state === 'perch') && R.on(p), 'Did not get onto the truss');
    check(K.said(/^ON THE TRUSS/) && GA.story.raf.seen, 'No word on the truss');
    check(probe().includes('RAFTERS'), 'Truss not marked on the map once seen');
    // who can see him up there: lit, a man on the mezzanine can; dark, only a torch or a man already fighting
    K.stick(0, 1); check(K.step(4, () => p.y > (R.post.ty + .45) * T), 'Could not walk the spine'); K.stick(0, 0); K.step(.1);
    const g = G.enemies.find(e => !e.dead && e.level === 1 && e.type === 'guard' && !e.galaT), keep = { x: g.x, y: g.y, ang: g.ang, aim: g.aim, state: g.state, flash: g.flash };
    const look = () => { g.x = 34.5 * T; g.y = 15.5 * T; g.ang = g.aim = Math.atan2(p.y - g.y, p.x - g.x); const s = K.realSee.call(g, p, L1); return s > 0 ? s : 0; };
    const lit = look(); check(!R.dark(), 'Hall reads dark with the lights on');
    const lamps = L1.lights.filter(l => l.on); for (const l of lamps) l.on = false; G.bakeLight(L1); p.update(1 / 30, 1 / 30);
    check(R.dark(), 'Hall not dark with the lights cut');
    g.flash = false; g.state = 'patrol'; const dark = look();
    g.state = 'combat'; const fight = look(), base = (() => { const st = p.state; p.state = 'normal'; const s = look(); p.state = st; return s; })();
    g.state = 'patrol'; g.flash = true; look(); p.update(1 / 30, 1 / 30); p.update(1 / 30, 1 / 30); const torch = look();
    check(dark === 0, 'Seen on the truss in the dark: ' + dark);
    check(fight > 0 || base === 0, 'A fighting guard does not look up: ' + JSON.stringify({ lit, dark, fight, base }));
    check(torch > 0, 'A torch on him does not show him: ' + JSON.stringify({ lit, dark, fight, base, torch, vis: p.vis, light: p.light }));
    Object.assign(g, keep); for (const l of lamps) l.on = true; G.bakeLight(L1);
    // the man below: MELEE drops on him, one storey down
    check(K.step(1, () => p.meleeCtx?.label === 'DROP ON HIM' && p.meleeCtx.e === man), 'No DROP ON HIM over the bodyguard');
    const td = G.stats.takedowns; K.act('DROP ON HIM', 'melee');
    check(p.state === 'mvdk' && p.level === 0, 'Drop did not start');
    check(K.step(2, () => p.state === 'normal') && man.dead && G.stats.takedowns === td + 1 && p.level === 0 && L0.walkable(Math.floor(p.x / T), Math.floor(p.y / T)), 'Drop takedown failed');
    K.step(.2); check(GA.story.fate.man === 'rafters' && GA.story.log.some(q => q.s === 'Corvin\'s man: drop takedown from the rafters'), 'Drop not in the story: ' + JSON.stringify(GA.story.fate));
    // back up by the west ladder, end to end: west end, the junctions, north end, then the spur to the rope
    K.warp(W.fx + 1 - (p.r + 2) / T, W.fy + .5, 1, 'crouch'); p.ang = 0; K.act('CLIMB');
    check(K.step(2, () => p.state === 'perch') && R.on(p), 'West ladder failed');
    const go = (x, y, tx, ty, why) => { K.stick(x, y); check(K.step(14, () => Math.abs(p.x - (tx + .5) * T) < 5 && Math.abs(p.y - (ty + .5) * T) < 5), why + ' at ' + (p.x / T).toFixed(1) + ',' + (p.y / T).toFixed(1)); K.stick(0, 0); check(p.state === 'perch' && R.on(p), 'Fell off: ' + why); };
    go(1, 0, 32, 22, 'West end to the east junction'); go(0, -1, 32, 17, 'Spine to the north end');
    K.act('DROP DOWN'); check(K.step(2, () => p.state === 'normal') && L1.walkable(Math.floor(p.x / T), Math.floor(p.y / T)) && Math.floor(p.y / T) === N.fy, 'North ladder did not let him down');
    K.warp(N.fx + .5, N.ty - (p.r + 2) / T, 1, 'crouch'); p.ang = Math.PI / 2; K.act('CLIMB'); check(K.step(2, () => p.state === 'perch'), 'North ladder failed the second time');
    go(0, 1, 32, 22, 'North end to the junction'); go(-1, 0, 27, 22, 'Beam to the spur'); go(0, 1, R.rope.tx, R.rope.ty, 'Spur to the rope point');
    K.act('ROPE DOWN'); check(p.state === 'rappel', 'Rope did not start');
    check(K.step(3, () => p.state === 'normal') && p.level === 0 && Math.floor(p.x / T) === R.rope.tx && Math.floor(p.y / T) === R.rope.ty, 'Rope did not reach the hall floor');
    K.act('CLIMB ROPE'); check(K.step(4, () => p.state === 'perch') && p.level === 1 && R.on(p), 'Could not climb back to the truss: ' + p.state);
    go(0, 1, 27, 26, 'Rope point to the south end'); K.act('DROP DOWN'); check(K.step(2, () => p.state === 'normal') && Math.floor(p.y / T) === R.ends[2].fy, 'South ladder did not let him down');
    // a checkpoint taken on the steel puts him back on it, not in the air
    K.warp(30.5, 22.5, 1); K.step(.1); check(p.state === 'perch' && R.on(p), 'Left standing on the truss');
    return { lit, dark, fight, torch, base, tiles: tiles.length };
  });
  console.log('  run one:', lines1.join(' · '));
  console.log('  run two:', lines2.join(' · '));
  console.log('  truss:', JSON.stringify(three));

  // ---------------------------------------------------------------- screenshots of the play screen
  if (out) {
    await page.evaluate(() => {
      const G = HP.game, K = GS; K.unseen(true); HP.profile.mission = 'gala'; HP.go('play');
      for (const cm of G.cams) { cm.dead = true; cm.live = false; }
      K.warp(27.5, 8.6); HP.gala.learnOpp('extractor'); HP.gala.learnOpp('hoist');
    });
    await new Promise(r => setTimeout(r, 4200));
    await shot('opportunity-marker');
    await page.evaluate(() => { GS.warp(50.2, 17.2); });
    await new Promise(r => setTimeout(r, 1500));
    await shot('opportunity-marker-hoist');
    await page.evaluate(() => { GS.warp(30.5, 16.4, 1); });
    await new Promise(r => setTimeout(r, 2500));
    await shot('rafters-from-mezzanine');
    await page.evaluate(() => { GS.warp(32.5, 18.6, 1); });
    await new Promise(r => setTimeout(r, 2500));
    await shot('rafters-on-truss');
    await page.evaluate(() => { HP.go('map'); document.querySelectorAll('#map-lv button')[1]?.click(); });
    await new Promise(r => setTimeout(r, 600));
    await shot('rafters-map');
    // the debrief as the player meets it: the first run's story, shown at the end of a contract played on the real loop
    await page.evaluate(() => { HP.go('back'); HP.go('resume'); const log = HP.gala.story.log; log.splice(0, log.length, ...GS.saved); HP.game.stats.time = HP.game.time = GS.saved.at(-1).t; HP.endMission(true); });
    await page.waitForSelector('#scr-result.on #res-story span', { timeout: 8000 });
    await new Promise(r => setTimeout(r, 1600));
    await shot('debrief-844x390');
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, hasTouch: true });
    await new Promise(r => setTimeout(r, 500));
    await shot('debrief-390x844');
    await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, hasTouch: true });
    await page.evaluate(() => { HP.go('title'); GS.unseen(false); });
  }
  console.log('Three signature accidents, the truss route and two debriefs passed.');
};
