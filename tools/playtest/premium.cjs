'use strict';
const assert=require('node:assert/strict');
const {controls}=require('./touch.cjs');
// Deterministic checkpoints and movement setup. Menus and activations use touch input.
module.exports=async function premium(page){
  page.setDefaultTimeout(11000);
  await page.goto(page.url().split('?')[0]+'?pace&story');
  const tap=async sel=>{await page.waitForSelector(sel,{visible:true});await page.tap(sel);};
  await tap('#scr-title.on [data-go=brief]');
  await tap('#cs.on #cs-skip');
  await page.waitForFunction(()=>HP.story.tut.on && HP.story.tut.i===0);
  assert.ok(await page.evaluate(()=>HP.wraith.hideButton({id:'stance'},HP.game.player)),'Crouch is introduced in the second step');
  const c=await controls(page);
  await page.evaluate(()=>{
    if(!HP.story.tut.short)throw Error('Fresh career has full tutorial');
    Object.assign(HP.game.player,{x:3.5*48,y:4.5*48});HP.story.tut.S.spr=true;
  });
  await page.waitForFunction(()=>HP.story.tut.i===1);
  await page.evaluate(()=>Object.assign(HP.game.player,{x:10.5*48,y:5.5*48,stance:'crouch'})&&true);
  await page.waitForFunction(()=>HP.game.player.ctx?.kind==='timecard');
  await c.press('action');
  await tap('#cs.on #cs-skip');
  await tap('#scr-brief.on [data-go=play]');
  await tap('#chapter[open] button');
  await page.waitForFunction(()=>HP.ui.screen==='play'&&HP.ui.chips?.some(q=>q.id==='wraith'));
  const point=await page.evaluate(()=>{
    const G=HP.game, s=G.stats, p=G.player;
    if(s.fieldKit!=='standard'||HP.wraith.activate())throw Error('Wraith available before charged');
    HP.opt.vSfx=0;HP.opt.vVoice=.7;HP.audio.applyVol();
    if(Math.abs(HP.audio.speechLevel()-.7)>.001)throw Error('Speech lost with effects muted');
    s.wsCharge=0;s.wsTravel=0;G.alert=0;p.an.groundSpeed=50;
    for(let i=0;i<200;i++)HP.wraith.tick(.1,.1);
    if(s.wsCharge!==60)throw Error('Travel cap '+s.wsCharge);
    G.obj.drive.done=true;HP.wraith.tick(.05,.05);
    if(s.wsCharge!==100)throw Error('Objective charge '+s.wsCharge);
    const [x,y,r,b]=HP.ui.chips.find(q=>q.id==='wraith').r;
    return {x:(x+r)/2,y:(y+b)/2};
  });
  await page.touchscreen.tap(point.x,point.y);
  assert.ok(await page.evaluate(()=>HP.wraith.active()&&!HP.wraith.activate()),'Tap Wraith');
  await page.evaluate(()=>{
    const G=HP.game, p=G.player,s=G.stats,W=HP.wraith;
    p.vis=1;W.tick(.1,.1);if(p.vis!==.55)throw Error('Veil');
    W.tick(6,6);if(W.active())throw Error('Duration');
    s.wsCharge=100;s.fieldKit='runner';
    if(!W.activate()||W.speed()!==1.35)throw Error('Rush');
    W.tick(6,6);s.wsCharge=100;s.fieldKit='anchor';p.hp=10;
    if(!W.activate())throw Error('Mend');
    W.tick(6,6);if(p.hp!==34)throw Error('Recovery '+p.hp);
    const C=HP.careers,id=C.active(), count=C.list().length;
    let invalid=false;
    try{C.importCode('HP1.e30=');}catch{invalid=true;}
    const code='HP1.'+btoa(unescape(encodeURIComponent(JSON.stringify({hp_profile:JSON.stringify(HP.profile)}))));
    C.importCode(code);
    if(!invalid||C.active()!==id||C.list().length!==count+1) throw Error('Import isolation');
    HP.story.skipAll=true;
    const deploy=m=>{HP.go('title');HP.profile.mission=m;HP.go('play');if(G.mission.id!==m)throw Error('Failed deploy '+m);};
    deploy('tenement');
    for(const k of ['ledger','tape','kell'])G.obj[k].done=true;
    G.updateSecurity(.05);
    if(!G.te.inCustody)throw Error('Missing custody before retry');
    HP.snapshot();HP.go('checkpoint');G.updateSecurity(.05);
    if(!G.te.inCustody)throw Error('Lost custody on retry');
    for(const id of ['ns_ferry','ns_air']){
      deploy(id);
      if(id==='ns_air'){
        const event=G.mission.events.find(e=>e.on==='obj:air');
        for(const k of ['verify','release','air'])if(G.obj[k])G.obj[k].done=true;
        G.dir.timer={t:event.timer,text:event.text,fail:event.fail};
      }
      G.updateSecurity(.05);HP.snapshot();
      if(!G.cp.timer||!G.enemies.length)throw Error(id+' setup');
      HP.go('checkpoint');
      if(G.enemies.some(e=>e.state==='search'))throw Error(id+' resumed with a search');
    }
  });
};
