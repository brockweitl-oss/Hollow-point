// Gun feel and the loot economy. Loaded last: everything here wraps what the earlier files built.
// 1. HANDLING: one row per weapon (falls back to its kind). Camera kick, aim bloom and how it climbs under sustained fire,
//    how fast it settles, the lateral pattern, shot pitch and layered recorded clips, flash size, shell ejection and reload rhythm.
// 2. ECONOMY: contract fees by campaign tier, pocket and drop caps tied to the fee, and the price tables scaled to match.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, I = HP.input, AU = HP.audio, PP = HP.Player.prototype, P = HP.profile;
  if (!G || !F || !PP) return;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rand = (a, b) => a + Math.random() * (b - a);

  // ---------------- 1. handling ----------------
  // kick: camera kick per shot (px)   kickUp: growth per point of heat   shake   spring: sprite recoil impulse
  // bloom: aim bloom per shot   climb: extra bloom per point of heat (sustained fire)   rec: bloom recovery multiplier
  // pat/amp: lateral pattern (snap none, weave left-right, pull one side then back, jump random) in radians per point of heat
  // pitch/vol/layers: playback rate of the weapon's recorded clip plus [clip, rate, volume] layers under it (player only)
  // fbig: flash scale   eject: now | pump | bolt | keep | none   ejV: casing speed   vent: side flashes   linger: barrel smoke   trail: vapour
  // rel: mag | drum | shells | cylinder | belt | bolt | string
  const DEF = { fam: 'Sidearm', kick: 4, kickUp: 0, shake: 1.8, spring: 95, bloom: .32, climb: 0, rec: 1, pat: 'snap', amp: 0, pitch: 1, vol: 1, layers: [], fbig: null, eject: 'now', ejV: 1, vent: 0, linger: 0, trail: 0, rel: 'mag' };
  const row = o => Object.assign({}, DEF, o);
  const TABLE = {
    pistol: row({ fam: 'Suppressed pistol', kick: 2.4, shake: .7, spring: 95, bloom: .3, rec: 1.15 }),
    stiletto: row({ fam: 'Pocket pistol', kick: 1.5, shake: .4, spring: 60, bloom: .15, rec: 1.5, pitch: 1.28, vol: .8, ejV: 1.3 }),
    revolver: row({ fam: 'Revolver', kick: 9, shake: 3.6, spring: 190, bloom: .85, rec: .7, pat: 'jump', amp: .012, pitch: .82, layers: [['shot', .7, .5]], fbig: 1.5, eject: 'keep', linger: 2, trail: 1, rel: 'cylinder' }),
    smg: row({ fam: 'SMG', kick: 2.6, kickUp: .07, shake: 1.1, spring: 55, bloom: .29, climb: .15, rec: 1.05, pat: 'weave', amp: .006, ejV: 1.6 }),
    pdw: row({ fam: 'Suppressed PDW', kick: 1.6, kickUp: .05, shake: .5, spring: 45, bloom: .09, climb: .06, rec: 1.35, pat: 'weave', amp: .004, pitch: 1.18, vol: .85, ejV: 1.5 }),
    rifle: row({ fam: 'Carbine', kick: 4.2, kickUp: .08, shake: 2, spring: 100, bloom: .2, climb: .12, rec: 1, pat: 'pull', amp: .007, pitch: 1.06, fbig: 1.2, vent: 1 }),
    dmr: row({ fam: 'DMR', kick: 8, shake: 3, spring: 170, bloom: .6, rec: .8, pitch: .9, layers: [['shot', .62, .35]], fbig: 1.5, vent: 1, linger: 1, trail: 1 }),
    veil: row({ fam: 'Suppressed scout rifle', kick: 5, shake: 1.4, spring: 150, bloom: .5, rec: 1.55, pitch: .8, eject: 'bolt', linger: 1, trail: 1, rel: 'bolt' }),
    sniper: row({ fam: 'Bolt rifle', kick: 12, shake: 4.5, spring: 230, bloom: 1.1, rec: .55, pitch: .74, layers: [['shot_shotgun', .8, .4]], fbig: 2, eject: 'bolt', vent: 1, linger: 3, trail: 1, rel: 'bolt' }),
    lmg: row({ fam: 'LMG', kick: 3.4, kickUp: .1, shake: 2.2, spring: 80, bloom: .13, climb: .16, rec: .65, pat: 'weave', amp: .009, pitch: .9, layers: [['shot_smg', .72, .3]], fbig: 1.3, vent: 1, ejV: 1.4, rel: 'belt' }),
    shotgun: row({ fam: 'Pump shotgun', kick: 10, shake: 4.2, spring: 200, bloom: .65, rec: .75, pat: 'jump', amp: .014, layers: [['shot_rifle', .6, .3]], fbig: 1.6, eject: 'pump', linger: 2, rel: 'shells' }),
    auto12: row({ fam: 'Auto shotgun', kick: 6.5, kickUp: .08, shake: 3, spring: 140, bloom: .42, climb: .2, rec: .8, pat: 'pull', amp: .012, pitch: 1.12, vol: .9, fbig: 1.4, ejV: 1.2, rel: 'drum' }),
    crossbow: row({ fam: 'Crossbow', kick: 1, shake: .2, spring: 40, bloom: .1, rec: 2, pitch: .7, layers: [['whoosh', 1.6, .35]], fbig: 0, eject: 'none', rel: 'string' }),
  };
  const hOf = w => (w && (TABLE[w.id] || TABLE[w.kind])) || DEF;
  // reload cues: [fraction of the reload, clip, rate, volume]. `dry` plays only when the chamber was empty (the rack at the end).
  const REL = {
    mag: { cues: [[.55, 'door_latch', 1.5, .35]], dry: [.86, 'reload', 1.6, .3], drop: [2.6, '40,44,50'] },
    smgmag: { cues: [[.5, 'door_latch', 1.3, .4]], dry: [.85, 'reload', 1.45, .35], drop: [3, '40,44,50'] },
    riflemag: { cues: [[.3, 'shell', .7, .3], [.6, 'door_latch', 1.05, .5]], dry: [.86, 'reload', 1.2, .4], drop: [3.6, '46,48,52'] },
    drum: { cues: [[.25, 'shell', .5, .4], [.62, 'door_latch', .8, .55]], dry: [.88, 'reload', .9, .45], drop: [4.6, '34,36,40'] },
    cylinder: { cues: [[.12, 'shell', 1.1, .4], [.3, 'door_latch', 1.9, .22], [.4, 'door_latch', 1.95, .22], [.5, 'door_latch', 1.9, .22], [.6, 'door_latch', 2, .22], [.7, 'door_latch', 1.9, .22], [.8, 'door_latch', 1.95, .22], [.93, 'reload', 1.5, .35]], casings: 1 },
    belt: { cues: [[.15, 'door_latch', .7, .5], [.4, 'shell', .6, .35], [.7, 'door_latch', .9, .5]], dry: [.9, 'reload', .8, .45], drop: [5, '60,64,58'] },
    bolt: { cues: [[.35, 'shell', .7, .3], [.62, 'door_latch', 1, .5]], dry: [.86, 'door_latch', 1.3, .45], drop: [3.2, '46,48,52'] },
    string: { cues: [[.15, 'rope', 1.5, .4], [.85, 'door_latch', 1.7, .35]] },
    shells: { cues: [] },
  };
  const relOf = w => { const H = hOf(w); return REL[H.rel === 'mag' ? (w.kind === 'smg' ? 'smgmag' : w.kind === 'rifle' ? 'riflemag' : 'mag') : H.rel] || REL.mag; };
  const byShell = w => !!w && w.id === 'shotgun';   // player.js feeds this one a shell at a time
  const shellK = w => clamp((w.reload || 2.3) / HP.WEAPONS.shotgun.reload, .5, 1.3);   // reload skills and mods now reach the pump gun too
  const shellSide = (o, w, n, speed) => { for (let i = 0; i < n; i++) { const sa = o.ang + Math.PI / 2 + rand(-.35, .35), ss = rand(60, 120) * (speed || 1); F.p({ x: o.x + Math.cos(o.ang) * 16, y: o.y + Math.sin(o.ang) * 16, vx: Math.cos(sa) * ss, vy: Math.sin(sa) * ss, z: 10, vz: rand(80, 130), life: 1.1, size: w.shell || 2.2, color: w.shellColor || '214,170,80', layer: 1, kind: 'shell', level: o.level, rot: rand(0, 6), vr: rand(-20, 20), drag: 1.5 }); } };
  const later = [];   // pump and bolt cycles: the casing leaves when the action is worked, not when the shot breaks

  // --- the shot: bloom, heat, lateral pattern, pitch and layers ---
  function nextRecoil(owner, w) {
    const H = hOf(w), heat = Math.min(owner.gfHeat || 0, 12);
    const fresh = G.time - (owner.gfLast ?? -9) > 2.2 / w.rof + .15;
    const n = fresh ? 0 : (owner.gfN || 0) + 1;
    let side = 0, jitter = 0;
    if (n && !owner.focusOn && !owner.execSeq && !owner.shotLight) {
      if (H.pat === 'weave') side = Math.sin(n * 2.1);
      if (H.pat === 'pull') side = (owner.gfDir || 1) * (n < 7 ? Math.min(1, n / 4) : Math.cos((n - 7) * .9));
      if (H.pat === 'jump') jitter = 1;
    }
    const scale = H.amp * (H.pat === 'jump' ? 1 + heat : heat) * (w.bloomK || 1) *
      clamp(owner.shotSpreadScale(w), .3, 1.4);
    return { n, heat, side, jitter, scale };
  }
  function sightAngles(owner, w) {
    const recoil = nextRecoil(owner, w);
    const center = recoil.side * recoil.scale;
    const half = G.shotSpread(owner, w) + recoil.jitter * recoil.scale + (owner.blindFire ? .32 : 0);
    return { left: center - half, right: center + half };
  }
  let shotCtx = null;
  { const f0 = G.fire; G.fire = (owner, w, x, y, ang, dmgMul) => {
      const H = hOf(w), me = owner === G.player; let b0 = 0, heat = 0;
      if (me) {
        const recoil = nextRecoil(owner, w);
        b0 = owner.bloom || 0; heat = recoil.heat; owner.gfN = recoil.n;
        if (!recoil.n) owner.gfDir = Math.random() < .5 ? -1 : 1;
        owner.gfSide = recoil.jitter ? rand(-1, 1) : recoil.side;
        ang += owner.gfSide * recoil.scale;
      }
      shotCtx = { w, H, me };
      f0(owner, w, x, y, ang, dmgMul); shotCtx = null;
      if (me) { owner.bloom = Math.min(1.8, b0 + H.bloom * (1 + H.climb * heat) * (w.bloomK || 1)); owner.gfHeat = Math.min(12, heat + 1); owner.gfLast = G.time; owner.gfShotAng = ang; }
      if (H.eject === 'pump') later.push({ t: G.time + .3, o: owner, w, snd: ['reload', 1.75, .32] }); else if (H.eject === 'bolt') later.push({ t: G.time + .45, o: owner, w, snd: ['door_latch', 1.25, .4] });
      if (H.trail && me) { const cx = Math.cos(ang), cy = Math.sin(ang); for (let i = 1; i <= 5; i++) F.p({ x: x + cx * i * 42, y: y + cy * i * 42, vx: rand(-6, 6), vy: rand(-6, 6), life: rand(.25, .5), size: 2.4, color: '200,205,215', layer: 1, kind: 'smoke', level: owner.level, grow: 7, alpha: .1 }); }
    }; }
  { const ap0 = AU.play; AU.play = function (id, x, y, vol, rate) {
      const c = shotCtx; if (c && rate == null && id === c.w.snd) { shotCtx = null; const H = c.H, v = vol == null ? 1 : vol, s = ap0.call(AU, id, x, y, v * H.vol, H.pitch); if (c.me) for (const l of H.layers) ap0.call(AU, l[0], x, y, v * l[2], l[1]); return s; }
      return ap0.apply(AU, arguments); }; }
  // --- flash, smoke and casing layers ---
  { const mz0 = F.muzzle; F.muzzle = (x, y, ang, level, w) => {
      const H = hOf(w); if (!w) return mz0(x, y, ang, level, w);
      const cx = Math.cos(ang), cy = Math.sin(ang);
      if (H.fbig === 0) { F.p({ x, y, vx: cx * 40, vy: cy * 40, life: .3, size: 3, color: '170,170,180', layer: 1, kind: 'smoke', level, grow: 10, alpha: .12 }); return; }   // a string, not powder
      const v = Object.create(w); if (H.fbig) v.big = H.fbig;
      const n0 = F.parts.length; mz0(x, y, ang, level, v);
      const last = F.parts[F.parts.length - 1], shell = F.parts.length > n0 && last && last.kind === 'shell' ? last : null;
      if (shell) { if (H.eject !== 'now') F.parts.pop(); else if (H.ejV !== 1) { shell.vx *= H.ejV; shell.vy *= H.ejV; shell.vr *= H.ejV; } }
      if (!w.suppressed && H.vent) for (const s of [-1, 1]) F.flashes.push({ x: x - cx * 4, y: y - cy * 4, ang: ang + s * 1.2, t: 0, life: .04, size: 8 * (H.fbig || 1), level, wide: .7, seed: Math.random() * 9 });
      if (w.kind === 'shotgun') for (let i = 0; i < 5; i++) { const a = ang + rand(-.28, .28), s = rand(140, 320); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(.25, .5), size: rand(4, 7), color: '190,186,176', layer: 1, kind: 'smoke', level, grow: 26, alpha: .2, drag: 5 }); }
      for (let i = 0; i < H.linger; i++) F.p({ x: x + rand(-3, 3), y: y + rand(-3, 3), vx: cx * rand(4, 16), vy: cy * rand(4, 16) - 6, life: rand(.9, 1.5), size: rand(5, 8), color: '175,175,185', layer: 1, kind: 'smoke', level, grow: 14, alpha: .18 });
      if (w.suppressed) F.p({ x, y, vx: cx * 120, vy: cy * 120, life: .35, size: 3, color: '170,170,180', layer: 1, kind: 'smoke', level, grow: 12, alpha: .14, drag: 5 });
    }; }
  // --- camera kick, shake and the recoil spring: the family's own numbers replace the shared ones ---
  { const ts0 = PP.tryShoot; PP.tryShoot = function (tg, light) {
      const w = this.w, ok = ts0.call(this, tg, light); if (!ok || !w || !this.an) return ok;
      const H = hOf(w), big = w.big || 1, back = this.ang + Math.PI, k0 = big * (w.suppressed ? 2.2 : 4), heat = Math.min(this.gfHeat || 0, 8);
      F.kick.x -= Math.cos(back) * k0; F.kick.y -= Math.sin(back) * k0; F.shake = Math.max(0, F.shake - big * (w.suppressed ? .7 : 1.8)); this.an.recoil.v += big * (w.kind === 'smg' ? 55 : 95);
      F.kickCam(back + (this.gfSide || 0) * .6, H.kick * (1 + H.kickUp * heat)); F.addShake(H.shake); this.an.recoil.v -= H.spring;
      this.gfKick = H.kick * (1 + H.kickUp * heat);
      return ok; }; }
  // --- reload rhythm ---
  { const sr0 = PP.startReload; PP.startReload = function () {
      const busy = this.reloadT > 0; sr0.call(this); if (busy || !(this.reloadT > 0)) return;
      const w = this.w, R = relOf(w), shells = byShell(w);
      if (shells) this.reloadT *= shellK(w);
      this.gfRel = { w, T: this.reloadT, i: 0, dry: !this.chambered, shells, a0: w.ammo, done: false };
      if (R.drop) F.p({ x: this.x + Math.cos(this.ang) * 14, y: this.y + Math.sin(this.ang) * 14, vx: rand(-20, 20), vy: rand(-20, 20), z: 12, vz: 30, life: 1.1, size: R.drop[0], color: R.drop[1], layer: 1, kind: 'shell', level: this.level, rot: rand(0, 6), vr: rand(-8, 8), drag: 3 });
      if (R.casings) shellSide(this, w, Math.max(1, w.mag - w.ammo), .4);
    }; }
  { const u0 = PP.update; PP.update = function (dt, rdt) {
      const w = this.w, H = hOf(w), b0 = this.bloom || 0, a0 = w ? w.ammo : 0;
      // a shell in the hand can be dropped: FIRE breaks off a shell-by-shell reload as long as the tube holds a round
      if (w && this.reloadT > 0 && byShell(w) && w.ammo > 0 && (I.touchAimMode ? this.touchShotRequested(G.levels[this.level]) : I.held.fire) && !this.focusOn && !this.dead) { this.reloadT = 0; this.fireCd = Math.max(this.fireCd, .16); this.gfRel = null; AU.play('reload', this.x, this.y, .32, 1.75); }
      u0.call(this, dt, rdt);
      const b1 = this.bloom || 0; if (b1 < b0) this.bloom = Math.max(0, b0 - (b0 - b1) * H.rec);
      if (this.gfHeat > 0 && w) { const idle = G.time - (this.gfLast || 0) > 1.6 / w.rof; this.gfHeat = Math.max(0, this.gfHeat - (idle ? Math.max(6, w.rof * .9) : w.rof * .35) * dt); }
      const r = this.gfRel;
      if (r) {
        if (r.w !== this.w) this.gfRel = null;
        else if (r.shells) {
          if (w.ammo > a0) { F.text(this.x, this.y - 34, w.ammo + ' / ' + w.mag, '#9aa5b2', this.level); if (this.reloadT > 0) { this.reloadT *= shellK(w); r.T = this.reloadT; } }
          if (!(this.reloadT > 0)) { if (r.dry && w.ammo > r.a0) AU.play('reload', this.x, this.y, .4, 1.7); this.gfRel = null; }
        } else if (!(this.reloadT > 0)) { if (!r.done && this.state !== 'roll' && w.ammo > r.a0) { const R = relOf(w); if (r.dry && R.dry) AU.play(R.dry[1], this.x, this.y, R.dry[3], R.dry[2]); } this.gfRel = null; }
        else { const R = relOf(w), k = 1 - this.reloadT / r.T; while (r.i < R.cues.length && k >= R.cues[r.i][0]) { const c = R.cues[r.i++]; AU.play(c[1], this.x, this.y, c[3], c[2]); } if (r.dry && R.dry && !r.done && k >= R.dry[0]) { r.done = true; AU.play(R.dry[1], this.x, this.y, R.dry[3], R.dry[2]); } }
      }
      for (let i = later.length - 1; i >= 0; i--) { const q = later[i]; if (G.time < q.t && q.t - G.time < 2) continue; later.splice(i, 1); const o = q.o; if (!o || o.dead || G.time - q.t > .5) continue; shellSide(o, q.w, 1, 1); AU.play(q.snd[0], o.x, o.y, q.snd[2], q.snd[1]); }
    }; }
  { const st0 = G.start; G.start = m => { later.length = 0; shotCtx = null; return st0(m); }; }

  // --- the handling line shown wherever two guns are compared ---
  const reloadTime = w => byShell(w) ? (.48 + .42 * Math.max(0, w.mag - 1)) * shellK(w) : w.reload;
  const scores = w => { const H = hOf(w);
    return { control: clamp(1 - (H.kick / 12 * .55 + H.climb / .2 * .3 + (1 / H.rec - .5) / 1.5 * .15) + (w.bloomK && w.bloomK < 1 ? .08 : 0), .06, 1), reload: clamp(1 - (reloadTime(w) - .8) / 3.6, .06, 1), noise: clamp(w.noise / 900, .04, 1) }; };
  const RELTAG = { mag: 'MAG', drum: 'DRUM', shells: 'SHELLS', cylinder: 'CYLINDER', belt: 'BELT', bolt: 'BOLT', string: 'BOLT' };
  const bar = (v, col) => `<span class="gf-b"><span style="width:${Math.round(v * 100)}%;background:${col}"></span></span>`;
  HP.handlingLine = w => { try { const s = scores(w), H = hOf(w); return `<span class="gf-hl" title="${H.fam}"><span>CONTROL${bar(s.control, '#8fd0ff')}</span><span>RELOAD${bar(s.reload, '#7fd0a0')}<span class="gf-t">${RELTAG[H.rel] || 'MAG'}</span></span><span>NOISE${bar(s.noise, '#ff9a6a')}</span></span>`; } catch (e) { return ''; } };
  {
    const style = document.createElement('style');
    style.textContent = `
      #sf-body .sf-card .gf-hl {
        display: grid; gap: 2px; margin-top: 5px; color: #b5c2cc;
        font: 10px/1.35 ui-monospace, Consolas, monospace; letter-spacing: 0; text-transform: uppercase;
      }
      .sf-card .gf-hl > span {
        display: grid; grid-template-columns: 7ch minmax(16px, 1fr) 8ch;
        align-items: center; column-gap: 4px;
      }
      .gf-hl .gf-b { height: 5px; background: rgba(255,255,255,.17); }
      .gf-hl .gf-b > span { display: block; height: 100%; }
      .gf-hl .gf-t { color: #d0d9df; }
      @media (orientation: portrait) and (max-width: 480px) {
        #scr-safe #sf-body[data-tab=armory] {
          grid-template-columns: minmax(0, 1fr);
          grid-template-rows: minmax(100px, 34%) minmax(0, 1fr);
        }
        #sf-body[data-tab=armory] .pz-list .sf-arm {
          grid-template-columns: repeat(auto-fit, minmax(min(145px, 100%), 1fr));
        }
        #sf-body .pz-chips { grid-template-columns: repeat(auto-fit, minmax(50px, 1fr)); }
        #sf-body .pz-slot button { flex: 1 1 78px; overflow-wrap: normal; }
      }
    `;
    document.head.appendChild(style);
  }
  HP.gunfeel = { TABLE, of: hOf, scores, reloadTime, byShell, sightAngles };

  // ---------------- 2. economy ----------------
  // One yardstick: the contract's base fee. Pockets, drops and prices are all set against it.
  const tier = () => clamp(G.tier || 0, 0, 12);
  const E = HP.ECON = {
    feeBase: t => 1000 + 125 * clamp(t || 0, 0, 12),
    vipBonus: t => 150 + 25 * clamp(t || 0, 0, 12),
    stealth(S, route, raid, alarmOn) {
      if (raid || alarmOn || S.alarms || S.fought || route?.fight > 3)
        return {key:'loud', rate:.50, reason:raid ? 'Siege contract.' : S.alarms || alarmOn ? 'An alarm was raised during the contract.' : 'An open firefight broke out during the contract.'};
      if (S.foundDead || S.bodyDiscovered && !S.foundKO)
        return {key:'loud', rate:.60, reason:S.foundDead ? 'A dead body was discovered.' : 'A body was discovered during the contract.'};
      if (S.foundKO)
        return {key:'loud', rate:.65, reason:'An unconscious guard was discovered.'};
      const knockouts = Math.max(S.knockouts || 0, route?.ko || 0, S.takedowns || 0);
      const lethal = S.lethalKills || route?.lethal || S.finishers || S.civ || (S.kills || 0) > knockouts;
      if (lethal)
        return {key:'hunter', rate:.75, reason:'A guard died. No body was discovered.'};
      if (knockouts)
        return {key:'ko', rate:S.spotted ? .75 : .90, reason:S.spotted ? 'Wraith was identified and subdued a guard. No body was discovered.' : 'Wraith subdued a guard and left unseen. No body was discovered.'};
      if (S.spotted || !HP.combatFree(S))
        return {key:'hunter', rate:.75, reason:S.spotted ? 'Wraith was identified during the contract.' : 'Wraith engaged in combat during the contract.'};
      return {key:'ghost', rate:1, reason:'Wraith left unseen, without combat or a discovered body.'};
    },
    fee(S, t, rate = E.stealth(S).rate, contractScale = 1) {
      const cleanFee = Math.round(E.feeBase(t) * 1.6 * contractScale / 10) * 10;
      const targetBonus = S.vipKilled ? Math.round(E.vipBonus(t) * contractScale) : 0;
      return Math.round(cleanFee * rate) + targetBonus;
    },
    pocketCap: (t, cls) => Math.round(E.feeBase(t) * (cls === 2 ? .5 : cls ? .25 : .1)),   // the most one item in a guard's pocket may be worth
    rarCap: t => t <= 1 ? 1 : t <= 3 ? 2 : t <= 6 ? 3 : 4,                    // the best tier a rank-and-file guard's gun may drop at
  };
  HP.contractFee = (S, g0, contractScale = 1) => {
    const m = G.mission;
    if (!m || m.training) return g0;
    const outcome = S === G.stats ? G.rt?.settlement || E.stealth(S, G.rt, m.raid, G.alarm.on) : E.stealth(S);
    return E.fee(S, tier(), outcome.rate, contractScale);
  };
  const signatureTarget = e => e.vip || e.def.boss || e.def.xp >= 400;
  HP.dropRarCap = e => {
    if (G.raid || signatureTarget(e)) return 4;
    return Math.min(4, E.rarCap(tier()) + (tier() > 0 && P.diff >= 2 ? 1 : 0));
  };
  // Apply the purse after difficulty, bounty and pickpocket have all run. Only
  // new drops from this guard participate; placed weapons and saved gear do not.
  const originalDrop = G.dropLoot;
  G.dropLoot = e => {
    const start = G.pickups.length, pendingStart = HP.bag.pend.length;
    originalDrop(e);
    if (e.type === 'dog' || !HP.CAMPAIGN.includes(G.mission?.id)) return;
    const t = tier(), special = signatureTarget(e), mid = G.mission?.id;
    const rank = special ? 2 : e.def.xp >= 45 || e.def.officer ? 1 : 0;
    const itemCap = E.pocketCap(t, rank);
    // A dense building shouldn't pay more for clearing its halls than for
    // completing its objective. Siege waves share the same contract purse.
    const m = G.mission;
    const waveCount = m?.raid?.waves?.reduce((sum, wave) => sum + wave.filter(type => type !== 'dog').length, 0) || 0;
    const roster = Math.max(1, (G.dir?.n0 || m?.enemies?.length || 1) + waveCount);
    const cleanStats = { spotted: 0, alarms: 0, fought: false };
    const cleanFee = HP.contractFee(cleanStats, E.fee(cleanStats, t));
    const share = Math.floor(cleanFee * .8 / roster);
    let remaining = Math.max(1, Math.min(t === 0 ? Math.floor(E.feeBase(t) / 10) : Infinity, share));
    for (let i = pendingStart; i < HP.bag.pend.length; i++) {
      const payment = HP.bag.pend[i];
      payment.coins = Math.min(payment.coins, remaining);
      remaining -= payment.coins;
    }
    const weapons = G.pickups.slice(start).filter(pk => pk.kind === 'weapon');
    // The Fence appraises recovered equipment; its upgrades and combat stats
    // still come from the original roll. Reserve a share for searchable items.
    const weaponShare = Math.floor(remaining * .7 / Math.max(1, weapons.length));
    for (const pk of weapons) {
      const price = HP.weaponPrices.sellGold[pk.data.rar];
      if (price > weaponShare) pk.data.fieldGold = weaponShare;
      remaining -= Math.min(price, weaponShare);
    }
    const items = e.loot?.items;
    if (!items) return;
    const kept = [];
    for (const it of items) {
      const def = HP.ITEMS[it.id], count = it.n || 1;
      if (!def || it.wd) { kept.push(it); continue; }
      const cap = Math.min(itemCap, Math.floor(remaining / count));
      if (def.val > cap) {
        const pool = Object.keys(HP.ITEMS).filter(id => {
          const candidate = HP.ITEMS[id];
          return candidate.cat === def.cat && candidate.val <= cap &&
            (!candidate.only || candidate.only.includes(mid)) && !kept.some(other => other.id === id);
        });
        if (!pool.length) continue;
        it.id = HP.pick(pool);
      }
      remaining -= HP.ITEMS[it.id].val * count;
      kept.push(it);
    }
    e.loot.items = kept;
    if (!kept.length && (G.player.keycard || !HP.carriesKeycard(e))) {
      e.loot = null;
      e.looted = true;
    }
  };
  // prices: gear, weapon mods and wardrobe times four (upgrade, sell and shop tables are edited where they live)
  const scale = (tbl, k) => { for (const id in (tbl || {})) { const d = tbl[id]; if (d && d.cost > 0 && !d.cost0) { d.cost0 = d.cost; d.cost = Math.round(d.cost * k / 100) * 100; } } };
  for (const s in (HP.GEAR || {})) scale(HP.GEAR[s], 4); for (const s in (HP.WMODS || {})) scale(HP.WMODS[s], 4); scale(HP.SUITS, 4); scale(HP.SKINS, 4);
  // gold held from before this pass keeps roughly what it could buy (once per save; the flag is stored with the gold)
  if (P && !P.econ) { P.econ = 2; P.gold = Math.round((P.gold || 0) * 3); }
  // valuables at the top of the table: a single box find should not outweigh the contract it came from
  const VAL = { goldbar: 240, bonds: 240, arttube: 380, server: 340, toolkit: 320, statuette: 480, diamonds: 450, painting: 800 };
  if (HP.ITEMS) for (const id in VAL) if (HP.ITEMS[id] && !HP.ITEMS[id].val0) { HP.ITEMS[id].val0 = HP.ITEMS[id].val; HP.ITEMS[id].val = VAL[id]; }
})();
