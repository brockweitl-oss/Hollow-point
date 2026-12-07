// The office skylight bypasses the security corridor in both directions.
module.exports = async function tower(page, c, id, style, basePlay) {
  if (!['ghost', 'loud'].includes(style)) return basePlay(page, c, id, style);
  const deadline = Date.now() + Number(process.env.HP_TEST_SECONDS || 300) * 1000;
  let crossedRoof = false;
  let last;
  while (Date.now() < deadline) {
    const s = await page.evaluate(() => {
      const g = HP.game, p = g.player;
      return { done: g.done, grade: g.rt.key,
        level: p.level, objective: g.objective()?.id, act: p.ctx?.label,
        x: p.x / 48, y: p.y / 48, ammo: p.w.ammo, alert: g.alert, sinceShot: g.time - (p.an.fireAt ?? -99) };
    });
    if (process.env.HP_TRACE) console.log('  tower', JSON.stringify(s));
    last = s;
    if (s.done) return;
    let x, y, action;
    if (style === 'ghost' && s.level === 1 && s.objective === 'drive' && !crossedRoof) {
      // Start Shadow Step after clearing the eastern parapet. Its five
      // seconds cover the exposed helipad and the entire run to the skylight.
      await c.sneak(29, 24, { limit: 7000 });
      const rect = await page.evaluate(() => HP.ui.chips.find(q => q.id === 'sig').r);
      await page.touchscreen.tap((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2);
      await c.walk(10, 14, 'run', 14000, false, 'OFFICE SKYLIGHT');
      crossedRoof = true;
      continue;
    }
    if (s.level === 0 && s.objective === 'drive') {
      if ((await c.state()).posture === 'stand') await c.press('stance', 680);
      [x, y] = [7, 14];
      if (['HACK', 'UNLOCK', 'GRAB'].includes(s.act)) {
        await c.press('action');
        await c.wait(300);
        continue;
      }
      if (s.act === 'HACKING') {
        await c.wait(250);
        continue;
      }
    } else if (s.objective === 'drive' || s.level === 0) {
      [x, y, action] = [10, 14, 'OFFICE SKYLIGHT'];
      if (s.act === action) {
        await c.press('action');
        await c.wait(450);
        continue;
      }
    } else if (style === 'loud' && s.grade !== 'loud') {
      // Let a guard identify Wraith before firing. Shooting from concealment
      // can clear the entire rooftop without triggering a firefight.
      if (s.alert < 3) {
        // Move north of the helipad to the roof hatch sentry. He faces
        // south, so approach his line of sight without entering extraction.
        await c.walk(6, 10, 'run', 1400);
        continue;
      }
      if (s.sinceShot < 2.75) {
        await c.wait(250);
        continue;
      }
      if (!s.ammo) { await c.press('reload'); await c.wait(1200); }
      else { await c.press('fire', 85); await c.wait(150); }
      continue;
    } else {
      [x, y] = [19, 19];
    }
    if (s.level === 1 && s.objective === 'exfil') await c.walk(x, y, 'run', 4000, false, action);
    else await c.sneak(x, y, { limit: 4500, act: action });
  }
  throw Error('Tower route timed out at ' + JSON.stringify(last));
};
