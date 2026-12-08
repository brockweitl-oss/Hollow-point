const assert = require('node:assert/strict');
const { deploy } = require('./contracts.cjs');

module.exports = async function challengeRules(page) {
  await deploy(page, 'tower');
  const checks = await page.evaluate(() => {
    const g = HP.game;
    const rules = Object.fromEntries(HP.challenges(g.mission).map(q => [q.id, q]));
    const passes = (id, stats) => !!rules[id].ok({ ...g.stats, ...stats }, g.mission);
    return {
      untouched: passes('ghost', {}),
      combatMiss: passes('ghost', { combat: true }),
      pastCombat: ['hits', 'kills', 'takedowns', 'finishers', 'fought', 'grabs', 'civ'].map(key => passes('ghost', { [key]: 1 })),
      cleanHunter: passes('hunter', { kills: 3, shots: 5 }),
      discovered: passes('hunter', { bodyDiscovered: true }),
      alarm: passes('hunter', { alarms: 1 }),
      threeFinishers: passes('wick', { finishers: 3 }),
      threeCloseShots: passes('wick', { shots: 8, closeGunKills: 3 }),
      mixed: passes('wick', { shots: 2, closeGunKills: 1, finishers: 2 }),
      tooFew: passes('wick', { shots: 5, kills: 5, closeGunKills: 1, finishers: 1 }),
      fistsOnly: passes('wick', { takedowns: 5 }),
    };
  });
  assert.deepEqual(checks, {
    untouched: true, combatMiss: false, pastCombat: Array(7).fill(false),
    cleanHunter: true, discovered: false, alarm: false,
    threeFinishers: true, threeCloseShots: true, mixed: true, tooFew: false, fistsOnly: false,
  });

  // All four runs finish with the alarm off and the live approach back at Ghost.
  // Check the grade shown at debrief and the actual mastery mark it writes.
  async function finish(stats, route, expected, freshRun = true) {
    if (freshRun) await deploy(page, 'tower');
    await page.evaluate(({ stats, route }) => {
      const g = HP.game;
      Object.assign(g.stats, stats);
      Object.assign(g.rt, route);
      HP.profile.routes ||= {};
      HP.profile.routes.tower = {};
      HP.endMission(true);
    }, { stats, route });
    await page.waitForSelector('#scr-result.on #res-route strong');
    const grade = await page.$eval('#res-route strong', el => el.textContent);
    const saved = await page.evaluate(() => Object.keys(HP.profile.routes.tower));
    assert.match(grade, new RegExp('FINISHED AS ' + expected[1]), grade);
    assert.deepEqual(saved, [expected[0]], grade);
  }
  await finish({}, {}, ['ghost', 'GHOST'], false);
  await finish({ combat: true, kills: 1 }, { lethal: 1, le0: 1 }, ['hunter', 'HUNTER']);
  await finish({ combat: true, kills: 1, alarms: 1 }, { lethal: 1, le0: 1, alarm0: 1 }, ['loud', 'RAMPAGE']);
  await finish({ combat: true, kills: 1, bodyDiscovered: true }, { lethal: 1, le0: 1 }, ['loud', 'RAMPAGE']);

  await deploy(page, 'tower');
  const events = await page.evaluate(() => {
    const g = HP.game, p = g.player, T = HP.T;
    const spawn = (x, y) => new HP.Enemy('guard', p.level, x, y, null, { face: 0 });
    const shoot = distance => {
      const e = spawn(p.x + distance, p.y);
      e.hit({ owner: p, team: 0, w: p.w, dmg: 9999, a: 0 }, e.x, e.y);
      return e;
    };
    const near = shoot(2 * T);
    const close = g.stats.closeGunKills;
    shoot(2 * T + 1);
    const afterFar = g.stats.closeGunKills;
    const victim = spawn(p.x + 16, p.y);
    p.startTakedown(victim, false);
    p.tdShot(victim, null);
    const afterFinisher = g.stats.closeGunKills;
    const body = g.bodies.find(b => b.e === near);
    const locker = { level: p.level, x: near.x, ex: near.x, y: near.y, ey: near.y };
    g.hides.unshift(locker);
    p.x = near.x;
    p.drag = near;
    p.dropDrag();
    const afterStash = !!g.stats.bodyDiscovered;

    const L = g.levels[p.level];
    let witness;
    for (let y = 1; !witness && y < L.h - 1; y++) {
      for (let x = 1; !witness && x < L.w - 1; x++) {
        const px = (x + .5) * T, py = (y + .5) * T;
        if (L.walkable(x, y) && g.lightAt(p.level, px, py) > .3 && L.los(px - 8, py, px, py)) {
          witness = spawn(px - 8, py);
          const seen = g.bodies.find(b => b.e === victim);
          Object.assign(seen, { x: px, y: py, sT: 2 });
          witness.bodyT = 0;
          witness.perceive(.016, L);
          if (!seen.located) throw Error('Guard did not discover the visible body');
        }
      }
    }
    return { close, afterFar, afterFinisher, finishers: g.stats.finishers, combat: g.stats.combat,
      stashed: !!body.stash, afterStash, discovered: !!g.stats.bodyDiscovered };
  });
  assert.deepEqual(events, { close: 1, afterFar: 1, afterFinisher: 1, finishers: 1, combat: true,
    stashed: true, afterStash: false, discovered: true });

  await deploy(page, 'tower');
  const cameraReadings = await page.evaluate(() => {
    const g = HP.game, T = HP.T;
    // The service-day variation takes alternate cameras offline for two minutes.
    const camera = g.cams.find(c => !c.dead && c.loop <= 0), L = g.levels[camera.level];
    for (let y = 1; y < L.h - 1; y++) for (let x = 1; x < L.w - 1; x++) {
      const px = (x + .5) * T, py = (y + .5) * T;
      if (!L.walkable(x, y) || g.lightAt(camera.level, px, py) <= .3 || !L.los(px - 10, py, px, py)) continue;
      g.cams = [camera];
      Object.assign(camera, { x: px - 10, y: py, ang: 0, base: 0, sweep: 0 });
      const guard = new HP.Enemy('guard', camera.level, px, py, null, {});
      guard.kill({ ang: 0 });
      const readings = [];
      for (let i = 0; i < 3; i++) {
        camera.bodyT = 0;
        g.updateSecurity(.001);
        readings.push(!!g.stats.bodyDiscovered);
      }
      g.bodies = [];
      g.updateSecurity(.001);
      return [...readings, !!g.stats.bodyDiscovered];
    }
    throw Error('No illuminated tile for the camera observation');
  });
  assert.deepEqual(cameraReadings, [false, false, true, true]);
};
