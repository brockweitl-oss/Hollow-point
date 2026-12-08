const assert = require('node:assert/strict');
const { deploy } = require('./contracts.cjs');

module.exports = async function stealthPay(page) {
  const cases = [
    ['Ghost', {}, 'ghost', 1],
    ['quiet KO', {combat:true, knockouts:2, kills:2}, 'ko', .9],
    ['quiet kill', {combat:true, lethalKills:1, kills:1}, 'hunter', .75],
    ['mixed unseen', {knockouts:2, lethalKills:1, kills:3}, 'hunter', .75],
    ['identified KO', {spotted:1, knockouts:1, kills:1}, 'ko', .75],
    ['KO discovered', {knockouts:1, bodyDiscovered:true, foundKO:true}, 'loud', .65],
    ['dead discovered', {lethalKills:1, bodyDiscovered:true, foundDead:true}, 'loud', .60],
    ['both discovered', {knockouts:1, lethalKills:1, bodyDiscovered:true, foundKO:true, foundDead:true}, 'loud', .60],
    ['alarm', {alarms:1, bodyDiscovered:true, foundKO:true}, 'loud', .50],
    ['side contract', {knockouts:1, kills:1}, 'ko', .90, 'j_tower_recon'],
    ['open firefight', {fought:true, lethalKills:1, vipKilled:true}, 'loud', .50],
  ];
  for (const [name, stats, key, rate, id = 'tower'] of cases) {
    if (id === 'tower') await deploy(page, id);
    else await page.evaluate(id => {
      HP.profile.mission = id;
      HP.go('brief');
      HP.go('play');
    }, id);
    const data = await page.evaluate(stats => {
      const g = HP.game, profile = HP.profile;
      Object.assign(g.stats, stats);
      const fullFee = HP.contractFee({spotted:0, alarms:0, fought:false});
      const targetBonus = stats.vipKilled ? HP.ECON.vipBonus(g.tier) : 0;
      const fullBonus = Math.round(HP.APPROACH.ghost.pay * (1 + g.tier * .15));
      const oldFee = HP.contractFee, credits = [];
      const xp0 = g.xp || 0, rep0 = profile.rep;
      let fee, wallet = profile.gold;
      const desc = Object.getOwnPropertyDescriptor(profile, 'gold');
      Object.defineProperty(profile, 'gold', {
        configurable:true, enumerable:true, get:() => wallet,
        set:value => { credits.push(value-wallet); wallet=value; },
      });
      HP.contractFee = (...args) => (fee = oldFee(...args));
      try {
        HP.ui.results(true);
        const banked = wallet, xpBanked = g.xp, repBanked = profile.rep;
        HP.ui.results(true);
        const heading = document.querySelector('#res-route strong').textContent;
        return {fullFee, fullBonus, targetBonus, fee, credits, duplicate:wallet-banked, key:g.rt.key,
          xp:xpBanked-xp0, rep:repBanked-rep0, duplicateXP:g.xp-xpBanked, duplicateRep:profile.rep-repBanked,
          paid:heading, reason:document.querySelector('#res-route strong + div').textContent,
          master:!!profile.routes[g.mission.id][g.rt.key]};
      } finally {
        HP.contractFee = oldFee;
        Object.defineProperty(profile,'gold',{...desc,value:wallet});
      }
    }, stats);
    const fee = Math.round(data.fullFee * rate) + data.targetBonus;
    const bonus = Math.round(data.fullBonus * rate);
    assert.equal(data.key, key, name);
    const completionXP = Math.round(850 * rate * .6);
    const targetXP = stats.vipKilled ? 120 : 0;
    assert.equal(data.xp, completionXP + targetXP, name + ' paced XP credited');
    assert.equal(data.rep, Math.round(90 * rate), name + ' reputation credited');
    assert.equal(data.duplicateXP, 0, name + ' duplicate XP');
    assert.equal(data.duplicateRep, 0, name + ' duplicate reputation');
    assert.equal(data.fee, fee, name + ' contract fee');
    assert.ok(data.credits.includes(fee) && data.credits.includes(bonus), name + ' banked rewards');
    assert.ok(data.paid.includes('+' + bonus + ' gold'), name + ' approach receipt');
    assert.ok(data.reason.includes(Math.round(rate * 100) + '% of Ghost'), name + ' percentage');
    assert.equal(data.duplicate, 0, name + ' duplicate settlement');
    assert.equal(data.master, true, name + ' mastery credit');
  }
};
