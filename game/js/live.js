// The long game: reputation, salvage, black market, workbench charms, difficulty tiers, contract modifiers,
// daily / weekly / open contracts, achievements, weapon mastery, siege leaderboard
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, P = HP.profile, PP = HP.Player.prototype, EP = HP.Enemy.prototype, $ = id => document.getElementById(id);
  if (P.salv == null) P.salv = 0; if (P.rep == null) P.rep = 0; if (!P.charms) P.charms = []; if (P.charm == null) P.charm = -1; if (!P.ach) P.ach = {}; if (!P.mast) P.mast = {}; if (!P.board) P.board = []; if (!P.live) P.live = {}; if (!P.diff) P.diff = 0;
  // deterministic randomness from a seed, so the daily is the same all day
  const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  const dayN = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000), weekN = () => Math.floor((dayN() + 3) / 7);
  const pickR = (r, a) => a[Math.floor(r() * a.length)];

  // ---------- reputation ----------
  HP.RANKS = [[0, 'Unknown'], [200, 'Known'], [600, 'Feared'], [1400, 'Whispered'], [3000, 'Legend'], [6000, 'Myth']];
  HP.rank = () => { let i = 0; for (let j = 0; j < HP.RANKS.length; j++) if (P.rep >= HP.RANKS[j][0]) i = j; return i; };
  const addRep = n => { const r0 = HP.rank(); P.rep += Math.round(n); if (HP.rank() > r0) setTimeout(() => U.banner && U.screen === 'play' && U.banner('REPUTATION: ' + HP.RANKS[HP.rank()][1].toUpperCase(), 'New stock on the market', '#ffcf70', 2.5), 50); };

  HP.addRep = addRep;
  // ---------- difficulty tiers ----------
  HP.DIFF = [
    { name: 'Standard', col: '#cfd8e2', hp: 1, dmg: 1, vis: 1, pay: 1, rank: 0, desc: 'As the contracts were written.' },
    { name: 'Veteran', col: '#ffcf70', hp: 1.25, dmg: 1.25, vis: 1.1, pay: 1.5, rank: 1, desc: 'Guards have 25% more health, hit 25% harder and see 10% farther. Pay and reputation x1.5.' },
    { name: 'Nightmare', col: '#ff6a4a', hp: 1.5, dmg: 1.6, vis: 1.2, pay: 2.2, rank: 3, desc: 'Health +50%, damage +60%, sight +20%. Weapon drops come one tier better. Pay and reputation x2.2.' },
  ];
  const diff = () => HP.DIFF[Math.min(P.diff, HP.DIFF.length - 1)];
  // ---------- contract modifiers ----------
  HP.MODS = {
    blackout: { name: 'BLACKOUT', desc: 'The power is already out.', pay: .2 },
    reinforced: { name: 'REINFORCED', desc: 'Guards have 30% more health.', pay: .25 },
    sharp: { name: 'SHARP EYES', desc: 'Guards see 20% farther.', pay: .25 },
    glass: { name: 'GLASS JAW', desc: 'You take 50% more damage.', pay: .3 },
    lean: { name: 'RUNNING LEAN', desc: 'Half the reserve ammunition, one grenade of each kind.', pay: .25 },
    silent: { name: 'NO ALARMS', desc: 'If an alarm is raised the contract is void.', pay: .4 },
    clock: { name: 'ON THE CLOCK', desc: 'Finish inside eight minutes.', pay: .35 },
    dry: { name: 'CLEAR HEAD', desc: 'DEAD EYE starts empty and fills at half speed.', pay: .2 },
    bounty: { name: 'BOUNTY', desc: 'Every guard carries more gold.', pay: 0, good: 1 },
    hush: { name: 'DEAD OF NIGHT', desc: 'Half the lamps are off.', pay: 0, good: 1 },
  };
  const BAD = Object.keys(HP.MODS).filter(k => !HP.MODS[k].good), GOOD = Object.keys(HP.MODS).filter(k => HP.MODS[k].good);
  HP.run = null;
  const hasMod = id => HP.run && HP.run.mods.indexOf(id) >= 0;
  const payMul = () => { let m = diff().pay; if (HP.run) for (const id of HP.run.mods) m += HP.MODS[id].pay; return m; };
  { const st0 = G.start; G.start = (m) => {
      st0(m); const d = diff(), p = G.player, hpK = d.hp * (hasMod('reinforced') ? 1.3 : 1), visK = d.vis * (hasMod('sharp') ? 1.2 : 1);
      if (!G.raid || P.diff) for (const e of G.enemies) { if (hpK !== 1) e.maxHp = e.hp = Math.round(e.hp * hpK); if (visK !== 1) e.def = Object.assign({}, e.def, { vision: e.def.vision * visK }); }
      G.live = { clock: hasMod('clock') ? 480 : 0, void: false };
      if (hasMod('lean')) { for (const w of p.weapons) if (w) w.reserve = Math.round(w.reserve * .5); for (const k in p.util) if (k !== 'coin') p.util[k] = Math.min(p.util[k], 1); }
      if (hasMod('dry')) p.focus = 0;
      if (hasMod('blackout') && G.cutPower && G.power && G.power.on) { try { G.cutPower(null); } catch (e) { } }
      if (hasMod('hush')) for (const L of G.levels) L.lights.forEach((l, i) => { if (i % 2 && l.on && !l.beat) { l.on = false; } });
      if (hasMod('hush') && HP.render) HP.render.prevLevel = -1;
    };
    const h0 = PP.hit; PP.hit = function (b, hx, hy) { const k = diff().dmg * (hasMod('glass') ? 1.5 : 1); if (k === 1) return h0.call(this, b, hx, hy); const d = b.dmg; b.dmg = d * k; h0.call(this, b, hx, hy); b.dmg = d; };
    const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
      us0(dt); const lv = G.live, p = G.player; if (!lv || G.done) return;
      if (hasMod('dry') && p.focus > (lv.f0 || 0)) p.focus = (lv.f0 || 0) + (p.focus - (lv.f0 || 0)) * .5; lv.f0 = p.focus;
      if (lv.clock > 0) { lv.clock -= dt; if (lv.clock <= 0) { G.failWhy = 'Out of time.'; U.banner('OUT OF TIME', 'Contract void', '#ff4a3a', 3); HP.endMission(false); } else if (lv.clock < 60 && Math.floor(lv.clock) !== Math.floor(lv.clock + dt) && Math.floor(lv.clock) % 15 === 0) U.addFeed(Math.floor(lv.clock) + ' SECONDS LEFT', '#ff9040'); }
      if (hasMod('silent') && G.alarm && G.alarm.on && !lv.void) { lv.void = true; G.failWhy = 'The alarm was raised.'; U.banner('ALARM RAISED', 'Contract void', '#ff4a3a', 3); HP.endMission(false); }
    };
    const dl0 = G.dropLoot; G.dropLoot = (e) => { const n0 = G.pickups.length; dl0(e); if (hasMod('bounty') && e.loot) e.loot.coins = Math.round((e.loot.coins || 6) * 2.5); if (P.diff >= 2) for (let i = n0; i < G.pickups.length; i++) { const pk = G.pickups[i]; if (pk.kind === 'weapon' && !pk.data.uniq && pk.data.rar < 4) pk.data = HP.makeWeapon(pk.data.id, pk.data.rar + 1); } }; }
  // ---------- endless siege: the same pier, thirty waves that nobody is expected to see the end of ----------
  if (HP.missions.raid && HP.missions.raid.raid) { const R0 = HP.missions.raid, waves = []; for (let w = 1; w <= 30; w++) { const n = Math.min(3 + Math.floor(w * .6), 8), pool = ['guard', 'rifle'].concat(w > 2 ? ['striker', 'rifle'] : [], w > 3 ? ['shield', 'officer'] : [], w > 5 ? ['heavy', 'striker'] : []), a = []; if (w % 6 === 0) a.push('boss'); while (a.length < n) a.push(pool[(w * 7 + a.length * 3) % pool.length]); waves.push(a); }
    HP.missions.endless = Object.assign({}, R0, { id: 'endless', name: 'NO WAY OUT', brief: 'The pier, sealed, and no count on the waves. Every wave is stronger than the last and a Warden comes with every sixth. There is no exfil. Your best wave goes on the board.', raid: Object.assign({}, R0.raid, { waves }) }); }
  { const us1 = G.updateSecurity; G.updateSecurity = (dt) => { us1(dt); if (!G.raid || !G.mission || G.mission.id !== 'endless') return; const k = 1 + Math.max(0, G.raid.wave - 6) * .07; for (const e of G.enemies) if (!e.endK) { e.endK = 1; if (k > 1 && !e.def.boss) e.maxHp = e.hp = Math.round(e.hp * k); } }; }
  // ---------- weapon mastery ----------
  const MAST = [25, 75, 150, 300, 500]; const mLv = k => { const n = P.mast[k] || 0; let l = 0; for (const t of MAST) if (n >= t) l++; return l; };
  { const k0 = EP.kill; EP.kill = function (o) { const was = this.dead; k0.call(this, o); const kd = o?.weaponKind; if (was || !this.dead || !kd || G.mission?.training) return; const l0 = mLv(kd); P.mast[kd] = (P.mast[kd] || 0) + 1; if (mLv(kd) > l0) U.addFeed(kd.toUpperCase() + ' MASTERY ' + mLv(kd) + '  +2% damage', '#ffcf70'); };
    const f0 = G.fire; G.fire = (owner, w, x, y, a, m) => f0(owner, w, x, y, a, owner === G.player ? (m || 1) * (1 + mLv(w.kind) * .02) : m); }

  // ---------- workbench charms (gear with rolled stats) ----------
  const ROLLS = [
    { k: 'dmg', n: 'damage', lo: 3, hi: 8, f: (M, v) => { M.dmg *= 1 + v / 100; } }, { k: 'reload', n: 'reload speed', lo: 5, hi: 12, f: (M, v) => { M.reload *= 1 - v / 100; } },
    { k: 'hp', n: 'health', lo: 10, hi: 25, flat: 1, f: (M, v) => { M.hp += v; } }, { k: 'noise', n: 'quieter steps', lo: 6, hi: 14, f: (M, v) => { M.stepNoise *= 1 - v / 100; } },
    { k: 'speed', n: 'movement', lo: 3, hi: 7, f: (M, v) => { M.speed *= 1 + v / 100; } }, { k: 'vis', n: 'harder to see', lo: 4, hi: 10, f: (M, v) => { M.vis *= 1 - v / 100; } },
    { k: 'focus', n: 'DEAD EYE length', lo: 8, hi: 18, f: (M, v) => { M.focusDrain *= 1 - v / 100; } }, { k: 'armor', n: 'armor', lo: 10, hi: 25, flat: 1, f: (M, v) => { M.armor += v; } },
  ];
  const CN1 = ['Worn', 'Lucky', 'Quiet', 'Cold', 'Black', 'Saint\'s', 'Hollow', 'Last'], CN2 = ['Coin', 'Casing', 'Token', 'Rosary', 'Dog Tag', 'Lighter', 'Key', 'Watch'];
  const craft = () => { const n = Math.random() < .35 ? 2 : 1, pool = ROLLS.slice(), st = []; let q = 0; for (let i = 0; i < n; i++) { const r = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], t = Math.pow(Math.random(), 1.6), v = Math.round(r.lo + (r.hi - r.lo) * t); st.push([r.k, v]); q += t; } q /= n; return { name: HP.pick(CN1) + ' ' + HP.pick(CN2), st, rar: (n === 2 ? 1 : 0) + (q > .75 ? 2 : q > .4 ? 1 : 0) }; };
  const charmTxt = c => c.st.map(([k, v]) => { const r = ROLLS.find(q => q.k === k); return '+' + v + (r.flat ? ' ' : '% ') + r.n; }).join(' · ');
  HP.modHooks.push((M) => { const c = P.charms[P.charm]; if (c) for (const [k, v] of c.st) { const r = ROLLS.find(q => q.k === k); if (r) r.f(M, v); } });

  // ---------- black market ----------
  const prices = HP.weaponPrices;
  const stock = () => { const r = rng(dayN() * 7919 + (P.live.reroll || 0) * 104729 + 17), rk = HP.rank(), ids = ['stiletto', 'pdw', 'auto12', 'dmr', 'rifle', 'revolver', 'lmg', 'sniper', 'crossbow', 'smg', 'shotgun'], out = [];
    for (let i = 0; i < 5; i++) { const id = pickR(r, ids), rar = Math.min(4, 1 + Math.floor(r() * (1.6 + rk * .55))), aff = pickR(r, Object.keys(HP.AFFIX)); out.push({ t: 'w', id, rar, aff, gold: prices.buyGold[rar], salv: prices.buySalvage[rar] }); }
    if (rk >= 2) out.push({ t: 'u', uid: 'nightingale', gold: prices.buyGold[5], salv: prices.buySalvage[5] }); return out; };
  const bought = () => { const key = dayN() + ':' + (P.live.reroll || 0); if (P.live.bKey !== key) { P.live.bKey = key; P.live.bought = {}; } return P.live.bought; };

  // ---------- daily / weekly / open contracts ----------
  const offer = (seed, nMods, kind) => { const r = rng(seed), un = HP.unlocked().filter(id => !(HP.missions[id] || {}).raid && HP.missions[id]), id = pickR(r, un.length ? un : ['tower']), mods = [], pool = BAD.slice(); for (let i = 0; i < nMods; i++) mods.push(pool.splice(Math.floor(r() * pool.length), 1)[0]); if (r() < .5) mods.push(pickR(r, GOOD)); const base = kind === 'weekly' ? [3000, 40, 500] : kind === 'daily' ? [1200, 15, 150] : [600, 8, 60]; return { kind, id, mods, gold: base[0], salv: base[1], rep: base[2], key: kind + ':' + seed }; };
  const offers = () => { const o = [offer(dayN() * 31 + 5, 1, 'daily'), offer(weekN() * 131 + 9, 2, 'weekly')]; const n = P.live.openN || 0; for (let i = 0; i < 3; i++) o.push(offer(n * 977 + i * 53 + 101, 1 + (i > 1 ? 1 : 0), 'open')); return o; };
  const doneKey = k => (P.live.done || (P.live.done = {}))[k];
  // ---------- achievements ----------
  const C = () => HP.career ? HP.career() : { kills: 0, heads: 0, takedowns: 0, wins: 0, ghost: 0, runs: 0, wk: {} };
  HP.ACH = [
    ['first', 'First Blood', 'Complete a contract.', () => C().wins >= 1, 100, 0], ['ten', 'Regular Work', 'Complete 10 contracts.', () => C().wins >= 10, 300, 10], ['fifty', 'Career Man', 'Complete 50 contracts.', () => C().wins >= 50, 1000, 40],
    ['ghost1', 'Never There', 'Finish a contract unseen.', () => C().ghost >= 1, 200, 5], ['ghost5', 'Rumour', 'Finish 5 contracts unseen.', () => C().ghost >= 5, 600, 20],
    ['k100', 'Body Count', '100 kills.', () => C().kills >= 100, 200, 5], ['k500', 'One Man Army', '500 kills.', () => C().kills >= 500, 600, 25], ['k2000', 'Final Account', '2,000 kills.', () => C().kills >= 2000, 2000, 80],
    ['h50', 'Dead Centre', '50 headshots.', () => C().heads >= 50, 250, 8], ['h300', 'Surgeon\'s Hands', '300 headshots.', () => C().heads >= 300, 800, 30],
    ['td25', 'Hands On', '25 takedowns.', () => C().takedowns >= 25, 250, 8], ['td150', 'Quiet Trade', '150 takedowns.', () => C().takedowns >= 150, 800, 30],
    ['act1', 'Act I', 'Clear every Act I contract.', () => HP.CAMPAIGN.filter(id => HP.missions[id] && /ACT I$/.test(HP.missions[id].act || '')).every(id => (P.cleared || {})[id]), 400, 15],
    ['all', 'The Whole Table', 'Clear every contract.', () => HP.CAMPAIGN.every(id => (P.cleared || {})[id]), 2000, 80],
    ['vet', 'Veteran', 'Win a contract on Veteran.', () => P.live.vetWin, 400, 15], ['nm', 'Nightmare', 'Win a contract on Nightmare.', () => P.live.nmWin, 1200, 50],
    ['daily3', 'Day Rate', 'Complete 3 daily contracts.', () => (P.live.dailies || 0) >= 3, 300, 15], ['weekly1', 'Retainer', 'Complete a weekly contract.', () => (P.live.weeklies || 0) >= 1, 500, 25],
    ['leg1', 'Collector', 'Extract a legendary weapon.', () => Object.keys(P.uniq || {}).length >= 1, 400, 20], ['leg5', 'Armoury of Legends', 'Extract 5 legendary weapons.', () => Object.keys(P.uniq || {}).length >= 5, 1500, 60],
    ['m3', 'Specialist', 'Reach mastery 3 with any weapon class.', () => ['pistol', 'smg', 'shotgun', 'rifle'].some(k => mLv(k) >= 3), 400, 15], ['m5', 'Master at Arms', 'Reach mastery 5 with any weapon class.', () => ['pistol', 'smg', 'shotgun', 'rifle'].some(k => mLv(k) >= 5), 1200, 50],
    ['wave5', 'Holding the Line', 'Reach wave 5 of the siege.', () => (P.board[0] || {}).wave >= 5, 500, 20], ['rich', 'Liquid', 'Hold 5,000 gold.', () => P.gold >= 5000, 0, 30],
    ['rank3', 'Whispered', 'Reach the Whispered reputation.', () => HP.rank() >= 3, 600, 25], ['charm', 'Tinkerer', 'Craft a charm with two properties.', () => P.charms.some(c => c.st.length > 1), 150, 10],
  ];
  const checkAch = () => { const got = []; for (const a of HP.ACH) if (!P.ach[a[0]] && a[3]()) { P.ach[a[0]] = 1; P.gold += a[4]; P.salv += a[5]; got.push(a); } return got; };

  // ---------- results ----------
  { const r0 = U.results; U.results = (win) => {
      const raid = G.raid, gold0 = P.gold; r0(win); const rows = [], d = diff(), pm = payMul(); const add = (a, b) => rows.push([a, b]);
      if (win && !raid) {
        const extra = Math.round((P.gold - gold0) * (pm - 1)); if (extra > 0) { P.gold += extra; add((P.diff ? d.name + ' ' : '') + (HP.run && HP.run.mods.length ? 'modifiers ' : '') + 'pay x' + pm.toFixed(2), '+' + extra + ' gold'); }
        const grade = G.rt?.settlement, title = $('res-title').textContent;
        const baseRep = grade ? 90 * grade.rate : 40 + (title === 'GHOST' ? 50 : title === 'SHADOW' ? 35 : title === 'PROFESSIONAL' ? 20 : 10);
        const rep = Math.round(baseRep * pm);
        addRep(rep); add('Reputation', '+' + rep);
        const sv = 3 + (G.delivery?.salvageLots ?? (G.stats.loot || 0)) * 2 + Math.round(G.tier || 0); P.salv += sv; add('Salvage', '+' + sv);
        if (P.diff === 1) P.live.vetWin = 1; if (P.diff >= 2) P.live.nmWin = 1;
        const run = HP.run; if (run && (!run.id || run.id === G.mission.id) && !doneKey(run.key)) { P.live.done[run.key] = 1; P.gold += run.gold; P.salv += run.salv; addRep(run.rep); add(run.kind.toUpperCase() + ' contract', '+' + run.gold + ' gold · +' + run.salv + ' salvage · +' + run.rep + ' rep'); if (run.kind === 'daily') P.live.dailies = (P.live.dailies || 0) + 1; if (run.kind === 'weekly') P.live.weeklies = (P.live.weeklies || 0) + 1; if (run.kind === 'open') P.live.openN = (P.live.openN || 0) + 1; }
      }
      if (raid) { const e = { wave: G.delivery?.clearedWaves ?? (raid.wave || 0), kills: G.stats.kills, time: Math.round(G.stats.time || G.time), cls: P.cls, day: dayN(), diff: P.diff }; P.board.push(e); P.board.sort((a, b) => b.wave - a.wave || b.kills - a.kills); const pos = P.board.indexOf(e); P.board = P.board.slice(0, 10); if (pos < 10) add('Siege board', '#' + (pos + 1) + ' · wave ' + e.wave); const rep = 10 * e.wave; if (rep) { addRep(rep); add('Reputation', '+' + rep); } P.salv += e.wave * 2; }
      for (const a of checkAch()) add('ACHIEVEMENT · ' + a[1], (a[4] ? '+' + a[4] + ' gold ' : '') + (a[5] ? '+' + a[5] + ' salvage' : ''));
      if (rows.length) {
        const rewards = document.createElement('details');
        rewards.style.gridColumn = '1/-1';
        const summary = document.createElement('summary');
        summary.textContent = 'Contract rewards and milestones (' + rows.length + ')';
        rewards.appendChild(summary);
        for (const [label, amount] of rows) {
          const row = document.createElement('div'), name = document.createElement('span'), value = document.createElement('b');
          row.className = 'bonus'; name.textContent = label; value.textContent = amount;
          row.append(name, value); rewards.appendChild(row);
        }
        $('res-stats').appendChild(rewards);
      }
      HP.saveProfile();
    }; }
  // ---------- brief: difficulty and modifiers ----------
  { const row = document.querySelector('#scr-brief .row'); if (row) { const b = document.createElement('button'); b.id = 'br-diff'; b.dataset.live = 'diff'; row.insertBefore(b, row.children[1] || null); }
    const line = document.createElement('div'); line.id = 'br-mods'; line.className = 'small'; line.style.cssText = 'margin:0 0 8px;letter-spacing:.1em;color:#ff9a6a;text-transform:none;font-size:11px;max-width:60ch'; const bl = $('br-load'); if (bl) bl.parentNode.insertBefore(line, bl.nextSibling);
    const paint = () => { const d = diff(), b = $('br-diff'); if (b) { b.textContent = d.name; b.style.color = d.col; b.style.borderColor = d.col; } const m = $('br-mods'); if (m) m.innerHTML = (P.diff ? `<b style="color:${d.col}">${d.name.toUpperCase()}</b> ${d.desc}<br>` : '') + (HP.run ? HP.run.mods.map(id => `<b>${HP.MODS[id].name}</b> ${HP.MODS[id].desc}`).join('<br>') + `<br><span style="color:#ffcf70">${HP.run.kind.toUpperCase()} · +${HP.run.gold} gold · +${HP.run.salv} salvage · +${HP.run.rep} reputation</span>` : ''); };
    document.body.addEventListener('click', e => { const b = e.target.closest('[data-live]'); if (!b) return; if (b.dataset.live === 'diff') { let n = (P.diff + 1) % HP.DIFF.length; while (HP.DIFF[n].rank > HP.rank()) n = (n + 1) % HP.DIFF.length; if (n === P.diff && HP.rank() < 1) { b.textContent = 'Veteran: reach Known'; setTimeout(paint, 1400); return; } P.diff = n; HP.saveProfile(); paint(); } });
    const go0 = HP.go; HP.go = (w) => { if (w === 'title' || w === 'safe') HP.run = null; go0(w); if (w === 'brief') paint(); }; }

  // ---------- safehouse tabs ----------
  const card = (cls, sf, title, em, body) => `<div class="sf-card${cls}"${sf ? ` data-sf="${sf}"` : ' style="cursor:default"'}><b>${title}</b><em>${em}</em>${body}</div>`;
  HP.addSfTab('board', 'Board', { html: () => {
    const rk = HP.rank(), nx = HP.RANKS[rk + 1], of = offers();
    const oc = o => { const m = HP.missions[o.id], dn = doneKey(o.key); return card(dn ? ' lock' : ' can', dn ? '' : 'run:' + o.key, `<span style="color:${o.kind === 'weekly' ? '#b56bff' : o.kind === 'daily' ? '#ffcf70' : '#8fd0ff'}">${o.kind.toUpperCase()}</span> · ${m ? m.name : o.id}`, dn ? 'completed' : `+${o.gold} gold · +${o.salv} salvage · +${o.rep} rep`, o.mods.map(id => `<span style="color:${HP.MODS[id].good ? '#7fd0a0' : '#ff9a6a'}">${HP.MODS[id].name}</span> ${HP.MODS[id].desc}`).join('<br>')); };
    const ms = [...new Set(Object.values(HP.WEAPONS).map(w => w.kind).filter(Boolean))].map(k => { const n = P.mast[k] || 0, l = mLv(k), nxt = MAST[l]; return card(l ? ' on' : '', '', k.toUpperCase() + ' · MASTERY ' + l, nxt ? n + ' / ' + nxt + ' kills' : 'mastered', '+' + l * 2 + '% damage with this class'); }).join('');
    const ach = HP.ACH.map(a => card(P.ach[a[0]] ? ' on' : ' lock', '', a[1], P.ach[a[0]] ? 'earned' : (a[4] ? a[4] + ' gold ' : '') + (a[5] ? a[5] + ' salvage' : ''), a[2])).join('');
    const brd = P.board.length ? P.board.map((e, i) => `<div style="display:flex;gap:14px;font-size:12px;color:#c9d1db;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.07)"><b style="width:22px;color:#ffcf70">${i + 1}</b><span style="width:70px">WAVE ${e.wave}</span><span style="width:80px">${e.kills} kills</span><span style="width:60px">${Math.floor(e.time / 60)}:${String(e.time % 60).padStart(2, '0')}</span><span>${(HP.CLASSES[e.cls] || {}).name || ''}${e.diff ? ' · ' + HP.DIFF[e.diff].name : ''}</span></div>`).join('') : '<p style="font-size:11.5px;margin:0">No siege runs yet. The siege unlocks at the end of the campaign.</p>';
    return `<div class="sf-bar"><span><b style="color:#ffcf70">${HP.RANKS[rk][1].toUpperCase()}</b> · ${P.rep} reputation${nx ? ' · ' + (nx[0] - P.rep) + ' to ' + nx[1] : ''} &nbsp;·&nbsp; ${P.salv} salvage &nbsp;·&nbsp; difficulty <b style="color:${diff().col}">${diff().name}</b> (change it on the briefing screen)</span></div>
      <div class="sf-h" style="color:#8fd0ff">CONTRACTS ON OFFER</div><div class="sf-grid">${of.map(oc).join('')}</div><p style="max-width:none;font-size:11px;color:#7c8794">The daily changes at midnight, the weekly on Monday. Open contracts are replaced as you finish them.</p>
      <div class="sf-h" style="margin-top:12px;color:#8fd0ff">WEAPON MASTERY · DAMAGE PER FAMILY</div><div class="sf-grid" style="grid-template-columns:repeat(4,1fr)">${ms}</div>
      <div class="sf-h" style="margin-top:12px;color:#8fd0ff">SIEGE BOARD · THIS DEVICE</div><div class="sf-bar"><button data-sf="endless"${(P.cleared || {}).docks && HP.missions.endless ? '' : ' disabled'}>Endless siege · NO WAY OUT</button><span>${(P.cleared || {}).docks ? 'Thirty waves, no exfil. Best wave is recorded.' : 'Clear DEAD FREIGHT to open the endless siege.'}</span></div>${brd}
      <details><summary class="sf-h" style="margin-top:12px;color:#8fd0ff;cursor:pointer">ACHIEVEMENTS · ${HP.ACH.filter(a => P.ach[a[0]]).length}/${HP.ACH.length}</summary><div class="sf-grid" style="grid-template-columns:repeat(4,1fr)">${ach}</div></details>`; } });
  HP.addSfTab('market', 'Market', { html: () => {
    const st = stock(), bt = bought(), full = P.stash.length >= 24;
    const sc = (o, i) => { const w = o.t === 'u' ? HP.makeUnique(o.uid) : HP.makeWeapon(o.id, o.rar, o.aff), r = HP.RARITY[w.rar], can = !bt[i] && !full && P.gold >= o.gold && P.salv >= o.salv; return `<div class="sf-card${bt[i] ? ' lock' : can ? ' can' : ''}" data-sf="buy:${i}"><b style="color:${r.c}">${w.name}</b><em>${bt[i] ? 'sold' : o.gold + ' gold' + (o.salv ? ' + ' + o.salv + ' salvage' : '')}</em>${r.n}${w.affix ? ' · ' + w.affix : ''}<br>DMG ${w.dmg}${w.pellets ? '×' + w.pellets : ''} · ROF ${w.rof.toFixed(1)} · MAG ${w.mag}${o.t === 'u' ? '<br><span style="color:#ff6a4a">' + HP.UNIQUES[o.uid].desc + '</span>' : HP.WEAPONS[w.id].note ? '<br><span style="color:#8fd0ff">' + HP.WEAPONS[w.id].note + '</span>' : ''}${HP.handlingLine ? HP.handlingLine(w) : ''}</div>`; };
    const ch = P.charms.map((c, i) => `<div class="sf-card${P.charm === i ? ' on' : ''}" data-sf="charm:${i}"><b style="color:${HP.RARITY[c.rar].c}">${c.name}</b><em>${P.charm === i ? 'carried' : 'tap to carry'}</em>${charmTxt(c)}<div class="row" style="margin-top:5px"><button data-sf="scrap:${i}">Scrap · +10</button></div></div>`).join('');
    return `<div class="sf-bar"><span>${P.gold} gold · <b style="color:#8fd0ff">${P.salv} salvage</b> · ${HP.RANKS[HP.rank()][1]} stock</span><button data-sf="reroll"${P.gold < 150 ? ' disabled' : ''}>New stock · 150 gold</button></div>
      <div class="sf-h" style="color:#ffcf70">BLACK MARKET · TODAY</div><div class="sf-arm">${st.map(sc).join('')}</div><p style="max-width:none;font-size:11px;color:#7c8794">Stock changes every day and improves with reputation. Selling a weapon in the Armory also returns salvage.${full ? ' <b style="color:#ff9a6a">Your stash is full.</b>' : ''}</p>
      <div class="sf-h" style="margin-top:12px;color:#ffcf70">WORKBENCH</div><div class="sf-bar"><button data-sf="craft"${P.salv < 30 || P.charms.length >= 8 ? ' disabled' : ''}>Craft a charm · 30 salvage</button><span>A charm rolls one or two properties. You carry one. ${P.charms.length}/8 kept.</span></div><div class="sf-grid" style="grid-template-columns:repeat(4,1fr)">${ch}</div>`; } });
  { const a0 = HP.sfAct; HP.sfAct = (a, k, v) => {
      if (k === 'run') { const o = offers().find(q => q.key === a.slice(4)); if (!o || doneKey(o.key)) return true; P.mission = o.id; HP.saveProfile(); HP.run = { id: o.id, kind: o.kind, mods: o.mods, gold: o.gold, salv: o.salv, rep: o.rep, key: o.key }; HP.go('brief'); return true; }
      if (k === 'endless') { if (!(P.cleared || {}).docks || !HP.missions.endless) return true; HP.run = null; P.mission = 'endless'; HP.go('brief'); return true; }
      if (k === 'buy') { const st = stock(), o = st[+v], bt = bought(); if (!o || bt[v] || P.stash.length >= 24 || P.gold < o.gold || P.salv < o.salv) return true; P.gold -= o.gold; P.salv -= o.salv; bt[v] = 1; P.stash.push(o.t === 'u' ? { id: HP.UNIQUES[o.uid].base, rar: 5, affix: null, uniq: o.uid } : { id: o.id, rar: o.rar, affix: o.aff }); if (o.t === 'u') P.uniq[o.uid] = 1; HP.audio.play('loot_rare'); return true; }
      if (k === 'reroll') { if (P.gold >= 150) { P.gold -= 150; P.live.reroll = (P.live.reroll || 0) + 1; HP.audio.play('coin'); } return true; }
      if (k === 'craft') { if (P.salv >= 30 && P.charms.length < 8) { P.salv -= 30; P.charms.push(craft()); HP.audio.play('loot_rare'); checkAch(); } return true; }
      if (k === 'scrap') { const i = +v; if (P.charms[i]) { P.charms.splice(i, 1); P.salv += 10; if (P.charm === i) P.charm = -1; else if (P.charm > i) P.charm--; HP.audio.play('coin'); } return true; }
      if (k === 'charm') { P.charm = P.charm === +v ? -1 : +v; return true; }
      if (k === 'sell') { const s = P.stash[HP.sfSel()]; if (s && P.equip.indexOf(HP.sfSel()) < 0 && P.stash.length > 1) P.salv += prices.sellSalvage[s.rar] || 2; return a0 ? a0(a, k, v) : false; }
      if (k === 'op' || k === 'mis') HP.run = null;
      return a0 ? a0(a, k, v) : false;
    }; }
  HP.calcMods();
})();
