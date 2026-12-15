// Mission director: campaign, reactive missions (sweep teams, asset checks, timers), locked objectives, checkpoints, challenges
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, T = HP.T, P = HP.profile, $ = id => document.getElementById(id);
  const c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T });
  if (I.mode === 'auto' || !I.mode) I.setMode('hold');
  if (!P.cleared) P.cleared = {}; if (!P.chal) P.chal = {}; for (const id in (P.best || {})) P.cleared[id] = 1;
  // ---------------- contracts ----------------
  const MT = HP.missions.tower, MD = HP.missions.docks;
  MT.objectives[0].lock = 1; MT.objectives[0].text = 'Take the drive from the office safe'; MD.objectives[0].lock = 1; MD.objectives[0].text = 'Open the office safe: take the manifest';
  MT.type = 'INFILTRATION'; MT.par = 420; MD.type = 'ASSASSINATION'; MD.par = 540; HP.missions.raid.type = 'SIEGE'; HP.missions.raid.par = 480;
  MT.events = [{ on: 'obj:drive', banner: ['ASSET GONE', 'The helipad is the only way out. They know it too.'], spawn: ['striker', 'rifle'], at: { level: 1, ...c(5, 7) }, hostile: false, to: { level: 1, ...c(19, 19) } }];
  MD.events = [{ on: 'obj:manifest', banner: ['KESSLER KNOWS', 'He is pulling his men in around him'], rally: 'kessler' }];
  // Contract hit on the tower: two names, and the building empties if the alarm goes twice
  HP.missions.audit = Object.assign({}, MT, {
    id: 'audit', name: 'CLOSING THE BOOKS', act: 'ACT I', type: 'CONTRACT HIT', par: 480, maxAlarms: 1,
    brief: 'Two names. Marek Voss, who keeps the books, and Chief Orlov, who keeps Voss alive. Both are in the penthouse tonight. Raise the alarm twice and they are evacuated: the contract is void.',
    intro: 'Insertion: rooftop. 01:20 AM. Two targets.',
    enemies: MT.enemies.map(e => e[5] && e[5].vip ? [e[0], e[1], e[2], e[3], [[8, 17], [14, 13.6], [20, 22], [8, 22]], Object.assign({}, e[5], { tag: 'voss' })] : e[1] === 'shield' ? [0, 'officer', 17, 7, [[17, 7], [24, 5.5], [26, 9.5], [12, 9.5]], { name: 'CHIEF ORLOV', tag: 'orlov', hp: 1.5 }] : e),
    objectives: [{ id: 'voss', text: 'Eliminate Marek Voss', level: 0, ...c(8, 17), kind: 'kill' }, { id: 'orlov', text: 'Eliminate Chief Orlov', level: 0, ...c(17, 7), kind: 'kill' }, { id: 'exfil', text: 'Exfil from the helipad', level: 1, ...c(19, 19), kind: 'zone', r: 2.5 * T, after: 'orlov' }],
    bonus: [], events: [{ on: 'obj:voss', banner: ['VOSS IS DOWN', 'Orlov will hear about it'], alert: 'orlov' }],
  });
  // Sabotage on the pier: three charges, then out through the gate before they go
  HP.missions.burn = Object.assign({}, MD, {
    id: 'burn', name: 'SCORCHED LEDGER', act: 'ACT II', type: 'SABOTAGE', par: 420, noSeal: true,
    brief: 'The syndicate moves its money through Pier 9. Set three charges: the fuel store, the loading bay, the site office. When the third is armed you have 80 seconds to reach the gate, and every man on the pier will be between you and it.',
    intro: 'Insertion: by water. 04:05 AM. Three charges.',
    enemies: MD.enemies.map(e => e[1] === 'heavy' && e[2] === 34 && e[3] === 24 ? [0, 'heavy', 40, 23, [[40, 23], [40, 24], [40, 20]], e[5]] : e[1] === 'boss' ? [0, 'officer', 39, 20, [[39, 20], [44, 20], [44, 17.4]], {}] : e),
    objectives: [{ id: 'c1', text: 'Set a charge in the fuel store', level: 0, ...c(19, 19), kind: 'pickup', label: 'CHARGE ONE', verb: 'PLANT' }, { id: 'c2', text: 'Set a charge in the loading bay', level: 0, ...c(34, 24), kind: 'pickup', label: 'CHARGE TWO', verb: 'PLANT', after: 'c1' },
      { id: 'c3', text: 'Set a charge in the site office', level: 0, x: 47.5 * T, y: 9.7 * T, kind: 'pickup', label: 'CHARGE THREE', verb: 'PLANT', after: 'c2' }, { id: 'exfil', text: 'Get out through the gate', level: 0, ...c(51.5, 30), kind: 'zone', r: 2 * T, after: 'c3' }],
    bonus: [], bossAdds: null,
    events: [{ on: 'obj:c2', banner: ['PATROL DOUBLED', 'Somebody found the first charge'], spawn: ['rifle', 'guard'], at: { level: 0, ...c(51.5, 30) }, to: { level: 0, ...c(19, 19) } },
      { on: 'obj:c3', banner: ['CHARGES ARMED', 'Eighty seconds. Run.'], timer: 80, text: 'DETONATION', fail: 'Caught in the blast.', alarm: true, spawn: ['striker', 'striker', 'rifle'], at: { level: 0, ...c(4, 33) }, hostile: true }],
  });
  HP.CAMPAIGN = ['tower', 'docks', 'audit', 'club', 'burn', 'villa', 'raid'];
  HP.unlocked = () => HP.CAMPAIGN.filter((id, i) => i === 0 || P.cleared[HP.CAMPAIGN[i - 1]] || P.cleared[id]);
  // ---------------- challenges ----------------
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const combatFree = HP.combatFree = s =>
    !(s.combat || s.civ || s.grabs || s.hits || s.kills || s.takedowns || s.finishers || s.fought);
  const hunterClean = HP.hunterClean = s => !s.alarms && !s.bodyDiscovered;
  const cleanGhost = HP.cleanGhost = s => combatFree(s) && !s.spotted && hunterClean(s);
  const CH = [
    { id: 'ghost', name: 'Ghost', text: () => 'Stay unseen, avoid combat and leave no body discovered', ok: cleanGhost, stealth: 1 },
    { id: 'hunter', name: 'Hunter', text: () => 'No alarms raised or bodies discovered', ok: hunterClean, stealth: 1 },
    { id: 'silent', name: 'Dead Air', text: () => 'No alarm raised', ok: S => S.alarms === 0 && !S.fought, stealth: 1 },
    { id: 'swift', name: 'On the Clock', text: m => 'Finish in under ' + fmt(m.par || 240), ok: (S, m) => S.time < (m.par || 240) },
    { id: 'wick', name: 'Gun-fu', text: () => 'Land three finishers or gun kills within two tiles, in any combination', ok: S => (S.finishers || 0) + (S.closeGunKills || 0) >= 3 },
    { id: 'cell', name: 'Inside Source', text: () => 'Interrogate a guard', ok: S => (S.intel || 0) >= 1, stealth: 1 },
    { id: 'clean', name: 'Untouched', text: () => 'Never use a LAST STAND', ok: () => G.player.lsN === 0 && !G.stats.checkpointDeath },
  ];
  // A Ghost challenge forbids all contact. An evidence alternative may become
  // available only in play, so test for the property without invoking its getter.
  HP.challenges = m => CH.filter(q => !(m.raid && q.stealth) &&
    !(q.id === 'ghost' && m.objectives?.some(o => o.kind === 'kill' && !('alt' in o))));
  let REWARD = 500; HP.setChallengePay = amount => { REWARD = amount; };
  // ---------------- director ----------------
  const spawn = (types, at, to, hostile) => { const squad = at && at === G.mission.reinforce; if (squad) at = G.squadEntry(at) || at; for (const t of types) { const pos = G.arrivalPoint(at, squad ? 8 * HP.T : undefined); if (!pos) break; const e = new HP.Enemy(t, at.level, pos.x, pos.y, null, { reinforce: 1 }); G.enemies.push(e); HP.anim.warm(e.spr); if (to) e.alertTo(to, !!hostile); else if (hostile) e.alertTo(G.lkp || G.player, true); } };
  const st0 = G.start; G.start = (m) => { st0(m); G.cp = null; G.tier = m.tier != null ? m.tier : Math.max(0, HP.CAMPAIGN.indexOf(m.id)); G.nadeTier = m.nadeTier != null ? m.nadeTier : G.tier; for (const e of G.enemies) { if (!e.def.boss) e.maxHp = e.hp = Math.round(e.hp * (1 + G.tier * .03)); if (G.nadeTier >= 6 && e.nadeN) e.nadeN = 2; if (G.nadeTier < 3) e.nadeN = 0; } G.enemies.forEach((e, i) => { e.idx = i; }); G.dir = { n0: G.enemies.length, reserve: m.raid ? 0 : (m.reserve == null ? 6 : m.reserve), t: 0, seen: {}, fired: {}, timer: null, unlocked: {}, hack: null, resp: null, kills: 0, killAt: -9, prevAlert: 0, ok: false, cpT: 0 }; };
  function fire(ev) {
    const D = G.dir, p = G.player; if (ev.banner) U.banner(ev.banner[0], ev.banner[1], '#ff9040', 3);
    if (ev.spawn) spawn(ev.spawn, ev.at || G.mission.reinforce, ev.to, ev.hostile);
    if (ev.flee) { const tg = G.enemies.find(e => !e.dead && e.tag === ev.flee); if (tg) { tg.fleeTo = { x: ev.to.x, y: ev.to.y }; tg.fleeFail = ev.fail; D.flee = tg; HP.audio.play('alert'); } }
    if (ev.cutAlarms) { for (const q of G.panels) { q.dead = true; q.known = true; } D.cut = true; }
    if (ev.timer) D.timer = { t: ev.timer, text: ev.text || 'TIME', fail: ev.fail };
    if (ev.alarm && !G.alarm.on) { G.alarm.on = true; G.alarm.t = 0; G.alarm.count++; G.alarm.reinforced = true; HP.audio.play('alert'); for (const e of G.enemies) if (!e.dead) e.alertTo(G.player, true); }
    if (ev.rally || ev.alert) { const tg = G.enemies.find(e => !e.dead && e.tag === (ev.rally || ev.alert)); if (tg) { if (ev.alert) tg.alertTo({ x: tg.x, y: tg.y, level: tg.level }, false); let n = 0; for (const e of G.enemies) { if (e.dead || e === tg || e.level !== tg.level || e.state === 'combat' || e.def.beh === 'sniper' || n >= 4) continue; if (HP.dist(e.x, e.y, tg.x, tg.y) < 900) { if (!e.patrol) e.home = { x: tg.x + HP.rand(-90, 90), y: tg.y + HP.rand(-90, 90), ang: HP.rand(0, 6) }; e.alertTo({ x: tg.x + HP.rand(-70, 70), y: tg.y + HP.rand(-70, 70), level: tg.level }, false); n++; } } } }
  }
  HP.snapshot = () => snapshot();
  function snapshot() {
    if (G.stats?.encore) return;
    const p = G.player, D = G.dir;
    G.cp = { delivery: HP.settlement?.snapshot(), notes: G.notes ? structuredClone(G.notes) : null, done: Object.keys(G.obj).filter(k => G.obj[k].done), x: p.x, y: p.y, level: p.level, hp: Math.max(p.hp, 60), armor: p.armor, focus: p.focus, util: Object.assign({}, p.util), weapons: p.weapons.map(w => w ? Object.assign({}, w) : null), wi: p.wi, keycard: !!p.keycard, coins: p.coins, pk: Math.max(p.painkillers, 1),
      approach: G.rt?.on ? Object.fromEntries(['tier','key','ko','lethal','shot','fight','calm','ko0','le0','sp0','alarm0','reason'].map(k => [k,G.rt[k]])) : null,
      contacts: G.rt?.on ? {
        history: structuredClone(G.rt.history), lastReport: G.gd?.radioAt, clock: G.cautionT || 0,
        search: G.gd?.zone ? {...G.gd.zone} : null, hadCombat: !!G.gd?.hadCombat,
        alarm: { on: G.alarm.on, count: G.alarm.count, t: G.alarm.t, reinforced: G.alarm.reinforced },
        lkp: G.lkp ? {...G.lkp} : null, alert: G.alert,
        bodies: G.bodies.map(b => {
          const e = b.e || b.e0;
          if (!e) return null;
          return { type:e.type, idx:e.idx, x:b.x, y:b.y, level:b.level, ang:e.deadAng, found:!!b.found, located:!!b.located, reported:!!b.reported,
            stash:!!b.stash, tuck:!!b.tuck, noBlood:e.noBlood, gko:!!e.gko, talked:!!e.talked, hidden:!!e.hidden,
            looted:e.looted, loot:e.loot ? structuredClone(e.loot) : null, pose:e.pose, tdFace:e.tdFace };
        }).filter(Boolean),
        civilians: (G.civs || []).map(v => ({ id:v.witnessId, x:v.x, y:v.y, state:v.state,
          observation:v.observation ? {...v.observation} : null, reported:!!v.reported })),
        panicAt: G.panicAt ? {...G.panicAt} : null,
        guards: G.enemies.filter(e => !e.dead && (e.talked || e.gknow || e.gdSurr || e.gdCall0 > 0 || e.state === 'inspectBody')).map(e => ({
          idx: e.idx, type: e.type, x:e.x, y:e.y, level:e.level, ang:e.ang, via:e.witnessVia || null, contact:e.contact ? {...e.contact} : null,
          knows: !!e.gknow, talked: !!e.talked, call:e.callT, initial:e.gdCall0, shout:e.gdShout, surrendered:!!e.gdSurr,
        })),
      } : null,
      bodyChecks: HP.saveBodyChecks?.(),
      missionState: G.mission.saveState?.(),
      facility: { mains: G.power.on, backup: G.power.backup, wait: G.power.wait,
        cutBox: G.power.boxes.indexOf(G.power.cutBox), outageTime: G.power.t,
        strikes: G.sec.strikes, loops: G.cams.map(c => c.loop || 0) },
      roomUsed: !!G.roomControl?.used, disguiseRank: p.disguised ? (p.disguiseRank || 'guard') : null,
      lsN: p.lsN, switches: G.roomSwitches.map(sw => sw.off), breached: G.levels.map(L => Array.from(L.doors).filter(([,d]) => d.breached).map(([i])=>i)),
      lamps: G.levels.map(L => L.lights.map(l => !!l.broken)), anchors: G.anchors.map(a => !!a.used), teInCustody: !!G.te?.inCustody, missionRopes: G.te?.ropes.map(a => !!a.used), ropes: G.mvS ? G.mvS.ropes.slice() : [],
      cards: p.keycard ? [] : G.bodies.filter(b => b.e && b.e.idx != null && !b.e.looted && HP.carriesKeycard(b.e)).map(b => ({
        idx: b.e.idx, x: b.x, y: b.y, level: b.level, found: b.found, tuck: b.tuck, stash: b.stash, deadAng: b.e.deadAng, noBlood: b.e.noBlood,
      })),
      posts: G.enemies.filter(e => !e.dead && e.idx != null).map(e => ({ idx: e.idx, x: e.x, y: e.y, level: e.level, ang: e.ang })),
      dead: G.enemies.filter(e => e.dead && e.idx != null).map(e => e.idx), fired: Object.assign({}, D.fired), unlocked: Object.assign({}, D.unlocked), reserve: D.reserve, cut: !!D.cut, fleeTag: D.flee ? D.flee.tag : null, timer: D.timer ? Object.assign({}, D.timer) : null, stats: Object.assign({}, G.stats), time: G.time, gen: !!(G.power.gen && G.power.gen.dead), panels: G.panels.map(q => !!q.dead), cams: G.cams.map(q => !!q.dead) };
    G.cp.bag = HP.bag?.snapshot?.(G.cp);
    U.addFeed('CHECKPOINT', '#7fe0a0');
  }
  function restore(cp) {
    HP.fieldKits.equip(cp.stats?.fieldKit,cp.stats || {});
    if (G.notes && Array.isArray(cp.notes) && G.notes.length === cp.notes.length && cp.notes.every(Array.isArray)) G.notes = structuredClone(cp.notes);
    const p = G.player, D = G.dir; for (const k of cp.done) if (G.obj[k]) G.obj[k].done = true; for (const k of cp.done) D.seen[k] = 1;
    if (cp.approach && G.rt?.on) {
      Object.assign(G.rt,cp.approach);
      if (!cp.approach.reason) G.rt.reason = 'Approach held from an earlier checkpoint.';
    }
    if (G.roomControl && cp.roomUsed) G.roomControl.used = true;
    if (cp.disguiseRank) { p.disguised = true; p.disguiseRank = cp.disguiseRank; }
    const originalPosts = new Map(G.enemies.filter(e => e.idx != null).map(e => [e.idx,e]));
    const carriers = (cp.cards || []).map(q => ({ q, e: originalPosts.get(q.idx) })).filter(it => it.e);
    G.enemies = G.enemies.filter(e => cp.dead.indexOf(e.idx) < 0); p.x = cp.x; p.y = cp.y; p.level = cp.level; p.hp = cp.hp; p.armor = cp.armor; p.focus = cp.focus; p.util = Object.assign({}, cp.util); p.weapons = cp.weapons.map(w => w ? Object.assign({}, w) : null); p.wi = cp.wi; p.keycard = cp.keycard; p.coins = cp.coins; p.painkillers = cp.pk;
    p.lsN = cp.lsN || 0;
    (cp.breached || []).forEach((indices, lv) => { for (const i of indices) { const d = G.levels[lv].doors.get(i); if (d) { d.open = 1; d.breached = true; } } });
    (cp.lamps || []).forEach((lamps, lv) => { if (!lamps.some(Boolean)) return; lamps.forEach((broken,i) => { const l = G.levels[lv].lights[i]; if (l && broken) { l.broken = true; l.on = false; } }); G.bakeLight(G.levels[lv]); });
    (cp.switches || []).forEach((off,i) => { const sw = G.roomSwitches[i]; if (sw && off) G.setRoomLight(sw,false); });
    (cp.anchors || []).forEach((used, i) => { const a = G.anchors[i]; if (used && a) { a.used = true; G.ropes.push(a); } });
    if (G.te) G.te.inCustody = !!cp.teInCustody;
    if (G.te) (cp.missionRopes || []).forEach((used, i) => { if (G.te.ropes[i]) G.te.ropes[i].used = used; });
    if (G.mvS) G.mvS.ropes = (cp.ropes || []).slice();
    if (cp.posts) {
      const posts = new Map(cp.posts.map(q => [q.idx, q]));
      G.enemies = G.enemies.filter(e => e.idx == null || posts.has(e.idx));
      for (const e of G.enemies) { const q = posts.get(e.idx); if (q) { e.x = q.x; e.y = q.y; e.level = q.level; e.aim = e.ang = q.ang; } }
    }
    if (cp.contacts && G.rt?.on) {
      const C = cp.contacts;
      G.rt.history = structuredClone(C.history);
      if (C.civilians && G.civs) {
        const civilians = new Map(C.civilians.map(v => [v.id,v]));
        G.civs = G.civs.filter(v => civilians.has(v.witnessId));
        for (const v of G.civs) {
          const q = civilians.get(v.witnessId);
          Object.assign(v,{x:q.x,y:q.y,state:q.state === 'flee' ? 'scared' : q.state,reported:q.reported,
            observation:q.observation ? {...q.observation} : null});
        }
        G.panicAt = C.panicAt ? {...C.panicAt} : null;
      }
      G.cautionT = C.clock; G.alert = C.alert; G.lkp = C.lkp ? {...C.lkp} : null;
      if (G.gd) { G.gd.radioAt=C.lastReport; G.gd.zone=C.search ? {...C.search} : null; G.gd.hadCombat=!!C.hadCombat; }
      Object.assign(G.alarm,C.alarm);
      for (const q of C.guards) {
        let e = q.idx == null ? null : G.enemies.find(e => e.idx === q.idx);
        if (!e && q.idx == null && HP.ENEMY[q.type]) {   // a type cut from the game since the save is left out
          e = new HP.Enemy(q.type,q.level,q.x,q.y,null,{reinforce:1}); G.enemies.push(e); HP.anim.warm(e.spr);
        }
        if (!e) continue;
        e.talked=!!q.talked; e.gknow=q.knows; e.witnessVia=q.via; e.contact=q.contact ? {...q.contact} : null; e.callT=q.call; e.gdCall0=q.initial; e.gdShout=q.shout; e.gdSurr=q.surrendered;
        if (e.gdSurr) e.setState('gdsurr');
        else if (e.gknow) e.alertTo(e.contact || G.lkp || e,true);
      }
    }
    for (const { q, e } of carriers) {
      Object.assign(e, { x: q.x, y: q.y, level: q.level, dead: true, hp: 0, deadT: 4, pool: 1, spinV: 0,
        deadAng: q.deadAng, noBlood: q.noBlood, state: 'dead', looted: false, loot: { items: [] } });
      G.enemies.push(e); G.bodies.push({ x: q.x, y: q.y, level: q.level, found: q.found, tuck: q.tuck, stash: q.stash, e });
    }
    for (const q of cp.contacts?.bodies || []) {
      let b = q.idx == null ? null : G.bodies.find(b => b.e?.idx === q.idx);
      if (!b) {
        if (!originalPosts.get(q.idx) && !HP.ENEMY[q.type]) continue;
        const e = originalPosts.get(q.idx) || new HP.Enemy(q.type,q.level,q.x,q.y,null,{});
        e.x=q.x; e.y=q.y; e.level=q.level;
        if (q.idx != null) e.idx = q.idx;
        G.enemies.push(e); HP.anim.warm(e.spr);
        b = { e, x:q.x, y:q.y, level:q.level }; G.bodies.push(b);
      }
      Object.assign(b, {found:q.found, located:q.located ?? (q.found && !q.stash && !q.tuck), reported:!!q.reported, stash:q.stash, tuck:q.tuck});
      Object.assign(b.e, {dead:true, state:'dead', hp:0, deadT:4, pool:1, spinV:0, deadAng:q.ang, noBlood:q.noBlood,
        gko:q.gko, talked:!!q.talked, hidden:q.hidden, looted:q.looted, loot:q.loot ? structuredClone(q.loot) : null, pose:q.pose, tdFace:q.tdFace});
      if (b.stash) {
        const h = (G.hides || []).find(h => h.level === b.level && h.x === b.x && h.y === b.y);
        if (h) { h.body=b.e; h.open=1; }
        b.e.gdStash=true; b.e0=b.e; b.e=null;
      }
    }
    Object.assign(D.fired, cp.fired); Object.assign(D.unlocked, cp.unlocked); D.reserve = cp.reserve; D.timer = cp.timer ? Object.assign({}, cp.timer) : null; Object.assign(G.stats, cp.stats, { combo: 0 }); G.time = cp.time; D.kills = G.stats.kills;
    HP.settlement?.restore(cp.delivery);
    // Previous builds counted every neutralization as a kill, including nonlethal ones.
    if (cp.stats.knockouts == null) {
      const bodies = cp.contacts?.bodies || [];
      G.stats.knockouts = Math.max(cp.approach?.ko || 0, cp.stats.takedowns || 0, bodies.filter(b => b.gko).length);
      G.stats.lethalKills = Math.max(cp.approach?.lethal || 0, bodies.filter(b => !b.gko).length,
        G.stats.kills - G.stats.knockouts);
      if (G.stats.bodyDiscovered && !G.stats.foundDead && !G.stats.foundKO) {
        const seen = bodies.filter(b => b.found && !b.stash && !b.tuck);
        G.stats.foundDead = seen.some(b => !b.gko);
        G.stats.foundKO = seen.some(b => b.gko);
      }
    }
    if (cp.gen && G.power.gen) G.power.gen.dead = true; G.panels.forEach((q, i) => { if (cp.panels[i]) q.dead = true; }); G.cams.forEach((q, i) => { if (cp.cams[i]) { q.dead = true; q.live = false; } });
    if (D.timer && !G.mission.night) for (const e of G.enemies) if (!e.dead) e.alertTo(p, true);
    if (cp.cut) { D.cut = true; for (const q of G.panels) { q.dead = true; q.known = true; } } if (cp.fleeTag) { const ev = (G.mission.events || []).find(q => q.flee === cp.fleeTag); if (ev) { D.fired.alert = 0; } }
    if (cp.facility) {
      const f = cp.facility;
      G.power.on = f.mains;
      G.power.backup = !f.mains && !!f.backup && !!G.power.gen && !G.power.gen.dead;
      G.power.wait = f.wait;
      G.power.t = f.mains ? 0 : (f.outageTime || 0);
      // Older checkpoints only recorded the authored repair point.
      const box = f.cutBox == null ? G.power.boxes.find(b => b.fix) : G.power.boxes[f.cutBox];
      G.setCutBox(f.mains ? null : (box || null));
      if (!f.mains) G.setMainsLights(false);
      G.sec.strikes = f.strikes;
      G.cams.forEach((c, i) => { c.loop = f.loops[i] || 0; c.live = !c.dead && c.loop <= 0 && G.secPower() && !HP.secroom?.down?.(); });
    }
    if (cp.missionState) G.mission.restoreState?.(cp.missionState);
    HP.restoreBodyChecks?.(cp.bodyChecks);
    G.cp = cp; HP.render.cam.x = p.x; HP.render.cam.y = p.y; HP.render.prevLevel = -1; U.banner('CHECKPOINT', (G.objective() || {}).text || '', '#7fe0a0', 2.4);
  }
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    us0(dt); const D = G.dir, p = G.player, m = G.mission, S = G.stats; if (!D || G.done) return;
    // objectives completing: events, checkpoint, and somebody notices the asset is gone
    for (const o of m.objectives) { if (!G.obj[o.id].done || D.seen[o.id]) continue; D.seen[o.id] = 1;
      for (const ev of (m.events || [])) if (ev.on === 'obj:' + o.id && !D.fired[ev.on]) { D.fired[ev.on] = 1; fire(ev); }
      if (o.kind !== 'zone' && !G.raid) { D.cpT = .6; if (o.kind === 'pickup' && !D.timer) D.resp = { t: 10, pos: { x: o.x, y: o.y, level: o.level } }; } }
    if (G.alert === 3 && !D.fired.alert) { D.fired.alert = 1; for (const ev of (m.events || [])) if (ev.on === 'alert') fire(ev); }
    // a principal who runs keeps running: nothing short of a hand on his collar stops him
    if (D.flee) { const e = D.flee; if (e.dead) D.flee = null; else if (e.state !== 'flee' && !(e.stag > 0) && !e.grabbed && !e.held) e.setState('flee'); }
    if (D.cpT > 0) { D.cpT -= dt; if (D.cpT <= 0 && !p.dead && p.state !== 'dead') snapshot(); }
    if (D.resp) { D.resp.t -= dt; if (D.resp.t <= 0) { const q = D.resp.pos; D.resp = null; let n = 0; const near = G.enemies.filter(e => !e.dead && e.level === q.level && e.state !== 'combat' && e.def.beh !== 'sniper' && !e.grabbed).sort((a, b) => HP.dist(a.x, a.y, q.x, q.y) - HP.dist(b.x, b.y, q.x, q.y)); for (const e of near) { if (n++ >= 3) break; e.alertTo(q, false); }
      if (D.reserve >= 2 && G.power.on && G.alarm.on) { D.reserve -= 2; spawn(['rifle', 'guard'], m.reinforce, q, false); } U.addFeed('RADIO: "Check the asset. Now."', '#ffd060'); HP.audio.play('alert', null, null, .4); } }
    // sweep teams: thin the garrison quietly and fresh men come up to find out why the posts went silent
    const alive = G.enemies.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
    if (!G.raid && G.alarm.on && D.reserve >= 2 && alive < D.n0 * .5 && G.alert < 3 && !D.timer && G.power.on) { D.t += dt; if (D.t > 60) { D.t = 0; D.reserve -= 2; const b = G.bodies.filter(q => q.e && !q.tuck && q.e.level === m.reinforce.level); const to = b.length ? HP.pick(b) : null; spawn(['rifle', 'guard'], m.reinforce, to ? { x: to.x, y: to.y, level: m.reinforce.level } : null, false); for (const e of G.enemies.slice(-2)) e.flash = true; U.addFeed('RADIO: "Sweep team moving in."', '#ffd060'); HP.audio.play('alert', null, null, .35); } }
    // countdowns
    if (D.timer) { D.timer.t -= dt; if (D.timer.t <= 10 && Math.floor(D.timer.t) !== Math.floor(D.timer.t + dt)) HP.audio.play('ui', null, null, .8, 1.6); if (D.timer.t <= 0) { const why = D.timer.fail; D.timer = null; if (why) { F.flash = 1; F.addShake(30); HP.audio.play('explosion', null, null, 1); G.failWhy = why; HP.endMission(false); } } }
    if (m.maxAlarms != null && !D.cut && S.alarms > m.maxAlarms && G.alarm.on && !D.alWarn) { D.alWarn = 1; U.addFeed('ALARM  ten seconds before the call gets out. Cut the last live panel to stop it', '#ff5a40'); }
    if (m.maxAlarms != null && !D.cut && S.alarms > m.maxAlarms && G.alarm.on && G.alarm.t > 10 && G.alarmLive()) { G.failWhy = m.alarmFail || 'The alarm went twice. The targets were evacuated.'; if ((m.objectives || []).some(o => o.kind === 'kill')) U.banner('TARGETS EVACUATED', 'Contract void', '#ff4a3a', 3); else U.banner('CONTRACT VOID', 'Second alarm', '#ff4a3a', 3); HP.endMission(false); }
    // hacking a lock: stay on it, and it is not quiet
    if (D.hack) { const h = D.hack, o = h.o; if (p.level !== o.level || HP.dist(p.x, p.y, o.x, o.y) > 80 || p.state !== 'normal') { D.hack = null; F.text(o.x, o.y - 30, 'HACK LOST', '#ff9040', o.level); }
      else { const need = (HP.profile.cls === 'operator' ? 5 : 8) * HP.M.hack, t0 = h.t; h.t += dt; if (Math.floor(h.t / 1.4) !== Math.floor(t0 / 1.4)) { G.noise(o.x, o.y, o.level, 150, 'impact', p); F.ring(o.x, o.y, 40, '143,208,255', o.level, .4); F.text(o.x, o.y - 30, 'HACK ' + Math.round(h.t / need * 100) + '%', '#8fd0ff', o.level); HP.audio.play('ui', o.x, o.y, .5, 1.3); }
        if (h.t >= need) { D.hack = null; D.unlocked[o.id] = 1; F.text(o.x, o.y - 34, 'LOCK OPEN', '#7fe0a0', o.level, true); HP.audio.play('loot_rare'); HP.addXP(40, 'Lock hacked'); const e = G.enemies.filter(q => !q.dead && q.level === o.level && q.state !== 'combat').sort((a, b) => HP.dist(a.x, a.y, o.x, o.y) - HP.dist(b.x, b.y, o.x, o.y))[0]; if (e) { e.alertTo(o, false); U.addFeed('TRACE: someone is coming to check the lock', '#ffd060'); } } } }
    // the last man of a firefight goes down slowly
    if (S.kills > D.kills) { D.kills = S.kills; D.killAt = G.time; }
    if (D.prevAlert === 3 && G.alert < 3 && G.time - D.killAt < .5) { F.slowmo(.22, .9); F.zoomPunch = .12; } D.prevAlert = G.alert;
    // OVERKILL: a five-kill chain and the magazine stops running dry
    if (S.combo >= HP.M.okNeed && !D.ok) { D.ok = true; p.overkillT = HP.M.okDur; U.banner('OVERKILL', 'Bottomless magazine. They break.', '#ffcf70', 2); F.zoomPunch = .1; for (const e of G.enemies) if (!e.dead && e.level === p.level && e.state === 'combat' && HP.dist(e.x, e.y, p.x, p.y) < 420) e.stagger(.6, Math.atan2(e.y - p.y, e.x - p.x)); }
    if (S.combo === 0) D.ok = false; if (p.overkillT > 0) { p.overkillT -= dt; p.w.ammo = p.w.mag; p.reloadT = 0; }
  };
  HP.Enemy.prototype.s_flee = function (dt, L) {
    const d = this.fleeTo, F = HP.fx; this.flash = false; this.fleeT = (this.fleeT || 0) + dt;
    if (this.fleeT < 5) { this.vx *= .7; this.vy *= .7; this.look(this.aim + Math.sin(this.fleeT * 6) * .08, 4, dt); if (!this.fleeSaid) { this.fleeSaid = 1; F.text(this.x, this.y - 44, 'Get the car! Now!', '#ffd060', this.level, true); } return; }
    // his two closest men go with him: he is never alone on the way to the car
    if (!this.fleeEsc) this.fleeEsc = G.enemies.filter(e => e !== this && !e.dead && e.level === this.level && e.weapon && !e.def.hold && HP.dist(e.x, e.y, this.x, this.y) < 460).sort((a, b) => HP.dist(a.x, a.y, this.x, this.y) - HP.dist(b.x, b.y, this.x, this.y)).slice(0, 2);
    this.fleeEt = (this.fleeEt || 0) - dt; if (this.fleeEt <= 0) { this.fleeEt = 1.4; this.fleeEsc.forEach((e, i) => { if (e.dead || e.state === 'combat' || e.stag > 0) return; const a = this.aim + (i ? 2.4 : -2.4); e.state = 'investigate'; e.st = 0; e.alertPos = { x: this.x + Math.cos(a) * 46, y: this.y + Math.sin(a) * 46, level: this.level }; e.dest = e.alertPos; e.hostileT = 20; e.sus = Math.max(e.sus, .7); e.flash = true; }); }
    if (this.goTo(d, this.def.run * .74, dt, L) || HP.dist(this.x, this.y, d.x, d.y) < 46) {
      this.vx *= .5; this.vy *= .5; const was = this.carT || 0; this.carT = was + dt; const left = Math.ceil(12 - this.carT);
      if (!was) { U.banner((this.name || 'TARGET') + ' IS AT THE CAR', 'Twelve seconds before he is gone', '#ff8040', 2.6); HP.audio.play('alert', null, null, .6); }
      if (Math.floor(was) !== Math.floor(this.carT) && left > 0) F.text(this.x, this.y - 44, String(left), left <= 4 ? '#ff5a40' : '#ffd060', this.level, true);
      if (this.carT >= 12 && !G.done) { G.failWhy = this.fleeFail || 'The target got away.'; U.banner('TARGET LOST', 'Contract void', '#ff4a3a', 3); HP.endMission(false); }
    }
  };
  // a man with holes in him moves like it: he limps, he leaves a trail, and his aim goes
  { const EP = HP.Enemy.prototype, gt0 = EP.goTo; EP.wounded = function () { return !this.def.boss && this.hp < this.maxHp * .4; };
    EP.goTo = function (d, sp, dt, L) { return gt0.call(this, d, this.wounded() ? sp * .6 : sp, dt, L); };
    const up0 = EP.update; EP.update = function (dt) { up0.call(this, dt); if (this.dead || !this.wounded()) return; this.bleedT = (this.bleedT || 0) - dt; if (this.bleedT <= 0 && Math.hypot(this.vx, this.vy) > 20) { this.bleedT = .22; const x = this.x + HP.rand(-5, 5), y = this.y + HP.rand(-5, 5); HP.decal(this.level, d => { d.fillStyle = 'rgba(74,4,10,.55)'; d.beginPath(); d.ellipse(x, y, HP.rand(1.2, 3.2), HP.rand(1, 2.2), HP.rand(0, 3), 0, 7); d.fill(); }); } if (this.spreadMul) this.spreadMul *= 1.5; };
    // a blinded man with a gun in his hand keeps pulling the trigger at where he thinks you were. deaf, too
    const up1 = EP.update; EP.update = function (dt) { up1.call(this, dt); if (this.dead || !(this.blind > 0) || !this.weapon || this.state !== 'combat' || this.stag > 0 || this.level !== G.player.level) return; this.bfT = (this.bfT || 0) - dt; if (this.bfT <= 0) { this.bfT = HP.rand(.3, .65); this.aim += HP.rand(-.8, .8); this.spreadMul = 4; G.fire(this, this.weapon, this.x + Math.cos(this.aim) * 28, this.y + Math.sin(this.aim) * 28, this.aim, .6); this.an.rec.v -= 90; } };
    const hr0 = EP.hear; EP.hear = function (x, y, kind, k, src) { if (this.deafT > G.time && kind !== 'blast') return; return hr0.call(this, x, y, kind, k, src); }; }
  // keycards ride on officers and on the principal: search the body, or shake it out of him
  const PP = HP.Player.prototype, lb0 = PP.lootBody, in0 = PP.interrogate;
  HP.carriesKeycard = e => !!(e.def.officer || e.vip || e.def.boss);
  const key = HP.collectKeycard = (p, e) => { if (p.keycard || !HP.carriesKeycard(e)) return; p.keycard = true; F.text(p.x, p.y - 52, 'KEYCARD', '#8fd0ff', p.level, true); HP.audio.play('loot_rare'); };
  PP.lootBody = function (e) { const r = lb0.call(this, e); key(this, e); return r; };
  PP.interrogate = function (e = this.hostage) { if (!e || e.dead || e.talked) return; in0.call(this, e); G.stats.intel = (G.stats.intel || 0) + 1; if (e) key(this, e); };
  // ---------------- screens ----------------
  HP.opsHTML = () => { const un = HP.unlocked(); return '<div class="sf-grid" style="grid-template-columns:repeat(3,1fr)">' + HP.CAMPAIGN.map((id, i) => { const m = HP.missions[id], open = un.indexOf(id) >= 0, ch = HP.challenges(m), got = ch.filter(q => (P.chal[id] || {})[q.id]).length, b = (P.best || {})[id];
    return `<div class="sf-card${P.mission === id || (!P.mission && i === 0) ? ' on' : open ? ' can' : ' lock'}" data-sf="op:${id}"><b>${i + 1} · ${m.name}</b><em>${m.type}${P.cleared[id] ? ' · cleared' : open ? '' : ' · locked'}</em>${open ? m.brief.split('. ')[0] + '.' : 'Clear the contract before it.'}<br><span style="color:#ffcf70">Challenges ${got}/${ch.length}</span>${b ? ` · <span style="color:#7fd0a0">${b.rating} ${fmt(b.time)}</span>` : ''}</div>`; }).join('') + '</div><p style="max-width:none;font-size:11px;color:#7c8794">Each challenge pays ' + REWARD + ' gold the first time. Contracts unlock in order.</p>'; };
  // a checkpoint reload never leaves an armed, standing guard within five tiles and in sight of the player
  const clearRetry = () => { const p = G.player, L = G.levels[p.level], T = HP.T;
    for (const e of G.enemies) { if (e.dead || e.level !== p.level || e.vip || e.tag || e.gdSurr || e.grabbed || e.def.boss || !e.weapon) continue; if (HP.dist(e.x, e.y, p.x, p.y) >= 5 * T || !L.los(e.x, e.y, p.x, p.y)) continue;
      const at = e.home && HP.dist(e.home.x, e.home.y, p.x, p.y) >= 5 * T ? e.home : e, pos = G.arrivalPoint({ x: at.x, y: at.y, level: e.level }, 6 * T); if (pos) { e.x = pos.x; e.y = pos.y; e.path = null; } } };
  const go1 = HP.go; HP.go = (w) => {
    if (w === 'checkpoint') { const cp = G.cp; if (cp && G.player && G.mission && G.mission.id === HP.profile.mission && (G.player.lsN || G.player.dead)) cp.stats.checkpointDeath = true;
      HP.settlement?.prepareRetry(cp?.delivery);
      G.restoringPosts = !!(cp && cp.posts);
      try { go1('play'); if (cp) { restore(cp); clearRetry(); } } finally { G.restoringPosts = false; } return; }
    go1(w);
    if (w === 'brief') { const m = HP.mission(), i = HP.CAMPAIGN.indexOf(m.id); $('br-act').textContent = 'CONTRACT ' + (i + 1) + ' OF ' + HP.CAMPAIGN.length + ' · ' + (m.type || '') + ' · OPPOSITION: ' + (i < 2 ? 'STREET CREW, NO GRENADES' : i < 4 ? 'TRAINED, FLASH AND FRAG' : 'PROFESSIONAL, FULL KIT'); $('br-obj').innerHTML = m.objectives.map(o => `<li>${o.text}</li>`).join('') + HP.challenges(m).map(q => `<li class="bonus">${(P.chal[m.id] || {})[q.id] ? '✓ ' : ''}${q.text(m)}</li>`).join(''); }
  };
  const res0 = U.results; U.results = (win) => {
    res0(win); const m = G.mission, el = $('res-stats'), cpB = $('res-cp'); if (cpB) cpB.style.display = !win && G.cp ? '' : 'none';
    if (!win) { if (G.cp && G.player.dead) G.cp.stats.checkpointDeath = true; if (G.failWhy) $('res-sub').textContent = G.failWhy; G.failWhy = null; return; }
    P.cleared[m.id] = 1; const mine = P.chal[m.id] || (P.chal[m.id] = {}); let h = '<div style="display:block;grid-column:1/-1;margin-top:8px;border-top:1px solid rgba(255,255,255,.15);border-bottom:0;padding-top:6px;text-align:left;font-size:12px;line-height:1.6">';
    for (const q of HP.challenges(m)) { const ok = q.ok(G.stats, m), fresh = ok && !mine[q.id]; if (fresh) { mine[q.id] = 1; P.gold += REWARD; } h += `<div style="display:block;border:0;padding:0;color:${ok ? '#ffcf70' : '#6b7684'}">${ok ? '◆' : '◇'} ${q.name.toUpperCase()} · ${q.text(m)}${fresh ? ' · +' + REWARD + ' gold' : mine[q.id] && !ok ? ' · done before' : ''}</div>`; }
    const nx = !m.night && !m.afterHours && (HP.pace?.on ? HP.pace.next() : HP.CAMPAIGN[HP.CAMPAIGN.indexOf(m.id) + 1]); if (nx) { h += `<div style="display:block;border:0;padding:0;color:#8fd0ff;margin-top:4px">Next contract: ${HP.missions[nx].name} · ${HP.missions[nx].type}</div>`; P.mission = nx; }
    el.insertAdjacentHTML('beforeend', h + '</div>'); HP.saveProfile();
  };
})();
