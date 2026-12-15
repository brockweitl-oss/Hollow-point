const assert = require('node:assert/strict');
const { controls } = require('./touch.cjs');
const fs = require('node:fs');
const path = require('node:path');
module.exports = async function rooms(page) {
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.reload({waitUntil:'load'});
  await page.waitForSelector('#scr-title.on');
  const touch = await controls(page);
  for (const id of ['club','hospital']) {
    const old = await page.evaluate(id => {
      HP.story.skipAll = true; HP.audio.setOn(false); HP.audio.setMusic(false); HP.ui.modeButtons();
      HP.profile.mission = id; HP.saveProfile();
      HP.game.start(HP.missions[id]);HP.snapshot();
      if(!HP.game.cp||HP.save('resume',{mission:id,cp:HP.game.cp})===false)throw Error('Practice checkpoint setup');
      HP.go('brief');
      return [HP.profile.xp,HP.profile.gold,HP.load('resume')];
    },id);
    await page.tap('#mission-options > summary');
    await page.waitForSelector('#mission-options[open] [data-rehearse="brief"]',{visible:true});
    await page.tap('#scr-brief [data-rehearse="brief"]');
    await page.waitForFunction(id => HP.game.mission?.id === id+'Room' && HP.ui.screen === 'play',{},id);
    await touch.wait(700);
    const room = await page.evaluate(id => {
      const g=HP.game, r=g.mission, source=HP.missions[id], L=g.levels[0], p=g.player;
      return {geometry:r.levels===source.levels, floor:p.level,
        walkable:L.walkable(Math.floor(p.x/48),Math.floor(p.y/48)), actors:g.enemies.map(e=>e.name),
        camera:r.cameras===source.cameras, civs:g.civs.length, at:[p.x/48,p.y/48]};
    },id);
    assert.ok(room.geometry && room.walkable && room.camera && room.floor===0, JSON.stringify(room));
    const output = process.env.HP_ROOM_SHOTS;
    if(output) {fs.mkdirSync(output,{recursive:true}); await page.screenshot({path:path.join(output,id+'-entry.png')});}
    if(id==='club') {
      assert.ok(room.civs>=3 && room.actors.includes('FLOOR CAPTAIN'));
      await touch.walk(34,14,'walk',6000);
      await touch.walk(36,13,'walk',5500);
    } else {
      assert.ok(room.actors.includes('RECORDS ORDERLY'));
      // Step into the returns runner before turning left around the end of the rack.
      for (const [x,y] of [[6,9],[6,7],[6,5]]) await touch.walk(x,y,'sneak',6500);
      await page.waitForFunction(()=>HP.game.player.ctx?.kind==='hack',{timeout:3500});
      await touch.press('action');
      await page.waitForFunction(()=>HP.game.player.ctx?.kind==='grab',{timeout:22000});
      await touch.press('action');
    }
    await page.waitForSelector('#scr-pause.on',{timeout:5000});
    const heading=await page.$eval('#pause-contract',el=>el.textContent);
    assert.match(heading,id==='club'?/Inside the VIP lounge/:/Patient list secured/);
    if(output) await page.screenshot({path:path.join(output,id+'-review.png')});
    await page.tap('#scr-pause [data-go="play"]');
    await page.waitForFunction(()=>HP.ui.screen==='play' && HP.game.time<2);
    if (id==='club') {
      // The service approach passes behind the lounge screen instead of through the guest entrance.
      for (const [x,y] of [[30,10],[35,10],[35,13],[36,13]]) await touch.walk(x,y,'sneak',8000);
      await page.waitForSelector('#scr-pause.on',{timeout:5000});
      assert.equal(await page.evaluate(()=>HP.game.stats.shots),0,'Staff route required no shots');
    } else await page.evaluate(()=>HP.pause());
    await page.tap('#ps-skiptut');
    await page.waitForFunction(id=>HP.ui.screen==='brief' && HP.mission().id===id,{},id);
    assert.deepEqual(await page.evaluate(()=>[HP.profile.xp,HP.profile.gold,HP.load('resume')]),old);
  }
};
