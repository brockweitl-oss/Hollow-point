// Tactical layer: utility (frag / flash / smoke), building power, squad coordination, fog of war
'use strict';
(function () {
  const T = HP.T, G = HP.game, F = HP.fx;
  const segDist = (x0, y0, x1, y1, cx, cy) => { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1; let t = ((cx - x0) * dx + (cy - y0) * dy) / l2; t = HP.clamp(t, 0, 1); return Math.hypot(x0 + dx * t - cx, y0 + dy * t - cy); };
  const UT = HP.UTIL = { frag: { name: 'FRAG', fuse: 1.5, col: '255,90,60', r: 175 }, flash: { name: 'FLASH', fuse: 1.15, col: '235,240,255', r: 340 }, smoke: { name: 'SMOKE', fuse: .9, col: '170,180,190', r: 130 }, coin: { name: 'COIN', fuse: 0, col: '255,217,138', r: 230 }, gas: { name: 'SLEEP GAS', fuse: .7, col: '150,230,170', r: 105 } };
  Object.assign(UT, {
    dart: { name: 'SLEEP DART', col: '156,222,182', r: 40 },
    jammer: { name: 'JAMMER', col: '120,196,240', fuse: .75, r: 210 },
    pick: { name: 'LOCKPICK', col: '219,201,141', r: 60 },
    mine: { name: 'TRIPMINE', col: '230,129,99', fuse: .7, r: 85 },
    charge: { name: 'DOOR CHARGE', col: '253,164,98', r: 95 },
  });
  HP.UTIL_ORDER = ['flash', 'frag', 'smoke', 'gas', 'coin', 'dart', 'jammer', 'pick', 'mine', 'charge'];
  const FOGC = '#565c6c';

  G.initTactics = (mission) => {
    G.nades = []; G.smokes = []; G.blasts = []; G.whiteout = 0;
    G.power = { on: true, cutBox: null, backup: false, bt: 0, gen: mission.generator ? Object.assign({ dead: false }, mission.generator) : null, t: 0, fixer: null, tries: 0, prog: 0, wait: 0, boxes: (mission.power || []).map(b => Object.assign({}, b)) };
    G.squad = { t: 0, rot: 0, nadeCd: 7, hidT: 0, campT: 0, camp: null, occ: [], hot: null, resp: 0, respT: -9, n: 0 };
    for (const [lv, tx, ty, r] of (mission.emergency || [])) G.levels[lv].lights.push({ x: tx * T, y: ty * T, r: r * T, color: '#ff2a20', int: .55, on: false, breakable: false, flicker: false, emergency: true, f: 1, level: lv });
    for (const L of G.levels) { L.seen = new Uint8Array(L.w * L.h); L.seenC = document.createElement('canvas'); L.seenC.width = L.w; L.seenC.height = L.h; const c = L.seenC.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, L.w, L.h); L.seenX = c; }
    G.fog = { poly: [], range: 640, x: 0, y: 0 };
  };

  // ---------- sight through smoke ----------
  G.smokeBlocks = (level, x0, y0, x1, y1) => { for (const s of G.smokes) if (s.level === level && s.r > 40 && segDist(x0, y0, x1, y1, s.x, s.y) < s.r * .85) return true; return false; };

  // ---------- fog of war: what the Wraith can actually see ----------
  G.updateFog = (p) => {
    const L = G.levels[p.level], fg = G.fog, N = 150, R = fg.range = L.at(p.x, p.y).outside ? 780 : 640; fg.x = p.x; fg.y = p.y; const poly = fg.poly; poly.length = 0; const seen = L.seen, sx = L.seenX, W = L.w, H = L.h;
    sx.fillStyle = FOGC;
    const mark = (tx, ty) => { if (tx < 0 || ty < 0 || tx >= W || ty >= H) return; const i = ty * W + tx; if (!seen[i]) { seen[i] = 1; sx.fillRect(tx, ty, 1, 1); } };
    mark(Math.floor(p.x / T), Math.floor(p.y / T));
    for (let i = 0; i < N; i++) {
      const a = i / N * HP.TAU; const d = L.ray(p.x, p.y, a, R, (tx, ty) => { mark(tx, ty); return L.blocksSight(tx, ty, false); });
      poly.push(p.x + Math.cos(a) * (d + 10), p.y + Math.sin(a) * (d + 10));
    }
  };
  G.canSeePoint = (p, x, y) => { const d = HP.dist(p.x, p.y, x, y); if (d > G.fog.range) return false; const L = G.levels[p.level], thermal = p === G.player && p.nv && HP.M.eyes === 'thermal' && d < 330; return d < 70 || (L.los(p.x, p.y, x, y) && (thermal || !G.smokeBlocks(p.level, p.x, p.y, x, y))); };   // heat reads through smoke: pop one, switch the monocle on, and you are the only one who can see

  // ---------- thrown utility ----------
  function thrownState(owner, kind, tx, ty) {
    const d = HP.clamp(HP.dist(owner.x, owner.y, tx, ty), 70, 380), a = Math.atan2(ty - owner.y, tx - owner.x), tf = .38 + d / 620, g = 520, z0 = 14;
    return { kind, level: owner.level, x: owner.x + Math.cos(a) * 14, y: owner.y + Math.sin(a) * 14, vx: Math.cos(a) * d / tf, vy: Math.sin(a) * d / tf, z: z0, vz: (.5 * g * tf * tf - z0) / tf, fuse: kind === 'coin' ? tf + .03 : Math.max(UT[kind].fuse, tf + .3), owner, team: owner.team, t: 0, spin: 0 };
  }
  G.throwUtil = (owner, kind, tx, ty) => {
    const L = G.levels[owner.level];
    const refund = message => { owner.util[kind]++; HP.ui.addFeed(message, '#c5cdd8'); };
    if (kind === 'pick') {
      const o = G.objective();
      if (!o?.lock || o.level !== owner.level || G.dir.unlocked[o.id] || HP.dist(owner.x, owner.y, o.x, o.y) > 68) return refund('Use the lockpick beside a locked objective.');
      G.dir.unlocked[o.id] = 1; G.dir.hack = null; HP.audio.play('ui', o.x, o.y, .4); F.text(o.x, o.y - 35, 'LOCK PICKED', '#d8c59a', o.level); return;
    }
    if (kind === 'charge') {
      let best = null, nearest = 95;
      for (const [i, door] of L.doors) {
        const x = i % L.w, y = Math.floor(i / L.w), d = HP.dist(owner.x, owner.y, (x + .5) * T, (y + .5) * T);
        if (!door.breached && d < nearest) { nearest = d; best = { x, y }; }
      }
      if (!best) return refund('Use the door charge beside a door.');
      G.breachDoor(L, best.x, best.y); const x = (best.x + .5) * T, y = (best.y + .5) * T;
      F.ring(x, y, 135, UT.charge.col, L.idx, .4); G.noise(x, y, L.idx, 620, 'blast', owner); HP.audio.play('explosion', x, y, .65); return;
    }
    if (kind === 'dart') {
      const target = G.enemies.filter(e => !e.dead && e.level === owner.level && HP.dist(owner.x, owner.y, e.x, e.y) < 410 && L.los(owner.x, owner.y, e.x, e.y))
        .sort((a, b) => HP.dist(a.x, a.y, tx, ty) - HP.dist(b.x, b.y, tx, ty))[0];
      HP.audio.play('shot_sup', owner.x, owner.y, .3, 1.4);
      if (!target || HP.dist(target.x, target.y, tx, ty) > 55) { F.ring(tx, ty, 12, UT.dart.col, L.idx, .2); return; }
      if (owner === G.player) G.stats.combat = true;
      if (target.def.boss || target.tag || target.def.frontArmor || target.def.shield) target.stagger(.8, null);
      else target.kill({ silent: true, ko: true, ang: target.ang, force: 0 });
      F.ring(target.x, target.y, 22, UT.dart.col, L.idx, .3); return;
    }
    const projectile = thrownState(owner, kind, tx, ty);
    projectile.spin = HP.rand(0, 6);
    G.nades.push(projectile);
    HP.audio.play('whoosh', owner.x, owner.y, .5); if (owner.an && owner.an.sq) owner.an.sq.x = 1.14;
  };
  function detonate(n) {
    const L = G.levels[n.level], p = G.player, x = n.x, y = n.y, lv = n.level, here = p.level === lv;
    if (n.kind === 'jammer') {
      let count = 0; for (const cam of G.cams) if (!cam.dead && cam.level === lv && HP.dist(x, y, cam.x, cam.y) < UT.jammer.r) { cam.loop = Math.max(cam.loop || 0, 18); count++; }
      F.ring(x, y, UT.jammer.r, UT.jammer.col, lv, .65); HP.audio.play('ui', x, y, .7, .7); F.text(x, y - 25, count ? 'CAMERAS JAMMED' : 'NO SIGNAL', '#90d7ff', lv); return;
    }
    if (n.kind === 'frag' || n.kind === 'mine') {
      const R = n.kind === 'mine' ? UT.mine.r : UT.frag.r; HP.audio.play('explosion', x, y, 1) || HP.audio.play('shot_shotgun', x, y, 1); if (here) { F.addShake(16); F.flash = Math.max(F.flash, .55); F.stop(.05); }
      G.blasts.push({ x, y, level: lv, t: 0, life: .42, r: R * .62, col: '255,170,90' }); F.ring(x, y, R, '255,190,120', lv, .45);
      for (let i = 0; i < 26; i++) { const a = HP.rand(0, 7), s = HP.rand(120, 620); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.25, .7), size: HP.rand(1.4, 2.6), color: '255,215,140', layer: 2, kind: 'spark', level: lv, drag: 3 }); }
      for (let i = 0; i < 12; i++) { const a = HP.rand(0, 7), s = HP.rand(20, 150); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.9, 1.9), size: HP.rand(9, 16), color: '70,68,66', layer: 1, kind: 'smoke', level: lv, grow: 26, alpha: .4, drag: 2 }); }
      HP.decal(lv, d => { const gr = d.createRadialGradient(x, y, 4, x, y, 62); gr.addColorStop(0, 'rgba(8,7,6,.75)'); gr.addColorStop(1, 'rgba(8,7,6,0)'); d.fillStyle = gr; d.fillRect(x - 62, y - 62, 124, 124); });
      for (const e of G.enemies) {
        if (e.dead || e.level !== lv) continue; const d = HP.dist(x, y, e.x, e.y); if (d > R || !L.los(x, y, e.x, e.y)) continue; const a = Math.atan2(e.y - y, e.x - x);
        let dmg = 250 * (1 - d / R) + 30; if (e.ducked() && !L.los(x, y, e.x, e.y, true)) dmg *= .35; if (e.def.frontArmor) dmg *= .6;
        if (n.owner === p) G.stats.combat = true;
        e.hp -= dmg; e.an.hurt = .2; F.blood(e.x, e.y, a, lv, 2);
        if (e.hp <= 0) e.kill({ ang: a, force: 420 }); else { e.stagger(1.3, a); if (e.state !== 'combat') e.alertTo({ x, y, level: lv }, true); }
      }
      if (here && !p.dead) { const d = HP.dist(x, y, p.x, p.y); if (d < R && L.los(x, y, p.x, p.y)) { let dmg = 80 * (1 - d / R) + 8; if (p.ducked() && !L.los(x, y, p.x, p.y, true)) dmg *= .3; else if (p.stance === 'prone') dmg *= .6; p.hurtMelee(dmg, Math.atan2(p.y - y, p.x - x)); F.chroma = 1; } }
      for (const l of L.lights) if (l.on && l.breakable && HP.dist(l.x, l.y, x, y) < 150) G.breakLight(l, n.owner);
      const tx0 = Math.floor(x / T), ty0 = Math.floor(y / T); let broke = false;
      for (let ty = ty0 - 2; ty <= ty0 + 2; ty++) for (let tx = tx0 - 2; tx <= tx0 + 2; tx++) if (L.P(tx, ty).glass && HP.dist((tx + .5) * T, (ty + .5) * T, x, y) < 115) { L.set(tx, ty, 'b'); F.glassBreak((tx + .5) * T, (ty + .5) * T, Math.atan2((ty + .5) * T - y, (tx + .5) * T - x), lv); broke = true; }
      if (broke) { HP.audio.play('glass', x, y, 1); G.onTileChange(L, tx0, ty0); }
      G.noise(x, y, lv, 950, 'blast', n.owner);
    } else if (n.kind === 'flash') {
      const R = UT.flash.r; HP.audio.play('flashbang', x, y, 1) || HP.audio.play('shot', x, y, 1); G.blasts.push({ x, y, level: lv, t: 0, life: .3, r: 150, col: '255,255,255' }); F.ring(x, y, R, '255,255,255', lv, .35);
      const exposure = here && L.los(x, y, p.x, p.y) ? Math.max(0, 1 - HP.dist(x, y, p.x, p.y) / R) : 0;
      if (exposure > 0) { F.flash = Math.max(F.flash, exposure); F.addShake(7 * exposure); }
      for (const e of G.enemies) { if (e.dead || e.level !== lv) continue; const d = HP.dist(x, y, e.x, e.y); if (d > R || !L.los(x, y, e.x, e.y)) continue; if (n.owner === p) G.stats.combat = true; const full = Math.cos(HP.angDiff(e.aim, Math.atan2(y - e.y, x - e.x))) > -.15, k = (full ? 1 : .35) * (1 - d / R * .55) * (n.owner === p ? HP.M.flashK : 1); e.blind = Math.max(e.blind || 0, 5 * k); e.deafT = G.time + 3 + 4 * k; e.stagger(full ? 1.2 : .45, Math.atan2(e.y - y, e.x - x)); e.vx *= .2; e.vy *= .2; e.bfT = HP.rand(.5, 1); F.text(e.x, e.y - 40, full ? 'BLINDED' : 'DAZED', '#fff', lv); }   // like a real bang: look at it and you are out of the fight; turn away and you only lose a beat
      if (here && !p.dead) { const d = HP.dist(x, y, p.x, p.y); if (d < R * .8 && L.los(x, y, p.x, p.y)) { const facing = Math.cos(HP.angDiff(p.ang, Math.atan2(y - p.y, x - p.x))) > -.3 ? 1 : .4; G.whiteout = Math.max(G.whiteout, 2.2 * facing * (1 - d / (R * .8)) + .3); } }
      G.noise(x, y, lv, 620, 'blast', n.owner);
    } else if (n.kind === 'gas') {
      // sleep gas: a soft pop and a green cloud. Unarmoured men inside it go down unconscious and nobody hears a thing
      const R = UT.gas.r; HP.audio.play('impact', x, y, .5, .6); F.ring(x, y, R, '150,230,170', lv, .7); G.noise(x, y, lv, 60, 'impact', n.owner);
      for (let i = 0; i < 22; i++) { const a = HP.rand(0, 7), s = HP.rand(10, 70); F.p({ x: x + Math.cos(a) * HP.rand(0, R * .5), y: y + Math.sin(a) * HP.rand(0, R * .5), vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(1.2, 2.6), size: HP.rand(9, 18), color: i % 3 ? '150,230,170' : '210,245,220', layer: 2, kind: 'smoke', level: lv, drag: 2 }); }
      for (const e of G.enemies) { if (e.dead || e.level !== lv) continue; const d = HP.dist(x, y, e.x, e.y); if (d > R || !L.los(x, y, e.x, e.y)) continue;
        if (n.owner === p) G.stats.combat = true;
        if (e.def.boss || e.tag || e.def.frontArmor || e.def.shield) { e.stagger(1.4, null); e.blind = Math.max(e.blind || 0, 2.5); F.text(e.x, e.y - 34, 'COUGHING', '#9fe0b0', lv); } else { e.kill({ silent: true, ko: true, ang: e.ang, force: 0 }); F.text(e.x, e.y - 34, 'ASLEEP', '#9fe0b0', lv, true); } }
    } else if (n.kind === 'coin') {
      // a coin on the floor: every man in earshot turns to look, the nearest walks over
      HP.audio.play('impact', x, y, .7, 1.8); F.ring(x, y, UT.coin.r, '255,217,138', lv, .5); G.noise(x, y, lv, UT.coin.r, 'impact', n.owner);
    } else {
      G.smokes.push({ x, y, level: lv, r: 0, max: UT.smoke.r, t: 0, life: 16 * (n.owner === p ? HP.M.smokeLife : 1), seed: Math.random() * 100 }); HP.audio.play('whoosh', x, y, .8, .5); G.noise(x, y, lv, 160, 'impact', n.owner);
    }
  }
  function blocksThrow(L, x, y, height) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T), tile = L.P(tx, ty);
    return L.blocksShot(tx, ty) || (tile.low && height < 7 && !tile.anchor);
  }
  function advanceThrow(n, L, dt, live) {
    let nx = n.x + n.vx * dt, ny = n.y + n.vy * dt;
    const hitX = blocksThrow(L, nx, n.y, n.z);
    if (hitX) { n.vx *= -.4; nx = n.x; }
    const hitY = blocksThrow(L, nx, ny, n.z);
    if (hitY) { n.vy *= -.4; ny = n.y; }
    if (live && (hitX || hitY)) HP.audio.play('impact', n.x, n.y, .3);
    n.x = nx; n.y = ny; n.vz -= 520 * dt; n.z += n.vz * dt;
    if (n.z <= 0) {
      n.z = 0;
      if (n.vz < -90) {
        n.vz *= -.3; n.vx *= .55; n.vy *= .55;
        if (live) {
          HP.audio.play('impact', n.x, n.y, .35);
          if (n.team === 0) G.noise(n.x, n.y, n.level, 90, 'impact', n.owner);
        }
      } else {
        n.vz = 0;
        const drag = Math.exp(-7 * dt);
        n.vx *= drag; n.vy *= drag;
      }
    }
    return hitX || hitY;
  }
  G.previewThrow = (owner, aim) => {
    if (UT[aim.kind].fuse === undefined) return null;
    const n = thrownState(owner, aim.kind, aim.x, aim.y), L = G.levels[n.level];
    const points = [{ x: n.x, y: n.y - n.z * .7 }];
    let bank = null;
    for (let frame = 1; n.fuse > 0; frame++) {
      n.fuse -= 1 / 60;
      const hit = advanceThrow(n, L, 1 / 60, false);
      if (hit && !bank) bank = { x: n.x, y: n.y - n.z * .7 };
      if (hit || frame % 6 === 0) points.push({ x: n.x, y: n.y - n.z * .7 });
    }
    return { points, bank, x: n.x, y: n.y };
  };
  function updateNades(dt) {
    for (let i = G.nades.length - 1; i >= 0; i--) {
      const n = G.nades[i], L = G.levels[n.level]; n.t += dt; n.fuse -= dt; n.spin += dt * 14;
      advanceThrow(n, L, dt, true);
      if (n.kind === 'mine' && n.fuse <= 0 && !G.enemies.some(e => !e.dead && e.level === n.level && HP.dist(e.x, e.y, n.x, n.y) < 65 && L.los(n.x, n.y, e.x, e.y))) continue;
      if (n.fuse <= 0) { detonate(n); G.nades.splice(i, 1); }
    }
    for (let i = G.smokes.length - 1; i >= 0; i--) { const s = G.smokes[i]; s.t += dt; s.r = s.t < 1.4 ? s.max * HP.ease.outQuad(s.t / 1.4) : s.t > s.life - 3 ? s.max * Math.max(0, (s.life - s.t) / 3) : s.max; if (s.t > s.life) G.smokes.splice(i, 1); }
    for (let i = G.blasts.length - 1; i >= 0; i--) { G.blasts[i].t += dt; if (G.blasts[i].t > G.blasts[i].life) G.blasts.splice(i, 1); }
    G.whiteout = Math.max(0, G.whiteout - dt);
  }

  // ---------- building power ----------
  G.setMainsLights = on => {
    for (const L of G.levels) {
      for (const lamp of L.lights) {
        if (lamp.emergency) lamp.on = !on && !lamp.broken;
        else if (!on && lamp.on) { lamp.on = false; lamp.cut = true; }
        else if (on && lamp.cut) { lamp.cut = false; lamp.on = !lamp.broken; }
      }
      G.bakeLight(L);
    }
  };
  G.setCutBox = box => {
    const P = G.power;
    P.cutBox = box;
    // Authored repair events belong to a particular room, such as the museum plant.
    P.boxes.forEach((b, i) => { b.fix = !!G.mission.power?.[i]?.fix && (!box || b === box); });
  };
  G.cutPower = (by, box = null) => {
    const P = G.power;
    if (!P.on || (by && (!P.boxes.includes(box) || by.level !== box.level || HP.dist(by.x, by.y, box.sx, box.sy) >= 58))) return;
    P.on = false; P.t = 0; P.prog = 0; P.fixer = null; P.wait = 16;
    G.setCutBox(box);
    G.setMainsLights(false);
    const silenced = G.alarm.on && !G.secPower();
    if (silenced) HP.facility.stopSiren();
    HP.audio.play('power_down', null, null, 1); HP.ui.banner('POWER CUT', silenced ? 'Main lights off. Alarm silenced.' : 'Main lights off. Security has lost mains power.', '#8fd0ff', 2.6);
    let said = false; for (const e of G.enemies) { if (e.dead) continue; if (e.weapon && (e.def.light || e.state === 'combat' || e.state === 'search' || G.enemies.indexOf(e) % 3 === 0)) e.flash = true; if (e.state === 'idle' || e.state === 'patrol' || e.state === 'return') { e.sus = Math.max(e.sus, .32); e.pause = Math.max(e.pause, HP.rand(1, 2.2)); e.lookBase = e.aim; if (!said && e.level === G.player.level) { e.say('power'); said = true; } } }
    G.cautionT = Math.max(G.cautionT || 0, 6);
  };
  G.restorePower = box => {
    const P = G.power;
    if (P.on || (P.cutBox && box !== P.cutBox)) return;
    P.on = true; P.fixer = null; P.prog = 0;
    G.setCutBox(null);
    G.setMainsLights(true);
    HP.audio.play('power_up', null, null, .7); HP.ui.banner('POWER RESTORED', '', '#ffd27a', 1.8); if (G.player) F.flash = Math.max(F.flash, .25);
    for (const e of G.enemies) if (!e.dead && !e.torch && e.state !== 'combat' && e.state !== 'search') e.flash = false; P.backup = false; P.bt = 0;
  };
  function updatePower(dt) {
    const P = G.power; if (P.on) return; P.t += dt;
    if (P.fixer && (P.fixer.dead || P.fixer.grabbed || P.fixer.gdSurr || P.fixer.state !== 'fixpower' || (P.cutBox ? P.fixer.fixBox !== P.cutBox : !P.fixer.fixBox?.fix))) { P.fixer = null; P.prog = 0; P.wait = 9; }
    if (!P.fixer) {
      P.wait -= dt; if (P.wait > 0) return; const box = P.cutBox || P.boxes.find(b => b.fix); if (!box) return; let best = null, bd = 1e9;
      const L = G.levels[box.level];
      for (const e of G.enemies) {
        if (e.dead || e.vip || e.grabbed || e.gdSurr || e.level !== box.level || !(e.type === 'guard' || e.type === 'rifle') || e.state === 'combat' || e.state === 'alarmrun' || e.state === 'fixpower' || e.stag > 0) continue;
        const d = HP.dist(e.x, e.y, box.sx, box.sy);
        if (d < bd && L.path(e.x, e.y, box.sx, box.sy, e)) { bd = d; best = e; }
      }
      if (best) { best.setState('fixpower'); best.fixBox = box; best.fixProg = 0; P.prog = 0; best.flash = true; best.say('power', true); P.fixer = best; P.tries++; } P.wait = 8;
    }
  }

  // ---------- squad coordination: who pushes, who holds an angle, who flanks, who throws ----------
  G.stagePoint = (e, pos) => {
    // rank by distance: the two nearest men sweep in, everyone else stops short and covers an approach
    const de = HP.dist(e.x, e.y, pos.x, pos.y); let i = 0; for (const o of G.enemies) if (o !== e && !o.dead && o.level === e.level && o.weapon && (o.state === 'search' || o.state === 'combat') && HP.dist(o.x, o.y, pos.x, pos.y) < de) i++;
    const L = G.levels[e.level];
    if (i < 2) {
      const x = pos.x + HP.rand(-30, 30), y = pos.y + HP.rand(-30, 30);
      if (L.walkable(Math.floor(x/T),Math.floor(y/T),e) && L.los(pos.x,pos.y,x,y) && L.path(e.x,e.y,x,y,e)?.length) return { x,y,delay:i*.6 };
      const route = L.path(e.x,e.y,pos.x,pos.y,e), end = route?.[route.length-1] || e;
      return { x:end.x, y:end.y, delay:i*.6 };
    }
    const path = L.path(e.x, e.y, pos.x, pos.y, e); if (!path || !path.length) return { x: e.x, y: e.y, delay: .5 };
    const stop = Math.min(430, 190 + (i - 2) * 70); if (de <= stop) return { x: e.x, y: e.y, delay: .3 };
    // walk the route back from the contact and stop at the first spot far enough out
    let px = pos.x, py = pos.y; for (let k = path.length - 1; k >= -1; k--) { const q = k >= 0 ? path[k] : e, seg = HP.dist(q.x, q.y, px, py), n = Math.ceil(seg / 40); for (let m = 1; m <= n; m++) { const x = px + (q.x - px) * m / n, y = py + (q.y - py) * m / n; if (HP.dist(x, y, pos.x, pos.y) >= stop && L.walkable(Math.floor(x / T), Math.floor(y / T))) return { x, y, delay: .4 + Math.min(4, i) * .5 }; } px = q.x; py = q.y; }
    return { x: e.x, y: e.y, delay: .5 };
  };
  function updateSquad(dt) {
    const S = G.squad, p = G.player; S.t -= dt; S.nadeCd -= dt; if (S.t > 0) return; S.t = .5;
    // occupancy grids so paths spread out instead of stacking in one doorway
    for (const L of G.levels) { let o = S.occ[L.idx]; if (!o) o = S.occ[L.idx] = new Uint8Array(L.w * L.h); o.fill(0); }
    for (const e of G.enemies) { if (e.dead) continue; const L = G.levels[e.level], o = S.occ[e.level], tx = Math.floor(e.x / T), ty = Math.floor(e.y / T); for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (x >= 0 && y >= 0 && x < L.w && y < L.h) o[y * L.w + x]++; }
    const L = G.levels[p.level], cs = G.enemies.filter(e => !e.dead && e.state === 'combat' && e.level === p.level && e.weapon); S.n = cs.length;
    if (!cs.length) { S.hidT = 0; S.campT = 0; S.hot = null; return; }
    S.hidT = cs.some(e => e.seen) ? 0 : S.hidT + .5;
    if (S.camp && HP.dist(p.x, p.y, S.camp.x, S.camp.y) < 95) S.campT += .5; else { S.camp = { x: p.x, y: p.y }; S.campT = 0; }
    const tgt = G.lkp && G.lkp.level === p.level ? G.lkp : p;
    S.forceT = (S.forceT || 0) - .5; S.stale = cs.some(e => e.seen) ? (S.stale || 0) + .5 : 0;
    { const was = S.pushOk; S.pushOk = p.reloadT > 0 || G.whiteout > .5 || p.hp < p.maxHp * .35 || S.forceT > 0 || S.hidT >= 3 || S.campT >= 7; if (was !== S.pushOk) S.rot = 0; }
    S.rot -= .5;
    if (S.rot <= 0 || cs.some(e => !e.role)) {
      S.rot = HP.rand(4.5, 7); S.flip = !S.flip;
      const tanks = cs.filter(e => (e.def.beh === 'advance' || e.def.beh === 'boss' || e.def.beh === 'rush') || e.def.beh === 'shield'), guns = cs.filter(e => tanks.indexOf(e) < 0 && !e.vip);
      guns.sort((a, b) => HP.dist(a.x, a.y, tgt.x, tgt.y) - HP.dist(b.x, b.y, tgt.x, tgt.y));
      // nobody crosses open ground for free: the squad holds cover and trades fire until there is an opening (you are reloading, blind, hurt, hiding, or a grenade just went in)
      let push = S.pushOk ? Math.max(0, (cs.length >= 5 ? 2 : 1) - tanks.length) : 0; if (cs.length === 1) push = S.pushOk ? 1 : 0;
      const flankOk = guns.length >= 3; let called = false;
      guns.forEach((e, i) => { const old = e.role; e.role = i < push ? 'assault' : flankOk && i === guns.length - 1 ? 'flank' : 'hold'; if (e.role !== old) { e.cov = null; e.thinkT = Math.min(e.thinkT, .25); if (!called && old && e.role !== 'hold') { e.say(e.role === 'flank' ? 'flank' : 'push'); called = true; } } });
      for (const e of cs) if (e.vip) e.role = 'hold';
    }
    // routes the pushers use become "hot": the flanker paths around them
    const hot = S.hot = new Uint8Array(L.w * L.h); S.hotLevel = p.level;
    for (const e of cs) { if (e.role !== 'assault' && e.def.beh !== 'advance' && e.def.beh !== 'shield') continue; const pts = [{ x: e.x, y: e.y }].concat((e.path || []).slice(e.pk || 0)); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.ceil(HP.dist(a.x, a.y, b.x, b.y) / T) + 1; for (let k = 0; k <= n; k++) { const tx = Math.floor((a.x + (b.x - a.x) * k / n) / T), ty = Math.floor((a.y + (b.y - a.y) * k / n) / T); for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (x >= 0 && y >= 0 && x < L.w && y < L.h) hot[y * L.w + x] = 6; } } }
    // flush him out: he is dug in or out of sight -> one man throws, then the push goes
    const tier = G.nadeTier != null ? G.nadeTier : G.tier || 0;   // grenades come with the better-paid crews: none early, flash and frag mid-campaign, smoke to cover a push late
    if (tier >= 2 && S.nadeCd <= 0 && cs.length >= 2 && (S.hidT >= 2.5 || S.campT >= 5 || S.stale >= 9) && !G.nades.some(n => n.team === 1)) {
      let th = null, bd = 1e9; for (const e of cs) { if (!(e.nadeN > 0) || e.stag > 0 || e.throwT > 0 || e.blind > 0) continue; const d = HP.dist(e.x, e.y, tgt.x, tgt.y); if (d < 150 || d > 400) continue; const a = Math.atan2(tgt.y - e.y, tgt.x - e.x); if (L.ray(e.x, e.y, a, d, (tx, ty) => L.blocksShot(tx, ty)) < d - 30) continue; if (d < bd) { bd = d; th = e; } }
      if (th) { th.nadeN--; const smoke = tier >= 4 && S.stale >= 9 && Math.random() < .6; th.throwKind = smoke ? 'smoke' : th.def.shield || Math.random() < .5 ? 'flash' : 'frag'; th.throwT = .55; th.throwAt = smoke ? { x: th.x + (tgt.x - th.x) * .62, y: th.y + (tgt.y - th.y) * .62 } : { x: tgt.x, y: tgt.y }; th.say(th.throwKind === 'frag' ? 'frag' : 'flashb', true); S.nadeCd = tier >= 4 ? HP.rand(7, 11) : HP.rand(12, 17); S.forceT = smoke ? 9 : 5; S.stale = 0; S.rot = Math.min(S.rot, 1.2); }
      else S.nadeCd = 2;
    }
  }
  // ---------- raid: timed waves through the doors ----------
  function updateRaid(dt) {
    const R = G.raid; if (!R || G.done) return; const p = G.player, M = G.mission.raid, o = G.mission.objectives[0];
    const alive = G.enemies.filter(e => !e.dead && !e.gdSurr).length;
    if (R.wave > 0 && alive > 0) { R.nag -= dt; if (R.nag <= 0) { R.nag = 7; for (const e of G.enemies) if (!e.dead && !e.gdSurr && !e.grabbed && (alive <= 2 || e.state !== 'combat')) {
        e.alertTo(p, true);
        if (alive <= 2 && !G.levels[e.level].los(e.x, e.y, p.x, p.y)) { e.dest = { x: p.x, y: p.y }; e.path = null; e.delayT = 0; }
      } }
      // stragglers: nobody has gone down for a while, so whoever is left comes to the player. A man with no route (wedged, wrong floor,
      // sealed room) is brought back in through a door he can walk from.
      if (R.aliveN !== alive) { R.aliveN = alive; R.stall = 0; R.stallAt = 0; } else R.stall = (R.stall || 0) + dt;
      if (R.stall > 20 && R.stall - (R.stallAt || 0) > 5) { R.stallAt = R.stall;
        for (const e of G.enemies) { if (e.dead || e.gdSurr || e.grabbed) continue; const L = G.levels[e.level], lost = e.level !== p.level || !L.walkable(Math.floor(e.x / T), Math.floor(e.y / T)) || !(L.path(e.x, e.y, p.x, p.y, null) || []).length;
          if (lost && HP.dist(e.x, e.y, p.x, p.y) > 2 * T) { let sp = null; for (const q of M.spawns.slice().sort((a, b) => HP.dist(b.x, b.y, p.x, p.y) - HP.dist(a.x, a.y, p.x, p.y))) if ((sp = G.arrivalPoint({ ...q, level: p.level }))) break; sp = sp || G.arrivalPoint({ x: p.x, y: p.y, level: p.level }, 5 * T); if (sp) { e.x = sp.x; e.y = sp.y; e.level = sp.level; e.path = null; } }
          e.alertTo(p, true); if (e.state !== 'combat' || !G.levels[e.level].los(e.x, e.y, p.x, p.y)) { e.dest = { x: p.x, y: p.y }; e.path = null; e.delayT = 0; } } }
      o.text = 'Wave ' + R.wave + ' of ' + M.waves.length + ' · ' + alive + ' left'; return; }
    if (R.wave >= M.waves.length) { if (!G.obj.waves.done) { G.obj.waves.done = true; HP.ui.banner('LOCKDOWN BROKEN', (G.objective() || {}).text || '', '#7fe0a0', 3); HP.addXP(400, 'Raid cleared'); p.coins += 150; } return; }
    if (R.t === 0 && R.wave > 0) { HP.addXP(60 + R.wave * 30, 'Wave ' + R.wave + ' cleared'); p.coins += 20 + R.wave * 10; const c = M.supply; G.spawnPickup('ammo', 0, c.x - 26, c.y); G.spawnPickup('medkit', 0, c.x + 26, c.y); G.spawnPickup('util', 0, c.x, c.y + 28, HP.pick(['frag', 'flash', 'smoke'])); HP.ui.banner('WAVE ' + R.wave + ' CLEARED', 'Supplies dropped in the bay', '#cfd8e2', 2.2); }
    R.t += dt; o.text = 'Next wave in ' + Math.max(0, Math.ceil((R.wave === 0 ? 4 : M.gap) - R.t));
    if (R.t >= (R.wave === 0 ? 4 : M.gap)) {
      const types = M.waves[R.wave]; R.wave++; R.t = 0; R.nag = 3; let i = 0;
      for (const t of types) { const entry = M.spawns[(i + R.wave) % M.spawns.length]; const sp = G.arrivalPoint({ ...entry, level: 0 }) || G.arrivalPoint({ ...M.supply, level: 0 }, 2 * T); if (!sp) continue; const e = new HP.Enemy(t, 0, sp.x, sp.y, null, { reinforce: 1, name: t === 'boss' ? 'THE WARDEN' : undefined }); G.enemies.push(e); e.alertTo({ x: p.x, y: p.y, level: 0 }, true); e.delayT = i * .35; i++; }
      HP.ui.banner('WAVE ' + R.wave, R.wave === M.waves.length ? 'Final wave' : types.length + ' hostiles inbound', '#ff8040', 2); HP.audio.play('alert');
    }
  }
  G.updateTactics = (dt) => { G.cmd = false; for (const e of G.enemies) if (e.def.officer && !e.dead && e.state === 'combat') { G.cmd = true; break; } updateNades(dt); updatePower(dt); updateSquad(dt); updateRaid(dt); };

  // ---------- drawing ----------
  G.drawTacGround = (c, level, t) => {
    for (const n of G.nades) {
      if (n.level !== level) continue;
      if (n.kind === 'frag') { const k = Math.max(0, n.fuse) / UT.frag.fuse, bl = Math.sin(t * (14 + (1 - k) * 30)) > 0; c.strokeStyle = `rgba(255,70,50,${bl ? .55 : .25})`; c.lineWidth = 1.5; c.setLineDash([7, 6]); c.beginPath(); c.arc(n.x, n.y, UT.frag.r * (.35 + .65 * (1 - k)), 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(255,60,40,.06)'; c.beginPath(); c.arc(n.x, n.y, UT.frag.r, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(n.x + 2 + n.z * .25, n.y + 3 + n.z * .6, 5, 3.4, 0, 0, 7); c.fill();
      c.save(); c.translate(n.x, n.y - n.z * .7); c.rotate(n.spin); c.fillStyle = n.kind === 'frag' ? '#2c3a26' : n.kind === 'flash' ? '#c9ced6' : '#5d6670'; c.fillRect(-3.4, -4.6, 6.8, 9.2); c.fillStyle = '#16181b'; c.fillRect(-2.2, -6.4, 4.4, 2.2); c.fillStyle = `rgb(${UT[n.kind].col})`; c.fillRect(-3.4, -.8, 6.8, 1.6); c.restore();
    }
  };
  G.drawTacAir = (c, level, t) => {
    for (const s of G.smokes) {
      if (s.level !== level || s.r < 2) continue; const fade = Math.min(1, (s.life - s.t) / 3);
      // Low, broad folds establish the obscured area; smaller lit crowns drift above them.
      const spin = s.seed + t * .05;
      F.drawSmokePuff(c, s.x, s.y, s.r * 1.18, spin, '106,115,128', .92 * fade);
      for (let i = 0; i < 8; i++) {
        const a = spin + i * 2.4 + Math.sin(t * .25 + i) * .18;
        const rr = s.r * (.3 + (i % 4) * .095);
        const x = s.x + Math.cos(a) * rr, y = s.y + Math.sin(a) * rr * .94;
        F.drawSmokePuff(c, x, y, s.r * (.7 + (i % 3) * .075), a + s.seed,
          i % 2 ? '162,171,181' : '188,195,202', .66 * fade);
      }
    }
  };
  G.drawTacGlow = (c, level, t) => {
    for (const b of G.blasts) { if (b.level !== level) continue; const k = b.t / b.life, r = b.r * (.35 + .65 * HP.ease.outQuad(k)); const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, r); g.addColorStop(0, `rgba(255,255,240,${1 - k})`); g.addColorStop(.4, `rgba(${b.col},${(1 - k) * .8})`); g.addColorStop(1, `rgba(${b.col},0)`); c.fillStyle = g; c.fillRect(b.x - r, b.y - r, r * 2, r * 2); }
    for (const n of G.nades) { if (n.level !== level) continue; const bl = Math.sin(t * 22) > .2; if (bl) { c.fillStyle = `rgba(${UT[n.kind].col},.9)`; c.beginPath(); c.arc(n.x, n.y - n.z * .7, 2.2, 0, 7); c.fill(); } }
    // smoke stays faintly readable in the dark
    for (const s of G.smokes) { if (s.level !== level || s.r < 2) continue; const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 1.1); g.addColorStop(0, 'rgba(150,160,175,.12)'); g.addColorStop(1, 'rgba(150,160,175,0)'); c.fillStyle = g; c.fillRect(s.x - s.r * 1.1, s.y - s.r * 1.1, s.r * 2.2, s.r * 2.2); }
  };
})();
