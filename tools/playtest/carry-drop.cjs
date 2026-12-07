'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { controls } = require('./touch.cjs');

module.exports = async function carryDrop(page) {
  const out = process.env.HP_CARRY_OUTPUT;
  if (out) fs.mkdirSync(out, { recursive: true });
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, hasTouch: true });
  const c = await controls(page);
  // The mobile stick is floating. A tap that lands directly on a lamp is a
  // shot command, so choose free floor before beginning each stick gesture.
  async function move(dx,dy,ms) {
    const [x,y,r] = await page.evaluate(() => {
      const g=HP.game, L=g.levels[g.player.level];
      for (const x of [125,195,85,245]) for (const y of [285,255,310]) {
        const w=HP.screenToWorld(x,y);
        if (!L.lights.some(l=>l.on && l.breakable && Math.hypot(l.x-w.x,l.y-w.y)<48))
          return [x,y,62*HP.input.uiScale];
      }
      throw Error('Unable to find a free stick contact');
    });
    const finger=await page.touchscreen.touchStart(x,y);
    await finger.move(x+dx*r,y+dy*r);
    await c.wait(ms);
    await finger.end();
    await c.wait(90);
  }
  for (const type of ['guard','heavy','shield']) {
    await page.evaluate(type => {
      const G = HP.game, A = HP.anim, T = HP.T;
      HP.profile.mission = 'casino';
      HP.go('play');
      const p = G.player, level = 1, L = G.levels[level];
      // Select a clear stretch of floor ending in a wall and a clear right turn.
      const sites = [];
      for (let y=3;y<L.h-3;y++) for (let x=3;x<L.w-4;x++) {
        if (x<8 || y<8 || x>L.w-8 || y>L.h-8 || !L.P(x+2,y).wall || !L.P(x+2,y+1).wall) continue;
        let clear = true;
        for (let dy=-1;dy<=2;dy++) for (let dx=-2;dx<=1;dx++) {
          const q=L.P(x+dx,y+dy);
          if (!L.walkable(x+dx,y+dy) || q.door || q.plat || q.stairs || q.low) clear=false;
        }
        if (!clear) continue;
        const px=(x+.5)*T, py=(y+.5)*T;
        if ((G.hides || []).some(h=>h.level===level && Math.hypot(h.ex-px,h.ey-py)<190)) continue;
        const light=G.lightAt(level,px,py);
        sites.push({x:px,y:py,light});
      }
      sites.sort((a,b)=>b.light-a.light);
      if (!sites.length) throw Error('No clear interior test location');
      const site=sites[0];
      // Stage an already downed guard, then leave carry, collision and release
      // entirely to the ordinary player and enemy update loop.
      G.enemies=[]; G.bodies=[]; G.civs=[];
      p.level=level; p.x=site.x; p.y=site.y; p.ang=0;
      const e=new HP.Enemy(type,level,p.x-22,p.y,null,{face:0});
      G.enemies.push(e);
      e.kill({ang:0,force:0,takedown:false,ko:true});
      e.looted=true;
      A.get('hero','carry_e'); A.get(e.spr,'carried');
      HP.input.zoom=1.65;
      const cam=HP.render.cam;
      cam.x=p.x; cam.y=p.y; cam.zoom=HP.render.baseZoom*HP.input.zoom;
      // Observe the atlas anchor used for the visible body and its shadow.
      if (window.__carryOriginal) A.draw=window.__carryOriginal;
      const draw=A.draw;
      window.__carryOriginal=draw;
      const q=window.__carryTrace={e,wall:site.x+1.5*T,site,frames:0,angles:[]};
      A.draw=function(ctx,ch,clip,frame,angle,x,y,opts) {
        const result=draw.apply(this,arguments);
        if (p.drag===e && ch===e.spr && clip==='carried') {
          const point={x,y,angle};
          if (opts?.shadowOnly) q.shadow=point;
          else {
            q.draw=point; q.frames++;
            if (!q.angles.includes(angle)) q.angles.push(angle);
            q.maxError=Math.max(q.maxError||0,Math.hypot(x-e.x,y-e.y));
          }
        }
        return result;
      };
    },type);
    await page.waitForFunction(()=> {
      const e=window.__carryTrace.e;
      return HP.anim.get(e.spr,'carried') && HP.anim.get('hero','carry_e') && HP.game.player.ctx?.kind==='drag';
    },{timeout:9000});
    await c.press('action');
    await page.waitForFunction(()=>HP.game.player.drag===window.__carryTrace.e && window.__carryTrace.frames>0);
    await move(.8,0,1650);
    const wallDistance=await page.evaluate(()=>window.__carryTrace.wall-HP.game.player.x);
    assert.ok(wallDistance<HP_TILE, type+' did not reach the wall, distance '+wallDistance);
    await move(0,.8,675);
    if (out) {
      // The default regression stops at the corner. For photographs, return
      // to the lit interior and document a different facing for each model.
      await move(-.8,0,1150);
      if (type === 'heavy') await move(-.65,-.55,380);
      if (type === 'shield') await move(.55,-.65,450);
      await page.evaluate(() => { HP.input.pan.x=10; HP.input.pan.y=-16; HP.input.pan.idle=0; });
      await c.wait(1600);
      await page.waitForFunction(() => {
        const el=document.querySelector('#hp-sub');
        return !el || getComputedStyle(el).display==='none';
      },{timeout:12000});
    }
    await c.wait(350);
    const before=await page.evaluate(()=> {
      const q=window.__carryTrace,p=HP.game.player;
      return { body:q.draw,shadow:q.shadow,maxError:q.maxError,angles:q.angles.length,context:p.ctx?.kind,
        grip:Math.hypot(q.e.x-p.x,q.e.y-p.y), type:q.e.type,sprite:q.e.spr };
    });
    assert.equal(before.context,'drop',type+' release must be on ACT');
    assert.ok(before.angles>1,type+' must turn while carrying');
    assert.ok(before.grip>15,type+' body must trail Wraith before release');
    assert.ok(before.maxError<=1,type+' worst carried sprite offset '+before.maxError);
    if (out) await page.screenshot({path:path.join(out,type+'-carrying.png')});
    await c.press('action');
    await page.waitForFunction(()=>!HP.game.player.drag);
    const after=await page.evaluate(()=> {
      const q=window.__carryTrace,b=HP.game.bodies.find(b=>b.e===q.e);
      if (!b) throw Error('Expected dropped body to remain on floor');
      return { x:q.e.x,y:q.e.y,bx:b.x,by:b.y };
    });
    assert.ok(Math.hypot(before.body.x-after.x,before.body.y-after.y)<=1,type+' body jumped after release');
    assert.ok(Math.hypot(before.shadow.x-after.x,before.shadow.y-after.y)<=1,type+' shadow jumped after release');
    assert.ok(Math.hypot(after.x-after.bx,after.y-after.by)<=1,type+' body registration mismatch');
    if (out) {
      await c.wait(1200);
      await page.screenshot({path:path.join(out,type+'-released.png')});
    }
    console.log(type+' ('+before.sprite+'): '+before.maxError.toFixed(2)+' px peak anchor error; '+before.grip.toFixed(1)+' px grip.');
  }
};
const HP_TILE=48;
