const assert = require('node:assert/strict');

module.exports = async function touchAim(page) {
  await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.waitForSelector('#scr-title.on [data-go="brief"]', {visible:true});
  await page.tap('#scr-title [data-go="brief"]');
  await page.waitForSelector('#scr-brief.on');
  await page.tap('#scr-brief [data-go="play"]');
  await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.player.state === 'normal');
  const client = await page.createCDPSession();
  const send = (type, point) => client.send('Input.dispatchTouchEvent', {
    type, touchPoints: point ? [{id:1,x:point.x,y:point.y}] : [],
  });
  const shots = () => page.evaluate(() => HP.game.stats.shots);
  const waitFrames = () => page.evaluate(async () => {
    for (let i=0; i<16; i++) await new Promise(requestAnimationFrame);
  });
  async function quiet(label, initialShots) {
    await waitFrames();
    assert.equal(await shots(), initialShots, label);
  }
  try {
    for (const [width,height] of [[844,390],[390,844]]) {
      await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:1});
      await page.waitForFunction((w,h) => HP.render.w === w && HP.render.h === h,{},width,height);
      const pad = await page.evaluate(() => {
        const G=HP.game,p=G.player,L=G.levels[p.level],T=HP.T;
        p.x=p.y=12.5*T;p.ang=0;p.focus=100;p.fireCd=0;p.w.ammo=p.w.mag;
        for(let y=8;y<=17;y++) for(let x=8;x<=19;x++) L.set(x,y,'.');
        const guard=new HP.Enemy('guard',p.level,p.x+3*T,p.y,null,{});
        guard.hp=10000;guard.shownA=1;guard.update=()=>{};
        G.enemies=[guard];
        const b=HP.input.buttons.find(b=>b.id==='fire');
        return {x:b.x,y:b.y,r:b.rr};
      });
      const drag = angle => send('touchMove',{x:pad.x+Math.cos(angle)*.84*pad.r,y:pad.y+Math.sin(angle)*.84*pad.r});
      const initial = await shots();
      await send('touchStart',pad);
      await quiet('Center hold discharged a round',initial);
      await drag(-Math.PI/2);
      await quiet('Empty direction discharged a round',initial);
      await drag(Math.PI/12);
      await quiet('Off-target direction snapped to the nearby guard',initial);
      await page.evaluate(()=>{const G=HP.game;G.levels[G.player.level].set(14,12,'#');});
      await drag(0);
      await quiet('A wall failed to prevent autofire',initial);
      await page.evaluate(()=>{const G=HP.game;G.levels[G.player.level].set(14,12,'g');});
      await quiet('Intact glass failed to prevent autofire',initial);
      await page.evaluate(()=>{
        const G=HP.game,p=G.player;
        G.levels[p.level].set(14,12,'.');
        const bystander=new HP.Enemy('guard',p.level,p.x+HP.T,p.y,null,{});
        bystander.update=()=>{};bystander.shownA=1;bystander.state='gdsurr';bystander.gdSurr=true;G.enemies.push(bystander);
      });
      await quiet('Fired through a surrendered guard toward a hostile',initial);
      await page.evaluate(()=>{
        const G=HP.game;
        G.enemies.pop();
        G.enemies[0].state='gdsurr';G.enemies[0].gdSurr=true;
      });
      await quiet('Fired at a surrendered guard',initial);
      await page.evaluate(()=>{
        const e=HP.game.enemies[0];e.gdSurr=false;e.state='post';
      });
      await page.waitForFunction(n=>HP.game.stats.shots>n && HP.game.enemies[0].hp<10000,{timeout:5000},initial);
      await drag(-Math.PI/2);
      await quiet('Leaving the guard kept firing',await shots());
      await drag(0);
      const resumed = await shots();
      await page.waitForFunction(n=>HP.game.stats.shots>n,{timeout:5000},resumed);
      await send('touchEnd');
      assert.equal(await page.evaluate(()=>HP.input.aim.active),false);
      await quiet('Release kept firing',await shots());
      await send('touchStart',pad);
      await drag(0);
      await page.waitForFunction(()=>HP.input.aim.active);
      await send('touchCancel');
      assert.equal(await page.evaluate(()=>HP.input.aim.active),false);
      await quiet('Cancelled contact kept firing',await shots());
      // The optional free-screen stick uses the same deliberate trigger as the AIM pad.
      const free = {x:width*.54, y:height*.45};
      await page.evaluate(()=>{ HP.input.mode='twin'; });
      await send('touchStart',free);
      await send('touchMove',{x:free.x,y:free.y-48});
      await page.waitForFunction(()=>HP.input.aim.active && HP.input.aim.y < -.3,{timeout:2000});
      const freeShots=await shots();
      await quiet('Free drag fired into an empty lane',freeShots);
      await send('touchMove',{x:free.x+48,y:free.y});
      await page.waitForFunction(n=>HP.game.stats.shots>n,{timeout:4000},freeShots);
      await send('touchEnd');
      await quiet('Free drag continued after release',await shots());
      await page.evaluate(()=>{ HP.input.mode='hold'; });
      const target = () => page.evaluate(()=>{
        const e=HP.game.enemies[0];return HP.worldToScreen(e.x,e.y);
      });
      const tap = async point => {await send('touchStart',point);await send('touchEnd');};
      await tap(await target());
      assert.equal(await page.evaluate(()=>HP.game.player.focusOn),false,'World tap entered Dead Eye');
      const focus=await page.evaluate(()=>{const b=HP.input.buttons.find(b=>b.id==='focus');return {x:b.x,y:b.y};});
      await tap(focus);
      await page.waitForFunction(()=>HP.game.player.focusOn);
      await tap(await target());
      await page.waitForFunction(()=>HP.game.player.tags.length===1,{timeout:4000});
      const tagged = await shots();
      if (width < height) {
        const previousX = await page.evaluate(() => {
          const g=HP.game,p=g.player,q=p.tags[0];
          g.levels[p.level].set(14,12,'#');
          q.e.x += 16;
          return q.lastX;
        });
        await waitFrames();
        assert.ok(await page.evaluate(x => {
          const p=HP.game.player,q=p.tags[0];
          return !p.clearMark(q.e) && q.lastX===x && q.lastX!==q.e.x;
        }, previousX), 'Blocked marks must stay at the last visible location');
        await tap(pad);
        await page.waitForFunction(()=>!HP.game.player.execSeq && !HP.game.player.focusOn);
        await quiet('Dead Eye shot passed through a wall',tagged);
        continue;
      }

      await tap(pad);
      await page.waitForFunction(n=>!HP.game.player.focusOn && HP.game.stats.shots>n,{timeout:5000},tagged);
    }
  } finally {
    await client.detach();
  }
  console.log('Landscape and portrait touch aiming, target crossing, wall occlusion, release/cancel and explicit Dead Eye execution');
};
