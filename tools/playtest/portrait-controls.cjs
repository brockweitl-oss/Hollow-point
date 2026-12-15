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
    await until(() => HP.ui.chips.length === 5 && HP.ui.chips.some(q=>q.id==='wraith'));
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

    // Check what was drawn on the canvas as well as the action it advertised.
    await page.evaluate(() => {
      const fill = CanvasRenderingContext2D.prototype.fillText;
      window.thumbCues = {};
      CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
        if (text === 'QUIET' || String(text).startsWith('STEPS ~')) window.thumbCues.steps = text;
        if (String(text).startsWith('Release to ')) window.thumbCues.release = text;
        return fill.call(this, text, ...args);
      };
      const g = HP.game, p = g.player;
      const throwUtil = g.throwUtil;
      window.thumbThrows = 0;
      g.throwUtil = function(...args) { window.thumbThrows++; return throwUtil.apply(this, args); };
      p.utilSel = 'coin'; p.stance = 'crouch'; p.sigT = 0; p.vanishT = 999;
    });
    for (const lefty of [false,true]) {
      const {buttons,move} = await layout(lefty), tool = finger(2,buttons.util);
      const aimed = {...tool, x:tool.x + (lefty ? 45 : -45)};
      const start = finger(1,move), slow = {...start,y:start.y-22}, fast = {...start,y:start.y-64};
      // Use an open strip of the current floor so the speed probe measures movement.
      await page.evaluate(() => {
        const g = HP.game, p = g.player, L = g.levels[p.level], T = HP.T;
        for (let y = 7; y < L.h - 1; y++) for (let x = 1; x < L.w - 1; x++) {
          if (![0,1,2,3,4,5,6].every(offset => L.walkable(x,y-offset) && !L.P(x,y-offset).door)) continue;
          p.x = (x + .5) * T; p.y = (y + .5) * T; p.vx = p.vy = 0;
          return;
        }
        throw Error('Gait probe needs an open strip');
      });
      const count = await page.evaluate(() => window.thumbThrows);
      await send('touchStart',[start]); await send('touchMove',[slow]);
      await until(() => HP.input.move.mag > .12 && HP.feel.stepReach(HP.game.player) === 0 && window.thumbCues.steps === 'QUIET');
      await send('touchMove',[fast]);
      await until(() => HP.feel.stepReach(HP.game.player) > 0 && window.thumbCues.steps?.startsWith('STEPS ~'));
      await send('touchStart',[fast, tool]); await send('touchMove',[fast,aimed]);
      await until(() => !!HP.game.player.aimUtil && window.thumbCues.release === 'Release to use');
      await send('touchMove',[fast,tool]);
      await until(() => !HP.game.player.aimUtil && window.thumbCues.release === 'Release to cancel');
      await send('touchEnd',[tool]);
      await until(() => !HP.input.held.util && HP.input.move.mag > 0);
      assert.equal(await page.evaluate(() => window.thumbThrows),count);
      await send('touchStart',[fast,tool]); await send('touchMove',[fast,aimed]); await send('touchMove',[fast,tool]);
      await until(() => HP.input.drag.util.cancelled);
      await send('touchMove',[fast,aimed]);
      await until(() => !!HP.game.player.aimUtil && !HP.input.drag.util.cancelled);
      await send('touchEnd',[aimed]);
      await until(n => window.thumbThrows === n + 1 && HP.input.move.mag > 0,count);
      await send('touchEnd',[]);
    }
    const beforeInterrupt = await page.evaluate(() => window.thumbThrows);
    for (const interrupt of ['pause','rotate']) {
      const {buttons,move} = await layout(false), tool = finger(2,buttons.util);
      const moving = finger(1,{x:move.x, y:move.y-38});
      await send('touchStart',[finger(1,move)]); await send('touchMove',[moving]);
      await send('touchStart',[moving,tool]);
      await until(() => HP.input.move.mag > .1 && !!HP.game.player.aimUtil);
      if (interrupt === 'pause') {
        await page.evaluate(() => HP.pause());
        await page.click('#scr-pause [data-go="resume"]');
      } else await resize(844,390);
      await until(() => HP.input.sticks.length === 0 && HP.input.move.mag === 0 && !HP.input.held.util && !HP.game.player.aimUtil);
      await send('touchEnd',[]);
      assert.equal(await page.evaluate(() => window.thumbThrows),beforeInterrupt);
    }
  } finally {
    await send('touchCancel',[]).catch(()=>{});
    await client.detach();
  }
  console.log('Portrait thumb layouts mirrored at 320, 390 and 430px. 44px targets, simultaneous movement with aim, roll, gadget and stair ACT, cancellation and rotation passed.');
};
