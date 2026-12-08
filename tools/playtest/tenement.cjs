'use strict';

// Whiteout's outside stair and dumbwaiter bypass the occupied public corridors.
// Every station must be confirmed by its live ACT label before a touch is sent.
module.exports = async function tenement(page, c, id, style, basePlay) {
  if (!['ghost', 'loud'].includes(style)) return basePlay(page, c, id, style);
  const status = () => page.evaluate(() => {
    const g = HP.game;
    const p = g.player;
    const tile = point => [Math.floor(point.x / 48), Math.floor(point.y / 48)];
    return {
      mode: g.rt.key,
      at: [p.level, ...tile(p)],
      done: g.done,
      won: g.result,
      alert: g.alert,
      ammo: p.w.ammo,
      lastShot: g.time - (p.an.fireAt ?? -99),
      stance: p.stance,
      act: p.ctx?.label,
      selected: p.utilSel,
      objective: g.objective()?.id,
      spotted: g.stats.spotted,
      closest: g.enemies.filter(e => !e.dead && e.level === p.level)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, 2).map(e => [e.name, ...tile(e), e.state]),
    };
  });
  async function check(label) {
    const s = await status();
    if ((s.done && !s.won) || (style === 'ghost' && s.mode !== 'ghost')) {
      throw Error('Whiteout ' + label + ': ' + JSON.stringify(s));
    }
    return s;
  }
  async function go(x, y, {act, mode = 'sneak', time = 28000} = {}) {
    const deadline = Date.now() + time;
    while (Date.now() < deadline) {
      const s = await check(act || 'walk');
      if (s.done) return;
      const atStation = act
        ? act.includes(s.act) && Math.hypot(s.at[1] - x, s.at[2] - y) < 2
        : s.at[1] === x && s.at[2] === y;
      if (atStation) {
        if (process.env.HP_TRACE) console.log('Whiteout station', x, y, s.act, s.at, s.mode);
        if (act) {
          await c.press('action');
          await c.wait(450);
        }
        return;
      }
      let movement = mode;
      if (style === 'loud' && s.mode !== 'ghost') {
        const enemyState = s.closest[0]?.[3];
        if (enemyState === 'combat') {
          movement = 'run';
          if (s.ammo === 0) await c.press('reload');
          else if (s.mode === 'loud' && s.lastShot > 1.4) await c.press('fire', 350);
          else if (s.alert === 3 && s.lastShot > 3.2) await c.press('fire', 130);
        }
      }
      await c.walk(x, y, movement, 1100, false, act?.length === 1 ? act[0] : null);
    }
    throw Error('Could not reach ' + [x, y, act] + ' ' + JSON.stringify(await status()));
  }
  async function select(kind) {
    for (let n = 0; n < 12 && (await status()).selected !== kind; n++) await c.press('util');
    if ((await status()).selected !== kind) throw Error('Unavailable utility ' + kind);
  }
  async function throwAt(kind, x, y) {
    await select(kind);
    const [start, end] = await page.evaluate(({ x, y }) => {
      const player = HP.game.player;
      const button = HP.input.buttons.find(b => b.id === 'util');
      const scale = HP.render.cam.zoom / 4.4;
      const dx = ((x + .5) * 48 - player.x) * scale;
      const dy = ((y + .5) * 48 - player.y) * scale;
      return [[button.x, button.y], [button.x + dx, button.y + dy]];
    }, { x, y });
    const finger = await page.touchscreen.touchStart(...start);
    await c.wait(300);
    await finger.move(...end);
    await c.wait(180);
    await finger.end();
    await c.wait(1100);
  }
  async function shadowStep() {
    const point = await page.evaluate(() => {
      const chip = HP.ui.chips.find(chip => chip.id === 'sig');
      if (HP.profile.cls !== 'ghost' || !chip || HP.game.player.sigCd > 0) return null;
      const [left, top, right, bottom] = chip.r;
      return [(left + right) / 2, (top + bottom) / 2];
    });
    if (!point) return false;
    await page.touchscreen.tap(...point);
    return true;
  }
  async function vent(x, y, destination) {
    for (let tries = 0; tries < 3; tries++) {
      await go(x, y, { act: ['VENT'], mode: destination === 'west' ? 'run' : 'sneak' });
      const crossed = await page.waitForFunction(side => {
        const p = HP.game.player;
        return !p.s2vent && (side === 'west' ? p.x < 21 * 48 : p.x > 28 * 48);
      }, { timeout: 3200 }, destination).then(() => true, () => false);
      if (crossed) return;
    }
    throw Error('Vent crossing failed at ' + x + ',' + y + ' ' + JSON.stringify(await status()));
  }
  async function prone() {
    if ((await status()).stance !== 'prone') await c.press('stance', 650);
  }
  await select('smoke');
  await go(37, 21, { act: ['RAPPEL'] });
  await page.waitForFunction(() => HP.game.player.state === 'hang', { timeout: 6000 });
  await c.press('action');
  await page.waitForFunction(() => HP.game.player.level === 2 && HP.game.player.state === 'normal', { timeout: 5000 });
  await prone();
  await go(35, 22, { act: ['TAKE'] });
  // Leave the bedroom through the shared passage to its bathroom vent.
  await throwAt('smoke', 31, 21);
  await shadowStep();
  await vent(31, 26, 'west');
  await prone();
  await go(6, 9);
  await go(4, 11);
  await go(4, 24, { act: ['LADDER DOWN'] });
  await select('pick');
  await go(7, 6);
  await c.press('util', 550);
  await go(7, 6, { act: ['GRAB'] });
  await shadowStep();
  await go(10, 12, { act: ['DUMBWAITER DOWN'] });
  await go(14, 8, { act: ['SEND EVIDENCE'] });
  await vent(18, 6, 'east');
  await go(39, 24);
  if (style === 'loud') {
    // Draw the alley sentry while the exit is close. One shot keeps an exchange
    // active for several seconds; a whole magazine may drop the only witness.
    const until = Date.now() + 24000;
    while (Date.now() < until) {
      const s = await check('alley');
      if (s.mode === 'loud') break;
      if (s.alert === 3) {
        if (s.ammo === 0) await c.press('reload');
        else if (s.lastShot > 3.2) await c.press('fire', 130);
        await c.wait(250);
      } else {
        const sentry = await page.evaluate(() => {
          const g = HP.game;
          const e = g.enemies.find(e => !e.dead && e.level === 0 && e.x > 38 * 48 && e.y < 29 * 48);
          return e ? [Math.floor(e.x / 48), Math.floor(e.y / 48)] : [35, 21];
        });
        await c.walk(...sentry, 'run', 750);
      }
    }
  }
  await go(39, 3, { mode: style === 'loud' ? 'run' : 'sneak', time: 42000 });
  await page.waitForFunction(() => HP.game.done && document.querySelector('#res-route')?.textContent, { timeout: 5000 });
  const result = await status();
  if (!result.won || result.mode !== style) throw Error('Whiteout debrief ' + JSON.stringify(result));
  return page.$eval('#res-route', el => el.textContent);
};
