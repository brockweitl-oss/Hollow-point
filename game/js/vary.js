// Run variation: no two visits to a contract are the same. Each briefing rolls a condition for tonight; each deployment
// gives every regular guard a temperament, shuffles standing posts, flips and offsets patrols.
'use strict';
(function () {
  const G = HP.game, U = HP.ui, F = HP.fx, EP = HP.Enemy.prototype, dist = HP.dist;
  const COND = {
    inspection: { name: 'LIGHT INSPECTION', text: 'stationary sentries carry inspection torches' },
    short: { name: 'SHORT STAFFED', text: 'two posts are empty tonight' },
    extra: { name: 'DOUBLE WATCH', text: 'one standing guard is walking a second patrol' },
    flicker: { name: 'BAD WIRING', text: 'the power drops for a few seconds now and then' },
    service: { name: 'CAMERAS IN SERVICE', text: 'half the cameras are down for the first two minutes' },
    edge: { name: 'ON EDGE', text: 'they were warned: torches out, no challenges' },
    quiet: { name: 'QUIET NIGHT', text: 'they are bored and looking at their phones' },
    drill: { name: 'SHIFT CHANGE', text: 'posts swap over ninety seconds in' },
  };
  const TRAIT = {
    listener: { name: 'LISTENER', vis: .9, rad: 1, roll: .2, col: '#8bc4c7' },
    vet: { name: 'VETERAN', vis: 1.14, rad: .65, roll: .99, noCh: 1, col: '#ffb060' },
    rook: { name: 'ROOKIE', vis: .95, rad: 1.5, roll: .05, col: '#9fd0ff' },
    lazy: { name: 'LAZY', vis: .82, rad: 1.2, roll: .4, col: '#8b97a5' },
    nerv: { name: 'NERVOUS', vis: 1.05, rad: .85, roll: .2, torch: 1, col: '#ffd060' },
  };
  const on = m => m && m.id !== 'prologue' && !m.training && !m.raid && !m.endless;
  const reg = e => !e.fixedDuty && !e.dead && e.weapon && e.type !== 'dog' && !e.vip && !e.tag && !e.def.boss && !e.def.hold && !e.reinforce && !e.led && !e.dogOf;
  const roll = m => { const ks = Object.keys(COND); return Math.random() < .2 ? null : ks[Math.floor(Math.random() * ks.length)]; };
  HP.vary = { COND, TRAIT, next: null, forId: null };
  const go0 = HP.go; HP.go = function (w) { if (w === 'brief') { const m = HP.mission && HP.mission(); if (on(m) && HP.vary.forId !== m.id) { HP.vary.forId = m.id; HP.vary.next = roll(m); } if (!on(m)) HP.vary.next = null; } return go0.apply(this, arguments); };
  HP.vary.line = () => { const c = COND[HP.vary.next]; return c ? 'TONIGHT: ' + c.name + ', ' + c.text + '. Posts and patrols shift between visits.' : 'Posts and patrols shift between visits.'; };
  const st0 = G.start; G.start = m => {
    st0(m); G.vary = { cond: null, t: 0, flick: 0 }; if (!on(m)) return; const V = G.vary, cond = HP.vary.forId === m.id ? HP.vary.next : roll(m); V.cond = cond; HP.vary.forId = null;
    const gs = G.enemies.filter(reg), still = gs.filter(e => !e.patrol);
    // standing posts trade places within a level
    for (let i = still.length - 1; i > 0; i--) { if (Math.random() > .3) continue; const a = still[i], cand = still.filter(b => b !== a && b.level === a.level && b.type === a.type); const b = cand[Math.floor(Math.random() * cand.length)]; if (!b) continue; for (const k of ['x', 'y', 'ang', 'aim', 'home', 'lookBase']) { const t = a[k]; a[k] = b[k]; b[k] = t; } }
    // patrols run the other way, from another point
    for (const e of gs) if (e.patrol && e.patrol.length > 2) { if (Math.random() < .5) e.patrol = e.patrol.slice().reverse(); e.pi = Math.floor(Math.random() * e.patrol.length); }
    // temperament
    for (const e of gs) { const r = Math.random(), k = r < .16 ? 'vet' : r < .34 ? 'rook' : r < .5 ? 'lazy' : r < .64 ? 'nerv' : r < .77 ? 'listener' : null; if (!k) continue; const t = TRAIT[k]; e.trait = k; e.def = Object.assign({}, e.def, { vision: e.def.vision * t.vis }); e.gdRadK = t.rad; e.gdRoll = t.roll; if (t.noCh) e.gdCh = true; if (t.torch) e.flash = true; }
    if (cond === 'short' && !G.restoringPosts) { let n = 2; for (const e of still.slice().sort(() => Math.random() - .5)) { if (n <= 0) break; if (e.type !== 'guard') continue; const i = G.enemies.indexOf(e); if (i >= 0) { G.enemies.splice(i, 1); n--; } } }
    if (cond === 'extra') { const p = gs.find(e => e.patrol && e.patrol.length > 1), q = p && still.filter(e => e.level === p.level && e.type === 'guard').sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0]; if (q) { q.patrol = p.patrol.slice().reverse(); q.pi = 0; q.setState('patrol'); } }
    if (cond === 'inspection') for (const e of still) e.flash = e.torch = true;
    if (cond === 'service') G.cams.forEach((c, i) => { if (i % 2 === 0) c.loop = 120; });
    if (cond === 'edge') for (const e of gs) { e.flash = true; e.gdCh = true; }
    if (cond === 'quiet') for (const e of gs) e.def = Object.assign({}, e.def, { vision: e.def.vision * .9 });
    if (cond === 'flicker') V.flick = 40 + Math.random() * 40;
    if (cond && COND[cond]) U.addFeed('TONIGHT  ' + COND[cond].name + ': ' + COND[cond].text, '#d9a441');
  };
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    us0(dt); const V = G.vary; if (!V || !V.cond || G.done) return; V.t += dt;
    if (V.cond === 'flicker' && G.power) { V.flick -= dt; if (V.flick <= 0 && G.power.on && !V.dark) { V.dark = 9; V.self = true; try { G.cutPower(null); G.power.wait = 99; G.cautionT = 0; } catch (e) { } U.addFeed('BAD WIRING  the lights are out for a few seconds', '#8fd0ff'); } if (V.dark > 0) { V.dark -= dt; if (V.dark <= 0) { V.dark = 0; V.flick = 50 + Math.random() * 50; if (!G.power.on && V.self) { try { G.restorePower(); } catch (e) { } } V.self = false; } } }
    if (V.cond === 'drill' && !V.done && V.t > 90 && G.alert === 0) { V.done = 1; const st = G.enemies.filter(e => reg(e) && !e.patrol && (e.state === 'idle' || e.state === 'return')); let n = 0; for (let i = 0; i + 1 < st.length && n < 3; i += 2) { const a = st[i], b = st[i + 1]; if (a.level !== b.level) continue; const ha = a.home, hb = b.home; if (!ha || !hb) continue; a.home = hb; b.home = ha; a.setState('return'); b.setState('return'); n++; } if (n) U.addFeed('SHIFT CHANGE  ' + n * 2 + ' guards are walking to new posts', '#d9a441'); }
  };
  const hear = EP.hear;
  EP.hear = function (x, y, kind, strength, source) {
    if (this.trait === 'listener' && kind === 'step') strength = Math.min(1, strength * 1.7);
    return hear.call(this, x, y, kind, strength, source);
  };
  // a guard's temperament shows the first time you get a quiet look at him
  const up0 = EP.update; EP.update = function (dt) { const r = up0.apply(this, arguments); if (this.trait && !this.traitSeen && !this.dead && G.alert === 0) { const p = G.player; if (p.level === this.level && dist(p.x, p.y, this.x, this.y) < 230 && G.levels[this.level].los(p.x, p.y, this.x, this.y)) { this.traitSeen = 1; const t = TRAIT[this.trait]; F.text(this.x, this.y - 52, t.name, t.col, this.level); } } return r; };
})();
