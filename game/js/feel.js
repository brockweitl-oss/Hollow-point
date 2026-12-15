// Feel: the moment-to-moment tells. Who is noticing you and how long you have, a beat to answer the first man who makes you, how far a
// sound carries and who heard it, men you have studied staying on the plan, cones that match what a guard sees, clean work paying
// back, and the tells of a loud fight (reloads, grenades, flanks, the door the squad is about to use). Every feature has one switch.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, T = HP.T, EP = HP.Enemy.prototype, dist = HP.dist;
  const FEEL = HP.FEEL = {
    warn: 1,     // 1  HUD wedge toward each guard whose suspicion is moving, filled with it
    reflex: 1,   // 2  slow-motion beat on the first man who makes you; drop him inside it and nobody knows
    steps: 1,    // 3a ring at the feet: how far these footsteps carry
    heard: 1,    // 3b true reach of a loud noise, and a "?" on each guard who heard it
    track: 1,    // 4  a guard studied in clear sight stays marked through walls and fog for a while
    cones: 1,    // 5  the drawn cone uses the same range rules as canSee
    refund: 1,   // 6a DEAD EYE back for kills on men who never saw you, more for a quick run of them
    rooms: 1,    // 6b CLEAN ROOM bonus
    reload: 1,   // 7a marker over a reloading guard
    nades: 1,    // 7b landing marker and fuse ring for enemy grenades
    calls: 1,    // 7c flank / push callout and screen-edge arrow
    entry: 1,    // 7d marker on the way in a reinforcement squad is about to use
  };
  const N = HP.FEEL_N = { reflexT: 1.1, reflexScale: .3, reflexCd: 20, trackSee: .6, trackT: 12, refund: 10, chainT: 10, chain: [1, 1.5, 2], roomMin: 2, roomXp: [20, 10, 60], roomGold: [10, 5, 30], roomR: 6, qT: 1.8, callT: 2.6, entryLead: 2.5 };
  const stairsTo = (p, lv) => lv === p.level || !HP.wayTo ? null : HP.wayTo(p, lv);

  // ---------- state ----------
  const st0 = G.start; G.start = m => {
    st0(m);
    const X = G.feel = { rx: null, rxo: { e: null, t: 0 }, rxAt: -99, rxN: 0, rxWon: 0, pc: null, capOn: 0, capN: 0, cap: [], heard: [], rings: [], ri: 0, chainN: 0, chainAt: -99, rooms: [], stepShow: false, stepHot: false, stepTo: 0, stepR: 0, stepA: 0,
      ent: [], entN: 0, entEta: 0, entT: 0, callAt: -99, dt0: 0, drawn: { warn: 0, q: 0, track: 0, reload: 0, nade: 0, call: 0, entry: 0, step: 0, ring: 0 } };
    for (let i = 0; i < 4; i++) X.rings.push({ on: 0, x: 0, y: 0, r: 0, t: 0, level: 0, n: 0 });
    for (let i = 0; i < 4; i++) X.ent.push({ x: 0, y: 0, level: 0, wx: 0, wy: 0, show: false });
    // 6b. every post belongs to the named room nearest where he stands
    for (const r of m.intel?.rooms || []) X.rooms.push({ name: r.name, level: r.level, x: r.x * T, y: r.y * T, list: [], dirty: 0, paid: 0 });
    for (const e of G.enemies) { if (!e.weapon || e.reinforce || e.vip || e.def.boss) continue; let b = null, bd = N.roomR * T; for (const r of X.rooms) { if (r.level !== e.level) continue; const d = dist(r.x, r.y, e.home.x, e.home.y); if (d < bd) { bd = d; b = r; } } if (b) { b.list.push(e); e.froom = b; } }
  };

  // ---------- 2. reflex window ----------
  // The man who has just made you by sight, on a calm contract, freezes for a beat before the usual chain (challenge aside, that is: spot,
  // shout, radio). Nothing of the chain has run yet, so if he goes down inside the beat there is nothing to undo: no spotted count, no witness.
  const SENT = {};
  function holdSet(s) { if (s === 'combat') throw SENT; return EP.setState.call(this, s); }
  const reflexOK = (X, e) => {
    const p = G.player; if (X.pc !== e || X.rx || G.done || p.dead || G.raid || G.mission.training || G.time - X.rxAt < N.reflexCd) return false;
    if (!e.weapon || e.def.boss || e.vip || e.rangeTarget || e.gdSurr || e.hostileT > 0 || e.gknow || e.level !== p.level || e.state === 'combat' || G.alarm.on || G.alert >= 2) return false;
    for (const o of G.enemies) if (o !== e && !o.dead && (o.state === 'combat' || o.state === 'alarmrun' || o.state === 'search' || o.state === 'challenge')) return false;
    return true;
  };
  const beginReflex = (X, e) => {
    const rx = X.rx = X.rxo; rx.e = e; rx.t = N.reflexT; X.rxAt = G.time; X.rxN++; e.frx = 1; e.sus = 1; e.seen = true;
    F.slowmo(N.reflexScale, N.reflexT); HP.audio.play('focus', null, null, .5, .85); F.text(e.x, e.y - 48, 'REFLEX', '#ffd060', e.level, true);
  };
  const endReflex = X => { const rx = X.rx; if (!rx) return; const e = rx.e; X.rx = null; rx.e = null; e.frx = 0; if (e.dead || e.grabbed || e.state === 'combat' || G.enemies.indexOf(e) < 0) return; e.sus = 1; e.spot(); };
  const pc0 = EP.perceive; EP.perceive = function (dt, L) { const X = G.feel; if (!X) return pc0.call(this, dt, L); const was = X.pc; X.pc = this; try { return pc0.call(this, dt, L); } finally { X.pc = was; } };
  const sp0 = EP.spot; EP.spot = function () {
    const X = G.feel; if (!X || !FEEL.reflex) return sp0.call(this);
    if (this.frx) return;                                  // inside his own beat: not yet
    if (X.rx && X.rx.e !== this) endReflex(X);             // a second man has him: the beat is over and the first one calls it as usual
    if (!reflexOK(X, this)) return sp0.call(this);
    this.setState = holdSet;                               // a challenge or any other answer short of combat goes ahead untouched
    try { return sp0.call(this); } catch (err) { if (err !== SENT) throw err; delete this.setState; beginReflex(X, this); } finally { delete this.setState; }
  };
  const up0 = EP.update; EP.update = function (dt) {
    if (!this.frx || this.dead || this.grabbed) return up0.call(this, dt);
    const p = G.player; this.st += dt; this.vx *= .6; this.vy *= .6; this.sus = 1; this.seen = true; this.look(Math.atan2(p.y - this.y, p.x - this.x), 9, dt); this.ang = HP.turnTo(this.ang, this.aim, 8 * dt);
  };

  // ---------- 6. clean play pays ----------
  const unseen = e => !!e.frx || (e.state !== 'combat' && e.state !== 'alarmrun' && e.state !== 'search' && e.state !== 'challenge' && e.state !== 'gdflee' && e.state !== 'gdsurr' && !e.gdSurr && !(e.hostileT > 0) && !e.gknow);
  const hot = () => { if (G.alarm.on) return true; for (const o of G.enemies) if (!o.dead && (o.state === 'combat' || o.state === 'alarmrun' || o.state === 'search')) return true; return false; };
  const k0 = EP.kill; EP.kill = function (o) {
    const X = G.feel, p = G.player; if (!X || this.dead || !p) return k0.call(this, o);
    const rxk = !!(X.rx && X.rx.e === this), clean = unseen(this); if (rxk) { X.rx.e = null; X.rx = null; this.frx = 0; }
    const r = k0.call(this, o);
    if (!this.dead) { if (rxk) { this.sus = 1; this.spot(); } return r; }
    if (rxk) { X.rxWon++; F.slowT = Math.min(F.slowT, .12); }
    let line = null, gain = 0;
    if (FEEL.refund && clean && !p.dead && !p.execSeq && !p.focusOn) {
      X.chainN = G.time - X.chainAt <= N.chainT ? Math.min(X.chainN + 1, N.chain.length) : 1; X.chainAt = G.time; const mult = N.chain[X.chainN - 1];
      gain = Math.round(o && o.takedown ? N.refund * (mult - 1) : N.refund * mult);   // a takedown already returns 25 where it is made: only the run bonus is added
      if (gain > 0) { p.focus = Math.min(100, p.focus + gain); X.lastGain = gain; if (X.chainN > 1 || rxk) line = (rxk ? 'REFLEX' : 'UNSEEN') + (X.chainN > 1 ? ' x' + mult : '') + '  +' + gain + ' DEAD EYE'; }
    }
    const rm = this.froom;
    if (FEEL.rooms && rm && !rm.paid) {
      if (!clean || hot()) rm.dirty = 1;
      if (!rm.dirty && rm.list.length >= N.roomMin && rm.list.every(q => q.dead)) {
        const n = rm.list.length, xp = Math.min(N.roomXp[2], N.roomXp[0] + N.roomXp[1] * n), gold = Math.min(N.roomGold[2], N.roomGold[0] + N.roomGold[1] * n);
        rm.paid = 1; HP.addXP(xp); p.coins += gold; line = 'CLEAN ROOM  ' + rm.name + '  +' + xp + ' XP  +' + gold + ' GOLD'; HP.audio.play('loot_rare', null, null, .45);
      }
    }
    if (line) U.addFeed(line, line.charCodeAt(0) === 67 ? '#7fd0a0' : '#8fd0ff'); else if (gain > 0) F.text(p.x, p.y - 44, '+' + gain + ' DEAD EYE', '#8fd0ff', p.level);
    return r;
  };

  // ---------- 3b. who heard that ----------
  const hr0 = EP.hear; EP.hear = function (x, y, kind, k, src) {
    const X = G.feel; if (!X || !X.capOn) return hr0.call(this, x, y, kind, k, src);
    const s0 = this.sus, a0 = this.state, h0 = this.hostileT, t0 = this.st, r = hr0.call(this, x, y, kind, k, src);
    if (this.sus !== s0 || this.state !== a0 || this.hostileT !== h0 || this.st < t0) X.cap[X.capN++] = this;
    return r;
  };
  const nz0 = G.noise; G.noise = (x, y, level, radius, kind, src) => {
    const X = G.feel; if (!X || !FEEL.heard || src !== G.player || X.capOn) return nz0(x, y, level, radius, kind, src);
    const n0 = G.noises.length; X.capOn = 1; X.capN = 0; try { nz0(x, y, level, radius, kind, src); } finally { X.capOn = 0; }
    let n = null; for (let i = n0; i < G.noises.length; i++) if (G.noises[i].mine) { n = G.noises[i]; break; }
    if (!n) return;
    X.heard.length = 0; for (let i = 0; i < X.capN; i++) { const e = X.cap[i]; X.cap[i] = null; e.fq = G.time + N.qT; X.heard.push(e); }
    if (kind === 'step' && (radius === G.player.noiseR || n.r < 120)) return;       // footsteps mark who heard them, but their reach is the ring at his feet
    let g = X.rings[(X.ri + 3) % 4]; if (!(g.on && g.t < .12 && g.level === n.level && dist(g.x, g.y, n.x, n.y) < 60)) { g = X.rings[X.ri]; X.ri = (X.ri + 1) % 4; g.t = 0; }
    g.on = 1; g.x = n.x; g.y = n.y; g.r = n.r; g.level = n.level; g.n = X.heard.length;
  };

  // ---------- 5. honest cones ----------
  // render.js asks here for the reach of the cone it is about to draw. Same terms, in the same order, as canSee and the layers on top of it.
  HP.coneRange = (e, p, visK, boost) => {
    if (!FEEL.cones) return e.def.vision * HP.lerp(.2, 1, visK) * boost;
    let R = e.def.vision * HP.lerp(.2, 1, Math.max(e.def.scope || 0, visK)) * boost; const s = p.state;                                   // a scope does not care how dark he is
    if (s === 'hang' || s === 'rappel' || s === 'climb') R = Math.min(R, 190);                                                            // outside on the rope
    if (G.gd && !G.power.on && p.light < .3 && !(p.an.flash > 0) && !p.torch) R = Math.min(R, 105);                                     // power cut: arm's length
    if (s === 'ledge' || s === 'mvpull' || (s === 'mvin' && p.st > .2)) R = Math.min(R, T * (p.mvm && p.mvm.via ? 2 : 1.2));          // below the lip
    const dz = HP.disguiseReach ? HP.disguiseReach(e, p) : 0; if (dz > 0) R = Math.min(R, dz);                                           // in their uniform
    return R;
  };

  // ---------- helpers shared by the tick, the drawing and the tests ----------
  const stepReach = p => { const r = p.noiseR * HP.M.stepNoise; if (!(r > 0)) return 0; return r * (G.mission.rain && G.levels[p.level].at(p.x, p.y).outside ? .65 : 1) * (G.thunderT > 0 ? .45 : 1); };
  const tracked = e => !e.dead && e.ftT > G.time;
  const trackedShown = e => FEEL.track && tracked(e) && e.level === G.player.level && e.shownA < .5;
  const reloadShown = e => FEEL.reload && !e.dead && e.reloadT > 0 && !!e.weapon && e.level === G.player.level && (e.shownA > .3 || tracked(e));
  const nadeMark = n => {
    if (n.team !== 1 || !HP.UTIL[n.kind]) return null;
    if (n.fmx == null) { const g = 520, tl = (n.vz + Math.sqrt(n.vz * n.vz + 2 * g * Math.max(0, n.z))) / g; let dx = n.vx * tl, dy = n.vy * tl; const D = Math.hypot(dx, dy), L = G.levels[n.level];
      if (D > 1) { const d = L.ray(n.x, n.y, Math.atan2(dy, dx), D, (tx, ty) => L.blocksShot(tx, ty)); if (d < D) { dx *= Math.max(0, d - 10) / D; dy *= Math.max(0, d - 10) / D; } }
      n.fmx = n.x + dx; n.fmy = n.y + dy; n.ff0 = Math.max(.1, n.fuse); }
    if (n.z <= 0 && n.t > .1) n.fland = 1; if (n.fland) { n.fmx = n.x; n.fmy = n.y; }
    return n;
  };
  HP.feel = { stepReach, tracked, trackedShown, reloadShown, nadeMark, unseen };

  // ---------- per-frame logic ----------
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    us0(dt); const X = G.feel; if (!X || G.done) return; const p = G.player, L = G.levels[p.level];
    if (X.rx) { const e = X.rx.e; if (p.dead || e.dead || G.enemies.indexOf(e) < 0) { X.rx.e = null; X.rx = null; e.frx = 0; } else { X.rx.t -= dt / Math.max(.05, F.timeScale) + Math.min(.15, G.clockDebt || 0); if (X.rx.t <= 0) endReflex(X); } }
    const sr = FEEL.steps && !p.dead ? stepReach(p) : 0; let anyHot = false, near = false, reach = false;
    for (const e of G.enemies) {
      if (e.dead) continue; const cmb = e.state === 'combat'; if (cmb || e.state === 'alarmrun') anyHot = true;
      const role = cmb ? e.role || null : null; if (role !== e.frole) { if (FEEL.calls && (role === 'flank' || role === 'assault') && e.level === p.level && !e.def.boss) { e.fcall = G.time + N.callT; e.fcallK = role === 'flank' ? 'FLANK' : 'PUSH'; } e.frole = role; }
      if (e.level !== p.level) continue;
      if (FEEL.track) { if (e.shownA > .95) { e.ftS = (e.ftS || 0) + dt; if (e.ftS >= N.trackSee - .12) e.ftT = G.time + N.trackT; } else e.ftS = 0; }   // shownA takes an eighth of a second of sight to fill
      if (sr > 0 && e.weapon && !cmb) { const d = dist(e.x, e.y, p.x, p.y); if (d < sr * 2) { near = true; if (!reach && d < sr && (d * 1.45 < sr || L.los(p.x, p.y, e.x, e.y))) reach = true; } }
    }
    X.stepShow = sr > 0 && near && !anyHot; X.stepHot = reach; if (sr > 0) X.stepTo = sr;
    // 7d. the way in the next squad will use, a couple of seconds ahead
    X.entT -= dt; if (X.entT <= 0) { X.entT = .4; X.entN = 0; if (FEEL.entry) {
      const m = G.mission, A = G.alarm, D = G.dir, add = (q, lv) => { if (!q || X.entN >= X.ent.length) return; const s = X.ent[X.entN++]; s.x = q.x; s.y = q.y; s.level = lv; const w = stairsTo(p, lv); s.show = lv === p.level || !!w; s.wx = w ? w.x : q.x; s.wy = w ? w.y : q.y; };
      if (G.raid && m.raid) { const R = G.raid, M = m.raid, gap = R.wave === 0 ? 4 : M.gap; if (R.wave < M.waves.length && R.t > 0 && gap - R.t <= N.entryLead && !G.enemies.some(e => !e.dead && !e.gdSurr)) { X.entEta = gap - R.t; const n = Math.min(M.waves[R.wave].length, M.spawns.length); for (let i = 0; i < n; i++) add(M.spawns[(i + R.wave + 1) % M.spawns.length], 0); } }
      else if (m.reinforce && G.power.on) {
        const due = Math.max(5, A.entryRetry || 0);
        if (A.on && !A.reinforced && G.stats.alarms > 0 && due - A.t <= N.entryLead) { X.entEta = due - A.t; const q = G.squadEntry(m.reinforce); add(q, q && q.level); }
        else if (D && A.on && D.reserve >= 2 && D.t > 60 - N.entryLead && G.alert < 3 && !D.timer && G.enemies.reduce((k, e) => k + (e.dead ? 0 : 1), 0) < D.n0 * .5) { X.entEta = 60 - D.t; const q = G.squadEntry(m.reinforce); add(q, q && q.level); }
      }
    } } else if (X.entN) X.entEta -= dt;
  };

  // ---------- drawing: world space, after the fog, so it reads through walls ----------
  const corner = (c, x, y, h, k) => { c.beginPath(); for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1; c.moveTo(x + sx * h, y + sy * (h - k)); c.lineTo(x + sx * h, y + sy * h); c.lineTo(x + sx * (h - k), y + sy * h); } c.stroke(); };
  const NCOL = { frag: '255,70,50', mine: '255,70,50', flash: '235,240,255', smoke: '170,180,190', gas: '150,230,170' };
  const ds0 = G.drawSecurity; G.drawSecurity = (c, p, L, onS, t) => {
    ds0(c, p, L, onS, t); const X = G.feel; if (!X) return;
    const fd = Math.min(.05, Math.max(0, t - X.dt0)); X.dt0 = t; const D = X.drawn; D.q = D.track = D.reload = D.nade = D.call = D.entry = D.step = D.ring = 0;
    c.save(); c.textAlign = 'center'; c.setLineDash([]);
    // 3a. how far these footsteps carry: only while a guard is near enough for it to matter and nobody is fighting
    if (FEEL.steps) { X.stepA += ((X.stepShow ? 1 : 0) - X.stepA) * Math.min(1, fd * 8); X.stepR += (X.stepTo - X.stepR) * Math.min(1, fd * 10);
      if (X.stepA > .03 && X.stepR > 4 && !p.dead) { c.strokeStyle = `rgba(${X.stepHot ? '255,176,96' : '200,220,255'},${(X.stepHot ? .55 : .3) * X.stepA})`; c.lineWidth = X.stepHot ? 2 : 1.4; c.setLineDash([3, 7]); c.beginPath(); c.arc(p.x, p.y, X.stepR, 0, 7); c.stroke(); c.setLineDash([]); D.step = 1; } }
    // 3b. a loud noise: the reach it really had, amber if somebody heard it
    if (FEEL.heard) for (const g of X.rings) { if (!g.on) continue; g.t += fd; if (g.t > .9) { g.on = 0; continue; } if (g.level !== p.level) continue; const k = Math.min(1, g.t / .4), col = g.n ? '255,176,96' : '200,220,255';
      c.strokeStyle = `rgba(${col},${.2 * (1 - g.t / .9)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(g.x, g.y, g.r, 0, 7); c.stroke();
      if (k < 1) { c.strokeStyle = `rgba(${col},${.7 * (1 - k)})`; c.lineWidth = 3; c.beginPath(); c.arc(g.x, g.y, g.r * HP.ease.outQuad(k), 0, 7); c.stroke(); } D.ring++; }
    const rx = X.rx;
    for (const e of G.enemies) {
      if (e.dead || e.level !== p.level) continue;
      if (FEEL.nades && e.throwT > 0 && e.throwAt) { const col = NCOL[e.throwKind] || NCOL.frag; c.strokeStyle = `rgba(${col},${.5 + Math.sin(t * 22) * .3})`; c.lineWidth = 2; c.setLineDash([5, 5]); c.beginPath(); c.arc(e.throwAt.x, e.throwAt.y, 22, 0, 7); c.stroke(); c.setLineDash([]); }
      if (!onS(e.x, e.y, 60)) continue; const x = e.x, y = e.y;
      if (rx && rx.e === e) { const k = HP.clamp(rx.t / N.reflexT, 0, 1); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 18 + 24 * k, 0, 7); c.stroke(); c.strokeStyle = '#ffd060'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 18 + 24 * k, 0, 7); c.stroke(); }
      if (FEEL.cones && e.shownA > .3 && e.state !== 'combat' && p.vis > .25 && !(e.stag > 0) && !(e.blind > 0)) { c.strokeStyle = `rgba(205,225,255,${.13 * e.shownA})`; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 46, 0, 7); c.stroke(); }   // inside this he notices you whichever way he faces
      if (trackedShown(e)) { const a = Math.min(1, (e.ftT - G.time) / 2) * (1 - e.shownA * 2) * .9; c.strokeStyle = `rgba(0,0,0,${a * .5})`; c.lineWidth = 3.5; corner(c, x, y, 12, 5); c.strokeStyle = `rgba(170,215,255,${a})`; c.lineWidth = 1.6; corner(c, x, y, 12, 5); c.beginPath(); c.moveTo(x + Math.cos(e.aim) * 5, y + Math.sin(e.aim) * 5); c.lineTo(x + Math.cos(e.aim) * 19, y + Math.sin(e.aim) * 19); c.stroke(); c.fillStyle = `rgba(170,215,255,${a})`; c.fillRect(x - 1.5, y - 1.5, 3, 3); D.track++; }
      if (FEEL.heard && e.fq > G.time) { const a = Math.min(1, (e.fq - G.time) / .4);
        if (e.shownA < .4) { c.fillStyle = `rgba(0,0,0,${.6 * a})`; c.beginPath(); c.arc(x, y - 38, 8.5, 0, 7); c.fill(); c.fillStyle = `rgba(255,190,110,${a})`; c.font = '900 12px system-ui'; c.fillText('?', x, y - 34); }
        else { c.strokeStyle = `rgba(255,190,110,${.8 * a})`; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y - 38, 12.5, 0, 7); c.stroke(); } D.q++; }
      if (reloadShown(e)) { const k = HP.clamp(e.reloadT / (e.an.relMax || e.weapon.reload * 1.2), 0, 1), yy = y - 60; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 5; c.beginPath(); c.arc(x, yy, 8, 0, 7); c.stroke(); c.strokeStyle = '#9fe8b0'; c.lineWidth = 3; c.beginPath(); c.arc(x, yy, 8, -Math.PI / 2, -Math.PI / 2 + k * 6.2832); c.stroke();
        c.fillStyle = '#9fe8b0'; c.fillRect(x - 2, yy - 3.5, 4, 7); c.font = '800 9px system-ui'; c.lineWidth = 2.5; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText('RELOADING', x, yy - 13); c.fillText('RELOADING', x, yy - 13); D.reload++; }
      if (FEEL.calls && e.fcall > G.time && e.state === 'combat' && e.shownA > .3) { const yy = y - (e.reloadT > 0 ? 86 : 62); c.font = '900 9px system-ui'; c.lineWidth = 2.5; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(e.fcallK, x, yy); c.fillStyle = '#ffbe3c'; c.fillText(e.fcallK, x, yy); c.beginPath(); c.moveTo(x - 5, yy + 3); c.lineTo(x, yy + 8); c.lineTo(x + 5, yy + 3); c.fill(); D.call++; }
    }
    // 7b. where each enemy grenade comes down, and how long it has
    if (FEEL.nades) for (const n of G.nades) { if (n.level !== p.level || !nadeMark(n)) continue; const col = NCOL[n.kind] || NCOL.frag, R = HP.UTIL[n.kind].r * (n.kind === 'flash' ? .8 : 1), k = HP.clamp(n.fuse / n.ff0, 0, 1), x = n.fmx, y = n.fmy;
      c.fillStyle = `rgba(${col},.06)`; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.strokeStyle = `rgba(${col},.4)`; c.lineWidth = 1.5; c.setLineDash([8, 6]); c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); c.setLineDash([]);
      c.strokeStyle = `rgba(${col},.9)`; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 10 + (R - 10) * k, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); D.nade++; }
    // 7d. the squad's way in
    if (FEEL.entry) for (let i = 0; i < X.entN; i++) { const s = X.ent[i]; if (!s.show) continue; const x = s.wx, y = s.wy, pl = .5 + Math.sin(t * 9) * .5, k = HP.clamp(X.entEta / N.entryLead, 0, 1);
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 26, 0, 7); c.stroke(); c.strokeStyle = `rgba(255,96,64,${.35 + pl * .3})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 26, 0, 7); c.stroke();
      c.strokeStyle = '#ff6040'; c.lineWidth = 3.5; c.beginPath(); c.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + (1 - k) * 6.2832); c.stroke(); c.lineWidth = 2.5; for (const o of [-5, 4]) { c.beginPath(); c.moveTo(x - 8, y + o + 5); c.lineTo(x, y + o - 3); c.lineTo(x + 8, y + o + 5); c.stroke(); } D.entry++; }
    c.restore();
  };

  // ---------- drawing: HUD ----------
  const edge = (c, sx, sy, W, H, s, col, label) => { const a = Math.atan2(sy - H / 2, sx - W / 2), x = HP.clamp(sx, 28, W - 28), y = HP.clamp(sy, sx < W * .3 ? 118 * s : 64, H - 28), r = 13 * s;   // clear of the vitals block
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.moveTo(r + 3, 0); c.lineTo(-r * .7 - 2, -r * .8 - 3); c.lineTo(-r * .7 - 2, r * .8 + 3); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(r, 0); c.lineTo(-r * .7, -r * .8); c.lineTo(-r * .2, 0); c.lineTo(-r * .7, r * .8); c.fill(); c.restore();
    c.font = `900 ${9 * s}px system-ui,-apple-system,Segoe UI,sans-serif`; c.textAlign = 'center'; const lx = HP.clamp(x - Math.cos(a) * 30 * s, 30, W - 30), ly = y - Math.sin(a) * 24 * s + 3 * s; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(label, lx, ly); c.fillStyle = col; c.fillText(label, lx, ly); };
  const ud0 = U.draw; U.draw = function (c, W, H, rdt) {
    const r = ud0.apply(U, arguments), X = G.feel, p = G.player; if (!X || !p || U.screen !== 'play') return r;
    const s = I.uiScale || 1, cam = HP.render.cam, z = cam.zoom, px = (p.x - cam.x) * z + W / 2, py = (p.y - cam.y) * z + H / 2; X.drawn.warn = 0;
    c.save(); c.lineCap = 'butt';
    for (const e of G.enemies) {
      if (e.dead || e.level !== p.level) continue;
      // 1. who is noticing you, from where, and how full his meter is. Bright while it is rising, dim while it drains
      if (FEEL.warn) { const up = e.sus > (e.fs0 || 0) + 1e-5; e.fs0 = e.sus; e.fup = up ? .4 : (e.fup || 0) - rdt;
        if (e.state !== 'combat' && e.sus >= .08) { const a = Math.atan2(e.y - p.y, e.x - p.x), rr = 46 * s, live = e.fup > 0, hi = e.sus > .7, col = hi ? '255,120,60' : e.sus > .38 ? '255,208,96' : '235,240,248', al = live ? (hi ? .75 + Math.sin(HP.render.t * 16) * .25 : 1) : .5, f = Math.min(1, e.sus);
          c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = Math.max(8, 10 * s); c.beginPath(); c.arc(px, py, rr, a - .37, a + .37); c.stroke();
          c.strokeStyle = `rgba(${col},.22)`; c.lineWidth = Math.max(5, 6 * s); c.beginPath(); c.arc(px, py, rr, a - .34, a + .34); c.stroke();
          c.strokeStyle = `rgba(${col},${al})`; c.beginPath(); c.arc(px, py, rr, a - .34 * f, a + .34 * f); c.stroke();
          if (live || e.sus > .38) { const r0 = rr + 8 * s, r1 = rr + (15 + 5 * f) * s; c.fillStyle = `rgba(${col},${al})`; c.beginPath(); c.moveTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1); c.lineTo(px + Math.cos(a - .1) * r0, py + Math.sin(a - .1) * r0); c.lineTo(px + Math.cos(a + .1) * r0, py + Math.sin(a + .1) * r0); c.fill(); }
          X.drawn.warn++; } }
      // 7c. a flank or a push starting off screen
      if (FEEL.calls && e.fcall > G.time && e.state === 'combat') { const sx = (e.x - cam.x) * z + W / 2, sy = (e.y - cam.y) * z + H / 2; if (sx < 0 || sx > W || sy < 0 || sy > H) edge(c, sx, sy, W, H, s, '#ffbe3c', e.fcallK); }
    }
    if (FEEL.entry) for (let i = 0; i < X.entN; i++) { const q = X.ent[i]; if (!q.show) continue; const sx = (q.wx - cam.x) * z + W / 2, sy = (q.wy - cam.y) * z + H / 2; if (sx < 20 || sx > W - 20 || sy < 20 || sy > H - 20) edge(c, sx, sy, W, H, s, '#ff6040', 'SQUAD'); }
    c.restore(); return r;
  };
})();
