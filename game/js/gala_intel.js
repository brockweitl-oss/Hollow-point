// PROVENANCE (gala) intel: readable target schedules and three facts earned in the world. Everything here is a no-op off the gala.
// Hooks for the other gala files, all on HP.gala:
//   learn('corvin'|'hale', how)  mark a routine as known          learned.{corvin,hale}   booleans, reset each run
//   schedule(who)                {learned, alive, broken, stops, at, next, leaveIn, eta, text}
//   facts.{relief,shift,code}    {id, name, got, text, at, level, x, y}   grant(id) gives one (once)
//   door                         {level, tx, ty, locked, code}  the coded staff door          checkIn()  seconds to Hale's next office stop
//   carryOver (default true)     a routine learned on an earlier visit is still known (profile.galaKnown); forget() clears it
'use strict';
(function () {
  const M = HP.missions && HP.missions.gala; if (!M) return;
  const G = HP.game, U = HP.ui, F = HP.fx, I = HP.input, T = HP.T, PP = HP.Player.prototype, dist = HP.dist, PI = Math.PI;
  const A = HP.gala = HP.gala || {};
  const KEYS = ['corvin', 'hale'], WHO = { corvin: 'CORVIN', hale: 'HALE' }, COL = { corvin: '#f2c14e', hale: '#7fd0ff' }, VIA = { corvin: 0, hale: 1 };
  const NAME = { corvin: { podium: 'ROSTRUM', workshop: 'RESTORATION', office: 'OFFICE', terrace: 'TERRACE', safe: 'SECURITY OFFICE' }, hale: { office: 'SECURITY OFFICE', floor: 'GALLERY', dock: 'RECEIVING BAY', roof: 'EAST ROOF', safe: 'SECURITY OFFICE' } };
  // the round as the mission file runs it: [n, level, tile x, tile y, dwell]. Replaced by the live stop objects when a run starts.
  const mkStop = ([n, level, x, y, dwell]) => ({ n, level, x: (x + .5) * T, y: (y + .5) * T, dwell });
  const PLAN = {
    corvin: { stops: [['podium', 0, 29.5, 14.5, 50], ['workshop', 0, 28, 7.6, 34], ['office', 1, 32, 5, 30], ['terrace', 1, 12, 3.05, 34]].map(mkStop), safe: mkStop(['safe', 0, 48.4, 7.4, 1e9]) },
    hale: { stops: [['office', 0, 49.5, 5.4, 40], ['floor', 0, 38.6, 23.6, 22], ['dock', 0, 45.5, 16.5, 26], ['roof', 1, 53, 29, 26]].map(mkStop), safe: mkStop(['safe', 0, 50.4, 5.6, 1e9]) },
  };
  const DOOR = { level: 0, tx: 41, ty: 7, name: 'the plant room side door' };
  const PROPS = { shift: { level: 0, x: 22.8 * T, y: 5.6 * T, label: 'READ SHIFT BOARD' }, code: { level: 0, x: 43.5 * T, y: 18.4 * T, label: 'READ CLIPBOARD' } };
  const FACTS = { relief: ['RELIEF CHECK-IN', 0, 49.5 * T, 7.5 * T], shift: ['SHIFT BOARD', PROPS.shift.level, PROPS.shift.x, PROPS.shift.y], code: ['DOOR CODE', 0, (DOOR.tx + .5) * T, (DOOR.ty + .5) * T] };
  A.facts = {}; for (const id in FACTS) { const [name, level, x, y] = FACTS[id]; A.facts[id] = { id, name, got: false, text: '', at: null, level, x, y }; }
  A.learned = { corvin: false, hale: false }; A.door = { ...DOOR, locked: false, code: '' }; if (A.carryOver == null) A.carryOver = true;
  const LEG = {}, LEN = {}, ROUTE = {};   // measured walk times, path lengths and drawn routes, kept for the session (the building does not change)
  const on = () => !!(G.gala && G.galaIntel && G.mission && G.mission.id === 'gala');
  const calm = e => e.state === 'idle' || e.state === 'patrol';
  const label = (k, st) => st ? (NAME[k][st.n] || String(st.room || st.n).toUpperCase()) : '';
  const clock = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const linkEnd = (k, level) => { const q = M.links[VIA[k]]; return q.a.level === level ? [q.a, q.b] : [q.b, q.a]; };
  const regular = (k, st) => PLAN[k].stops.includes(st);
  const known = () => (HP.profile.galaKnown = HP.profile.galaKnown || {});

  // ---------- routes and walking times ----------
  const pathLen = (lv, a, b) => { const L = G.levels && G.levels[lv], pts = L && G.mission === M ? L.path(a.x, a.y, b.x, b.y) : null; if (!pts) return { d: (Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) * 1.1, pts: [a, b] }; let d = 0, px = a.x, py = a.y; for (const q of pts) { d += dist(px, py, q.x, q.y); px = q.x; py = q.y; } return { d, pts: [{ x: a.x, y: a.y }, ...pts] }; };
  const span = (k, a, b) => { if (a.level === b.level) { const r = pathLen(a.level, a, b); return { d: r.d, segs: [{ level: a.level, pts: r.pts }] }; } const [e0, e1] = linkEnd(k, a.level), r0 = pathLen(a.level, a, e0), r1 = pathLen(b.level, e1, b); return { d: r0.d + r1.d, segs: [{ level: a.level, pts: r0.pts }, { level: b.level, pts: r1.pts }] }; };
  const legTime = (k, a, b) => { const key = k + ':' + a.n + '>' + b.n; if (LEG[key] != null) return LEG[key]; if (LEN[key] == null) LEN[key] = span(k, a, b).d; const e = G.gala && G.gala.who[k]; return Math.max(1, LEN[key] - 30) / ((e && e.def.walk) || 60); };
  function buildRoutes() { for (const k of KEYS) { const st = PLAN[k].stops; ROUTE[k] = st.map((a, i) => span(k, a, st[(i + 1) % st.length]).segs); } }

  // ---------- where he will be: a short forecast from the live schedule state ----------
  function timeline(k, steps) {
    const S = G.gala, e = S && S.who[k]; if (!e || e.dead || S.lock || e.gs.spooked) return null;
    const s = e.gs, st = PLAN[k].stops, N = G.galaIntel, tr = N.tr[k], out = []; let i = s.i, cur;
    const walkLeft = to => { if (tr.remAt == null || S.t - tr.remAt > 1 || tr.remTo !== to) { const key = tr.from ? k + ':' + tr.from + '>' + to.n : ''; tr.rem = LEG[key] != null && tr.leftAt != null ? Math.max(1, LEG[key] - (S.t - tr.leftAt)) : Math.max(1, span(k, e, to).d - 30) / e.def.walk; tr.remAt = S.t; tr.remTo = to; } return Math.max(0, tr.rem - (S.t - tr.remAt)); };
    // Hale never shares the hall with the lot: the windows in which the director's schedule points at the rostrum
    const wins = []; if (k === 'hale') { const ct = timeline('corvin', 5) || []; ct.forEach((q, j) => { if (q.stop.n === 'podium') wins.push([j ? ct[j - 1].leave : 0, q.leave]); }); }
    const podium = (t0, t1) => { for (const w of wins) if (w[0] < t1 && w[1] > t0) return Math.max(w[0], t0); return null; };
    const cut = (q, sat) => { if (k !== 'hale' || q.stop.n !== 'floor') return q; const tp = podium(q.arrive, q.leave); if (tp != null) q.leave = Math.min(q.leave, Math.max(tp, q.arrive + Math.max(0, 2 - (sat || 0)))); return q; };
    if (s.lure) { const lu = s.lure, left = s.phase === 'dwell' ? Math.max(0, lu.dwell - s.t) : walkLeft(lu) + lu.dwell; out.push({ stop: lu, arrive: s.phase === 'dwell' ? 0 : left - lu.dwell, leave: left, here: s.phase === 'dwell', lure: true }); const a = left + Math.max(1, span(k, lu, st[i]).d - 30) / e.def.walk; cur = { stop: st[i], arrive: a, leave: a + st[i].dwell }; out.push(cur); }
    else if (s.phase === 'dwell' && s.stop === st[i]) { cur = cut({ stop: st[i], arrive: 0, leave: Math.max(0, st[i].dwell - s.t), here: true }, s.t); out.push(cur); }
    else { const a = walkLeft(st[i]), tp = k === 'hale' && st[i].n === 'floor' ? podium(0, a) : null;
      if (tp != null) { i = (i + 1) % st.length; const b = tp + Math.max(1, span(k, e, st[i]).d - 30) / e.def.walk; cur = { stop: st[i], arrive: b, leave: b + st[i].dwell }; }   // turned round on the way
      else cur = cut({ stop: st[i], arrive: a, leave: a + st[i].dwell });
      out.push(cur); }
    for (let n = 0; n < (steps || 5); n++) {
      let ni = (i + 1) % st.length;
      let dep = cur.leave; if (k === 'hale' && st[ni].n === 'floor') { const tp = podium(dep, dep + legTime(k, cur.stop, st[ni])); if (tp != null) { ni = (ni + 1) % st.length; dep = tp; } }
      const a = dep + legTime(k, cur.stop, st[ni]); cur = cut({ stop: st[ni], arrive: a, leave: a + st[ni].dwell }); out.push(cur); i = ni;
    }
    return out;
  }
  A.schedule = k => {
    const S = G.gala, e = on() && S.who[k]; if (!e) return null;
    const r = { who: k, learned: !!A.learned[k], alive: !e.dead, broken: !!(S.lock || e.gs.spooked), stops: PLAN[k].stops.map(q => ({ n: q.n, name: label(k, q), level: q.level, x: q.x, y: q.y, dwell: q.dwell })), at: null, next: null, leaveIn: null, eta: null, text: '' };
    if (!r.alive) return r;
    if (r.broken) { r.text = A.learned[k] || A.facts.shift.got ? 'ROUTINE BROKEN · HELD IN ' + label(k, PLAN[k].safe) : 'ROUTINE BROKEN'; return r; }
    if (!r.learned) { r.text = 'WATCH HIM TO LEARN HIS ROUTINE'; return r; }
    const tl = timeline(k, 2); if (!tl) return r; const nx = tl[0].here ? tl[1] : tl[0];
    if (tl[0].here) { r.at = label(k, tl[0].stop); r.leaveIn = tl[0].leave; }
    r.next = label(k, nx.stop); r.nextN = nx.stop.n; r.eta = nx.arrive; r.text = (r.at ? 'AT ' + r.at + ' · ' : '') + 'NEXT: ' + r.next + ' in ' + clock(r.eta); return r;
  };
  A.checkIn = () => { const S = G.gala, e = on() && S.who.hale; if (!e || e.dead) return null; const tl = timeline('hale', 5); if (!tl) return null; for (const q of tl) if (q.stop.n === 'office') return q.arrive; return null; };

  // two posts standing together with the talking habit, both at ease
  const talking = e => { const h = e.gh, q = h && h.partner; return !!(q && !e.dead && !e.galaT && h.kind === 'chat' && e.state === 'idle' && !q.dead && !q.galaT && q.state === 'idle' && q.level === e.level && q.gh && q.gh.partner === e && dist(e.x, e.y, q.x, q.y) < 260); };
  // ---------- learning ----------
  A.learn = (k, how) => {
    if (!KEYS.includes(k) || !on() || A.learned[k]) return false;
    A.learned[k] = true; G.galaIntel.how[k] = how || 'intel'; known()[k] = 1; try { HP.saveProfile && HP.saveProfile(); } catch (e) { }
    U.addFeed('ROUTINE LEARNED  ' + (k === 'hale' ? 'Hale' : 'Corvin') + ': ' + PLAN[k].stops.map(q => label(k, q)).join(' › ') + '. It is on your map', COL[k]);
    HP.audio.play('loot_rare'); return true;
  };
  A.forget = () => { HP.profile.galaKnown = {}; for (const k of KEYS) A.learned[k] = false; };
  A.grant = id => {
    const f = A.facts[id]; if (!f || !on() || f.got) return false; const S = G.gala, N = G.galaIntel;
    f.got = true; f.at = S.t; N.got[id] = S.t;
    if (id === 'relief') f.text = 'Every post checks in with the security office each time Hale sits down there. Relief walks on the check-in.';
    if (id === 'shift') f.text = 'On any alarm Hale holds ' + (PLAN.hale.safe.room || 'the security office') + ' and the director is walked there.';
    if (id === 'code') f.text = 'Code ' + A.door.code + ' opens ' + DOOR.name + ' off the east stair.';
    U.addFeed('INTEL  ' + (id === 'relief' ? 'posts check in with the security office each time Hale sits down there. Relief walks on the check-in' : id === 'shift' ? 'shift board: on an alarm Hale holds ' + (PLAN.hale.safe.room || 'the security office') : 'porter\'s clipboard: ' + DOOR.name + ', code ' + A.door.code), '#8fd0ff');
    HP.audio.play('loot_rare'); if (id === 'shift') A.learn('hale', 'shift board'); return true;
  };

  // ---------- per run ----------
  const st0 = G.start; G.start = function (m) {
    const r = st0.apply(this, arguments); G.galaIntel = null;
    for (const id in A.facts) { A.facts[id].got = false; A.facts[id].at = null; A.facts[id].text = ''; } for (const k of KEYS) A.learned[k] = false; A.door.locked = false;
    if (!m || m.id !== 'gala' || !G.gala) return r;
    const S = G.gala;
    // take the real stop objects out of the mission's own schedule, so names and times here can never drift from the routine.
    // rs0 is the mission's own restore, as it stood when this file loaded: later wrappers are not run for this read.
    try { for (const k of KEYS) { const e = S.who[k]; if (!e) continue; const keep = { ...e.gs }, got = []; for (let i = 0; i < 8; i++) { try { rs0.call(M, { schedules: { [k]: { i } } }); } catch (err) { break; } const st = e.gs.stop; if (!st || got.includes(st)) break; got.push(st); } let safe = null; try { rs0.call(M, { schedules: { [k]: { i: 0, spooked: true } } }); safe = e.gs.stop; } catch (err) { } Object.assign(e.gs, keep); if (!keep.spooked) delete e.gs.spooked; if (got.length > 1) PLAN[k] = { stops: got, safe: safe && !got.includes(safe) ? safe : PLAN[k].safe }; } S.phase = undefined; } catch (err) { console.warn('gala_intel plan', err); }
    for (const key in LEN) delete LEN[key];
    const N = G.galaIntel = { how: {}, got: {}, tr: {}, hearT: 0, hearS: 0, tipDoor: false, hT: 0 };
    for (const k of KEYS) N.tr[k] = { idx: 0, cur: null, was: null, seen: -9, seenN: null, watchT: 0, from: null, leftAt: null, clean: false, remAt: null };
    A.door.code = String(1000 + Math.floor(Math.random() * 9000)); A.door.locked = true;
    const L = G.levels[DOOR.level], d = L.doors.get(DOOR.ty * L.w + DOOR.tx);
    if (d) { const w0 = L.walkable; L.walkable = function (tx, ty, who) { if (who === G.player && tx === DOOR.tx && ty === DOOR.ty && A.door.locked && !(d.open > .6) && on()) return false; return w0.apply(this, arguments); }; } else A.door.locked = false;
    try { buildRoutes(); } catch (err) { console.warn('gala_intel routes', err); }
    if (A.carryOver) for (const k of KEYS) if (known()[k]) { A.learned[k] = true; N.how[k] = 'earlier visit'; }
    if (KEYS.some(k => A.learned[k])) U.addFeed('ROUTINE KNOWN  you have watched ' + KEYS.filter(k => A.learned[k]).map(k => k === 'hale' ? 'Hale' : 'Corvin').join(' and ') + ' before. The round is on your map', '#8fd0ff');
    return r;
  };
  // checkpoints keep what you know
  const sv0 = M.saveState; M.saveState = function () { const r = sv0.apply(this, arguments); if (r && G.galaIntel) { const N = G.galaIntel; r.intel = structuredClone({ learned: A.learned, how: N.how, got: N.got, locked: A.door.locked, code: A.door.code, texts: Object.fromEntries(Object.keys(A.facts).map(id => [id, A.facts[id].text])) }); } return r; };
  const rs0 = M.restoreState; M.restoreState = function (saved) { const r = rs0.apply(this, arguments); const q = saved && saved.intel, N = G.galaIntel; if (G.gala) delete G.gala.intel; if (q && N) { for (const k of KEYS) A.learned[k] = !!q.learned[k]; N.how = q.how || {}; N.got = q.got || {}; A.door.locked = !!q.locked; A.door.code = q.code; for (const id in A.facts) { const f = A.facts[id]; f.got = N.got[id] != null; f.at = f.got ? N.got[id] : null; f.text = f.got ? q.texts[id] : ''; } } return r; };

  // the coded door stays shut for you. Staff still walk through it, and a door charge still takes it off its hinges.
  const ud0 = G.updateDoors; G.updateDoors = function (dt) {
    ud0.apply(this, arguments); if (!on() || !A.door.locked) return;
    const L = G.levels[DOOR.level], d = L.doors.get(DOOR.ty * L.w + DOOR.tx); if (!d || d.breached) { A.door.locked = false; return; }
    const cx = (DOOR.tx + .5) * T, cy = (DOOR.ty + .5) * T; for (const e of G.enemies) if (!e.dead && e.level === DOOR.level && dist(e.x, e.y, cx, cy) < T * 1.25) return;
    if (d.open <= .6) { d.open = 0; d.hold = 0; }
  };

  const us0 = G.updateSecurity; G.updateSecurity = function (dt) {
    us0.apply(this, arguments); if (!on() || G.done) return;
    const S = G.gala, N = G.galaIntel, p = G.player, quiet = G.alert === 0 && !p.dead;
    for (const k of KEYS) {
      const e = S.who[k], tr = N.tr[k]; if (!e || e.dead) continue; const s = e.gs, reg = !s.lure && !S.lock && !s.spooked && regular(k, s.stop), key = s.phase + ':' + (s.stop && s.stop.n);
      if (!calm(e)) tr.clean = false;
      if (s.stop && !reg && !s.lure && !S.lock && !s.spooked) { const j = PLAN[k].stops.findIndex(q => q.n === s.stop.n); if (j >= 0) PLAN[k].stops[j] = s.stop; continue; }   // the plan could not be read at the start: adopt the live stop
      if (key !== tr.was) {
        if (s.phase === 'dwell' && reg) { if (tr.cur !== s.stop.n || tr.wasPhase === 'go') { tr.idx++; tr.watchT = 0; } if (tr.clean && tr.from && tr.from !== s.stop.n && tr.leftAt != null) LEG[k + ':' + tr.from + '>' + s.stop.n] = S.t - tr.leftAt; tr.cur = s.stop.n; tr.from = s.stop.n; tr.leftAt = null; }
        else if (s.phase === 'go') { if (!reg) { tr.clean = false; tr.from = null; tr.leftAt = null; } else if (tr.wasPhase === 'dwell' && tr.from) { tr.leftAt = S.t; tr.clean = true; } tr.remAt = null; }
        tr.was = key; tr.wasPhase = s.phase;
      }
      // watched through two appointments in a row, unseen
      if (A.learned[k] || !reg || s.phase !== 'dwell' || !quiet || !calm(e) || e.level !== p.level || tr.seen === tr.idx) continue;
      if (dist(p.x, p.y, e.x, e.y) < 620 && G.levels[p.level].los(p.x, p.y, e.x, e.y)) tr.watchT += dt; else continue;
      if (tr.watchT < 1.5) continue;
      if (tr.seen === tr.idx - 1 && tr.seenN && tr.seenN !== s.stop.n) A.learn(k, 'watched');
      else U.addFeed((k === 'hale' ? 'HALE' : 'CORVIN') + '  at ' + label(k, s.stop) + '. Watch his next stop too and you have his routine', COL[k]);
      tr.seen = tr.idx; tr.seenN = s.stop.n;
    }
    // the mission's own overheard line about the director's round counts as learning it
    if (!A.learned.corvin) { const g = S.gos && S.gos.find(q => q.s >= 3 && /Every round/.test(q.q.feed)); if (g) A.learn('corvin', 'overheard'); }
    // two guards talking: stand in earshot without drawing a look and the relief arrangement comes out
    if (!A.facts.relief.got) {
      // the building always has one pair of posts with something to say to each other
      N.pairT = (N.pairT || 0) - dt; if (N.pairT <= 0 && S.t > 1) { N.pairT = 5; if (!G.enemies.some(talking)) { const posts = G.enemies.filter(e => !e.dead && !e.galaT && e.weapon && e.state === 'idle' && !e.def.boss); let best = null; for (const e of posts) for (const q of posts) { if (q === e || q.level !== e.level) continue; const d = dist(e.x, e.y, q.x, q.y); if (d < 260 && (!best || d < best[2]) && G.levels[e.level].los(e.x, e.y, q.x, q.y)) best = [e, q, d]; } if (best) { for (const e of best.slice(0, 2)) if (e.gh && e.gh.kind === 'chat' && e.gh.partner && e.gh.partner.gh && e.gh.partner.gh.partner === e) e.gh.partner.gh = null; best[0].gh = { kind: 'chat', partner: best[1], lead: true, on: false, t: 3, say: 1 }; best[1].gh = { kind: 'chat', partner: best[0], on: false, t: 0 }; } } }
      let pair = null; if (quiet) for (const e of G.enemies) { const h = e.gh; if (e.level !== p.level || !talking(e)) continue; const q = h.partner; if (e.sus > .2 || q.sus > .2) continue; if (Math.min(dist(p.x, p.y, e.x, e.y), dist(p.x, p.y, q.x, q.y)) < 240) { pair = h.lead ? [e, q] : [q, e]; break; } }
      if (pair) { N.hearT += dt; const say = (e, s) => F.texts.push({ x: e.x, y: e.y - 42, s, color: '#9fb0c2', t: 0, life: 2.4, level: e.level, big: false });
        if (N.hearS < 1 && N.hearT > .5) { N.hearS = 1; say(pair[0], 'When is relief?'); } if (N.hearS < 2 && N.hearT > 2.3) { N.hearS = 2; say(pair[1], 'Next check-in. When the chief sits down.'); }
        if (N.hearT >= 4) A.grant('relief'); } else { N.hearT = Math.max(0, N.hearT - dt * .5); if (N.hearT <= 0) N.hearS = 0; }
    }
  };

  // ---------- ACT: read the board, read the clipboard, key the door ----------
  const cx0 = PP.context; PP.context = function () {
    cx0.apply(this, arguments); if (!on() || this.state !== 'normal' || this.drag || this.hidden || this.dead) return;
    if (this.ctx && !['vault', 'loot'].includes(this.ctx.kind)) return;
    for (const id of ['shift', 'code']) { const q = PROPS[id]; if (!A.facts[id].got && this.level === q.level && dist(this.x, this.y, q.x, q.y) < 64) { this.ctx = { kind: 'galaIntel', label: q.label, fact: id }; return; } }
    if (A.door.locked && this.level === DOOR.level && dist(this.x, this.y, (DOOR.tx + .5) * T, (DOOR.ty + .5) * T) < 62) this.ctx = { kind: 'galaIntel', label: A.facts.code.got ? 'ENTER CODE' : 'TRY DOOR', door: true };
  };
  const da0 = PP.doAction; PP.doAction = function () {
    const c = this.ctx; if (!c || c.kind !== 'galaIntel' || !on()) return da0.apply(this, arguments);
    this.ctx = null;
    if (c.fact) { A.grant(c.fact); return; }
    const x = (DOOR.tx + .5) * T, y = (DOOR.ty + .5) * T;
    if (A.facts.code.got) { A.door.locked = false; G.galaIntel.opened = G.gala.t; F.text(x, y - 30, 'CODE ACCEPTED', '#7fe0a0', DOOR.level, true); HP.audio.play('loot_rare'); U.addFeed('UNLOCKED  ' + DOOR.name + ' is open to you', '#7fe0a0'); }
    else { F.text(x, y - 30, 'LOCKED · KEYPAD', '#ff9a80', DOOR.level); HP.audio.play('door', x, y, .5, 1.3); if (!G.galaIntel.tipDoor) { G.galaIntel.tipDoor = true; U.addFeed('LOCKED  ' + DOOR.name + ' wants a code. The porter who moves the crates writes his down', '#c9d2dc'); } }
  };

  // ---------- drawing: props in the world ----------
  const ds0 = G.drawSecurity; G.drawSecurity = function (c, p, L, onS, t) {
    ds0.apply(this, arguments); if (!on()) return;
    const b = PROPS.shift, q = PROPS.code;
    if (p.level === b.level && onS(b.x, b.y, 40)) { c.save(); c.translate(b.x, b.y); c.fillStyle = '#2a2018'; c.fillRect(-4, -15, 9, 30); c.fillStyle = '#b08a55'; c.fillRect(-2, -13, 6, 26); c.fillStyle = '#e9e4d4'; for (const y of [-11, -4, 3]) c.fillRect(-1, y, 4, 5); c.fillStyle = A.facts.shift.got ? '#6f8f7a' : '#c8402f'; c.fillRect(0, -10, 2, 2); c.restore(); }
    if (p.level === q.level && onS(q.x, q.y, 40)) { c.save(); c.translate(q.x, q.y); c.rotate(-.3); c.fillStyle = '#5a3d24'; c.fillRect(-6, -8, 12, 16); c.fillStyle = '#ece8da'; c.fillRect(-5, -6, 10, 13); c.fillStyle = '#8a8f96'; c.fillRect(-3, -9, 6, 3); c.fillStyle = A.facts.code.got ? '#9aa39b' : '#44505c'; for (const y of [-3, 0, 3]) c.fillRect(-3, y, 6, 1); c.restore(); }
    if (p.level === DOOR.level) { const x = (DOOR.tx + .5) * T, y = (DOOR.ty + .5) * T; if (onS(x, y, 40)) for (const sx of [-1, 1]) { c.fillStyle = '#1a2026'; c.fillRect(x + sx * 15 - 3, y - 29, 6, 9); c.fillStyle = A.door.locked ? '#e0503c' : '#58d07a'; c.fillRect(x + sx * 15 - 1, y - 27, 2, 2); } }
  };

  // ---------- HUD: one line under the objective stack ----------
  const d0 = U.draw; U.draw = function (c, W, H, rdt) {
    const r = d0.apply(U, arguments); if (!on() || U.screen !== 'play' || U.ban) return r;   // the banner owns this strip while it is up
    const o = G.objective(), k = I.uiScale || 1, rows = [], first = o && KEYS.includes(o.id) ? o.id : null;
    for (const id of KEYS) { const sc = A.schedule(id); if (!sc || !sc.alive || !sc.text) continue; if (id === first || (sc.learned && !sc.broken)) rows.push([id, sc]); }
    let y = (U.hudNext != null ? U.hudNext : (W < H ? 188 : 60) * k) + (G.rt && G.rt.on ? 21 : 5) * k;
    c.save(); c.font = `600 ${9.5 * k}px system-ui,-apple-system,Segoe UI,sans-serif`; c.textAlign = 'center';
    for (const [id, sc] of rows) { const str = WHO[id] + ' · ' + sc.text, w = Math.min(W * .62, c.measureText(str).width + 16 * k); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(W / 2 - w / 2, y - 10 * k, w, 14 * k); c.fillStyle = COL[id]; c.fillRect(W / 2 - w / 2, y - 10 * k, 2, 14 * k); c.fillStyle = sc.learned ? '#e6ebf0' : '#aeb8c4'; c.fillText(str, W / 2 + 1, y, W * .6); y += 16 * k; }
    c.restore(); A.hudY = y; return r;
  };

  // ---------- maps ----------
  // c is in pixels; z turns world units into them
  function overlay(c, lv, z, W, H, live) {
    const dash = Math.max(2, z * T * .32), fs = Math.max(9, Math.min(11, z * T * 1.15)), boxes = [];
    const place = (s, x, y, col) => { c.font = '700 ' + fs + 'px system-ui,sans-serif'; const w = c.measureText(s).width + 6, h = fs + 4; let bx = 0, by = 0, ok = false; for (const [ox, oy] of [[6, -h - 3], [6, 4], [-w - 6, -h - 3], [-w - 6, 4], [-w / 2, -h - 9], [-w / 2, 9], [6, -2 * h - 4], [6, h + 6], [-w - 6, -2 * h - 4], [-w - 6, h + 6], [-w / 2, -2 * h - 10], [-w / 2, h + 10], [14, -3 * h - 5], [14, 2 * h + 7], [-w - 14, -3 * h - 5], [-w - 14, 2 * h + 7]]) { bx = HP.clamp(x + ox, 1, W - w - 1); by = HP.clamp(y + oy, 1, H - h - 1); if (!boxes.some(b => b[0] < bx + w && b[2] > bx && b[1] < by + h && b[3] > by)) { ok = true; break; } } boxes.push([bx, by, bx + w, by + h]); c.fillStyle = 'rgba(6,11,16,.86)'; c.fillRect(bx, by, w, h); c.fillStyle = col; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, bx + 3, by + h / 2 + .5); c.textBaseline = 'alphabetic'; return ok; };
    c.save(); c.lineJoin = 'round';
    const lines = [];
    for (const k of KEYS) {
      const e = live ? G.gala.who[k] : null; if (live && (!e || e.dead)) continue;
      const lrn = live ? A.learned[k] : !!(A.carryOver && known()[k]), sc = live ? A.schedule(k) : null;
      if (live) lines.push([WHO[k] + '  ' + sc.text, lrn ? COL[k] : '#aeb8c4']);
      if (!lrn) continue;
      const st = PLAN[k].stops, col = COL[k];
      c.strokeStyle = col; c.globalAlpha = .9; c.lineWidth = Math.max(1.2, z * T * .16); c.setLineDash([dash * .45, dash]); c.lineCap = 'round';
      st.forEach((a, i) => { const b = st[(i + 1) % st.length], segs = (ROUTE[k] && ROUTE[k][i]) || (a.level === b.level ? [{ level: a.level, pts: [a, b] }] : [{ level: a.level, pts: [a, linkEnd(k, a.level)[0]] }, { level: b.level, pts: [linkEnd(k, a.level)[1], b] }]); for (const sg of segs) { if (sg.level !== lv) continue; c.beginPath(); sg.pts.forEach((q, j) => j ? c.lineTo(q.x * z, q.y * z) : c.moveTo(q.x * z, q.y * z)); c.stroke(); } });
      c.setLineDash([]); c.globalAlpha = 1;
      const off = st.filter(q => q.level !== lv);
      st.forEach((q, i) => { if (q.level !== lv) return; const x = q.x * z, y = q.y * z, r = Math.max(3.2, z * T * .55), nxt = sc && sc.nextN === q.n; c.fillStyle = '#0a1016'; c.beginPath(); c.arc(x, y, r + 1.2, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); boxes.push([x - r - 2, y - r - 2, x + r + 2, y + r + 2]); place((i + 1) + ' ' + label(k, q) + (nxt ? '  ' + clock(sc.eta) : ''), x, y, nxt ? '#ffffff' : col); });
      if (off.length && off.length < st.length) { const q = linkEnd(k, lv)[0]; place((off[0].level > lv ? '▲ ' : '▼ ') + off.map(s => label(k, s)).join(', '), q.x * z, q.y * z, col); }
    }
    if (live) for (const id in A.facts) { const f = A.facts[id]; if (!f.got || f.level !== lv) continue; const x = f.x * z, y = f.y * z, r = Math.max(3.5, z * T * .6); c.fillStyle = '#0a1016'; c.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2); c.fillStyle = '#8fd0ff'; c.fillRect(x - r, y - r, r * 2, r * 2); c.fillStyle = '#0a1016'; c.font = '800 ' + (r * 1.7) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('i', x, y + .5); c.textBaseline = 'alphabetic'; boxes.push([x - r, y - r, x + r, y + r]); place(id === 'code' ? 'CODE ' + A.door.code : f.name, x, y, '#bfe4ff'); }
    c.restore(); return lines;
  }
  // pause map: settings.js redraws it on open, floor change and resize, and rebuilds the floor buttons each time
  function overMap() {
    const keyBox = document.getElementById('map-key'); let key = document.getElementById('gi-key');
    if (!on()) { if (key) key.remove(); return; } if (U.screen !== 'map') return;
    if (!key && keyBox) { key = document.createElement('span'); key.id = 'gi-key'; key.style.cssText = 'display:block;line-height:1.45;font-weight:600;letter-spacing:.02em'; keyBox.appendChild(key); }
    // the forecast lines sit in the map key, under the plan, so they never cover it. A change in their height asks the map to lay itself out again.
    if (key) { const html = KEYS.map(k => { const sc = A.schedule(k); return sc && sc.alive ? '<span style="white-space:nowrap;margin:0 8px;color:' + (sc.learned ? COL[k] : '#aeb8c4') + '">' + (sc.learned ? '┄ ' : '') + WHO[k] + ' · ' + sc.text + '</span>' : ''; }).join(''); if (key.giHtml !== html) { const h0 = key.offsetHeight; key.giHtml = html; key.innerHTML = html; if (key.offsetHeight !== h0) window.dispatchEvent(new Event('resize')); } }
    const cv = document.getElementById('map-cv'), lvEl = document.getElementById('map-lv'); if (!cv || !cv.clientWidth) return;
    const btns = lvEl ? [...lvEl.children] : [], lv = Math.max(0, btns.findIndex(b => b.classList.contains('sel'))), L = G.levels[lv] || G.levels[0], W = cv.clientWidth, H = cv.clientHeight;
    if (btns[0] && cv.giFor === btns[0]) return; cv.giFor = btns[0] || null;   // one overlay per redraw: the floor buttons are rebuilt each time the plan is
    const c = cv.getContext('2d'); c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); overlay(c, lv, W / (L.w * T), W, H, true); A.mapDrawn = { lv, t: G.gala.t };
  }
  function overBrief() {
    const m = HP.mission && HP.mission(); if (!m || m.id !== 'gala' || U.screen !== 'brief') return; const cv = document.getElementById('rt-map'); if (!cv || !cv.clientWidth || !KEYS.some(k => A.carryOver && known()[k])) return;
    const b = document.querySelector('#br-plan [data-lv][aria-pressed="true"]'), lv = b ? +b.dataset.lv : (m.start ? m.start.level : 0), W = cv.clientWidth, H = cv.clientHeight, w = Math.max(...(m.levels[lv] || m.levels[0]).map(r => r.length));
    const c = cv.getContext('2d'); c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); overlay(c, lv, W / (w * T), W, H, false); A.briefDrawn = lv;
  }
  const go0 = HP.go; HP.go = function (w) { const r = go0.apply(this, arguments); try { if (w === 'map') { overMap(); watchMap(); } else if (w === 'brief') overBrief(); } catch (e) { console.warn('gala_intel map', e); } return r; };
  const watchMap = () => { const el = document.getElementById('map-lv'); if (!el || el.giObs) return; el.giObs = new MutationObserver(() => { try { overMap(); } catch (e) { } }); el.giObs.observe(el, { childList: true }); };
  watchMap(); if (!document.getElementById('map-lv')) window.addEventListener('load', watchMap);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#br-plan [data-lv]')) try { overBrief(); } catch (err) { } });
  window.addEventListener('resize', () => { try { overBrief(); } catch (e) { } });

  // ---------- pause screen: what you know ----------
  const pz0 = HP.pause; HP.pause = function () {
    const r = pz0.apply(this, arguments); let el = document.getElementById('pz-gi'); if (el) el.remove(); const scr = document.getElementById('scr-pause'); if (!scr || !on() || U.screen !== 'pause') return r;
    el = document.createElement('div'); el.id = 'pz-gi'; el.style.cssText = 'max-width:520px;margin:4px auto 8px;font-size:11.5px;line-height:1.45;color:#cfd6de;text-align:center';
    const esc = s => String(s).replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
    let h = '<div style="letter-spacing:.14em;font-weight:600;color:#8fd0ff">INTEL</div>';
    for (const k of KEYS) { const sc = A.schedule(k); if (sc && sc.alive) h += '<div data-gi="' + k + '"><b style="color:' + COL[k] + '">' + WHO[k] + '</b> ' + esc(sc.text) + '</div>'; }
    const ci = A.facts.relief.got ? A.checkIn() : null;
    h += '<div>' + Object.values(A.facts).map(f => '<span data-gi="' + f.id + '" title="' + esc(f.text) + '" style="margin:0 7px;white-space:nowrap;color:' + (f.got ? '#bfe4ff' : '#6f7a86') + '">' + (f.got ? '✓ ' : '□ ') + f.name + (f.got && f.id === 'code' ? ' ' + A.door.code : '') + (f.got && f.id === 'relief' && ci != null ? (ci <= 0 ? ' NOW' : ' in ' + clock(ci)) : '') + '</span>').join('') + '</div>';
    el.innerHTML = h; const after = document.getElementById('pz-rt') || scr.querySelector('h2') || scr.firstElementChild; if (after && after.parentNode) after.parentNode.insertBefore(el, after.nextSibling); return r;
  };
  A.intel = { PLAN, LEG, timeline, overlay, PROPS };
})();
