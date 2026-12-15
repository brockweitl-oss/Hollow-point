const assert = require('node:assert/strict');

module.exports = async function storyReader(page) {
  const title = '#scr-title.on';
  const archive = '#scr-story.on';
  const open = async () => {
    await page.tap(title+' [data-go="missions"]');
    await page.tap('[data-list="extra"]');
    await page.tap('#mission-more [data-go="story"]');
  };
  const leave = async () => {
    await page.tap(archive+' [data-go="storyback"]');
    await page.tap('#scr-missions.on [data-go="title"]');
  };
  await open();
  const locked = await page.$$eval('#st-body [data-story]', links => links.map(link => link.dataset.story));
  assert.deepEqual(locked, ['play:prologue'], 'new profiles should only have the playable tutorial');
  await leave();

  // An older profile has a completed contract but predates its cutscenes.
  await page.evaluate(() => {
    HP.profile.cleared = { grid: 1 };
    HP.profile.story = { pro: 1, seen: {} };
    HP.profile.mission = 'grid';
    HP.saveProfile();
  });
  await page.reload();
  await page.waitForSelector(title, { visible: true });
  for (const [width, height] of [[390,844], [844,390]]) {
    await page.setViewport({ width, height, hasTouch: true, deviceScaleFactor: 1 });
    await open();
    const opener = '#st-body [data-story="pre:grid"]';
    await page.tap(opener);
    await page.waitForSelector('#cs.on #cs-hint', { visible: true });
    for (let panel = 1; panel <= 3; panel++) {
      assert.equal(await page.$eval('#cs-n', n => n.textContent), panel + ' / 3');
      const fits = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('#cs-page .on')].pop();
        const box = e => e.getBoundingClientRect();
        const p = box(panel), words = box(panel.querySelector('.cs-cap,.cs-say'));
        const next = box(document.querySelector('#cs-hint')), header = box(document.querySelector('#cs-bar'));
        return words.top >= p.top && words.bottom <= p.bottom && words.bottom <= next.top &&
          next.bottom <= innerHeight && header.right <= box(document.querySelector('#cs-btns')).left;
      });
      assert.ok(fits, 'caption and reader controls must fit at ' + width + 'x' + height);
      await page.waitForFunction(() => performance.now() - HP.story.cs.tRev >= 270);
      await page.tap('#cs-hint');
    }
    assert.equal(await page.$eval(opener, el => document.activeElement === el), true);
    await page.tap('#st-body [data-story="post:grid"]');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'cs-skip');
    await page.keyboard.press('Enter');
    assert.equal(await page.$('#cs.on'), null);
    await leave();
  }

  // Replaying the playable prologue must leave another mission's saved checkpoint available.
  const checkpoint = await page.evaluate(() => {
    HP.game.start(HP.missions.grid);
    HP.snapshot();
    const saved={mission:'grid',cp:HP.game.cp};
    if(!saved.cp||HP.save('resume',saved)===false)throw Error('Could not create a real story checkpoint');
    return HP.load('resume',null);
  });
  assert.equal(checkpoint.mission,'grid');
  await open();
  await page.$eval('#st-body [data-story="play:prologue"]', el => el.closest('details').open = true);
  await page.tap('#st-body [data-story="play:prologue"]');
  await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.mission.id === 'prologue');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#scr-pause.on #ps-skiptut', { visible: true });
  await page.tap('#ps-skiptut');
  await page.waitForSelector(title, { visible: true });
  assert.deepEqual(await page.evaluate(() => HP.load('resume', null)), checkpoint);
  assert.equal(await page.evaluate(() => HP.load('profile', {}).mission), 'grid');

  await page.evaluate(() => { HP.save('resume',null); HP.story.skipAll = false; HP.go('title'); });
  await page.tap(title + ' [data-go="brief"]');
  await page.waitForSelector('#cs.on', { visible: true });
  assert.equal(await page.$eval('#cs-title', n => n.textContent), 'COLD ROW');
  await page.tap('#cs-skip');
  await page.waitForSelector('#scr-brief.on [data-go="play"]', { visible: true });
  assert.equal(await page.evaluate(() => HP.profile.mission), 'grid');
};
