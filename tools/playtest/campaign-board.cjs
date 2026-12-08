const assert = require('node:assert/strict');

module.exports = async function campaignBoard(page) {
  for (const [width, height] of [[844, 390], [390, 844]]) {
    await page.setViewport({ width, height, deviceScaleFactor: 1, hasTouch: true });
    await page.evaluate(() => {
      HP.profile.cleared = {};
      HP.profile.best = {};
      HP.profile.chal = {};
      HP.profile.legacy = {};
      HP.profile.mission = 'tower';
      HP.go('safe');
    });
    await page.$eval('[data-sf="group:ops"]', b => b.click());
    await page.waitForSelector('#sf-body .campaign-lead .pz-contract-plan');
    const checkBoard = () => page.evaluate(() => {
      const board = document.querySelector('#sf-body');
      const lead = board.querySelector('.campaign-lead');
      const progress = board.querySelector('progress');
      const buttons = [...board.querySelectorAll('.campaign-card')];
      const rect = board.getBoundingClientRect();
      return {
        next: lead?.dataset.sf,
        objective: lead?.querySelector('.campaign-task')?.textContent,
        value: progress.value,
        max: progress.max,
        unique: new Set(buttons.map(b => b.dataset.sf)).size,
        count: buttons.length,
        fits: buttons.every(b => {
          const r = b.getBoundingClientRect();
          return r.width >= 44 && r.height >= 44 && r.left >= rect.left - 1 && r.right <= rect.right + 1;
        }),
        side: ['gala', 'grid', 'tenement'].every(id => !board.querySelector('[data-sf="op:' + id + '"]').disabled)
      };
    });
    const fresh = await checkBoard();
    assert.equal(fresh.next, 'op:tower');
    assert.ok(fresh.objective.includes(await page.evaluate(() => HP.missions.tower.objectives[0].text)));
    assert.deepEqual([fresh.value, fresh.max, fresh.unique, fresh.count, fresh.fits, fresh.side], [0, 11, 14, 14, true, true]);
    assert.ok(await page.$eval('[data-sf="op:docks"]', b => b.disabled && b.textContent.includes(HP.missions.tower.name)));
    assert.ok(await page.$eval('.campaign-lead', card => {
      const plan = card.querySelector('.pz-contract-plan').getBoundingClientRect();
      const title = card.querySelector('b').getBoundingClientRect();
      const task = card.querySelector('.campaign-task').getBoundingClientRect();
      const clear = r => r.top >= plan.bottom || r.left >= plan.right;
      return clear(title) && clear(task);
    }), 'Insertion plan overlaps the contract copy');
    await page.tap('.campaign-lead');
    await page.waitForFunction(() => HP.ui.screen === 'brief' && HP.mission().id === 'tower');
    await page.evaluate(() => {
      HP.profile.cleared = { tower: 1, gala: 1 };
      HP.profile.best = { tower: { rating: 'A', time: 122 } };
      HP.profile.legacy = { yacht: 1 };
      HP.go('safe');
    });
    await page.$eval('[data-sf="group:ops"]', b => b.click());
    assert.equal((await checkBoard()).next, 'op:docks');
    assert.equal((await checkBoard()).value, 1);
    assert.ok(await page.$eval('[data-sf="op:tower"]', b => b.textContent.includes('Replay') && b.textContent.includes('A 2:02')));
    assert.equal(await page.$eval('[data-sf="op:yacht"]', b => b.disabled), false);
    await page.focus('[data-sf="op:grid"]');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => HP.ui.screen === 'brief' && HP.mission().id === 'grid');
    await page.evaluate(() => {
      HP.profile.cleared = Object.fromEntries(HP.CAMPAIGN.map(id => [id, 1]));
      HP.go('safe');
    });
    await page.$eval('[data-sf="group:ops"]', b => b.click());
    const done = await checkBoard();
    assert.equal(done.value, done.max);
    assert.equal(done.next, undefined);
    assert.equal(done.count, 14);
  }
};
