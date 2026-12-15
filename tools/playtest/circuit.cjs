// Run with node tools/playtest/circuit.cjs. The browser uses a disposable profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('puppeteer-core');
const { serveGame } = require('./server.cjs');

const executablePath = process.env.HP_BROWSER || [
  path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/chromium', '/usr/bin/google-chrome'
].find(f => fs.existsSync(f));

// Follow a tile path using the same movement channels and collision loop as a
// human player. No teleports, invulnerability overrides, or test-only game hooks.
function run(goals, hz) {
  const p = HP.game.player, L = HP.game.levels[0], T = HP.T, I = HP.input;
  const route = [];
  let cx = Math.floor(p.x/T), cy = Math.floor(p.y/T);
  const home = [cx,cy];
  for (const [gx,gy] of [...goals,home]) {
    const queue = [[cx,cy,[]]], seen = new Set();
    let found = false;
    while (queue.length) {
      const [x,y,path] = queue.shift();
      if (x===gx && y===gy) { route.push(...path); found = true; break; }
      if (seen.has(y*L.w+x)) continue;
      seen.add(y*L.w+x);
      for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]) {
        if (L.walkable(x+dx,y+dy) && L.walkable(x+dx,y) && L.walkable(x,y+dy))
          queue.push([x+dx,y+dy,[...path,[x+dx,y+dy]]]);
      }
    }
    if (!found) throw new Error('Unreachable target '+[gx,gy]);
    cx = gx; cy = gy;
  }
  let frame = 0;
  for (const [x,y] of route) {
    const finish = x===home[0] && y===home[1];
    for (let j=0; j<hz; j++) {
      const dx=(x+.5)*T-p.x, dy=(y+.5)*T-p.y, d=Math.hypot(dx,dy);
      if (d < (finish ? 39 : 12)) break;
      Object.assign(I.move,{x:dx/d,y:dy/d,mag:1});
      I.pressed.roll=frame % Math.round(hz*172/60)===0;
      p.update(1/hz,1/hz);
      frame++;
      if (j===hz-1) throw new Error('Stalled on '+[x,y]);
    }
  }
  Object.assign(I.move,{x:0,y:0,mag:0});
  I.pressed.roll = false;
}

(async () => {
  const server = await serveGame();
  let browser;
  try {
    browser = await puppeteer.launch({executablePath,headless:true});
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    page.setDefaultTimeout(10000);
    await page.setViewport({width:844,height:390,hasTouch:true});
    await page.goto(server.url);
    const click = async selector => {
      await page.waitForSelector(selector,{visible:true});
      await page.click(selector);
    };
    const state = () => page.evaluate(() => [JSON.stringify(HP.profile), localStorage.hp_profile, localStorage.hp_resume, localStorage.hp_zoom]);
    await click('#scr-title.on [data-go=missions]');
    await click('[data-list=extra]');
    await click('#mission-more [data-go=circuit]');
    await page.evaluate(() => {
      HP.profile.fence.kit = 2;
      HP.saveProfile();
      HP.game.start(HP.missions.tower);HP.snapshot();
      if(!HP.game.cp||HP.save('resume',{mission:'tower',cp:HP.game.cp})===false)throw Error('Race checkpoint setup');
      HP.save('zoom',1.1);
    });
    const original = await state();
    const start = () => click('#scr-circuit.on [data-race=start]');
    await start();
    await page.keyboard.press('-');
    await page.keyboard.down('d');
    await page.waitForFunction(() => HP.game.player.x > HP.game.mission.start.x+30);
    await page.keyboard.up('d');
    await page.keyboard.press('Escape');
    await click('#scr-circuit.on [data-go=resume]');
    await page.waitForFunction(() => HP.ui.screen==='play');
    await page.evaluate(() => HP.pause());
    await click('#scr-circuit.on [data-go=circuit]');
    assert.deepEqual(await state(),original);
    const routes = [
      [[3,6],[13,2],[23,6]], [[4,3],[21,3],[21,16]], [[3,3],[15,9],[27,3]]
    ];
    for (const [i,goals] of routes.entries()) {
      await click('[data-track="'+i+'"]');
      await start();
      await page.waitForFunction(() => HP.game.mission.circuit && HP.ui.screen==='play');
      await page.evaluate(run,goals,60);
      await page.waitForSelector('#scr-circuit.on .ct-board');
      const book = await page.evaluate(i => HP.load('circuit1_'+i),i);
      assert.deepEqual(book.list[0].tags,[0,2,1]);
      assert.ok(book.trace.length > 50);
      assert.equal(book.list[0].score,3400+Math.round(([24,22,20][i]*120-book.list[0].ticks)*100/120));
      assert.deepEqual(await state(),original);
      console.log('Course',i+1,'sweep',book.list[0].score);
    }
    await page.reload({waitUntil:'load'});
    await page.setViewport({width:390,height:844,hasTouch:true});
    await click('#scr-title.on [data-go=missions]');
    await click('[data-list=extra]');
    await click('#mission-more [data-go=circuit]');
    await click('[data-race=ghost]');
    await click('[data-race=ghost]');
    await start();
    await page.evaluate(run,routes[0].slice(0,2),30);
    await page.waitForSelector('#scr-circuit.on .ct-board div:nth-of-type(2)');
    assert.deepEqual(await page.evaluate(() => HP.load('circuit1_0').list[1].tags),[0,2]);
    await start();
    await page.evaluate(() => {
      const p = HP.game.player;
      HP.input.move.mag = 1;
      for (let i=0;i<482;i++) p.update(.05,.05);
      HP.input.move.mag = 0;
    });
    await page.waitForSelector('#scr-circuit.on');
    assert.equal(await page.$eval('.ct-info h3',e=>e.textContent),'Out of time');
    assert.equal(await page.evaluate(() => HP.load('circuit1_0').list.length),2);
    // One second of continuous play must cost exactly 120 simulation ticks
    // at the most common phone refresh rates. Discard the practice runs.
    for(const hz of [30,60,90,120,144]){
      await start();
      const ticks=await page.evaluate(hz=>{
        const p=HP.game.player, before=HP.circuitTicks();
        HP.input.move.mag=1;
        HP.game.clockDebt=0;
        for(let i=0;i<hz;i++) p.update(1/hz,1/hz);
        HP.input.move.mag=0;
        return HP.circuitTicks()-before;
      },hz);
      if(ticks==null)throw Error('Missing circuit clock');
      assert.equal(ticks,120,hz+' Hz');
      await page.evaluate(()=>HP.pause());
      await click('#scr-circuit.on [data-go=circuit]');
    }
    await click('#scr-circuit [data-go=title]');
    assert.deepEqual(errors,[]);
    console.log('Circuit movement, pause, scores, rematch, timeout, storage and career isolation passed.');
  } finally { await browser?.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
