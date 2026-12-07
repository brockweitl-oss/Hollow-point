// "Provenance" story layer: three signature accidents that are found, set up in two steps and resolved as accidents;
// a lighting truss over the auction hall (climb, cross, drop on the man below, rope down); and a debrief timeline built
// from what actually happened. Everything here is gala-only and reaches the engine through wraps. State is per run (ST),
// rides the mission's own checkpoint state, and is exposed on HP.gala (kills, opps, learnOpp, note, rafters, story).
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, T = HP.T, PP = HP.Player.prototype, EP = HP.Enemy.prototype, dist = HP.dist, PI = Math.PI, fl = Math.floor;
  const M = HP.missions && HP.missions.gala; if (!M) return;
  const GA = HP.gala = HP.gala || {};
  const AMB = '#ffcf70', c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T });
  let ST = null, RT = null;                                    // saved story state; runtime-only scratch
  const on = () => !!(ST && G.gala && G.mission && G.mission.id === 'gala');
  const NAME = { corvin: 'Corvin', hale: 'Hale', man: 'Corvin\'s man' };

  // =====================================================================================================================
  //  mission data, changed at load: the truss over the hall, and the bodyguard's post under the open well
  // =====================================================================================================================
  // level 1: a north-south spine from the north mezzanine, an east-west beam to the west mezzanine, a spur to the south.
  // Low solid tiles: the perch rules in moves.js carry a man along them, no guard can path onto them, sight passes over.
  const RAF = new Map(), key = (x, y) => y * 60 + x;
  for (let y = 17; y <= 22; y++) RAF.set(key(32, y), 1);       // 1 = runs north-south
  for (let x = 22; x <= 32; x++) RAF.set(key(x, 22), 0);       // 0 = runs east-west
  for (let y = 23; y <= 26; y++) RAF.set(key(27, y), 1);
  RAF.set(key(32, 22), 2); RAF.set(key(27, 22), 2);            // 2 = junction plate
  const ENDS = [{ tx: 32, ty: 17, fx: 32, fy: 16, n: 'north mezzanine, under the lighting booth' }, { tx: 22, ty: 22, fx: 21, fy: 22, n: 'west mezzanine, by the terrace door' }, { tx: 27, ty: 26, fx: 27, fy: 27, n: 'south mezzanine' }];
  const ROPE = { tx: 27, ty: 25 }, POST = { tx: 32, ty: 18 };  // rope-down tile; the tile over the bodyguard
  {
    const rows = M.levels[1];
    for (const k of RAF.keys()) { const x = k % 60, y = (k / 60) | 0; rows[y] = rows[y].slice(0, x) + '=' + rows[y].slice(x + 1); M.props.push([1, RAF.get(k) === 2 ? 'gsnode' : 'gsbeam', x, y, 1, 1, RAF.get(k) === 1 ? PI / 2 : 0]); }
    const S0 = GA.SCHED; if (S0 && S0.corvin) S0.corvin.stops[0].bg = { level: 0, ...c(POST.tx, POST.ty), face: PI / 2 };   // he watches the room from the foot of the rostrum, under the well
  }
  const onRaf = p => p.level === 1 && RAF.has(key(fl(p.x / T), fl(p.y / T)));
  function sprites() {
    if (HP.manifest.p_gsbeam && HP.assets.img.p_gsbeam) return;
    for (const node of [0, 1]) {
      const k = document.createElement('canvas'); k.width = k.height = 48; const d = k.getContext('2d');
      d.fillStyle = '#0c0b0c'; d.fillRect(0, 0, 48, 48);
      const deck = (x, y, w, h) => { d.fillStyle = '#46505b'; d.fillRect(x, y, w, h); d.strokeStyle = 'rgba(8,10,12,.6)'; d.lineWidth = 1; for (let i = -48; i < 96; i += 6) { d.beginPath(); d.moveTo(x + i, y); d.lineTo(x + i + h, y + h); d.stroke(); } };
      d.save(); d.beginPath(); d.rect(0, node ? 0 : 9, 48, node ? 48 : 30); d.clip(); deck(0, 0, 48, 48); d.restore();
      if (node) { d.save(); d.beginPath(); d.rect(9, 0, 30, 48); d.clip(); deck(0, 0, 48, 48); d.restore(); d.fillStyle = '#5a6570'; d.fillRect(14, 14, 20, 20); d.fillStyle = '#8a949e'; for (const [x, y] of [[16, 16], [30, 16], [16, 30], [30, 30]]) d.fillRect(x, y, 2, 2); }
      d.fillStyle = '#8a96a2'; d.fillRect(0, node ? 0 : 7, 48, 3); d.fillRect(0, node ? 45 : 38, 48, 3); d.fillStyle = 'rgba(255,255,255,.14)'; d.fillRect(0, node ? 0 : 7, 48, 1);
      HP.assets.img[node ? 'p_gsnode' : 'p_gsbeam'] = k; HP.manifest[node ? 'p_gsnode' : 'p_gsbeam'] = { w: 48, h: 48, cx: 24, cy: 24 };
    }
  }

  // =====================================================================================================================
  //  the three signature accidents
  // =====================================================================================================================
  // pre: the first step (pre.it names an existing mission item, otherwise it is an object of mine). rig: the second step, always the mission's own item.
  const OPPS = {
    extractor: { who: 'corvin', room: 'RESTORATION WORKSHOP', name: 'fume extractor', title: 'The bench he leans over', s1: 'take the lockout key from the toolbox', s2: 'switch the fume extractor off',
      pre: { level: 0, x: 25.15 * T, y: 9.5 * T, label: 'TAKE LOCKOUT KEY', tag: 'LOCKOUT KEY', done: 'LOCKOUT KEY  it opens the fume extractor switch on the far wall' },
      probe: 'CHECK EXTRACTOR', locked: 'LOCKED OUT', why: 'The extractor switch is locked out. Maintenance keeps the key in the workshop toolbox' },
    hoist: { who: 'hale', room: 'RECEIVING BAY', name: 'hoist brake', title: 'The crate he checks', s1: 'pull the safety pin on the rail post', s2: 'slip the hoist brake at the dock doors',
      pre: { level: 0, x: 51.5 * T, y: 16.1 * T, label: 'PULL SAFETY PIN', tag: 'SAFETY PIN', done: 'PIN PULLED  nothing holds the hoist now but the brake at the dock doors' },
      probe: 'CHECK BRAKE', locked: 'PINNED', why: 'A safety pin holds the hoist whatever the brake does. It is on the rail post, a step from the control' },
    decanter: { who: 'corvin', room: 'DIRECTOR\'S OFFICE', name: 'decanter', title: 'The drink he pours alone', s1: 'take solvent from the restoration shelf', s2: 'dose the decanter upstairs',
      pre: { it: 'solvent', tag: 'SOLVENT' } },
  };
  // things to read and overhear, on the way in and at the doors. each is one feed line and an entry on the pause screen
  const CLUES = [
    { id: 'note', opp: 'decanter', level: 0, x: 22.3 * T, y: 35.2 * T, r: 125, kind: 'note', feed: 'NOTE  on a boxed bottle: "For the director\'s decanter. He pours his own upstairs between lots. Nobody else drinks it."' },
    { id: 'tag', opp: 'extractor', level: 0, x: 25.2 * T, y: 11.1 * T, r: 120, kind: 'tag', feed: 'TAG  on the workshop door: "FUME EXTRACTOR: DO NOT SWITCH OFF WHILE ROOM OCCUPIED. Lockout key in the toolbox."' },
    { id: 'tag2', opp: 'extractor', level: 0, x: 31.6 * T, y: 7.1 * T, r: 110, kind: 'tag', feed: 'TAG  on the extractor: "DO NOT SWITCH OFF WHILE ROOM OCCUPIED. Lockout key in the toolbox."' },
    { id: 'notice', opp: 'hoist', level: 0, x: 46.2 * T, y: 12.6 * T, r: 120, kind: 'notice', feed: 'NOTICE  at the receiving door: "HOIST BRAKE FAULTY. Held by one safety pin. Do not pull it with a load up."' },
  ];
  const PORTER = { say: 'That hoist brake hangs on one pin.', feed: 'PORTER  "The hoist in receiving hangs on one safety pin. The chief stands right under it every round."' };
  const GOS_OPP = { 1: 'decanter', 2: 'extractor', 3: 'hoist' };          // overheard lines in the mission file that name the same three
  const HOW = { extractor: 'fume extractor', hoist: 'hoist load', decanter: 'dosed decanter', winch: 'the falling mobile', thermos: 'dosed thermos', valve: 'the wet breaker', ledge: 'off the ledge',
    rafters: 'drop takedown from the rafters', drop: 'drop takedown', pull: 'pulled over the edge', takedown: 'takedown', shot: 'shot', killed: 'killed' };
  const RIG_DONE = { extractor: 'Fume extractor switched off', hoist: 'Hoist brake slipped', decanter: 'Decanter dosed', winch: 'Mobile winch loosened', thermos: 'Thermos dosed', valve: 'Drain valve opened' };
  const item = id => (GA.ITEMS || []).find(q => q.id === id);
  const gone = k => { const S = G.gala, e = S && S.who[k]; return !e || e.dead || !!(ST && ST.fate[k]) || !!(G.obj && G.obj[k] && G.obj[k].done); };
  const fmt = t => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

  // ---- the event log: a small ring buffer. w is how decisive the line is; the debrief takes the five heaviest ----
  function note(s, w, k) {
    if (!ST || !s) return; const L = ST.log; if (k && L.some(q => q.k === k)) return;
    L.push({ t: Math.round((G.time || 0) * 10) / 10, s: String(s), w: w == null ? 3 : w, k: k || null });
    if (L.length > 28) { let j = 0; for (let i = 1; i < L.length - 1; i++) if (L[i].w < L[j].w) j = i; L.splice(j, 1); }
  }
  function learn(id, feed) {
    const o = OPPS[id]; if (!ST || !o || ST.opp[id].known || gone(o.who)) return false;
    ST.opp[id].known = Math.max(.1, G.time || 0); if (feed) U.addFeed(feed, AMB);
    U.addFeed('OPPORTUNITY  ' + o.room + ': ' + o.s1 + ', then ' + o.s2 + '. It is on the pause screen', '#8fd0ff');
    note('Opportunity found: ' + o.name, 2, 'opp:' + id); RT.dirty = true; return true;
  }
  const step1 = id => { const o = OPPS[id], S = G.gala; return o.pre.it ? !!(S.used[o.pre.it] || S.solvent > 0 || S.armed[id] || S.used[id]) : !!ST.opp[id].s1; };
  const state = id => { const S = G.gala, o = OPPS[id]; return S.used[id] && !S.armed[id] ? 'done' : gone(o.who) ? 'gone' : S.armed[id] ? 'armed' : step1(id) ? 'step2' : 'step1'; };
  function doStep(p, cx) {
    const id = cx.gs, o = OPPS[id]; if (!o || gone(o.who)) return; const q = o.pre;
    if (cx.probe) { const it = item(id); F.text(it.x, it.y - 26, o.locked, '#889', it.level); HP.audio.play('ui', it.x, it.y, .5, .7); if (!learn(id, o.why) && !ST.told['why' + id]) { ST.told['why' + id] = 1; U.addFeed(o.why, '#c9d2dc'); } return; }
    ST.opp[id].s1 = Math.max(.1, G.time); p.an.sq.x = .9; HP.audio.play('ui', q.x, q.y, .7, 1.1); F.ring(q.x, q.y, 40, '255,207,112', q.level, .5); F.text(q.x, q.y - 26, q.tag, AMB, q.level, true); U.addFeed(q.done, AMB);
    if (!ST.opp[id].known) learn(id); RT.dirty = true;
  }

  // =====================================================================================================================
  //  per run, and the checkpoint
  // =====================================================================================================================
  const fresh = () => ({ opp: { extractor: { known: 0, s1: 0 }, hoist: { known: 0, s1: 0 }, decanter: { known: 0, s1: 0 } }, log: [], kills: [], fate: {}, told: {}, clue: {}, gos: {}, armed: {}, fl: {}, raf: { seen: 0, on: 0, rope: 0, drop: 0 }, exit: null });
  const st0 = G.start; G.start = (m) => {
    ST = RT = null; const mine = m && m.id === 'gala'; if (mine) { try { sprites(); } catch (e) { console.warn('gala_story sprites', e); } }
    st0(m); if (!mine || !G.gala) { GA.kills = []; pauseDom(); return; }
    ST = fresh(); RT = { dirty: true, vic: null, dropping: null, dark: false, hT: 0 }; GA.kills = ST.kills; G.stats.accidents = 0; pauseDom();
  };
  const sv0 = M.saveState; M.saveState = function () { const r = sv0 ? sv0.apply(this, arguments) : {}; if (ST && r) r.gstory = JSON.parse(JSON.stringify(ST)); return r; };
  const rs0 = M.restoreState; M.restoreState = function (saved) {
    const r = rs0 ? rs0.apply(this, arguments) : undefined; const S = G.gala;
    if (S) { delete S.gstory;
      // a name who died before the checkpoint is not walking his round again
      for (const k of ['corvin', 'hale', 'man']) { const e = S.who[k]; if (e && !e.dead && G.enemies.indexOf(e) < 0) { e.dead = true; e.state = 'dead'; } } }
    if (ST && saved && saved.gstory) { ST = Object.assign(fresh(), JSON.parse(JSON.stringify(saved.gstory))); GA.kills = ST.kills; }   // whatever came after the checkpoint is gone
    if (RT) { RT.dirty = true; RT.vic = RT.dropping = null; } pauseDom(); return r;
  };
  { const pz0 = HP.pause; HP.pause = function () { const r = pz0.apply(this, arguments); try { pauseDom(); } catch (e) { console.warn('gala_story pause', e); } return r; }; }

  // =====================================================================================================================
  //  the player: ACT steps, and the truss
  // =====================================================================================================================
  const vicOk = e => e && !e.dead && !e.grabbed && e.def && e.def.takedown !== false && e.type !== 'dog' && !e.held;
  const torchOn = (e, p, d) => e.flash && d < HP.TORCH_R && Math.abs(HP.angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x))) < HP.TORCH_A * .6;
  const hallDark = () => { const L = G.levels[1]; return !!L && (!(G.power && G.power.on) || !L.lights.some(l => l.on && !l.broken && !l.emergency && dist(l.x, l.y, 30 * T, 21.5 * T) < 11 * T)); };
  function toPerch(p) { p.state = 'perch'; p.st = 0; p.vx = p.vy = 0; p.z = 0; p.mvm = { h: 34, dk: null }; p.mvH = 34; p.stance = 'crouch'; p.vaulting = true; p.firing = false; p.sprinting = false; }
  // off the truss, onto the shoulders of a man on the hall floor: the same move moves.js plays from any perch, one storey further
  function dropOn(p, e) {
    const m = p.mvm || (p.mvm = {}); RT.dropping = e; p.level = e.level; p.state = 'mvdk'; p.st = 0; m.vic = e; m.x0 = p.x; m.y0 = p.y; m.h0 = 108; m.done = false; e.grabbed = true; e.vx = e.vy = 0;
    p.tdAng = Math.atan2(e.y - p.y, e.x - p.x); p.an.sq.x = .78; p.invuln = Math.max(p.invuln || 0, .7); HP.audio.play('whoosh', p.x, p.y, .6, .9); F.slowmo(.6, .5); ST.raf.drop = 1; HP.render.prevLevel = -1;
  }
  function ropeDown(p) {
    const C = c(ROPE.tx, ROPE.ty), R = G.mvS && G.mvS.ropes; if (!R) return; let a = R.find(q => q.gs);
    if (!a) { a = { x: C.x, y: C.y - 30, dir: PI / 2, land: { x: C.x, y: C.y + 4 }, used: true, top: 1, bot: 0, dyn: 1, hx: C.x, hy: C.y, tp: { x: C.x, y: C.y }, gs: 1 }; R.push(a); }
    p.mvm = null; p.mvAct = null; p.mvH = 0; p.z = 0; p.startRappel(a);
    if (!ST.raf.rope) { ST.raf.rope = 1; U.addFeed('ROPE LEFT  it hangs from the truss to the hall floor. Climb it to come back up', '#7fd0a0'); note('Roped down from the rafters into the hall', 4, 'rope'); }
  }
  const up0 = PP.update; PP.update = function (dt, rdt) {
    if (!on()) return up0.call(this, dt, rdt);
    const p = this;
    if (!p.dead) {
      if (p.state === 'normal' && !p.hidden && onRaf(p)) toPerch(p);                                   // up the rope, or put back on the truss by a checkpoint
      if (p.state === 'perch' && onRaf(p)) {
        if (I.pressed.action && p.ctx && p.ctx.kind === 'gsrope') { delete I.pressed.action; ropeDown(p); }
        else if (I.pressed.melee && vicOk(RT.vic)) { delete I.pressed.melee; dropOn(p, RT.vic); }
      } else if (p.state === 'normal' && I.pressed.action && p.ctx && p.ctx.kind === 'gstory' && !p.hidden) { delete I.pressed.action; doStep(p, p.ctx); }
    }
    up0.call(this, dt, rdt);
    if (p.dead || !on()) return;
    if (RT.dropping && p.state !== 'mvdk') RT.dropping = null;
    RT.vic = null;
    if (p.state === 'perch' && onRaf(p)) {
      const L0 = G.levels[0]; let bd = 1.45 * T;
      for (const e of G.enemies) { if (e.level !== 0 || !vicOk(e)) continue; const d = dist(e.x, e.y, p.x, p.y); if (d < bd && L0.walkable(fl(e.x / T), fl(e.y / T))) { bd = d; RT.vic = e; } }
      if (RT.vic) p.meleeCtx = { kind: 'mvdk', e: RT.vic, label: 'DROP ON HIM', mv: 1 };
      const C = c(ROPE.tx, ROPE.ty); if (dist(p.x, p.y, C.x, C.y) < 30) p.ctx = { label: 'ROPE DOWN', kind: 'gsrope', mv: 1 };
      RT.dark = hallDark(); if (!(RT.dark && G.enemies.some(e => !e.dead && e.level === 1 && torchOn(e, p, dist(e.x, e.y, p.x, p.y))))) p.vis = Math.min(p.vis, RT.dark ? .05 : .5);
      if (!ST.raf.on) { ST.raf.on = 1; ST.raf.seen = ST.raf.seen || 1; U.addFeed('ON THE TRUSS  nobody looks up, least of all in the dark. MELEE over a man to drop on him. ROPE DOWN on the south spur', '#7fd0a0'); note('Up on the rafters over the hall', 3, 'raf'); }
      return;
    }
    // the two-step setups. Mine only take an empty slot, a vault or a move prompt; the mission's own rig prompt is held back until the first step is done
    if (p.state !== 'normal' || p.hidden || p.hostage || p.drag) return;
    let cx = p.ctx;
    if (cx && cx.kind === 'gala' && cx.it && OPPS[cx.it.id] && !OPPS[cx.it.id].pre.it && !ST.opp[cx.it.id].s1) { const id = cx.it.id; cx = p.ctx = gone(OPPS[id].who) ? null : { label: OPPS[id].probe, kind: 'gstory', gs: id, probe: 1 }; }
    if (cx && !(cx.kind === 'vault' || cx.mv || (cx.kind === 'gstory' && cx.probe))) return;
    for (const id in OPPS) { const o = OPPS[id], q = o.pre; if (q.it || ST.opp[id].s1 || q.level !== p.level || gone(o.who) || G.gala.used[id] || dist(p.x, p.y, q.x, q.y) > 54) continue; p.ctx = { label: q.label, kind: 'gstory', gs: id }; return; }
  };
  // in the dark nobody on the mezzanine picks a man out of the roof steel: only a torch on him, or men already fighting
  const cs0 = EP.canSee; EP.canSee = function (p, L) {
    const s = cs0.call(this, p, L); if (!(s > 0) || p !== G.player || !on() || p.state !== 'perch' || !onRaf(p) || this.state === 'combat') return s;
    if (!hallDark()) return s; return torchOn(this, p, dist(this.x, this.y, p.x, p.y)) ? s : 0;
  };
  // a name walking his round is never held up by a man posted on his line: he brushes past instead of being pushed back off it
  // (a guard standing on one of his path nodes otherwise stops the whole schedule, and every opportunity with it)
  const sr0 = EP.steer; EP.steer = function (tx, ty, dt) {
    if (!(this.galaT && this.tag && this.gs && this.gs.phase === 'go' && this.state === 'patrol' && on())) return sr0.call(this, tx, ty, dt);
    const k = Math.min(1, dt * 9); this.vx += (tx - this.vx) * k; this.vy += (ty - this.vy) * k;
  };
  // how a name died, as the kill is made
  const k0 = EP.kill; EP.kill = function (o) {
    if (on() && !this.dead && (this.tag || this === G.gala.who.man)) { const p = G.player; this.gsHow = { td: !!(o && o.takedown), ps: p ? p.state : '', raf: !!(RT && RT.dropping === this), shots: G.stats.shots | 0 }; }
    return k0.apply(this, arguments);
  };

  // =====================================================================================================================
  //  per frame
  // =====================================================================================================================
  const gosWho = q => /hale|chief/i.test(q.a + ' ' + q.b + ' ' + q.feed) ? 'hale' : 'corvin';
  // nothing the mission says about a man is said after he is dead
  function hush() {
    const S = G.gala, dead = { corvin: gone('corvin'), hale: gone('hale') }; if (!dead.corvin && !dead.hale) return;
    for (const it of GA.ITEMS || []) { const w = it.who || (it.id === 'intercom' ? 'corvin' : null); if (w ? dead[w] : dead.corvin && dead.hale) S.hinted[it.id] = 1; }
    S.gos.forEach((gq, i) => { if (gq.s < 3 && dead[gosWho(gq.q)]) { gq.s = 3; ST.gos[i] = 2; } });
    if (dead.corvin) S.told.program = true; if (dead.corvin && dead.hale) S.told.ledge = 1;
  }
  const secDown = () => { const s = HP.secroom || {}, g = G.secroom || G.sr || {}; try { if (typeof s.isDown === 'function') return !!s.isDown(); } catch (e) { return null; }
    for (const q of [g, s]) { if (typeof q.down === 'boolean') return q.down; if (typeof q.disabled === 'boolean') return q.disabled; if (typeof q.state === 'string') return /down|off|dead|disabled/.test(q.state); } return null; };
  const factList = () => { const f = GA.facts; if (!f) return []; const nm = (v, k) => typeof v === 'string' ? v : (v && (v.text || v.title || v.name || v.label || v.id)) || k;
    try { return Array.isArray(f) ? f.map(v => nm(v, '')).filter(Boolean) : typeof f === 'object' ? Object.keys(f).filter(k => f[k]).map(k => nm(f[k], k)) : []; } catch (e) { return []; } };
  const short = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  function tick(dt) {
    const S = G.gala, p = G.player, f = ST.fl;
    // ---- the fate of each name ----
    for (const k of ['corvin', 'hale', 'man']) {
      const e = S.who[k]; if (!e || !e.dead || ST.fate[k]) continue; const h = e.gsHow || {}, acc = k !== 'man' && S.acc[k];
      let how = 'killed';
      if (acc) how = acc === 'fumes' ? 'extractor' : acc === 'poison' ? (k === 'corvin' ? 'decanter' : 'thermos') : acc === 'crush' ? (k === 'corvin' ? 'winch' : 'hoist') : acc === 'shock' ? 'valve' : 'ledge';
      else if (h.raf) how = 'rafters'; else if (h.ps === 'mvdk') how = 'drop'; else if (h.ps === 'mvpull') how = 'pull'; else if (h.td) how = 'takedown'; else if ((G.stats.shots | 0) > 0) how = 'shot';
      ST.fate[k] = how; const line = NAME[k] + ': ' + HOW[how] + (acc ? ' (accident)' : '');
      if (k !== 'man') { ST.kills.push({ who: k, how, accident: !!acc, t: Math.round(G.time * 10) / 10 }); if (acc) G.stats.accidents = (G.stats.accidents | 0) + 1; }
      note(line, k === 'man' ? 6 : 10, 'fate:' + k); RT.dirty = true;
    }
    // ---- rigs set ----
    for (const id in RIG_DONE) if (S.armed[id] && !ST.armed[id]) { ST.armed[id] = 1; note(RIG_DONE[id], 4, 'rig:' + id); RT.dirty = true; }
    if (!!S.solvent !== !!f.solv || !!S.used.solvent !== !!f.solvU) { f.solv = !!S.solvent; f.solvU = !!S.used.solvent; RT.dirty = true; }
    // ---- the rest of the story: the pass, a uniform, the alarm, the security room, facts, witnesses, panic ----
    if (!f.pass && G.obj.porter && G.obj.porter.done) { f.pass = 1; note('Porter\'s pass taken', 6, 'pass'); }
    if (!!p.disguised !== !!f.dis) { f.dis = !!p.disguised; if (f.dis) note((p.disguiseRank === 'officer' ? 'Officer\'s' : 'Guard\'s') + ' uniform taken', 6); }
    if ((G.stats.alarms | 0) > (f.al | 0)) { f.al = G.stats.alarms | 0; note(f.al > 1 ? 'Second alarm: both names driven away' : 'Alarm raised: lockdown, both names to the security office', 8, 'alarm' + f.al); }
    if (G.panicAt && !f.panic) { f.panic = 1; note('Panic on the auction floor', 5, 'panic'); }
    { const d = secDown(); if (d != null && d !== !!f.sec) { f.sec = d; note(d ? 'Security room down' : 'Security room restored', d ? 7 : 5); } }
    { const L = factList(); if (L.length > (f.facts | 0)) { for (let i = f.facts | 0; i < L.length && i < (f.facts | 0) + 3; i++) note('Learned: ' + short(L[i], 46), 3); f.facts = L.length; } else if (L.length < (f.facts | 0)) f.facts = L.length; }
    { let rep = 0, sil = 0, idn = 0; for (const v of G.civs || []) { if (v.reported) { rep++; if (v.observation && v.observation.identified) idn++; } if (v.observation && (v.state === 'dead' || v.ko || v.silenced)) sil++; }
      if (rep > (f.rep | 0)) { f.rep = rep; if (idn > (f.idn | 0)) { f.idn = idn; note('A witness described the Wraith to security', 6, 'idn' + idn); } else note('A witness reported a body to security', 3, 'rep' + rep); } if (sil > (f.sil | 0)) { f.sil = sil; note('Witness silenced', 5, 'sil' + sil); } }
    // ---- clues, a few times a second ----
    RT.hT -= dt; if (RT.hT > 0) return; RT.hT = .3;
    const L = G.levels[p.level];
    for (const q of CLUES) { if (ST.clue[q.id] || q.level !== p.level || gone(OPPS[q.opp].who) || dist(p.x, p.y, q.x, q.y) > q.r || !L.los(p.x, p.y, q.x, q.y)) continue; ST.clue[q.id] = 1; if (!learn(q.opp, q.feed)) U.addFeed(q.feed, '#c9d2dc'); break; }
    const pt = S.porter; if (pt && !ST.clue.porter && !gone('hale') && pt.state === 'calm' && pt.level === p.level && G.alert < 2 && dist(p.x, p.y, pt.x, pt.y) < 170 && L.los(p.x, p.y, pt.x, pt.y)) {
      ST.clue.porter = 1; F.texts.push({ x: pt.x, y: pt.y - 42, s: PORTER.say, color: '#9fb0c2', t: 0, life: 3, level: pt.level, big: false }); if (!learn('hoist', PORTER.feed)) U.addFeed(PORTER.feed, '#9fb0c2'); }
    S.gos.forEach((gq, i) => { if (gq.s >= 3 && !ST.gos[i]) { ST.gos[i] = 1; if (GOS_OPP[i]) learn(GOS_OPP[i]); } });
    for (const id in OPPS) if (S.hinted[id] && !ST.opp[id].known && !gone(OPPS[id].who)) learn(id);
    // ---- the truss, once it has been looked at ----
    if (!ST.raf.seen && p.level === 1) { const L1 = G.levels[1]; for (const k of RAF.keys()) if (L1.seen && L1.seen[((k / 60) | 0) * L1.w + k % 60]) { ST.raf.seen = 1; break; }
      if (ST.raf.seen) U.addFeed('RAFTERS  a lighting truss crosses the hall over the rostrum. Ladders on the north, west and south mezzanine: crouch and ACT to climb. Marked on the map', '#8fd0ff'); }
  }
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    if (on()) { try { hush(); } catch (e) { console.warn('gala_story hush', e); } }
    us0(dt); if (!on() || G.done) return; tick(dt); if (RT.dirty) pauseDom();
  };
  // which way out, and what became of anyone left alive
  const em0 = HP.endMission; HP.endMission = function (win) {
    if (on() && !G.done) { const p = G.player, S = G.gala;
      if (win) { let b = null, bd = 1e9; for (const x of GA.EXITS || []) { const d = dist(p.x, p.y, x.x, x.y); if (x.level === p.level && d < bd) { bd = d; b = x; } } ST.exit = b ? b.n : null; note(b ? 'Out by ' + b.n : 'Out', 10, 'exit'); }
      else note(p.dead ? 'The Wraith went down' : (G.stats.alarms | 0) > 1 ? 'Contract void: the gala was cleared' : 'Contract failed', 10, 'exit');
      for (const k of ['corvin', 'hale']) if (!gone(k)) note(NAME[k] + ': ' + (S.lock || (S.who[k].gs && S.who[k].gs.spooked) ? 'alive, behind the security office door' : 'alive, still on his round'), 9, 'fate:' + k); }
    return em0.apply(this, arguments);
  };

  // =====================================================================================================================
  //  pause screen: opportunities.   results screen: the story of the run
  // =====================================================================================================================
  function css() {
    if (document.getElementById('gs-css')) return; const s = document.createElement('style'); s.id = 'gs-css';
    s.textContent = '#res-story{display:flex;flex-wrap:wrap;justify-content:center;gap:1px 14px;margin:2px auto 0;max-width:min(94vw,62em);font-size:12px;line-height:1.4;color:#c9d2dc}#res-story span{white-space:nowrap}#res-story b{color:#ffcf70;margin-right:5px;font-variant-numeric:tabular-nums}' +
      '#gs-opps{margin:2px auto 6px;max-width:min(94vw,64em);font-size:11.5px;line-height:1.45;color:#c9d2dc;text-align:center}#gs-opps div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#gs-opps b{color:#ffcf70}#gs-opps s{color:#6b7684}#gs-opps i{font-style:normal;color:#7fe0a0}' +
      '@media (orientation:portrait){#res-story{flex-direction:column;align-items:flex-start;width:max-content;max-width:92vw}#res-story span{white-space:normal;text-align:left}#gs-opps div{white-space:normal}}';
    document.head.appendChild(s);
  }
  function oppLines() {
    if (!on()) return []; const out = [];
    for (const id in OPPS) { const o = OPPS[id], k = ST.opp[id]; if (!k.known) continue; const s = state(id); if (s === 'gone') continue;
      out.push({ id, room: o.room, title: o.title, s1: o.s1, s2: o.s2, state: s, text: 'OPPORTUNITY · ' + o.room + ' · ' + o.title + ': ' + (s === 'done' ? 'done' : s === 'armed' ? 'set, waiting for ' + NAME[o.who] : (s === 'step2' ? '[x] ' : '1 ') + o.s1 + (s === 'step2' ? ', 2 ' : ', then 2 ') + o.s2) }); }
    return out;
  }
  function pauseDom() {
    if (RT) RT.dirty = false; const scr = document.getElementById('scr-pause'); if (!scr) return; let el = document.getElementById('gs-opps'); const L = oppLines();
    if (!L.length) { if (el) el.remove(); return; } css();
    if (!el) { el = document.createElement('div'); el.id = 'gs-opps'; }
    { const h = document.getElementById('pz-gi') || document.getElementById('pz-rt') || document.getElementById('pause-contract'); if (h && h.parentNode === scr) { if (h.nextElementSibling !== el) h.after(el); } else if (el.parentNode !== scr) scr.insertBefore(el, scr.querySelector('.row')); }
    el.replaceChildren(...L.map(q => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = 'OPPORTUNITY · ' + q.room; d.append(b, ' · ' + q.title + ': ');
      if (q.state === 'done') { const i = document.createElement('i'); i.textContent = 'done'; d.append(i); }
      else if (q.state === 'armed') { const i = document.createElement('i'); i.textContent = 'set. It waits for ' + NAME[OPPS[q.id].who]; d.append(i); }
      else { const a = document.createElement(q.state === 'step2' ? 's' : 'span'); a.textContent = '1 ' + q.s1; d.append(a, ' · 2 ' + q.s2); }
      return d; }));
  }
  // up to five lines, the heaviest first, told in the order they happened
  function debrief() {
    if (!ST) return []; const pick = ST.log.map((q, i) => ({ q, i })).sort((a, b) => b.q.w - a.q.w || a.i - b.i).slice(0, 5).sort((a, b) => a.q.t - b.q.t || a.i - b.i);
    return pick.map(({ q }) => ({ t: q.t, time: fmt(q.t), text: q.s }));
  }
  const rs1 = U.results; U.results = function (win) {
    const r = rs1.apply(this, arguments); const old = document.getElementById('res-story'); if (old) old.remove();
    if (!ST || !G.mission || G.mission.id !== 'gala') return r;
    try { const L = debrief(), at = document.getElementById('res-stats'); if (!L.length || !at) return r; css();
      const el = document.createElement('div'); el.id = 'res-story';
      for (const q of L) { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = q.time; s.append(b, q.text); el.appendChild(s); }
      at.before(el);
    } catch (e) { console.warn('gala_story debrief', e); }
    return r;
  };

  // =====================================================================================================================
  //  drawing: what can be read, the first-step objects, a marker on the next step of anything known, the truss
  // =====================================================================================================================
  const tagBox = (cx, s, y, col, a) => { cx.font = '700 8px system-ui,sans-serif'; cx.textAlign = 'center'; const w = cx.measureText(s).width + 8; cx.fillStyle = 'rgba(0,0,0,.62)'; cx.fillRect(-w / 2, y - 8.5, w, 11); cx.fillStyle = `rgba(${col},${a == null ? .95 : a})`; cx.fillText(s, 0, y); };
  const dh0 = G.drawHides; G.drawHides = (cx, level, t) => {
    if (dh0) dh0(cx, level, t); if (!on()) return; const p = G.player, S = G.gala, pl = .5 + Math.sin(t * 3.2) * .5;
    for (const q of CLUES) { if (q.level !== level || dist(p.x, p.y, q.x, q.y) > 620) continue; cx.save(); cx.translate(q.x, q.y);
      if (q.kind === 'note') { cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(-9, 3, 20, 5); cx.fillStyle = '#5a3d28'; cx.fillRect(-10, -6, 13, 12); cx.fillStyle = '#2f5a3a'; cx.fillRect(-7, -12, 6, 8); cx.fillStyle = '#c9b06a'; cx.fillRect(-6, -14, 4, 3); cx.fillStyle = '#efe6c8'; cx.fillRect(2, -3, 9, 7); cx.fillStyle = '#6a604a'; cx.fillRect(3.5, -1, 6, 1); cx.fillRect(3.5, 1.4, 4, 1); }
      else if (q.kind === 'tag') { cx.rotate(-.18); cx.strokeStyle = '#8a949e'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(0, -11); cx.lineTo(0, -6); cx.stroke(); cx.fillStyle = '#d7a521'; cx.fillRect(-5, -6, 10, 14); cx.fillStyle = '#151515'; cx.fillRect(-3.5, -3, 7, 1.6); cx.fillRect(-3.5, 0, 7, 1.2); cx.fillRect(-3.5, 2.6, 5, 1.2); cx.fillStyle = '#b3261e'; cx.fillRect(-5, 5.4, 10, 2.6); }
      else { cx.fillStyle = '#2a2420'; cx.fillRect(-11, -9, 22, 16); cx.fillStyle = '#e9e2cc'; cx.fillRect(-9, -7, 18, 12); cx.fillStyle = '#b3261e'; cx.fillRect(-9, -7, 18, 3.2); cx.fillStyle = '#4a4438'; cx.fillRect(-7, -2, 14, 1.2); cx.fillRect(-7, .6, 11, 1.2); cx.fillRect(-7, 3, 13, 1.2); }
      if (!ST.clue[q.id] && !gone(OPPS[q.opp].who) && dist(p.x, p.y, q.x, q.y) < 300) tagBox(cx, q.kind === 'note' ? 'NOTE' : q.kind === 'tag' ? 'TAG' : 'NOTICE', -20, '201,210,220', .8);
      cx.restore(); }
    for (const id in OPPS) { const o = OPPS[id], q = o.pre, st = state(id), known = !!ST.opp[id].known;
      if (!q.it && q.level === level && dist(p.x, p.y, q.x, q.y) < 620) { cx.save(); cx.translate(q.x, q.y);
        if (id === 'extractor') { if (!ST.opp[id].s1) { cx.fillStyle = '#c9a23a'; cx.beginPath(); cx.arc(-3, 0, 3.4, 0, 7); cx.fill(); cx.fillStyle = '#16181b'; cx.beginPath(); cx.arc(-3, 0, 1.3, 0, 7); cx.fill(); cx.fillStyle = '#c9a23a'; cx.fillRect(0, -1, 8, 2); cx.fillRect(5, 1, 1.6, 2.4); cx.fillStyle = '#b3261e'; cx.fillRect(-9, -2, 3.4, 4); } }
        else { cx.fillStyle = '#20252b'; cx.fillRect(-4, -12, 8, 24); cx.fillStyle = '#59636d'; cx.fillRect(-4, -12, 8, 2); if (!ST.opp[id].s1) { cx.fillStyle = '#c8ccd2'; cx.fillRect(-9, -2, 18, 2.6); cx.fillStyle = '#b3261e'; cx.fillRect(7, -4.5, 5, 9); cx.strokeStyle = '#c8ccd2'; cx.lineWidth = 1.4; cx.beginPath(); cx.arc(-11, -.7, 2.6, 0, 7); cx.stroke(); } else { cx.fillStyle = '#0c0e10'; cx.beginPath(); cx.arc(0, -.7, 2, 0, 7); cx.fill(); } }
        cx.restore(); }
      if (!known || st === 'done' || st === 'gone' || st === 'armed') continue;
      // the next step of an opportunity you know about: a numbered marker over the thing to put a hand on
      const it = st === 'step1' ? (q.it ? item(q.it) : q) : item(id); if (!it || it.level !== level) continue; const d = dist(p.x, p.y, it.x, it.y); if (d > 1100) continue;
      cx.save(); cx.translate(it.x, it.y); const bob = pl * 3, n = st === 'step1' ? '1' : '2';
      cx.fillStyle = 'rgba(0,0,0,.6)'; cx.beginPath(); cx.moveTo(0, -17 - bob); cx.lineTo(-7.5, -28 - bob); cx.lineTo(7.5, -28 - bob); cx.closePath(); cx.fill();
      cx.fillStyle = `rgba(255,207,112,${.7 + pl * .3})`; cx.beginPath(); cx.moveTo(0, -19 - bob); cx.lineTo(-5.5, -27 - bob); cx.lineTo(5.5, -27 - bob); cx.closePath(); cx.fill();
      cx.fillStyle = 'rgba(0,0,0,.7)'; cx.beginPath(); cx.arc(0, -36 - bob, 7.5, 0, 7); cx.fill(); cx.strokeStyle = 'rgba(255,207,112,.95)'; cx.lineWidth = 1.5; cx.stroke(); cx.fillStyle = '#ffcf70'; cx.font = '700 10px system-ui,sans-serif'; cx.textAlign = 'center'; cx.fillText(n, 0, -32.5 - bob);
      if (d < 420) tagBox(cx, n + ' · ' + (st === 'step1' ? q.tag : (item(id).name || o.name.toUpperCase())), -49 - bob, '255,207,112');
      cx.restore(); }
    if (level === 1) {
      // ladders at the three ends, the rope point, and whoever is standing under the steel
      for (const e of ENDS) { const x = (e.fx + .5) * T, y = (e.fy + .5) * T, dx = e.tx - e.fx, dy = e.ty - e.fy; if (dist(p.x, p.y, x, y) > 700) continue; cx.save(); cx.translate(x + dx * 17, y + dy * 17); cx.rotate(Math.atan2(dy, dx) + PI / 2);
        cx.strokeStyle = '#8a949e'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(-6, -9); cx.lineTo(-6, 9); cx.moveTo(6, -9); cx.lineTo(6, 9); cx.stroke(); cx.lineWidth = 1.4; for (const r of [-6, -1, 4]) { cx.beginPath(); cx.moveTo(-6, r); cx.lineTo(6, r); cx.stroke(); } cx.restore();
        if (ST.raf.seen && p.state !== 'perch' && dist(p.x, p.y, x, y) < 260) { cx.save(); cx.translate(x, y); tagBox(cx, 'TRUSS LADDER', -24, '143,208,255', .9); cx.restore(); } }
      const C = c(ROPE.tx, ROPE.ty); if (dist(p.x, p.y, C.x, C.y) < 700) { cx.save(); cx.translate(C.x, C.y); cx.strokeStyle = '#c8ccd2'; cx.lineWidth = 1.6; cx.beginPath(); cx.arc(0, 0, 5, 0, 7); cx.stroke(); cx.fillStyle = '#0a0a0c'; cx.beginPath(); cx.arc(0, 0, 2.4, 0, 7); cx.fill(); if (p.state === 'perch' && onRaf(p)) tagBox(cx, 'ROPE POINT', -14, '127,224,160', .9); cx.restore(); }
      if (p.state === 'perch' && onRaf(p)) for (const e of G.enemies) { if (e.dead || e.level !== 0 || dist(e.x, e.y, p.x, p.y) > 5 * T || !RAF.has(key(fl(e.x / T), fl(e.y / T))) && G.levels[1].P(fl(e.x / T), fl(e.y / T)).void !== 1) continue;
        cx.save(); cx.translate(e.x, e.y); const hit = e === RT.vic; cx.globalAlpha = hit ? .9 : .5; cx.fillStyle = 'rgba(0,0,0,.5)'; cx.beginPath(); cx.arc(0, 0, 9, 0, 7); cx.fill(); cx.fillStyle = hit ? '#ffcf70' : '#9fb0c2'; cx.beginPath(); cx.arc(0, 0, 5, 0, 7); cx.fill(); cx.strokeStyle = cx.fillStyle; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(Math.cos(e.ang) * 13, Math.sin(e.ang) * 13); cx.stroke();
        if (hit) tagBox(cx, 'BELOW', -14, '255,207,112'); cx.restore(); }
    }
  };
  // the pause map: the truss, once seen
  { const sr = HP.secroom = HP.secroom || {}, mm0 = sr.mapMark; sr.mapMark = function (cv, lv, k, width, L) {
      if (mm0) { try { mm0.apply(this, arguments); } catch (e) { console.warn('secroom mapMark', e); } }
      if (!on() || lv !== 1 || !ST.raf.seen) return;
      cv.save(); cv.strokeStyle = '#8fd0ff'; cv.lineWidth = Math.max(1.6, k * .34); cv.setLineDash([k * .5, k * .3]); cv.beginPath();
      cv.moveTo(32.5 * k, 16.6 * k); cv.lineTo(32.5 * k, 22.5 * k); cv.lineTo(21.6 * k, 22.5 * k); cv.moveTo(27.5 * k, 22.5 * k); cv.lineTo(27.5 * k, 27.4 * k); cv.stroke(); cv.setLineDash([]);
      cv.fillStyle = '#8fd0ff'; for (const e of ENDS) { cv.beginPath(); cv.arc((e.fx + .5) * k, (e.fy + .5) * k, Math.max(2, k * .4), 0, 7); cv.fill(); }
      cv.fillStyle = '#7fe0a0'; cv.beginPath(); cv.arc((ROPE.tx + .5) * k, (ROPE.ty + .5) * k, Math.max(2, k * .36), 0, 7); cv.fill();
      cv.font = 'bold 10px system-ui'; cv.strokeStyle = '#081017'; cv.lineWidth = 3; cv.fillStyle = 'white'; const tx = 33.3 * k, ty = 20.4 * k; cv.strokeText('RAFTERS', tx, ty); cv.fillText('RAFTERS', tx, ty); cv.restore();
    }; }

  // ---- what the other gala files can use ----
  Object.assign(GA, { kills: [], OPPS, CLUES, learnOpp: (id, feed) => on() ? learn(id, feed) : false, note: (s, w, k) => { if (on()) note(s, w, k); }, opps: oppLines, debrief,
    rafters: { tiles: () => Array.from(RAF.keys()).map(k => [k % 60, (k / 60) | 0]), ends: ENDS, rope: ROPE, post: POST, on: p => !!p && onRaf(p), dark: hallDark } });
  Object.defineProperty(GA, 'story', { get: () => ST, configurable: true });
})();
// debrief wiring for the other gala systems: security room state and learned facts become timeline notes
(function () {
  const G = HP.game, U = HP.ui; if (!U || !U.addFeed) return; const gala = () => G.mission && G.mission.id === 'gala' && HP.gala && HP.gala.note;
  const f0 = U.addFeed; U.addFeed = function (s) { const r = f0.apply(this, arguments); try { if (gala() && typeof s === 'string') { if (s.indexOf('SECURITY ROOM DOWN') === 0) HP.gala.note('Security room down', 2, 'secdown'); else if (s.indexOf('SECURITY ROOM BACK UP') === 0) HP.gala.note('Security room restored', 1, 'secup'); } } catch (e) {} return r; };
  const hook = () => { const A = HP.gala; if (!A || !A.grant || A.grant.gs) return; const g0 = A.grant; A.grant = function (id) { const had = A.facts && A.facts[id] && A.facts[id].got, r = g0.apply(this, arguments); try { const f = A.facts && A.facts[id]; if (gala() && f && f.got && !had) A.note('Learned: ' + (f.name || id).toLowerCase(), 1, 'fact_' + id); } catch (e) {} return r; }; A.grant.gs = 1; };
  hook(); const s0 = G.start; G.start = function () { hook(); return s0.apply(this, arguments); };
})();
