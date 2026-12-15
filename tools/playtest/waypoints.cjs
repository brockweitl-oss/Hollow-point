'use strict';
const assert = require('node:assert/strict');
module.exports = async function waypoints(page) {
  const tap = async (selector,x,y) => {
    await page.$eval(selector,el=>el.scrollIntoView({block:'center'}));
    const rect = await page.$eval(selector,el=>el.getBoundingClientRect().toJSON());
    await page.touchscreen.tap(rect.x+x*rect.width,rect.y+y*rect.height);
  };
  await page.tap('#scr-title [data-go=brief]');
  await page.tap('[data-info=map]');
  await page.waitForSelector('#br-plan #rt-map',{visible:true});
  await page.$eval('#scr-brief',el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  const stored = () => page.evaluate(()=>HP.profile.mapNotes?.['tower/1']?.length||0);
  for (const x of [.3,.5,.7,.9]) await tap('#rt-map',x,.48);
  assert.equal(await stored(),3,'cap the route at three pins');
  await tap('#rt-map',.5,.48);
  assert.equal(await stored(),2);
  await page.tap('#scr-brief [data-go=play]');
  await page.waitForFunction(()=>HP.ui.screen==='play');
  assert.deepEqual(await page.evaluate(()=>HP.game.notes.map(list=>list.length)),[0,2]);
  await page.evaluate(()=>HP.go('map'));
  await page.$eval('#scr-map',el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  await tap('#map-cv',.7,.48);
  assert.equal(await stored(),1,'map and briefing must agree on the same coordinates');
  await page.evaluate(()=>HP.go('back'));
  const advanced = await page.evaluate(()=>{
    const G = HP.game,p = G.player;
    G.notes[p.level][0] = {x:p.x,y:p.y};
    HP.waypoints.advance();
    HP.snapshot();
    HP.go('checkpoint');
    return G.notes[p.level].length;
  });
  assert.equal(advanced,0,'do not restore visited pins when resuming');
  assert.equal(await stored(),1,'keep the original plan for replay');
};
