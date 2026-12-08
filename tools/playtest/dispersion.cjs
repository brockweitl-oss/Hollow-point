'use strict';

module.exports = async function dispersion(page) {
  const result = await page.evaluate(() => {
    const g = HP.game, i = HP.input;
    g.start(HP.missions.range);
    g.enemies = [];
    const p = g.player;
    i.touchAimMode = false;
    i.mode = 'twin';
    i.mouse.used = false;
    Object.assign(i.aim, {active:true, mag:1, x:1, y:0});

    function equip(id) {
      p.weapons = [HP.makeWeapon(id, 0, null), null];
      p.wi = 0;
      p.bloom = p.gfHeat = p.fireCd = p.reloadT = 0;
      p.gfLast = undefined;
      p.vx = p.vy = 0;
      p.ang = 0;
      p.stance = 'stand';
    }
    const check = (ok, message) => { if (!ok) throw Error(message); };
    const width = () => {
      const sight = HP.gunfeel.sightAngles(p, p.w);
      return sight.right - sight.left;
    };
    const step = 1 / 120;
    function tick(count) {
      for (let n = 0; n < count; n++) { g.time += step; p.update(step, step); }
    }
    equip('pistol');
    const pistolRest = width();
    p.vx = 105;
    const pistolWalk = width();
    check(pistolWalk > pistolRest && pistolWalk < pistolRest * 1.15, 'walking pistol lost precision');
    p.vx = 0;
    p.stance = 'crouch';
    check(width() < pistolRest, 'crouch spread');
    equip('veil');
    const scoutRest = width();
    p.vx = 195;
    const scoutRun = width();
    tick(32);
    const scoutSettled = width();
    check(scoutRun > scoutRest * 5 && scoutSettled < scoutRest * 1.1, 'scout did not settle after planting feet');

    equip('smg');
    const smgCold = width();
    i.held.fire = 1;
    tick(110);
    i.held.fire = 0;
    const smgBurst = width();
    check(g.stats.shots >= 8 && smgBurst > smgCold * 1.6, 'sustained burst did not widen');
    tick(100);
    check(width() < smgCold * 1.02, 'released trigger did not settle');

    // At both ends of the random range, every projectile must land at the indicated angle.
    let bullets = 0;
    for (const id of Object.keys(HP.WEAPONS)) for (const edge of [0, 1]) {
      equip(id);
      const weapon = p.w;
      weapon.ammo = 5;
      p.vx = 95;
      p.bloom = .6;
      p.gfHeat = 4;
      p.gfN = 2;
      p.gfDir = 1;
      p.gfLast = g.time;
      const sight = HP.gunfeel.sightAngles(p, weapon);
      const before = g.bullets.length;
      const random = Math.random;
      try {
        Math.random = () => edge ? .999999 : 0;
        check(p.tryShoot(null, null), id + ' actual shot');
      } finally { Math.random = random; }
      const batch = g.bullets.slice(before);
      check(batch.length === (weapon.pellets || 1), id + ' pellet count');
      for (const round of batch) {
        const a = HP.angDiff(0, Math.atan2(round.vy, round.vx));
        check(Math.abs(a - (edge ? sight.right : sight.left)) < .00001, id + ' sight disagrees with projectile at ' + a);
        bullets++;
      }
    }
    equip('smg');
    const angles = HP.gunfeel.sightAngles;
    let draws = 0;
    try {
      HP.gunfeel.sightAngles = (...args) => { draws++; return angles(...args); };
      i.touchAimMode = i.aim.active = true;
      HP.render.frame(step, step);
      check(draws === 1, 'touch sight missing');
      i.touchAimMode = false;
      Object.assign(i.mouse, {used:true, x:300, y:160});
      HP.render.frame(step, step);
      check(draws === 2, 'mouse sight missing');
    } finally { HP.gunfeel.sightAngles = angles; }
    return {bullets, pistolWalk:pistolWalk/pistolRest, smgBurst:smgBurst/smgCold, scoutSettled:scoutSettled/scoutRest};
  });
  console.log('Actual projectile bounds and two sight modes:', JSON.stringify(result));
};
