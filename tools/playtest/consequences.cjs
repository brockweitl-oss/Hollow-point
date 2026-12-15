'use strict';
const assert=require('node:assert/strict');
module.exports=async function consequences(t){
  t.setDefaultTimeout(15000);
  const url=t.url().split('?')[0]+'?pace';
  const boot=async()=>{await t.goto(url);await t.waitForSelector('#scr-title.on');};
  await boot();
  await t.evaluate(()=>{
    HP.story.skipAll=true;HP.profile.mission='hospital';
    HP.go('brief');HP.go('play');
  });
  await t.waitForFunction(()=>HP.ui.screen==='play'&&HP.game.time>.15);
  await t.evaluate(()=>{
    const g=HP.game,p=g.player,{x,y,level}=HP.passages.points.hospital;
    Object.assign(p,{level,x,y});p.update(.01,.01);
    HP.input.pressed.action=true;p.update(.01,.01);
  });
  await t.waitForSelector('#story-choice[open]');
  assert.ok(await t.$eval('#story-choice',n=>n.scrollWidth<=n.clientWidth+1&&n.querySelector('button').getBoundingClientRect().bottom<=n.getBoundingClientRect().bottom),'Badge choice should be visible');
  await t.tap('#story-choice button:first-of-type');
  await t.evaluate(()=>{
    HP.snapshot();HP.save('resume',{mission:'hospital',cp:HP.game.cp});
  });
  await boot();await t.tap('#tt-cont');
  await t.waitForFunction(()=>HP.ui.screen==='play'&&HP.game.time>.2);
  assert.ok(await t.evaluate(()=>{
    const s=HP.game.stats;
    return s.badge==='safe'&&s.staffLeft>0&&s.staffLeft<=30&&!HP.profile.badges?.hospital;
  }),'Resume badge and remaining time');
  await t.evaluate(()=>localStorage.clear());await boot();
  const result=await t.evaluate(()=>{
    const g=HP.game,P=HP.profile,A=HP.passages;
    HP.story.skipAll=true;
    function start(id){
      P.mission=id;g.start(HP.missions[id]);
      const {level,x,y}=A.points[id];
      Object.assign(g.player,{level,x,y});
      g.player.update(.01,.01);
    }
    function talk(i){
      const p=g.player;
      if(p.ctx?.label!=='Talk')throw Error(g.mission.id+' missing Talk');
      HP.input.pressed.action=true;p.update(.01,.01);
      document.querySelectorAll('#story-choice[open] button')[i].click();
    }
    function finish(win){
      if(win)for(const o of g.mission.objectives)g.obj[o.id].done=true;
      g.done=true;HP.ui.results(win);
    }
    start('hospital');talk(2);
    if(g.stats.badge)throw Error('Cancel saved a choice');
    g.player.update(.01,.01);talk(0);
    const p=g.player;p.vis=1;A.updateCover(p,.1);
    if(p.vis!==.45)throw Error('Missing cover');
    p.sprinting=true;p.vis=1;A.updateCover(p,.1);
    if(p.vis!==1)throw Error('Sprint kept cover');
    HP.snapshot();g.stats.spotted++;A.updateCover(p,.1);
    if(g.cp.stats.badge!=='safe'||g.stats.badge!=='lost')throw Error('Checkpoint changed');
    finish(false);
    if(P.badges?.hospital)throw Error('Failure saved a choice');
    start('hospital');talk(0);finish(true);
    start('villa');talk(0);g.stats.spotted++;A.updateCover(g.player,.1);finish(true);
    start('gala');talk(1);finish(true);
    start('grid');
    if(!(g.stats.staffLeft>44))throw Error('Missing staff cover');
    talk(1);finish(true);
    return P.badges;
  });
  assert.deepEqual(result,{hospital:'safe',villa:'lost',gala:'family',grid:'family'});
  await boot();
  await t.evaluate(()=>{
    const g=HP.game,P=HP.profile,A=HP.passages;
    HP.story.skipAll=true;
    for(const id of ['hospital','yacht','casino']){
      P.mission=id;g.start(HP.missions[id]);
      if(A.meeting()||A.ready())throw Error('Replay or early exit');
      for(const o of g.mission.objectives)if(o.id!=='exfil')g.obj[o.id].done=true;
      if(!!A.ready()!==(id==='casino'))throw Error('Wrong ride '+id);
    }
    g.stats.letter=true;A.talk();
    document.querySelector('#story-choice button').click();
  });
  await t.waitForSelector('#scr-result.on');
  assert.deepEqual(await t.evaluate(()=>[HP.profile.letters?.casino,HP.profile.passages?.casino]),[1,'Valet car']);
  await t.evaluate(()=>{
    const g=HP.game,P=HP.profile;
    P.mission='tenement';g.start(HP.missions.tenement);
    g.player.update(.01,.01);
    if(!(g.stats.staffLeft>44))throw Error('Missing Whiteout cover');
    for(const key of ['down','ledger','tape','kell'])g.obj[key].done=true;
    g.updateSecurity(.01);
    if(!g.te.inCustody)throw Error('No custody');
    HP.letters.ids.forEach(id=>P.cleared[id]=1);
    g.obj.exfil.done=true;g.done=true;HP.ui.results(true);
  });
  await boot();
  await t.setViewport({width:320,height:650,hasTouch:true});
  const phone=async()=>{
    await t.evaluate(()=>{HP.go('safe');document.querySelector('#home-link').click();});
    await t.tap('#loft button:nth-child(4)');
    await t.waitForSelector('#story-choice[open]');
  };
  await phone();
  await t.evaluate(()=>{
    [...document.querySelectorAll('#story-choice button')].find(b=>b.textContent==='Let the families testify').click();
    document.querySelector('#story-choice button').click();
  });
  await boot();await phone();
  const text=await t.$eval('#story-choice',n=>n.innerText);
  for(const part of ['Twelve chairs','May kept','Miri had to leave','The bus took','May met the van','Kell is in custody'])assert.ok(text.includes(part),part);
  console.log('Four staff choices, failure, checkpoint, cover, ride, custody and saved hearing passed.');
};
