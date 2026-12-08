// Careers: start a second career, go back and forth, and check that each keeps its own progress and that settings are shared.
const assert = require('node:assert/strict');
module.exports = async function careers(page) {
  const ready = () => page.waitForFunction(() => window.HP && HP.careers && document.querySelector('#scr-title.on'), { timeout: 20000 });
  const reloaded = async (act) => { await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.evaluate(act)]); await ready(); };
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^hp/.test(k)) localStorage.removeItem(k); });
  await page.reload({ waitUntil: 'load' }); await ready();

  // a career with some progress, and a device setting
  await page.evaluate(() => { const P = HP.profile; P.level = 5; P.gold = 777; P.cleared = Object.assign(P.cleared || {}, { tower: 1 }); HP.saveProfile(); HP.save('zoom', 1.3); HP.save('resume', { mission: 'tower', cp: null }); });
  let s = await page.evaluate(() => ({ n: HP.careers.list().length, title: document.querySelector('#scr-title .cr-title').textContent }));
  assert.equal(s.n, 1); assert.match(s.title, /Careers · Career 1/);

  // start a new one from the screen
  await page.evaluate(() => HP.go('careers'));
  await page.waitForSelector('#scr-careers.on #cr-new-name', { visible: true });
  await page.type('#cr-new-name', 'Second run');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('[data-cr="new"]')]); await ready();
  s = await page.evaluate(() => ({ lv: HP.profile.level, gold: HP.profile.gold, cleared: Object.keys(HP.profile.cleared || {}).length, n: HP.careers.list().length, name: HP.careers.list().find(c => c.id === HP.careers.active()).name, zoom: HP.load('zoom', 0), resume: HP.load('resume', null), title: document.querySelector('#scr-title .cr-title').textContent }));
  assert.equal(s.lv, 1, 'new career is not fresh'); assert.equal(s.cleared, 0); assert.notEqual(s.gold, 777);
  assert.equal(s.n, 2); assert.equal(s.name, 'Second run'); assert.match(s.title, /Second run/);
  assert.equal(s.zoom, 1.3, 'device settings must be shared'); assert.equal(s.resume, null, 'a mid-contract save leaked into the new career');
  await page.evaluate(() => { HP.profile.gold = 55; HP.profile.level = 2; HP.saveProfile(); });

  // back to the first
  const first = await page.evaluate(() => HP.careers.list().find(c => c.name === 'Career 1').id);
  await reloaded(`HP.careers.switchTo(${JSON.stringify(first)})`);
  s = await page.evaluate(() => ({ lv: HP.profile.level, gold: HP.profile.gold, tower: !!(HP.profile.cleared || {}).tower, resume: HP.load('resume', null) }));
  assert.deepEqual(s, { lv: 5, gold: 777, tower: true, resume: { mission: 'tower', cp: null } }, 'first career did not come back intact');

  // and forth again, through the screen
  await page.evaluate(() => HP.go('careers'));
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('[data-cr^="play:"]')]); await ready();
  s = await page.evaluate(() => ({ lv: HP.profile.level, gold: HP.profile.gold }));
  assert.deepEqual(s, { lv: 2, gold: 55 }, 'second career did not come back intact');

  // rename and delete the other one (two taps)
  await page.evaluate(() => HP.go('careers'));
  await page.click(`[data-cr="ren:${first}"]`); await page.waitForSelector('#cr-name');
  await page.evaluate(() => { document.getElementById('cr-name').value = 'Old hand'; });
  await page.click(`[data-cr="save:${first}"]`);
  assert.equal(await page.evaluate(id => HP.careers.list().find(c => c.id === id).name, first), 'Old hand');
  await page.click(`[data-cr="del:${first}"]`); assert.equal(await page.evaluate(() => HP.careers.list().length), 2, 'one tap must not delete');
  await page.click(`[data-cr="del:${first}"]`);
  s = await page.evaluate(id => ({ n: HP.careers.list().length, slot: localStorage.getItem('hpcareer_' + id), gold: HP.profile.gold }), first);
  assert.deepEqual(s, { n: 1, slot: null, gold: 55 });
  console.log('Two careers created, switched three times with progress, mid-contract save and shared settings intact; rename and two-tap delete work.');
};
