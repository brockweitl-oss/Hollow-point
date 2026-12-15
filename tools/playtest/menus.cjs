const assert = require('node:assert/strict');

module.exports = async function menus(page) {
  const visible = selector => page.waitForSelector(selector, {visible: true});
  const checkScreen = async (screen, controls) => {
    await visible(screen + '.on');
    await page.$eval(screen, async el => { await Promise.all(el.getAnimations().map(a => a.finished)); });
    const dimensions = await page.$eval(screen, el => [el.scrollWidth, el.clientWidth]);
    assert.ok(dimensions[0] <= dimensions[1] + 1, screen + ' overflows horizontally');
    for (const selector of controls) {
      const box = await page.$eval(screen + ' ' + selector, el => {
        const {x, y, width, height} = el.getBoundingClientRect();
        return {x, y, width, height, w: innerWidth, h: innerHeight};
      });
      assert.ok(box.height >= 43.99 && box.width >= 43.99, selector + ' has a small tap target');
      assert.ok(box.x >= -1 && box.y >= -1 && box.x + box.width <= box.w + 1 &&
        box.y + box.height <= box.h + 1, selector + ' extends off screen');
    }
  };
  for (const {width, height} of [{width: 844, height: 390}, {width: 390, height: 844}]) {
    await page.setViewport({width, height, deviceScaleFactor: 1, hasTouch: true});
    await checkScreen('#scr-title', ['[data-go="brief"]', '[data-go="safe"]', '[data-go="training"]', '[data-go="missions"]', '[data-go="opts"]']);
    await page.tap('#scr-title [data-go="opts"]');
    await checkScreen('#scr-opts', ['[data-go="back"]']);
    assert.equal(await page.$eval('#opt-mode', el => el.selectedOptions.length), 1, 'active fire control');
    const handed = await page.$eval('#opt-lefty', el => el.getAttribute('aria-pressed'));
    await page.tap('#opt-lefty');
    assert.equal(await page.$eval('#opt-lefty', el => el.getAttribute('aria-pressed')), String(handed !== 'true'));
    await page.tap('#opt-lefty');
    await page.tap('[data-setting=Display]');
    await page.select('#opt-fps', '30');
    assert.equal(await page.evaluate(() => HP.opt.fps), 30);
    await page.select('#opt-fps', '60');
    await page.tap('[data-setting=Saves]');
    await page.tap('#scr-opts [data-go="career"]');
    await visible('#scr-career.on');
    await page.tap('#scr-career [data-go="back"]');
    await checkScreen('#scr-opts', ['[data-go="back"]']);
    await page.tap('#scr-opts [data-go="back"]');
    await page.tap('#scr-title [data-go="training"]');
    await checkScreen('#scr-training', ['#tr-exit']);
    assert.deepEqual(await page.$$eval('#tr-body button[data-train]', els => els.map(el => el.dataset.train).sort()),
      ['killhouse', 'range', ...Array.from({length:9}, (_, i) => 'tr' + (i + 1))].sort());
    assert.equal(await page.$eval('#tr-body [aria-current="step"]', el => el.dataset.train), 'tr1');
    assert.equal(await page.$eval('#tr-body progress', el => el.value), 0);
    await page.$eval('#tr-body [data-train="range"]', el => el.scrollIntoView({block:'end'}));
    await checkScreen('#scr-training', ['#tr-exit','[data-train="range"]']);
    await page.tap('#tr-exit');
  }
};
