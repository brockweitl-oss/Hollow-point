// Run with node tools/playtest/night-shift.cjs. Fresh browser contexts never access live saves.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('puppeteer-core');
const { serveGame } = require('./server.cjs');
const exe = process.env.HP_BROWSER || [
  path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/chromium', '/usr/bin/google-chrome'
].find(f => fs.existsSync(f));

async function exercise(browser, base, route) {
  const context = await browser.createBrowserContext();
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    page.setDefaultTimeout(8000);
    await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, hasTouch: true });
    await page.goto(base + '?story&pace', {waitUntil:'load'});
    const tap = async selector => {
      await page.waitForSelector(selector, {visible:true});
      await page.$eval(selector, e => e.scrollIntoView({block:'center'}));
      await page.tap(selector);
    };
    const open = async () => {
      await tap('#scr-title.on [data-go=missions]');
      await tap('[data-list=side]');
      await tap('#side-stories [data-go=night-shift]');
    };
    await open();
    await page.waitForSelector('.ns-route');
    for (const [width,height] of [[844,390],[390,844],[1280,720]]) {
      await page.setViewport({width,height,hasTouch:true});
      const fits = await page.evaluate(() => [...document.querySelectorAll('.ns-route')].every(e => {
        const r = e.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.height >= 44 && e.scrollWidth <= e.clientWidth;
      }));
      assert(fits);
      if (process.env.HP_NIGHT_SHOTS) await page.screenshot({path:path.join(process.env.HP_NIGHT_SHOTS, 'ns-'+width+'.jpg')});
    }
    for (const [stage,id] of route.entries()) {
      await tap('[data-night="' + id + '"]');
      await tap('#cs.on #cs-skip');
      assert.equal(await page.evaluate(() => HP.mission().id), id);
      assert.doesNotMatch(await page.$eval('#br-plan .rt-key + .rt-rule', n => n.textContent),/alarm panels|breaker/);
      const kit = ['standard','runner','anchor'][stage];
      await tap('#field-kits [data-kit="' + kit + '"]');
      await tap('#scr-brief.on [data-go="play"]');
      await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.time > .3);
      if (process.env.HP_NIGHT_SHOTS) await page.screenshot({path:path.join(process.env.HP_NIGHT_SHOTS,id+'.jpg')});
      assert.equal(await page.evaluate(() => HP.game.stats.fieldKit), kit);
      const run = await page.evaluate(() => {
        const g = HP.game, p = g.player, m = g.mission, l = g.levels[0], T = HP.T;
        const key = (x,y) => x + ',' + y;
        const open = [[Math.floor(p.x / T), Math.floor(p.y / T)]], seen = new Set();
        while (open.length) {
          const [x,y] = open.pop();
          if (!l.walkable(x,y) || seen.has(key(x,y))) continue;
          seen.add(key(x,y));
          open.push([x-1,y],[x+1,y],[x,y-1],[x,y+1]);
        }
        for (const row of m.enemies) for (const [x,y] of row[4]) {
          if (!seen.has(key(x,y))) throw Error(m.id + ' unreachable patrol at ' + key(x,y));
        }
        const timer = g.dir.timer?.t || 0;
        // Exercise the real interaction and settlement hooks. Warp between reachable tiles
        // so this checks progression independently from route-finding and encounter balance.
        for (const o of m.objectives) {
          if (!seen.has(key(Math.floor(o.x/T),Math.floor(o.y/T)))) throw Error(m.id + ' unreachable ' + o.id);
          if (g.objective()?.id !== o.id) throw Error(m.id + ' objective order ' + o.id);
          Object.assign(p, {x:o.x,y:o.y});
          if (o.kind === 'zone') { p.objectives(); break; }
          p.context();
          if (p.ctx?.kind !== 'grab') throw Error(m.id + ' masked ' + o.id + ' by ' + p.ctx?.kind);
          p.doAction();
          g.updateSecurity(.02);
        }
        return [g.result, timer, g.dir.timer?.t || 0, m.start.x/T, m.objectives.length];
      });
      assert(run[0], id);
      if (id === 'ns_ferry') assert(run[1] && !run[2]);
      if (id === 'ns_air') assert(run[2]);
      if (stage === 1) assert.equal(run[3], route[0] === 'ns_pay' ? 6.5 : 17.5);
      if (stage === 2) assert.equal(run[4], route[1] === 'ns_tape' ? 4 : 3);
      await tap('#cs.on #cs-skip');
      await tap('#scr-result.on #res-forward');
      await page.waitForSelector('#scr-night-shift.on');
      assert.deepEqual(await page.evaluate(() => HP.nightShift.history().filter(Boolean)), route.slice(0,stage+1));
      if (stage === 0) {
        await page.reload({waitUntil:'load'});
        await open();
        await page.waitForSelector('[data-night="' + route[1] + '"]');
      }
      assert.equal(await page.evaluate(k => HP.profile.kitWins[k],kit), id);
      console.log(id, kit, 'passed');
    }
    await tap('#scr-night-shift.on [data-go="story"]');
    assert.equal(await page.$$eval('#st-body [data-story*="post:ns_"]', a => a.length),3);
    assert.equal(await page.evaluate(() => HP.profile.cos.owned.aurora),1);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
}
(async () => {
  const server = await serveGame();
  let browser;
  try {
    browser = await puppeteer.launch({executablePath:exe,headless:true});
    await exercise(browser, server.url, ['ns_pay','ns_ferry','ns_air']);
    await exercise(browser, server.url, ['ns_books','ns_tape','ns_trust']);
  } finally { await browser?.close(); server.close(); }
})().catch(e => {console.error(e); process.exitCode = 1;});
