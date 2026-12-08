const assert = require('node:assert/strict');
const { deploy } = require('./contracts.cjs');

module.exports = async function bodyReport(page) {
  for (const variant of ['wake','interrupt','dead','retry']) {
    await deploy(page,'tower');
    const result = await page.evaluate(variant => {
      const g=HP.game, p=g.player, L=g.levels[0], T=HP.T;
      const make = (floor,x,y) => new HP.Enemy('guard',floor,x*T,y*T,null,{});
      for (let x=9; x<19; x++) for (let y=11; y<14; y++) L.set(x,y,'.');
      let victim=make(0,16.5,12.5), helper=make(0,13.5,12.5), remote=make(1,8.5,6.5);
      if (variant==='retry') {
        // Stable mission post IDs allow the real checkpoint loader to reconstruct each actor.
        const posts=g.enemies.filter(e=>e.weapon && !e.vip && !e.tag);
        [victim,helper,remote].forEach((e,i)=>{e.idx=posts[i].idx;});
      }
      remote.weapon=null; // A living unarmed guard on a different floor still hears the threat notice.
      g.enemies=[victim]; g.cams=[]; g.civs=[]; g.bodies=[];
      p.level=1; p.vanishT=999;
      const ko=variant==='wake' || variant==='retry';
      victim.kill({ko,takedown:ko,silent:true,ang:0});
      const b=g.bodies.find(b=>b.e===victim);
      g.enemies.push(helper,remote);
      L.lights.push({x:b.x,y:b.y,r:6*T,int:1,on:true,f:1,flicker:false,level:0,color:'#ffffff'});
      g.bakeLight(L);
      helper.aim=helper.ang=0;
      helper.bodyT=0; b.sT=2;
      helper.perceive(.01,L);
      if (!b.located || helper.state !== 'inspectBody') throw Error('Guard failed to see body at the lit end of the lane');
      helper.s_inspectBody(.05,L);
      if (helper.bodyCheck.elapsed !== 0 || victim.dead === false) throw Error('Guard inspected from across the room');
      let inspectedAt, wakeLabel=false;
      for (let i=0;i<300 && helper.bodyCheck?.phase!=='radio';i++) {
        g.time+=.05;
        helper.update(.05);
        g.updateSecurity(.05);
        if (helper.bodyCheck?.phase === 'wake') wakeLabel ||= HP.contactFeedback.label(helper)==='WAKING GUARD';
      }
      inspectedAt=HP.dist(helper.x,helper.y,b.x,b.y);
      if (helper.bodyCheck?.phase!=='radio' || inspectedAt >= 40) throw Error('Guard never reached the body and called');
      if (variant==='retry') {
        const ids=[victim.idx,helper.idx,remote.idx];
        HP.snapshot(); HP.go('checkpoint');
        [victim,helper,remote]=ids.map(id=>g.enemies.find(e=>e.idx===id));
        if (helper?.bodyCheck?.phase!=='radio' || victim.dead) throw Error('Pending report after revival was lost on retry');
        g.player.vanishT=999;
      }
      const before=!!g.stats.threatReported, otherKnew=!!remote.gknow;
      if (variant==='interrupt') helper.kill({ko:true,takedown:true,silent:true,ang:0});
      for (let i=0;i<38;i++) { g.time+=.05; helper.update(.05); g.updateSecurity(.05); }
      return { observed:!!g.stats.bodyDiscovered, foundKO:!!g.stats.foundKO, foundDead:!!g.stats.foundDead,
        wakeLabel, awake:!victim.dead, before, after:!!g.stats.threatReported,
        remoteAlert:remote.hostileT>0, remoteKnows:otherKnew || !!remote.gknow,
        report:g.rt.history.some(h=>h.kind==='body-report'), alarms:g.stats.alarms };
    },variant);
    const ko = variant==='wake' || variant==='retry';
    assert.deepEqual(result,{
      observed:true, foundKO:ko,foundDead:!ko,
      wakeLabel:ko,awake:ko,before:false,after:variant!=='interrupt',
      remoteAlert:variant!=='interrupt',remoteKnows:false,report:variant!=='interrupt',alarms:0
    },variant);
  }
  await deploy(page,'club');
  const sightings = await page.evaluate(() => {
    const g=HP.game, p=g.player, civilian=g.civs[0], L=g.levels[civilian.level];
    const guard=new HP.Enemy('guard',civilian.level,civilian.x,civilian.y,null,{});
    const other=new HP.Enemy('guard',civilian.level,civilian.x+HP.T*2,civilian.y,null,{});
    g.enemies=[]; g.bodies=[]; g.civs=[civilian]; g.cams=[];
    p.vanishT=999;
    guard.kill({ko:true,takedown:true,silent:true,ang:0});
    g.enemies=[guard];
    // The civilian's own update observes an unconscious guard without a radio call.
    civilian.state='calm';
    g.updateSecurity(.05);
    const ko=!!g.stats.foundKO, deadBefore=!!g.stats.foundDead;
    other.kill({silent:true,ang:0});
    const body=g.bodies.find(b=>b.e===other);
    const camera={x:other.x-10,y:other.y,level:body.level,ang:0,base:0,sweep:0,det:0,loop:0,t:0,n:1};
    g.cams=[camera];
    L.lights.push({x:body.x,y:body.y,r:6*HP.T,int:1,on:true,f:1,level:body.level,color:'#ffffff'});
    g.bakeLight(L);
    for(let i=0;i<3;i++) {camera.bodyT=0;g.updateSecurity(.02);}
    return {ko,deadBefore,deadAfter:!!g.stats.foundDead,called:!!g.stats.threatReported};
  });
  assert.deepEqual(sightings,{ko:true,deadBefore:false,deadAfter:true,called:false});

};
