// Guards that behave like people: radio check-ins, a challenge before the first shot, idle habits, one man checks while his partner watches,
// a building that stays on edge after trouble, self-preservation in a fight, and a search area that closes round where they last saw you.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, T = 48, EP = HP.Enemy.prototype, rand = HP.rand, dist = HP.dist, pick = HP.pick;
  let D = null;
  const calm = e => e.state === 'idle' || e.state === 'patrol' || e.state === 'return';
  const reg = e => !e.dead && e.weapon && e.type !== 'dog' && !e.def.boss && !e.def.hold && !e.vip && !e.gdSurr;
  const say = (e, s, col, big) => F.text(e.x, e.y - 40, s, col || '#c9d2dc', e.level, big);
  const later = (t, f) => D.later.push({ t, f });
  const nearest = (pos, level, ok, max) => { let b = null, bd = max || 1e9; for (const e of G.enemies) { if (!reg(e) || e.level !== level || !ok(e)) continue; const d = dist(e.x, e.y, pos.x, pos.y); if (d < bd) { bd = d; b = e; } } return b; };
  const CHAT = ['...so I told him no.', 'You see the game?', 'Double shift again.', 'My feet are killing me.', 'Boss is in a mood.', 'Heard the pay is late.', 'Quiet night.', 'Too quiet, if you ask me.', 'You got a light?', 'She still not talking to you?', 'Two more hours.', 'I hate the night shift.'];

  // Store plain values so a checkpoint never holds live actor references.
  const witnessName = e => e.name && e.name === e.def?.name && e.idx != null ? e.name + ' #' + (e.idx + 1) : e.name || 'Civilian';
  HP.witnessPlace = at => {
    const rooms = G.mission.intel?.rooms || [];
    let nearest = null, distance = 4 * T;
    for (const room of rooms) {
      if (room.level !== at.level) continue;
      const d = dist(room.x * T, room.y * T, at.x, at.y);
      if (d < distance) { distance = d; nearest = room; }
    }
    return (nearest?.name || G.mission.levelNames?.[at.level] || ('Floor ' + (at.level + 1))).toLowerCase();
  };
  HP.witnessEvent = (kind, message, at, source, listeners = []) => {
    const R = G.rt;
    if (!R?.on || R.mission !== G.mission.id) return;
    const entry = { kind, message, time: Math.floor(G.time), place: HP.witnessPlace(at),
      source: source ? witnessName(source) : null, recipients: listeners.map(witnessName) };
    if (source?.idx != null) entry.post = source.idx;
    const last = R.history[R.history.length - 1];
    if (last && last.message === message && last.place === entry.place && entry.time - last.time < 6) return;
    R.history.push(entry);
    if (R.history.length > 64) R.history.shift();
  };
  HP.contactMemory = (e, channel, source, at, outfit) => {
    e.gknow = true;
    if (e.witnessVia !== 'sight') e.witnessVia = channel;
    e.contact = { source:witnessName(source), channel, time:G.time, x:at.x, y:at.y, level:at.level, outfit };
  };
  HP.tellWitnesses = (source, listeners, channel, at) => {
    const reached = listeners.filter(o => !o.dead && !o.gdSurr && o.weapon && o.type !== 'dog');
    const contact = source.contact || at;
    for (const o of reached) HP.contactMemory(o,channel,source,contact,contact.outfit);
    const who = witnessName(source);
    const audience = reached.slice(0,2).map(witnessName).join(', ') + (reached.length > 2 ? ' and ' + (reached.length - 2) + ' more' : '');
    const msg = channel === 'radio' ? who + ' completed a radio report' : who + ' shouted';
    const line = msg + (audience ? ' to ' + audience : ' with no guard in range');
    HP.witnessEvent(channel, line, at, source, reached);
    if (channel === 'radio' || reached.length) U.addFeed(line, channel === 'radio' ? '#ff9870' : '#ffcd80');
  };
  const st0 = G.start; G.start = m => {
    st0(m);
    D = G.gd = { off: !!m.raid || m.id === 'prologue', rattled: false, q: [], later: [], zone: null, hadCombat: false, peak: 0, calmT: 0, t: 0, told: {} };
    if (D.off) return;
    // idle habits: posts close together talk, the rest smoke, check a phone or just get bored
    const posts = G.enemies.filter(e => reg(e) && !e.patrol && !e.reinforce);
    for (const e of posts) {
      if (e.gh) continue; const L = G.levels[e.level];
      const q = posts.find(o => o !== e && !o.gh && o.level === e.level && dist(o.x, o.y, e.x, e.y) < 180 && L.los(e.x, e.y, o.x, o.y));
      if (q) { e.gh = { kind: 'chat', partner: q, lead: true, on: false, t: rand(2, 6), say: 1 }; q.gh = { kind: 'chat', partner: e, on: false, t: 0 }; }
      else e.gh = { kind: pick(['smoke', 'phone', 'bored', 'smoke']), on: false, t: rand(2, 9), p: 0 };
    }
  };

  // ---------- 3. idle life ----------
  const idle0 = EP.s_idle; EP.s_idle = function (dt) {
    const h = this.gh, w = this.gw;
    if (w) { this.vx *= .8; this.vy *= .8; this.look(Math.atan2(w.pos.y - this.y, w.pos.x - this.x) + Math.sin(this.st * 1.1) * .25, 4, dt); return; }
    if (!h || !D || D.off) return idle0.call(this, dt);
    if (D.rattled || G.alert >= 2 || G.cautionT > 0 || this.sus > .2 || this.hostileT > 0) { h.on = false; return idle0.call(this, dt); }
    if (h.kind === 'chat' && !h.lead) { const q = h.partner; h.on = !!(q.gh && q.gh.on && !q.dead && q.state === 'idle'); }
    else { h.t -= dt; if (h.t <= 0) { h.on = !h.on; h.t = h.on ? rand(8, 14) : rand(5, 9); if (h.on && h.kind === 'chat' && (h.partner.dead || h.partner.state !== 'idle')) h.on = false; if (h.on && h.kind === 'bored') say(this, pick(['*yawns*', '*stretches*', '*checks watch*']), '#8b97a5'); } }
    if (!h.on) return idle0.call(this, dt);
    this.vx *= .8; this.vy *= .8; const near = this.level === G.player.level && dist(this.x, this.y, G.player.x, G.player.y) < 620;
    if (h.kind === 'chat') { const q = h.partner; this.look(Math.atan2(q.y - this.y, q.x - this.x), 3, dt); if (h.lead) { h.say -= dt; if (h.say <= 0) { h.say = rand(3.4, 5.4); const sp = h.flip ? q : this; h.flip = !h.flip; if (near) say(sp, pick(CHAT), '#9aa6b2'); } } }
    else if (h.kind === 'smoke') { this.look(this.home.ang + Math.sin(this.st * .3) * .2, 1.5, dt); h.p -= dt; if (h.p <= 0 && near) { h.p = rand(.5, 1); const x = this.x + Math.cos(this.aim) * 13, y = this.y + Math.sin(this.aim) * 13 - 4; F.p({ x, y, vx: rand(-6, 6), vy: -15, life: 1.7, size: 3, color: '190,190,200', layer: 2, kind: 'smoke', level: this.level, grow: 9, alpha: .22 }); F.p({ x, y, vx: 0, vy: 0, life: .5, size: 4, color: '255,140,60', layer: 2, kind: 'glow', level: this.level, alpha: .5 }); } }
    else if (h.kind === 'phone') { this.look(this.home.ang, 1.5, dt); h.p -= dt; if (h.p <= 0 && near) { h.p = .28; F.p({ x: this.x + Math.cos(this.aim) * 11, y: this.y + Math.sin(this.aim) * 11 - 3, vx: 0, vy: 0, life: .34, size: 8, color: '120,170,255', layer: 2, kind: 'glow', level: this.level, alpha: .3 }); } }
    else this.look(this.home.ang + Math.sin(this.st * .8) * 1.3, 1.2, dt);
  };
  // a man mid-habit is paying less attention; a rattled one is paying more
  const see0 = EP.canSee; EP.canSee = function (p, L) {
    const s = see0.call(this, p, L); if (!(s > 0) || !D) return s;
    if (!G.power.on && p.light < .3 && !(p.an.flash > 0) && !p.torch) { if (dist(this.x, this.y, p.x, p.y) > 105) return 0; return s * .5; }
    if (D.off || this.state === 'combat') return s;
    const h = this.gh; if (h && h.on && this.state === 'idle') return s * (h.kind === 'phone' ? .45 : h.kind === 'chat' ? .6 : .7);
    return D.rattled ? s * 1.25 : s;
  };
  // patrols: the odd long stop on a quiet night
  const pat0 = EP.s_patrol; EP.s_patrol = function (dt, L) {
    if (this.gw && D && !D.off) { this.pause = Math.max(this.pause, .3); this.lookBase = Math.atan2(this.gw.pos.y - this.y, this.gw.pos.x - this.x); }
    const was = this.pause > 0; pat0.call(this, dt, L);
    if (!was && this.pause > 0 && D && !D.off && !D.rattled && G.alert < 1 && !(G.cautionT > 0) && Math.random() < .22) { this.pause += rand(2.5, 4.5); if (this.level === G.player.level) say(this, pick(['*yawns*', '*stretches*', '*lights up*', '*checks phone*']), '#8b97a5'); }
  };

  // ---------- 2. the challenge ----------
  const canChallenge = e => { const p = G.player; return D && !D.off && !D.rattled && G.alert < 2 && !(G.cautionT > 0) && !G.alarm.on && !e.gdCh && !(e.hostileT > 0) && reg(e) && e.state !== 'search' && p.state === 'normal' && !p.firing && G.time - (p.an.fireAt == null ? -9 : p.an.fireAt) > 1.2 && !p.drag && !p.hostage && dist(e.x, e.y, p.x, p.y) > 140; };
  const spot0 = EP.spot; EP.spot = function () {
    if (this.gdSurr || this.state === 'challenge' || this.state === 'gdflee') return;
    if (canChallenge(this)) {
      const p = G.player; this.gdCh = true; this.setState('challenge'); this.gc = { t: 0, seenT: 0, lost: 0, at: { x: p.x, y: p.y }, hp: this.hp }; this.sus = .9; this.an.bang = .9; this.flash = true;
      say(this, pick(['Hey! You! Stop right there!', "Hey! Who's that?", 'You! Hold it!', 'Stop! Show me your hands!']), '#ffd060', true); HP.audio.play('suspicious', this.x, this.y, .9);
      if (!D.told.ch) { D.told.ch = 1; U.addFeed('CHALLENGED  back off, hide, or drop him before he calls it in', '#ffd060'); }
      return;
    }
    return spot0.call(this);
  };
  const go = e => { e.state = 'suspicious'; e.sus = 1; e.spot(); };
  EP.s_challenge = function (dt, L) {
    const p = G.player, c = this.gc, d = dist(this.x, this.y, p.x, p.y); c.t += dt;
    if (this.seen) { c.at = { x: p.x, y: p.y }; c.lost = 0; c.seenT += dt; } else c.lost += dt;
    this.look(Math.atan2(c.at.y - this.y, c.at.x - this.x), 7, dt);
    if (d > 130 && c.t > .5) this.goTo(c.at, this.def.walk * 1.25, dt, L); else { this.vx *= .7; this.vy *= .7; }
    const hostile = this.hp < c.hp || p.firing || G.time - (p.an.fireAt == null ? -9 : p.an.fireAt) < .4 || p.state === 'melee' || p.state === 'takedown' || (this.seen && d < 95) || G.alert >= 3;
    if (hostile || c.seenT > 2) return go(this);
    if (c.seenT > .9 && !c.two && this.seen) { c.two = 1; say(this, pick(['Hands where I can see them!', "Don't move!", 'Last warning!']), '#ffb060', true); }
    if (c.lost > 1.2) { say(this, pick(["Where'd he go?", 'I saw someone. Checking.', 'Somebody is in here.'])); this.sus = .7; this.hostileT = 8; this.alertTo(c.at, false); }
  };

  // ---------- 4. one checks, his partner watches ----------
  const watch = (w, inv, pos) => { w.gw = { who: inv, pos: { x: pos.x, y: pos.y }, t: 0, s: 0 }; if (w.gh) w.gh.on = false; };
  const at0 = EP.alertTo; EP.alertTo = function (pos, hostile) {
    if (this.gdSurr || this.state === 'gdflee') return;
    const here = pos.level == null || pos.level === this.level, on = D && !D.off && !hostile && here && reg(this) && this.state !== 'combat' && this.state !== 'alarmrun' && this.state !== 'search';
    if (on && !this.gdChk) {
      // somebody is already walking over to that: stay put and watch him go
      const o = G.enemies.find(q => q !== this && reg(q) && q.level === this.level && q.state === 'investigate' && q.gi && G.time - q.gi.t < 12 && dist(q.gi.x, q.gi.y, pos.x, pos.y) < 160 && dist(q.x, q.y, this.x, this.y) < 440);
      if (o) { this.sus = Math.min(this.sus, .3); if (!calm(this)) this.setState(this.patrol ? 'patrol' : 'return'); watch(this, o, pos); return; }
    }
    at0.call(this, pos, hostile);
    if (on && this.state === 'investigate') {
      this.gi = { x: pos.x, y: pos.y, t: G.time }; this.gw = null;
      const q = nearest(this, this.level, o => o !== this && calm(o) && !o.gw, 320);
      if (q) { say(this, pick(["I'll check it out.", "Stay here. I'll look.", 'Wait here.', 'Cover me. Going to look.'])); later(.8, () => { if (!q.dead && calm(q)) say(q, pick(['Copy.', 'Go. I got you.', 'Careful.'])); }); watch(q, this, pos); }
    }
  };

  // ---------- 6a. nobody fires through a friend ----------
  const blocked = (e, d) => { const ax = Math.cos(e.aim), ay = Math.sin(e.aim); for (const o of G.enemies) { if (o === e || o.dead || o.level !== e.level || o.grabbed) continue; const rx = o.x - e.x, ry = o.y - e.y, t = rx * ax + ry * ay; if (t < 14 || t > d) continue; if (Math.abs(rx * ay - ry * ax) < o.r + 7) return true; } return false; };
  const sl0 = EP.shootLogic; EP.shootLogic = function (dt, L, p, d, vis, range, sup) {
    if (D && this.reloadT <= 0 && ((this.burstN > 0 && this.fireCd <= 0) || (this.aimT > 0 && this.aimT <= dt + .02)) && blocked(this, d)) {
      this.fireCd = .14; if (this.aimT > 0) this.aimT += dt + .12; const s = this.strafe || 1; this.vx += Math.cos(this.aim + Math.PI / 2) * s * 55; this.vy += Math.sin(this.aim + Math.PI / 2) * s * 55;
      if (G.time - (this.gdFF || -9) > 7) { this.gdFF = G.time; say(this, pick(['Out of my line!', 'Move! You are in my shot!', 'Check your fire!'])); }
    }
    return sl0.call(this, dt, L, p, d, vis, range, sup);
  };

  // ---------- 6c. the last man: falls back, and gives up if you run him down ----------
  EP.s_gdflee = function (dt, L) {
    const p = G.player, f = this.gf; f.t += dt; const d = dist(this.x, this.y, p.x, p.y);
    if (d < 150 && this.seen && f.t > 1 && (this.hp < this.maxHp * .7 || f.t > 3)) {
      this.setState('gdsurr'); this.gdSurr = true; this.vx = this.vy = 0; this.sus = 0; this.hostileT = 0; say(this, pick(["Don't shoot! I'm done!", 'I give up! I give up!', "Okay! Okay! I'm out!"]), '#ffd060', true); HP.audio.play('suspicious', this.x, this.y, .8);
      HP.addXP(this.def.xp, 'Surrender'); U.addFeed('SURRENDERED  he is out of the fight', '#7fd0a0'); return;
    }
    if (this.goTo(f.to, this.def.run, dt, L) || f.t > 7) { this.setState('combat'); this.lostT = 0; this.hostileT = 20; this.react = 0; this.callT = 0; this.needCov = true; this.role = 'hold'; }
  };
  EP.s_gdsurr = function (dt) { const p = G.player; this.vx *= .6; this.vy *= .6; this.sus = 0; this.look(Math.atan2(p.y - this.y, p.x - this.x), 4, dt); };
  const duck0 = EP.ducked; EP.ducked = function () { return this.gdSurr ? true : duck0.call(this); };
  const hear0 = EP.hear; EP.hear = function (x, y, kind, k, src) { if (this.gdSurr || this.state === 'gdflee' || this.state === 'challenge' && kind === 'step') return; return hear0.call(this, x, y, kind, k, src); };
  const breakMorale = e => {
    const p = G.player, L = G.levels[e.level]; let to = null, bd = 0;
    for (let i = 0; i < 40; i++) { const q = i === 0 ? e.home : { x: e.x + rand(-700, 700), y: e.y + rand(-700, 700) }; if (!L.walkable(Math.floor(q.x / T), Math.floor(q.y / T)) || dist(q.x, q.y, e.x, e.y) < 240) continue; const dd = dist(q.x, q.y, p.x, p.y) - dist(q.x, q.y, e.x, e.y) * .3; if (dd > bd) { bd = dd; to = q; } }
    if (!to || bd < 200) return false;
    e.setState('gdflee'); e.gf = { to: { x: to.x, y: to.y }, t: 0 }; say(e, pick(['Falling back!', 'Screw this!', "They're all dead! I'm out!", "I'm not dying for this!"]), '#ff9a80', true); return true;
  };

  // ---------- 5. on edge for the rest of the night ----------
  const rattle = why => {
    if (D.rattled) return; D.rattled = true; U.addFeed('GUARDS ON EDGE  ' + why + '. Torches out, patrols doubled, no more warnings', '#ff9040');
    const idle = G.enemies.filter(e => reg(e) && !e.patrol && calm(e)); let n = Math.ceil(idle.length / 2);
    for (const e of G.enemies) { if (!reg(e)) continue; e.flash = true; if (e.gh) e.gh.on = false; }
    for (const p of G.enemies) { if (n <= 0) break; if (!reg(p) || !p.patrol || p.gdBud || p.state !== 'patrol') continue; const q = nearest(p, p.level, o => !o.patrol && calm(o) && !o.gdBud && !o.gw, 520); if (!q) continue; q.patrol = p.patrol; q.pi = p.pi; q.setState('patrol'); q.gdBud = p; p.gdBud = q; n--; }
  };

  // ---------- per-frame world logic ----------
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    us0(dt); if (!D || D.off) return; const p = G.player;
    for (let i = D.later.length - 1; i >= 0; i--) { const l = D.later[i]; l.t -= dt; if (l.t <= 0) { D.later.splice(i, 1); l.f(); } }
    // watchers: relax when he comes back, go looking when he does not
    for (const e of G.enemies) {
      if (e.gdSurr && e.state !== 'gdsurr') e.gdSurr = false;
      const w = e.gw; if (!w) continue; if (e.dead || !calm(e)) { e.gw = null; continue; } w.t += dt; const v = w.who;
      if (!v.dead && (calm(v) && w.t > 1.5)) { e.gw = null; if (w.t > 4 && e.level === p.level) say(e, pick(['Anything?', 'Well?', 'Nothing?'])); continue; }
      if (v.dead && w.t > 7 && !w.s) { w.s = 1; w.t2 = 2.6; say(e, pick(['Hey. You find anything?', '...Talk to me.', 'Hello? Answer me.'])); }
      if (w.s) { w.t2 -= dt; if (w.t2 <= 0) { e.gw = null; e.sus = Math.max(e.sus, .7); e.hostileT = Math.max(e.hostileT, 12); e.gdChk = 1; at0.call(e, { x: v.x, y: v.y }, false); e.gdChk = 0; say(e, pick(["Something's wrong. Going in.", 'He is not answering.'])); } }
      else if (w.t > 22) e.gw = null;
    }
    D.t -= dt; if (D.t > 0) { zoneTick(dt); return; } const tk = .5; D.t = tk;
    // 1. radio check-ins: a post that goes quiet is called, then visited
    if (G.alert < 3) {
      D.chkCd = (D.chkCd || 0) - tk;
      for (const b of G.bodies) { if (b.gd || !b.e) continue; b.gd = 1; b.missed = true; const e = b.e; if (b.found || e.reinforce || e.type === 'dog' || !e.def.radio || e.gdSurr) continue; D.q.push({ b, t: rand(32, 46), s: 0, n: G.enemies.indexOf(e) + 1 }); }
      const c = D.q[0];
      if (c) {
        const b = c.b, h = (b.e || b.e0 || b).home || b; c.t -= tk;
        if (b.found || b.stash) D.q.shift();
        else if (c.s === 0 && c.t <= 0 && D.chkCd > 0) c.t = 4;
        else if (c.s === 0 && c.t <= 0 && (b.tuck || G.lightAt(b.level, b.x, b.y) < .3)) { D.q.shift(); U.addFeed('NOT MISSED  that one is hidden well enough', '#7fd0a0'); }
        else if (c.s === 0 && c.t <= 0) { c.s = 1; c.t = 5; U.addFeed('DISPATCH  "Post ' + c.n + ', report in."', '#ffd060'); HP.audio.play('radio', null, null, .5); }
        else if (c.s === 1 && c.t <= 0) {
          const g = nearest(h, b.level, o => calm(o) && !o.gw);
          if (g) { c.s = 2; c.g = g; c.t = 45; c.at = 0; D.chkCd = 70; g.gdChk = 1; g.alertTo({ x: h.x, y: h.y, level: b.level }, false); g.gdChk = 0; g.radioT = 1.2; say(g, 'Post ' + c.n + ' is not answering. Going to look.'); U.addFeed('RADIO CHECK  no answer. A guard is walking to that post', '#ffd060'); }
          else { D.q.shift(); rattle('a post stopped answering'); G.cautionT = Math.max(G.cautionT || 0, 30); }
        }
        else if (c.s === 2) {
          const g = c.g;
          if (g.dead) { D.q.shift(); rattle('two posts have gone quiet'); G.cautionT = Math.max(G.cautionT || 0, 40); }
          else if (c.t <= 0 || g.state === 'combat') D.q.shift();
          else if (dist(g.x, g.y, h.x, h.y) < 95) { c.at += tk; if (c.at > 1.6) { D.q.shift(); b.missed = true; say(g, pick(['He is gone. Post ' + c.n + ' is empty.', 'Nobody here. Something is wrong.']), '#ffb060', true); g.radioT = 1.2; HP.audio.play('radio', g.x, g.y, .7); rattle('a post is empty'); G.cautionT = Math.max(G.cautionT || 0, 45); g.gdChk = 1; at0.call(g, { x: h.x, y: h.y }, true); g.gdChk = 0; } }
        }
      }
    }
    // 5. what makes them stay rattled
    if (G.alert === 3) { D.hadCombat = true; D.wasHot = true; }
    if (!D.rattled && ((D.wasHot && G.alert < 3 && (HP.guardsKnow() > 0 || (D.wasHot = false))) || G.alarm.on || G.bodies.some(b => b.found && !b.stash))) rattle(G.alarm.on ? 'the alarm went up' : D.wasHot ? 'they have seen you' : 'they found a body');
    // searching guards open the lockers
    for (const e of G.enemies) {
      if (!reg(e) || e.state !== 'search' || e.delayT > 0) { if (e.gdLock && e.state !== 'search') e.gdLock = null; continue; }
      const k = e.gdLock; if (k) { if (dist(e.x, e.y, k.ex, k.ey) < 46) { e.gdLock = null; e.pause = 3; e.lookBase = Math.atan2(k.y - e.y, k.x - e.x); e.dest = { x: e.x, y: e.y }; k.open = 1; HP.audio.play('door', k.x, k.y, .4, 1.1); if (e.level === p.level) say(e, pick(['Checking the lockers.', 'Come out. I know you are here.'])); } else if (G.time - k.gdT > 9) e.gdLock = null; continue; }
      if (e.pause > 0 || Math.random() > .16) continue;
      let h = null, bd = 280; for (const q of G.hides || []) { if (q.level !== e.level || G.time - (q.gdT || -99) < 35) continue; const dd = dist(e.x, e.y, q.ex, q.ey); if (dd < bd) { bd = dd; h = q; } }
      if (h) { h.gdT = G.time; e.gdLock = h; e.dest = { x: h.ex, y: h.ey }; e.path = null; e.watch = null; }
    }
    // 6b / 6c. alone in a fight: hold and call for help; the last of a dead squad breaks
    const cs = G.enemies.filter(e => !e.dead && e.state === 'combat' && e.level === p.level && e.weapon && e.type !== 'dog');
    D.peak = cs.length ? Math.max(D.peak, cs.length) : (D.calmT = (D.calmT || 0) + tk) > 6 ? 0 : D.peak; if (cs.length) D.calmT = 0;
    if (cs.length === 1 && reg(cs[0])) {
      const e = cs[0], others = G.enemies.filter(o => o !== e && reg(o));
      if (others.length && !e.gdLone && !(e.callT > 0)) { e.gdLone = G.time; say(e, pick(['Need backup, now!', "I'm alone here! Get to me!", 'Contact! I need bodies here!']), '#ff9a80', true); e.radio(G.lkp || p, 1400); e.radioT = 1.2; }
      if (e.gdLone && G.time - e.gdLone < 10) e.role = 'hold';
      const help = others.some(o => o.level === e.level && (o.state === 'search' || o.state === 'alarmrun') && dist(o.x, o.y, e.x, e.y) < 700);
      if (D.peak >= 3 && !help && !e.gdBroke && !e.def.frontArmor && !e.def.shield && !e.def.officer && e.st > 1.5) { if (e.gdRoll == null) e.gdRoll = Math.random(); e.gdTry = (e.gdTry || 0) + 1; if (!(e.hp < e.maxHp * .6 || e.gdRoll < .55) || breakMorale(e) || e.gdTry > 5) e.gdBroke = true; }
    }
    zoneTick(dt);
  };

  // ---------- bodies: a locker, a piece of low cover or a dark corner each hide one ----------
  const PP = HP.Player.prototype;
  const spotFor = (p, e) => {
    const L = G.levels[p.level];
    for (const h of G.hides || []) if (h.level === p.level && !h.body && dist(e.x, e.y, h.ex, h.ey) < 78) return { kind: 'stash', h, label: 'STASH' };
    const tx = Math.floor(e.x / T), ty = Math.floor(e.y / T); for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (L.P(x, y).low) return { kind: 'tuck', label: 'TUCK AWAY' };
    return G.lightAt(p.level, e.x, e.y) < .3 ? { kind: 'dark', label: 'LEAVE IN DARK' } : { kind: 'open', label: 'DROP' };
  };
  HP.dropLabel = p => p.drag ? spotFor(p, p.drag).label : 'DROP';
  const dd0 = PP.dropDrag; PP.dropDrag = function () {
    const e = this.drag; if (!e) return dd0.call(this); const s = D ? spotFor(this, e) : null; dd0.call(this); const b = G.bodies.find(q => q.e === e); if (!b || !s) return;
    b.tuck = false; b.sT = 0; b.cT = 0;
    if (s.kind === 'stash') { b.stash = true; b.found = true; b.e0 = e; b.e = null; e.gdStash = true; e.x = s.h.x; e.y = s.h.y; b.x = e.x; b.y = e.y; s.h.body = e; s.h.open = 1; HP.audio.play('door', s.h.x, s.h.y, .5, 1.1); F.text(s.h.x, s.h.y - 40, 'BODY STASHED', '#7fd0a0', this.level, true); }
    else if (s.kind === 'tuck') { b.tuck = true; F.text(e.x, e.y - 30, 'TUCKED OUT OF SIGHT', '#7fd0a0', this.level); }
    else if (s.kind === 'dark') F.text(e.x, e.y - 30, 'HIDDEN IN THE DARK', '#7fd0a0', this.level);
    else F.text(e.x, e.y - 30, 'IN THE OPEN', '#ffb060', this.level);
    if (['stash','tuck','dark'].includes(s.kind)) HP.witnessEvent('hide', e.name + ' was concealed', b);

  };
  // ---------- named clips on a guard: e.playAnim('callout') / e.playAnim('radio', 3) / e.playAnim('pulled') / e.stopAnim() ----------
  // Enemy.draw picks the base pose first, then asks guardClip for a substitution. Each overlay uses the
  // other wrappers stays: an upper-body clip (manifest l:'U': radio, callout) replaces the resting torso and the legs keep walking; a whole-body clip
  // (l:'F': handsup, pulled) replaces legs and torso. Firing, reloading, flinching, staggering and dying always show through. A surrendered guard
  // (gdSurr) drops to his knees (handsup_in) and stays there with his hands behind his head (handsup).
  const clipOf = (e, k) => { const d = HP.animData.chars[e.spr]; return d && d[k]; };
  const REST = { u_low: 1, u_aim: 1, uc_aim: 1, u_radio: 1, u_scan: 1, u_hurt: 1, u_idle_look: 1, u_idle_shift: 1 };
  EP.playAnim = function (k, dur) { const m = clipOf(this, k); if (!m) return false; this.clip = { k, t0: G.time, end: G.time + (dur != null ? dur : m.loop ? 2.5 : HP.anim.dur(this.spr, k) + .2), full: m.l !== 'U' }; return true; };
  EP.stopAnim = function (k) { if (this.clip && (!k || this.clip.k === k)) this.clip = null; };
  EP.guardClip = function (base) {
    const tm = G.time, A = HP.anim;
    let clip = this.clip;
    if (clip && tm >= clip.end) this.clip = clip = null;
    if (!REST[base]) return null;
    if (this.gdSurr && clipOf(this, 'handsup')) {
      if (this.gdSurrAt == null) this.gdSurrAt = tm;
      const elapsed = tm - this.gdSurrAt, enter = A.dur(this.spr, 'handsup_in');
      const key = elapsed < enter ? 'handsup_in' : 'handsup';
      if (A.get(this.spr, key)) return { key, frame: A.frame(this.spr, key, elapsed < enter ? elapsed : elapsed - enter), full: true };
    } else this.gdSurrAt = null;
    if (!clip || !A.get(this.spr, clip.k)) return null;
    return { key: clip.k, frame: A.frame(this.spr, clip.k, tm - clip.t0), full: clip.full };
  };

  // ---------- 7. the search area ----------
  function zoneTick(dt) {
    const p = G.player; let z = D.zone;
    if (G.alert === 3) { D.zone = null; return; }
    const hunting = G.enemies.some(e => !e.dead && e.state === 'search');
    if (!z && D.hadCombat && G.lkp && hunting) { D.hadCombat = false; z = D.zone = { x: G.lkp.x, y: G.lkp.y, level: G.lkp.level, r: 340, t: 0, out: false, a: 0 }; const line = 'Patrols are searching near ' + HP.witnessPlace(z); HP.witnessEvent('search', line, z); U.addFeed(line, '#ff9040'); }
    if (!z) return; z.t += dt; z.a = Math.min(1, z.a + dt * 2);
    const inside = p.level === z.level && dist(p.x, p.y, z.x, z.y) < z.r; z.r = Math.max(110, z.r - dt * (inside ? 4.5 : 11));
    if (!inside && !z.out) { z.out = true; U.addFeed('OUT OF THE NET  stay unseen and they will give it up', '#7fd0a0'); }
    if (!hunting || (z.r <= 110 && z.t > 28)) { D.zone = null; return; }
    // the sweep stays inside the ring
    z.k = (z.k || 0) - dt; if (z.k > 0) return; z.k = .5; const L = G.levels[z.level];
    for (const e of G.enemies) { if (e.dead || e.state !== 'search' || e.level !== z.level || !e.dest || e.gdLock || e.delayT > 0) continue; if (dist(e.dest.x, e.dest.y, z.x, z.y) <= z.r + 40) continue;
      for (let i = 0; i < 6; i++) { const a = rand(0, 7), r = rand(30, z.r), x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r; if (L.walkable(Math.floor(x / T), Math.floor(y / T))) { e.dest = { x, y }; e.path = null; break; } } }
  }
  const ds0 = G.drawSecurity; G.drawSecurity = (c, p, L, onS, t) => {
    ds0(c, p, L, onS, t); const z = D && D.zone; if (!z || z.level !== p.level) return;
    const inside = dist(p.x, p.y, z.x, z.y) < z.r, col = inside ? '255,144,64' : '127,208,160';
    c.save(); c.fillStyle = `rgba(${col},${.035 * z.a})`; c.beginPath(); c.arc(z.x, z.y, z.r, 0, 7); c.fill();
    c.strokeStyle = `rgba(${col},${.5 * z.a})`; c.lineWidth = 2; c.setLineDash([14, 10]); c.lineDashOffset = -t * 18; c.beginPath(); c.arc(z.x, z.y, z.r, 0, 7); c.stroke(); c.setLineDash([]);
    c.strokeStyle = `rgba(${col},${.35 * z.a})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(z.x - 9, z.y); c.lineTo(z.x + 9, z.y); c.moveTo(z.x, z.y - 9); c.lineTo(z.x, z.y + 9); c.stroke(); c.restore();
  };

  // ---------- 8. escalation: shout to whoever is close, fight, and only then get on the radio ----------
  // A guard who makes you does not tell the building at once. He shouts (colleagues in earshot come), finds cover or
  // engages, and after a few seconds gets a hand to his radio. Drop him, flash him or stagger him before that and
  // the people who know are only the ones who heard the shout.
  const raiseAlarm = G.raiseAlarm;
  G.raiseAlarm = function () {
    const on = G.alarm.on, runner = G.alarm.runner;
    const result = raiseAlarm.apply(this,arguments);
    if (!on && G.alarm.on) HP.witnessEvent('alarm', runner ? witnessName(runner) + ' raised the alarm' : 'The alarm line went live', runner || G.player, runner);
    return result;
  };
  const spot1 = EP.spot; EP.spot = function () {
    const was = this.state; spot1.call(this);
    if (this.state === 'combat' && was !== 'combat' && D && !D.off && this.type !== 'dog') {
      const outfit = G.player.disguised ? (G.player.disguiseRank || 'guard') + ' uniform' : 'field clothes';
      this.witnessVia = 'sight'; HP.contactMemory(this, 'sight', this, G.player, outfit);
      HP.witnessEvent('sight', witnessName(this) + ' identified Wraith in ' + outfit, G.player, this);
      const told = G.time - (D.radioAt == null ? -99 : D.radioAt) < 25 || G.alarm.on;
      this.callT = told ? 0 : (this.def.radio ? 4.5 : 7) * (D.rattled ? .7 : 1) * (this.gdRadK || 1); this.gdCall0 = this.callT; this.gdShout = told ? 0 : .7;
    }
  };
  const cb0 = EP.s_combat; EP.s_combat = function (dt, L) {
    if (D && !D.off && this.gdCall0 > 0) {
      if (this.gdShout > 0) { this.gdShout -= dt; if (this.gdShout <= 0) { const heard = []; const at = G.lkp || G.player; for (const o of G.enemies) { if (o === this || o.dead || o.level !== this.level || o.state === 'combat' || !o.weapon) continue; const d = dist(o.x, o.y, this.x, this.y); if (d > 340 || (d > 190 && !L.los(this.x, this.y, o.x, o.y))) continue; o.alertTo(at, true); heard.push(o); }
          HP.tellWitnesses(this, heard, 'shout', this);
          say(this, heard.length ? pick(['Contact! Over here!', 'He is here! On me!', 'Intruder! Get over here!']) : pick(['Contact!', 'Intruder!']), '#ff9a80', true); if (this.playAnim) this.playAnim('callout'); G.noise(this.x, this.y, this.level, 300, 'bark', this); if (!D.escTip) { D.escTip = 1; U.addFeed('He shouted. He reaches for the radio next: drop him before he does', '#ffb060'); } } }
      if (this.callT > 0 && this.react <= 0) { if (this.stag > 0 || this.blind > 0) this.callT += dt; else if (this.callT - dt <= 0) { D.radioAt = G.time; this.gdCall0 = 0; this.reportContact = true; say(this, pick(['All units, intruder on site!', 'Control, we have a breach!']), '#ff6a5a', true); if (this.playAnim) this.playAnim('radio', 2); } else if (this.callT < 2.2) { this.radioT = Math.max(this.radioT || 0, .2); if (this.playAnim && !(this.clip && this.clip.k === 'radio')) this.playAnim('radio', 2.4); } }
    }
    return cb0.call(this, dt, L);
  };
  const ed1 = EP.draw; EP.draw = function (c) {
    const r = ed1.call(this, c); if (this.dead || !(this.gdCall0 > 0) || !(this.callT > 0)) return r;
    const k = 1 - this.callT / this.gdCall0, x = this.x, y = this.y - 46; c.save(); c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); c.strokeStyle = k > .7 ? '#ff5a4a' : '#ffb060'; c.beginPath(); c.arc(x, y, 7, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
    c.fillStyle = c.strokeStyle; c.fillRect(x - 2, y - 3, 4, 6); c.fillRect(x + 1, y - 6, 1.5, 3); c.restore(); return r;
  };
  // a guard who lost you before he could call still calls: the radio comes out while he searches
  const usE = G.updateSecurity; G.updateSecurity = dt => {
    usE(dt); if (!D || D.off) return;
    for (const e of G.enemies) { if (e.dead || !(e.gdCall0 > 0) || !(e.callT > 0) || e.state === 'combat' || e.gdSurr) continue; if (e.stag > 0 || e.blind > 0 || e.grabbed) continue; e.callT -= dt; if (e.callT < 2.2) e.radioT = Math.max(e.radioT || 0, .2);
      if (e.callT <= 0) { e.gdCall0 = 0; D.radioAt = G.time; e.reportContact = true; e.radio(G.lkp || e, 950); say(e, pick(['Control, I had eyes on an intruder. Lost him.', 'All units, someone is inside. Sweep it.']), '#ff6a5a', true); if (e.playAnim) e.playAnim('radio', 2); HP.audio.play('radio', e.x, e.y, .8); G.cautionT = Math.max(G.cautionT || 0, 40); } }
  };
  const atB = EP.alertTo; EP.alertTo = function (pos, hostile) { if ((this.def.boss || this.tag) && this.state !== 'combat' && pos && dist(pos.x, pos.y, this.x, this.y) > 300) { this.sus = Math.max(this.sus, .5); this.look(Math.atan2(pos.y - this.y, pos.x - this.x), 4, .3); if (hostile) this.hostileT = Math.max(this.hostileT, 12); return; } return atB.call(this, pos, hostile); };
  // who still knows about you: living guards that saw you or were told. Used by the approach ladder to let a run go quiet again
  HP.guardsKnow = () => D && !D.off ? G.enemies.filter(e => !e.dead && !e.gdSurr && e.weapon && (e.gknow || e.hostileT > 0 || e.state === 'combat' || e.state === 'search' || e.state === 'alarmrun' || e.state === 'challenge')).length : 0;
  HP.guardsCalm = () => { if (!D) return false; D.rattled = false; D.wasHot = false; for (const e of G.enemies) if (!e.dead) { e.gknow = false; e.witnessVia = null; e.contact = null; } return true; };
})();
// panel count: say how many are left every time one is cut, so one cut panel is never mistaken for safety
(function () { const G = HP.game, c0 = G.cutPanel; G.cutPanel = function (pn, by) { const was = pn && pn.dead, r = c0.apply(this, arguments); if (pn && pn.dead && !was) { const all = G.panels.length, left = G.panels.filter(q => !q.dead).length; HP.ui.addFeed(left ? 'ALARM PANEL ' + (all - left) + ' OF ' + all + ' CUT  ' + left + ' still live: the alarm can still be raised' : 'ALL ' + all + ' ALARM PANELS CUT  no alarm, no kill squad', left ? '#ffd060' : '#7fe0a0'); } return r; }; })();
// true knockouts: a man put down with hands is unconscious, not dead. If a colleague finds him in the open and gets
// five seconds with him, he is back on his feet, hurt, and he tells them what happened. Hidden bodies stay down.
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, dist = HP.dist; let t = 0;
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    us0(dt); t -= dt; if (t > 0 || G.done || !G.gd || G.gd.off) return; t = .5;
    for (let i = G.bodies.length - 1; i >= 0; i--) { const b = G.bodies[i], e = b.e; if (!e || !e.gko || !b.found || b.stash || b.tuck || e.grabbed || G.player.drag === e) continue;
      const g = G.enemies.find(o => !o.dead && o !== e && o.level === e.level && o.weapon && o.type !== 'dog' && o.state !== 'combat' && !(o.stag > 0) && dist(o.x, o.y, e.x, e.y) < 130);
      if (!g) { b.wakeT = Math.max(0, (b.wakeT || 0) - .25); continue; } if (!b.wakeT) F.text(g.x, g.y - 40, HP.pick(['He is breathing. Wake up!', 'Still alive. Come on, up!', 'Man down, he has a pulse.']), '#ffd060', g.level); b.wakeT = (b.wakeT || 0) + .5; g.vx *= .3; g.vy *= .3; g.look(Math.atan2(e.y - g.y, e.x - g.x), 6, .5);
      if (b.wakeT < 5) continue; G.bodies.splice(i, 1); e.dead = false; e.gko = false; e.hp = Math.max(20, e.maxHp * .5); e.pose = null; e.deadT = 0; e.stag = 1.6; e.sus = .8; e.hostileT = 30; e.gknow = true; e.witnessVia ||= 'revived'; e.flash = true; e.dest = { x: e.x, y: e.y }; e.searchN = 3; e.setState('search');
      F.text(e.x, e.y - 40, HP.pick(['Someone jumped me from behind...', 'Ugh. He came out of nowhere.']), '#ff9a80', e.level, true); U.addFeed('A GUARD WAS WOKEN  knocked-out men left in the open get found and brought round', '#ff9040'); G.cautionT = Math.max(G.cautionT || 0, 40); }
  };
})();
