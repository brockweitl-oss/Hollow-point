// Movement set two: ledge hang and shimmy, scout / drop / rappel from any open edge, windows (break in, cut glass),
// climb and perch, pull a man over the edge, drop on a man from above. Nothing here adds a button: every move rides the
// existing ACT and MELEE context slots, and only fills ACT when nothing else wants it (objectives and interactions win).
// Edges, landings and climbable furniture are derived from the tiles, so every contract gets them without map edits.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, A = HP.anim, T = HP.T, PP = HP.Player.prototype, EP = HP.Enemy.prototype;
  const dist = HP.dist, clamp = HP.clamp, lerp = HP.lerp, E = HP.ease, fl = Math.floor;
  const MINE = { mvin: 1, ledge: 1, mvup: 1, mvdrop: 1, mvpull: 1, mvbreak: 1, mvcut: 1, mvthru: 1, mvmount: 1, perch: 1, mvdown: 1, mvdk: 1 };
  const HGT = [0, 34, 108], HC = 1050, OUT = 11, CUT_T = 2.5, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let S = null;
  HP.moves = { states: MINE, on: p => !!MINE[p.state] };

  // ---------------- per run ----------------
  const st0 = G.start; G.start = (m) => { st0(m); S = G.mvS = { ropes: [], open: [], prop: [], tips: {}, sk: 0, glow: null, noiseLv: null, pan: false }; };
  const tip = (k, s, col) => { if (!S || S.tips[k]) return; S.tips[k] = 1; U.addFeed(s, col || '#8fd0ff'); };

  // ---------------- what the tiles offer ----------------
  // open drop: void or water that reaches the edge of the map (a pool or a light well is not a ledge)
  function openOf(L) {
    let o = S.open[L.idx]; if (o) return o; o = S.open[L.idx] = new Uint8Array(L.w * L.h); const W = L.w, H = L.h, q = [];
    const ok = (x, y) => { const p = L.P(x, y); return !!(p.void || p.water); }, add = (x, y) => { const i = y * W + x; if (!o[i] && ok(x, y)) { o[i] = 1; q.push(i); } };
    for (let x = 0; x < W; x++) { add(x, 0); add(x, H - 1); } for (let y = 0; y < H; y++) { add(0, y); add(W - 1, y); }
    while (q.length) { const i = q.pop(), x = i % W, y = (i / W) | 0; if (x > 0) add(x - 1, y); if (x < W - 1) add(x + 1, y); if (y > 0) add(x, y - 1); if (y < H - 1) add(x, y + 1); }
    return o;
  }
  const isOpen = (L, x, y) => x < 0 || y < 0 || x >= L.w || y >= L.h ? true : !!openOf(L)[y * L.w + x];
  function propOf(L) { let m = S.prop[L.idx]; if (m) return m; m = S.prop[L.idx] = new Uint8Array(L.w * L.h); for (const p of L.props || []) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const X = p.tx + x, Y = p.ty + y; if (X >= 0 && Y >= 0 && X < L.w && Y < L.h) m[Y * L.w + X] = 1; } return m; }
  // 0 no, 1 low cover (waist high), 2 tall furniture: a solid tile with a prop standing on it (HVAC, tank, container). Bare walls are not climbed
  const climbH = (L, x, y) => { if (x < 0 || y < 0 || x >= L.w || y >= L.h) return 0; const p = L.P(x, y); if (!p.solid || p.void || p.water || p.glass || p.broken || p.anchor || p.hedge || p.curtain || p.door) return 0; if (p.low) return 1; return propOf(L)[y * L.w + x] ? 2 : 0; };
  // standing on (tx,ty) with open air the way (nx,ny) points: straight off the floor, or over a waist-high parapet
  function edgeAt(L, tx, ty, nx, ny) {
    if (!L.walkable(tx, ty)) return null; const p0 = L.P(tx, ty); if (p0.door || p0.plat || p0.steps || p0.void) return null; const x1 = tx + nx, y1 = ty + ny;
    if (isOpen(L, x1, y1)) return { tx, ty, nx, ny, via: 0, hx: x1, hy: y1 };
    const p1 = L.P(x1, y1); if (p1.low && !p1.broken && !p1.hedge && isOpen(L, x1 + nx, y1 + ny)) return { tx, ty, nx, ny, via: 1, hx: x1 + nx, hy: y1 + ny };
    return null;
  }
  const hangPos = (c, x, y) => ({ x: c.nx ? (c.nx > 0 ? c.hx * T + OUT : (c.hx + 1) * T - OUT) : x, y: c.ny ? (c.ny > 0 ? c.hy * T + OUT : (c.hy + 1) * T - OUT) : y });
  // the deck below: open-air floor straight under the hands or up to two tiles further out
  function landOf(lv, m, x, y) {
    if (lv <= 0) return null; const Lt = G.levels[lv], Lb = G.levels[lv - 1]; if (!Lb || Lb.w !== Lt.w || Lb.h !== Lt.h) return null; const tx = fl(x / T), ty = fl(y / T);
    for (let k = 0; k <= 2; k++) { const X = tx + m.nx * k, Y = ty + m.ny * k; if (!isOpen(Lt, X, Y)) break; const q = Lb.P(X, Y);
      if (Lb.walkable(X, Y) && q.outside && !q.door && !q.stairs && !q.plat) return { x: m.nx ? (X + .5) * T : clamp(x, X * T + 15, X * T + T - 15), y: m.ny ? (Y + .5) * T : clamp(y, Y * T + 15, Y * T + T - 15), level: lv - 1 }; }
    return null;
  }
  const gap = (p, tx, ty) => Math.hypot(p.x - clamp(p.x, tx * T, tx * T + T), p.y - clamp(p.y, ty * T, ty * T + T));
  const axis = a => { const cx = Math.cos(a), sy = Math.sin(a); return Math.abs(cx) > Math.abs(sy) ? [Math.sign(cx) || 1, 0] : [0, Math.sign(sy) || 1]; };
  const calmNow = p => G.alert === 0 && !G.enemies.some(e => !e.dead && e.seen && e.level === p.level);
  const victimOk = e => e && !e.dead && !e.grabbed && e.def.takedown !== false && !e.held;

  // Each complete hiding place holds one body. Its centre also identifies it on checkpoint restore.
  const propHide = {
    dining: 'UNDER TABLE', dtable: 'UNDER TABLE', cardtable: 'UNDER TABLE', optable: 'UNDER TABLE',
    desk: 'UNDER DESK', hbed: 'UNDER BED', bed: 'UNDER BED', fourposter: 'UNDER BED',
    cabinet: 'IN CABINET', booth: 'UNDER BOOTH', container_a: 'IN CONTAINER',
    container_b: 'IN CONTAINER', container_c: 'IN CONTAINER', crates: 'BEHIND CRATES',
    boxes: 'BEHIND BOXES', sofa: 'BEHIND SOFA', vsofa: 'BEHIND SOFA'
  };
  function bodySpot(p) {
    if (!p.drag || !S) return null;
    const L = G.levels[p.level], tx = fl(p.x / T), ty = fl(p.y / T);
    let best = null, reach = T * .9;
    function offer(x, y, ax, ay, label, locker) {
      const d = dist(p.x, p.y, ax, ay);
      if (d > reach || locker?.body) return;
      // The access point lies on the near face. Stop the ray just before the prop itself.
      const end = Math.max(0,d - 1);
      if (end && L.ray(p.x,p.y,Math.atan2(ay-p.y,ax-p.x),end,(X,Y) => !L.walkable(X,Y)) < end) return;
      if (G.bodies.some(b => b.stash && b.level === p.level && b.x === x && b.y === y)) return;
      best = {x,y,label,locker}; reach = d;
    }
    for (const q of L.props) {
      const label = q.stashLabel || propHide[q.key];
      if (!label) continue;
      const x=q.tx*T, y=q.ty*T, w=q.w*T, h=q.h*T;
      offer(x+w/2,y+h/2,clamp(p.x,x,x+w),clamp(p.y,y,y+h),label);
    }
    for (let y=ty-1; y<=ty+1; y++) for (let x=tx-1; x<=tx+1; x++) {
      if (L.P(x,y).hedge) offer((x+.5)*T,(y+.5)*T,clamp(p.x,x*T,(x+1)*T),clamp(p.y,y*T,(y+1)*T),'IN SHRUB');
    }
    for (const [dx,dy] of DIRS) {
      const wx=tx+dx, wy=ty+dy, wall=L.P(wx,wy);
      if (!wall.low || wall.broken) continue;
      const x=wx+dx, y=wy+dy;
      if (L.P(x,y).hedge) {
        // A planted recess behind a low wall is a same-level hiding place, including for a KO.
        offer((x+.5)*T,(y+.5)*T,(tx+.5+dx*.5)*T,(ty+.5+dy*.5)*T,'OVER WALL');
      } else if (!p.drag.gko) {
        const edge=edgeAt(L,tx,ty,dx,dy);
        if (edge?.via && !landOf(p.level,edge,(edge.hx+.5)*T,(edge.hy+.5)*T))
          offer((wx+.5)*T,(wy+.5)*T,(tx+.5+dx*.5)*T,(ty+.5+dy*.5)*T,'OVER WALL');
      }
    }
    for (const h of G.hides || []) if (h.level === p.level) offer(h.x,h.y,h.ex,h.ey,'IN LOCKER',h);
    return best;
  }
  const oldDropLabel = HP.dropLabel, oldDrop = PP.dropDrag;
  HP.dropLabel = p => {
    const s = bodySpot(p);
    if (s) return s.label;
    const label = oldDropLabel(p);
    return label === 'STASH' ? 'DROP' : label === 'TUCK AWAY' ? 'DROP IN COVER' : label;
  };
  PP.dropDrag = function (deliberate) {
    const e = this.drag;
    if (!e) return oldDrop.call(this);
    const candidate = bodySpot(this);
    const s = deliberate || candidate?.locker ? candidate : null;
    const fallback = s ? null : oldDropLabel(this);
    if (!s && fallback !== 'STASH' && fallback !== 'TUCK AWAY') return oldDrop.call(this);
    const b = G.bodies.find(q => q.e === e);
    if (!b) return oldDrop.call(this);
    this.drag = null;
    b.x = e.x; b.y = e.y; b.sT = b.cT = 0; b.tuck = false;
    if (!s) {
      if (fallback === 'TUCK AWAY') {
        b.tuck = true;
        F.text(e.x,e.y-30,'IN COVER','#ffcf70',this.level);
        HP.witnessEvent('hide',e.name+' was left in low cover',b);
      }
      return;
    }
    HP.collectKeycard?.(this,e);
    Object.assign(b,{x:s.x,y:s.y,stash:true,found:true,e0:e,e:null});
    Object.assign(e,{x:s.x,y:s.y,vx:0,vy:0,gdStash:true,pool:1});
    if (s.locker) { s.locker.body=e; s.locker.open=1; }
    HP.audio.play(s.locker || s.label==='IN CABINET' || s.label==='IN CLOSET' ? 'door' : 'bodyfall',s.x,s.y,.45);
    F.text(s.x,s.y-32,'BODY HIDDEN','#7fd0a0',this.level,true);
    HP.witnessEvent('hide',e.name+' concealed '+s.label.toLowerCase(),b);
  };
  // ---------------- ACT prompts in the open (lowest priority: only an empty slot, or a plain vault when crouched) ----------------
  function prompts(p) {
    if (!S || p.state !== 'normal' || p.dead || p.hidden || p.hostage || p.drag || p.s2vent || G.done) return; const c0 = p.ctx; if (c0 && !(c0.kind === 'vault' && c0.v && !c0.v.climb)) return;
    const L = G.levels[p.level], tx = fl(p.x / T), ty = fl(p.y / T), pri = axis(I.move.mag > .3 ? Math.atan2(I.move.y, I.move.x) : p.ang), dirs = [pri].concat(DIRS.filter(d => d[0] !== pri[0] || d[1] !== pri[1]));
    if (!c0) {
      for (const a of S.ropes) {
        if (a.top === p.level && dist(p.x, p.y, a.tp.x, a.tp.y) < 54) { p.ctx = { label: 'RAPPEL', kind: 'mvrap', mv: 1, a }; return; }
        if (a.bot === p.level && dist(p.x, p.y, a.land.x, a.land.y) < 50) { p.ctx = { label: 'CLIMB ROPE', kind: 'mvrope', mv: 1, a }; return; }
      }
      if (p.stance !== 'prone') for (let i = 0; i < 4; i++) { const [dx, dy] = dirs[i], gx = tx + dx, gy = ty + dy; if (!L.P(gx, gy).glass || gap(p, gx, gy) > p.r + (i ? 4 : 10)) continue; const bx = gx + dx, by = gy + dy, q = L.P(bx, by); if (!L.walkable(bx, by) || q.void || q.plat || q.door) continue;
        const cut = p.stance === 'crouch' && calmNow(p), out = !L.P(tx, ty).outside && q.outside; p.ctx = { label: cut ? 'CUT GLASS' : out ? 'BREAK OUT' : 'BREAK IN', kind: cut ? 'mvcut' : 'mvglass', mv: 1, gx, gy, nx: dx, ny: dy }; return; }
      if (p.stance !== 'prone') for (let i = 0; i < 4; i++) { const [dx, dy] = dirs[i], e = edgeAt(L, tx, ty, dx, dy); if (!e || gap(p, tx + dx, ty + dy) > p.r + (i ? 3 : 9)) continue; p.ctx = { label: 'HANG', kind: 'mvhang', mv: 1, e }; return; }
    }
    if (p.stance === 'crouch') for (let i = 0; i < (I.move.mag > .3 ? 1 : 4); i++) { const [dx, dy] = dirs[i], cx = tx + dx, cy = ty + dy; if (climbH(L, cx, cy) && gap(p, cx, cy) <= p.r + (i ? 3 : 7)) { p.ctx = { label: 'CLIMB', kind: 'mvclimb', mv: 1, tx: cx, ty: cy }; break; } }
  }
  const begin = (p, s) => { p.state = s; p.st = 0; p.vx = p.vy = 0; p.leaveCover(); if (p.drag) p.dropDrag(); p.aimUtil = null; p.vaulting = true; p.firing = false; p.sprinting = false; };
  const finish = (p, stance) => { p.state = 'normal'; p.st = 0; p.z = 0; p.mvH = 0; p.vaulting = false; p.mvm = null; p.mvAct = null; if (stance) p.stance = stance; };
  function act(p, c) {
    if (c.kind === 'mvhang') startHang(p, c.e);
    else if (c.kind === 'mvglass') startBreak(p, c);
    else if (c.kind === 'mvcut') startCut(p, c);
    else if (c.kind === 'mvclimb') startMount(p, c);
    else if (c.kind === 'mvrap') p.startRappel(c.a);
    else if (c.kind === 'mvrope') p.startClimb(c.a);
  }

  // ---------------- LEDGE: over the edge, hang, shimmy, climb back ----------------
  function startHang(p, e) {
    const soft = p.stance === 'crouch', L = G.levels[p.level], h = hangPos(e, clamp(p.x, e.tx * T + 8, e.tx * T + T - 8), clamp(p.y, e.ty * T + 8, e.ty * T + T - 8));
    begin(p, 'mvin'); p.mvm = { nx: e.nx, ny: e.ny, via: e.via, tx: e.tx, ty: e.ty, x0: p.x, y0: p.y, px: h.x, py: h.y, soft, sh: 0, gripPhase: 0, v: 0, land: null, pull: null, push: 0 };
    p.stance = soft ? 'crouch' : 'stand'; p.an.sq.x = .84; HP.audio.play('vault', p.x, p.y, .35, 1.15); G.noise(p.x, p.y, p.level, 34, 'step', p);
    tip('hang', 'HANGING  shimmy with the stick. Only a man right above sees you');
  }
  PP.s_mvin = function (dt) {
    const m = this.mvm, D = .44, k = Math.min(1, this.st / D), inward = Math.atan2(-m.ny, -m.nx); this.vx = this.vy = 0; this.noiseR = 0;
    // sit on the lip (anticipation), swing the legs over (arc), drop onto the arms (settle)
    const lipX = m.px - m.nx * (OUT + 12), lipY = m.py - m.ny * (OUT + 12);
    if (k < .34) { const e = E.outQuad(k / .34); this.x = lerp(m.x0, m.nx ? lipX : m.px, e); this.y = lerp(m.y0, m.ny ? lipY : m.py, e); this.z = 0; }
    else { const e = E.inOut((k - .34) / .66); this.x = lerp(m.nx ? lipX : m.px, m.px, e); this.y = lerp(m.ny ? lipY : m.py, m.py, e); this.z = Math.sin(e * Math.PI) * 13; if (e > .5 && !m.caught) { m.caught = 1; this.an.sq.x = 1.16; } }
    this.ang = HP.turnTo(this.ang, inward, dt * 14);
    if (k >= 1) { this.state = 'ledge'; this.st = 0; this.z = 0; this.ang = inward; this.an.sq.x = 1.12; HP.audio.play('roll', this.x, this.y, .3, .8); F.dust(this.x - m.nx * OUT, this.y - m.ny * OUT, this.level, 2); }
  };
  const homeAt = (m, x, y) => [m.ny ? fl(x / T) : m.tx, m.nx ? fl(y / T) : m.ty];
  PP.s_ledge = function (dt, rdt, L) {
    const m = this.mvm, tx = -m.ny, ty = m.nx, mag = I.move.mag, al = I.move.x * tx + I.move.y * ty, out = I.move.x * m.nx + I.move.y * m.ny; this.vx = this.vy = 0; this.noiseR = 0; this.firing = false; this.target = null;
    // shimmy: hand over hand along the lip, stopping where the edge turns or ends
    let v = mag > .25 && Math.abs(al) > .45 ? Math.sign(al) * 58 * Math.min(1, mag * 1.3) : 0;
    if (v) { const nx = m.px + tx * v * dt, ny = m.py + ty * v * dt, s = Math.sign(v), [hx, hy] = homeAt(m, nx + tx * s * 10, ny + ty * s * 10), e = edgeAt(L, hx, hy, m.nx, m.ny);
      if (e && e.via === m.via) { m.px = nx; m.py = ny; const b = fl(m.sh / 20); m.sh += Math.abs(v) * dt; m.gripPhase = (m.gripPhase + v * dt / 40 + 1) % 1; if (fl(m.sh / 20) !== b) { HP.audio.play('roll', this.x, this.y, .1, 1.5); this.an.sq.x = 1.05; } } else v = 0; }
    m.v = v; const h = homeAt(m, m.px, m.py); m.tx = h[0]; m.ty = h[1];
    this.x = m.px; this.y = m.py; this.ang = Math.atan2(-m.ny, -m.nx) + Math.sin(this.st * 1.1) * .05 + (v ? -Math.sign(al) * .28 : 0);
    m.land = landOf(this.level, m, m.px, m.py);
    // the man standing at the edge above
    m.pull = null; let bd = m.via ? 106 : 66; for (const e of G.enemies) { if (e.level !== this.level || !victimOk(e)) continue; const d = dist(e.x, e.y, m.px, m.py); if (d > bd) continue; const dn = (e.x - (m.px - m.nx * OUT)) * m.nx + (e.y - (m.py - m.ny * OUT)) * m.ny, dt2 = Math.abs((e.x - m.px) * tx + (e.y - m.py) * ty); if (dn > 0 || dn < -(m.via ? T + 44 : 46) || dt2 > 34) continue; bd = d; m.pull = e; }
    if (m.land) tip('scout', 'DECK BELOW  ACT ropes down quiet. Stick away + ACT drops', '#8fd0ff');
    const push = mag > .8 && out < -.72; m.push = push ? m.push + rdt : 0;
    this.mvAct = m.land ? (mag > .4 && out > .6 ? 'drop' : mag > .4 && out < -.6 ? 'up' : 'rap') : 'up';
    if (I.pressed.stance) { m.soft = !m.soft; this.stance = m.soft ? 'crouch' : 'stand'; this.an.sq.x = m.soft ? .92 : 1.08; }
    if (I.pressed.melee && m.pull) return startPull(this, m.pull);
    if (I.pressed.action) { if (this.mvAct === 'drop') return startDrop(this); if (this.mvAct === 'rap') return ropeDown(this); return startUp(this); }
    if (I.pressed.roll || m.push > .45) return startUp(this);
  };
  function startUp(p) { const m = p.mvm; p.state = 'mvup'; p.st = 0; m.x0 = p.x; m.y0 = p.y; m.ux = m.nx ? (m.tx + .5) * T : clamp(m.px, m.tx * T + 14, m.tx * T + T - 14); m.uy = m.ny ? (m.ty + .5) * T : clamp(m.py, m.ty * T + 14, m.ty * T + T - 14); p.an.sq.x = 1.14; HP.audio.play('vault', p.x, p.y, .4, .95); }
  PP.s_mvup = function (dt) {
    const m = this.mvm, D = .52, k = Math.min(1, this.st / D); this.vx = this.vy = 0; this.noiseR = 0;
    // sink on the arms (anticipation), heave over the lip (arc), settle in a crouch
    if (k < .22) { const e = E.outQuad(k / .22); this.x = m.x0 + m.nx * 3 * e; this.y = m.y0 + m.ny * 3 * e; this.z = -3 * e; }
    else { const e = E.inOut((k - .22) / .78); this.x = lerp(m.x0 + m.nx * 3, m.ux, e); this.y = lerp(m.y0 + m.ny * 3, m.uy, e); this.z = -3 * (1 - e) + Math.sin(e * Math.PI) * 15; if (e > .3 && e < .8) this.an.sq.x = 1.1; }
    if (k >= 1) { const soft = m.soft; this.x = m.ux; this.y = m.uy; finish(this, 'crouch'); if (!soft && I.move.mag > .5) this.stance = 'stand'; this.an.sq.x = .82; this.an.land = 1; F.dust(this.x, this.y, this.level, 3); G.noise(this.x, this.y, this.level, 30, 'step', this); }
  };

  // ---------------- DROP / RAPPEL to the deck below ----------------
  function startDrop(p) { const m = p.mvm; if (!m.land) return; p.state = 'mvdrop'; p.st = 0; m.x0 = p.x; m.y0 = p.y; m.dl = m.land; m.sw = false; p.an.sq.x = 1.18; HP.audio.play('whoosh', p.x, p.y, .35, 1.2); S.sk = Math.min(S.sk, .6); }
  PP.s_mvdrop = function (dt) {
    const m = this.mvm, D = .56, k = Math.min(1, this.st / D), l = m.dl; this.vx = this.vy = 0; this.noiseR = 0;
    // let go (a beat of hang time), fall (gravity eases in, body stretches), land (squash, dust, and the noise of it)
    if (k < .18) { this.z = 0; }
    else { const e = E.inQuad((k - .18) / .82); if (!m.sw) { m.sw = true; this.level = l.level; } this.x = lerp(m.x0, l.x, E.outQuad((k - .18) / .82)); this.y = lerp(m.y0, l.y, E.outQuad((k - .18) / .82)); this.z = 52 * (1 - e); this.an.sq.x = 1.16; }
    if (k >= 1) { const soft = m.soft; this.x = l.x; this.y = l.y; finish(this, soft ? 'crouch' : 'stand'); this.an.land = 1; this.ang = Math.atan2(m.ny, m.nx);
      if (soft) { this.an.sq.x = .74; F.dust(this.x, this.y, this.level, 5); HP.audio.play('roll', this.x, this.y, .45); G.noise(this.x, this.y, this.level, 55, 'step', this); }
      else { this.an.sq.x = .62; F.dust(this.x, this.y, this.level, 10); F.addShake(4); F.ring(this.x, this.y, 44, '200,210,225', this.level, .3); HP.audio.play('bodyfall', this.x, this.y, .7); G.noise(this.x, this.y, this.level, 330, 'body', this); this.meleeCd = .3; F.text(this.x, this.y - 34, 'HARD LANDING', '#ffb060', this.level); } }
  };
  // a rope left at any edge is the same object as a fixed roof anchor ({x, y, dir, land, used}) plus the two decks it joins,
  // and runs through the same rappel and climb states
  function ropeDown(p) {
    const m = p.mvm; if (!m.land) return; let a = S.ropes.find(r => r.top === p.level && dist(r.hx, r.hy, m.px, m.py) < 30);
    if (!a) { a = { x: m.px - m.nx * 30, y: m.py - m.ny * 30, dir: Math.atan2(m.ny, m.nx), land: { x: m.land.x, y: m.land.y }, used: true, top: p.level, bot: m.land.level, dyn: 1, hx: m.px, hy: m.py, tp: { x: m.nx ? (m.tx + .5) * T : clamp(m.px, m.tx * T + 14, m.tx * T + T - 14), y: m.ny ? (m.ty + .5) * T : clamp(m.py, m.ty * T + 14, m.ty * T + T - 14) } }; S.ropes.push(a); }
    p.mvm = null; p.mvAct = null; p.z = 0; p.startRappel(a); tip('rope', 'ROPE LEFT  climb it from below to come back', '#7fd0a0');
  }
  const rp0 = PP.s_rappel; PP.s_rappel = function (dt, rdt, L) {
    const a = this.rap; if (!a || a.top == null) return rp0.call(this, dt, rdt, L); const k = Math.min(1, this.st / 1.25);
    S.noiseLv = a.bot; try { rp0.call(this, dt, rdt, L); } finally { S.noiseLv = null; } if (k >= .25) this.level = a.bot;
  };
  const cl0 = PP.s_climb; PP.s_climb = function (dt, rdt, L) {
    const a = this.rap; if (!a || a.top == null) return cl0.call(this, dt, rdt, L); const k = Math.min(1, this.st / 1.5); cl0.call(this, dt, rdt, L);
    if (k < .7) this.level = E.inOut(k / .7) > .6 ? a.top : a.bot;
    else { this.level = a.top; const e = E.inOut((k - .7) / .3); this.x = lerp(a.x + Math.cos(a.dir) * 30, a.tp.x, e); this.y = lerp(a.y + Math.sin(a.dir) * 30, a.tp.y, e); if (this.state !== 'climb') { this.x = a.tp.x; this.y = a.tp.y; this.stance = 'crouch'; } }
  };
  const ns0 = G.noise; G.noise = (x, y, level, radius, kind, src) => ns0(x, y, S && S.noiseLv != null ? S.noiseLv : level, radius, kind, src);

  // ---------------- PULL OVER: the man at the edge goes over it, and takes his body with him ----------------
  function startPull(p, e) { const m = p.mvm; p.state = 'mvpull'; p.st = 0; m.vic = e; m.vx0 = e.x; m.vy0 = e.y; m.done = false; e.grabbed = true; e.vx = e.vy = 0; p.an.sq.x = 1.15; HP.audio.play('whoosh', p.x, p.y, .4, 1.3); p.invuln = Math.max(p.invuln, .5); }
  PP.s_mvpull = function (dt) {
    const m = this.mvm, e = m.vic, D = .9, k = Math.min(1, this.st / D), lipX = m.px - m.nx * (OUT - 3), lipY = m.py - m.ny * (OUT - 3), oa = Math.atan2(m.ny, m.nx); this.vx = this.vy = 0; this.noiseR = 0;
    this.x = m.px; this.y = m.py; this.z = k < .24 ? 9 * E.outQuad(k / .24) : 9 * (1 - E.outQuad(Math.min(1, (k - .24) / .3)));   // one arm up and over the lip, then his weight comes back down with the man
    if (k >= .22 && !m.grab) { m.grab = 1; HP.audio.play('takedown', e.x, e.y, .5); e.an.hurt = .12; e.sq = .84; F.addShake(2); this.an.sq.x = .9; }
    if (k >= .22 && k < .66) { const q = E.inQuad((k - .22) / .44); e.x = lerp(m.vx0, lipX, q); e.y = lerp(m.vy0, lipY, q); e.ang = e.aim = HP.turnTo(e.ang, oa, dt * 9); e.shakeX = Math.sin(this.st * 55) * 2 * (1 - q); }
    if (k >= .66) {
      if (!m.done) { m.done = true; e.shakeX = 0; this.tdStealth = true; const water = !!G.levels[this.level].P(fl((m.px + m.nx * 20) / T), fl((m.py + m.ny * 20) / T)).water; m.water = water;
        e.kill({ silent: true, takedown: true, ang: oa }); e.r = 0; e.vx = e.vy = 0; e.mvFall = .001; e.pose = null; e.dk = 'f_death'; e.deadAng = oa;
        const b = G.bodies.find(q => q.e === e); if (b) { b.stash = true; b.found = true; b.e0 = e; b.e = null; b.x = b.y = -4000; }   // nothing left up here to find
        G.stats.takedowns++; this.focus = Math.min(100, this.focus + 25); HP.addXP(45, 'Pulled over the edge'); F.text(lipX, lipY - 30, 'PULLED OVER', '#9fe8b0', this.level, true); F.dust(lipX, lipY, this.level, 3); F.stop(.04); F.addShake(3); G.noise(lipX, lipY, this.level, 40, 'body', this); this.an.sq.x = 1.12; }
      const q = E.inQuad((k - .66) / .34); e.x = lerp(lipX, m.px + m.nx * 58, q); e.y = lerp(lipY, m.py + m.ny * 58, q); e.mvFall = Math.max(.001, q); e.deadAng = oa + q * 2.2; e.vx = e.vy = 0;
    }
    if (k >= 1) { const fx = e.x, fy = e.y; e.mvFall = 1; e.gdStash = true; e.x = e.y = -4000;
      if (m.water) { for (let i = 0; i < 3; i++) F.rings.push({ x: fx, y: fy, r: 2, max: 16 + i * 12, t: 0, life: .5 + i * .2, color: '170,190,215', level: this.level, thin: 1 }); HP.audio.play('step_wet', fx, fy, .5, .7); }
      m.vic = null; m.grab = 0; m.pull = null; this.state = 'ledge'; this.st = 0; this.z = 0; }
  };

  // ---------------- WINDOWS ----------------
  const glassFar = (p, c) => ({
    x: c.nx ? (c.gx + c.nx + .5) * T - c.nx * 6 : clamp(p.x, c.gx * T + p.r, (c.gx + 1) * T - p.r),
    y: c.ny ? (c.gy + c.ny + .5) * T - c.ny * 6 : clamp(p.y, c.gy * T + p.r, (c.gy + 1) * T - p.r)
  });
  function nearLight(L, x, y) { let b = null, bd = 7 * T; for (const l of L.lights) { if (!l.on) continue; const d = dist(l.x, l.y, x, y); if (d < bd) { bd = d; b = l; } } if (!b) return '255,224,180'; const n = parseInt(b.color.slice(1), 16); return (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255); }
  function startBreak(p, c) {
    const L = G.levels[p.level]; if (!L.P(c.gx, c.gy).glass) return; const f = glassFar(p, c); begin(p, 'mvbreak');
    p.mvm = { gx: c.gx, gy: c.gy, nx: c.nx, ny: c.ny, x0: p.x, y0: p.y, x1: f.x, y1: f.y, broke: false }; p.ang = Math.atan2(c.ny, c.nx); p.an.sq.x = .84; HP.audio.play('whoosh', p.x, p.y, .7, 1.1); if (p.stance === 'prone') p.stance = 'crouch';
  }
  function smash(p, m, L) {
    const cx = (m.gx + .5) * T, cy = (m.gy + .5) * T, a = Math.atan2(m.ny, m.nx), lv = p.level, col = nearLight(L, cx + m.nx * T, cy + m.ny * T);
    if (L.P(m.gx, m.gy).glass) { L.set(m.gx, m.gy, 'b'); G.onTileChange(L, m.gx, m.gy); }
    // layers: 1 the pane goes in (shards thrown ahead)  2 splinters back at him  3 a white core and a spill of the room's own light
    //         4 glitter that hangs a moment  5 dust off the frame  6 ring  7 shards left on the floor  8 the sound of it, and everyone hearing it
    F.glassBreak(cx, cy, a, lv); for (let i = 0; i < 18; i++) { const q = a + HP.rand(-.8, .8), v = HP.rand(120, 460); F.p({ x: cx + HP.rand(-20, 20) * Math.abs(m.ny), y: cy + HP.rand(-20, 20) * Math.abs(m.nx), vx: Math.cos(q) * v, vy: Math.sin(q) * v, life: HP.rand(.5, 1.1), size: HP.rand(1.5, 4.5), color: '190,225,245', layer: 1, kind: 'shard', level: lv, z: 26, vz: HP.rand(30, 190), rot: HP.rand(0, 6), vr: HP.rand(-14, 14), drag: 1.6 }); }
    for (let i = 0; i < 6; i++) { const q = a + Math.PI + HP.rand(-.9, .9), v = HP.rand(40, 160); F.p({ x: cx, y: cy, vx: Math.cos(q) * v, vy: Math.sin(q) * v, life: HP.rand(.3, .6), size: HP.rand(1, 2.4), color: '200,235,255', layer: 1, kind: 'chip', level: lv, z: 14, vz: HP.rand(40, 120), drag: 2.5 }); }
    F.p({ x: cx, y: cy, life: .08, size: 18, color: '235,246,255', layer: 2, kind: 'glow', level: lv, pass: 'E', a: .7 });
    F.p({ x: cx + m.nx * 26, y: cy + m.ny * 26, life: .32, size: 230, color: col, layer: 2, kind: 'glow', level: lv, pass: 'L', a: .7 });
    for (let i = 0; i < 14; i++) { const q = a + HP.rand(-1.3, 1.3), s = HP.rand(30, 150); F.p({ x: cx + HP.rand(-14, 14) * Math.abs(m.ny), y: cy + HP.rand(-14, 14) * Math.abs(m.nx), vx: Math.cos(q) * s, vy: Math.sin(q) * s, life: HP.rand(.35, .8), size: 1.3, color: '215,240,255', layer: 2, kind: 'spark', level: lv, drag: 3.5, pass: 'E' }); }
    F.dust(cx, cy, lv, 7, '185,195,205'); F.ring(cx, cy, 80, '200,235,255', lv, .4);
    HP.decal(lv, d => { d.fillStyle = 'rgba(175,210,230,.42)'; for (let i = 0; i < 22; i++) { const q = a + HP.rand(-.9, .9), r = HP.rand(10, 92), x = cx + Math.cos(q) * r, y = cy + Math.sin(q) * r, s = HP.rand(1.2, 4.2), ro = HP.rand(0, 6); d.save(); d.translate(x, y); d.rotate(ro); d.beginPath(); d.moveTo(-s, 0); d.lineTo(s * .6, -s * .5); d.lineTo(s * .4, s * .6); d.fill(); d.restore(); } });
    HP.audio.play('glass', cx, cy, 1); HP.audio.play('impact', cx, cy, .5, .8); F.addShake(8); F.slowmo(.4, .28); F.zoomPunch = Math.max(F.zoomPunch, .07); F.flash = Math.max(F.flash, .08); F.kickCam(a, 7);
    G.noise(cx, cy, lv, 520, 'glass', p); for (const e of G.enemies) if (!e.dead && e.level === lv && dist(e.x, e.y, cx, cy) < 84 && L.los(cx + m.nx * 30, cy + m.ny * 30, e.x, e.y)) e.stagger(.9, a);
  }
  PP.s_mvbreak = function (dt, rdt, L) {
    const m = this.mvm, D = .62, k = Math.min(1, this.st / D); this.vx = this.vy = 0; this.ang = Math.atan2(m.ny, m.nx);
    // rock back (anticipation), shoulder through (stretch, the pane goes at the moment of contact), land low (squash)
    if (k < .28) { const e = E.outQuad(k / .28); this.x = m.x0 - m.nx * 11 * e; this.y = m.y0 - m.ny * 11 * e; this.z = 0; this.an.sq.x = .86; }
    else { const e = E.inOut((k - .28) / .72); this.x = lerp(m.x0 - m.nx * 11, m.x1, e); this.y = lerp(m.y0 - m.ny * 11, m.y1, e); this.z = Math.sin(e * Math.PI) * 15; this.an.sq.x = e < .75 ? 1.2 : .9; if (!m.broke && ((this.x - (m.gx+.5)*T) * m.nx + (this.y - (m.gy+.5)*T) * m.ny >= -this.r)) { m.broke = true; smash(this, m, L); this.invuln = Math.max(this.invuln, .35); } }
    if (k >= 1) { finish(this, 'crouch'); this.an.sq.x = .72; this.an.land = 1; F.dust(this.x, this.y, this.level, 7); HP.audio.play('step', this.x, this.y, .8); }
  };
  function startCut(p, c) {
    const L = G.levels[p.level]; if (!L.P(c.gx, c.gy).glass) return; const f = glassFar(p, c); begin(p, 'mvcut'); p.stance = 'crouch';
    p.mvm = { gx: c.gx, gy: c.gy, nx: c.nx, ny: c.ny, x0: p.x, y0: p.y, x1: f.x, y1: f.y, hp0: p.hp, tick: 0, sx: c.nx ? (c.nx > 0 ? c.gx * T - p.r - 1 : (c.gx + 1) * T + p.r + 1) : clamp(p.x, c.gx * T + 12, c.gx * T + T - 12), sy: c.ny ? (c.ny > 0 ? c.gy * T - p.r - 1 : (c.gy + 1) * T + p.r + 1) : clamp(p.y, c.gy * T + 12, c.gy * T + T - 12) };
    p.an.sq.x = .9; HP.audio.play('roll', p.x, p.y, .2, 1.6); tip('cut', 'CUTTING GLASS  silent. Pull away to stop', '#7fd0a0');
  }
  PP.s_mvcut = function (dt, rdt, L) {
    const m = this.mvm, k = Math.min(1, this.st / CUT_T), a = Math.atan2(m.ny, m.nx), cx = (m.gx + .5) * T, cy = (m.gy + .5) * T; this.vx = this.vy = 0; this.noiseR = 0; this.stance = 'crouch'; this.ang = HP.turnTo(this.ang, a, dt * 12);
    this.x += (m.sx - this.x) * Math.min(1, dt * 10); this.y += (m.sy - this.y) * Math.min(1, dt * 10); m.k = k;
    // the cutter walks a circle on the pane: a faint tick and a grain of glass every few degrees
    m.tick -= dt; if (m.tick <= 0) { m.tick = .16; const q = k * HP.TAU - Math.PI / 2, r = 13, ox = Math.cos(q) * r, px = cx - m.nx * 3 + (m.ny ? ox : 0), py = cy - m.ny * 3 + (m.nx ? ox : 0);
      F.p({ x: px, y: py, vx: -m.nx * HP.rand(8, 26) + HP.rand(-8, 8), vy: -m.ny * HP.rand(8, 26) + HP.rand(-8, 8), life: .4, size: 1.1, color: '210,236,255', layer: 1, kind: 'chip', level: this.level, z: 9 + Math.sin(q) * -6, vz: 10, drag: 3 });
      if ((m.n = (m.n || 0) + 1) % 3 === 0) HP.audio.play('shell', cx, cy, .07, 1.7 + Math.random() * .3); this.an.sq.x = .97; }
    const away = I.move.mag > .6 && (I.move.x * m.nx + I.move.y * m.ny) < -.4;
    if (away || I.pressed.roll || this.hp < m.hp0 - .5 || !L.P(m.gx, m.gy).glass) { finish(this, 'crouch'); F.text(cx, cy - 30, 'STOPPED', '#889', this.level); return; }
    if (k >= 1) {
      L.set(m.gx, m.gy, 'b'); G.onTileChange(L, m.gx, m.gy); HP.audio.play('roll', cx, cy, .3, 1.3); F.text(cx, cy - 30, 'PANE OUT', '#7fd0a0', this.level); F.p({ x: cx, y: cy, life: .18, size: 30, color: '200,235,255', layer: 2, kind: 'glow', level: this.level, a: .35 });
      const px = cx - m.nx * 30 + m.ny * 16, py = cy - m.ny * 30 + m.nx * 16; HP.decal(this.level, d => { d.save(); d.translate(px, py); d.rotate(.5); d.strokeStyle = 'rgba(190,225,245,.5)'; d.fillStyle = 'rgba(150,195,220,.14)'; d.lineWidth = 1.2; d.beginPath(); d.arc(0, 0, 11, 0, 7); d.fill(); d.stroke(); d.restore(); });   // the disc he lifted out, set down by the frame
      this.state = 'mvthru'; this.st = 0; m.x0 = this.x; m.y0 = this.y; this.an.sq.x = .84; HP.audio.play('vault', this.x, this.y, .25, 1.2);
    }
  };
  PP.s_mvthru = function () {
    const m = this.mvm, D = .52, k = Math.min(1, this.st / D), e = E.inOut(k); this.vx = this.vy = 0; this.noiseR = 0; this.x = lerp(m.x0, m.x1, e); this.y = lerp(m.y0, m.y1, e); this.z = Math.sin(k * Math.PI) * 11; if (k > .2 && k < .7) this.an.sq.x = 1.1;
    if (k >= 1) { finish(this, 'crouch'); this.an.sq.x = .84; this.an.land = 1; F.dust(this.x, this.y, this.level, 2); }
  };

  // ---------------- CLIMB AND PERCH ----------------
  function startMount(p, c) {
    const L = G.levels[p.level], h = climbH(L, c.tx, c.ty); if (!h) return; begin(p, 'mvmount'); p.stance = 'crouch';
    p.mvm = { x0: p.x, y0: p.y, x1: clamp(p.x, c.tx * T + 13, c.tx * T + T - 13), y1: clamp(p.y, c.ty * T + 13, c.ty * T + T - 13), h: HGT[h], dk: null }; p.mvH = 0; p.ang = Math.atan2(p.mvm.y1 - p.y, p.mvm.x1 - p.x); p.an.sq.x = .8;
    HP.audio.play('vault', p.x, p.y, .4, h > 1 ? .85 : 1); G.noise(p.x, p.y, p.level, h > 1 ? 55 : 38, 'step', p); tip('perch', 'PERCHED  they rarely look up. MELEE drops on a man below', '#7fd0a0');
  }
  PP.s_mvmount = function () {
    const m = this.mvm, D = m.h > 40 ? .62 : .46, k = Math.min(1, this.st / D); this.vx = this.vy = 0; this.noiseR = 0;
    // crouch into it (anticipation), pull up and over (stretch), settle on top (squash)
    if (k < .2) { this.an.sq.x = .82; this.mvH = 0; }
    else { const e = E.inOut((k - .2) / .8); this.x = lerp(m.x0, m.x1, e); this.y = lerp(m.y0, m.y1, e); this.mvH = m.h * E.outCubic((k - .2) / .8); this.z = Math.sin(e * Math.PI) * 8; if (e < .7) this.an.sq.x = 1.14; }
    if (k >= 1) { this.state = 'perch'; this.st = 0; this.z = 0; this.mvH = m.h; this.x = m.x1; this.y = m.y1; this.an.sq.x = .8; this.an.land = 1; HP.audio.play('roll', this.x, this.y, .25, .9); }
  };
  PP.s_perch = function (dt, rdt, L) {
    const m = this.mvm, mag = I.move.mag, l = Math.hypot(I.move.x, I.move.y) || 1, sp = mag > .15 ? 62 * Math.min(1, mag * 1.4) : 0, acc = Math.min(1, dt * 10); this.stance = 'crouch'; this.noiseR = 0; this.sprinting = false; this.firing = false; this.target = null;
    this.vx += (I.move.x / l * sp - this.vx) * acc; this.vy += (I.move.y / l * sp - this.vy) * acc;
    const supported = (x, y) => HGT[climbH(L, fl(x / T), fl(y / T))] === m.h;
    const ok = (x, y) => supported(x-7, y-7) && supported(x+7, y-7) && supported(x-7, y+7) && supported(x+7, y+7);
    const x0 = this.x, y0 = this.y;
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    if (ok(nx, ny)) { this.x = nx; this.y = ny; } else if (ok(nx, this.y)) { this.x = nx; this.vy = 0; } else if (ok(this.x, ny)) { this.y = ny; this.vx = 0; } else this.vx = this.vy = 0;
    const dx = this.x - x0, dy = this.y - y0, distance = Math.hypot(dx, dy);
    const cur = this.an.groundSpeed = dt > 0 ? distance / dt : 0;
    if (distance > 0) {
      this.moveAng = Math.atan2(dy, dx);
      this.an.gait = ((this.an.gait || 0) + distance / 52) % 1;
      this.an.walk = (this.an.walk + distance / 30) % HP.TAU;
      this.ang = HP.turnTo(this.ang, this.moveAng, dt * 8);
    }
    this.mvH = m.h;
    // the man below
    m.dk = null; let bd = 1.55 * T; for (const e of G.enemies) { if (e.level !== this.level || !victimOk(e)) continue; const d = dist(e.x, e.y, this.x, this.y); if (d < bd && L.walkable(fl(e.x / T), fl(e.y / T))) { bd = d; m.dk = e; } }
    if (m.dk && cur < 12) this.ang = HP.turnTo(this.ang, Math.atan2(m.dk.y - this.y, m.dk.x - this.x), dt * 5);
    if (I.pressed.melee && m.dk) return startDropKill(this, m.dk);
    if (I.pressed.action || I.pressed.roll) return startDown(this, L);
  };
  function wayDown(p, L) {
    const tx = fl(p.x / T), ty = fl(p.y / T), pri = axis(I.move.mag > .3 ? Math.atan2(I.move.y, I.move.x) : p.ang); let best = null, bs = 1e9;
    for (const [dx, dy] of DIRS) for (let k = 1; k <= 3; k++) { const X = tx + dx * k, Y = ty + dy * k, q = L.P(X, Y); if (L.walkable(X, Y) && !q.void && !q.plat && !q.door) { const s = k * 2 - (dx === pri[0] && dy === pri[1] ? 2.5 : 0) + gap(p, X, Y) / T; if (s < bs) { bs = s; best = { x: dx ? (X + .5) * T : clamp(p.x, X * T + 14, X * T + T - 14), y: dy ? (Y + .5) * T : clamp(p.y, Y * T + 14, Y * T + T - 14) }; } break; } if (!climbH(L, X, Y)) break; }
    return best;
  }
  function startDown(p, L) { const w = wayDown(p, L); if (!w) { F.text(p.x, p.y - 30, 'NO WAY DOWN', '#889', p.level); return; } const m = p.mvm; p.state = 'mvdown'; p.st = 0; m.x0 = p.x; m.y0 = p.y; m.x1 = w.x; m.y1 = w.y; m.h0 = p.mvH || 0; p.ang = Math.atan2(w.y - p.y, w.x - p.x); p.an.sq.x = .85; HP.audio.play('vault', p.x, p.y, .3, 1.1); }
  PP.s_mvdown = function () {
    const m = this.mvm, D = .36, k = Math.min(1, this.st / D), e = E.inOut(k); this.vx = this.vy = 0; this.noiseR = 0; this.x = lerp(m.x0, m.x1, e); this.y = lerp(m.y0, m.y1, e); this.mvH = m.h0 * (1 - E.inQuad(k)); this.z = Math.sin(k * Math.PI) * 7;
    if (k >= 1) { const tall = m.h0 > 40; finish(this, 'crouch'); this.an.sq.x = tall ? .72 : .8; this.an.land = 1; F.dust(this.x, this.y, this.level, tall ? 5 : 3); HP.audio.play('step', this.x, this.y, tall ? .5 : .3); G.noise(this.x, this.y, this.level, tall ? 70 : 40, 'step', this); }
  };
  // DROP ON HIM: off the top, onto his shoulders
  function startDropKill(p, e) { const m = p.mvm; p.state = 'mvdk'; p.st = 0; m.vic = e; m.x0 = p.x; m.y0 = p.y; m.h0 = p.mvH || 0; m.done = false; e.grabbed = true; e.vx = e.vy = 0; p.tdAng = Math.atan2(e.y - p.y, e.x - p.x); p.an.sq.x = .78; p.invuln = Math.max(p.invuln, .7); HP.audio.play('whoosh', p.x, p.y, .6, .9); F.slowmo(.6, .5); }
  PP.s_mvdk = function (dt) {
    const m = this.mvm, e = m.vic, D = .54, k = Math.min(1, this.st / D), a = this.tdAng, hit = .56; this.vx = this.vy = 0; this.noiseR = 0; this.ang = HP.turnTo(this.ang, a, dt * 18);
    // coil (anticipation), leap in an arc, land through him (hit stop, squash), ride him to the floor
    if (k < .18) { this.an.sq.x = .78; }
    else if (k < hit) { const q = (k - .18) / (hit - .18); this.x = lerp(m.x0, e.x - Math.cos(a) * 6, E.inQuad(q) * .5 + q * .5); this.y = lerp(m.y0, e.y - Math.sin(a) * 6, E.inQuad(q) * .5 + q * .5); this.mvH = m.h0 * (1 - E.inQuad(q)); this.z = Math.sin(q * Math.PI) * 12 + 10 * (1 - q); this.an.sq.x = 1.2; }
    else if (!m.done) { m.done = true; this.mvH = 0; this.z = 0; this.x = e.x - Math.cos(a) * 6; this.y = e.y - Math.sin(a) * 6; this.tdStealth = true;
      HP.audio.play('punch', e.x, e.y, .9, .8); HP.audio.play('bodyfall', e.x, e.y, .45); F.stop(.07); F.addShake(7); F.hitFx(e.x, e.y, a, this.level, 1.25); F.ring(e.x, e.y, 54, '255,255,255', this.level, .28); F.dust(e.x, e.y, this.level, 7); F.kickCam(a, 6);
      e.kill({ silent: true, takedown: true, ang: a, pose: ['f_kneel', 5] }); G.stats.takedowns++; this.focus = Math.min(100, this.focus + 25); HP.addXP(50, 'Death from above'); F.text(e.x, e.y - 34, 'FROM ABOVE', '#9fe8b0', this.level, true); G.noise(e.x, e.y, this.level, 95, 'body', this); this.an.sq.x = .66; this.an.land = 1; }
    else { this.x = lerp(this.x, e.x - Math.cos(a) * 16, Math.min(1, dt * 10)); this.y = lerp(this.y, e.y - Math.sin(a) * 16, Math.min(1, dt * 10)); }
    if (k >= 1) { const L = G.levels[this.level]; finish(this, 'crouch'); L.collide(this); this.lastTd = G.time; }
  };

  // ---------------- player update: input, prompts, cleanup ----------------
  const nearWalk = (L, x, y) => { const tx = fl(x / T), ty = fl(y / T); let b = null, bd = 1e9; for (let r = 0; r <= 5 && !b; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const X = tx + dx, Y = ty + dy, q = L.P(X, Y); if (!L.walkable(X, Y) || q.void) continue; const d = dist(x, y, (X + .5) * T, (Y + .5) * T); if (d < bd) { bd = d; b = { x: (X + .5) * T, y: (Y + .5) * T }; } } return b; };
  // out of any of these states at once: back on solid floor, nothing left hanging (death, last stand, results, checkpoint)
  function bail(p) {
    if (!MINE[p.state]) return; const m = p.mvm || {}, L = G.levels[p.level]; if (m.vic && !m.vic.dead) m.vic.grabbed = false;
    if (!L.walkable(fl(p.x / T), fl(p.y / T))) { let q = m.tx != null && L.walkable(m.tx, m.ty) ? { x: (m.tx + .5) * T, y: (m.ty + .5) * T } : nearWalk(L, p.x, p.y); if (q) { p.x = q.x; p.y = q.y; } }
    finish(p); if (p.ctx && p.ctx.mv) p.ctx = null; p.meleeCtx = null;
  }
  HP.moves.bail = bail;
  const die0 = PP.die; PP.die = function (b) { bail(this); return die0.call(this, b); };
  const up0 = PP.update; PP.update = function (dt, rdt) {
    if (!S) return up0.call(this, dt, rdt);
    if (this.dead || this.hidden) { if (MINE[this.state]) bail(this); return up0.call(this, dt, rdt); }
    if (this.state === 'normal') {
      const c = this.ctx; if (I.pressed.action && c && c.mv) { delete I.pressed.action; act(this, c); }
      // never left standing in the air or inside furniture (a checkpoint taken mid-move restores to the spot)
      if (!this.s2vent && this.state === 'normal') { const L = G.levels[this.level]; if (!L.walkable(fl(this.x / T), fl(this.y / T))) { const q = nearWalk(L, this.x, this.y); if (q) { this.x = q.x; this.y = q.y; this.vx = this.vy = 0; } } this.mvH = 0; this.mvm = null; }
    }
    up0.call(this, dt, rdt);
    const st = this.state, m = this.mvm;
    if (MINE[st] && !this.dead) {
      this.meleeCtx = null; this.ctxEnemy = null; this.concealed = false; let c = null;
      if (st === 'ledge') { const a = this.mvAct; c = { label: a === 'drop' ? 'DROP' : a === 'rap' ? 'RAPPEL DOWN' : 'CLIMB UP', kind: 'mvledge', mv: 1 }; if (m.pull && victimOk(m.pull)) this.meleeCtx = { kind: 'mvpull', e: m.pull, label: 'PULL OVER', mv: 1 }; this.vis = Math.min(this.vis, .12); }
      else if (st === 'perch') { c = { label: 'DROP DOWN', kind: 'mvperch', mv: 1 }; if (m.dk && victimOk(m.dk)) this.meleeCtx = { kind: 'mvdk', e: m.dk, label: 'DROP ON HIM', mv: 1 }; this.vis = Math.min(this.vis, .5); }
      else if (st === 'mvcut') c = { label: 'CUTTING', kind: 'mvcutting', mv: 1 };
      else if (st === 'mvin' || st === 'mvpull') this.vis = Math.min(this.vis, .2);
      this.ctx = c;
    } else prompts(this);
    // scouting: the camera leans out over the drop while he hangs above a deck he could reach
    const sc = (st === 'ledge' || st === 'mvpull') && m && m.land && !this.dead; S.sk += ((sc ? 1 : 0) - S.sk) * Math.min(1, rdt * (sc ? 3.2 : 5)); if (S.sk < .01) S.sk = 0;
    if (sc) { S.land = m.land; S.n = [m.nx, m.ny];
      if (!I.pan.n && !I.mouse.rdown) { const z = HP.render.cam.zoom || 1, tx = ((m.land.x - this.x) * .7 + m.nx * 70) * z, ty = ((m.land.y - this.y) * .7 + m.ny * 70) * z, k = Math.min(1, rdt * 3.5); I.pan.x += (tx - I.pan.x) * k; I.pan.y += (ty - I.pan.y) * k; I.pan.idle = 0; S.pan = true; }
      F.zoomPunch = Math.min(F.zoomPunch, -.07 * S.sk);
      if (!S.glow || F.parts.indexOf(S.glow) < 0) S.glow = F.p({ x: m.land.x, y: m.land.y, life: .5, size: 330, color: '120,138,170', layer: 2, kind: 'glow', level: this.level, pass: 'L', a: .01 });
      S.glow.t = 0; S.glow.x = m.land.x; S.glow.y = m.land.y; S.glow.a = .5 * S.sk; S.glow.level = this.level;
    } else if (S.pan) { S.pan = false; I.pan.idle = 9; }
  };

  // ---------------- up on tall furniture: he sees over it, they can see and shoot him on it ----------------
  const LP = HP.Level.prototype; let hi = null, hiX = 0, hiY = 0;
  const over = (L, tx, ty) => hi === L && Math.abs(tx - hiX) <= 3 && Math.abs(ty - hiY) <= 3 && climbH(L, tx, ty) === 2;
  const bs0 = LP.blocksSight; LP.blocksSight = function (tx, ty, low) { return hi && over(this, tx, ty) ? false : bs0.call(this, tx, ty, low); };
  const bh0 = LP.blocksShot; LP.blocksShot = function (tx, ty) { return hi && over(this, tx, ty) ? false : bh0.call(this, tx, ty); };
  const high = (p, fn) => { if (!S || !p || !(p.mvH > 60) || !MINE[p.state] || p.dead) return fn(); hi = G.levels[p.level]; hiX = fl(p.x / T); hiY = fl(p.y / T); try { return fn(); } finally { hi = null; } };
  const uf0 = G.updateFog; G.updateFog = (p) => high(p, () => uf0(p));
  const sp0 = G.canSeePoint; G.canSeePoint = (p, x, y) => p === G.player ? high(p, () => sp0(p, x, y)) : sp0(p, x, y);
  const ub0 = G.updateBullets; G.updateBullets = (dt) => high(G.player, () => ub0(dt));
  const eu0 = EP.update; EP.update = function (dt) { const p = G.player; return p && p.mvH > 60 && p.level === this.level ? high(p, () => eu0.call(this, dt)) : eu0.call(this, dt); };

  // ---------------- what the guards make of it ----------------
  const torchOn = (e, p, d) => e.flash && d < HP.TORCH_R && Math.abs(HP.angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x))) < HP.TORCH_A * .6;
  const cs0 = EP.canSee; EP.canSee = function (p, L) {
    const s = p === G.player ? high(p, () => cs0.call(this, p, L)) : cs0.call(this, p, L); if (!(s > 0) || p !== G.player) return s; const st = p.state;
    if (st === 'ledge' || st === 'mvpull' || (st === 'mvin' && p.st > .2)) { const d = dist(this.x, this.y, p.x, p.y); return d < T * (p.mvm && p.mvm.via ? 2 : 1.2) || torchOn(this, p, d) ? s : 0; }   // below the lip: only the man standing over him, or a torch right on him
    if (st === 'perch' || st === 'mvmount') { if (this.state === 'combat') return s; const d = dist(this.x, this.y, p.x, p.y); return d < T * 2 || torchOn(this, p, d) ? s : s * .14; }   // nobody looks up
    return s;
  };
  // the man going over the edge: he shrinks and fades as he falls, then there is nothing to draw
  const ed0 = EP.draw; EP.draw = function (c) {
    const k = this.mvFall; if (!k) return ed0.call(this, c); if (k >= 1) return;
    const s = 1 - k * .5, ex = this.exA; c.save(); c.translate(this.x, this.y); c.scale(s, s); c.translate(-this.x, -this.y); this.exA = (ex == null ? 1 : ex) * (1 - k * k); const ns = this.noSh; this.noSh = true; try { ed0.call(this, c); } finally { this.exA = ex; this.noSh = ns; c.restore(); }
  };

  // ---------------- drawing ----------------
  // new clips are used when the atlas has them (hang, shimmy, climbup, perch, dropkill, breach, cutglass); until then the nearest
  // existing clip plus the procedural motion above carries the move
  const AN = {}; const clip = (n) => { if (n in AN) return AN[n]; const ch = (HP.animData && HP.animData.chars.hero) || {}; for (const k of [n, 'f_mv_' + n, 'mv_' + n, 'f_ledge_' + n, 'f_' + n]) if (ch[k]) return AN[n] = k; return AN[n] = null; };
  const have = k => !!(k && A.get('hero', k));
  const prog = (k, t) => { const e = HP.animData.chars.hero[k]; if (!e) return 0; const f = Math.min(e.n - 1, fl(clamp(t, 0, .999) * e.n)); return e.x2 ? f / 2 : f; };
  const loopF = (k, t) => A.frame('hero', k, t);
  let swap = null;
  const ad0 = A.draw; A.draw = (c, ch, k, f, ang, x, y, o) => { if (swap && ch === 'hero' && k === 'f_vault') { k = swap.k; f = swap.f; } return ad0(c, ch, k, f, ang, x, y, o); };
  const dr0 = PP.draw;
  function drawAs(p, c, key, f, o) {   // full-body clip `key` at frame f, through the normal draw chain (suit tint, shadow, squash)
    if (!have(key)) { key = 'f_vault'; f = 2; } const sv = [p.state, p.vault, p.noSh, p.z, p.st];
    p.state = 'vault'; p.vault = { d: 1 }; if (o && o.noSh) p.noSh = true; if (o && o.z != null) p.z = o.z; swap = { k: key, f };
    try { dr0.call(p, c); } finally { swap = null; p.state = sv[0]; p.vault = sv[1]; p.noSh = sv[2]; p.z = sv[3]; p.st = sv[4]; }
  }
  function drawCrouch(p, c) { const s = p.state, st = p.stance; p.state = 'normal'; p.stance = 'crouch'; try { dr0.call(p, c); } finally { p.state = s; p.stance = st; } }
  function drawMine(p, c) {
    const st = p.state, m = p.mvm || {}, wk = p.w.up, dive = have('f_' + wk + '_dive') ? 'f_' + wk + '_dive' : 'f_pistol_dive'; let k, t;
    if (st === 'ledge' || st === 'mvpull' || st === 'mvin' || st === 'mvup' || st === 'mvdrop') {
      // hands on the lip
      if ((st === 'ledge' || st === 'mvpull') && !have(clip(st === 'ledge' && m.v ? 'shimmy' : 'hang'))) { const lx = m.px - m.nx * (OUT + 1), ly = m.py - m.ny * (OUT + 1), tx = -m.ny, ty = m.nx, off = m.v ? Math.sin(m.sh / 20 * Math.PI) * 3 : 0; c.fillStyle = 'rgba(12,13,16,.95)'; for (const s of [-1, 1]) { if (st === 'mvpull' && s > 0 && p.st > .15 && p.st < .6) continue; c.beginPath(); c.ellipse(lx + tx * (s * 8 + off * s), ly + ty * (s * 8 + off * s), m.nx ? 3.6 : 2.6, m.nx ? 2.6 : 3.6, 0, 0, 7); c.fill(); } }
      if (st === 'ledge') { const sh = clip('shimmy'), hg = clip('hang'); if (m.v && have(sh)) return drawAs(p, c, sh, prog(sh, m.gripPhase), { noSh: 1 }); if (m.v) return drawAs(p, c, 'f_climb', fl(m.gripPhase * 4), { noSh: 1, z: Math.abs(Math.sin(m.sh / 20 * Math.PI)) * 2 }); k = have(hg) ? hg : 'f_hang'; return drawAs(p, c, k, loopF(k, p.st), { noSh: 1, z: Math.sin(p.st * 2.1) * .8 }); }
      if (st === 'mvpull') { k = clip('hang'); k = have(k) ? k : 'f_climb'; return drawAs(p, c, k, k === 'f_climb' ? fl(p.st * 9) % 4 : loopF(k, p.st), { noSh: 1 }); }
      if (st === 'mvin') { t = p.st / .44; k = clip('climbup'); if (have(k)) return drawAs(p, c, k, prog(k, 1 - t), { noSh: t > .6 }); return t < .34 ? drawCrouch(p, c) : drawAs(p, c, 'f_vault', prog('f_vault', .25 + (t - .34) * .9), { noSh: t > .6 }); }
      if (st === 'mvup') { t = p.st / .52; k = clip('climbup'); if (have(k)) return drawAs(p, c, k, prog(k, t), { noSh: t < .5 }); return t < .4 ? drawAs(p, c, 'f_climb', fl(t * 10) % 4, { noSh: 1 }) : drawAs(p, c, 'f_vault', prog('f_vault', .35 + (t - .4) * 1.05), {}); }
      t = p.st / .56; return t < .18 ? drawAs(p, c, have(clip('hang')) ? clip('hang') : 'f_hang', 0, { noSh: 1 }) : drawAs(p, c, 'f_vault', prog('f_vault', .45 + t * .5), {});
    }
    if (st === 'mvbreak') { t = p.st / .62; k = clip('breach'); if (have(k)) return drawAs(p, c, k, prog(k, t), {}); return drawAs(p, c, dive, t < .28 ? 0 : t < .5 ? 1 : t < .8 ? 2 : 3, {}); }
    if (st === 'mvcut') { k = clip('cutglass'); if (have(k)) return drawAs(p, c, k, loopF(k, p.st), {}); return drawCrouch(p, c); }
    if (st === 'mvthru') return drawAs(p, c, 'f_vault', prog('f_vault', p.st / .52), {});
    if (st === 'mvmount') { t = p.st / (m.h > 40 ? .62 : .46); k = clip('climbup'); if (have(k)) return drawAs(p, c, k, prog(k, t), {}); return t < .2 ? drawCrouch(p, c) : drawAs(p, c, m.h > 40 ? 'f_climb' : 'f_vault', m.h > 40 ? fl(t * 9) % 4 : prog('f_vault', t * .9), {}); }
    if (st === 'perch') { k = clip('perch'); if (have(k) && Math.hypot(p.vx, p.vy) < 12 && !(G.time - (p.an.fireAt == null ? -9 : p.an.fireAt) < 1)) return drawAs(p, c, k, loopF(k, p.st), {}); return drawCrouch(p, c); }
    if (st === 'mvdown') return drawAs(p, c, 'f_vault', prog('f_vault', .4 + p.st / .36 * .55), {});
    if (st === 'mvdk') { t = p.st / .54; k = clip('dropkill'); if (have(k)) return drawAs(p, c, k, prog(k, t), {}); if (t < .18) return drawCrouch(p, c); if (t < .56) return drawAs(p, c, dive, t < .32 ? 1 : 2, {}); return drawAs(p, c, 'f_tdknee', Math.min(5, 3 + fl((t - .56) / .44 * 4) / 2), {}); }
    return dr0.call(p, c);
  }
  let late = false;
  PP.draw = function (c) {
    if (!S || !MINE[this.state] || this.dead || this.hidden) return dr0.call(this, c);
    if ((this.mvH || 0) > .5 && !late) return;   // up on the furniture: drawn after it, at its height
    drawMine(this, c);
  };
  // lifted to the top of whatever he is on, with the same perspective the furniture is extruded by
  const ta0 = G.drawTacAir; G.drawTacAir = (c, level, t) => {
    const p = G.player; if (S && p && p.level === level && MINE[p.state] && (p.mvH || 0) > .5 && !p.dead && !p.hidden) { const R = HP.render, cx = R.cam.x + F.shakeX + F.kick.x, cy = R.cam.y + F.shakeY + F.kick.y, k = HC / (HC - p.mvH);
      c.save(); c.translate(cx, cy); c.scale(k, k); c.translate(-cx, -cy); late = true; try { p.draw(c); } finally { late = false; c.restore(); } }
    if (ta0) ta0(c, level, t);
  };
  const below = (c, fn) => { const R = HP.render, z = R.cam.zoom * R.dpr * .93; c.save(); c.setTransform(z, 0, 0, z, (R.w / 2) * R.dpr - (R.cam.x + F.shakeX) * z, (R.h / 2) * R.dpr - (R.cam.y + F.shakeY) * z); try { fn(); } finally { c.restore(); } };
  const scoutList = (lv, l) => { const Lb = G.levels[lv], out = []; for (const e of G.enemies) { if (e.dead || e.level !== lv || dist(e.x, e.y, l.x, l.y) > 10 * T) continue; if (Lb.at(e.x, e.y).outside || Lb.los(l.x, l.y, e.x, e.y)) out.push(e); } return out; };
  HP.moves.scouted = () => S && S.sk > .5 && S.land ? scoutList(S.land.level, S.land) : [];
  const dh0 = G.drawHides; G.drawHides = (c, level, t) => {
    if (dh0) dh0(c, level, t); if (!S) return; const p = G.player;
    // ropes left behind
    for (const a of S.ropes) { c.strokeStyle = '#0a0a0c'; c.lineWidth = 2.2; c.fillStyle = '#0a0a0c';
      if (level === a.top) { c.beginPath(); c.moveTo(a.tp.x, a.tp.y); c.lineTo(a.hx + Math.cos(a.dir) * 6, a.hy + Math.sin(a.dir) * 6); c.stroke(); c.beginPath(); c.arc(a.tp.x, a.tp.y, 3.2, 0, 7); c.fill(); c.strokeStyle = 'rgba(160,170,185,.6)'; c.lineWidth = 1; c.beginPath(); c.arc(a.tp.x, a.tp.y, 4.4, 0, 7); c.stroke(); }
      else if (level === a.bot) { c.beginPath(); c.moveTo(a.hx - Math.cos(a.dir) * 4, a.hy - Math.sin(a.dir) * 4); c.lineTo(a.land.x, a.land.y); c.stroke(); c.beginPath(); c.arc(a.land.x, a.land.y, 3, 0, 7); c.fill(); c.strokeStyle = 'rgba(10,10,12,.9)'; c.lineWidth = 1.6; c.beginPath(); c.arc(a.land.x + 5, a.land.y + 3, 5, 0, 7); c.stroke(); } }
    // the deck below, seen from the edge: its floor, its furniture and whoever is walking it
    if (S.sk > .02 && S.land && level === p.level && S.land.level === level - 1) {
      const l = S.land, Lt = G.levels[level], Lb = G.levels[l.level], K = S.sk, R0 = 8, tx0 = fl(l.x / T), ty0 = fl(l.y / T); HP.render.ensureLevel(Lb);
      c.save(); c.beginPath(); for (let y = ty0 - R0; y <= ty0 + R0; y++) for (let x = tx0 - R0; x <= tx0 + R0; x++) if (isOpen(Lt, x, y) && Math.hypot(x - tx0, y - ty0) <= R0 + .5) c.rect(x * T - .5, y * T - .5, T + 1, T + 1); c.clip();
      below(c, () => { const sx = Math.max(0, (tx0 - R0 - 1) * T), sy = Math.max(0, (ty0 - R0 - 1) * T), sw = Math.min(Lb.pw, (tx0 + R0 + 2) * T) - sx, sh = Math.min(Lb.ph, (ty0 + R0 + 2) * T) - sy; if (sw <= 0 || sh <= 0) return; c.globalAlpha = K;
        c.drawImage(Lb.floorC, sx, sy, sw, sh, sx, sy, sw, sh); if (G.decals[l.level]) c.drawImage(G.decals[l.level].c, sx, sy, sw, sh, sx, sy, sw, sh); c.drawImage(Lb.lowC, sx, sy, sw, sh, sx, sy, sw, sh); c.drawImage(Lb.wallC, sx, sy, sw, sh, sx, sy, sw, sh);
        for (const e of scoutList(l.level, l)) { const ch = e.spr, D = HP.animData.chars[ch] || {}, o = { alpha: K, sc: e.def.big || 1 }, speed = e.an.travelSpeed || 0, gait = e.an.gait || 0;
          const mv = speed > 18, legs = mv ? A.legs(e.ang, e.an.travelAngle, gait, 8) : { f: 0, ang: e.ang };
          const lk = mv && speed > 125 && D.l_run ? 'l_run' : mv && D.l_walk ? 'l_walk' : 'l_stand', uk = D.u_low ? 'u_low' : D.u_aim ? 'u_aim' : null; A.draw(c, ch, lk, legs.f, legs.ang, e.x, e.y, { alpha: K, sc: o.sc, shadow: [4, 6, .35 * K] }); if (uk) A.draw(c, ch, uk, 0, e.ang, e.x, e.y, o); } });
      c.restore();
    }
  };
  // after the lights: who is down there, where he is looking, where you would land; and the cutter's progress on a pane
  const tg0 = G.drawTacGlow; G.drawTacGlow = (c, level, t) => {
    if (tg0) tg0(c, level, t); if (!S) return; const p = G.player;
    if (S.sk > .05 && S.land && level === p.level && S.land.level === level - 1) { const l = S.land, K = S.sk, pl = .5 + Math.sin(t * 4) * .5;
      below(c, () => {
        c.strokeStyle = `rgba(160,220,255,${(.35 + pl * .35) * K})`; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.lineDashOffset = -t * 14; c.beginPath(); c.arc(l.x, l.y, 15 + pl * 3, 0, 7); c.stroke(); c.setLineDash([]);
        for (const e of scoutList(l.level, l)) { const hot = e.state === 'combat' || e.state === 'search', col = hot ? '255,90,70' : '255,190,120';
          c.fillStyle = `rgba(${col},${.085 * K})`; c.beginPath(); c.moveTo(e.x, e.y); c.arc(e.x, e.y, 150, e.aim - e.def.fov * .8, e.aim + e.def.fov * .8); c.closePath(); c.fill();
          c.strokeStyle = `rgba(${col},${.8 * K})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(e.x, e.y - 30); c.lineTo(e.x + 6, e.y - 24); c.lineTo(e.x, e.y - 18); c.lineTo(e.x - 6, e.y - 24); c.closePath(); c.stroke(); } }); }
    if (p.level === level && p.state === 'mvcut' && p.mvm) { const m = p.mvm, cx = (m.gx + .5) * T - m.nx * 3, cy = (m.gy + .5) * T - m.ny * 3, k = m.k || 0;
      c.strokeStyle = 'rgba(200,236,255,.28)'; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, 13, 0, 7); c.stroke(); c.strokeStyle = 'rgba(210,240,255,.95)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 13, -Math.PI / 2, -Math.PI / 2 + HP.TAU * k); c.stroke();
      const q = -Math.PI / 2 + HP.TAU * k; c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + Math.cos(q) * 13, cy + Math.sin(q) * 13, 1.8, 0, 7); c.fill(); }
  };
})();
