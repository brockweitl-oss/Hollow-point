module.exports = async function device(page) {
  const url = new URL(page.url());
  url.searchParams.set('deviceTest','1');
  await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.goto(url.href, {waitUntil:'load'});
  await page.waitForSelector('#scr-title.on [data-go="training"]', {visible:true});
  await page.evaluate(() => { HP.profile.mission = 'gala'; HP.go('brief'); });
  await page.tap('#scr-brief [data-go="play"]');
  await page.waitForFunction(() => window.hpDeviceTest?.report().frames.quiet?.n > 12);
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.touchscreen.tap(45,690);
  await page.waitForFunction(() => hpDeviceTest.report().touchToRenderedFrame.n > 0);
  await page.evaluate(() => { HP.game.raiseAlarm(); });
  await page.waitForFunction(() => hpDeviceTest.report().frames.alarm?.n > 10);
  await page.evaluate(() => HP.pause());
  const report = await page.evaluate(() => hpDeviceTest.report());
  if (report.viewport[0] !== 390 || !report.events.some(e => e.event === 'floor') ||
      !report.scenes.transition?.n || report.failedSheets.length || report.failedResources.length) throw Error(JSON.stringify(report));
  const save = await page.$('#hp-device-export');
  if (!save || !await save.evaluate(el => el.textContent.includes('Save device measurements'))) throw Error('Device export unavailable');
  console.log('Phone viewport ' + report.viewport.join('x') + ' · frame p50/p95 ' +
    report.frames.quiet.p50Ms + '/' + report.frames.quiet.p95Ms + ' ms · alarm ' +
    report.frames.alarm.p50Ms + '/' + report.frames.alarm.p95Ms + ' ms · floors built ' + report.renderedFloors);
};
