'use strict';

const assert = require('node:assert/strict');

async function measure(page, before = null) {
  return page.evaluate(before => {
    const G = HP.game;
    const samples = 2000;
    const prices = before || HP.weaponPrices;
    if (!prices) throw Error('Missing live weapon prices');
    const resale = w => before ? prices.sellGold[w.rar] : prices.resale(w);
    let nightmare;
    const missions = [];
    const cleanStats = { spotted: 0, alarms: 0, fought: false, vipKilled: false };
    const originalRandom = Math.random;
    let seed = 17;
    Math.random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    try {
      for (const [index, id] of HP.CAMPAIGN.entries()) {
        seed = 0x9105045 + index;
        const m = HP.missions[id];
        G.start(m);
        const roster = G.enemies.filter(e => e.type !== 'dog').map(e => ({ e, wave: 0 }));
        if (m.raid) {
          const sp = m.raid.spawns[0];
          m.raid.waves.forEach((types, i) => {
            for (const type of types) {
              if (type === 'dog') continue;
              const e = new HP.Enemy(type, 0, sp.x, sp.y, null, { reinforce: 1 });
              roster.push({ e, wave: i + 1 });
            }
          });
        }
        if (!roster.length) throw Error('No loot-bearing guards: ' + id);
        const baseFee = HP.ECON.feeBase(G.tier);
        const cleanFee = HP.contractFee(cleanStats);
        const approach = m.raid ? 'loud' : 'ghost';
        const routePay = Math.round(HP.routes.DEF[approach].pay * (1 + G.tier * .15));
        const roll = ({ e, wave }) => {
          if (G.raid) G.raid.wave = wave;
          const start = G.pickups.length;
          const pend = HP.bag.pend.length;
          G.dropLoot(e);
          let coins = HP.bag.pend.splice(pend).reduce((s, p) => s + p.coins, 0);
          const items = e.loot?.items || [];
          let pocketGold = 0, gunGold = 0, maxItem = coins;
          for (const item of items) {
            const value = item.wd ? resale(item.wd) : HP.ITEMS[item.id].val;
            pocketGold += value * (item.n || 1);
            maxItem = Math.max(maxItem, value);
          }
          for (const p of G.pickups.splice(start)) {
            if (p.kind === 'coin') {
              coins += p.data;
              maxItem = Math.max(maxItem, p.data);
            } else if (p.kind === 'weapon') {
              const value = resale(p.data);
              gunGold += value;
              maxItem = Math.max(maxItem, value);
            }
          }
          return { coins, pocketGold, gunGold, total: coins + pocketGold + gunGold, maxItem };
        };
        let firstMaxItem = 0, firstMaxTotal = 0;
        for (let n = 0; n < samples; n++) {
          const q = roll(roster[0]);
          firstMaxItem = Math.max(firstMaxItem, q.maxItem);
          firstMaxTotal = Math.max(firstMaxTotal, q.total);
        }
        // Stratify by actual roster slot so an extra sample of one body type
        // cannot distort its weight in the projected whole-contract total.
        const slots = roster.map(() => ({ coins: 0, pocketGold: 0, gunGold: 0, n: 0 }));
        let maxItem = 0;
        for (let n = 0; n < samples; n++) {
          const i = n % roster.length, q = roll(roster[i]), slot = slots[i];
          slot.n++;
          for (const k of ['coins', 'pocketGold', 'gunGold']) slot[k] += q[k];
          maxItem = Math.max(maxItem, q.maxItem);
        }
        const projected = key => Math.round(slots.reduce((sum, s) => sum + s[key] / s.n, 0));
        const coins = projected('coins'), pockets = projected('pocketGold'), guns = projected('gunGold');
        missions.push({ id, tier: G.tier, eligible: roster.length, firstType: roster[0].e.type,
          firstMaxItem, firstMaxTotal, maxItem, coins, pockets, guns, corpses: coins + pockets + guns,
          baseFee, cleanFee, approach, repeatPay: cleanFee + routePay });
        if (index === 0) {
          const previousDifficulty = HP.profile.diff, previousRun = HP.run;
          const seededRandom = Math.random;
          try {
            HP.profile.diff = 2;
            HP.run = { mods: ['bounty'] };
            let maxTotal = 0, maxItem = 0;
            for (let n = 0; n < samples; n++) {
              const q = roll(roster[0]);
              maxTotal = Math.max(maxTotal, q.total);
              maxItem = Math.max(maxItem, q.maxItem);
            }
            // The low end of the random stream chooses the rare weapon branch,
            // a utility roll and a coin payout together.
            Math.random = () => 0;
            const jackpot = roll(roster[0]);
            nightmare = { maxTotal, maxItem, jackpot };
          } finally {
            Math.random = seededRandom;
            HP.profile.diff = previousDifficulty;
            HP.run = previousRun;
          }
        }
      }
      const progression = prices.buyGold.slice(1).map((buy, i) => {
        const tier = i * 2, salvage = prices.buySalvage[i + 1], upgrade = prices.upgradeGold[i + 1];
        const pay = HP.ECON.fee(cleanStats, tier) + Math.round(HP.routes.DEF.ghost.pay * (1 + tier * .15));
        const salvagePay = 3 + tier;
        const buyPayRatio = Math.max(buy / pay, salvage / salvagePay);
        const upgradePayRatio = upgrade == null ? null : upgrade / pay;
        return {
          rarity: i + 1, tier, pay, salvagePay, buy, salvage, upgrade,
          buyPayRatio: +buyPayRatio.toFixed(2),
          upgradePayRatio: upgradePayRatio == null ? null : +upgradePayRatio.toFixed(2),
          buyRuns: Math.ceil(buyPayRatio),
          upgradeRuns: upgrade == null ? null : Math.ceil(upgradePayRatio),
        };
      });
      return { samples, missions, progression, nightmare };
    } finally {
      Math.random = originalRandom;
    }
  }, before);
}

