// Approaches: every contract can be done four ways, each a short numbered plan built from what is really on the map
// (alarm panels, the breaker, floor vents, the garrison, the kill squad's entry point, the way out). Pick one on the briefing,
// follow the step line under the objective, keep to its rule and it pays a bonus.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, EP = HP.Enemy.prototype, dist = HP.dist;
  const DEF = {
    ghost: { name: 'GHOST', col: '#7fd0a0', pay: 600, rule: 'Nobody touched but the target. Never spotted. No alarm.' },
    ko: { name: 'KNOCKOUT', col: '#8fd0ff', pay: 500, rule: 'Takedowns from behind only. Nobody shot but the target. No alarm.' },
    hunter: { name: 'HUNTER', col: '#ffd060', pay: 500, rule: 'Every guard down, one at a time. No alarm.' },
    loud: { name: 'RAMPAGE', col: '#ff6a5a', pay: 350, rule: 'Go loud. Drop two thirds of the garrison and walk out.' },
  };
  const keysFor = m => !m || m.id === 'prologue' ? [] : m.raid ? ['loud'] : ['ghost', 'ko', 'hunter', 'loud'];
  const near = (list, s, lvl) => { let b = null, bd = 1e9; for (const q of list || []) { if (lvl != null && q.level !== lvl) continue; const d = dist(q.x, q.y, s.x, s.y); if (d < bd) { bd = d; b = q; } } return b; };
  const fails = m => { const o = []; if (m.maxAlarms === 0) o.push('the alarm sounds'); else if (m.maxAlarms === 1) o.push('the alarm sounds twice'); for (const ev of m.events || []) if (ev.flee) o.push('the target reaches his car (he runs when shooting starts)'); if (m.startTimer) o.push('the ' + Math.round(m.startTimer.t / 60) + ' minute timer runs out'); return o; };

  // the plan for one approach. live: bound to the running contract; otherwise just the wording for the briefing
  function build(m, key, live) {
    const s = m.start || { x: 0, y: 0, level: 0 }, st = [], objs = m.objectives || [];
    const add = (t, at, done, n) => st.push({ t, at, done, n });
    const panels = live ? G.panels : (m.alarms || []), pn = near(panels, s, s.level) || panels[0];
    const boxes = live ? G.power.boxes : (m.power || []), bx = boxes.find(b => b.fix) || boxes[0];
    const vt = live ? near((G.s2 && G.s2.vents) || [], s, s.level) : { x: 0, y: 0 };
    const guards = live ? G.enemies.filter(e => !e.reinforce && e.type !== 'dog' && !e.vip && !e.tag && !e.def.boss && e.weapon) : [];
    const alive = () => guards.filter(e => !e.dead), nearG = () => { const p = G.player; return near(alive(), p, p.level) || near(alive(), p); };
    const todo = () => objs.some(o => o.kind !== 'zone' && !G.obj[o.id].done);
    const panelStep = () => { if (pn) add('Cut the alarm panel first: no alarm, no kill squad', () => pn, () => pn.dead || !G.panels.some(q => !q.dead)); };
    const powerStep = t => { if (bx) add(t, () => ({ x: bx.sx || bx.x, y: bx.sy || bx.y, level: bx.level }), () => !G.power.on); };
    const ventStep = () => { if (vt) add('Crawl the floor vent to get behind the patrols', () => vt, () => !!G.player.s2vent); };
    const objSteps = note => { for (const o of objs) if (o.kind !== 'zone') add(o.text + (o.kind === 'kill' && note ? note : ''), () => o, () => G.obj[o.id].done); };
    const exfil = t => { const o = objs.find(q => q.kind === 'zone'); if (o) add(t || o.text, () => o, () => G.obj[o.id].done); };
    if (key === 'ghost') {
      panelStep(); powerStep('Kill the power at the breaker: in the dark they cannot see you'); ventStep();
      objSteps(' (the only body you leave)'); exfil('Slip out the way you came: ' + ((objs.find(q => q.kind === 'zone') || {}).text || 'exfil'));
    } else if (key === 'ko') {
      panelStep(); add('Knock out the nearest guard: come up behind him, MELEE', nearG, () => G.rt.ko >= 1);
      add('Hide him: a locker, low cover or deep shadow', () => { const b = G.bodies.find(q => q.e && q.e.level === G.player.level && !q.tuck); return b ? near(G.hides || [], b, b.level) || b : null; }, () => G.bodies.some(b => b.stash || b.tuck));
      ventStep(); objSteps(' (he is the exception)'); exfil();
    } else if (key === 'hunter') {
      panelStep(); powerStep('Kill the power: hunt them in the dark');
      add('Take them one at a time, unseen. Hide each body', nearG, () => !alive().length, () => alive().length + ' left');
      objSteps(); exfil();
    } else {
      if (!m.raid) add('Flash the nearest room and open fire', nearG, () => G.alert === 3 || G.stats.kills > 0);
      objSteps();
      if (m.reinforce && !m.raid) add('Kill squad comes in at the marked point: take COVER, DEAD EYE them', () => m.reinforce, () => !todo() && !G.enemies.some(e => e.reinforce && !e.dead && e.state === 'combat'));
      exfil(m.raid ? null : 'Get out before the next squad: ' + ((objs.find(q => q.kind === 'zone') || {}).text || 'exfil'));
    }
    st.guards = guards; return st;
  }
  const broken = R => { const S = G.stats, k = R.key; if (k === 'ghost') return R.lethal ? 'a guard died' : R.ko ? 'a guard was touched' : S.spotted ? 'you were spotted' : S.alarms ? 'the alarm went up' : null; if (k === 'ko') return R.lethal ? 'a guard was killed' : S.alarms ? 'the alarm went up' : null; if (k === 'hunter') return S.alarms ? 'the alarm went up' : null; return null; };
  const met = R => { const why = broken(R); if (why) return why; const gs = R.steps.guards, dead = gs.filter(e => e.dead).length; if (R.key === 'ko' && !R.ko) return 'nobody was knocked out'; if (R.key === 'hunter' && dead < gs.length) return (gs.length - dead) + ' guards still standing'; if (R.key === 'loud' && gs.length && dead < gs.length * .66) return 'too few of them dropped'; return null; };

  const st0 = G.start; G.start = m => {
    st0(m); const P = HP.profile, ks = keysFor(m), key = ks.indexOf(P.routeSel) >= 0 ? P.routeSel : null;
    G.rt = { key, steps: key ? build(m, key, true) : [], i: 0, ko: 0, lethal: 0, off: null, t: 0 };
    if (key) U.addFeed(DEF[key].name + ' PLAN  ' + G.rt.steps.length + ' steps. Follow the line under the objective', DEF[key].col);
  };
  const k0 = EP.kill; EP.kill = function (o) {
    const was = this.dead, R = G.rt, td = !!(o && o.takedown) && !!G.player.tdStealth; const r = k0.call(this, o);
    if (!was && R) { const target = this.tag || this.vip || this.def.boss; if (td) { R.ko++; this.gko = true; if (!target) F.text(this.x, this.y - 30, 'KNOCKED OUT', '#8fd0ff', this.level); } else if (!target && this.type !== 'dog') R.lethal++; }
    return r;
  };
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    us0(dt); const R = G.rt; if (!R || !R.key || G.done) return; R.t -= dt; if (R.t > 0) return; R.t = .25;
    const n = R.steps.length; for (let j = n - 1; j >= R.i; j--) { let d = false; try { d = R.steps[j].done(); } catch (e) { d = false; } if (d) { if (j + 1 > R.i) { R.i = j + 1; HP.audio.play('ui', null, null, .5, 1.3); if (R.i < n) U.addFeed('STEP ' + (R.i + 1) + '/' + n + '  ' + R.steps[R.i].t, DEF[R.key].col); } break; } }
    if (!R.off) { const why = broken(R); if (why) { R.off = why; U.addFeed(DEF[R.key].name + ' BONUS LOST  ' + why + '. The steps still stand', '#ff9a80'); } }
  };
  const cur = () => { const R = G.rt; return R && R.key && R.i < R.steps.length ? R.steps[R.i] : null; };
  const target = () => { const s = cur(); if (!s || !s.at) return null; let a = null; try { a = s.at(); } catch (e) { a = null; } return a && a.x != null ? a : null; };

  // HUD: one line under the objective, a marker in the world, an arrow at the screen edge
  const d0 = U.draw; U.draw = function (c, W, H, rdt) {
    const r = d0.apply(U, arguments); const R = G.rt, s = cur(); if (U.screen !== 'play' || !s) return r;
    const k = I.uiScale || 1, D = DEF[R.key], p = G.player, y = 60 * k + (G.dir && G.dir.timer ? 24 * k : 0);
    const str = D.name + ' ' + (R.i + 1) + '/' + R.steps.length + '  ' + s.t + (s.n ? '  (' + s.n() + ')' : '') + (R.off ? '  · no bonus' : '');
    c.save(); c.font = `600 ${9.5 * k}px system-ui,-apple-system,Segoe UI,sans-serif`; c.textAlign = 'center'; const w = Math.min(W * .56, c.measureText(str).width + 16 * k);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(W / 2 - w / 2, y - 10 * k, w, 14 * k); c.fillStyle = R.off ? '#8b97a5' : D.col; c.fillRect(W / 2 - w / 2, y - 10 * k, 2, 14 * k); c.fillText(str, W / 2 + 1, y, W * .55); c.restore();
    const a = target(), o = G.objective(); if (!a || (o && Math.abs(o.x - a.x) < 4 && Math.abs(o.y - a.y) < 4)) return r;
    const at = a.level == null || a.level === p.level ? a : (HP.wayTo && HP.wayTo(p, a.level)); if (!at) return r;
    const sp = HP.worldToScreen(at.x, at.y); if (sp.x < 30 || sp.x > W - 30 || sp.y < 30 || sp.y > H - 30) { const an = Math.atan2(sp.y - H / 2, sp.x - W / 2), x = W / 2 + Math.cos(an) * W * .43, yy = H / 2 + Math.sin(an) * H * .38; c.save(); c.translate(HP.clamp(x, 30, W - 30), HP.clamp(yy, 60, H - 30)); c.rotate(an); c.fillStyle = D.col; c.beginPath(); c.moveTo(9, 0); c.lineTo(-5, -6); c.lineTo(-2, 0); c.lineTo(-5, 6); c.fill(); c.restore(); }
    return r;
  };
  const ds0 = G.drawSecurity; G.drawSecurity = (c, p, L, onS, t) => {
    ds0(c, p, L, onS, t); const a = target(); if (!a || (a.level != null && a.level !== p.level)) return; const o = G.objective(); if (o && Math.abs(o.x - a.x) < 4 && Math.abs(o.y - a.y) < 4) return;
    const col = DEF[G.rt.key].col, pl = .5 + Math.sin(t * 4) * .5, y = a.y - 30 - pl * 4; c.save(); c.strokeStyle = col; c.globalAlpha = .55 + pl * .35; c.lineWidth = 2; c.beginPath(); c.moveTo(a.x, y - 7); c.lineTo(a.x + 6, y); c.lineTo(a.x, y + 7); c.lineTo(a.x - 6, y); c.closePath(); c.stroke();
    c.globalAlpha = .25 + pl * .2; c.beginPath(); c.arc(a.x, a.y, 20 + pl * 4, 0, 7); c.stroke(); c.restore();
  };

  // results: did the approach hold, and what it paid
  const res0 = U.results; U.results = function (win) {
    const r = res0.apply(this, arguments); const R = G.rt; let el = document.getElementById('res-route'); if (el) el.remove();
    if (!win || !R || !R.key) return r; const D = DEF[R.key], why = met(R), P = HP.profile, id = G.mission.id;
    el = document.createElement('p'); el.id = 'res-route'; el.style.cssText = 'margin:6px 0 0;font-size:12.5px;letter-spacing:.04em';
    if (why) { el.style.color = '#aeb8c4'; el.textContent = D.name + ' approach not kept: ' + why + '.'; }
    else { const pay = Math.round(D.pay * (1 + (G.tier || 0) * .15)); P.gold = (P.gold || 0) + pay; P.routes = P.routes || {}; (P.routes[id] = P.routes[id] || {})[R.key] = 1; HP.saveProfile(); el.style.color = D.col; el.textContent = D.name + ' APPROACH COMPLETE  +' + pay + ' gold'; }
    const sub = document.getElementById('res-hint') || document.getElementById('res-sub'); if (sub && sub.parentNode) sub.parentNode.insertBefore(el, sub.nextSibling);
    return r;
  };

  // briefing: pick the approach, read the steps, see what fails the contract
  const css = document.createElement('style'); css.textContent = '#br-obj{max-height:88vh;overflow:auto}#br-plan{margin:8px 0;border-top:1px solid rgba(255,255,255,.12);border-bottom:1px solid rgba(255,255,255,.12);padding:7px 0}#br-obj li.bonus{font-size:11px;padding-top:1px;padding-bottom:1px}#br-plan .rt-h{font-size:10px;letter-spacing:.28em;color:#8b97a5;margin-bottom:5px}#br-plan .rt-tabs{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px}#br-plan button{font:inherit;font-size:10.5px;letter-spacing:.08em;padding:4px 8px;min-height:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.18);color:#cfd6de;cursor:pointer}#br-plan button.on{background:rgba(255,255,255,.14);border-color:currentColor}#br-plan ol{margin:0 0 5px 0;padding:0 0 0 17px;font-size:11.5px;line-height:1.42;color:#e3e8ee}#br-plan ol li{padding:0;list-style:decimal}#br-plan ol li::before{display:none}#br-plan .rt-rule{font-size:10.5px;color:#aeb8c4;line-height:1.4}#br-plan .rt-fail{font-size:10.5px;color:#ff9a80;margin-top:3px;line-height:1.4}';
  document.head.appendChild(css);
  function paint() {
    const box = document.getElementById('br-obj'), m = HP.mission && HP.mission(); if (!box || !m) return; const old = document.getElementById('br-plan'); if (old) old.remove();
    const ks = keysFor(m); if (!ks.length) return; const P = HP.profile; if (P.routeSel !== 'none' && ks.indexOf(P.routeSel) < 0) P.routeSel = ks[0];
    const sel = P.routeSel, done = (P.routes || {})[m.id] || {}, f = fails(m), D = DEF[sel];
    let h = '<div class="rt-h">APPROACH</div><div class="rt-tabs">' + ks.map(k => `<button data-rt="${k}" class="${k === sel ? 'on' : ''}" style="color:${DEF[k].col}">${done[k] ? '✓ ' : ''}${DEF[k].name}</button>`).join('') + `<button data-rt="none" class="${sel === 'none' ? 'on' : ''}">NO PLAN</button></div>`;
    if (D) h += '<ol>' + build(m, sel, false).map(s => '<li>' + s.t + '</li>').join('') + '</ol><div class="rt-rule">Bonus +' + Math.round(D.pay * (1 + Math.max(0, HP.CAMPAIGN.indexOf(m.id)) * .15)) + ' gold if: ' + D.rule + '</div>';
    else h += '<div class="rt-rule">No plan: objectives only, no approach bonus.</div>';
    if (f.length) h += '<div class="rt-fail">Contract fails if ' + f.join(', or ') + '.</div>';
    const d = document.createElement('div'); d.id = 'br-plan'; d.innerHTML = h; const fb = box.querySelector('li.bonus'); if (fb) box.insertBefore(d, fb); else box.appendChild(d);
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#br-plan [data-rt]'); if (!b) return; HP.profile.routeSel = b.dataset.rt; HP.saveProfile(); HP.audio.play('ui', null, null, .5); paint(); });
  const go0 = HP.go; HP.go = function (w) { const r = go0.apply(this, arguments); if (w === 'brief') paint(); return r; };
  HP.routes = { DEF, build, keysFor };
})();
