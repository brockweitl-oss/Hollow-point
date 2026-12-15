// Run with node tools/playtest/second-slip.cjs. Fresh browser contexts never access live saves.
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

async function exercise(browser, base, signed, fate) {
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
    await page.evaluate(()=>HP.go('brief'));
    await tap('#cs.on #cs-alt');
    await page.waitForSelector('#scr-brief.on');
    assert.equal(await page.$('#cs.on'),null);
    assert.equal(await page.evaluate(()=>HP.mission().id),'tower');
    await page.evaluate(()=>{HP.story.skipAll=true;HP.go('play');});
    for (const id of ['tower','docks','audit']) {
      await page.waitForFunction(id=>HP.ui.screen==='play' && HP.game.mission.id===id && HP.game.time>.25,{},id);
      const restart=await page.evaluate((id,signed,fate)=>{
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
        for (const o of [...m.objectives,...m.bonus.filter(b=>b.reward)]) {
          if (!visited.has(tile(o).join())) throw Error(m.id+' unreachable '+o.id+' '+tile(o));
        }
        const move=o=>Object.assign(p,{x:o.x,y:o.y,level:o.level});
        const bonus=(key,locked=false)=>{
          const b=m.bonus.find(b=>b.id===key);
          move(b);p.update(.01,.01);
          if (locked) {if(p.ctx?.kind==='side') throw Error('Early slip');return;}
          if(p.ctx?.kind!=='side') throw Error('Masked bonus '+key+' '+p.ctx?.kind);
          HP.input.pressed.action=true;p.update(.01,.01);HP.input.pressed.action=false;
          for(let k=0;k<14;k++)g.updateSecurity(.02);
          if(!g.cp?.done.includes(key)) throw Error('Missing checkpoint flag: '+key);
        };
        if(id==='tower') {
          bonus('slip',true);
          if(fate!=='alive') g.enemies.find(e=>e.vip).kill({ko:fate==='unconscious'});
          p.coins=47;
        }
        if(id==='docks') {
          if(tile(m.start)[1] !== (signed ? 45 : 4)) throw Error('Wrong entrance');
          if(!signed) bonus('pierCache');
          if(g.stats.spotted) throw Error('Spawn spotted');
        }
        if(id==='audit' && g.enemies.some(e=>e.tag==='voss') !== (fate==='alive')) throw Error('Wrong Voss state');
        for(const o of m.objectives) {
          if (g.objective()?.id!==o.id) throw Error('Wrong order '+o.id);
          if (o.kind==='zone') {
            if(id==='tower') {
              if(!HP.slip.status()?.text.includes('47')) throw Error('Cargo not visible '+JSON.stringify(HP.slip.status()));
              if(signed) {bonus('slip');return true;}
            }
            move(o);p.objectives();break;
          }
          move(o);g.dir.unlocked[o.id]=1;p.context();
          if(p.ctx?.kind!=='grab') throw Error('Masked task '+o.id+' '+p.ctx?.kind);
          p.doAction();g.updateSecurity(.02);
        }
        if(!g.result) throw Error('No win '+id);
        return false;
      },id,signed,fate);
      if(restart) {
        await page.reload({waitUntil:'load'});await tap('#tt-cont');
        await page.waitForFunction(()=>HP.ui.screen==='play' && HP.game.time>.1);
        await page.evaluate(()=>{
          HP.story.skipAll=true;
          const g=HP.game,p=g.player,o=g.objective();
          if(!HP.slip.status()?.signed || o.kind!=='zone') throw Error('Lost slip on reload');
          Object.assign(p,{x:o.x,y:o.y,level:o.level});p.objectives();
        });
      }
      await page.waitForSelector('#scr-result.on');
      const data=await page.evaluate(()=>({p:HP.profile.slip,next:HP.profile.mission,scene:HP.story.scene('pre','docks')}));
      assert.equal(data.p.voss,fate);
      assert.equal(data.p.signed,signed);
      if(id==='docks')assert.equal(data.p.pier,'evidence');
      if(signed)assert.match(data.scene.panels[1].say,/twelve envelopes/);
      assert.equal(data.next,{tower:'docks',docks:'audit',audit:'metro'}[id]);
      if(id!=='audit')await page.evaluate(()=>HP.go('play'));
    }
    const ending=await page.evaluate(()=>{
      const before=JSON.stringify(HP.profile.slip);
      HP.profile.mission='tower'; HP.go('play');
      const g=HP.game;
      g.obj.drive.done=true;g.obj.slip.done=!HP.profile.slip.signed;
      HP.ui.results(true);
      if(JSON.stringify(HP.profile.slip)!==before) throw Error('Replay changed history');
      const scenes=['raid','gala','grid','tenement'].map(id=>HP.story.scene('post',id));
      return scenes.map(s=>[s.title,s.panels.map(q=>q.cap||q.say).join(' ')]);
    });
    assert.equal(ending.filter(([name])=>name.includes('EPILOGUE')).length,1);
    assert.match(ending[3][1],signed?/Ida brought/:/time card/);
    await page.evaluate(()=>{delete HP.profile.slip; HP.saveProfile();});
    await page.reload({waitUntil:'load'});await page.waitForSelector('#scr-title.on');
    assert(await page.evaluate(()=>HP.missions.audit.brief.includes('No record') && !HP.missions.audit.enemies.some(e=>e[5]?.tag==='voss')));
    console.log('Tower → Pier 9 → Audit', signed?'Dispatch + resume':'public gate',fate,'passed');
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
}
(async()=>{
  const server=await serveGame();
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:exe,headless:true});
    await exercise(browser,server.url,true,"unconscious");
    await exercise(browser,server.url,false,"alive");
    await exercise(browser,server.url,false,"dead");
  } finally {await browser?.close(); server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
