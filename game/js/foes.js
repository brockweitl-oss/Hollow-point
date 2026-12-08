// Specialists and bosses: medic, hunter, drone operator (and his drone), dog handler, THE SURGEON, VANE.
// Everything here wraps existing systems. Dogs can never be hurt or killed: bullets pass them, strikes never pick them.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, A = HP.anim, T = 48, DEF = HP.ENEMY, EP = HP.Enemy.prototype, PP = HP.Player.prototype;
  const dist = HP.dist, rand = HP.rand, TAU = Math.PI * 2;
  Object.assign(DEF, {
    medic: { name: 'Medic', hp: 55, walk: 62, run: 200, weapon: 'pistol', vision: 520, fov: .95, beh: 'medic', sc: .5, burst: [1, 2], rest: [1.1, 1.8], xp: 45, radio: 1, medic: 1, foe: 1 },
    hunter: { name: 'Hunter', hp: 85, walk: 74, run: 235, weapon: 'smg', vision: 610, fov: 1.05, beh: 'tac', sc: .5, burst: [4, 6], rest: [.6, 1.0], xp: 55, radio: 1, light: 1, scope: .5, hunter: 1, foe: 1 },
    droneop: { name: 'Drone Operator', hp: 65, walk: 58, run: 175, weapon: 'pistol', vision: 520, fov: .9, beh: 'tac', sc: .5, burst: [2, 3], rest: [.9, 1.5], xp: 50, radio: 1, droneop: 1, foe: 1 },
    handler: { name: 'Dog Handler', hp: 90, walk: 62, run: 185, weapon: 'pistol', vision: 550, fov: .95, beh: 'tac', sc: .5, burst: [2, 3], rest: [.7, 1.3], xp: 45, radio: 1, handler: 1, foe: 1 },
    surgeon: { name: 'THE SURGEON', big: 1.12, hp: 780, walk: 70, run: 250, weapon: 'smg', vision: 640, fov: 1.1, beh: 'surgeon', sc: .6, burst: [3, 5], rest: [.5, .9], xp: 500, radio: 1, finishAt: .12, r: 15, takedown: false, boss: 1, foe: 1 },
    vane: { name: 'VANE', big: 1.06, hp: 620, walk: 64, run: 215, weapon: 'dmr', vision: 900, fov: 1.2, beh: 'vane', sc: .55, burst: [1, 1], rest: [1, 1.5], aim: .5, scope: .5, xp: 600, radio: 1, finishAt: .12, r: 14, takedown: false, boss: 1, foe: 1 },
  });
  if (U.tipSeen && U.tipSeen.boss === 'foe') delete U.tipSeen.boss;
  HP.FOE_TYPES = ['medic', 'hunter', 'droneop', 'handler', 'surgeon', 'vane'];
  const free = e => { if (e.token) { e.token = false; G.tokens--; } e.aimT = 0; e.burstN = 0; };
  const smokeAt = (e, life) => { G.smokes.push({ x: e.x, y: e.y, level: e.level, r: 0, max: HP.UTIL.smoke.r, t: 0, life: life || 7, seed: Math.random() * 100 }); HP.audio.play('whoosh', e.x, e.y, .8, .5); };
  const green = (x, y, level) => F.p({ x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-12, 12), vy: rand(-55, -20), life: .6, size: 2.4, color: '110,255,150', layer: 2, kind: 'spark', level, drag: 1 });
  // swap an ordinary guard for a specialist in place: same post, same patrol, same slot in the list
  const convert = (e, type) => {
    const i = G.enemies.indexOf(e), n = new HP.Enemy(type, e.level, e.x, e.y, null, { face: e.ang, reinforce: e.reinforce });
    n.patrol = e.patrol; n.pi = e.pi; n.state = e.state; n.home = e.home; n.idx = e.idx; if (e.patrol || n.def.light) n.flash = n.torch = true;
    n.maxHp = n.hp = Math.round(n.hp * (1 + (G.tier || 0) * .05)); if (i >= 0) G.enemies[i] = n; A.preload(n.spr); return n;
  };
  HP.foeConvert = convert;
  // ---------------- placement ----------------
  const st0 = G.start; G.start = (m) => {
    st0(m); G.drones = []; G.foes = { wave: 0, hint: {} };
    const tier = m.tier != null ? m.tier : (G.tier || 0), p = G.player;
    let seed = 7; for (const ch of String(m.id || '')) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
    const hs = n => { const v = Math.sin((n + 1) * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
    if (!G.raid && !m.noFoes) {
      const dS = e => dist(e.x, e.y, p.x, p.y) + (e.level !== p.level ? 5000 : 0);
      const first = G.enemies.filter(e => e.type !== 'dog' && e.weapon).sort((a, b) => dS(a) - dS(b)).slice(0, 2);
      const ok = e => !e.dead && !e.vip && !e.tag && !e.def.boss && !e.reinforce && (e.type === 'guard' || e.type === 'rifle') && e.name === e.def.name && first.indexOf(e) < 0;
      const cand = G.enemies.filter(ok).sort((a, b) => hs(a.idx | 0) - hs(b.idx | 0));
      const take = pref => { if (!cand.length) return null; let i = cand.findIndex(pref); if (i < 0) i = 0; return cand.splice(i, 1)[0]; };
      // a handler for every dog the contract already has
      if (tier >= 1) { let n = 0; for (const dg of G.enemies.filter(e => e.type === 'dog')) { if (n >= 2) break; let best = null, bd = 800; for (const e of cand) if (e.level === dg.level) { const d = dist(e.x, e.y, dg.x, dg.y); if (d < bd) { bd = d; best = e; } } if (best) { cand.splice(cand.indexOf(best), 1); const h = convert(best, 'handler'); h.dog = dg; dg.handler = h; n++; } } }
      // small garrisons stay as written
      if (cand.length >= 3) {
        const nM = tier >= 5 ? 2 : tier >= 2 ? 1 : 0, nH = tier >= 6 ? 2 : tier >= 3 ? 1 : 0, nD = tier >= 4 ? 1 : 0;
        for (let i = 0; i < nM; i++) { const e = take(q => q.type === 'guard' && !q.patrol); if (e) convert(e, 'medic'); }
        for (let i = 0; i < nH; i++) { const e = take(q => !!q.patrol); if (e) convert(e, 'hunter'); }
        for (let i = 0; i < nD; i++) { const e = take(q => !q.patrol); if (e) convert(e, 'droneop'); }
      }
    }
    // placement contract: mission.bossType + mission.bossAt {level, x, y} (+ bossName, bossTag, bossAt.face)
    if (m.bossType && DEF[m.bossType] && m.bossAt && !G.enemies.some(e => e.type === m.bossType)) { const b = m.bossAt, o = { name: m.bossName || undefined, tag: m.bossTag || (G.obj[m.bossType] ? m.bossType : null) }; if (b.face != null) o.face = b.face; G.enemies.push(new HP.Enemy(m.bossType, b.level || 0, b.x, b.y, null, o)); }
    for (const e of G.enemies) if (e.def.foe) A.preload(e.spr);
    G.enemies.forEach((e, i) => { e.idx = i; }); if (G.dir) G.dir.n0 = G.enemies.length;
  };
  // ---------------- dogs: never hurt, never killed ----------------
  const off = e => e.mourn || e.cowT > 0;
  const kl0 = EP.kill; EP.kill = function (o) {
    if (this.type === 'dog') { this.hp = this.maxHp; return; } const was = this.dead; kl0.call(this, o); if (was || !this.dead) return;
    if (this.def.handler && this.dog && !this.dog.mourn) mourn(this.dog);
    if (this.def.boss && this.def.foe && !(this.tag && G.obj[this.tag])) { U.banner(this.name + ' IS DOWN', '', '#ffcf70', 3); F.slowmo(.25, 1.4); }
  };
  const ht0 = EP.hit; EP.hit = function (b, hx, hy) {
    if (this.type === 'dog') return;
    if (this.sg && this.sg.open > 0 && this.stag > 0 && !b.sgx) { b.sgx = 1; b.dmg *= 1.5; }
    return ht0.call(this, b, hx, hy);
  };
  const sp0 = EP.spot; EP.spot = function () {
    if (off(this)) return; const was = this.state; sp0.call(this);
    if (this.def.boss && this.def.foe && !this.intro && was !== 'combat') { this.intro = 1; U.banner(this.name, this.type === 'surgeon' ? 'Roll through the blade. Hit him while he is off balance.' : 'Break his line. Close the distance.', '#ff8040', 3); }
  };
  const al0 = EP.alertTo; EP.alertTo = function (pos, hostile) { if (off(this)) return; return al0.call(this, pos, hostile); };
  const hr0 = EP.hear; EP.hear = function (x, y, kind, k, src) { if (off(this)) return; return hr0.call(this, x, y, kind, k, src); };
  const gt0 = EP.goTo; EP.goTo = function (d, sp, dt, L) { return gt0.call(this, d, this.led ? sp * 1.22 : sp, dt, L); };
  const up0 = EP.update; EP.update = function (dt) { if (this.type === 'dog') { this.hp = this.maxHp; this.invuln = 1; if (off(this)) this.sus = 0; } return up0.call(this, dt); };
  const pt0 = PP.pickTarget; PP.pickTarget = function (L) { const ds = []; for (const e of G.enemies) if (e.type === 'dog' && !e.grabbed) { e.grabbed = true; ds.push(e); } try { return pt0.call(this, L); } finally { for (const e of ds) e.grabbed = false; } };
  const pu0 = PP.update; PP.update = function (dt, rdt) {
    const r = pu0.call(this, dt, rdt), m = this.meleeCtx;
    if (m && m.e) { if (m.e.type === 'dog') { this.meleeCtx = null; if (this.ctxEnemy === m.e) this.ctxEnemy = null; } else if (m.kind === 'finish' && m.e.def.foe && m.e.def.boss && m.e.hp > m.e.maxHp * .12) this.meleeCtx = { kind: 'strike', e: m.e, label: 'STRIKE' }; }
    if (this.target && this.target.type === 'dog') this.target = null;
    return r;
  };
  const mourn = (dg) => { dg.mourn = true; dg.led = false; dg.sus = 0; dg.hostileT = 0; dg.lunge = 0; dg.setState('mourn'); HP.audio.play('bark', dg.x, dg.y, .35, .6); U.addFeed('HANDLER DOWN  the hound stands down', '#7fe0a0'); };
  EP.s_mourn = function (dt, L) { const h = this.handler; if (!h) { this.vx *= .7; this.vy *= .7; return; } if (dist(this.x, this.y, h.x, h.y) > 36) { this.goTo(h, this.def.walk * 1.7, dt, L); if (isFinite(this.moveAng)) this.look(this.moveAng, 6, dt); } else { this.vx *= .7; this.vy *= .7; this.look(Math.atan2(h.y - this.y, h.x - this.x), 4, dt); } };
  const dogStep = (e, dt) => {
    const h = e.handler; if (e.mourn) return; if (h && h.dead) { mourn(e); return; }
    if (e.cowT > 0) { e.cowT -= dt; return; }
    e.led = !!(h && h.level === e.level && dist(e.x, e.y, h.x, h.y) < 500);
    if (e.biteCd > (e.bc0 || 0) + .5) e.bites = (e.bites || 0) + 1; e.bc0 = e.biteCd;
    if (e.led) { if (e.state === 'combat') e.biteCd -= dt * .7; else if (h.state === 'combat' && e.state !== 'search' && G.lkp && G.lkp.level === e.level) e.alertTo(G.lkp, true); e.chaseT = 0; e.bites = 0; return; }
    // nobody driving it: a hound loses its nerve after a few lunges or a long chase, and slinks home
    if (e.state === 'combat') { e.chaseT = (e.chaseT || 0) + dt; if (e.chaseT > 10 || e.bites >= 3) { e.cowT = 14; e.chaseT = 0; e.bites = 0; e.sus = 0; e.hostileT = 0; e.lunge = 0; e.setState('return'); HP.audio.play('bark', e.x, e.y, .3, .7); } } else e.chaseT = Math.max(0, (e.chaseT || 0) - dt);
  };
  // ---------------- medic ----------------
  const patient = (m) => { let best = null, bd = 420; for (const e of G.enemies) { if (e === m || e.dead || e.level !== m.level || e.grabbed || e.held || !e.wounded() || (e.medBy && e.medBy !== m && !e.medBy.dead && e.medBy.healE === e)) continue; const d = dist(m.x, m.y, e.x, e.y); if (d < bd) { bd = d; best = e; } } return best; };
  // true while he is busy with a patient
  const healStep = (m, dt, L) => {
    const p = G.player; m.healCd = (m.healCd || 0) - dt; if (m.hpL != null && m.hp < m.hpL) m.healT = 0; m.hpL = m.hp;
    let e = m.healE; if (e && (e.dead || e.level !== m.level || e.grabbed || e.held || e.hp >= e.maxHp * .7 || dist(m.x, m.y, e.x, e.y) > 560)) e = m.healE = null;
    if (m.healCd > 0 || (!p.dead && p.level === m.level && m.seen && dist(m.x, m.y, p.x, p.y) < 130)) { m.healE = null; m.healT = 0; return false; }
    if (!e) { m.scanT = (m.scanT || 0) - dt; if (m.scanT > 0) return false; m.scanT = .4; e = m.healE = patient(m); if (!e) return false; e.medBy = m; m.healT = 0; m.path = null; free(m); if (m.shownA > .3) F.text(m.x, m.y - 40, HP.pick(['Medic moving!', 'Hold on!', 'I have you!']), '#c9d2dc', m.level); }
    if (dist(m.x, m.y, e.x, e.y) > 38) { m.goTo(e, m.def.run, dt, L); m.healT = 0; return true; }
    m.vx *= .6; m.vy *= .6; m.healT = (m.healT || 0) + dt; m.radioT = Math.max(m.radioT, .2); m.aim = HP.turnTo(m.aim, Math.atan2(e.y - m.y, e.x - m.x), 9 * dt);
    if (Math.random() < dt * 14) green(e.x, e.y, m.level);
    if (m.healT >= 2) { e.hp = Math.max(e.hp, Math.round(e.maxHp * .7)); e.wndSaid = false; e.medBy = null; F.text(e.x, e.y - 40, 'PATCHED UP', '#7fe0a0', m.level, true); F.ring(e.x, e.y, 46, '110,255,150', m.level, .5); for (let i = 0; i < 10; i++) green(e.x, e.y, m.level); HP.audio.play('reload', e.x, e.y, .5, 1.4); m.healE = null; m.healT = 0; m.healCd = 5; m.heals = (m.heals || 0) + 1; }
    return true;
  };
  EP.b_medic = function (dt, L, p, d, vis, tgt, ta) {
    if (healStep(this, dt, L)) return;
    if (this.thinkT <= 0) { this.thinkT = rand(.8, 1.3); this.covT = (this.covT || 0) - 1; const bad = this.cov && dist(this.cov.x, this.cov.y, p.x, p.y) < 240; if (!this.cov || bad || this.covT <= 0) this.findCover(L, tgt, { min: 300, max: 640, ideal: 470, stay: true, blindOk: true }); }
    this.shootLogic(dt, L, p, d, vis, 460);
    if (this.cov) { this.atCover = dist(this.x, this.y, this.cov.x, this.cov.y) < 16; if (!this.atCover) this.goTo(this.cov, this.def.run, dt, L); else { this.vx *= .7; this.vy *= .7; } }
    else if (vis && d < 300) this.steer(-Math.cos(ta) * this.def.run * .7, -Math.sin(ta) * this.def.run * .7, dt); else { this.vx *= .8; this.vy *= .8; }
  };
  EP.s_heal = function (dt, L) { if (healStep(this, dt, L)) { if (Math.hypot(this.vx, this.vy) > 20 && isFinite(this.moveAng)) this.look(this.moveAng, 6, dt); return; } this.setState('search'); this.dest = { x: this.x, y: this.y }; this.searchN = 1; };
  const medicIdle = (m, dt) => { if (m.stag > 0 || m.grabbed || m.held || m.state === 'combat' || m.state === 'heal' || m.state === 'alarmrun' || m.state === 'fixpower' || m.state === 'flee') return; m.idleT = (m.idleT || 0) - dt; if (m.idleT > 0) return; m.idleT = .5; m.healCd = (m.healCd || 0) - .5; if (m.healCd > 0) return; const e = patient(m); if (e) { m.setState('heal'); m.healE = e; e.medBy = m; m.healT = 0; } };
  // ---------------- hunter ----------------
  const hunterStep = (e, dt) => {
    const p = G.player, L = G.levels[e.level], srch = e.state === 'search' || e.state === 'investigate'; e.flash = true;
    if (!srch && e.state !== 'combat') { e.trackN = 6; e.trackT = 1.2; }
    if (!srch || e.stag > 0 || e.grabbed) return;
    // lockers: he opens the ones he passes
    for (const h of G.hides || []) if (h.level === e.level && dist(e.x, e.y, h.ex, h.ey) < 48) { if (p.hidden === h) p.hideRisk = (p.hideRisk || 0) + dt * 1.6; else if (!(h.chk > G.time)) { h.chk = G.time + 20; h.open = 1; HP.audio.play('door', h.x, h.y, .4, 1.1); if (e.shownA > .3) F.text(h.x, h.y - 30, 'Empty.', '#c9d2dc', e.level); } }
    if (p.dead || p.level !== e.level) return; e.trackT = (e.trackT == null ? 1.2 : e.trackT) - dt;
    if (e.trackT > 0 || !(e.trackN > 0) || dist(e.x, e.y, p.x, p.y) > 950) return; e.trackT = 2.5; e.trackN--;
    let tx = p.x, ty = p.y; const hid = p.hidden;
    if (hid) { tx = hid.ex + rand(-8, 8); ty = hid.ey + rand(-4, 6); }
    else { for (let i = 0; i < 6; i++) { const a = rand(0, TAU), r = rand(40, 120), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (L.walkable(Math.floor(x / T), Math.floor(y / T))) { tx = x; ty = y; break; } }
      if (Math.random() < .3) for (const h of G.hides || []) if (h.level === e.level && !(h.chk > G.time) && dist(h.ex, h.ey, tx, ty) < 220) { tx = h.ex; ty = h.ey; break; } }
    e.dest = { x: tx, y: ty }; e.alertPos = { x: tx, y: ty }; e.watch = null; e.path = null; e.pathT = 0; e.pause = 0; e.delayT = 0; e.st = 0; e.searchN = Math.max(e.searchN || 0, 2); if (e.state === 'investigate') e.state = 'search';
    if (e.shownA > .3 && !(e.saidT > G.time)) { e.saidT = G.time + 9; F.text(e.x, e.y - 40, HP.pick(['Fresh tracks.', 'He went this way.', 'I have his trail.']), '#c9d2dc', e.level); }
  };
  // ---------------- drone ----------------
  const mkDrone = (op) => {
    const L = G.levels[op.level], pts = [];
    if (op.patrol && op.patrol.length > 1) for (const q of op.patrol) pts.push({ x: q.x, y: q.y });
    else { for (let i = 0; i < 40 && pts.length < 4; i++) { const a = rand(0, TAU), r = rand(170, 420), x = op.home.x + Math.cos(a) * r, y = op.home.y + Math.sin(a) * r, tx = Math.floor(x / T), ty = Math.floor(y / T); if (!L.walkable(tx, ty) || pts.some(q => dist(q.x, q.y, x, y) < 150)) continue; const pa = L.path(op.x, op.y, x, y, null); if (pa && pa.length) pts.push({ x: (tx + .5) * T, y: (ty + .5) * T }); } pts.push({ x: op.home.x, y: op.home.y }); }
    const d = { x: op.x, y: op.y - 18, level: op.level, hp: 30, op, pts, pi: 0, vx: 0, vy: 0, ang: 0, see: 0, cd: 0, track: 0, goal: null, goalT: 0, path: null, pk: 0, pT: 0, pd: null, a: 0, t: rand(0, 9), dead: false, fall: 0, spin: 0, wait: 0, tapT: 0, marks: 0, R: 92 };
    op.drone = d; G.drones.push(d); return d;
  };
  const mark = (d) => {
    const p = G.player, pos = { x: p.x, y: p.y, level: p.level }; d.cd = 6; d.see = 0; d.track = 4; d.marks++;
    F.text(p.x, p.y - 46, 'MARKED', '#ff6a5a', p.level, true); F.ring(p.x, p.y, 70, '255,90,80', p.level, .5); U.addFeed('DRONE  target marked, the squad is moving', '#ff6a5a'); HP.audio.play('alert', d.x, d.y, .6, 1.5);
    G.lkp = { x: p.x, y: p.y, level: p.level, t: G.time }; G.alert = Math.max(G.alert, 2); G.cautionT = Math.max(G.cautionT || 0, 40); if (!d.op.dead) d.op.radioT = 1.2;
    for (const e of G.enemies) if (!e.dead && e.level === d.level && e.type !== 'dog' && dist(e.x, e.y, d.x, d.y) < 900) e.alertTo(pos, true);
  };
  const down = (d, shot) => {
    if (d.dead) return; d.dead = true; d.fall = 0; const p = G.player; if (p.shotLight === d) p.shotLight = null;
    HP.audio.play('hit_armor', d.x, d.y, .8, .8); F.sparks(d.x, d.y, rand(0, TAU), d.level, 8);
    if (shot) { HP.addXP(25, 'Drone down'); U.addFeed('DRONE DOWN', '#7fe0a0'); F.text(d.x, d.y - 20, 'DRONE DOWN', '#7fe0a0', d.level, true); if (!d.op.dead) d.op.alertTo({ x: d.x, y: d.y }, false); }
    else U.addFeed('OPERATOR DOWN  his drone drops', '#7fe0a0');
  };
  const updDrones = (dt) => {
    const p = G.player;
    for (let i = G.drones.length - 1; i >= 0; i--) {
      const d = G.drones[i], L = G.levels[d.level]; d.t += dt; const see = d.level === p.level && G.canSeePoint(p, d.x, d.y); d.a = HP.clamp(d.a + (see ? dt * 5 : -dt * 3), 0, 1);
      if (d.dead) {   // spins in, sparks, and leaves a wreck
        d.fall += dt; d.spin += dt * 16; d.vx *= Math.exp(-2 * dt); d.vy *= Math.exp(-2 * dt); d.x += d.vx * dt; d.y += d.vy * dt;
        if (Math.random() < dt * 30) F.p({ x: d.x, y: d.y, vx: rand(-90, 90), vy: rand(-90, 90), life: .25, size: 1.5, color: '255,210,120', layer: 2, kind: 'spark', level: d.level, drag: 4 });
        if (d.fall > .7) { const x = d.x, y = d.y, a = d.spin; F.sparks(x, y, rand(0, TAU), d.level, 12); F.dust(x, y, d.level, 8); HP.audio.play('impact', x, y, 1, .7); HP.audio.play('glass', x, y, .35, 1.6); if (see) F.addShake(4); G.noise(x, y, d.level, d.quiet ? 140 : 260, 'impact', p);
          HP.decal(d.level, c => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(8,8,10,.5)'; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); c.strokeStyle = '#2b3037'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-9, -8); c.lineTo(8, 9); c.moveTo(-8, 9); c.lineTo(6, -5); c.stroke(); c.fillStyle = '#1b1f25'; c.fillRect(-5, -4, 10, 8); c.fillStyle = '#4a525c'; c.fillRect(7, -9, 5, 3); c.restore(); });
          G.drones.splice(i, 1); }
        continue;
      }
      if (G.enemies.indexOf(d.op) < 0) { G.drones.splice(i, 1); continue; }
      if (d.op.dead) { d.quiet = true; down(d, false); continue; }
      // rounds: the one you sent at it always connects, strays have half a chance
      for (const b of G.bullets) { if (b.team !== 0 || b.level !== d.level || b.dpass === d) continue; const dx = b.x - b.px, dy = b.y - b.py, l2 = dx * dx + dy * dy || 1, k = HP.clamp(((d.x - b.px) * dx + (d.y - b.py) * dy) / l2, 0, 1); if (dist(b.px + dx * k, b.py + dy * k, d.x, d.y) > 14) continue;
        if (b.lightTarget !== d && Math.random() < .5) { b.dpass = d; continue; }
        b.dist = 1e9; d.hp -= b.dmg; d.vx += Math.cos(b.a) * 70; d.vy += Math.sin(b.a) * 70; F.sparks(d.x, d.y, b.a + Math.PI, d.level, 6); HP.audio.play('hit_armor', d.x, d.y, .7, 1.3); U.hitmarker(false, d.hp <= 0); F.text(d.x + rand(-8, 8), d.y - 18, String(Math.round(b.dmg)), '#e8ecf0', d.level); G.stats.hits++;
        if (d.hp <= 0) { down(d, true); break; } }
      if (d.dead) continue;
      if (d.tapT > 0) { d.tapT -= dt; if (!p.shotLight && !p.dead && p.level === d.level && dist(p.x, p.y, d.x, d.y) < p.w.range * 1.2 && L.los(p.x, p.y, d.x, d.y)) p.shotLight = d; }
      // where to: the loop, the last noise, or the man it has just marked
      d.cd -= dt; if (d.goalT > 0) { d.goalT -= dt; if (d.goalT <= 0) d.goal = null; }
      if (d.track > 0) { d.track -= dt; if (p.level === d.level && !p.dead && !p.hidden) { d.goal = { x: p.x, y: p.y }; d.goalT = 3; } }
      const tgt = d.goal || d.pts[d.pi], sp = d.goal ? 150 : 85;
      d.pT -= dt; if (!d.path || d.pT <= 0 || !d.pd || dist(d.pd.x, d.pd.y, tgt.x, tgt.y) > 60) { d.path = L.path(d.x, d.y, tgt.x, tgt.y, null) || []; d.pk = 0; d.pT = 1.2; d.pd = { x: tgt.x, y: tgt.y }; }
      let n = d.path[d.pk]; if (n && dist(d.x, d.y, n.x, n.y) < 18) n = d.path[++d.pk];
      if (!n || dist(d.x, d.y, tgt.x, tgt.y) < 26) { d.vx *= Math.exp(-3 * dt); d.vy *= Math.exp(-3 * dt); if (!d.goal) { d.wait += dt; if (d.wait > 1.6) { d.wait = 0; d.pi = (d.pi + 1) % d.pts.length; d.path = null; } } }
      else { const a = Math.atan2(n.y - d.y, n.x - d.x), k = Math.min(1, dt * 2.5); d.vx += (Math.cos(a) * sp - d.vx) * k; d.vy += (Math.sin(a) * sp - d.vy) * k; }
      d.x += d.vx * dt; d.y += d.vy * dt; if (Math.hypot(d.vx, d.vy) > 8) d.ang = HP.turnTo(d.ang, Math.atan2(d.vy, d.vx), 4 * dt);
      // the eye: stand in the pool with nothing between you and it
      const inC = !p.dead && p.level === d.level && !p.hidden && !(p.vanishT > 0) && !p.inCrowd && dist(d.x, d.y, p.x, p.y) < d.R && L.los(d.x, d.y, p.x, p.y);
      d.inC = inC; d.see = HP.clamp(d.see + (inC ? dt : -dt * 1.5), 0, .8); if (inC && d.see >= .8 && d.cd <= 0) mark(d);
    }
  };
  const nz0 = G.noise; G.noise = (x, y, level, radius, kind, src) => {
    if (G.drones && G.drones.length && kind !== 'step' && kind !== 'bark' && radius > 100 && !(src && src.team === 1)) for (const d of G.drones) if (!d.dead && d.level === level && !(d.track > 0) && dist(d.x, d.y, x, y) < radius * 1.2 + 120) { d.goal = { x, y }; d.goalT = 9; }
    return nz0(x, y, level, radius, kind, src);
  };
  const la0 = G.lightAt; G.lightAt = (level, x, y) => { let v = la0(level, x, y); if (G.drones && G.drones.length) for (const d of G.drones) if (!d.dead && d.level === level) { const q = dist(d.x, d.y, x, y); if (q < d.R && G.levels[level].los(d.x, d.y, x, y)) v += .85 * (1 - q / d.R * .6); } return Math.min(1, v); };
  // tap a drone to shoot it, exactly like a lamp or a camera
  const tap0 = U.hudTap; U.hudTap = (x, y) => {
    if (!HP.input.desktop && U.screen === 'play' && G.drones && G.drones.length) { const w = HP.render.w, hit = r => r && x > r[0] && x < r[2] && y > r[1] && y < r[3];
      if (!(x > w - 54 && y < 54) && !hit(U.wpR) && !(U.chips || []).some(q => hit(q.r))) { const p = G.player, wp = HP.screenToWorld(x, y), L = G.levels[p.level];
        for (const d of G.drones) if (!d.dead && d.level === p.level && d.a > .3 && dist(d.x, d.y, wp.x, wp.y) < 36) { if (dist(p.x, p.y, d.x, d.y) < p.w.range * 1.2 && L.los(p.x, p.y, d.x, d.y)) { p.shotLight = d; d.tapT = 2.5; } else F.text(d.x, d.y - 18, 'NO SHOT', '#889', p.level); return true; } } }
    return tap0(x, y);
  };
  // ---------------- THE SURGEON ----------------
  const flank = (e, L, p) => {
    const base = Math.atan2(e.y - p.y, e.x - p.x), opts = [];
    for (const off of [1.9, 2.5, 1.4]) for (const s of [1, -1]) for (const r of [170, 130]) { const a = base + off * s, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r, tx = Math.floor(x / T), ty = Math.floor(y / T); if (!L.walkable(tx, ty) || L.P(tx, ty).plat || !L.los(x, y, p.x, p.y)) continue; opts.push({ x: (tx + .5) * T, y: (ty + .5) * T }); }
    if (!opts.length) return null; const to = opts[Math.floor(Math.random() * Math.min(3, opts.length))], pa = L.path(e.x, e.y, to.x, to.y, e); return pa && pa.length ? to : null;
  };
  EP.b_surgeon = function (dt, L, p, d, vis, tgt, ta) {
    const B = this.sg || (this.sg = { st: null, t: 0, ph: 0, smokeT: 3.5, lungeT: 2.5, injCd: 0, injN: 0, dmg: 0, hp0: this.hp, hit: false, dodged: false, open: 0, dir: 0, to: null, n: { smoke: 0, lunge: 0, dodge: 0, hitP: 0 } });
    const lost = Math.max(0, B.hp0 - this.hp); B.hp0 = this.hp; const run = this.def.run * (B.ph ? 1.28 : 1); B.open -= dt;
    // half health: he stops and puts a needle in his own arm. Hurt him enough while he does it and it is wasted
    if (B.st === 'inject') {
      B.t -= dt; this.vx *= .5; this.vy *= .5; this.radioT = Math.max(this.radioT, .2); B.dmg += lost; if (Math.random() < dt * 16) green(this.x, this.y, this.level);
      if (B.dmg >= 55) { B.st = null; B.injCd = 7; B.injN++; this.crash = true; this.stagger(1.3, null); this.crash = false; B.open = 1.3; F.text(this.x, this.y - 46, 'INTERRUPTED', '#ffd070', this.level, true); HP.audio.play('glass', this.x, this.y, .5, 1.5); return; }
      if (B.t <= 0) { B.st = null; B.ph = 1; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * .08); B.hp0 = this.hp; B.smokeT = 1; B.lungeT = 1.2; U.banner(this.name + ' IS WIRED', 'Faster now. Do not let him breathe.', '#ff8040', 1.8); F.addShake(8); HP.audio.play('alert'); F.ring(this.x, this.y, 90, '110,255,150', this.level, .5); }
      return;
    }
    B.injCd -= dt;
    if (!B.ph && B.injN < 3 && B.injCd <= 0 && this.hp < this.maxHp * .5 && (B.st === null || B.st === 'recover')) { B.st = 'inject'; B.t = 1.7; B.dmg = 0; free(this); F.text(this.x, this.y - 46, 'INJECTING', '#7fe0a0', this.level, true); HP.audio.play('reload', this.x, this.y, .8, .7); return; }
    if (B.st === 'wind') { B.t -= dt; this.vx *= .5; this.vy *= .5; if (B.t > .18) B.dir = HP.turnTo(B.dir, ta, 7 * dt); this.ang = this.aim = B.dir; if (B.t <= 0) { B.st = 'lunge'; B.t = .34; B.hit = false; B.dodged = false; B.n.lunge++; HP.audio.play('whoosh', this.x, this.y, 1, 1.3); } return; }
    if (B.st === 'lunge') {
      B.t -= dt; this.ang = this.aim = B.dir; const nx = this.x + Math.cos(B.dir) * 26, ny = this.y + Math.sin(B.dir) * 26;
      if (L.walkable(Math.floor(nx / T), Math.floor(ny / T))) { this.vx = Math.cos(B.dir) * 700; this.vy = Math.sin(B.dir) * 700; } else { this.vx = this.vy = 0; B.t = 0; }
      if (Math.random() < dt * 40) F.dust(this.x, this.y, this.level, 1);
      if (!B.hit && !B.dodged && !p.dead && p.level === this.level && d < 46) { if (p.state === 'roll' || p.state === 'dive') { B.dodged = true; B.n.dodge++; } else if (!(p.invuln > 0)) { B.hit = true; B.n.hitP++; p.hurtMelee(B.ph ? 42 : 36, B.dir); F.blood(p.x, p.y, B.dir, this.level, 1.5); F.addShake(9); } }
      if (B.t <= 0) { this.vx *= .2; this.vy *= .2; B.lungeT = B.ph ? rand(2.4, 3.4) : rand(3.8, 5.2);
        if (B.dodged) { B.st = null; this.crash = true; this.stagger(1.7, null); this.crash = false; B.open = 1.7; F.text(this.x, this.y - 46, 'OFF BALANCE', '#ffd070', this.level, true); HP.audio.play('bodyfall', this.x, this.y, .6, 1.3); }
        else { B.st = 'recover'; B.t = B.hit ? .35 : .6; } }
      return;
    }
    if (B.st === 'recover') { B.t -= dt; this.vx *= .7; this.vy *= .7; if (B.t <= 0) B.st = null; return; }
    if (B.st === 'dash') { B.t -= dt; const done = this.goTo(B.to, run * 1.85, dt, L); if (Math.random() < dt * 25) F.dust(this.x, this.y, this.level, 1); if (done || B.t <= 0 || dist(this.x, this.y, B.to.x, B.to.y) < 30) { B.st = null; B.lungeT = Math.min(B.lungeT, .35); this.restT = Math.min(this.restT, .2); } return; }
    B.smokeT -= dt; B.lungeT -= dt;
    // the blade: a red lane, then he is through it
    if (vis && d > 70 && d < 250 && B.lungeT <= 0 && this.burstN <= 0 && L.los(this.x, this.y, p.x, p.y)) { B.st = 'wind'; B.t = B.wind = B.ph ? .5 : .68; B.dir = ta; free(this); F.ring(this.x, this.y, 60, '255,80,60', this.level, .4); HP.audio.play('alert', this.x, this.y, .5, 1.8); if (!G.foes.hint.sg) { G.foes.hint.sg = 1; F.text(this.x, this.y - 58, 'ROLL THROUGH THE BLADE', '#ffd070', this.level); } return; }
    // smoke at his own feet, out of it on your flank
    if (B.smokeT <= 0 && d < 460 && (vis || d < 200) && this.burstN <= 0) { B.smokeT = B.ph ? rand(5.5, 7.5) : rand(8.5, 11.5); const to = flank(this, L, p); if (to) { smokeAt(this, 6.5); B.n.smoke++; B.st = 'dash'; B.to = to; B.t = 1.6; free(this); this.path = null; return; } }
    // between tricks: circles close and fires short bursts
    this.shootLogic(dt, L, p, d, vis, 330);
    if (this.thinkT <= 0) { this.thinkT = rand(.7, 1.3); this.strafe = Math.random() < .5 ? 1 : -1; }
    if (!vis || d > 210) this.goTo(tgt, run, dt, L);
    else { const a = ta + Math.PI / 2 * this.strafe + (d > 130 ? -.5 : .35) * this.strafe, sp = run * (this.burstN > 0 ? .45 : .75), nx = this.x + Math.cos(a) * 30, ny = this.y + Math.sin(a) * 30; if (L.walkable(Math.floor(nx / T), Math.floor(ny / T))) { this.vx = HP.lerp(this.vx, Math.cos(a) * sp, Math.min(1, dt * 6)); this.vy = HP.lerp(this.vy, Math.sin(a) * sp, Math.min(1, dt * 6)); } else this.strafe *= -1; }
  };
  // ---------------- VANE ----------------
  const perches = (e, L) => {
    const c = [], x0 = Math.floor(e.home.x / T), y0 = Math.floor(e.home.y / T), R = 22;
    for (let ty = Math.max(1, y0 - R); ty < Math.min(L.h - 1, y0 + R); ty++) for (let tx = Math.max(1, x0 - R); tx < Math.min(L.w - 1, x0 + R); tx++) {
      if ((tx + ty) % 2 || !L.walkable(tx, ty)) continue; const q = L.P(tx, ty); if (q.door || q.plat || q.stairs || q.exfil || q.void) continue;
      const x = (tx + .5) * T, y = (ty + .5) * T; let s = 0, mx = 0; for (let i = 0; i < 8; i++) { const r = L.ray(x, y, i * Math.PI / 4, 720, (ax, ay) => L.blocksShot(ax, ay)); s += r; mx = Math.max(mx, r); } c.push({ x, y, s: s + mx });
    }
    c.sort((a, b) => b.s - a.s); const out = [];
    for (const sep of [300, 190]) { for (const q of c) { if (out.length >= 5) break; if (out.some(o => dist(o.x, o.y, q.x, q.y) < sep)) continue; const pa = dist(e.x, e.y, q.x, q.y) < 60 || L.path(e.x, e.y, q.x, q.y, e); if (pa === true || (pa && pa.length)) out.push(q); } if (out.length >= 3) break; }
    return out;
  };
  EP.b_vane = function (dt, L, p, d, vis, tgt, ta) {
    const V = this.vn || (this.vn = { st: 'move', t: 0, pts: perches(this, L), cur: null, shots: 0, dmg: 0, hp0: this.hp, util: 0, cqc: false, moveT: 0, blindT: 0, a: this.aim, aimD: 1.3, n: { shots: 0, moves: 0, smoke: 0, flash: 0 } });
    V.dmg += Math.max(0, V.hp0 - this.hp); V.hp0 = this.hp; const k = this.hp / this.maxHp;
    // last third: the rifle is slung and he comes in with the sidearm
    if (!V.cqc && k < .34) { V.cqc = true; V.st = 'cqc'; const w = this.weapon = Object.assign({}, HP.WEAPONS.pistol); w.suppressed = 0; w.noise = 560; w.snd = 'shot'; w.speed *= .5; w.dmg = Math.round(w.dmg * 1.2); this.ammo = w.mag; this.reloadT = 0; this.def = Object.assign({}, this.def, { burst: [2, 4], rest: [.35, .7], aim: .3, run: 240 }); free(this); smokeAt(this, 5); V.n.smoke++; U.banner(this.name + ' DRAWS HIS SIDEARM', 'He is coming to finish it.', '#ff8040', 1.8); F.addShake(6); HP.audio.play('alert'); }
    if (V.cqc) return this.b_gunman(dt, L, p, d, vis, tgt, ta);
    const pick = () => { let best = null, bs = -1e9; for (const q of V.pts) { if (q === V.cur) continue; const dp = dist(q.x, q.y, p.x, p.y); if (dp < 300) continue; const s = (L.los(q.x, q.y, p.x, p.y) ? 600 : 0) + Math.min(dp, 750) - dist(q.x, q.y, this.x, this.y) * .25 + rand(0, 160); if (s > bs) { bs = s; best = q; } } return best; };
    const relocate = (cover) => {
      const q = pick(); if (!q) return false; V.cur = q; V.st = 'move'; V.moveT = 0; V.shots = 0; V.dmg = 0; V.blindT = 0; V.n.moves++; this.path = null;
      if (cover) { if (vis && d < 340 && V.util++ % 2 === 0) { G.throwUtil(this, 'flash', p.x, p.y); V.n.flash++; this.say('flashb', true); } else { smokeAt(this, 6); V.n.smoke++; } }
      return true;
    };
    if (V.st === 'move') {
      if (!V.cur && !relocate(false)) V.cur = { x: this.x, y: this.y };
      V.moveT += dt; const done = this.goTo(V.cur, this.def.run * 1.2, dt, L);
      // crowd him while he moves and he snaps a round off from the hip
      V.snapT = (V.snapT || 0) - dt; if (vis && d < 190 && V.snapT <= 0) { V.snapT = 1.1; this.aim = ta; this.spreadMul = 1.4; G.fire(this, this.weapon, this.x + Math.cos(ta) * 24, this.y + Math.sin(ta) * 24, ta, .55); this.an.rec.v -= 110; V.n.snap = (V.n.snap || 0) + 1; }
      if (done || dist(this.x, this.y, V.cur.x, V.cur.y) < 22) { V.st = 'hold'; V.t = .45; V.blindT = 0; } else if (V.moveT > 7) { V.moveT = 0; relocate(false); }
      return;
    }
    this.vx *= .7; this.vy *= .7;
    if (V.st === 'hold') {
      V.t -= dt; V.a = this.aim; V.blindT = vis ? 0 : V.blindT + dt;
      if ((vis && d < 260 && relocate(true)) || (V.dmg > 90 && relocate(true)) || (V.blindT > 3.5 && relocate(false))) return;
      if (V.t <= 0 && vis && d < 950) { V.st = 'aim'; V.t = V.aimD = k < .67 ? 1.05 : 1.3; V.a = this.aim; HP.audio.play('reload', this.x, this.y, .5, 1.6); }
      return;
    }
    if (V.st === 'aim') {   // a long red line that settles on you, then one heavy round. Cover stops it; so does being somewhere else
      V.t -= dt; if (V.t > .24) { V.a = HP.turnTo(V.a, ta, 2.6 * dt); V.led = false; } else if (!V.led) { V.led = true; if (vis) { const tt = d / this.weapon.speed + .2; V.a = Math.atan2(p.y + p.vy * tt * .85 - this.y, p.x + p.vx * tt * .85 - this.x); } }
      this.aim = V.a;
      if (vis && d < 200 && V.t > .3 && relocate(true)) return;
      if (V.t <= 0) { const w = this.weapon, m = { x: this.x + Math.cos(V.a) * 30, y: this.y + Math.sin(V.a) * 30 }, bl = L.blocksShot(Math.floor(m.x / T), Math.floor(m.y / T)); this.spreadMul = .25; const n0 = G.bullets.length; G.fire(this, w, bl ? this.x : m.x, bl ? this.y : m.y, V.a, 1.15); for (let i = n0; i < G.bullets.length; i++) { G.bullets[i].sx = m.x; G.bullets[i].sy = m.y; }
        this.an.rec.v -= 150; if (this.shownA > .3) F.addShake(3); V.shots++; V.n.shots++; V.st = 'hold'; V.t = rand(.9, 1.3); if (V.shots >= (k < .67 ? 2 : 3)) relocate(true); }
    }
  };
  // ---------------- per-frame ----------------
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    us0(dt); if (!G.foes || G.done) return; const add = [];
    for (const e of G.enemies) {
      if (e.dead) continue; const D = e.def;
      if (e.type === 'dog') dogStep(e, dt);
      else if (D.medic) medicIdle(e, dt);
      else if (D.hunter) hunterStep(e, dt);
      else if (D.droneop) { if (!e.drone && !e.droneInit) { e.droneInit = 1; mkDrone(e); } if (e.drone && !e.drone.dead && e.state !== 'combat' && Math.hypot(e.vx, e.vy) < 20) e.radioT = Math.max(e.radioT, .25); }
      else if (D.handler && !e.dog && !e.dogInit) {   // listed in a contract or sent in later: he brings his own hound
        e.dogInit = 1; let dg = null, bd = 500; for (const q of G.enemies) if (q.type === 'dog' && !q.dead && !q.handler && q.level === e.level) { const d = dist(q.x, q.y, e.x, e.y); if (d < bd) { bd = d; dg = q; } }
        if (!dg) { dg = new HP.Enemy('dog', e.level, e.x + 26, e.y + 18, null, { face: e.ang, reinforce: e.reinforce }); if (e.patrol) { dg.patrol = e.patrol; dg.pi = e.pi; dg.state = 'patrol'; } add.push(dg); A.preload('dog'); if (e.state === 'search' || e.state === 'combat') dg.alertTo(G.lkp || G.player, true); }
        e.dog = dg; dg.handler = e;
      }
    }
    for (const dg of add) G.enemies.push(dg);
    updDrones(dt);
    // the stock boss tip talks about a charge and a wall: keep it for the man it was written for
    { const fb = G.enemies.some(e => !e.dead && e.def.foe && e.def.boss && e.state === 'combat'), kb = G.enemies.some(e => !e.dead && e.def.boss && !e.def.foe); if (fb && !kb && !U.tipSeen.boss) U.tipSeen.boss = 'foe'; else if (!fb && U.tipSeen.boss === 'foe') delete U.tipSeen.boss; }
    // the siege: from the third wave on, each wave brings a medic
    const R = G.raid; if (R && R.wave !== G.foes.wave) { G.foes.wave = R.wave; if (R.wave >= 3) { let e = null; for (const q of G.enemies) if (!q.dead && q.reinforce && (q.type === 'guard' || q.type === 'rifle') && q.hp >= q.maxHp) e = q; if (e) { const n = convert(e, 'medic'); n.alertTo({ x: G.player.x, y: G.player.y, level: G.player.level }, true); } } }
  };
  // ---------------- drawing (emissive pass, additive) ----------------
  G.drawFoes = (c, level, t) => {
    const p = G.player, L = G.levels[level];
    for (const d of G.drones || []) {
      if (d.level !== level || d.a < .03) continue; const al = d.a, hot = d.see > .05 || d.track > 0, fall = d.dead ? Math.min(1, d.fall / .7) : 0, h = 1 - fall, bob = Math.sin(d.t * 3) * 1.5 * h, by = d.y + bob - 4 * h;
      if (!d.dead) { const col = hot ? '255,90,70' : '190,225,255', g = c.createRadialGradient(d.x, d.y, 4, d.x, d.y, d.R); g.addColorStop(0, `rgba(${col},${.2 * al})`); g.addColorStop(.75, `rgba(${col},${.1 * al})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(d.x, d.y, d.R, 0, 7); c.fill();
        c.strokeStyle = `rgba(${col},${.4 * al})`; c.lineWidth = 1; c.setLineDash([4, 6]); c.lineDashOffset = -t * 14; c.beginPath(); c.arc(d.x, d.y, d.R - 2, 0, 7); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
        if (d.see > .02) { c.strokeStyle = `rgba(255,70,50,${.9 * al})`; c.lineWidth = 2.5; c.beginPath(); c.arc(d.x, d.y, d.R - 2, -Math.PI / 2, -Math.PI / 2 + TAU * d.see / .8); c.stroke(); } }
      c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgba(0,0,0,${.32 * al})`; c.beginPath(); c.ellipse(d.x + 9 * h, d.y + 12 * h, 11, 8, 0, 0, 7); c.fill();
      c.save(); c.translate(d.x, by); c.rotate(d.ang + d.spin); const sc = 1 + .18 * h; c.scale(sc, sc); c.globalAlpha = al; c.lineCap = 'round';
      c.strokeStyle = '#4a525c'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-9, -9); c.lineTo(9, 9); c.moveTo(-9, 9); c.lineTo(9, -9); c.stroke();
      for (const [rx, ry] of [[-9, -9], [9, 9], [-9, 9], [9, -9]]) { c.fillStyle = 'rgba(205,220,235,.3)'; c.beginPath(); c.arc(rx, ry, 6.5, 0, 7); c.fill(); const ra = t * 40 + rx; c.strokeStyle = 'rgba(235,242,250,.6)'; c.lineWidth = .9; c.beginPath(); c.moveTo(rx - Math.cos(ra) * 6, ry - Math.sin(ra) * 6); c.lineTo(rx + Math.cos(ra) * 6, ry + Math.sin(ra) * 6); c.stroke(); }
      c.fillStyle = '#20252c'; c.fillRect(-5.5, -4.5, 11, 9); c.fillStyle = '#6a7480'; c.fillRect(-5.5, -4.5, 11, 1.6); c.fillStyle = '#0c0e11'; c.beginPath(); c.arc(3.5, 0, 2.6, 0, 7); c.fill();
      c.restore(); c.globalAlpha = 1;
      if (!d.dead && d.hp < 30) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(d.x - 12, d.y + 18, 24, 3); c.fillStyle = '#e24a3a'; c.fillRect(d.x - 12, d.y + 18, 24 * Math.max(0, d.hp / 30), 3); }
      c.globalCompositeOperation = 'lighter';
      if (!d.dead) { const bl = Math.sin(t * 9 + d.t) > 0; c.fillStyle = hot ? `rgba(255,70,50,${al})` : `rgba(90,255,130,${(bl ? .95 : .3) * al})`; c.beginPath(); c.arc(d.x, by, 2, 0, 7); c.fill(); }
    }
    for (const e of G.enemies) {
      if (e.dead || e.level !== level || e.shownA < .3) continue;
      if (e.healE && e.healT > 0) { const q = e.healE; c.strokeStyle = 'rgba(110,255,150,.9)'; c.lineWidth = 2.5; c.beginPath(); c.arc(q.x, q.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, e.healT / 2)); c.stroke(); c.strokeStyle = 'rgba(110,255,150,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(q.x, q.y); c.stroke(); }
      const B = e.sg;
      if (B && e.state === 'combat' && !(e.stag > 0)) {
        if (B.st === 'wind' || B.st === 'lunge') { const k = B.st === 'lunge' ? 1 : 1 - B.t / (B.wind || .68), len = Math.min(250, L.ray(e.x, e.y, B.dir, 250, (tx, ty) => !L.walkable(tx, ty))); c.lineCap = 'butt'; c.strokeStyle = `rgba(255,60,40,${.14 + k * .34})`; c.lineWidth = 24; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + Math.cos(B.dir) * len, e.y + Math.sin(B.dir) * len); c.stroke();
          c.strokeStyle = `rgba(235,245,255,${.5 + k * .5})`; c.lineWidth = 1.6; const bx = e.x + Math.cos(B.dir + .6) * 20, by = e.y + Math.sin(B.dir + .6) * 20; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(B.dir) * (16 + k * 10), by + Math.sin(B.dir) * (16 + k * 10)); c.stroke(); c.lineCap = 'round'; }
        if (B.st === 'inject') { c.strokeStyle = 'rgba(110,255,150,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y, 26, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - Math.max(0, B.t) / 1.7)); c.stroke(); c.strokeStyle = 'rgba(255,208,112,.9)'; c.beginPath(); c.arc(e.x, e.y, 31, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, B.dmg / 55)); c.stroke(); }
      }
      const V = e.vn;
      if (V && V.st === 'aim' && e.state === 'combat' && !(e.stag > 0)) { const k = 1 - Math.max(0, V.t) / V.aimD, ca = Math.cos(V.a), sa = Math.sin(V.a); let len = L.ray(e.x, e.y, V.a, 980, (tx, ty) => L.blocksShot(tx, ty)); const px = p.x - e.x, py = p.y - e.y, along = px * ca + py * sa; if (along > 0 && along < len && Math.abs(py * ca - px * sa) < 13 && !p.dead) len = along;
        const ex = e.x + ca * len, ey = e.y + sa * len, lock = V.t < .24, fl = lock ? .75 + Math.sin(t * 60) * .25 : 1; c.lineCap = 'butt'; c.strokeStyle = `rgba(255,40,40,${(.1 + k * .22) * fl})`; c.lineWidth = 5 + k * 3; c.beginPath(); c.moveTo(e.x + ca * 28, e.y + sa * 28); c.lineTo(ex, ey); c.stroke();
        c.strokeStyle = lock ? `rgba(255,235,225,${fl})` : `rgba(255,50,45,${.4 + k * .55})`; c.lineWidth = 1 + k * 1.3; c.beginPath(); c.moveTo(e.x + ca * 28, e.y + sa * 28); c.lineTo(ex, ey); c.stroke(); c.fillStyle = `rgba(255,70,60,${.5 + k * .5})`; c.beginPath(); c.arc(ex, ey, 2.5 + k * 3, 0, 7); c.fill(); c.lineCap = 'round'; }
    }
  };
})();
