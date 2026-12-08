// Provenance: the porter's pass has zones, the officer sees through it on a timer, and getting caught is a challenge ring before it is a fight.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
module.exports = async function galaCover(page) {
  const result = await page.evaluate(() => {
    const G = HP.game, T = HP.T, C = HP.gala.cover, dt = 1 / 30;
    const check = (ok, why) => { if (!ok) throw Error(why); };
    let p, cast;
    const lit = true;   // the light bake and flicker are not what this fixture is about: the player always stands in light
    const fresh = (pass) => { G.start(HP.missions.gala); p = G.player; cast = []; G.obj.porter.done = !!pass; for (const e of G.enemies) e.cvTest = 0; return p; };
    const man = (name) => G.enemies.find(e => e.name === name);
    const at = (tx, ty) => G.enemies.filter(e => !e.tag && !e.galaT).sort((a, b) => HP.dist(a.x, a.y, tx * T, ty * T) - HP.dist(b.x, b.y, tx * T, ty * T))[0];
    const put = (e, tx, ty, face) => { e.level = 0; e.x = tx * T; e.y = ty * T; e.vx = e.vy = 0; e.aim = e.ang = face; e.home = { x: e.x, y: e.y, ang: face }; e.patrol = null; e.path = null; e.gh = null; e.sus = 0; e.setState('idle'); return e; };
    const stand = (tx, ty, stance) => { p.level = 0; p.x = tx * T; p.y = ty * T; p.vx = p.vy = 0; p.stance = stance || 'stand'; };
    // the same order as the frame loop, for the player and only the actors in the scene
    const tick = (sec, until) => {
      for (let t = 0; t < sec; t += dt) {
        G.time += dt; p.update(dt, dt); if (lit) p.vis = Math.max(p.vis, .7); for (const e of cast) if (!e.dead) e.update(dt);
        let a = 0; for (const e of G.enemies) { if (e.dead) continue; if (e.state === 'combat' || e.state === 'alarmrun') a = 3; else if (e.state === 'search') a = Math.max(a, 2); else if (e.state === 'suspicious' || e.state === 'investigate' || e.state === 'challenge') a = Math.max(a, 1); }
        G.alert = a; if (until && until()) return true;
      }
      return false;
    };
    const out = {};

    // ---- zones ----
    fresh(false);
    const zone = (tx, ty, lv, pass) => C.zoneAt(lv || 0, (tx + .5) * T, (ty + .5) * T, pass);
    for (const [tx, ty, name] of [[30, 22, 'AUCTION FLOOR'], [20, 34, 'CLOAKROOM']]) { check(zone(tx, ty, 0, false).allowed && zone(tx, ty, 0, true).allowed, name + ' should be open to guest and porter'); check(zone(tx, ty, 0, true).name === name, 'zone name ' + name); }
    for (const [tx, ty, name] of [[30, 11, 'SERVICE CORRIDOR'], [47, 16, 'RECEIVING BAY']]) { check(!zone(tx, ty, 0, false).allowed, name + ' is staff only without the pass'); check(zone(tx, ty, 0, true).allowed && zone(tx, ty, 0, true).name === name, name + ' should be open to the porter'); }
    for (const [tx, ty, lv, name] of [[49, 6, 0, 'SECURITY ROOM'], [12, 7, 0, 'KITCHEN'], [28, 6, 1, 'DIRECTOR\'S OFFICE'], [30, 15, 1, 'UPSTAIRS'], [30, 34, 1, 'UPSTAIRS']]) { const z = zone(tx, ty, lv, true); check(!z.allowed && z.name === name, name + ' must be out of bounds with the pass, got ' + JSON.stringify(z)); }
    check(HP.missions.gala.guest.zones.length === C.public.length, 'guest rule should use the public list before the pass');
    G.obj.porter.done = true; check(HP.missions.gala.guest.zones.length === C.public.length + 3 && C.hasPass(), 'guest rule should widen with the pass');

    // ---- the sale moves to the print room (gala_staff): the hall shuts, the print room is the floor ----
    HP.gala.state = HP.gala.state || {}; const was = HP.gala.state.relocated; HP.gala.state.relocated = true;
    check(!zone(30, 22, 0, true).allowed && !zone(30, 22, 0, false).allowed && zone(47, 34, 0, true).name === 'AUCTION FLOOR' && zone(47, 34, 0, true).allowed && zone(30, 11, 0, true).allowed, 'after the move the hall should be shut and the print room open');
    HP.gala.state.relocated = was; check(zone(30, 22, 0, true).allowed, 'hall should reopen when the move flag clears');

    // ---- allowed zone: the porter is ignored in the corridor, a guest is not ----
    fresh(true); let g = put(at(9, 11.4), 34, 11.5, Math.PI); cast = [g]; stand(30, 11.5);
    tick(4); check(p.guest && g.sus < .05 && !g.cv && g.state === 'idle', 'corridor guard reacted to the porter: ' + g.state + ' ' + g.sus);
    check(C.status()[0] === 'PORTER: ALLOWED HERE', 'HUD in an allowed zone: ' + C.status());
    fresh(false); g = put(at(9, 11.4), 34, 11.5, Math.PI); cast = [g]; stand(30, 11.5);
    check(tick(6, () => !!g.cv) && g.cv.why === 'bounds' && g.state === 'challenge', 'a guest in the staff corridor should be challenged, got ' + g.state);
    check(C.status() === null, 'no porter line without the pass');

    // ---- the officer sees through it: five tiles, in view, four seconds ----
    fresh(true); const corvin = G.gala.who.corvin, floor = at(23.6, 14.6); cast = [corvin, floor]; stand(29.5, 18.5);
    tick(2.5); check(p.guest && !corvin.cv && corvin.cvSee > 2 && corvin.cvSee < 3, 'officer timer at 2.5s: ' + corvin.cvSee);
    check(floor.sus < .05 && !floor.cv, 'the ordinary floor guard should ignore the porter');
    stand(29.5, 22.5); tick(1); check(corvin.cvSee < 2.2, 'officer timer should drain outside five tiles: ' + corvin.cvSee);
    stand(29.5, 18.5); const t0 = G.time; check(tick(6, () => !!corvin.cv), 'officer never saw through the pass'); out.seeThrough = +(G.time - t0).toFixed(2);
    check(corvin.cv.why === 'made' && corvin.state === 'challenge' && out.seeThrough > 1.5 && out.seeThrough < 4.2, 'officer challenge ' + corvin.cv.why + ' after ' + out.seeThrough);
    stand(29.5, 26.5); tick(1.5); check(!corvin.cv && corvin.state !== 'combat' && C.last.how === 'walked', 'walking away from the officer should settle it: ' + JSON.stringify(C.last));

    // ---- forbidden zone, ring fills: blown ----
    fresh(true); g = put(at(15, 8), 15, 8, Math.PI); cast = [g]; stand(11, 8);
    check(tick(2, () => !!g.cv) && g.cv.why === 'bounds' && Math.abs(g.cv.dur - C.RING) < .01, 'kitchen guard should challenge the porter on sight');
    check(C.status()[0] === 'PORTER: CHALLENGED', 'HUD during a challenge: ' + C.status());
    tick(2); check(g.state === 'challenge' && G.alert < 3 && !G.stats.spotted, 'two seconds into the ring it must still be a challenge');
    tick(3, () => g.state === 'combat'); check(g.state === 'combat' && C.last.how === 'blown' && G.stats.spotted === 1, 'a full ring out of bounds should blow the cover: ' + g.state + ' ' + JSON.stringify(C.last));

    // ---- forbidden zone, break his line: suspicious, a few steps, back to post ----
    fresh(true); g = put(at(15, 8), 15, 8, Math.PI); cast = [g]; stand(11, 8); const post = { x: g.x, y: g.y };
    check(tick(2, () => !!g.cv), 'no challenge to walk away from'); stand(38, 6.5);   // still out of bounds, but out of his sight
    check(tick(3, () => !g.cv) && C.last.how === 'lost' && g.state === 'investigate', 'breaking line of sight should leave him suspicious: ' + g.state + ' ' + JSON.stringify(C.last));
    tick(12, () => g.state === 'idle'); const went = HP.dist(g.x, g.y, post.x, post.y);
    check(g.state === 'idle' && went < 30 && G.alert < 2 && !G.stats.spotted, 'he should follow a few steps and return, ended ' + g.state + ' ' + went.toFixed(0));

    // ---- forbidden zone, walk out of it in his sight: suspicious ----
    fresh(true); g = put(at(54.4, 12.4), 56.5, 33.5, Math.PI / 2); cast = [g]; stand(56.5, 36.5);
    check(!C.zoneAt(0, p.x, p.y).allowed && tick(2, () => !!g.cv) && g.cv.why === 'bounds', 'yard guard should challenge the porter: ' + [g.type, g.state, g.sus, g.seen, p.vis, p.guest, C.eligible(g), g.hostileT, g.gknow, G.alert, G.panicAt, g.cv && g.cv.why]);
    stand(56.5, 38.6); check(tick(2, () => !g.cv) && C.last.how === 'walked' && g.state !== 'combat' && g.state !== 'challenge', 'stepping back in bounds should settle it: ' + JSON.stringify(C.last));
    tick(1); check(g.state === 'investigate' || g.state === 'return' || g.state === 'idle', 'guard after a walk-off: ' + g.state);

    // ---- the rostrum crouch: a challenge, not a fight. stand still and pass. the next one is shorter ----
    fresh(true); const bg = man('CORVIN\'S MAN'), cv2 = G.gala.who.corvin; cast = [bg]; stand(33, 17.5, 'crouch');
    check(C.zoneAt(0, p.x, p.y).allowed && C.conduct(p) === 'crouch', 'crouching on the floor should be a conduct breach');
    check(tick(2, () => !!bg.cv), 'bodyguard did not react to the crouch: ' + [p.vis, bg.seen, bg.sus, p.inCrowd, p.concealed, bg.state, bg.x / T, bg.y / T, bg.aim, C.eligible(bg), bg.cvCool, bg.level, bg.stag, bg.type]); const first = bg.cv.dur;
    check(bg.state === 'challenge' && bg.cv.why === 'crouch' && Math.abs(first - C.RING_STRICT) < .01, 'bodyguard ring should be 2.5s, got ' + first);
    tick(1); check(bg.state === 'challenge' && cv2.state !== 'combat' && G.alert < 3 && !G.stats.spotted, 'rostrum crouch went straight to combat');
    p.stance = 'stand'; check(tick(2, () => !bg.cv) && C.last.how === 'passed' && bg.state !== 'combat', 'standing still in an allowed zone should pass: ' + JSON.stringify(C.last));
    // Passing sends the guard back to his post, where he can face away from the rostrum.
    // Re-stage the sight line on the same actor after his real cooldown expires.
    check(tick(4, () => bg.cvCool <= 0), 'bodyguard challenge cooldown did not expire');
    const face = Math.atan2(p.y - bg.y, p.x - bg.x);
    put(bg, bg.x / T, bg.y / T, face);
    p.stance = 'crouch';
    check(tick(2, () => !!bg.cv), 'same guard did not see the second crouch: ' + [bg.state, bg.seen, bg.cvN]);
    check(bg.cv.why === 'crouch' && bg.cvN === 2 && bg.cv.dur < first - .5,
      'the second crouch challenge from the same guard should be shorter: ' + [bg.cv.why, bg.cvN, first, bg.cv.dur]);
    out.rings = [first, +bg.cv.dur.toFixed(2)];
    // ---- act: the normal chain ----
    bg.hp -= 5; tick(.2); check(bg.state === 'combat' && C.last.how === 'act', 'hurting the man who is asking should start the fight: ' + bg.state);

    // ---- other conduct breaches read as breaches ----
    fresh(true); stand(30, 22); G.time += 1; p.cvRunAt = G.time; check(C.conduct(p) === 'run', 'running: ' + [C.conduct(p), G.time, p.cvRunAt, p.sprinting, p.state, p.stance]); p.cvRunAt = -9; p.drag = { x: 0, y: 0 }; check(C.conduct(p) === 'body', 'body'); p.drag = null;
    p.an.fireAt = G.time; check(C.conduct(p) === 'weapon', 'weapon'); p.an.fireAt = null; check(C.conduct(p) === null, 'upright and quiet is clean');
    out.log = C.log.length; return out;
  });

  // ---- pictures: a live challenge with the ring up, the shaded minimap, the shaded pause map ----
  await page.evaluate(() => { HP.fx.texts.length = 0; HP.profile.mission = 'gala'; HP.go('play'); });
  await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.mission?.id === 'gala' && HP.game.time > 3.6, { timeout: 15000 });   // let the title card clear
  await page.evaluate(() => {
    const G = HP.game, T = HP.T, p = G.player; G.obj.porter.done = true; window.__cv = {};
    const g = G.enemies.filter(e => !e.tag && !e.galaT && e.level === 0).sort((a, b) => HP.dist(a.x, a.y, 15 * T, 8 * T) - HP.dist(b.x, b.y, 15 * T, 8 * T))[0];
    g.x = 14.5 * T; g.y = 8 * T; g.aim = g.ang = Math.PI; g.home = { x: g.x, y: g.y, ang: Math.PI }; g.patrol = null; g.gh = null; g.sus = 0; g.setState('idle'); p.x = 11 * T; p.y = 8 * T; p.stance = 'stand'; window.__cv.g = g;
  });
  await page.waitForFunction(() => window.__cv.g.cv && window.__cv.g.cv.t > 1.6, { timeout: 8000 });
  const outDir = process.env.HP_TEST_OUTPUT || path.join(os.tmpdir(), 'hollow-point-playtests');
  fs.mkdirSync(outDir, { recursive: true });
  const info = await page.evaluate(() => ({ screen: HP.ui.screen, state: window.__cv.g.state, hud: HP.gala.cover.status()[0] }));
  if (info.screen !== 'play' || info.state !== 'challenge' || info.hud !== 'PORTER: CHALLENGED') throw Error('live challenge did not hold for the picture: ' + JSON.stringify(info));
  await page.screenshot({ path: path.join(outDir, 'gala_cover-ring.png') });
  // step back into the corridor in his sight: he lets it go. the HUD line and the hatched minimap, play screen up
  await page.evaluate(() => { const T = HP.T, p = HP.game.player; p.x = 12.5 * T; p.y = 11.5 * T; });
  await page.waitForFunction(() => !HP.gala.cover.active().length && HP.game.cover.zone?.id === 'corridor', { timeout: 8000 });
  const after = await page.evaluate(() => ({ state: window.__cv.g.state, how: HP.gala.cover.last?.how, hud: HP.gala.cover.status()[0], spotted: HP.game.stats.spotted }));
  if (after.state === 'combat' || after.spotted || !['walked', 'lost'].includes(after.how)) throw Error('walking out of the kitchen in live play should settle the challenge: ' + JSON.stringify(after));
  await page.screenshot({ path: path.join(outDir, 'gala_cover-minimap.png') });
  await page.evaluate(() => { HP.pause(); HP.go('map'); });
  await page.waitForFunction(() => HP.ui.screen === 'map' && HP.game.cover.mapDrawn && document.getElementById('cv-key'), { timeout: 8000 });
  const hatch = await page.evaluate(() => {
    const cv = document.getElementById('map-cv'), c = cv.getContext('2d'), L = HP.game.levels[0], k = cv.width / L.w;
    const red = (tx, ty) => { const d = c.getImageData(Math.round(tx * k), Math.round(ty * k), Math.ceil(k * 2), Math.ceil(k * 2)).data; let r = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; b += d[i + 2]; } return (r - b) / (d.length / 4); };
    return { closed: red(49, 6), open: red(30, 20) };
  });
  if (!(hatch.closed > hatch.open + 12)) throw Error('security room is not shaded on the pause map: ' + JSON.stringify(hatch));
  await page.screenshot({ path: path.join(outDir, 'gala_cover-map.png') });
  await page.evaluate(() => { HP.go('back'); HP.go('resume'); });
  console.log('Porter zones, officer see-through (' + result.seeThrough + 's from a part-filled arc), challenge rings ' + result.rings.join('s then ') + 's, blown / lost / walked / passed / act all checked. Pictures in ' + outDir);
};
