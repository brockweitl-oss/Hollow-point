// World state: levels, baked lights + shadows, bullets, noise, doors, pickups, alarm
'use strict';
(function () {
  const T = HP.T;
  const G = HP.game = {};
  HP.WEAPONS = {
    pistol: { name: 'P-9 Suppressed', kind: 'pistol', dmg: 34, rof: 4.2, mag: 12, reload: 1.15, spread: .035, range: 520, noise: 150, suppressed: 1, speed: 2100, snd: 'shot_sup', crit: .22, up: 'pistol' },
    smg: { name: 'Viper SMG', kind: 'smg', dmg: 17, rof: 12, mag: 30, reload: 1.7, spread: .095, range: 430, noise: 620, speed: 1900, snd: 'shot_smg', crit: .08, up: 'smg' },
    shotgun: { name: 'Breacher 12', kind: 'shotgun', dmg: 13, pellets: 8, rof: 1.25, mag: 6, reload: 2.3, spread: .2, range: 290, noise: 850, speed: 1700, snd: 'shot_shotgun', crit: .05, big: 1.6, knock: 260, up: 'shotgun', shell: 3.4, shellColor: '170,40,40' },
    stiletto: { name: 'Stiletto .22', kind: 'pistol', dmg: 24, rof: 6.5, mag: 15, reload: 1.05, spread: .03, range: 480, noise: 110, suppressed: 1, speed: 2000, snd: 'shot_sup', crit: .3, up: 'pistol' },
    pdw: { name: 'Hush PDW', kind: 'smg', dmg: 14, rof: 13, mag: 25, reload: 1.6, spread: .085, range: 400, noise: 190, suppressed: 1, speed: 1900, snd: 'shot_sup', crit: .08, up: 'smg' },
    auto12: { name: 'Riot 12 Auto', kind: 'shotgun', dmg: 10, pellets: 7, rof: 3, mag: 8, reload: 2.6, spread: .24, range: 260, noise: 850, speed: 1700, snd: 'shot_shotgun', crit: .04, big: 1.4, knock: 200, up: 'shotgun', shell: 3.4, shellColor: '170,40,40' },
    dmr: { name: 'Longbow DMR', kind: 'rifle', dmg: 62, rof: 2.4, mag: 10, reload: 2.1, spread: .015, range: 820, noise: 820, speed: 2800, snd: 'shot_rifle', crit: .28, big: 1.5, up: 'rifle' },
    rifle: { name: 'KR-7 Carbine', kind: 'rifle', dmg: 27, rof: 8.5, mag: 30, reload: 1.9, spread: .05, range: 660, noise: 780, speed: 2400, snd: 'shot_rifle', crit: .12, big: 1.2, up: 'rifle' },
  };
  HP.RARITY = [
    { n: 'Standard', c: '#b9c0c8', m: 1 }, { n: 'Tuned', c: '#4fd08a', m: 1.12 }, { n: 'Custom', c: '#4aa8ff', m: 1.26 }, { n: 'Black Label', c: '#b56bff', m: 1.42 }, { n: 'Sanctum', c: '#ffb23a', m: 1.65 },
  ];
  HP.AFFIX = {
    'Extended Mag': x => { x.mag = Math.round(x.mag * 1.4); }, 'Match Barrel': x => { x.spread *= .6; }, 'Quick Hands': x => { x.reload *= .7; }, 'Hollow Points': x => { x.crit += .12; },
    'Whisper Kit': x => { x.noise *= .45; if (x.noise < 200) x.suppressed = 1; }, 'Overpressure': x => { x.dmg = Math.round(x.dmg * 1.12); }, 'Long Barrel': x => { x.range *= 1.3; }, 'Hair Trigger': x => { x.rof *= 1.15; },
  };
  HP.VARIANT = { pistol: ['pistol', 'stiletto'], smg: ['smg', 'smg', 'pdw'], shotgun: ['shotgun', 'shotgun', 'auto12'], rifle: ['rifle', 'rifle', 'dmr'] };
  // affix: undefined = roll one (tier 1+), null = none, string = that one
  HP.makeWeapon = (id, rar, affix) => {
    const b = HP.WEAPONS[id], r = HP.RARITY[rar || 0]; const w = Object.assign({}, b, { id, rar: rar || 0 });
    w.dmg = Math.round(b.dmg * r.m); w.affix = null;
    if (affix === undefined && rar >= 1) affix = HP.pick(Object.keys(HP.AFFIX));
    if (affix && HP.AFFIX[affix]) { w.affix = affix; HP.AFFIX[affix](w); }
    w.ammo = w.mag; w.reserve = w.mag * 3;
    return w;
  };
  HP.TORCH_R = 470; HP.TORCH_A = .4;
  let decals = [];
  HP.decal = (level, fn) => { const d = decals[level]; if (d) { fn(d.ctx); d.dirty = true; } };
  G.start = (mission) => {
    HP.render.prevLevel = -1; HP.render.blend = 0; HP.render.blendLevel = null;
    
    G.mission = mission; G.time = 0; G.levels = mission.levels.map((rows, i) => new HP.Level(rows, i));
    G.enemies = []; G.bullets = []; G.pickups = []; G.noises = []; G.bodies = []; G.marks = []; G.ropes = [];
    G.alarm = { on: false, t: 0, runner: null, reinforced: false, count: 0 }; G.alert = 0; // 0 calm 1 suspicious 2 searching 3 combat
    G.lkp = null; G.combatT = 0; G.seenT = 99; G.cautionT = 0;
    G.stats = { combat: false, closeGunKills: 0, knockouts: 0, lethalKills: 0, kills: 0, headshots: 0, takedowns: 0, finishers: 0, spotted: 0, alarms: 0, shots: 0, hits: 0, time: 0, combo: 0, bestCombo: 0, loot: 0, vipKilled: false };
    G.obj = {}; G.done = false; G.result = null; G.xp = 0;
    decals = G.levels.map(l => { const c = document.createElement('canvas'); c.width = l.pw; c.height = l.ph; return { c, ctx: c.getContext('2d'), dirty: true }; }); G.decals = decals;
    // props stamp + list
    for (const [lv, key, tx, ty, w, h, rot, stashLabel] of mission.props) G.levels[lv].props.push({ key, tx, ty, w, h, rot, stashLabel });
    G.decor = mission.decor || [];
    // lights
    for (const [lv, tx, ty, r, color, int, brk, fl, beat] of mission.lights) G.levels[lv].lights.push({ x: tx * T, y: ty * T, r: r * T, color, int, on: true, breakable: !!brk, flicker: !!fl, f: 1, level: lv, beat: beat || 0 });
    G.initTactics(mission); G.raid = mission.raid ? { wave: 0, t: 0, nag: 0 } : null; G.cmd = false; G.initSecurity(mission);
    for (const l of G.levels) G.bakeLight(l);
    G.anchors = mission.anchors.map(a => Object.assign({}, a, { x: (a.tx + .5) * T, y: (a.ty + .5) * T, used: false }));
    // actors
    G.player = new HP.Player(mission.start);
    for (const [lv, type, tx, ty, patrol, opts] of mission.enemies) G.enemies.push(new HP.Enemy(type, lv, (tx + .5) * T, (ty + .5) * T, patrol, opts || {}));
    { const A = HP.anim, own = () => G.player.weapons.filter(Boolean).map(w => w.up); const W = ['pistol', 'smg', 'shotgun', 'rifle'];
      A.preload('hero', k => { const w = W.find(n => k.indexOf(n) >= 0); return !w || own().indexOf(w) >= 0; }); const used = {}; for (const e of G.enemies) used[e.spr] = 1; for (const t of mission.reinforce.squad) used[HP.ENEMY[t].spr || t] = 1; for (const ch in used) A.preload(ch); }
    for (const o of mission.objectives) G.obj[o.id] = { done: false, def: o };
    for (const b of mission.bonus) G.obj[b.id] = { done: false, bonus: true, def: b };
    if (mission.pickups) { for (const [k, lv, tx, ty, d] of mission.pickups) G.spawnPickup(k, lv, tx * T, ty * T, k === 'weapon' ? HP.makeWeapon(d[0], d[1]) : d); } else {
    // some loot lying around
    G.spawnPickup('medkit', 0, 33 * T, 13 * T); G.spawnPickup('ammo', 0, 30.5 * T, 6.5 * T); G.spawnPickup('weapon', 0, 32.5 * T, 6.4 * T, HP.makeWeapon('shotgun', 2));
    G.spawnPickup('ammo', 1, 9.5 * T, 13.5 * T); G.spawnPickup('util', 0, 29 * T, 8.6 * T, 'frag'); G.spawnPickup('util', 1, 24.5 * T, 5.6 * T, 'smoke'); G.spawnPickup('util', 0, 34 * T, 24 * T, 'flash'); G.spawnPickup('medkit', 0, 5 * T, 24.5 * T); G.spawnPickup('weapon', 0, 14 * T, 11.5 * T, HP.makeWeapon('smg', 1));
    }
  };
  // ---------- lighting ----------
  // each light gets a shadow-cast polygon (rays vs walls); baked into a half-res lightmap per level
  const LS = HP.LIGHT_SCALE = .25;
  G.bakeLight = (L) => {
    if (!L.lightC) { L.lightC = document.createElement('canvas'); L.lightC.width = Math.ceil(L.pw * LS); L.lightC.height = Math.ceil(L.ph * LS); }
    const c = L.lightC.getContext('2d'); c.globalCompositeOperation = 'source-over';
    const amb = G.mission.ambient; const out = (G.mission.outMul || [1, 1.5])[L.idx] || 1;
    c.fillStyle = `rgb(${amb[0] * 255 * out | 0},${amb[1] * 255 * out | 0},${amb[2] * 255 * out | 0})`; c.fillRect(0, 0, L.lightC.width, L.lightC.height);
    L.light.fill(0);
    c.globalCompositeOperation = 'lighter';
    for (const l of L.lights) {
      if (!l.on) continue;
      if (!l.poly) { l.poly = []; const N = 120; for (let i = 0; i < N; i++) { const a = i / N * HP.TAU; const d = L.ray(l.x, l.y, a, l.r, (tx, ty) => L.blocksSight(tx, ty, false)); l.poly.push(Math.cos(a) * (d + 5), Math.sin(a) * (d + 5)); } }
      c.save(); c.scale(LS, LS); c.beginPath(); for (let i = 0; i < l.poly.length; i += 2) { const x = l.x + l.poly[i], y = l.y + l.poly[i + 1]; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.clip();
      const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); const col = l.color;
      g.addColorStop(0, hexA(col, l.int)); g.addColorStop(.35, hexA(col, l.int * .55)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); c.restore();
      // gameplay light level per tile
      const r = Math.ceil(l.r / T), cx = Math.floor(l.x / T), cy = Math.floor(l.y / T);
      for (let ty = cy - r; ty <= cy + r; ty++) for (let tx = cx - r; tx <= cx + r; tx++) {
        if (tx < 0 || ty < 0 || tx >= L.w || ty >= L.h) continue; const px = (tx + .5) * T, py = (ty + .5) * T, d = Math.hypot(px - l.x, py - l.y); if (d > l.r) continue;
        if (!L.los(l.x, l.y, px, py)) continue; const v = l.int * Math.pow(1 - d / l.r, 1.2); const i = ty * L.w + tx; L.light[i] = Math.min(1, L.light[i] + v);
      }
    }
    c.globalCompositeOperation = 'source-over';
  };
  function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
  HP.hexA = hexA;
  G.lightAt = (level, x, y) => {
    const L = G.levels[level]; const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= L.w || ty >= L.h) return 0;
    let v = L.light[ty * L.w + tx] + ((G.mission.visAdd || [.04, .1])[level] || .04);
    // enemy flashlights
    for (const e of G.enemies) { if (e.dead || !e.flash || e.level !== level) continue; const d = HP.dist(e.x, e.y, x, y); if (d < HP.TORCH_R && Math.abs(HP.angDiff(e.aim, Math.atan2(y - e.y, x - e.x))) < HP.TORCH_A && L.los(e.x, e.y, x, y)) v += .95 * (1 - d / HP.TORCH_R); }
    if (HP.fx.flash > .2) v += .4;
    return Math.min(1, v);
  };
  G.breakLight = (l, by) => {
    if (!l.on || !l.breakable) return; l.on = false; l.broken = true; G.bakeLight(G.levels[l.level]);
    HP.fx.glassBreak(l.x, l.y, 0, l.level); HP.audio.play('light', l.x, l.y, .8);
    for (let i = 0; i < 10; i++) { const a = HP.rand(0, 7), s = HP.rand(50, 260); HP.fx.p({ x: l.x, y: l.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.2, .5), size: 1.6, color: '255,230,160', layer: 2, kind: 'spark', level: l.level, drag: 4 }); }
    G.noise(l.x, l.y, l.level, 260, 'light', by);
  };
  // ---------- noise ----------
  G.noise = (x, y, level, radius, kind, src) => {
    if (src && src === G.player && kind === 'step') radius *= HP.M.stepNoise;
    if (radius <= 0) return; const L = G.levels[level];
    if (G.mission.rain && L.at(x, y).outside) radius *= .65; // rain masks sound
    if (G.thunderT > 0 && kind !== 'blast' && kind !== 'shout') radius *= .45;   // so does thunder, for a second or two
    G.noises.push({ x, y, level, r: radius, t: 0, kind, mine: src === G.player });
    for (const e of G.enemies) { if (e.dead || e.level !== level || e === src) continue; let d = HP.dist(e.x, e.y, x, y); if (!L.los(x, y, e.x, e.y)) d *= 1.45; if (d < radius) e.hear(x, y, kind, 1 - d / radius, src); }
  };
  // ---------- bullets ----------
  G.breachDoor = (L, tx, ty) => {
    const door = L.doors.get(ty * L.w + tx);
    if (!door || door.breached) return false;
    door.open = 1; door.breached = true;
    const x = (tx + .5) * T, y = (ty + .5) * T;
    HP.fx.impact(x, y, 0, L.idx, 'wood'); HP.fx.dust(x, y, L.idx, 6);
    HP.audio.play('door', x, y, .9, .68); for (const l of L.lights) l.poly = null; G.bakeLight(L); return true;
  };
  G.shotSpread = (owner, w) => {
    const scale = owner === G.player ? owner.shotSpreadScale(w) : (owner.spreadMul || 1);
    return w.spread * scale * (1 + (owner.bloom || 0));
  };
  G.fire = (owner, w, x, y, ang, dmgMul) => {
    if (owner.team !== G.player.team && owner.level === G.player.level) G.stats.combat = true;
    if (owner && owner.an) owner.an.fireAt = G.time;
    const n = w.pellets || 1, spread = G.shotSpread(owner, w);
    for (let i = 0; i < n; i++) {
      const a = ang + (Math.random() - .5) * 2 * spread;
      G.bullets.push({ x, y, px: x, py: y, gunX: owner.x, gunY: owner.y, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, level: owner.level, dmg: w.dmg * (dmgMul || 1), owner, team: owner.team, w, dist: 0, max: w.range * 1.5, crit: owner.forceCrit || Math.random() < (w.crit || 0) + (owner.critBonus || 0), a });
    }
    if (owner === G.player) owner.bloom = Math.min(1.8, (owner.bloom || 0) + (w.kind === 'smg' ? .14 : w.kind === 'rifle' ? (w.rof > 4 ? .2 : .55) : w.kind === 'shotgun' ? .6 : .32) * (w.bloomK || 1));   // recoil builds: the first round goes where you look, the tenth does not
    HP.fx.muzzle(x, y, ang, owner.level, w);
    HP.audio.play(w.snd, x, y, owner.team === 0 ? .9 : .7);
    G.noise(x, y, owner.level, w.noise, 'shot', owner);
  };
  function segCircle(x0, y0, x1, y1, cx, cy, r) {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1; let t = ((cx - x0) * dx + (cy - y0) * dy) / l2; t = HP.clamp(t, 0, 1);
    const px = x0 + dx * t, py = y0 + dy * t; return Math.hypot(px - cx, py - cy) < r ? t : -1;
  }
  G.updateBullets = (dt) => {
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i], L = G.levels[b.level]; let dead = false;
      const dts = b.team === 0 ? dt : dt; // (player bullets are not slowed more than the world)
      b.px = b.x; b.py = b.y; const nx = b.x + b.vx * dts, ny = b.y + b.vy * dts; const stepD = Math.hypot(nx - b.x, ny - b.y);
      // walls / glass
      let hitD = L.ray(b.x, b.y, b.a, stepD, (tx, ty) => {
        const p = L.P(tx, ty);
        if (p.glass) { L.set(tx, ty, 'b'); G.onTileChange(L, tx, ty); HP.fx.glassBreak((tx + .5) * T, (ty + .5) * T, b.a, b.level); HP.audio.play('glass', (tx + .5) * T, (ty + .5) * T, 1); G.noise((tx + .5) * T, (ty + .5) * T, b.level, 520, 'glass', b.owner); b.dmg *= .8; return false; }
        if (L.blocksShot(tx, ty)) { // a rifle round goes through one closed door and keeps most of what it had
          if (p.door && b.team === 0 && b.w.kind === 'shotgun' && b.dist < 3 * T && G.breachDoor(L, tx, ty)) return true;
          if (p.door && (b.w.kind === 'rifle' || b.w.ap) && !b.w.hollow && !b.pen) { b.pen = 1; b.dmg *= .6; const dx = (tx + .5) * T, dy = (ty + .5) * T; HP.fx.impact(dx, dy, b.a + Math.PI, b.level, 'wood'); HP.fx.impact(dx, dy, b.a, b.level, 'wood'); HP.audio.play('impact', dx, dy, .8); return false; }
          return true; }
        return false;
      });
      let ex = b.x + Math.cos(b.a) * hitD, ey = b.y + Math.sin(b.a) * hitD; const wallHit = hitD < stepD - .01;
      // Touch rounds can damage only the lamp or camera selected by a direct tap.
      const fixture = b.touchShot && b.lightTarget;
      if (fixture && !fixture.dead && fixture.level === b.level && G.cams.includes(fixture) &&
          segCircle(b.x, b.y, ex, ey, fixture.x, fixture.y, 13) >= 0) {
        G.killCam(fixture, b.owner);
        dead = true;
      }
      for (const l of L.lights) if (l.on && l.breakable && segCircle(b.x, b.y, ex, ey, l.x, l.y, 11) >= 0 && (b.lightTarget === l || !b.touchShot && (b.team !== 0 || Math.random() < .5))) { G.breakLight(l, b.owner); if (b.lightTarget === l) { dead = true; } }
      // actors
      let best = null, bt = 2;
      const targets = b.team === 0 ? G.enemies : [G.player];
      for (const e of targets) {
        if (e.dead || e.level !== b.level || e.invuln > 0 || e === b.skip) continue;
        const t = segCircle(b.x, b.y, ex, ey, e.x, e.y, e.hitR || e.r); if (t >= 0 && t < bt) {
          // cover: low obstacle between shooter and a ducked target blocks the round
          // tucked into cover: anything fired from in front of it hits the cover, not him. Only a flank gets through
          if (e === G.player && e.cover && !e.cover.go && e.peekT <= 0 && e.state === 'normal' && b.owner) { const ox = b.owner.x - e.x, oy = b.owner.y - e.y, od = Math.hypot(ox, oy) || 1; if (-(ox * e.cover.nx + oy * e.cover.ny) / od > .34) { const cx = e.x - e.cover.nx * (e.r + 3) + (Math.random() - .5) * 20 * e.cover.ny, cy = e.y - e.cover.ny * (e.r + 3) + (Math.random() - .5) * 20 * e.cover.nx; HP.fx.impact(cx, cy, b.a, b.level, 'stone'); HP.audio.play('impact', cx, cy, .6); e.nearMiss(); dead = true; best = null; break; } }
          if (e.ducked && e.ducked()) { const sx = b.owner.x, sy = b.owner.y; if (!L.los(sx, sy, e.x, e.y, true)) { const cx = e.x - Math.cos(b.a) * 22, cy = e.y - Math.sin(b.a) * 22; HP.fx.impact(cx, cy, b.a, b.level, 'stone'); HP.audio.play('impact', cx, cy, .6); if (e === G.player) e.nearMiss(); dead = true; best = null; break; } }
          if (e.stance === 'prone' && b.dist + stepD * t > 170 && Math.random() < .45) continue; // low profile
          bt = t; best = e;
        }
      }
      if (best && !dead) {
        const hx = b.x + (ex - b.x) * bt, hy = b.y + (ey - b.y) * bt; { const fr = (b.dist + stepD * bt) / (b.w.range || 500); if (fr > .65) b.dmg *= Math.max(.45, 1 - (fr - .65) * .7); } best.hit(b, hx, hy); dead = true; if (b.w.pierce && (b.prcN = (b.prcN || 0) + 1) <= b.w.pierce) { dead = false; b.skip = best; b.dmg *= .7; }
        HP.fx.tracer(b.sx || b.x, b.sy || b.y, hx, hy, b.level, b.team === 0 ? '255,235,190' : '255,120,100');
      } else if (wallHit && !dead) {
        HP.fx.impact(ex, ey, b.a, b.level, 'stone'); HP.audio.play('impact', ex, ey, .5); dead = true;
        // near miss feedback for the player
      }
      if (!dead) {
        if (b.team !== 0) { const p = G.player; if (p.level === b.level && segCircle(b.x, b.y, ex, ey, p.x, p.y, 34) >= 0) p.nearMiss(); }
        else for (const e of G.enemies) if (!e.dead && e.level === b.level && e.state === 'combat' && e.suppress && segCircle(b.x, b.y, ex, ey, e.x, e.y, 30) >= 0) e.suppress(1);
        b.x = nx; b.y = ny; b.dist += stepD; if (b.dist > b.max || L.at(b.x, b.y).void && b.dist > 900) dead = true;
      }
      if (dead) { G.bullets[i] = G.bullets[G.bullets.length - 1]; G.bullets.pop(); }
    }
  };
  G.onTileChange = (L, tx, ty) => { L.redraw = L.redraw || []; L.redraw.push([tx, ty]); for (const l of L.lights) l.poly = null; G.bakeLight(L); };
  // ---------- doors ----------
  G.updateDoors = (dt) => {
    const all = [G.player, ...G.enemies];
    for (const L of G.levels) for (const [i, d] of L.doors) {
      if (d.breached) { d.open = 1; continue; }
      const tx = i % L.w, ty = (i / L.w) | 0, cx = (tx + .5) * T, cy = (ty + .5) * T; let near = false;
      for (const a of all) if (!a.dead && a.level === L.idx && HP.dist(a.x, a.y, cx, cy) < T * 1.25) { near = true; break; }
      const was = d.open; d.hold = near ? .8 : d.hold - dt; const want = d.hold > 0 ? 1 : 0;
      d.open = HP.clamp(d.open + (want ? 1 : -1) * dt * 3.2, 0, 1);
      if ((was <= .6) !== (d.open <= .6)) { for (const l of L.lights) l.poly = null; G.bakeLight(L); }
      if (L.idx === G.player.level) {
        if (was === 0 && d.open > 0) HP.audio.play('door', cx, cy, .5);
        if (was > 0 && d.open === 0) HP.audio.play('door_latch', cx, cy, .32);
      }
    }
  };
  // ---------- pickups / loot ----------
  G.spawnPickup = (kind, level, x, y, data) => { G.pickups.push({ kind, level, x, y, data, t: 0, bob: Math.random() * 6, vx: 0, vy: 0 }); };
  G.dropLoot = (e) => {
    // the weapon lands by the body; everything else stays on him until he is searched
    const u = Math.random();
    e.loot = { ammo: Math.random() < .8, util: u < .34 ? (e.type === 'shield' ? 'flash' : e.type === 'heavy' ? 'frag' : HP.pick(['frag', 'flash', 'smoke'])) : null, med: Math.random() < (e.type === 'heavy' ? .5 : .16), coins: e.vip ? 120 : Math.random() < .7 ? HP.randi(4, 14) : 0 }; e.looted = false;
    if (e.nadeN > 0 && !e.loot.util && Math.random() < .5) e.loot.util = e.type === 'shield' ? 'flash' : 'frag';
    const r = e.vip || e.def.weapon !== 'pistol' ? 0 : Math.random() * 1.2;
    if (e.weapon && r < .55) { let rar = 0; const q = Math.random(); if (q < .04) rar = 4; else if (q < .12) rar = 3; else if (q < .3) rar = 2; else if (q < .6) rar = 1; if (HP.dropRarCap) rar = Math.min(rar, HP.dropRarCap(e)); if (e.vip) rar = Math.max(rar, 3); if (e.def.boss) rar = 4; if (G.raid) rar = Math.min(4, rar + (G.raid.wave >= 4 ? 1 : 0)); const p = { kind: 'weapon', level: e.level, x: e.x, y: e.y, data: HP.makeWeapon(HP.pick(HP.VARIANT[e.def.weapon] || [e.def.weapon]), rar), t: 0, bob: 0, vx: HP.rand(-60, 60), vy: HP.rand(-60, 60) }; G.pickups.push(p); }
  };
  // ---------- alarm ----------
  G.raiseAlarm = () => {
    if (G.alarm.on || !G.alarmLive()) return; G.alarm.on = true; G.alarm.t = 0; G.alarm.entryRetry = 0; G.stats.alarms++; G.alarm.count++; if (G.alarm.count <= 3) G.alarm.reinforced = false; HP.audio.play('alarm'); HP.ui.banner('ALARM RAISED', G.raid || G.mission.noSeal ? 'Use an intact panel to silence the siren.' : 'Exit sealed. Use an intact panel or wait 45 seconds.', '#ff4040');
    for (const e of G.enemies) if (!e.dead) e.alertTo(G.lkp || G.player, true);
  };
  // Place arrivals near their declared entrance, on open floor away from stairs and the player.
  G.arrivalPoint = (at, clearance = 5 * T) => {
    if (!at || !G.levels[at.level]) return null;
    const L = G.levels[at.level], p = G.player;
    const stairs = (G.mission.links || []).flatMap(k => [k.a, k.b]).filter(q => q.level === at.level);
    const exits = (G.mission.links || []).filter(k => k.a.level !== k.b.level).flatMap(k => [k.a,k.b]).filter(q => q.level === at.level);
    const x0 = Math.floor(at.x / T), y0 = Math.floor(at.y / T);
    for (let r = 0; r <= 9; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const tx = x0 + dx, ty = y0 + dy, tile = L.P(tx, ty);
      if (tx < 0 || ty < 0 || tx >= L.w || ty >= L.h || !L.walkable(tx, ty) || tile.door || tile.plat || tile.stairs) continue;
      const x = (tx + .5) * T, y = (ty + .5) * T;
      if (p.level === at.level && HP.dist(x, y, p.x, p.y) < clearance) continue;
      if (stairs.some(q => HP.dist(x, y, q.x, q.y) < 2 * T)) continue;
      if (G.enemies.some(e => !e.dead && e.level === at.level && HP.dist(x, y, e.x, e.y) < 36)) continue;
      if (p.level !== at.level && exits.length && !exits.some(q => L.path(x,y,q.x,q.y,null)?.length)) continue;
      if (p.level === at.level && !L.path(x, y, p.x, p.y, null)?.length) continue;
      return { x, y, level: at.level };
    }
    return null;
  };
  // Kill squads come in through the entrance farthest from the player: the declared one unless he is standing near it,
  // otherwise the mission start, the exit zone, a scripted arrival point or a stair on another floor. Never within 8 tiles of him.
  const SQUAD_CLEAR = 8 * T;
  G.squadEntry = (R) => {
    const p = G.player, m = G.mission, far = q => q.level !== p.level ? 1e6 : HP.dist(q.x, q.y, p.x, p.y);
    if (!R) return null; if (far(R) >= 14 * T && G.arrivalPoint(R, SQUAD_CLEAR)) return R;
    const c = [R].concat(R.alt || []);
    if (m.start) c.push({ level: m.start.level, x: m.start.x, y: m.start.y, name: 'THE WAY YOU CAME IN' });
    for (const o of m.objectives || []) if (o.kind === 'zone' && o.x != null) c.push({ level: o.level, x: o.x, y: o.y, name: 'THE EXIT' });
    for (const ev of m.events || []) if (ev.spawn && ev.at) c.push({ level: ev.at.level, x: ev.at.x, y: ev.at.y, name: 'SECOND ENTRANCE' });
    for (const k of m.links || []) if (!k.passage && k.a.level !== k.b.level) for (const [q, o] of [[k.a, k.b], [k.b, k.a]]) if (q.level !== p.level && !(o.level === p.level && far(o) < SQUAD_CLEAR)) c.push({ level: q.level, x: q.x, y: q.y, name: 'STAIRS' });
    let best = null, bd = -1;
    for (const q of c) { if (!G.levels[q.level] || !G.arrivalPoint(q, SQUAD_CLEAR)) continue; const d = q.level !== p.level ? (q === R ? 1e6 : 14 * T) : far(q) + (q === R ? T : 0); if (d > bd) { bd = d; best = q; } }
    return best;
  };
  G.updateAlarm = (dt) => {
    const A = G.alarm; if (!A.on) return; A.t += dt;
    if (!A.reinforced && A.t > 5 && A.t >= (A.entryRetry || 0) && G.power.on && !G.raid && G.mission.reinforce && G.stats.alarms > 0) {   // the elevator needs power
      let i = 0;
      const R0 = G.mission.reinforce, R = G.squadEntry(R0); if (!R) { A.entryRetry = A.t + 3; return; }
      for (const type of (A.count <= 1 ? R0.squad : R0.squad.slice(0, 3))) { const pos = G.arrivalPoint(R, SQUAD_CLEAR); if (!pos) break; const e = new HP.Enemy(type, R.level, pos.x, pos.y, null, { reinforce: 1 }); G.enemies.push(e); HP.anim.preload(e.spr); e.alertTo(G.lkp || G.player, true); i++; }
      if (!i) { A.entryRetry = A.t + 3; return; } A.reinforced = true; HP.ui.banner(R === R0 ? (R0.banner || ['ELEVATOR'])[0] : (R.name || 'SECOND ENTRANCE'), 'Kill squad has arrived', '#ff8040'); HP.audio.play('alert');
    }
  };
  G.objective = () => { for (const o of G.mission.objectives) { const s = G.obj[o.id]; if (!s.done && (!o.after || G.obj[o.after].done)) return o; } return null; };
})();
