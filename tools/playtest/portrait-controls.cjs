const assert = require('node:assert/strict');

module.exports = async function portraitControls(page) {
  const resize = async (width, height) => {
    await page.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await page.waitForFunction((w, h) => HP.render.w === w && HP.render.h === h, {}, width, height);
  };
  const layout = lefty => page.evaluate(lefty => {
    HP.opt.lefty = lefty;
    HP.applyOpt();
    return {
      buttons: Object.fromEntries(HP.input.buttons.map(({id, x, y, rr, hitR}) => [id, {x,y,r:rr,hitR}])),
      move: HP.input.portraitMove,
      safe: HP.input.safeArea,
    };
  }, lefty);
  const checkGeometry = (width, height, lefty, { buttons, move, safe }) => {
    const entries = Object.entries(buttons);
    const sizes = entries.map(([, b]) => b.r).sort((a,b) => b-a);
    assert.ok(buttons.fire.r > buttons.action.r && buttons.action.r === sizes[1], 'FIRE and ACT need distinct priority');
    assert.ok(move && (lefty ? move.x > width / 2 : move.x < width / 2), 'Movement thumb is on wrong side');
    for (const [i, [id, b]] of entries.entries()) {
      assert.ok(b.hitR >= 22, id+' has a hit target smaller than 44px');
      assert.ok(b.x-b.r >= safe.left-1 && b.x+b.r <= width-safe.right+1 &&
        b.y-b.r >= safe.top-1 && b.y+b.r <= height-safe.bottom+1, id+' clipped');
      for (const [other, c] of entries.slice(i+1)) {
        assert.ok(Math.hypot(b.x-c.x, b.y-c.y) >= b.r+c.r-1, id+' overlaps '+other+' at '+width);
      }
      assert.ok(Math.hypot(move.x-b.x, move.y-b.y) >= move.r + b.r-1, id+' overlaps idle movement thumb');
    }
  };
  await resize(390,844);
  await page.waitForSelector('#scr-title.on [data-go="brief"]', {visible:true});
  await page.tap('#scr-title [data-go="brief"]');
  await page.waitForSelector('#scr-brief.on');
  await page.tap('#scr-brief [data-go="play"]');
  await page.waitForFunction(() => HP.ui.screen === 'play' && HP.game.player.state === 'normal');

  const client = await page.createCDPSession();
  const finger = (id, {x,y}) => ({id,x,y});
  const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', {type, touchPoints});
  const until = async (fn, ...args) => {
    try {
      return await page.waitForFunction(fn, {timeout:4000}, ...args);
    } catch (err) {
      const state = await page.evaluate(() => ({move:HP.input.move, held:HP.input.held, state:HP.game.player.state}));
      throw Error(fn.toString()+' '+JSON.stringify(state),{cause:err});
    }
  };
  try {
    for (const [width,height] of [[320,568],[390,844],[430,932]]) {
      await resize(width,height);
      const right = await layout(false);
      for (const lefty of [false,true]) {
        const profile = lefty ? await layout(true) : right;
        checkGeometry(width,height,lefty,profile);
        for (const [id,b] of Object.entries(profile.buttons)) {
          if (lefty) {
            assert.ok(Math.abs(b.x + right.buttons[id].x - width) < 1 && Math.abs(b.y-right.buttons[id].y) < 1,
              id+' failed mirrored layout');
          }
        }
        // Probe the outside of a 44px target. Cancel the contact to avoid a held-gadget throw.
        const gadget = profile.buttons.util;
        for (const [dx,dy] of [[21,0],[-21,0],[0,21],[0,-21]]) {
          await send('touchStart', [finger(2,{x:gadget.x+dx,y:gadget.y+dy})]);
          const held = await page.evaluate(() => Object.keys(HP.input.held).filter(id => HP.input.held[id]));
          assert.deepEqual(held,['util'],'Gadget edge hit at '+width+' lefty='+lefty+' offset '+dx+','+dy);
          await send('touchCancel',[]);
        }
      }
    }
    await resize(390,844);
    for (const lefty of [false,true]) {
      const {buttons,move} = await layout(lefty);
      const base = finger(1,move);
      const steer = {...base,y:base.y-28};
      await send('touchStart',[base]);
      await send('touchMove',[steer]);
      await until(() => HP.input.move.y < -.1);
      await send('touchStart',[steer,finger(2,buttons.fire)]);
      await send('touchMove',[steer,finger(2,{x:buttons.fire.x+buttons.fire.r*.82, y:buttons.fire.y})]);
      await until(() => HP.input.aim.active && HP.input.move.mag > 0);
      await send('touchEnd',[finger(2,buttons.fire)]);
      await until(() => !HP.input.aim.active && HP.input.move.mag > 0);
      await send('touchStart',[steer,finger(2,buttons.roll)]);
      await until(() => HP.input.held.roll && HP.input.move.mag > 0);
      await send('touchEnd',[finger(2,buttons.roll)]);
      await until(() => ['roll','dive'].includes(HP.game.player.state));
      await send('touchEnd',[]);
      await until(() => HP.input.move.mag === 0 && HP.game.player.state === 'normal');
    }
    const grip = await layout(false);
    const thumb = finger(1,grip.move);
    const moving = {...thumb,x:thumb.x+23};
    const utility = finger(2,grip.buttons.util);
    const before = await page.evaluate(() => {
      const p = HP.game.player;
      return {item:p.utilSel,count:p.util[p.utilSel]};
    });
    for (const cancel of [true,false]) {
      await send('touchStart',[thumb]);
      await send('touchMove',[moving]);
      await send('touchStart',[moving,utility]);
      await until(() => !!HP.game.player.aimUtil && HP.input.move.mag > 0 && HP.input.holdTime.util > .3);
      if (cancel) {
        await send('touchCancel',[]);
        await until(() => !HP.game.player.aimUtil && !HP.input.held.util && HP.input.move.mag === 0);
        assert.equal(await page.evaluate(item=>HP.game.player.util[item],before.item),before.count);
      } else {
        // CDP touchEnd identifies the contacts being lifted when ending just one finger.
        await send('touchEnd',[utility]);
        await until(({item,count})=>HP.game.player.util[item]===count-1 && HP.input.move.mag>0,before);
        await send('touchEnd',[]);
      }
    }
    // Set up a real stair on the roof. Only the finger on ACT may initiate travel.
    const destination = await page.evaluate(() => {
      const g=HP.game, p=g.player, link=g.mission.links.find(k => !k.passage);
      const from=link.a.level===p.level ? link.a : link.b;
      p.x=from.x; p.y=from.y; p.vx=p.vy=0;
      return from===link.a ? link.b.level : link.a.level;
    });
    await until(() => HP.game.player.ctx?.kind === 'stairs' && !HP.input.buttons.find(b=>b.id==='action').hidden);
    const {buttons,move}=await layout(true);
    const base=finger(1,move);
    await send('touchStart',[base]);
    await send('touchStart',[base,finger(2,buttons.action)]);
    await until(() => HP.game.player.state === 'stairs' && HP.input.sticks.some(s=>s.kind==='move'));
    await send('touchEnd',[]);
    await until(floor=>HP.game.player.level===floor,destination);
    await resize(844,390);
    await resize(390,844);
    checkGeometry(390,844,true,await layout(true));

    // Replay each equipment chip, including optional optics and a signature, at its real touch target.
    await page.evaluate(() => {
      const p = HP.game.player;
      HP.M.eyes = 'nvg'; p.w.laser = 'laser'; p.vanishT = 999;
      HP.ui.tipsOff = false;
    });
    await until(() => HP.ui.chips.length === 4);
    for (const [id, text] of [['torch','LIGHT illuminates'], ['nv','NV changes'], ['laser','The laser'], ['sig','Your class ability']]) {
      const pos = await page.evaluate(id => {
        const rect = HP.ui.chips.find(chip => chip.id === id).r;
        return {x:(rect[0]+rect[2])/2, y:(rect[1]+rect[3])/2};
      }, id);
      await page.touchscreen.tap(pos.x, pos.y);
      await until(({id,text}) => {
        // Expire earlier hints to test the queue without waiting four seconds per chip.
        const u = HP.ui;
        if (u.tip?.startsWith(text) && u.showingUseHint && u.tipSeen['use.'+id]) return true;
        u.tipT = 0; return false;
      }, {id,text});
      assert.ok(await page.evaluate(id => HP.load('tips', {})['use.'+id], id));
    }
    const pause = await page.evaluate(() => HP.ui.pauseR);
    await page.touchscreen.tap((pause[0]+pause[2])/2, (pause[1]+pause[3])/2);
    await until(() => HP.ui.screen === 'pause');
    assert.equal(await page.evaluate(() => !!HP.ui.tipSeen['use.pause']), false);
    await page.tap('#scr-pause [data-go="resume"]');
    await until(() => {
      if (HP.ui.tipSeen['use.pause'] && HP.ui.tip?.includes('building security')) return true;
      HP.ui.tipT = 0; return false;
    });

  } finally {
    await send('touchCancel',[]).catch(()=>{});
    await client.detach();
  }
  console.log('Portrait thumb layouts mirrored at 320, 390 and 430px. 44px targets, simultaneous movement with aim, roll, gadget and stair ACT, cancellation and rotation passed.');
};
