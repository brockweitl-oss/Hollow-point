// Progression: classes, skill trees, weapon stash, safehouse
'use strict';
(function () {
  const U = HP.ui, G = HP.game, $ = id => document.getElementById(id);
  // Recover before any progression module reads the profile or saves defaults.
  // These two keys stay outside hp_ so exports and career slots never copy them.
  const JOURNAL = 'hprecovery', SWITCH = 'hpswitch';
  const device = new Set(['hp_ctrl','hp_mus','hp_opt','hp_snd','hp_tips','hp_tipsOff','hp_zoom','hp_q']);
  const careerKey = key => key.startsWith('hp_') && !device.has(key);
  function replaceCareer(data) {
    const keys = Object.keys(localStorage).filter(careerKey);
    for (const key of keys) if (!Object.hasOwn(data, key)) localStorage.removeItem(key);
    for (const [key, value] of Object.entries(data)) if (careerKey(key)) localStorage.setItem(key, value);
  }
  function owner() {
    return JSON.parse(localStorage.getItem('hpcareers'))?.active || 'c1';
  }
  function recoverSwitch() {
    const from = localStorage.getItem(SWITCH);
    if (!from) return;
    // Updating the index commits a switch. Until then the outgoing slot is authoritative.
    if (owner() === from) {
      const bank = JSON.parse(localStorage.getItem('hpcareer_' + from));
      if (!bank?.hp_profile) throw Error('Missing saved game');
      replaceCareer(bank);
    }
    localStorage.removeItem(SWITCH);
  }

  const save = HP.save, load = HP.load;
  let pending = null, staged = null, blocked = false, career;
  function validResume(value) {
    if (value === null) return true;
    if (!value || typeof value.mission !== 'string') return false;
    const cp = value.cp;
    return cp === null || (!!cp?.stats && Array.isArray(cp.done) && Array.isArray(cp.dead) && Array.isArray(cp.weapons));
  }
  function validRecord(record) {
    if (record?.version !== 1 || record.owner !== career || !record.before || !record.after) return false;
    const keys = Object.keys(record.after);
    return keys.length && keys.every(key => {
      if (key !== 'profile' && key !== 'resume') return false;
      if (typeof record.after[key] !== 'string') return false;
      const raw = localStorage.getItem('hp_' + key);
      if (raw !== record.before[key] && raw !== record.after[key]) return false;
      const value = JSON.parse(record.after[key]);
      if (key === 'resume') return validResume(value);
      return Number.isFinite(value?.gold) && value.gold >= 0 && Number.isSafeInteger(value.level) &&
        value.level > 0 && Number.isFinite(value.xp) && value.xp >= 0 && !!value.lastReceipt?.id;
    });
  }
  // Write exact snapshots, never deltas. If a tab closes between writes, either
  // value can already be in place. A newer save must never be rolled back.
  function writable() {
    return !blocked && !HP.saveLock && career === owner() &&
      !localStorage.getItem(SWITCH) && localStorage.getItem(JOURNAL) === staged;
  }
  function flush() {
    try {
      if (!writable()) return false;
      if (!pending) return true;
      if (!validRecord(pending)) return false;
      const encoded = JSON.stringify(pending);
      if (staged !== encoded) {
        localStorage.setItem(JOURNAL, encoded);
        staged = encoded;
      }
      for (const [key, raw] of Object.entries(pending.after)) {
        if (localStorage.getItem('hp_' + key) !== raw) localStorage.setItem('hp_' + key, raw);
      }
      localStorage.removeItem(JOURNAL);
      pending = staged = null;
      return true;
    } catch { return false; }
  }
  function commit(values) {
    try {
      if (!writable() || (pending && !validRecord(pending))) return false;
      // A later checkpoint or result can supersede a failed checkpoint write.
      // Replace the journal atomically, retaining any still-unwritten profile.
      const before = {}, after = {...pending?.after};
      for (const [key, value] of Object.entries(values)) after[key] = JSON.stringify(value);
      for (const key of Object.keys(after)) before[key] = localStorage.getItem('hp_' + key);
      const next = { version:1, owner:career, before, after };
      if (!validRecord(next)) return false;
      if (!pending && Object.keys(after).every(k => before[k] === after[k])) return true;
      pending = next;
      return flush();
    } catch { return false; }
  }
  HP.saveRecovery = { commit, careerKey, replaceCareer, recoverSwitch, switchKey:SWITCH, validResume };
  HP.save = function(key, value) {
    if (blocked) return false;
    if (key === 'resume') return commit({ resume:value });
    if (key === 'profile' && !flush()) return false;
    return save.apply(this, arguments);
  };
  HP.load = function(key, fallback) {
    if (pending && Object.hasOwn(pending.after, key)) return JSON.parse(pending.after[key]);
    return load.apply(this, arguments);
  };
  try {
    recoverSwitch();
    career = owner();
    const raw = localStorage.getItem(JOURNAL);
    if (raw) {
      let record;
      try { const parsed = JSON.parse(raw); if (validRecord(parsed)) record = parsed; } catch {}
      if (record) { pending = record; staged = raw; flush(); }
      else localStorage.removeItem(JOURNAL);
    }
    HP.profile = HP.load('profile', HP.profile);
  } catch { blocked = true; }
  if (blocked || pending) {
    const notice = document.createElement('p');
    notice.className = 'small';
    notice.setAttribute('role', 'alert');
    notice.textContent = 'Saving is paused. Check storage and reload before playing.';
    $('scr-title').prepend(notice);
  }
  if (!HP.profile || typeof HP.profile !== 'object' || Array.isArray(HP.profile)) HP.profile = {};
  for (const [key, value] of Object.entries({ xp:0, level:1, gold:0, best:{} })) HP.profile[key] ??= value;

  HP.CLASSES = {
    ghost: { name: 'Ghost', col: '#7fd0a0', tag: 'Unseen. Unheard.', desc: 'Crouch-walk 20% faster. +1 smoke. Every contract starts with DEAD EYE most of the way charged.', starter: 'pdw' },
    hunter: { name: 'Hunter', col: '#d9aa69', tag: 'One quiet shot.', desc: 'A marksman loadout with tighter spread. Its tree rewards steady aim and suppressed fire.', starter: 'dmr' },
    enforcer: { name: 'Enforcer', col: '#ff9a6a', tag: 'Through the front door.', desc: 'Takes 15% less damage. +1 frag.', starter: 'shotgun' },
    operator: { name: 'Operator', col: '#8fd0ff', tag: 'Tools for every room.', desc: 'Starts with full DEAD EYE. +1 flash.', starter: 'smg' },
  };
  // Every skill has three ranks (some two). Rank I and II cost one point, rank III costs two and adds the skill's evolution.
  // Tier 2 opens with 3 points in the tree, tier 3 with 7, tier 4 (the combo skills) with 11.
  HP.SKILLS = [
    { id: 'stillhand', tree: 'hunter', tier: 1, name: 'Still Hand', r: ['Tighten spread by 5%.','Tighten spread by 10%.','Tighten spread by 15%.'] },
    { id: 'fieldcraft', tree: 'hunter', tier: 2, name: 'Fieldcraft', r: ['Reduce shot noise on suppressed guns by 10%.','Reduce it by 20%.','Reduce it by 30%.'] },
    { id: 'sightline', tree: 'hunter', tier: 2, name: 'Sightline', r: ['Add 5% damage when attacking from darkness.','Add 10% damage.','Add 15% damage.'] },
    { id: 'coldshot', tree: 'hunter', tier: 3, name: 'Cold Shot', max: 1, r: ['CAPSTONE: 25% more damage against unaware guards.'] },
    { id: 'softstep', tree: 'ghost', tier: 1, name: 'Soft Step', r: ['Footsteps, rolls and landings 20% quieter.', '35% quieter.', '50% quieter. EVOLUTION: +10% crouch speed.'] },
    { id: 'blend', tree: 'ghost', tier: 1, name: 'Shadow Blend', r: ['8% harder to see.', '15% harder to see.', '22% harder to see. EVOLUTION: cameras take 30% longer to pick you up.'] },
    { id: 'pickpocket', tree: 'ghost', tier: 2, name: 'Pickpocket', r: ['Searched bodies give double gold.', 'They always give a grenade too.', 'EVOLUTION: every search returns 15 DEAD EYE.'] },
    { id: 'deadsilence', tree: 'ghost', tier: 2, name: 'Dead Silence', r: ['Suppressed guns 30% quieter, +15% damage to unaware men.', '50% quieter, +25%.', '65% quieter, +40%.'] },
    { id: 'ambush', tree: 'ghost', tier: 3, name: 'Out of the Dark', r: ['Shots fired while you stand in darkness hit 10% harder.', '18% harder.', '26% harder.'] },
    { id: 'marks', tree: 'ghost', tier: 3, name: 'Marked for Death', r: ['DEAD EYE holds one more painted shot.', 'Two more.', 'Three more.'] },
    { id: 'chain', tree: 'ghost', tier: 4, name: 'Chain Takedown', r: ['COMBO: a takedown within 7s of the last is 25% faster.', '40% faster.', '55% faster.'] },
    { id: 'vanish', tree: 'ghost', tier: 4, name: 'Vanish', r: ['Rolling in darkness makes you unseeable for 1.2s. 10s cooldown.', '1.6s, 8s cooldown.', '2.2s, 6s cooldown.'] },
    { id: 'thick', tree: 'enforcer', tier: 1, name: 'Thick Skin', r: ['+20 maximum health.', '+35.', '+50.'] },
    { id: 'steady', tree: 'enforcer', tier: 1, name: 'Steady Aim', r: ['Spread reduced 12%.', '22%.', '32%. EVOLUTION: recoil settles 40% faster.'] },
    { id: 'loader', tree: 'enforcer', tier: 2, name: 'Speed Loader', r: ['Reloads 12% faster.', '22% faster.', '32% faster.'] },
    { id: 'adrenaline', tree: 'enforcer', tier: 2, name: 'Adrenaline', r: ['Each kill in a firefight restores 6 health.', '10 health.', '14 health.'] },
    { id: 'pointblank', tree: 'enforcer', tier: 3, name: 'Point Blank', r: ['Shots at arm\'s length hit 15% harder.', '25% harder.', '40% harder.'] },
    { id: 'stopping', tree: 'enforcer', tier: 3, name: 'Stopping Power', r: ['All weapons +6% damage.', '+12%.', '+18%.'] },
    { id: 'overkill', tree: 'enforcer', tier: 4, name: 'Overkill', r: ['COMBO: OVERKILL lasts 8s instead of 6.', 'It triggers on a 4-kill chain.', 'On a 3-kill chain, and lasts 10s.'] },
    { id: 'secondwind', tree: 'enforcer', tier: 4, name: 'Second Wind', max: 2, r: ['A second LAST STAND per contract.', 'A third.'] },
    { id: 'bandolier', tree: 'operator', tier: 1, name: 'Bandolier', r: ['+1 flash, frag and smoke. Carry up to 5.', '+1 more flash.', '+1 more of each. Carry up to 6.'] },
    { id: 'deepfocus', tree: 'operator', tier: 1, name: 'Deep Focus', r: ['DEAD EYE drains 15% slower.', '30% slower.', '42% slower.'] },
    { id: 'flow', tree: 'operator', tier: 2, name: 'Flow State', r: ['Every kill returns 6 extra DEAD EYE.', '10 extra.', '15 extra.'] },
    { id: 'medic', tree: 'operator', tier: 2, name: 'Field Medic', r: ['Medkits heal 15 more. Regen starts sooner.', '30 more.', '45 more. Regen starts 1.7s sooner.'] },
    { id: 'concuss', tree: 'operator', tier: 3, name: 'Concussion', r: ['Your flashbangs blind 20% longer.', '40% longer.', '60% longer. EVOLUTION: blinded men take 30% more damage.'] },
    { id: 'saboteur', tree: 'operator', tier: 3, name: 'Saboteur', r: ['Breaker repairs take 40% longer.', 'Twice as long.', 'Three times as long. EVOLUTION: you hack locks 35% faster.'] },
    { id: 'screen', tree: 'operator', tier: 4, name: 'Smoke Screen', r: ['COMBO with thermal: your smoke lasts 30% longer.', '60% longer.', '90% longer, and +1 smoke.'] },
    { id: 'overclock', tree: 'operator', tier: 4, name: 'Overclock', r: ['DEAD EYE shots +15% damage.', '+25%.', '+40%.'] },
  ];
  const TIERREQ = [0, 0, 3, 7, 11, 15], rankCost = n => n >= 3 ? 2 : 1;
  HP.GEAR = {
    armor: { suit: { name: 'Lined Suit', cost: 0, desc: 'Tailored ballistic lining. No drawbacks.' }, shadow: { name: 'Shadow Weave', cost: 400, desc: '18% harder to see, steps 15% quieter. Takes 12% more damage.', vis: .82, noise: .85, dmg: 1.12 }, carrier: { name: 'Plate Carrier', cost: 450, desc: '60 armor that soaks hits before health. 7% slower, 20% louder.', armor: 60, speed: .93, noise: 1.2 }, courier: { name: 'Courier Rig', cost: 350, desc: '8% faster on your feet, reloads 10% quicker. Takes 10% more damage.', speed: 1.08, reload: .9, dmg: 1.1 } },
    eyes: { nvg: { name: 'NV Goggles', cost: 0, desc: 'Amplifies what light there is, with a short infrared throw. Lamps blow out.' }, thermal: { name: 'Thermal Monocle', cost: 600, req: 'club', desc: 'Shows body heat within 330, through smoke, fog and cover, and lets you aim through smoke. Barely brightens the room.' } },
    melee: { fists: { name: 'Bare Hands', cost: 0, desc: 'Whip, hook, kick. Chokes and throws.' }, knife: { name: 'Karambit', cost: 300, desc: 'Silent takedowns 30% faster. A strike on an unaware man is lethal.', td: .7 }, baton: { name: 'Steel Baton', cost: 250, desc: 'Strikes hit 40% harder and stagger 60% longer.', mdmg: 1.4, stag: 1.6 } },
    kit: { trauma: { name: 'Trauma Kit', cost: 250, desc: 'Once per contract, heals 50 when you drop below 25 health.' }, ammo: { name: 'Ammo Rig', cost: 200, desc: '60% more reserve ammunition.' }, pouch: { name: 'Grenade Pouch', cost: 250, desc: '+1 flash, frag and smoke.' }, soles: { name: 'Soft Soles', cost: 200, desc: 'Footsteps 25% quieter.' }, insert: { name: 'Ceramic Insert', cost: 300, desc: '+40 armor.' }, jammer: { name: 'Signal Jammer', cost: 350, desc: 'Cameras take twice as long to pick you up.' }, stims: { name: 'Focus Stims', cost: 300, desc: '+30 starting DEAD EYE.' }, gloves: { name: 'Shooting Gloves', cost: 250, desc: 'Recoil settles 40% faster.' }, lockpick: { name: 'Bypass Kit', cost: 300, desc: 'Hack locks 40% faster.' }, bandage: { name: 'Clotting Gauze', cost: 250, desc: 'Health regen starts 1.2s sooner.' }, boots: { name: 'Runner Boots', cost: 300, req: 'audit', desc: '5% faster on your feet.' } },
  };
  const SLOTN = { armor: 'ARMOR', eyes: 'OPTICS', melee: 'MELEE', kit: 'KIT' };
  // Marks: a piece is bought at Mk I and reworked to Mk II and Mk III. Each mark carries more of the listed effect, drawbacks included.
  const MK = HP.MK = { frac: [0, .4, .7, 1], cost: [0, 1, 2, 3.5], level: [0, 1, 8, 16], name: ['', 'Mk I', 'Mk II', 'Mk III'] };
  const NOMK = { suit: 1, nvg: 1, fists: 1, thermal: 1, pouch: 1, trauma: 1 };
  const mkOf = id => NOMK[id] ? 3 : HP.clamp(P.marks[id] | 0 || 1, 1, 3), mkF = id => MK.frac[mkOf(id)];
  HP.gearMark = mkOf; HP.gearMarkCost = (slot, id) => { const d = HP.GEAR[slot][id], n = mkOf(id); return NOMK[id] || n >= 3 ? 0 : Math.round(d.cost * MK.cost[n + 1] / 100) * 100; };
  const mkScale = (d, id) => { if (!d) return {}; const f = mkF(id), o = {}; for (const q of ['vis', 'noise', 'dmg', 'speed', 'reload', 'td', 'mdmg', 'stag']) if (d[q]) o[q] = 1 + (d[q] - 1) * f; if (d.armor) o.armor = Math.round(d.armor * f); return o; };
  HP.kitSlots = () => HP.pace && HP.pace.on ? 1 + (HP.pace.has('kit2') ? 1 : 0) + (HP.pace.has('kit3') ? 1 : 0) : 3;
  const open = k => !HP.pace || HP.pace.has(k);
  HP.WMODS = {
    muzzle: { sup: { name: 'Suppressor', cost: 250, desc: '70% quieter, -8% damage and range', ok: w => !w.suppressed, fn: w => { w.noise *= .3; w.suppressed = 1; w.snd = 'shot_sup'; w.dmg = Math.round(w.dmg * .92); w.range *= .92; } }, comp: { name: 'Compensator', cost: 200, desc: '25% tighter spread, a little louder', fn: w => { w.spread *= .75; w.noise *= 1.1; } } },
    rail: { laser: { name: 'Laser Sight', cost: 200, desc: '35% tighter spread. Guards can see the dot.', fn: w => { w.laser = 'laser'; } }, ir: { name: 'IR Laser', cost: 350, desc: '35% tighter spread. Invisible without goggles.', fn: w => { w.laser = 'ir'; } } },
    mag: { ext: { name: 'Extended Mag', cost: 200, desc: '+30% magazine', fn: w => { w.mag = Math.round(w.mag * 1.3); } }, fast: { name: 'Speed Mag', cost: 200, desc: '25% faster reload', fn: w => { w.reload *= .75; } } },
    ammo: { hollow: { name: 'Hollow Point', cost: 250, desc: '+15% damage. Will not go through doors, 25% worse against armor', fn: w => { w.dmg = Math.round(w.dmg * 1.15); w.hollow = 1; } }, ap: { name: 'Armor Piercing', cost: 350, desc: 'Punches through doors and most of a front plate. -8% damage', fn: w => { w.ap = 1; w.dmg = Math.round(w.dmg * .92); } }, sub: { name: 'Subsonic', cost: 250, desc: '40% quieter, -10% range', fn: w => { w.noise *= .6; w.range *= .9; w.speed *= .82; } } },
    stock: { pad: { name: 'Recoil Stock', cost: 250, desc: 'Recoil builds 40% slower', fn: w => { w.bloomK = .6; } }, trigger: { name: 'Light Trigger', cost: 250, desc: '+12% fire rate, 10% wider spread', fn: w => { w.rof *= 1.12; w.spread *= 1.1; } } },
    optic: { dot: { name: 'Red Dot', cost: 200, desc: '+6% headshot chance', fn: w => { w.crit += .06; } }, scope: { name: 'Marksman Scope', cost: 350, desc: '+25% range, 15% tighter, -8% fire rate', fn: w => { w.range *= 1.25; w.spread *= .85; w.rof *= .92; } } },
  };
  // Index prices by the rarity being purchased, upgraded to, or sold.
  // Later tiers account for the increase in clean contract pay through the campaign.
  const prices = HP.weaponPrices = {
    buyGold: [null, 2200, 7000, 13400, 21700, 31600],
    buySalvage: [0, 0, 0, 12, 24, 45],
    upgradeGold: [null, 1800, 6300, 12600, 20400],
    sellGold: [15, 40, 90, 180, 350, 600],
    sellSalvage: [2, 4, 8, 15, 30, 60],
    resale(w) {
      const value = prices.sellGold[w.rar];
      return Number.isSafeInteger(w.fieldGold) && w.fieldGold >= 0 ? Math.min(value, w.fieldGold) : value;
    },
  };
  const STASH_MAX = 24;
  // Tuning: each tier is reached in five paid steps. A step is worth a fifth of the gap to the next tier, and the fifth step is the tier itself.
  const TUNE = 5, tuneCost = s => (prices.upgradeGold[Number(s.rar) + 1] || 0) / TUNE, rarCap = () => HP.pace && HP.pace.on ? HP.pace.rarCap() : 4;
  const tuneK = s => { const a = HP.RARITY[s.rar].m, b = (HP.RARITY[s.rar + 1] || HP.RARITY[s.rar]).m; return 1 + (b / a - 1) * ((s.tune | 0) / TUNE); };
  HP.tuneInfo = s => ({ step: s.tune | 0, of: TUNE, cost: s.rar < 4 ? tuneCost(s) : 0, k: tuneK(s), capped: s.rar >= 4 || ((s.tune | 0) >= TUNE - 1 && s.rar + 1 > rarCap()) });
  // ---- profile ----
  const P = HP.profile; if (!P.cls) P.cls = 'ghost'; if (!P.skills) P.skills = {}; if (!P.stash || !P.stash.length) { P.stash = [{ id: 'pistol', rar: 0, affix: null }]; P.equip = [0, -1]; } if (!P.equip) P.equip = [0, -1]; if (!P.granted) P.granted = {}; if (!P.gear) P.gear = { armor: 'suit', eyes: 'nvg', melee: 'fists', kit: [] }; if (!P.owned) P.owned = { suit: 1, nvg: 1, fists: 1 }; if (!P.marks) P.marks = {};
  function grant(c) { if (P.granted[c]) return; P.granted[c] = 1; if (P.stash.length < STASH_MAX) { P.stash.push({ id: HP.CLASSES[c].starter, rar: 0, affix: null }); if (P.equip[1] < 0) P.equip[1] = P.stash.length - 1; } }
  HP.grantClass = grant;
  setTimeout(() => { for (const id in P.skills) if (!HP.SKILLS.find(q => q.id === id)) delete P.skills[id]; }, 0);
  const rk = id => P.skills[id] | 0, costOf = n => { let c = 0; for (let i = 1; i <= n; i++) c += rankCost(i); return c; };
  const spent = () => HP.SKILLS.reduce((a, q) => a + costOf(rk(q.id)), 0); HP.points = () => Math.max(0, P.level - spent());
  const inTree = t => HP.SKILLS.filter(q => q.tree === t).reduce((a, q) => a + costOf(rk(q.id)), 0);
  const canBuy = q => rk(q.id) < (q.max || 3) && HP.points() >= rankCost(rk(q.id) + 1) && inTree(q.tree) >= TIERREQ[q.tier];
  HP.M = {}; HP.calcMods = () => {
    const k = P.skills, c = open('class') ? P.cls : 'none', g = P.gear, ar = mkScale(HP.GEAR.armor[g.armor], g.armor), ml = mkScale(HP.GEAR.melee[g.melee], g.melee), kit = {}; for (const id of g.kit.slice(-HP.kitSlots())) kit[id] = mkF(id);
    const R = (id, arr, d) => { const n = k[id] | 0; return n ? arr[Math.min(n, arr.length) - 1] : d; };
    const base = HP.M = {
      stepNoise: R('softstep', [.8, .65, .5], 1), vis: R('blend', [.92, .85, .78], 1), pickpocket: k.pickpocket | 0, supNoise: R('deadsilence', [.7, .5, .35], 1), unawareDmg: R('deadsilence', [1.15, 1.25, 1.4], 1), maxMarks: 3 + (k.marks | 0), vanish: !!k.vanish, vanishT: R('vanish', [1.2, 1.6, 2.2], 0), vanishCd: R('vanish', [10, 8, 6], 9),
      darkDmg: R('ambush', [1.1, 1.18, 1.26], 1), chainTd: R('chain', [.75, .6, .45], 1),
      hp: R('thick', [20, 35, 50], 0), spread: R('steady', [.88, .78, .68], 1), bloomRec: (k.steady >= 3 ? 1.4 : 1) * (1 + .4 * (kit.gloves || 0)), reload: R('loader', [.88, .78, .68], 1), killHeal: R('adrenaline', [6, 10, 14], 0), dmg: R('stopping', [1.06, 1.12, 1.18], 1), lastStands: 1 + (k.secondwind | 0),
      pbDmg: R('pointblank', [1.15, 1.25, 1.4], 1), okNeed: R('overkill', [5, 4, 3], 5), okDur: R('overkill', [8, 8, 10], 6),
      utilCap: R('bandolier', [5, 5, 6], 4), focusDrain: R('deepfocus', [.85, .7, .58], 1), killFocus: R('flow', [6, 10, 15], 0), medBonus: R('medic', [15, 30, 45], 0), regenDelay: R('medic', [4, 3.4, 2.8], 4.5) - 1.2 * (kit.bandage || 0), repair: R('saboteur', [.7, .5, .33], 1), hack: (k.saboteur >= 3 ? .65 : 1) * (1 - .4 * (kit.lockpick || 0)), focusDmg: R('overclock', [1.15, 1.25, 1.4], 1),
      flashK: R('concuss', [1.2, 1.4, 1.6], 1), blindDmg: k.concuss >= 3 ? 1.3 : 1, smokeLife: R('screen', [1.3, 1.6, 1.9], 1),
      crouchSpeed: (c === 'ghost' ? 1.2 : 1) * (k.softstep >= 3 ? 1.1 : 1), execStart: c === 'ghost', resist: c === 'enforcer' ? .85 : 1, startFocus: c === 'operator' ? 100 : 40,
      xSmoke: (c === 'ghost' ? 1 : 0) + R('bandolier', [1, 1, 2], 0) + (k.screen >= 3 ? 1 : 0), xFrag: (c === 'enforcer' ? 1 : 0) + R('bandolier', [1, 1, 2], 0), xFlash: (c === 'operator' ? 1 : 0) + R('bandolier', [1, 2, 3], 0),
    };
    base.vis *= ar.vis || 1; base.stepNoise *= (ar.noise || 1) * (1 - .25 * (kit.soles || 0)); base.reload *= ar.reload || 1;
    Object.assign(base, { armor: (ar.armor || 0) + Math.round(40 * (kit.insert || 0)), dmgTaken: ar.dmg || 1, speed: ar.speed || 1, eyes: g.eyes, melee: g.melee, tdSpeed: ml.td || 1, meleeDmg: ml.mdmg || 1, meleeStag: ml.stag || 1,
      trauma: kit.trauma ? 1 : 0, reserve: 1 + .6 * (kit.ammo || 0), xUtil: kit.pouch ? 1 : 0, camK: (1 - .5 * (kit.jammer || 0)) * (k.blend >= 3 ? .77 : 1), xFocus: Math.round(30 * (kit.stims || 0)) }); base.spread *= (c === 'hunter' ? .88 : 1) * (1 - .05 * rk('stillhand'));
    base.supNoise *= 1 - .1 * rk('fieldcraft');
    base.darkDmg *= 1 + .05 * rk('sightline');
    base.unawareDmg *= 1 + .25 * rk('coldshot');
    base.speed *= 1 + .05 * (kit.boots || 0); for (const f of (HP.modHooks || [])) f(base, P); return base;
  };
  HP.calcMods();
  const build = s => { const w = HP.makeWeapon(s.id, s.rar, s.affix || null); w.stash = true; if (s.fieldGold != null) w.fieldGold = prices.resale(s); if (s.tune) w.dmg = Math.round(w.dmg * tuneK(s)); if (s.uniq && HP.applyUnique) HP.applyUnique(w, s.uniq); if (s.skin) w.skin = s.skin; const m = s.mods || {}; for (const sl in HP.WMODS) { if (!open('m:' + sl)) continue; const d = HP.WMODS[sl][m[sl]]; if (d && (!d.ok || d.ok(w))) d.fn(w); } w.ammo = w.mag; w.reserve = w.mag * 3; return w; };
  HP.buildWeapon = build;
  HP.loadoutWeapons = () => { const a = P.stash[P.equip[0]] || P.stash[0], b = open('second') ? P.stash[P.equip[1]] : null; return [build(a), b && b !== a ? build(b) : null]; };
  // weapons carried out of a won contract join the stash
  // Hands and pack share the same capacity and overflow rule.
  HP.storeFind = w => {
    if (!w || w.stash) return null;
    w.stash = true;
    const item = { id: w.id, rar: Math.min(w.rar, w.uniq ? 5 : 4), affix: w.affix || null };
    if (w.fieldGold != null) item.fieldGold = prices.resale(w);
    if (w.uniq) item.uniq = w.uniq;
    if (P.stash.length >= STASH_MAX) {
      const held = !!item.uniq, amount = held ? 0 : prices.resale(item);
      // Group matching auto-sales. Their original roll and price remain reclaimable.
      const queue = P.overflowSales ||= [];
      const prior = queue.find(q => !!q.held === held && q.amount === amount && q.item.id === item.id &&
        q.item.rar === item.rar && q.item.affix === item.affix && q.item.uniq === item.uniq &&
        q.item.fieldGold === item.fieldGold);
      if (prior) prior.count++; else queue.push({item, amount, count:1, held});
      if (held) {
        if (G.delivery?.settling) G.delivery.overflow.held = (G.delivery.overflow.held || 0) + 1;
        return null;
      }
      if (G.delivery?.settling) {
        G.delivery.overflow.count++;
        G.delivery.overflow.gold += amount;
      } else P.gold += amount;
      return null;
    }
    if (w.uniq) (P.uniq || (P.uniq = {}))[w.uniq] = 1;
    P.stash.push(item);
    return item;
  };
  HP.extract = win => win && G.player ? G.player.weapons.map(HP.storeFind).filter(Boolean) : [];
  // ---- safehouse ----
  let tab = 'class', sel = -1;
  const wcard = (s, i) => { const w = build(s), r = HP.RARITY[s.rar], slot = P.equip.indexOf(i), ms = Object.keys(HP.WMODS).map(sl => (HP.WMODS[sl][(s.mods || {})[sl]] || {}).name).filter(Boolean); return `<div class="sf-card${slot >= 0 ? ' on' : ''}${sel === i ? ' sel' : ''}" data-sf="wsel:${i}"><b style="color:${r.c}">${w.name}${slot >= 0 ? `<span class="tagk">SLOT ${slot + 1}</span>` : ''}</b><em>${r.n}${w.affix ? ' · ' + w.affix : ''}</em>DMG ${w.dmg}${w.pellets ? '×' + w.pellets : ''} · ROF ${w.rof.toFixed(1)} · MAG ${w.mag}<br>${w.suppressed ? 'Suppressed' : 'Loud'} · range ${Math.round(w.range)}${ms.length ? '<br><span style="color:#8fd0ff">' + ms.join(' · ') + '</span>' : ''}${HP.handlingLine ? HP.handlingLine(w) : ''}</div>`; };
  const groups = {
    Operator: ['class', 'skills', 'builds', 'wardrobe'],
    Equipment: ['armory', 'gear', 'market', 'fence'],
    Contracts: ['ops', 'board', 'story', 'mastery'],
    Training: ['training']
  };
  function groupNav() {
    const top = document.querySelector('#scr-safe .sf-top'), row = top.querySelector('.row');
    let sub = top.querySelector('.sf-sections');
    if (!sub) {
      sub = document.createElement('nav'); sub.className = 'sf-sections';
      sub.setAttribute('aria-label', 'Safehouse sections'); top.appendChild(sub);
      for (const [label, ids] of Object.entries(groups)) {
        const b = document.createElement('button'); b.textContent = label==='Operator'?'Character':label==='Contracts'?'Records':label;
        b.dataset.sf = 'group:' + ids[0]; row.appendChild(b);
      }
    }
    const ids = Object.values(groups).find(list => list.includes(tab)) || groups.Operator;
    for (const b of top.querySelectorAll('[data-sf^="tab:"]')) {
      if (b.parentNode !== sub) sub.appendChild(b);
      b.hidden = !ids.includes(b.dataset.sf.slice(4)) || ids.length === 1;
    }
    for (const b of row.querySelectorAll('[data-sf^="group:"]')) {
      b.classList.toggle('sel', b.dataset.sf === 'group:' + ids[0]);
    }
  }
  let reclaim = 0;
  function reviewOverflow(body) {
    const queue = P.overflowSales;
    if (!queue?.length) return;
    const panel = document.createElement('section'), hint = document.createElement('div');
    const select = document.createElement('select'), action = document.createElement('button');
    const label = s => (HP.UNIQUES?.[s.uniq] || HP.WEAPONS[s.id])?.name + ' · ' + HP.RARITY[s.rar].n;
    panel.id = 'sf-overflow';
    panel.style.cssText = 'padding:10px 12px;margin:6px 0 12px;background:#0c1924;border-left:3px solid #ffba58;color:#f5efe1;text-align:left;font:13px/1.45 system-ui';
    select.setAttribute('aria-label', 'Held finds and overflow sales');
    select.style.cssText = 'max-width:100%;font:inherit;color:#f5efe1;background:#081018;padding:9px;margin:6px 8px 0 0';
    action.style.cssText = 'font-size:12px;margin:4px 0;padding:10px;max-width:100%;white-space:normal';
    for (const q of queue) select.add(new Option(label(q.item) + (q.item.affix ? ' · ' + q.item.affix : '') +
        (q.held ? ' · Held' : ' · ' + q.amount + ' gold') + (q.count > 1 ? ' ×' + q.count : '')));
    select.selectedIndex = Math.min(reclaim, queue.length-1);
    const sell = document.createElement('button');
    sell.style.cssText=action.style.cssText;
    let confirmation=null;
    // An exchange touches the balance, stash and queue together. Restore all
    // three on failure so another tap can safely retry the same action.
    function saveExchange(change) {
      const before = structuredClone({ gold:P.gold, salv:P.salv, stash:P.stash, uniq:P.uniq, overflowSales:queue });
      const previous = sel;
      change();
      if (HP.saveProfile() !== true) {
        Object.assign(P, before);
        sel = previous;
        render();
        const note = document.createElement('div');
        note.setAttribute('role','alert');
        note.textContent = 'Could not save. Your items and gold are unchanged. Check storage and try again.';
        $('sf-overflow')?.prepend(note);
        return;
      }
      HP.audio.play('pickup');
      HP.calcMods();
      render();
    }
    function refresh() {
      reclaim = select.selectedIndex;
      const q = queue[reclaim], full = P.stash.length >= STASH_MAX;
      const old = full && P.stash[sel], refund = old ? prices.resale(old) : 0;
      const blocked = full && (!old || P.equip.includes(sel));
      const locked = HP.pace?.on && (q.item.rar > HP.pace.rarCap() || !HP.pace.has('w:' + q.item.id));
      const short = q.amount - refund - P.gold;
      sell.hidden = !q.held;
      sell.textContent = 'Sell for ' + prices.resale(q.item) + ' gold';
      sell.onclick = () => {
        if (!sell.isConnected || !q.held || queue[reclaim]!==q) return;
        if (confirmation!==q) {
          confirmation=q;
          sell.textContent='Confirm sale of '+label(q.item);
          return;
        }
        saveExchange(() => {
          P.gold+=prices.resale(q.item);
          if (--q.count===0) queue.splice(reclaim,1);
        });
      };
      hint.textContent = (q.held ? 'UNIQUE HELD  ·  ' : 'OVERFLOW SALES  ·  ') + (locked ? 'Reclaim when this tier and model unlock.' :
        blocked ? 'Select an unequipped item below to exchange, or free a slot.' :
        short > 0 ? 'Need ' + short + ' more gold.' : q.held ? 'Move to your stash for free.' : 'Reclaim at the original sale price.');
      action.disabled = blocked || locked || short > 0;
      action.textContent = !blocked && old ? 'Sell ' + label(old) + ' for ' + refund + ' · Reclaim for ' + q.amount : 'Reclaim for ' + q.amount;
    }
    select.onchange = () => { confirmation=null;refresh(); };
    refresh();
    action.onclick = () => {
      if (!action.isConnected) return;
      refresh();
      if (action.disabled) return;
      const q = queue[reclaim], item = {...q.item};
      const old = P.stash.length >= STASH_MAX && P.stash[sel];
      if (old?.uniq && confirmation!==old) {
        confirmation=old; action.textContent='Confirm exchange of '+label(old); return;
      }
      saveExchange(() => {
        if (old) {
          P.gold += prices.resale(old);
          P.salv += prices.sellSalvage[old.rar] || 2;
          P.stash[sel] = item;
        } else { sel = P.stash.length; P.stash.push(item); }
        if (item.uniq) (P.uniq ||= {})[item.uniq] = 1;
        P.gold -= q.amount;
        if (--q.count === 0) queue.splice(reclaim, 1);
      });
    };
    panel.append(hint, select, action, sell);
    body.prepend(panel);
  }
  function render() {
    groupNav();
    const need = HP.xpFor(P.level); $('sf-id').innerHTML = `${HP.CLASSES[P.cls].name.toUpperCase()} · LEVEL ${P.level}<span>${P.gold} GOLD</span>${HP.points() ? `<i>${HP.points()} SKILL POINT${HP.points() === 1 ? '' : 'S'}</i>` : ''}`; $('sf-xp').style.width = Math.min(100, P.xp / need * 100) + '%';
    for (const b of document.querySelectorAll('[data-sf^="tab:"]')) b.classList.toggle('sel', b.dataset.sf === 'tab:' + tab);
    let h = '';
    if (tab === 'class') {
      h = '<div class="sf-grid">' + Object.keys(HP.CLASSES).map(id => { const c = HP.CLASSES[id]; return `<div class="sf-card${P.cls === id ? ' on' : ''}" data-sf="cls:${id}"><b style="color:${c.col}">${c.name}</b><em>${c.tag}</em>${c.desc}<br><span style="color:#7c8794">First pick unlocks: ${HP.WEAPONS[c.starter].name}</span></div>`; }).join('') + '</div><p style="max-width:none;font-size:11.5px">Your class sets your passive and starting kit. Skill points work in any tree, and you can switch class between contracts.</p>';
    } else if (tab === 'skills') {
      const pips = (n, mx) => '<span style="letter-spacing:2px;color:#ffcf70">' + '◆'.repeat(n) + '<span style="color:#48505c">' + '◇'.repeat(mx - n) + '</span></span>';
      h = `<div class="sf-bar"><span>${HP.points() ? HP.points()+' skill point'+(HP.points()===1?'':'s')+' available' : 'Level up to earn a skill point.'}</span><button data-sf="respec"${spent() ? '' : ' hidden'}>Reset skills</button></div><div class="sf-grid">` + Object.keys(HP.CLASSES).map(t => `<div class="sf-col"><div class="sf-h" style="color:${HP.CLASSES[t].col}">${({ghost:'Stealth',hunter:'Precision',enforcer:'Survival'})[t]} · ${inTree(t)} spent</div>` + HP.SKILLS.filter(q => q.tree === t).map(q => { const n = rk(q.id), mx = q.max || 3, open = inTree(t) >= TIERREQ[q.tier]; return `<div class="sf-card${n >= mx ? ' on' : canBuy(q) ? ' can' : n ? '' : ' lock'}" data-locked="${!open}" data-sf="skill:${q.id}" style="padding:6px 8px"><b>${q.name} ${pips(n, mx)}</b><em>${!open ? 'Spend '+(TIERREQ[q.tier]-inTree(t))+' more in this group to unlock' : n >= mx ? 'Fully upgraded' : rankCost(n+1)+' point'+(rankCost(n+1)>1?'s':'')+' to upgrade'}</em>${n ? '<span style="color:#cfd6de">' + q.r[n - 1] + '</span>' : ''}${n && n < mx ? '<br>' : ''}${n < mx ? '<span style="color:#7c8794">' + (n ? 'Next: ' : '') + q.r[n] + '</span>' : ''}</div>`; }).join('') + '</div>').join('') + '</div>';
    } else if (HP.sfTabs && HP.sfTabs[tab]) { h = HP.sfTabs[tab].html();
    } else if (tab === 'ops') { h = HP.opsHTML();
    } else if (tab === 'gear') {
      const card = (slot, id) => { const d = HP.GEAR[slot][id], own = P.owned[id], on = slot === 'kit' ? P.gear.kit.indexOf(id) >= 0 : P.gear[slot] === id; const locked = !open('g:' + id), n = mkOf(id), up = own && !NOMK[id] && n < 3 ? HP.gearMarkCost(slot, id) : 0, lvOk = P.level >= MK.level[n + 1]; if (locked) return `<div class="sf-card lock"><b>· · ·</b><em>not in stock yet</em>${HP.pace && HP.pace.whenText ? HP.pace.whenText('g:' + id) : ''}</div>`; return `<div class="sf-card${on ? ' on' : own ? '' : P.gold >= d.cost ? ' can' : ' lock'}" data-sf="gear:${slot}:${id}"><b>${d.name}${own && !NOMK[id] ? ' <span class="tagk">' + MK.name[n] + '</span>' : ''}</b><em>${on ? 'equipped' : own ? 'owned' : d.cost + ' gold'}</em>${d.desc}${NOMK[id] ? '' : `<br><span style="color:#7c8794">${own ? MK.name[n] + ': ' + Math.round(MK.frac[n] * 100) + '% of this' : 'Sold at Mk I: 40% of this. Reworked to Mk III for the full effect.'}</span>`}${up ? `<div class="row" style="margin-top:5px"><button data-sf="mk:${slot}:${id}"${lvOk && P.gold >= up ? '' : ' disabled'}>${lvOk ? 'Rework to ' + MK.name[n + 1] + ' · ' + up + ' gold' : MK.name[n + 1] + ' at level ' + MK.level[n + 1]}</button></div>` : ''}</div>`; };
      h = Object.keys(HP.GEAR).map(slot => `<div class="sf-h" style="margin:8px 0 4px;color:#8fd0ff">${SLOTN[slot]}${slot === 'kit' ? ' · ' + HP.kitSlots() + (HP.kitSlots() === 1 ? ' SLOT' : ' SLOTS') : ''}</div><div class="sf-grid" style="grid-template-columns:repeat(4,1fr)">` + Object.keys(HP.GEAR[slot]).map(id => card(slot, id)).join('') + '</div>').join('') + '<p style="max-width:none;font-size:11px;color:#7c8794">Tap to buy or equip. Your flashlight is always carried. Gun attachments are fitted in the Armory.</p>';
    } else {
      const s = P.stash[sel]; let bar = '<span>Tap a weapon to equip, upgrade or sell it. Weapons you carry out of a contract are added here.</span>';
      if (s) { const eq = P.equip.indexOf(sel) >= 0; bar = `<button data-sf="eq:0">Equip slot 1</button><button data-sf="eq:1"${open('second') ? '' : ' disabled'}>Equip slot 2</button><button data-sf="up"${!open('tune') || HP.tuneInfo(s).capped || P.gold < tuneCost(s) ? ' disabled' : ''}>${!open('tune') ? 'Workbench not open yet' : s.rar >= 4 ? 'Max tier' : HP.tuneInfo(s).capped ? 'Next tier not available yet' : (s.tune | 0) >= TUNE - 1 ? 'Rebuild to ' + HP.RARITY[s.rar + 1].n + ' · ' + tuneCost(s) + ' gold' : 'Tune ' + ((s.tune | 0) + 1) + '/' + TUNE + ' · +' + Math.round((HP.RARITY[s.rar + 1].m / HP.RARITY[s.rar].m - 1) * 100 / TUNE) + '% damage · ' + tuneCost(s) + ' gold'}</button><button data-sf="sell"${eq || P.stash.length < 2 ? ' disabled' : ''}>Sell · ${prices.resale(s)} gold</button>`; }
      let mods = ''; if (s) { const w0 = HP.makeWeapon(s.id, s.rar, s.affix || null), cur = s.mods || {}; mods = '<div class="sf-bar" style="flex-wrap:wrap">' + Object.keys(HP.WMODS).filter(sl => open('m:' + sl)).map(sl => `<span style="color:#7c8794">${sl.toUpperCase()}</span>` + Object.keys(HP.WMODS[sl]).map(id => { const d = HP.WMODS[sl][id], own = P.owned[id], fits = !d.ok || d.ok(w0); return `<button data-sf="mod:${sl}:${id}" title="${d.desc}"${!fits || (!own && P.gold < d.cost) ? ' disabled' : ''}${cur[sl] === id ? ' class="primary"' : ''}>${d.name}${own ? '' : ' · ' + d.cost}</button>`; }).join('')).join('') + '</div>'; }
      h = `<div class="sf-bar">${bar}</div>${mods}${HP.sfArmExtra ? HP.sfArmExtra(s, sel) : ''}<div class="sf-arm">` + P.stash.map(wcard).join('') + `</div><p style="max-width:none;font-size:11px;color:#7c8794">${P.stash.length}/${STASH_MAX} weapons</p>`;
    }
    $('sf-body').innerHTML = h;
    if (tab === 'armory') reviewOverflow($('sf-body'));
  }
  function act(a) {
    const [k, v] = a.split(':');
    if (HP.sfAct && HP.sfAct(a, k, v)) { HP.calcMods(); HP.saveProfile(); render(); return; }
    if (k === 'tab' || k === 'group') { tab = v; sel = -1; }
    else if (k === 'cls') { if (!open('class')) return; P.cls = v; grant(v); }
    else if (k === 'skill') { const s = HP.SKILLS.find(x => x.id === v); if (s && canBuy(s)) { P.skills[v] = rk(v) + 1; HP.audio.play('loot_rare'); } }
    else if (k === 'respec') P.skills = {};
    else if (k === 'wsel') sel = sel === +v ? -1 : +v;
    else if (k === 'mk') { const id = a.split(':')[2], c = HP.gearMarkCost(v, id), n = mkOf(id); if (!P.owned[id] || !c || P.gold < c || P.level < MK.level[n + 1]) return; P.gold -= c; P.marks[id] = n + 1; HP.audio.play('loot_rare'); }
    else if (k === 'gear') { const id = a.split(':')[2], d = HP.GEAR[v][id]; if (!open('g:' + id)) return; if (!P.owned[id]) { if (P.gold < d.cost) return; P.gold -= d.cost; P.owned[id] = 1; P.marks[id] = 1; HP.audio.play('loot_rare'); } if (v === 'kit') { const i = P.gear.kit.indexOf(id); if (i >= 0) P.gear.kit.splice(i, 1); else { P.gear.kit.push(id); while (P.gear.kit.length > HP.kitSlots()) P.gear.kit.shift(); } } else P.gear[v] = id; }
    else if (k === 'mod' && P.stash[sel] && open('m:' + v)) { const id = a.split(':')[2], d = HP.WMODS[v][id], st = P.stash[sel]; if (!P.owned[id]) { if (P.gold < d.cost) return; P.gold -= d.cost; P.owned[id] = 1; HP.audio.play('loot_rare'); } st.mods = st.mods || {}; st.mods[v] = st.mods[v] === id ? '' : id; }
    else if (k === 'eq' && P.stash[sel] && (+v === 0 || open('second'))) { const i = +v; if (P.equip[1 - i] === sel) P.equip[1 - i] = P.equip[i]; P.equip[i] = sel; if (P.equip[0] < 0) { P.equip[0] = P.equip[1]; P.equip[1] = -1; } }
    else if (k === 'up' && P.stash[sel]) { const s = P.stash[sel], c = tuneCost(s); if (open('tune') && !HP.tuneInfo(s).capped && P.gold >= c) { P.gold -= c; s.tune = (s.tune | 0) + 1; if (s.tune >= TUNE) { s.tune = 0; s.rar++; delete s.fieldGold; if (!s.affix) s.affix = HP.pick(Object.keys(HP.AFFIX)); } HP.audio.play('loot_rare'); } }
    else if (k === 'sell' && P.stash[sel] && P.equip.indexOf(sel) < 0 && P.stash.length > 1) { P.gold += prices.resale(P.stash[sel]); P.stash.splice(sel, 1); P.equip = P.equip.map(i => i > sel ? i - 1 : i); sel = -1; HP.audio.play('coin'); }
    if (k === 'op') { if (HP.unlocked().indexOf(v) < 0) return; P.mission = v; HP.saveProfile(); HP.go('brief'); return; }
    if (k === 'mis') { const ks = HP.unlocked(); P.mission = ks[(ks.indexOf(HP.mission().id) + 1) % ks.length]; HP.saveProfile(); HP.go('brief'); return; }
    HP.calcMods(); HP.saveProfile(); render();
  }
  document.body.addEventListener('click', e => { const b = e.target.closest('[data-sf]'); if (b && !b.disabled) act(b.dataset.sf); });
  // extension points: other files add safehouse tabs, react to taps, and adjust the computed modifiers
  HP.sfTabs = {}; HP.modHooks = HP.modHooks || []; HP.sfRender = () => render(); HP.sfTab = t => { tab = t; sel = -1; }; HP.sfSel = () => sel;
  HP.addSfTab = (id, label, o) => { HP.sfTabs[id] = o; const row = document.querySelector('#scr-safe .sf-top .row'), b = document.createElement('button'); b.dataset.sf = 'tab:' + id; b.textContent = label; row.insertBefore(b, row.querySelector('.primary')); };
  const go0 = HP.go;
  HP.go = (where) => {
    if (where === 'safe') { HP.audio.init(); HP.audio.stopAmbience(); if (HP.points() > 0 && tab === 'class') tab = 'skills'; render(); U.show('safe'); return; }
    go0(where);
    if (where === 'brief') {
      const w = HP.loadoutWeapons(), record = P.best?.[HP.mission().id];
      const load = [HP.CLASSES[P.cls].name, HP.GEAR.armor[P.gear.armor].name, w.filter(Boolean).map(x => x.name).join(' + ')];
      if (HP.points()) load.push(HP.points() + ' unspent skill point' + (HP.points() === 1 ? '' : 's'));
      if (Number.isFinite(record?.time)) {
        const time = Math.floor(record.time / 60) + ':' + String(Math.floor(record.time % 60)).padStart(2, '0');
        load.push('Fastest ' + time + ' ' + record.rating);
        if (record.bestGrade && record.bestGrade !== record.rating) load.push('Top grade ' + record.bestGrade);
      }
      $('br-load').textContent = load.join(' · ');
    }
  };
})();
