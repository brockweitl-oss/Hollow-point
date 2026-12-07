// Security layer: sweeping cameras, laser tripwires, alarm panels, and the small tells guards pick up on
'use strict';
(function () {
  const T = HP.T, G = HP.game, F = HP.fx;
  const segDist = (x0, y0, x1, y1, cx, cy) => { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1; let t = ((cx - x0) * dx + (cy - y0) * dy) / l2; t = HP.clamp(t, 0, 1); return Math.hypot(x0 + dx * t - cx, y0 + dy * t - cy); };
  const CAM_R = 400, CAM_FOV = .4;
  HP.SURF = { marble: 1.25, wood: 1, carpet: .5, concrete: .9, roof: 1.15, asphalt: .9, grass: .45, tile: 1.3, dance: 1.1 };

  function freeGuard(e) {
    return !e.dead && e.weapon && !e.vip && !e.def.boss && !e.def.hold && !e.grabbed && !e.held && !e.gdSurr && e.stag <= 0 && ['idle','patrol','return','search','suspicious'].includes(e.state);
  }
  function assignJob(item, kind, radius) {
    const L = G.levels[item.level];
    const man = G.enemies.filter(e => freeGuard(e) && e.level === item.level && HP.dist(e.x, e.y, item.x, item.y) <= radius)
      .sort((a, b) => HP.dist(a.x, a.y, item.x, item.y) - HP.dist(b.x, b.y, item.x, item.y))
      .find(e => L.path(e.x, e.y, item.x, item.y, e)?.length || HP.dist(e.x, e.y, item.x, item.y) < 36);
    if (!man) return;
    item.worker = man; man.setState('roomJob'); man.roomJob = { kind, item, t: 0, progress: 0 };
  }
  HP.Enemy.prototype.s_roomJob = function(dt, L) {
    const j = this.roomJob, b = j.item;
    const end = () => { b.worker = null; this.roomJob = null; this.setState('return'); };
    if (b.worker !== this || (j.kind === 'switch' ? !G.power.on || !b.off : !b.e || b.stash || b.tuck || G.player.drag === b.e)) return end();
    j.t += dt; if (j.t > 22) return end();
    if (!j.dest && HP.dist(this.x, this.y, b.x, b.y) > 37) { this.goTo(b, this.def.walk, dt, L); return; }
    if (j.kind === 'switch') { this.vx = this.vy = 0; if ((j.progress += dt) >= 1) { G.setRoomLight(b, true); end(); } return; }
    if (!j.dest) {
      this.vx = this.vy = 0; this.radioT = .5;
      if ((j.progress += dt) < 1.2) return;
      if (!b.reported) { b.reported = true; this.radio(b, 460); HP.ui.addFeed('RADIO  Body found. Checking the room.', '#f0b972'); }
      const tx = Math.floor(b.x / T), ty = Math.floor(b.y / T);
      for (let r = 2; r <= 4 && !j.dest; r++) for (let dy = -r; dy <= r && !j.dest; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx + dx, y = ty + dy, q = { x: (x + .5) * T, y: (y + .5) * T };
        if (L.walkable(x,y) && !L.P(x,y).door && !L.P(x,y).stairs && [[1,0],[-1,0],[0,1],[0,-1]].some(([a,d]) => L.P(x+a,y+d).wall) && L.los(this.x,this.y,q.x,q.y) && L.path(this.x,this.y,q.x,q.y,this)?.length) { j.dest = q; break; }
      }
      if (!j.dest) { b.attended = true; return end(); }
    }
    const target = b.e, gap = HP.dist(target.x,target.y,this.x,this.y);
    if (gap > 90) return end();
    if (gap > 23) { const k = Math.min(1, dt*12) * (gap-23)/gap; target.x += (this.x-target.x)*k; target.y += (this.y-target.y)*k; L.collide(target); b.x=target.x; b.y=target.y; }
    if (HP.dist(this.x,this.y,j.dest.x,j.dest.y) > 24) { this.goTo(j.dest, this.def.walk * .68, dt, L); return; }
    this.vx = this.vy = 0; b.attended = true;
    if ((j.watch = (j.watch || 0) + dt) > 5) end();
  };
  function roomJobs(dt) {
    if (G.mission.training || G.mission.raid || G.mission.id === 'prologue' || G.done) return;
    G.sec.jobsIn = (G.sec.jobsIn || 0) - dt;
    if (G.sec.jobsIn > 0) return; G.sec.jobsIn = 1;
    const busy = item => item.worker && !item.worker.dead && item.worker.state === 'roomJob' && item.worker.roomJob?.item === item;
    for (const b of G.bodies) if (b.found && b.e && !b.e.gko && !b.stash && !b.tuck && !b.attended && G.player.drag !== b.e && !busy(b)) assignJob(b,'body',360);
    if (G.gd?.rattled && G.power.on) for (const s of G.roomSwitches) if (s.off && G.time - s.changed > 4 && !busy(s) && s.lamps.some(l => !l.broken)) assignJob(s,'switch',320);
  }
  G.initSecurity = (m) => {
    G.cams = (m.cameras || []).map(([level, tx, ty, base, sweep], i) => ({ level, x: tx * T, y: ty * T, base, sweep: sweep == null ? .6 : sweep, ang: base, det: 0, dead: false, loop: 0, t: i * 1.7, checkT: 0, bodyT: 0, n: i + 1, sees: false }));
    G.lasers = (m.lasers || []).map(([level, x0, y0, x1, y1, cyc], i) => ({ level, x0: x0 * T, y0: y0 * T, x1: x1 * T, y1: y1 * T, cyc: cyc || 0, ph: i * 1.3, on: true, cool: 0, hit: 0 }));
    G.panels = (m.alarms || []).map(a => ({ level: a.level, x: a.x, y: a.y, dead: false }));
    G.roomSwitches = [];
    if (!m.training && !m.raid && m.id !== 'prologue') {
      for (const L of G.levels) {
        for (const lamp of L.lights) {
          if (lamp.emergency || L.at(lamp.x, lamp.y).outside || !lamp.breakable) continue;
          const near = G.roomSwitches.find(s => s.level === L.idx && HP.dist(s.x, s.y, lamp.x, lamp.y) < 3.5 * T && L.los(s.x, s.y, lamp.x, lamp.y));
          if (near) { near.lamps.push(lamp); continue; }
          const tx = Math.floor(lamp.x / T), ty = Math.floor(lamp.y / T);
          let best = null, distance = 2.9 * T;
          for (let y = ty - 3; y <= ty + 3; y++) for (let x = tx - 3; x <= tx + 3; x++) {
            if (!L.walkable(x, y) || L.P(x, y).door || L.P(x, y).outside) continue;
            for (const [dx, dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
              if (!L.P(x + dx, y + dy).wall) continue;
              const px = (x + .5) * T + dx * 16, py = (y + .5) * T + dy * 16;
              const d = HP.dist(lamp.x, lamp.y, px, py);
              if (d < distance && L.los(px, py, lamp.x, lamp.y)) { distance = d; best = { x: px, y: py, level: L.idx, lamps: [lamp], off: false }; }
            }
          }
          if (best) G.roomSwitches.push(best);
        }
      }
    }
    G.sec = { strikes: 0, lightT: 0, calm: 0, sirT: 0, chkT: 55 }; G.thunderT = 0;
  };
  // mains or the backup generator: either keeps cameras, tripwires and the alarm line alive
  G.secPower = () => G.power.on || G.power.backup;
  G.alarmLive = () => G.secPower() && G.panels.some(p => !p.dead);
  G.killGen = (by) => { const g = G.power.gen; if (!g || g.dead) return; g.dead = true; G.power.backup = false; HP.audio.play('power_down', g.x, g.y, .7, 1.3); F.text(g.x, g.y - 20, 'BACKUP GENERATOR DEAD', '#8fd0ff', g.level, true); HP.addXP(40, 'Sabotage'); for (let i = 0; i < 10; i++) { const a = HP.rand(0, 7), s = HP.rand(40, 220); F.p({ x: g.x, y: g.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.2, .6), size: 1.6, color: '255,220,140', layer: 2, kind: 'spark', level: g.level, drag: 4 }); } G.noise(g.x, g.y, g.level, 150, 'impact', by); };
  // send the nearest free guard on that floor to work on a thing with his hands (breaker, generator, alarm panel). dry = only say who would go
  G.sendHand = (box, level, skip, dry) => { let best = null, bd = 1e9; for (const e of G.enemies) { if (e.dead || e.vip || e === skip || e.level !== level || !e.weapon || e.def.boss || e.def.hold || e.type === 'dog' || e.state === 'combat' || e.state === 'alarmrun' || e.state === 'fixpower' || e.stag > 0 || e.grabbed || e.held) continue; const d = HP.dist(e.x, e.y, box.x, box.y); if (d < bd) { bd = d; best = e; } }
    if (best && !dry) { if (box.sx == null) { const L = G.levels[level], T = HP.T, tx = Math.floor(box.x / T), ty = Math.floor(box.y / T); let q = null, qd = 1e9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (!L.walkable(tx + dx, ty + dy)) continue; const x = (tx + dx + .5) * T, y = (ty + dy + .5) * T, d = HP.dist(x, y, box.x, box.y); if (d < qd && L.los(x, y, box.x, box.y)) { qd = d; q = [x, y]; } } box.sx = q ? q[0] : box.x; box.sy = q ? q[1] : box.y; }
      best.setState('fixpower'); best.fixBox = box; best.fixProg = 0; best.flash = !G.power.on || best.flash; } return best; };
  G.setRoomLight = (sw, on) => {
    if (!G.power.on) return;
    sw.off = !on; sw.changed = G.time; for (const lamp of sw.lamps) if (!lamp.broken) lamp.on = on;
    G.bakeLight(G.levels[sw.level]); HP.audio.play('ui', sw.x, sw.y, .28, on ? 1.3 : .7);
  };
  G.panelAt = (a) => { let best = null, bd = 90; for (const p of G.panels) { const d = HP.dist(p.x, p.y, a.x, a.y); if (d < bd) { bd = d; best = p; } } return best; };
  // send the nearest men who are not already busy
  function dispatch(pos, level, n, hostile, line) {
    if (HP.secroom?.down?.()) return 0;   // nobody is on the desk to send them
    const list = G.enemies.filter(e => !e.dead && e.level === level && e.weapon && !e.def.hold && !e.def.boss && e.state !== 'combat' && e.state !== 'alarmrun' && e.state !== 'fixpower' && !(G.sr && (e.tag || e.vip || e.gs))).sort((a, b) => HP.dist(a.x, a.y, pos.x, pos.y) - HP.dist(b.x, b.y, pos.x, pos.y));   // an operator sends guards, never the principals
    list.slice(0, n).forEach((e, i) => { e.alertTo({ x: pos.x, y: pos.y, level }, hostile); e.radioT = 1.2; if (!i && line) F.text(e.x, e.y - 40, line, '#c9d2dc', level); });
    return list.length;
  }
  function camSees(c, p, L) {
    if (p.dead || p.level !== c.level || p.vanishT > 0 || p.state === 'hang' || p.state === 'rappel' || p.state === 'climb') return 0;
    const v = Math.max(.22, p.vis), d = HP.dist(c.x, c.y, p.x, p.y), R = CAM_R * HP.lerp(.4, 1, v); if (d > R) return 0;   // low-light sensor: darkness shortens its reach, it never blinds it
    if (Math.abs(HP.angDiff(c.ang, Math.atan2(p.y - c.y, p.x - c.x))) > CAM_FOV) return 0;
    if (!L.los(c.x, c.y, p.x, p.y, p.ducked() && d > 70) || G.smokeBlocks(c.level, c.x, c.y, p.x, p.y)) return 0;
    return (.7 + 2 * (1 - d / R)) * (v * 1.1 + .25) * (p.stance === 'prone' ? .6 : 1);
  }
  function camTrigger(c, p, viaOp) {
    if (!viaOp && HP.secroom?.route?.('cam', c, p, at => camTrigger(c, at || p, 1))) { c.det = 0; return; }   // a manned security room: the operator sees it first
    HP.witnessEvent?.('camera', 'A security camera recognized Wraith', c);
    c.det = 0; G.sec.strikes++; G.lkp = { x: p.x, y: p.y, level: p.level, t: G.time }; HP.audio.play('alert', c.x, c.y, .9); F.ring(c.x, c.y, 80, '255,90,80', c.level, .5);
    if (G.sec.strikes === 1 && !G.alarm.on && G.alert < 3) {
      HP.ui.banner('ON CAMERA', 'Security is sending a man to look. Next time it is the alarm.', '#ffd060', 3); dispatch(p, p.level, viaOp ? 1 : 2, false, 'Checking the feed.'); G.cautionT = Math.max(G.cautionT || 0, 20);
    } else if (!G.alarm.on && G.alarmLive()) { if (G.alert < 3) G.stats.spotted++; G.raiseAlarm(); }
    else { HP.ui.banner('CAMERA HAS YOU', G.alarm.on ? 'They know where you are' : 'The alarm line is dead. Guards are coming anyway.', '#ff8040', 2.4); dispatch(p, p.level, 4, true); }
  }
  G.killCam = (c, by) => {
    if (c.dead) return; c.dead = true; c.det = 0; c.checkT = 9; HP.audio.play('light', c.x, c.y, .8); F.text(c.x, c.y - 16, 'CAMERA DOWN', '#8fd0ff', c.level);
    for (let i = 0; i < 12; i++) { const a = HP.rand(0, 7), s = HP.rand(60, 300); F.p({ x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.2, .6), size: 1.6, color: '160,210,255', layer: 2, kind: 'spark', level: c.level, drag: 4 }); }
    G.noise(c.x, c.y, c.level, 240, 'light', by);
  };
  G.loopCam = (c) => { c.loop = 40; c.det = 0; HP.audio.play('ui', null, null, .8); F.text(c.x, c.y - 16, 'FEED LOOPED 40s', '#8fd0ff', c.level); F.ring(c.x, c.y, 50, '143,208,255', c.level, .5); };
  G.cutPanel = (pn, by) => {
    pn.dead = true; HP.audio.play('light', pn.x, pn.y, .6); F.text(pn.x, pn.y - 18, G.panels.some(q => !q.dead) ? 'ALARM PANEL CUT' : 'ALARM LINE DEAD', '#8fd0ff', pn.level, true); HP.addXP(40, 'Sabotage');
    for (let i = 0; i < 8; i++) { const a = HP.rand(0, 7), s = HP.rand(40, 200); F.p({ x: pn.x, y: pn.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.2, .5), size: 1.5, color: '255,220,140', layer: 2, kind: 'spark', level: pn.level, drag: 4 }); }
    if (G.alarm.on && !G.panels.some(q => !q.dead)) { G.alarm.on = false; HP.ui.banner('ALARM SILENCED', 'No more reinforcements', '#8fd0ff', 2.2); }
  };

  G.updateSecurity = (dt) => {
    roomJobs(dt);
    const p = G.player, S = G.sec, PW = G.power; G.thunderT = Math.max(0, G.thunderT - dt);
    // mains are down: unless you killed it first, the backup generator spins up and security comes back (the lights do not)
    // nothing in the building mends itself. the backup generator runs only once a man has walked to it and started it by hand
    if (!PW.on && !PW.backup && PW.gen && !PW.gen.dead) { const g = PW.gen; if (PW.genFixer && (PW.genFixer.dead || PW.genFixer.state !== 'fixpower' || PW.genFixer.fixBox !== g)) { PW.genFixer = null; PW.bt = -6; }
      if (!PW.genFixer) { PW.bt += dt; if (PW.bt >= 7) { PW.bt = 0; const e = G.sendHand(g, g.level, PW.fixer); if (e) { PW.genFixer = e; g.gen = true; e.radioT = 1.2; F.text(e.x, e.y - 40, 'Starting the generator.', '#c9d2dc', e.level); } } } }
    const power = G.secPower(), feeds = power && !HP.secroom?.down?.();   // feeds: cameras and tripwires also need the security room
    if (G.alarm.on && !G.enemies.some(e => !e.dead)) { G.alarm.on = false; HP.ui.banner('ALL QUIET', 'Nobody left to answer the alarm', '#7fe0a0', 2.2); }
    // ---- cameras ----
    for (const c of G.cams) {
      const L = G.levels[c.level];
      if (c.dead) { if (c.checkT > 0 && feeds) { c.checkT -= dt; if (c.checkT <= 0) dispatch(c, c.level, 1, false, 'Camera ' + c.n + ' is down. Checking.'); } continue; }
      if (c.loop > 0) c.loop -= dt;
      const live = feeds && c.loop <= 0; c.live = live; if (!live) { c.det = Math.max(0, c.det - dt); c.sees = false; continue; }
      c.t += dt; const s = camSees(c, p, L); c.sees = s > 0;
      if (s > 0) { c.det += s * dt * HP.M.camK; c.ang = HP.turnTo(c.ang, Math.atan2(p.y - c.y, p.x - c.x), 1.5 * dt); if (c.det >= 1) camTrigger(c, p); }
      else { c.det = Math.max(0, c.det - dt * .45); c.ang = HP.turnTo(c.ang, c.base + Math.sin(c.t * .55) * c.sweep, .9 * dt); }
      // a body left in frame gets noticed
      c.bodyT -= dt; if (c.bodyT <= 0) { c.bodyT = .5; for (const b of G.bodies) { if (b.found || b.level !== c.level) continue; const d = HP.dist(c.x, c.y, b.x, b.y); if (!b.tuck && d < CAM_R * .9 && Math.abs(HP.angDiff(c.ang, Math.atan2(b.y - c.y, b.x - c.x))) < CAM_FOV && L.los(c.x, c.y, b.x, b.y) && G.lightAt(c.level, b.x, b.y) > .3 && (b.cT = (b.cT || 0) + 1) >= 3) { const go = () => { if (b.found) return; b.found = true; HP.ui.banner('BODY ON CAMERA', 'Guards are moving to it', '#ff9040', 2.4); HP.audio.play('alert', c.x, c.y, .8); dispatch(b, b.level, 2, true, 'Man down on the feed!'); G.cautionT = 40; }; if (!HP.secroom?.route?.('body', c, b, go)) go(); break; } } }
    }
    // rounds that pass through a camera housing destroy it
    for (const b of G.bullets) { if (b.team !== 0) continue; for (const c of G.cams) if (!c.dead && c.level === b.level && segDist(b.px, b.py, b.x, b.y, c.x, c.y) < 13) { G.killCam(c, b.owner); b.dist = 1e9; break; } }
    // ---- laser tripwires: crawl under, slide under, wait out the cycle, or kill the power ----
    for (const l of G.lasers) {
      l.on = feeds && (!l.cyc || ((G.time + l.ph) % l.cyc) < l.cyc * .62); l.cool -= dt; l.hit = Math.max(0, l.hit - dt);
      if (!l.on || l.cool > 0 || p.dead || p.level !== l.level) continue;
      if (p.stance === 'prone' || p.state === 'dive' || p.state === 'slide' || p.vanishT > 0) continue;
      if (segDist(l.x0, l.y0, l.x1, l.y1, p.x, p.y) < 11) {
        HP.witnessEvent?.('tripwire', 'A tripwire detected movement', p);
        l.cool = 5; l.hit = 1; G.lkp = { x: p.x, y: p.y, level: p.level, t: G.time }; HP.audio.play('alert', p.x, p.y, 1); F.text(p.x, p.y - 34, 'TRIPWIRE', '#ff5a40', p.level, true);
        if (!G.alarm.on && G.alarmLive()) { if (G.alert < 3) G.stats.spotted++; G.raiseAlarm(); } else { dispatch(p, p.level, 3, true, 'Tripwire!'); G.cautionT = Math.max(G.cautionT || 0, 30); }
      }
    }
    // ---- a patrol that walks past a shot-out lamp gets curious ----
    S.lightT -= dt; if (S.lightT <= 0) { S.lightT = .6; if (power) for (const L of G.levels) for (const l of L.lights) { if (!l.broken || l.noticed) continue; for (const e of G.enemies) { if (e.dead || e.level !== L.idx || !e.weapon || !(e.state === 'patrol' || e.state === 'return') || HP.dist(e.x, e.y, l.x, l.y) > 190 || !L.los(e.x, e.y, l.x, l.y)) continue; l.noticed = true; e.sus = Math.max(e.sus, .5); e.flash = true; e.alertTo({ x: l.x, y: l.y }, false); F.text(e.x, e.y - 40, "Light's out...", '#c9d2dc', e.level); break; } } }
    // ---- radio check: a post that stays silent too long gets a visitor ----
    S.chkT = (S.chkT == null ? 50 : S.chkT) - dt; if (S.chkT <= 0) { S.chkT = HP.rand(38, 55); if (G.alert < 3 && !G.raid) { const b = G.bodies.find(q => !q.found && !q.missed && q.e && q.e.deadT > 35 && !q.e.reinforce && q.e.type !== 'dog'); if (b) { b.missed = true; const h = b.e.home || b; if (dispatch(h, b.level, 1, false, 'Going to check on him.')) { HP.ui.addFeed('RADIO CHECK  a post is not answering', '#ffd060'); G.cautionT = Math.max(G.cautionT || 0, 18); HP.audio.play('radio', null, null, .6); } } } }
    // ---- the alarm: siren while it is fresh, stands down once they lose you for long enough ----
    const A = G.alarm; if (A.on) {
      S.sirT -= dt; if (S.sirT <= 0 && A.t < 14) { S.sirT = 3.4; HP.audio.play('alarm', null, null, .45); }
      S.calm = G.alert < 3 ? S.calm + dt : 0; if (!G.alarmLive()) S.calm += dt * 3;
      // the alarm rings until a guard walks to a live panel and resets it by hand (or you cut the line, or nobody is left)
      if (A.resetter && (A.resetter.dead || A.resetter.state !== 'fixpower')) { A.resetter = null; S.calm = Math.min(S.calm, 24); }
      if (S.calm > 35 && A.reinforced && !A.resetter) { let best = null, bd = 1e9, bp = null; for (const pn of G.panels) { if (pn.dead) continue; const e = G.sendHand(pn, pn.level, PW.fixer, true); if (e) { const d = HP.dist(e.x, e.y, pn.x, pn.y); if (d < bd) { bd = d; best = e; bp = pn; } } }
        if (best) { best = G.sendHand(bp, bp.level, PW.fixer); bp.panel = true; A.resetter = best; best.radioT = 1.2; F.text(best.x, best.y - 40, 'Resetting the alarm.', '#c9d2dc', best.level); } else S.calm = 24; }
    } else S.calm = 0;
  };

  // ---------- drawing (world space, after lighting) ----------
  G.drawSecurity = (c, p, L, onS, t) => {
    for (const sw of G.roomSwitches) {
      if (sw.level !== p.level || !onS(sw.x,sw.y) || HP.dist(p.x,p.y,sw.x,sw.y) > 3*T) continue;
      c.fillStyle = '#151a1f'; c.fillRect(sw.x-4,sw.y-5,8,10);
      c.fillStyle = sw.off ? '#647782' : '#b8cfba'; c.fillRect(sw.x-2,sw.y+(sw.off ? 0 : -3),4,3);
    }
    const seen = (x, y) => L.seen[Math.floor(y / T) * L.w + Math.floor(x / T)];
    for (const pn of G.panels) {
      if (pn.level !== p.level || !onS(pn.x, pn.y) || !seen(pn.x, pn.y)) continue; const pl = .5 + Math.sin(t * 4) * .5;
      c.fillStyle = '#23181a'; c.fillRect(pn.x - 8, pn.y - 9, 16, 18); c.strokeStyle = pn.dead ? '#444b55' : '#a23a34'; c.lineWidth = 1.2; c.strokeRect(pn.x - 8, pn.y - 9, 16, 18);
      c.fillStyle = pn.dead ? '#2b3138' : G.alarm.on && t % .5 < .25 ? '#ff3020' : '#c22a22'; c.beginPath(); c.arc(pn.x, pn.y - 2, 4, 0, 7); c.fill(); c.fillStyle = pn.dead ? '#39414b' : '#e8eef5'; c.fillRect(pn.x - 4, pn.y + 4, 8, 2);
      if (!pn.dead && HP.dist(p.x, p.y, pn.x, pn.y) < 230) { c.strokeStyle = `rgba(255,120,100,${.2 + pl * .35})`; c.lineWidth = 1.5; c.beginPath(); c.arc(pn.x, pn.y, 15 + pl * 4, 0, 7); c.stroke(); }
    }
    { const g = G.power.gen; if (g && g.level === p.level && onS(g.x, g.y) && seen(g.x, g.y)) { const run = G.power.backup && !g.dead, pl = .5 + Math.sin(t * 4) * .5, jx = run ? Math.sin(t * 60) * .6 : 0;
      c.fillStyle = '#1b1f24'; c.fillRect(g.x - 17 + jx, g.y - 11, 34, 22); c.strokeStyle = g.dead ? '#3a424c' : '#7c8794'; c.lineWidth = 1.2; c.strokeRect(g.x - 17 + jx, g.y - 11, 34, 22); c.fillStyle = g.dead ? '#3a3524' : '#e0b020'; for (let i = 0; i < 4; i++) c.fillRect(g.x - 14 + i * 8 + jx, g.y + 5, 4, 4); c.fillStyle = '#0d0f12'; c.fillRect(g.x - 13 + jx, g.y - 8, 14, 9); c.fillStyle = g.dead ? '#39414b' : run ? '#58ff86' : '#c9a020'; c.fillRect(g.x + 6 + jx, g.y - 7, 6, 4);
      if (!g.dead && HP.dist(p.x, p.y, g.x, g.y) < 260) { c.strokeStyle = `rgba(255,208,96,${.2 + pl * .35})`; c.lineWidth = 1.5; c.beginPath(); c.arc(g.x, g.y, 24 + pl * 4, 0, 7); c.stroke(); c.fillStyle = 'rgba(255,208,96,.8)'; c.font = '700 8px system-ui'; c.textAlign = 'center'; c.fillText('BACKUP', g.x, g.y - 16); } } }
    for (const l of G.lasers) {
      if (l.level !== p.level || !(seen(l.x0, l.y0) || seen(l.x1, l.y1))) continue; const power = G.secPower();
      for (const [x, y] of [[l.x0, l.y0], [l.x1, l.y1]]) { c.fillStyle = '#16191e'; c.fillRect(x - 3.5, y - 3.5, 7, 7); c.fillStyle = l.on ? '#ff3a30' : power ? '#6a2420' : '#2b3138'; c.fillRect(x - 1.5, y - 1.5, 3, 3); }
      if (!l.on) { if (power && l.cyc) { const k = ((G.time + l.ph) % l.cyc - l.cyc * .62) / (l.cyc * .38); if (k > .7) { c.strokeStyle = `rgba(255,60,50,${(k - .7) * .6})`; c.lineWidth = 1; c.setLineDash([3, 6]); c.beginPath(); c.moveTo(l.x0, l.y0); c.lineTo(l.x1, l.y1); c.stroke(); c.setLineDash([]); } } continue; }
      const a = l.hit > 0 ? 1 : p.nv ? .95 : .34 + Math.sin(t * 9 + l.ph) * .06;
      const lc = p.nv ? '210,255,220' : '255,90,80'; c.strokeStyle = `rgba(${p.nv ? '160,255,180' : '255,40,30'},${a * .28})`; c.lineWidth = p.nv ? 7 : 5; c.beginPath(); c.moveTo(l.x0, l.y0); c.lineTo(l.x1, l.y1); c.stroke();
      c.strokeStyle = `rgba(${lc},${a})`; c.lineWidth = l.hit > 0 ? 2.4 : p.nv ? 1.8 : 1.1; c.beginPath(); c.moveTo(l.x0, l.y0); c.lineTo(l.x1, l.y1); c.stroke();
    }
    for (const cm of G.cams) {
      if (cm.level !== p.level || !seen(cm.x, cm.y)) continue;
      if (cm.live && !cm.dead) {
        // what it can see: a wedge clipped by walls, tinted by how close it is to calling it in
        const R = CAM_R * HP.lerp(.4, 1, Math.max(.22, p.vis)), N = 10, col = cm.det > .5 ? '255,80,60' : cm.det > .02 ? '255,208,96' : '150,220,255';
        c.beginPath(); c.moveTo(cm.x, cm.y); for (let i = 0; i <= N; i++) { const a = cm.ang - CAM_FOV + i / N * CAM_FOV * 2, d = L.ray(cm.x, cm.y, a, R, (tx, ty) => L.blocksSight(tx, ty, false)); c.lineTo(cm.x + Math.cos(a) * d, cm.y + Math.sin(a) * d); } c.closePath();
        c.fillStyle = `rgba(${col},${.085 + cm.det * .1})`; c.fill(); c.strokeStyle = `rgba(${col},${.38 + cm.det * .4})`; c.lineWidth = 1; c.setLineDash([5, 5]); c.lineDashOffset = -t * 12; c.stroke(); c.setLineDash([]);
        const sd = L.ray(cm.x, cm.y, cm.ang, R, (tx, ty) => L.blocksSight(tx, ty, false)); c.strokeStyle = `rgba(${col},.18)`; c.beginPath(); c.moveTo(cm.x, cm.y); c.lineTo(cm.x + Math.cos(cm.ang) * sd, cm.y + Math.sin(cm.ang) * sd); c.stroke();
      }
      if (!onS(cm.x, cm.y)) continue;
      c.save(); c.translate(cm.x, cm.y); c.fillStyle = '#0d0f12'; c.beginPath(); c.arc(0, 0, 6.5, 0, 7); c.fill(); c.rotate(cm.dead ? cm.base + 1.1 : cm.ang);
      c.fillStyle = cm.dead ? '#2a2f36' : '#c9d0d8'; c.fillRect(-5, -4.5, 15, 9); c.fillStyle = '#12151a'; c.fillRect(10, -3.5, 4, 7); c.fillStyle = cm.dead ? '#20242a' : '#5b6a7a'; c.fillRect(-5, -4.5, 15, 2);
      if (!cm.dead) { c.fillStyle = cm.loop > 0 ? '#58b8ff' : !cm.live ? '#39414b' : cm.det > .02 ? (t % .3 < .15 ? '#ff3a30' : '#7a1a14') : (t % 1.4 < .7 ? '#ff3a30' : '#5a1a16'); c.fillRect(-3, 1, 3, 2.4); c.fillStyle = 'rgba(160,220,255,.7)'; c.fillRect(12.4, -1.5, 1.2, 3); }
      c.restore();
      if (!cm.dead && cm.det > .02) { c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(cm.x, cm.y - 20, 7, 0, 7); c.stroke(); c.strokeStyle = cm.det > .5 ? '#ff8040' : '#ffd060'; c.lineWidth = 3; c.beginPath(); c.arc(cm.x, cm.y - 20, 7, -Math.PI / 2, -Math.PI / 2 + cm.det * HP.TAU); c.stroke(); }
      if (cm.loop > 0 && !cm.dead) { c.strokeStyle = '#58b8ff'; c.lineWidth = 2; c.beginPath(); c.arc(cm.x, cm.y, 12, -Math.PI / 2, -Math.PI / 2 + cm.loop / 40 * HP.TAU); c.stroke(); }
    }
  };
})();
