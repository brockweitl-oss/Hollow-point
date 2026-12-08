const assert = require('node:assert/strict');
const { controls } = require('./touch.cjs');

module.exports = async function facility(page) {
  async function deploy(id) {
    await page.evaluate(id => {
      HP.profile.mission = id;
      HP.story.skipAll = true;
      HP.vary.forId = id;
      HP.vary.next = null;
      HP.go('play');
      HP.game.player.vanishT = 999;
    }, id);
    await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.player.state === 'normal');
  }

  async function state(lights, feeds, alarm) {
    const actual = await page.evaluate(() => {
      const g = HP.game, s = HP.facility.status();
      return { lights:s.lights, feeds:s.feeds, alarm:s.alarm, siren:g.alarm.on, armed:g.alarmLive() };
    });
    assert.deepEqual(actual, {lights, feeds, alarm, siren:alarm === 'Sounding', armed:['Sounding', 'Armed'].includes(alarm)});
  }

  async function panelScreen() {
    await page.evaluate(() => HP.pause());
    await page.waitForSelector('#facility-status', { visible:true });
    const summary = await page.$eval('#facility-status', box => {
      const s = HP.facility.status(), rect = box.getBoundingClientRect();
      const fields = ['lights', 'cameras', 'alarm', 'detail'].map(key => box.querySelector('[data-' + key + ']').innerText);
      return { fields, expected:[s.lights, s.feeds === 'Live' ? s.live + '/' + HP.game.cams.length + ' live' : s.feeds, s.alarm, s.detail],
        fits:rect.left >= 0 && rect.right <= innerWidth + 1 && box.scrollWidth <= box.clientWidth + 1 };
    });
    assert.deepEqual(summary.fields.map(v => v.toLowerCase()), summary.expected.map(v => v.toLowerCase()));
    const notes = await page.evaluate(() => {
      const box = document.querySelector('#facility-status'), s = HP.facility.status();
      return ['backup','loops','panels'].map(k => box.querySelector('[data-' + k + ']').textContent).join('|') ===
        [s.backup, s.nextLoop ? 'Feed resumes in ' + s.nextLoop + 's' : '',
          HP.game.panels.length ? s.panels + '/' + HP.game.panels.length + ' panels intact' : ''].join('|');
    });
    assert.ok(notes, 'Pause panel describes the generator, returning feeds and intact panels');
    assert.ok(summary.fits, 'Facility summary fits the pause panel');
    for (const field of ['lights','cameras','alarm','detail']) {
      const reachable = await page.$eval('#facility-status [data-' + field + ']', el => {
        el.scrollIntoView({block:'nearest'});
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
      assert.ok(reachable, field + ' must be readable inside the pause screen');
    }
    await page.click('#scr-pause [data-go="resume"]');
  }

  // Place Wraith at each device to exercise ACT priority without coupling this
  // scenario to random patrols or to the separate route-walking fixtures.
  async function act(kind, index = 0, touch = null) {
    await page.evaluate((kind, index) => {
      const g = HP.game, p = g.player;
      const devices = { panel:g.panels, power:g.power.boxes, gen:[g.power.gen], switch:g.roomSwitches, cam:g.cams };
      for (const d of (kind === 'switch' ? devices.switch : [devices[kind][index]])) {
        for (const [dx,dy] of [[0,0],[20,0],[-20,0],[0,20],[0,-20]]) {
          p.level = d.level;
          p.x = (d.sx ?? d.x) + dx;
          p.y = (d.sy ?? d.y) + dy;
          p.context();
          if (p.ctx?.kind === kind || (kind === 'switch' && (!p.ctx || p.ctx.kind === 'vault') && p.lowCtx?.sw === d)) return;
        }
      }
      throw Error('No usable ACT position for ' + kind + ' ' + index + ' (last prompt ' + p.ctx?.kind + ')');
    }, kind, index);
    await page.waitForFunction(k => HP.game.player.ctx?.kind === k, {timeout:4500}, kind);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    if (touch) await touch.press('action');
    else await page.keyboard.press('KeyE', {delay:150});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }

  await page.setViewport({width:1280, height:720, hasTouch:false});
  await page.reload({waitUntil:'load'});
  await page.waitForSelector('#scr-title.on');
  await deploy('tower');
  await state('Powered', 'Live', 'Armed');
  await act('switch');
  const sw = await page.evaluate(() => HP.game.roomSwitches.findIndex(s => s.off && s.lamps.every(l => !l.on)));
  assert.ok(sw >= 0, 'Wall switch darkened its own lamps');
  await state('Powered', 'Live', 'Armed');
  await page.evaluate(() => HP.game.raiseAlarm());
  await state('Powered', 'Live', 'Sounding');
  await act('panel');
  await state('Powered', 'Live', 'Armed');
  await page.evaluate(() => HP.game.raiseAlarm());
  await act('power');
  await state('Blackout', 'No power', 'No power');
  await panelScreen();

  await page.evaluate(() => {
    const g = HP.game, power = g.power, gen = power.gen;
    // Advance only the security clock and the dispatched technician's repair.
    for (let i = 0; i < 200 && !power.backup; i++) {
      g.updateSecurity(.1);
      const worker = power.genFixer;
      if (!worker) continue;
      worker.x = gen.sx;
      worker.y = gen.sy;
      worker.s_fixpower(.1, g.levels[gen.level]);
    }
  });
  await state('Blackout', 'Live', 'Armed');
  assert.equal(await page.evaluate(() => HP.facility.status().backup), 'On backup');
  await page.evaluate(() => HP.game.raiseAlarm());
  await page.waitForFunction(() => HP.game.rt.key === 'loud', {timeout:4000});
  const saved = await page.evaluate(() => {
    const g = HP.game;
    g.loopCam(g.cams[0]);
    HP.snapshot();
    const result = {alarms:g.stats.alarms, count:g.alarm.count, grade:g.rt.key, loop:g.cams[0].loop};
    HP.go('checkpoint');
    g.player.vanishT = 999;
    return result;
  });
  await state('Blackout', 'Live', 'Sounding');
  const retried = await page.evaluate(sw => {
    const g = HP.game;
    return {alarms:g.stats.alarms, count:g.alarm.count, grade:g.rt.key, loop:g.cams[0].loop,
      backup:g.power.backup, cut:g.panels[0].dead, switchOff:g.roomSwitches[sw].off};
  }, sw);
  assert.ok(saved.loop - retried.loop < 1 && retried.loop > 0 && retried.loop <= saved.loop);
  assert.deepEqual({...retried, loop:saved.loop}, {...saved, backup:true, cut:true, switchOff:true});
  await act('gen');
  assert.equal(await page.evaluate(() => HP.facility.status().backup), 'Backup disabled');
  await state('Blackout', 'No power', 'No power');
  await page.evaluate(() => HP.game.restorePower());
  assert.ok(await page.evaluate(i => HP.game.roomSwitches[i].lamps.every(l => !l.on), sw));
  await act('panel', 1);
  await page.evaluate(() => HP.game.raiseAlarm());
  await state('Powered', 'Live', 'Disabled');

  await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});
  await page.reload({waitUntil:'load'});
  await page.waitForSelector('#scr-title.on');
  await deploy('tr4');
  await panelScreen();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  const touch = await controls(page);
  await act('panel', 0, touch);
  await state('Powered', 'Live', 'Armed');
  await act('panel', 1, touch);
  await state('Powered', 'Live', 'Disabled');
  await act('cam', 0, touch);
  await state('Powered', 'Looped', 'Disabled');
  assert.ok(await page.evaluate(() => HP.facility.status().nextLoop > 35 && HP.facility.status().nextLoop <= 40));
  await panelScreen();
  await page.evaluate(() => HP.game.killCam(HP.game.cams[0], HP.game.player));
  await state('Powered', 'Destroyed', 'Disabled');

  await deploy('gala');
  await page.evaluate(() => {
    const g = HP.game;
    g.sr.op.kill({ko:true,takedown:true,silent:true,ang:0});
    g.updateSecurity(.2);
  });
  await state('Powered', 'Desk offline', 'Armed');
};
