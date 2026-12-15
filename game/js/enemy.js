// Enemies: perception (vision cones, hearing), squad communication, behaviours
'use strict';
(function () {
  const T = HP.T, G = HP.game, F = HP.fx;
  const DEF = HP.ENEMY = {
    guard: { name: 'Bodyguard', hp: 70, walk: 62, run: 185, weapon: 'pistol', vision: 550, fov: .95, beh: 'tac', sc: .5, burst: [2, 3], rest: [.7, 1.3], xp: 20, radio: 1 },
    rifle: { name: 'Rifleman', hp: 95, walk: 58, run: 175, weapon: 'rifle', vision: 666, fov: .85, beh: 'tac', sc: .5, burst: [3, 5], rest: [1.1, 1.9], xp: 30, radio: 1, light: 1 },
    heavy: { name: 'Heavy', hp: 270, walk: 46, run: 105, weapon: 'shotgun', vision: 538, fov: .9, beh: 'advance', sc: .56, burst: [1, 1], rest: [1.0, 1.4], xp: 60, radio: 1, frontArmor: .42, finishAt: .4, r: 16, takedown: false },
    shield: { name: 'Shield', hp: 130, walk: 50, run: 120, weapon: 'pistol', vision: 550, fov: .95, beh: 'shield', sc: .52, burst: [1, 2], rest: [1.2, 1.8], xp: 45, radio: 1, shield: 1.05, finishAt: .55, r: 15 },
    striker: { name: 'Striker', hp: 60, walk: 66, run: 245, weapon: 'smg', vision: 563, fov: 1, beh: 'rush', sc: .5, burst: [5, 8], rest: [.5, .9], xp: 35 },
    officer: { name: 'Officer', hp: 120, walk: 60, run: 170, weapon: 'pistol', vision: 614, fov: 1, beh: 'tac', sc: .5, burst: [2, 3], rest: [.8, 1.2], xp: 80, radio: 1, officer: 1 },
    sniper: { name: 'Marksman', spr: 'rifle', hp: 80, walk: 50, run: 150, weapon: 'dmr', vision: 880, fov: .5, beh: 'sniper', sc: .5, burst: [1, 1], rest: [1.6, 2.4], aim: 1.15, hold: 1, scope: .42, xp: 50, radio: 1 },
    boss: { name: 'Boss', spr: 'heavy', big: 1.22, hp: 950, walk: 50, run: 125, weapon: 'auto12', vision: 614, fov: 1, beh: 'boss', sc: .68, burst: [2, 3], rest: [.8, 1.2], xp: 400, radio: 1, frontArmor: .5, finishAt: .12, r: 19, takedown: false, boss: 1 },
  };
  const BARK = { spot: ['CONTACT!', 'THERE!', 'HE\'S HERE!', 'EYES ON!'], sus: ['Huh?', 'What was that?', 'Hm?', 'You hear that?'], lost: ['Lost him.', 'Where\'d he go?', 'Spread out.'], body: ['MAN DOWN!', 'We\'ve got a body!'], clear: ['Must\'ve been nothing.', 'Clear.', 'Rats.'], reload: ['Reloading!', 'Cover me!'], flank: ['Flanking!', 'Moving up!'], radio: ['All units, intruder!', 'Lock it down!'], alarm: ['Hitting the alarm!'], power: ['Power\'s out!', 'Check the breaker!', 'Lights are down!'], frag: ['FRAG OUT!', 'GRENADE!'], flashb: ['FLASH OUT!', 'Flashbang!'], push: ['Pushing!', 'Moving up!', 'Cover me, moving!'], hold: ['Holding this angle!', 'Covering!'] };
  G.tokens = 0; const NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  class Enemy {
    constructor(type, level, x, y, patrol, o) {
      const d = this.def = DEF[type]; this.type = type; this.level = level; this.x = x; this.y = y; this.r = d.r || 13; this.hitR = this.r + 3; this.team = 1;
      this.maxHp = this.hp = d.hp * (o.hp || 1); this.fixedDuty = !!o.fixedDuty; this.vip = !!o.vip; this.name = o.name || d.name; this.tag = o.tag || null; this.spr = this.vip ? 'vip' : (d.spr || type);
      this.ang = this.aim = o.face != null ? o.face : HP.rand(0, 6); this.vx = this.vy = 0; this.moveAng = this.ang;
      this.patrol = patrol ? patrol.map(p => ({ x: (p[0] + .5) * T, y: (p[1] + .5) * T })) : null; this.pi = 0; this.home = { x, y, ang: this.ang };
      this.state = this.patrol ? 'patrol' : 'idle'; this.st = 0; this.sus = 0; this.hostileT = 0; this.lostT = 0; this.path = null; this.pathT = 0; this.dest = null;
      this.weapon = d.weapon ? Object.assign({}, HP.WEAPONS[d.weapon]) : null; if (this.weapon) { this.ammo = this.weapon.mag; this.weapon.suppressed = 0; if (this.weapon.noise < 500) this.weapon.noise = 560; this.weapon.snd = d.weapon === 'pistol' ? 'shot' : this.weapon.snd; this.weapon.speed *= .5; }
      this.flash = !!(o.light) || (!!patrol && !!d.weapon) || !!d.light; this.torch = this.flash; this.fireCd = 0; this.burstN = 0; this.restT = HP.rand(.2, .8); this.aimT = 0; this.reloadT = 0; this.token = false; this.react = 0; this.callT = 0;
      this.stag = 0; this.thinkT = HP.rand(0, .5); this.lookT = 0; this.lookBase = this.ang; this.pause = 0; this.strafe = 1; this.cov = null; this.bodyT = HP.rand(0, .5); this.biteCd = 0;
      this.an = { gait: 0, travelSpeed: 0, travelAngle: this.ang, sq: { x: 1, v: 0 }, rec: { x: 0, v: 0 }, hurt: 0, bang: 0, q: 0 }; this.sq = 1; this.dead = false; this.marked = false; this.grabbed = false; this.shakeX = 0; this.spin = 0;
      this.role = null; this.blind = 0; this.meleeT = 0; this.radioT = 0; this.throwT = 0; this.delayT = 0; this.shownA = 0; this.nadeN = type === 'rifle' || type === 'guard' || type === 'shield' ? 1 : 0; if (this.vip) this.nadeN = 0;
      this.noPlat = true; this.reinforce = !!o.reinforce; this.sawPlayer = false; this.seen = false;
    }
    ducked() { return this.cov && this.cov.low && this.state === 'combat' && this.aimT <= 0 && this.burstN <= 0 && this.atCover; }
    say(k, big) { const s = HP.pick(BARK[k]); F.text(this.x, this.y - 40, s, big ? '#ff6a5a' : '#c9d2dc', this.level, big); HP.audio.say('vo_' + k, this.x, this.y, 1.2) || HP.audio.play('radio', this.x, this.y, .5); }
    // ---------- perception ----------
    canSee(p, L) {
      if (p.dead || p.level !== this.level || this.blind > 0 || p.vanishT > 0) return 0; const d = HP.dist(this.x, this.y, p.x, p.y); const combat = this.state === 'combat';
      if (p.state === 'hang' || p.state === 'rappel' || p.state === 'climb') { if (d > 190) return 0; } // hanging outside, hard to notice
      const vis = Math.max(this.def.scope || 0, combat ? Math.max(.55, p.vis) : p.vis); const R = this.def.vision * HP.lerp(.2, 1, vis) * (G.alert >= 2 ? 1.12 : 1);
      if (d > R) return 0; const a = Math.atan2(p.y - this.y, p.x - this.x); const da = Math.abs(HP.angDiff(this.aim, a));
      const fov = this.def.fov * (combat ? 1.5 : 1); if (da > fov && !(d < 46 && p.vis > .25)) return 0;
      const low = p.ducked() && d > (p.stance === 'prone' ? 44 : 70), px = -Math.sin(a) * 9, py = Math.cos(a) * 9; let n = 0;
      if (L.los(this.x, this.y, p.x, p.y, low)) n += 2; if (d > 50) { if (L.los(this.x, this.y, p.x + px, p.y + py, low)) n++; if (L.los(this.x, this.y, p.x - px, p.y - py, low)) n++; } else n *= 2;
      if (!n) return 0; if (d > 60 && G.smokeBlocks(this.level, this.x, this.y, p.x, p.y)) return 0;
      return (.55 + 2.4 * (1 - d / R)) * (vis * 1.25 + .15) * (da > fov * .7 ? .55 : 1) * (n >= 4 ? 1 : n >= 2 ? .6 : .32);
    }
    perceive(dt, L) {
      const p = G.player; let s = this.stag > 0 ? 0 : this.canSee(p, L);
      // A firefight does not end because the one man with long eyes died: a guard already fighting keeps a clear line to a player
      // who is still shooting (muzzle flash inside the last four seconds), even past the range at which he would first notice him.
      if (!(s > 0) && this.state === 'combat' && this.stag <= 0 && this.weapon && !(this.blind > 0) && !p.dead && !p.hidden && !(p.vanishT > 0) && p.level === this.level && p.state !== 'hang' && p.state !== 'rappel' && p.state !== 'climb') {
        const d = HP.dist(this.x, this.y, p.x, p.y), shooting = G.time - (p.an.fireAt == null ? -9 : p.an.fireAt) < 4, R = this.def.vision * (G.alert >= 2 ? 1.12 : 1);
        if (shooting && d < Math.max(900, R) && Math.abs(HP.angDiff(this.aim, Math.atan2(p.y - this.y, p.x - this.x))) < this.def.fov * 1.5 && L.los(this.x, this.y, p.x, p.y, p.ducked() && d > 70) && !G.smokeBlocks(this.level, this.x, this.y, p.x, p.y)) s = .2;
      }
      this.seen = s > 0;
      if (this.state === 'combat') { if (s > 0) { this.lostT = 0; G.lkp = { x: p.x, y: p.y, level: p.level, t: G.time }; G.seenT = 0; } else this.lostT += dt; return; }
      if (s > 0) { this.sus += s * dt * (G.alert >= 2 ? 1.7 : 1) * (this.hostileT > 0 ? 2 : 1); this.susAt = { x: p.x, y: p.y }; }
      else this.sus -= dt * (this.hostileT > 0 ? .08 : .3);
      this.sus = HP.clamp(this.sus, 0, 1.05);
      if (this.sus >= 1) return this.spot();
      if (this.sus > .38 && (this.state === 'patrol' || this.state === 'idle' || this.state === 'return')) { this.setState('suspicious'); this.say('sus'); HP.audio.play('suspicious', this.x, this.y, .7); }
      this.bodyT -= dt;
      if (this.bodyT > 0 || this.blind > 0 || this.stag > 0 || this.state === 'inspectBody') return;
      this.bodyT = .4;
      for (const b of G.bodies) {
        if (!b.e || b.found || b.reported || b.level !== this.level || b.stash || b.e.hidden || b.e.gdStash) continue;
        const distance = HP.dist(this.x, this.y, b.x, b.y);
        if (distance >= (b.tuck ? 70 : 230) || Math.abs(HP.angDiff(this.aim, Math.atan2(b.y-this.y, b.x-this.x))) >= this.def.fov ||
            !L.los(this.x, this.y, b.x, b.y) || G.lightAt(this.level, b.x, b.y) <= .3 || G.smokeBlocks(this.level,this.x,this.y,b.x,b.y)) continue;
        if ((b.sT = (b.sT || 0) + 1) < 3) continue;
        if (!b.located) {
          HP.witnessEvent('body', this.name + ' discovered a body', b, this);
          this.say('body', true);
          HP.audio.play('alert', this.x, this.y, .8);
        }
        if (G.inspectBody(this, b)) break;
      }
    }
    spot() {
      if (this.state === 'combat') return; const first = G.alert < 3; this.setState('combat'); this.sus = 1; this.react = this.hostileT > 0 ? .25 : .5; this.callT = 1.15; this.an.bang = .9; this.lostT = 0; this.hostileT = 20; this.thinkT = 0; this.cov = null;
      const p = G.player; G.lkp = { x: p.x, y: p.y, level: p.level, t: G.time };
      if (first) { G.stats.spotted++; F.addShake(3); HP.audio.play('alert', this.x, this.y, 1); }
      this.say('spot', true);
    }
    radio(pos, range) {
      this.radioT = 1.2;
      const listeners = [];
      for (const e of G.enemies) {
        if (e === this || e.dead || e.gdSurr) continue;
        const nearby = e.level === this.level && HP.dist(e.x, e.y, this.x, this.y) < range;
        if (nearby || (this.def.radio && e.def.radio && range > 800)) {
          e.alertTo(pos, true); listeners.push(e);
        }
      }
      if (this.reportContact) {
        this.reportContact = false;
        HP.tellWitnesses(this, listeners, 'radio', this);
      }
    }
    alertTo(pos, hostile) {
      if (this.dead || this.state === 'combat' || this.state === 'alarmrun') return; this.hostileT = Math.max(this.hostileT, hostile ? 16 : 0); this.sus = Math.max(this.sus, .6);
      if (pos.level != null && pos.level !== this.level) { this.setState('search'); this.dest = { x: this.home.x, y: this.home.y }; this.searchN = 2; return; } // other floor: hold and watch
      if (hostile && this.state === 'search' && this.alertPos && HP.dist(pos.x, pos.y, this.alertPos.x, this.alertPos.y) < 230) return;   // already moving on that call
      this.setState(hostile ? 'search' : 'investigate'); this.watch = null; this.alertPos = null;
      if (hostile && this.weapon) this.stageTo(pos, true);   // squads stage up: two sweep, the rest cover the approaches
      else this.dest = { x: pos.x + HP.rand(-30, 30), y: pos.y + HP.rand(-30, 30) };
      this.searchN = hostile ? 4 : 1; if (this.def.light || !G.power.on) this.flash = true;
    }
    stageTo(pos, wait) { if (this.def.hold) { this.dest = { x: this.x, y: this.y }; this.delayT = 0; this.watch = { x: pos.x, y: pos.y }; this.alertPos = { x: pos.x, y: pos.y }; this.path = null; return; } const sp = G.stagePoint(this, pos); this.dest = { x: sp.x, y: sp.y }; this.delayT = wait ? sp.delay : 0; this.watch = { x: pos.x, y: pos.y }; this.alertPos = { x: pos.x, y: pos.y }; this.path = null; }
    hear(x, y, kind, k, src) {
      if (this.dead || this.state === 'combat' || this.state === 'alarmrun' || this.stag > 0) return;
      if (kind === 'step') { if (k < .12) return; this.sus = Math.min(.95, this.sus + k * .5); if (this.sus > .38) { this.susAt = { x, y }; if (this.state === 'patrol' || this.state === 'idle' || this.state === 'return') { this.setState('suspicious'); this.say('sus'); } } return; }
      if (kind === 'blast') { this.alertTo({ x, y }, true); return; }
      if (kind === 'shout' || (kind === 'shot' && src && src.team === 1)) { this.alertTo(G.lkp || { x, y }, true); return; }
      if (kind === 'shot' && src && src.team === 0 && !src.w.suppressed) { this.alertTo({ x, y }, true); return; }
      // suppressed shot, glass, light, impact, body
      this.sus = Math.max(this.sus, .55); if (this.state !== 'search') { this.alertTo({ x, y }, kind === 'glass' && G.alert >= 2); if (this.state === 'investigate') this.say('sus'); }
    }
    setState(s) { this.state = s; this.st = 0; this.path = null; this.pathT = 0; this.pause = 0; if (this.token) { this.token = false; G.tokens--; } this.burstN = 0; this.aimT = 0; this.atCover = false; if (s !== 'combat') this.cov = null; }
    // ---------- movement ----------
    goTo(dest, speed, dt, L) {
      this.pathT -= dt;
      if (!this.path || this.pathT <= 0 || (this.pdest && HP.dist(this.pdest.x, this.pdest.y, dest.x, dest.y) > 48)) { this.path = L.path(this.x, this.y, dest.x, dest.y, this); this.pathT = HP.rand(.5, .9); this.pdest = { x: dest.x, y: dest.y }; this.pk = 0; }
      if (!this.path || !this.path.length) { this.vx *= .8; this.vy *= .8; return HP.dist(this.x, this.y, dest.x, dest.y) < 40; }
      let n = this.path[this.pk]; if (!n) return true;
      if (HP.dist(this.x, this.y, n.x, n.y) < 14) { this.pk++; n = this.path[this.pk]; if (!n) return true; }
      const a = Math.atan2(n.y - this.y, n.x - this.x);
      // one at a time through a doorway: wait if a squadmate is already in it
      if (this.state !== 'patrol') for (const [di] of L.doors) { const dx = (di % L.w + .5) * T, dy = (((di / L.w) | 0) + .5) * T, dd = HP.dist(this.x, this.y, dx, dy); if (dd > 84 || dd < 26 || Math.cos(Math.atan2(dy - this.y, dx - this.x) - a) < .5) continue; for (const e of G.enemies) if (e !== this && !e.dead && e.level === this.level && HP.dist(e.x, e.y, dx, dy) < dd - 4 && HP.dist(e.x, e.y, dx, dy) < 40 && Math.hypot(e.vx, e.vy) > 25) { this.vx *= .7; this.vy *= .7; this.moveAng = a; return false; } }
      this.steer(Math.cos(a) * speed, Math.sin(a) * speed, dt);
      this.moveAng = a; return false;
    }
    avoid(nx, ny) { const S = G.squad, o = S.occ[this.level]; if (!o) return 0; const L = G.levels[this.level], i = ny * L.w + nx; let c = Math.max(0, o[i] - 1) * 1.3; if (this.role === 'flank' && this.state === 'combat' && S.hot && S.hotLevel === this.level) c += S.hot[i]; return c; }
    steer(tx, ty, dt) {
      // separation so squads don't stack
      for (const e of G.enemies) { if (e === this || e.dead || e.level !== this.level) continue; const dx = this.x - e.x, dy = this.y - e.y, d = Math.hypot(dx, dy); if (d < 40 && d > .1) { tx += dx / d * (40 - d) * 6; ty += dy / d * (40 - d) * 6; } }
      const k = Math.min(1, dt * 9); this.vx += (tx - this.vx) * k; this.vy += (ty - this.vy) * k;
    }
    look(target, rate, dt) { this.aim = HP.turnTo(this.aim, target, rate * dt); }
    // ---------- update ----------
    update(dt) {
      const L = G.levels[this.level], an = this.an; this.st += dt; an.hurt -= dt; an.bang -= dt; this.pinT = (this.pinT || 0) - dt; this.pinImm = (this.pinImm || 0) - dt; an.flinch = (an.flinch || 0) - dt;
      if (!this.wndSaid && !this.dead && this.state === 'combat' && this.wounded()) { this.wndSaid = true; F.text(this.x, this.y - 40, HP.pick(["I'm hit!", 'Hit! Cover me!', 'Bleeding out here!']), '#ff9a80', this.level); }
      this.hostileT -= dt; this.fireCd -= dt; this.biteCd -= dt;
      HP.spring(an.sq, 1, 200, 12, dt); HP.spring(an.rec, 0, 240, 16, dt); this.sq = HP.lerp(this.sq, 1, Math.min(1, dt * 8));
      if (this.dead) { this.vx *= Math.exp(-5 * dt); this.vy *= Math.exp(-5 * dt); this.x += this.vx * dt; this.y += this.vy * dt; L.collide(this); this.deadT += dt; this.spinV *= Math.exp(-4 * dt); this.deadAng += this.spinV * dt;
        if (this.pool < 1 && this.deadT > .5 && !this.noBlood) { this.pool += dt * .5; const px = this.x, py = this.y, r = 3 + this.pool * 18; HP.decal(this.level, d => { d.fillStyle = 'rgba(70,3,8,.06)'; d.beginPath(); d.ellipse(px, py, r, r * .8, this.deadAng, 0, 7); d.fill(); }); }
        return; }
      if (this.grabbed) return;
      if (this.blind > 0) this.blind -= dt;
      if (this.reelT > 0) this.reelT -= dt;
      if (this.stag > 0) { this.stag -= dt; if (this.stag <= 0) this.risePose = null; this.vx *= Math.exp(-6 * dt); this.vy *= Math.exp(-6 * dt); this.x += this.vx * dt; this.y += this.vy * dt; L.collide(this); this.perceive(dt, L); return; }
      this.perceive(dt, L); if (this.radioT > 0) this.radioT -= dt;
      // point blank: he stops shooting and swings the weapon at you
      if (this.meleeT > 0) { const was = this.meleeT, p = G.player; this.meleeT -= dt; this.vx *= .6; this.vy *= .6; if (was > .17 && this.meleeT <= .17 && !p.dead && p.level === this.level && HP.dist(this.x, this.y, p.x, p.y) < 56) { p.hurtMelee(this.type === 'heavy' ? 20 : this.type === 'striker' ? 14 : 10, Math.atan2(p.y - this.y, p.x - this.x)); this.an.rec.v += 220; } }
      else if (this.state === 'combat' && this.weapon && !this.def.boss && this.biteCd <= 0 && this.seen && this.reloadT <= 0) { const p = G.player; if (p.state !== 'takedown' && HP.dist(this.x, this.y, p.x, p.y) < 42) { this.meleeT = .36; this.biteCd = this.type === 'striker' ? 1.2 : 1.9; this.aim = Math.atan2(p.y - this.y, p.x - this.x); this.burstN = 0; HP.audio.play('whoosh', this.x, this.y, .6); } }
      const fn = this['s_' + this.state]; if (fn) fn.call(this, dt, L);
      const x0 = this.x, y0 = this.y;
      this.x += this.vx * dt; this.y += this.vy * dt; L.collide(this);
      const dx = this.x - x0, dy = this.y - y0;
      // Depenetration and scripted teleports are not strides.
      const distance = Math.min(Math.hypot(dx, dy), Math.hypot(this.vx, this.vy) * dt);
      const sp = an.travelSpeed = dt > 0 ? distance / dt : 0;
      if (sp > 8) {
        an.travelAngle = Math.atan2(dy, dx);
        const stride = this.wounded() ? 54 : sp > 125 ? 102 : 75;
        const next = an.gait + distance / stride;
        const planted = Math.floor(next * 2) !== Math.floor(an.gait * 2);
        an.gait = next % 1;
        if (planted && this.level === G.player.level) {
          if (this.shownA < .3 && sp > 90 && HP.dist(this.x, this.y, G.player.x, G.player.y) < 430) {
            this.heardT = G.time; F.ring(this.x, this.y, 16, '255,170,130', this.level, .5);
          }
          HP.audio.play('step', this.x, this.y, this.type === 'heavy' ? .5 : .16);
          if (G.mission.rain && L.at(this.x, this.y).outside) F.splash(this.x, this.y, this.level);
        }
      }
      // body follows where he looks, unless walking somewhere else calmly
      const calm = this.state === 'patrol' || this.state === 'return' || this.state === 'investigate' || this.state === 'search' || this.state === 'alarmrun';
      if (calm && sp > 20 && this.pause <= 0 && isFinite(this.moveAng)) this.look(this.moveAng, 5, dt);
      this.ang = HP.turnTo(this.ang, this.aim, 8 * dt);
    }
    s_idle(dt) { this.vx *= .8; this.vy *= .8; this.look(this.home.ang + Math.sin(this.st * .5) * .55, 1.5, dt); }
    s_patrol(dt, L) {
      const p = this.patrol[this.pi];
      if (this.pause > 0) { this.pause -= dt; this.vx *= .8; this.vy *= .8; this.look(this.lookBase + Math.sin(this.st * 1.3) * .9, 2, dt); return; }
      if (this.goTo(p, this.def.walk, dt, L)) { this.pi = (this.pi + 1) % this.patrol.length; this.pause = HP.rand(1, 2.6); this.lookBase = this.aim; this.path = null; }
    }
    s_suspicious(dt) {
      this.vx *= .75; this.vy *= .75; const a = this.susAt; if (a) this.look(Math.atan2(a.y - this.y, a.x - this.x), 4.5, dt);
      this.peak = Math.max(this.peak || 0, this.sus);
      if (this.st > 1.3 && !this.seen) { if (this.peak > .55 && a) { this.alertTo(a, false); } else { this.setState(this.patrol ? 'patrol' : 'return'); } this.peak = 0; }
    }
    s_investigate(dt, L) { this.searchStep(dt, L, this.def.walk * 1.5, 2.6); }
    s_search(dt, L) { this.searchStep(dt, L, this.def.run * .7, 2.0); }
    searchStep(dt, L, speed, wait) {
      if (!this.dest) { this.setState('return'); return; }
      // radio net: while a squadmate has eyes on him, everyone nearby fights as a unit instead of wandering
      if (this.state === 'search' && this.def.radio && this.weapon && G.alert === 3 && G.seenT < .5 && G.lkp && G.lkp.level === this.level && HP.dist(this.x, this.y, G.lkp.x, G.lkp.y) < 700) { this.setState('combat'); this.react = .2; this.callT = 0; this.lostT = 0; this.hostileT = 20; return; }
      if (this.delayT > 0) { this.delayT -= dt; this.vx *= .7; this.vy *= .7; this.look(Math.atan2(this.dest.y - this.y, this.dest.x - this.x), 5, dt); return; }
      if (this.pause > 0) { // look around: sweep left and right (anticipation before moving on)
        this.pause -= dt; this.vx *= .7; this.vy *= .7; this.look(this.lookBase + Math.sin(this.st * 2.2) * 1.3, 3.2, dt);
        if (this.pause <= 0) { this.searchN--; if (this.searchN <= 0) { if (this.state === 'search') this.say('lost'); else this.say('clear'); this.setState('return'); this.sus = Math.min(this.sus, .3); return; }
          if (this.alertPos && this.state === 'search' && HP.dist(this.x, this.y, this.alertPos.x, this.alertPos.y) > 150 && Math.random() < .6) { this.stageTo(this.alertPos, false); return; }
          for (let i = 0; i < 6; i++) { const a = HP.rand(0, 7), r = HP.rand(90, 230), nx = this.x + Math.cos(a) * r, ny = this.y + Math.sin(a) * r; if (L.walkable(Math.floor(nx / T), Math.floor(ny / T))) { this.dest = { x: nx, y: ny }; break; } } this.path = null; }
        return;
      }
      if (this.goTo(this.dest, speed, dt, L) || this.st > 14) { this.pause = this.watch ? wait * 1.6 : wait; this.lookBase = this.watch && HP.dist(this.x, this.y, this.watch.x, this.watch.y) > 60 ? Math.atan2(this.watch.y - this.y, this.watch.x - this.x) : this.aim; this.watch = null; this.st = Math.min(this.st, 1); }
    }
    s_return(dt, L) {
      const d = this.patrol ? this.patrol[this.pi] : this.home;
      if (this.goTo(d, this.def.walk * 1.15, dt, L)) { this.setState(this.patrol ? 'patrol' : 'idle'); if (!this.def.light) this.flash = false; }
    }
    s_alarmrun(dt, L) {
      const a = this.alarmAt; if (this.goTo(a, this.def.run, dt, L) || HP.dist(this.x, this.y, a.x, a.y) < 40) { this.vx *= .5; this.vy *= .5; this.pressT = (this.pressT || 0) + dt; if (this.pressT > 1.1) { const pn = G.panelAt(a); if (G.secPower() && pn && !pn.dead) G.raiseAlarm(); else { F.text(this.x, this.y - 40, 'ALARM IS DEAD', '#8fd0ff', this.level, true); if (pn) pn.known = true; G.alarm.runner = null; G.alarm.deadT = G.time; } this.pressT = 0; this.setState('combat'); } }
    }
    s_fixpower(dt, L) {
      const b = this.fixBox, P = G.power;
      if (!b || b.level !== this.level || (b.panel ? !G.alarm.on || b.dead : P.on || (P.cutBox ? b !== P.cutBox : !b.fix) || P.fixer !== this)) {
        this.fixBox = null; this.setState('return'); return;
      }
      this.goTo({ x: b.sx, y: b.sy }, this.def.run * .62, dt, L);
      if (HP.dist(this.x, this.y, b.sx, b.sy) < 40 && L.los(this.x, this.y, b.sx, b.sy)) {
        this.vx *= .6; this.vy *= .6; this.look(Math.atan2(b.y - this.y, b.x - this.x), 6, dt);
        if (Math.random() < dt * 5) F.p({ x: b.x, y: b.y, vx: HP.rand(-60, 60), vy: HP.rand(-60, 60), life: .25, size: 1.4, color: '160,210,255', layer: 2, kind: 'spark', level: this.level, drag: 4 });
        if (b.panel) { this.fixProg += dt / 2.4; if (this.fixProg >= 1) { G.alarm.on = false; G.alarm.resetter = null; G.sec.calm = 0; HP.ui.banner('ALARM RESET', 'A guard switched it off at the panel. They will not relax again.', '#ffd060', 2.6); G.cautionT = 70; this.fixBox = null; this.setState('return'); } }
        else { P.prog += dt / 4.5 * HP.M.repair; if (P.prog >= 1) { G.restorePower(b); this.fixBox = null; this.setState('return'); } } }
    }
    // ---------- combat ----------
    s_combat(dt, L) {
      const p = G.player, d = HP.dist(this.x, this.y, p.x, p.y), vis = this.seen; const tgt = vis ? p : (G.lkp || p);
      G.combatT = 0; if (this.react > 0) { this.react -= dt; this.vx *= .7; this.vy *= .7; this.look(Math.atan2(p.y - this.y, p.x - this.x), 9, dt); return; }
      // call it in: takes a moment - drop him first and nobody else knows
      if (this.callT > 0) { this.callT -= dt; if (this.callT <= 0) { this.radio(G.lkp || p, 950); HP.audio.play('radio', this.x, this.y, .8); F.ring(this.x, this.y, 120, '255,90,80', this.level, .5); G.alert = 3; } }
      if ((this.lostT > 3.2 && G.seenT > 2.5) || this.lostT > 9 || p.level !== this.level && this.lostT > 1.2) { this.setState('search'); this.alertPos = null; this.watch = null; if (G.lkp && G.lkp.level === this.level && this.weapon) this.stageTo(G.lkp, false); else this.dest = { x: this.x, y: this.y }; this.searchN = 4; this.hostileT = 25; this.flash = !!this.def.light || this.flash; return; }
      const ta = Math.atan2(tgt.y - this.y, tgt.x - this.x);
      if (this.throwT > 0) { this.throwT -= dt; this.vx *= .6; this.vy *= .6; this.look(ta, 9, dt); if (this.throwT <= 0 && this.stag <= 0) { G.throwUtil(this, this.throwKind, this.throwAt.x, this.throwAt.y); this.an.rec.v += 160; } return; }
      // aim tracks with lag: fast movers and rolls are hard to hit
      this.look(ta, this.aimT > 0 || this.burstN > 0 ? 2.6 : 6.5, dt);
      this.thinkT -= dt; const B = this['b_' + this.def.beh]; B.call(this, dt, L, p, d, vis, tgt, ta);
      // someone goes for the alarm once the fight drags on
      if (!G.alarm.on && !G.alarm.runner && !(G.time - (G.alarm.deadT || -99) < 30) && this.st > 4 && this.type === 'guard' && !this.vip && G.enemies.filter(e => !e.dead && e.state === 'combat').length >= 2) { let best = null, bd = 1e9; for (const a of G.panels) if (a.level === this.level && (!a.dead || !a.known)) { const dd = HP.dist(this.x, this.y, a.x, a.y); if (dd < bd) { bd = dd; best = a; } } if (best) { G.alarm.runner = this; this.setState('alarmrun'); this.alarmAt = best; this.say('alarm', true); } }
    }
    shootLogic(dt, L, p, d, vis, range, sup) {
      const w = this.weapon; if (!w) return;
      if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = w.mag; return; }
      if (this.burstN > 0) { // firing a burst
        if (this.fireCd <= 0) {
          const m = { x: this.x + Math.cos(this.aim) * 28, y: this.y + Math.sin(this.aim) * 28 }; const ps = Math.hypot(p.vx, p.vy);
          this.spreadMul = (G.cmd ? .8 : 1) * 1.5 + ps / 170 + (p.state === 'dive' ? 1.5 : 0) + (p.light < .2 ? .8 : 0) + (sup && !vis ? 1.6 : 0);
          const n0 = G.bullets.length; G.fire(this, w, L.blocksShot(Math.floor(m.x / T), Math.floor(m.y / T)) ? this.x : m.x, L.blocksShot(Math.floor(m.x / T), Math.floor(m.y / T)) ? this.y : m.y, this.aim, 1); for (let i = n0; i < G.bullets.length; i++) { G.bullets[i].sx = m.x; G.bullets[i].sy = m.y; }
          this.an.rec.v -= 90; this.fireCd = 1 / Math.min(w.rof, 7); this.burstN--; this.ammo--;
          if (this.ammo <= 0) { this.reloadT = w.reload * 1.2; this.burstN = 0; if (!this.atCover) { this.needCov = true; this.thinkT = Math.min(this.thinkT, .1); } if (Math.random() < .5) this.say('reload'); }
          if (this.burstN <= 0) { this.restT = HP.rand(this.def.rest[0], this.def.rest[1]) * (G.cmd ? .6 : 1); if (this.token) { this.token = false; G.tokens--; } }
        } return;
      }
      if (this.aimT > 0) { this.aimT -= dt; if (this.aimT <= 0) { this.burstN = HP.randi(this.def.burst[0], this.def.burst[1]); } if (!vis && !sup && this.aimT < .15) { this.aimT = 0; if (this.token) { this.token = false; G.tokens--; } } return; }
      this.restT -= dt;
      if (((vis && L.los(this.x, this.y, p.x, p.y)) || sup) && d < range && this.restT <= 0) { // needs an attack token: only a few shoot at once
        if (!this.token && G.tokens < 3) { this.token = true; G.tokens++; } if (this.token) { this.aimT = this.def.aim || .42; } // telegraph (anticipation): laser steadies before the burst
      }
    }
    b_gunman(dt, L, p, d, vis, tgt, ta) {
      this.shootLogic(dt, L, p, d, vis, 430);
      if (this.thinkT <= 0) { this.thinkT = HP.rand(.6, 1.3); this.strafe = Math.random() < .5 ? 1 : -1; this.mode = !vis ? 'push' : d > 300 ? 'push' : d < 130 ? 'back' : 'strafe'; if (this.needCov || (this.hp < this.maxHp * .4 && Math.random() < .6)) { this.needCov = false; this.findCover(L, p); this.mode = this.cov ? 'cover' : this.mode; } }
      const sp = this.def.run;
      if (this.mode === 'cover' && this.cov) { this.atCover = this.goTo(this.cov, sp, dt, L); if (this.atCover) { this.vx *= .6; this.vy *= .6; } }
      else if (this.mode === 'push') this.goTo(tgt, sp * .85, dt, L);
      else if (this.mode === 'back') this.steer(-Math.cos(ta) * sp * .6, -Math.sin(ta) * sp * .6, dt);
      else this.steer(Math.cos(ta + Math.PI / 2) * sp * .45 * this.strafe, Math.sin(ta + Math.PI / 2) * sp * .45 * this.strafe, dt);
    }
    findCover(L, p, o) {
      o = o || {}; const min = o.min || 140, max = o.max || 520, ideal = o.ideal || 310, pa = G.player.ang, dself = HP.dist(this.x, this.y, p.x, p.y);
      let best = null, bs = 1e9; const tx0 = Math.floor(this.x / T), ty0 = Math.floor(this.y / T);
      for (let ty = ty0 - 9; ty <= ty0 + 9; ty++) for (let tx = tx0 - 9; tx <= tx0 + 9; tx++) {
        if (!L.walkable(tx, ty) || L.P(tx, ty).plat || L.P(tx, ty).door) continue; const cx = (tx + .5) * T, cy = (ty + .5) * T; const dp = HP.dist(cx, cy, p.x, p.y); if (dp < min || dp > max) continue;
        // something solid has to stand between this tile and him: take whichever neighbour faces him most squarely
        const a = Math.atan2(p.y - cy, p.x - cx), ca = Math.cos(a), sa = Math.sin(a); let q = null, ax = 0, ay = 0, qs = .3;
        for (const [dx, dy] of NB4) { const dq = dx * ca + dy * sa; if (dq <= qs) continue; const t = L.P(tx + dx, ty + dy); if (t.low || t.wall || (t.solid && t.sight && !t.door && !t.glass && !t.hedge)) { q = t; ax = dx; ay = dy; qs = dq; } }
        if (!q) continue;
        // and it has to actually stop a round: behind a wall he must be out of sight at the tile itself, behind low cover it must block once he is down
        if (q.low ? L.los(p.x, p.y, cx, cy, true) : L.los(cx, cy, p.x, p.y)) continue;
        const los = q.low ? L.los(cx, cy, p.x, p.y) : (L.los(cx - ay * 30, cy + ax * 30, p.x, p.y) || L.los(cx + ay * 30, cy - ax * 30, p.x, p.y));
        if (!los && !o.blindOk) continue;
        let taken = false; for (const e of G.enemies) if (e !== this && !e.dead && e.cov && Math.abs(e.cov.tx - tx) <= 1 && Math.abs(e.cov.ty - ty) <= 1) taken = true; if (taken) continue;
        let s = HP.dist(cx, cy, this.x, this.y) * (o.stay ? 1.7 : 1) + Math.abs(dp - ideal) * .5 + (q.low ? 0 : 40) + (los ? 0 : 170);
        if (o.flank) s -= Math.abs(HP.angDiff(a, pa + Math.PI)) * 130;   // spots behind or beside where he is looking
        if (o.closer && dp > dself - 40) continue;                         // bounding: the next spot must gain ground
        if (s < bs) { bs = s; best = { x: cx, y: cy, tx, ty, low: !!q.low, wall: !q.low, ax, ay }; }
      }
      // nothing that suits the role: anything solid within reach beats standing in the open
      if (!best && !o.retry) return this.findCover(L, p, { min: 70, max: 760, ideal: o.ideal || 310, blindOk: true, stay: true, retry: 1 });
      this.cov = best; this.covT = HP.rand(6, 10); this.atCover = false;
    }
    // cover is void once he has an angle on it (flanked), or is on top of it
    covBad(L, p, vis) { const c = this.cov; if (!c) return true; if (HP.dist(c.x, c.y, p.x, p.y) < 100) return true; if (!vis) return false; return c.low ? L.los(p.x, p.y, c.x, c.y, true) : L.los(p.x, p.y, c.x, c.y); }
    // rounds landing on him or cracking past: get behind something, and keep the head down for a moment
    suppress(t) { if (this.dead || this.state !== 'combat' || this.def.boss || this.def.frontArmor || this.def.shield || (this.pinImm || 0) > 0) return; this.pinT = Math.max(this.pinT || 0, t); if (!this.atCover) { this.thinkT = Math.min(this.thinkT, .08); this.needCov = true; } }
    // at his cover spot: lean out of a wall to fire, sit low behind low cover between bursts, stay down while reloading or pinned
    fightFromCover(dt, L, p, d, vis, tgt, range, sup) {
      const c = this.cov; let pin = this.pinT > 0 && d > 150; if (pin) { this.pinAcc = (this.pinAcc || 0) + dt; if (this.pinAcc > 2.4) { this.pinT = 0; this.pinAcc = 0; this.pinImm = 2.5; pin = false; } } else this.pinAcc = Math.max(0, (this.pinAcc || 0) - dt * .5);
      const down = pin || this.reloadT > 0; let ox = 0, oy = 0;
      if (c.wall && !down && (this.aimT > 0 || this.burstN > 0 || this.restT < .3)) { const s1 = L.los(c.x - c.ay * 30, c.y + c.ax * 30, tgt.x, tgt.y) ? 1 : -1; ox = -c.ay * 26 * s1; oy = c.ax * 26 * s1; }
      this.steer((c.x + ox - this.x) * 7, (c.y + oy - this.y) * 7, dt);
      if (pin && this.reloadT <= 0 && this.burstN <= 0) { this.aimT = 0; if (this.token) { this.token = false; G.tokens--; } this.restT = Math.max(this.restT, .25); return; }
      this.shootLogic(dt, L, p, d, vis, range, sup);
    }
    // squad roles: 'assault' bounds forward cover to cover, 'flank' works around, 'hold' keeps an angle and suppresses
    b_tac(dt, L, p, d, vis, tgt, ta) {
      const role = this.vip ? 'hold' : (this.role || 'hold');
      const sup = !vis && G.lkp && G.time - G.lkp.t < 9 && d > 90 && L.los(this.x, this.y, tgt.x, tgt.y);
      if (this.thinkT <= 0) {
        this.thinkT = HP.rand(.7, 1.2); this.covT -= 1;
        const bad = this.cov && this.covBad(L, p, vis);
        if (this.needCov && (!this.cov || bad || !this.atCover)) { this.needCov = false; if (!this.cov || bad) { this.findCover(L, tgt, { min: 90, max: 600, ideal: 280, stay: true, blindOk: true }); this.covT = HP.randi(3, 5); } }
        else if (!this.cov || bad || this.covT <= 0) {
          if (role === 'assault') { this.findCover(L, tgt, { min: 80, max: 320, ideal: 150, closer: true, blindOk: true }); this.covT = HP.randi(2, 4); }
          else if (role === 'flank') { this.findCover(L, tgt, { min: 120, max: 400, ideal: 230, flank: true, blindOk: true }); this.covT = HP.randi(4, 7); }
          else this.findCover(L, tgt, { min: 190, max: 580, ideal: 340, stay: true, blindOk: !vis });
        }
      }
      const run = this.def.run * (role === 'hold' && !vis ? .8 : 1);
      if (this.cov) {
        this.atCover = HP.dist(this.x, this.y, this.cov.x, this.cov.y) < 16;
        if (!this.atCover) { this.goTo(this.cov, run, dt, L); if (this.reloadT > 0 || (vis && d < 300 && !(this.pinT > 0))) this.shootLogic(dt, L, p, d, vis, 300); }
        else this.fightFromCover(dt, L, p, d, vis, tgt, 580, sup);
      } else if (role === 'assault') { // nothing left to hide behind: walk him down, firing
        this.shootLogic(dt, L, p, d, vis, 430, sup); const firing = this.aimT > 0 || this.burstN > 0;
        if (!vis || d > 180) this.goTo(tgt, run * (firing ? .35 : .8), dt, L); else this.steer(Math.cos(ta + Math.PI / 2) * run * .4 * this.strafe, Math.sin(ta + Math.PI / 2) * run * .4 * this.strafe, dt);
        if (Math.random() < dt * .8) this.strafe = -this.strafe;
      } else { // hold where he stands, keep the angle
        this.shootLogic(dt, L, p, d, vis, 500, sup);
        if (vis && d < 150) this.steer(-Math.cos(ta) * run * .6, -Math.sin(ta) * run * .6, dt); else if (!vis && d > 520) this.goTo(tgt, run * .8, dt, L); else { this.vx *= .8; this.vy *= .8; }
      }
    }
    b_cover(dt, L, p, d, vis, tgt, ta) {
      if (this.thinkT <= 0) {
        this.thinkT = HP.rand(.8, 1.4);
        // cover is void if the Wraith has an angle on it now
        const bad = this.cov && this.covBad(L, p, vis); if (this.needCov) { this.needCov = false; if (!this.cov || bad) this.covT = 0; }
        this.covT -= 1; if (!this.cov || bad || this.covT <= 0) { if (!this.flank && Math.random() < .25 && !G.enemies.some(e => e.flank && !e.dead)) { this.flank = true; this.say('flank'); } this.findCover(L, p); }
      }
      if (this.cov) {
        this.atCover = HP.dist(this.x, this.y, this.cov.x, this.cov.y) < 16; if (!this.atCover) { this.goTo(this.cov, this.def.run, dt, L); if (vis && d < 300) this.shootLogic(dt, L, p, d, vis, 300); }
        else this.fightFromCover(dt, L, p, d, vis, p, 560);
      } else { this.b_gunman(dt, L, p, d, vis, tgt, ta); }
    }
    b_advance(dt, L, p, d, vis, tgt, ta) { // walks you down
      this.shootLogic(dt, L, p, d, vis, 250);
      if (vis && d > 250 && !G.squad.pushOk && !this.def.boss) { this.vx *= .85; this.vy *= .85; return; }
      if (d > 60 || !vis) this.goTo(tgt, this.aimT > 0 || this.burstN > 0 ? this.def.run * .35 : this.def.run, dt, L); else { this.vx *= .8; this.vy *= .8; }
      if (d < 40 && this.biteCd <= 0) { this.biteCd = 1.4; p.hurtMelee(22, ta); this.an.rec.v += 200; }
    }
    // striker: sprints into your face and hoses you down while circling. Fragile.
    b_rush(dt, L, p, d, vis, tgt, ta) {
      if (!G.squad.pushOk && d > 150) { this.role = 'flank'; return this.b_tac(dt, L, p, d, vis, tgt, ta); }   // no opening: work round the side from cover instead of sprinting down the barrel
      this.shootLogic(dt, L, p, d, vis, 300);
      if (this.thinkT <= 0) { this.thinkT = HP.rand(.7, 1.4); this.strafe = Math.random() < .5 ? 1 : -1; }
      if (!vis || d > 170) this.goTo(tgt, this.def.run, dt, L);
      else { const a = ta + Math.PI / 2 * this.strafe + (d > 110 ? -.5 : .35) * this.strafe, sp = this.def.run * (this.burstN > 0 ? .5 : .8), nx = this.x + Math.cos(a) * 30, ny = this.y + Math.sin(a) * 30; if (L.walkable(Math.floor(nx / T), Math.floor(ny / T))) { this.vx = HP.lerp(this.vx, Math.cos(a) * sp, Math.min(1, dt * 6)); this.vy = HP.lerp(this.vy, Math.sin(a) * sp, Math.min(1, dt * 6)); } else this.strafe *= -1; }
    }
    b_sniper(dt, L, p, d, vis, tgt, ta) { if (d < 200) return this.b_gunman(dt, L, p, d, vis, tgt, ta); this.vx *= .8; this.vy *= .8; this.shootLogic(dt, L, p, d, vis, 900); }
    // boss: walks you down, lobs frags, calls his crew at 2/3 and 1/3, and charges. Make him hit a wall or a crate and he is stunned.
    b_boss(dt, L, p, d, vis, tgt, ta) {
      const B = this.boss || (this.boss = { ph: 0, chT: 4, nadeT: 6, st: null, t: 0, dir: 0, hit: false });
      const k = this.hp / this.maxHp, want = k < .34 ? 2 : k < .67 ? 1 : 0;
      if (want > B.ph) { B.ph = want; HP.ui.banner(want === 2 ? this.name + ' IS ENRAGED' : this.name + ' CALLS HIS CREW', '', '#ff8040', 1.8); F.addShake(8); HP.audio.play('alert'); for (const a of (G.mission.bossAdds || [])) { const e = new HP.Enemy(want === 2 ? 'striker' : 'guard', this.level, a.x, a.y, null, { reinforce: 1 }); G.enemies.push(e); e.alertTo(p, true); } }
      if (B.st === 'wind') { B.t -= dt; this.vx *= .6; this.vy *= .6; if (B.t > .28) B.dir = ta; this.ang = this.aim = B.dir; if (B.t <= 0) { B.st = 'charge'; B.t = .8; HP.audio.play('whoosh', this.x, this.y, 1, .6); } return; }
      if (B.st === 'charge') {
        B.t -= dt; const nx = this.x + Math.cos(B.dir) * 30, ny = this.y + Math.sin(B.dir) * 30; this.ang = this.aim = B.dir;
        if (!L.walkable(Math.floor(nx / T), Math.floor(ny / T))) { B.st = null; B.chT = 5; this.vx = this.vy = 0; this.crash = true; this.stagger(2, B.dir + Math.PI); this.crash = false; this.hp -= 45; F.addShake(13); F.dust(nx, ny, this.level, 12); F.text(this.x, this.y - 46, 'STUNNED', '#ffd070', this.level, true); HP.audio.play('bodyfall', this.x, this.y, 1); G.noise(this.x, this.y, this.level, 500, 'impact', this); if (this.hp <= 0) this.hp = 1; return; }
        this.vx = Math.cos(B.dir) * 560; this.vy = Math.sin(B.dir) * 560; if (Math.random() < dt * 30) F.dust(this.x, this.y, this.level, 2);
        if (d < 48 && !B.hit) { B.hit = true; p.hurtMelee(34, B.dir); F.addShake(10); }
        if (B.t <= 0) { B.st = null; B.chT = HP.rand(4.5, 6.5) - B.ph; } return;
      }
      B.chT -= dt; B.nadeT -= dt;
      if (vis && d > 130 && d < 430 && B.chT <= 0 && this.burstN <= 0) { B.st = 'wind'; B.t = .85; B.hit = false; B.dir = ta; if (this.token) { this.token = false; G.tokens--; } this.aimT = 0; F.ring(this.x, this.y, 70, '255,80,60', this.level, .5); HP.audio.play('alert', this.x, this.y, .6, 1.6); return; }
      if (B.nadeT <= 0 && d > 170 && d < 520) { B.nadeT = HP.rand(7, 10) - B.ph * 1.5; G.throwUtil(this, 'frag', p.x, p.y); this.say('frag', true); }
      this.b_advance(dt, L, p, d, vis, tgt, ta);
    }
    b_shield(dt, L, p, d, vis, tgt, ta) {
      this.shootLogic(dt, L, p, d, vis, 320); this.shieldUp = !(this.burstN > 0); // lowers the shield slightly to shoot
      if (d > 70 || !vis) this.goTo(tgt, this.def.run * (this.burstN > 0 ? .3 : 1), dt, L); else { this.vx *= .8; this.vy *= .8; }
      if (d < 38 && this.biteCd <= 0) { this.biteCd = 1.6; p.hurtMelee(16, ta); this.an.rec.v += 260; F.addShake(5); }
    }
    // ---------- damage ----------
    hit(b, hx, hy) {
      if (this.dead) return;
      if (b.owner === G.player) G.stats.combat = true;
      let dmg = b.dmg; if (b.team === 0) { if (this.state !== 'combat' && !(this.hostileT > 0)) dmg *= HP.M.unawareDmg; if (G.player.focusOn) dmg *= HP.M.focusDmg; if (G.player.light < .3) dmg *= HP.M.darkDmg; if (this.blind > 0) dmg *= HP.M.blindDmg; if (HP.dist(G.player.x, G.player.y, this.x, this.y) < 110) dmg *= HP.M.pbDmg; } const fromFront = Math.cos(HP.angDiff(this.ang, b.a + Math.PI)) > .25; let head = b.crit;
      if (this.def.shield && this.shieldUp !== false && this.stag <= 0 && Math.abs(HP.angDiff(this.aim, b.a + Math.PI)) < this.def.shield && this.state === 'combat') { // shield stops it
        F.impact(hx, hy, b.a, this.level, 'stone'); HP.audio.play('hit_armor', hx, hy, .7); this.an.rec.v += 60; this.x += Math.cos(b.a) * 2; this.y += Math.sin(b.a) * 2; this.blockN = (this.blockN || 0) + 1; if (this.blockN > 14) { this.stagger(1.6, b.a); this.blockN = 0; F.text(this.x, this.y - 36, 'GUARD BROKEN', '#ffd070', this.level); } return;
      }
      if (this.def.frontArmor && fromFront) { dmg *= b.w.ap ? Math.min(1, this.def.frontArmor + .38) : b.w.hollow ? this.def.frontArmor * .75 : this.def.frontArmor; head = head && Math.random() < .35; HP.audio.play('hit_armor', hx, hy, .5); F.sparks(hx, hy, b.a + Math.PI, this.level, 5);
        // plate turns most of a frontal round, never all of it: say so, and keep sustained fire lethal
        if (b.team === 0) { dmg = Math.max(dmg, 4); if (G.time - (this.armTxtT || -9) > 1.1) { this.armTxtT = G.time; F.text(this.x, this.y - 44, 'ARMOUR', '#9fb8d0', this.level, true); } } }
      if (head) { dmg *= 2.4; }
      this.hp -= dmg; if (b.team === 0) this.suppress(1.5); this.an.hurt = .09; this.an.flinch = .21; if (this.aimT > 0 && !this.def.boss) this.aimT = Math.min(this.def.aim || .42, this.aimT + .14); this.an.sq.x = .84; G.stats.hits++; HP.audio.play('hit', hx, hy, .7);
      F.blood(hx, hy, b.a, this.level, head ? 2 : 1); this.vx += Math.cos(b.a) * (b.w.knock || 70); this.vy += Math.sin(b.a) * (b.w.knock || 70);
      HP.ui.hitmarker(head, this.hp <= 0); F.text(hx + HP.rand(-8, 8), hy - 18, Math.round(dmg) + (head ? '!' : ''), head ? '#ffcf50' : '#e8ecf0', this.level, head);
      if (b.w.knock && !this.def.frontArmor && Math.random() < .5) this.stagger(.7, b.a); else if (head && this.hp > 0 && !this.def.frontArmor) this.stagger(.45, b.a);
      if (this.hp <= 0) {
        const cause = { ang: b.a, head, force: (b.w.knock || 120) + (head ? 80 : 0), silent: !!b.w.suppressed };
        if (b.owner === G.player) {
          cause.weaponKind = b.w.kind;
          cause.gunX = b.gunX ?? b.owner.x;
          cause.gunY = b.gunY ?? b.owner.y;
        }
        this.kill(cause); return;
      }
      if (this.state !== 'combat') { // survived: knows roughly where it came from
        const p = G.player; this.aim = b.a + Math.PI; if (this.canSee(p, G.levels[this.level]) > 0 || HP.dist(this.x, this.y, p.x, p.y) < 240) { this.sus = 1; this.spot(); } else { this.alertTo({ x: this.x - Math.cos(b.a) * 200, y: this.y - Math.sin(b.a) * 200 }, true); this.radio({ x: this.x, y: this.y, level: this.level }, 420); }
      }
    }
    stagger(t, ang) { if (this.dead) return; this.risePose = null; if (this.def.boss && !this.crash) { t = Math.min(t, .2); ang = null; } this.stag = Math.max(this.stag, t); if (this.token) { this.token = false; G.tokens--; } this.burstN = 0; this.aimT = 0; this.an.sq.x = .75; if (ang != null) { this.vx += Math.cos(ang) * 150; this.vy += Math.sin(ang) * 150; } }
    kill(o) {
      if (this.dead) return; this.risePose = null; this.dead = true; this.hp = 0; this.grabbed = false; if (this.token) { this.token = false; G.tokens--; } if (G.alarm.runner === this) G.alarm.runner = null;
      this.byTakedown = !!o.takedown && !!G.player.tdStealth; this.tdFace = this.ang; this.pose = o.pose || (this.byTakedown ? ['f_choked', 5] : null); this.reelT = 0; this.held = false; { const cd = HP.animData.chars[this.spr]; this.dk = !this.pose && cd && cd.f_death2 && o.ang != null && Math.cos(HP.angDiff(o.ang, this.ang)) > .45 ? 'f_death2' : 'f_death'; const p = G.player; if (p && !o.silent && HP.dist(p.x, p.y, this.x, this.y) < 130) p.finCd = Math.min(p.finCd, .2); } this.deadT = 0; this.deadAng = (o.ang != null ? o.ang : this.ang) + HP.rand(-.4, .4); this.spinV = o.takedown ? 0 : HP.rand(-5, 5); this.pool = o.takedown ? 1 : 0; this.noBlood = !!o.takedown; this.flash = false; this.role = null; this.blind = 0;
      const f = o.force || 0; this.vx = Math.cos(o.ang || 0) * f; this.vy = Math.sin(o.ang || 0) * f; this.sq = o.takedown ? .9 : .7;
      if (this.weapon && !o.takedown) F.dropGun(this.x, this.y, o.ang != null ? o.ang : this.ang, this.level, this.spr !== 'guard' && this.spr !== 'vip' && this.spr !== 'officer' && this.spr !== 'shield');
      const wasCombat = this.state === 'combat'; this.state = 'dead'; G.bodies.push({ x: this.x, y: this.y, level: this.level, found: false, e: this });
      const S = G.stats;
      this.gko = !!(o.ko || o.takedown);
      const downKind = this.gko ? 'knockouts' : 'lethalKills';
      S[downKind] = (S[downKind] || 0) + 1;
      if (o.gunX != null && HP.dist(o.gunX, o.gunY, this.x, this.y) <= 2 * T) S.closeGunKills = (S.closeGunKills || 0) + 1;
      S.kills++; if (o.head) S.headshots++; S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo); const p = G.player; p.comboT = 4; if (!p.execSeq && !p.focusOn) p.focus = Math.min(100, p.focus + (o.head ? 8 : 4)); if (this.tag && G.obj[this.tag]) { G.obj[this.tag].done = true; HP.ui.banner(this.name + (this.gko ? ' UNCONSCIOUS' : ' ELIMINATED'), (G.objective() || {}).text || '', '#ffcf70', 3); F.slowmo(.25, 1.4); } if (this.vip) {
        S.vipKilled = true;
        if (!this.tag && G.obj.voss && G.obj.voss.bonus) {
          G.obj.voss.done = true;
          HP.ui.banner(this.name + (this.gko ? ' UNCONSCIOUS' : ' ELIMINATED'), 'Bonus objective complete', '#ffcf70');
        } else if (!this.tag) HP.ui.addFeed(this.name + ' DOWN', '#ffcf70');
      }
      
      if (this.def.officer) { HP.ui.addFeed('OFFICER DOWN  squad shaken', '#ffcf70'); for (const e of G.enemies) if (!e.dead && e !== this && e.level === this.level && e.state === 'combat' && HP.dist(e.x, e.y, this.x, this.y) < 520) { e.stagger(.5, null); e.restT = 2.2; } }
      if (HP.M.killHeal && wasCombat && !p.dead) p.hp = Math.min(p.maxHp, p.hp + HP.M.killHeal); if (!p.execSeq && !p.focusOn) p.focus = Math.min(100, p.focus + HP.M.killFocus);
      if (!o.takedown && !o.finisher) { const quiet = !wasCombat && !G.alarm.on && G.alert < 3 && !o.loud && !(o.weaponKind && !o.silent);   // a silent kill is one nobody could have heard
        HP.addXP(this.def.xp * (o.head ? 1.5 : 1) * (quiet ? 1.5 : 1), o.head ? 'Headshot' : quiet ? 'Silent kill' : 'Kill'); }
      if (!o.takedown) { HP.audio.play('bodyfall', this.x, this.y, .7); G.noise(this.x, this.y, this.level, o.silent ? 70 : 150, 'body', p); }
      // anyone who watches him drop knows which way the shot came from
      if (!o.takedown) { const L = G.levels[this.level]; for (const w of G.enemies) { if (w === this || w.dead || w.level !== this.level || w.state === 'combat' || w.blind > 0 || w.stag > 0) continue; const d = HP.dist(w.x, w.y, this.x, this.y); if (d > 430 || Math.abs(HP.angDiff(w.aim, Math.atan2(this.y - w.y, this.x - w.x))) > w.def.fov * 1.25 || !L.los(w.x, w.y, this.x, this.y)) continue;
          w.sus = Math.max(w.sus, .9); w.hostileT = 22; if (w.canSee(p, L) > 0) w.spot(); else { const a = o.ang != null ? o.ang : this.ang; w.alertTo({ x: this.x - Math.cos(a) * 200, y: this.y - Math.sin(a) * 200 }, true); w.delayT = HP.rand(.3, .7); } } }
      G.dropLoot(this); if (p.lastStand > 0) p.lsRevive = true;
      // kill cam: the last man in a fight dies in slow motion
      if (wasCombat && !G.enemies.some(e => !e.dead && e.state === 'combat')) { F.slowmo(.22, 1.1); F.zoomPunch = .14; F.stop(.06); } else if (o.head) F.stop(.035);
      const mi = G.marks.indexOf(this); if (mi >= 0) G.marks.splice(mi, 1); this.marked = false;
    }
    // ---------- draw ----------
    draw(c) {
      const A = HP.anim, an = this.an, t = this.type, tm = G.time, CH = this.spr; let x = this.x + (this.shakeX || 0), y = this.y, a = this.ang;
      const al = this.shownA * (this.exA == null ? 1 : this.exA); if (al < .03) return; const so = this.shOff || [5, 7];
      if (G.player.drag === this && A.get(CH, 'carried') && A.get('hero', 'carry_e')) return;   // on the hero's shoulder: player.js draws him there
      const sp = an.travelSpeed, sh = [so[0], so[1], this.noSh ? 0 : .4 * al], o = { sq: an.sq.x * this.sq, flash: an.hurt > 0 ? .55 : 0, alpha: al, sc: this.def.big || 1 };
      const put = (k, f, ang, px, py) => {
        if (!A.get(CH,k)) {
          k=k.startsWith('l_')?'l_stand':k.startsWith('u')?'u_low':'f_hit';
          f=0;
        }
        const layer = k.startsWith('l_') ? 'legFacing' : 'bodyFacing';
        const facing = an[layer] = A.facing(ang, an[layer]);
        A.draw(c, CH, k, f, ang, px, py, { facing, shadow: sh, shadowOnly: true, sc: o.sc });
        return () => A.draw(c, CH, k, f, ang, px, py, {...o, facing});
      };
      const has = k => HP.animData.chars[CH] && HP.animData.chars[CH][k];
      if (this.dead) { o.sq = 1; sh[0] = 3; sh[1] = 4; sh[2] = this.noSh ? 0 : .3; if (this.pose && has(this.pose[0])) put(this.pose[0], this.pose[1], this.tdFace, x, y)(); else { const dk = this.dk || 'f_death'; put(dk, A.frame(CH, dk, this.deadT), this.deadAng + (dk === 'f_death2' ? 0 : Math.PI), x, y)(); } return; }
      if (this.held && has('f_held')) { put('f_held', Math.floor((G.player.an.gait || 0) * 4), a, x, y)(); return; }
      if (this.grabbed) { const p = G.player, q = p.state === 'takedown' && p.victim === this ? p.tdFrame() : null; if (q && has(q[2])) put(q[2], q[3], a, x, y)(); else put('f_hit', 0, a, x, y)(); return; }
      if (this.reelT > 0 && has('f_reel')) { put('f_reel', this.reelT > .5 ? 0 : this.reelT > .25 ? 1 : 2, a, x, y)(); return; }
      const rise = this.risePose;
      if (rise && this.stag > 0 && !this.blind && has(rise.key)) {
        const remaining = HP.clamp(this.stag / 1.6, 0, 1);
        const f = A.half(CH, rise.key, rise.frame * remaining);
        put(rise.key, f, rise.angle + HP.angDiff(rise.angle, a) * (1 - remaining), x, y)();
        return;
      }
      if (this.stag > 0 || (this.blind > 0 && this.state !== 'combat')) { put('f_hit', this.stag > .45 ? 0 : 1, a + Math.sin(this.stag * 14) * .2, x, y)(); return; }
      if (this.meleeT > 0 && has('f_melee')) { put('f_melee', Math.min(3, Math.floor((1 - this.meleeT / .36) * 4)), a, x, y)(); return; }
      const check = this.state === 'inspectBody' && !this.gdSurr && this.bodyCheck;
      if (check && (check.phase === 'wake' || check.phase === 'examine' || check.phase === 'radio' && check.elapsed < .32) && has('f_kneel')) {
        // The middle keys kneel and reach forward. The last two belong to the fall.
        const reaching = check.phase === 'wake' ? .5 * (1 - Math.cos(check.elapsed * 4.5)) : .5;
        const frame = check.phase === 'radio' ? 2.5 * (1 - check.elapsed / .32)
          : Math.min(check.elapsed * 6, 2 + reaching);
        put('f_kneel', A.half(CH, 'f_kneel', frame), a, x, y)();
        return;
      }
      if (check && check.phase === 'radio' && A.get(CH, 'radio')) {
        const legs = put('l_stand', 0, a, x, y);
        const handset = put('radio', A.frame(CH, 'radio', check.elapsed - .32), a, x, y);
        legs(); handset(); return;
      }
      const ducked = this.ducked(), moving = sp > 18 && !ducked;
      const run = moving && sp > 125 && has('l_run');
      const wnd = this.wounded(), limp = moving && wnd && has('l_limp');
      let lk = ducked ? 'l_cstand' : moving ? (limp ? 'l_limp' : run ? 'l_run' : 'l_walk') : 'l_stand', la = a, lf = 0;
      if (moving) { const L = A.legs(a, an.travelAngle, an.gait, 8); la = L.ang; lf = L.f; }
      const fired = tm - (an.fireAt == null ? -9 : an.fireAt); let uk, uf = 0;
      if (this.reloadT > 0) { an.relMax = Math.max(an.relMax || 0, this.reloadT); uk = 'u_reload'; uf = Math.floor((1 - this.reloadT / an.relMax) * 4); } else an.relMax = 0;
      if (!uk && an.flinch > 0 && !ducked && has('u_flinch')) { uk = 'u_flinch'; uf = Math.min(2, Math.floor((1 - an.flinch / .21) * 3)); }
      if (!uk && wnd && !ducked && fired > .3 && !(this.aimT > 0 || this.burstN > 0) && (moving || this.state !== 'combat') && has('u_hurt')) { uk = 'u_hurt'; uf = A.frame(CH, uk, tm + this.y * .01); }
      if (!uk) {
        if (ducked) { uk = fired < .1 ? 'uc_fire' : 'uc_aim'; uf = fired < .1 ? Math.floor(fired * 20) : A.frame(CH, uk, tm + this.y * .01); }
        else if (fired < .1) { uk = 'u_fire'; uf = Math.floor(fired * 20); }
        else if (this.state === 'combat' || this.aimT > 0 || this.burstN > 0) { uk = 'u_aim'; uf = A.frame(CH, uk, tm + this.y * .01); }
        else if ((this.radioT > 0 || (this.state === 'alarmrun' && this.pressT > 0) || this.state === 'fixpower' && !moving) && has('u_radio')) { uk = 'u_radio'; uf = A.frame(CH, uk, tm + this.y * .01); }
        else if (!moving && (this.state === 'suspicious' || ((this.state === 'search' || this.state === 'investigate') && (this.pause > 0 || this.delayT > 0))) && has('u_scan')) { uk = 'u_scan'; uf = A.frame(CH, uk, tm + this.y * .01); }
        else { uk = 'u_low'; uf = A.frame(CH, uk, tm + this.y * .01); }
      }
      const clip = this.guardClip && this.guardClip(uk);
      if (clip) {
        if (clip.full) { put(clip.key, clip.frame, a, x, y)(); return; }
        uk = clip.key; uf = clip.frame;
      }
      if (CH === 'guard' && moving && !limp && uk === 'u_low') {
        const stride = run ? 'u_sprint' : 'u_stride';
        if (has(stride) && A.get(CH,stride)) { uk = stride; uf = lf; }
      }
      const shift = moving ? A.shoulderShift(an.gait, sp) * (this.state === 'combat' ? .45 : 1) : 0;
      const rc = an.rec.x * .05, bx = x + Math.cos(a) * rc - Math.sin(la) * shift, by = y + Math.sin(a) * rc + Math.cos(la) * shift;
      const b = an.balance;
      const loose = b && b.t === tm && (uk==='u_low' || uk==='u_stride' || uk==='u_sprint');
      if (loose && !moving) la = b.feet;
      const d1 = put(lk, lf, la, x, y);
      const d2 = put(uk, uf, a + (loose ? b.yaw : 0), bx + (loose ? b.dx : 0), by + (loose ? b.dy : 0));
      d1(); d2();
    }
  }
  HP.Enemy = Enemy;
})();
