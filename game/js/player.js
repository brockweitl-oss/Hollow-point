// The Wraith: movement set, cover, gun-fu, stealth tools, animation rig
'use strict';
(function () {
  const T = HP.T, G = HP.game, F = HP.fx, I = HP.input;
  const touchAssist = Math.PI / 60, assistSlope = Math.tan(touchAssist), assistCos = Math.cos(touchAssist);
  const SC = .43; // sprite scale -> world
  const SPEED = { sprint: 265, run: 195, walk: 105, crouch: 92, prone: 44, cover: 118 };
  const MOVES = [{ k: 'f_melee', D: .3, hit: .45, reach: 27, dm: 1 }, { k: 'f_melee2', D: .28, hit: .38, reach: 25, dm: .9 }, { k: 'f_kick', D: .4, hit: .34, reach: 40, dm: 1.25, kick: 1 }];
  // Check the actual body circle, including a shut door, over the complete animated path.
  function pairPath(level, actor, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
    for (let i = 1; i <= n; i++) {
      const k = i / n, x = x0 + dx * k, y = y0 + dy * k, r = actor.r;
      for (let ty = Math.floor((y-r)/T); ty <= Math.floor((y+r)/T); ty++)
        for (let tx = Math.floor((x-r)/T); tx <= Math.floor((x+r)/T); tx++) {
          const tile = level.P(tx, ty);
          if (level.walkable(tx, ty, actor) && !(tile.door && !level.doorOpen(tx, ty)) && !(tile.plat && !actor.onPlat && !actor.vaulting)) continue;
          const cx = HP.clamp(x, tx*T, (tx+1)*T), cy = HP.clamp(y, ty*T, (ty+1)*T);
          if ((x-cx)**2 + (y-cy)**2 < r*r - .01) return (i-1)/n;
        }
    }
    return 1;
  }
  function moveInPair(level, actor, x, y) {
    const k = pairPath(level, actor, actor.x, actor.y, x, y);
    actor.x += (x - actor.x) * k; actor.y += (y - actor.y) * k;
  }
  class Player {
    constructor(s) {
      this.x = s.x; this.y = s.y; this.level = s.level; this.r = 13; this.hitR = 15; this.team = 0;
      this.ang = s.ang || 0; this.moveAng = this.ang; this.vx = 0; this.vy = 0;
      const M = HP.calcMods(); this.maxHp = 100 + M.hp; this.hp = this.maxHp; this.armor = this.maxArmor = M.armor; this.trauma = M.trauma; this.regenT = 0; this.torch = false; this.laserOn = true; this.cmb = 0; this.tdN = 0; this.hostage = null; G.intelT = 0;
      this.stance = 'stand'; this.state = 'normal'; this.st = 0; this.cover = null; this.peekT = 0;
      this.weapons = HP.loadoutWeapons(); for (const w of this.weapons) if (w) this.tune(w); this.wi = 0; this.fireCd = 0; this.reloadT = 0;
      this.focus = Math.min(100, Math.max(M.startFocus, M.execStart ? 70 : 0) + M.xFocus); this.focusOn = false; this.nv = false; this.target = null; this.lockT = 0;
      this.invuln = 0; this.painkillers = M.lastStands; this.lsN = 0; this.vanishT = 0; this.vanishCd = 0; this.execReady = false; this.execT = 0; this.streak = 0; this.tags = []; this.drag = null; this.concealed = false;
      this.coins = 0; this.noiseR = 0; this.vis = 0; this.light = 0; this.ctx = null; this.finCd = 0; this.pushT = 0; this.z = 0;
      this.an = { walk: 0, recoil: { x: 0, v: 0 }, sq: { x: 1, v: 0 }, lean: { x: 0, y: 0 }, hurt: 0, flash: 0, spin: 0, stepSide: 1, pop: 0, breath: 0, land: 0 };
      this.util = { flash: 2 + M.xFlash + M.xUtil, frag: 1 + M.xFrag + M.xUtil, smoke: 1 + M.xSmoke + M.xUtil, gas: 1 + M.xUtil, coin: 99, dart: 2, jammer: 1, pick: 1, mine: 1, charge: 1 }; this.utilSel = 'flash'; this.meleeCd = 0; this.aimUtil = null; this.meleeCtx = null;
      this.dead = false; this.sprinting = false; this.comboT = 0; this.shotLight = null; this.onPlat = false;
    }
    get w() { return this.weapons[this.wi]; }
    tune(w) { const M = HP.M; if (w.tuned) return w; w.tuned = 1; w.dmg = Math.round(w.dmg * M.dmg); w.reload *= M.reload; if (w.suppressed) w.noise *= M.supNoise; w.reserve = Math.round(w.reserve * M.reserve); return w; }
    toggleNV() { if (HP.M.eyes === 'none') return; this.nv = !this.nv; if (this.nv) this.torch = false; HP.audio.play('nv', null, null, .6); }
    toggleTorch() { this.torch = !this.torch; if (this.torch) this.nv = false; HP.audio.play('ui', null, null, .7, this.torch ? 1.5 : 1.1); }
    toggleLaser() { if (!this.w.laser) return; this.laserOn = !this.laserOn; HP.audio.play('ui', null, null, .6, 1.8); }
    laserLive() { const w = this.w; return !!w.laser && this.laserOn && this.reloadT <= 0 && (this.state === 'normal' || this.state === 'dive') && !this.drag; }
    ducked() { return (this.stance !== 'stand' || (this.cover && this.cover.low)) && this.peekT <= 0 && this.state === 'normal'; }
    // ------------------------------------------------------------------
    update(dt, rdt) {
      const L = G.levels[this.level]; this.st += dt; const an = this.an;
      this.fireCd -= dt; this.meleeCd -= rdt; this.invuln -= dt; this.peekT -= dt; this.finCd -= dt; this.lockT -= dt; an.hurt -= rdt; an.flash -= dt; this.comboT -= rdt; this.vanishT -= dt; this.vanishCd -= dt;
      if (this.comboT <= 0 && G.stats.combo) G.stats.combo = 0;
      const tile = L.at(this.x, this.y); this.onPlat = !!(tile.plat || tile.steps);
      if (this.dead) { this.vx *= Math.exp(-6 * dt); this.vy *= Math.exp(-6 * dt); this.x += this.vx * dt; this.y += this.vy * dt; L.collide(this); return; }
      if (this.lastStand > 0) { this.lastStand -= rdt; this.invuln = .2; HP.fx.slowmo(.2, .1);
        if (this.lsRevive) { this.lastStand = 0; this.lsRevive = false; this.hp = 40; this.regenT = 3; HP.ui.banner('BACK UP', '', '#7fe0a0', 1.2); HP.audio.play('focus', null, null, .6); }
        else if (this.lastStand <= 0) { this.invuln = 0; this.die({ a: this.ang }); return; } }
      // regen to next third after a quiet moment
      this.regenT -= dt; if (this.regenT <= 0 && this.hp < this.maxHp) { const seg = this.maxHp / 3, cap = Math.ceil(this.hp / seg - .001) * seg; this.hp = Math.min(Math.min(cap, this.maxHp), this.hp + 9 * dt); }
      // focus (bullet time)
      if (I.pressed.cancelFocus && this.focusOn) this.onFocusButton();
      else if (I.pressed.focus) {
        if (I.desktop && this.focusOn && this.tags.length) this.endFocus(true);
        else this.onFocusButton();
      }
      if (this.focusOn) { this.focus -= 11 * HP.M.focusDrain * rdt; F.slowmo(.1, .12); if (this.focus <= 0) { this.focus = 0; this.endFocus(true); } else if (I.pressed.fire && this.tags.length) this.endFocus(true); else if (this.state !== 'normal' && this.state !== 'dive' && this.state !== 'roll') this.endFocus(false); }
      if (I.pressed.nv) this.toggleNV(); if (I.pressed.torch) this.toggleTorch(); if (I.pressed.laser) this.toggleLaser();
      if (I.pressed.melee && this.state === 'melee' && this.st > .1) this.meleeBuf = true;
      if (I.pressed.swap) this.swap();
      if (I.pressed.reload) this.startReload();
      if (I.pressed.utilsel) this.cycleUtil(); for (let i = 0; i < 4; i++) if (I.pressed['slot' + (i + 1)]) this.utilSel = HP.UTIL_ORDER[i];
      if (this.state !== 'normal') this.aimUtil = null;
      this.updateExecute(rdt); this.updateDrag(dt, L); this.updateHostage(dt, L); if (G.intelT > 0) G.intelT -= dt;
      const S = this['s_' + this.state]; if (S) S.call(this, dt, rdt, L);
      // reload
      if (this.bloom > 0) this.bloom = Math.max(0, this.bloom - dt * (this.stance === 'stand' ? 2.4 : 3.4) * HP.M.bloomRec);
      if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { const w = this.w, cap = w.mag + (this.chambered && w.kind !== 'shotgun' ? 1 : 0), take = Math.min(cap - w.ammo, w.reserve); if (w.id === 'shotgun') {
        if (take > 0) { w.ammo++; w.reserve--; HP.audio.play('reload', this.x, this.y, .35, 1.25); }
        if (w.ammo < cap && w.reserve > 0 && !(I.touchAimMode ? this.touchShotRequested(L) : I.held.fire)) this.reloadT = .42;
      } else { w.ammo += take; w.reserve -= take; } } }   // a round left in the chamber stays there: mag + 1
      // light / visibility
      this.light = G.lightAt(this.level, this.x, this.y);
      const sp = Math.hypot(this.vx, this.vy);
      const stanceMul = this.stance === 'prone' ? .3 : this.stance === 'crouch' ? .58 : 1;
      this.vis = HP.clamp((this.light * 1.05 + (sp > 150 ? .12 : 0)) * stanceMul * (this.cover && sp < 40 ? .8 : 1) * (this.drag ? 1.15 : 1) * HP.M.vis + (an.flash > 0 ? .5 : 0), .04, 1); if (this.torch) this.vis = Math.max(this.vis, .9);
      this.concT = (this.concT || 0) - dt; if (this.concT <= 0) { this.concT = .2; let cz = false; if (this.ducked()) for (const e of G.enemies) { if (e.dead || e.level !== this.level) continue; const d = HP.dist(e.x, e.y, this.x, this.y); if (d < 70 || d > 700) continue; if (L.los(e.x, e.y, this.x, this.y) && !L.los(e.x, e.y, this.x, this.y, true)) { cz = true; break; } } this.concealed = cz; this.gearTick(L); }
      // animation springs
      HP.spring(an.recoil, 0, 260, 17, dt); HP.spring(an.sq, 1, 220, 13, dt);
      an.breath += dt; an.pop = HP.lerp(an.pop, this.peekT > 0 ? 1 : 0, Math.min(1, dt * 13)); an.land = Math.max(0, an.land - dt * 4);
      this.context();
      this.pickups(dt);
      this.objectives();
    }
    // ---------------- normal locomotion ----------------
    s_normal(dt, rdt, L) {
      const an = this.an, x0 = this.x, y0 = this.y; let mx = I.move.x, my = I.move.y, mag = I.move.mag;
      // stance
      if (I.pressed.stance) { this._stProned = false; if (this.sprinting && mag > .5) return this.startSlide(); this._stHold = 0; }
      if (I.held.stance) { this._stHold = (this._stHold || 0) + rdt; if (this._stHold > .32 && this.stance !== 'prone' && !this._stProned) { this.setStance('prone'); this._stProned = true; } }
      if (I.released.stance) { if (!this._stProned) this.setStance(this.stance === 'stand' ? 'crouch' : 'stand'); this._stProned = false; }
      if (I.pressed.prone) this.setStance(this.stance === 'prone' ? 'crouch' : 'prone');
      // Keep the displayed landing still while the cover thumb is choosing.
      if (this.cover && I.coverGesture) { mx = my = mag = 0; this.vx = this.vy = 0; }
      if (I.pressed.cover) {
        const direction = I.coverGesture || I.move;
        if (this.cover && (this.cover.go || direction.mag <= .28)) this.leaveCover();
        else {
          const destination = this.coverChoice(L, !I.coverGesture);
          if (destination) this.enterCover(destination);
          else {
            if (this.cover) this.cover.pullT = 0;
            F.text(this.x, this.y - 30, this.cover ? 'NO COVER THAT WAY' : 'NO COVER', '#889', this.level);
          }
        }
      }
      if (this.cover && this.cover.go) {
        const c = this.cover, next = c.bend || c.go;
        const dx = next.x - this.x, dy = next.y - this.y, distance = Math.hypot(dx, dy);
        const fraction = distance ? Math.min(1, 440 * dt / distance) : 1;
        const x = this.x + dx * fraction, y = this.y + dy * fraction;
        const tile = L.P(c.tx, c.ty);
        if (!(tile.wall || tile.low) || tile.anchor || pairPath(L, this, this.x, this.y, x, y) < 1) {
          this.leaveCover();
        } else {
          this.x = x; this.y = y;
          if (distance > .01) this.moveAng = Math.atan2(dy, dx);
          if (fraction === 1) {
            if (c.bend) c.bend = null;
            else {
              c.go = null; c.pullT = -.12; an.sq.x = .8; an.land = 1;
              F.dust(this.x, this.y, this.level, c.far ? 6 : 3);
              HP.audio.play('step', this.x, this.y, .8);
              if (c.far) F.addShake(1.5);
            }
          }
        }
        mx = my = mag = 0; this.vx = this.vy = 0;
      }
      else if (this.cover) {
        const c = this.cover, lean = c.fire && c.peek && !c.low;
        if (lean && !c.home) { c.home = { x: this.x, y: this.y }; c.lp = c.peek; c.k = 0; }
        if (c.home) {
          // leaning out round the corner while FIRE is held, back behind it the moment it is let go
          const pk = c.lp, D = Math.hypot(pk.x - c.home.x, pk.y - c.home.y) || 1, on = lean && c.peek.x === pk.x && c.peek.y === pk.y;
          c.k = HP.clamp(c.k + (on ? 1 : -1.25) * 330 / D * dt, 0, 1); const e = c.k * c.k * (3 - 2 * c.k);
          this.x = c.home.x + (pk.x - c.home.x) * e; this.y = c.home.y + (pk.y - c.home.y) * e; mx = my = mag = 0; this.vx = this.vy = 0;
          if (c.k > .3) this.peekT = Math.max(this.peekT, .1); if (c.k <= 0) { c.home = null; c.lp = null; }
        }
        // slide along the wall; pull away to leave
        else if (mx * c.nx + my * c.ny > .62 && mag > .6) {
          c.pullT = (c.pullT || 0) + rdt;
          if (c.pullT >= .22) this.leaveCover(); else mx = my = mag = 0;
        }
        else { c.pullT = 0; const tx = -c.ny, ty = c.nx, along = mx * tx + my * ty; mx = tx * along; my = ty * along; mag = Math.abs(along);
          // Follow this face until its actual end. A different crate across the
          // aisle cannot keep Wraith attached to empty space while he slides.
          const frontX = Math.floor((this.x + mx * 12 - c.nx * (this.r + 3)) / T);
          const frontY = Math.floor((this.y + my * 12 - c.ny * (this.r + 3)) / T);
          const front = L.P(frontX, frontY);
          if (!(front.wall || front.low) || front.anchor || !L.walkable(frontX + c.nx, frontY + c.ny)) {
            mx = my = mag = 0;
          } else { c.low = !!front.low; c.tx = frontX; c.ty = frontY; }
          this.x += (c.wx + c.nx * (this.r + 1) - this.x) * (c.nx ? 1 : 0) * Math.min(1, dt * 12); this.y += (c.wy + c.ny * (this.r + 1) - this.y) * (c.ny ? 1 : 0) * Math.min(1, dt * 12); }
      }
      // speed
      let sp = 0; this.sprinting = false;
      if (mag > .05) {
        if (this.cover || this.stance !== 'stand') {
          const cap = this.cover ? SPEED.cover : this.stance === 'prone' ? SPEED.prone : SPEED.crouch * HP.M.crouchSpeed;
          sp = cap * Math.min(1, (mag - .05) / .65);
        } else {
          // Keyboard run and sprint use .7 and 1. The thumbstick can feather either side of both gaits.
          if (mag <= .4) sp = SPEED.walk * (mag - .05) / .35;
          else if (mag <= .7) sp = HP.lerp(SPEED.walk, SPEED.run, (mag - .4) / .3);
          else sp = HP.lerp(SPEED.run, SPEED.sprint, (mag - .7) / .3);
          this.sprinting = (mag > .92 || I.held.sprint) && !this.drag && !this.hostage && !(this.target && this.firing);
          if (this.target && this.firing) sp = Math.min(sp, SPEED.run);
        }
      }
      sp *= HP.M.speed * (this.kitSpeed || 1) * (HP.wraith?.speed() || 1) * (this.focusOn ? 3.2 : 1);
      if (this.drag) sp = Math.min(sp, 118 - Math.max(0, this.drag.r - 13) * 4);
      if (this.hostage) sp = Math.min(sp, 92);
      const l = Math.hypot(mx, my) || 1; const tvx = mx / l * sp, tvy = my / l * sp;
      const ovx = this.vx, ovy = this.vy;
      const braking = sp === 0 || ovx * tvx + ovy * tvy < 0 || Math.hypot(ovx, ovy) > sp + 1;
      const response = braking ? 24 : 14, blend = -Math.expm1(-response * dt);
      this.vx += (tvx - ovx) * blend; this.vy += (tvy - ovy) * blend;
      const leanBlend = -Math.expm1(-18 * dt);
      an.lean.x = HP.lerp(an.lean.x, (tvx - ovx) * .28, leanBlend);
      an.lean.y = HP.lerp(an.lean.y, (tvy - ovy) * .28, leanBlend);
      // Integrate the velocity curve over the frame so touch travel agrees across refresh rates.
      this.x += tvx * dt + (ovx - tvx) * blend / response;
      this.y += tvy * dt + (ovy - tvy) * blend / response;
      if (!sp && Math.hypot(this.vx, this.vy) < .25) this.vx = this.vy = 0;
      const intendedX = this.x, intendedY = this.y;
      const wasPlat = this.onPlat; const hit = L.collide(this);
      if (hit) {
        const nx = this.x - intendedX, ny = this.y - intendedY, lengthSq = nx * nx + ny * ny;
        const inward = this.vx * nx + this.vy * ny;
        if (inward < 0) { this.vx -= nx * inward / lengthSq; this.vy -= ny * inward / lengthSq; }
      }
      // dropping off a ledge: land with a squash
      const t2 = L.at(this.x, this.y); if (wasPlat && !(t2.plat || t2.steps)) { an.sq.x = .82; an.land = 1; F.dust(this.x, this.y, this.level, 5); HP.audio.play('step', this.x, this.y, .9); G.noise(this.x, this.y, this.level, 90, 'step', this); }
      // auto-vault when pushing into something vaultable
      const dx = this.x - x0, dy = this.y - y0, distance = Math.hypot(dx, dy);
      const cur = an.groundSpeed = dt > 0 ? distance / dt : 0;
      if (hit && mag > .7 && !this.cover && this.stance !== 'prone') { this.pushT += rdt; if (this.pushT > (this.sprinting ? .12 : .34)) { const v = this.findVault(Math.atan2(my, mx)); if (v) this.startVault(v); this.pushT = 0; } } else this.pushT = 0;
      // footsteps: sound + dust/splash + noise rings
      an.runGait = cur > (an.runGait ? 165 : 180);
      if (cur > 2) {
        this.moveAng = Math.atan2(dy, dx);
        const stride = this.stance === 'prone' ? 42 : this.stance === 'crouch' ? 52 : HP.lerp(76, 105, HP.clamp((cur - SPEED.walk) / (SPEED.run - SPEED.walk), 0, 1));
        const cycle = an.gait || 0;
        an.gait = (cycle + distance / stride) % 1;
        an.walk = (an.walk + distance / 30) % (Math.PI * 2);
        if (Math.floor((cycle + distance / stride) * 2) !== Math.floor(cycle * 2)) {
          an.stepSide *= -1; this.footstep(L, cur);
        }
      }
      this.surf = L.at(this.x, this.y).floor || 'concrete'; this.noiseR = (this.cover || this.stance !== 'stand' ? (this.stance === 'crouch' && cur > 80 ? 30 : 0) : cur > 230 ? 200 : cur > 150 ? 140 : cur > 40 ? 62 : 0) * (HP.SURF[this.surf] || 1);
      this.aimAndFire(dt, rdt, L);
      this.utilInput();
      if (I.pressed.melee) return this.doMelee();
      if (I.pressed.roll) this.startRollOrDive();
      if (I.pressed.action) this.doAction();
    }
    // ---------------- utility: hold to aim the throw, release to throw ----------------
    cycleUtil() { const O = HP.UTIL_ORDER; let i = O.indexOf(this.utilSel); for (let n = 0; n < O.length; n++) { i = (i + 1) % O.length; if (this.util[O[i]] > 0) break; } this.utilSel = O[i];
      const hints = { pick: 'LOCKPICK  hold and release beside a locked objective', charge: 'DOOR CHARGE  hold and release beside a door', dart: 'SLEEP DART  aim at one unarmoured guard', mine: 'TRIPMINE  deploy where a patrol crosses', jammer: 'JAMMER  throw near cameras to pause their feeds' };
      const seen = this.gadgetHints || (this.gadgetHints = {});
      if (hints[O[i]] && !seen[O[i]]) { seen[O[i]] = true; HP.ui.addFeed(hints[O[i]], '#bcd5e0'); }
      HP.audio.play('ui', null, null, .5); }
    utilInput() {
      if (I.held.util && !I.mouse.used && I.drag.util?.cancelled) { this.aimUtil = null; return; }
      if (I.held.util && this.util[this.utilSel] <= 0) { if (I.pressed.util) { this.cycleUtil(); if (this.util[this.utilSel] <= 0) F.text(this.x, this.y - 30, 'NO UTILITY', '#889', this.level); } return; }
      if (I.held.util || (I.mouse.used && I.pressed.util && this.util[this.utilSel] > 0)) {
        let tx, ty; const tg = this.target;
        if (I.mouse.used) { const w = HP.screenToWorld(I.mouse.x, I.mouse.y); tx = w.x; ty = w.y; }
        else if (I.drag.util && Math.hypot(I.drag.util.x, I.drag.util.y) > 14) { const k = 4.4 / (HP.render.cam.zoom || 1); tx = this.x + I.drag.util.x * k; ty = this.y + I.drag.util.y * k; this.utilDragged = true; }
        else if ((I.touchAimMode || I.mode === 'twin') && I.aim.active) { tx = this.x + I.aim.x * 330; ty = this.y + I.aim.y * 330; }
        else if (tg) { tx = tg.x; ty = tg.y; }
        else if (I.move.mag > .25) { tx = this.x + I.move.x / I.move.mag * 250; ty = this.y + I.move.y / I.move.mag * 250; }
        else { tx = this.x + Math.cos(this.ang) * 250; ty = this.y + Math.sin(this.ang) * 250; }
        const d = HP.dist(this.x, this.y, tx, ty), k = HP.clamp(d, 70, 380) / (d || 1); this.aimUtil = { x: this.x + (tx - this.x) * k, y: this.y + (ty - this.y) * k, kind: this.utilSel };
      }
      if (!I.held.util && this.aimUtil) {
        const dragged = this.utilDragged; this.utilDragged = false;
        if (I.released.util && I.holdTime.util < .25 && !dragged && !I.mouse.used && ('ontouchstart' in window)) this.cycleUtil();   // a quick tap swaps what is in hand
        else if (I.released.util) { const a = this.aimUtil; if (a.kind !== 'coin') this.util[a.kind]--; this.ang = Math.atan2(a.y - this.y, a.x - this.x); G.throwUtil(this, a.kind, a.x, a.y); if (this.cover) this.peekT = .4; if (this.util[a.kind] <= 0) this.cycleUtil(); }
        this.aimUtil = null;
      }
    }
    // ---------------- melee: instant. strike in reach, takedown from behind, finisher on a reeling man ----------------
    doMelee() {
      if (this.meleeCd > 0 || this.state !== 'normal') return; let m = this.meleeCtx; if (m && m.e.dead) m = null; this.meleeCd = .1; this.aimUtil = null;
      if (this.hostage) {
        const e = this.hostage;
        this.hostage = null; e.held = false;
        if (!e.dead) this.startTakedown(e, true, 'choke');
        return;
      }
      // a buffered press keeps the combo on the same man instead of cutting to a finisher
      const ch = this.chain; this.chain = null; if (ch && !ch.dead && ch.level === this.level && HP.dist(this.x, this.y, ch.x, ch.y) < 110) m = { kind: 'strike', e: ch };
      if (m && m.kind === 'takedown') return this.startTakedown(m.e, true);
      if (m && m.kind === 'finish') return this.startTakedown(m.e, false);
      // three-beat combo: pistol whip, left hook, push kick. press again inside the window to chain
      this.cmb = G.time - (this.cmbAt == null ? -9 : this.cmbAt) < .8 ? (this.cmb + 1) % 3 : 0; const mv = MOVES[this.cmb];
      this.state = 'melee'; this.st = 0; this.meleeBuf = false; this.leaveCover(); this.dropDrag(); this.victim = m ? m.e : null; this.ml = { x0: this.x, y0: this.y, hit: false, mv }; if (this.stance === 'prone') this.stance = 'crouch';
      this.tdAng = m ? Math.atan2(m.e.y - this.y, m.e.x - this.x) : this.ang;
      if (m && HP.dist(this.x, this.y, m.e.x, m.e.y) <= mv.reach + m.e.r + this.r) {
        this.ml.hit = true; this.strike(m.e);
      }
      HP.audio.play('whoosh', this.x, this.y, .6, 1 + this.cmb * .12); this.an.sq.x = 1.15; this.invuln = Math.max(this.invuln, .18);
    }
    s_melee(dt, rdt, L) {
      const mv = this.ml.mv, k = Math.min(1, this.st / mv.D), e = this.victim, a = this.tdAng; this.vx = this.vy = 0; this.ang = HP.turnTo(this.ang, a, dt * 26);
      if (e && !e.dead) {
        if (k < mv.hit) { const m = HP.ease.outCubic(k / mv.hit); moveInPair(L, this, HP.lerp(this.ml.x0, e.x - Math.cos(a) * mv.reach, m), HP.lerp(this.ml.y0, e.y - Math.sin(a) * mv.reach, m)); }
        else if (!this.ml.hit) { this.ml.hit = true; this.strike(e); }
      } else if (!this.ml.hit && k < mv.hit) { this.x += Math.cos(a) * 130 * dt; this.y += Math.sin(a) * 130 * dt; L.collide(this); }
      if (k >= 1) { this.state = 'normal'; this.cmbAt = G.time; if (this.meleeBuf && this.cmb < 2) { this.meleeBuf = false; this.meleeCd = 0; this.chain = e; this.doMelee(); } }
    }
    strike(e) {
      G.stats.combat = true;
      const a = this.tdAng, aware = e.state === 'combat' || e.hostileT > 0, mv = this.ml.mv; let dmg = aware ? 42 : 115, stg = 1.15;
      if (e.def.frontArmor) { dmg = aware ? 24 : 55; stg = .55; }
      dmg *= mv.dm * HP.M.meleeDmg; stg *= HP.M.meleeStag * (mv.kick ? 1.2 : 1); if (HP.M.melee === 'knife' && !aware && !e.def.frontArmor) dmg = 999;
      if (e.def.shield && aware && e.stag <= 0) { dmg = 14; stg = 1.6; e.blockN = 0; F.text(e.x, e.y - 36, 'GUARD BROKEN', '#ffd070', this.level); }
      e.hp -= dmg; e.an.hurt = .18; e.sq = .7; HP.audio.play('punch', e.x, e.y, 1); F.addShake(6); F.stop(.055); F.hitFx(e.x - Math.cos(a) * 8, e.y - Math.sin(a) * 8, a, this.level, mv.kick ? 1.3 : 1); F.kickCam(a, 5);
      this.focus = Math.min(100, this.focus + 6); this.an.recoil.v -= 120; G.noise(e.x, e.y, this.level, 110, 'body', this);
      if (e.hp <= 0) { e.kill({ ang: a, force: 260, silent: true, ko: true }); F.text(e.x, e.y - 34, 'KNOCKOUT', '#ffcf70', this.level, true); }
      else { e.stagger(stg, a); if (mv.kick && !e.def.boss) { e.reelT = .8; const kb = e.def.frontArmor ? 120 : 330; e.vx += Math.cos(a) * kb; e.vy += Math.sin(a) * kb; F.dust(e.x, e.y, this.level, 3); F.addShake(4); } if (!aware) { e.sus = 1; e.spot(); } }
      if (this.cmb === 2) F.text(e.x, e.y - 46, 'COMBO', '#ffcf70', this.level);
    }
    lootBody(e) {
      const lt = e.loot || {}; e.looted = true; const got = []; G.stats.loot++;
      if (HP.M.pickpocket) { lt.coins = (lt.coins || 6) * 2; if (HP.M.pickpocket >= 2 && !lt.util) lt.util = HP.pick(['frag', 'flash', 'smoke']); if (HP.M.pickpocket >= 3) this.focus = Math.min(100, this.focus + 15); }
      if (lt.ammo) { for (const w of this.weapons) if (w) w.reserve += w.mag; got.push('+AMMO'); }
      if (lt.util) { this.util[lt.util] = Math.min(HP.M.utilCap, this.util[lt.util] + 1); got.push('+' + HP.UTIL[lt.util].name); if (this.util[this.utilSel] <= 0) this.utilSel = lt.util; }
      if (lt.med) { if (this.hp < this.maxHp) { this.hp = Math.min(this.maxHp, this.hp + 45 + HP.M.medBonus); got.push('+45 HP'); } else G.spawnPickup('medkit', this.level, e.x + 14, e.y + 10); }
      if (lt.coins) { this.coins += lt.coins; got.push('+' + lt.coins + ' GOLD'); }
      if (!got.length) got.push('NOTHING'); got.forEach((s, i) => F.text(e.x, e.y - 26 - i * 13, s, s === 'NOTHING' ? '#889' : '#ffd98a', this.level)); HP.audio.play(got[0] === 'NOTHING' ? 'ui' : 'pickup', null, null, .7); this.an.sq.x = .9;
    }
    footstep(L, sp) {
      const wet = L.at(this.x, this.y).outside; const loud = this.noiseR;
      if (loud > 0 || this.stance === 'stand') HP.audio.play(wet ? 'step_wet' : 'step', this.x, this.y, this.stance === 'stand' ? .25 + sp / 600 : .08);
      const fx = this.x + Math.cos(this.ang + Math.PI / 2) * 7 * this.an.stepSide, fy = this.y + Math.sin(this.ang + Math.PI / 2) * 7 * this.an.stepSide;
      if (wet) { F.splash(fx, fy, this.level); if (sp > 150) for (let i = 0; i < 3; i++) F.p({ x: fx, y: fy, vx: HP.rand(-50, 50), vy: HP.rand(-50, 50), z: 2, vz: HP.rand(60, 120), life: .35, size: 1.4, color: '170,190,215', layer: 0, kind: 'chip', level: this.level }); }
      else if (sp > 220) F.dust(fx, fy, this.level, 1);
      if (loud > 0) G.noise(this.x, this.y, this.level, loud, 'step', this);
    }
    setStance(s) {
      if (s === this.stance) return; const L = G.levels[this.level];
      this.stance = s; this.an.sq.x = s === 'stand' ? 1.12 : .86; if (s === 'prone') { this.leaveCover(); F.dust(this.x, this.y, this.level, 3); }
      HP.audio.play('roll', this.x, this.y, .25);
    }
    // The preview and the command use the same search. Distance is the first
    // criterion on entry; a transfer also accounts for the intended direction.
    coverChoice(L, fresh = false) {
      const from = this.cover, m = I.coverGesture || I.move;
      if (this.state !== 'normal' || this.dead || from?.go || (from && (m.mag <= .28 || from.home))) return null;
      const len = Math.hypot(m.x, m.y) || 1;
      const ux = from ? m.x / len : 0, uy = from ? m.y / len : 0;
      const last = this.coverPreview;
      if (!fresh && last && last.level === L && last.from === from && G.time >= last.time && G.time - last.time < .12 &&
          Math.hypot(this.x - last.x, this.y - last.y) < 8 && Math.hypot(ux - last.ux, uy - last.uy) < .12) return last.pick;
      const range = (from ? 4 : 3) * T, choices = [];
      for (const c of L.coverFaces(this.x, this.y, range, this.r)) {
        const dx = c.go.x - this.x, dy = c.go.y - this.y, d = Math.hypot(dx, dy);
        let penalty = 0;
        if (from) {
          if (d < this.r || L.sameCoverRun(from, c)) continue;
          const align = (ux * dx + uy * dy) / d;
          if (align < .48) continue;
          penalty = (1 - align) * range + (c.nx === from.nx && c.ny === from.ny ? 0 : T * .55);
        }
        choices.push({ c, d, score: d + penalty });
      }
      choices.sort((a, b) => a.score - b.score);
      let pick = null, best = Infinity;
      for (const { c, d, score } of choices) {
        if (score >= best) break;
        const gx = c.go.x, gy = c.go.y;
        if (pairPath(L, this, this.x, this.y, gx, gy) === 1) {
          pick = c; best = score; break;
        }
        // An L-shaped route wraps an exposed corner without cutting across its solid tile.
        const length = Math.abs(gx - this.x) + Math.abs(gy - this.y), cost = score + length - d;
        if (cost >= best || length > range) continue;
        for (const bend of [{ x: gx, y: this.y }, { x: this.x, y: gy }]) {
          if (pairPath(L, this, this.x, this.y, bend.x, bend.y) === 1 &&
              pairPath(L, this, bend.x, bend.y, gx, gy) === 1) {
            c.bend = bend; best = cost; pick = c; break;
          }
        }
      }
      if (pick) pick.far = Math.hypot(pick.go.x - this.x, pick.go.y - this.y) > 56;
      this.coverPreview = { level: L, from, x: this.x, y: this.y, ux, uy, time: G.time, pick };
      return pick;
    }
    // high cover: the spots just past each end of the wall he can lean out to
    coverPeeks(L, hx, hy, c = this.cover) {
      const px = Math.floor(hx / T), py = Math.floor(hy / T), tx = -c.ny, ty = c.nx, out = [];
      for (const s of [1, -1]) {
        if (L.blocksSight(px - c.nx + s * tx, py - c.ny + s * ty, false) || !L.walkable(px + s * tx, py + s * ty)) continue;
        const dx = s * tx, dy = s * ty; out.push({ x: dx ? (dx > 0 ? (px + 1) * T : px * T) + dx * (this.r - 2) : hx, y: dy ? (dy > 0 ? (py + 1) * T : py * T) + dy * (this.r - 2) : hy });
      }
      return out;
    }
    // behind a wall he aims at whoever he could hit by leaning out, and remembers which corner
    coverPick(L) {
      const c = this.cover, x = this.x, y = this.y, hx = c.home ? c.home.x : x, hy = c.home ? c.home.y : y; let t;
      this.x = hx; this.y = hy; t = this.pickTarget(L); c.peek = null;
      if (!t) for (const pk of this.coverPeeks(L, hx, hy)) { this.x = pk.x; this.y = pk.y; t = this.pickTarget(L); if (t) { c.peek = pk; break; } }
      this.x = x; this.y = y; return t;
    }
    enterCover(c) { this.cover = { ...c }; this.coverPreview = null; this.an.sq.x = .88; HP.audio.play(c.far ? 'whoosh' : 'roll', this.x, this.y, c.far ? .4 : .3); if (c.low && this.stance === 'stand') this.stance = 'crouch'; }
    leaveCover() { if (!this.cover) return; this.cover = null; }
    // ---------------- aiming and firing ----------------
    pickTarget(L) {
      if (G.whiteout > 1.1) return null; const w = this.w; let best = null, bs = 1e9; const twin = I.mode === 'twin' && I.aim.active;
      const prefAng = twin ? Math.atan2(I.aim.y, I.aim.x) : (I.move.mag > .2 && !this.target ? Math.atan2(I.move.y, I.move.x) : this.ang);
      for (const e of G.enemies) {
        if (e.dead || e.level !== this.level || e.grabbed) continue; const d = HP.dist(this.x, this.y, e.x, e.y); if (d > w.range * 1.08) continue;
        const a = Math.atan2(e.y - this.y, e.x - this.x), da = Math.abs(HP.angDiff(prefAng, a));
        if (twin && da > .42) continue;
        if (!L.los(this.x, this.y, e.x, e.y) || (d > 70 && G.smokeBlocks(this.level, this.x, this.y, e.x, e.y))) continue;
        let s = d + da * (twin ? 500 : 90); if (e === this.target) s -= 90; if (e.state === 'combat') s -= 60; if (e.marked) s -= 40;
        if (e.aimT > 0 || e.burstN > 0) s -= 150; else if (e.throwT > 0) s -= 200; if (e.stag > 0 || e.blind > 0) s += 70; if (e.ducked()) s += 50; if (d < 110 && e.state === 'combat') s -= 80;
        if (s < bs) { bs = s; best = e; }
      }
      return best;
    }
    touchAimRange() { return this.w.range * 1.12; }
    touchFireAngle(origin, angle, target) {
      const bearing = Math.atan2(target.y - origin.y, target.x - origin.x);
      return angle + HP.clamp(HP.angDiff(angle, bearing), -touchAssist, touchAssist);
    }
    touchAimHit(L, origin, angle) {
      if (G.whiteout > 1.1) return null;
      const range = this.touchAimRange(), ax = Math.cos(angle), ay = Math.sin(angle);
      const solid = (tx, ty) => L.blocksShot(tx, ty);
      let nearest = L.ray(origin.x, origin.y, angle, range, solid), hit = null;
      const protectedActor = e => e.grabbed || e.gdSurr || e.type === 'dog' || e.invuln > 0;
      const consider = (actor, radius, eligible) => {
        if (actor.dead || actor.level !== this.level) return;
        const dx = actor.x - origin.x, dy = actor.y - origin.y;
        const along = dx * ax + dy * ay, side = Math.abs(dx * ay - dy * ax);
        if (along <= 0 || along > range + radius || side > radius / assistCos + along * assistSlope) return;
        const fireAngle = eligible ? this.touchFireAngle(origin, angle, actor) : angle;
        const offset = eligible ? Math.abs(dx * Math.sin(fireAngle) - dy * Math.cos(fireAngle)) : side;
        if (offset > radius) return;
        const forward = dx * Math.cos(fireAngle) + dy * Math.sin(fireAngle);
        const entry = Math.max(0, forward - Math.sqrt(radius * radius - offset * offset));
        if (entry >= nearest) return;
        if (eligible) {
          const screen = HP.worldToScreen(actor.x, actor.y), pad = radius * HP.render.cam.zoom;
          if (screen.x < -pad || screen.y < -pad || screen.x > HP.render.w + pad || screen.y > HP.render.h + pad ||
              !L.los(origin.x, origin.y, actor.x, actor.y, actor.ducked?.()) ||
              G.smokeBlocks(this.level, origin.x, origin.y, actor.x, actor.y) ||
              L.ray(origin.x, origin.y, fireAngle, entry, solid) < entry) return;
        }
        nearest = entry;
        hit = eligible ? actor : null;
      };
      for (const e of G.enemies) consider(e, e.hitR || e.r, e.shownA > .3 && !protectedActor(e));
      for (const d of G.drones || []) consider(d, 14, d.a > .3);
      for (const c of G.civs || []) if (c.state !== 'dead') consider(c, c.r, false);
      if (!hit) return null;

      // The small correction must also leave the actual firing lane clear of bystanders.
      const heading = this.touchFireAngle(origin, angle, hit), x = Math.cos(heading), y = Math.sin(heading);
      const inLane = actor => {
        if (actor.dead || actor.level !== this.level) return false;
        const dx = actor.x - origin.x, dy = actor.y - origin.y;
        const along = dx * x + dy * y, side = dx * y - dy * x, r = actor.hitR || actor.r;
        return along > 0 && Math.abs(side) <= r && along - Math.sqrt(r*r - side*side) < nearest;
      };
      if (G.enemies.some(e => protectedActor(e) && inLane(e)) ||
          G.civs?.some(c => c.state !== 'dead' && inLane(c))) return null;
      return hit;
    }
    touchShotRequested(L) {
      if (!I.aim.active || this.dead || this.focusOn || this.execSeq || this.cover?.go ||
          !['normal', 'dive', 'slide', 'hang'].includes(this.state)) return false;
      return !!this.touchAimHit(L, this, Math.atan2(I.aim.y, I.aim.x));
    }
    aimAndFire(dt, rdt, L) {
      const w = this.w, twin = I.mode === 'twin';
      const touch = I.touchAimMode, aiming = touch && I.aim.active;
      const stickAngle = aiming ? Math.atan2(I.aim.y, I.aim.x) : this.ang;
      const cursor = !touch && I.mouse.used ? HP.screenToWorld(I.mouse.x, I.mouse.y) : null;
      let stickHit = null;
      if (touch) {
        const cover = this.cover, home = cover?.home || this;
        if (cover) cover.peek = null;
        if (aiming && !this.focusOn && !this.execSeq && !this.shotLight) {
          if (cover && !cover.low && !cover.go) {
            // Lean to inspect the aimed lane even before a hidden guard becomes visible.
            const lane = (p) => L.ray(p.x, p.y, stickAngle, this.touchAimRange(), (tx, ty) => L.blocksShot(tx, ty));
            const straight = lane(home);
            if (straight < T) {
              let best = straight;
              for (const peek of this.coverPeeks(L, home.x, home.y)) {
                const reach = lane(peek);
                if (reach > best + 1) { best = reach; cover.peek = peek; }
              }
            }
          }
          stickHit = this.touchAimHit(L, this, stickAngle);
        }
        this.touchTarget = stickHit;
        this.target = stickHit && !stickHit.op ? stickHit : null;
        this.lockT = 0;
      } else if (cursor) {
        const enemy = HP.ui.enemyAt(I.mouse.x, I.mouse.y);
        const cover = this.cover;
        if (cover && !cover.low && !cover.go) {
          const home = cover.home || this;
          cover.peek = L.los(home.x, home.y, cursor.x, cursor.y) ? null :
            this.coverPeeks(L, home.x, home.y).find(p => L.los(p.x, p.y, cursor.x, cursor.y));
        }
        const origin = cover?.peek || this;
        this.target = enemy && !enemy.grabbed && enemy.type !== 'dog' && !(G.whiteout > 1.1) &&
          HP.dist(cursor.x, cursor.y, enemy.x, enemy.y) <= enemy.r + 4 &&
          HP.dist(origin.x, origin.y, enemy.x, enemy.y) <= w.range &&
          L.los(origin.x, origin.y, enemy.x, enemy.y) && !G.smokeBlocks(this.level, origin.x, origin.y, enemy.x, enemy.y)
          ? enemy : null;
        this.lockT = 0;
      } else if (this.lockT <= 0 || (this.target && (this.target.dead || this.target.level !== this.level))) { this.target = this.cover && !this.cover.low && !this.cover.go ? this.coverPick(L) : this.pickTarget(L); this.lockT = .12; }
      let want = this.moveAng, turn = 9; this.firing = false; const tg = this.target;
      if (cursor) {
        const dx = cursor.x - this.x, dy = cursor.y - this.y;
        want = Math.hypot(dx, dy) > 4 ? Math.atan2(dy, dx) : this.ang;
      } else if (touch) {
        want = stickHit ? this.touchFireAngle(this, stickAngle, stickHit) : aiming ? stickAngle : I.move.mag > .1 ? this.moveAng : this.ang;
      } else if (twin && I.aim.active) { want = Math.atan2(I.aim.y, I.aim.x); turn = 20; this.manualHeading = want; }
      else if (twin && this.manualHeading != null) want = this.manualHeading;
      else if (tg) { want = Math.atan2(tg.y - this.y, tg.x - this.x); turn = 14; }
      else if (this.cover) want = Math.atan2(-this.cover.ny, -this.cover.nx) + Math.PI; // back to wall
      if (this.shotLight) { want = Math.atan2(this.shotLight.y - this.y, this.shotLight.x - this.x); turn = 18; }
      this.ang = cursor || aiming && !this.shotLight ? want : HP.turnTo(this.ang, want, turn * dt * (this.focusOn ? 2.2 : 1));
      // decide to fire
      let fire = false; const aimed = Math.abs(HP.angDiff(this.ang, want)) < .09;
      if (this.shotLight) { fire = aimed; }
      else if (touch) fire = !!stickHit;
      else if (cursor) fire = !this.focusOn && !!(I.held.fire || I.pressed.fire);
      else if (twin) fire = !!I.held.fire;
      else if (this.focusOn) fire = false;   // dead eye: you are choosing shots, not taking them
      else if (I.held.fire) fire = true;
      // in cover: FIRE held pops him up or out, and he only shoots once he is clear of it
      const cv = this.cover;
      if (cv && !cv.go && G.time >= (this.nextFlankCheck || 0)) {
        this.nextFlankCheck = G.time + .6;
        const flanked = G.enemies.some(e => {
          if (e.dead || !e.weapon || e.level !== this.level || e.state !== 'combat' || !e.seen) return false;
          const dx = e.x - this.x, dy = e.y - this.y, d = Math.hypot(dx, dy);
          return d <= (e.weapon.range || 550) && -(dx * cv.nx + dy * cv.ny) <= d * .34 && L.los(e.x,e.y,this.x,this.y);
        });
        if (flanked && !cv.flanked) HP.ui.addFeed('FLANKED  change cover', '#ff976e');
        cv.flanked = flanked;
      }
      this.blindFire = !!(!touch && cv && !cv.go && !cv.home && I.move.mag > .4 && I.move.x * cv.nx + I.move.y * cv.ny < -.5 && I.held.fire && !this.focusOn && !this.shotLight);
      if (cv && this.blindFire) { cv.fire = false; fire = true; }
      else if (cv) { cv.fire = (fire || (aiming && !this.focusOn && !this.execSeq && (cv.low || cv.peek))) && this.reloadT <= 0 && !cv.go; if (cv.fire && (cv.low || !cv.peek)) this.peekT = Math.max(this.peekT, .14); if (fire && (cv.go || (!cv.low && cv.peek && !(cv.k > .85)) || (cv.low && this.an.pop < .55))) fire = false; }
      if (tg && !aimed && !twin && !this.blindFire) fire = false;
      if (this.stance === 'prone' && Math.hypot(this.vx, this.vy) > 30) fire = false;
      if (fire) { this.firing = true; this.tryShoot(tg, this.shotLight || (stickHit?.op ? stickHit : null)); }
    }
    muzzlePos() { const lg = this.w.up !== 'pistol', d = this.stance === 'prone' ? (lg ? 54 : 50) : this.w.up === 'pistol' ? 38 : this.w.up === 'smg' ? 37 : 43; return { x: this.x + Math.cos(this.ang) * d, y: this.y + Math.sin(this.ang) * d }; }
    shotSpreadScale(w) {
      const speed = Math.hypot(this.vx, this.vy);
      // Actual velocity falls as the feet plant, so the sight tightens during braking.
      const travel = w.id === 'veil' ? speed / 18 : w.kind === 'pistol' ? speed / 1100 : speed / 400;
      const posture = this.stance === 'crouch' ? .7 : this.stance === 'prone' ? .45 : 1;
      return posture * (1 + travel) * (this.focusOn || this.state === 'dive' ? .35 : 1) *
        HP.M.spread * (this.laserLive() ? .65 : 1) * (I.touchAimMode && I.aim.active && !this.shotLight ? .92 : 1);
    }
    shotOrigin(target) {
      const m = this.muzzlePos(), L = G.levels[this.level];
      if (this.blindFire && this.cover?.peek && !this.cover.low) return this.cover.peek;
      const insideWall = L.blocksShot(Math.floor(m.x / T), Math.floor(m.y / T));
      const tooClose = target && HP.dist(this.x, this.y, target.x, target.y) < HP.dist(this.x, this.y, m.x, m.y);
      return insideWall || tooClose ? this : m;
    }
    tryShoot(tg, light) {
      const w = this.w; if (this.fireCd > 0 || this.reloadT > 0) return false;
      if (w.ammo <= 0) { if (w.reserve > 0) this.startReload(); else { HP.audio.play('empty', this.x, this.y, .5); this.fireCd = .3; if (this.weapons[1 - this.wi]) this.swap(); } return false; }
      w.ammo--; this.fireCd = 1 / w.rof; G.stats.shots++;
      if (tg && !light) G.stats.combat = true;
      if (this.cover && !this.blindFire) this.peekT = Math.max(this.peekT, .2);
      const m = this.shotOrigin(I.touchAimMode && (tg || light));
      this.critBonus = tg && tg.state !== 'combat' && !(tg.hostileT > 0) ? .75 : (this.state === 'dive' ? .25 : 0); // unaware targets: near-certain headshot
      if (tg && HP.dist(this.x, this.y, tg.x, tg.y) < 95) { this.critBonus = Math.max(this.critBonus, .55); this.fireCd *= .72; }   // point blank: faster follow-up shots, and they go to the head
      if (this.blindFire) this.critBonus = 0;
      const shotAngle = this.ang + (this.blindFire ? HP.rand(-.32, .32) : 0);
      const before = G.bullets.length; G.fire(this, w, m.x, m.y, shotAngle, 1);
      for (let i = before; i < G.bullets.length; i++) { G.bullets[i].touchShot = I.touchAimMode; G.bullets[i].sx = m.x; G.bullets[i].sy = m.y; if (light) G.bullets[i].lightTarget = light; }
      if (light) this.shotLight = null;
      // layered feedback: recoil spring, camera kick, shake, flash exposure
      this.an.recoil.v -= (w.big || 1) * (w.kind === 'smg' ? 55 : 95); F.kickCam(this.ang + Math.PI, (w.big || 1) * (w.suppressed ? 2.2 : 4)); F.addShake((w.big || 1) * (w.suppressed ? .7 : 1.8));
      if (!w.suppressed) this.an.flash = .12;
      if (w.ammo === 0 && w.reserve > 0) this.startReload();
      return true;
    }
    startReload() { const w = this.w; if (this.reloadT > 0 || w.ammo >= w.mag || w.reserve <= 0) return; this.chambered = w.ammo > 0; this.reloadT = w.reload * (this.chambered ? 1 : 1.22);
      if (w.id === 'shotgun') this.reloadT = .48;
      HP.audio.play('reload', this.x, this.y, .6, w.kind === 'smg' ? 1.18 : w.kind === 'shotgun' ? .82 : 1); }
    swap() { if (!this.weapons[1 - this.wi]) return; this.wi = 1 - this.wi; this.reloadT = 0; this.fireCd = .25; this.an.sq.x = .92; HP.audio.play('reload', this.x, this.y, .4); }
    // ---------------- roll / shootdodge / slide ----------------
    startRollOrDive() {
      if (this.stance === 'prone') { this.setStance('crouch'); return; }
      const mag = I.move.mag; const dir = mag > .2 ? Math.atan2(I.move.y, I.move.x) : this.ang + Math.PI;
      const cv = this.cover; if (cv && !cv.go && !cv.home && mag > .4) {
        const n = Math.hypot(I.move.x, I.move.y) || 1, ux = I.move.x / n, uy = I.move.y / n, tx = -cv.ny, ty = cv.nx, al = ux * tx + uy * ty, s = Math.sign(al), L = G.levels[this.level];
        if (cv.low && ux * cv.nx + uy * cv.ny < -.6) { const v = this.findVault(Math.atan2(-cv.ny, -cv.nx)); if (v) return this.startVault(v); }
        if (Math.abs(al) > .6 && !L.coverNear(this.x + tx * s * 20, this.y + ty * s * 20, 30)) {
          const q = this.coverChoice(L, true); if (q) { this.enterCover(q); return; }
        }
      }
      this.leaveCover(); this.rollDir = dir; this.st = 0; this.reloadKeep = this.reloadT;
      { this.state = 'roll'; this.invuln = .3; if (HP.M.vanish && this.light < .3 && this.vanishCd <= 0) { this.vanishT = HP.M.vanishT; this.vanishCd = HP.M.vanishCd; F.text(this.x, this.y - 40, 'VANISH', '#7fd0a0', this.level, true); } this.an.sq.x = .8; HP.audio.play('roll', this.x, this.y, .6); F.dust(this.x, this.y, this.level, 4); G.noise(this.x, this.y, this.level, 80, 'step', this); }
    }
    s_roll(dt, rdt, L) {
      // tap rolls. keep the button down and the roll opens into a dive: longer, slower, time crawls, the gun stays up
      if (I.held.roll && this.st >= .17 && this.st < .3 && (!HP.pace || HP.pace.can('dive'))) { this.state = 'dive'; this.st = 0; this.stance = 'stand'; this.diveSlow = this.focus >= 12; if (this.diveSlow) this.focus -= 12;
        const travel = .62 * (440 + 250) / 2 * (this.diveSlow ? 1.5 : 1);
        const dx = Math.cos(this.rollDir) * travel, dy = Math.sin(this.rollDir) * travel;
        const fraction = pairPath(L, this, this.x, this.y, this.x + dx, this.y + dy);
        this.diveLand = { x: this.x + dx * fraction, y: this.y + dy * fraction };
        this.an.sq.x = 1.25; this.an.spin = 0; HP.audio.play('whoosh', this.x, this.y, .7); if (this.diveSlow) HP.audio.play('focus', null, null, .5); F.text(this.x, this.y - 40, 'DIVE', '#8fd0ff', this.level); return; }
      const D = .44, k = this.st / D, sp = HP.lerp(430, 170, HP.ease.outQuad(Math.min(1, k)));
      this.vx = Math.cos(this.rollDir) * sp; this.vy = Math.sin(this.rollDir) * sp; this.x += this.vx * dt; this.y += this.vy * dt; L.collide(this);
      this.an.spin = k; this.z = Math.sin(Math.min(1, k) * Math.PI) * 5;
      if (k >= 1) { this.state = 'normal'; this.z = 0; this.an.sq.x = .85; this.stance = this.stance === 'crouch' ? 'crouch' : 'stand'; if (I.mode !== 'twin' && !this.target) this.ang = this.rollDir; }
    }
    s_dive(dt, rdt, L) {
      const D = .62, k = this.st / D; if (this.diveSlow) F.slowmo(.3, .08);
      const sp = HP.lerp(440, 250, k); this.vx = Math.cos(this.rollDir) * sp; this.vy = Math.sin(this.rollDir) * sp;
      const distance = Math.min(sp * dt * (this.diveSlow ? 1.5 : 1), this.diveLand ? HP.dist(this.x, this.y, this.diveLand.x, this.diveLand.y) : Infinity);
      moveInPair(L, this, this.x + Math.cos(this.rollDir) * distance, this.y + Math.sin(this.rollDir) * distance);
      this.z = Math.sin(Math.min(1, k) * Math.PI) * 22; this.invuln = Math.max(this.invuln, k < .7 ? .05 : 0);
      this.aimAndFire(dt * (this.diveSlow ? 2 : 1), rdt, L); if (this.diveSlow) this.fireCd -= dt; // faster trigger in the air
      if (k >= 1) { this.state = 'normal'; this.z = 0; this.stance = 'prone'; this.an.sq.x = .7; this.an.land = 1; F.dust(this.x, this.y, this.level, 8); F.addShake(3); HP.audio.play('bodyfall', this.x, this.y, .6); G.noise(this.x, this.y, this.level, 130, 'step', this); this.vx *= .3; this.vy *= .3; }
    }
    startSlide() { this.state = 'slide'; this.st = 0; this.rollDir = Math.atan2(I.move.y, I.move.x); this.leaveCover(); this.stance = 'crouch'; this.an.sq.x = 1.2; HP.audio.play('whoosh', this.x, this.y, .5); }
    s_slide(dt, rdt, L) {
      const D = .5, k = this.st / D, sp = HP.lerp(390, 150, HP.ease.outQuad(k)); this.vx = Math.cos(this.rollDir) * sp; this.vy = Math.sin(this.rollDir) * sp;
      this.x += this.vx * dt; this.y += this.vy * dt; const hit = L.collide(this);
      if (Math.random() < .5) F.p({ x: this.x, y: this.y, vx: -this.vx * .1, vy: -this.vy * .1, life: .35, size: 5, color: '160,160,170', layer: 0, kind: 'smoke', level: this.level, grow: 14, alpha: .18 });
      for (const e of G.enemies) if (!e.dead && e.level === this.level && HP.dist(e.x, e.y, this.x, this.y) < 30 && !e.stag) { e.stagger(1.3, this.rollDir); F.addShake(4); HP.audio.play('punch', e.x, e.y, .9); F.stop(.05); }
      this.aimAndFire(dt, rdt, L);
      if (I.pressed.roll && k > .3) { this.state = 'normal'; return this.startRollOrDive(); }
      if (k >= 1 || (hit && k > .2)) { this.state = 'normal'; this.stance = 'crouch'; }
    }
    // ---------------- vault / climb ----------------
    findVault(ang) {
      const L = G.levels[this.level]; const dx = Math.cos(ang), dy = Math.sin(ang);
      // snap to the dominant axis so we go straight over
      const ax = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0, ay = ax ? 0 : Math.sign(dy);
      const tx = Math.floor(this.x / T), ty = Math.floor(this.y / T);
      for (let n = 1; n <= 3; n++) {
        const p = L.P(tx + ax * n, ty + ay * n);
        if (n === 1 && p.plat && !this.onPlat) return { x: (tx + ax + .5) * T, y: (ty + ay + .5) * T, climb: true };
        if (n === 1 && !(p.low)) return null;
        if (p.low && !p.anchor) continue;
        if (p.anchor) return null;
        if (L.walkable(tx + ax * n, ty + ay * n) && !p.void) return { x: (tx + ax * n + .5) * T - ax * 8, y: (ty + ay * n + .5) * T - ay * 8, over: n - 1 };
        return null;
      }
      return null;
    }
    startVault(v) { this.state = 'vault'; this.st = 0; this.vault = { x0: this.x, y0: this.y, x1: v.x, y1: v.y, climb: v.climb, d: v.climb ? .46 : .36 + (v.over || 1) * .05 }; this.leaveCover(); this.vaulting = true; this.an.sq.x = .8; HP.audio.play('vault', this.x, this.y, .6); this.ang = Math.atan2(v.y - this.y, v.x - this.x); G.noise(this.x, this.y, this.level, 70, 'step', this); }
    s_vault(dt) {
      const v = this.vault, k = Math.min(1, this.st / v.d), e = HP.ease.inOut(k);
      // anticipation (dip) -> stretch over the top -> squash on landing
      this.x = HP.lerp(v.x0, v.x1, e); this.y = HP.lerp(v.y0, v.y1, e); this.z = Math.sin(k * Math.PI) * (v.climb ? 16 : 20); this.vx = this.vy = 0;
      if (k > .2 && k < .7) this.an.sq.x = 1.12;
      if (k >= 1) { this.state = 'normal'; this.z = 0; this.vaulting = false; this.an.sq.x = .8; this.an.land = 1; F.dust(this.x, this.y, this.level, 4); if (this.stance === 'prone') this.stance = 'crouch'; }
    }
    // ---------------- rappel / hang / breach ----------------
    startRappel(a) {
      this.state = 'rappel'; this.st = 0; this.rap = a; this.leaveCover(); this.stance = 'stand'; this.rapFrom = { x: this.x, y: this.y }; HP.audio.play('rope', this.x, this.y, .8);
      if (!a.used) { a.used = true; G.ropes.push(a); } this.vx = this.vy = 0; this.vaulting = true;
    }
    s_rappel(dt) {
      const a = this.rap, D = 1.25, k = Math.min(1, this.st / D);
      // 0-.25 step over the parapet (anticipation), .25-1 controlled descent (slow out)
      const edgeX = a.x + Math.cos(a.dir) * 30, edgeY = a.y + Math.sin(a.dir) * 30;
      if (k < .25) { const e = HP.ease.inOut(k / .25); this.x = HP.lerp(this.rapFrom.x, edgeX, e); this.y = HP.lerp(this.rapFrom.y, edgeY, e); this.z = Math.sin(e * Math.PI) * 14; this.ang = HP.turnTo(this.ang, a.dir + Math.PI, dt * 12); }
      else { const e = HP.ease.outCubic((k - .25) / .75); if (this.level !== 0) { this.level = 0; } this.x = HP.lerp(edgeX, a.land.x, e); this.y = HP.lerp(edgeY, a.land.y, e); this.fall = 1 - e; this.ang = a.dir + Math.PI; this.z = 16 * Math.sin(e * Math.PI); }
      if (k >= 1) { this.z = 0; this.fall = 0; this.vaulting = false; if (a.hang) { this.state = 'hang'; this.st = 0; } else { this.state = 'normal'; this.an.sq.x = .78; this.an.land = 1; F.dust(this.x, this.y, this.level, 6); HP.audio.play('bodyfall', this.x, this.y, .4); G.noise(this.x, this.y, 0, 60, 'step', this); } }
    }
    s_hang(dt, rdt, L) { // hanging outside the glass: can aim and fire through it
      this.vx = this.vy = 0; this.x = this.rap.land.x + Math.sin(this.st * 1.3) * 2; this.y = this.rap.land.y + Math.cos(this.st * .9) * 1.5; this.noiseR = 0;
      this.aimAndFire(dt, rdt, L);
      if (I.pressed.action) this.startBreach();
      else if (I.pressed.roll || (I.move.mag > .8 && Math.cos(Math.atan2(I.move.y, I.move.x) - this.rap.dir) > .7 && this.st > .5)) this.startClimb(this.rap);
    }
    startBreach() {
      const a = this.rap; this.state = 'breach'; this.st = 0; this.vaulting = true; HP.audio.play('whoosh', this.x, this.y, .9);
      this.br = { x0: this.x, y0: this.y, x1: a.breach.x, y1: a.breach.y, broke: false };
    }
    s_breach(dt, rdt, L) {
      const b = this.br, D = .5, k = Math.min(1, this.st / D);
      // swing out (anticipation), crash in (stretch), land (squash) in slow motion
      const e = k < .3 ? -HP.ease.outQuad(k / .3) * .25 : -0.25 + HP.ease.inQuad((k - .3) / .7) * 1.25;
      this.x = HP.lerp(b.x0, b.x1, e); this.y = HP.lerp(b.y0, b.y1, e); this.ang = this.rap.dir + Math.PI; this.z = Math.sin(k * Math.PI) * 10; this.an.sq.x = k > .3 ? 1.2 : .9;
      if (!b.broke && k > .55) {
        b.broke = true; const [gx, gy] = this.rap.glass; if (L.P(gx, gy).glass) { L.set(gx, gy, 'b'); G.onTileChange(L, gx, gy); }
        const cx = (gx + .5) * T, cy = (gy + .5) * T; F.glassBreak(cx, cy, this.ang, 0); F.glassBreak(cx, cy, this.ang + .4, 0); HP.audio.play('glass', cx, cy, 1); F.addShake(9); F.slowmo(.22, 1.5); F.zoomPunch = .12; F.flash = .25;
        G.noise(cx, cy, 0, 420, 'glass', this); this.invuln = 1.0; this.focus = Math.min(100, this.focus + 20); HP.ui.banner('BREACH', '', '#cfe8ff', .9);
        for (const en of G.enemies) if (!en.dead && en.level === 0 && HP.dist(en.x, en.y, cx, cy) < 260 && L.los(cx, cy, en.x, en.y)) en.stagger(1.4, this.ang);
      }
      if (k >= 1) { this.state = 'normal'; this.vaulting = false; this.z = 0; this.an.sq.x = .72; this.an.land = 1; F.dust(this.x, this.y, 0, 8); this.stance = 'crouch'; }
    }
    startClimb(a) { this.state = 'climb'; this.st = 0; this.rap = a; this.vaulting = true; this.from = { x: this.x, y: this.y }; HP.audio.play('rope', this.x, this.y, .7); this.leaveCover(); this.stance = 'stand'; }
    s_climb(dt) {
      const a = this.rap, D = 1.5, k = Math.min(1, this.st / D); const top = { x: a.x - Math.cos(a.dir) * 40, y: a.y - Math.sin(a.dir) * 40 };
      const edgeX = a.x + Math.cos(a.dir) * 30, edgeY = a.y + Math.sin(a.dir) * 30; this.ang = a.dir + Math.PI; this.vx = this.vy = 0;
      if (k < .7) { const e = HP.ease.inOut(k / .7); this.x = HP.lerp(this.from.x, edgeX, e); this.y = HP.lerp(this.from.y, edgeY, e); this.fall = e; if (e > .6 && this.level !== 1) { this.level = 1; } }
      else { const e = HP.ease.inOut((k - .7) / .3); this.fall = 0; this.level = 1; this.x = HP.lerp(edgeX, top.x, e); this.y = HP.lerp(edgeY, top.y, e); this.z = Math.sin(e * Math.PI) * 14; }
      if (k >= 1) { this.state = 'normal'; this.vaulting = false; this.z = 0; this.an.sq.x = .82; }
    }
    s_stairs(dt) { // level transition with a short fade
      const k = this.st / .7; HP.ui.fade = Math.sin(Math.min(1, k) * Math.PI); this.vx = this.vy = 0;
      if (k > .5 && !this.stairsDone) { this.stairsDone = true; this.level = this.stairsTo.level; this.x = this.stairsTo.x; this.y = this.stairsTo.y + (this.stairsTo.passage ? 0 : 44); }
      if (k >= 1) { this.state = 'normal'; this.stairsDone = false; HP.ui.fade = 0; }
    }
    // ---------------- takedowns and gun-fu finishers ----------------
    // ---------------- human shield: grab him from behind, walk him, question him, put him down ----------------
    grab(e) { G.stats.combat = true; this.hostage = e; e.grabbed = true; e.held = true; e.vx = e.vy = 0; e.holdT = 18; e.flash = false; this.leaveCover(); this.dropDrag(); this.stance = 'stand'; this.focusOn && this.endFocus(false); HP.audio.play('takedown', this.x, this.y, .5); F.text(e.x, e.y - 40, 'GRABBED', '#9fe8b0', this.level); this.an.sq.x = .88; G.stats.grabs = (G.stats.grabs || 0) + 1; }
    releaseHostage(why) { const e = this.hostage; if (!e) return; this.hostage = null; e.held = false; e.grabbed = false; if (e.dead) return; e.stagger(1.3, this.ang); e.sus = 1; e.spot(); if (why) F.text(e.x, e.y - 40, why, '#ffd060', this.level); }
    interrogate(e = this.hostage) { if (!e || e.talked || e.dead) return; e.talked = true; G.intelT = 45; e.holdT = Math.max(e.holdT, 6); HP.audio.play('ui', null, null, .8, .8); F.text(e.x, e.y - 46, HP.pick(['"Okay! Okay! I\'ll talk!"', '"They\'re all over the floor!"', '"Don\'t! I\'ll tell you!"']), '#ffd060', this.level, true); HP.ui.banner('INTEL', 'Power and alarm switches marked. Patrol intel lasts 45 seconds.', '#ffd060', 2.2); HP.addXP(30, 'Interrogation'); }
    updateHostage(dt, L) {
      const e = this.hostage; if (!e) return; if (e.dead) { this.hostage = null; return; } if (this.state !== 'normal' || this.stance === 'prone' || e.level !== this.level) return this.releaseHostage('BROKE FREE');
      this.stance = 'stand'; e.x = this.x + Math.cos(this.ang) * 17; e.y = this.y + Math.sin(this.ang) * 17; e.ang = e.aim = this.ang; e.holdT -= dt; if (e.holdT <= 0) this.releaseHostage('BROKE FREE');
    }
    startTakedown(e, stealth, force) {
      G.stats.combat = true;
      this.state = 'takedown'; this.st = 0; this.victim = e; this.tdStealth = stealth; e.grabbed = true; e.vx = e.vy = 0; this.leaveCover(); this.dropDrag(); this.invuln = stealth ? .3 : 1.2; this.finCd = stealth ? .3 : 1.6;
      const L = G.levels[this.level], A0 = this.tdAng = Math.atan2(e.y - this.y, e.x - this.x), free = (x, y) => L.walkable(Math.floor(x / T), Math.floor(y / T)); this.stance = 'stand'; this.td = { x0: this.x, y0: this.y, hitDone: false }; this.tdN++;
      this.td.bodyOffset = Math.max(0, e.r - 13);
      if (stealth) { // alternate the choke with the knee-stamp when he has room to fall forwards
        this.tdVar = force || (this.tdN % 2 === 0 && free(e.x + Math.cos(e.ang) * 44, e.y + Math.sin(e.ang) * 44) ? 'knee' : 'choke'); this.tdD = (this.tdVar === 'knee' ? .82 : .7) * HP.M.tdSpeed * (G.time - (this.lastTd || -99) < 7 ? HP.M.chainTd : 1); this.lastTd = G.time; HP.audio.play('takedown', this.x, this.y, .5); F.slowmo(.72, this.tdD + .15);
        const offset = (this.tdVar === 'choke' ? 20 : 30) + this.td.bodyOffset;
        this.td.contactAngle = e.ang;
        for (const angle of [e.ang, e.ang + .45, e.ang - .45, e.ang + .85, e.ang - .85, A0]) {
          if (pairPath(L, this, this.x, this.y, e.x - Math.cos(angle)*offset, e.y - Math.sin(angle)*offset) === 1) {
            this.td.contactAngle = angle; break;
          }
        }
      } else {
        const reach = 26 + this.td.bodyOffset, px = e.x - Math.cos(A0) * reach, py = e.y - Math.sin(A0) * reach; let dir = 0; for (const d of (this.tdN % 2 ? [1, -1] : [-1, 1])) {
          if (dir || pairPath(L, this, this.x, this.y, px, py) < 1) continue;
          let x = e.x, y = e.y, clear = true;
          for (let i = 1; i <= 8; i++) {
            const angle = A0 + d * 2.3 * i/8, nx = px + Math.cos(angle)*reach, ny = py + Math.sin(angle)*reach;
            if (pairPath(L, e, x, y, nx, ny) < 1) { clear = false; break; }
            x = nx; y = ny;
          }
          if (clear) dir = d;
        }
        this.tdVar = dir && this.tdN % 2 === 0 && !e.def.frontArmor && !e.def.shield && free(px, py) ? 'throw' : 'shot'; this.tdD = this.tdVar === 'throw' ? .98 : .62; this.td.px = px; this.td.py = py; this.td.dir = dir; this.td.a0 = A0;
        HP.audio.play('punch', this.x, this.y, 1); F.slowmo(.3, this.tdD + .3); F.zoomPunch = .1;
      }
    }
    tdFrame() { // [hero anim, hero frame, victim anim, victim frame] for this instant: both sprites are driven off one clock so the bodies stay locked together
      // frames may be half steps: the in-between pose is shown for the last stretch of each hold, so a move snaps key to key through a drawn arc
      const k = Math.min(.999, this.st / this.tdD), v = this.tdVar, at = (ts) => { let i = 0; while (i < ts.length && k >= ts[i]) i++; if (i < ts.length) { const a = i ? ts[i - 1] : 0; if ((k - a) / (ts[i] - a) > .62) return i + .5; } return i; }, lin = (n) => Math.floor(k * n * 2) / 2;
      if (v === 'choke') return ['f_takedown', lin(6), 'f_choked', lin(5)];
      if (v === 'knee') return ['f_tdknee', at([.1, .26, .46, .66, .84]), 'f_kneel', at([.1, .26, .48, .7, .86])];
      if (v === 'throw') return ['f_throw', at([.2, .32, .54, .72, .83]), 'f_thrown', at([.3, .42, .54, .7])];
      return ['f_melee', lin(5), k < .66 ? 'f_hit' : 'f_death', k < .4 ? 0 : k < .66 ? 1 : Math.min(1, Math.floor((k - .66) / .34 * 4) / 2)];
    }
    tdShot(e, pose) {
      const w = this.w, m = this.muzzlePos(), a = this.tdAng; F.stop(.07); F.kickCam(a, 7); F.addShake(5);
      if (w.ammo > 0) { w.ammo--; G.stats.shots++; F.muzzle(pose ? e.x : m.x, pose ? e.y : m.y, this.ang, this.level, w); HP.audio.play(w.snd, m.x, m.y, 1); G.noise(m.x, m.y, this.level, w.noise * .8, 'shot', this); this.an.recoil.v -= 140; } else HP.audio.play('punch', e.x, e.y, 1);
      F.blood(e.x, e.y, a, this.level, 3); F.addShake(9); F.flash = .2; F.kickCam(a, 8);
      e.kill({ ang: a, finisher: true, force: pose ? 0 : 420, pose }); if (pose) { e.vx = e.vy = 0; e.spinV = 0; }
      w.reserve += w.mag; F.text(this.x, this.y - 46, 'TOOK HIS MAG', '#cfd8e2', this.level);
      G.stats.finishers++; this.focus = Math.min(100, this.focus + 18); F.text(e.x, e.y - 34, pose ? HP.pick(['THROWN', 'GROUNDED', 'PUT DOWN']) : HP.pick(['FINISHER', 'GUN-FU', 'EXECUTED', 'CLOSE CONTACT']), '#ffcf70', this.level, true); HP.addXP(30, 'Finisher');
    }
    s_takedown(dt, rdt, L) {
      const e = this.victim, v = this.tdVar, k = Math.min(1, this.st / this.tdD), td = this.td; this.vx = this.vy = 0;
      if (v === 'choke' || v === 'knee') { // behind him: choke him out, or stamp the knee, haul him down and hammer the neck
        e.ang = e.aim = HP.turnTo(e.ang, td.contactAngle, dt*12);
        const off = (v === 'choke' ? 20 : 30) + td.bodyOffset, bx = e.x - Math.cos(e.ang) * off, by = e.y - Math.sin(e.ang) * off, m = HP.ease.outCubic(Math.min(1, k / .22)); moveInPair(L, this, HP.lerp(td.x0, bx, m), HP.lerp(td.y0, by, m)); this.ang = HP.turnTo(this.ang, e.ang, dt * 16);
        if (v === 'choke') { e.shakeX = Math.sin(this.st * 60) * 2 * (1 - k); if (k > .2 && !td.a) { td.a = 1; e.sq = .84; this.an.sq.x = .9; F.addShake(2); } if (k > .86 && !td.b) { td.b = 1; F.stop(.04); F.dust(e.x, e.y, this.level, 3); F.addShake(3); } }
        else {
          if (k > .1 && !td.a) { td.a = 1; HP.audio.play('punch', e.x, e.y, .45, 1.35); F.addShake(3); e.sq = .8; e.an.hurt = .1; F.hitFx(e.x, e.y, e.ang, this.level, .7); }
          if (k > .68 && !td.b) { td.b = 1; HP.audio.play('punch', e.x, e.y, .7, .8); F.addShake(5); F.stop(.06); e.an.hurt = .12; F.hitFx(e.x + Math.cos(e.ang) * 14, e.y + Math.sin(e.ang) * 14, e.ang, this.level, 1.1); G.noise(e.x, e.y, this.level, 60, 'body', this); }
        }
        if (k >= 1) { e.shakeX = 0; e.kill({ silent: true, ang: e.ang + Math.PI, takedown: true, pose: v === 'choke' ? ['f_choked', 5] : ['f_kneel', 5] }); G.stats.takedowns++; this.focus = Math.min(100, this.focus + 25); this.state = 'normal'; F.text(e.x, e.y - 34, 'TAKEDOWN', '#9fe8b0', this.level); HP.addXP(40, 'Silent takedown'); }
      } else if (v === 'throw') { // step in, turn the hip through, put him on his back, one round into the floor
        const A = this.tdAng = td.a0 + td.dir * 2.3 * HP.ease.inOut(HP.clamp((k - .22) / .32, 0, 1));
        if (k < .2) { const m = HP.ease.outBack(k / .2); moveInPair(L, this, HP.lerp(td.x0, td.px, m), HP.lerp(td.y0, td.py, m)); }
        else { moveInPair(L, this, td.px, td.py); moveInPair(L, e, this.x + Math.cos(A) * (26 + td.bodyOffset), this.y + Math.sin(A) * (26 + td.bodyOffset)); e.ang = e.aim = A + Math.PI; }
        this.ang = HP.turnTo(this.ang, A, dt * 30);
        if (k > .2 && !td.a) { td.a = 1; HP.audio.play('whoosh', this.x, this.y, .8, .8); this.an.sq.x = .85; }
        if (k > .54 && !td.b) { td.b = 1; HP.audio.play('punch', e.x, e.y, 1, .7); F.addShake(10); F.stop(.09); e.an.hurt = .14; F.hitFx(e.x, e.y, A + Math.PI / 2, this.level, 1.5); F.ring(e.x, e.y, 54, '255,255,255', this.level, .28); F.dust(e.x, e.y, this.level, 6); G.noise(e.x, e.y, this.level, 170, 'body', this); }
        if (k > .83 && !td.shot) { td.shot = true; this.tdShot(e, ['f_thrown', 4]); }
        if (k >= 1) this.state = 'normal';
      } else { // gun-fu: strike (anticipation), shove, point-blank shot
        this.ang = HP.turnTo(this.ang, this.tdAng, dt * 20);
        if (k < .28) { const m = HP.ease.outBack(k / .28); moveInPair(L, this, HP.lerp(td.x0, e.x - Math.cos(this.tdAng) * (22 + td.bodyOffset), m), HP.lerp(td.y0, e.y - Math.sin(this.tdAng) * (22 + td.bodyOffset), m)); }
        if (k > .28 && !td.hitDone) { td.hitDone = true; HP.audio.play('punch', e.x, e.y, 1); F.addShake(7); F.stop(.07); e.sq = .6; moveInPair(L, e, e.x + Math.cos(this.tdAng) * 14, e.y + Math.sin(this.tdAng) * 14); e.spin = 1; F.ring(e.x, e.y, 46, '255,255,255', this.level, .25); }
        if (k > .7 && !td.shot) { td.shot = true; this.tdShot(e, null); }
        if (k >= 1) this.state = 'normal';
      }
    }
    // flashlight and laser give you away: a man caught in the beam, or who sees the dot land near him, comes looking
    gearTick(L) {
      const now = G.time; let dot = null;
      if (this.laserLive() && this.w.laser === 'laser') { const m = this.muzzlePos(), d = L.ray(m.x, m.y, this.ang, 620, (tx, ty) => L.blocksShot(tx, ty)); dot = { x: m.x + Math.cos(this.ang) * d, y: m.y + Math.sin(this.ang) * d, level: this.level }; }
      if (!this.torch && !dot) return;
      for (const e of G.enemies) {
        if (e.dead || e.level !== this.level || e.state === 'combat' || e.stag > 0 || now - (e.litAt || -9) < 3.5) continue; let pos = null;
        if (this.torch) { const d = HP.dist(this.x, this.y, e.x, e.y); if (d < HP.TORCH_R + 40 && d > 30 && Math.abs(HP.angDiff(this.ang, Math.atan2(e.y - this.y, e.x - this.x))) < HP.TORCH_A && L.los(this.x, this.y, e.x, e.y)) pos = { x: this.x, y: this.y, level: this.level }; }
        if (!pos && dot) { const d = HP.dist(dot.x, dot.y, e.x, e.y); if (d < 210 && d > 10 && Math.abs(HP.angDiff(e.aim, Math.atan2(dot.y - e.y, dot.x - e.x))) < e.def.fov && L.los(e.x, e.y, dot.x - Math.cos(this.ang) * 6, dot.y - Math.sin(this.ang) * 6)) pos = dot; }
        if (pos) { e.litAt = now; e.alertTo(pos, false); F.text(e.x, e.y - 40, pos === dot ? 'Laser?' : 'Light!', '#ffd060', this.level); }
      }
    }
    // ---------------- DEAD EYE: time crawls, you paint shots, then every one of them goes off in order ----------------
    tagCap() { return Math.min(this.w.ammo, 3 + HP.M.maxMarks); }
    get sprintK() { return HP.M.sprint; }
    onFocusButton() {
      if (this.execSeq) return;
      if (this.focusOn) { const n = (this.tags || []).length; this.focus = Math.min(100, this.focus + n * 5); F.text(this.x, this.y - 30, 'CANCELLED', '#889', this.level); return this.endFocus(false); }
      if (this.focus >= 15 && this.state !== 'dead') { this.focusOn = true; this.tags = []; HP.audio.play('focus', null, null, .8); F.zoomPunch = .06; if (this.w.ammo <= 0 && this.w.reserve > 0) { const w = this.w, take = Math.min(w.mag, w.reserve); w.ammo = take; w.reserve -= take; this.reloadT = 0; } }
      else F.text(this.x, this.y - 30, 'NO FOCUS', '#889', this.level);
    }
    // tap an enemy while time is slow: one more round with his name on it
    clearMark(e) {
      return !e.dead && e.level === this.level && G.levels[this.level].los(this.x, this.y, e.x, e.y);
    }
    tagEnemy(e) {
      if (!this.focusOn || this.execSeq || e.dead || e.type === 'dog') return false;
      if (!this.clearMark(e)) { F.text(this.x, this.y - 30, 'NO SIGHTLINE', '#ffcf70', this.level); return true; }
      if (this.tags.length >= this.tagCap()) { F.text(e.x, e.y - 44, this.w.ammo <= this.tags.length ? 'MAG EMPTY' : 'MAX TAGS', '#889', this.level); return true; }
      if (this.focus < 5) { F.text(e.x, e.y - 44, 'NO FOCUS', '#889', this.level); return true; }
      this.tags.push({ e, lastX:e.x, lastY:e.y, ox: HP.rand(-5, 5), oy: HP.rand(-6, 4) }); this.focus = Math.max(1, this.focus - 5); HP.audio.play('ui', null, null, .7, 1.4 + this.tags.length * .08); F.ring(e.x, e.y, 26, '255,70,50', this.level, .25); return true;
    }
    endFocus(fire) {
      if (!this.focusOn) return; this.focusOn = false; const t = (this.tags || []).filter(q => !q.e.dead); this.tags = [];
      if (fire && t.length) { this.execSeq = { list: t, i: 0, t: .1 }; this.leaveCover(); HP.audio.play('focus', null, null, .6, 1.5); }
    }
    updateExecute(rdt) {
      const q = this.execSeq; if (!q) return; F.slowmo(.22, .15); q.t -= rdt;
      const tg = q.list[q.i]; if (!tg || this.dead || this.state === 'dead') { this.execSeq = null; return; } const e = tg.e;
      if (this.w.ammo <= 0 || !this.clearMark(e)) { q.i++; return; }
      this.ang = HP.turnTo(this.ang, Math.atan2(e.y - this.y, e.x - this.x), rdt * 46);
      if (q.t <= 0) {
        const w = this.w, m = this.muzzlePos(); this.ang = Math.atan2(e.y - this.y, e.x - this.x); w.ammo--; G.stats.combat = true; G.stats.shots++; G.stats.hits++; this.an.fireAt = G.time;
        F.muzzle(m.x, m.y, this.ang, this.level, w); HP.audio.play(w.snd, m.x, m.y, 1); F.tracer(m.x, m.y, e.x + tg.ox, e.y + tg.oy, this.level, '255,240,210', 2.4); this.an.recoil.v -= 120; F.addShake(4); F.kickCam(this.ang, 5); G.noise(m.x, m.y, this.level, w.noise, 'shot', this);
        if (!e.dead) {
          let dmg = w.dmg * (w.pellets || 1) * (w.pellets ? 1.6 : 3) * HP.M.focusDmg; if (e.def.frontArmor || e.def.shield) dmg *= .6; if (e.state !== 'combat' && !(e.hostileT > 0)) dmg *= 1.5;
          F.blood(e.x, e.y, this.ang, this.level, 2); HP.ui.hitmarker(true, e.hp - dmg <= 0); e.hp -= dmg; e.an.hurt = .2;
          if (e.hp <= 0) { e.kill({ ang: this.ang, head: true, force: 260, loud: !w.suppressed, shot: 1, gunX: this.x, gunY: this.y }); HP.addXP(15, 'Dead Eye'); } else { e.stagger(.5, this.ang); F.text(e.x, e.y - 30, Math.round(dmg) + '', '#ffcf50', this.level); if (e.state !== 'combat') { e.sus = 1; e.spot(); } }
        }
        q.i++; q.t = Math.max(.07, .5 / Math.max(3, w.rof)); F.stop(.02);
      }
    }
    // ---------------- drag a body out of the light ----------------
    startDrag(e) { this.drag = e; this.leaveCover(); if (this.stance === 'prone') this.setStance('crouch'); HP.audio.play('roll', this.x, this.y, .3); }
    dropDrag() { if (!this.drag) return; const b = G.bodies.find(q => q.e === this.drag); if (b) { b.x = this.drag.x; b.y = this.drag.y; } this.drag = null; }
    updateDrag(dt, L) {
      const e = this.drag; if (!e) return; if (this.state !== 'normal' || this.firing || this.level !== e.level) return this.dropDrag();
      const a = Math.atan2(this.y - e.y, this.x - e.x), d = HP.dist(this.x, this.y, e.x, e.y); if (d > 90) return this.dropDrag();
      const grip = 25 + Math.max(0, e.r - 13);
      if (d > grip) { const pull = (d - grip) * Math.min(1, dt * 14);
        moveInPair(L, e, e.x + Math.cos(a) * pull, e.y + Math.sin(a) * pull);
        e.deadAng = HP.turnTo(e.deadAng, a, dt * 5);
        if (e.pose) e.tdFace = HP.turnTo(e.tdFace, a, dt * 5); const b = G.bodies.find(q => q.e === e); if (b) { b.x = e.x; b.y = e.y; } if (Math.random() < dt * 9 && !e.noBlood) HP.decal(this.level, c => { c.fillStyle = 'rgba(70,3,8,.12)'; c.fillRect(e.x - 2, e.y - 2, 4, 4); }); }
    }
    // ---------------- context action ----------------
    // A modest bias keeps the displayed object selected through small thumb movements.
    actScore(point, target, previous) {
      const d = HP.dist(this.x, this.y, point.x, point.y);
      const angle = Math.atan2(point.y - this.y, point.x - this.x);
      return d + 12 * Math.abs(HP.angDiff(this.ang, angle)) - (target === previous ? 12 : 0);
    }
    bodyAction(kind, range) {
      let best = Infinity, chosen = null;
      for (const b of G.bodies) {
        const e = b.e;
        if (!e || e.level !== this.level) continue;
        const searchable = e.loot && !e.looted;
        if (kind === 'loot' ? !searchable : searchable && this.stance !== 'crouch') continue;
        const previous = this.ctx?.kind === kind ? this.ctx.e : null;
        if (HP.dist(this.x, this.y, e.x, e.y) >= range + (previous === e ? 4 : 0)) continue;
        const score = this.actScore(e, e, previous);
        if (score < best) { chosen = e; best = score; }
      }
      return chosen && {kind, label: kind === 'loot' ? 'SEARCH' : 'DRAG', e: chosen};
    }
    context() {
      const L = G.levels[this.level]; let c = null, low = null; this.ctxEnemy = null;
      if (this.state === 'hang') c = { label: 'BREACH', kind: 'breach' };
      else if (this.state !== 'normal') c = null;
      else {
        if (!c) { const o = G.objective(); if (o && o.kind === 'pickup' && o.level === this.level && HP.dist(this.x, this.y, o.x, o.y) < 60) { const D = G.dir; if (o.lock && D && !D.unlocked[o.id]) c = this.keycard ? { label: 'UNLOCK', kind: 'unlock', o } : { label: D.hack ? 'HACKING' : 'HACK', kind: 'hack', o }; else c = { label: o.verb || 'GRAB', kind: 'grab', o }; } }
        if (!c && G.power.gen && !G.power.gen.dead && G.power.gen.level === this.level && HP.dist(this.x, this.y, G.power.gen.x, G.power.gen.y) < 62) c = { label: 'SABOTAGE', kind: 'gen' };
        if (!c) {
          let best = Infinity;
          for (const pn of G.panels) if (!pn.dead && pn.level === this.level && HP.dist(this.x, this.y, pn.x, pn.y) < 60 + (this.ctx?.pn === pn ? 4 : 0)) {
            const score = this.actScore(pn, pn, this.ctx?.pn);
            if (score < best) { best = score; c = { label: 'CUT ALARM', kind: 'panel', pn }; }
          }
        }
        if (!c && G.secPower()) for (const cm of G.cams) if (!cm.dead && cm.loop <= 0 && cm.level === this.level && !cm.sees && HP.dist(this.x, this.y, cm.x, cm.y) < 64) { c = { label: 'LOOP CAM', kind: 'cam', cm }; break; }
        if (!c) for (const b of G.power.boxes) if (b.level === this.level && G.power.on && HP.dist(this.x, this.y, b.sx, b.sy) < 58) { c = { label: 'CUT POWER', kind: 'power', b }; break; }
        if (!c) for (const a of G.anchors) {
          if (this.level === 1 && HP.dist(this.x, this.y, a.x, a.y) < 78) { c = { label: 'RAPPEL', kind: 'rappel', a }; break; }
          if (this.level === 0 && a.used && !a.hang && HP.dist(this.x, this.y, a.land.x, a.land.y) < 50) { c = { label: 'CLIMB', kind: 'climb', a }; break; }
        }
        if (!c) {
          let best = Infinity;
          for (const k of G.mission.links) for (const [from, to] of [[k.a, k.b], [k.b, k.a]]) {
            if (from.level !== this.level || HP.dist(this.x, this.y, from.x, from.y) >= 60 + (this.ctx?.to === to ? 4 : 0)) continue;
            const score = this.actScore(from, to, this.ctx?.to);
            if (score < best) { best = score; c = { label: k.passage ? k.name : (k.name || 'STAIRS') + (to.level > this.level ? ' UP' : ' DOWN'), kind: 'stairs', to, sub: to.level !== this.level ? 'TO ' + ((G.mission.levelNames || [])[to.level] || 'FLOOR ' + (to.level + 1)) : null }; }
          }
        }
        if (!c && this.stance !== 'crouch') c = this.bodyAction('loot', 50);
        if (this.hostage) c = { label: this.hostage.talked ? 'RELEASE' : 'INTERROGATE', kind: 'hostage' };
        else if (!c && this.grabE && (!HP.pace || HP.pace.can('grab')) && !this.grabE.gdSurr && !this.grabE.dead && !this.grabE.grabbed && G.time - this.grabAt < .12 && this.state === 'normal') c = { label: 'GRAB', kind: 'seize', e: this.grabE };
        else if (this.drag) c = { label: HP.dropLabel ? HP.dropLabel(this) : 'DROP', kind: 'drop' };
        if (!c && !this.drag) for (const e of G.enemies) {
          if (e.gdSurr && !e.dead && !e.talked && e.level === this.level && HP.dist(this.x, this.y, e.x, e.y) < 56 && L.los(this.x, this.y, e.x, e.y)) {
            c = { label: 'INTERROGATE', kind: 'question', e }; break;
          }
        }
        if (!c && this.stance !== 'prone') c = this.bodyAction('drag', 46);
        if (!c) for (const p of G.pickups) if (p.kind === 'weapon' && p.level === this.level && HP.dist(this.x, this.y, p.x, p.y) < 44) { const sm = this.weapons.some(x => x && p.data && x.id === p.data.id); c = { label: sm ? 'TAKE AMMO' : this.weapons[1] ? 'SWAP GUN' : 'TAKE GUN', kind: 'take', p }; break; }
        // A light switch is the lowest-ranked ACT: it is held aside here and only shown (main.js, after every
        // contract's own prompts have had their turn) when nothing but a vault competes for the button.
        if (!c && G.power.on) {
          const sw = G.roomSwitches?.find(q => q.level === this.level && HP.dist(q.x, q.y, this.x, this.y) < 42 && q.lamps.some(l => !l.broken));
          if (sw) low = { kind: 'switch', label: sw.off ? 'LIGHTS ON' : 'LIGHTS OFF', sw };
        }
        if (!c && this.stance !== 'prone') { const v = this.findVault(I.move.mag > .3 ? Math.atan2(I.move.y, I.move.x) : this.ang); if (v) c = { label: v.climb ? 'CLIMB' : 'VAULT', kind: 'vault', v }; }
      }
      this.ctx = c; this.lowCtx = low;
      if (this.hostage && !this.hostage.dead && this.state === 'normal') {
        this.meleeCtx = { kind: 'knockout', label: 'KNOCK OUT', e: this.hostage };
        return;
      }
      // melee target: nearest man in reach, roughly in front
      let be = null, bs = 1e9, bdist = 0; this.meleeCtx = null;
      if (this.state === 'normal') for (const e of G.enemies) { if (e.dead || e.level !== this.level || e.grabbed) continue; const d = HP.dist(this.x, this.y, e.x, e.y); if (d > 90) continue; const da = Math.abs(HP.angDiff(this.ang, Math.atan2(e.y - this.y, e.x - this.x))); if (da > 2 && d > 44) continue; if (!L.los(this.x, this.y, e.x, e.y)) continue; const sc = d + da * 22 - (this.victim === e ? 5 : 0); if (sc < bs) { bs = sc; be = e; bdist = d; } }
      if (be) {
        const calm = be.state === 'idle' || be.state === 'patrol' || be.state === 'return'; const behind = Math.cos(HP.angDiff(be.ang, Math.atan2(be.y - this.y, be.x - this.x))) > (calm ? -.05 : .35);
        if (behind && bdist < 60 && be.def.takedown !== false && be.stag <= 0) { this.meleeCtx = { kind: 'takedown', e: be, label: 'TAKEDOWN' }; this.grabE = be; this.grabAt = G.time; }
        else if (this.finCd <= 0 && (!HP.pace || HP.pace.can('fin')) && (be.stag > 0 || be.blind > 0 || be.hp < be.maxHp * (be.def.finishAt || .45)) && !(be.def.frontArmor && be.hp > be.maxHp * Math.min(.4, be.def.finishAt || .4))) this.meleeCtx = { kind: 'finish', e: be, label: 'FINISH' };
        else this.meleeCtx = { kind: 'strike', e: be, label: 'STRIKE' };
        this.ctxEnemy = be;
      }
    }
    doAction() {
      const c = this.lowShown && this.lowCtx && (!this.ctx || this.ctx.kind === 'vault') ? this.lowCtx : this.ctx; if (!c) return;
      if (c.kind === 'switch') G.setRoomLight(c.sw, c.sw.off);
      else if (c.kind === 'power') { G.cutPower(this, c.b); this.an.sq.x = .9; }
      else if (c.kind === 'drop') this.dropDrag(true);
      else if (c.kind === 'unlock') { G.dir.unlocked[c.o.id] = 1; F.text(c.o.x, c.o.y - 34, 'KEYCARD ACCEPTED', '#7fe0a0', this.level, true); HP.audio.play('loot_rare'); }
      else if (c.kind === 'hack') { if (!G.dir.hack) { G.dir.hack = { o: c.o, t: 0 }; F.text(c.o.x, c.o.y - 34, 'HACKING: STAY CLOSE', '#8fd0ff', this.level, true); } }
      else if (c.kind === 'question') this.interrogate(c.e);
      else if (c.kind === 'seize') this.grab(c.e);
      else if (c.kind === 'hostage') { if (this.hostage.talked) this.releaseHostage('LET GO'); else this.interrogate(); }
      else if (c.kind === 'drag') this.startDrag(c.e);
      else if (c.kind === 'gen') { G.killGen(this); this.an.sq.x = .9; }
      else if (c.kind === 'panel') { G.cutPanel(c.pn, this); this.an.sq.x = .9; }
      else if (c.kind === 'cam') { G.loopCam(c.cm); this.an.sq.x = .92; }
      else if (c.kind === 'loot') this.lootBody(c.e);
      else if (c.kind === 'rappel') this.startRappel(c.a);
      else if (c.kind === 'climb') this.startClimb(c.a);
      else if (c.kind === 'stairs') { this.state = 'stairs'; this.st = 0; this.stairsTo = c.to; HP.audio.play('door', this.x, this.y, .6); }
      else if (c.kind === 'take') this.takeWeapon(c.p);
      else if (c.kind === 'grab') { G.obj[c.o.id].done = true; HP.audio.play('loot_rare'); HP.ui.banner(c.o.label + ' SECURED', ((G.objective() || {}).text || ''), '#ffcf70'); HP.addXP(150, 'Objective'); F.ring(c.o.x, c.o.y, 90, '255,207,112', this.level, .6); }
      else if (c.kind === 'vault') this.startVault(c.v);
    }
    takeWeapon(p) {
      const w = this.tune(p.data); const same = this.weapons.findIndex(x => x && x.id === w.id);
      if (same >= 0 && this.weapons[same].rar >= w.rar) { this.weapons[same].reserve += w.mag * 2; } // scavenge ammo
      else if (same >= 0) { this.weapons[same] = w; this.wi = same; }
      else if (!this.weapons[1]) { this.weapons[1] = w; this.wi = 1; }
      else { const old = this.weapons[this.wi]; this.weapons[this.wi] = w; G.pickups.push({ kind: 'weapon', level: this.level, x: this.x, y: this.y, data: old, t: 0, bob: 0, vx: HP.rand(-90, 90), vy: HP.rand(-90, 90) }); }
      G.pickups.splice(G.pickups.indexOf(p), 1); this.reloadT = 0;
      if (!w.stash && !w.lootCounted) { w.lootCounted = true; G.stats.loot++; }
      HP.audio.play(w.rar >= 2 ? 'loot_rare' : 'pickup'); F.text(this.x, this.y - 34, w.name.toUpperCase(), HP.RARITY[w.rar].c, this.level, true);
    }
    pickups(dt) {
      for (let i = G.pickups.length - 1; i >= 0; i--) {
        const p = G.pickups[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-5 * dt); p.vy *= Math.exp(-5 * dt); if (p.level !== this.level || p.kind === 'weapon' || this.dead) continue;
        const d = HP.dist(p.x, p.y, this.x, this.y);
        if (p.kind === 'medkit' && this.hp >= this.maxHp) continue;
        if (d < 80 && p.t > .5) { p.x += (this.x - p.x) * Math.min(1, dt * 9); p.y += (this.y - p.y) * Math.min(1, dt * 9); } // magnet (arcs in)
        if (d < 20 && p.t > .4) {
          if (p.kind === 'ammo') { for (const w of this.weapons) if (w) w.reserve += w.mag; F.text(this.x, this.y - 30, '+AMMO', '#ffd98a', this.level); }
          else if (p.kind === 'medkit') { this.hp = Math.min(this.maxHp, this.hp + 45 + HP.M.medBonus); F.text(this.x, this.y - 30, '+45', '#7fe0a0', this.level); }
          else if (p.kind === 'util') { this.util[p.data] = Math.min(HP.M.utilCap, this.util[p.data] + 1); F.text(this.x, this.y - 30, '+' + HP.UTIL[p.data].name, '#ffd98a', this.level); if (this.util[this.utilSel] <= 0) this.utilSel = p.data; }
          else if (p.kind === 'coin') { this.coins += p.data; F.text(this.x, this.y - 30, '+' + p.data + ' GOLD', '#ffcf40', this.level); HP.audio.play('coin', null, null, .5); }
          if (p.kind !== 'coin') HP.audio.play('pickup', null, null, .7);
          G.pickups.splice(i, 1);
        }
      }
    }
    objectives() {
      const o = G.objective(); if (!o || G.done) return;
      if (o.kind === 'zone' && o.level === this.level && HP.dist(this.x, this.y, o.x, o.y) < o.r) { if (G.alarm.on && G.alarm.t < 45 && !G.raid && !G.mission.noSeal) { if (G.time - (this.sealAt || -9) > 2.5) { this.sealAt = G.time; F.text(this.x, this.y - 40, 'LOCKDOWN: EXFIL SEALED', '#ff5a40', this.level, true); } } else { G.obj[o.id].done = true; HP.endMission(true); } }
    }
    // ---------------- damage ----------------
    nearMiss() { F.chroma = Math.max(F.chroma, .5); }
    hit(b, hx, hy) {
      if (this.invuln > 0 || this.dead) return; let d = b.dmg * .27 * HP.M.resist * HP.M.dmgTaken; if (this.cover && this.peekT <= 0) d *= .5; if (this.stance === 'crouch') d *= .9;
      if (this.hostage && !this.hostage.dead && Math.abs(HP.angDiff(b.a + Math.PI, this.ang)) < 1.15) { const e = this.hostage; e.hp -= b.dmg * .6; e.an.hurt = .2; F.blood(e.x, e.y, b.a, this.level, 1); HP.audio.play('hit', e.x, e.y, .7); if (e.hp <= 0) { e.held = false; e.kill({ ang: b.a, force: 120 }); this.hostage = null; F.text(this.x, this.y - 40, 'SHIELD DOWN', '#ff9040', this.level); } return; }
      if (this.armor > 0) { const ab = Math.min(this.armor, d * .6); this.armor -= ab; d -= ab; if (this.armor <= 0) F.text(this.x, this.y - 40, 'ARMOR BROKEN', '#8fd0ff', this.level); }
      this.hp -= d; this.regenT = HP.M.regenDelay; if (this.hp > 0 && this.hp < 25 && this.trauma > 0) { this.trauma--; this.hp = Math.min(this.maxHp, this.hp + 50); F.text(this.x, this.y - 44, 'TRAUMA KIT +50', '#7fe0a0', this.level, true); HP.audio.play('loot_rare', null, null, .6); } this.an.hurt = .5; this.an.sq.x = .86; HP.ui.dmgFrom(b.a + Math.PI); F.addShake(5); F.vignette = 1; F.chroma = 1; F.blood(hx, hy, b.a, this.level, 1); HP.audio.play('hit', hx, hy, .9);
      G.stats.combo = 0; if (this.focusOn && this.hp < 25) this.endFocus(true);
      this.vx += Math.cos(b.a) * 60; this.vy += Math.sin(b.a) * 60;
      if (this.hp <= 0) this.die(b);
    }
    hurtMelee(d, ang) { G.stats.combat = true; if (this.invuln > 0 || this.dead) return; HP.ui.dmgFrom(ang + Math.PI); this.hp -= d; this.regenT = HP.M.regenDelay; this.an.hurt = .5; F.addShake(7); F.vignette = 1; HP.audio.play('punch', this.x, this.y, .9); this.vx += Math.cos(ang) * 200; this.vy += Math.sin(ang) * 200; if (this.hp <= 0) this.die({ a: ang, owner: null }); }
    die(b) {
      if (this.painkillers > 0 && this.lsN < HP.M.lastStands) { // LAST STAND: time crawls; drop someone to get back up
        this.lastStandUsed = true; this.lsN++; this.painkillers--; this.hp = 1; this.lastStand = 3.2; this.invuln = .4; this.stance = 'prone'; this.state = 'normal'; this.vaulting = false; this.leaveCover(); F.slowmo(.2, 3.2); HP.ui.banner('LAST STAND', 'Drop someone to get back up', '#ff5050', 2); HP.audio.play('heartbeat'); this.lsKills = G.stats.kills; return;
      }
      this.dead = true; this.hp = 0; this.state = 'dead'; this.vx = Math.cos(b.a) * 160; this.vy = Math.sin(b.a) * 160; this.deadAng = b.a; F.slowmo(.25, 1.6); F.addShake(10); HP.audio.play('bodyfall', this.x, this.y, 1);
      setTimeout(() => { if (G.player === this && this.dead && !G.done) HP.endMission(false); }, 1600);
    }
    // ------------------------------------------------------------------
    // RIG: shadow -> legs -> torso (recoil, breath) ; pose sprites for crouch/prone/roll
    draw(c) {
      const A = HP.anim, an = this.an, st = this.state, CH = 'hero', wk = this.w.up, tm = G.time, a = this.ang;
      let x = this.x + an.lean.x * .02, y = this.y + an.lean.y * .02 - this.z * .7; const sp = st === 'normal' ? (an.groundSpeed || 0) : Math.hypot(this.vx, this.vy);
      // cast shadow matches the pose and slides away from the body while airborne
      const so = this.shOff || [5, 7]; const sh = [so[0] + this.z * .3, so[1] + this.z * .9, this.noSh ? 0 : .42 * (1 - Math.min(.5, this.z * .012))];
      const o = { sq: an.sq.x, flash: an.hurt > 0 ? .3 + Math.sin(an.hurt * 60) * .22 : 0 };
      const put = (k, f, ang, px, py) => { if (!A.get(CH,k)) {
          const fallback=k.replace(wk,'pistol');
          k=A.get(CH,fallback)?fallback:k.startsWith('l_')?'l_stand':'u_pistol_low';
        }
        const layer = k.startsWith('l_') ? 'legsFacing' : 'bodyFacing';
        const facing = an[layer] = A.facing(ang, an[layer]);
        A.draw(c, CH, k, f, ang, px, py, { facing, shadow: sh, shadowOnly: true });
        return () => A.draw(c, CH, k, f, ang, px, py, {...o, facing}); };
      let full = null, f = 0, fa = a;
      if (st === 'dead') { full = 'f_death'; f = A.frame(CH, full, tm - (this.deadAt == null ? (this.deadAt = tm) : this.deadAt)); fa = (this.deadAng || 0) + Math.PI; o.sq = 1; }
      else if (st === 'roll') { full = 'f_roll'; f = Math.min(5, Math.floor(an.spin * 6)); fa = this.rollDir; }
      else if (st === 'dive') { const k = this.st / .62; full = 'f_' + wk + '_dive'; f = k < .12 ? 0 : k < .4 ? 1 : k < .68 ? 2 : k < .9 ? 3 : 4; }
      else if (st === 'breach') { const k = this.st / .5; full = 'f_' + wk + '_dive'; f = k < .3 ? 0 : k < .6 ? 1 : k < .85 ? 2 : 3; }
      else if (this.cover && this.cover.go && this.cover.far) { full = 'f_slide'; f = 1; fa = this.moveAng; }
      else if (st === 'slide') { const k = this.st / .5; full = 'f_slide'; f = k < .1 ? 0 : k < .2 ? .5 : k < .78 ? 1 : k < .88 ? 1.5 : 2; fa = this.rollDir; }
      else if (st === 'vault') { full = 'f_vault'; f = Math.min(4, Math.floor(this.st / this.vault.d * 10) / 2); }
      else if (st === 'rappel') { full = 'f_rappel'; f = A.frame(CH, full, this.st); }
      else if (st === 'hang') { full = 'f_hang'; f = A.frame(CH, full, this.st); }
      else if (st === 'climb') { full = 'f_climb'; f = A.frame(CH, full, this.st); }
      else if (st === 'takedown') { const q = this.tdFrame(); full = q[0]; f = q[1]; }
      else if (st === 'melee') { const mv = this.ml.mv; full = mv.k; f = Math.min(4, Math.floor(this.st / mv.D * 10) / 2); }
      else if (this.stance === 'prone') { const fired = tm - (an.fireAt == null ? -9 : an.fireAt); full = 'f_' + wk + (sp > 2 ? '_crawl' : fired < .1 ? '_pfire' : '_prone'); f = sp > 2 ? Math.floor((an.gait || 0) * 6) : fired < .1 ? Math.floor(fired * 20) : 0; }
      if (st === 'hang' || st === 'rappel' || st === 'climb') { const r = this.rap; c.save(); c.strokeStyle = '#101219'; c.lineWidth = 5; c.beginPath(); c.moveTo(r.x, r.y);
        const gripX = x + Math.cos(this.ang + .8)*8, gripY = y + Math.sin(this.ang + .8)*8;
        const sway = Math.sin(this.st * 8) * (st === 'hang' ? 1.8 : 3);
        c.quadraticCurveTo((r.x + gripX)/2 - Math.sin(r.dir)*sway, (r.y + gripY)/2 + Math.cos(r.dir)*sway, gripX, gripY); c.stroke();
        c.strokeStyle = '#a69a80'; c.lineWidth = 2.6; c.stroke(); c.setLineDash([2, 5]); c.lineDashOffset = st === 'climb' ? -this.st * 12 : st === 'rappel' ? this.st * 12 : 0; c.strokeStyle = '#e0d1b0'; c.lineWidth = 1.4; c.stroke(); c.restore(); }
      if (st === 'dive' && this.st < .60 && this.diveLand) {
        const land = this.diveLand, fade = Math.min(1, this.st * 10, (.62 - this.st) * 9);
        c.save(); c.translate(land.x, land.y); c.rotate(this.rollDir);
        c.strokeStyle = 'rgba(218,202,173,' + (.5*fade) + ')'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(-6,-6); c.lineTo(0,-6); c.lineTo(4,0); c.lineTo(0,6); c.lineTo(-6,6); c.stroke(); c.restore();
      }
      if (full && A.get(CH,full)) { put(full, f, fa, x, y)(); return; }
      const crouch = this.stance === 'crouch' && !(this.cover && this.cover.low && an.pop > .5), moving = sp > 2;
      // pop out of cover when firing
      if (this.cover && !this.cover.go) { const k = this.cover.home ? 0 : 3 + (this.cover.low ? an.pop * 3 : 0); x -= this.cover.nx * k; y -= this.cover.ny * k; }
      // legs follow the travel direction (walk cycle is distance-driven so feet do not slide); torso follows the aim
      const run = !crouch && (st === 'normal' ? an.runGait : sp > 175) && !!A.get(CH, 'l_run');
      let lk = crouch ? (moving ? 'l_cwalk' : 'l_cstand') : (moving ? (run ? 'l_run' : 'l_walk') : 'l_stand'), la = a, lf = 0;
      if (moving) {
        const legs = A.legs(a, this.moveAng, an.gait || 0, 8, an.steppingBack);
        la = legs.ang; lf = legs.f; an.steppingBack = legs.back;
      } else an.steppingBack = undefined;
      const pre = (crouch ? 'uc_' : 'u_') + wk + '_', fired = tm - (an.fireAt == null ? -9 : an.fireAt); let uk, uf;
      if (this.reloadT > 0) { uk = 'reload'; uf = Math.floor((1 - this.reloadT / this.w.reload) * 4); }
      else if (fired < .125) { uk = 'fire'; uf = Math.floor(fired * 24); }
      else if (this.target || (!I.touchAimMode && I.mouse.used) || ((I.touchAimMode || I.mode === 'twin') && I.aim.active) || fired < 1.5 || this.firing) { uk = 'aim'; uf = A.frame(CH, pre + 'aim', tm); }
      else if (run && this.sprinting) { uk = 'run'; uf = (lf >> 1) % 4; }
      else { uk = 'low'; uf = A.frame(CH, pre + 'low', tm); }
      if (this.drag) {
        const grip = Math.atan2(this.drag.y - this.y, this.drag.x - this.x);
        // over the shoulder: the hero's empty carry walk with the guard's own 'carried' clip on top (tools/b3d/char.py renders both from one pose)
        const cs = this.drag.spr; if (A.get(cs, 'carried') && A.get(CH, 'carry_e')) {
          if (an.carryOf !== this.drag) { an.carryOf = this.drag; an.carryAng = a; } if (moving) an.carryAng = this.moveAng;
          const cf = moving ? Math.floor(((((an.gait || 0) % 1) + 1) % 1) * 8) : 0, ca = an.carryAng, body = put('carry_e', cf, ca, x, y), facing = an.bodyFacing;
          // The grip trails differently on turns and against walls. Anchor the load
          // where releasing ACT will lay it down; only Wraith inherits his lean.
          const bx = this.drag.x, by = this.drag.y;
          A.draw(c, cs, 'carried', cf, ca, bx, by, { facing, shadow: sh, shadowOnly: true });
          body();
          A.draw(c, cs, 'carried', cf, ca, bx, by, { facing });
          return;
        }
        const legs = A.legs(grip, this.moveAng, an.gait || 0, 8);
        const lower = put(lk, moving ? legs.f : 0, moving ? legs.ang : grip, x, y);
        const upper = put('u_hold', 0, grip, x + Math.cos(grip)*3, y + Math.sin(grip)*3);
        lower(); upper(); return;
      }
      if (this.hostage) { const d1 = put(lk, lf, la, x, y), d2 = put('u_hold', fired < .125 ? 1 : 0, a, x, y); d1(); d2(); return; }
      const shift = moving ? A.shoulderShift(an.gait || 0, sp) * (crouch || uk === 'aim' || uk === 'fire' ? .45 : 1) : 0;
      const rc = an.recoil.x * .05, bx = x + Math.cos(a) * rc - Math.sin(la) * shift, by = y + Math.sin(a) * rc + Math.cos(la) * shift;
      const motion = an.balance;
      const loose = uk === 'low' || uk === 'run';
      const k = motion && motion.t === tm ? (crouch ? .52 : 1)*(loose ? 1 : .26) : 0;
      if (k && !moving) la = motion.feet;
      const d1 = put(lk, lf, la, x, y);
      const d2 = put(pre + uk, uf, a + (k && loose ? motion.yaw*k : 0),
        bx + (k ? motion.dx*k : 0), by + (k ? motion.dy*k : 0));
      d1(); d2();
      HP.wraith?.garment(c,this,bx,by,a,sp,k ? motion : null);
    }
    drawMuzzleGlow(c) { }
  }
  HP.Player = Player;
})();
