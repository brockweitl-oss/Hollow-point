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
    if(!await page.$('#pause-details[open]'))await page.click('#pause-details > summary');
    await page.waitForSelector('#pause-details[open] #facility-status', { visible:true });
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
          if ((p.ctx?.kind === kind && (kind !== 'power' || p.ctx.b === d)) || (kind === 'switch' && (!p.ctx || p.ctx.kind === 'vault') && p.lowCtx?.sw === d)) return;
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
  // The second Tower breaker is upstairs. The first is the legacy repair point.
  await act('power', 1);
  await state('Blackout', 'No power', 'No power');
  await panelScreen();

  const countdown = await page.evaluate(() => {
    const g = HP.game;
    function advanceTo(seconds) {
      const guards = g.enemies;
      g.enemies = [];
      try {
        for (let i = 0; g.power.t < seconds && i < 250; i++) {
          const dt = Math.min(.25, seconds - g.power.t);
          g.updateTactics(dt);
          g.updateSecurity(dt);
        }
      } finally { g.enemies = guards; }
    }
    advanceTo(24);
    HP.snapshot();
    HP.go('checkpoint');
    g.player.vanishT = 999;
    const restored = { time:g.power.t, box:g.power.boxes.indexOf(g.power.cutBox) };
    advanceTo(59.75);
    const early = g.secPower();
    advanceTo(60);
    return { restored, early, atSixty:g.secPower(), mains:g.power.on };
  });
  assert.deepEqual(countdown, { restored:{time:24, box:1}, early:false, atSixty:true, mains:false });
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
  const repair = await page.evaluate(() => {
    const g = HP.game, power = g.power, [other, cut] = power.boxes;
    const guard = new HP.Enemy('guard', cut.level, cut.sx, cut.sy, null, {});
    g.enemies = [guard];
    power.wait = 0;
    g.updateTactics(.01);
    const assigned = guard.fixBox === cut;
    g.restorePower(other);
    const wrongBreaker = power.on;
    function at(box, level) {
      guard.level = level;
      guard.x = box.sx;
      guard.y = box.sy;
      guard.s_fixpower(5, g.levels[level]);
      return power.on;
    }
    const farOnRightFloor = at(other, cut.level);
    const atOtherBox = at(other, other.level);
    const atWrongFloor = at(cut, other.level);
    // A floor change interrupts the job. Let dispatch choose a worker again,
    // and run the guard's normal movement and repair on the correct floor.
    guard.level = cut.level;
    const level = g.levels[cut.level];
    const tx = Math.floor(cut.sx / HP.T), ty = Math.floor(cut.sy / HP.T);
    const approach = [[2,0],[-2,0],[0,2],[0,-2]].find(([dx,dy]) => level.walkable(tx+dx,ty+dy) &&
      level.path((tx+dx+.5)*HP.T,(ty+dy+.5)*HP.T,cut.sx,cut.sy,guard)?.length);
    if (!approach) throw Error('No walkable approach to Tower upper breaker');
    guard.x = (tx+approach[0]+.5)*HP.T;
    guard.y = (ty+approach[1]+.5)*HP.T;
    g.player.level = other.level;
    for (let i = 0; i < 600 && !power.on; i++) {
      g.updateTactics(.05);
      guard.update(.05);
    }
    const arrived = HP.dist(guard.x, guard.y, cut.sx, cut.sy) < 40;
    return { assigned, wrongBreaker, atOtherBox, atWrongFloor, farOnRightFloor, atCutBox:power.on && arrived };
  });
  assert.deepEqual(repair, { assigned:true, wrongBreaker:false, atOtherBox:false, atWrongFloor:false, farOnRightFloor:false, atCutBox:true });
  assert.ok(await page.evaluate(i => HP.game.roomSwitches[i].lamps.every(l => !l.on), sw));
  await act('panel', 1);
  await page.evaluate(() => HP.game.raiseAlarm());
  await state('Powered', 'Live', 'Disabled');

  await act('power', 0);
  const disabled = await page.evaluate(() => {
    const g = HP.game;
    g.enemies = [];
    for (let i = 0; i < 61; i++) {
      g.updateTactics(1);
      g.updateSecurity(1);
    }
    return { box:g.power.boxes.indexOf(g.power.cutBox), mains:g.power.on, backup:g.power.backup };
  });
  assert.deepEqual(disabled, {box:0, mains:false, backup:false});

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
