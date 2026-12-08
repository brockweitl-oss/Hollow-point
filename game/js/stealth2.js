// Stealth and melee depth: a dead man's jacket, radios that pull guards off their post, floor vents, doors left open,
// colleagues who stop answering, wall slams, disarms, and an empty gun thrown at a face.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, T = 48, I = HP.input, U = HP.ui, A = HP.anim, PP = HP.Player.prototype, EP = HP.Enemy.prototype;
  const S2 = HP.s2 = { rng: Math.random, DRESS: 1.5, CRAWL: 1.6 };
  const hs = (x, y) => { const v = Math.sin(x * 91.7 + y * 213.3) * 43758.5453; return v - Math.floor(v); };
  // Rectangles are authored in tile coordinates and checked only when wearing a jacket.
  const restricted = {
    tower: [0, 27, 4, 35, 10], audit: [0, 27, 4, 35, 10], club: [0, 35, 22, 41, 29],
    hospital: [1, 31, 6, 41, 14], docks: [0, 43, 7, 49, 12], casino: [1, 42, 14, 49, 18],
    yacht: [2, 33, 10, 42, 17], villa: [0, 15, 8, 22, 13]
  };
  const rankMismatch = p => {
    const z = restricted[G.mission.id]; if (!z || z[0] !== p.level || p.disguiseRank === 'officer') return false;
    const x = Math.floor(p.x / T), y = Math.floor(p.y / T);
    return x >= z[1] && x <= z[3] && y >= z[2] && y <= z[4];
  };
  const thr = (e) => (e.def.officer || e.hostileT > 0 || e.state === 'search') ? 300 : 150;
  const plainGuard = (e) => e.type !== 'dog' && !e.def.frontArmor && !e.def.shield && !e.def.boss && !e.vip;
  const calm = (e) => e.state === 'idle' || e.state === 'patrol';
  const canSend = (e) => !e.dead && e.weapon && e.type !== 'dog' && !e.def.hold && !e.def.boss && !e.vip && !e.grabbed;

  // ---------------- placement: radios and one vent pair per level ----------------
  const st0 = G.start; G.start = (m) => {
    st0(m); const S = G.s2 = { radios: [], vents: [], thrown: [], checkT: 0, doorTip: false, disgHint: false, dim: 0 }; const p = G.player, keep = [];
    for (const o of m.objectives || []) keep.push(o); for (const k of G.pickups || []) keep.push(k); if (m.start) keep.push(m.start);
    G.levels.forEach((L, lv) => {
      let ref = m.start && m.start.level === lv ? m.start : null;
      if (!ref) for (const k of m.links || []) for (const q of [k.a, k.b]) if (q && q.level === lv && !ref) ref = q;
      let budget = 26; const reach = (q) => { if (!ref) return true; if (budget-- <= 0) return false; const pa = L.path(ref.x, ref.y, q.x, q.y, null); return !!(pa && pa.length); };
      const base = [];
      for (let y = 2; y < L.h - 2; y++) for (let x = 2; x < L.w - 2; x++) {
        const t = L.P(x, y); if (t.solid || t.door || t.outside || t.void || t.stairs || t.exfil || t.plat || t.steps || t.elevator || !L.walkable(x, y)) continue;
        const n = L.get(x, y - 1) === '#'; if (!n && L.get(x - 1, y) !== '#' && L.get(x + 1, y) !== '#' && L.get(x, y + 1) !== '#') continue;
        let bad = false; for (let dy = -2; dy <= 2 && !bad; dy++) for (let dx = -2; dx <= 2; dx++) { const q = L.P(x + dx, y + dy); if (q.door || q.stairs || q.elevator) { bad = true; break; } }
        if (bad) continue; const px = (x + .5) * T, py = (y + .5) * T;
        if (keep.some(k => (k.level == null || k.level === lv) && k.x != null && HP.dist(k.x, k.y, px, py) < 170)) continue;
        if ((G.hides || []).some(h => h.level === lv && HP.dist(h.ex, h.ey, px, py) < 120)) continue;
        if ((L.props || []).some(q => x >= q.tx - 1 && x <= q.tx + q.w && y >= q.ty - 1 && y <= q.ty + q.h)) continue;
        if ((G.cams || []).some(q => q.level === lv && HP.dist(q.x, q.y, px, py) < 70) || (G.panels || []).some(q => q.level === lv && HP.dist(q.x, q.y, px, py) < 70)) continue;
        base.push({ tx: x, ty: y, x: px, y: py, k: hs(x, y), n });
      }
      base.sort((a, b) => a.k - b.k);
      // radios sit on the floor against a north wall, with room in front
      const mine = [];
      for (let pass = 0; pass < 2 && !mine.length; pass++) for (const q of base) {
        if (mine.length >= 3) break; if (!q.n || !L.walkable(q.tx, q.ty + 1)) continue;
        if (!pass && (L.get(q.tx - 1, q.ty - 1) !== '#' || L.get(q.tx + 1, q.ty - 1) !== '#' || !L.walkable(q.tx - 1, q.ty) || !L.walkable(q.tx + 1, q.ty))) continue;
        if (mine.some(o => HP.dist(o.ex, o.ey, q.x, q.y) < 12 * T) || G.enemies.some(e => e.level === lv && HP.dist(e.x, e.y, q.x, q.y) < 150) || !reach(q)) continue;
        mine.push({ level: lv, x: q.x, y: q.y - 15, ex: q.x, ey: q.y + 2, on: false, t: 0, pulse: 0, cd: 0, resp: [], ph: q.k * 9 });
      }
      S.radios.push(...mine);
      // vents: the farthest pair of wall-side tiles that cannot see each other and can both be walked to
      const linkVents = (a, b) => {
        const va = { level: lv, x: a.x, y: a.y, use: 0 }, vb = { level: lv, x: b.x, y: b.y, use: 0 };
        va.o = vb; vb.o = va; S.vents.push(va, vb);
      };
      const pair = (m.ventPairs || []).find(q => q[0] === lv);
      if (pair && L.walkable(pair[1], pair[2]) && L.walkable(pair[3], pair[4])) {
        const center = (x, y) => ({ x: (x + .5) * T, y: (y + .5) * T });
        linkVents(center(pair[1], pair[2]), center(pair[3], pair[4])); return;
      }
      const vc = base.filter(q => !mine.some(o => HP.dist(o.ex, o.ey, q.x, q.y) < 110)).slice(0, 70), pairs = [];
      for (let i = 0; i < vc.length; i++) for (let j = i + 1; j < vc.length; j++) { const a = vc[i], b = vc[j], d = HP.dist(a.x, a.y, b.x, b.y); if (d < 10 * T || L.los(a.x, a.y, b.x, b.y)) continue; pairs.push([d, a, b]); }
      pairs.sort((a, b) => b[0] - a[0]);
      for (let i = 0; i < Math.min(6, pairs.length); i++) {
        const a = pairs[i][1], b = pairs[i][2], pa = L.path(a.x, a.y, b.x, b.y, null); if (!pa || !pa.length || !reach(a)) continue;
        linkVents(a, b); break;
      }
    });
  };

  // ---------------- disguise ----------------
  const lose = (p, why) => { if (!p.disguised) return; p.disguised = false; F.text(p.x, p.y - 52, 'COVER BLOWN', '#ff6a5a', p.level, true); U.addFeed('DISGUISE LOST: ' + why, '#ff9a80'); HP.audio.play('suspicious', p.x, p.y, .6); };
  const kl0 = EP.kill; EP.kill = function (o) { if (!this.dead) this.s2quiet = !!(o && (o.silent || o.takedown)); return kl0.call(this, o); };
  const cs0 = EP.canSee; EP.canSee = function (p, L) { if (p.disguised && !this.def.officer && !rankMismatch(p) && this.state !== 'combat' && p.level === this.level && HP.dist(this.x, this.y, p.x, p.y) > thr(this)) return 0; return cs0.call(this, p, L); };
  const sp0 = EP.spot; EP.spot = function () { const was = this.state; sp0.call(this); if (was !== 'combat' && G.player && G.player.disguised) lose(G.player, 'made'); };

  // ---------------- radios pull guards over; they do not treat it as a threat ----------------
  const hr0 = EP.hear; EP.hear = function (x, y, kind, k, src) {
    if (kind !== 'radio') return hr0.call(this, x, y, kind, k, src);
    const r = src; if (!r || !r.resp || this.stag > 0 || !canSend(this) || !(calm(this) || this.state === 'return' || this.state === 'suspicious')) return;
    const mine = r.resp.indexOf(this) >= 0; if (!mine && r.resp.length >= 2) return;
    if (!mine) { r.resp.push(this); this.say('sus'); }
    this.alertTo({ x: r.ex, y: r.ey }, false); this.dest = { x: r.ex, y: r.ey + 8 };
  };
  const radioOff = (r) => { r.on = false; r.cd = 6; r.resp = []; HP.audio.play('ui', r.x, r.y, .6, .8); };

  // ---------------- melee: wall slam and disarm ----------------
  const sk0 = PP.strike; PP.strike = function (e) {
    const a = this.tdAng, L = G.levels[this.level], aware = e.state === 'combat' || e.hostileT > 0, open = e.stag > 0 || e.blind > 0 || !aware;
    let slam = null; const front = Math.cos(HP.angDiff(e.ang, a + Math.PI)) > .25;
    if (open && !e.dead && !e.def.boss && e.type !== 'dog' && !(e.def.frontArmor && front)) for (let r = 12; r <= 44; r += 4) { const wx = e.x + Math.cos(a) * r, wy = e.y + Math.sin(a) * r, t = L.at(wx, wy); if (t.wall || t.glass) { slam = { x: wx, y: wy }; break; } if (t.water) { slam = { x: wx, y: wy, name: 'OVER THE RAIL' }; break; } if (t.solid && !t.door) { slam = { x: wx, y: wy, name: 'TABLE SLAM' }; break; } if (t.solid || (t.door && !L.doorOpen(Math.floor(wx / T), Math.floor(wy / T)))) break; }
    if (slam) e.hp = Math.min(e.hp, 1);
    sk0.call(this, e);
    if (slam && e.dead) {
      const lv = this.level, sx = slam.x - Math.cos(a) * 5, sy = slam.y - Math.sin(a) * 5; F.text(e.x, e.y - 60, slam.name || 'WALL SLAM', '#ff9a60', lv, true); F.addShake(11); F.stop(.05); HP.audio.play('impact', sx, sy, 1, .7); F.dust(sx, sy, lv, 6); G.stats.slams = (G.stats.slams | 0) + 1;
      HP.decal(lv, d => { d.save(); d.translate(sx, sy); d.strokeStyle = 'rgba(8,8,10,.6)'; d.lineCap = 'round'; for (let i = 0; i < 7; i++) { const q = a + Math.PI + (i - 3) * .42 + HP.rand(-.12, .12), l = HP.rand(9, 22), k = HP.rand(-.4, .4); d.lineWidth = HP.rand(.8, 1.7); d.beginPath(); d.moveTo(0, 0); d.lineTo(Math.cos(q) * l * .55, Math.sin(q) * l * .55); d.lineTo(Math.cos(q + k) * l, Math.sin(q + k) * l); d.stroke(); } d.fillStyle = 'rgba(84,6,12,.5)'; d.beginPath(); d.ellipse(0, 0, 5, 3.4, a, 0, 7); d.fill(); d.restore(); });
      return;
    }
    if (!e.dead && aware && e.weapon && e.type !== 'dog' && !e.def.frontArmor && !e.def.shield && !e.def.boss && !(e.s2dis > G.time) && S2.rng() < (HP.M.melee === 'baton' ? .6 : .35)) {
      // he keeps the gun, but it is out of line and he has to fight it back up: the reload timer is the lockout the AI already respects
      e.s2dis = G.time + 6; e.stagger(1.4, a); e.reloadT = Math.max(e.reloadT || 0, .7); F.text(e.x, e.y - 60, 'DISARMED', '#8fd0ff', this.level, true); HP.audio.play('hit_armor', e.x, e.y, .7, 1.3); F.sparks(e.x, e.y, a, this.level, 4);
    }
  };

  // ---------------- throw an empty gun ----------------
  const ts0 = PP.tryShoot; PP.tryShoot = function (tg, light) {
    const w = this.w, o = this.weapons[1 - this.wi], S = G.s2;
    if (S && !light && w && o && this.s2dry && w.ammo <= 0 && !(w.reserve > 0) && !w.stash && tg && !tg.dead && this.fireCd <= 0 && this.reloadT <= 0 && this.state === 'normal' && !this.hostage && !(this.overkillT > 0)) {
      const d = HP.dist(this.x, this.y, tg.x, tg.y);
      if (d < 280 && G.levels[this.level].los(this.x, this.y, tg.x, tg.y)) {
        this.weapons = [o, null]; this.wi = 0; this.reloadT = 0; this.fireCd = .45; this.s2dry = 0; this.an.sq.x = .86; this.an.recoil.v += 160; this.leaveCover();
        S.thrown.push({ level: this.level, x0: this.x, y0: this.y, x: this.x, y: this.y, e: tg, t: 0, dur: Math.max(.12, d / 640), long: w.up !== 'pistol', rot: 0 });
        HP.audio.play('whoosh', this.x, this.y, .8, .8); F.text(this.x, this.y - 36, 'GUN THROWN', '#ffcf70', this.level, true); return false;
      }
    }
    return ts0.call(this, tg, light);
  };

  // ---------------- player: actions, disguise upkeep, contexts ----------------
  const act = (p, c) => {
    const S = G.s2;
    if (c.kind === 's2disg') { if (p.disguised || c.e.s2strip) return; p.s2dress = { e: c.e, t: 0 }; if (p.drag) p.dropDrag(); p.leaveCover(); A.preload('guard', k => k === 'l_stand' || k === 'l_walk' || k === 'l_run' || k === 'u_low'); HP.audio.play('roll', p.x, p.y, .3); }
    else if (c.kind === 's2radio') { const r = c.r; p.an.sq.x = .92; if (r.on) { radioOff(r); F.text(r.x, r.y - 22, 'RADIO OFF', '#889', r.level); } else { r.on = true; r.t = 0; r.pulse = .5; r.resp = []; HP.audio.play('ui', r.x, r.y, .7, 1.3); F.text(r.x, r.y - 22, 'RADIO ON', '#ffd98a', r.level); } }
    else if (c.kind === 's2vent') {
      if (G.enemies.some(e => !e.dead && e.seen && e.level === p.level)) { F.text(p.x, p.y - 34, 'THEY ARE WATCHING', '#ff9a80', p.level); return; }
      if (p.drag) p.dropDrag(); p.leaveCover(); if (p.focusOn && p.endFocus) p.endFocus(false); p.s2vent = { from: c.v, to: c.v.o, x0: p.x, y0: p.y, heading: p.ang, t: 0, moved: false }; c.v.use = 1; p.stance = 'crouch'; HP.audio.play('door', p.x, p.y, .5, .7);
    }
  };
  const up0 = PP.update; PP.update = function (dt, rdt) {
    const S = G.s2; if (!S || this.hidden) return up0.call(this, dt, rdt);
    if (this.dead) { this.s2vent = null; this.s2dress = null; S.dim = 0; return up0.call(this, dt, rdt); }
    // in the duct: nobody sees him, nothing hits him, and he comes out of the other grate
    const v = this.s2vent;
    if (v) {
      v.t += dt;
      const entry = HP.ease.inOut(Math.min(1, v.t / .35));
      this.x = v.moved ? v.to.x : HP.lerp(v.x0, v.from.x, entry);
      this.y = v.moved ? v.to.y : HP.lerp(v.y0, v.from.y, entry); this.vx = this.vy = 0; this.vanishT = .2; this.invuln = Math.max(this.invuln, .2); this.vis = .04; this.noiseR = 0; this.sprinting = false; this.firing = false; this.target = null; this.ctx = null; this.meleeCtx = null;
      S.dim = Math.sin(Math.min(1, v.t / S2.CRAWL) * Math.PI);
      if (!v.moved && v.t >= S2.CRAWL / 2) { v.moved = true; this.x = v.to.x; this.y = v.to.y; const cam = HP.render && HP.render.cam; if (cam) { cam.x = this.x; cam.y = this.y; } if (I.pan) I.pan.x = I.pan.y = 0; }
      if (v.t >= S2.CRAWL) { this.s2vent = null; S.dim = 0; v.to.use = 1; this.vanishT = .3; this.an.sq.x = .8; this.ang = v.heading; HP.audio.play('door', this.x, this.y, .5, .7); F.dust(this.x, this.y, this.level, 4); }
      return;
    }
    S.dim = 0;
    { const w = this.w, firing = I.touchAimMode ? I.aim.active : I.held.fire; if (!w || w.ammo > 0 || w.reserve > 0) this.s2dry = 0; else if (!firing) this.s2dry = 1; }
    const c = this.ctx; if (I.pressed.action && c && c.s2 && this.state === 'normal' && !this.s2dress) { delete I.pressed.action; act(this, c); if (this.s2vent) return; }
    const d = this.s2dress;
    if (d) {
      // changing jackets: rooted and busy for a second and a half
      const mv = I.move, sx = mv.x, sy = mv.y, sm = mv.mag, hp0 = this.hp; mv.x = mv.y = mv.mag = 0; for (const k of ['action', 'roll', 'melee', 'stance', 'prone', 'cover']) delete I.pressed[k];
      this.fireCd = Math.max(this.fireCd, .15); this.meleeCd = Math.max(this.meleeCd, .15);
      up0.call(this, dt, rdt); mv.x = sx; mv.y = sy; mv.mag = sm; d.t += dt; this.ctx = null;
      if (this.hp < hp0 - .5 || this.state !== 'normal' || HP.dist(this.x, this.y, d.e.x, d.e.y) > 70) { this.s2dress = null; F.text(this.x, this.y - 34, 'INTERRUPTED', '#889', this.level); }
      else if (d.t >= S2.DRESS) { this.s2dress = null; d.e.s2strip = true; this.disguised = true; this.disguiseRank = d.e.def.officer ? 'officer' : 'guard'; this.an.sq.x = .9; F.text(this.x, this.y - 40, 'DISGUISED', '#7fd0a0', this.level, true); HP.audio.play('pickup', null, null, .6, .8); }
    } else up0.call(this, dt, rdt);
    if (this.dead || this.hidden) return;
    const L = G.levels[this.level], an = this.an;
    if (this.disguised) {
      const restrictedRoom = rankMismatch(this);
      if (restrictedRoom && !this.rankWarn) U.addFeed('Officer clearance required in this room.', '#ffd060');
      this.rankWarn = restrictedRoom;
      let exposed = restrictedRoom, blow = null; const fast = this.sprinting || this.state === 'roll' || this.state === 'dive' || this.state === 'slide', viol = (this.state === 'melee' || this.state === 'takedown') && this.s2st !== this.state;
      for (const e of G.enemies) {
        if (e.dead || e.level !== this.level || e.grabbed || e === this.victim && viol) continue; const dd = HP.dist(e.x, e.y, this.x, this.y); if (dd > 420 || !L.los(e.x, e.y, this.x, this.y)) continue;
        if (dd < thr(e)) exposed = true; if (e.blind > 0 || e.stag > 0) continue;
        const facing = Math.abs(HP.angDiff(e.aim, Math.atan2(this.y - e.y, this.x - e.x))) < e.def.fov * 1.15;
        if (facing && this.vis > .16 && dd < (e.def.officer ? 110 : 160) && (e.def.officer || restrictedRoom)) blow = e.def.officer ? 'the officer recognised you' : 'wrong uniform for this room';
        else if (facing && viol) blow = 'violence in plain sight'; else if (facing && fast && dd < 240) blow = 'guards do not run';
      }
      if (an.fireAt !== this.s2fa && an.fireAt != null && this.w && !this.w.suppressed) blow = 'gunfire';
      if (blow) lose(this, blow); else if (!exposed) this.vis = Math.min(this.vis, .05);
    }
    this.s2st = this.state; this.s2fa = an.fireAt;
    // contexts: never over SEARCH; over DRAG only while crouched, and only until the jacket is taken
    S.disgHint = false; if (this.state !== 'normal' || this.hostage || this.s2dress) return;
    if (G.mission.allowDisguise !== false && !this.disguised && !this.drag) for (const b of G.bodies) {
      const e = b.e; if (!e || !e.s2quiet || e.s2strip || !plainGuard(e) || e.level !== this.level || (e.loot && !e.looted) || HP.dist(this.x, this.y, e.x, e.y) > 46) continue; S.disgHint = true;
      const cx = this.ctx; if (!cx || cx.kind === 'vault' || (cx.kind === 'drag' && cx.e === e && this.stance === 'crouch')) this.ctx = { label: 'DISGUISE', kind: 's2disg', s2: 1, e }; break;
    }
    if (this.ctx && this.ctx.kind !== 'vault') return;
    for (const r of S.radios) if (r.level === this.level && (r.on || r.cd <= 0) && HP.dist(this.x, this.y, r.ex, r.ey) < 44) { this.ctx = { label: 'RADIO', kind: 's2radio', s2: 1, r }; return; }
    for (const q of S.vents) if (q.level === this.level && HP.dist(this.x, this.y, q.x, q.y) < 36) { this.ctx = { label: 'VENT', kind: 's2vent', s2: 1, v: q }; return; }
  };
  // in a guard's jacket he is drawn as a guard, as long as he is only standing or walking
  const dr0 = PP.draw; PP.draw = function (c) {
    if (this.s2vent) {
      const v = this.s2vent, remaining = v.moved ? S2.CRAWL - v.t : v.t;
      const k = HP.clamp(remaining / .42, 0, 1), scale = 1 - k * k;
      if (scale < .02) return;
      c.save(); c.translate(this.x, this.y); c.scale(scale, scale);
      c.translate(-this.x, -this.y);
      try { dr0.call(this, c); } finally { c.restore(); }
      return;
    }
    if (!this.disguised || this.hidden || this.dead || this.state !== 'normal' || this.stance !== 'stand' || this.hostage || this.cover || this.drag || this.reloadT > 0 || this.firing || G.time - (this.an.fireAt == null ? -9 : this.an.fireAt) < .6) return dr0.call(this, c);
    const CH = 'guard', an = this.an; if (!A.get(CH, 'l_stand') || !A.get(CH, 'l_walk') || !A.get(CH, 'u_low')) return dr0.call(this, c);
    const x = this.x + an.lean.x * .02, y = this.y + an.lean.y * .02, a = this.ang, sp = an.groundSpeed || 0, moving = sp > 2, run = moving && an.runGait && !!A.get(CH, 'l_run');
    let lk = moving ? (run ? 'l_run' : 'l_walk') : 'l_stand', la = a, lf = 0; if (moving) { const q = A.legs(a, this.moveAng, an.gait || 0, 8); la = q.ang; lf = q.f; }
    const uf = A.frame(CH, 'u_low', G.time), sh = [5, 7, this.noSh ? 0 : .42], o = { sq: an.sq.x, flash: an.hurt > 0 ? .3 : 0 };
    const shift = moving ? A.shoulderShift(an.gait || 0, sp) : 0;
    const bx = x - Math.sin(la) * shift, by = y + Math.cos(la) * shift;
    A.draw(c, CH, lk, lf, la, x, y, { shadow: sh, shadowOnly: true }); A.draw(c, CH, 'u_low', uf, a, bx, by, { shadow: sh, shadowOnly: true }); A.draw(c, CH, lk, lf, la, x, y, o); A.draw(c, CH, 'u_low', uf, a, bx, by, o);
  };

  // ---------------- world tick ----------------
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    const p = G.player, S = G.s2;
    // cameras read a uniform, not a face
    if (p && p.disguised && !(p.vanishT > 0)) { const vt = p.vanishT; p.vanishT = .01; us0(dt); p.vanishT = vt; } else us0(dt);
    if (!S || !p || G.done) return;
    // radios
    for (const r of S.radios) {
      if (r.cd > 0) r.cd -= dt; if (!r.on) continue; const t0 = r.t; r.t += dt; r.pulse -= dt;
      if (Math.floor(r.t / .75) !== Math.floor(t0 / .75)) F.text(r.x + HP.rand(-8, 8), r.y - 14, Math.random() < .5 ? '♪' : '♫', '#ffd98a', r.level);
      if (r.pulse <= 0) { r.pulse = 1.5; G.noise(r.ex, r.ey, r.level, 300, 'radio', r); HP.audio.play('radio', r.x, r.y, .45, 1.25); }
      for (const e of G.enemies) if (!e.dead && e.level === r.level && e.type !== 'dog' && !(e.stag > 0) && !e.grabbed && e.state !== 'combat' && HP.dist(e.x, e.y, r.ex, r.ey) < 46) { radioOff(r); r.offBy = e; e.aim = Math.atan2(r.y - e.y, r.x - e.x); F.text(e.x, e.y - 40, HP.pick(['"Who left this on?"', '"Turn that off."', '"Whose is this?"']), '#c9d2dc', r.level); break; }
      if (r.on && r.t > 20) radioOff(r);
    }
    // doors the player walked through standing up stay open behind him for a while, and a guard who sees one comes to look
    const L = G.levels[p.level];
    for (const [i, d] of L.doors) {
      const s = d.s2; if (!s && d.open <= 0) continue; const tx = i % L.w, ty = (i / L.w) | 0, cx = (tx + .5) * T, cy = (ty + .5) * T;
      const pn = !p.dead && !p.s2vent && HP.dist(p.x, p.y, cx, cy) < T * 1.25; let en = false; for (const e of G.enemies) if (!e.dead && e.level === L.idx && HP.dist(e.x, e.y, cx, cy) < T * 1.25) { en = true; break; }
      if (en) { d.s2 = null; continue; }
      if (pn) { if (!s) d.s2 = { left: 0, seen: false }; d.s2.left = p.stance === 'stand' ? 9 : 0; continue; }
      if (!s) continue; if (s.left <= 0) { if (d.open <= 0) d.s2 = null; continue; }
      s.left -= dt; d.hold = Math.max(d.hold, .25); S.doorTip = true;
      if (!s.seen && G.alert < 3) for (const e of G.enemies) {
        if (!canSend(e) || e.level !== L.idx || !calm(e) || e.stag > 0 || e.blind > 0) continue; const dd = HP.dist(e.x, e.y, cx, cy); if (dd > 160 || Math.abs(HP.angDiff(e.aim, Math.atan2(cy - e.y, cx - e.x))) > e.def.fov || !L.los(e.x, e.y, cx, cy)) continue;
        s.seen = true; s.left = Math.min(s.left, 5); F.text(e.x, e.y - 40, HP.pick(['"Who left this open?"', '"That door was shut."', '"Door\'s open..."']), '#c9d2dc', e.level); HP.audio.play('suspicious', e.x, e.y, .6); e.alertTo({ x: cx, y: cy }, false); e.sus = Math.min(e.sus, .6); S.doorSeen = (S.doorSeen | 0) + 1; break;
      }
    }
    // a post that stops answering: one radio check per body, never more often than every 45 seconds, only while it is quiet
    S.checkT -= dt;
    if (S.checkT <= 0) {
      S.checkT = 2;
      if (G.alert === 0 && !G.raid && !(G.dir && G.dir.timer)) for (const b of G.bodies) {
        const e = b.e; if (b.found || b.s2chk || !e || e.type === 'dog' || !e.def.radio || !(e.deadT > 60)) continue;
        const lv = e.level, Lb = G.levels[lv]; let g = null, gd = 1e9; for (const q of G.enemies) { if (!canSend(q) || !q.def.radio || q.level !== lv || !calm(q)) continue; const dd = HP.dist(q.x, q.y, b.x, b.y); if (dd < gd) { gd = dd; g = q; } }
        if (!g) continue; b.s2chk = 1; S.checkT = 45; S.checks = (S.checks | 0) + 1;
        let pos = { x: e.home.x, y: e.home.y }; for (let k = 0; k < 10; k++) { const a = hs(b.x + k, b.y) * 6.283, r = 90 + hs(b.y, b.x + k) * 50, nx = b.x + Math.cos(a) * r, ny = b.y + Math.sin(a) * r; if (Lb.walkable(Math.floor(nx / T), Math.floor(ny / T)) && Lb.los(nx, ny, b.x, b.y)) { pos = { x: nx, y: ny }; break; } }
        U.addFeed('RADIO CHECK: no answer', '#ffd060'); HP.audio.play('radio', null, null, .4); g.radioT = 1.4; F.text(g.x, g.y - 40, HP.pick(['"Come in. ...Hello?"', '"He\'s not answering."', '"Going to check on him."']), '#c9d2dc', lv); g.alertTo(pos, false); break;
      }
    }
    // thrown guns in flight
    for (let i = S.thrown.length - 1; i >= 0; i--) {
      const q = S.thrown[i], e = q.e; q.t += dt; const k = Math.min(1, q.t / q.dur); q.x = HP.lerp(q.x0, e.x, k); q.y = HP.lerp(q.y0, e.y, k); q.rot += dt * 22; if (k < 1) continue; S.thrown.splice(i, 1);
      const a = Math.atan2(e.y - q.y0, e.x - q.x0); F.dropGun(e.x, e.y, a + Math.PI, q.level, q.long); if (e.dead) continue;
      HP.audio.play('punch', e.x, e.y, .9, 1.2); F.ring(e.x, e.y, 30, '255,255,255', q.level, .2); F.addShake(4); e.an.hurt = .18;
      // dogs are never killed: it only makes them flinch
      if (e.type === 'dog') { e.stagger(.8, a); continue; }
      e.hp -= 25; if (e.hp <= 0) { e.kill({ ang: a, force: 180, silent: true }); continue; }
      e.stagger(1.2, a); F.text(e.x, e.y - 30, '25', '#e8ecf0', q.level); if (e.state !== 'combat') { e.sus = 1; e.spot(); }
    }
  };

  // ---------------- drawing (floor layer, under the actors) ----------------
  G.drawS2 = (c, level, t) => {
    const S = G.s2, p = G.player; if (!S) return;
    for (const v of S.vents) {
      if (v.level !== level) continue; const w = 34, h = 24; c.save(); c.translate(v.x, v.y);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2); c.fillStyle = '#4a525b'; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = '#0b0d10'; c.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
      c.fillStyle = '#39414a'; for (let i = 0; i < 5; i++) c.fillRect(-w / 2 + 3, -h / 2 + 4.5 + i * 3.7, w - 6, 1.7); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(-w / 2, -h / 2, w, 1.2); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(-w / 2, h / 2 - 1.5, w, 1.5);
      c.fillStyle = '#8a949e'; for (const sx of [-1, 1]) for (const sy of [-1, 1]) c.fillRect(sx * (w / 2 - 1.8) - .8, sy * (h / 2 - 1.8) - .8, 1.6, 1.6);
      c.restore();
    }
    for (const r of S.radios) {
      if (r.level !== level) continue; c.save(); c.translate(r.x, r.y);
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-8, -3, 19, 11); c.strokeStyle = '#9aa4ad'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(6, -5); c.lineTo(13, -15); c.stroke(); c.fillStyle = '#c9d2dc'; c.fillRect(12.2, -16.2, 1.8, 1.8);
      const g = c.createLinearGradient(0, -6, 0, 6); g.addColorStop(0, '#8a745a'); g.addColorStop(1, '#4a3b2c'); c.fillStyle = g; c.fillRect(-10, -6, 20, 12); c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(-10, -6, 20, 1.2);
      c.fillStyle = '#15171a'; c.beginPath(); c.arc(-4, 0, 3.6, 0, 7); c.fill(); c.fillStyle = '#3a3f46'; c.beginPath(); c.arc(-4, 0, 1.4, 0, 7); c.fill(); c.fillStyle = '#c9b98a'; c.fillRect(2, -3.5, 6, 2.2); c.fillStyle = r.on ? '#7dff9a' : '#3a2a22'; c.fillRect(2, 1, 2, 2); c.fillStyle = '#15171a'; c.fillRect(5.4, 1, 2.6, 2);
      if (r.on) {
        const ph = (t * 1.3 + r.ph) % 1; for (let i = 0; i < 2; i++) { const k = (ph + i * .5) % 1; c.strokeStyle = `rgba(255,217,138,${(1 - k) * .5})`; c.lineWidth = 1.4; c.beginPath(); c.arc(-4, 0, 8 + k * 22, -2.5, -.6); c.stroke(); c.beginPath(); c.arc(-4, 0, 8 + k * 22, .6, 2.5); c.stroke(); }
        c.font = '600 11px system-ui'; c.textAlign = 'center'; for (let i = 0; i < 2; i++) { const k = (t * .6 + i * .5 + r.ph) % 1; c.fillStyle = `rgba(255,225,160,${Math.sin(k * Math.PI) * .9})`; c.fillText(i ? '♫' : '♪', -2 + Math.sin(k * 6 + i * 2) * 7 + i * 8, -12 - k * 22); }
      }
      c.restore();
    }
    if (p.s2dress && p.level === level) { c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(p.x, p.y, 24, 0, 6.283); c.stroke(); c.strokeStyle = '#7fd0a0'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, p.s2dress.t / S2.DRESS)); c.stroke(); }
    for (const q of S.thrown) { if (q.level !== level) continue; c.save(); c.translate(q.x, q.y); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-3, 7, 8, 3); c.rotate(q.rot); c.fillStyle = '#17191c'; const l = q.long ? 20 : 11; c.fillRect(-l / 2, -1.8, l, 3.6); c.fillRect(-l / 2, -1.8, 3.4, 7); c.restore(); }
  };
  // the duct is dark
  const ud0 = U.draw; U.draw = (c, W, H, rdt) => { const S = G.s2; if (S && S.dim > .01 && U.screen === 'play') { c.fillStyle = `rgba(0,0,0,${(.8 * S.dim).toFixed(3)})`; c.fillRect(0, 0, W, H); } return ud0(c, W, H, rdt); };
})();
