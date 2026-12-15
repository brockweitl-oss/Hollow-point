// Pace: story contracts set difficulty and gate progression. Optional work pays unlocks early.
//   - story clears grant any missed unlocks from the preceding jobs. Late jobs pay a bounty instead,
//   - every level brings ONE new piece of stock (a gear piece or a weapon model),
//   - every kind of opposition (rifleman, camera, alarm, officer, ...) is introduced by one named contract and is absent before it,
//   - early contracts run with a thinned garrison, slower-noticing guards and softer hits, easing off chapter by chapter.
// Loads last. With pacing off (automated browsers, or ?nopace) everything is unlocked and contracts run as written.
'use strict';
(function () {
  const G = HP.game, U = HP.ui, F = HP.fx, I = HP.input, PP = HP.Player.prototype, EP = HP.Enemy.prototype, $ = id => document.getElementById(id);
  let P = HP.profile;
  const Q = location.search, on = !(navigator.webdriver && !/[?&]pace\b/.test(Q)) && !/[?&]nopace\b/.test(Q);

  // Sandbox runs retain the original starter allowance. Paced operatives earn their first fee.
  if (!P.gearGift) {
    P.gearGift = 1;
    if (!on && !HP.load('profile', null)) P.gold += 1500;
  }

  // Existing operatives keep their inventory, checkpoint and previously available contracts.
  if (on && !P.pace) {
    const used = P.level > 1 || P.xp > 0 || P.gold > 0 || HP.load('resume', null) ||
      Object.keys(P.cleared || {}).length || Object.keys(P.best || {}).length ||
      (P.stash || []).length > 2 || Object.keys(P.skills || {}).length;
    if (used) {
      P.paceLegacy = true;
      P.paceContracts = HP.unlocked().slice();
    }
    P.pace = 1;
    HP.saveProfile();
  }

  // ------------------------------------------------------------------ what can be earned
  // key: [name, what it is]
  const KEYS = {
    focus: ['DEAD EYE', 'Slow the world, paint your shots, let go. The FOCUS button.'],
    fin: ['FINISHERS', 'A staggered, blinded or badly hurt man can be finished up close. It hands you his magazine.'],
    fence: ['TRADE', 'Sell what you bring back in Character → Equipment.'],
    second: ['SECOND WEAPON', 'Carry two guns into a contract.'],
    gear: ['THE QUARTERMASTER', 'Armor, blades and kit. New stock arrives as you level.'],
    flash: ['FLASHBANGS', 'Blind a room for a few seconds. They must be facing it.'],
    tune: ['THE WORKBENCH', 'Tune a gun in small paid steps, tier by tier.'],
    rar1: ['TUNED WEAPONS', 'Tuned-grade guns now turn up in the field.'],
    nv: ['NIGHT VISION', 'See in the dark. Lamps blow it out.'],
    'm:muzzle': ['MUZZLE WORK', 'Suppressors and compensators for any gun.'],
    'class': ['SPECIALISATION', 'Choose Ghost, Hunter, Enforcer or Operator. Each brings a passive and a gun.'],
    smoke: ['SMOKE', 'Break every line of sight for a few seconds.'],
    grab: ['GRAB', 'Take a man from behind: a shield, or a talk.'],
    kit2: ['SECOND KIT SLOT', 'Carry two kit items.'],
    frag: ['FRAGMENTATION', 'Loud, final, and everyone hears it.'],
    'm:rail': ['RAIL MOUNTS', 'Laser sights: tighter shots, and a dot they can see.'],
    dive: ['THE DIVE', 'Hold ROLL: a long dive with the gun up and time crawling.'],
    market: ['THE BLACK MARKET', 'Daily stock of guns you will not find on guards.'],
    charms: ['THE CHARM BENCH', 'Turn salvage into a charm with one or two small properties. Market, Workbench.'],
    rar2: ['CUSTOM WEAPONS', 'Custom-grade guns now turn up in the field.'],
    sig: ['SIGNATURE ABILITY', 'Your class\'s own move, on a cooldown.'],
    'm:mag': ['MAGAZINES', 'Extended and speed magazines.'],
    dart: ['TRANQ DARTS', 'Silent, at range, and nobody dies.'],
    board: ['THE BOARD', 'Daily, weekly and open contracts with modifiers.'],
    'm:ammo': ['AMMUNITION', 'Hollow point, armor piercing, subsonic.'],
    gas: ['SLEEP GAS', 'Put a room to sleep.'],
    thermal: ['THERMAL OPTICS', 'Body heat through smoke and cover. Sold by the Quartermaster.'],
    rar3: ['BLACK LABEL WEAPONS', 'Black Label guns now turn up in the field.'],
    pick: ['BYPASS TOOL', 'Open a lock without the card.'],
    kit3: ['THIRD KIT SLOT', 'Carry three kit items.'],
    'm:stock': ['STOCKS AND TRIGGERS', 'Recoil stocks and light triggers.'],
    diff1: ['VETERAN CONTRACTS', 'Replay any contract harder, for more pay.'],
    mine: ['PROXIMITY MINES', 'Leave one where they will walk.'],
    'm:optic': ['OPTICS', 'Red dots and marksman scopes.'],
    jammer: ['SIGNAL JAMMER', 'A thrown jammer that blinds cameras and radios nearby.'],
    rar4: ['SANCTUM WEAPONS', 'Sanctum-grade guns now turn up in the field.'],
    charge: ['BREACHING CHARGES', 'Make your own door.'],
    endless: ['NO WAY OUT', 'The endless siege, on the Board.'],
    diff2: ['NIGHTMARE CONTRACTS', 'The hardest setting, and the best pay.'],
    rar5: ['LEGENDARY WEAPONS', 'Named guns. Their owners have to be dead first.'],
    // stock that arrives with levels
    wardrobe: ['THE WARDROBE', 'Suits and weapon finishes.'], builds: ['SAVED BUILDS', 'Store a loadout and skills under a name.'], mastery: ['MASTERY', 'Grades earned on every contract.'],
  };
  const GEARN = id => { for (const s in HP.GEAR) if (HP.GEAR[s][id]) return HP.GEAR[s][id].name; return id; };
  const nameOf = k => KEYS[k] ? KEYS[k][0] : k.startsWith('g:') ? GEARN(k.slice(2)).toUpperCase() : k.startsWith('w:') ? (HP.WEAPONS[k.slice(2)] || {}).name.toUpperCase() : k.toUpperCase();
  const descOf = k => KEYS[k] ? KEYS[k][1] : k.startsWith('g:') ? 'Now sold by the Quartermaster.' : k.startsWith('w:') ? 'Now found in the field and on the market.' : '';

  // Paid by the chain, in this order: one per contract, first clear only. The last three are held for the last three contracts.
  const REWARDS = ['focus', 'fence', 'fin', 'second', 'gear', 'flash', 'tune', 'rar1', 'nv', 'm:muzzle', 'class', 'smoke', 'grab', 'kit2', 'frag', 'm:rail', 'dive', 'market', 'charms', 'rar2', 'sig', 'm:mag',
    'dart', 'board', 'm:ammo', 'gas', 'thermal', 'rar3', 'pick', 'kit3', 'm:stock', 'diff1', 'mine', 'm:optic', 'jammer', 'rar4', 'charge', 'endless', 'diff2', 'rar5'];
  // Arrives with a level (index = the level reached).
  const STOCK = [, , 'g:soles', 'wardrobe', 'w:stiletto', 'g:ammo', 'g:knife', 'w:pdw', 'g:trauma', 'builds', 'g:shadow', 'w:dmr', 'mastery', 'g:baton', 'g:pouch', 'w:auto12', 'g:carrier', 'g:bandage', 'w:revolver',
    'g:gloves', 'g:courier', 'w:lmg', 'g:insert', 'g:stims', 'w:veil', 'g:lockpick', 'g:jammer', 'w:sniper', 'g:boots', 'w:crossbow'];
  const GATED = {}; for (const k of REWARDS) GATED[k] = 1; for (const k of STOCK) if (k) GATED[k] = 1;
  for (const s in HP.GEAR) for (const id in HP.GEAR[s]) if (HP.GEAR[s][id].cost > 0 && id !== 'thermal') GATED['g:' + id] = GATED['g:' + id] || 2;   // any piece not on the list stays reachable (2 = not listed)

  // ------------------------------------------------------------------ the chain
  // Chapters set how hard the house is: garrison kept, how fast guards notice, how hard they hit, how many squads answer an alarm.
  const CH = [
    { name: 'I · BURNED', trim: .5, see: .55, dmg: .6, reserve: 0 },
    { name: 'II · THE PIER', trim: .65, see: .65, dmg: .7, reserve: 2 },
    { name: 'III · UNDERGROUND', trim: .8, see: .75, dmg: .8, reserve: 3 },
    { name: 'IV · THE SURGEON', trim: .9, see: .85, dmg: .9, reserve: 4 },
    { name: 'V · HOUSE MONEY', trim: 1, see: .95, dmg: 1, reserve: 6 },
    { name: 'VI · DEEP WATER', trim: 1, see: 1, dmg: 1, reserve: 6 },
    { name: 'VII · AFTERMATH', trim: 1, see: 1, dmg: 1, reserve: 6 },
  ];
  // [chapter, 'S' story id | 'J' side job on that map, what the contract introduces]
  const TEMPLATE = [
    [0, 'S', 'tower'], [0, 'J', 'tower', 'rifle'], [0, 'J', 'tower', 'cam'], [0, 'J', 'tower', 'alarm'],
    [1, 'S', 'docks', 'officer'], [1, 'J', 'docks', 'striker'], [1, 'J', 'tower'], [1, 'J', 'docks', 'heavy'], [1, 'S', 'audit'],
    [2, 'J', 'docks', 'laser'], [2, 'S', 'metro', 'shield'], [2, 'J', 'metro', 'sniper'], [2, 'J', 'docks'], [2, 'J', 'metro', 'nade'], [2, 'S', 'club'],
    [3, 'J', 'club', 'medic'], [3, 'J', 'metro'], [3, 'S', 'burn'], [3, 'J', 'club', 'hunter'], [3, 'J', 'tower'], [3, 'S', 'hospital'], [3, 'J', 'hospital', 'drone'],
    [4, 'J', 'club'], [4, 'J', 'hospital'], [4, 'S', 'casino'], [4, 'J', 'casino', 'smoke2'], [4, 'J', 'hospital'], [4, 'J', 'casino'], [4, 'S', 'villa'],
    [5, 'J', 'villa'], [5, 'J', 'casino'], [5, 'J', 'villa'], [5, 'S', 'yacht'], [5, 'J', 'yacht'], [5, 'J', 'villa'], [5, 'J', 'yacht'], [5, 'S', 'raid'],
    [6, 'S', 'gala'], [6, 'J', 'yacht'], [6, 'S', 'grid'], [6, 'J', '*'], [6, 'S', 'tenement'],
  ];
  const INTRO = {
    rifle: ['RIFLEMEN', 'Long guns and a longer reach. Break their line of sight before you move.'],
    cam: ['CAMERAS', 'A camera that holds you calls the room. Stay out of the cone, shoot it, or cut the power.'],
    alarm: ['ALARM PANELS', 'A guard who reaches a panel brings a response squad. Stop him, or break the panel first.'],
    officer: ['OFFICERS', 'He reaches his radio fastest and steadies the others. Silence him first.'],
    striker: ['STRIKERS', 'Fast, and he closes the distance. Do not let him reach you in the open.'],
    heavy: ['HEAVIES', 'Armor from the front. Flank him, blind him, or finish him when he staggers.'],
    laser: ['LASER TRIPWIRES', 'Beams that cycle. Cross on the dark beat, or cut the power.'],
    shield: ['SHIELDS', 'Bulletproof from the front. Get behind him or make him turn.'],
    sniper: ['MARKSMEN', 'His laser shows where he looks. Cross in the dark or behind cover.'],
    nade: ['GRENADES', 'Dug-in squads now throw flash and frag. Move when you see the marker.'],
    medic: ['MEDICS', 'He gets downed men back up. Take him first.'],
    hunter: ['HUNTERS', 'Sharp eyes, a torch, quick feet. He checks hiding places.'],
    drone: ['DRONE OPERATORS', 'His drone lights and marks you. Shoot it, or drop him and it falls.'],
    smoke2: ['SMOKE PUSHES', 'Squads now cover a push with smoke. Reposition before it clears.'],
  };
  const TYPEOF = { rifle: 'rifle', officer: 'officer', striker: 'striker', heavy: 'heavy', shield: 'shield', sniper: 'sniper', medic: 'medic', hunter: 'hunter', drone: 'droneop' };
  const NOTRIM = { gala: 1, grid: 1, tenement: 1, raid: 1, endless: 1 };

  const jobs = (HP.SIDEJOBS || []).filter(j => HP.missions[j.id]).slice().sort((a, b) => (a.grade || 3) - (b.grade || 3));
  const takeJob = base => { let i = jobs.findIndex(j => base === '*' || j.base === base); if (i < 0) return null; return jobs.splice(i, 1)[0]; };
  const chain = [];
  for (const [ch, kind, id, intro] of TEMPLATE) {
    if (kind === 'S') { if (HP.missions[id]) chain.push({ id, ch, intro: intro || null, side: false }); continue; }
    if (id === '*') { let j; while ((j = takeJob('*'))) chain.push({ id: j.id, ch, intro: null, side: true, grade: j.grade }); continue; }
    const j = takeJob(id); if (j) chain.push({ id: j.id, ch, intro: intro || null, side: true, grade: j.grade });
    else if (intro) { const nx = chain[chain.length - 1]; if (nx && !nx.intro) nx.intro = intro; else chain.push({ carry: intro }); }   // no job for the slot: its lesson moves to a neighbour
  }
  // a lesson with no home yet rides on the next contract
  for (let i = chain.length - 1; i >= 0; i--) if (chain[i].carry) { const k = chain[i].carry; chain.splice(i, 1); let j = i; while (chain[j] && chain[j].intro) j++; if (chain[j]) chain[j].intro = k; }
  // the first dozen contracts each pay an unlock; after that the unlocks are spread evenly and the contracts between them pay a bounty
  { const tail = REWARDS.slice(-3), head = REWARDS.slice(0, -3), slots = Math.max(0, chain.length - 3), dense = Math.min(12, head.length, slots); chain.forEach((s, i) => { s.n = i + 1; s.pay = i < dense ? head[i] : null; });
    const rest = head.length - dense, room = slots - dense; for (let k = 0; k < rest; k++) { const i = dense + (rest >= room ? k : Math.round(k * (room - 1) / Math.max(1, rest - 1))); if (chain[i] && i < slots) chain[i].pay = head[dense + k]; }
    tail.forEach((k, i) => { const s = chain[chain.length - 3 + i]; if (s) s.pay = k; }); }
  const stepOf = {}; chain.forEach((s, i) => { s.i = i; stepOf[s.id] = s; });
  // the difficulty knobs every step carries
  { const seen = {}; let foeTier = 0, nadeTier = 0;
    chain.forEach((s, i) => { if (s.intro) { seen[s.intro] = 1; if (s.intro === 'medic') foeTier = 2; if (s.intro === 'hunter') foeTier = 3; if (s.intro === 'drone') foeTier = 4; if (s.intro === 'nade') nadeTier = 3; if (s.intro === 'smoke2') nadeTier = 4; }
      if (s.ch >= 6) { foeTier = Math.max(foeTier, 5); nadeTier = 6; } if (s.id === 'tenement') foeTier = 6;
      s.ok = Object.assign({}, seen); s.foeTier = foeTier; s.nadeTier = nadeTier; s.tier = Math.min(10, Math.round(i / 4)); s.threat = HP.clamp(1 + Math.round(i / Math.max(1, chain.length - 1) * 8 + (s.side ? ((s.grade || 3) - 3) * .4 : .5)), 1, 10); }); }

  // HP.CAMPAIGN is the same array object every module captured: rewrite it in place
  if (on) {
    HP.CAMPAIGN.splice(0, HP.CAMPAIGN.length, ...chain.map(s => s.id));
    for (const id of ['gala','grid','tenement']) if (HP.missions[id]) HP.missions[id].act = 'AFTERMATH';
  }
  const cleared = id => !!(P.cleared || {})[id];
  // Preserve the original slot for rewards and difficulty. Only story contracts gate progression.
  const story = [], extras = [];
  for (const s of chain) {
    s.requires = story[story.length - 1]?.id;
    s.number = (s.side ? extras : story).push(s);
  }
  for (const s of extras) s.catchup = story.find(q => q.i > s.i)?.id;
  const frontier = () => story.find(s => !cleared(s.id))?.i ?? chain.length;
  const next = () => chain[frontier()]?.id;
  const paid = s => cleared(s.id) || (s.catchup && cleared(s.catchup));
  if (on) HP.unlocked = () => { const f = frontier(); return chain.filter(s => s.i <= f || (s.requires && cleared(s.requires)) || P.legacy?.[s.id] || cleared(s.id) || P.paceContracts?.includes(s.id)).map(s => s.id); };

  // ------------------------------------------------------------------ what is unlocked
  const have = () => { const h = {}; if(P.plus&&Array.isArray(P.inherited))for(const key of P.inherited)h[key]=1; for (const s of chain) if (s.pay && paid(s)) h[s.pay] = 1; for (let l = 2; l <= P.level && l < STOCK.length; l++) if (STOCK[l]) h[STOCK[l]] = 1; return h; };
  let hv = null, hvKey = ''; const owned = () => { const k = P.level + ':' + Object.keys(P.cleared || {}).length; if (!hv || k !== hvKey) { hv = have(); hvKey = k; } return hv; };
  const ALIAS = { laser: 'm:rail', disguise: null, thermal: 'thermal', 'g:thermal': 'thermal' };
  const has = k => { if (k === 'wardrobe' && (P.cos?.owned?.tide||P.cos?.owned?.ember)) return true; if (!on || P.paceLegacy) return true; if (k in ALIAS) k = ALIAS[k]; if (!k || !GATED[k]) return true; if (GATED[k] === 2) return true; return !!owned()[k]; };
  let lesson = false;   // a tutorial or training contract is running: the course decides what the player holds
  const can = k => has(k) || lesson || !!(G.mission && !G.mission.roomPractice && (G.mission.tutorial || G.mission.training));
  const rarCap = () => { if (!on) return 5; let c = 0; for (let i = 1; i <= 5; i++) if (has('rar' + i)) c = i; return c; };
  const met = t => { if (!on) return true; const f = frontier(); for (const s of chain) if (s.intro && (TYPEOF[s.intro] === t || s.intro === t)) return s.i <= f; return true; };
  const whenText = k => { if (k in ALIAS) k = ALIAS[k]; const s = chain.find(q => q.pay === k); if (s) return 'Clear ' + HP.missions[s.id].name + (s.catchup ? ' or ' + HP.missions[s.catchup].name : '') + '.'; const l = STOCK.indexOf(k); return l > 0 ? 'Arrives at level ' + l + '.' : ''; };

  HP.pace = { on, has, can, met, rarCap, chain, story, extras, next, step: id => stepOf[id] || null, frontier, whenText, nameOf, descOf, KEYS, INTRO, STOCK, REWARDS, CH,
    restoreOld: () => { const o = HP.load('profile_pre040', null); if (!o) return false; o.pace = 1; HP.save('profile', o); HP.saveProfile = () => { }; location.reload(); return true; } };
  if (!on && HP.grantClass) HP.grantClass(P.cls);   // unpaced runs keep the old starting kit

  // ------------------------------------------------------------------ slower levels, smaller side fees
  HP.xpFor = l => 800 + 300 * (l - 1);
  { const ax = HP.addXP; HP.addXP = function (n, why, quiet) { return ax.call(this, n * .6, why, quiet); }; }
  { const cf = HP.contractFee; if (cf) HP.contractFee = (S, g0) => { const s = G.mission && stepOf[G.mission.id]; return cf(S, g0, s?.side ? .6 : 1); }; }

  // ------------------------------------------------------------------ loot: tier and model follow the ladder
  const okId = id => { const w = HP.WEAPONS[id]; if (!w || !GATED['w:' + id] || has('w:' + id)) return id; for (const c in (P.granted || {})) if (HP.CLASSES[c] && HP.CLASSES[c].starter === id) return id; return HP.WEAPONS[w.up] ? w.up : 'pistol'; };
  { const mw = HP.makeWeapon; HP.makeWeapon = (id, rar, affix) => on && !lesson ? mw(okId(id), Math.min(rar || 0, Math.min(4, rarCap())), affix) : mw(id, rar, affix); }
  const tidyStash = () => { if (!on) return; const cap = Math.min(4, rarCap()); for (const s of P.stash || []) { if (s.uniq && !has('rar5')) { delete s.uniq; s.rar = cap; } if (!s.uniq && s.rar > cap) s.rar = cap; s.id = okId(s.id); } };
  { const ex = HP.extract; HP.extract = win => { const got = ex(win); tidyStash(); return got; }; }
  { const sp = G.spawnPickup; G.spawnPickup = (kind, level, x, y, data) => { if (on && kind === 'util' && !can(data)) { kind = 'ammo'; data = undefined; } return sp(kind, level, x, y, data); }; }
  { const dl = G.dropLoot; G.dropLoot = e => { dl(e); if (on && e.loot && e.loot.util && !can(e.loot.util)) e.loot.util = null; }; }

  // ------------------------------------------------------------------ the contract, as this step runs it
  const DOWN = { rifle: 'guard', officer: 'guard', striker: 'guard', heavy: 'rifle', shield: 'guard', sniper: 'rifle' };
  const fit = (t, ok) => { while (DOWN[t] && !ok[t]) t = DOWN[t]; return t; };
  const hash = (str, n) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= n * 2654435761; h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const named = e => { const o = e[5] || {}; return !!(o.name || o.tag || o.vip || o.job || o.keep) || e[1] === 'boss'; };
  function paced(m) {
    const s = on && m && stepOf[m.id]; if (!s || (P.paceLegacy && !s.side) || m.tutorial || m.training || m.paced) return m;
    const c = CH[s.ch], ok = s.ok, base = { tier: s.tier, foeTier: s.foeTier, nadeTier: s.nadeTier, ease: { see: c.see, dmg: c.dmg } };
    const plain = c.trim >= 1 && ok.rifle && ok.officer && ok.striker && ok.heavy && ok.shield && ok.sniper && ok.cam && ok.laser && ok.alarm;
    if (plain || m.raid) return Object.assign(m, base, { paced: 1 });   // nothing to hold back: the contract runs as written
    let rows = (m.enemies || []).map(e => named(e) ? e : [e[0], fit(e[1], ok), e[2], e[3], e[4], e[5]]);
    if (c.trim < 1 && !NOTRIM[m.baseId || m.id]) {
      const cand = rows.map((e, i) => i).filter(i => !named(rows[i])), drop = {}; let n = Math.round(cand.length * (1 - c.trim));
      cand.sort((a, b) => hash(m.id, a) - hash(m.id, b)); for (const i of cand) { if (n <= 0) break; drop[i] = 1; n--; }
      rows = rows.filter((e, i) => !drop[i]);
    }
    // the type this contract introduces must actually be in the building
    const t = s.intro && TYPEOF[s.intro]; if (t && HP.ENEMY[t] && !HP.ENEMY[t].foe && !rows.some(e => e[1] === t)) { const i = rows.findIndex(e => !named(e) && e[1] === 'guard' && (t !== 'sniper' || !e[4])); if (i >= 0) { const e = rows[i]; rows[i] = [e[0], t, e[2], e[3], e[4], e[5]]; } }
    const o = Object.assign({}, m, base, { enemies: rows, paced: 1 });
    if (!ok.cam) o.cameras = []; if (!ok.laser) o.lasers = []; if (!ok.alarm) o.alarms = [];
    o.reserve = ok.alarm ? Math.min(m.reserve == null ? 6 : m.reserve, c.reserve) : 0;
    if (m.reinforce && m.reinforce.squad) o.reinforce = Object.assign({}, m.reinforce, { squad: m.reinforce.squad.map(q => fit(q, ok)) });
    if (m.events) o.events = m.events.map(ev => ev.spawn ? Object.assign({}, ev, { spawn: ev.spawn.map(q => fit(q, ok)) }) : ev);
    return o;
  }
  HP.pace.paced = paced;
  // the briefing, the intel sheet and the run all read the contract as this step fields it
  { const cache = new WeakMap(); HP.mission = () => { const m = HP.missions[P.mission] || HP.missions.tower; if (!on || !stepOf[m.id]) return m; if (!cache.has(m)) cache.set(m, paced(m)); return cache.get(m); }; }
  const UTILS = ['flash', 'frag', 'smoke', 'gas', 'dart', 'jammer', 'pick', 'mine', 'charge'];
  const stripKit = () => { const p = G.player; if (!on || !p || !p.util) return; for (const k of UTILS) if (p.util[k] > 0 && !can(k)) p.util[k] = 0; if (!(p.util[p.utilSel] > 0)) p.utilSel = UTILS.find(k => p.util[k] > 0) || 'coin'; if (!can('focus')) p.focus = 0; };
  if (!P.paceSeen) P.paceSeen = {};
  { const st0 = G.start; G.start = m => {
      lesson = !!(m && !m.roomPractice && (m.tutorial || m.training)); const pm = paced(m); st0(pm); const s = on && stepOf[pm.id];
      stripKit(); for (const pk of G.pickups || []) if (on && pk.kind === 'util' && !can(pk.data)) { pk.kind = 'ammo'; pk.data = undefined; }
      G.paceCp = { t: 0, calm: 0, x: G.player.x, y: G.player.y, level: G.player.level, n: 0 };
      if (s && s.intro && !P.paceSeen[s.intro] && INTRO[s.intro]) { const k = s.intro; setTimeout(() => { if (G.mission === pm && !G.done && U.screen === 'play') { U.banner('NEW: ' + INTRO[k][0], INTRO[k][1], '#ff9a6a', 5); P.paceSeen[k] = 1; HP.saveProfile(); } }, 2600); }
    }; }
  { const cs0 = EP.canSee; EP.canSee = function (p, L) { const v = cs0.call(this, p, L), e = G.mission && G.mission.ease; return e && e.see < 1 && v > 0 && p === G.player && this.state !== 'combat' && !(this.hostileT > 0) ? v * e.see : v; }; }
  { const h0 = PP.hit; PP.hit = function (b, hx, hy) { const e = G.mission && G.mission.ease; if (!e || e.dmg >= 1 || !b) return h0.call(this, b, hx, hy); const d = b.dmg; b.dmg = d * e.dmg; const r = h0.call(this, b, hx, hy); b.dmg = d; return r; }; }

  // ------------------------------------------------------------------ abilities that are not earned yet are not on the HUD
  HP.modHooks.push((M) => { if (!on) return; if (!can('nv')) M.eyes = 'none'; else if (M.eyes === 'thermal' && !can('thermal')) M.eyes = 'nvg'; });
  { const su = HP.sigUse; if (su) HP.sigUse = function () { if (!can('sig')) return; return su.apply(this, arguments); }; const sc = HP.sigChip; if (sc) HP.sigChip = p => can('sig') ? sc(p) : null; }
  const btn = id => I.buttons.find(b => b.id === id);
  // ------------------------------------------------------------------ checkpoints while things are quiet
  // Objectives already save. Between them, a quiet minute with real progress behind it saves too, so a bold play costs seconds, not the run.
  const CP = { every: 75, calm: 10, far: 9 * HP.T };
  { const us0 = G.updateSecurity; G.updateSecurity = dt => {
      us0(dt); const p = G.player, m = G.mission; if (!p || !m || G.done) return;
      if (on) { stripKit(); const fb = btn('focus'); if (fb) fb.hidden = !can('focus'); }
      const c = G.paceCp, D = G.dir; if (!c || !D || m.training || m.tutorial || G.raid || !HP.snapshot) return;
      c.t += dt; const quiet = !G.alert && !(G.alarm && G.alarm.on) && !(G.cautionT > 0) && !D.timer && p.state === 'normal' && !p.dead && !p.drag && !p.hostage && !p.hidden && !p.focusOn && !(p.lsN > 0 && p.hp < 30);
      c.calm = quiet ? c.calm + dt : 0; if (G.cp && G.cp !== c.last) { c.last = G.cp; c.t = 0; c.x = p.x; c.y = p.y; c.level = p.level; c.n = (G.stats.kills | 0) + (G.stats.takedowns | 0); }
      if (c.t < CP.every || c.calm < CP.calm) return;
      const n = (G.stats.kills | 0) + (G.stats.takedowns | 0); if (n === c.n && p.level === c.level && HP.dist(p.x, p.y, c.x, c.y) < CP.far) return;
      try { HP.snapshot(); } catch (e) { c.t = 0; }
    }; }

  if (!on) return;
  HP.ECON.feeBase = t => 400 + 60 * HP.clamp(t || 0, 0, 12);
  HP.ECON.vipBonus = t => 60 + 10 * HP.clamp(t || 0, 0, 12);
  for (const route of Object.values(HP.APPROACH)) route.pay = Math.round(route.pay * .4 / 10) * 10;
  HP.setChallengePay(100);
  // Five workbench steps add up to the tier price. Match these one-time purchases to paced fees.
  for (const table of [HP.weaponPrices.buyGold, HP.weaponPrices.upgradeGold]) {
    for (let i = 1; i < table.length; i++) table[i] = Math.round(table[i] * .6);
  }
  // the first skill point comes with the first level earned, not with the suit
  if (!P.paceLegacy) { const p0 = HP.points; HP.points = () => Math.max(0, p0() - 1); }
  // Independent stories register later. Reloading their debrief should preserve
  // an explicitly selected contract, even when the next story step is different.
  if (P.mission?.startsWith('ah_') && P.afterReturn) P.mission = P.afterReturn;
  if (P.mission?.startsWith('ns_') && P.nightReturn) P.mission = P.nightReturn;
  tidyStash(); HP.calcMods(); if (HP.unlocked().indexOf(P.mission) < 0 && !(HP.missions[P.mission] && (HP.missions[P.mission].training || HP.missions[P.mission].tutorial))) P.mission = chain[Math.min(frontier(), chain.length - 1)].id;

  // ------------------------------------------------------------------ safehouse: rooms open one at a time
  const TABKEY = { gear: 'gear', market: 'market', fence: 'fence', board: 'board', mastery: 'mastery', builds: 'builds', wardrobe: 'wardrobe', 'class': 'class' };
  const GROUPS = [['class', 'skills', 'builds', 'wardrobe'], ['armory', 'gear', 'market', 'fence'], ['ops', 'board', 'story', 'mastery'], ['training']];
  const tabOpen = id => !TABKEY[id] || has(TABKEY[id]);
  const dress = () => {
    const top = document.querySelector('#scr-safe .sf-top'); if (!top) return;
    const cur = (top.querySelector('[data-sf^="tab:"].sel') || { dataset: { sf: 'tab:' } }).dataset.sf.slice(4);
    for (const b of top.querySelectorAll('[data-sf^="tab:"]')) if (!tabOpen(b.dataset.sf.slice(4))) b.hidden = true;
    const gb = [...top.querySelectorAll('[data-sf^="group:"]')];
    GROUPS.forEach((ids, i) => { const b = gb[i]; if (!b) return; const openIds = ids.filter(tabOpen); b.hidden = !openIds.length; if (openIds.length) b.dataset.sf = 'group:' + openIds[0]; b.classList.toggle('sel', ids.includes(cur));
      if (ids.includes(cur) && openIds.length < 2) for (const t of top.querySelectorAll('[data-sf^="tab:"]')) t.hidden = true; });
  };
  { const body = $('sf-body'); if (body) new MutationObserver(dress).observe(body, { childList: true }); }
  { const go0 = HP.go; let first = true; HP.go = w => { if (w === 'safe' || w === 'title' || w === 'brief') lesson = false; if (w === 'safe' && first) { first = false; if (HP.sfTab) HP.sfTab('ops'); } go0(w); if (w === 'safe') dress(); if (w === 'brief') brief(); }; }
  { const a0 = HP.sfAct; HP.sfAct = (a, k, v) => { if (k === 'endless' && !has('endless')) return true; if (k === 'craft' && !has('charms')) return true; if ((k === 'tab' || k === 'group') && !tabOpen(v)) return true; const r = a0 ? a0(a, k, v) : false; if (k === 'buy') tidyStash(); return r; }; }
  // difficulty settings are earned
  document.body.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-live="diff"]'); if (!b) return; if (!has('diff1')) { e.stopPropagation(); b.textContent = 'Veteran: ' + whenText('diff1'); setTimeout(() => { b.textContent = 'Standard'; }, 1600); } }, true);
  document.body.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-live="diff"]'); if (!b) return; const mx = has('diff2') ? 2 : has('diff1') ? 1 : 0; if (P.diff > mx) { P.diff = 0; HP.saveProfile(); b.textContent = HP.DIFF[0].name; b.style.color = b.style.borderColor = HP.DIFF[0].col; const m = $('br-mods'); if (m) m.innerHTML = ''; } });
  if (P.diff > (has('diff2') ? 2 : has('diff1') ? 1 : 0)) P.diff = 0;

  // ------------------------------------------------------------------ the contract list
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const earlyPay = s => s.pay && !P.paceBounties?.[s.id] && !(s.side && !cleared(s.id) && paid(s));
  const payLine = s => earlyPay(s) ? nameOf(s.pay) : 'a bounty of ' + bountyOf(s) + ' gold';
  const bountyOf = s => 300 + s.tier * 40;
  HP.opsHTML = () => {
    const next = chain[frontier()], unlocked = new Set(HP.unlocked());
    const total = story.filter(s => cleared(s.id)).length, jobsDone = extras.filter(s => cleared(s.id)).length;
    function card(s) {
      const m = HP.missions[s.id], open = unlocked.has(s.id), done = cleared(s.id), lead = s === next;
      const state = done ? 'Replay' : lead ? 'Next contract' : open ? 'Available' : 'Locked';
      const label = s.side ? 'Optional job' : 'Story contract';
      const objective = lead && m.objectives?.find(o => o.text)?.text;
      const previous = stepOf[s.requires];
      const summary = open ? HP.slip?.preview(m) || (m.brief || '').split(/(?<=[.!?])\s/)[0] :
        previous ? 'Clear ' + HP.missions[previous.id].name + ' to unlock.' : '';
      const best = P.best?.[s.id];
      return `<button type="button" class="sf-card campaign-card ${open ? P.mission === s.id ? 'on' : 'can' : 'lock'}${lead ? ' campaign-lead' : ''}" data-sf="op:${s.id}"${open ? '' : ' disabled'}>
        <span class="campaign-state">${state} · ${label} ${s.number}</span><b>${esc(m.name)}</b>
        <em>${esc(m.type || '')} · Threat ${s.threat}/10</em><span class="campaign-copy">${esc(summary)}</span>
        ${objective ? `<span class="campaign-task"><span>First objective</span>${esc(objective)}</span>` : ''}
        ${s.intro ? `<span class="campaign-record">Introduces ${esc(INTRO[s.intro][0])}</span>` : ''}
        <span class="campaign-record">${done ? 'Paid' : 'First clear'} · ${esc(payLine(s))}${best && Number.isFinite(best.time) ? ' · Best ' + esc(best.rating || '') + ' ' + fmt(best.time) : ''}</span>
      </button>`;
    }
    const chapters = CH.map((ch, index) => {
      const steps = chain.filter(s => s.ch === index), remaining = steps.filter(s => s !== next).sort((a,b) => a.side - b.side);
      if (!remaining.length) return '';
      return `<section class="campaign-section"><h3>Chapter ${esc(ch.name)} · ${steps.filter(s => cleared(s.id)).length}/${steps.length}</h3>
        <div class="sf-grid">${remaining.map(card).join('')}</div></section>`;
    }).join('');
    return `<header class="campaign-progress"><div><h2>${next ? 'Campaign' : 'Campaign complete'}</h2><span>${total} of ${story.length} story · ${jobsDone}/${extras.length} optional</span></div>
      <progress aria-label="Story contracts cleared" max="${story.length}" value="${total}"></progress></header>${next ? card(next) : ''}${chapters}`;
  };
  function brief() {
    const m = HP.mission(), s = stepOf[m.id], a = $('br-act'), o = $('br-obj'); if (!s || !a) return;
    a.textContent = (s.side ? 'OPTIONAL JOB ' : 'CONTRACT ') + s.number + ' OF ' + (s.side ? extras : story).length + ' · ' + (m.type || '') + ' · THREAT ' + s.threat + '/10';
    if (o) o.insertAdjacentHTML('beforeend', (s.intro ? `<li class="bonus" style="color:#ff9a6a">NEW HERE: ${INTRO[s.intro][0]}. ${esc(INTRO[s.intro][1])}</li>` : '') + (cleared(s.id) ? '' : `<li class="bonus" style="color:#ffcf70">First win reward — ${esc(payLine(s))}${earlyPay(s) ? '. ' + esc(descOf(s.pay)) : ''}</li>`));
  }
  // ------------------------------------------------------------------ the debrief: what this run opened
  { const r0 = U.results; U.results = win => {
      const m = G.mission, s = m && stepOf[m.id], before = Object.assign({}, have()), was = s && cleared(s.id), lv0 = P.level;
      r0(win); hv = null; if (!win || !m || m.training || m.tutorial) return;
      const now = have(), fresh = Object.keys(now).filter(k => !before[k]), el = $('res-stats'); let h = '';
      if (s && !was && (!s.pay || (s.side && before[s.pay]))) { const g = bountyOf(s); if (s.pay) (P.paceBounties ||= {})[s.id] = 1; P.gold += g; h += `<div style="display:block;border:0;padding:0;color:#ffcf70">BOUNTY · +${g} gold</div>`; }
      for (const k of fresh) h += `<div style="display:block;border:0;padding:2px 0;color:#ffcf70"><b style="letter-spacing:.14em">${STOCK.indexOf(k) > 0 ? 'NEW STOCK' : 'UNLOCKED'} · ${esc(nameOf(k))}</b><br><span style="color:#cfd6de">${esc(descOf(k))}</span></div>`;
      if (P.level > lv0 && STOCK[P.level + 1]) h += `<div style="display:block;border:0;padding:0;color:#7c8794">Level ${P.level + 1} brings: ${esc(nameOf(STOCK[P.level + 1]))}</div>`;
      const nx = chain[frontier()]; if (nx && s && !was) h += `<div style="display:block;border:0;padding:0;color:#8fd0ff">Next: ${esc(HP.missions[nx.id].name)} pays ${esc(payLine(nx))}${nx.intro ? ' · new there: ' + INTRO[nx.intro][0] : ''}</div>`;
      if (fresh.indexOf('class') >= 0 && HP.grantClass) { /* the gun comes with the choice, made in the safehouse */ }
      if (h && el) el.insertAdjacentHTML('beforeend', '<div style="display:block;grid-column:1/-1;margin-top:8px;border-top:1px solid rgba(255,207,112,.35);border-bottom:0;padding-top:6px;text-align:left;font-size:12px;line-height:1.55">' + h + '</div>');
      if (fresh.length) HP.audio.play('loot_rare'); tidyStash(); HP.calcMods(); HP.saveProfile();
    }; }
})();
