'use strict';
const assert=require('node:assert/strict');
module.exports=async function passages(t){
  t.setDefaultTimeout(10000);
  const url=t.url().split('?')[0]+'?pace';
  await t.goto(url);await t.waitForSelector('#scr-title.on');
  const check=await t.evaluate(()=>{
 const g=HP.game,results=[];
 for(const [id,q] of Object.entries(HP.passages.points)){
  HP.profile.mission=id;g.start(HP.missions[id]);
  const p=g.player,T=HP.T,tile=o=>[o.level,Math.floor(o.x/T),Math.floor(o.y/T)],open=[tile(p)],visited=new Set();
  while(open.length){
   const [i,j,k]=open.pop(),key=[i,j,k].join();
   if(visited.has(key)||!g.levels[i].walkable(j,k))continue;
   visited.add(key);open.push([i,j-1,k],[i,j+1,k],[i,j,k-1],[i,j,k+1]);
   for(const {a,b} of g.mission.links||[]){if(key===tile(a).join())open.push(tile(b));if(key===tile(b).join())open.push(tile(a));}
  }
  Object.assign(p,{level:q.level,x:q.x,y:q.y});
  g.stats.letter=true;
  if(HP.passages.ready())throw Error('early '+id);
  for(const o of g.mission.objectives)if(o.id!=='exfil')g.obj[o.id].done=true;
  g.stats.letter=false;
  if(HP.passages.ready())throw Error('missing letter '+id);
  g.stats.letter=true;p.update(.01,.01);
  results.push([id,visited.has(tile(q).join()),p.ctx?.label,g.objective()?.id]);
 }
 return results;
});assert.equal(check.length,13);for(const [id,connected,label,objective] of check)assert.deepEqual([connected,label,objective],[true,'Ride','exfil'],id);
  await t.evaluate(()=>localStorage.clear());
  await t.goto(url);await t.waitForSelector('#scr-title.on');
  await t.evaluate(()=>{HP.story.skipAll=true;HP.profile.mission="docks";HP.profile.cleared.tower=1;HP.go('brief');HP.go('play');});
await t.waitForFunction(()=>HP.ui.screen==='play'&&HP.game.time>.2);
await t.evaluate(()=>{const g=HP.game,q=HP.passages.points.docks;g.stats.letter=true;g.obj.manifest.done=true;g.obj.kessler.done=true;Object.assign(g.player,{x:q.x-35,y:q.y,level:q.level});});
await t.waitForFunction(()=>HP.game.player.ctx?.label==='Ride');
await t.waitForFunction(()=>!!HP.anim.get('porter','u_greet'));
const touch=await require('./touch.cjs').controls(t);
await touch.press('action');await t.waitForSelector('#story-choice[open]');
assert.match(await t.$eval('#story-choice',el=>el.innerText),/time card/);
assert.ok(await t.$eval('#story-choice',n=>n.scrollHeight<=n.clientHeight+1));
  await t.tap('#story-choice button:last-child');
await t.waitForFunction(()=>HP.ui.screen==='play'&&HP.game.player.ctx?.label==='Ride');
assert.ok(await t.evaluate(()=>HP.game.stats.letter&&!HP.profile.letters?.docks));
await touch.press('action');await t.waitForSelector('#story-choice[open]');
await t.tap('#story-choice button:first-of-type');
await t.waitForSelector('#scr-result.on');
assert.deepEqual(await t.evaluate(()=>[HP.profile.passages?.docks,!!HP.profile.letters?.docks,!!HP.profile.cleared.docks]),['Night bus',false,true]);

  console.log('13 contact locations reached, early exits blocked, touch cancel and document exchange passed.');
};