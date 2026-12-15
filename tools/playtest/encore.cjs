const assert=require('node:assert/strict');
module.exports=async function encore(t){
  const tap=async s=>{await t.waitForSelector(s,{visible:true,timeout:7000});await t.tap(s)};
  await t.goto(t.url().split('?')[0]+'?pace');
  await t.waitForSelector('#scr-title.on');
  await t.setViewport({width:390,height:844,deviceScaleFactor:1,hasTouch:true,isMobile:true});
  await t.evaluate(()=>{
    const p=HP.profile;p.mission='tower';
    HP.letters.ids.forEach(k=>p.cleared[k]=1);HP.saveProfile();
  });
  await tap('#scr-title [data-go=missions]');await tap('[data-list=extra]');
  await tap('#mission-more button:last-child');
  await t.waitForSelector('#challenge-board[open]');
  await t.screenshot({path:require('path').join(require('os').tmpdir(),'hp-encore.png')});
  assert.equal(await t.$$eval('#challenge-board .archive',a=>a.length),14);
  await tap('#challenge-board .archive[data-case=tower]');
  await t.waitForSelector('#challenge-brief');
  await tap('#scr-brief [data-go=play]');
  await t.waitForFunction(()=>HP.game.time>.15);
  assert.deepEqual(await t.evaluate(()=>{
    HP.snapshot();HP.game.updateSecurity(.02);
    return [HP.game.stats.encore?.id,!!HP.game.cp,!!HP.load('resume',null)];
  }),['tower',false,false]);
  const clear=async stats=>t.evaluate(s=>{
    const g=HP.game;Object.assign(g.stats,s);g.done=true;HP.ui.results(true);
    return document.querySelector('#challenge-receipt').textContent;
  },stats);
  assert.match(await clear({byLift:true,shots:0}),/Medal earned/);
  const launch=async sel=>{
    await t.evaluate(()=>{HP.go('title');HP.go('missions');document.querySelector('[data-list=extra]').click();document.querySelector('#mission-more button:last-child').click()});
    await t.evaluate(q=>document.querySelector('#challenge-board '+q).click(),sel);
    await t.evaluate(()=>HP.go('play'));
  };
  await launch('.archive[data-case=docks]');
  assert.match(await t.evaluate(()=>{
    HP.game.stats.spotted=1;HP.game.updateSecurity(.01);HP.game.updateSecurity(.01);
    if(HP.ui.feed.filter(f=>f.s.includes('Challenge missed')).length!==1)throw Error('Expected a single missed goal notice');
    HP.pause();
    const text=document.getElementById('challenge-pause').textContent;
    HP.go('resume');return text;
  }),/Missed .*Stay unseen/);
  assert.match(await clear({letter:true,spotted:1}),/Missed goal/);
  assert.equal(await t.evaluate(()=>HP.encore.medals()),1);
  for(const id of ['docks','audit']){
    await launch('.archive[data-case='+id+']');
    assert.match(await clear({letter:true,ride:'ride',spotted:0,alarms:0}),/Medal earned/);
  }
  await launch('.today');
  assert.match(await clear({ride:'Ride',byLift:true,letter:true,alarms:0,wsUses:0,shots:0}),/Daily complete/);
  await t.reload();await t.waitForSelector('#scr-title.on');
  assert.deepEqual(await t.evaluate(()=>[HP.encore.medals(),HP.profile.cos.owned.ember,!!HP.profile.encore.daily]),[3,1,true]);
  await t.evaluate(()=>{HP.profile.mission='tower';HP.go('play');HP.snapshot();HP.game.updateSecurity(.01);});
  assert.equal(await t.evaluate(()=>HP.load('resume')?.mission),'tower');
  await t.reload();await t.waitForSelector('#scr-title.on');
  await t.evaluate(()=>{HP.go('missions');document.querySelector('[data-list=extra]').click();document.querySelector('#mission-more button:last-child').click()});
  assert.equal(await t.$('#challenge-board .archive'),null);
  assert.equal(await t.evaluate(()=>HP.load('resume')?.mission),'tower');
};