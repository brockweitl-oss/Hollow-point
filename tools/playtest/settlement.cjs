const assert = require('node:assert/strict');

module.exports = async function settlement(page) {
  const loss = await page.evaluate(() => {
    const P = HP.profile, G = HP.game;
    P.mission = 'tower';
    P.diff = 1;
    HP.run = { id:'tower', key:'fixture', kind:'daily', mods:['clock'], gold:123, rep:14, salv:3 };
    HP.go('play');
    const start = { xp:P.xp, gold:P.gold, level:P.level };
    G.live.clock = 63;
    HP.addXP(300);
    G.player.coins = 75;
    G.bag.items.push({id:'bonds', n:2, x:0, y:0});
    G.pickups = [];
    HP.snapshot();
    G.updateSecurity(.01);
    const at = HP.settlement.risk();
    G.player.coins += 5;
    HP.addXP(3000);
    G.player.dead = true;
    G.done = true;
    HP.ui.results(false);
    return {start, at, after:{ xp:P.xp, gold:P.gold, level:P.level }, saved:HP.load('resume')?.cp?.delivery,
      retry:document.getElementById('settlement-summary').innerText,
      bonds:HP.ITEMS.bonds.val };
  });
  assert.deepEqual(loss.after, loss.start, 'Failed contract must not bank field XP or cash');
  assert.equal(loss.at.gold, 75 + loss.bonds * 2);
  assert.equal(loss.at.xp, 180);
  assert.equal(loss.saved.clock, 63);
  assert.match(loss.retry, /retry restores/i);
  await page.reload({waitUntil:'load'});
  const win = await page.evaluate(() => {
    const P = HP.profile, G = HP.game;
    HP.run = null;
    P.diff = 0;
    HP.go('continue');
    const replay = { xp:G.xp, gold:G.player.coins, diff:P.diff, clock:G.live.clock, key:HP.run?.key,
      bonds:G.bag.items.find(it => it.id === 'bonds')?.n, pickups:G.pickups.length };
    const wallet = P.gold;
    const make = fieldGold => Object.assign(HP.makeWeapon('pistol', 0), {fieldGold});
    while (P.stash.length < 24) P.stash.push({id:'pistol', rar:0});
    G.player.weapons = [make(7), Object.assign(make(42), {stash:true})];
    G.bag.items.push({wd:make(9), x:2, y:1});
    const risk = HP.settlement.risk();
    G.done = true;
    G.stats.time = 39.45;
    Object.assign(G.stats, {kills:1, lethalKills:1});
    HP.ui.results(true);
    const bank = JSON.stringify(P);
    HP.ui.results(true);
    return { replay, risk, paid:P.gold-wallet, rec:P.lastReceipt, stored:HP.load('profile').lastReceipt,
      best:P.best.tower, once:JSON.stringify(P) === bank, cleared:HP.load('resume',null) === null,
      size:P.stash.length, done:P.live.done.fixture, ui:document.getElementById('settlement-summary').innerText };
  });
  assert.deepEqual(win.replay, {xp:180, gold:75, diff:1, clock:63, key:'fixture', bonds:2, pickups:0});
  assert.equal(win.risk.gold, loss.at.gold + 16);
  assert.equal(win.rec.gold, win.paid);
  assert.equal(win.rec.coins, 75);
  assert.equal(win.rec.fieldXP, 180);
  assert.deepEqual(win.rec.overflow, {count:2, gold:16});
  assert.equal(win.size, 24);
  assert.equal(win.best.rating, 'HUNTER');
  assert.equal(win.best.time, 39.45);
  assert.equal(win.best.bestGrade, 'HUNTER');
  assert.match(win.ui, /2 sold for 16/);
  assert.deepEqual(win.rec, win.stored);
  assert.ok(win.cleared && win.once && win.done);

  const swap = await page.evaluate(async () => {
    const P = HP.profile;
    document.querySelector('#settlement-summary button').click();
    await new Promise(resolve => requestAnimationFrame(resolve));
    const locked = document.querySelector('#sf-overflow button').disabled;
    const amount = P.overflowSales[0].amount, value = HP.weaponPrices.resale(P.stash[23]);
    document.querySelector('[data-sf="wsel:23"]').click();
    const balance = P.gold;
    const button = document.querySelector('#sf-overflow button');
    button.click();
    button.click();
    return { locked, remaining:P.overflowSales.length, amount, refund:value,
      recovered:P.stash[23].fieldGold, posted:P.gold - balance, saved:HP.load('profile').overflowSales.length };
  });
  assert.equal(swap.locked, true);
  assert.equal(swap.remaining, 1);
  assert.equal(swap.saved, 1);
  assert.equal(swap.recovered, swap.amount);
  assert.equal(swap.posted, swap.refund - swap.amount);
  const replay = await page.evaluate(() => {
    const P = HP.profile, G = HP.game;
    P.mission = 'tower';
    HP.go('play');
    const start = P.gold;
    G.stats.time = 71;
    G.done = true;
    HP.ui.results(true);
    return {best:P.best.tower, paid:P.gold - start, receipt:P.lastReceipt.gold, offer:HP.run};
  });
  assert.equal(replay.best.rating, 'HUNTER', 'Fastest time keeps its actual grade');
  assert.equal(replay.best.bestGrade, 'GHOST', 'Best grade survives independent of time');
  assert.equal(replay.paid, replay.receipt);
  assert.equal(replay.offer, null);

  // Legacy saves have no deployment ledger and already awarded XP.
  const durable = await page.evaluate(() => {
    const P = HP.profile, G = HP.game;
    P.mission = 'tower';
    HP.go('play');
    G.player.coins = 11;
    G.bag.items.push({id:'bonds', x:0, y:0});
    HP.snapshot();
    delete G.cp.delivery;
    HP.run = {id:'tower', key:'other', mods:['clock']};
    G.bag.items.length = 0;
    HP.go('checkpoint');
    const legacy = { coins:G.player.coins, xp:G.xp, run:HP.run, n:G.bag.items.length };
    HP.snapshot();
    G.updateSecurity(.01);
    const id = G.delivery.id, start = P.gold;
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k, v) {
      if (k === 'hp_profile') throw new DOMException('Full', 'QuotaExceededError');
      return save.apply(this, arguments);
    };
    try {
      G.done = true;
      HP.ui.results(true);
    } finally { Storage.prototype.setItem = save; }
    const recovery = JSON.parse(localStorage.getItem('hp_resume'))?.cp?.delivery?.id;
    const button = Array.from(document.querySelectorAll('#settlement-summary button')).find(b => /retry save/i.test(b.textContent));
    const balance = P.gold;
    button?.click();
    return { legacy, preserved:recovery === id, saved:HP.load('profile').lastReceipt.id === id,
      once:balance === P.gold && P.gold - start === P.lastReceipt.gold, retried:button?.disabled };
  });
  assert.deepEqual(durable.legacy, {coins:11, xp:0, run:null, n:1});
  assert.ok(durable.preserved && durable.saved && durable.once && durable.retried, JSON.stringify(durable));
  const siege = await page.evaluate(() => {
    const P = HP.profile, G = HP.game;
    P.mission = 'endless';
    HP.go('play');
    const p = G.player;
    const items = Object.keys(HP.WEAPONS).map(k => HP.makeWeapon(k,0));
    const unique = [...new Map(items.map(w => [w.id,w])).values()].slice(0,3);
    if (unique.length < 3) throw Error('Need three test items');
    p.weapons = unique.slice(0,2).map(w => Object.assign(w, {stash:true}));
    G.pickups = [{kind:'weapon', data:unique[2]}];
    const baseline = G.stats.loot || 0;
    for (let i=0; i<100; i++) p.takeWeapon(G.pickups[0]);
    const counted = G.stats.loot-baseline, held = HP.settlement.risk().count;
    p.coins = 20;
    HP.addXP(100);
    G.raid.wave = 1;
    G.enemies = [];
    G.bag.items = [{id:'bonds',x:0,y:0}];
    G.updateSecurity(.01);
    G.raid.wave = 2;
    G.enemies.push({dead:false});
    p.coins += 35;
    HP.addXP(200);
    const risk = HP.settlement.risk();
    G.done = true;
    HP.ui.results(false);
    HP.go('title'); // No render of the synthetic remaining-wave placeholder.
    return {counted,held,coins:risk.coins,xp:risk.xp,safeXP:P.lastReceipt.fieldXP,safeCoins:P.lastReceipt.coins,wave:P.board[0].wave};
  });
  assert.deepEqual(siege, {counted:1, held:0, coins:35, xp:120, safeXP:60, safeCoins:20, wave:1});
  const escrow = await page.evaluate(()=>{
    const P=HP.profile;
    HP.go('title');P.mission='tower';HP.go('play');
    P.overflowSales=[];
    while(P.stash.length<24)P.stash.push({id:'pistol',rar:0});
    const unique=Object.assign(HP.makeWeapon('sniper',5),{id:'sniper',rar:5,uniq:'coldcomfort'});
    const value=HP.weaponPrices.resale(unique);
    HP.game.player.weapons=[unique];
    HP.game.bag.items=[];
    HP.game.done=true;
    HP.ui.results(true);
    const held=P.lastReceipt.overflow.held, saved=HP.load('profile').overflowSales[0]?.held;
    HP.go('safe'); HP.sfTab('armory'); HP.sfRender();
    const sell=document.querySelector('#sf-overflow button:last-child');
    if(!sell||sell.hidden)throw Error('Unique sale missing');
    const start=P.gold;
    sell.click();
    const protectedOnce=start===P.gold && sell.textContent.startsWith('Confirm sale');
    sell.click();sell.click();
    return {held,saved,protectedOnce,one:P.gold-start===value,remaining:P.overflowSales.length};
  });
  assert.deepEqual(escrow,{held:1,saved:true,protectedOnce:true,one:true,remaining:0});
};
