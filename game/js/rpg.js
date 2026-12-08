// RPG depth: class signature abilities, tree capstones, legendary weapons, gear sets, new weapon types, saved builds, stat comparison
'use strict';
(function () {
  const G = HP.game, F = HP.fx, I = HP.input, U = HP.ui, P = HP.profile, PP = HP.Player.prototype, EP = HP.Enemy.prototype;
  const k = id => (P.skills[id] | 0);

  // ---------- new weapon types ----------
  Object.assign(HP.WEAPONS, {
    revolver: { name: 'Judge .357', kind: 'pistol', dmg: 78, rof: 1.9, mag: 6, reload: 2.4, spread: .02, range: 620, noise: 800, speed: 2400, snd: 'shot_rifle', crit: .3, big: 1.3, knock: 170, up: 'pistol', note: 'Six heavy rounds. Every hit staggers.' },
    veil: { name: 'Veil Scout', kind: 'rifle', dmg: 96, rof: .75, mag: 3, reload: 2.65, spread: .005, range: 980, noise: 55, suppressed: 1, speed: 2850, snd: 'shot_sup', crit: .32, big: 1.35, up: 'rifle', note: 'Suppressed scout rifle. Three shots, measured bolt cycle.' },
    sniper: { name: 'Vigil .338', kind: 'rifle', dmg: 150, rof: .85, mag: 5, reload: 2.8, spread: .004, range: 1150, noise: 900, speed: 3400, snd: 'shot_rifle', crit: .4, big: 2, pierce: 2, up: 'rifle', note: 'Passes through two men. Slow bolt.' },
    lmg: { name: 'Anvil LMG', kind: 'rifle', dmg: 23, rof: 12.5, mag: 80, reload: 4.2, spread: .075, range: 620, noise: 820, speed: 2300, snd: 'shot_rifle', crit: .06, big: 1.3, spin: 1, up: 'rifle', note: 'Spins up as you hold the trigger. Long reload.' },
    crossbow: { name: 'Shrike Crossbow', kind: 'rifle', dmg: 120, rof: .8, mag: 1, reload: 1.25, spread: .006, range: 700, noise: 30, suppressed: 1, speed: 1500, snd: 'shot_sup', crit: .35, up: 'rifle', bolt: 1, note: 'Silent. One bolt at a time. Bolts come back when you search the body.' },
  });
  HP.VARIANT.pistol = ['pistol', 'pistol', 'stiletto', 'stiletto', 'revolver']; HP.VARIANT.rifle = ['rifle', 'rifle', 'rifle', 'dmr', 'dmr', 'lmg', 'sniper', 'veil'];
  HP.RARITY[5] = { n: 'Legendary', c: '#ff6a4a', m: 1.8 };

  // ---------- legendary weapons ----------
  HP.UNIQUES = {
    widow: { base: 'pistol', name: 'WIDOWMAKER', desc: 'Killing a man who never saw you returns the round and 12 DEAD EYE.', from: 'Marek Voss', fx: w => { w.crit += .1; w.noise *= .7; } },
    lastrites: { base: 'shotgun', name: 'LAST RITES', desc: 'Every kill loads two shells. Point-blank hits are half again as hard.', from: 'Kessler', fx: w => { w.mag += 2; w.knock = 320; } },
    metronome: { base: 'smg', name: 'METRONOME', desc: 'Every fifth round is a certain headshot.', from: 'Black Label or better drops', fx: w => { w.spread *= .8; } },
    coldcomfort: { base: 'sniper', name: 'COLD COMFORT', desc: 'Headshot kills make no sound at all and slow the world for a breath.', from: 'Cassius Vane', fx: w => { w.rof *= 1.2; } },
    oathkeeper: { base: 'rifle', name: 'OATHKEEPER', desc: 'Each hit in a row adds 6% damage, up to 60%. A miss or a reload resets it.', from: 'Siege, wave 5 and later', fx: w => { w.mag += 5; } },
    vesper: { base: 'stiletto', name: 'VESPER', desc: 'Wounds bleed: 30 more damage over three seconds.', from: 'The Surgeon', fx: w => { w.rof *= 1.1; } },
    judge: { base: 'revolver', name: 'THE VERDICT', desc: 'A kill staggers every man who watched it happen.', from: 'Black Label or better drops', fx: w => { w.reload *= .8; } },
    nightingale: { base: 'crossbow', name: 'NIGHTINGALE', desc: 'A bolt in a man who never saw you leaves no body to find for a minute.', from: 'The black market', fx: w => { w.reload *= .75; } },
  };
  HP.applyUnique = (w, uid) => { const u = HP.UNIQUES[uid]; if (!u) return w; w.uniq = uid; w.rar = 5; w.name = u.name; w.dmg = Math.round(HP.WEAPONS[w.id].dmg * HP.RARITY[5].m); w.affix = null; u.fx(w); w.ammo = w.mag; w.reserve = w.mag * 3; return w; };
  HP.makeUnique = uid => HP.applyUnique(HP.makeWeapon(HP.UNIQUES[uid].base, 4, null), uid);
  if (!P.uniq) P.uniq = {};
  const dropUnique = (e, uid) => { const w = HP.makeUnique(uid); G.pickups.push({ kind: 'weapon', level: e.level, x: e.x, y: e.y, data: w, t: 0, bob: 0, vx: HP.rand(-50, 50), vy: HP.rand(-50, 50), legend: 1 }); reveal(e.x, e.y, e.level, w); };
  // the loot moment: the world holds its breath, a column of light, the name
  const reveal = (x, y, level, w) => { const col = w.rar >= 5 ? '255,106,74' : '255,178,58'; F.slowmo(.3, .9); F.ring(x, y, 120, col, level, .8); F.ring(x, y, 60, '255,255,255', level, .5); for (let i = 0; i < 16; i++) { const a = HP.rand(0, 7), s = HP.rand(40, 200); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.5, 1.1), size: 1.6, color: col, layer: 2, kind: 'spark', level, drag: 3, pass: 'E' }); } F.p({ x, y, life: .9, size: 90, color: col, layer: 2, kind: 'glow', level, a: .5 }); U.banner(w.rar >= 5 ? 'LEGENDARY WEAPON' : 'SANCTUM-GRADE WEAPON', w.name.toUpperCase(), w.rar >= 5 ? '#ff6a4a' : '#ffb23a', 2.6); HP.audio.play('loot_rare', null, null, 1, .8); HP.buzz && HP.buzz([30, 40, 60]); };
  { const dl0 = G.dropLoot; G.dropLoot = (e) => {
      const n0 = G.pickups.length; dl0(e);
      for (let i = n0; i < G.pickups.length; i++) { const pk = G.pickups[i]; if (pk.kind !== 'weapon' || pk.data.rar < 3) continue; if ((!HP.pace || HP.pace.can('rar5')) && Math.random() < (pk.data.rar >= 4 ? .3 : .1)) { const pool = pk.data.kind === 'smg' ? 'metronome' : pk.data.id === 'revolver' || pk.data.kind === 'pistol' ? 'judge' : null; if (pool) { pk.data = HP.makeUnique(pool); pk.legend = 1; } } if (pk.data.rar >= 4) reveal(pk.x, pk.y, pk.level, pk.data); }
      const t = e.type, first = id => !P.uniq[id]; let uid = null;
      if (t === 'boss') uid = 'lastrites'; else if (t === 'surgeon') uid = 'vesper'; else if (t === 'vane') uid = 'coldcomfort'; else if (e.vip) uid = 'widow';
      if (uid && HP.pace && !HP.pace.can('rar5')) uid = null;   // legendaries are the last tier to reach the field
      if (uid && (first(uid) || Math.random() < .25)) dropUnique(e, uid);
      if (G.raid && G.raid.wave >= 5 && e.def.xp >= 80 && (!HP.pace || HP.pace.can('rar5')) && Math.random() < .12) dropUnique(e, 'oathkeeper');
    }; }
  // found legendaries are remembered for the collection
  { const ex0 = HP.extract; HP.extract = (win) => { const got = ex0(win); for (const s of got) if (s.uniq) P.uniq[s.uniq] = 1; return got; }; }
  // ---- unique effects in the field ----
  { const f0 = G.fire; G.fire = (owner, w, x, y, a, m) => {
      const p = G.player; let fc = false;
      if (owner === p && w.uniq === 'metronome') { w.metro = (w.metro || 0) + 1; if (w.metro % 5 === 0) { fc = true; owner.forceCrit = true; } }
      if (owner === p && w.uniq === 'oathkeeper') { m = (m || 1) * (1 + Math.min(10, w.oath || 0) * .06); w.oathShot = (w.oathShot || 0) + 1; }
      f0(owner, w, x, y, a, m); if (fc) owner.forceCrit = false;
    };
    const h0 = EP.hit; EP.hit = function (b, hx, hy) {
      const p = G.player, w = b.w, mine = b.team === 0 && w;
      if (mine && w.uniq === 'lastrites' && HP.dist(p.x, p.y, this.x, this.y) < 110) b.dmg *= 1.5;
      const hp0 = this.hp, unaware = this.state !== 'combat' && !(this.hostileT > 0); h0.call(this, b, hx, hy);
      if (!mine) return; const hurt = this.hp < hp0;
      if (hurt && w.uniq === 'oathkeeper') w.oath = Math.min(10, (w.oath || 0) + 1);
      if (hurt && w.uniq === 'vesper' && !this.dead) this.bleed = { t: 3, dps: 10 };
      if (hurt && w.id === 'revolver' && !this.dead && !this.def.boss && !this.def.frontArmor) this.stagger(.5, b.a);
      if (this.dead && hp0 > 0) {
        if (w.uniq === 'widow' && unaware) { w.ammo = Math.min(w.mag, w.ammo + 1); p.focus = Math.min(100, p.focus + 12); F.text(this.x, this.y - 52, 'ROUND RETURNED', '#ff6a4a', this.level); }
        if (w.uniq === 'lastrites') w.ammo = Math.min(w.mag, w.ammo + 2);
        if (w.uniq === 'coldcomfort' && b.crit) F.slowmo(.35, .5);
        if (w.uniq === 'judge') { const L = G.levels[this.level]; for (const e of G.enemies) if (!e.dead && e !== this && e.level === this.level && !e.def.boss && HP.dist(e.x, e.y, this.x, this.y) < 320 && L.los(e.x, e.y, this.x, this.y)) e.stagger(.8, null); }
        if (w.uniq === 'nightingale' && unaware) this.noFindT = G.time + 60;
        if (w.bolt) this.bolts = (this.bolts || 0) + 1;
      }
    };
    // a round that hit nothing breaks the oath; so does a reload
    const up0 = PP.update; PP.update = function (dt, rdt) {
      up0.call(this, dt, rdt); const w = this.w; if (!w) return;
      if (w.uniq === 'oathkeeper') { if (this.reloadT > 0) w.oath = 0; if (w.oathShot > (w.oathSeen || 0)) { w.oathSeen = w.oathShot; w.oathT = G.time + .6; w.oath0 = w.oath || 0; } if (w.oathT && G.time > w.oathT) { if ((w.oath || 0) <= w.oath0) w.oath = 0; w.oathT = 0; } }
      if (w.spin) { w.rof0 = w.rof0 || w.rof; const hot = G.time - (this.an.fireAt == null ? -9 : this.an.fireAt) < .22; w.heat = HP.clamp((w.heat || 0) + (hot ? dt * .7 : -dt * 1.4), 0, 1); w.rof = w.rof0 * (.42 + .58 * w.heat); }
      sigUpdate(this, dt);
    };
    const eu0 = EP.update; EP.update = function (dt) { eu0.call(this, dt); const b = this.bleed; if (b && !this.dead) { b.t -= dt; this.hp -= b.dps * dt; b.n = (b.n || 0) - dt; if (b.n <= 0) { b.n = .3; F.blood(this.x, this.y, HP.rand(0, 7), this.level, .4); } if (this.hp <= 0) this.kill({ ang: this.ang, force: 40, silent: true }); else if (b.t <= 0) this.bleed = null; } };
    // quiet legends: Cold Comfort headshots and Nightingale bolts do not carry
    const k0 = EP.kill; EP.kill = function (o) { const w = G.player && G.player.w; if (w && o && !o.takedown && ((w.uniq === 'coldcomfort' && o.head) || w.bolt)) o.silent = true; k0.call(this, o); };
    const n0 = G.noise; G.noise = (x, y, level, r, kind, src) => { const p = G.player, w = p && p.w; if (src === p && kind === 'shot' && w && w.uniq === 'coldcomfort' && p.target && p.target.hp <= 0) r *= .15; n0(x, y, level, r, kind, src); }; }
  // bolts come back when the body is searched; a Nightingale body stays unfound for a while
  { const us0 = G.updateSecurity; G.updateSecurity = (dt) => { us0(dt); const p = G.player; for (const b of G.bodies) { const e = b.e; if (!e) continue; if (e.bolts && e.looted) { for (const w of p.weapons) if (w && w.bolt) { w.reserve += e.bolts; F.text(e.x, e.y - 30, '+' + e.bolts + ' BOLT', '#cfd6de', e.level); break; } e.bolts = 0; } if (e.noFindT) { if (G.time < e.noFindT) { if (!b.found) { b.hold = 1; b.found = true; } } else if (b.hold) { b.hold = 0; b.found = false; e.noFindT = 0; } } } }; }

  // ---------- signature abilities ----------
  HP.SIGS = {
    hunter: { name: 'COLD FOCUS', chip: 'SIGHT', col: '217,170,105', cd: 40, dur: 5, desc: 'Recover 30 Dead Eye focus. Take the shot when you are ready.' },
    ghost: { name: 'SHADOW STEP', chip: 'STEP', col: '127,208,160', cd: 45, dur: 5, desc: 'Five seconds no one can see you, and your footsteps make no sound.' },
    enforcer: { name: 'BULWARK', chip: 'WALL', col: '255,154,106', cd: 50, dur: 6, desc: 'Six seconds taking 60% less damage, with 30 armor strapped on.' },
    operator: { name: 'RECON PULSE', chip: 'PULSE', col: '143,208,255', cd: 45, dur: 12, desc: 'Twelve seconds seeing every man on the floor through the walls.' },
  };
  // capstones: the last skill in each tree, one rank
  HP.SKILLS.push(
    { id: 'phantom', tree: 'ghost', tier: 5, max: 1, name: 'Phantom', r: ['CAPSTONE: Shadow Step lasts 8s, and a takedown during it gives back half its cooldown.'] },
    { id: 'juggernaut', tree: 'enforcer', tier: 5, max: 1, name: 'Juggernaut', r: ['CAPSTONE: Bulwark also heals 40 over its length and recharges in 35s.'] },
    { id: 'overwatch', tree: 'operator', tier: 5, max: 1, name: 'Overwatch', r: ['CAPSTONE: Recon Pulse blinds every man within 350 for 2.5s.'] });
  const sigDef = () => { const s = Object.assign({}, HP.SIGS[P.cls]); if (P.cls === 'ghost' && k('phantom')) s.dur = 8; if (P.cls === 'enforcer' && k('juggernaut')) s.cd = 35; s.cd *= HP.M.sigCd || 1; return s; };
  HP.sigUse = () => {
    const p = G.player; if (!p || p.dead || U.screen !== 'play') return; const s = sigDef(); if ((p.sigCd || 0) > 0 || (p.sigT || 0) > 0) { HP.audio.play('ui', null, null, .4, .7); return; }
    p.sigT = s.dur; p.sigCd = s.cd; p.sigKind = P.cls; HP.audio.play('nv', null, null, .9, .7); HP.buzz && HP.buzz(30); F.ring(p.x, p.y, 90, s.col, p.level, .5); U.banner(s.name, '', `rgb(${s.col})`, 1.2);
    if (P.cls === 'hunter') p.focus = Math.min(100, p.focus + 30);
    if (P.cls === 'enforcer') { p.armor = Math.min((p.maxArmor || 0) + 30, (p.armor || 0) + 30); }
    if (P.cls === 'operator') { G.intelT = Math.max(G.intelT || 0, s.dur); F.ring(p.x, p.y, 620, s.col, p.level, .9); if (k('overwatch')) for (const e of G.enemies) if (!e.dead && e.level === p.level && !e.def.boss && HP.dist(e.x, e.y, p.x, p.y) < 350) { e.blind = Math.max(e.blind || 0, 2.5); F.text(e.x, e.y - 40, 'BLIND', '#8fd0ff', e.level); } }
  };
  function sigUpdate(p, dt) {
    if (I.pressed.sig) HP.sigUse();
    if (p.sigCd > 0 && !(p.sigT > 0)) p.sigCd -= dt;
    if (!(p.sigT > 0)) return; p.sigT -= dt;
    if (p.sigKind === 'ghost') { p.vanishT = Math.max(p.vanishT, .15); p.noiseR = 0; if (Math.random() < dt * 22) F.p({ x: p.x + HP.rand(-10, 10), y: p.y + HP.rand(-10, 10), life: .5, size: 5, color: '90,120,105', layer: 0, kind: 'smoke', level: p.level, grow: 10, alpha: .22 }); }
    if (p.sigKind === 'enforcer' && k('juggernaut')) p.hp = Math.min(p.maxHp, p.hp + 40 / 6 * dt);
  }
  { const h0 = PP.hit; PP.hit = function (b, hx, hy) { if (this.sigT > 0 && this.sigKind === 'enforcer') { const d = b.dmg; b.dmg = d * .4; h0.call(this, b, hx, hy); b.dmg = d; F.sparks(hx, hy, b.a + Math.PI, this.level, 3); return; } h0.call(this, b, hx, hy); };
    const k1 = EP.kill; EP.kill = function (o) { const was = this.dead; k1.call(this, o); const p = G.player; if (was || !p) return; if (p.sigCd > 0) p.sigCd = Math.max(0, p.sigCd - (o && o.takedown && p.sigT > 0 && p.sigKind === 'ghost' && k('phantom') ? sigDef().cd * .5 : 2)); };
    const st0 = G.start; G.start = (m) => { st0(m); const p = G.player; p.sigT = 0; p.sigCd = 0; p.sigKind = P.cls; }; }
  HP.sigChip = (p) => { const s = HP.SIGS[P.cls]; if (!s) return null; const on = p.sigT > 0, cd = p.sigCd > 0 && !on; return { id: 'sig', t: on ? Math.ceil(p.sigT) + 's' : cd ? Math.ceil(p.sigCd) + '' : s.chip, on: on || !cd, col: cd ? '120,128,138' : s.col }; };

  // ---------- gear sets ----------
  HP.SETS = [
    { id: 'night', name: 'NIGHT SHIFT', need: g => g.armor === 'shadow' && g.melee === 'knife' && g.kit.indexOf('soles') >= 0, parts: 'Shadow Weave + Karambit + Soft Soles', desc: 'Steps 20% quieter, takedowns 20% faster.', fn: M => { M.stepNoise *= .8; M.tdSpeed *= .8; } },
    { id: 'breach', name: 'BREACHER', need: g => g.armor === 'carrier' && g.kit.indexOf('insert') >= 0 && g.kit.indexOf('pouch') >= 0, parts: 'Plate Carrier + Ceramic Insert + Grenade Pouch', desc: '+25 armor and 8% less damage taken.', fn: M => { M.armor += 25; M.dmgTaken *= .92; } },
    { id: 'tech', name: 'TECHNICIAN', need: g => g.armor === 'courier' && g.kit.indexOf('jammer') >= 0 && g.kit.indexOf('lockpick') >= 0, parts: 'Courier Rig + Signal Jammer + Bypass kit', desc: 'Locks open 30% faster and your signature recharges 20% faster.', fn: M => { M.hack *= .7; M.sigCd = .8; } },
  ];
  HP.modHooks.push((M, P2) => { M.sigCd = 1; M.set = null; for (const s of HP.SETS) if (s.need(P2.gear)) { s.fn(M); M.set = s.id; } });
  HP.calcMods();

  // ---------- saved builds + collection (safehouse tab) ----------
  if (!P.builds) P.builds = [null, null, null];
  const snap = () => JSON.parse(JSON.stringify({ cls: P.cls, skills: P.skills, gear: P.gear, equip: P.equip.map(i => i >= 0 && P.stash[i] ? JSON.stringify(P.stash[i]) : null) }));
  const loadBuild = b => { P.cls = b.cls; P.skills = Object.assign({}, b.skills); const kit = b.gear.kit.filter(id => P.owned[id]); P.gear = { armor: P.owned[b.gear.armor] ? b.gear.armor : 'suit', eyes: P.owned[b.gear.eyes] ? b.gear.eyes : 'nvg', melee: P.owned[b.gear.melee] ? b.gear.melee : 'fists', kit }; const eq = b.equip.map(js => js == null ? -1 : P.stash.findIndex(s => JSON.stringify(s) === js)); if (eq[0] >= 0) P.equip = [eq[0], eq[1] === eq[0] ? -1 : eq[1]]; };
  HP.addSfTab('builds', 'Builds', { html: () => {
    const s = HP.SIGS[P.cls], set = HP.SETS.find(q => q.need(P.gear)), own = Object.keys(HP.UNIQUES).filter(id => P.uniq[id]).length;
    const slot = (b, i) => `<div class="sf-card${b ? '' : ' lock'}"><b>BUILD ${i + 1}</b><em>${b ? HP.CLASSES[b.cls].name + ' · ' + Object.keys(b.skills).length + ' skills · ' + (HP.GEAR.armor[b.gear.armor] || {}).name : 'empty'}</em><div class="row" style="margin-top:6px"><button data-sf="bsave:${i}">Save current</button><button data-sf="bload:${i}"${b ? '' : ' disabled'}>Load</button></div></div>`;
    return `<div class="sf-h" style="color:#8fd0ff">SIGNATURE · ${HP.CLASSES[P.cls].name.toUpperCase()}</div><div class="sf-card on" style="cursor:default"><b style="color:rgb(${s.col})">${s.name}</b><em>tap the ${s.chip} chip beside LIGHT · keyboard Z · ${s.cd}s recharge, 2s back per kill</em>${s.desc}</div>
      <div class="sf-h" style="margin-top:12px;color:#8fd0ff">SAVED BUILDS</div><div class="sf-grid">${P.builds.map(slot).join('')}</div><p style="max-width:none;font-size:11px;color:#7c8794">A build stores class, skills, gear and both weapons. Resetting and loading are free.</p>
      <div class="sf-h" style="margin-top:12px;color:#8fd0ff">GEAR SETS</div><div class="sf-grid">${HP.SETS.map(q => `<div class="sf-card${set === q ? ' on' : ''}" style="cursor:default"><b>${q.name}</b><em>${q.parts}</em>${q.desc}</div>`).join('')}</div>
      <div class="sf-h" style="margin-top:12px;color:#ff6a4a">LEGENDARY WEAPONS · ${own}/${Object.keys(HP.UNIQUES).length}</div><div class="sf-grid" style="grid-template-columns:repeat(4,1fr)">${Object.keys(HP.UNIQUES).map(id => { const u = HP.UNIQUES[id], got = P.uniq[id]; return `<div class="sf-card${got ? '' : ' lock'}" style="cursor:default"><b style="color:#ff6a4a">${got ? u.name : '? ? ?'}</b><em>${HP.WEAPONS[u.base].name} · ${u.from}</em>${got ? u.desc : 'Not found yet.'}</div>`; }).join('')}</div>`; } });
  { const a0 = HP.sfAct; HP.sfAct = (a, key, v) => { if (key === 'bsave') { P.builds[+v] = snap(); HP.audio.play('ui'); return true; } if (key === 'bload' && P.builds[+v]) { loadBuild(P.builds[+v]); HP.audio.play('loot_rare'); return true; } return a0 ? a0(a, key, v) : false; }; }
  // ---------- stat comparison in the armory ----------
  HP.sfArmExtra = (s, sel) => {
    if (!s) return ''; const other = P.stash[P.equip[0] === sel ? P.equip[1] : P.equip[0]]; const a = HP.buildWeapon(s), b = other && other !== s ? HP.buildWeapon(other) : null;
    const dps = w => w.dmg * (w.pellets || 1) * w.rof, rows = [['Damage', w => w.dmg * (w.pellets || 1), 160], ['Per second', dps, 260], ['Fire rate', w => w.rof, 14], ['Magazine', w => w.mag, 80], ['Range', w => w.range, 1200], ['Reload', w => w.reload, 4.5, 1], ['Noise', w => w.noise, 900, 1], ['Spread', w => w.spread * 100, 25, 1]];
    const line = ([n, f, mx, low]) => { const x = f(a), y = b ? f(b) : null, d = y == null ? 0 : x - y, good = low ? d < 0 : d > 0, fmt = v => Math.abs(v) >= 10 ? Math.round(v) : v.toFixed(1); return `<div style="display:grid;grid-template-columns:78px 1fr 92px;gap:8px;align-items:center;font-size:11px;color:#b9c2cd"><span>${n}</span><span style="height:5px;background:rgba(255,255,255,.1);position:relative"><i style="position:absolute;left:0;top:0;bottom:0;width:${Math.min(100, x / mx * 100)}%;background:#e9edf2"></i>${y == null ? '' : `<i style="position:absolute;top:-2px;bottom:-2px;width:2px;left:${Math.min(100, y / mx * 100)}%;background:#ffcf70"></i>`}</span><span style="text-align:right">${fmt(x)}${d ? ` <b style="color:${good ? '#58ff86' : '#ff6a5a'}">${d > 0 ? '+' : ''}${fmt(d)}</b>` : ''}</span></div>`; };
    const u = s.uniq && HP.UNIQUES[s.uniq], note = u ? u.desc : HP.WEAPONS[s.id].note;
    return `<div style="border:1px solid rgba(255,255,255,.14);padding:8px 10px;margin:0 0 8px;display:grid;grid-template-columns:repeat(2,1fr);gap:3px 22px">${rows.map(line).join('')}<div style="grid-column:1/-1;font-size:10.5px;color:#7c8794;margin-top:3px">${b ? 'Yellow mark and the coloured number compare against ' + b.name + '.' : ''}${note ? ` <span style="color:${u ? '#ff6a4a' : '#8fd0ff'}">${note}</span>` : ''}</div></div>`;
  };
  HP.tipsExtra = HP.tipsExtra || {};
})();
