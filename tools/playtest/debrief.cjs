const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');

module.exports = async function debrief(page) {
  const dir = path.join(process.env.HP_TEST_OUTPUT || path.join(os.tmpdir(), 'hollow-point-playtests'), 'debrief');
  await fs.mkdir(dir, {recursive: true});
  await page.tap('#scr-title [data-go="brief"]');
  await page.waitForSelector('#scr-brief.on');
  await page.tap('.brief-controls summary');
  assert.ok(await page.$eval('.brief-controls', el => el.open));
  await page.tap('#scr-brief [data-go="play"]');
  await page.evaluate(() => {
    const g=HP.game;
    g.time=12;
    HP.witnessEvent('camera','A camera recognized Wraith',g.player);
    HP.endMission(true);
  });
  await page.waitForSelector('#scr-result.on #res-route strong');
  assert.match(await page.$eval('#room-turning-point', el=>el.innerText),/0:12.*camera recognized Wraith.*sweep/i);
  assert.equal(await page.$eval('#res-title', el => el.textContent), 'Contract complete');
  assert.match(await page.$eval('#res-stats', el => el.innerText), /No shots/);
  await page.evaluate(() => Promise.all(document.getElementById('scr-result').getAnimations()
    .map(animation => animation.finished)));
  for (const [width, height] of [[844,390], [390,844]]) {
    await page.setViewport({width, height, hasTouch: true, deviceScaleFactor: 1});
    await page.evaluate(() => document.getElementById('res-report').scrollTop = 0);
    await page.screenshot({path: path.join(dir, width + '.png')});
    const layout = await page.evaluate(() => {
      const report = document.getElementById('res-report');
      const footer = document.getElementById('res-actions').getBoundingClientRect();
      const buttons = Array.from(document.querySelectorAll('#res-actions button')).filter(b => b.offsetWidth);
      return report.getBoundingClientRect().bottom <= footer.top + 1 && report.scrollWidth <= report.clientWidth + 1 &&
        buttons.every(button => {
          const r = button.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1 && r.height >= 40;
        });
    });
    assert.ok(layout, 'Report and actions must fit at ' + width + 'Ã—' + height);
  }
  await page.tap('#res-replay');
  await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.mission.id === 'tower');
  await page.evaluate(() => HP.endMission(true));
  await page.waitForSelector('#scr-result.on #res-forward[data-go="brief"]');
  await page.tap('#res-forward');
  await page.waitForFunction(() => HP.ui.screen === 'brief' && HP.mission().id === 'docks');
  assert.equal(await page.$eval('.brief-controls', el => el.open), false);
  await page.tap('#scr-brief [data-go="play"]');
  await page.evaluate(() => HP.endMission(false));
  await page.waitForSelector('#scr-result.on #res-forward[data-go="title"]');
  await page.tap('#res-replay');
  await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.mission.id === 'docks');
};
