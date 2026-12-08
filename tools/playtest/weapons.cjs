'use strict';

const assert = require('node:assert/strict');

async function measure(page) {
  return page.evaluate(() => {
    const g = HP.game, input = HP.input, fx = HP.fx;
    const step = 1 / 120;
    const results = [];
    const catalogue = [
      ...Object.keys(HP.WEAPONS).map(id => ({ id })),
      ...Object.entries(HP.UNIQUES).map(([unique, data]) => ({ id: data.base, unique })),
    ];
    for (const { id, unique } of catalogue) {
      const key = unique || id;
      const check = (test, msg) => { if (!test) throw Error(key + ': ' + msg); };
      g.start(HP.missions.range);
      // A clear range removes point-blank bonuses and aim-assist delays.
      g.enemies.length = 0;
      const p = g.player;
      const weapon = unique ? HP.makeUnique(unique) : HP.makeWeapon(id, 0, null);
      p.weapons = [weapon, null];
      p.wi = 0;
      // Measure the manual gamepad trigger independently of touch target acquisition.
      input.touchAimMode = false;
      input.mode = 'twin';
      Object.assign(input.aim, { active: true, x: 1, y: 0, mag: 1 });
      const tick = () => {
        g.time += step;
        p.update(step, step);
      };
      // Let the LMG enter its idle spin state before measuring its first burst.
      input.held.fire = false;
      tick();
      const shots = [], kicks = [], shells = [];
      const sampleCount = weapon.spin ? 14 : unique === 'metronome' ? 5 : 3;
      input.held.fire = true;
      for (let n = 0; shots.length < sampleCount && n < 1600; n++) {
        const before = g.stats.shots, x = fx.kick.x, y = fx.kick.y;
        const partCount = fx.parts.length;
        tick();
        if (g.stats.shots !== before) {
          shots.push(g.time);
          kicks.push(Math.hypot(fx.kick.x - x, fx.kick.y - y));
        }
        if (id === 'veil' && fx.parts.slice(partCount).some(q => q.kind === 'shell')) shells.push(g.time);
      }
      input.held.fire = false;
      check(shots.length === sampleCount && g.bullets.length >= sampleCount, 'trigger must emit projectiles');
      const shotNoise = g.noises.find(n => n.kind === 'shot' && n.mine);
      check(shotNoise && Math.abs(shotNoise.r - weapon.noise) < .01, 'on-range shot noise event');
      if (unique === 'metronome') check(g.bullets[4].crit, 'fifth round must register a critical');
      const burst = shots.slice(1).map((t, i) => t - shots[i]);
      const H = HP.gunfeel.of(weapon);
      check(HP.gunfeel.TABLE[id] === H, 'weapon must resolve its explicit handling row');
      check(Math.abs(kicks[0] - H.kick * (1 + H.kickUp)) < .01, 'first camera recoil impulse ' + kicks[0]);
      const expectedCycle = weapon.spin ? 1 / (HP.WEAPONS[id].rof * .42) : 1 / weapon.rof;
      const roundCycle = weapon.mag === 1 ? Math.max(expectedCycle, weapon.reload * 1.22) : expectedCycle;
      check(Math.abs(burst[0] - roundCycle) < step * 2, 'first actual cycle ' + burst[0] + ' expected ' + roundCycle);
      if (weapon.spin) check(burst.at(-1) < burst[0] * .65, 'LMG sustained fire must spin up');

      // A dry reload always consumes a real reserve round for every new round
      // in the chamber, including the pump-action gun's individual shell feeds.
      weapon.ammo = 0;
      weapon.reserve = weapon.mag * 2;
      if (!(p.reloadT > 0)) p.startReload();
      const dryStart = g.time, reserve = weapon.reserve, inserts = [];
      for (let n = 0; p.reloadT > 0 && n < 1500; n++) {
        const before = weapon.ammo;
        tick();
        if (weapon.ammo > before) inserts.push({ time: g.time - dryStart, count: weapon.ammo - before });
      }
      const dryReload = g.time - dryStart;
      check(weapon.ammo === weapon.mag && reserve - weapon.reserve === weapon.mag, 'dry reload ammo conservation');
      const byShell = HP.gunfeel.byShell(weapon);
      const reload = HP.gunfeel.reloadTime(weapon);
      const targetDry = byShell ? reload : reload * 1.22;
      check(Math.abs(dryReload - targetDry) <= step * ((byShell ? weapon.mag : 1) + 1),
        'dry reload measured ' + dryReload + ' expected ' + targetDry);
      if (byShell) {
        check(inserts.length === weapon.mag && inserts.every(q => q.count === 1), 'must feed individual shells');
        check(Math.abs(inserts[0].time - .48) < step * 2, 'first shell feed');
        check(inserts.slice(1).every((q, i) => Math.abs(q.time - inserts[i].time - .42) < step * 2), 'subsequent shell feed');
      } else {
        check(inserts.length === 1 && inserts[0].count === weapon.mag, 'magazine must seat once');
      }
      let tacticalReload = null;
      if (!byShell && weapon.mag > 1) {
        weapon.ammo = weapon.mag - 1;
        p.startReload();
        const tacticalStart = g.time;
        for (let n = 0; p.reloadT > 0 && n < 1500; n++) tick();
        tacticalReload = g.time - tacticalStart;
        check(Math.abs(tacticalReload - reload) <= step * 2, 'tactical reload clock');
        check(weapon.ammo === weapon.mag + (weapon.kind === 'shotgun' ? 0 : 1), 'chamber retention');
      }
      if (id === 'veil') {
        check(weapon.suppressed && weapon.noise === 55 && weapon.mag === 3, 'suppressed three-round scout');
        check(H.eject === 'bolt' && H.rel === 'bolt' && shells.length >= 1 &&
          Math.abs(shells[0] - shots[0] - .45) <= step * 2, 'spent case must eject on bolt cycle');
      }
      results.push({ key, id, unique: !!unique, cycle: +burst[0].toFixed(4), kick: +kicks[0].toFixed(4),
        dryReload: +dryReload.toFixed(4), tacticalReload: tacticalReload && +tacticalReload.toFixed(4),
        rounds: weapon.mag, noise: shotNoise.r, insertions: inserts.length });
    }
    return results;
  });
}

module.exports = async function weapons(page) {
  const results = await measure(page);
  const standard = results.filter(row => !row.unique);
  for (const field of ['cycle', 'kick', 'dryReload']) {
    const seen = new Map();
    for (const row of standard) {
      assert.ok(!seen.has(row[field]), row.key + ' and ' + seen.get(row[field]) + ' share ' + field + ' ' + row[field]);
      seen.set(row[field], row.key);
    }
  }
  const get = key => results.find(r => r.key === key);
  // The special editions retain their base handling except for the changes
  // advertised by their own item descriptions.
  assert.ok(get('widow').noise < get('pistol').noise);
  assert.ok(get('lastrites').insertions === get('shotgun').insertions + 2);
  assert.ok(get('coldcomfort').cycle < get('sniper').cycle);
  assert.ok(get('oathkeeper').rounds === get('rifle').rounds + 5);
  assert.ok(get('vesper').cycle < get('stiletto').cycle);
  assert.ok(get('judge').dryReload < get('revolver').dryReload);
  assert.ok(get('nightingale').dryReload < get('crossbow').dryReload);
  assert.ok(get('veil').kick < get('sniper').kick && get('veil').noise < get('dmr').noise,
    'Veil Scout must have lighter recoil than the sniper and a quieter report than the DMR');
};
module.exports.measure = measure;
