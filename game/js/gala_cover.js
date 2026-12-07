// "Provenance" only. The porter's pass is a disguise with limits, and getting caught out is a close call before it is a firefight.
//  - zones: tile rects from the museum plan. Guests belong on the public floor. The porter's pass adds the service corridor, restoration and receiving.
//    Everything else behind a staff door, and the whole upper storey, is out of bounds for both.
//  - the officers (the names) know the porter's face: stand inside five tiles of one, in his view, for four seconds and he sees through it.
//  - a guard who catches you out of bounds or out of character stops, faces you and counts. Walk off or break his line and he lets it go,
//    stand still where you belong and you pass, touch him and it is the usual chain. Only a full ring on a man still in the wrong blows the cover.
// Reaches the engine through wraps only (G.start, Player.update, Enemy.perceive / spot / s_challenge, ui.addFeed / draw, HP.go for the pause map). Other gala files use HP.gala.cover.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, T = 48, EP = HP.Enemy.prototype, PP = HP.Player.prototype, dist = HP.dist, pick = HP.pick, M = HP.missions.gala;
  HP.gala = HP.gala || {};
  if (!M) return;
  const SEE_T = 4, SEE_R = 5 * T, MADE_R = 5.5 * T, RING = 4, RING_STRICT = 2.5, RING_MIN = 1.2, SHORTEN = .7, SIGHT = 13 * T;

  // ---------------- zones ----------------
  const PUBLIC = M.guest.zones.slice();                                                     // read while no run is live: the guest rooms as the mission wrote them
  const ROOMS = [                                                                           // where the pass is good
    { id: 'floor', name: 'AUCTION FLOOR', level: 0, r: [19, 14, 40, 29], pass: 0 },
    { id: 'cloakroom', name: 'CLOAKROOM', level: 0, r: [18, 30, 23, 36], pass: 0 },
    { id: 'corridor', name: 'SERVICE CORRIDOR', level: 0, r: [7, 11, 52, 13], pass: 1 },
    { id: 'restoration', name: 'RESTORATION', level: 0, r: [24, 4, 33, 10], pass: 1 },
    { id: 'receiving', name: 'RECEIVING BAY', level: 0, r: [41, 14, 52, 19], pass: 1 },
  ];
  const CLOSED = [                                                                          // where it is not: shaded on the maps
    { id: 'kitchen', name: 'KITCHEN', level: 0, r: [7, 4, 17, 10] },
    { id: 'stairs', name: 'STAFF STAIRS', level: 0, r: [18, 4, 23, 10] },
    { id: 'plant', name: 'PLANT ROOM', level: 0, r: [34, 4, 41, 10] },
    { id: 'roofstair', name: 'ROOF STAIR', level: 0, r: [42, 4, 46, 10] },
    { id: 'security', name: 'SECURITY ROOM', level: 0, r: [47, 4, 52, 10] },
    { id: 'office', name: 'DIRECTOR\'S OFFICE', level: 1, r: [24, 4, 34, 10] },
    { id: 'upstairs', name: 'UPSTAIRS', level: 1, r: [6, 3, 53, 37] },
  ];
  const PORTER = PUBLIC.concat(ROOMS.filter(z => z.pass).map(z => z.r));
  const inR = (r, tx, ty) => tx >= r[0] && ty >= r[1] && tx <= r[2] && ty <= r[3];
  const hasPass = () => G.mission === M && !!(G.obj && G.obj.porter && G.obj.porter.done);
  // gala_staff can move the sale to the print room (HP.gala.state.relocated). The grand gallery is then shut to everyone and the print room is the auction floor
  const HALL = PUBLIC.find(r => r[0] === 19 && r[1] === 14 && r[2] === 40 && r[3] === 29), SALON = [43, 31, 52, 36], PUBLIC_M = PUBLIC.filter(r => r !== HALL), PORTER_M = PORTER.filter(r => r !== HALL);
  const moved = () => !!(HP.gala.state && HP.gala.state.relocated) && !!G.cover;
  const list = pass => moved() ? (pass ? PORTER_M : PUBLIC_M) : (pass ? PORTER : PUBLIC);
  M.guest = { level: 0, get zones() { return list(hasPass()); } };                          // one list for the engine's guest rule and for this file
  const allowed = (level, tx, ty, pass) => level === 0 && list(pass).some(r => inR(r, tx, ty));
  const zoneAt = (level, x, y, pass) => {
    const tx = Math.floor(x / T), ty = Math.floor(y / T), ps = pass == null ? hasPass() : !!pass, ok = allowed(level, tx, ty, ps);
    if (level === 0 && moved()) { if (inR(HALL, tx, ty)) return { allowed: false, id: 'hall', name: 'GRAND GALLERY', tx, ty }; if (inR(SALON, tx, ty)) return { allowed: true, id: 'floor', name: 'AUCTION FLOOR', tx, ty }; }
    const z = (ok ? ROOMS : CLOSED).find(q => q.level === level && inR(q.r, tx, ty));
    return { allowed: ok, id: z ? z.id : ok ? 'public' : 'outside', name: z ? z.name : ok ? 'PUBLIC FLOOR' : 'OUT OF BOUNDS', tx, ty };
  };

  // ---------------- state ----------------
  const on = () => !!(G.cover && G.mission && G.mission.id === 'gala');
  const say = (e, s, col, life) => F.texts.push({ x: e.x, y: e.y - 44, s, color: col || '#ffd060', t: 0, life: life || 2.8, level: e.level, big: false });
  const quietFor = p => G.time - (p.an.fireAt == null ? -99 : p.an.fireAt);
  // what a porter (or a guest) does not do in front of people
  const ACRO = { roll: 1, slide: 1, dive: 1, vault: 1, mvthru: 1, breach: 1 };
  const conduct = p => p.drag ? 'body' : p.hostage ? 'body' : quietFor(p) < 5 || p.firing ? 'weapon' : p.stance !== 'stand' ? 'crouch' : (p.sprinting || G.time - (p.cvRunAt || -9) < .35) ? 'run' : ACRO[p.state] ? 'run' : null;
  const violation = p => zoneAt(p.level, p.x, p.y).allowed ? conduct(p) : 'bounds';
  const isOfficer = e => !!(e.def && e.def.officer) || e.type === 'officer';
  const bodyguard = e => e.name === 'CORVIN\'S MAN' || G.enemies.some(o => o !== e && o.tag && !o.dead && o.level === e.level && dist(o.x, o.y, e.x, e.y) < 4.5 * T) && !e.tag;
  const sight = (e, p, L) => !p.dead && !p.hidden && !(p.vanishT > 0) && p.level === e.level && dist(e.x, e.y, p.x, p.y) < SIGHT && L.los(e.x, e.y, p.x, p.y);
  const eligible = e => {
    const p = G.player, S = G.cover; if (!S || S.off || HP.gala.coverOff) return false;
    return !e.dead && e.weapon && e.type !== 'dog' && !e.gdSurr && !e.grabbed && !(e.stag > 0) && !(e.blind > 0) && !(e.hostileT > 0) && !e.gknow && e.hp >= (e.cvHp0 == null ? e.hp : e.cvHp0) &&
      G.alert < 3 && !G.alarm.on && !G.panicAt && !(G.gala && G.gala.lock) && !p.dead && !p.hostage && p.state !== 'melee' && p.state !== 'takedown' && !p.firing && quietFor(p) > 1.5;
  };
  const LINES = {
    bounds: ['You. Porter. This is not your floor.', 'Porter. Staff past that door are Mr Hale\'s. Out.', 'Wrong door, porter. Where do you think you are going?'],
    up: ['You. Porter. What are you doing up here?', 'Porter. Nobody sent for you up here.'],
    guest: ['Sir. This part of the building is closed.', 'Sir. Guests stay on the gallery floor.', 'Excuse me. You cannot be back here.'],
    crouch: ['You. What are you doing down there?', 'Lost something? Stand up.'], run: ['You. No running in the galleries.', 'Slow down. What is the hurry?'],
    body: ['What is that you have got there?', 'You. Stop. What are you dragging?'], weapon: ['Was that you? Hands.', 'You. What was that noise?'],
    look: ['You. Hold on a moment.', 'One moment. Let me look at you.'], made: ['I do not know your face. Whose porter are you?', 'You are not Marlow. Who sent you?'],
  };
  const WHY = { bounds: 'out of bounds', crouch: 'crouching', run: 'running', body: 'carrying a body', weapon: 'weapon out', look: 'noticed', made: 'the officer knows the porter' };

  function begin(e, why) {
    const S = G.cover, p = G.player, strict = bodyguard(e), n = e.cvN || 0, dur = Math.max(RING_MIN, (strict ? RING_STRICT : RING) * Math.pow(SHORTEN, n));
    e.cvN = n + 1; e.gdCh = true; e.setState('challenge'); e.cvSeen = 0; e.cvSee = 0;
    e.cv = { t: 0, dur, why, strict, okT: 0, stillT: 0, lostT: 0, hp: e.hp, at: { x: p.x, y: p.y } };
    e.gc = { t: 0, seenT: 0, lost: 0, at: e.cv.at, hp: e.hp };                                // the shape the stock challenge keeps, for anyone who reads it
    e.sus = .5; e.an.bang = .9; e.vx *= .3; e.vy *= .3;
    const key = why === 'bounds' ? (S.pass ? (p.level > 0 ? 'up' : 'bounds') : 'guest') : why;
    say(e, pick(LINES[key] || LINES.look), '#ffd060', Math.max(2.4, dur)); HP.audio.play('suspicious', e.x, e.y, .8);
    S.n++; S.log.push({ t: G.time, who: e.name, why, dur, strict, how: null });
    if (!S.told.ch) { S.told.ch = 1; U.addFeed('CHALLENGED  walk away or break his line. Stand still if you belong here', '#ffd060'); }
    return e.cv;
  }
  function done(e, how) { const S = G.cover, c = e.cv, l = S.log[S.log.length - 1]; e.cv = null; e.gc = null; e.cvCool = 3; if (l && !l.how) l.how = how; S.last = { how, why: c ? c.why : null, who: e.name, t: G.time }; return c; }
  function resolve(e, how) {
    const c = done(e, how), L = G.levels[e.level]; e.hostileT = 0;
    if (how === 'passed') { say(e, pick(['Carry on.', 'Fine. On you go.', 'All right. Mind how you go.']), '#c9d2dc', 2); e.sus = 0; e.setState(e.patrol ? 'patrol' : 'return'); return; }
    say(e, how === 'lost' ? pick(['Where did he go?', 'Hm. Gone.']) : pick(['Go on, then. I am watching you.', 'Keep moving.', 'Do not let me see you there again.']), '#c9d2dc', 2.2); e.sus = .45;
    // a few steps after you, a look, then back to his post. the names do not leave their marks
    const d = dist(e.x, e.y, c.at.x, c.at.y), step = Math.min(3.2 * T, d - 60);
    if (!e.galaT && !e.def.hold && step > 30) {
      const a = Math.atan2(c.at.y - e.y, c.at.x - e.x), x = e.x + Math.cos(a) * step, y = e.y + Math.sin(a) * step;
      if (L.walkable(Math.floor(x / T), Math.floor(y / T)) && L.los(e.x, e.y, x, y)) { e.setState('investigate'); e.dest = { x, y }; e.searchN = 1; e.watch = null; e.alertPos = null; e.delayT = .5; return; }
    }
    e.setState(e.patrol ? 'patrol' : 'return');
  }
  function escalate(e, how) { done(e, how); e.hostileT = 20; e.sus = 1; e.state = 'suspicious'; e.cvPass = true; try { e.spot(); } finally { e.cvPass = false; } }
  function blow(e) {
    const S = G.cover, c = e.cv; S.blown = G.time; S.blownN++;
    say(e, pick(['That is no porter!', 'He is not staff! Security!', 'Stop him!']), '#ff6a5a', 2.4); U.addFeed('COVER BLOWN  ' + (WHY[c.why] || 'made'), '#ff9040');
    escalate(e, 'blown');
  }
  function step(e, dt, L) {
    const p = G.player, c = e.cv, d = dist(e.x, e.y, p.x, p.y); c.t += dt; e.vx *= .7; e.vy *= .7;
    const vis = sight(e, p, L); if (vis) { c.at.x = p.x; c.at.y = p.y; c.lostT = 0; } else c.lostT += dt;
    e.look(Math.atan2(c.at.y - e.y, c.at.x - e.x), 7, dt); e.sus = Math.min(.92, .5 + .42 * c.t / c.dur);
    if (e.hp < c.hp || p.firing || quietFor(p) < .4 || p.state === 'melee' || p.state === 'takedown' || p.hostage || G.alert >= 3 || G.alarm.on) return escalate(e, 'act');
    if (c.lostT > 1) return resolve(e, 'lost');
    const bad = c.why === 'made' ? (d < MADE_R ? 'made' : null) : violation(p);
    if (!bad) {
      c.okT += dt;
      if (c.why === 'bounds' || c.why === 'made') { if (c.okT > .35) return resolve(e, 'walked'); }                                       // he watched you leave
      else if (Math.hypot(p.vx || 0, p.vy || 0) < 30) { c.stillT += dt; if (c.stillT > .7) return resolve(e, 'passed'); } else c.stillT = 0;   // you stopped and let him look
    } else { c.okT = 0; c.stillT = 0; }
    c.bad = bad;
    if (c.t >= c.dur) return bad ? blow(e) : resolve(e, 'walked');
  }

  // ---------------- wraps ----------------
  const st0 = G.start; G.start = (m) => {
    st0(m); G.cover = null; if (m.id !== 'gala') return;
    G.cover = { pass: false, zone: null, why: null, n: 0, blown: 0, blownN: 0, off: false, told: {}, log: [], last: null };
    for (const e of G.enemies) { e.cvHp0 = e.hp; e.cv = null; e.cvN = 0; e.cvSee = 0; e.cvSeen = 0; e.cvCool = 0; }
  };
  const up0 = PP.update; PP.update = function (dt, rdt) {
    up0.call(this, dt, rdt); if (!on()) return; const S = G.cover;
    if (this.sprinting) this.cvRunAt = G.time;
    const pass = hasPass(); if (pass && !S.pass) U.addFeed('PORTER\'S PASS  good on the floor, cloakroom, service corridor, restoration and receiving. Nowhere else', '#7fd0a0');
    S.pass = pass; S.zone = zoneAt(this.level, this.x, this.y); S.why = S.zone.allowed ? conduct(this) : 'bounds';
    if (moved() && !S.told.moved) { S.told.moved = 1; if (pass) U.addFeed('SALE MOVED  the grand gallery is shut. The pass is good in the print room now', '#ffb060'); }
    if (pass && !S.zone.allowed && !S.told.oob && !this.dead) { S.told.oob = 1; U.addFeed('OUT OF BOUNDS  the pass is no good here. Anyone who sees you will ask', '#ffb060'); }
  };
  const pc0 = EP.perceive; EP.perceive = function (dt, L) {
    pc0.call(this, dt, L); if (!on() || this.dead) return; const S = G.cover, p = G.player;
    if (this.cv && this.state !== 'challenge') { const l = S.log[S.log.length - 1]; if (l && !l.how) l.how = 'interrupted'; this.cv = null; }
    if (this.cvCool > 0) this.cvCool -= dt;
    if (this.state === 'combat' || this.state === 'challenge' || this.state === 'alarmrun') { this.cvSee = 0; return; }
    // the officer knows who carries his lots: four seconds in his view inside five tiles and the pass stops working on him
    if (isOfficer(this)) {
      const near = S.pass && p.guest && p.level === this.level && !p.hidden && dist(this.x, this.y, p.x, p.y) < SEE_R && Math.abs(HP.angDiff(this.aim, Math.atan2(p.y - this.y, p.x - this.x))) < this.def.fov && L.los(this.x, this.y, p.x, p.y);
      this.cvSee = HP.clamp((this.cvSee || 0) + (near ? dt : -dt * .6), 0, SEE_T);
      if (near && this.cvSee >= SEE_T && eligible(this) && !(this.cvCool > 0)) { begin(this, 'made'); return; }
    }
    // out of bounds with the pass on, or out of character anywhere people can see: whoever sees it asks at once
    const why = this.seen && !(this.cvCool > 0) ? violation(p) : null;
    if (why && (why !== 'bounds' || S.pass) && why !== 'weapon' && eligible(this)) { this.cvSeen = (this.cvSeen || 0) + dt; if (this.cvSeen > .3) begin(this, why); }
    else this.cvSeen = Math.max(0, (this.cvSeen || 0) - dt);
  };
  const sp0 = EP.spot; EP.spot = function () {
    if (!on() || this.cvPass || this.state === 'combat') return sp0.call(this);
    if (this.state === 'challenge' && this.cv) return;                                       // the ring decides, not his nerves
    if (eligible(this)) { if (this.cvCool > 0) { this.sus = Math.min(this.sus, .92); return; } begin(this, violation(G.player) || 'look'); return; }
    return sp0.call(this);
  };
  const sc0 = EP.s_challenge; EP.s_challenge = function (dt, L) { if (this.cv && on()) return step(this, dt, L); if (!this.gc) { this.setState(this.patrol ? 'patrol' : 'return'); return; } return sc0.call(this, dt, L); };
  // the guest rule's own two-word feed line reads like a failure. on this mission the HUD line and the challenge say it instead
  const af0 = U.addFeed; U.addFeed = function (s, col) { if (s === 'COVER BLOWN' && on()) return; return af0.apply(this, arguments); };

  // ---------------- HUD: the state line, the rings, the shaded maps ----------------
  const VIS = { 'DISGUISED': 1, 'BLENDING IN': 1, 'IN THE CROWD': 1, 'BEHIND COVER': 1, 'HIDDEN': 1, 'LOW PROFILE': 1, 'EXPOSED': 1 };
  const status = () => {
    const S = G.cover, p = G.player; if (!S || !S.pass || !S.zone) return null;
    if (G.enemies.some(e => e.cv && !e.dead)) return ['PORTER: CHALLENGED', '#ffd060'];
    if (G.alert >= 3 || G.alarm.on || (G.gala && G.gala.lock) || G.enemies.some(e => !e.dead && e.gknow)) return ['PORTER: COVER BLOWN', '#ff6a5a'];
    if (!S.zone.allowed) return ['PORTER: OUT OF BOUNDS', '#ff9040'];
    if (S.why) return ['PORTER: ' + (S.why === 'crouch' ? 'NO CROUCHING' : S.why === 'run' ? 'NO RUNNING' : S.why === 'body' ? 'DROP THE BODY' : 'GUN QUIET'), '#ffb060'];
    return p.guest ? ['PORTER: ALLOWED HERE', '#7fd0a0'] : ['PORTER: WATCHED', '#ffb060'];
  };
  function hatch(c, x, y, w, h, gap, a) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = 'rgba(255,70,50,' + (.16 * a) + ')'; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(255,96,72,' + (.6 * a) + ')'; c.lineWidth = Math.max(.6, gap * .22); c.beginPath(); for (let i = -h; i < w + h; i += gap) { c.moveTo(x + i, y + h); c.lineTo(x + i + h, y); } c.stroke(); c.restore();
  }
  // shade(ctx, level, k, ox, oy, a): hatch the rooms the pass does not cover. k = pixels per tile, ox / oy = where tile 0,0 sits
  const shade = (c, level, k, ox, oy, a) => { const up = level > 0; for (const z of level === 0 && moved() ? CLOSED.concat({ level: 0, id: 'hall', r: HALL }) : CLOSED) { if (z.level !== level || (up && z.id !== 'upstairs')) continue; const r = z.r; hatch(c, (ox || 0) + r[0] * k, (oy || 0) + r[1] * k, (r[2] - r[0] + 1) * k, (r[3] - r[1] + 1) * k, Math.max(3, k * 1.1), a == null ? 1 : a); } };
  const ud0 = U.draw; U.draw = function (c, W, H, rdt) {
    if (!on() || U.screen !== 'play') return ud0.apply(this, arguments);
    const st = status(), ft = c.fillText;
    if (st) c.fillText = function (s, x, y, mw) { if (VIS[s] === 1 && x === 14) { s = st[0]; this.fillStyle = st[1]; } return mw == null ? ft.call(this, s, x, y) : ft.call(this, s, x, y, mw); };
    try { ud0.apply(this, arguments); } finally { if (st) delete c.fillText; }
    const p = G.player, s = (HP.input && HP.input.uiScale) || 1, L = G.levels[p.level], S = G.cover, z = HP.render.cam.zoom || 1;
    if (S.pass && L.mini) { const ms = 1.25 * s, mw = L.mini.width * ms * .5, mx = W - mw - 58, my = 12, k = mw / L.pw * T; c.save(); c.beginPath(); c.rect(mx, my, mw, L.mini.height * ms * .5); c.clip(); shade(c, p.level, k, mx, my, .9); c.restore(); }
    for (const e of G.enemies) {
      if (e.dead || e.level !== p.level) continue; const q = HP.worldToScreen(e.x, e.y);
      if (e.cv) {                                                                            // the challenge ring: round the man asking, never round you
        const k = HP.clamp(e.cv.t / e.cv.dur, 0, 1), r = 30 * z, col = k > .75 ? '255,96,72' : k > .45 ? '255,160,64' : '255,208,96';
        c.lineWidth = 5 * s; c.strokeStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.stroke();
        c.strokeStyle = 'rgba(' + col + ',.95)'; c.beginPath(); c.arc(q.x, q.y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
        c.font = '800 ' + Math.round(13 * s) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(' + col + ',1)'; c.fillText('?', q.x, q.y - r - 5 * s);
      } else if (e.cvSee > .12 && isOfficer(e)) {                                            // the officer working out who you are: an arc over his head
        const k = HP.clamp(e.cvSee / SEE_T, 0, 1), r = 22 * z, y = q.y - 30 * z, col = k > .7 ? '255,120,60' : '255,208,96';
        c.lineWidth = 4 * s; c.strokeStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(q.x, y, r, Math.PI, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(' + col + ',.95)'; c.beginPath(); c.arc(q.x, y, r, Math.PI, Math.PI + k * Math.PI); c.stroke();
      }
    }
  };
  // the pause MAP (settings.js draws it, then rebuilds the floor buttons): hatch the closed rooms over the plan once the pass is in your pocket
  function overMap() {
    const keyBox = document.getElementById('map-key'); let key = document.getElementById('cv-key'); const show = on() && G.cover.pass;
    if (!show) { if (key) key.remove(); return; } if (U.screen !== 'map') return;
    if (!key && keyBox) { key = document.createElement('span'); key.id = 'cv-key'; key.style.cssText = 'white-space:nowrap;margin:0 8px;color:#ff9a80'; key.textContent = '▨ out of bounds on the porter pass'; keyBox.appendChild(key); }
    const cv = document.getElementById('map-cv'), lvEl = document.getElementById('map-lv'); if (!cv || !cv.clientWidth) return;
    const btns = lvEl ? [...lvEl.children] : [], lv = Math.max(0, btns.findIndex(q => q.classList.contains('sel'))), L = G.levels[lv] || G.levels[0], W = cv.clientWidth, H = cv.clientHeight;
    if (btns[0] && cv.cvFor === btns[0]) return; cv.cvFor = btns[0] || null;                // one hatch per redraw
    const c = cv.getContext('2d'); c.save(); c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); shade(c, lv, W / L.w, 0, 0, 1);
    c.strokeStyle = 'rgba(127,208,160,.75)'; c.lineWidth = 1.5; const k = W / L.w; for (const z of ROOMS) if (z.level === lv && z.pass) c.strokeRect(z.r[0] * k + 1, z.r[1] * k + 1, (z.r[2] - z.r[0] + 1) * k - 2, (z.r[3] - z.r[1] + 1) * k - 2);
    c.restore(); G.cover.mapDrawn = { lv, t: G.time };
  }
  const watchMap = () => { const el = document.getElementById('map-lv'); if (!el || el.cvObs) return; el.cvObs = new MutationObserver(() => { try { overMap(); } catch (e) { } }); el.cvObs.observe(el, { childList: true }); };
  const go0 = HP.go; HP.go = function (w) { const r = go0.apply(this, arguments); try { if (w === 'map') { watchMap(); overMap(); } } catch (e) { console.warn('gala_cover map', e); } return r; };
  watchMap(); if (!document.getElementById('map-lv')) window.addEventListener('load', watchMap);

  // ---------------- hooks for the other gala files ----------------
  HP.gala.cover = {
    SEE_T, SEE_R, RING, RING_STRICT, public: PUBLIC, rooms: ROOMS, closed: CLOSED,
    hasPass, allowed, zoneAt, moved, conduct, violation, status, shade,
    eligible, bodyguard, challenge: (e, why) => on() && !e.cv && e.state !== 'combat' ? begin(e, why || 'look') : null,   // start a ring on a guard from outside
    active: () => on() ? G.enemies.filter(e => e.cv && !e.dead) : [],
    suspend: v => { if (G.cover) G.cover.off = v !== false; },                                                           // lockdown / loud phases: back to the stock rules
    get log() { return G.cover ? G.cover.log : []; }, get last() { return G.cover ? G.cover.last : null; },
  };
})();
