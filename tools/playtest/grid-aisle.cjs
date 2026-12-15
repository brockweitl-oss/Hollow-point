const assert = require('node:assert/strict');
const { controls } = require('./touch.cjs');

module.exports = async function gridAisle(page) {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, deviceScaleFactor: 1 });
  const original = await page.evaluate(() => {
    HP.story.skipAll = true;
    HP.profile.mission = 'grid'; HP.saveProfile();
    HP.game.start(HP.missions.grid);HP.snapshot();
    if(!HP.game.cp||HP.save('resume',{mission:'grid',cp:HP.game.cp})===false)throw Error('Practice checkpoint setup');
    HP.go('brief');
    return { xp: HP.profile.xp, gold: HP.profile.gold, saved: HP.load('resume') };
  });
  await page.tap('#mission-options > summary');
  await page.waitForSelector('#mission-options[open] [data-aisle="brief"]',{visible:true});
  await page.tap('#scr-brief [data-aisle="brief"]');
  await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.mission.id === 'gridAisle');
  const inputs = await controls(page);
  const geometry = await page.evaluate(() => {
    const g = HP.game, p = g.player, L = g.levels[0], T = HP.T;
    const rifle = g.enemies.find(e => e.name === 'AISLE RIFLE'), radio = g.enemies.find(e => e.name === 'RADIO WATCH');
    const result = { ordinary: !rifle.tag && !radio.tag, radios: [rifle.def.radio, radio.def.radio], hasWitnesses: !g.gd.off,
      main: L.los(p.x,p.y,rifle.x,rifle.y), side: L.los(p.x,p.y,radio.x,radio.y), switchLane: null, paths: [] };
    const start = { x:p.x, y:p.y }, initialCover = p.cover, gesture = HP.input.coverGesture;
    const from = p.coverChoice(L,true);
    if (from) {
      p.x = from.go.x; p.y = from.go.y; p.cover = { ...from, go:null };
      for (let n = 0; n < 32 && !result.switchLane; n++) {
        const a = n * Math.PI / 16;
        HP.input.coverGesture = {x:Math.cos(a),y:Math.sin(a),mag:1};
        const q = p.coverChoice(L,true);
        if (q && [q.go, ...p.coverPeeks(L,q.go.x,q.go.y,q)].some(o => L.los(o.x,o.y,radio.x,radio.y)))
          result.switchLane = [q.tx,q.ty,q.nx,q.ny];
      }
    }
    Object.assign(p,start); p.cover=initialCover; p.coverPreview=null; HP.input.coverGesture=gesture;
    for (const [x,y] of [[28,17],[25,15],[28,19],[33,14],[34,11]]) {
      const px = (x+.5)*T, py=(y+.5)*T;
      result.paths.push(L.walkable(x,y) && !!L.path(p.x,p.y,px,py,null)?.length);
    }
    return result;
  });
  assert.ok(geometry.ordinary && geometry.hasWitnesses && geometry.radios[0] === 0 && geometry.radios[1]);
  assert.ok(geometry.main && !geometry.side && geometry.switchLane && geometry.paths.every(Boolean),
    'Entrance, peek or route ' + JSON.stringify(geometry));
  // Frame the pair from aisle B. The dark service side is exposed until its sentry crosses.
  const watch = await page.evaluate(() => {
    const g=HP.game, p=g.player, L=g.levels[0], T=HP.T;
    const radio=g.enemies.find(e=>e.name==='RADIO WATCH'), rifle=g.enemies.find(e=>e.name==='AISLE RIFLE');
    const testPoint={...p,x:28.5*T,y:19.5*T,vis:1,ducked:()=>false};
    const seenBefore=radio.canSee(testPoint,L), riflePos={x:rifle.x,y:rifle.y};
    p.setStance('crouch');
    let called=false, crossed=false, window=0;
    for(let n=0;n<720;n++) {
      const dt=1/60;g.time+=dt;p.update(dt,dt);radio.update(dt);rifle.update(dt);
      const w=radio.aisleWatch;
      if(w.phase==='call') called=true;
      if(!w.left && w.phase==='hold') {
        crossed=true;
        if(!radio.canSee(testPoint,L) && !rifle.canSee(testPoint,L)) window+=dt;
      }
    }
    return {seenBefore,called,crossed,window,moved:Math.hypot(rifle.x-riflePos.x,rifle.y-riflePos.y)/T,phase:radio.aisleWatch,radioState:radio.state};
  });
  assert.ok(watch.seenBefore && watch.called && watch.crossed && watch.window > 1 && watch.moved < .5,
    'Pair did not open a quiet window ' + JSON.stringify(watch));
  // Put the tap's contact within ACT range and use its actual touchscreen action.
  await page.evaluate(() => { const g=HP.game,p=g.player,o=g.objective(); p.x=o.x;p.y=o.y;p.context();HP.addXP(150,'Practice'); });
  await page.waitForFunction(()=>HP.game.player.ctx?.label==='PLANT TAP' && !HP.input.buttons.find(b=>b.id==='action').hidden);
  await inputs.press('action');
  await page.waitForSelector('#scr-pause.on', {visible:true,timeout:4000});
  assert.equal(await page.$eval('#pause-contract',e=>e.textContent),'C-14 · TAP PLANTED');
  await page.tap('#scr-pause [data-go="play"]');
  await page.waitForFunction(() => HP.ui.screen==='play' && !HP.game.obj.tap.done && HP.game.time<2);
  await page.waitForFunction(() => HP.game.enemies.some(e => e.shownA>.3),{timeout:5000});
  await inputs.press('fire',550);
  assert.ok(await page.evaluate(()=>HP.game.stats.shots>0),'Aimed practice shot did not fire');
  await page.evaluate(()=>HP.pause());
  await page.tap('#ps-skiptut');
  await page.waitForFunction(()=>HP.ui.screen==='brief' && HP.mission().id==='grid');
  const after=await page.evaluate(()=>({xp:HP.profile.xp,gold:HP.profile.gold,saved:HP.load('resume')}));
  assert.deepEqual(after,original,'Practice changed campaign progress');
  const reports = await page.evaluate(() => {
    const g=HP.game, test={};
    for (const mission of [HP.missions.grid, HP.missions.gridAisle]) {
      g.start(mission);
      const rifle=g.enemies.find(e=>e.name==='AISLE RIFLE'), radio=g.enemies.find(e=>e.name==='RADIO WATCH');
      Object.assign(g.player,{level:rifle.level,x:rifle.x,y:rifle.y+80});
      rifle.spot();
      for (let i=0;i<55;i++) { g.time+=.02;rifle.s_combat(.02,g.levels[rifle.level]); }
      const local=radio.contact?.channel==='shout' && g.gd.radioAt==null;
      g.player.x=radio.x;g.player.y=radio.y+80; radio.spot(); const duration=radio.callT;
      for(let i=0;i<250;i++) { g.time+=.02;radio.s_combat(.02,g.levels[radio.level]); }
      const heard=g.enemies.filter(e=>e.contact?.channel==='radio');
      test[mission.id]={ local, duration, reported:g.gd.radioAt!=null, listeners:heard.length,
        remote:heard.some(e=>e.level!==radio.level) };
    }
    return test;
  });
  for (const v of Object.values(reports))
    assert.ok(v.local && v.duration>1 && v.duration<4 && v.reported && v.listeners>0, JSON.stringify(reports));
  assert.ok(reports.grid.remote, 'The radio never reached another floor');
  console.log('  C-14 pickup, menu replay, live touch firing, checkpoint isolation; cover switch '+geometry.switchLane+'; quiet crossing '+watch.window.toFixed(1)+'s.');
};
