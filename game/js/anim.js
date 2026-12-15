// Pre-rendered 3D character animation: every frame of every animation in 8 facings (atlas rows), packed by tools/b3d/pack.py.
'use strict';
(function () {
  const D = HP.animData || { scale: 1, chars: {} }; const A = HP.anim = { img: {}, sh: {}, sheet: {}, scale: D.scale, chars: D.chars, pending: 0 };
  const key = (ch, k) => ch + '_' + k;
  // Each reshaped rig has fresh clip rectangles in both merged and loose atlases.
  const revision = id => id.startsWith('guard_') ? '?rig=42' : id.startsWith('hero_') ? '?rig=41' : '';
  function loadAtlas(id) {
    const im = A.img[id] = new Image();
    A.pending++;
    im.decoding='async';
    im.onload = async () => {
      // Decode away from the draw call. The fallback handles browsers that reject decode on a usable image.
      try { await im.decode(); } catch {}
      A.pending--; im.ok = im.naturalWidth>0;
    };
    im.onerror = () => { A.pending--; };
    im.src = 'assets/anim/' + id + '.webp' + revision(id);
    return im;
  }
  // lazy loading: an atlas is fetched the first time it is asked for; A.preload warms the common ones
  A.get = (ch, k) => {
    const id = key(ch, k), e = D.chars[ch] && D.chars[ch][k]; if (!e) return null; let im = A.img[id];
    // atlases ship merged into a few sheets per character (tools/b3d/sheet.py); an atlas is then a view {src, x, y, width, height} into its sheet
    const SH = HP.animSheets, at = SH && SH.at[id];
    // Large actor sheets pack infrequent interactions alongside common steps.
    // Civilians fit a single small sheet. Stream all other rigs clip by clip.
    if (!im && !ch.startsWith('civ')) im=loadAtlas(id);
    if (!im && at) { im = A.img[id] = { view: 1, x: at[1], y: at[2], width: at[3], height: at[4], ok: false }; const fn = SH.files[at[0]]; let sh = A.sheet[fn];
      if (!sh) { sh = A.sheet[fn] = new Image(); sh.wait = []; A.pending++; sh.onload = () => { A.pending--; sh.ok = true; for (const w of sh.wait) w(); sh.wait = null; }; sh.onerror = () => {
        A.pending--; sh.failed = true;
        for (const done of sh.wait) done();
        sh.wait = null;
      }; sh.src = 'assets/sheets/' + fn + revision(id); }
      const done = () => { if (sh.failed) { if(A.img[id]===im)loadAtlas(id); return; } im.src = sh; im.ok = true; };
      if (sh.ok || sh.failed) done(); else sh.wait.push(done); }
    if (!im) im = loadAtlas(id);
    return im.ok ? e : null;
  };
  const core = new Set(['l_stand','l_walk','l_run','l_cstand','l_cwalk','u_pistol_low','u_pistol_aim','uc_pistol_low',
    'u_stride','u_sprint','u_low','u_aim','u_fire','f_hit','u_scan','uc_aim']);
  const opening=new Set(['l_stand','l_walk','u_stride','u_low','u_pistol_low','f_hit']);
  A.warm = ch => A.preload(ch,k=>(ch==='hero'?core:opening).has(k));
  A.keepRigs = used => {
    // Remove both the source images and the dependent masks. Outstanding loads
    // still finish their counters but cannot replace a newer view.
    const keep=id=>id.startsWith('hero_') ? core.has(id.slice(5)) : used.has(id.split('_')[0]);
    for(const id of Object.keys(A.img)) if(!keep(id)){delete A.img[id];delete A.sh[id];}
    for(const fn of Object.keys(A.sheet)) if(!keep(fn)) delete A.sheet[fn];
  };
  A.preload = (ch, keep) => { for (const k of Object.keys(D.chars[ch] || {})) if (!keep || keep(k)) A.get(ch, k); };
  // quarter-res black silhouette of the atlas: drawn offset under the character as a soft cast shadow that matches the pose
  function shadowOf(im) { const c = document.createElement('canvas'); c.width = Math.ceil(im.width / 4); c.height = Math.ceil(im.height / 4); const x = c.getContext('2d',{willReadFrequently:true}); if (im.view) x.drawImage(im.src, im.x, im.y, im.width, im.height, 0, 0, c.width, c.height); else x.drawImage(im, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); return c; }
  // Stage one cast shadow at a time under the opening shot. Skipping
  // cancels the queue. Drawing an unseen pose still works synchronously.
  A.prepareCast=(rigs,visible)=>{
    const candidates=[];
    for(const ch of rigs){
      A.warm(ch);
      if(ch.startsWith('civ'))A.get(ch,'u_idle');
      for(const k of ['l_stand','u_low','u_idle','u_pistol_low','l_walk','u_stride']){
        const id=key(ch,k);
        if(A.img[id]&&!A.sh[id])candidates.push(id);
      }
    }
    const next=()=>{
      if(!visible()||!candidates.length)return;
      const i=candidates.findIndex(id=>A.img[id]?.ok);
      if(i>=0){
        const id=candidates.splice(i,1)[0];
        A.sh[id]??=shadowOf(A.img[id]);
      }
      if(candidates.length)requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  };
  const Q = Math.PI / 4;
  // Small reversals at a sector boundary keep the previous atlas row. Residual rotation tracks aim continuously.
  A.facing = (angle, previous) => Number.isInteger(previous) && Math.abs(HP.angDiff(previous * Q, angle)) < Q * .60
    ? previous : ((Math.round(angle / Q) % 8) + 8) % 8;
  // frame index for an animation at time t (seconds); non-looping ones hold their last frame
  A.frame = (ch, k, t) => { const e = D.chars[ch] && D.chars[ch][k]; if (!e) return 0; if (e.x2) return Math.max(0, Math.min((e.n - 1) / 2, Math.floor(t * e.fps * 2) / 2)); const f = Math.floor(t * e.fps); return e.loop ? ((f % e.n) + e.n) % e.n : Math.max(0, Math.min(e.n - 1, f)); };
  // animations rendered with in-betweens (x2) keep their old frame numbering: frame 2.5 is the pose halfway between keys 2 and 3. A.half snaps a running index to the half step when the in-betweens exist
  // named clips (hang, shimmy, climbup, handsup, callout ...): A.play draws clip k at time t since it started; A.dur is how long a one-shot runs; A.has tells whether a character has it
  A.has = (ch, k) => !!(D.chars[ch] && D.chars[ch][k]);
  A.dur = (ch, k) => { const e = D.chars[ch] && D.chars[ch][k]; return e ? (e.x2 ? (e.n + 1) / 2 : e.n) / e.fps : 0; };
  A.play = (c, ch, k, t, ang, x, y, o) => A.draw(c, ch, k, A.frame(ch, k, t), ang, x, y, o);
  A.half = (ch, k, x) => { const e = D.chars[ch] && D.chars[ch][k]; return e && e.x2 ? Math.floor(x * 2) / 2 : Math.floor(x); };
  // draw frame f of (ch,k) facing ang at x,y. The nearest of the 8 rendered facings is used and rotated by the small remainder,
  // so shading stays lit from the same world direction whichever way the character turns.
  A.draw = (c, ch, k, f, ang, x, y, o) => {
    const e = A.get(ch, k); if (!e) return false; o = o || {}; const id = key(ch, k); const d = o.facing ?? A.facing(ang), rem = HP.angDiff(d * Q, ang);
    f = Math.max(0, Math.min(e.n - 1, e.x2 ? Math.round(f * 2) : f | 0)); const s = A.scale * (o.sc || 1), r = e.r[d], w = r[0], h = r[1], dx = r[2] * s, dy = r[3] * s, dw = w * s, dh = h * s, sx = f * w, sy = r[4];
    c.save(); c.translate(x, y);
    if (o.shadow && o.shadow[2] !== 0) {
      const atlas = A.img[id], mask = A.sh[id] || (A.sh[id] = shadowOf(atlas));
      // The quarter-size mask rounds up. Use its true ratio so narrow weapons and feet line up.
      const rx = mask.width / atlas.width, ry = mask.height / atlas.height;
      const opacity = c.globalAlpha * (o.shadow[2] ?? .4);
      c.save();
      c.translate(o.shadow[0], o.shadow[1]); c.rotate(rem); c.globalAlpha = opacity * .80;
      c.drawImage(mask, sx * rx, sy * ry, w * rx, h * ry, dx, dy, dw, dh);
      c.restore();
      // A close, denser contact silhouette ties planted feet and prone bodies to the floor.
      // Height increases the offset and causes this near-ground layer to fall away.
      if (!k.startsWith('u_') && !k.startsWith('uc_') && e.l !== 'U') {
        const contact = Math.max(0, 1 - Math.hypot(o.shadow[0], o.shadow[1]) / 25);
        if (contact > 0) {
          c.save(); c.translate(o.shadow[0] * .22, o.shadow[1] * .22); c.rotate(rem);
          c.globalAlpha = opacity * contact;
          c.drawImage(mask, sx * rx, sy * ry, w * rx, h * ry, dx, dy, dw, dh); c.restore();
        }
      }
    }
    if (o.shadowOnly) { c.restore(); return true; }
    if (o.sq && o.sq !== 1) { c.rotate(ang); c.scale(1 / o.sq, o.sq); c.rotate(-ang); }
    c.rotate(rem); if (o.alpha != null) c.globalAlpha *= o.alpha;
    const im = A.img[id], src = im.view ? im.src : im, X = src === im ? sx : sx + im.x, Y = src === im ? sy : sy + im.y;
    c.drawImage(src, X, Y, w, h, dx, dy, dw, dh);
    if (o.flash) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= o.flash; c.drawImage(src, X, Y, w, h, dx, dy, dw, dh); }
    c.restore(); return true;
  };
  // Lateral weight transfer follows the planted foot and fades at low speed.
  A.shoulderShift = (cycle, speed) => Math.sin(cycle * Math.PI * 2) * Math.min(1, speed / 130) * 1.4;
  // legs must never moonwalk: if the body faces away from the travel direction the walk cycle plays backwards
  A.legs = (faceAng, moveAng, cyc, n, wasBack) => {
    // Keep the planted foot through small aim corrections while strafing.
    const threshold = wasBack == null ? .58 : wasBack ? .53 : .63;
    const back = Math.abs(HP.angDiff(faceAng, moveAng)) > Math.PI * threshold;
    const f = Math.floor((((cyc % 1) + 1) % 1) * n);
    return { ang: back ? moveAng + Math.PI : moveAng, f: back ? n - 1 - f : f, back };
  };
})();
