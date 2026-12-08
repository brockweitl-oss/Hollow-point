const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { deploy } = require('./contracts.cjs');

module.exports = async function bodyReport(page) {
  for (const variant of ['wake','interrupt','dead','retry']) {
    await deploy(page,'tower');
    const result = await page.evaluate(async variant => {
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
      const samples=[];
      const A=HP.anim;
      if (variant==='wake') {
        A.preload(helper.spr);
        for (let i=0; A.pending && i<500; i++) await new Promise(resolve=>setTimeout(resolve,20));
      }
      function capture(label, actor, key) {
        const canvas=document.createElement('canvas');
        canvas.width=104; canvas.height=72;
        const ctx=canvas.getContext('2d'), draws=[];
        ctx.translate(34-helper.x,38-helper.y);
        const draw=A.draw;
        A.draw=function(ctx,ch,k,f,angle,x,y,opts) {
          const drawn=draw.apply(this,arguments);
          if (drawn && !opts?.shadowOnly) draws.push({k,f});
          return drawn;
        };
        try {
          for (const e of [victim,helper]) {
            draws.length=0;
            const alpha=e.shownA;
            e.shownA=1;
            try { e.draw(ctx); } finally { e.shownA=alpha; }
            if (e===actor && !draws.some(d=>d.k===key)) throw Error(label+' missing '+key+' '+JSON.stringify(draws));
          }
        } finally { A.draw=draw; }
        if (!ctx.getImageData(0,0,104,72).data.some((v,i)=>i%4===3 && v>120)) throw Error('Empty frame '+label);
        samples.push({label,canvas});
      }
      const ko=variant==='wake' || variant==='retry';
      victim.kill({ko,takedown:ko,silent:true,ang:0,pose:ko?['f_choked',5]:null});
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
        if (variant==='wake' && helper.bodyCheck?.phase==='wake' && helper.bodyCheck.elapsed>.6 && !samples.length)
          capture('Assess',helper,'f_kneel');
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
      if (variant==='wake') capture('Wake',victim,'f_choked');
      const before=!!g.stats.threatReported, otherKnew=!!remote.gknow;
      if (variant==='interrupt') helper.kill({ko:true,takedown:true,silent:true,ang:0});
      for (let i=0;i<38;i++) {
        g.time+=.05; helper.update(.05); g.updateSecurity(.05);
        if (variant==='wake') {
          victim.update(.05);
          if(i===12) capture('Transmit',helper,'radio');
          if(i===22) capture('Rising',victim,'f_choked');
        }
      }
      let film;
      if(samples.length) {
        const strip=document.createElement('canvas');
        strip.width=samples.length*208; strip.height=164;
        const ctx=strip.getContext('2d');
        ctx.fillStyle='#454d53'; ctx.fillRect(0,0,strip.width,strip.height);
        samples.forEach(({canvas,label},i)=>{
          ctx.drawImage(canvas,i*208,0,208,144);
          ctx.fillStyle='#fff'; ctx.font='16px sans-serif'; ctx.fillText(label,i*208+12,155);
        });
        film=strip.toDataURL('image/png');
      }
      return { film, observed:!!g.stats.bodyDiscovered, foundKO:!!g.stats.foundKO, foundDead:!!g.stats.foundDead,
        wakeLabel, awake:!victim.dead, before, after:!!g.stats.threatReported,
        remoteAlert:remote.hostileT>0, remoteKnows:otherKnew || !!remote.gknow,
        report:g.rt.history.some(h=>h.kind==='body-report'), alarms:g.stats.alarms };
    },variant);
    if (result.film) {
      const dir=process.env.HP_TEST_OUTPUT || path.join(require('node:os').tmpdir(),'hollow-point-playtests');
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,'body-investigation.png'),Buffer.from(result.film.split(',')[1],'base64'));
    }
    delete result.film;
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
