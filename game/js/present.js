// Presentation: menu identity (stylesheet + DOM enhancement), safehouse hero panel, weapon preview, wardrobe (suits and tracer skins)
'use strict';
(function () {
  const U = HP.ui, G = HP.game, F = HP.fx, A = HP.anim, AU = HP.audio, P = HP.profile, PP = HP.Player.prototype;
  const $ = id => document.getElementById(id), qs = (s, r) => (r || document).querySelector(s), qa = (s, r) => Array.from((r || document).querySelectorAll(s));
  const el = (tag, attrs, html) => { const e = document.createElement(tag); for (const k in (attrs || {})) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; };
  const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // =====================================================================================================
  // COSMETICS: data + profile
  // =====================================================================================================
  // Suits recolour the hero sprite. `tint` multiplies the pixel's own luminance per channel, `gain` scales it; no suit adds light of its own.
  HP.SUITS = {
    ember: { name:'Ember',cost:0,sw:'#913f30',tint:[1.58,.72,.62],gain:1.16,req:'medals',desc:'Earn three mission medals in Expert challenges.' },
    tide: { name: 'Harbor Blue', cost: 0, sw: '#285968', tint: [.57, 1.22, 1.45], gain: 1.08, req: 'letters', desc: 'Bring three letters home to unlock Rosa’s winter coat.' },
    charcoal: { name: 'Charcoal', cost: 0, sw: '#2c2f36', desc: 'Close-cut charcoal field suit with a low-profile harness.' },
    midnight: { name: 'Midnight Blue', cost: 300, sw: '#1d2a48', tint: [.68, .86, 1.4], gain: 1.04, desc: 'Reads black until a lamp finds it.' },
    olive: { name: 'Olive Field', cost: 400, sw: '#343a22', tint: [.92, 1.02, .66], gain: 1, desc: 'Waxed cotton. Made for hedges and long waits.' },
    oxblood: { name: 'Oxblood', cost: 500, sw: '#47191c', tint: [1.34, .7, .72], gain: .98, desc: 'A dark red that hides what lands on it.' },
    pinstripe: { name: 'Pinstripe Grey', cost: 800, sw: '#4a4d55', stripe: 1, tint: [1.04, 1.06, 1.12], gain: 1.2, req: 'audit', desc: 'Banker\'s cloth. Worn to the audit, kept after.' },
    bone: { name: 'Bone Dinner Jacket', cost: 1500, sw: '#6e6757', tint: [1.3, 1.22, 1], gain: 1.1, req: 'villa', desc: 'Ivory gone grey in the dark. For houses with staff.' },
  };
  // Skins set the colour of a weapon's tracer and muzzle flash, and put a small tag beside its name. Nothing else changes.
  HP.SKINS = {
    ember: { name: 'Ember', cost: 300, col: '255,140,64', desc: 'Deep orange tracer and flash.' },
    frost: { name: 'Frost', cost: 400, col: '150,214,255', desc: 'Pale blue tracer and flash.' },
    viper: { name: 'Viper', cost: 400, col: '136,255,150', desc: 'Green tracer and flash.' },
    royal: { name: 'Royal', cost: 600, col: '196,150,255', desc: 'Violet tracer and flash.' },
    rose: { name: 'Rose', cost: 800, col: '255,150,176', desc: 'Rose tracer and flash.' },
    whiteout: { name: 'Whiteout', cost: 1000, col: '236,244,255', desc: 'Cold white tracer and flash.' },
  };
  if (!P.cos || typeof P.cos !== 'object') P.cos = {}; { const c = P.cos; if (!c.owned) c.owned = {}; if (!c.skins) c.skins = {}; c.owned.charcoal = 1; if (!HP.SUITS[c.suit] || !c.owned[c.suit]) c.suit = 'charcoal'; for (const k in c.skins) if (!HP.SKINS[c.skins[k]]) delete c.skins[k]; }
  const cos = () => HP.profile.cos, suitNow = () => { const s = HP.SUITS[cos().suit]; return s && s.tint ? cos().suit : null; };
  const cleared = id => id==='medals'?!!P.cos.owned.ember:id==='letters' ? !!P.cos.owned.tide : !!(HP.profile.cleared || {})[id], misName = id => id==='medals'?'3 mission medals':id==='letters'?'3 letters':(HP.missions[id] || {}).name || id;
  // the skin a weapon wears: stash entries may carry one (meta copies it to w.skin), otherwise the wardrobe's choice for that weapon model
  const skinId = w => w ? ((w.skin && HP.SKINS[w.skin] ? w.skin : null) || cos().skins[w.id] || null) : null;
  const dress = w => { if (!w) return w; const id = skinId(w), k = HP.SKINS[id]; if (k) { w.skin = id; w.tcol = k.col; } else if (w.tcol) { delete w.tcol; } return w; };
  HP.skinOf = w => HP.SKINS[skinId(w)] || null;

  // ---------- suit recolour: each hero atlas is recoloured once per suit and swapped in while the hero is being drawn ----------
  const suitCache = {}; let suitOn = null; HP.suitLum = {};
  function recolour(im, sid) {
    const s = HP.SUITS[sid], cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d', { willReadFrequently: true }); if (im.view) x.drawImage(im.src, im.x, im.y, im.width, im.height, 0, 0, im.width, im.height); else x.drawImage(im, 0, 0);
    let d; try { d = x.getImageData(0, 0, cv.width, cv.height); } catch (e) { return null; }
    const a = d.data, tr = s.tint[0], tg = s.tint[1], tb = s.tint[2], g = s.gain || 1; let l0 = 0, l1 = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue; const r = a[i], gg = a[i + 1], b = a[i + 2], L = .3 * r + .59 * gg + .11 * b; l0 += L;
      // goggle lenses stay green
      if (gg > 90 && gg > r * 1.25 && gg > b * 1.05) { l1 += L; continue; }
      let k = L * g; if (s.stripe) k *= ((i >> 2) % cv.width + (((i >> 2) / cv.width) | 0)) % 5 === 0 ? 1.16 : .97;
      // the darkest pixels (hair, gun, deep folds) keep most of their own colour, so it is the cloth that changes
      const m = Math.max(.3, Math.min(.92, (L - 30) / 45)), n = 1 - m, nr = Math.min(255, r * n + k * tr * m), ng = Math.min(255, gg * n + k * tg * m), nb = Math.min(255, b * n + k * tb * m); a[i] = nr; a[i + 1] = ng; a[i + 2] = nb; l1 += .3 * nr + .59 * ng + .11 * nb;
    }
    x.putImageData(d, 0, 0); cv.ok = true; cv.lum = l0 ? l1 / l0 : 1; return cv;
  }
  function suited(id, im, sid) { const c = suitCache[sid] || (suitCache[sid] = {}); if (c[id] === undefined) { c[id] = recolour(im, sid); if (c[id] && HP.suitLum[sid] == null) HP.suitLum[sid] = +c[id].lum.toFixed(3); } return c[id]; }
  { const d0 = A.draw; A.draw = (c, ch, k, f, ang, x, y, o) => {
      if (suitOn && ch === 'hero') { const id = 'hero_' + k, im = A.img[id]; if (im && im.ok && im.width) { const t = suited(id, im, suitOn); if (t) { A.img[id] = t; try { return d0(c, ch, k, f, ang, x, y, o); } finally { A.img[id] = im; } } } }
      return d0(c, ch, k, f, ang, x, y, o);
    }; }
  // Keep small-screen silhouettes and all attached gear together. This is
  // visual only and never changes the collision radius or the camera.
  for(const proto of [PP,HP.Enemy.prototype]){
    const draw=proto.draw;
    proto.draw=function(c){
      const hero=proto===PP, scale=1.06+(hero ? .09 : .05)*HP.clamp((1.45-HP.render.cam.zoom)/.5,0,1);
      if(hero)suitOn=suitNow();
      c.save();c.translate(this.x,this.y);c.scale(scale,scale);c.translate(-this.x,-this.y);
      try{return draw.call(this,c);}
      finally{c.restore();if(hero)suitOn=null;}
    };
  }
  // brightness of a suit against the default, measured on one atlas (for the wardrobe test)
  HP.suitTest = (sid) => { const im = A.img.hero_u_pistol_low; if (!im || !im.ok || !HP.SUITS[sid] || !HP.SUITS[sid].tint) return 1; const c = recolour(im, sid); return c ? +c.lum.toFixed(3) : null; };

  // ---------- weapon skins: tracer + flash colour ----------
  { const lw0 = HP.loadoutWeapons; HP.loadoutWeapons = () => { const a = lw0(); for (const w of a) dress(w); return a; }; }
  { const f0 = G.fire; G.fire = (owner, w, x, y, a, m) => { if (owner === G.player) dress(w); return f0(owner, w, x, y, a, m); }; }
  { const m0 = F.muzzle; F.muzzle = (x, y, ang, level, w) => {
      const k = w && w.tcol && HP.SKINS[w.skin]; if (!k) return m0(x, y, ang, level, w); const nf = F.flashes.length, np = F.parts.length; m0(x, y, ang, level, w);
      for (let i = nf; i < F.flashes.length; i++) F.flashes[i].col = k.col;
      for (let i = np; i < F.parts.length; i++) { const q = F.parts[i]; if (q.kind === 'spark' || (q.kind === 'glow' && q.pass === 'L')) q.color = k.col; }
    }; }
  // the DEAD EYE shot draws its own tracer
  { const t0 = F.tracer; F.tracer = function (x0, y0, x1, y1, level, color, w) { if (color === '255,240,210' && G.player && G.player.w && G.player.w.tcol) color = G.player.w.tcol; return t0.apply(F, [x0, y0, x1, y1, level, color, w].concat([].slice.call(arguments, 7))); }; }
  // HUD: a small colour tag beside the weapon's name plate
  { const d0 = U.draw; U.draw = function (c, W, H, rdt) { const r = d0.apply(U, arguments); const p = G.player, w = p && p.w, k = w && w.tcol && HP.SKINS[w.skin]; if (k && U.wpR && U.screen === 'play') { const s = HP.input.uiScale || 1, wy = U.wpR[1] + 26 * s; c.save(); c.font = `800 ${10 * s}px system-ui,-apple-system,Segoe UI,sans-serif`; const tw = c.measureText(w.name.toUpperCase()).width, x = U.weaponX - tw - 15 * s; c.fillStyle = `rgb(${k.col})`; c.fillRect(x, wy - 7.5 * s, 9 * s, 7 * s); c.restore(); U.skinTag = [x, wy - 7.5 * s, k.col]; } else U.skinTag = null; return r; }; }

  // =====================================================================================================
  // STYLESHEET: one language for every menu
  // =====================================================================================================
  document.head.appendChild(el('style', { id: 'pz-style' }, `
  :root{--pz-cond:"Bahnschrift","DIN Condensed","Roboto Condensed","Arial Narrow",system-ui,sans-serif;--pz-ink:#e8ecf1;--pz-dim:#8b96a3;--pz-line:rgba(255,255,255,.11);--pz-amber:#ffb454;--pz-green:#58ff86;--pz-blue:#8fd0ff;--pz-panel:rgba(9,12,17,.8)}
  body:has(#scr-play.on) #game{cursor:crosshair}
  /* type and buttons */
  h1,h2,.kicker,.small,.sf-h,.ox-h,button{font-family:var(--pz-cond);font-stretch:86%}
  h1{font-weight:700;letter-spacing:.07em;font-size:clamp(44px,15vh,104px);line-height:.86}
  h1 span{font-size:max(11px,.15em);letter-spacing:.46em;margin-top:1em}
  h2{font-weight:700;letter-spacing:.08em;font-size:clamp(26px,8.5vh,50px);line-height:1}
  .kicker{font-size:11.5px;letter-spacing:.3em;color:var(--pz-amber);display:flex;align-items:center;gap:10px}
  .kicker::before{content:"";flex:0 0 22px;height:2px;background:currentColor}
  .small{font-size:11px;letter-spacing:.18em}
  p{font-size:13px;line-height:1.5}
  button{font-weight:700;letter-spacing:.14em;font-size:12.5px;color:var(--pz-ink);border:1px solid rgba(255,255,255,.2);background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.02));transition:background-color .15s,border-color .15s,color .15s,transform .12s,opacity .15s}
  button:hover{border-color:rgba(255,255,255,.5);background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,.05))}
  button:active{transform:scale(.97)}
  button:focus-visible{outline:2px solid var(--pz-amber);outline-offset:2px}
  button.primary{background:#e9edf2;color:#05070a;border-color:#e9edf2;clip-path:polygon(0 0,calc(100% - 9px) 0,100% 9px,100% 100%,9px 100%,0 calc(100% - 9px))}
  button.primary:hover{background:#fff}
  button.sel{border-color:var(--pz-green);color:var(--pz-green);background:rgba(88,255,134,.07)}
  button:disabled{opacity:.3;cursor:default;transform:none}
  .row{gap:8px}
  /* screens: enter transition, and centring that still scrolls when the content is taller than the phone */
  @keyframes pzIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  @keyframes pzTab{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:none}}
  .screen.pz-enter{animation:pzIn .2s ease-out}
  #sf-body.pz-tabin{animation:pzTab .18s ease-out}
  #scr-title,#scr-pause,#scr-result{justify-content:flex-start}
  #scr-title>.kicker,#scr-pause>.kicker:first-child,#scr-result>.kicker:first-child{margin-top:auto}
  #scr-title>:last-child,#scr-pause>:last-child,#scr-result>:last-child{margin-bottom:auto}
  /* title */
  #scr-title{padding-left:max(38px,env(safe-area-inset-left))}
  #scr-title .bg::after{background:linear-gradient(90deg,rgba(3,5,8,.95) 0%,rgba(3,5,8,.8) 38%,rgba(3,5,8,.18) 100%),linear-gradient(0deg,rgba(3,5,8,.7),transparent 40%)}
  #scr-title::before{content:"";position:absolute;left:19px;top:12%;bottom:12%;width:1px;background:linear-gradient(transparent,rgba(255,255,255,.4) 20%,rgba(255,255,255,.4) 80%,transparent)}
  @media (orientation: portrait) {
    #scr-title {padding-left:max(22px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
    #scr-title h1 {font-size:clamp(38px,13vw,82px)}
    #scr-title::before {left:10px}
  }
  #scr-title .row{margin-top:12px}
  #scr-title .row:first-of-type{margin-top:18px}
  #scr-title button.primary{padding:14px 34px;font-size:15px}
  #scr-title .row~.row button{font-size:11.5px;padding:8px 13px;background:rgba(5,7,10,.5);border-color:rgba(255,255,255,.15);color:#c3ccd6}
  #scr-title .row~.row button.sel{border-color:var(--pz-green);color:var(--pz-green)}
  /* brief: file on the left, objectives on the right */
  #scr-brief.on{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);grid-template-rows:auto minmax(0,1fr) auto;gap:10px clamp(16px,3vw,38px);align-items:stretch;justify-items:stretch;overflow:hidden}
  #scr-brief .bg::after{background:linear-gradient(90deg,rgba(3,7,11,.94),rgba(4,8,12,.84) 48%,rgba(4,8,12,.46))}
  .brief-heading{grid-area:1/1;align-self:end}
  #br-act{line-height:1.4;margin-bottom:5px;letter-spacing:.2em}
  #br-name{margin:0;font-size:clamp(25px,7.5vh,50px);text-wrap:balance}
  .brief-copy{grid-area:2/1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding-right:8px;scrollbar-width:thin;scrollbar-color:#475462 transparent}
  #br-text{margin:0 0 12px;max-width:54ch;color:#d7dfe3}
  #br-load{clear:both;color:#b7c5ce;border-left:2px solid #729c95;padding:2px 0 2px 10px;line-height:1.5}
  .brief-controls{font-size:12px;line-height:1.5;color:#bccbd2;max-width:60ch}
  .brief-controls summary{display:list-item;width:fit-content;cursor:pointer;color:#dce6ed;font-weight:650;padding:10px 2px}
  .brief-controls summary:focus-visible{outline:2px solid #ffcf70;outline-offset:2px}
  .brief-controls p{margin:0 0 7px;color:inherit;font-size:inherit}
  #scr-brief>.row{grid-area:3/1;align-self:end;align-items:stretch;gap:5px;margin:0;border-top:1px solid #45515a;padding-top:8px}
  #scr-brief>.row button{padding:6px 10px;font-size:11px;letter-spacing:.09em}
  #scr-brief>.row button.primary{padding-inline:15px}
  #scr-brief #br-obj{grid-area:1/2/4/3;min-height:0;max-height:none;align-self:stretch;margin:0;padding:12px 14px;background:linear-gradient(155deg,rgba(18,29,36,.96),rgba(6,12,17,.91));border:1px solid #344650;border-top:2px solid var(--pz-amber);font-size:13px;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#58646d transparent}
  #br-obj::before{content:"OBJECTIVES";display:block;font-family:var(--pz-cond);font-stretch:86%;font-weight:700;font-size:11px;letter-spacing:.3em;color:var(--pz-dim);margin-bottom:6px}
  #br-obj li{padding:3px 0 3px 20px;color:#e3e8ee}
  #br-obj li::before{top:8px;width:7px;height:7px;background:none;border:1.5px solid #e9edf2}
  #br-obj li.bonus{color:#d2b06a}
  #br-obj li.bonus::before{background:none;border-color:var(--pz-amber);transform:rotate(45deg)}
  #br-obj li:not(.bonus)+li.bonus{margin-top:7px;padding-top:9px;border-top:1px solid var(--pz-line)}
  #br-obj li:not(.bonus)+li.bonus::before{top:14px}
  /* Compose the original key art around the title and keep the face in frame. */
  #scr-title .bg{background-image:none;background-color:#080d11;overflow:hidden}
  #scr-title .bg::before{content:"";position:absolute;inset:0;background:url(assets/img/c_keyart.jpg) center 12% / cover no-repeat;transform:scaleX(-1)}
  #scr-title .bg::after{background:linear-gradient(90deg,rgba(5,9,13,.94),rgba(6,10,13,.78) 33%,rgba(7,10,12,.12) 66%),linear-gradient(0deg,rgba(2,5,8,.7),transparent 35%)}
  #scr-title h1{font-size:clamp(50px,16vh,120px);letter-spacing:.035em;line-height:.85}
  #scr-title h1 span{letter-spacing:.28em;color:#b9c6be}
  #scr-title .small{color:#aab7c3}
  [data-train].sf-card{padding:12px 14px;display:flex;flex-direction:column;align-items:flex-start;gap:6px;border:1px solid #344553;border-top:2px solid #658997;background:linear-gradient(145deg,#19252d,#0b1117 68%)}
  [data-train].sf-card b{color:#edf0ec;letter-spacing:.035em}
  [data-train].sf-card em{font:normal 12px/1.45 system-ui,sans-serif;color:#bac7d1;letter-spacing:0;text-transform:none}
  [data-train].sf-card i{margin-top:auto}
  [data-train="range"].sf-card{border-top-color:#bb935c}
  @media(max-width:640px){
    #scr-title{justify-content:flex-end}
    #scr-title h1{font-size:clamp(48px,16vw,84px)}
    #scr-title>.kicker{margin-top:auto}
    #scr-title>:last-child{margin-bottom:3vh}
    #scr-title .bg::before{background-position:40% top}
    #scr-title .bg::after{background:linear-gradient(0deg,#070c10 0%,rgba(5,9,13,.91) 31%,rgba(6,10,14,.65) 54%,transparent 84%)}
    #scr-brief.on{display:flex;align-items:stretch;justify-content:flex-start;gap:6px;overflow-y:auto;touch-action:pan-y}
    #scr-brief .bg{position:fixed}
    #scr-brief>:not(.bg){flex:none}
    #scr-brief #br-obj{order:2;align-self:stretch;max-height:none;overflow:visible;margin-top:6px}
    #scr-brief .row{margin-top:4px}
    .brief-copy{overflow:visible;padding:0;margin:6px 0;overscroll-behavior:auto}
    .brief-heading{align-self:stretch}
    #scr-brief .row{align-self:stretch}
  }
  /* pause and debrief */
  #scr-pause,#scr-result{background:radial-gradient(ellipse at 50% 45%,rgba(3,5,8,.74),rgba(3,5,8,.95))}
  #scr-pause .kicker,#scr-result .kicker{justify-content:center}
  #scr-pause .kicker::after,#scr-result .kicker::after{content:"";flex:0 0 22px;height:2px;background:currentColor}
  #scr-pause .row{margin-top:9px}
  #scr-pause h2{margin-bottom:6px;text-transform:uppercase}
  #scr-pause #pz-rt{overflow:auto;flex:0 0 auto;max-height:24vh;border-block:1px solid #34444d;background:rgba(12,21,27,.83);padding:7px 14px;touch-action:pan-y;scrollbar-width:thin}
  #scr-pause .row{flex-shrink:0}
  @media (max-height:480px) and (min-width:641px){
    #scr-pause{padding-block:8px;gap:2px}
    #scr-pause h2{font-size:26px;margin:0}
    #scr-pause .kicker{margin-bottom:2px}
    #scr-pause .row{margin-top:3px}
    #scr-pause .row button{min-height:36px;padding-block:6px}
  }
  #scr-pause button.primary{padding:13px 44px}
  #res-title{font-size:clamp(28px,10vh,58px)}
  #res-sub{margin:2px 0 4px;color:#aeb8c4}
  #res-stats{grid-template-columns:repeat(2,minmax(150px,236px));gap:0 26px;margin:8px 0;padding:8px 14px;background:var(--pz-panel);border:1px solid var(--pz-line);font-size:12.5px}
  #res-stats>div{padding:3px 0}
  #res-stats b{font-variant-numeric:tabular-nums}
  #res-stats>div[style*="grid-column"]{display:block!important;grid-column:1/-1!important}
  #res-stats>div[style*="grid-column"]>div{display:block!important;border:0!important}
  #res-loot{font-size:11px}#res-xp{font-size:11px}
  .xpw{height:3px}
  /* settings screens share the language */
  .ox-r button{font-size:11.5px}#sf-body .st-h{font-size:11px}#sf-body[data-tab=story] i{font-size:11px}
  .ox-h{font-size:11.5px}.ox-r span.v{font-size:11px}.cr-c em{font-size:11px}.ox-top button{min-height:44px}
  /* ---------- safehouse ---------- */
  #scr-safe.on{display:grid;grid-template-columns:clamp(186px,22vw,330px) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:8px 12px;overflow:hidden;padding-top:max(10px,env(safe-area-inset-top));padding-bottom:max(10px,env(safe-area-inset-bottom));padding-left:max(14px,env(safe-area-inset-left));padding-right:max(14px,env(safe-area-inset-right))}
  #scr-safe .bg{background-image:url(assets/img/b_city.jpg);background-position:50% 30%}
  #scr-safe .bg::after{background:linear-gradient(90deg,rgba(3,5,8,.5) 0%,rgba(3,5,8,.9) 30%,rgba(3,5,8,.95) 100%)}
  #pz-hero{grid-column:1;grid-row:1/3;display:flex;flex-direction:column;min-height:0;border:1px solid var(--pz-line);background:linear-gradient(180deg,rgba(9,12,17,.5),rgba(9,12,17,.9) 62%);position:relative;overflow:hidden}
  #pz-hero::before,#pz-hero::after{content:"";position:absolute;width:12px;height:12px;border:2px solid var(--pz-amber);pointer-events:none}
  #pz-hero::before{left:-1px;top:-1px;border-right:0;border-bottom:0}#pz-hero::after{right:-1px;bottom:-1px;border-left:0;border-top:0}
  #pz-hero-cv{flex:1 1 0;min-height:70px;width:100%;display:block}
  .pz-hid{flex:0 0 auto;padding:7px 12px 9px;border-top:1px solid var(--pz-line)}
  .pz-k{font-family:var(--pz-cond);font-stretch:86%;font-size:11px;letter-spacing:.3em;color:var(--pz-dim);font-weight:700}
  .pz-cls{display:flex;justify-content:space-between;align-items:baseline;font-family:var(--pz-cond);font-stretch:86%;font-weight:700;letter-spacing:.08em;margin-top:1px}
  .pz-cls b{font-size:21px;line-height:1.1}.pz-cls span{font-size:13px;color:var(--pz-ink)}
  .pz-xp{height:3px;background:rgba(255,255,255,.12);margin:5px 0 3px}.pz-xp i{display:block;height:100%;background:#4a9ae0;transition:width .4s ease-out}
  .pz-st{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--pz-dim);font-variant-numeric:tabular-nums}
  .pz-st b{color:var(--pz-amber);font-weight:700}.pz-st u{text-decoration:none;color:var(--pz-blue);font-weight:700}
  .pz-load{margin:6px 0 0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 9px;font-size:11.5px;line-height:1.35}
  .pz-load dt{font-family:var(--pz-cond);font-stretch:86%;font-size:11px;letter-spacing:.16em;color:var(--pz-dim);font-weight:700}
  .pz-load dd{margin:0;color:var(--pz-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pz-load dd i,.pz-skin{display:inline-block;width:8px;height:8px;margin-left:6px;vertical-align:0;font-style:normal}
  /* navigation bar */
  #scr-safe .sf-top{grid-column:2;grid-row:1;display:flex;align-items:stretch;justify-content:flex-start;flex-wrap:nowrap;gap:8px;margin:0;border-bottom:1px solid var(--pz-line)}
  #scr-safe .sf-top>div:first-child{display:none}
  #scr-safe .sf-top .row{flex:1 1 0;min-width:0;flex-wrap:nowrap;gap:0;margin:0 0 -1px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;touch-action:pan-x}
  #scr-safe .sf-top.pz-more .row{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 34px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 34px),transparent)}
  #scr-safe .sf-top .row *{touch-action:pan-x}
  #scr-safe .sf-top .row::-webkit-scrollbar{display:none}
  #scr-safe .sf-top .row button{flex:0 0 auto;min-height:44px;min-width:44px;padding:0 7px;border:0;border-bottom:2px solid transparent;background:none;font-size:12.5px;letter-spacing:.05em;color:var(--pz-dim);clip-path:none}
  #scr-safe .sf-top .row button:hover{color:#fff;background:rgba(255,255,255,.05)}
  #scr-safe .sf-top .row button.sel{color:#fff;border-bottom-color:var(--pz-amber);background:linear-gradient(0deg,rgba(255,180,84,.14),transparent 70%)}
  .pz-cta{flex:0 0 auto;display:flex;gap:6px;padding:0 10px 10px}
  .pz-cta button{min-height:44px;padding:0 12px;font-size:12.5px;flex:0 0 auto}
  .pz-cta button.primary{flex:1 1 auto;font-size:13.5px}
  /* body + cards */
  #sf-body{grid-column:2;grid-row:2;min-height:0;overflow-y:auto;overflow-x:hidden;padding:2px 3px 8px 1px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}
  #sf-body p{font-size:11px!important;color:var(--pz-dim);margin:8px 0 2px}
  #sf-body [style*="font-size:10.5px"]{font-size:11px!important}
  .sf-grid,.sf-arm{gap:7px}
  #sf-body .sf-grid[style*="repeat(4"]{grid-template-columns:repeat(auto-fill,minmax(142px,1fr))!important}
  .sf-card{position:relative;border:1px solid var(--pz-line);border-left:2px solid var(--rc,rgba(255,255,255,.24));background:linear-gradient(180deg,rgba(19,24,32,.9),rgba(9,12,17,.9));padding:8px 10px 9px;font-size:11.5px;line-height:1.42;color:#aab4c0;transition:transform .15s,border-color .15s,opacity .15s}
  .sf-card b{font-family:var(--pz-cond);font-stretch:86%;font-size:14.5px;letter-spacing:.07em;font-weight:700;line-height:1.2;padding-right:12px}
  .sf-card em{font-size:11px;letter-spacing:.1em;color:var(--pz-dim);margin:2px 0 4px;line-height:1.3}
  .sf-card[data-sf]:hover{transform:translateY(-1px);border-color:rgba(255,255,255,.36);border-left-color:var(--rc,rgba(255,255,255,.5))}
  .sf-card[data-sf]:active{transform:scale(.985)}
  .sf-card.can{border-color:rgba(143,208,255,.4);border-left-color:var(--rc,var(--pz-blue))}
  .sf-card.on{border-color:rgba(88,255,134,.5);border-left-color:var(--pz-green);background:linear-gradient(180deg,rgba(22,42,31,.92),rgba(9,19,14,.92))}
  .sf-card.on::after{content:"";position:absolute;right:8px;top:10px;width:7px;height:7px;background:var(--pz-green);transform:rotate(45deg)}
  .sf-card.lock{opacity:.52;background:repeating-linear-gradient(135deg,rgba(255,255,255,.03) 0 5px,transparent 5px 11px),rgba(9,12,17,.9)}
  .sf-card.lock b{color:#9aa4b0!important}
  .sf-card.lock:has(button){opacity:1}
  .sf-card.sel{outline:0;border-color:#e9edf2;box-shadow:inset 0 0 0 1px #e9edf2}
  .sf-card .row{margin-top:7px;gap:6px}.sf-card .row button{min-height:40px;padding:6px 10px;font-size:11.5px;flex:1 1 auto}
  .sf-h{font-size:11.5px;letter-spacing:.26em;display:flex;align-items:center;gap:10px;margin:2px 0 7px}
  .sf-h::after{content:"";flex:1;height:1px;background:var(--pz-line)}
  #sf-body>.sf-h:not(:first-child){margin-top:14px!important}
  .sf-bar{font-size:11.5px;gap:6px}.sf-bar button{min-height:40px;font-size:11.5px;padding:6px 11px}
  .tagk{font-size:11px;letter-spacing:.08em;padding:0 5px;vertical-align:0;font-family:var(--pz-cond);font-stretch:86%}
  /* class */
  #sf-body[data-tab=class] .sf-card{padding:12px 13px 13px}
  #sf-body[data-tab=class] .sf-card b{font-size:22px}
  /* skills: three trees, tier rows hanging off a rail */
  #sf-body[data-tab=skills] .sf-grid{gap:10px;align-items:start}
  #sf-body[data-tab=skills] .sf-col{gap:0}
  .pz-tier{position:relative;padding:0 0 8px 24px;display:flex;flex-direction:column;gap:5px}
  .pz-tier::before{content:"";position:absolute;left:8px;top:0;bottom:0;width:2px;background:rgba(255,255,255,.13)}
  .pz-tier:last-child::before{bottom:auto;height:20px}
  .pz-tier.open::before{background:var(--tc)}
  .pz-tn{position:absolute;z-index:1;left:0;top:6px;width:18px;height:18px;border-radius:50%;border:2px solid rgba(255,255,255,.22);background:#0a0d12;color:var(--pz-dim);font:700 11px/14px var(--pz-cond);text-align:center}
  .pz-tier.open .pz-tn{border-color:var(--tc);color:var(--tc)}
  .pz-tier .sf-card{padding:6px 8px 7px!important}
  .pz-tier .sf-card::before{content:"";position:absolute;left:-17px;top:14px;width:15px;height:2px;background:rgba(255,255,255,.13)}
  .pz-tier.open .sf-card::before{background:var(--tc)}
  .pz-tier .sf-card b{font-size:13.5px}
  .pz-tier .sf-card.on{border-left-color:var(--tc)}
  /* armory: list on the left, the selected weapon on the right */
  #sf-body[data-tab=armory]{display:grid;grid-template-columns:minmax(150px,31%) minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:10px;overflow:hidden}
  .pz-list,.pz-det{min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent;padding:1px 3px 6px 1px}
  .pz-list .sf-arm{grid-template-columns:minmax(0,1fr);gap:5px}
  .pz-list .sf-card{font-size:0;line-height:0;padding:7px 9px 8px;min-height:44px}
  .pz-list .sf-card br{display:none}
  .pz-list .sf-card b{font-size:13.5px;line-height:1.2}
  .pz-list .sf-card em{font-size:11px;line-height:1.3;margin:2px 0 0}
  .pz-list .sf-card>span{display:block;font-size:11px;line-height:1.3;margin-top:2px}
  .pz-list .sf-card.on::after{display:none}
  .pz-det>.sf-bar{margin:0 0 8px}
  .pz-empty{border:1px dashed rgba(255,255,255,.18);padding:18px 16px;color:var(--pz-dim);font-size:12px;line-height:1.5}
  .pz-empty b{display:block;font-family:var(--pz-cond);font-stretch:86%;font-size:15px;letter-spacing:.2em;color:var(--pz-ink);margin-bottom:4px}
  .pz-wp{border:1px solid var(--pz-line);border-top:2px solid var(--rc,#b9c0c8);background:linear-gradient(180deg,rgba(19,24,32,.92),rgba(9,12,17,.92));margin:0 0 8px;position:relative}
  .pz-gun{display:block;width:100%;height:74px}
  .pz-wn{position:absolute;left:11px;top:7px;right:52%;pointer-events:none}
  .pz-wn b{font-family:var(--pz-cond);font-stretch:86%;font-size:19px;letter-spacing:.08em;line-height:1.1;display:block;text-transform:uppercase}
  .pz-wn em{display:block;font-style:normal;font-size:11px;letter-spacing:.12em;line-height:1.35;margin-top:2px;color:var(--pz-dim);text-transform:uppercase}
  .pz-chips{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));border-top:1px solid var(--pz-line)}
  .pz-chips span{padding:5px 4px 6px;text-align:center;font-family:var(--pz-cond);font-stretch:86%;font-weight:700;font-size:15px;color:var(--pz-ink);border-left:1px solid var(--pz-line);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden}
  .pz-chips span:first-child{border-left:0}
  .pz-chips i{display:block;font-style:normal;font-size:11px;letter-spacing:.16em;color:var(--pz-dim);font-weight:700}
  .pz-acts{display:grid!important;grid-template-columns:1fr 1fr 1.5fr 1.25fr;gap:5px!important}
  .pz-acts button{min-width:0;min-height:44px;padding:4px 6px;letter-spacing:.07em;white-space:normal;line-height:1.15}
  .pz-mods{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 10px;align-items:start}
  .pz-slot{display:flex;flex-wrap:wrap;gap:4px;min-width:0}
  .pz-slot>span{flex:0 0 100%;font-family:var(--pz-cond);font-stretch:86%;font-weight:700;font-size:11px;letter-spacing:.22em;color:var(--pz-dim)!important}
  .pz-slot button{flex:1 1 0;min-height:44px;min-width:0;padding:4px 5px;font-size:11px;letter-spacing:.04em;line-height:1.15;white-space:normal;overflow-wrap:anywhere}
  .pz-slot button.primary{clip-path:none;background:rgba(88,255,134,.12);color:var(--pz-green);border-color:var(--pz-green)}
  .pz-cmp{grid-template-columns:minmax(0,1fr)!important;background:var(--pz-panel);border-color:var(--pz-line)!important;padding:9px 11px!important}
  .pz-cmp>div{font-size:11.5px!important}
  @media (min-width:1180px){.pz-cmp{grid-template-columns:repeat(2,minmax(0,1fr))!important}.pz-mods{grid-template-columns:repeat(3,minmax(0,1fr))}}
  /* contracts */
  #sf-body[data-tab=ops] .sf-card{min-height:86px;background-size:cover;background-position:center}
  #sf-body[data-tab=ops] .sf-card[data-art]{background-image:linear-gradient(90deg,rgba(7,10,14,.96) 30%,rgba(7,10,14,.62)),var(--art)}
  #sf-body[data-tab=ops] .sf-card.on[data-art]{background-image:linear-gradient(90deg,rgba(9,22,15,.95) 30%,rgba(9,22,15,.55)),var(--art)}
  #sf-body[data-tab=ops] .sf-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,195px),1fr))!important}
  #sf-body[data-tab=ops] .sf-card[data-art]{position:relative;isolation:isolate;overflow:hidden;padding:65px 12px 10px;background:#101820;line-height:1.45}
  #sf-body[data-tab=ops] .sf-card[data-art]::before{content:"";position:absolute;inset:0 0 auto;height:60px;background:linear-gradient(0deg,#101820 0%,transparent 40%),var(--art,linear-gradient(100deg,#23353e,#121b24)) center 40% / cover;z-index:-1}
  .pz-floor-strip{position:absolute;left:0;right:0;top:0;height:57px;display:flex;align-items:flex-end;justify-content:space-between;padding:4px 9px;gap:5px;background:linear-gradient(90deg,rgba(3,9,13,.45),transparent 55%,rgba(7,15,21,.55));font:700 10px/1.4 var(--pz-cond);letter-spacing:.12em;text-transform:uppercase;color:#f0e4cb}
  .pz-contract-plan{max-width:48%;height:48px;object-fit:contain;image-rendering:pixelated}
  #sf-body[data-tab=ops] .sf-card.lock{opacity:.78}
  #sf-body[data-tab=ops] .sf-card.lock::before{filter:saturate(.35)}
  #sf-body[data-tab=ops] .sf-card b{line-height:1.15;font-size:16px;letter-spacing:.035em}
  #sf-body[data-tab=ops] .sf-card em{margin:3px 0 6px;letter-spacing:.07em;color:#abb9c4}
  /* wardrobe */
  .pz-sw{display:block;height:22px;margin:-8px -10px 8px -10px;border-bottom:1px solid var(--pz-line);position:relative;overflow:hidden}
  .pz-sw.stripe{background-image:repeating-linear-gradient(90deg,rgba(255,255,255,.2) 0 1px,transparent 1px 7px)}
  .pz-sw.tr{background:#06080b}
  .pz-sw.tr::before{content:"";position:absolute;left:8%;right:10%;top:9px;height:4px;border-radius:2px;background:linear-gradient(90deg,transparent,rgb(var(--k)));opacity:.5}
  .pz-sw.tr::after{content:"";position:absolute;left:38%;right:10%;top:10px;height:2px;border-radius:1px;background:linear-gradient(90deg,transparent,rgb(var(--k)))}
  #sf-body[data-tab=wardrobe] .sf-card.on::after{top:30px}
  @media (max-width:620px){#scr-safe.on{grid-template-columns:minmax(0,1fr)}#pz-hero{display:none}#scr-safe .sf-top,#sf-body{grid-column:1}}
  @media (prefers-reduced-motion:reduce){.screen.pz-enter,#sf-body.pz-tabin{animation:none}button,.sf-card,.pz-xp i{transition:none}}
  `));

  // =====================================================================================================
  // SAFEHOUSE: hero panel
  // =====================================================================================================
  const safe = $('scr-safe'), body = $('sf-body');
  const hero = el('div', { id: 'pz-hero' }, '<canvas id="pz-hero-cv"></canvas><div class="pz-hid" id="pz-hid"></div>'); safe.insertBefore(hero, qs('.sf-top', safe));
  // the two exits sit under the hero, outside the scrolling tab strip, so they never scroll away
  { const top = qs('.sf-top', safe), cta = el('div', { class: 'pz-cta' }), b1 = qs('[data-go="brief"]', top), b2 = qs('[data-go="title"]', top); if (b1) { b1.textContent = 'View mission'; cta.appendChild(b1); } if (b2) cta.appendChild(b2); hero.appendChild(cta); }
  const esc = s => String(s).replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
  let heroSig = '';
  const sigOf = () => { const p = HP.profile; return [p.cls, p.level, p.xp, p.gold, HP.points(), JSON.stringify(p.equip), JSON.stringify(p.gear), JSON.stringify(p.cos), p.stash.length, p.stash.map(s => s.rar).join('')].join('|'); };
  function heroInfo() {
    const p = HP.profile, c = HP.CLASSES[p.cls], need = HP.xpFor(p.level), ws = HP.loadoutWeapons(), g = p.gear, pts = HP.points(), suit = HP.SUITS[cos().suit] || HP.SUITS.charcoal;
    const wl = (w, lab) => `<dt>${lab}</dt><dd${w ? ` style="color:${HP.RARITY[Math.min(w.rar | 0, HP.RARITY.length - 1)].c}"` : ''}>${w ? esc(w.name) + (w.tcol ? `<i style="background:rgb(${w.tcol})"></i>` : '') : '<span style="color:#5d6773">empty</span>'}</dd>`;
    const kit = g.kit.map(id => (HP.GEAR.kit[id] || {}).name).filter(Boolean);
    $('pz-hid').innerHTML = `<div class="pz-k">THE WRAITH</div><div class="pz-cls"><b style="color:${c.col}">${c.name.toUpperCase()}</b><span>LEVEL ${p.level}</span></div>
      <div class="pz-xp"><i style="width:${Math.min(100, p.xp / need * 100)}%"></i></div><div class="pz-st"><span>${p.xp} / ${need} XP</span><span>${pts ? `<u>${pts} PT${pts === 1 ? '' : 'S'}</u> · ` : ''}<b>${p.gold}</b> GOLD</span></div>
      <dl class="pz-load">${wl(ws[0], 'SLOT 1')}${wl(ws[1], 'SLOT 2')}<dt>ARMOR</dt><dd>${esc((HP.GEAR.armor[g.armor] || {}).name || '')}</dd><dt>KIT</dt><dd>${kit.length ? esc(kit.join(', ')) : '<span style="color:#5d6773">none</span>'}</dd><dt>SUIT</dt><dd>${esc(suit.name)}<i style="background:${suit.sw}"></i></dd></dl>`;
    heroSig = sigOf(); heroUp = ws[0] && ws[0].up || 'pistol';
  }
  let heroUp = 'pistol', heroT = 0, heroLast = 0, heroRaf = 0, heroPoll = 0; HP.heroPanel = { frames: 0, drawn: false };
  function heroFrame(ts) {
    heroRaf = 0; if (U.screen !== 'safe') return; heroRaf = requestAnimationFrame(heroFrame);
    const dt = Math.min(.1, (ts - heroLast) / 1000 || 0); heroLast = ts; if (!still()) heroT += dt;
    heroPoll -= dt; if (heroPoll <= 0) { heroPoll = .5; if (sigOf() !== heroSig) heroInfo(); }
    const cv = $('pz-hero-cv'), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h * .55, R = Math.min(w, h * 1.08) * .47;
    // the floor under a single lamp: a pool of light, a ring, and hash marks. He stands in it; nothing glows on him.
    let g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 1.25); g.addColorStop(0, 'rgba(120,132,150,.34)'); g.addColorStop(.55, 'rgba(60,70,84,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1; for (let x = (cx % 22); x < w; x += 22) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = (cy % 22); y < h; y += 22) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = 'rgba(255,180,84,.5)'; c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy, R * .78, 0, 6.2832); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 24; i++) { const a = i * .2618 + heroT * .05, r0 = R * .84, r1 = R * (i % 6 === 0 ? .93 : .88); c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.stroke(); }
    // the man: legs and torso from the atlases, turning slowly, breathing
    const ang = Math.PI / 2 + Math.sin(heroT * .42) * .85, sc = (R * 1.02) / (44 * A.scale) * (1 + Math.sin(heroT * 1.7) * .012), uk = 'u_' + heroUp + '_low';
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; suitOn = suitNow(); let ok = false;
    try { const sh = [R * .1, R * .14, .5]; A.draw(c, 'hero', 'l_stand', 0, ang, cx, cy, { sc, shadow: sh }); ok = A.draw(c, 'hero', uk, A.frame('hero', uk, heroT), ang, cx, cy, { sc, shadow: sh }); } finally { suitOn = null; }
    g = c.createRadialGradient(cx, cy, R * .5, cx, cy, Math.max(w, h) * .75); g.addColorStop(0, 'rgba(4,6,9,0)'); g.addColorStop(1, 'rgba(4,6,9,.86)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // it is a ceiling camera's picture: scan lines, a label, a clock
    c.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    c.font = '700 11px ui-monospace,Consolas,Menlo,monospace'; c.textBaseline = 'top'; c.fillStyle = 'rgba(232,236,241,.62)'; c.textAlign = 'left'; c.fillText('CHARACTER', 9, 8);
    { const d = new Date(), z = n => String(n).padStart(2, '0'); c.textAlign = 'right'; c.fillText(z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()), w - 9, 8); }
    if (still() || (heroT % 1.6) < 1.1) { c.fillStyle = 'rgba(255,74,74,.85)'; c.beginPath(); c.arc(w - 13, h - 12, 3, 0, 6.2832); c.fill(); }
    HP.heroPanel.frames++; HP.heroPanel.drawn = !!ok; HP.heroPanel.suit = cos().suit; HP.heroPanel.up = heroUp;
  }
  const heroStart = () => { heroInfo(); if (!heroRaf) { heroLast = performance.now(); heroRaf = requestAnimationFrame(heroFrame); } };

  // =====================================================================================================
  // SAFEHOUSE: body enhancement (runs after every render)
  // =====================================================================================================
  // top-down silhouette of a weapon, muzzle to the right
  function drawGun(cv, w, s) {
    const W = cv.clientWidth || 300, H = cv.clientHeight || 74, dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const kd = w.kind, m = (s && s.mods) || {}, col = HP.RARITY[Math.min(w.rar | 0, HP.RARITY.length - 1)].c;
    // parts as [length, half-width] along the bore, in units; scaled to fit
    const P0 = { pistol: { stock: 0, recv: [46, 8], guard: [0, 0], barrel: [8, 3] }, smg: { stock: 34, recv: [50, 9], guard: [22, 7], barrel: [12, 3] }, shotgun: { stock: 50, recv: [40, 9], guard: [44, 8], barrel: [34, 4.5] }, rifle: { stock: 46, recv: [46, 8.5], guard: [48, 6.5], barrel: [34, 2.6] } }[kd] || { stock: 30, recv: [46, 8], guard: [20, 6], barrel: [16, 3] };
    const sup = w.suppressed ? 36 : m.muzzle === 'comp' ? 10 : 0, total = P0.stock + P0.recv[0] + P0.guard[0] + P0.barrel[0] + sup, u = Math.min((W * .44) / total, (H * .4) / 10, 2.1), y = H * .52; let x = W - W * .07 - total * u;
    const steel = c.createLinearGradient(0, y - 12 * u, 0, y + 12 * u); steel.addColorStop(0, '#59626e'); steel.addColorStop(.5, '#2a3038'); steel.addColorStop(1, '#161a20');
    const part = (len, hw, r, fill) => { c.beginPath(); const x0 = x, x1 = x + len * u, hh = hw * u; if (c.roundRect) c.roundRect(x0, y - hh, x1 - x0, hh * 2, r * u); else c.rect(x0, y - hh, x1 - x0, hh * 2); c.fillStyle = fill || steel; c.fill(); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1; c.stroke(); x = x1; };
    c.lineJoin = 'round';
    // soft shadow of the piece on the bench
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(x + total * u * .5 + 3, y + 5, total * u * .54, 13 * u, 0, 0, 6.2832); c.fill();
    if (P0.stock) { const x0 = x, len = P0.stock * u; c.beginPath(); c.moveTo(x0, y - 9 * u); c.lineTo(x0 + len, y - 5 * u); c.lineTo(x0 + len, y + 5 * u); c.lineTo(x0, y + 9 * u); c.closePath(); c.fillStyle = kd === 'smg' ? 'rgba(60,68,78,.55)' : steel; c.fill(); c.strokeStyle = 'rgba(255,255,255,.22)'; c.stroke(); c.fillStyle = '#0d1014'; c.fillRect(x0 - 2 * u, y - 9.5 * u, 3 * u, 19 * u); x += len; }
    const rx = x; part(P0.recv[0], P0.recv[1], 2);
    // receiver detail: ejection port, rear sight, rarity line, optic
    c.fillStyle = '#0b0e12'; c.fillRect(rx + P0.recv[0] * u * .5, y - P0.recv[1] * u * .55, P0.recv[0] * u * .26, P0.recv[1] * u * .5);
    c.fillStyle = col; c.fillRect(rx + 3 * u, y + P0.recv[1] * u - 2.4 * u, P0.recv[0] * u - 6 * u, 1.6 * u);
    if (kd === 'pistol') { c.strokeStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(rx + (5 + i * 2.6) * u, y - 6 * u); c.lineTo(rx + (5 + i * 2.6) * u, y + 6 * u); c.stroke(); } }
    if (m.optic) { c.fillStyle = '#10141a'; const ol = (m.optic === 'scope' ? 30 : 13) * u, ox = rx + P0.recv[0] * u * .3; c.beginPath(); if (c.roundRect) c.roundRect(ox, y - 4.4 * u, ol, 8.8 * u, 3 * u); else c.rect(ox, y - 4.4 * u, ol, 8.8 * u); c.fill(); c.strokeStyle = 'rgba(143,208,255,.7)'; c.stroke(); }
    if (P0.guard[0]) { const gx = x; part(P0.guard[0], P0.guard[1], 2, kd === 'shotgun' ? '#3a2e26' : null); c.strokeStyle = 'rgba(0,0,0,.5)'; for (let i = 1; i < 6; i++) { const xx = gx + P0.guard[0] * u * i / 6; c.beginPath(); c.moveTo(xx, y - P0.guard[1] * u * .7); c.lineTo(xx, y + P0.guard[1] * u * .7); c.stroke(); } if (m.rail) { c.fillStyle = m.rail === 'ir' ? '#7b4bd6' : '#ff4a4a'; c.fillRect(gx + P0.guard[0] * u * .55, y + P0.guard[1] * u, 9 * u, 3.4 * u); } }
    part(P0.barrel[0], P0.barrel[1], 1);
    if (sup) part(sup, w.suppressed ? 5.2 : 4.4, 2.4, '#1a1e24');
    // bore line
    c.strokeStyle = 'rgba(255,255,255,.1)'; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(x + 4, y); c.lineTo(W, y); c.stroke(); c.setLineDash([]);
    if (w.tcol) { const g = c.createLinearGradient(x + 6, 0, W, 0); g.addColorStop(0, `rgba(${w.tcol},0)`); g.addColorStop(1, `rgba(${w.tcol},.9)`); c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 6, y); c.lineTo(W - 4, y); c.stroke(); }
  }
  function previewCard(s, i) {
    const w = dress(HP.buildWeapon(s)), r = HP.RARITY[Math.min(s.rar | 0, HP.RARITY.length - 1)], slot = HP.profile.equip.indexOf(i), u = s.uniq && HP.UNIQUES && HP.UNIQUES[s.uniq], k = HP.SKINS[w.skin];
    const chip = (n, v) => `<span><i>${n}</i>${v}</span>`;
    const d = el('div', { class: 'pz-wp', style: '--rc:' + (u ? '#ff6a4a' : r.c) }, `<canvas class="pz-gun"></canvas><div class="pz-wn"><b style="color:${u ? '#ff6a4a' : r.c}">${esc(w.name)}</b><em>${u ? 'Legendary' : r.n}${w.affix ? ' · ' + esc(w.affix) : ''}${slot >= 0 ? ' · slot ' + (slot + 1) : ''}${k ? ` · ${k.name} <i class="pz-skin" style="background:rgb(${k.col})"></i>` : ''}</em></div>
      <div class="pz-chips">${chip('DMG', w.dmg + (w.pellets ? '×' + w.pellets : ''))}${chip('ROF', w.rof.toFixed(1))}${chip('MAG', w.mag)}${chip('RANGE', Math.round(w.range))}${chip('RELOAD', w.reload.toFixed(1) + 's')}${chip('SOUND', w.suppressed ? 'QUIET' : 'LOUD')}</div>`);
    d.pzDraw = () => drawGun(qs('canvas', d), w, s); return d;
  }
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
  let lastTab = null, keep = { tab: null, body: 0, list: 0, det: 0 }, busy = false;
  const curTab = () => { const b = qs('#scr-safe [data-sf^="tab:"].sel'); return b ? b.dataset.sf.slice(4) : 'armory'; };
  // Cache the authored insertion floor at tile resolution. Contract cards may be rebuilt many times.
  const contractPlans = new Map();
  function contractPlan(m) {
    if (contractPlans.has(m.id)) return contractPlans.get(m.id);
    const floor = m.start?.level || 0, rows = m.levels[floor];
    const cv = document.createElement('canvas'); cv.width = Math.max(...rows.map(row => row.length)); cv.height = rows.length;
    cv.className = 'pz-contract-plan'; cv.setAttribute('aria-hidden', 'true');
    const ctx = cv.getContext('2d');
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const t = HP.TILE[row[x]];
        if (!t || t.void) continue;
        ctx.fillStyle = t.wall ? '#a1bfcb' : t.stairs ? '#dfbd87' : t.glass ? '#60aaba' : t.outside ? '#26353c' : '#425964';
        ctx.fillRect(x, y, 1, 1);
      }
    });
    contractPlans.set(m.id, cv);
    return cv;
  }
  function enhance() {
    if (busy) return; busy = true;
    try {
      const tab = curTab(), P = HP.profile; body.dataset.tab = tab;
      // rarity / class colour of a card's title becomes its accent
      for (const c of qa('.sf-card', body)) { const b = qs('b', c); if (b && b.style.color) c.style.setProperty('--rc', b.style.color); }
      if (tab === 'skills') {
        for (const col of qa('.sf-col', body)) { const h = qs('.sf-h', col); if (h && h.style.color) col.style.setProperty('--tc', h.style.color);
          const later=el('details',{class:'future-skills'},'<summary>Locked skills</summary>');
          for (const card of qa('.sf-card',col)) {
            if(card.dataset.locked==='true')later.append(card);
          }
          if(later.childElementCount>1)col.append(later);
        }
      } else if (tab === 'armory') {
        const arm = qs('.sf-arm', body); if (arm) {
          const sel = HP.sfSel(), s = P.stash[sel], list = el('div', { class: 'pz-list' }), det = el('div', { class: 'pz-det' }), bars = [];
          for (const k of Array.from(body.children)) { if (k === arm || k.tagName === 'P') list.appendChild(k); else { det.appendChild(k); if (k.classList.contains('sf-bar')) bars.push(k); else k.classList.add('pz-cmp'); } }
          qa('.sf-card', list).forEach(c => { const i = +(c.dataset.sf || '').split(':')[1], st = P.stash[i], k = st && HP.SKINS[skinId(st)], b = qs('b', c); if (k && b) b.insertAdjacentHTML('beforeend', `<i class="pz-skin" style="background:rgb(${k.col})" title="${k.name}"></i>`); });
          const overflow = qs('#sf-overflow', det);
          let card = null;
          if (s) { card = previewCard(s, sel); det.insertBefore(card, det.firstChild); if (bars[0]) bars[0].classList.add('pz-acts');
            const mb = bars[1]; if (mb) { mb.classList.add('pz-mods'); let slot = null; for (const k of Array.from(mb.children)) { if (k.tagName === 'SPAN') { slot = el('div', { class: 'pz-slot' }); mb.insertBefore(slot, k); } if (slot) slot.appendChild(k); } }
          } else { det.innerHTML = '<div class="pz-empty"><b>SELECT A WEAPON</b>Select an item to see its details. New items appear here when you finish a mission.</div>'; }
          if (overflow) det.prepend(overflow);
          body.appendChild(list); body.appendChild(det); if (card) card.pzDraw();
          if (keep.tab === 'armory') { list.scrollTop = keep.list; det.scrollTop = keep.det; }
        }
      } else if (tab === 'ops') {
        for (const c of qa('.sf-card[data-sf^="op:"]', body)) {
          const m = HP.missions[c.dataset.sf.slice(3)]; if (!m?.levels?.length || c.querySelector('.pz-floor-strip')) continue;
          c.dataset.art = m.art || '';
          if (/^[a-z]_[a-z0-9_]+$/.test(m.art)) c.style.setProperty('--art', `url(assets/img/${m.art}.jpg)`);
          const strip = el('div', { class: 'pz-floor-strip' });
          const count = m.levels.length;
          strip.append(document.createTextNode(count + (count === 1 ? ' floor' : ' floors')), contractPlan(m));
          c.prepend(strip);
        }
      }
      if (tab !== lastTab) { lastTab = tab; body.scrollTop = 0; body.classList.remove('pz-tabin'); if (!still()) { void body.offsetWidth; body.classList.add('pz-tabin'); } }
      else if (keep.tab === tab && tab !== 'armory') body.scrollTop = keep.body;
      // keep the active tab in view in the strip
      { const b = qs('#scr-safe .sf-top .row button.sel'), row = b && b.parentNode; if (b && row && (b.offsetLeft < row.scrollLeft || b.offsetLeft + b.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = Math.max(0, b.offsetLeft - 20); }
      { const top = qs('.sf-top', safe), row = qs('.row', top); if (row) top.classList.toggle('pz-more', row.scrollWidth > row.clientWidth + 2 && row.scrollLeft + row.clientWidth < row.scrollWidth - 4); }
      heroInfo();
    } finally { obs.takeRecords(); busy = false; }
  }
  const obs = new MutationObserver(() => enhance()); obs.observe(body, { childList: true });
  body.addEventListener('animationend', () => body.classList.remove('pz-tabin'));
  // remember where the lists were scrolled before a tap re-renders them
  document.body.addEventListener('click', e => { if (U.screen !== 'safe') return; const l = qs('.pz-list', body), d = qs('.pz-det', body); keep = { tab: body.dataset.tab, body: body.scrollTop, list: l ? l.scrollTop : 0, det: d ? d.scrollTop : 0 }; }, true);
  addEventListener('resize', () => { const c = qs('.pz-wp', body); if (c && c.pzDraw) c.pzDraw(); });

  // =====================================================================================================
  // WARDROBE TAB
  // =====================================================================================================
  let wt = null;
  HP.addSfTab('wardrobe', 'Wardrobe', { html: () => {
    const P = HP.profile, C = cos(), ids = []; for (const i of P.equip) if (i >= 0 && P.stash[i] && ids.indexOf(P.stash[i].id) < 0) ids.push(P.stash[i].id); for (const s of P.stash) if (ids.indexOf(s.id) < 0) ids.push(s.id);
    if (ids.indexOf(wt) < 0) wt = ids[0];
    const suit = id => { const d = HP.SUITS[id], on = C.suit === id, own = C.owned[id], locked = !own && (d.mastery || d.req && !cleared(d.req)); return `<div class="sf-card${on ? ' on' : locked ? ' lock' : own ? '' : P.gold >= d.cost ? ' can' : ' lock'}" data-sf="suit:${id}"><i class="pz-sw${d.stripe ? ' stripe' : ''}" style="background-color:${d.sw}"></i><b>${d.name}</b><em>${on ? 'worn' : locked ? (d.mastery ? (d.unlock || 'earn four approach marks') : 'unlocks after ' + esc(misName(d.req))) : own ? 'owned' : d.cost + ' gold'}</em>${d.desc}</div>`; };
    const skin = id => { const d = HP.SKINS[id], on = C.skins[wt] === id, own = C.owned['k_' + id]; return `<div class="sf-card${on ? ' on' : own ? '' : P.gold >= d.cost ? ' can' : ' lock'}" data-sf="skin:${id}" style="--rc:rgb(${d.col})"><i class="pz-sw tr" style="--k:${d.col}"></i><b>${d.name}</b><em>${on ? 'fitted' : own ? 'owned' : d.cost + ' gold'}</em>${d.desc}</div>`; };
    return `<div class="sf-h" style="color:#8fd0ff">SUITS</div><div class="sf-grid">${Object.keys(HP.SUITS).map(suit).join('')}</div>
      <div class="sf-h" style="color:#8fd0ff">TRACER SKINS</div><div class="sf-bar"><span>Fit to</span>${ids.map(id => `<button data-sf="skw:${id}"${wt === id ? ' class="sel"' : ''}>${esc(HP.WEAPONS[id].name)}${C.skins[id] && HP.SKINS[C.skins[id]] ? ` <i class="pz-skin" style="background:rgb(${HP.SKINS[C.skins[id]].col})"></i>` : ''}</button>`).join('')}</div>
      <div class="sf-grid"><div class="sf-card${C.skins[wt] ? '' : ' on'}" data-sf="skin:none"><i class="pz-sw tr" style="--k:255,232,180"></i><b>Factory</b><em>${C.skins[wt] ? 'free' : 'fitted'}</em>The plain tracer.</div>${Object.keys(HP.SKINS).map(skin).join('')}</div>
      <p>Suits and skins are looks only: no stat changes. A skin is bought once and can be fitted to any weapon model you own.</p>`; } });
  { const a0 = HP.sfAct; HP.sfAct = (a, key, v) => {
      const P = HP.profile, C = cos();
      if (key === 'suit') { const d = HP.SUITS[v]; if (!d) return true; if (!C.owned[v]) { if (d.mastery || (d.req && !cleared(d.req)) || P.gold < d.cost) return true; P.gold -= d.cost; C.owned[v] = 1; AU.play('loot_rare'); } C.suit = v; for (const k in suitCache) if (k !== v) delete suitCache[k]; return true; }
      if (key === 'skw') { if (HP.WEAPONS[v]) wt = v; return true; }
      if (key === 'skin') { if (!wt) return true; if (v === 'none') { delete C.skins[wt]; return true; } const d = HP.SKINS[v]; if (!d) return true; if (!C.owned['k_' + v]) { if (P.gold < d.cost) return true; P.gold -= d.cost; C.owned['k_' + v] = 1; AU.play('loot_rare'); } if (C.skins[wt] === v) delete C.skins[wt]; else C.skins[wt] = v; return true; }
      return a0 ? a0(a, key, v) : false;
    }; }

  // =====================================================================================================
  // SCREENS: transitions, music location, small fixes
  // =====================================================================================================
  { const sh0 = U.show; U.show = (n) => {
      const prev = U.screen; sh0(n);
      if (n === 'pause' && G.player && G.mission) {
        const floor = G.player.level;
        const name = G.mission.levelNames?.[floor] || (G.levels.length > 1 ? 'Floor ' + (floor + 1) : '');
        $('pause-location').textContent = name ? 'PAUSED · ' + name : 'PAUSED';
        $('pause-contract').textContent = G.mission.name;
      }
      if (n !== 'play' && n !== prev && !still()) { const s = $('scr-' + n); if (s) { s.classList.remove('pz-enter'); void s.offsetWidth; s.classList.add('pz-enter'); } }
      if (n === 'safe') { lastTab = null; enhance(); heroStart(); }
    }; }
  document.addEventListener('animationend', e => { if (e.target.classList && e.target.classList.contains('pz-enter')) e.target.classList.remove('pz-enter'); });
  { const go0 = HP.go; HP.go = (w) => { const r = go0(w); if ((w === 'title' || w === 'safe' || w === 'brief') && AU.setLocation) AU.setLocation('menu'); if (w === 'brief') { const k = qs('.brief-controls'); if (k) k.open = false; } return r; }; }
  enhance();
})();
