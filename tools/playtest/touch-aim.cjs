const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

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
  const tap = async point => {await send('touchStart',point);await send('touchEnd');};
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
      // Probe the edge independently of the renderer, with the whole test lane
      // inside the viewport. Restore camera and weapon settings before real input.
      const margins = await page.evaluate(() => {
        const g=HP.game,p=g.player,e=g.enemies[0],L=g.levels[p.level],cam=HP.render.cam;
        const range=p.w.range,camX=cam.x,camY=cam.y,zoom=cam.zoom,ex=e.x;
        try {
          cam.x=p.x;cam.y=p.y;cam.zoom=.6;p.w.range=200;
          e.x=p.x+220;
          const longerReach=p.touchAimHit(L,p,0)===e;
          e.x=p.x+265;
          const beyondReach=p.touchAimHit(L,p,0)===null;
          e.x=ex;
          const stick = HP.input.aim, active = stick.active;
          let spreadRatio;
          try {
            stick.active=false;
            const resting=g.shotSpread(p,p.w);
            stick.active=true;
            spreadRatio=g.shotSpread(p,p.w)/resting;
          } finally { stick.active=active; }
          if (Math.abs(spreadRatio-.92)>1e-8) throw Error('Unexpected mobile shot spread ratio '+spreadRatio);
          const edge=Math.asin((e.hitR || e.r)/(e.x-p.x));
          return {longerReach,beyondReach,
            nearEdge:p.touchAimHit(L,p,edge+2*Math.PI/180)===e,
            outside:p.touchAimHit(L,p,edge+6*Math.PI/180)===null};
        } finally {
          cam.x=camX;cam.y=camY;cam.zoom=zoom;p.w.range=range;e.x=ex;
        }
      });
      assert.deepEqual(margins,{longerReach:true,beyondReach:true,nearEdge:true,outside:true});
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
      // A lamp and camera are both in the same line as the guard. Crossing a
      // fixture must neither start a burst nor destroy it as collateral.
      await page.evaluate(() => {
        const g=HP.game,p=g.player,L=g.levels[p.level],guard=g.enemies[0];
        const lamp={x:p.x+66,y:p.y,r:2*HP.T,color:'#fff3be',int:.8,on:true,breakable:true,flicker:false,f:1,level:p.level};
        const camera={...g.cams[0],x:p.x+113,y:p.y,level:p.level,det:0,dead:false,base:0,ang:0,sweep:0};
        L.lights.push(lamp);g.cams.push(camera);
        window.aimLane={guard,lamp,camera};
        g.enemies=[];p.w.ammo=p.w.mag;p.fireCd=0;
      });
      const laneShots=await shots();
      await send('touchStart',pad);await drag(0);
      await quiet('Aiming at equipment alone fired a shot',laneShots);
      await page.evaluate(()=>HP.game.enemies.push(aimLane.guard));
      await page.waitForFunction(n=>HP.game.stats.shots>n,{timeout:5000},laneShots);
      await waitFrames();
      assert.ok(await page.evaluate(()=>aimLane.lamp.on && !aimLane.camera.dead),'Automatic guard fire damaged an untapped fixture');
      if (process.env.HP_TEST_OUTPUT) {
        const output=path.join(process.env.HP_TEST_OUTPUT,'touch-aim');
        fs.mkdirSync(output,{recursive:true});
        await page.evaluate(()=>{
          const e=aimLane.guard;
          HP.fx.impact(e.x+15,e.y+8,.3,e.level,'metal');
          HP.fx.impact(e.x-14,e.y-9,2,e.level,'concrete');
        });
        await page.screenshot({path:path.join(output,width+'x'+height+'-acquired.png')});
      }
      await send('touchEnd');
      for (const name of ['lamp','camera']) {
        const point=await page.evaluate(key=>{
          const o=aimLane[key];return HP.worldToScreen(o.x,o.y);
        },name);
        await tap(point);
        await page.waitForFunction(key=>key==='lamp' ? aimLane.lamp.broken : aimLane.camera.dead,{timeout:5000},name);
        if(name==='lamp') assert.equal(await page.evaluate(()=>aimLane.camera.dead),false,'Lamp tap also destroyed the camera');
      }
      await page.evaluate(()=>{
        const g=HP.game,p=g.player,L=g.levels[p.level];
        g.cams=g.cams.filter(c=>c!==aimLane.camera);L.lights=L.lights.filter(l=>l!==aimLane.lamp);
        delete window.aimLane;p.w.ammo=p.w.mag;p.fireCd=0;
      });
      const target = () => page.evaluate(()=>{
        const e=HP.game.enemies[0];return HP.worldToScreen(e.x,e.y);
      });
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
