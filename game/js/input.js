// Touch joystick(s) + buttons, keyboard/mouse fallback
'use strict';
(function () {
  const I = HP.input = {
    move: { x: 0, y: 0, mag: 0 },      // left stick, mag 0..1
    aim: { x: 0, y: 0, mag: 0, active: false }, // right stick (twin-stick mode)
    held: {}, pressed: {}, released: {},
    mode: HP.load('ctrl', 'auto'),     // 'auto' | 'hold' | 'twin'
    sticks: [], mouse: { x: 0, y: 0, down: false, used: false },
    holdTime: {},
    pan: { x: 0, y: 0, n: 0, idle: 9 }, zoom: HP.clamp(+HP.load('zoom', 1) || 1, .5, 1.7),   // camera: drag to look around, pinch / wheel to zoom
  };
  const BTN = I.buttons = [
    // id, label, rel x (from right), rel y (from bottom), radius, group
    { id: 'fire', label: 'FIRE', rx: 96, ry: 96, r: 50 },
    { id: 'melee', label: 'MELEE', rx: 206, ry: 66, r: 34 },
    { id: 'roll', label: 'ROLL', rx: 184, ry: 156, r: 32 },
    { id: 'cover', label: 'COVER', rx: 98, ry: 206, r: 32 },
    { id: 'stance', label: 'CROUCH', rx: 290, ry: 100, r: 28 },
    { id: 'util', label: 'THROW', rx: 266, ry: 184, r: 28 },
    { id: 'focus', label: 'FOCUS', rx: 182, ry: 240, r: 26 },
    { id: 'action', label: 'ACT', rx: 296, ry: 36, r: 27 },
    { id: 'reload', label: 'RELOAD', rx: 34, ry: 178, r: 22 },   // only on screen when there is something to do
  ];
  I.layout = (w, h, scale) => {
    const s = I.uiScale = scale;
    for (const b of BTN) {
      const q = I.custom && I.custom[b.id] || b; b.x = I.lefty ? q.rx * s : w - q.rx * s; b.y = h - q.ry * s; b.rr = q.r * s;
      if (w < h && !(I.custom && I.custom[b.id])) {
        const i = BTN.indexOf(b), col = i % 2, row = Math.floor(i / 2);
        const gap = Math.min(64, w * .15), edge = gap * (.65 + col);
        b.rr = gap * .42; b.x = I.lefty ? edge : w - edge;
        b.y = h - gap * (.8 + row);
      }
      b.hidden = false;
    }
  };
  const touches = new Map(); // id -> {kind, btn, stick}
  function btnAt(x, y) {
    let best = null, bd = 1e9;
    for (const b of BTN) {
      if (b.hidden) continue;
      const d = Math.hypot(x - b.x, y - b.y);
      if (d < b.rr * 1.25 && d < bd) { bd = d; best = b; }
    }
    return best;
  }
  function press(id) { if (!I.held[id]) { if (HP.ui?.screen === 'play') HP.ui.hintOnUse?.(id); I.pressed[id] = true; I.holdTime[id] = 0; } I.held[id] = (I.held[id] || 0) + 1; }
  function release(id) { I.held[id] = Math.max(0, (I.held[id] || 1) - 1); if (!I.held[id]) { I.released[id] = true; } }
  function stickUpdate(st, x, y) {
    const max = 62 * (I.uiScale || 1);
    let dx = x - st.ox, dy = y - st.oy; const d = Math.hypot(dx, dy);
    if (d > max) { // drag the base along (floating stick)
      st.ox += dx / d * (d - max); st.oy += dy / d * (d - max); dx = x - st.ox; dy = y - st.oy;
    }
    st.x = x; st.y = y;
    const m = Math.min(1, Math.hypot(dx, dy) / max);
    const tgt = st.kind === 'move' ? I.move : I.aim;
    const dz = .12;
    if (m < dz) { tgt.x = tgt.y = tgt.mag = 0; } else {
      const a = Math.atan2(dy, dx); const mm = (m - dz) / (1 - dz);
      tgt.x = Math.cos(a) * mm; tgt.y = Math.sin(a) * mm; tgt.mag = mm;
    }
    if (st.kind === 'aim') I.aim.active = m > .35;
  }
  I.onTouchStart = e => {
    I.mouse.used = false;
    if (HP.ui && HP.ui.onTap && HP.ui.blocking()) { for (const t of e.changedTouches) HP.ui.onTap(t.clientX, t.clientY); e.preventDefault(); return; }
    for (const t of e.changedTouches) {
      const x = t.clientX, y = t.clientY;
      // dead eye: a man standing under a button can still be tagged. The first tap on him tags, the next one is the button
      { const fp = HP.game && HP.game.player; if (fp && fp.focusOn && !fp.execSeq && HP.ui && HP.ui.enemyAt) { const be = HP.ui.enemyAt(x, y); if (be && !fp.tags.some(q => q.e === be)) { fp.tagEnemy(be); continue; } } }
      const b = btnAt(x, y);
      if (b) {
        const contact = { kind: 'btn', btn: b.id, x0: x, y0: y };
        if (b.id === 'fire' && I.mode === 'twin' && !I.sticks.some(st => st.kind === 'aim')) {
          contact.st = { kind: 'aim', ox: x, oy: y, x, y };
          I.sticks.push(contact.st);
        }
        touches.set(t.identifier, contact); I.drag[b.id] = { x: 0, y: 0 }; press(b.id); continue;
      }
      I.hudContact = t.identifier;
      const tappedHud = HP.ui && HP.ui.hudTap && HP.ui.hudTap(x, y); I.hudContact = null;
      if (tappedHud) continue;
      const W = innerWidth;
      if (I.lefty ? x > W * .55 : x < W * .45) {
        if (I.sticks.some(st => st.kind === 'move')) continue;
        const st = { kind: 'move', ox: x, oy: y, x, y }; I.sticks.push(st); touches.set(t.identifier, { kind: 'stick', st });
      } else if (I.mode === 'twin' && !(y < innerHeight * .4 && (I.lefty ? x > W * .2 : x < W * .8))) {
        if (I.sticks.some(st => st.kind === 'aim')) continue;
        HP.ui?.hintOnUse?.('twinAim');
        const st = { kind: 'aim', ox: x, oy: y, x, y }; I.sticks.push(st); touches.set(t.identifier, { kind: 'stick', st });
      } else { touches.set(t.identifier, { kind: 'pan', x, y }); I.pan.n++; I.pan.idle = 0; }   // free screen: drag the camera
    }
    e.preventDefault();
  };
  I.onTouchMove = e => {
    for (const t of e.changedTouches) {
      const o = touches.get(t.identifier); if (!o) continue;
      if (o.st) stickUpdate(o.st, t.clientX, t.clientY);
      else if (o.kind === 'pan') {
        const others = []; for (const q of touches.values()) if (q.kind === 'pan' && q !== o) others.push(q);
        if (others.length) { const q = others[0], d0 = Math.hypot(o.x - q.x, o.y - q.y), d1 = Math.hypot(t.clientX - q.x, t.clientY - q.y); if (d0 > 10) I.zoom = HP.clamp(I.zoom * d1 / d0, .5, 1.7); }
        else { I.pan.x -= t.clientX - o.x; I.pan.y -= t.clientY - o.y; }
        o.x = t.clientX; o.y = t.clientY; I.pan.idle = 0;
      } else if (o.btn === 'util') { I.drag.util = { x: t.clientX - o.x0, y: t.clientY - o.y0 };   // hold THROW and drag: the button is the aiming stick
      } // Buttons keep their finger until release; crossing a neighbour cannot trigger it.
    }
    e.preventDefault();
  };
  I.onTouchEnd = e => {
    for (const t of e.changedTouches) {
      const o = touches.get(t.identifier); if (!o) continue;
      if (o.st) {
        const tgt = o.st.kind === 'move' ? I.move : I.aim; tgt.x = tgt.y = tgt.mag = 0;
        if (o.st.kind === 'aim') I.aim.active = false;
        I.sticks.splice(I.sticks.indexOf(o.st), 1);
      }
      if (o.kind === 'stick') { touches.delete(t.identifier); continue; }
      if (o.kind === 'pan') { I.pan.n = Math.max(0, I.pan.n - 1); I.pan.idle = 0; HP.save('zoom', I.zoom); } else if (e.type === 'touchcancel') {
        I.held[o.btn] = Math.max(0, (I.held[o.btn] || 1) - 1);
        if (!I.held[o.btn]) { delete I.pressed[o.btn]; delete I.released[o.btn]; }
        if (o.btn === 'util' && HP.game?.player) HP.game.player.aimUtil = null;
      } else release(o.btn);
      touches.delete(t.identifier);
    }
    if (e.cancelable) e.preventDefault();
  };
  // keyboard / mouse
  const keys = {};
  const KEYMAP = { ' ': 'roll', e: 'action', q: 'cover', c: 'stance', n: 'nv', t: 'torch', l: 'laser', f: 'focus', tab: 'swap', r: 'reload', x: 'prone', escape: 'pause', p: 'pause', shift: 'sprint', v: 'melee', g: 'util', h: 'utilsel', z: 'sig' };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); if (keys[k]) return; keys[k] = true;
    if (KEYMAP[k]) { press(KEYMAP[k]); e.preventDefault(); }
    if (k >= '1' && k <= '4') { I.pressed['slot' + k] = true; }
    if (k === '`') I.pressed.debug = true;
    if (k === '-' || k === '=') { I.zoom = HP.clamp(I.zoom * (k === '-' ? .87 : 1.15), .5, 1.7); HP.save('zoom', I.zoom); }
  });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (KEYMAP[k]) release(KEYMAP[k]); });
  I.onMouseMove = e => { if (I.mouse.rdown) { I.pan.x -= e.clientX - I.mouse.x; I.pan.y -= e.clientY - I.mouse.y; I.pan.idle = 0; } I.mouse.x = e.clientX; I.mouse.y = e.clientY; I.mouse.used = true; };
  // wheel swaps guns; Ctrl / Alt + wheel (or - and =) zooms the camera
  let wheelT = 0;
  I.onWheel = e => {
    e.preventDefault();
    if (e.ctrlKey || e.altKey || e.metaKey) { I.zoom = HP.clamp(I.zoom * (e.deltaY > 0 ? .9 : 1.11), .5, 1.7); HP.save('zoom', I.zoom); return; }
    if (!e.deltaY || (HP.ui && HP.ui.blocking())) return;
    const now = performance.now(); if (now - wheelT < 180) return; wheelT = now;   // one swap per flick, also on trackpads
    press('swap'); release('swap');
  };
  I.onMouseDown = e => {
    if (HP.ui && HP.ui.blocking()) { HP.ui.onTap(e.clientX, e.clientY); return; }
    if (e.button === 2 || e.button === 1) { I.mouse.rdown = true; I.mouse.x = e.clientX; I.mouse.y = e.clientY; I.pan.idle = 0; e.preventDefault(); return; }
    if (HP.ui && HP.ui.hudTap && HP.ui.hudTap(e.clientX, e.clientY)) return;
    I.mouse.down = true; I.mouse.used = true; press('fire');
  };
  I.onMouseUp = () => { I.mouse.rdown = false; if (I.mouse.down) { I.mouse.down = false; release('fire'); } };
  I.update = dt => {
    // keyboard movement
    let kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    let ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    if (kx || ky) {
      const l = Math.hypot(kx, ky); const sp = keys.shift ? 1 : .7;
      I.move.x = kx / l * sp; I.move.y = ky / l * sp; I.move.mag = sp; I.kbMove = true;
    } else if (I.kbMove) { I.move.x = I.move.y = I.move.mag = 0; I.kbMove = false; }
    // the camera drifts back to the Wraith once you let go, at once if he moves
    if (!I.pan.n && !I.mouse.rdown) { I.pan.idle += dt; if (I.pan.idle > 1.6 || I.move.mag > .15) { const k = Math.exp(-(I.move.mag > .15 ? 9 : 4) * dt); I.pan.x *= k; I.pan.y *= k; } }
    for (const k in I.held) if (I.held[k]) I.holdTime[k] = (I.holdTime[k] || 0) + dt;
  };
  I.drag = {};
  I.endFrame = () => { I.pressed = {}; I.released = {}; };
  I.setMode = m => { I.mode = m; HP.save('ctrl', m); };
})();
