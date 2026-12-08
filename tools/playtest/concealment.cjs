const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { deploy } = require('./contracts.cjs');
const { controls } = require('./touch.cjs');

module.exports = async function concealment(page) {
  await page.setViewport({width:844,height:390,hasTouch:true,isMobile:true});
  await page.reload({waitUntil:'load'});
  await page.waitForSelector('#scr-title.on');
  await deploy(page,'hospital');
  const controlsForPage = await controls(page);
  await page.evaluate(() => {
    const g=HP.game, p=g.player, T=HP.T;
    const e=g.enemies.find(q => q.type==='guard' && !q.tag && !q.vip);
    for (const actor of g.enemies) if (actor!==e) actor.update=()=>{};
    let found=false;
    search: for (const L of g.levels) {
      for (const bed of L.props.filter(q => q.key==='hbed')) {
        for (let y=bed.ty-1; y<=bed.ty+bed.h; y++) for (let x=bed.tx-1; x<=bed.tx+bed.w; x++) {
          if (!L.walkable(x,y) || L.P(x,y).door || x>=bed.tx && x<bed.tx+bed.w && y>=bed.ty && y<bed.ty+bed.h) continue;
          Object.assign(p,{x:(x+.5)*T,y:(y+.5)*T,level:L.idx,drag:e});
          Object.assign(e,{x:p.x+38,y:p.y,level:p.level});
          if (HP.dropLabel(p)!=='UNDER BED') continue;
          found=true; break search;
        }
      }
    }
    if (!found) throw Error('No accessible hospital bed');
    p.drag=null; p.stance='crouch'; e.kill({ko:true,takedown:true,silent:true,ang:0});
    p.vanishT=999;
    e.shownA=1;
    g.stashTest={e,b:g.bodies.find(b=>b.e===e),draws:0};
    const draw=e.draw;
    e.draw=function(c) { g.stashTest.draws++; return draw.call(this,c); };
    HP.render.cam.x=p.x; HP.render.cam.y=p.y;
  });
  const output=process.env.HP_STASH_OUTPUT;
  if (output) fs.mkdirSync(output,{recursive:true});
  await page.waitForFunction(()=>HP.game.stashTest.draws>=5);
  if (output) {
    await new Promise(r=>setTimeout(r,2200));
    await page.screenshot({path:path.join(output,'hospital-floor.png')});
  }
  await page.evaluate(()=>{
    const g=HP.game,p=g.player;
    p.startDrag(g.stashTest.e); p.context();
  });
  await page.waitForFunction(()=>HP.game.player.ctx?.label==='UNDER BED');
  await controlsForPage.press('action');
  await page.waitForFunction(()=>HP.game.stashTest.b.stash);
  const result=await page.evaluate(async()=>{
    const g=HP.game,p=g.player,{e,b}=g.stashTest;
    const before=g.stashTest.draws;
    for(let i=0;i<10;i++) await new Promise(requestAnimationFrame);
    const other=new HP.Enemy('guard',p.level,p.x,p.y,null,{});
    p.drag=other; const occupied=HP.dropLabel(p); p.drag=null;
    return { drawDelta:g.stashTest.draws-before, archived:b.e===null&&b.e0===e&&e.gdStash,
      occupied, ko:!!e.gko, inaccessible:p.bodyAction('loot',120)?.e!==e&&p.bodyAction('drag',120)?.e!==e };
  });
  assert.equal(result.drawDelta,0,'A stashed guard still reached the model/shadow draw pass');
  assert.ok(result.archived && result.ko && result.inaccessible);
  assert.notEqual(result.occupied,'UNDER BED','Occupied bed accepted another body');
  if (output) {
    await new Promise(r=>setTimeout(r,1000));
    await page.screenshot({path:path.join(output,'hospital-stashed.png')});
  }
  const restored=await page.evaluate(()=>{
    const g=HP.game,idx=g.stashTest.e.idx;
    HP.snapshot();HP.go('checkpoint');
    const b=g.bodies.find(q=>q.e0?.idx===idx);
    return !!(b?.stash && b.e0.gdStash && b.e0.gko && !b.e);
  });
  assert.ok(restored,'Hidden KO lost its storage state on checkpoint reload');
  await deploy(page,'yacht');
  const edge=await page.evaluate(()=>{
    const g=HP.game, p=g.player, T=HP.T;
    const e=g.enemies.find(e=>e.type==='guard' && !e.vip && !e.tag);
    e.kill({silent:true,ang:0});
    for (const o of g.enemies) if (o!==e) o.update=()=>{};
    for (const L of g.levels) for(let y=1;y<L.h-1;y++) for(let x=1;x<L.w-1;x++) {
      if (!L.walkable(x,y)) continue;
      p.level=e.level=L.idx; p.y=e.y=(y+.5)*T; p.x=e.x=(x+.5)*T; p.drag=e;
      if (HP.dropLabel(p)!=='OVER WALL') continue;
      p.context();
      if (p.ctx?.kind!=='drop') continue;
      e.gko=true; const protectsKO=HP.dropLabel(p)!=='OVER WALL'; e.gko=false;
      g.stashTest={e,b:g.bodies.find(b=>b.e===e)};
      return {level:L.idx,tile:[x,y],protectsKO};
    }
    throw Error('No reachable yacht rail');
  });
  assert.ok(edge.protectsKO,'A knockout was offered for an open drop');
  await page.waitForFunction(()=>HP.game.player.ctx?.label==='OVER WALL' && HP.input.buttons.some(b=>b.id==='action' && !b.hidden));
  await controlsForPage.press('action');
  await page.waitForFunction(()=>HP.game.stashTest.b.stash);
  console.log('Yacht rail on deck '+edge.level+' at tile '+edge.tile.join(',')+' hid the body via ACT');
  await deploy(page,'tenement');
  await page.evaluate(()=>{
    const g=HP.game,p=g.player,T=HP.T,L=g.levels[2];
    const closet=L.props.find(q=>q.tx===7 && q.ty===22 && q.stashLabel==='IN CLOSET');
    if (!closet) throw Error('Missing apartment 2A wardrobe');
    const guard=g.enemies.find(e=>!e.dead && e.type==='guard' && !e.vip && !e.tag);
    for (const other of g.enemies) if (other!==guard) other.update=()=>{};
    for (const [dx,dy] of [[1,0],[0,1],[0,-1],[-1,0]]) {
      const x=closet.tx+dx,y=closet.ty+dy;
      if (!L.walkable(x,y)) continue;
      p.level=guard.level=L.idx;p.x=guard.x=(x+.5)*T;p.y=guard.y=(y+.5)*T;
      guard.kill({ko:true,silent:true,ang:0});p.startDrag(guard);p.context();
      if (p.ctx?.label!=='IN CLOSET') continue;
      g.stashTest={e:guard,b:g.bodies.find(b=>b.e===guard)};
      return;
    }
    throw Error('Wardrobe does not offer IN CLOSET beside apartment 2A');
  });
  await page.waitForFunction(()=>HP.game.player.ctx?.label==='IN CLOSET' && HP.input.buttons.some(b=>b.id==='action' && !b.hidden));
  await controlsForPage.press('action');
  await page.waitForFunction(()=>HP.game.stashTest.b.stash);
  const closetBody=await page.evaluate(()=>{
    const {e,b}=HP.game.stashTest;
    return {ko:!!e.gko,hidden:e.gdStash && b.e0===e && !b.e,
      tile:[Math.floor(b.x/HP.T),Math.floor(b.y/HP.T)],level:b.level};
  });
  assert.deepEqual(closetBody,{ko:true,hidden:true,tile:[7,22],level:2});

};
