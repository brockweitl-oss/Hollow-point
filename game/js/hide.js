// Hiding spots: steel lockers against the wall. ACT to step in, ACT or ROLL to step out. Nobody sees you inside,
// but a guard searching right next to you will eventually open the door.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, T = 48, I = HP.input, U = HP.ui, PP = HP.Player.prototype;
  const hs = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const st0 = G.start; G.start = (m) => {
    st0(m); G.hides = []; const keep = [];
    for (const o of m.objectives || []) keep.push(o); for (const k of G.pickups || []) keep.push(k); if (m.start) keep.push(m.start);
    G.levels.forEach((L, lv) => {
      const mine = [], cand = [];
      for (let y = 2; y < L.h - 2; y++) for (let x = 2; x < L.w - 2; x++) {
        const t = L.P(x, y); if (t.solid || t.door || t.outside || t.void || t.stairs || t.exfil || t.plat || !L.walkable(x, y)) continue;
        if (L.get(x, y - 1) !== '#' || L.get(x - 1, y - 1) !== '#' || L.get(x + 1, y - 1) !== '#') continue;
        if (!L.walkable(x - 1, y) || !L.walkable(x + 1, y) || !L.walkable(x, y + 1) || !L.walkable(x - 1, y + 1) || !L.walkable(x + 1, y + 1)) continue;
        let bad = false; for (let dy = -2; dy <= 2 && !bad; dy++) for (let dx = -2; dx <= 2; dx++) if (L.P(x + dx, y + dy).door) { bad = true; break; }
        if (bad) continue; const px = (x + .5) * T, py = (y + .5) * T;
        if (keep.some(k => (k.level == null || k.level === lv) && k.x != null && HP.dist(k.x, k.y, px, py) < 120)) continue;
        if ((L.props || []).some(q => Math.abs(q.x - px) < 60 && Math.abs(q.y - py) < 60)) continue;
        cand.push({ x: px, y: py, k: hs(x, y) });
      }
      cand.sort((a, b) => a.k - b.k);
      for (const q of cand) { if (mine.length >= 7) break; if (mine.some(o => HP.dist(o.x, o.y, q.x, q.y) < 9 * T)) continue; mine.push({ level: lv, x: q.x, y: q.y - 12, ex: q.x, ey: q.y + 26, open: 0 }); }
      G.hides.push(...mine);
    });
  };
  const leave = (p, found) => { const h = p.hidden; if (!h) return; p.hidden = null; p.x = h.ex; p.y = h.ey; p.ang = Math.PI / 2; p.vanishT = found ? 0 : .25; h.open = 1; HP.audio.play('door', h.x, h.y, .5, 1.3); p.an.sq.x = .9; p.hideRisk = 0; };
  const up0 = PP.update; PP.update = function (dt, rdt) {
    const h = this.hidden;
    if (h) {
      if (this.dead) { this.hidden = null; return up0.call(this, dt, rdt); }
      this.x = h.x; this.y = h.y + 6; this.vx = this.vy = 0; this.vanishT = .2; this.vis = .04; this.noiseR = 0; this.sprinting = false; this.firing = false; this.target = null; this.ctx = { label: 'STEP OUT', kind: 'hide' };
      if (this.focusOn && this.endFocus) this.endFocus(); this.regenT = (this.regenT || 0) + dt; this.hideT = (this.hideT || 0) + dt;
      let risk = false; for (const e of G.enemies) if (!e.dead && e.level === this.level && (e.state === 'search' || e.state === 'investigate' || e.state === 'combat') && HP.dist(e.x, e.y, h.x, h.y) < 74) { risk = true; this.hideRisk = (this.hideRisk || 0) + dt; if (this.hideRisk > 2.6) { leave(this, true); this.an.hurt = .3; F.text(h.x, h.y - 40, 'FOUND', '#ff6a5a', this.level, true); F.addShake(6); e.alertTo(this, true); return; } }
      if (!risk) this.hideRisk = Math.max(0, (this.hideRisk || 0) - dt);
      if ((I.pressed.action || I.pressed.roll || I.pressed.fire) && this.hideT > .35) { delete I.pressed.action; delete I.pressed.roll; leave(this); }
      return;
    }
    if (I.pressed.action && this.ctx && this.ctx.kind === 'hide' && this.ctx.h) { const q = this.ctx.h; delete I.pressed.action; this.hidden = q; this.hideT = 0; this.hideRisk = 0; q.open = 1; if (this.leaveCover) this.leaveCover(); if (this.drag && this.dropDrag) this.dropDrag(); this.stance = 'stand'; HP.audio.play('door', q.x, q.y, .5, 1.2); F.text(q.x, q.y - 40, 'HIDDEN', '#7fd0a0', this.level); return; }
    up0.call(this, dt, rdt);
    if ((!this.ctx || this.ctx.kind === 'vault') && this.state === 'normal' && !this.hostage && !this.dead) for (const q of G.hides || []) if (q.level === this.level && HP.dist(this.x, this.y, q.ex, q.ey - 10) < 40 && !G.enemies.some(e => !e.dead && e.seen && e.level === this.level)) { this.ctx = { label: 'HIDE', kind: 'hide', h: q }; break; }
  };
  const dr0 = PP.draw; PP.draw = function (c) { if (this.hidden) return; return dr0.call(this, c); };
  G.drawHides = (c, level, t) => {
    const p = G.player;
    for (const h of G.hides || []) {
      if (h.level !== level) continue; h.open = Math.max(0, h.open - .03); const x = h.x, y = h.y - 8, w = 40, d = 22, mine = p.hidden === h;
      c.save(); c.translate(x, y);
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-w / 2 + 3, -d / 2 + 5, w, d);                                   // contact shadow
      const g = c.createLinearGradient(0, -d / 2, 0, d / 2); g.addColorStop(0, '#59636d'); g.addColorStop(.5, '#3d454e'); g.addColorStop(1, '#262b32'); c.fillStyle = g; c.fillRect(-w / 2, -d / 2, w, d);   // top plate
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(-w / 2, -d / 2, w, 1.5); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(-w / 2, d / 2 - 2.5, w, 2.5);
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(-.6, -d / 2 + 2, 1.2, d - 4);                                    // door seam
      for (const sx of [-1, 1]) { c.fillStyle = 'rgba(0,0,0,.5)'; for (let i = 0; i < 3; i++) c.fillRect(sx * 10 - 5, -d / 2 + 4 + i * 2.6, 10, 1.1); c.fillStyle = '#9aa4ad'; c.fillRect(sx * 3 - .8, 3, 1.6, 4); }
      c.fillStyle = 'rgba(120,70,40,.25)'; c.fillRect(-w / 2 + 2, d / 2 - 6, 9, 3); c.fillRect(w / 2 - 14, -d / 2 + 3, 6, 2);   // rust
      if (h.open > 0) { c.fillStyle = `rgba(0,0,0,${.6 * h.open})`; c.fillRect(-w / 2 + 2, d / 2 - 1, w - 4, 5 * h.open); }
      if (mine) { c.fillStyle = `rgba(160,235,190,${.55 + Math.sin(t * 5) * .2})`; c.fillRect(-9, -d / 2 + 4.6, 7, 1); c.fillRect(2, -d / 2 + 4.6, 7, 1); }   // eyes at the vents
      c.restore();
      if (mine && p.hideRisk > .2) { c.strokeStyle = '#ff6a5a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, p.hideRisk / 2.6)); c.stroke(); }
    }
  };
})();
