// A deployment owns everything found in the field until the results screen.
'use strict';
(() => {
  const G = HP.game, P = HP.profile, U = HP.ui;
  const $ = id => document.getElementById(id);
  const runId = () => globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
  const valid = m => m && !m.training && !m.roomPractice && !m.tutorial && !m.circuit && m.id !== 'prologue';
  const copy = value => value && structuredClone(value);
  let retrying = false;

  // Do not value the player's own loadout or count stacks twice. Cash and
  // appraised inventory stay separate because only the former hits the wallet.
  function risk() {
    const d = G.delivery;
    if (!d || d.closed) return { gold:0, coins:0, cargo:0, xp:0, count:0, secured:0 };
    const coins = Math.max(0, (G.player.coins || 0) - d.safeCoins);
    let cargo = 0, count = 0, secured = d.safeCoins, safeCount = 0;
    for (const it of G.bag?.items || []) {
      if (it.wd?.stash) continue;
      const n = it.wd ? 1 : Math.max(1, Math.floor(it.n) || 1);
      const val = it.wd ? HP.weaponPrices.resale(it.wd) : (HP.ITEMS[it.id]?.val || 0) * n;
      if (it.sec) { secured += val; safeCount += n; }
      else { cargo += val; count += n; }
    }
    for (const w of G.player.weapons) if (w && !w.stash) {
      count++;
      cargo += HP.weaponPrices.resale(w);
    }
    return { gold:coins + cargo, coins, cargo, xp:d.xp - d.safeXP, count, secured, safeCount };
  }
  function lock() {
    const d = G.delivery;
    if (!d || d.field) return;
    d.field = risk();
    // Salvage rewards variety actually brought home. Repacking a stack and
    // putting the same object down repeatedly cannot add another share.
    const lots = new Set();
    for (const it of G.bag?.items || []) if (!it.wd?.stash) lots.add(it.wd ? 'w/' + it.wd.id : it.id);
    for (const w of G.player.weapons) if (w && !w.stash) lots.add('w/' + w.id);
    d.salvageLots = lots.size;
    if (G.raid) d.clearedWaves = Math.max(0, G.raid.wave - Number(G.enemies.some(e => !e.dead && !e.gdSurr)));
  }
  HP.settlement = {
    risk, lock,
    fieldXP(amount) {
      const d = G.delivery;
      if (!d || d.settling) return false;
      if (!d.closed && !d.field) d.xp += amount;
      return true;
    },
    secure(wave) {
      const d = G.delivery;
      if (!d || wave <= d.clearedWaves) return;
      d.safeCoins = G.player.coins || 0;
      d.safeXP = d.xp;
      d.clearedWaves = wave;
    },
    snapshot() {
      const d = G.delivery;
      if (!d) return null;
      return {
        id:d.id, xp:d.xp, risk:risk(), diff:P.diff,
        offer:copy(HP.run), clock:G.live?.clock, focus:G.live?.f0,
        pickups:copy(G.pickups)
      };
    },
    prepareRetry(snapshot) {
      retrying = true;
      const run = snapshot?.offer;
      HP.run = run && (!run.id || run.id === P.mission) && Array.isArray(run.mods) &&
        run.mods.every(id => Object.hasOwn(HP.MODS, id)) ? copy(run) : null;
      if (Number.isInteger(snapshot?.diff) && HP.DIFF[snapshot.diff]) P.diff = snapshot.diff;
    },
    restore(snapshot) {
      const d = G.delivery;
      if (!d || !snapshot) return; // Older checkpoints have already paid field XP.
      if (typeof snapshot.id === 'string' && snapshot.id) d.id = snapshot.id;
      G.xp = d.xp = Number.isFinite(snapshot.xp) ? Math.max(0, snapshot.xp) : 0;
      if (Array.isArray(snapshot.pickups)) G.pickups = copy(snapshot.pickups);
      if (G.live && Number.isFinite(snapshot.focus)) G.live.f0 = snapshot.focus;
      if (G.live?.clock && Number.isFinite(snapshot.clock)) G.live.clock = HP.clamp(snapshot.clock, .001, 480);
    }
  };

  const start = G.start;
  G.start = function(m) {
    const retry = retrying;
    retrying = false;
    G.delivery = null;
    if (valid(m)) {
      if (HP.run?.id && m.id !== HP.run.id) HP.run = null;
      if (!retry && HP.load('resume', null)?.mission === m.id) HP.save('resume', null);
      G.delivery = { id:runId(), xp:0, safeCoins:0, safeXP:0, clearedWaves:0,
        overflow:{count:0, gold:0}, settling:false, closed:false };
    }
    return start.apply(this, arguments);
  };

  // Many result writers award money, unlocks or mastery. Let them finish
  // before saving once. Never discard the recovery slot on a failed write.
  const save = HP.save, load = HP.load;
  HP.save = function(key, value) {
    if (G.delivery?.settling && (key === 'profile' || key === 'resume')) return;
    const result = save.apply(this, arguments);
    if (key === 'resume' && value?.cp && result === false && !G.delivery?.closed)
      U.addFeed('Checkpoint save interrupted. Check device storage.', '#ffba58');
    return result;
  };
  HP.load = function(key, fallback) {
    const value = load.apply(this, arguments);
    // A closed tab between the profile write and resume cleanup cannot replay a payout.
    if (key === 'resume' && value) {
      const cp = value.cp;
      if (P.lastReceipt?.win && P.lastReceipt.id && cp?.delivery?.id === P.lastReceipt.id) return fallback;
      if (!HP.saveRecovery.validResume(value)) return fallback;
    }
    return value;
  };

  const results = U.results;
  U.results = function(win) {
    const d = G.delivery;
    if (d?.closed || d?.settling) return;
    $('settlement-summary')?.remove();
    if (!d) return results.apply(this, arguments);
    lock();
    d.settling = true;
    const m = G.mission, field = d.field;
    const before = { gold:P.gold, salv:P.salv, rep:P.rep };
    const coins = d.safeCoins + (win ? field.coins : 0);
    const fieldXP = win ? d.xp : d.safeXP;
    d.levelBefore = P.level;
    let result;
    try {
      P.gold += coins;
      G.xp = fieldXP;
      if (fieldXP) HP.creditXP(fieldXP, true);
      result = results.apply(this, arguments);
      P.gold += d.overflow.gold;
    } finally {
      d.settling = false;
      d.closed = true;
    }
    const retry = !win && G.cp && !G.raid;
    const receipt = d.receipt = P.lastReceipt = {
      id:d.id, mission:m.id, win:!!win, grade:G.rt?.settlement?.key || null,
      gold:P.gold-before.gold, salvage:P.salv-before.salv, rep:P.rep-before.rep,
      xp:G.xp, fieldXP, coins, field, overflow:d.overflow, checkpoint:retry ? G.cp.delivery?.risk || {} : null
    };
    if (win) { HP.run = null; G.cp = null; }
    // Capture the checkpoint once. Retrying storage must never run reward writers again
    // or use a checkpoint from a subsequent deployment.
    const checkpoint = retry ? {mission:m.id, cp:copy(G.cp)} : null;
    const persist = () => {
      if (G.delivery !== d || P.lastReceipt !== receipt) return false;
      const values = { profile:P };
      if (retry || load('resume', null)?.mission === m.id)
        values.resume = checkpoint;
      return HP.saveRecovery.commit(values);
    };
    render(receipt, persist);
    return result;
  };

  function render(r, persist) {
    const saved = persist(), el = document.createElement('section');
    el.id = 'settlement-summary';
    el.setAttribute('aria-label', 'Extraction receipt');
    const cp = r.checkpoint;
    const headline = r.win ? (saved ? 'Banked' : 'Save pending') : cp ? 'Retry available' : r.field.secured ? 'Wave secured' : 'Field loss';
    const fixed = r.win || r.field.secured;
    const amount = fixed ? '+' + r.gold + ' gold  ·  +' + r.xp + ' XP' :
      cp ? (cp.gold ?? G.cp.coins ?? 0) + ' value  ·  ' + (cp.xp || 0) + ' XP held' :
      r.field.gold + ' value  ·  ' + r.field.xp + ' XP lost';
    el.style.cssText = 'margin:10px 0 12px;padding:10px 13px;background:#081018cc;border-left:3px solid ' +
      (fixed ? '#89d3cb' : '#ffba58') + ';text-align:left;font:13px/1.45 system-ui;color:#d9e1e3';
    const row = document.createElement('div'), title = document.createElement('strong'), summary = document.createElement('b');
    row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:2px 12px';
    title.textContent = headline.toUpperCase();
    title.style.cssText = 'font-size:11px;letter-spacing:.13em;color:' + (fixed ? '#89d3cb' : '#ffba58');
    summary.textContent = amount;
    summary.style.color = '#f5efe1';
    row.append(title, summary);
    el.append(row);
    const line = text => { const node = document.createElement('div'); node.textContent = text; el.append(node); };
    if (cp) line('Retry restores checkpoint finds. Restart forfeits them.');
    else if (r.win) {
      const included = [];
      if (r.coins) included.push(r.coins + ' cash');
      if (r.fieldXP) included.push(r.fieldXP + ' field XP');
      if (included.length) line('Includes ' + included.join(' and '));
      if (r.field.count) line(r.field.count + (r.field.count === 1 ? ' find' : ' finds') + ' worth ' + r.field.cargo + ' before sales');
    }
    else if (r.field.secured) line('Lost after the last wave  ·  ' + r.field.gold + ' value  ·  ' + r.field.xp + ' XP');
    else line('Your original loadout stays in the safehouse.');
    if (r.overflow.count || r.overflow.held) {
      if (r.overflow.held) line('Full stash  ·  ' + r.overflow.held + ' unique held in Equipment pending your decision');
      if (r.overflow.count) line('Full stash  ·  ' + r.overflow.count + ' sold for ' + r.overflow.gold + ' gold included above');
      const review = document.createElement('button');
      review.textContent = r.overflow.held ? 'Review finds in Equipment' : 'Review sales in Equipment';
      review.style.cssText = 'font-size:12px;padding:9px 12px;margin:5px 0';
      review.onclick = () => { HP.go('safe'); HP.sfTab('armory'); HP.sfRender(); $('sf-body').scrollTop = 0; };
      el.append(review);
    }
    if (r.salvage || r.rep) line('+' + r.salvage + ' salvage  ·  +' + r.rep + ' reputation');
    if (!saved) {
      const button = document.createElement('button');
      button.textContent = 'Save failed · retry save';
      button.onclick = () => {
        if (!button.isConnected || button.disabled) return;
        if (persist()) {
          if (r.win) title.textContent = 'BANKED';
          button.disabled = true;
          button.textContent = 'Saved';
        } else button.textContent = 'Check device storage · retry save';
      };
      el.append(button);
    }
    $('res-sub').after(el);
  }
})();
