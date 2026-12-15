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
    pan: { x: 0, y: 0, n: 0, idle: 9 }, zoom: HP.clamp(+HP.load('zoom', 1) || 1, .5, 1.7),   // camera: drag to look around, pinch or Ctrl+wheel to zoom
  };
  const BTN = I.buttons = [
    // id, label, rel x (from right), rel y (from bottom), radius, group
    { id: 'fire', label: 'AIM', rx: 96, ry: 96, r: 50 },
    { id: 'melee', label: 'MELEE', rx: 206, ry: 66, r: 34 },
    { id: 'roll', label: 'ROLL', rx: 184, ry: 156, r: 32 },
    { id: 'cover', label: 'COVER', rx: 98, ry: 206, r: 32 },
    { id: 'stance', label: 'CROUCH', rx: 290, ry: 100, r: 28 },
    { id: 'util', label: 'THROW', rx: 266, ry: 184, r: 28 },
    { id: 'focus', label: 'FOCUS', rx: 182, ry: 240, r: 26 },
    { id: 'action', label: 'ACT', rx: 296, ry: 36, r: 27 },
    { id: 'reload', label: 'RELOAD', rx: 34, ry: 178, r: 22 },   // only on screen when there is something to do
  ];
  // Distances from the thumb-side edge and bottom, in a compact 320px portrait grip.
  const portrait = {
    fire:   { edge: 53, bottom: 88, radius: 35 },
    action: { edge: 128, bottom: 107, radius: 29 },
    melee:  { edge: 109, bottom: 39, radius: 25 },
    roll:   { edge: 50, bottom: 164, radius: 26 },
    reload: { edge: 34, bottom: 26, radius: 22 },
    util:   { edge: 114, bottom: 176, radius: 23 },
    focus:  { edge: 46, bottom: 227, radius: 22 },
    stance: { edge: 32, bottom: 173, radius: 24, movementSide: true },
    cover:  { edge: 94, bottom: 189, radius: 23, movementSide: true },
  };
  I.layout = (w, h, scale) => {
    const s = I.uiScale = scale;
    const style = getComputedStyle(document.documentElement);
    const safe = I.safeArea = {};
    for (const side of ['left', 'right', 'top', 'bottom'])
      safe[side] = parseFloat(style.getPropertyValue('--hp-safe-' + side)) || 0;
    const width = w - safe.left - safe.right;
    // Below 320px of usable width keep the thumb groups apart; on tablets keep them reachable.
    const grip = Math.min(width / 320, 1.22, Math.max(1, s));
    const bottom = h - safe.bottom - 8;
    const fromEdge = (offset, left) => left ? safe.left + offset : w - safe.right - offset;
    I.portraitMove = w < h ? { x: fromEdge(66 * grip, !I.lefty), y: bottom - 73 * grip, r: 46 * grip } : null;
    for (const b of BTN) {
      const custom = I.custom && I.custom[b.id];
      if (I.portraitMove && !custom) {
        const q = portrait[b.id];
        b.x = fromEdge(q.edge * grip, q.movementSide ? !I.lefty : !!I.lefty);
        b.y = bottom - q.bottom * grip;
        b.rr = Math.max(22, q.radius * Math.min(grip, Math.max(.88, s)));
      } else {
        const q = custom || b;
        b.x = I.lefty ? q.rx * s : w - q.rx * s;
        b.y = h - q.ry * s;
        b.rr = q.r * s;
        if (I.portraitMove) {
          b.x = HP.clamp(b.x, safe.left + b.rr, w - safe.right - b.rr);
          b.y = HP.clamp(b.y, safe.top + b.rr, h - safe.bottom - b.rr);
        }
      }
      b.hitR = I.portraitMove ? Math.max(22, b.rr + 3) : b.rr * 1.25;
      b.hidden = false;
    }
  };
  const touches = new Map(); // id -> {kind, btn, stick}
  function btnAt(x, y) {
    let best = null, bd = 1e9;
    for (const b of BTN) {
      if (b.hidden || HP.wraith?.hideButton(b,HP.game.player)) continue;
      const d = Math.hypot(x - b.x, y - b.y);
      if (d <= b.hitR && d < bd) { bd = d; best = b; }
    }
    return best;
  }
  function press(id) { if (!I.held[id]) { if (HP.ui?.screen === 'play') HP.ui.hintOnUse?.(id); I.pressed[id] = true; I.holdTime[id] = 0; } I.held[id] = (I.held[id] || 0) + 1; }
  function release(id) { I.held[id] = Math.max(0, (I.held[id] || 1) - 1); if (!I.held[id]) { I.released[id] = true; } }
  function stickUpdate(st, x, y) {
    const max = st.radius || 62 * (I.uiScale || 1);
    let dx = x - st.ox, dy = y - st.oy; const d = Math.hypot(dx, dy);
    if (d > max) { // drag the base along (floating stick)
      if (st.kind === 'aim') { dx *= max / d; dy *= max / d; }
      else { st.ox += dx / d * (d - max); st.oy += dy / d * (d - max); dx = x - st.ox; dy = y - st.oy; }
    }
    st.x = st.ox + dx; st.y = st.oy + dy;
    const m = Math.min(1, Math.hypot(dx, dy) / max);
    const tgt = st.kind === 'move' ? I.move : I.aim;
    const dz = .12;
    if (m < dz) { tgt.x = tgt.y = tgt.mag = 0; } else {
      const a = Math.atan2(dy, dx); const mm = (m - dz) / (1 - dz);
      tgt.x = Math.cos(a) * mm; tgt.y = Math.sin(a) * mm; tgt.mag = mm;
    }
    if (st.kind === 'aim') I.aim.active = m > .35;
  }
  let coverFinger = null;
  let surfaceTap = null;
  function aimCover(touch, contact) {
    const x = touch.clientX - contact.x0, y = touch.clientY - contact.y0;
    const d = Math.hypot(x, y);
    if (d >= 14) {
      contact.directed = true;
      I.coverGesture = { x: x / d, y: y / d, mag: 1 };
    } else if (contact.directed) {
      // A returned swipe overrides the other thumb until this finger releases.
      I.coverGesture = { x: 0, y: 0, mag: 0 };
    }
  }
  function aimGadget(touch, contact) {
    const drag = I.drag.util;
    drag.x = touch.clientX - contact.x0;
    drag.y = touch.clientY - contact.y0;
    const radius = Math.hypot(drag.x, drag.y);
    if (radius >= 15) { drag.directed = true; drag.cancelled = false; }
    else if (drag.directed && radius <= 10) drag.cancelled = true;
  }
  function cancelGadget() {
    cancelAction('util');
    const p = HP.game?.player;
    if (p) { p.aimUtil = null; p.utilDragged = false; }
  }
  I.onTouchStart = e => {
    surfaceTap = null;
    I.clearDesktopControls();
    I.touchAimMode = true;
    I.desktop = I.mouse.used = false;
    if (HP.ui && HP.ui.onTap && HP.ui.blocking()) { for (const t of e.changedTouches) HP.ui.onTap(t.clientX, t.clientY); e.preventDefault(); return; }
    for (const t of e.changedTouches) {
      const x = t.clientX, y = t.clientY;
      const b = btnAt(x, y);
      const movePad = I.portraitMove;
      const onMovePad = movePad && !HP.bag?.open && Math.hypot(x - movePad.x, y - movePad.y) <= movePad.r;
      // In portrait, explicit controls and the movement pad take precedence over world targets.
      if ((!b || b.id !== 'fire') && (!movePad || (!b && !onMovePad))) {
        const p = HP.game?.player;
        if (p?.focusOn && !p.execSeq) {
          const enemy = HP.ui?.enemyAt?.(x, y);
          if (enemy && (!b || !p.tags.some(q => q.e === enemy))) { p.tagEnemy(enemy); continue; }
        }
      }
      if (b) {
        const contact = { kind: 'btn', btn: b.id, x0: x, y0: y };
        if (b.id === 'cover' && HP.game.player?.cover && !HP.game.player.cover.go) {
          if (coverFinger === null) {
            coverFinger = t.identifier;
            I.coverGesture = null;
            contact.kind = 'cover-choice';
            contact.from = HP.game.player.cover;
            touches.set(t.identifier, contact);
          }
          continue;
        }
        if (b.id === 'fire' && !HP.game.player?.focusOn) {
          if (I.sticks.some(st => st.kind === 'aim')) continue;
          const st = { kind: 'aim', pad: true, radius: b.rr, ox: x, oy: y, x, y };
          I.sticks.push(st);
          touches.set(t.identifier, { kind: 'stick', st });
          HP.ui?.hintOnUse?.('twinAim');
          continue;
        }
        if (b.id === 'util' && I.held.util) continue;
        touches.set(t.identifier, contact); I.drag[b.id] = { x: 0, y: 0 }; press(b.id); continue;
      }
      I.hudContact = t.identifier;
      const tappedHud = !onMovePad && HP.ui && HP.ui.hudTap && HP.ui.hudTap(x, y); I.hudContact = null;
      if (tappedHud) continue;
      const fixture = !onMovePad && HP.ui?.fixtureAt?.(x, y);
      const fixtureTap = fixture && {target:fixture, x0:x, y0:y, since:performance.now()};
      // A short tap selects the fixture. A drag from the same spot still drives its usual stick or pan.
      if (fixtureTap) touches.set(t.identifier, {kind:'fixture', fixtureTap});
      if (!fixtureTap && !onMovePad && e.touches.length === 1) {
        const tile = HP.ui?.surfaceAt?.(x, y);
        if (tile) surfaceTap = { tile, x, y, id: t.identifier, since: performance.now() };
      }
      const W = innerWidth;
      if (I.lefty ? x > W * .55 : x < W * .45) {
        if (I.sticks.some(st => st.kind === 'move')) continue;
        const st = { kind: 'move', ox: x, oy: y, x, y }; I.sticks.push(st); touches.set(t.identifier, { kind: 'stick', st });
      } else if (I.mode === 'twin' && !(y < innerHeight * .4 && (I.lefty ? x > W * .2 : x < W * .8))) {
        if (I.sticks.some(st => st.kind === 'aim')) continue;
        HP.ui?.hintOnUse?.('twinAim');
        const st = { kind: 'aim', ox: x, oy: y, x, y }; I.sticks.push(st); touches.set(t.identifier, { kind: 'stick', st });
      } else { touches.set(t.identifier, { kind: 'pan', x, y }); I.pan.n++; I.pan.idle = 0; }   // free screen: drag the camera
      if (fixtureTap) touches.get(t.identifier).fixtureTap = fixtureTap;
    }
    e.preventDefault();
  };
  I.onTouchMove = e => {
    for (const t of e.changedTouches) {
      const o = touches.get(t.identifier); if (!o) continue;
      if (surfaceTap?.id === t.identifier && Math.hypot(t.clientX - surfaceTap.x, t.clientY - surfaceTap.y) > 8) surfaceTap = null;
      if (o.fixtureTap && Math.hypot(t.clientX - o.fixtureTap.x0, t.clientY - o.fixtureTap.y0) > 8) o.fixtureTap = null;
      if (o.kind === 'cover-choice') aimCover(t, o);
      else if (o.st) stickUpdate(o.st, t.clientX, t.clientY);
      else if (o.kind === 'pan') {
        const others = []; for (const q of touches.values()) if (q.kind === 'pan' && q !== o) others.push(q);
        if (others.length) { const q = others[0], d0 = Math.hypot(o.x - q.x, o.y - q.y), d1 = Math.hypot(t.clientX - q.x, t.clientY - q.y); if (d0 > 10) I.zoom = HP.clamp(I.zoom * d1 / d0, .5, 1.7); }
        else { I.pan.x -= t.clientX - o.x; I.pan.y -= t.clientY - o.y; }
        o.x = t.clientX; o.y = t.clientY; I.pan.idle = 0;
      } else if (o.btn === 'util') aimGadget(t, o); // Buttons keep their finger until release; crossing a neighbour cannot trigger it.
    }
    e.preventDefault();
  };
  I.onTouchEnd = e => {
    // A browser can release both thumbs in one event, in either contact order.
    const tap = surfaceTap;
    surfaceTap = null;
    const releaseMove = I.move.mag > .28 ? { ...I.move } : null;
    for (const t of e.changedTouches) {
      const o = touches.get(t.identifier); if (!o) continue;
      const f = o.fixtureTap;
      if (f && e.type === 'touchend' && performance.now() - f.since <= 350 &&
          Math.hypot(t.clientX - f.x0, t.clientY - f.y0) <= 8) HP.ui.tapFixture(f.target);
      if (tap?.id === t.identifier && e.type === 'touchend' && HP.ui?.screen === 'play' && !HP.bag?.open &&
          performance.now() - tap.since <= 350 && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) <= 8) {
        HP.ui.tapSurface(tap.tile);
      }
      if (o.kind === 'cover-choice') {
        coverFinger = null;
        if (e.type !== 'touchcancel' && HP.ui.screen === 'play' && HP.game.player?.cover === o.from) {
          aimCover(t, o);
          if (I.coverGesture?.mag !== 0) {
            if (!I.coverGesture) I.coverGesture = releaseMove;
            I.pressed.cover = true;
          }
        } else I.coverGesture = null;
        touches.delete(t.identifier);
        continue;
      }
      if (o.btn === 'util') {
        aimGadget(t, o);
        if (I.drag.util.cancelled || e.type === 'touchcancel') {
          cancelGadget(); touches.delete(t.identifier); continue;
        }
      }
      if (o.st) {
        const tgt = o.st.kind === 'move' ? I.move : I.aim; tgt.x = tgt.y = tgt.mag = 0;
        if (o.st.kind === 'aim') I.aim.active = false;
        I.sticks.splice(I.sticks.indexOf(o.st), 1);
      }
      if (o.kind === 'stick') { touches.delete(t.identifier); continue; }
      if (o.kind === 'pan') { I.pan.n = Math.max(0, I.pan.n - 1); I.pan.idle = 0; HP.save('zoom', I.zoom); } else if (e.type === 'touchcancel') {
        I.held[o.btn] = Math.max(0, (I.held[o.btn] || 1) - 1);
        if (!I.held[o.btn]) { delete I.pressed[o.btn]; delete I.released[o.btn]; }
      } else release(o.btn);
      touches.delete(t.identifier);
    }
    if (e.cancelable) e.preventDefault();
  };
  // Physical key positions keep movement consistent across keyboard layouts.
  const actions = {
    Space: 'roll', KeyE: 'action', KeyQ: 'cover', KeyC: 'stance', KeyN: 'nv',
    KeyT: 'torch', KeyL: 'laser', KeyF: 'focus', Tab: 'swap', KeyR: 'reload', Backspace: 'cancelFocus',
    KeyX: 'prone', Escape: 'pause', KeyP: 'pause', ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyV: 'melee', KeyG: 'util', KeyH: 'utilsel', KeyZ: 'sig',
    Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3', Digit4: 'slot4', Backquote: 'debug',
  };
  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'AltLeft', 'AltRight']);
  const keys = new Set();
  const panButtons = new Set();
  const inField = () => HP.ui?.screen === 'play' && !HP.story?.cs?.open && !HP.game?.done;
  I.desktop = matchMedia('(hover: hover) and (pointer: fine)').matches;
  I.touchAimMode = !I.desktop;
  I.cancelTouchControls = () => {
    surfaceTap = null;
    coverFinger = null;
    I.coverGesture = null;
    for (const contact of touches.values()) {
      if (contact.kind === 'btn') {
        if (contact.btn === 'util') cancelGadget();
        else cancelAction(contact.btn);
      }
      if (contact.st?.kind === 'move') Object.assign(I.move, {x:0, y:0, mag:0});
      if (contact.st?.kind === 'aim') Object.assign(I.aim, {x:0, y:0, mag:0, active:false});
    }
    I.sticks.length = 0;
    I.pan.n = 0;
    touches.clear();
  };
  matchMedia('(orientation: portrait)').addEventListener('change', I.cancelTouchControls);
  I.useManualFire = () => {
    if (I.touchAimMode) I.cancelTouchControls();
    I.touchAimMode = false;
  };
  function mousePosition(e) {
    I.useManualFire();
    I.desktop = true;
    I.mouse.used = true;
    I.mouse.x = e.clientX;
    I.mouse.y = e.clientY;
  }
  function cancelAction(id) {
    if (!id) return;
    I.held[id] = Math.max(0, (I.held[id] || 0) - 1);
    if (!I.held[id]) { delete I.pressed[id]; delete I.released[id]; }
  }
  I.clearDesktopControls = () => {
    if (keys.has('KeyG') && HP.game?.player) HP.game.player.aimUtil = null;
    for (const code of keys) cancelAction(actions[code]);
    keys.clear();
    if (I.kbMove) { I.move.x = I.move.y = I.move.mag = 0; I.kbMove = false; }
    if (I.mouse.down) cancelAction('fire');
    I.mouse.down = I.mouse.rdown = false;
    panButtons.clear();
  };
  addEventListener('blur', () => { I.clearDesktopControls(); I.cancelTouchControls(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { I.clearDesktopControls(); I.cancelTouchControls(); } });
  addEventListener('keydown', e => {
    if (e.isComposing || e.ctrlKey || e.metaKey || (e.altKey && e.code === 'Tab') ||
        e.target.closest?.('input,textarea,select,[contenteditable="true"]') || HP.story?.cs?.open) return;
    const code = e.code;
    if (HP.bag?.open) {
      if (code === 'Escape' && !e.repeat) { e.preventDefault(); HP.bag.close(); }
      return;
    }
    if (HP.ui?.screen === 'map' && (code === 'KeyM' || code === 'Escape')) {
      e.preventDefault(); if (!e.repeat) HP.go('back'); return;
    }
    if (inField() && code === 'KeyM') {
      e.preventDefault(); if (!e.repeat) { I.desktop = true; HP.go('map'); } return;
    }
    const pausing = HP.ui?.screen === 'pause' && actions[code] === 'pause';
    if (!pausing && !inField()) return;
    const zoom = code === 'Minus' || code === 'Equal';
    if (!movement.has(code) && !actions[code] && !zoom) return;
    e.preventDefault();
    if (keys.has(code) || e.repeat) return;
    keys.add(code);
    I.useManualFire();
    I.desktop = true;
    if (actions[code]) press(actions[code]);
    if (zoom) { I.zoom = HP.clamp(I.zoom * (code === 'Minus' ? .87 : 1.15), .5, 1.7); HP.save('zoom', I.zoom); }
  });
  addEventListener('keyup', e => {
    if (keys.delete(e.code) && actions[e.code]) release(actions[e.code]);
  });
  I.onMouseMove = e => {
    if (!inField() || e.sourceCapabilities?.firesTouchEvents) return;
    if (I.mouse.rdown) { I.pan.x -= e.clientX - I.mouse.x; I.pan.y -= e.clientY - I.mouse.y; I.pan.idle = 0; }
    mousePosition(e);
  };
  let wheelT = -Infinity;
  I.onWheel = e => {
    if (!inField() || HP.bag?.open || HP.ui.blocking() || !e.deltaY) return;
    e.preventDefault();
    if (e.ctrlKey || e.altKey || e.metaKey) {
      I.zoom = HP.clamp(I.zoom * (e.deltaY > 0 ? .9 : 1.11), .5, 1.7);
      HP.save('zoom', I.zoom);
      return;
    }
    const now = performance.now();
    const newFlick = now - wheelT >= 180;
    wheelT = now;
    if (newFlick) { press('swap'); release('swap'); }
  };
  I.onMouseDown = e => {
    if (!inField() || e.sourceCapabilities?.firesTouchEvents) return;
    mousePosition(e);
    if (HP.bag?.open) { if (e.button === 0) HP.bag.close(); return; }
    if (e.button === 2 || e.button === 1) {
      panButtons.add(e.button); I.mouse.rdown = true; I.pan.idle = 0; e.preventDefault(); return;
    }
    if (e.button !== 0 || I.mouse.down) return;
    if (HP.ui.hudTap?.(e.clientX, e.clientY) || HP.game.player?.focusOn) return;
    I.mouse.down = true; press('fire');
  };
  I.onMouseUp = e => {
    if (e.button === 0 && I.mouse.down) { I.mouse.down = false; release('fire'); }
    panButtons.delete(e.button); I.mouse.rdown = panButtons.size > 0;
  };
  I.update = dt => {
    // keyboard movement
    let kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    let ky = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    if (kx || ky) {
      const l = Math.hypot(kx, ky); const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const quiet = keys.has('AltLeft') || keys.has('AltRight');
      const sp = sprint ? 1 : quiet ? .35 : .7;
      I.move.x = kx / l * sp; I.move.y = ky / l * sp; I.move.mag = sp; I.kbMove = true;
    } else if (I.kbMove) { I.move.x = I.move.y = I.move.mag = 0; I.kbMove = false; }
    // the camera drifts back to the Wraith once you let go, at once if he moves
    if (!I.pan.n && !I.mouse.rdown) { I.pan.idle += dt; if (I.pan.idle > 1.6 || I.move.mag > .15) { const k = Math.exp(-(I.move.mag > .15 ? 9 : 4) * dt); I.pan.x *= k; I.pan.y *= k; } }
    for (const k in I.held) if (I.held[k]) I.holdTime[k] = (I.holdTime[k] || 0) + dt;
  };
  I.drag = {};
  I.endFrame = () => { I.pressed = {}; I.released = {}; if (coverFinger === null) I.coverGesture = null; };
  I.setMode = m => { I.mode = m; HP.save('ctrl', m); };
})();
