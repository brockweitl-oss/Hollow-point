// The game has no dogs and no dog handlers. Start every contract at the top tier and make sure none can appear.
module.exports = async function nodogs(page) {
  const result = await page.evaluate(() => {
    const G = HP.game, banned = /dog|hound|handler|k9/i;
    for (const k of Object.keys(HP.ENEMY)) if (banned.test(k) || banned.test(HP.ENEMY[k].name || '')) throw Error('enemy type ' + k + ' is still defined');
    for (const k of Object.keys(HP.GTYPE || {})) if (banned.test(k) || banned.test(HP.GTYPE[k].n) || banned.test(HP.GTYPE[k].how)) throw Error('guard badge ' + k + ' still mentions dogs');
    for (const k of Object.keys(HP.animData.chars)) if (banned.test(k)) throw Error('sprite set ' + k + ' still ships');
    for (const k of Object.keys(HP.audioFiles)) if (/bark/i.test(k)) throw Error('sound ' + k + ' still ships');
    let n = 0, men = 0;
    for (const id of Object.keys(HP.missions)) {
      const m = HP.missions[id], tier = m.tier;
      try {
        m.tier = 9; G.start(m);
        for (let i = 0; i < 90; i++) G.updateSecurity(1 / 30);
        for (const e of G.enemies) { men++; if (banned.test(e.type) || banned.test(e.name || '') || banned.test(e.spr || '')) throw Error(id + ' spawned ' + e.type + ' / ' + e.name); }
      } finally { m.tier = tier; }
      n++;
    }
    return n + ' contracts started at the top tier: ' + men + ' enemies, no dogs or handlers';
  });
  console.log(result);
};
