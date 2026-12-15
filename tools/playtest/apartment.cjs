'use strict';
const assert=require('node:assert/strict');
// Synthetic positioning in disposable Chromium profiles. Real menu and save flows.
module.exports=async function apartment(t){
  t.setDefaultTimeout(11000);
  const url=t.url().split('?')[0]+'?pace';
  const boot=async()=>{await t.goto(url);await t.waitForSelector('#scr-title.on');};
  await boot();
  const routes=await t.evaluate(()=>{
    const g=HP.game, cases=[];
    for(const [id,{level,x,y}] of Object.entries(HP.letters.files)){
      HP.profile.mission=id;g.start(HP.missions[id]);
      const p=g.player,T=HP.T,tile=o=>[o.level,Math.floor(o.x/T),Math.floor(o.y/T)];
      const open=[tile(p)],visited=new Set();
      while(open.length){
        const [i,j,k]=open.pop(),key=[i,j,k].join();
        if(visited.has(key)||!g.levels[i].walkable(j,k))continue;
        visited.add(key);open.push([i,j-1,k],[i,j+1,k],[i,j,k-1],[i,j,k+1]);
        for(const {a,b} of g.mission.links||[]){
          if(key===tile(a).join())open.push(tile(b));
          if(key===tile(b).join())open.push(tile(a));
        }
      }
      Object.assign(p,{level,x:(x+.5)*T,y:(y+.5)*T});p.update(.01,.01);
      if(id==='tower')for(const [u,v] of [[39,6],[17,5],[25,6]]){
        if(!visited.has([0,u,v].join()))throw Error('Disconnected room '+u+','+v);
      }
      cases.push([id,visited.has([level,x,y].join()),p.ctx?.label,g.levels[level].walkable(x,y)]);
    }
    return cases;
  });
  assert.equal(routes.length,14);
  for(const [id,path,action,walkable] of routes)assert.deepEqual([path,action,walkable],[true,'Read',true],id);
  await t.evaluate(()=>localStorage.clear());await boot();
  const launch=async()=>{
    await t.evaluate(()=>{HP.profile.mission='tower';HP.story.skipAll=true;HP.go('brief');HP.go('play');});
    await t.waitForFunction(()=>HP.ui.screen==='play'&&HP.game.time>.2);
  };
  const visit=async(x,y,expected)=>{
    const label=await t.evaluate((x,y)=>{
      const g=HP.game,p=g.player;
      Object.assign(p,{level:0,x:x*48,y:y*48});p.update(.01,.01);
      const label=p.ctx?.label;
      HP.input.pressed.action=true;p.update(.01,.01);delete HP.input.pressed.action;
      return label;
    },x,y);
    assert.equal(label,expected);
  };
  const choose=async i=>t.evaluate(i=>document.querySelectorAll('#story-choice[open] button')[i].click(),i);
  const tap=async s=>{await t.waitForSelector(s,{visible:true});await t.tap(s);};
  const station=async n=>{await tap('#loft button:nth-child('+n+')');await t.waitForSelector('#story-choice[open]');};
  await launch();
  const touch=await require('./touch.cjs').controls(t);
  await t.evaluate(()=>Object.assign(HP.game.player,{level:0,x:26.5*48,y:18.5*48}));
  await touch.walk(26,21,'walk',5500);
  await touch.walk(28,22,'walk',5500);
  assert.equal(await t.evaluate(()=>HP.game.player.onPlat),true);
  await t.waitForFunction(()=>HP.game.player.ctx?.label==='Read');
  await touch.press('action');
  await tap('#story-choice[open] button:last-child');
  await t.evaluate(()=>HP.endMission(false));
  await t.waitForSelector('#scr-result.on');
  assert.equal(await t.evaluate(()=>HP.letters.count()),0);
  await boot();await launch();
  await visit(28.5,22.5,'Read');await choose(0);
  await visit(39,6.5,'Listen');await choose(0);
  await visit(25.5,6.1,'Talk');await choose(0);
  await t.evaluate(()=>{
    const g=HP.game;
    if(g.obj.drive.done)throw Error('Early drive');
    g.dir.unlocked.drive=true;
  });
  await visit(7.5,14.5,'GRAB');
  await t.evaluate(()=>{
    HP.snapshot();const g=HP.game;
    if(!g.cp.stats.letter||!g.cp.stats.liftPass||!g.cp.stats.reel)throw Error('Missing checkpoint fields');
    HP.save('resume',{mission:'tower',cp:g.cp});
  });
  await boot();await tap('#tt-cont');
  await t.waitForFunction(()=>HP.ui.screen==='play'&&HP.game.time>.2);
  await t.evaluate(()=>{HP.story.skipAll=true;});
  await visit(17.5,5.5,'Leave');await choose(1);
  assert.equal(await t.evaluate(()=>HP.letters.count()),0);
  await visit(17.5,5.5,'Leave');await choose(0);
  await t.waitForSelector('#scr-result.on');
  assert.deepEqual(await t.evaluate(()=>{
    const p=HP.profile;return [p.letters.tower,p.rosa,p.lift,p.reel,p.slip.signed,p.mission];
  }),[1,'protected',true,true,false,'docks']);
  await t.evaluate(()=>HP.go('safe'));
  await tap('#home-link');await station(4);await choose(0);await choose(0);
  assert.equal(await t.evaluate(()=>HP.profile.contact),'rosa');
  await t.setViewport({width:320,height:650,hasTouch:true});
  await station(3);
  assert.match(await t.$eval('#story-choice',e=>e.textContent),/Piano score/);
  await t.evaluate(()=>document.querySelector('#story-choice button:last-child').click());
  await station(5);
  assert.match(await t.$eval('#story-choice',e=>e.textContent),/union/);await choose(0);
  await t.evaluate(()=>HP.profile.letters.hospital=1);
  await station(3);await choose(0);await choose(2);await choose(0);
  assert.equal(await t.evaluate(()=>HP.profile.refuge),'survival');
  await t.evaluate(()=>document.querySelector('#story-choice button:last-child').click());
  await t.evaluate(()=>{HP.profile.mission='docks';HP.go('brief');HP.go('play');});
  await t.waitForFunction(()=>HP.game.mission.id==='docks'&&HP.game.time>.12);
  assert.ok(await t.evaluate(()=>HP.game.stats.wsCharge>=20));
  assert.equal(await t.evaluate(()=>{
    const g=HP.game,p=g.player;
    const before=p.hp=p.maxHp-35;
    g.obj.manifest.done=true;
    HP.wraith.tick(.02,.02);HP.wraith.tick(.02,.02);
    return p.hp-before;
  }),15);
  await boot();
  // Simulate completion, and check each decision separately before switching careers.
  await t.evaluate(()=>{
    const p=HP.profile;HP.letters.ids.forEach(k=>p.cleared[k]=1);
    p.letters.tenement=1;HP.saveProfile();HP.go('safe');
  });
  await tap('#home-link');
  for(const [index,key] of [[1,'name'],[2,'quiet'],[0,'reunion']]){
    await t.evaluate(()=>delete HP.profile.finale);
    await station(4);await choose(index);await choose(0);
    assert.equal(await t.evaluate(()=>HP.profile.finale),key);await choose(0);
  }
  const old=await t.evaluate(()=>[HP.careers.active(),HP.profile.gold,HP.profile.level,HP.profile.stash.length]);
  await station(6);await choose(0);await choose(0);
  await Promise.all([t.waitForNavigation(),choose(0)]);await t.waitForSelector('#scr-title.on');
  assert.deepEqual(await t.evaluate(()=>[HP.profile.gold,HP.profile.level,HP.profile.stash.length]),old.slice(1));
  assert.deepEqual(await t.evaluate(()=>[HP.profile.plus,HP.letters.count(),HP.profile.cleared,HP.pace.next(),HP.careers.list().length]),[1,0,{},'tower',2]);
  await Promise.all([t.waitForNavigation(),t.evaluate(id=>HP.careers.switchTo(id),old[0])]);
  await t.waitForSelector('#scr-title.on');
  assert.deepEqual(await t.evaluate(()=>[HP.profile.finale,HP.letters.count(),HP.letters.complete()]),['reunion',3,true]);
  console.log('14 evidence routes, loss, checkpoint, lift, phone help, apartment, three endings and separate NG+ save passed.');
};
