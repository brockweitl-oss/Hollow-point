// HUD (canvas) + menus (DOM)
'use strict';
(function () {
  const G = HP.game, F = HP.fx, I = HP.input;
  const U = HP.ui = { fade: 0, ban: null, hm: 0, hmHead: false, hmKill: false, feed: [], tip: null, tipT: 0, tipI: 0, screen: 'boot', lightS: 0 };
  U.blocking = () => U.screen !== 'play';
  U.onTap = () => { };
  U.banner = (title, sub, color, life) => { U.ban = { title, sub, color: color || '#fff', t: 0, life: life || 2.6 }; };
  U.dmg = []; U.dmgFrom = (a) => { for (const d of U.dmg) if (Math.abs(HP.angDiff(d.a, a)) < .35) { d.t = .9; d.a = a; return; } if (U.dmg.length > 4) U.dmg.shift(); U.dmg.push({ a, t: .9 }); };
  U.hitmarker = (head, kill) => { U.hm = .18; U.hmHead = head; U.hmKill = kill; };
  U.addFeed = (s, col) => { U.feed.unshift({ s, col: col || '#cfd6de', t: 0 }); if (U.feed.length > 5) U.feed.pop(); };
  const near = (list, r) => list.some(o => o.level === G.player.level && !o.dead && HP.dist(G.player.x, G.player.y, o.x != null ? o.x : o.x0, o.y != null ? o.y : o.y0) < r);
  const TIPS = [
    ['blindfire', () => !!G.player.cover, 'From cover, drag AIM toward a visible guard to peek and shoot. Release AIM to duck back.'],
    ['finisher', () => G.player.meleeCtx && G.player.meleeCtx.kind === 'finish', 'FINISH is ready. Tap MELEE beside a staggered, blinded or weakened guard.'],
    ['move', () => true, 'Push the stick to its edge to sprint.'],
    ['hide', () => G.player.ctx && G.player.ctx.kind === 'hide', 'Lockers hide you completely. A guard searching beside one will open it if he stays.'],
    ['crowd', () => G.player.inCrowd, 'In a calm crowd you are hard to pick out. One loud shot and they scatter.'],
    ['sig', () => G.alert === 3 && G.time > 20 && HP.sigChip && !(G.player.sigCd > 0) && !(G.player.sigT > 0), 'Your class signature is ready: tap its chip beside LIGHT at the top left.'],
    ['s2disg', () => !!(G.s2 && G.s2.disgHint), 'Crouch over a man you put down quietly: ACT takes his jacket. Guards ignore it at a distance, officers look closer.'],
    ['s2radio', () => !!G.player.ctx && G.player.ctx.kind === 's2radio', 'A radio left playing pulls a guard over to switch it off.'],
    ['s2vent', () => !!G.player.ctx && G.player.ctx.kind === 's2vent', 'A vent comes out in another room. Not while someone is watching.'],
    ['s2door', () => !!(G.s2 && G.s2.doorTip), 'Guards notice a door left open. Crouch through and it shuts behind you.'],
    ['crouch', () => true, 'CROUCH is quiet. Hold it to go prone. Stay in the dark.'],
    ['cones', () => G.enemies.some(e => !e.dead && e.shownA > .5), 'Keep out of the pale cones. A filling ring means he is noticing you.'],
    ['rappel', () => G.player.level === 1, 'ACT at a rope anchor on the roof edge to rappel.'],
    ['look', () => true, 'Drag the screen to look around. Pinch to zoom.'],
    ['melee', () => !!G.player.meleeCtx, 'MELEE from behind is a silent takedown.'],
    ['cam', () => near(G.cams, 420), 'CAMERA: stay out of its wedge, tap it to shoot it, or ACT beside it to loop the feed.'],
    ['laser', () => near(G.lasers, 300), 'TRIPWIRE: crawl under it prone, or wait for the beam to drop.'],
    ['panel', () => near(G.panels, 260), 'Cut an ALARM PANEL with ACT and nobody can call reinforcements from it.'],
    ['lamp', () => G.player.light > .5, 'Tap a lamp or pane of glass to shoot it. A close shotgun blast can breach a closed door.'],
    ['throw', () => G.alert >= 1, 'Tap THROW to change item, hold to aim. A COIN pulls guards off their post.'],
    ['floor', () => G.player.surf === 'marble' || G.player.surf === 'carpet', 'Marble is loud, carpet is quiet. Thunder covers everything.'],
    ['mark', () => G.enemies.some(e => !e.dead && e.shownA > .5) && G.player.focus >= 15, 'Tap DEAD EYE, tap guards to mark them, then tap SHOOT to execute the marks.'],
    ['dark', () => G.player.light < .15 && !G.player.nv && !G.player.torch, 'No glow in the dark now. Tap LIGHT for your flashlight (they will see it) or NV for goggles.'],
    ['combo', () => !!G.player.meleeCtx && G.player.meleeCtx.kind === 'strike', 'Tap MELEE three times for a combo: whip, hook, kick.'],
    ['grab', () => !!G.player.ctx && G.player.ctx.kind === 'seize', 'ACT grabs a guard. Interrogate him, then choose KNOCK OUT or RELEASE.'],
    ['drag', () => G.bodies.length > 0, 'ACT beside a body drags it into the dark. Gold and ammunition you just walk over.'],
    ['bagc', () => !!G.player.ctx && (G.player.ctx.kind === 'bagc' || G.player.ctx.kind === 'loot'), 'A gold marker means something worth carrying: search it and take what fits in your bag.'],
    ['bag', () => !!(G.bag && G.bag.items.length), 'What is in your bag is yours only if you reach the exfil. Tap your health bar to open the bag.'],
    ['backup', () => !G.power.on && G.power.gen && !G.power.gen.dead, 'After 60 seconds without mains, the generator powers security. Sabotage it to keep security off.'],
    ['swap', () => !!G.player.weapons[1], 'Tap your weapon readout to swap guns. Tap NV for night vision.'],
    ['sniper', () => G.enemies.some(e => e.def.beh === 'sniper' && !e.dead), 'A red beam is a marksman. Cross his lane in the dark.'],
    ['boss', () => G.enemies.some(e => e.def.boss && !e.dead && e.state === 'combat'), 'Red lane: the boss is charging. Sidestep so he hits a wall.'],
    ['officer', () => G.enemies.some(e => e.def.officer && !e.dead && e.state === 'combat'), 'Gold chevrons: an OFFICER. Drop him first.'],
    ['roll', () => G.alert >= 3, 'Tap ROLL to roll through fire. Hold it and the roll opens into a slow-motion DIVE. From cover, aim toward a guard to peek and shoot.'],
  ];
  U.tipSeen = HP.load('tips', {}); U.tipsOff = HP.load('tipsOff', false);

  const controlHints = {
    cover: 'Drag COVER towards another position. Release to move, or drag back to stay.',
    action: 'ACT uses the object named on the button. Step closer to change the target.',
    melee: 'Tap MELEE to strike. Behind an unaware guard, tap it for a quiet takedown.',
    roll: 'Move and tap ROLL to dodge. Hold it for a dive once unlocked.',
    util: 'Tap THROW to cycle. Hold and drag to aim. Release to use, or drag back to center to cancel.',
    focus: 'Tap enemies in order during Dead Eye. Tap SHOOT to execute.',
    fire: 'SHOOT executes the targets you marked in Dead Eye.',
    pause: 'Pause shows the map, building security and control settings.',
    nv: 'NV changes your view in dark rooms. Guards still see by the light around you.',
    torch: 'LIGHT illuminates the space ahead. Guards can see the beam.',
    laser: 'The laser tightens your aim. A visible beam can give you away.',
    twinAim: 'Drag AIM toward a guard. Amber chevrons mean Wraith can fire. Release to stop. Tap lights and cameras to shoot them.',
    swap: 'Tap the weapon readout to switch between your two equipped guns.',
    stance: 'Tap CROUCH to lower your stance. Hold it to go prone.',
    prone: 'Prone lets you crawl under tripwires. Stand up to move faster.',
    sig: 'Your class ability uses the chip beside LIGHT. Its countdown shows when it is ready again.',
    opts: 'Settings contains the left-handed layout and touch control editor.',
    map: 'The map shows objectives by floor. Choose another floor to inspect it.',
    bagOpen: 'Tap a bag item to use, drop, or split it. A consumable can go in your quick slot.',
    utilsel: 'Choose a gadget, then hold THROW to aim and release to use it.',
    reload: 'RELOAD uses your reserves. Reload behind cover when you can.',
  };
  const keyboardHints = {
    cover: 'Q takes the marked cover. Hold a movement direction and press Q to switch. Press Q while still to leave.',
    move: 'Move with WASD. Hold Shift to sprint.',
    blindfire: 'In cover, move toward the wall and hold the left mouse button to blind fire. Release movement to aim.',
    finisher: 'Press V beside a staggered, blinded or weakened guard for a finisher.',
    melee: 'Press V behind an unaware guard for a silent takedown.',
    combo: 'Press V again to chain melee strikes.',
    grab: 'Press E to grab and E again to interrogate. Then press V to knock him out or E to release him.',
    crouch: 'Press C to crouch or X to go prone.',
    stance: 'Press C to change stance. X takes you straight to prone.',
    look: 'Drag with the right or middle mouse button to look around. Scroll to swap weapons. Ctrl+scroll to zoom.',
    action: 'E uses the object named in the prompt.',
    focus: 'Click targets in order during Dead Eye. Press F to execute.',
    fire: 'Point and hold the left mouse button to fire.',
    util: 'Hold G, aim with the mouse, then release G to throw.',
    mark: 'Press F for Dead Eye. Click to mark. Press F to execute or Backspace to cancel.',
    sig: 'Press Z to use your signature ability. The chip shows its cooldown.',
    throw: 'Press H to select a gadget. Hold G, aim with the mouse, then release G.',
    utilsel: 'Press H to select a gadget. Hold G to aim and release to throw.',
    swap: 'Press Tab to swap between your equipped weapons.',
    bag: 'Press B to check your field bag. Extract to keep the contents.',
    bagOpen: 'Click a bag item to use, drop or split it. A consumable can go in your quick slot.',
    cam: 'Avoid the camera cone. Click the camera to shoot it or press E beside it to loop the feed.',
    lamp: 'Click a lamp to shoot it out. A wall switch controls nearby lights. The main breaker cuts building power.',
    dark: 'Press T for the flashlight or N for night vision. Guards can see the flashlight beam.',
    roll: 'Tap Space to roll. Hold it to dive. Press Q near a wall to take cover.'
  };
  const hintFor = (id, fallback) => (I.desktop && keyboardHints[id]) || fallback;
  const pendingHints = new Map();
  U.hintOnUse = id => {
    if (U.tipsOff || !controlHints[id] || U.tipSeen['use.' + id]) return;
    pendingHints.set(id, hintFor(id, controlHints[id]));
  };

  // world taps: mark enemies, shoot out lights, pause
  U.enemyAt = (x, y) => { if (U.screen !== 'play') return null; const p = G.player, wp = HP.screenToWorld(x, y); let be = null, bd = 44; for (const e of G.enemies) { if (e.dead || e.level !== p.level || !(e.shownA > .3)) continue; const d = HP.dist(e.x, e.y, wp.x, wp.y); if (d < bd) { bd = d; be = e; } } return be; };
  // A surface tap fires one ordinary round. Tile collisions decide whether it breaks.
  U.surfaceAt = (x, y) => {
    if (U.screen !== 'play' || !I.touchAimMode || HP.bag?.open || U.enemyAt(x, y)) return null;
    const p = G.player, point = HP.screenToWorld(x, y);
    const tx = Math.floor(point.x / HP.T), ty = Math.floor(point.y / HP.T);
    const tile = G.levels[p.level].P(tx, ty);
    return tile.glass || (tile.door && p.w.kind === 'shotgun') ? { tx, ty, level: p.level } : null;
  };
  U.tapSurface = ({ tx, ty, level }) => {
    const p = G.player;
    if (!p || U.screen !== 'play' || HP.bag?.open || !I.touchAimMode || p.level !== level ||
        p.dead || p.hidden || p.focusOn || p.execSeq || p.shotLight || p.cover?.go || I.aim.active ||
        !(p.state === 'normal' || p.state === 'hang') ||
        (p.stance === 'prone' && Math.hypot(p.vx, p.vy) > 30)) return;
    const L = G.levels[level], tile = L.P(tx, ty), door = tile.door && p.w.kind === 'shotgun';
    if (!tile.glass && !door) return;
    const x = (tx + .5) * HP.T, y = (ty + .5) * HP.T;
    const angle = Math.atan2(y - p.y, x - p.x), range = door ? Math.min(3 * HP.T, p.w.range) : p.w.range;
    let reachable = false;
    L.ray(p.x, p.y, angle, range, (col, row) => {
      if (!L.blocksShot(col, row)) return false;
      reachable = col === tx && row === ty;
      return true;
    });
    if (!reachable || G.smokeBlocks(level, p.x, p.y, x, y)) return;
    p.ang = angle;
    p.tryShoot(null, { x, y });
  };
  // Mobile fixture hits are resolved along the wall-clipped bullet segment in world.js.
  // This is the base security update, before civilian and drone collision handlers wrap it.
  const updateSecurity = G.updateSecurity;
  const cameraRounds = [];
  G.updateSecurity = function (dt) {
    const rounds = G.bullets;
    if (!rounds.some(b => b.touchShot)) return updateSecurity.call(this, dt);
    for (const round of rounds) if (!round.touchShot) cameraRounds.push(round);
    G.bullets = cameraRounds;
    try { return updateSecurity.call(this, dt); }
    finally { G.bullets = rounds; cameraRounds.length = 0; }
  };
  // Remember the fixture touched, so camera motion cannot retarget a released tap.
  U.fixtureAt = (x, y) => {
    if (U.screen !== 'play' || HP.bag?.open) return null;
    const p = G.player, point = HP.screenToWorld(x, y), L = G.levels[p.level];
    const enemy = U.enemyAt(x, y);
    let nearest = enemy ? Math.min(34, HP.dist(point.x, point.y, enemy.x, enemy.y)) : 34;
    let target = null;
    const consider = fixture => {
      const d = HP.dist(point.x, point.y, fixture.x, fixture.y);
      if (d < nearest) { nearest = d; target = fixture; }
    };
    for (const cam of G.cams) if (!cam.dead && cam.level === p.level) consider(cam);
    for (const lamp of L.lights) if (lamp.breakable && lamp.on && !lamp.broken) consider(lamp);
    return target;
  };
  U.tapFixture = target => {
    if (U.screen !== 'play' || !I.touchAimMode || HP.bag?.open) return;
    const p = G.player, L = G.levels[p.level];
    if (p.dead || p.hidden || p.focusOn || p.execSeq || p.cover?.go || target.dead || target.broken) return;
    if (!(G.cams.includes(target) && target.level === p.level) && !(L.lights.includes(target) && target.on)) return;
    const d = HP.dist(p.x, p.y, target.x, target.y);
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    if (d > p.w.range * 1.2 || L.ray(p.x, p.y, angle, d, (tx, ty) => L.blocksShot(tx, ty)) < d ||
        G.smokeBlocks(p.level, p.x, p.y, target.x, target.y)) {
      F.text(target.x, target.y - 14, 'NO SHOT', '#889', p.level);
      return;
    }
    p.shotLight = target;
  };
  U.hudTap = (x, y) => {
    if (U.screen !== 'play') return false; const w = HP.render.w;
    if (U.pauseR && x >= U.pauseR[0] && x <= U.pauseR[2] && y >= U.pauseR[1] && y <= U.pauseR[3]) { U.hintOnUse('pause'); HP.pause(); return true; }
    { const r = U.wpR, n = U.nvR, pl = G.player; if (r && x > r[0] && x < r[2] && y > r[1] && y < r[3]) { U.hintOnUse('swap'); pl.swap(); return true; } for (const q of (U.chips || [])) { const n = q.r; if (x > n[0] && x < n[2] && y > n[1] && y < n[3]) { U.hintOnUse(q.id); if (q.id === 'wraith') HP.wraith.activate(); else if (q.id === 'sig') HP.sigUse(); else if (q.id === 'nv') pl.toggleNV(); else if (q.id === 'torch') pl.toggleTorch(); else pl.toggleLaser(); return true; } } }
    const p = G.player, wp = HP.screenToWorld(x, y), L = G.levels[p.level];
    let be = null, bd = 44; for (const e of G.enemies) { if (e.dead || e.level !== p.level || !(e.shownA > .3)) continue; const d = HP.dist(e.x, e.y, wp.x, wp.y); if (d < bd) { bd = d; be = e; } }
    if (p.focusOn) {
      if (be) p.tagEnemy(be);
      return true;
    }
    if (be || I.touchAimMode) return false;

    for (const cm of G.cams) if (!cm.dead && cm.level === p.level && HP.dist(cm.x, cm.y, wp.x, wp.y) < 34) { if (HP.dist(p.x, p.y, cm.x, cm.y) < p.w.range * 1.2 && L.los(p.x, p.y, cm.x, cm.y)) p.shotLight = cm; else F.text(cm.x, cm.y - 14, 'NO SHOT', '#889', p.level); return true; }
    for (const l of L.lights) if (l.on && l.breakable && HP.dist(l.x, l.y, wp.x, wp.y) < 34) { if (HP.dist(p.x, p.y, l.x, l.y) < p.w.range * 1.2 && L.los(p.x, p.y, l.x, l.y)) { p.shotLight = l; } else F.text(l.x, l.y - 14, 'NO SHOT', '#889', p.level); return true; }
    return false;
  };
  function bar(c, x, y, w, h, k, col, bg) { c.fillStyle = bg || 'rgba(0,0,0,.55)'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * HP.clamp(k, 0, 1), h); }
  // Draw these at the same anchor as their touch target. Paths stay cached between frames.
  const controlGlyph = Object.fromEntries(Object.entries({
    fire: 'M-7 0h4M3 0h4M0 -7v4M0 3v4M-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    focus: 'M-8 0Q0 -9 8 0Q0 9 -8 0ZM-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    cover: 'M-7 5h9v-8h5M-4 1v-3l-3 -1',
    reload: 'M5 -2a6 6 0 1 0 0 6M5 -6v5h-5',
    roll: 'M-7 3q1 -8 9 -6l3 1M1 -6l5 4l-4 4M-6 6h5',
    stance: 'M2 -4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M2 -1l-4 3l5 1l-3 3M-2 2l-4 4h-2',
    melee: 'M-6 5l5 -5M-4 -1l5 5M-1 0l5 -6l3 -1l-1 3l-5 6',
    util: 'M-3 -4h5l3 5q0 5 -5 5t-5 -5zM-1 -4v-3h4l3 3',
    action: 'M-7 0h11M0 -4l5 4l-5 4'
  }).map(([id, path]) => [id, new Path2D(path)]));
  function txt(c, s, x, y, size, col, align, weight) { c.font = `${weight || 700} ${size}px system-ui,-apple-system,Segoe UI,sans-serif`; c.textAlign = align || 'left'; c.fillStyle = col; c.fillText(s, x, y); }
  function drawAimPad(c, button, aim, linedUp, opacity) {
    const { x, y, rr: r } = button;
    const color = linedUp ? '#ffa579' : '#adc7cf';
    c.save();
    c.globalAlpha = opacity;
    c.translate(x, y);
    c.fillStyle = 'rgba(10,19,25,.75)';
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, r, 0, HP.TAU); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(189,215,223,.55)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      c.beginPath(); c.moveTo(0, -r * .84); c.lineTo(0, -r * .7); c.stroke();
      c.rotate(Math.PI / 2);
    }
    const reach = r * .56, nx = aim.x * reach, ny = aim.y * reach;
    c.fillStyle = linedUp ? '#fb9b70' : aim.active ? '#c5d9dd' : '#718998';
    c.beginPath(); c.arc(nx, ny, r * .23, 0, HP.TAU); c.fill();
    if (!aim.active) {
      c.fillStyle = '#f4f8f9'; c.textAlign = 'center';
      c.font = '700 ' + HP.clamp(r * .31, 10, 15) + 'px system-ui,sans-serif';
      c.fillText('AIM', 0, r * .58);
    }
    c.restore();
  }
  function keyPrompt(c, key, label, x, y, viewportWidth, s) {
    c.font = '700 ' + 11 * s + 'px system-ui';
    const width = Math.min(c.measureText(label).width + 29 * s, viewportWidth - 16 * s);
    const left = HP.clamp(x - width / 2, 8 * s, viewportWidth - width - 8 * s);
    c.fillStyle = 'rgba(8,14,18,.9)';
    c.fillRect(left, y - 12 * s, width, 19 * s);
    c.fillStyle = '#d5e3e8';
    c.fillRect(left + 2 * s, y - 10 * s, 16 * s, 15 * s);
    txt(c, key, left + 10 * s, y + s, 11 * s, '#142027', 'center', 800);
    c.fillStyle = key === 'E' ? '#e5f1f8' : '#ffda94';
    c.textAlign = 'left';
    c.fillText(label, left + 22 * s, y + s, width - 25 * s);
  }
  U.draw = (c, W, H, rdt) => {
    if (U.screen !== 'play' && U.screen !== 'pause' && U.screen !== 'result') return; const p = G.player, s = I.uiScale || 1, t = HP.render.t;
    const action = HP.facilityAction(p.ctx);
    const portrait = W < H, inset = portrait && I.safeArea;
    const X0 = 14 + (inset?.left || 0), Y0 = 12 + (inset?.top || 0), right = W - (inset?.right || 0);
    const roomWidth = right - X0, pauseWidth = 54;
    U.pauseR = [right - pauseWidth, Y0 - 12, right, Y0 + 42];
    // ---- top-left: vitals ----
    const bw = portrait ? Math.min(150 * s, roomWidth * .44) : Math.min(150 * s,W * .21);
    // An opaque backing keeps the meters legible over bright floors. The amber
    // segment shows recent damage only, never the current health value.
    const shade = c.createLinearGradient(0, 0, 0, Y0 + 85 * s);
    shade.addColorStop(0, 'rgba(2,8,14,.78)'); shade.addColorStop(1, 'rgba(2,8,14,0)');
    c.fillStyle = shade; c.fillRect(0,0,W,Y0 + 85 * s);
    c.fillStyle = 'rgba(5,14,21,.65)';
    c.fillRect(X0 - 6, Y0 - 6, bw + 12, 56 * s);
    const hp = HP.clamp(p.hp / p.maxHp,0,1);
    if (U.vitalPlayer !== p) { U.vitalPlayer = p; U.hpTrail = hp; }
    U.hpTrail = Math.max(hp, U.hpTrail - rdt * .32);
    const healthWidth = bw - 28 * s;
    for (let i = 0; i < 3; i++) {
      const x = X0 + i * healthWidth / 3, width = healthWidth / 3 - 2;
      c.fillStyle = '#323e45'; c.fillRect(x,Y0,width,8*s);
      c.fillStyle = '#f6ae4a'; c.fillRect(x,Y0,width * HP.clamp(3*U.hpTrail-i,0,1),8*s);
      c.fillStyle = hp < .35 ? '#ff6855' : '#f7f4e9';
      c.fillRect(x,Y0,width * HP.clamp(3*hp-i,0,1),8*s);
    }
    txt(c,String(Math.max(0,Math.ceil(p.hp))),X0+bw,Y0+8*s,11*s,hp < .35 ? '#ff7664' : '#f7f4e9','right',800);
    bar(c, X0, Y0 + 12 * s, bw, 4 * s, p.focus / 100, p.focusOn ? '#dafffe' : '#70cdc9');
    if (p.painkillers > 0) { c.fillStyle = '#e9edf2'; c.fillRect(X0 + bw + 8, Y0, 7 * s, 9 * s); c.fillStyle = '#d33'; c.fillRect(X0 + bw + 8, Y0 + 3 * s, 7 * s, 3 * s); }
    // light meter (how visible you are)
    U.lightS = HP.lerp(U.lightS, p.vis, Math.min(1, rdt * 8)); const ly = Y0 + 22 * s; const lw = bw;
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(X0, ly, lw, 7 * s); const n = 12; for (let i = 0; i < n; i++) { const on = i / n < U.lightS; c.fillStyle = on ? (i / n > .6 ? '#ffd27a' : i / n > .3 ? '#cfd8e2' : '#6f8296') : 'rgba(255,255,255,.07)'; c.fillRect(X0 + i * (lw / n) + 1, ly + 1, lw / n - 2, 7 * s - 2); }
    txt(c, p.disguised ? 'DISGUISED' : p.guest ? 'BLENDING IN' : p.inCrowd ? 'IN THE CROWD' : p.concealed ? 'BEHIND COVER' : U.lightS < .18 ? 'HIDDEN' : U.lightS < .5 ? 'LOW PROFILE' : 'EXPOSED', X0, ly + 18 * s, 9 * s, p.inCrowd || p.concealed || U.lightS < .18 ? '#7fd0a0' : U.lightS < .5 ? '#cfd8e2' : '#ffb060');
    if (!p.keycard) txt(c, p.stance.toUpperCase() + (p.cover ? ' · COVER' : ''), X0 + lw, ly + 18 * s, 9 * s, '#8b97a5', 'right');
    // how loud you are: your footfall radius on this floor
    U.noiseS = HP.lerp(U.noiseS || 0, HP.clamp(p.noiseR / 230, 0, 1), Math.min(1, rdt * 7)); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(X0, ly + 23 * s, lw, 3 * s); c.fillStyle = U.noiseS > .6 ? '#ff9040' : '#9aa5b2'; c.fillRect(X0, ly + 23 * s, lw * U.noiseS, 3 * s);
    if (G.thunderT > 0) txt(c, 'THUNDER', X0 + lw, ly + 35 * s, 8 * s, '#8fd0ff', 'right', 800); else if (HP.SURF[p.surf] > 1.1 || HP.SURF[p.surf] < .7) txt(c, HP.SURF[p.surf] > 1 ? 'LOUD FLOOR' : 'QUIET FLOOR', X0 + lw, ly + 35 * s, 8 * s, HP.SURF[p.surf] > 1 ? '#ffb060' : '#7fd0a0', 'right', 700);
    U.bagR = [X0 - 8, Y0 - 12, X0 + bw + 6, Y0 + 68 * s];
    // Reserve two header columns first, then place the chips below both inventory targets.
    const L = G.levels[p.level];
    const miniScale = portrait && L.mini ? Math.min(.625 * s, (roomWidth * .5 - pauseWidth - 12) / L.mini.width, 44 * s / L.mini.height) : .625 * s;
    const miniBottom = L.mini ? Y0 + L.mini.height * miniScale : Y0;
    const weaponY = portrait ? Math.max(miniBottom + 34 * s, U.pauseR[3] + 26 * s) : (L.mini ? miniBottom : 60) + 30 * s;
    let weaponLeft = portrait ? Math.max(X0 + bw + 14, right - 170 * s) : W - 170 * s;
    let headerBottom = Y0;
    { const list = [{ id: 'torch', t: 'LIGHT', on: p.torch, col: '255,233,168' }]; if (HP.M.eyes !== 'none') list.push({ id: 'nv', t: HP.M.eyes === 'thermal' ? 'THRM' : 'NV', on: p.nv, col: HP.M.eyes === 'thermal' ? '255,170,90' : '88,255,134' }); if (p.w.laser) list.push({ id: 'laser', t: p.w.laser === 'ir' ? 'IR' : 'LASER', on: p.laserOn, col: p.w.laser === 'ir' ? '190,255,200' : '255,90,80' });
      { const sc = HP.sigChip && HP.sigChip(p); if (sc) list.push(sc); }
      const phase = HP.wraith?.chip();
      if (phase) list.push(phase);
      if (G.mission.id==='prologue' && HP.story?.tut.on && HP.opt.guidedHUD && HP.story.tut.i < 4) list.length=0;
      let nx = W < H ? X0 : X0 + bw + 22 * s; const nh = portrait ? Math.max(26, 23 * s) : 20 * s;
      const chipWidth = q => portrait ? Math.max(44, (q.t.length > 3 ? 46 : 34) * s) : (q.t.length > 3 ? 46 : 34) * s;
      const stripEnd = nx + list.reduce((n, q) => n + chipWidth(q), Math.max(0, list.length - 1) * 7 * s);
      if (portrait) {
        // Share the row with the weapon readout when the equipped names leave enough room.
        c.font = `800 ${10 * s}px system-ui`;
        const names = Math.max(c.measureText(p.w.name.toUpperCase()).width, c.measureText(p.weapons[1 - p.wi]?.name || '').width);
        if (right - stripEnd - 5 >= Math.max(88 * s, names + 24)) weaponLeft = Math.max(weaponLeft, stripEnd + 5);
      }
      const weaponBottom = weaponY + (p.w.affix ? 40 : 26) * s;
      const hitH = portrait ? Math.max(44, nh + 8) : nh + 18;
      const ny = portrait ? Math.max(U.bagR[3], stripEnd + 5 > weaponLeft ? weaponBottom : 0) + (hitH - nh) / 2 + 2 : Y0;
      headerBottom = Math.max(ny + (nh + hitH) / 2, weaponBottom); U.chips = [];
      for (const q of list) { const nw = chipWidth(q);
        U.chips.push({ id: q.id, r: portrait ? [nx, ny - (hitH - nh) / 2, nx + nw, ny + (hitH + nh) / 2] : [nx - 4, ny - 8, nx + nw + 4, ny + nh + 10] }); c.fillStyle = q.on ? `rgba(${q.col},.2)` : 'rgba(0,0,0,.4)'; c.fillRect(nx, ny, nw, nh); c.strokeStyle = q.on ? `rgb(${q.col})` : 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.strokeRect(nx, ny, nw, nh); txt(c, q.t, nx + nw / 2, ny + nh / 2 + 3.5 * s, 9.5 * s, q.on ? `rgb(${q.col})` : '#b9c2cd', 'center', 800); nx += nw + 7 * s; } }
    if (p.maxArmor > 0) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(X0, Y0 - 5 * s, bw, 3 * s); c.fillStyle = '#8fd0ff'; c.fillRect(X0, Y0 - 5 * s, bw * HP.clamp(p.armor / p.maxArmor, 0, 1), 3 * s); }
    // Keep the alert badge clear of the last equipment chip at wide UI scales.
    const statusY = portrait ? headerBottom + 4 : (U.chips.at(-1)?.r[2] || 0) > W/2 - 62*s ? Y0 + 25*s : Y0;
    // ---- top-centre: alert state + objective ----
    const al = G.alert, an = ['UNDETECTED', 'SUSPICIOUS', 'SEARCHING', 'COMBAT'][al], ac = ['#7fd0a0', '#ffd060', '#ff9040', '#ff4a3a'][al];
    const quietView=HP.opt?.quietView && !al && !G.alarm.on && !HP.story?.tut.on && G.time>5 && !p.focusOn;
    const aw = 112 * s, ax = (W - aw) / 2;
    if(!quietView){
    c.fillStyle = '#061117dc'; c.fillRect(ax, statusY, aw, 16*s);
    c.fillStyle = ac; c.fillRect(ax, statusY, 2*s, 16*s); c.fillRect(ax+aw-2*s,statusY,2*s,16*s);
    txt(c, an, W/2, statusY+11.5*s,10*s,ac,'center',800);
    }
    if (al === 2 && G.cautionT > 0) {
      c.fillStyle = ac; c.fillRect(ax,statusY + 16*s,aw * HP.clamp(G.cautionT / 25,0,1),2);
    }
    if (p.focusOn || p.execSeq) { const g = c.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, W * .62); g.addColorStop(0, 'rgba(255,150,60,0)'); g.addColorStop(1, 'rgba(190,60,20,.34)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,170,90,.05)'; c.fillRect(0, 0, W, H); if (p.focusOn) {
        const tags = p.tags.length + ' / ' + p.tagCap();
        const instruction = I.desktop
          ? (p.tags.length ? tags + ' MARKED · F to execute · Backspace to cancel' : 'Click to mark · F to cancel')
          : (p.tags.length ? tags + ' MARKED · SHOOT to execute · CANCEL to clear' : 'TAP TARGETS · ' + p.tagCap() + ' SHOTS');
        txt(c, instruction, W / 2, portrait && !I.desktop ? Math.min(...I.buttons.filter(b => !b.hidden).map(b => b.y - b.rr)) - 12 : H * .84, 10 * s, '#ffd0a0', 'center', 800);
      } }
    // status stack under the objective line: alarm, power, countdown, boss bar, then the approach tier line (routes.js) and the banner.
    // Each row takes its place only when it is showing, so none of them can land on another.
    let hy = 44; const yAlarm = hy; if (G.alarm.on) hy += 13; const yPower = hy; if (!G.power.on) hy += 13; const yBig = hy + 7; if ((G.dir && G.dir.timer) || p.overkillT > 0) hy += 21; const yBoss = hy - 2;
    if (G.dir && G.dir.timer) { const tt = Math.max(0, G.dir.timer.t); txt(c, G.dir.timer.text + ' ' + Math.floor(tt / 60) + ':' + String(Math.floor(tt % 60)).padStart(2, '0'), W / 2, statusY + yBig * s, 15 * s, tt < 15 && tt % 1 > .5 ? '#fff' : '#ff5a40', 'center', 800); }
    if (p.overkillT > 0 && !(G.dir && G.dir.timer)) txt(c, 'OVERKILL', W / 2, statusY + yBig * s, 14 * s, '#ffcf70', 'center', 800);
    if(!quietView)HP.specialties.hud(c, X0, Y0 + 57*s, s);
    if (p.keycard) txt(c, 'KEY', X0 + bw, Y0 + 42 * s, 9 * s, '#8fd0ff', 'right', 800);
    const o = G.objective();
    if (o) {
      const floor = (G.mission.levelNames || ['PENTHOUSE','ROOF'])[o.level];
      const label = o.text.replace(/\bexfil(?:trate)?\b/gi,'Escape') + (floor && o.level !== p.level ? (o.level > p.level ? '  ▲ ' : '  ▼ ') + floor : '');
      c.save();
      c.font = '650 ' + Math.max(11,11*s) + 'px system-ui';
      const width = Math.min(c.measureText(label).width, portrait ? roomWidth-24 : W-2*(X0+bw+18*s));
      c.fillStyle = '#041019bb';
      c.fillRect((W-width)/2-7*s,statusY+19*s,width+14*s,15*s);
      c.textAlign = 'center'; c.fillStyle = '#f3f0e7';
      c.fillText(label, W/2,statusY+30*s,width);
      c.restore();
    }
    if (!G.power.on) {
      const message = G.power.backup ? 'LIGHTS OFF · SECURITY ON BACKUP' :
        G.power.fixer ? 'BLACKOUT · GUARD REPAIRING BREAKER' :
        G.power.gen && !G.power.gen.dead ? 'BLACKOUT · BACKUP IN ' + HP.facility.backupRemaining() + 's' : 'BLACKOUT · SECURITY POWER OFF';
      txt(c, message, W / 2, statusY + yPower * s, 9 * s, '#a7d9f2', 'center', 800);
    }
    const activeBoss = G.enemies.find(e => e.def.boss && !e.dead && e.level === p.level && (e.state === 'combat' || e.hp < e.maxHp)); { const bs = activeBoss; if (bs) { const bw2 = Math.min(340, W * .36) * s, by = statusY + yBoss * s; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(W / 2 - bw2 / 2 - 2, by - 2, bw2 + 4, 7 * s + 4); c.fillStyle = '#c8322a'; c.fillRect(W / 2 - bw2 / 2, by, bw2 * HP.clamp(bs.hp / bs.maxHp, 0, 1), 7 * s); c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(W / 2 - bw2 / 6, by, 2, 7 * s); c.fillRect(W / 2 + bw2 / 6, by, 2, 7 * s); txt(c, bs.name + (bs.stag > .5 ? '  ·  STUNNED' : ''), W / 2, by + 19 * s, 9.5 * s, bs.stag > .5 ? '#ffd070' : '#ff8a7a', 'center', 800); } }
    if (G.alarm.on) { const k = .1 + .09 * Math.sin(t * 5); for (const sx of [0, 1]) { const g = c.createLinearGradient(sx ? W : 0, 0, sx ? W - W * .16 : W * .16, 0); g.addColorStop(0, `rgba(255,30,20,${k})`); g.addColorStop(1, 'rgba(255,30,20,0)'); c.fillStyle = g; c.fillRect(sx ? W - W * .16 : 0, 0, W * .16, H); } }
    if (G.alarm.on) txt(c, G.raid || G.mission.noSeal || G.alarm.t >= 45 ? 'ALARM SOUNDING' : 'ALARM · EXIT OPENS IN ' + Math.ceil(45 - G.alarm.t) + 's', W / 2, statusY + yAlarm * s, 10 * s, '#ff9582', 'center', 900);
    if (activeBoss) hy += 32; U.hudNext = statusY + hy * s;
    // objective direction chevron
    { const ot = o && (o.level === p.level ? o : (HP.wayTo && HP.wayTo(p, o.level))); if (ot) { const sp = HP.worldToScreen(ot.x, ot.y); if (sp.x < 30 || sp.x > W - 30 || sp.y < 30 || sp.y > H - 30) { const a = Math.atan2(sp.y - H / 2, sp.x - W / 2); const x = W / 2 + Math.cos(a) * W * .46, y = H / 2 + Math.sin(a) * H * .42; c.save(); c.translate(HP.clamp(x, 30, W - 30), HP.clamp(y, 60, H - 30)); c.rotate(a); c.fillStyle = '#ffcf70'; c.beginPath(); c.moveTo(10, 0); c.lineTo(-6, -7); c.lineTo(-2, 0); c.lineTo(-6, 7); c.fill(); c.restore(); } } }
    // ---- top-right: minimap + pause ----
    if(quietView)U.miniB=Y0;
    if (L.mini&&!quietView) { const mw = L.mini.width * miniScale, mh = L.mini.height * miniScale; const mx = right - mw - 58, my = Y0; c.globalAlpha = .8; c.fillStyle = '#061219'; c.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
      c.strokeStyle = '#93b7bca6'; c.lineWidth = 1; c.strokeRect(mx - 2,my - 2,mw + 4,mh + 4);
      c.drawImage(L.mini, mx, my, mw, mh); c.globalAlpha = 1; const k = mw / L.pw;
      for (const e of G.enemies) { if (e.dead || e.level !== p.level) continue; if (!(e.shownA > .3 || e.marked || G.intelT > 0 || (G.time - (e.heardT || -9) < 2))) continue; c.fillStyle = e.state === 'combat' ? '#ff4a3a' : e.sus > .38 ? '#ffd060' : '#e8eef5'; c.fillRect(mx + e.x * k - 1.5, my + e.y * k - 1.5, 3, 3); }
      const plan = HP.cartography, links = plan.links(G.mission, p.level);
      for (const q of links) {
        if (!L.seen[Math.floor(q.y / HP.T) * L.w + Math.floor(q.x / HP.T)]) continue;
        plan.glyph(c, q.kind, mx + q.x * k, my + q.y * k, 7 * s);
      }
      if (o && o.level === p.level) plan.glyph(c, o.kind === 'zone' ? 'exit' : 'objective', mx + o.x * k, my + o.y * k, 11 * s);
      plan.glyph(c, 'player', mx + p.x * k, my + p.y * k, 11 * s, p.ang); txt(c, plan.floorName(G.mission, p.level), W < H ? mx + mw : mx - 6, W < H ? my + mh + 10 * s : my + 8 * s, 8 * s, '#8b97a5', 'right'); U.miniB = my + mh;
      HP.waypoints.draw(c,p,mx,my,k,W,H);
    }
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(right - 34, Y0 + 6); c.lineTo(right - 34, Y0 + 24); c.moveTo(right - 24, Y0 + 6); c.lineTo(right - 24, Y0 + 24); c.stroke();
    // ---- detection arcs around the Wraith ----
    const ps = HP.worldToScreen(p.x, p.y);
    for (const e of G.enemies) { if (e.dead || e.level !== p.level || e.state === 'combat' || e.sus < .08) continue; const a = Math.atan2(e.y - p.y, e.x - p.x); const col = e.sus > .7 ? '255,120,60' : e.sus > .38 ? '255,208,96' : '235,240,248'; c.strokeStyle = `rgba(${col},.25)`; c.lineWidth = 5; c.beginPath(); c.arc(ps.x, ps.y, 46 * s, a - .32, a + .32); c.stroke(); c.strokeStyle = `rgba(${col},.95)`; c.beginPath(); c.arc(ps.x, ps.y, 46 * s, a - .32 * e.sus, a + .32 * e.sus); c.stroke(); }
    // threats off screen
    for (const e of G.enemies) { if (e.dead || e.level !== p.level || e.state !== 'combat') continue; const sp = HP.worldToScreen(e.x, e.y); if (sp.x > 0 && sp.x < W && sp.y > 0 && sp.y < H) continue; const a = Math.atan2(sp.y - H / 2, sp.x - W / 2); c.save(); c.translate(HP.clamp(sp.x, 22, W - 22), HP.clamp(sp.y, 22, H - 22)); c.rotate(a); c.fillStyle = 'rgba(255,74,58,.9)'; c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -6); c.lineTo(-6, 6); c.fill(); c.restore(); }
    // where the hurt came from: a red wedge on that side of him, fading
    for (let i = U.dmg.length - 1; i >= 0; i--) { const d = U.dmg[i]; d.t -= rdt; if (d.t <= 0) { U.dmg.splice(i, 1); continue; } const k = Math.min(1, d.t / .5), r = 60 * s; c.strokeStyle = `rgba(255,52,40,${k * .85})`; c.lineWidth = 6 * s; c.beginPath(); c.arc(ps.x, ps.y, r, d.a - .34, d.a + .34); c.stroke(); c.fillStyle = `rgba(255,52,40,${k * .85})`; c.beginPath(); c.moveTo(ps.x + Math.cos(d.a) * (r + 12 * s), ps.y + Math.sin(d.a) * (r + 12 * s)); c.lineTo(ps.x + Math.cos(d.a - .12) * (r + 2), ps.y + Math.sin(d.a - .12) * (r + 2)); c.lineTo(ps.x + Math.cos(d.a + .12) * (r + 2), ps.y + Math.sin(d.a + .12) * (r + 2)); c.fill(); }
    // reload ring + hit marker near the Wraith
    if (p.reloadT > 0) { c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 3; c.beginPath(); c.arc(ps.x, ps.y, 30 * s, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.beginPath(); c.arc(ps.x, ps.y, 30 * s, -Math.PI / 2, -Math.PI / 2 + (1 - p.reloadT / p.w.reload) * HP.TAU); c.stroke(); }
    if (U.hm > 0) { U.hm -= rdt; const tg = p.target; const hp2 = tg ? HP.worldToScreen(tg.x, tg.y) : { x: W / 2, y: H / 2 }; const k = U.hm / .18, r = (U.hmKill ? 15 : 10) * (1.4 - k * .4); c.strokeStyle = U.hmKill ? '#ff5040' : U.hmHead ? '#ffcf50' : '#fff'; c.lineWidth = 2.4; c.globalAlpha = k; for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.beginPath(); c.moveTo(hp2.x + dx * r * .45, hp2.y + dy * r * .45); c.lineTo(hp2.x + dx * r, hp2.y + dy * r); c.stroke(); } c.globalAlpha = 1; }
    // combo
    if (G.stats.combo >= 2) { const k = HP.clamp(p.comboT / 4, 0, 1), cy = Math.max(H * .34, (U.miniB || 0) + 106 * s); txt(c, 'x' + G.stats.combo, W - 18, cy, 26 * s, '#ffcf70', 'right', 900); txt(c, 'CHAIN', W - 18, cy + 12 * s, 9 * s, '#c9a860', 'right'); bar(c, W - 18 - 60 * s, cy + 16 * s, 60 * s, 2, k, '#ffcf70'); }
    // xp feed
    const bannerY = Math.max(H * .24, statusY + (hy + (G.rt && G.rt.on ? 46 : 31)) * s);
    let feedY = statusY + 72 * s;
    const feedW = Math.max(80 * s, U.ban ? W * .5 - 205 * s - X0 : W * .46 - X0);
    if (U.ban && feedW <= 90 * s) feedY = bannerY + 44 * s;
    const column = U.ban && feedW <= 90 * s ? W * .52 : feedW;
    U.feed = U.feed.filter(f => (f.t += rdt) <= 3);
    for (const f of U.feed) {
      c.globalAlpha = Math.min(1, 3 - f.t, f.t * 6); c.font = '600 ' + 10 * s + 'px system-ui';
      let line = '';
      for (const word of f.s.split(/\s+/)) {
        if (line && c.measureText(line + ' ' + word).width > column) { txt(c, line, X0, feedY, 10 * s, f.col, 'left', 600); feedY += 12 * s; line = ''; }
        line += (line ? ' ' : '') + word;
      }
      txt(c, line, X0, feedY, 10 * s, f.col, 'left', 600); feedY += 14 * s;
      if (feedY > H * .5) break;
    }
    c.globalAlpha = 1;
    // ---- weapon panel ----
    const w = p.w; const wx = right - 16, wy = weaponY;
    U.wpR = [weaponLeft, wy - 26 * s, right, wy + (portrait && !w.affix ? 26 : 40) * s];
    const margin = c.createLinearGradient(weaponLeft,0,right,0);
    margin.addColorStop(0,'rgba(4,11,18,0)'); margin.addColorStop(1,'rgba(4,11,18,.8)');
    c.fillStyle = margin; c.fillRect(weaponLeft,wy-22*s,right-weaponLeft,(I.desktop ? 75 : w.affix ? 61 : 49)*s);
    U.weaponX = wx; const rc = HP.RARITY[w.rar].c;
    txt(c, w.name.toUpperCase(), wx, wy, 10 * s, rc, 'right', 800); txt(c, w.ammo + '', wx - 34 * s, wy + 22 * s, 22 * s, w.ammo <= w.mag * .25 ? '#ff6a5a' : '#fff', 'right', 900); txt(c, '/ ' + w.reserve, wx, wy + 22 * s, 11 * s, '#9aa5b2', 'right'); if (w.affix) txt(c, w.affix, wx, wy + 34 * s, 8 * s, rc, 'right', 600);
    if (I.desktop) txt(c, '[G] ' + HP.UTIL[p.utilSel].name + (p.utilSel === 'coin' ? '' : ' ' + p.util[p.utilSel]) + '   [H] change', wx, wy + 48 * s, 8.5 * s, `rgb(${HP.UTIL[p.utilSel].col})`, 'right', 700);
    const o2 = p.weapons[1 - p.wi]; if (o2) txt(c, '⇄ ' + o2.name, wx, wy - 13 * s, 8 * s, '#7c8794', 'right', 600);
    // ---- touch controls ----
    if (!I.desktop && portrait && I.portraitMove && !I.sticks.some(st => st.kind === 'move') && !HP.bag?.open) {
      const {x, y, r} = I.portraitMove;
      c.save(); c.globalAlpha = I.btnAlpha ?? 1;
      c.strokeStyle = 'rgba(202,215,222,.34)'; c.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        c.beginPath(); c.arc(x, y, r * .8, (i + .14) * Math.PI / 2, (i + .86) * Math.PI / 2); c.stroke();
      }
      c.fillStyle = 'rgba(220,232,238,.18)'; c.beginPath(); c.arc(x, y, r * .24, 0, HP.TAU); c.fill(); c.restore();
    }
    if (!I.desktop) for (const st of I.sticks) { if (st.pad) continue; c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; c.beginPath(); c.arc(st.ox, st.oy, 62 * s, 0, 7); c.stroke(); c.fillStyle = st.kind === 'aim' ? 'rgba(255,120,100,.35)' : 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(st.x, st.y, 26 * s, 0, 7); c.fill(); }
    if (!I.desktop && I.move.mag > .12 && !p.dead && !HP.bag?.open) {
      const st = I.sticks.find(st => st.kind === 'move');
      if (st && p.state === 'normal') {
        const reach = HP.feel.stepReach(p);
        const tiles = Math.ceil(reach / HP.T);
        const cue = tiles ? 'STEPS ~' + tiles + (tiles === 1 ? ' TILE' : ' TILES') : 'QUIET';
        // Place the readout on the rim opposite the moving thumb, inside its own pad.
        const x = HP.clamp(st.ox - 28 * s * I.move.x / I.move.mag, 43, W - 43);
        const y = HP.clamp(st.oy + (I.move.y > .1 ? -36 : 36) * s, 16, H - 12);
        c.font = `800 ${10 * s}px system-ui,sans-serif`;
        const width = c.measureText(cue).width + 8 * s;
        c.fillStyle = 'rgba(10,15,19,.84)'; c.fillRect(x - width / 2, y - 10 * s, width, 14 * s);
        txt(c, cue, x, y, 10 * s, reach > 0 ? '#f2ca91' : '#d8e4e8', 'center', 800);
      }
    }
    if (!I.desktop) for (const b of I.buttons) {
      if (b.id === 'action') b.hidden = !p.ctx;
      if (HP.wraith?.hideButton(b,p)) continue;
      if (b.hidden) continue; let label = b.label, on = !!I.held[b.id], col = '255,255,255', dim = false;
      if (b.id === 'action') { label = action ? action.label : '·'; dim = !p.ctx; if (p.ctx) col = p.ctx.kind === 'power' ? '143,208,255' : p.ctx.kind === 'loot' ? '255,217,138' : '160,220,255'; }
      if (b.id === 'melee') { const m = p.meleeCtx; label = m ? m.label : 'MELEE'; if (m && m.kind !== 'strike') col = '255,207,112'; else if (m) col = '255,150,120'; }
      if (b.id === 'util') { const n = p.util[p.utilSel]; label = HP.UTIL[p.utilSel].name + (p.utilSel === 'coin' ? '' : ' ' + n); dim = n <= 0; col = HP.UTIL[p.utilSel].col; }
      if (b.id === 'util' && on && (I.drag.util?.directed || I.holdTime.util >= .25)) {
        const cancelled = !!I.drag.util?.cancelled;
        const cue = cancelled ? 'Release to cancel' : 'Release to use';
        txt(c, cue, HP.clamp(b.x, 52, W - 52), b.y - b.rr - 12 * s, 10 * s, cancelled ? '#d9e2e8' : '#ffda9d', 'center', 800);
      }
      if (b.id === 'stance') label = p.stance === 'stand' ? 'CROUCH' : p.stance === 'crouch' ? 'STAND' : 'RISE';
      if (b.id === 'cover' && p.cover) {
        col = '127,208,160';
        if (p.cover.go) label = 'CANCEL';
        else if (I.coverGesture?.mag === 0) label = 'STAY';
        else if (I.coverGesture || I.move.mag > .28) label = p.coverChoice(G.levels[p.level]) ? 'SWITCH' : 'NO LINK';
        else label = 'LEAVE';
      }
      if (b.id === 'focus') { label = p.focusOn ? 'CANCEL' : 'DEAD EYE'; if (p.focusOn) col = '255,190,140'; dim = !p.focusOn && p.focus < 15; }
      if (b.id === 'fire') {
        if (!p.focusOn) {
          drawAimPad(c, b, I.aim, !!(p.touchTarget && I.aim.active), I.btnAlpha ?? 1);
          continue;
        }
        col = '255,110,90'; dim = !p.tags.length; label = p.tags.length ? 'SHOOT ' + p.tags.length : 'SHOOT';
      }
      if (p.focusOn && b.id !== 'fire' && b.id !== 'focus') dim = true;
      if (b.id === 'reload') { const w = p.w; dim = w.ammo >= w.mag || p.reloadT > 0 || w.reserve <= 0; if (!dim && w.ammo <= w.mag * .3) col = '255,110,90'; }
      c.globalAlpha = I.btnAlpha ?? 1;
      if (portrait) {
        const primary = b.id === 'fire' || b.id === 'action';
        c.fillStyle = on ? `rgba(${col},.37)` : primary ? 'rgba(12,20,25,.81)' : dim ? 'rgba(8,13,18,.31)' : 'rgba(8,13,18,.64)';
        c.beginPath(); c.arc(b.x, b.y, b.rr, 0, HP.TAU); c.fill();
        c.strokeStyle = `rgba(${col},${on ? .99 : primary ? .84 : dim ? .28 : .52})`;
        c.lineWidth = primary || on ? 2 : 1; c.stroke();
      } else {
      c.fillStyle = on ? `rgba(${col},.29)` : dim ? 'rgba(8,13,18,.26)' : 'rgba(8,13,18,.55)';
      c.beginPath(); c.arc(b.x, b.y, b.rr, 0, HP.TAU); c.fill();
      c.strokeStyle = `rgba(${col},${dim ? .2 : on ? .86 : .5})`; c.lineWidth = 1; c.stroke();
      }
      const glyph = controlGlyph[b.id];
      if (glyph) {
        c.save(); c.translate(b.x, b.y - b.rr * .18);
        const scale = Math.min(b.rr / 22, 1.45); c.scale(scale, scale);
        c.lineWidth = 1.45; c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = `rgba(${col},${dim ? .35 : .95})`; c.stroke(glyph); c.restore();
      }
      if (b.id === 'action' && p.ctx) { c.strokeStyle = `rgba(${col},${.5 + Math.sin(t * 6) * .3})`; c.lineWidth = 2.5; c.beginPath(); c.arc(b.x, b.y, b.rr + 4, 0, 7); c.stroke(); }
      const fontSize = portrait ? HP.clamp(b.rr * .37, 9, 15) : (b.r > 40 ? 12 : 10) * s;
      c.font = `700 ${fontSize}px system-ui,sans-serif`;
      c.fillStyle = `rgba(${col},${dim ? .48 : .96})`; c.textAlign = 'center';
      const labelY = b.y + (glyph ? b.rr * .47 : 3.5 * s), labelWidth = b.rr * 1.82;
      const split = portrait && label.length > 9 && label.indexOf(' ') > 0 && c.measureText(label).width > labelWidth ? label.indexOf(' ') : -1;
      if (split > 0) {
        c.fillText(label.slice(0, split), b.x, labelY - fontSize * .45, labelWidth);
        c.fillText(label.slice(split + 1), b.x, labelY + fontSize * .55, labelWidth * .9);
      } else c.fillText(label, b.x, labelY, labelWidth);
      c.globalAlpha = 1;
      if (b.id === 'action' && action?.sub) txt(c, action.sub, portrait ? ps.x : b.x, portrait ? ps.y + 41 * s : b.y - b.rr - 9 * s, 9 * s, '#ffcf70', 'center', 800);
    }
    if (I.desktop && U.screen === 'play' && !p.dead && !p.focusOn && !p.execSeq) {
      const y = HP.clamp(ps.y + 50 * s, 16 * s, H - 54 * s);
      if (action) keyPrompt(c, 'E', action.label + (action.sub ? ' · ' + action.sub : ''), ps.x, y, W, s);
      if (p.meleeCtx) keyPrompt(c, 'V', p.meleeCtx.label, ps.x, y + (p.ctx ? 22 * s : 0), W, s);
    }
    // The card fades at its edges so the playfield remains visible behind it.
    if (U.ban) {
      const b = U.ban;
      b.t += rdt;
      if (b.t > b.life) U.ban = null;
      else {
        const enter = 1 - Math.pow(1 - Math.min(1,b.t * 5),3);
        const width = Math.min(roomWidth - 12,360*s), half = width/2, top = -24*s;
        c.save(); c.translate(W/2,bannerY);
        c.globalAlpha = enter * Math.min(1,(b.life-b.t)*3);
        const bg = c.createLinearGradient(-half,0,half,0);
        for (const [stop,alpha] of [[0,0],[.19,.77],[.5,.92],[.81,.77],[1,0]]) bg.addColorStop(stop,'rgba(3,10,16,'+alpha+')');
        c.fillStyle = bg;
        c.fillRect(-half,top,width,(b.sub ? 50 : 33)*s);
        const accent = b.color === '#e9edf2' ? '#ffba58' : b.color;
        c.fillStyle = accent;
        for (const side of [-1,1]) c.fillRect(side*7*s,top,side*width*.29*enter,1.5*s);
        c.save(); c.translate(0,top); c.rotate(Math.PI/4); c.fillRect(-2*s,-2*s,4*s,4*s); c.restore();
        c.textAlign = 'center';
        c.font = '800 ' + (19*s) + 'px Bahnschrift,system-ui';
        c.fillStyle = b.color; c.fillText(b.title,0,0,width*.93);
        if (b.sub) {
          c.font = '550 ' + (10.5*s) + 'px system-ui';
          c.fillStyle = '#d4e1e2'; c.fillText(b.sub,0,16*s,width*.97);
        }
        c.restore();
      }
    }
    // ---- tips ----
    // one quiet line, low and out of the way; each tip is shown once, ever, when it first matters
    if (U.screen === 'play') {
      const hintVisible = G.alert<2 && !quietView && !(G.mission.id==='tower' && G.obj.drive?.done) && !(HP.story?.tut.on && U.ban) && !(portrait && p.focusOn) && !HP.bag?.open;
      if (U.tipsOff) { pendingHints.clear(); U.showingUseHint = false; }
      if (!U.showingUseHint || hintVisible) U.tipT -= rdt;
      if (U.tipT <= 0) U.showingUseHint = false;
      if (hintVisible && pendingHints.size && !U.showingUseHint) {
        const [id, tip] = pendingHints.entries().next().value;
        pendingHints.delete(id);
        U.tip = tip; U.tipT = 4; U.showingUseHint = true;
        U.tipSeen['use.' + id] = true; HP.save('tips', U.tipSeen);
      }
      if (U.tipT <= 0) { U.tip = null; const nx = U.tipsOff ? null : TIPS.find(q => !U.tipSeen[q[0]] && q[1]()); if (nx) { U.tip = hintFor(nx[0], nx[2]); U.tipT = 5.5; U.tipSeen[nx[0]] = 1; HP.save('tips', U.tipSeen); } else U.tipT = 1.2; }
      if (U.tip && U.tipT > 0 && U.tipT < 5.5 && hintVisible && !U.tipsOff) {
        const a = Math.min(1, U.tipT * 2) * Math.min(1, (5.5 - U.tipT) * 3), fs = 9.5 * s; c.globalAlpha = a * .92; c.font = `500 ${fs}px system-ui`;
        const mw = portrait ? Math.min(roomWidth - 24, 310 * s) : Math.min(W * .3, 250 * s), words = U.tip.split(' '), lines = []; let line = ''; for (const wd of words) { if (line && c.measureText(line + wd).width > mw) { lines.push(line.trim()); line = ''; } line += wd + ' '; } lines.push(line.trim());
        const tw = Math.max(...lines.map(l => c.measureText(l).width)) + 14 * s, th = lines.length * fs * 1.25 + 7 * s, tx = portrait ? (X0 + right - tw) / 2 : W * .44 - tw / 2;
        const controlTop = portrait && !I.desktop ? Math.min(H,...I.buttons.filter(b => !b.hidden && !HP.wraith?.hideButton(b,p)).map(b => b.y - b.rr)) : H;
        const ty = Math.min(H - 6 * s, controlTop - 8) - th;
        c.fillStyle = '#061017ed'; c.fillRect(tx, ty, tw, th); c.fillStyle = '#ffba58'; c.fillRect(tx, ty, 2, th); c.textAlign = 'left'; c.fillStyle = '#dfe5ec'; lines.forEach((l, i) => c.fillText(l, tx + 8 * s, ty + fs * 1.05 + 2 * s + i * fs * 1.25)); c.globalAlpha = 1;
      }
    }
    if (U.fade > 0) { c.fillStyle = `rgba(0,0,0,${U.fade})`; c.fillRect(0, 0, W, H); }
  };
  function wrap(c, s, x, y, maxW, lh, col) { c.textAlign = 'center'; c.fillStyle = col; if (c.measureText(s).width <= maxW) { c.fillText(s, x, y); return; } const words = s.split(' '); let line = '', lines = []; for (const w of words) { if (c.measureText(line + w).width > maxW && line) { lines.push(line); line = ''; } line += w + ' '; } lines.push(line); lines.forEach((l, i) => c.fillText(l.trim(), x, y - (lines.length - 1) * lh + i * lh)); }
  // ---------- DOM menus ----------
  const $ = id => document.getElementById(id);
  U.show = (name) => { if (U.screen === 'play' && name !== 'play') { I.clearDesktopControls(); I.cancelTouchControls(); } U.screen = name; for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === 'scr-' + name); };
  U.modeButtons = () => { for (const b of document.querySelectorAll('[data-mode]')) b.classList.toggle('sel', b.dataset.mode === I.mode); for (const b of document.querySelectorAll('[data-snd]')) b.textContent = 'SOUND ' + (HP.audio.on ? 'ON' : 'OFF'); for (const b of document.querySelectorAll('[data-mus]')) b.textContent = 'MUSIC ' + (HP.audio.musicOn ? 'ON' : 'OFF'); for (const b of document.querySelectorAll('[data-tips]')) b.textContent = 'TIPS ' + (U.tipsOff ? 'OFF' : 'ON'); };
  U.bind = () => {
    document.body.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; HP.audio.init(); HP.audio.play('ui');
      if (b.dataset.mode) { I.setMode(b.dataset.mode); HP.render.resize(); U.modeButtons(); }
      if (b.dataset.snd != null) { HP.audio.setOn(!HP.audio.on); U.modeButtons(); }
      if (b.dataset.tips != null) { U.tipsOff = !U.tipsOff; HP.save('tipsOff', U.tipsOff); if (!U.tipsOff) { U.tipSeen = {}; HP.save('tips', U.tipSeen); } U.tip = null; U.modeButtons(); }
      if (b.dataset.mus != null) { HP.audio.setMusic(!HP.audio.musicOn); U.modeButtons(); }
      if (b.dataset.go) HP.go(b.dataset.go);
    });
    U.modeButtons();
  };
  U.results = (win) => {
    const S = G.stats, P = HP.profile; const acc = S.shots ? Math.round(S.hits / S.shots * 100) : 0;
    let rating = 'PROFESSIONAL', rc = '#cfd8e2';
    if (!win) { rating = 'CONTRACT FAILED'; rc = '#ff4a3a'; } else if (HP.cleanGhost(S)) { rating = 'GHOST'; rc = '#7fd0a0'; } else if (S.spotted === 0) { rating = 'SHADOW'; rc = '#7fd0a0'; } else if (S.alarms === 0 && !S.fought && S.spotted <= 2) { rating = 'PROFESSIONAL'; } else if (S.kills >= 12) { rating = 'ONE MAN ARMY'; rc = '#ffcf70'; } else { rating = 'LOUD'; rc = '#ff9040'; }
    const paid = HP.APPROACH?.[G.rt?.settlement?.key];
    if (win && paid) { rating = paid.name; rc = paid.col; }
    const lv0 = G.delivery?.levelBefore ?? P.level, rows = [];
    function awardXP(label, amount) {
      const before = G.xp || 0;
      HP.addXP(amount, null, true);
      rows.push([label, '+' + ((G.xp || 0) - before) + ' XP']);
    }
    if (win) {
      const grade = G.rt?.settlement;
      if (grade && !G.mission.raid) {
        awardXP('Contract complete', 850 * grade.rate);
      } else {
        awardXP('Contract complete', 300);
        if (S.spotted === 0) awardXP('Never spotted', 400);
        if (S.alarms === 0 && !S.fought) awardXP('No alarms', 150);
      }
      if (S.vipKilled) awardXP('Bonus target eliminated', 200);
      if (S.bestCombo >= 5) awardXP('Best chain x' + S.bestCombo, S.bestCombo * 15);
    }
    if (win) { let g = 120; if (S.spotted === 0) g += 100; if (S.vipKilled) g += 80; if (HP.contractFee) g = HP.contractFee(S, g); P.gold += g; rows.push(['Contract fee', '+' + g + ' gold']); }
    const got = HP.extract(win); HP.saveProfile();
    if (win) {
      const best = P.best ||= {}, b = best[G.mission.id] ||= {};
      const time = S.time || G.time || 0, grade = G.rt?.settlement;
      if (b.time == null || time < b.time) Object.assign(b, { rating, time });
      if (grade && (!b.bestGrade || grade.rate > b.bestRate ||
          (grade.rate === b.bestRate && time < b.gradeTime))) {
        Object.assign(b, { bestGrade: rating, bestRate: grade.rate, gradeTime: time });
      }
      HP.saveProfile();
    }
    $('res-title').textContent = rating; $('res-title').style.color = rc; $('res-sub').textContent = win ? G.mission.name + ' · ' + fmt(S.time) : (G.raid ? 'Fell on wave ' + G.raid.wave + ' of ' + G.mission.raid.waves.length + '.' : 'The Wraith fell: ' + G.mission.name + '.');
    $('res-stats').innerHTML = [['Kills', S.kills], ['Headshots', S.headshots], ['Takedowns', S.takedowns], ['Finishers', S.finishers], ['Times spotted', S.spotted], ['Accuracy', S.shots ? acc + '%' : 'No shots'], ['Coins collected', G.player.coins]].map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('') + rows.map(r => `<div class="bonus"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
    $('res-loot').innerHTML = (win ? (got.length ? 'EXTRACTED: ' + got.map(w => `<b style="color:${HP.RARITY[w.uniq ? 5 : w.rar].c}">${w.uniq && HP.UNIQUES ? HP.UNIQUES[w.uniq].name : HP.WEAPONS[w.id].name}</b>`).join(' · ') : G.delivery?.overflow.count ? 'Full stash · overflow sold' : 'No new weapons extracted') : G.cp ? 'Retry restores your checkpoint loadout' : 'Field finds were lost') + (P.level > lv0 ? ' &nbsp;·&nbsp; <b style="color:#8fd0ff">LEVEL UP: ' + HP.points() + ' skill point' + (HP.points() === 1 ? '' : 's') + ' to spend</b>' : '');
    $('res-xp').textContent = `LEVEL ${P.level} · ${P.xp} / ${HP.xpFor(P.level)} XP`; $('res-xpbar').style.width = Math.min(100, P.xp / HP.xpFor(P.level) * 100) + '%';
    U.show('result');
  };
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
})();
