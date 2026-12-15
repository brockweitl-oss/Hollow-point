'use strict';
const assert=require('node:assert/strict');
module.exports=async function simple(page){
  page.setDefaultTimeout(7000);
  await page.setViewport({width:320,height:568,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.goto(page.url().split('?')[0]+'?pace&story');
  const tap=async s=>{await page.waitForSelector(s,{visible:true});await page.tap(s)};
  await page.waitForSelector('#scr-title.on');
  for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[1366,768]]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const bad=await page.evaluate(async()=>{
      const box=document.getElementById('scr-title');
      await Promise.all(box.getAnimations().map(a=>a.finished));
      return [...box.querySelectorAll('button:not([hidden])')].filter(b=>{
        const r=b.getBoundingClientRect();
        return r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1||r.height<44||
          !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }).map(b=>b.dataset.go);
    });
    assert.deepEqual(bad,[],width+'x'+height+' home taps');
    assert.equal(await page.$$eval('#scr-title .title-lead:not([hidden])',a=>a.length),1);
    await tap('#scr-title [data-go=missions]');
    assert.equal(await page.$$eval('#mission-list button:not(:disabled)',a=>a.length),1);
    await tap('[data-list=side]');
    assert.equal(await page.$$eval('#mission-list .mission-item',a=>a.length),32);
    await tap('#scr-missions [data-go=title]');
  }
  await tap('#scr-title [data-go=safe]');
  await page.waitForSelector('#sf-body[data-tab=skills] details.future-skills');
  await tap('#scr-safe [data-go=title]');
  await tap('#scr-title [data-go=brief]');
  await tap('#cs.on #cs-alt');
  await page.waitForSelector('#scr-brief.on');
  for(const [width,height] of [[320,568],[568,320],[390,844],[844,390]]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const issues=await page.evaluate(async()=>{
      const root=document.querySelector('#scr-brief');
      await Promise.all(root.getAnimations().map(a=>a.finished));
      const items=[...root.querySelectorAll(':scope>.row button')].filter(b=>b.offsetWidth);
      if(root.scrollWidth>root.clientWidth+1)return ['horizontal overflow'];
      return items.filter(b=>{const r=b.getBoundingClientRect();return r.height<44||r.bottom>innerHeight+1||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).map(b=>b.textContent);
    });
    assert.deepEqual(issues,[],width+'x'+height+' briefing actions');
  }
  await tap('#scr-brief [data-go=missions]');
  await tap('#scr-missions [data-go=title]');
  assert.equal(await page.evaluate(()=>HP.mission().id),'tower');
  await tap('#scr-brief [data-go=play]');
  await tap('#chapter[open] button');
  await page.waitForFunction(()=>HP.game.time>.4);
  await page.evaluate(()=>{HP.snapshot();HP.game.updateSecurity(.02);HP.pause()});
  await tap('#scr-pause [data-go=title]');
  await tap('#confirm-leave[open] [value=cancel]');
  assert.equal(await page.evaluate(()=>HP.ui.screen),'pause');
  await tap('#scr-pause [data-go=title]');
  await tap('#confirm-leave[open] [value=accept]');
  await page.waitForSelector('#scr-title.on #tt-cont:not([hidden])');
  assert.equal(await page.$$eval('#scr-title .title-lead:not([hidden])',a=>a.length),1);
  await tap('#tt-cont');
  await page.waitForFunction(()=>HP.ui.screen==='play'&&HP.game.mission.id==='tower');
};