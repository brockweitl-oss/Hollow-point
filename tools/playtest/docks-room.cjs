'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { controls } = require('./touch.cjs');

module.exports = async function docksRoom(page) {
  await page.setViewport({ width:390, height:844, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
  await page.reload({waitUntil:'load'});
  await page.waitForSelector('#scr-title.on');
  await page.evaluate(() => {
    HP.audio.setOn(false);
    HP.audio.setMusic(false);
    HP.story.skipAll = true;
    HP.profile.mission = 'docks';
    HP.go('brief');
  });
  await page.tap('#mission-options > summary');
  await page.waitForSelector('#mission-options[open] [data-rehearse="brief"]',{visible:true});
  await page.tap('#scr-brief [data-rehearse="brief"]');
  await page.waitForFunction(() => HP.game.mission?.id === 'docksRoom' && HP.ui.screen === 'play');
  const touch = await controls(page);
  const room = await page.evaluate(() => {
    const G = HP.game, m = G.mission, source = HP.missions.docks;
    return {
      floor: m.levels === source.levels,
      doors: [[50,15],[50,10],[46,13]].map(([x,y]) => m.levels[0][y][x]),
      rack: m.levels[0][10][48],
      route: m.enemies.find(e => e[1] === 'officer')?.[4],
    };
  });
  assert.equal(room.floor,true);
  assert.deepEqual(room.doors,['D','D','D']);
  assert.equal(room.rack,'#');
  assert.ok(room.route?.some(([x,y]) => x === 46 && y === 14),'dispatch officer checks the bay');
  // Hold inside the bay until the apron patrol has passed the door heading south.
  await page.waitForFunction(() => {
    const patrol = HP.game.enemies.find(e => Math.abs(e.home.x/48-52)<.1 && Math.abs(e.home.y/48-10.5)<.1);
    return !patrol || patrol.y/48 > 17.5 && Math.sin(patrol.ang) > .4;
  }, {timeout:30000});
  for (const [x,y] of [[51,15],[51,10],[49,10],[49,9],[48,9]]) {
    await touch.walk(x,y,'sneak',6500);
    const at = await page.evaluate(() => [HP.game.player.x/48, HP.game.player.y/48]);
    assert.ok(Math.hypot(at[0]-x-.5,at[1]-y-.5)<.85,'Receiving route stalled at '+at+' toward '+[x,y]);
    if (x===49 && y===10 && process.env.HP_ROOM_SHOTS) {
      fs.mkdirSync(process.env.HP_ROOM_SHOTS,{recursive:true});
      await page.screenshot({path:path.join(process.env.HP_ROOM_SHOTS,'docks-receiving.png')});
    }
  }
  await page.waitForFunction(() => HP.game.player.ctx?.kind === 'hack');
  await touch.press('action');
  await page.waitForFunction(() => HP.game.player.ctx?.kind === 'grab',{timeout:22000});
  await touch.press('action');
  await page.waitForSelector('#scr-pause.on');
  assert.match(await page.$eval('#pause-contract',el=>el.textContent),/Shipping manifest secured/);
  assert.equal(await page.evaluate(()=>HP.game.stats.shots),0);
};
