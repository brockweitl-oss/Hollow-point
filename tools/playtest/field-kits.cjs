'use strict';
const assert = require('node:assert/strict');

module.exports = async function fieldKits(page) {
  await page.click('#scr-title [data-go="brief"]');
  await page.waitForSelector('#scr-brief.on #field-kits');
  await page.click('[data-kit="runner"]');
  await page.click('#scr-brief [data-go="play"]');
  await page.waitForFunction(() => HP.ui.screen === 'play');
  const readKit = () => page.evaluate(() => {
    const p = HP.game.player;
    return [HP.game.stats.fieldKit,p.kitSpeed,p.maxHp - p.baseKitHp, p.hp];
  });
  const baseHp = await page.evaluate(() => HP.game.player.baseKitHp);
  assert.deepEqual(await readKit(),['runner',1.15,-20,baseHp-20]);
  // Change career preference after saving, then recover the old kit from the checkpoint.
  await page.evaluate(() => {
    HP.game.player.hp = 64;
    HP.snapshot();
    HP.profile.fieldKit = 'anchor';
    HP.saveProfile();
  });
  await page.waitForFunction(() => HP.load('resume',null)?.cp?.stats?.fieldKit === 'runner');
  await page.reload({waitUntil:'load'});
  await page.waitForSelector('#scr-title.on #tt-cont',{visible:true});
  for (const [width,height] of [[320,568],[568,320],[390,844],[844,390],[1366,768]]) {
    await page.setViewport({width,height,hasTouch:true});
    const issues = await page.evaluate(async () => {
      const menu = document.querySelector('#scr-title');
      await Promise.all(menu.getAnimations().map(a=>a.finished));
      const buttons = Array.from(menu.querySelectorAll('button:not([hidden])'));
      const boxes = buttons.map(b=>b.getBoundingClientRect());
      const issues = [];
      boxes.forEach((rect,i) => {
        const key = buttons[i].dataset.go;
        if (rect.top < -1 || rect.left < -1 || rect.right > innerWidth+1 ||
            rect.bottom > innerHeight+1 || rect.height < 44) issues.push(key);
        for (let j=0;j<i;j++) {
          const b = boxes[j];
          if (rect.left < b.right && rect.right > b.left && rect.top < b.bottom && rect.bottom > b.top)
            issues.push(key + ' overlaps ' + buttons[j].dataset.go);
        }
      });
      if (!menu.querySelector('h1 img').naturalWidth) issues.push('wordmark unavailable');
      return issues;
    });
    assert.deepEqual(issues,[],width+'×'+height+' '+issues);
  }
  // Read synchronously, before normal health regeneration advances.
  const resumed = await page.evaluate(() => {
    document.querySelector('#tt-cont').click();
    const p = HP.game.player;
    return [HP.ui.screen,HP.game.stats.fieldKit,p.kitSpeed,p.maxHp - p.baseKitHp,p.hp];
  });
  assert.deepEqual(resumed,['play','runner',1.15,-20,64]);
  await page.evaluate(()=>{HP.go('title');HP.go('brief');});
  assert.equal(await page.$eval('[data-kit=anchor]',b=>b.getAttribute('aria-pressed')),'true');
  await page.click('#scr-brief [data-go=play]');
  assert.deepEqual(await readKit(),['anchor',.87,30,baseHp+30]);
  const legacy = await page.evaluate(() => {
    HP.snapshot();
    delete HP.game.cp.stats.fieldKit;
    HP.game.cp.hp = 80;
    HP.go('checkpoint');
    const p = HP.game.player;
    return [p.kitSpeed,p.maxHp,p.hp];
  });
  assert.deepEqual(legacy,[1,baseHp,80]);
};
