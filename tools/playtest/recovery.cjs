'use strict';
const assert = require('node:assert/strict');

module.exports = async function recovery(page) {
  const reload = async () => {
    await page.reload({waitUntil:'load'});
    await page.waitForSelector('#scr-title.on');
  };
  // Fail at a named storage boundary, without depending on the number of saves
  // performed by unrelated modules. Reload discards the patched prototype.
  const fault = (key, method = 'setItem') => page.evaluate((key, method) => {
    const original = Storage.prototype[method];
    window.failureCount = 0;
    window.restoreStorage = () => { Storage.prototype[method] = original; };
    Storage.prototype[method] = function(k, ...args) {
      if (this === localStorage && k === key) {
        window.failureCount++;
        throw new DOMException('Test failure', 'QuotaExceededError');
      }
      return original.call(this, k, ...args);
    };
  }, key, method);
  const start = (legacy = false) => page.evaluate(legacy => {
    HP.story.skipAll = true;
    HP.profile.mission = 'tower';
    HP.go('play');
    const g = HP.game;
    g.player.coins = 37;
    HP.addXP(100);
    HP.snapshot();
    if (legacy) delete g.cp.delivery;
    g.updateSecurity(.01);
    HP.pause();
    HP.saveProfile();
    return localStorage.hp_resume;
  }, legacy);
  const finish = win => page.evaluate(win => {
    const g = HP.game, p = HP.profile;
    g.done = true;
    HP.ui.results(win);
    const state = JSON.stringify(p);
    HP.ui.results(win);
    if (state !== JSON.stringify(p)) throw Error('Result was applied twice');
    if (!window.failureCount) throw Error('Expected storage fault was not reached');
    return {receipt:p.lastReceipt, gold:p.gold, xp:p.xp, level:p.level, stash:p.stash,
      runs:HP.career().runs, raw:localStorage.hp_resume, journal:localStorage.hprecovery};
  }, win);
  const checkWin = async expected => {
    const actual = await page.evaluate(() => {
      const p = HP.profile;
      return {receipt:p.lastReceipt, gold:p.gold, xp:p.xp, level:p.level, stash:p.stash,
        runs:HP.career().runs, raw:localStorage.hp_resume, journal:localStorage.hprecovery};
    });
    const {journal, ...result} = expected;
    assert.deepEqual(actual, {...result, raw:'null'});
    assert.equal(await page.evaluate(() => HP.load('resume', null)), null);
  };

  for (const [key, method] of [['hp_profile'], ['hp_resume'], ['hprecovery','removeItem']]) {
    const before = await start();
    await fault(key, method);
    const expected = await finish(true);
    assert.ok(expected.journal);
    assert.equal(expected.raw, method ? 'null' : before);
    assert.equal(expected.receipt.coins, 37);
    await reload();
    await checkWin(expected);
    await reload();
    await checkWin(expected);
  }

  // A legacy checkpoint predates run IDs and has already credited field XP.
  await start(true);
  await reload();
  assert.equal(await page.evaluate(() => {
    HP.story.skipAll = true;
    HP.go('continue');
    HP.pause();
    return HP.game.delivery.xp;
  }), 0);
  await fault('hp_resume');
  const old = await finish(true);
  assert.equal(old.receipt.fieldXP, 0);
  assert.equal(await page.evaluate(() => HP.load('resume', null)), null);
  await reload();
  await checkWin(old);

  // A newer checkpoint replaces an older one even if the primary write fails.
  await start();
  await fault('hp_resume');
  assert.deepEqual(await page.evaluate(() => {
    HP.game.player.coins = 52;
    HP.snapshot();
    HP.game.updateSecurity(.01);
    return [failureCount, JSON.parse(localStorage.hp_resume).cp.coins, HP.load('resume').cp.coins];
  }), [1,37,52]);
  await reload();
  assert.deepEqual(await page.evaluate(() => {
    HP.go('continue');
    HP.pause();
    return [HP.game.player.coins, HP.game.delivery.xp, !!localStorage.hprecovery];
  }), [52,60,false]);
  await page.evaluate(() => {
    HP.game.player.coins = 61;
    HP.snapshot();
  });
  await fault('hp_resume');
  const loss = await finish(false);
  await reload();
  assert.deepEqual(await page.evaluate(() => [HP.load('resume').cp.coins, HP.profile.gold,
    HP.profile.lastReceipt.win, !!localStorage.hprecovery]), [61,loss.gold,false,false]);

  // Keep checkpoint storage blocked through a win. The result supersedes the
  // unsaved retry even when both operations fail on the same device.
  await start();
  await fault('hp_resume');
  await page.evaluate(() => {
    HP.game.player.coins = 77;
    HP.snapshot();
    HP.game.updateSecurity(.01);
    if (!failureCount) throw Error('Checkpoint fault missed');
    window.failureCount = 0;
  });
  const combined = await finish(true);
  assert.equal(combined.receipt.coins,77);
  await reload();
  await checkWin(combined);

  // Failure before staging must preserve both old keys. A manual retry only saves.
  const before = await start();
  const profile = await page.evaluate(() => localStorage.hp_profile);
  await fault('hprecovery');
  const retry = await finish(true);
  assert.equal(retry.raw, before);
  assert.equal(retry.journal, undefined);
  assert.equal(await page.evaluate(() => localStorage.hp_profile), profile);
  assert.equal(await page.evaluate(() => {
    const button = [...document.querySelectorAll('#settlement-summary button')].find(b => /retry save/i.test(b.textContent));
    button.click();
    if (button.disabled) return false;
    restoreStorage();
    button.click();
    button.click();
    return button.disabled;
  }), true);
  await reload();
  await checkWin(retry);

  // An interrupted switch cannot publish an empty career or swap the active wallet.
  await page.evaluate(() => { HP.save('zoom',1.3); HP.saveProfile(); });
  await fault('hpcareers');
  assert.deepEqual(await page.evaluate(() => {
    HP.careers.create('Interrupted');
    return [failureCount,HP.careers.list().length, HP.saveLock, HP.load('profile').gold, HP.load('zoom')];
  }), [1,1,false,retry.gold,1.3]);
  await reload();
  await checkWin(retry);
  await page.evaluate(() => { localStorage.hprecovery = '{broken'; });
  await reload();
  await checkWin(retry);
  // A failed reclaim leaves the item, balance and slot intact for another tap.
  await page.evaluate(() => {
    HP.profile.overflowSales = [{item:{id:'pistol',rar:0},amount:15,count:1}];
    HP.saveProfile();
    HP.go('safe'); HP.sfTab('armory'); HP.sfRender();
  });
  await fault('hp_profile');
  assert.deepEqual(await page.evaluate(() => {
    const p = HP.profile, n = p.stash.length, gold = p.gold;
    const click = () => document.querySelector('#sf-overflow button').click();
    click();
    const failed = [failureCount, p.stash.length-n, p.gold-gold, p.overflowSales.length];
    restoreStorage();
    click();
    return [...failed, p.stash.length-n, p.gold-gold, HP.load('profile').overflowSales.length];
  }), [1,0,0,1,1,-15,0]);
  console.log('Interrupted rewards, old and new checkpoints, retry, career rollback and malformed recovery passed.');
};
