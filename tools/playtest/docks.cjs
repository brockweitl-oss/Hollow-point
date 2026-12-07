'use strict';

const quay = [
  [7, 31],
  [8, 25],
  [8, 19],
  [12, 15],
  [13, 6],
  [14, 3],
  [39, 3],
  [40, 7],
];
// Pickup world coordinates are exact tile multiples. The walker adds half a tile.
const officeRifle = [48.5, 10.5];
const office = [
  [40, 8],
  [43, 10],
  officeRifle,
  [47, 9],
];
const route = [...quay, ...office];
const northExit = [
  [46, 10], [40, 10], [40, 4], [16, 4], [13, 7],
  [12, 15], [8, 19], [8, 25], [4, 33],
];

async function smokeAtFeet(page, c) {
  const { x, y } = await page.evaluate(() => {
    const b = HP.input.buttons.find((b) => b.id === 'util');
    return { x: b.x, y: b.y };
  });
  const finger = await page.touchscreen.touchStart(x, y);
  await c.wait(300);
  await finger.move(x - 19, y);
  await c.wait(150);
  await finger.end();
  await c.wait(250);
}
async function burst(page, c, foe) {
  // Track each tap while the target moves. A repeated tap over a HUD button can activate it.
  const info = await page.evaluate(() => {
    const p = HP.game.player;
    return { active: p.focusOn, cap: p.tagCap() };
  });
  if (!info.active) await c.press('focus', 65);
  for (let i = 0; i < Math.min(info.cap, foe.boss ? 6 : 2); i++) {
    const point = await page.evaluate((index) => {
      const p = HP.game.player;
      const e = HP.game.enemies.filter((e) => !e.dead && e.level === p.level)[index];
      if (!p.focusOn || !e || p.tags.length >= p.tagCap()) return;
      const s = HP.worldToScreen(e.x, e.y);
      for (const dx of [0, -12, 12, -22, 22])
        for (const dy of [0, -12, 12]) {
          const x = s.x + dx,
            y = s.y + dy;
          if (x < 2 || y < 2 || x > innerWidth - 2 || y > innerHeight - 2 || HP.ui.enemyAt(x, y) !== e)
            continue;
          if (
            p.tags.length &&
            HP.input.buttons.some((b) => !b.hidden && Math.hypot(x - b.x, y - b.y) < b.rr * 1.25)
          )
            continue;
          return [x, y];
        }
    }, foe.i);
    if (!point) break;
    await page.touchscreen.tap(...point);
  }
  await c.press('fire', 75);
}
module.exports = async function docks(page, c, id, style, basePlay) {
  if (style !== 'loud') return basePlay(page, c, id, style);
  const deadline = Date.now() + 1000 * Number(process.env.HP_TEST_SECONDS || 400);
  let leg = 0,
    acquired = false,
    retries = 0,
    returnViaQuay = false,
    exitLeg = 0;
  while (Date.now() < deadline) {
    const s = await page.evaluate(() => {
      const g = HP.game,
        p = g.player,
        L = g.levels[p.level];
      const enemies = g.enemies.filter((e) => !e.dead && e.level === p.level);
      const foes = enemies
        .map((e, i) => {
          const point = HP.worldToScreen(e.x, e.y);
          return {
            i,
            boss: e.tag === 'kessler',
            type: e.type,
            state: e.state,
            d: HP.dist(p.x, p.y, e.x, e.y),
            shown: e.shownA > 0.3,
            visible:
              point.x > 12 &&
              point.x < innerWidth - 12 &&
              point.y > 12 &&
              point.y < innerHeight - 12 &&
              L.los(p.x, p.y, e.x, e.y),
          };
        })
        .filter((e) => e.visible && e.type !== 'dog')
        .sort((a, b) => a.d - b.d);
      const sig = HP.ui.chips?.find((q) => q.id === 'sig')?.r;
      const boss = enemies.find((e) => e.tag === 'kessler');
      return {
        boss: boss && [Math.floor(boss.x / 48), Math.floor(boss.y / 48)],
        bossHp: boss?.hp,
        signature: sig && !(p.sigT > 0 || p.sigCd > 0) && [(sig[0] + sig[2]) / 2, (sig[1] + sig[3]) / 2],
        gas: p.util.gas,
        picks: p.util.pick,
        smokes: p.util.smoke,
        smokeCover: g.smokes?.some((n) => HP.dist(p.x, p.y, n.x, n.y) < 80),
        aim: p.target && !p.target.dead && p.target.type !== 'dog' && L.los(p.x, p.y, p.target.x, p.target.y),
        cp: !!g.cp,
        utility: p.utilSel,
        flashes: p.util.flash,
        blinded: boss?.blind,
        weapon: p.w.id,
        done: g.done,
        won: g.result,
        reason: g.failWhy,
        x: p.x / 48,
        y: p.y / 48,
        mode: g.rt.key,
        objective: g.objective()?.id,
        act: p.ctx?.kind,
        hacking: !!g.dir.hack,
        ammo: p.w.ammo,
        reserve: p.w.reserve,
        reload: p.reloadT,
        focus: p.focus,
        firing: !!p.execSeq,
        foes,
        hp: p.hp,
      };
    });
    if (process.env.HP_TRACE)
      console.log(
        '  docks',
        leg,
        s.objective,
        [s.x, s.y].map(Math.floor).join(','),
        s.mode,
        s.hp,
        s.act || '',
        s.weapon,
        s.ammo,
        s.bossHp,
        Math.floor(s.focus),
        s.utility,
      );
    if (s.done) {
      if (s.won) {
        console.log('  Docks waterfront reached with ' + retries + ' checkpoint retries');
        return;
      }
      if (!s.cp || retries >= 3) throw Error(s.reason || 'Wraith died on the pier');
      await page.waitForSelector('#res-cp', { visible: true });
      await page.tap('#res-cp');
      await page.waitForFunction(() => HP.ui.screen === 'play' && !HP.game.done);
      if (s.objective === 'exfil') {
        returnViaQuay = true;
        exitLeg = 0;
      }
      retries++;
      acquired = false;
      continue;
    }
    if (s.objective === 'exfil' && Math.hypot(s.x - 4.5, s.y - 33.5) < 1.4) {
      await c.wait(350);
      continue;
    }
    // A checkpoint can restore the same group across the direct way out. Leave by the office
    // and the north quay after a failed extraction, using cover to cross the exposed stretches.
    if (returnViaQuay && s.objective === 'exfil') {
      const underFire = s.foes.some((e) => e.state === 'combat' && e.d < 360);
      if (underFire && s.signature) {
        await page.touchscreen.tap(...s.signature);
        await c.wait(120);
      } else if (s.smokes && !s.smokeCover && underFire && s.hp < 65) {
        if (s.utility !== 'smoke') await c.press('util', 65);
        else await smokeAtFeet(page, c);
      } else {
        const [x, y] = northExit[exitLeg];
        if (exitLeg < northExit.length - 1 && Math.hypot(s.x - x - 0.5, s.y - y - 0.5) < 1) exitLeg++;
        else await c.walk(x, y, 'run', 1200);
      }
      continue;
    }
    if (s.firing || s.reload > 0) {
      await c.wait(220);
      continue;
    }
    if (s.objective === 'manifest' && s.picks && s.utility !== 'pick' && s.act !== 'grab') {
      await c.press('util', 65);
      continue;
    }
    if (s.act === 'hack' && s.utility === 'pick' && s.picks) {
      await c.press('util', 475);
      continue;
    }
    if (s.act === 'roomControl') {
      await c.press('action');
      continue;
    }
    if (s.hacking && s.smokes && !s.smokeCover) {
      if (s.utility !== 'smoke') await c.press('util', 65);
      else await smokeAtFeet(page, c);
      continue;
    }
    if (s.objective === 'manifest' && !s.hacking && ['hack', 'unlock', 'grab'].includes(s.act)) {
      await c.press('action');
      await c.wait(300);
      continue;
    }

    if (!acquired && (s.objective === 'kessler' || leg === 10) && s.x > 45 && s.y < 14) {
      if (s.weapon === 'dmr') acquired = true;
      else if (s.act === 'take') {
        await c.press('action');
        continue;
      } else {
        await c.walk(...officeRifle, 'sneak', 1300);
        continue;
      }
    }
    const foe =
      s.foes.find((e) => e.boss) ||
      ((s.hacking || s.objective === 'kessler') && s.foes.find((e) => e.state === 'combat' && e.d < 360));
    if (s.objective === 'kessler' && s.gas && s.utility !== 'gas') {
      await c.press('util', 65);
      continue;
    }
    if (s.objective === 'kessler' && s.gas && foe) {
      await c.flashAt(foe.i);
      continue;
    }
    if (s.signature && ((s.objective === 'kessler' && foe) || (s.y < 14 && s.x >= 40 && s.hp < 85))) {
      await page.touchscreen.tap(...s.signature);
      await c.wait(120);
      continue;
    }
    if (foe && s.flashes && (foe.boss ? !(s.blinded > 0) && s.focus < 15 : s.hacking && s.hp < 75)) {
      if (s.utility !== 'flash') await c.press('util', 65);
      else await c.flashAt(foe.i);
      continue;
    }
    if (foe?.shown && s.ammo && s.focus >= (foe.boss ? 15 : 65)) {
      await burst(page, c, foe);
      continue;
    }
    if (!s.ammo && s.reserve > 0) {
      await c.press('reload');
      await c.wait(500);
      continue;
    }
    if ((foe && foe.d < 430) || (s.aim && (s.hacking || s.objective === 'kessler'))) {
      await c.press('fire', 700);
      continue;
    }

    if (s.hacking) {
      await c.wait(350);
      continue;
    }

    const dest =
      s.objective === 'manifest'
        ? route[Math.min(leg, route.length - 1)]
        : s.objective === 'kessler'
          ? s.boss || [39, 20]
          : [4, 33];
    if (
      s.objective === 'manifest' &&
      leg < route.length - 1 &&
      Math.hypot(s.x - dest[0] - 0.5, s.y - dest[1] - 0.5) < 0.85
    ) {
      leg++;
      continue;
    }
    if (s.objective !== 'manifest' || leg > 5) await c.walk(...dest, 'run', 1100);
    else await c.walk(...dest, 'sneak', 1800);
  }
  throw Error('Docks controller timed out at leg ' + leg);
};
