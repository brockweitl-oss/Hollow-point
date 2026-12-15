'use strict';
// first-run experience: a softer drop-in, a coach line on the first contract, calmer banners, a reason on the fail screen
(function () {
  const HP = window.HP, G = HP.game, U = HP.ui, F = HP.fx, T = HP.T || 48, EP = HP.Enemy.prototype, PP = HP.Player.prototype;
  const fmt = s => Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2);

  // ---- contract 1 opener: the terrace man stands at the rail looking out, his back to the ropes, and the lift brings a lighter squad
  { const m = HP.missions && HP.missions.tower; if (m) {
    const e = m.enemies.find(q => q[0] === 0 && q[1] === 'rifle' && q[3] === 28 && q[5] && q[5].light); if (e) { e[2] = 24.5; e[3] = 28.6; e[4] = null; e[5] = { light: 1, face: Math.PI / 2 }; }
    m.reinforce.squad = ['rifle', 'guard', 'striker', 'officer']; } }

  // ---- where to go when the objective is on another floor
  HP.wayTo = (p, lvl) => { let best = null, bd = 1e9; const tryP = (x, y) => { const d = HP.dist(p.x, p.y, x, y); if (d < bd) { bd = d; best = { x, y }; } };
    for (const k of (G.mission.links || [])) for (const [a, b] of [[k.a, k.b], [k.b, k.a]]) if (a.level === p.level && b.level === lvl) tryP(a.x, a.y);
    for (const a of (G.anchors || [])) { if (p.level === 1 && lvl === 0) tryP(a.x, a.y); else if (p.level === 0 && lvl === 1 && a.used && !a.hang && a.land) tryP(a.land.x, a.land.y); }
    return best; };

  // ---- run state
  const start0 = G.start; G.start = function (m) { const r = start0.apply(this, arguments); G.ob = { grace: 4, lvl: G.player.level, alarmAt: 0, seenAt: 0, by: null, land: 0, c: {} }; return r; };

  // ---- drop-in grace: for a few seconds after you arrive on a floor, nobody picks you up at full speed
  const eu0 = EP.update; EP.update = function (dt) { const O = G.ob; if (!O || !(O.grace > 0) || this.dead || this.state === 'combat') return eu0.apply(this, arguments);
    const s0 = this.sus; const r = eu0.apply(this, arguments); if (this.sus > s0 && this.state !== 'combat') this.sus = s0 + (this.sus - s0) * .2; return r; };
  const us0 = G.updateSecurity; G.updateSecurity = function (dt) { const O = G.ob, p = G.player; if (!O) return us0.apply(this, arguments);
    const d0 = O.grace > 0 ? (G.cams || []).map(c => c.det) : null; const r = us0.apply(this, arguments);
    if (d0) (G.cams || []).forEach((c, i) => { if (c.det > d0[i]) c.det = d0[i] + (c.det - d0[i]) * .2; });
    if (p.level !== O.lvl) { O.lvl = p.level; O.grace = 4; if (!O.land) O.land = G.time; } O.grace -= dt;
    if (G.alarm.on && !O.alarmAt) O.alarmAt = G.time; if (G.alert === 3 && !O.seenAt) O.seenAt = G.time;
    coach(O, p); return r; };
  const hit0 = PP.hit; PP.hit = function (b) { if (G.ob && b) { const o = b.owner || b.src; G.ob.by = (o && (o.name || (o.def && o.def.name) || o.type)) || G.ob.by; } return hit0.apply(this, arguments); };

  // ---- coach: one line in the tip bar, first contract only, until it has been cleared once
  function coach(O, p) {
    if (U.tipsOff || U.showingUseHint || U.screen !== 'play' || p.dead || G.raid || !G.mission || G.mission.id !== 'tower' || (HP.profile.cleared || {}).tower) return;
    const S = G.stats, o = G.objective(), C = O.c; let s = null;
    const once = (k, secs) => { if (!C[k]) C[k] = G.time; return G.time - C[k] < secs; };
    if (G.alert === 3 && once('seen', 9)) s = HP.input.desktop ? 'Press Q near cover. Hold the left mouse button to lean out and fire. Release it to duck.' : 'Seen. Tap COVER to slide to a wall or desk. Drag AIM toward a guard to peek and fire. Release to duck back. Break line of sight and they lose you.';
    else if (p.level === 1 && !O.land) s = HP.input.desktop ? 'Approach a roof ring and press E to rappel. The middle rope lands behind a guard.' : 'Walk to a ring on the roof edge and tap RAPPEL. The middle rope drops you beside a guard looking the other way.';
    else if (p.level === 0 && G.alert < 2 && !S.kills && !S.takedowns && G.time - O.land < 45) s = HP.input.desktop ? 'Press C to crouch. Stay out of his torch beam and press V from behind.' : 'He is watching the city. CROUCH, keep out of his torch beam, come up behind him and tap MELEE.';
    else if (p.level === 0 && G.alert < 2 && o && o.id === 'drive' && (S.kills || S.takedowns) && once('safe', 9)) s = HP.input.desktop ? 'Follow the amber arrow to the safe. You can shoot the camera with the left mouse button.' : 'Follow the amber arrow to the safe. A camera shows a pale wedge: tap it to shoot it out.';
    else if (o && o.id === 'exfil' && p.level === 0 && once('exfil', 14)) s = 'You have the drive. Follow the arrow to a rope or the stairs, then the helipad on the roof.';
    if (s) { U.tip = s; U.tipT = 3; }
  }

  // ---- banners: nothing repeats, nothing redundant during a fight, and two never fight for the same space
  const MINOR = { 'CAMERA HAS YOU': 1, 'BODY ON CAMERA': 1, 'BODY FOUND': 1 }; const lastB = {}; const Q = [];
  const ban0 = U.banner; U.banner = function (title, sub, color, life) {
    // A changed extraction route supersedes the previous pickup prompt.
    if (G.mission?.id==='tower' || G.mission?.id==='docks') {
      if (title==='DRIVE CARRIED' && G.obj.slip?.done) return;
      if (title==='MANIFEST CARRIED' && G.obj.kessler?.done) return;
      if (['DRIVE CARRIED','MANIFEST CARRIED','SIGNED SLIP CARRIED','EVIDENCE FILED'].includes(title)) {
        for(let i=Q.length-1;i>=0;i--) if(/ (CARRIED|SECURED)$/.test(Q[i][0])) Q.splice(i,1);
        return ban0.call(this,title,sub,color,life);
      }
    }
    const now = performance.now(); if (lastB[title] && now - lastB[title] < 12000 && MINOR[title]) return; lastB[title] = now;
    if (MINOR[title] && U.screen === 'play' && (G.alert === 3 || (G.alarm && G.alarm.on))) { U.addFeed(title + (sub ? ': ' + sub : ''), color); return; }
    if (U.ban && U.ban.t < 1.3 && U.screen === 'play') { if (Q.length < 3) Q.push([title, sub, color, life]); return; }
    return ban0.call(this, title, sub, color, life); };
  setInterval(() => { if (U.screen !== 'play') { Q.length = 0; return; } if (Q.length && (!U.ban || U.ban.t >= 1.3)) ban0.apply(U, Q.shift()); }, 150);

  // ---- floating words step up instead of printing on top of each other
  const text0 = F.text; F.text = function (x, y, s, color, level, big) { for (let i = 0; i < 4; i++) { if (!F.texts.some(q => q.level === level && q.t < .5 && Math.abs(q.x - x) < 70 && Math.abs(q.y - q.t * 30 - y) < 13)) break; y -= 15; } return text0.call(this, x, y, s, color, level, big); };

  // ---- subtitles keep off the action buttons on a phone
  if (window.matchMedia && matchMedia('(pointer:coarse)').matches) { const st = document.createElement('style'); st.textContent = '#hp-sub{left:41%;max-width:38vw}'; document.head.appendChild(st); }

  // ---- the briefing hint on a phone: touch only, short enough to fit
  if (window.matchMedia && matchMedia('(pointer:coarse)').matches) { const k = document.querySelector('#scr-brief .keys'); if (k) k.textContent = 'Tap a lamp or camera to shoot it · drag AIM toward a guard to fire · tap your weapon to swap guns'; }

  // ---- the fail screen says what went wrong and one thing to try
  const res0 = U.results; U.results = function (win) { const r = res0.apply(this, arguments); let h = document.getElementById('res-hint');
    if (!h) { h = document.createElement('p'); h.id = 'res-hint'; h.style.cssText = 'margin:2px auto 10px;max-width:560px;font-size:12.5px;line-height:1.45;color:#ffcf70;text-align:center'; const a = document.getElementById('res-sub'); if (a && a.parentNode) a.parentNode.insertBefore(h, a.nextSibling); }
    const O = G.ob, S = G.stats; let s = '';
    if (!win && O && !G.raid) { const by = O.by ? 'Last hit from ' + O.by + '. ' : '';
      if (O.alarmAt) s = by + 'The alarm went up at ' + fmt(O.alarmAt) + '. Use ACT at an intact panel to silence it. Cut every panel to prevent another alarm.';
      else if (S.spotted && !S.takedowns) s = by + 'You were seen ' + S.spotted + (S.spotted === 1 ? ' time' : ' times') + ' and never got behind anyone. Next time: CROUCH in the dark, come from behind and tap MELEE.';
      else s = by + 'Next time: tap COVER to slide behind a wall or a desk, aim at a guard to peek and fire, then release to duck back.'; }
    h.textContent = s; h.style.display = s ? 'block' : 'none'; return r; };
})();