async function verifySaves(page) {
  await page.evaluate(() => localStorage.removeItem('hp_profile'));
  await page.reload({ waitUntil: 'load' });
  assert.equal(await page.evaluate(() => HP.profile.gold), 1500, 'Fresh starter wallet');
  const legacy = await page.evaluate(() => ({
    ...HP.profile, gold: 1234, econ: undefined, stash: [
      { id: 'pistol', rar: 0, affix: null }, { id: 'rifle', rar: 2, affix: null },
    ], equip: [1, 0], loot: { cashroll: 4 },
  }));
  await page.evaluate(p => HP.save('profile', p), legacy);
  await page.reload({ waitUntil: 'load' });
  const snapshot = () => page.evaluate(() => {
    const p = HP.profile;
    return { gold: p.gold, stash: p.stash, equip: p.equip, loot: p.loot, econ: p.econ };
  });
  const first = await snapshot();
  assert.equal(first.gold, 3702, 'Legacy gold conversion');
  assert.deepEqual(first.stash, legacy.stash);
  assert.deepEqual(first.equip, legacy.equip);
  assert.deepEqual(first.loot, legacy.loot);
  await page.evaluate(() => HP.saveProfile());
  await page.reload({ waitUntil: 'load' });
  assert.deepEqual(await snapshot(), first, 'Reload must preserve earned currency and equipment');
  await page.evaluate(p => HP.save('profile', { ...p, gold: 4321, econ: 2 }), legacy);
  await page.reload({ waitUntil: 'load' });
  assert.equal((await snapshot()).gold, 4321, 'Existing economy-2 wallet');
  assert.equal(await page.evaluate(() => HP.weaponPrices.resale(HP.profile.stash[1])), 90,
    'Existing rifle keeps its original resale value');
}

async function verifyCheckpointCoins(page) {
  const balances = await page.evaluate(() => {
    const g = HP.game;
    HP.profile.mission = 'tower';
    HP.go('play');
    const wallet = HP.profile.gold;
    g.player.coins = 75;
    HP.snapshot();
    const checkpoint = g.cp.coins;
    g.player.coins += 5;
    g.player.dead = true;
    HP.endMission(false);
    const first = HP.profile.gold - wallet;
    HP.go('checkpoint');
    const restored = g.player.coins;
    g.player.coins += 7;
    g.player.dead = true;
    HP.endMission(false);
    return { checkpoint, first, restored, both: HP.profile.gold - wallet };
  });
  assert.deepEqual(balances, { checkpoint: 75, first: 0, restored: 75, both: 0 },
    'Checkpoint retries keep provisional cash without banking on death');
}

module.exports = async function economy(page) {
  await verifySaves(page);
  const report = await measure(page);
  validate(report);
  await verifyCheckpointCoins(page);
  // The public campaign uses its own fees, roster sizes, side jobs and workbench prices.
  await page.evaluate(() => localStorage.clear());
  const url = new URL(page.url());
  url.searchParams.delete('nopace');
  url.searchParams.set('pace', '1');
  await page.goto(url.href, {waitUntil:'load'});
  await page.waitForFunction(() => window.HP?.pace?.on);
  assert.equal(await page.evaluate(() => HP.profile.gold), 0, 'First paced contract starts with an empty wallet');
  const paced = await measure(page);
  assert.equal(paced.missions.length, await page.evaluate(() => HP.pace.chain.length));
  validate(paced);
};
module.exports.measure = measure;
module.exports.verifySaves = verifySaves;

function validate({ missions, progression, nightmare }) {
  const first = missions[0];
  assert.ok(first.firstMaxItem <= first.baseFee * .1, 'First guard item exceeds 10% of fee');
  assert.ok(first.firstMaxTotal <= first.baseFee * .1, 'First guard combined drops exceed 10% of fee');
  assert.ok(nightmare.maxTotal <= first.baseFee * .1 && nightmare.jackpot.total <= first.baseFee * .1,
    'Nightmare first guard combined drops exceed 10% of base fee');
  assert.ok(nightmare.jackpot.gunGold > 0 && nightmare.jackpot.coins > 0,
    'Nightmare jackpot must exercise both gun and coin proceeds');
  for (const m of missions) {
    assert.ok(m.cleanFee >= 1.2 * m.corpses, m.id + ' clean fee must exceed whole-roster loot by 20%');
  }
  for (const property of ['buyRuns', 'upgradeRuns']) {
    let previous = 0;
    for (const row of progression) {
      if (row[property] == null) continue;
      const difference = row[property] - previous;
      assert.ok(difference >= 1 && difference <= 2, 'Rarity ' + row.rarity + ' ' + property + ': ' + row[property]);
      previous = row[property];
    }
  }
}
