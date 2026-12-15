// Run with node tools/playtest/afterhours.cjs. Fresh browser contexts never access live saves.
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

async function exercise(browser, base, recover) {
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
    await page.waitForSelector('#scr-title.on');
    const board = async () => page.evaluate(()=>HP.go('after-board'));
    await board();
    await page.waitForSelector('.ah-case');
    assert(await page.$eval('[data-go="after-0"]',e=>e.disabled));
    await page.evaluate(()=>{
      HP.profile.cleared.tower=1;
      HP.profile.story.pro=1;
      HP.profile.mission='j_tower_drop';
      HP.saveProfile();
    });
    await board();
    const take = async name => {
      if (process.env.HP_CASE_SHOTS) {
        await new Promise(r=>setTimeout(r,380));
        await page.screenshot({path:path.join(process.env.HP_CASE_SHOTS,name+'.jpg')});
      }
    };
    for (const [width,height] of [[390,844],[844,390],[1280,720]]) {
      await page.setViewport({width,height,hasTouch:true});
      assert(await page.$eval('.ah-case',e=>e.scrollWidth<=e.clientWidth));
      await take('board'+width);
    }
    for (const [i,id] of ['ah_orchid','ah_edition'].entries()) {
      await tap('[data-go="after-'+i+'"]');
      await tap('#cs.on #cs-skip');
      assert.equal(await page.evaluate(()=>HP.mission().id),id);
      await tap('#scr-brief.on [data-go="play"]');
      await page.waitForFunction(()=>HP.ui.screen==='play' && HP.game.time>.6);
      await take(id);
      let flags=await page.evaluate((recover,i)=>{
        const g=HP.game, p=g.player, m=g.mission, T=HP.T;
        const tile=o=>[o.level, Math.floor(o.x/T), Math.floor(o.y/T)];
        const open=[tile(p)], visited=new Set();
        while(open.length) {
          const [lv,x,y]=open.pop(), key=[lv,x,y].join();
          if (!g.levels[lv].walkable(x,y) || visited.has(key)) continue;
          visited.add(key);
          open.push([lv,x-1,y],[lv,x+1,y],[lv,x,y-1],[lv,x,y+1]);
          for (const {a,b} of m.links) {
            if (key===tile(a).join()) open.push(tile(b));
            if (key===tile(b).join()) open.push(tile(a));
          }
        }
        const check=(...xy)=>{ if (!visited.has(xy.join())) throw Error(m.id+' unreachable '+xy.join()); };
        for (const o of [...m.objectives,...m.bonus]) check(...tile(o));
        for (const patrol of m.enemies) for (const [x,y] of patrol[4]) check(patrol[0],x,y);
        for (const l of m.links) for (const stair of [l.a,l.b]) {
          Object.assign(p,stair);
          p.context();
          if (p.ctx?.kind!=='stairs') throw Error('Broken stair '+tile(stair));
          p.doAction();
          p.st=.71; p.s_stairs(.01);
          if (p.level===stair.level || !g.levels[p.level].walkable(...tile(p).slice(1))) throw Error('Landing '+tile(stair));
          p.state='normal';
        }
        for (const o of m.objectives) {
          if (g.objective()?.id!==o.id) throw Error('Bad objective order '+o.id);
          if (o.kind==='zone') {
            if (recover) {
              const b=m.bonus[0];
              Object.assign(p,{x:b.x,y:b.y,level:b.level});
              p.update(.01,.01);
              if (p.ctx?.kind!=='side') throw Error('Masked bonus '+b.id+' '+p.ctx?.kind);
              HP.input.pressed.action=true;
              p.update(.01,.01);
              if (!g.obj[b.id].done) throw Error('Missing bonus');
              for(let k=0;k<12;k++)g.updateSecurity(.02);
              if(!g.cp?.done.includes(b.id)) throw Error('Missing checkpoint flag');
              if(i===0) return ['reload'];
            }
            Object.assign(p,{x:o.x,y:o.y,level:o.level});
            p.objectives();break;
          }
          Object.assign(p,{x:o.x,y:o.y,level:o.level});
          p.context();
          if(p.ctx?.kind!=='grab') throw Error('Masked task '+o.id+' '+p.ctx?.kind);
          p.doAction();
          g.updateSecurity(.015);
        }
        return [g.result,m.start.level,m.objectives.length];
      },recover,i);
      if(flags[0]==='reload') {
        await page.reload({waitUntil:'load'});
        await tap('#tt-cont');
        await page.waitForFunction(()=>HP.ui.screen==='play' && HP.game.time>.1);
        flags=await page.evaluate(()=>{
          const g=HP.game,p=g.player,o=g.objective();
          if(!g.obj.pass.done || o.kind!=='zone') throw Error('Lost optional on resume');
          Object.assign(p,{x:o.x,y:o.y,level:o.level});
          p.objectives();
          return [g.result];
        });
      }
      assert(flags[0]);
      if(i===1) assert.deepEqual(flags,[true,recover?1:0,recover?3:4]);
      await tap('#cs.on #cs-skip');
      await page.waitForSelector('#scr-result.on');
      assert.equal(await page.evaluate(k=>HP.profile.afterHours[k],i?'credit':'pass'),recover);
      if(i===0) {
        await page.reload({waitUntil:'load'});
        await page.waitForSelector('#scr-title.on');
        await board();
      } else {
        await tap('#res-forward');
        await page.waitForSelector('#scr-safe.on .ah-case');
        assert.equal(await page.evaluate(()=>HP.profile.mission),'j_tower_drop');
        assert.equal(await page.evaluate(()=>HP.profile.cleared['j_tower_drop']),undefined);
        const payoff=await page.evaluate(()=>HP.story.scene('post','metro').panels[0].cap);
        assert.match(payoff,recover?/Eli/:/Nell/);
        await page.evaluate(()=>HP.go('story'));
        assert.equal(await page.$$eval('#st-body [data-story*="post:ah_"]',a=>a.length),2);
      }
      console.log(id,recover?'optional':'direct','passed');
    }
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
}
(async()=>{
  const server=await serveGame();
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:exe,headless:true});
    await exercise(browser,server.url,true);
    await exercise(browser,server.url,false);
  } finally {await browser?.close(); server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
