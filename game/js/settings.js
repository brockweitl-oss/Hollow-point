// Settings, accessibility, control layout editor, gamepad, haptics, full map, career stats, save codes, mid-contract resume
'use strict';
(function () {
  const G = HP.game, F = HP.fx, I = HP.input, U = HP.ui, R = HP.render, AU = HP.audio;
  const DEF = { vMaster: 1, vMusic: 1, vSfx: 1, vVoice: 1, shake: 1, flash: 1, hudScale: 1, btnAlpha: 1, dmgNum: true, aim: 1, guidedHUD:true, quietView:false, lefty: false, fps: 60, quality: 'high', haptics: true, cb: 'off', text: 1, subs: true, layout: null };
  const O = HP.opt = Object.assign({}, DEF, HP.load('opt', {}));
  const saveOpt = () => HP.save('opt', O);
  const $ = id => document.getElementById(id);
  const el = (tag, attrs, html) => { const e = document.createElement(tag); for (const k in (attrs || {})) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; };

  // ---------- styles + screens ----------
  document.head.appendChild(el('style', null, `
  .scr-x{align-items:stretch;justify-content:flex-start;text-align:left;background:rgba(3,5,8,.94);touch-action:pan-y}.scr-x *{touch-action:pan-y}
  .ox-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}.ox-top button{padding:8px 14px;min-height:38px;font-size:11px}
  .ox-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:4px 26px}
  .ox-h{font-size:10px;letter-spacing:.3em;font-weight:800;color:#ffcf70;margin:12px 0 4px;grid-column:1/-1}
  .ox-r{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;color:#c9d1db;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.07);min-height:40px}
  .ox-r input[type=range]{width:46%;accent-color:#58ff86;touch-action:none}.ox-r button{padding:6px 12px;min-height:34px;font-size:10.5px}.ox-r span.v{color:#7c8794;font-size:10px;min-width:34px;text-align:right}
  #lay-stage{position:fixed;inset:0;touch-action:none}#lay-stage .lb{position:absolute;border:1.6px solid rgba(255,255,255,.6);border-radius:50%;display:flex;align-items:center;justify-content:center;clip-path:none;padding:0;min-height:0;min-width:0;font-size:9px;font-weight:800;letter-spacing:.08em;color:#fff;background:rgba(255,255,255,.08);touch-action:none;transform:translate(-50%,-50%)}
  #lay-stage .lb.sel{border-color:#58ff86;color:#58ff86;background:rgba(88,255,134,.14)}
  #lay-bar{position:fixed;left:50%;top:max(8px,env(safe-area-inset-top));transform:translateX(-50%);width:max-content;max-width:100%;flex-wrap:wrap;justify-content:center;display:flex;gap:4px;align-items:center;z-index:2;background:rgba(3,5,8,.8);padding:6px 8px;border:1px solid rgba(255,255,255,.16)}#lay-bar button{padding:6px 8px;min-height:40px;font-size:10px}#lay-bar button:disabled{opacity:.45}#lay-note{flex-basis:100%;text-align:center;color:#b8c6d0;font-size:11px}
  #map-cv{align-self:center;display:block;flex:none;outline:1px solid #354757}
  #scr-map .ox-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:start}
  #map-lv{grid-row:2;grid-column:1/-1;flex-wrap:nowrap;max-width:100%;overflow-x:auto;touch-action:pan-x}
  #map-lv:empty{display:none}
  #map-lv button{flex:none;font-size:10px;min-height:32px;padding:5px 9px}
  #scr-map .ox-top>button{grid-column:2;grid-row:1}
  #map-key{align-self:center;font-size:11px;color:#c5d2db;line-height:1.7;margin-top:5px}
  #scr-map{overflow:auto;touch-action:pan-y}
  .cr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.cr-c{border:1px solid rgba(255,255,255,.14);padding:8px 10px;background:rgba(255,255,255,.03)}.cr-c b{display:block;font-size:20px;letter-spacing:.04em}.cr-c em{font-style:normal;font-size:9.5px;letter-spacing:.2em;color:#7c8794;text-transform:uppercase}
  #hp-sub{position:fixed;left:50%;bottom:max(64px,calc(env(safe-area-inset-bottom) + 64px));transform:translateX(-50%);max-width:min(560px,74vw);z-index:6;background:rgba(3,5,8,.72);border-left:3px solid #ffcf70;padding:7px 12px;font-size:13px;line-height:1.4;color:#e9edf2;display:none;pointer-events:none;text-align:left}#hp-sub b{color:#ffcf70;font-size:10px;letter-spacing:.22em;display:block}
  #code-ta{width:100%;height:90px;background:#0b0f14;color:#b9c2cd;border:1px solid rgba(255,255,255,.2);font:11px monospace;padding:6px;-webkit-user-select:text;user-select:text}
  `));
  const mk = (id, html) => { const d = el('div', { id: 'scr-' + id, class: 'screen scr-x' }, html); document.body.insertBefore(d, $('rot')); return d; };
  mk('opts', `<header class="ox-top"><h2>Settings</h2><button class="primary" data-go="back">Done</button></header><div id="ox-body"></div>`);
  mk('layout', `<div id="lay-bar"><button data-lay="minus">Smaller</button><button data-lay="plus">Bigger</button><button data-lay="reset">Reset</button><button class="primary" data-go="back">Done</button><span id="lay-note"></span></div><div id="lay-stage"></div>`).style.background = 'rgba(3,5,8,.6)';
  mk('map', `<div class="ox-top"><div><div class="kicker" id="map-k">MAP</div><div class="small" id="map-o" style="margin:0;color:#ffcf70"></div></div><div class="row" style="margin:0" id="map-lv"></div><button class="primary" data-go="back">Close</button></div><canvas id="map-cv" aria-label="Explored floor plan"></canvas><div id="map-key"><span id="map-notes"></span> <canvas data-map-symbol="player"></canvas>Wraith <canvas data-map-symbol="objective"></canvas>objective <span id="map-transit"></span> <span id="map-intel"></span></div>`);
  mk('career', `<div class="ox-top"><div><div class="kicker">PLAYER STATS</div></div><button class="primary" data-go="back">Done</button></div><div class="cr-grid" id="cr-body"></div><div class="ox-h" style="margin-top:16px">SAVE CODE</div><p style="max-width:none;margin:0 0 6px">Copy this code to move your progress to another device, or paste one here and press Import.</p><textarea aria-label="Save code" id="code-ta" spellcheck="false"></textarea><div class="row"><button data-code="export">Export</button><button data-code="import">Import</button><span class="small" role="status" id="code-msg" style="margin:0;align-self:center"></span></div>`);
  document.body.appendChild(el('div', { id: 'hp-sub', role: 'status', 'aria-atomic': 'true' }));
  // entry points on the existing screens
  { const ps = document.querySelectorAll('#scr-pause .row'); if (ps[3]) { ps[3].insertBefore(el('button', { 'data-go': 'checkpoint', id: 'ps-cp' }, 'Last checkpoint'), ps[3].firstChild); ps[0].appendChild(el('button', { 'data-go': 'map' }, 'Map')); ps[0].appendChild(el('button', { 'data-go': 'opts' }, 'Settings')); } }

  // ---------- apply ----------
  const svg = el('div', { style: 'position:absolute;width:0;height:0;overflow:hidden' }, `<svg xmlns="http://www.w3.org/2000/svg"><defs>
    <filter id="cb-deut" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0.35 0.65 0 0 0  -0.7 0.7 1 0 0  0 0 0 1 0"/></filter>
    <filter id="cb-prot" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.6 0.4 0 0 0  0 1 0 0 0  0.7 -0.7 1 0 0  0 0 0 1 0"/></filter>
    <filter id="cb-trit" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0.3 0 0  0 1 0.3 0 0  0 0 0.6 0 0  0 0 0 1 0"/></filter></defs></svg>`);
  document.body.appendChild(svg);
  HP.applyOpt = () => {
    AU.applyVol && AU.applyVol(); I.lefty = !!O.lefty; I.btnAlpha = O.btnAlpha; R.quality = O.quality !== 'low';
    const cv = $('game'); if (cv) cv.style.filter = O.cb === 'off' ? '' : `url(#cb-${O.cb})`;
    document.documentElement.style.setProperty('--tz', O.text);
    // Editor positions and pointer deltas use the same pixels as the game canvas.
    for (const s of document.querySelectorAll('.screen:not(#scr-layout)')) s.style.zoom = O.text === 1 ? '' : O.text;
    if (R.resize && $('game') && R.w) R.resize();
  };
  // HUD scale rides on the layout scale every screen already uses
  const layoutKey = (w, h) => w < h ? 'portraitLayout' : 'landscapeLayout';
  { const lay0 = I.layout; I.layout = (w, h, sc) => {
      const key = layoutKey(w, h);
      // Before orientation-specific layouts, one layout applied in both orientations.
      I.custom = O[key] === undefined ? O.layout : O[key];
      lay0(w, h, sc * (O.hudScale || 1));
      if (U.screen === 'layout') drawLayout();
    }; }
  { const sh0 = F.addShake; F.addShake = a => sh0(a * O.shake); const up0 = F.update; F.update = (dt, rdt) => { if (F.flash > O.flash) F.flash = O.flash; up0(dt, rdt); };
    const tx0 = F.text; F.text = (x, y, s, col, lvl, big) => { if (!O.dmgNum && /^\d+!?$/.test(String(s))) return; tx0(x, y, s, col, lvl, big); };
  }
  // haptics
  HP.buzz = (ms) => { if (!O.haptics) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
  { const PP = HP.Player.prototype, EP = HP.Enemy.prototype;
    const h0 = PP.hit; PP.hit = function (b, hx, hy) { const hp = this.hp; h0.call(this, b, hx, hy); if (this.hp < hp) HP.buzz(45); };
    const hm0 = PP.hurtMelee; PP.hurtMelee = function (d, a) { const hp = this.hp; hm0.call(this, d, a); if (this.hp < hp) HP.buzz(70); };
    const k0 = EP.kill; EP.kill = function (o) { const was = this.dead; k0.call(this, o); if (!was && this.dead) { HP.buzz(o && o.head ? [18, 30, 18] : 22); const C = HP.career(); C.kills++; if (o && o.head) C.heads++; if (o && o.takedown) C.takedowns++; const w = G.player && G.player.w; if (w && !(o && o.takedown)) C.wk[w.name] = (C.wk[w.name] || 0) + 1; } };
    const f0 = G.fire; G.fire = (owner, w, x, y, a, m) => { f0(owner, w, x, y, a, m); if (owner === G.player) HP.buzz(w.kind === 'shotgun' ? 26 : w.suppressed ? 6 : 12); }; }
  // aim assist strength: 0 = you turn him yourself, 2 = generous
  { const PP = HP.Player.prototype, pt0 = PP.pickTarget; PP.pickTarget = function (L) { if (O.aim <= 0 && !(I.mode === 'twin' && I.aim.active)) { const t = pt0.call(this, L); if (!t) return null; const a = Math.atan2(t.y - this.y, t.x - this.x); return Math.abs(HP.angDiff(this.ang, a)) < .22 ? t : null; } return pt0.call(this, L); }; }

  // ---------- settings screen ----------
  const ROWS = [
    ['h', 'AUDIO'], ['s', 'vMaster', 'Master volume', 0, 1], ['s', 'vMusic', 'Music', 0, 1], ['s', 'vSfx', 'Effects', 0, 1], ['s', 'vVoice', 'Voice', 0, 1], ['t', 'subs', 'Subtitles'],
    ['h', 'CONTROLS'], ['t','guidedHUD','Hide unused buttons'], ['t','quietView','Hide map and tips when safe'], ['c', 'mode', 'Touch aiming', [['hold', 'Aim pad only'], ['twin', 'Aim pad + free drag']]], ['t', 'lefty', 'Left-handed layout'], ['s', 'aim', 'Controller aim assist', 0, 2], ['s', 'hudScale', 'Control size', .7, 1.3], ['s', 'btnAlpha', 'Button visibility', .25, 1], ['t', 'haptics', 'Vibration'],
    ['h', 'DISPLAY'], ['s', 'shake', 'Screen shake', 0, 1], ['s', 'flash', 'Flash intensity', 0, 1], ['t', 'dmgNum', 'Damage numbers'], ['c', 'cb', 'Colour filter', [['off', 'Off'], ['deut', 'Deuteranopia'], ['prot', 'Protanopia'], ['trit', 'Tritanopia']]], ['s', 'text', 'Menu text size', .85, 1.3],
    ['h', 'PERFORMANCE'], ['c', 'quality', 'Quality', [['low', 'Low'], ['med', 'Medium'], ['high', 'High']]], ['c', 'fps', 'Frame rate', [[30, '30'], [60, '60']]],
  ];
  const categories = document.createElement('nav');
  categories.id='settings-pages';categories.setAttribute('aria-label','Settings categories');
  categories.innerHTML=['Controls','Sound','Display','Saves'].map(name=>'<button data-setting="'+name+'">'+name+'</button>').join('');
  $('ox-body').before(categories);
  let category='Controls';
  function showCategory(key) {
    category=key;
    for(const button of categories.children)button.setAttribute('aria-pressed',String(button.dataset.setting===key));
    const body=$('ox-body');
    for(const group of body.children)group.hidden=(group.dataset.category||'Saves')!==key;
    body.setAttribute('role','region');
    body.setAttribute('aria-label',key+' settings');
    body.scrollTop=0;
  }
  categories.onclick=e=>{if(e.target.dataset.setting)showCategory(e.target.dataset.setting);};
  // The shared menu handler owns these switches, including their saved values.
  const updateButtons = U.modeButtons;
  U.modeButtons = function() {
    updateButtons.apply(this,arguments);
    for (const [key,label,on] of [['snd','Sound',AU.on],['mus','Music',AU.musicOn],['tips','Tips',!U.tipsOff]]) {
      const b=$('ox-body').querySelector('[data-'+key+']');
      if (!b) continue;
      b.setAttribute('aria-label',label);
      b.setAttribute('aria-pressed',String(!!on));
      b.textContent=label+(on?' on':' off');
    }
  };
  function drawOpts() {
    const body = $('ox-body');
    body.replaceChildren();
    const shortcuts = {
      AUDIO: '<button data-snd>Sound</button><button data-mus>Music</button>',
      CONTROLS: '<button data-go="layout">Edit controls</button><button data-tips>Tips</button>',
      DISPLAY: '<button data-go="full">Full screen</button>',
    };
    let group;
    for (const [kind, key, name, limits, max] of ROWS) {
      if (kind === 'h') {
        group = el('section', {class: 'opt-group'}, `<h3>${key}</h3>`);
        group.dataset.category=({CONTROLS:'Controls',AUDIO:'Sound',DISPLAY:'Display',PERFORMANCE:'Display'})[key];
        body.appendChild(group);
        if (shortcuts[key]) group.insertAdjacentHTML('beforeend', `<div class="opt-shortcuts">${shortcuts[key]}</div>`);
        continue;
      }
      const id = 'opt-' + key;
      const row = el('div', {class: 'ox-r'}, `<label for="${id}">${name}</label>`);
      if (kind === 's') {
        row.classList.add('opt-slider');
        const slider = el('input', {id, type: 'range', min: limits, max, step: .05, value: O[key]});
        const value = el('output', {for: id, class: 'v'});
        const showValue = () => {
          value.textContent = Math.round(O[key] * 100) + '%';
          slider.setAttribute('aria-valuetext', value.textContent);
        };
        showValue();
        slider.oninput = () => {
          O[key] = +slider.value;
          showValue();
          saveOpt();
          if (key !== 'text') HP.applyOpt();
        };
        slider.onchange = () => {
          HP.applyOpt();
          if (key === 'text') slider.scrollIntoView({block:'nearest'});
        };
        row.append(slider, value);
      } else if (kind === 't') {
        const button = el('button', {id, 'aria-label': name});
        const sync = () => {
          button.setAttribute('aria-pressed', String(!!O[key]));
          button.textContent = O[key] ? 'On' : 'Off';
        };
        sync();
        button.onclick = () => { O[key] = !O[key]; saveOpt(); HP.applyOpt(); sync(); };
        row.appendChild(button);
      } else {
        const select = el('select', {id});
        for (const [value, caption] of limits) select.appendChild(el('option', {value}, caption));
        select.value = key === 'mode' ? (I.mode === 'twin' ? 'twin' : 'hold') : O[key];
        select.onchange = () => {
          const [value] = limits[select.selectedIndex];
          if (key === 'mode') { I.setMode(value); U.modeButtons(); } else O[key] = value;
          saveOpt(); HP.applyOpt();
        };
        row.appendChild(select);
      }
      group.appendChild(row);
    }
    body.insertAdjacentHTML('beforeend', '<div class="opt-career"><button data-go="career">Stats &amp; transfer saves</button></div>');
    HP.offlinePanel?.(body);
    showCategory(category);
    U.modeButtons();
  }
  // ---------- control layout editor ----------
  let laySel = null;
  function saveButton(b, x, y, radius) {
    const s = I.uiScale, W = R.w, H = R.h;
    x = HP.clamp(x, radius, W - radius);
    y = HP.clamp(y, radius, H - radius);
    const key = layoutKey(W, H);
    O[key] = { ...I.custom, [b.id]: { rx: (I.lefty ? x : W - x) / s, ry: (H - y) / s, r: radius / s } };
    saveOpt(); R.resize();
  }
  function selectLayoutButton(id) {
    laySel = id;
    for (const d of $('lay-stage').children) {
      const selected = d.dataset.control === id;
      d.classList.toggle('sel', selected);
      d.setAttribute('aria-pressed', String(selected));
    }
    for (const d of document.querySelectorAll('#lay-bar [data-lay="plus"], #lay-bar [data-lay="minus"]')) d.disabled = !id;
  }
  function drawLayout() {
    const st = $('lay-stage'), W = R.w, H = R.h;
    const focused = st.contains(document.activeElement) && document.activeElement.dataset.control;
    st.replaceChildren();
    $('lay-note').textContent = (W < H ? 'Portrait' : 'Landscape') + ' · Drag or use arrow keys to move.';
    const position = (d, x, y) => {
      d.style.left = (100 * x / W) + '%';
      d.style.top = (100 * y / H) + '%';
    };
    for (const b of I.buttons) {
      const d = el('button', { type: 'button', class: 'lb', 'data-control': b.id }, b.label);
      position(d, b.x, b.y);
      d.style.width = (200 * b.rr / W) + '%';
      d.style.height = (200 * b.rr / H) + '%';
      let drag = null;
      d.onclick = () => selectLayoutButton(b.id);
      d.setAttribute('aria-describedby','lay-note');
      d.onkeydown = e => {
        const step = e.shiftKey ? 10 : 2;
        const delta = {ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
        if (!delta || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        selectLayoutButton(b.id);
        saveButton(b,b.x+delta[0],b.y+delta[1],b.rr);
      };
      d.onpointerdown = e => {
        if (drag || e.button !== 0) return;
        selectLayoutButton(b.id);
        drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: b.x, y: b.y };
        d.setPointerCapture(e.pointerId); e.preventDefault();
      };
      d.onpointermove = e => {
        if (drag?.id !== e.pointerId) return;
        drag.x = HP.clamp(b.x + e.clientX - drag.startX, b.rr, W - b.rr);
        drag.y = HP.clamp(b.y + e.clientY - drag.startY, b.rr, H - b.rr);
        position(d, drag.x, drag.y);
      };
      d.onpointerup = e => {
        if (drag?.id !== e.pointerId) return;
        const { x, y } = drag; drag = null;
        if (x !== b.x || y !== b.y) saveButton(b, x, y, b.rr);
      };
      d.onpointercancel = () => { drag = null; position(d, b.x, b.y); };
      st.appendChild(d);
    }
    selectLayoutButton(laySel);
    if (focused) st.querySelector('[data-control="'+focused+'"]')?.focus({preventScroll:true});
  }
  // ---------- gamepad ----------
  const GP = { 0: 'action', 1: 'roll', 2: 'reload', 3: 'swap', 4: 'cover', 5: 'melee', 6: 'util', 7: 'fire', 8: 'utilsel', 9: 'pause', 10: 'sprint', 11: 'focus', 12: 'nv', 13: 'stance', 14: 'torch', 15: 'laser' }, gpHeld = {};
  { const up0 = I.update; I.update = dt => {
      up0(dt); let pad = null; try { for (const g of (navigator.getGamepads ? navigator.getGamepads() : [])) if (g && g.connected) { pad = g; break; } } catch (e) { }
      if (!pad) { if (I.padOn) { I.padOn = false; I.move.x = I.move.y = I.move.mag = 0; I.aim.active = false; } return; }
      const dz = v => Math.abs(v) < .18 ? 0 : v, lx = dz(pad.axes[0] || 0), ly = dz(pad.axes[1] || 0), rx = dz(pad.axes[2] || 0), ry = dz(pad.axes[3] || 0), lm = Math.min(1, Math.hypot(lx, ly)), rm = Math.min(1, Math.hypot(rx, ry));
      if (lm || rm > .3 || pad.buttons.some(b => b.pressed || b.value > .45)) { I.useManualFire(); I.desktop = I.mouse.used = false; }
      if (lm > 0 || I.padMove) { I.move.x = lx; I.move.y = ly; I.move.mag = lm; I.padMove = lm > 0; I.padOn = true; }
      if (rm > .3) { I.aim.x = rx / rm; I.aim.y = ry / rm; I.aim.mag = rm; I.aim.active = true; I.padAim = true; I.padOn = true; } else if (I.padAim) { I.padAim = false; I.aim.active = false; I.aim.mag = 0; }
      for (const k in GP) { const b = pad.buttons[k], on = !!(b && (b.pressed || b.value > .45)), id = GP[k]; if (on && !gpHeld[k]) { gpHeld[k] = true; I.padOn = true; if (!I.held[id]) { I.pressed[id] = true; I.holdTime[id] = 0; } I.held[id] = (I.held[id] || 0) + 1; } else if (!on && gpHeld[k]) { gpHeld[k] = false; I.held[id] = Math.max(0, (I.held[id] || 1) - 1); if (!I.held[id]) I.released[id] = true; } }
    }; }
  // ---------- full map ----------
  let mapLv = 0;
  function drawMap() {
    const p = G.player; if (!p) return;
    const m = G.mission, L = G.levels[mapLv], cv = $('map-cv'), T = HP.T, plan = HP.cartography;
    const name = lv => plan.floorName(m, lv), current = G.objective();
    $('map-k').textContent = 'MAP · ' + name(mapLv);
    $('map-o').textContent = current ? current.text + (current.level != null && current.level !== mapLv ? ' · ' + name(current.level) : '') : '';
    const lv = $('map-lv'); lv.replaceChildren();
    if (G.levels.length > 1) G.levels.forEach((_, i) => {
      const b = el('button', { 'aria-pressed': String(i === mapLv), class: i === mapLv ? 'sel' : '' }, name(i));
      b.onclick = e => { e.stopPropagation(); mapLv = i; drawMap(); }; lv.appendChild(b);
    });
    const screen = $('scr-map'), top = screen.querySelector('.ox-top'), style = getComputedStyle(screen);
    const links = plan.links(m, mapLv);
    const seen = q => L.seen[Math.floor(q.y / T) * L.w + Math.floor(q.x / T)];
    const exploredLinks = links.filter(seen);
    const transitNames = { up: 'stairs up', down: 'stairs down', both: 'stairs up/down', passage: 'passage' };
    $('map-transit').innerHTML = [...new Set(exploredLinks.map(q => q.kind))].map(kind =>
      '<canvas data-map-symbol="' + kind + '"></canvas>' + transitNames[kind]).join(' ');
    const devices = G.stats.intel > 0 ? [
      ['breaker', 'breaker', G.power.boxes],
      ['generator', 'generator', G.power.gen ? [G.power.gen] : []],
      ['switch', 'light switch', G.roomSwitches],
      ['panel', 'alarm panel', G.panels],
    ].map(([kind, label, all]) => ({kind, label, sites: all.filter(d => d.level === mapLv)}))
      .filter(group => group.sites.length) : [];
    $('map-intel').innerHTML = devices.map(({kind, label}) =>
      '<canvas data-map-symbol="' + kind + '"></canvas>' + label).join(' ');
    $('map-notes').textContent = G.notes ? 'Tap to mark up to 3 waypoints per floor' : '';
    plan.legend($('map-key'));
    const maxW = screen.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 4;
    const maxH = Math.max(100, innerHeight - top.getBoundingClientRect().bottom - $('map-key').offsetHeight - parseFloat(style.paddingBottom) - 14);
    const k = Math.min(maxW / L.w, maxH / L.h), dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = L.w * k, height = L.h * k;
    cv.style.width = width + 'px'; cv.style.height = height + 'px';
    cv.width = Math.round(width * dpr); cv.height = Math.round(height * dpr);
    const c = cv.getContext('2d'); c.setTransform(cv.width / width, 0, 0, cv.height / height, 0, 0);
    c.fillStyle = '#091119'; c.fillRect(0, 0, width, height);
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      if (!L.seen[y * L.w + x]) continue;
      const tile = L.P(x, y); if (tile.void) continue;
      c.fillStyle = plan.ink(tile); c.fillRect(x * k, y * k, k + .3, k + .3);
    }
    const dot = (x, y, col, r) => { c.fillStyle = col; c.beginPath(); c.arc(x / T * k, y / T * k, r, 0, 7); c.fill(); };
    const mark = (kind, q, size, angle) => plan.glyph(c, kind, q.x / T * k, q.y / T * k, size, angle);
    for (const {kind, sites} of devices) for (const site of sites) {
      mark(kind, site, HP.clamp(k * 1.6, 11, 15));
    }
    for (const q of exploredLinks) mark(q.kind, q, Math.max(12, k * 1.8));
    for (const o of m.objectives) {
      if (o.level !== mapLv || o.x == null || current === o) continue;
      dot(o.x, o.y, G.obj[o.id].done ? '#49665b' : '#a79369', Math.max(2, k * .45));
    }
    const markers = (G.mission.bonus || []).filter(b => b.reward && !G.obj[b.id]?.done).concat(G.objective()?.alt || []);
    for (const b of markers) {
      if (b.x == null || b.level !== mapLv) continue;
      const mx = b.x / T * k, my = b.y / T * k;
      dot(b.x, b.y, b.reward ? '#8fd0ff' : '#ffcf70', k * .75);
      c.font = 'bold 10px system-ui'; c.fillStyle = 'white'; c.strokeStyle = '#081017'; c.lineWidth = 3;
      const tx = HP.clamp(mx + k, 2, width - c.measureText(b.label).width - 2), ty = Math.max(12, my - 3);
      c.strokeText(b.label, tx, ty); c.fillText(b.label, tx, ty);
    }
    for (const e of G.enemies) { if (e.dead || e.level !== mapLv || !(e.shownA > .3 || e.marked || G.intelT > 0)) continue; dot(e.x, e.y, e.state === 'combat' ? '#ff4a3a' : '#e8eef5', k * .42); }
    if (G.hides) for (const h of G.hides) if (h.level === mapLv && L.seen[Math.floor(h.y / T) * L.w + Math.floor(h.x / T)]) { c.fillStyle = '#4a7f9c'; c.fillRect(h.x / T * k - k * .3, h.y / T * k - k * .3, k * .6, k * .6); }
    if (current && current.level === mapLv && Number.isFinite(current.x + current.y)) {
      const mx = current.x / T * k, my = current.y / T * k;
      c.strokeStyle = '#ffd276'; c.lineWidth = 1.3; c.beginPath(); c.arc(mx, my, 9, 0, HP.TAU); c.stroke();
      mark(current.kind === 'zone' ? 'exit' : 'objective', current, 16);
    }
    HP.secroom?.mapMark?.(c, mapLv, k, width, L);
    if (p.level === mapLv) mark('player', p, 18, p.ang);
    HP.waypoints.editor(cv,m,mapLv,L.w,L.h,true,drawMap);
    if (lv.scrollWidth > lv.clientWidth) lv.querySelector('.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  window.addEventListener('resize', () => { if (U.screen === 'map') drawMap(); });
  // ---------- career ----------
  HP.career = () => { const P = HP.profile; return P.career || (P.career = { kills: 0, heads: 0, takedowns: 0, shots: 0, hits: 0, time: 0, runs: 0, wins: 0, deaths: 0, ghost: 0, gold: 0, wk: {} }); };
  { const r0 = U.results; U.results = (win) => { const C = HP.career(), S = G.stats; C.runs++; if (win) C.wins++; else C.deaths++; C.shots += S.shots || 0; C.hits += S.hits || 0; C.time += S.time || G.time || 0; if (win && (G.rt?.settlement ? G.rt.settlement.key === 'ghost' : !S.spotted)) C.ghost++; HP.save('resume', null); r0(win); HP.saveProfile(); }; }
  function drawCareer() {
    const C = HP.career(), P = HP.profile, fav = Object.keys(C.wk).sort((a, b) => C.wk[b] - C.wk[a])[0], tm = Math.floor(C.time / 60);
    const rows = [['Level', P.level], ['Contracts run', C.runs], ['Completed', C.wins], ['Ghost finishes', C.ghost], ['Kills', C.kills], ['Headshots', C.heads], ['Takedowns', C.takedowns], ['Accuracy', C.shots ? Math.round(C.hits / C.shots * 100) + '%' : '-'], ['Favourite weapon', fav || '-'], ['Time in the field', (tm >= 60 ? Math.floor(tm / 60) + 'h ' : '') + (tm % 60) + 'm'], ['Deaths', C.deaths], ['Gold on hand', P.gold]];
    $('cr-body').innerHTML = rows.map(r => `<div class="cr-c"><em>${r[0]}</em><b style="${String(r[1]).length > 9 ? 'font-size:13px' : ''}">${r[1]}</b></div>`).join(''); $('code-ta').value = ''; $('code-msg').textContent = '';
  }
  const saveKeys = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('hp_') === 0) o[k] = localStorage.getItem(k); } return o; };
  document.body.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.code === 'export') { HP.saveProfile(); const s = 'HP1.' + btoa(unescape(encodeURIComponent(JSON.stringify(saveKeys())))); $('code-ta').value = s; $('code-ta').select(); try { navigator.clipboard && navigator.clipboard.writeText(s); } catch (er) { } $('code-msg').textContent = 'Copied. Keep it somewhere safe.'; }
    if(b.dataset.code==='import'){
      try {
        const entry=HP.careers.importCode($('code-ta').value.trim());
        $('code-msg').textContent=entry.name+' saved separately. Select it under Saved games on the title screen.';
        $('code-ta').value='';
      }catch(e){$('code-msg').textContent='Import failed. Verify the code and available storage. Your active career is unchanged.';}
    }
    if (b.dataset.lay === 'reset') {
      O[layoutKey(R.w, R.h)] = null; laySel = null; saveOpt(); R.resize();
    } else if (b.dataset.lay && laySel) {
      const control = I.buttons.find(q => q.id === laySel);
      const radius = HP.clamp(control.rr * (b.dataset.lay === 'plus' ? 1.1 : .9), 22, 72 * I.uiScale);
      saveButton(control, control.x, control.y, radius);
    }
  });
  // ---------- navigation ----------
  const stack = [];
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.repeat ||
        !['opts','layout','career'].includes(U.screen) || document.querySelector('dialog[open],#cs.on')) return;
    if (e.target.matches?.('select') && CSS.supports('selector(:open)') && e.target.matches(':open')) return;
    e.preventDefault(); e.stopPropagation();
    HP.go('back');
  });
  { const go0 = HP.go; HP.go = (w) => {
      if (w === 'opts' || w === 'layout' || w === 'map' || w === 'career') { if (U.screen !== w) stack.push(U.screen); if (w === 'map' && U.screen === 'play') HP.pause(); U.hintOnUse(w); U.show(w); if (w === 'opts') { category='Controls';drawOpts(); $('ox-body').scrollTop = 0; } else if (w === 'layout') drawLayout(); else if (w === 'career') drawCareer(); else { mapLv = G.player ? G.player.level : 0; drawMap(); } return; }
      if (w === 'back') { const s = stack.pop() || 'title'; if (s === 'play') { go0('resume'); return; } U.show(s); if (s === 'opts') drawOpts(); return; }
      if (w === 'continue') { const sv = HP.load('resume', null); if (!sv || !HP.missions[sv.mission]) return; HP.profile.mission = sv.mission; G.cp = sv.cp; go0('checkpoint'); return; }
      if (w === 'full') { go0(w); return; }
      stack.length = 0; go0(w); if (w === 'title') refreshTitle();
    }; }
  const refreshTitle = () => {
    const saved = HP.load('resume', null);
    const mission = saved && HP.missions[saved.mission];
    const resume = $('tt-cont');
    resume.hidden = !mission;
    resume.querySelector('small').textContent = mission ? mission.name : '';
    document.querySelector('#scr-title [data-go="brief"]').hidden=!!mission;
  };
  { const sh0 = U.show; U.show = (n) => { sh0(n); if (n === 'title') refreshTitle(); if (n === 'pause') { const b = $('ps-cp'); if (b) b.style.display = G.cp ? '' : 'none'; } }; }
  // the last checkpoint is written to storage, so a closed tab is not a lost contract
  let lastCp = null;
  { const us0 = G.updateSecurity; G.updateSecurity = (dt) => { us0(dt); if (G.cp !== lastCp) { lastCp = G.cp; if (G.cp && !G.raid) { try { HP.save('resume', { mission: G.mission.id, cp: JSON.parse(JSON.stringify(G.cp)) }); } catch (e) { } } } };
    const st0 = G.start; G.start = (m) => { st0(m); lastCp = G.cp; }; }
  // subtitles: one line at a time, with the speaker's name
  let subT = null; HP.sub = (who, text, dur) => { const d = $('hp-sub'); if (!O.subs) return; const face = { JUNO: 'juno', VANE: 'vane', 'THE SURGEON': 'surgeon', KESSLER: 'boss' }[String(who).toUpperCase()];
    d.replaceChildren();
    if (/^(JUNO|IDA|IDA BELL|WRAITH)$/i.test(who)){
        const avatar=document.createElement('i');avatar.className='cast';
        avatar.style.backgroundPosition=/^IDA/i.test(who)?'100% 0':/^WRAITH/i.test(who)?'0 100%':'0 0';
        d.append(avatar);
      } else if (face) { const im = document.createElement('img'); im.src = 'assets/img/port_' + face + '.webp'; im.alt = ''; im.style.cssText = 'float:left;width:28px;height:28px;object-fit:cover;margin-right:8px'; d.appendChild(im); }
    if (who) { const name = document.createElement('b'); name.textContent = who; d.appendChild(name); }
    d.appendChild(document.createTextNode(text)); d.style.display = 'block'; clearTimeout(subT); subT = setTimeout(() => { d.style.display = 'none'; }, (dur || Math.max(2.4, text.length * .06)) * 1000); };
  HP.applyOpt();
})();
