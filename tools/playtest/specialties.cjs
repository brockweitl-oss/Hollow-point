'use strict';
const assert = require('node:assert/strict');

module.exports = async function specialties(page) {
  const select = async (kit, perk) => {
    await page.click('[data-kit="'+kit+'"]');
    await page.click('#sp-open');
    await page.waitForSelector('#sp-modal[open]');
    await page.click('[data-spec="'+perk+'"]');
    await page.click('#sp-apply');
    assert.equal(await page.evaluate(id=>HP.profile.specialties[id],kit),perk);
  };
  await page.click('#scr-title [data-go=brief]');
  await page.waitForSelector('#sp-open');
  await select('standard','relay');
  await select('anchor','shelter');
  await select('runner','tailwind');
  await page.reload();
  await page.waitForSelector('#scr-title.on');
  assert.deepEqual(await page.evaluate(()=>HP.profile.specialties),
    {standard:'relay',anchor:'shelter',runner:'tailwind'});

  const data = await page.evaluate(()=>{
    const G = HP.game, P = HP.profile, S = HP.specialties;
    const tests = {};
    const start = (kit,skill) => {
      P.fieldKit = kit;
      P.specialties[kit] = skill;
      G.start(HP.missions.tower);
      S.tick(.01);
      return G.player;
    };
    let p=start('standard','relay');
    p.focus=10; p.sigCd=30;
    G.obj.drive.done=true;
    S.tick(.01); S.tick(.01);
    tests.relay = [p.focus,p.sigCd];
    p=start('standard','patch');
    p.hp=30; G.obj.drive.done=true;
    S.tick(.01); S.tick(.01);
    tests.patch = p.hp;
    p=start('runner','tailwind');
    p.state='roll'; S.tick(.01);
    const fast=p.kitSpeed;
    p.state='normal'; G.time+=3; S.tick(.01);
    tests.tailwind = [fast.toFixed(3),p.kitSpeed];
    p=start('runner','flow');
    p.focus=10;
    for(let i=0;i<30;i++){ p.x-=HP.T*.5; S.tick(.1); }
    tests.flow=p.focus;
    p=start('anchor','rebound');
    p.focus=10; p.hp-=5; S.tick(.01); p.hp-=5; S.tick(.01);
    tests.rebound=p.focus;
    p=start('anchor','shelter');
    p.hp=40; S.tick(.01);
    for(let i=0;i<121;i++) S.tick(.05);
    const healed=p.hp;
    p.x+=5; S.tick(.05);
    for(let i=0;i<42;i++) S.tick(.05);
    tests.shelter=[healed,p.hp,G.stats.specUses];
    HP.snapshot();
    P.specialties.anchor='rebound';
    HP.go('checkpoint');
    tests.checkpoint=[G.stats.specialty,G.stats.specUses];
    HP.go('title');
    P.kitWins={standard:'tower'};
    S.record('standard','tower');
    tests.legacy=S.wins('standard');
    S.record('standard','audit'); S.record('standard','audit');
    S.record('standard','docks');
    p=start('standard','patch');
    p.hp=30; G.obj.drive.done=true; S.tick(.01);
    tests.max=[S.wins('standard').length,G.stats.specialtyRank,p.hp];
    G.start(HP.missions.tr1);
    tests.training=!!G.stats.specialty;
    return tests;
  });
  assert.deepEqual(data,{
    relay:[20,15],patch:46,tailwind:['1.288',1.15],flow:16,rebound:22,
    shelter:[55,70,2],checkpoint:['shelter',2],legacy:['tower'],max:[3,2,60],training:false
  });
};
