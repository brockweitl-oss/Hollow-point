// The long game: one new thing at a time. Runs the game with pacing switched on (?pace) and checks the ladder end to end.
module.exports = async function pace(page) {
  const base = page.url().split('?')[0];
  // 1. existing operatives keep their progress
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('hp_profile', JSON.stringify({ xp: 120, level: 9, gold: 9000, best: { tower: { rating: 'GHOST', time: 200 } }, cls: 'enforcer', skills: { thick: 3 }, stash: [{ id: 'pistol', rar: 4, affix: null }, { id: 'sniper', rar: 5, uniq: 'coldcomfort' }], equip: [0, 1], granted: { ghost: 1 }, gearGift: 1, econ: 2 })); });
  const oldCheckpoint = await page.evaluate(() => {
    HP.profile.mission = 'tower'; HP.story.skipAll = true;
    HP.go('play'); HP.snapshot();
    const save = {mission:'tower', cp:HP.game.cp};
    HP.save('resume', save);
    return {position:[HP.game.player.x, HP.game.player.y], guards:HP.game.enemies.length};
  });
  await page.goto(base + '?pace', { waitUntil: 'load' });
  await page.waitForFunction(() => window.HP && HP.pace && HP.pace.on && HP.profile.pace === 1 && document.querySelector('#scr-title.on'), { timeout: 20000 });
  await page.evaluate(oldCheckpoint => {
    const p = HP.profile;
    if (!p.paceLegacy || p.level !== 9 || p.gold !== 9000 || p.stash[1]?.uniq !== 'coldcomfort' ||
        !p.best.tower || !HP.pace.has('second')) throw Error('Existing operative lost progress or gear');
    HP.story.skipAll = true;
    HP.go('continue');
    const g = HP.game;
    if (g.mission?.id !== 'tower' || g.enemies.length !== oldCheckpoint.guards ||
        Math.hypot(g.player.x-oldCheckpoint.position[0],g.player.y-oldCheckpoint.position[1]) > 2)
      throw Error('The old checkpoint changed layout or insertion');

  }, oldCheckpoint);
  await page.goto(new URL('js/util.js', base).href);
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '?pace', {waitUntil:'load'});
  await page.waitForFunction(() => window.HP?.pace?.on && document.querySelector('#scr-title.on'));
  const result = await page.evaluate(async () => {
    const P = HP.profile, pc = HP.pace, G = HP.game, wait = ms => new Promise(r => setTimeout(r, ms)), fail = m => { throw Error(m); };
    // 2. the chain
    const chain = pc.chain; if (chain.length < 35) fail('chain is only ' + chain.length + ' contracts');
    for (const s of chain) if (!HP.missions[s.id]) fail('chain names a missing contract ' + s.id);
    if (new Set(chain.map(s => s.id)).size !== chain.length) fail('a contract is in the chain twice');
    const pays = chain.map(s => s.pay).filter(Boolean); if (new Set(pays).size !== pays.length) fail('an unlock is paid twice');
    for (const k of pc.REWARDS) if (pays.indexOf(k) < 0) fail('nothing pays ' + k);
    for (let i = 0; i < 12; i++) if (!chain[i].pay) fail('contract ' + (i + 1) + ' pays no unlock');
    for (const k of ['rifle', 'cam', 'alarm', 'officer', 'striker', 'heavy', 'laser', 'shield', 'sniper', 'nade', 'medic', 'hunter', 'drone']) if (!chain.some(s => s.intro === k)) fail('nothing introduces ' + k);
    const story = chain.filter(s => !s.side).map(s => s.id).join(','); if (story.indexOf('tower,docks,audit,metro,club,burn,hospital,casino,villa,yacht') !== 0) fail('story order changed: ' + story);
    if (chain.filter(s => s.side).length < 20) fail('only ' + chain.filter(s => s.side).length + ' side jobs in the chain');
    for (let i = 1; i < chain.length; i++) if (chain[i].threat < chain[i - 1].threat - 2) fail('threat drops sharply at contract ' + (i + 1));
    // 3. a new player holds almost nothing
    if (HP.unlocked().join() !== chain[0].id) fail('more than the first contract is open: ' + HP.unlocked());
    for (const k of ['focus', 'flash', 'frag', 'smoke', 'nv', 'grab', 'dive', 'second', 'gear', 'market', 'fence', 'class', 'tune', 'm:muzzle', 'rar1', 'g:soles', 'w:sniper']) if (pc.has(k)) fail(k + ' is unlocked on a new save');
    if (pc.rarCap() !== 0) fail('new save can find tier ' + pc.rarCap() + ' weapons');
    const w = HP.makeWeapon('sniper', 4); if (w.id !== 'rifle' || w.rar !== 0) fail('a locked model or tier reached the field: ' + w.id + ' tier ' + w.rar);
    if (HP.points() !== 0) fail('a skill point before the first level');
    // 4. the first contract as a new player meets it
    HP.go('play'); await wait(300);
    let p = G.player; const types = [...new Set(G.enemies.map(e => e.type))];
    if (types.join() !== 'guard') fail('first contract fields ' + types);
    if (G.enemies.length > 9 || G.cams.length || G.lasers.length || G.panels.length || G.dir.reserve) fail('first contract is not stripped down: ' + JSON.stringify({ n: G.enemies.length, c: G.cams.length, l: G.lasers.length, a: G.panels.length, r: G.dir.reserve }));
    if (!(G.mission.ease.see < .7 && G.mission.ease.dmg < .7)) fail('first contract is not eased');
    for (const k of ['flash', 'frag', 'smoke', 'gas', 'dart', 'mine', 'charge']) if (p.util[k]) fail('carries ' + k);
    if (!p.util.coin || p.weapons[1] || p.focus !== 0 || HP.M.eyes !== 'none') fail('starting kit is wrong');
    if (!HP.input.buttons.find(b => b.id === 'focus').hidden) fail('DEAD EYE button is on the HUD before it is earned');
    G.spawnPickup('util', p.level, p.x, p.y, 'frag'); if (G.pickups[G.pickups.length - 1].kind === 'util') fail('a locked grenade can be picked up');
    // 5. clearing it pays exactly its unlock and opens Pier 9 and three optional jobs
    for (const o of G.mission.objectives) G.obj[o.id].done = true; G.stats.time = 300; HP.endMission(true);
    for (let i = 0; i < 60 && HP.ui.screen !== 'result'; i++) await wait(100);
    if (HP.ui.screen !== 'result') fail('no debrief');
    if (!pc.has('focus') || pc.has('fence')) fail('first clear did not pay DEAD EYE alone');
    if (HP.unlocked().length !== 5 || P.mission !== 'docks' || pc.next() !== 'docks') fail('unlocked after one clear: ' + HP.unlocked());
    if (document.getElementById('res-stats').innerText.indexOf('UNLOCKED') < 0) fail('the debrief does not show the unlock');
    if (P.gold > 1700) fail('first contract paid ' + P.gold + ' gold'); if (P.level > 2) fail('first contract gave ' + (P.level - 1) + ' levels');
    const g1 = P.gold;
    // 6. every contract starts as its step fields it; nothing arrives before its introduction
    const seen = {}; const DEV = { cam: 'cams', laser: 'lasers', alarm: 'panels' };
    for (const s of chain) {
      P.mission = s.id; const m = HP.mission(); G.start(m); for (let i = 0; i < 20; i++) G.updateSecurity(1 / 30);
      if (s.intro) seen[s.intro] = 1;
      for (const e of G.enemies) { const t = e.type; if (['rifle', 'officer', 'striker', 'heavy', 'shield', 'sniper'].indexOf(t) >= 0 && !seen[t] && !e.tag && !e.vip && e.name === e.def.name) fail(s.id + ' fields a ' + t + ' before it is introduced');
        if ((t === 'medic' && !seen.medic) || (t === 'hunter' && !seen.hunter) || (t === 'droneop' && !seen.drone)) fail(s.id + ' fields a ' + t + ' before it is introduced'); }
      for (const k in DEV) if (!seen[k] && G[DEV[k]].length) fail(s.id + ' has ' + DEV[k] + ' before they are introduced');
      const T = { rifle: 'rifle', officer: 'officer', striker: 'striker', heavy: 'heavy', shield: 'shield', sniper: 'sniper' }[s.intro];
      if (T && !G.enemies.some(e => e.type === T)) fail(s.id + ' introduces ' + T + ' but has none');
      if (DEV[s.intro] && !G[DEV[s.intro]].length) fail(s.id + ' introduces ' + s.intro + ' but has none');
      if (!G.enemies.length && !m.raid) fail(s.id + ' has no guards');
    }
    HP.go('title'); P.gold = g1;
    // 7. gear marks and tuning: small paid steps
    P.owned.soles = 1; P.marks.soles = 1; P.gear.kit = ['soles']; let M = HP.calcMods(); if (Math.abs(M.stepNoise - .9) > .002) fail('Mk I soles give ' + M.stepNoise);
    P.marks.soles = 3; M = HP.calcMods(); if (Math.abs(M.stepNoise - .75) > .002) fail('Mk III soles give ' + M.stepNoise);
    P.gear.kit = ['soles', 'ammo']; P.owned.ammo = 1; P.marks.ammo = 3; M = HP.calcMods(); if (M.reserve > 1 && M.stepNoise < 1) fail('a second kit item works before the second slot is earned');
    P.gear.kit = []; delete P.owned.soles; delete P.owned.ammo; P.marks = {};
    const s0 = P.stash[0], d0 = HP.buildWeapon(s0).dmg; s0.tune = 3; const d3 = HP.buildWeapon(s0).dmg; s0.tune = 0; if (!(d3 > d0 && d3 < d0 * 1.12)) fail('tuning steps are not small: ' + d0 + ' -> ' + d3);
    if (!HP.tuneInfo(Object.assign({}, s0, { tune: 4 })).capped) fail('a gun can be rebuilt past the tier that is unlocked');
    // No optional job is required for the story or a progression reward.
    for (const s of pc.story.slice(1)) {
      if (pc.next() !== s.id || !HP.unlocked().includes(s.id)) fail('blocked story: ' + s.id);
      P.cleared[s.id] = 1;
    }
    if (pc.next() || HP.unlocked().length !== chain.length) fail('final story frontier');
    for (const k of pc.REWARDS) if (!pc.has(k)) fail('story complete but ' + k + ' is still locked');
    // 8. the whole ladder, cleared
    for (const s of chain) P.cleared[s.id] = 1; P.level = 40;
    for (const k of pc.REWARDS.concat(pc.STOCK.filter(Boolean))) if (!pc.has(k)) fail('ladder cleared but ' + k + ' is still locked');
    if (pc.rarCap() !== 5 || HP.makeWeapon('sniper', 4).id !== 'sniper') fail('full ladder does not open the top tiers');
    return chain.length + ' contracts (' + chain.filter(s => s.side).length + ' side jobs), ' + pays.length + ' unlocks, ' + pc.STOCK.filter(Boolean).length + ' level stock; first contract paid ' + g1 + ' gold';
  });
  console.log(result);
};
