// Art pass 2: idle clips for guards and the hero, character portraits (boss intro card, story panels), club and villa props.
// Everything here wraps existing systems; assets come from tools/b3d (char.py idle anims, portrait.py, props.py).
'use strict';
(function () {
  const G = HP.game, A = HP.anim, EP = HP.Enemy.prototype, PP = HP.Player.prototype, rand = HP.rand;
  const has = (ch, k) => !!(HP.animData.chars[ch] && HP.animData.chars[ch][k]);

  // ------------------------------------------------------------------ idle clips
  // The stock draw code picks 'u_low' (guards) or 'u_<weapon>_low' (hero) for a calm upper body. While a clip is playing, the
  // draw call for exactly that key is redirected to the idle atlas; any other key (aim, flinch, radio...) passes through untouched,
  // so the moment the character does anything else the idle is simply not shown.
  let sub = null;
  const dr0 = A.draw; A.draw = (c, ch, k, f, ang, x, y, o) => {
    if (sub && ch === sub.ch && k === sub.from && A.get(ch, sub.to)) return dr0(c, ch, sub.to, sub.f, ang, x, y, o);
    return dr0(c, ch, k, f, ang, x, y, o);
  };
  const CLIPS = ['u_idle_look', 'u_idle_shift'];
  HP.idleAnim = { on: true, gap: [5, 11], heroAfter: 3 };
  function guardIdle(e) {
    const I = HP.idleAnim, t = G.time; let i = e._idl; if (!i) i = e._idl = { next: t + rand(1.5, I.gap[1]), k: null, t0: 0, last: -1 };
    const calm = I.on && !e.dead && e.type !== 'dog' && e.state === 'idle' && !(e.sus > .05) && Math.hypot(e.vx, e.vy) < 6 && !(e.stag > 0) && !e.held && !e.grabbed && !(e.blind > 0) && !(e.radioT > 0) && !(e.reloadT > 0);
    if (!calm) { if (i.k || i.next < t + 2) i.next = t + rand(I.gap[0], I.gap[1]); i.k = null; return null; }
    if (i.next - t > I.gap[1] + 1) i.next = t + rand(1, I.gap[0]);
    if (!i.k) {
      if (t < i.next) return null;
      let k = CLIPS[Math.random() * CLIPS.length | 0]; if (k === i.last) k = CLIPS[(CLIPS.indexOf(k) + 1) % CLIPS.length];
      if (!has(e.spr, k)) { i.next = t + 30; return null; }
      if (!A.get(e.spr, k)) { i.next = t + .4; return null; }
      i.k = i.last = k; i.t0 = t;
    }
    const d = HP.animData.chars[e.spr][i.k], f = Math.floor((t - i.t0) * d.fps);
    if (f >= d.n) { i.k = null; i.next = t + rand(I.gap[0], I.gap[1]); return null; }
    return { ch: e.spr, from: 'u_low', to: i.k, f };
  }
  const ed0 = EP.draw; EP.draw = function (c) { sub = guardIdle(this); try { return ed0.call(this, c); } finally { sub = null; } };
  // hero: after three seconds standing still the low-ready loop gives way to a slow breathing / weight-shift loop
  const pd0 = PP.draw; PP.draw = function (c) {
    const t = G.time; let i = this._idl; if (!i || i.t > t) i = this._idl = { x: this.x, y: this.y, since: t, t };
    if (Math.abs(this.x - i.x) > .4 || Math.abs(this.y - i.y) > .4 || this.target || this.firing || this.reloadT > 0) i.since = t;
    i.x = this.x; i.y = this.y; i.t = t; sub = null;
    if (HP.idleAnim.on && t - i.since > HP.idleAnim.heroAfter && this.w && this.w.up) { const to = 'u_' + this.w.up + '_idle'; if (has('hero', to)) sub = { ch: 'hero', from: 'u_' + this.w.up + '_low', to, f: A.frame('hero', to, t - i.since) }; }
    try { return pd0.call(this, c); } finally { sub = null; }
  };

  // ------------------------------------------------------------------ portraits
  const PORT = HP.portraits = { hero: 'assets/img/port_hero.webp', boss: 'assets/img/port_boss.webp', surgeon: 'assets/img/port_surgeon.webp', vane: 'assets/img/port_vane.webp', guard: 'assets/img/port_guard.webp', officer: 'assets/img/port_officer.webp' };
  HP.portraitOf = e => PORT[e.type] || PORT[e.spr] || (e.def && e.def.boss ? PORT.boss : e.def && e.def.officer ? PORT.officer : PORT.guard);
  // boss intro card: small, top centre, never takes input, gone in about three seconds
  const css = document.createElement('style'); css.textContent = `
  #boss-card{position:fixed;left:50%;top:6px;transform:translate(-50%,-140%);display:flex;align-items:center;gap:9px;padding:4px 12px 4px 4px;background:rgba(6,7,10,.96);border:1px solid rgba(255,128,64,.55);border-left:3px solid #ff8040;pointer-events:none;user-select:none;-webkit-user-select:none;opacity:0;z-index:6;transition:transform .32s cubic-bezier(.2,1.4,.4,1),opacity .25s ease-out;font-family:inherit}
  #boss-card.on{transform:translate(-50%,0);opacity:1}
  #boss-card.out{transform:translate(-50%,-20%);opacity:0;transition:transform .5s ease-in,opacity .5s ease-in}
  #boss-card img{width:46px;height:46px;object-fit:cover;object-position:50% 22%;display:block;filter:contrast(1.1) brightness(1.25)}
  #boss-card b{display:block;font-size:12px;letter-spacing:.14em;color:#ffd9c2;font-weight:800;white-space:nowrap}
  #boss-card i{display:block;font-style:normal;font-size:8.5px;letter-spacing:.2em;color:#ff8040;margin-top:2px;white-space:nowrap}`;
  document.head.appendChild(css);
  let cardEl = null, cardT = 0;
  const hideCard = now => { if (!cardEl) return; clearTimeout(cardT); if (now) { cardEl.className = ''; return; } cardEl.className = 'out'; };
  HP.bossCard = (e, secs) => {
    if (!cardEl) { cardEl = document.createElement('div'); cardEl.id = 'boss-card'; cardEl.setAttribute('aria-hidden', 'true'); cardEl.innerHTML = '<img alt=""><span><b></b><i></i></span>'; document.body.appendChild(cardEl); }
    const tag = e.type === 'boss' ? (/kessler/i.test(e.name) ? 'THE WARDEN' : 'WARDEN') : 'TARGET';
    cardEl.querySelector('img').src = HP.portraitOf(e); cardEl.querySelector('b').textContent = String(e.name || e.def.name).toUpperCase(); cardEl.querySelector('i').textContent = tag;
    cardEl.className = ''; void cardEl.offsetWidth; cardEl.className = 'on'; clearTimeout(cardT); cardT = setTimeout(() => hideCard(false), (secs || 3) * 1000);
  };
  // fires the first time a boss is in combat (the foe bosses raise their banner at the same moment; Kessler has no banner of his own)
  const us0 = G.updateSecurity; G.updateSecurity = function (dt) {
    const r = us0.apply(this, arguments);
    for (const e of G.enemies) if (e.def.boss && !e._card && !e.dead && e.state === 'combat') { e._card = 1; HP.bossCard(e, 3); }
    return r;
  };
  { const go0 = HP.go; HP.go = function (where) { if (where !== 'play') hideCard(true); return go0.apply(this, arguments); }; }
  { const st0 = G.start; G.start = function (m) { hideCard(true); return st0.apply(this, arguments); }; }
  for (const k of ['boss', 'surgeon', 'vane']) { const im = new Image(); im.src = PORT[k]; }

  // story panels: story.js keeps its crop table private, but a panel may name any assets/img/<img>.jpg with a focus point, so
  // panels spoken by the Wraith or by Vane are pointed at the wide portrait renders here. Off by default (HP.portraitStory = true turns it on): the renders read weaker than the paintings in the ink treatment.
  HP.portraitStory = false;
  const WIDE = { wraith: { img: 'port_hero_w', x: .6, y: .42, z: 1, gain: .5 }, vane: { img: 'port_vane_w', x: .62, y: .4, z: 1, gain: .5 } };
  if (HP.story && HP.story.scene) {
    const sc0 = HP.story.scene; HP.story.scene = function () {
      const s = sc0.apply(this, arguments); if (!s || !s.panels || !HP.portraitStory) return s;
      for (const p of s.panels) { const w = p && p.who ? (/wraith/i.test(p.who) ? WIDE.wraith : /vane/i.test(p.who) ? WIDE.vane : null) : null; if (w) { p.a = null; Object.assign(p, w); } }
      return s;
    };
  }

  // ------------------------------------------------------------------ club and villa props
  // p_<name>.webp, 96 px per tile, registered here because the stock loader only knows .png/.jpg. The manifest entries are added
  // after the stock loader has taken its list, and the boot waits for both.
  const PROPS = { toilet: [96, 96], washbasin: [96, 96], yacht_tender: [256, 139], yacht_capstan: [256, 213], yacht_raft: [256, 134], yacht_helm: [256, 157], clubbar: [96, 288], djbooth: [288, 96], booth: [192, 96], speaker: [96, 96], bartable: [192, 96], dtable: [192, 96], gpiano: [192, 96], fourposter: [192, 96], vsofa: [192, 96], fountain: [192, 192], statue: [192, 96], winerack: [192, 96] };
  const ld0 = HP.assets.load; HP.assets.load = function (onProgress) {
    const base = ld0.call(this, onProgress), mine = [];
    for (const k of Object.keys(PROPS)) {
      const n = 'p_' + k, d = PROPS[k]; HP.manifest[n] = { w: d[0], h: d[1], cx: d[0] / 2, cy: d[1] / 2 };
      mine.push(new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = 'assets/img/' + n + '.webp'; HP.assets.img[n] = im; }));
    }
    return Promise.all([base, Promise.all(mine)]);
  };
  // speaker stacks either side of the DJ booth (decor: drawn on the floor, no collision, nothing else changes)
  { const m = HP.missions.club; if (m && m.decor && !m.decor.some(d => d[1] === 'speaker')) m.decor.push([0, 'speaker', 18.6, 7.6], [0, 'speaker', 27.4, 7.6]); }
})();
