const assert = require('node:assert/strict');

module.exports = async function coverTransfer(page) {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, deviceScaleFactor: 1 });
  await page.waitForSelector('#scr-title.on [data-go="brief"]', { visible: true });
  await page.tap('#scr-title [data-go="brief"]');
  await page.tap('#scr-brief [data-go="play"]');
  await page.waitForFunction(() => HP.ui.screen === 'play');

  // Use the deployed player and collision engine, with a short repeatable test course on the roof.
  // Sample the path between every pair of frames, including the final snap into cover.
  await page.evaluate(() => {
    const g = HP.game, p = g.player, L = g.levels[p.level];
    g.enemies = [];
    const run = window.coverTest = { blocked: false, maxExcess: 0 };
    const canvas = document.querySelector('canvas');
    const ctx = canvas.getContext('2d'), arc = ctx.arc;
    ctx.arc = function (x, y, radius, ...rest) {
      const end = p.coverPreview?.pick?.go;
      if (HP.input.coverGesture?.mag && end && radius === 6 && x === end.x && y === end.y)
        run.landing = {x,y};
      return arc.call(this,x,y,radius,...rest);
    };
    const peeks = p.coverPeeks;
    p.coverPeeks = function (level,x,y,face) {
      const points = peeks.call(this,level,x,y,face);
      if (face && HP.input.coverGesture?.mag) run.peek = points;
      return points;
    };
    const update = p.update;
    p.update = function (dt, rdt) {
      const x = this.x, y = this.y;
      const result = update.call(this, dt, rdt);
      const distance = Math.hypot(this.x - x, this.y - y);
      run.maxExcess = Math.max(run.maxExcess, distance - 650 * dt);
      for (let i = 1, n = Math.ceil(distance / 3); i <= n; i++) {
        const body = { x: x + (this.x-x)*i/n, y: y + (this.y-y)*i/n, r: this.r - .25 };
        if (!L.walkable(Math.floor(body.x / HP.T), Math.floor(body.y / HP.T)) || L.collide(body)) run.blocked = true;
      }
      return result;
    };
    run.setup = (blocks, spawn) => {
      for (let y=4; y<=19; y++) for (let x=4; x<=21; x++) L.set(x, y, '.');
      for (const [x, y, tile] of blocks) L.set(x, y, tile);
      p.leaveCover(); p.x=spawn[0]*HP.T; p.y=spawn[1]*HP.T; p.vx=p.vy=0;
      run.blocked=false; run.maxExcess=0;
    };
  });

  const setup = (blocks, at) => page.evaluate((a,b) => coverTest.setup(a,b), blocks, at);
  async function arrived(x, y, nx, ny) {
    try {
      await page.waitForFunction((x,y,nx,ny) => {
        const c=HP.game.player.cover;
        return c && !c.go && c.tx===x && c.ty===y && c.nx===nx && c.ny===ny;
      }, { timeout: 2800 }, x, y, nx, ny);
    } catch (_) {
      const state = await page.evaluate(() => {
        const p=HP.game.player, c=p.cover;
        return { x:p.x/HP.T, y:p.y/HP.T, face:c && [c.tx,c.ty,c.nx,c.ny], go:c?.go };
      });
      throw Error('Expected settled face '+[x,y,nx,ny]+'; observed '+JSON.stringify(state));
    }
    const samples = await page.evaluate(() => ({ blocked:coverTest.blocked, maxExcess:coverTest.maxExcess }));
    assert.equal(samples.blocked, false, 'Cover movement crossed solid geometry');
    assert.ok(samples.maxExcess < 3, 'Cover movement jumped '+samples.maxExcess+'px beyond its per-frame allowance');
  }
  const tapQ = () => page.keyboard.press('q', { delay: 55 });
  const uncovered = () => page.waitForFunction(() => !HP.game.player.cover, {timeout:1500});

  // The near crate is behind uninterrupted glass. The exposed face to the east is reachable.
  const glass = Array.from({length:12}, (_,i) => [10,5+i,'g']);
  await setup([...glass,[9,12,'='],[14,12,'#']], [11.42,12.5]);
  await tapQ();
  await arrived(14,12,-1,0);
  await tapQ(); await uncovered();

  const blocks=[[10,9,'='],[12,9,'=']];
  await setup(blocks, [10.5,11.35]);
  await tapQ(); await arrived(10,9,0,1);
  await page.keyboard.down('d');
  try { await tapQ(); } finally { await page.keyboard.up('d'); }
  await arrived(12,9,0,1);
  await tapQ(); await uncovered();

  const touch = await page.createCDPSession();
  const send = (type,points) => touch.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const {stick,button} = await page.evaluate(() => {
    const b=HP.input.buttons.find(b=>b.id==='cover'), m=HP.input.portraitMove;
    return {stick:{id:1,x:m.x,y:m.y},button:{id:2,x:b.x,y:b.y}};
  });
  try {
    await setup(blocks, [10.5,11.35]);
    await page.touchscreen.tap(button.x,button.y);
    await arrived(10,9,0,1);
    // Neither cancelling a promising swipe nor choosing empty space should detach Wraith.
    await page.evaluate(() => { coverTest.before = HP.game.player.cover; });
    await send('touchStart',[button]);
    await send('touchMove',[{...button,x:button.x+44}]);
    await page.waitForFunction(() => !!coverTest.landing);
    await send('touchCancel',[]);
    await send('touchStart',[button]);
    await send('touchMove',[{...button,x:button.x+44}]);
    await send('touchMove',[button]);
    await page.waitForFunction(() => HP.input.coverGesture?.mag === 0);
    assert.equal(await page.evaluate(() => HP.game.player.coverChoice(HP.game.levels[HP.game.player.level])), null,
      'Returning to center must clear the preview');
    await send('touchEnd',[]);
    await send('touchStart',[button]);
    await send('touchMove',[{...button,y:button.y+40}]);
    await send('touchEnd',[]);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await page.evaluate(() => HP.game.player.cover === coverTest.before),
      'Cancelled or unavailable transfer detached Wraith');
    const east={...stick,x:stick.x+35};
    await send('touchStart',[stick]);
    await send('touchMove',[east]);
    await send('touchStart',[east,button]);
    await send('touchEnd',[button]);
    await send('touchEnd',[]);
    await arrived(12,9,0,1);

    // Swipe on COVER without moving the stick to swap back across the gap.
    await send('touchStart',[button]);
    await send('touchMove',[{...button,x:button.x-44}]);
    await send('touchEnd',[]);
    await arrived(10,9,0,1);
    await page.touchscreen.tap(button.x,button.y); await uncovered();

    // The west corner of the high wall is open; its east neighbour closes the other lean.
    await setup([[10,9,'#'],[12,9,'#'],[13,9,'#']], [10.5,11.35]);
    await page.touchscreen.tap(button.x,button.y); await arrived(10,9,0,1);
    await page.evaluate(() => { coverTest.landing=null; coverTest.peek=null; });
    await send('touchStart',[button]);
    await send('touchMove',[{...button,x:button.x+44}]);
    await page.waitForFunction(() => coverTest.landing && coverTest.peek);
    const preview = await page.evaluate(() => ({ end:coverTest.landing, peeks:coverTest.peek }));
    assert.equal(preview.peeks.length,1,'Preview marked a blocked peek or missed the clear side');
    assert.ok(preview.peeks[0].x < preview.end.x,'Preview indicated the wrong end of the wall');
    await send('touchEnd',[]);
    await arrived(12,9,0,1);
    const landing = await page.evaluate(() => ({x:HP.game.player.x,y:HP.game.player.y}));
    assert.ok(Math.hypot(landing.x-preview.end.x,landing.y-preview.end.y)<1,
      'Transfer did not stop on the displayed landing');
    await page.touchscreen.tap(button.x,button.y); await uncovered();

    // Move around the solid corner of an isolated crate; the chord between its faces is blocked.
    await setup([[10,9,'=']], [10.5,11.35]);
    await page.touchscreen.tap(button.x,button.y); await arrived(10,9,0,1);
    await send('touchStart',[button]);
    await send('touchMove',[{...button,x:button.x+39,y:button.y-31}]);
    await send('touchEnd',[]);
    await arrived(10,9,1,0);
  } finally {
    await send('touchCancel',[]).catch(()=>{});
    await touch.detach();
  }
  console.log('  Reachable cover, keyboard and two-thumb transfers, marked landing, available peek side, recenter cancellation, corner clearance and neutral exit passed.');
};
