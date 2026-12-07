// Civilians: a crowd you can disappear into, that scatters the moment it gets loud. Hitman's club, John Wick's dance floor.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, A = HP.anim, T = 48, U = HP.ui;
  const st0 = G.start; G.start = (m) => {
    st0(m); G.civs = []; G.stats.civ = 0; G.crowdT = 0; G.panicAt = null; let i = 0;
    const witnesses = {
      metro: [[1, 12, 10], [1, 20, 17], [0, 18, 9]],
      gala: [[0, 42, 39], [0, 40, 40]],
      tenement: [[3, 34, 26]]
    };
    const locals = (witnesses[m.id] || []).filter(([lv,x,y]) => G.levels[lv].walkable(x,y))
      .map(([lv,x,y]) => [lv,(x+.5)*HP.T,(y+.5)*HP.T,'stand']);
    for (const q of (m.civs || []).concat(locals)) G.civs.push({ x: q[1], y: q[2], hx: q[1], hy: q[2], level: q[0], mode: q[3] || 'dance', state: 'calm', ch: ['civa', 'civb', 'civc'][i++ % 3], ang: q[4] != null ? q[4] : HP.rand(0, 6.28), ph: HP.rand(0, 9), sp: HP.rand(.85, 1.15), t: 0, r: 12, vx: 0, vy: 0, a: 0, path: null, pk: 0, delay: 0 });
    for (const ch of ['civa', 'civb', 'civc']) if (G.civs.length) A.preload(ch);
  };
  const panic = (v, delay) => { if (v.state !== 'calm') return; v.state = 'scared'; v.delay = delay || 0; };
  G.panic = (x, y, level, r) => { let n = 0; for (const v of G.civs || []) if (v.state === 'calm' && v.level === level) { const d = HP.dist(x, y, v.x, v.y); if (d < r) { panic(v, d / 900 + Math.random() * .25); n++; } } if (n && !G.panicAt) { G.panicAt = { x, y, level, t: G.time }; U.banner('PANIC', 'The crowd is running. Every guard in the building knows something is wrong.', '#ffcf70'); for (const e of G.enemies) if (!e.dead && e.level === level && (e.state === 'idle' || e.state === 'patrol')) { e.sus = Math.max(e.sus, .6); e.susAt = { x, y }; e.setState('suspicious'); } } };
  const nz0 = G.noise; G.noise = (x, y, level, radius, kind, src) => { if (G.civs && G.civs.length && (kind === 'shot' || kind === 'blast') && radius > 150) G.panic(x, y, level, Math.min(radius, 640)); return nz0(x, y, level, radius, kind, src); };
  const down = (v, b) => { v.state = 'dead'; v.t = 0; v.ang = (b ? b.a : v.ang) + Math.PI; F.blood(v.x, v.y, b ? b.a : 0, v.level, 1.2); HP.audio.play('bodyfall', v.x, v.y, .6); if (b && b.team === 0) { G.stats.civ++; F.text(v.x, v.y - 40, 'CIVILIAN DOWN', '#ff6a5a', v.level); U.banner('CIVILIAN DOWN', 'That comes out of your fee.', '#ff6a5a'); } G.panic(v.x, v.y, v.level, 420); };
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    us0(dt); const cs = G.civs; if (!cs || !cs.length) return; const p = G.player, M = G.mission, ex = M.civExit || [];
    if (G.alert >= 3) for (const e of G.enemies) if (!e.dead && e.state === 'combat' && G.time - (e.an.fireAt || -9) < .3) G.panic(e.x, e.y, e.level, 520);
    let near = 0;
    for (let i = cs.length - 1; i >= 0; i--) {
      const v = cs[i], L = G.levels[v.level]; v.t += dt; const see = v.level === p.level && G.canSeePoint(p, v.x, v.y); v.a = HP.clamp(v.a + (see ? dt * 5 : -dt * 3), 0, 1);
      if (v.state === 'dead') continue;
      for (const b of G.bullets) { if (b.level !== v.level || b.dist < 30) continue; const dx = b.x - b.px, dy = b.y - b.py, l2 = dx * dx + dy * dy || 1, k = HP.clamp(((v.x - b.px) * dx + (v.y - b.py) * dy) / l2, 0, 1); if (HP.dist(b.px + dx * k, b.py + dy * k, v.x, v.y) < 11) { b.dist = 1e9; down(v, b); break; } }
      if (v.state === 'dead') continue;
      const dp = v.level === p.level ? HP.dist(p.x, p.y, v.x, v.y) : 9999;
      if (v.state === 'calm') {
        if (dp < 95) near++;
        if (v.mode === 'dance') { v.ang += Math.sin(v.t * 1.3 * v.sp + v.ph) * dt * .9; const tx = v.hx + Math.cos(v.t * .5 * v.sp + v.ph) * 9, ty = v.hy + Math.sin(v.t * .4 * v.sp + v.ph * 2) * 9; v.vx = (tx - v.x) * 2; v.vy = (ty - v.y) * 2; } else { v.vx *= .8; v.vy *= .8; }
        if (dp < 24 && dp > .1) { const k = (24 - dp) / dp * 6; v.vx += (v.x - p.x) * k; v.vy += (v.y - p.y) * k; }   // they make room for you
        for (const e of G.enemies) if (e.dead && e.level === v.level && !e.hidden && HP.dist(e.x, e.y, v.x, v.y) < 130 && L.los(v.x, v.y, e.x, e.y)) { panic(v, .3); break; }
        v.x += v.vx * dt; v.y += v.vy * dt; L.collide(v);
      } else if (v.state === 'scared') {
        v.delay -= dt; if (v.delay > 0) continue;
        for (const o of cs) if (o.state === 'calm' && o.level === v.level && HP.dist(o.x, o.y, v.x, v.y) < 120) panic(o, HP.rand(.15, .5));
        let best = null, bd = 1e9; for (const q of ex) if (q.level === v.level) { const d = HP.dist(q.x, q.y, v.x, v.y) - (G.panicAt && HP.dist(q.x, q.y, G.panicAt.x, G.panicAt.y) < 260 ? -900 : 0); if (d < bd) { bd = d; best = q; } }
        v.path = best ? L.path(v.x, v.y, best.x + HP.rand(-30, 30), best.y + HP.rand(-20, 20), null) : null; v.pk = 0; v.state = v.path && v.path.length ? 'flee' : 'cower'; v.t = 0; v.run = HP.rand(150, 190);
        if (Math.random() < .35) F.text(v.x, v.y - 36, HP.pick(['"Gun!"', '"Run!"', '"Get out!"', '"Oh my god!"']), '#e8e2d0', v.level);
      } else if (v.state === 'flee') {
        let n = v.path[v.pk]; if (n && HP.dist(v.x, v.y, n.x, n.y) < 16) n = v.path[++v.pk];
        if (!n) { cs.splice(i, 1); continue; }
        const a = Math.atan2(n.y - v.y, n.x - v.x); v.ang = HP.lerpAng ? HP.lerpAng(v.ang, a, Math.min(1, dt * 10)) : a; v.vx = HP.lerp(v.vx, Math.cos(a) * v.run, Math.min(1, dt * 8)); v.vy = HP.lerp(v.vy, Math.sin(a) * v.run, Math.min(1, dt * 8));
        for (const o of cs) if (o !== v && o.state === 'flee' && Math.abs(o.x - v.x) < 20 && Math.abs(o.y - v.y) < 20) { const d = HP.dist(o.x, o.y, v.x, v.y) || 1; if (d < 20) { v.vx += (v.x - o.x) / d * 60; v.vy += (v.y - o.y) / d * 60; } }
        v.x += v.vx * dt; v.y += v.vy * dt; L.collide(v); v.walk = (v.walk || 0) + v.run * dt;
        if (v.t > 25) { v.state = 'cower'; v.t = 0; }
      } else { v.vx = v.vy = 0; }
    }
    // social stealth: stand in a calm crowd with the gun quiet and you are one more body on the floor
    const blend = near >= 3 && !(G.time - (p.an.fireAt || -9) < 2) && G.alert < 3; G.crowdT = HP.clamp(G.crowdT + (blend ? dt * 2 : -dt * 3), 0, 1);
  };
  const PP = HP.Player.prototype, up0 = PP.update; PP.update = function (dt, rdt) { up0.call(this, dt, rdt); if (G.crowdT > 0) { this.vis *= HP.lerp(1, .42, G.crowdT); this.inCrowd = G.crowdT > .6; } else this.inCrowd = false; };
  G.drawCivs = (c, level, dead) => {
    for (const v of G.civs || []) {
      if (v.level !== level || v.a < .03 || (v.state === 'dead') !== !!dead) continue; const o = { shadow: [3, 4, .3 * v.a], alpha: v.a }, tm = v.t * v.sp + v.ph;
      if (v.state === 'dead') { A.draw(c, v.ch, 'f_death', Math.min(4, Math.floor(v.t * 9)), v.ang, v.x, v.y, { alpha: v.a }); continue; }
      if (v.state === 'cower') { A.draw(c, v.ch, 'f_cower', Math.floor(tm * 3) % 2, v.ang, v.x, v.y, o); continue; }
      if (v.state === 'flee') { A.draw(c, v.ch, 'l_run', Math.floor((v.walk || 0) / 56 * 8) % 8, Math.atan2(v.vy, v.vx), v.x, v.y, o); A.draw(c, v.ch, 'u_panic', Math.floor(tm * 10) % 4, v.ang, v.x, v.y, { alpha: v.a }); continue; }
      if (v.mode === 'dance' && v.state === 'calm') { const f = Math.floor(tm * 9) % 6; A.draw(c, v.ch, 'l_dance', f, v.ang, v.x, v.y, o); A.draw(c, v.ch, 'u_dance', f, v.ang, v.x, v.y, { alpha: v.a }); continue; }
      A.draw(c, v.ch, 'l_stand', 0, v.ang, v.x, v.y, o); A.draw(c, v.ch, 'u_idle', Math.floor(tm * 2) % 3, v.ang, v.x, v.y, { alpha: v.a });
    }
  };
  const res0 = U.results; U.results = (win) => { res0(win); const n = G.stats.civ | 0; if (!n) return; const fine = Math.min(HP.profile.gold, n * 100); HP.profile.gold -= fine; HP.saveProfile(); const el = document.getElementById('res-stats'); if (el) el.insertAdjacentHTML('beforeend', `<div style="color:#ff6a5a;margin-top:6px">${n} civilian${n > 1 ? 's' : ''} killed · -${fine} gold</div>`); };
})();
