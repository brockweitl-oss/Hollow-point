'use strict';
const assert = require('node:assert/strict');

module.exports = async function accessibility(page) {
  page.setDefaultTimeout(7000);
  const viewport = (width,height) => page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const focus = async selector => {
    const active = await page.evaluate(() => document.activeElement.outerHTML.slice(0,150));
    assert.ok(await page.$(selector+':focus'), 'Expected focus on '+selector+', got '+active);
  };
  const press = key => page.keyboard.press(key);
  const check = async selector => {
    await page.waitForSelector(selector,{visible:true});
    const issues = await page.$eval(selector,async root => {
      await Promise.allSettled(root.getAnimations().map(a=>a.finished));
      const bad = [];
      for(const el of [root,...root.querySelectorAll('button,summary,input,select,#ox-body,.ox-r,.row')]){
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (el.scrollWidth>el.clientWidth+1 || r.left < -1 || r.right>innerWidth+1 ||
            (el.matches('button,summary,input,select') && Math.min(r.width,r.height)<43.9))
          bad.push([el.id||el.outerHTML.slice(0,70),r.width,r.height]);
      }
      return bad;
    });
    assert.deepEqual(issues,[],selector);
  };
  await viewport(320,568);
  await check('#scr-title.on');
  await page.focus('#scr-title [data-go=opts]');
  await press('Enter');
  await focus('[data-setting=Controls]');
  await press('Tab');
  await focus('[data-setting=Sound]');
  await press('Space');
  const sound='#ox-body [data-snd]';
  const state=()=>page.$eval(sound,b=>b.getAttribute('aria-pressed'));
  const before=await state();
  await page.tap(sound);
  assert.equal(await state(),String(before!=='true'));
  await page.tap(sound);
  await page.tap('[data-setting=Display]');
  await page.focus('#opt-flash');
  await press('Home');
  assert.equal(await page.evaluate(()=>HP.opt.flash),0);
  await page.focus('#opt-text');
  await press('End');
  assert.equal(await page.evaluate(()=>HP.load('opt',{}).text),1.3);
  for(const [w,h] of [[320,568],[568,320]]){
    await viewport(w,h);
    for(const name of ['Display','Saves','Sound','Controls']){
      await page.tap('[data-setting='+name+']');
      await check('#scr-opts.on');
    }
  }
  await viewport(320,568);
  await page.tap('#ox-body [data-go=layout]');
  await focus('#lay-bar [data-go=back]');
  const fire='#lay-stage [data-control=fire]';
  await page.focus(fire);
  const x=()=>page.$eval(fire,b=>b.getBoundingClientRect().x);
  const start=await x();
  await press('ArrowLeft');
  await focus(fire);
  assert.ok(await x()<start-1);
  await press('Escape');
  await focus('#ox-body [data-go=layout]');
  await page.tap('[data-setting=Saves]');
  await page.tap('#ox-body [data-go=career]');
  await press('Escape');
  await focus('#ox-body [data-go=career]');
  await press('Escape');
  await focus('#scr-title [data-go=opts]');
  await check('#scr-title.on');
  await page.tap('#scr-title [data-go=missions]');
  await focus('[data-list=main]');
  await press('Escape');
  await focus('#scr-title [data-go=missions]');
  await page.evaluate(()=>{HP.story.skipAll=true;HP.go('brief')});
  await check('#scr-brief.on');
  await focus('[data-info=goals]');
  await press('Escape');
  await page.waitForSelector('#scr-title.on');
};
