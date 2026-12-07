// Sandbox approach ladder. Nothing is picked up front: every contract starts as GHOST and what you do moves you along
// GHOST > KNOCKOUT > HUNTER > RAMPAGE, one way only. The map is a set of problems (way in, alarm, lights, guards, each
// objective, way out), each with several answers built from what is really there. The briefing lists them; in play one
// line names your tier and the nearest opportunity.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, EP = HP.Enemy.prototype, dist = HP.dist;
  const ORDER = ['ghost', 'ko', 'hunter', 'loud'];
  const DEF = {
    ghost: { name: 'GHOST', col: '#7fd0a0', pay: 600, rule: 'nobody touched but the target, never seen' },
    ko: { name: 'KNOCKOUT', col: '#8fd0ff', pay: 480, rule: 'hands only: takedowns, nobody shot but the target' },
    hunter: { name: 'HUNTER', col: '#ffd060', pay: 380, rule: 'guards die quietly, one at a time, no alarm' },
    loud: { name: 'RAMPAGE', col: '#ff6a5a', pay: 300, rule: 'alarm up or open firefight: finish it standing' },
  };
  const active = m => !!m && m.id !== 'prologue';
  const keysFor = m => !active(m) ? [] : m.raid ? ['loud'] : ORDER.slice();
  const fails = m => { const o = []; if (m.maxAlarms === 0) o.push('the alarm sounds'); else if (m.maxAlarms === 1) o.push('the alarm sounds twice'); for (const ev of m.events || []) if (ev.flee) o.push('the target reaches his car (he runs when shooting starts)'); if (m.startTimer) o.push('the ' + Math.round(m.startTimer.t / 60) + ' minute timer runs out'); return o; };

  // the problems of a contract and the answers to each, for the briefing
  function problems(m) {
    const out = [], objs = m.objectives || [], flee = (m.events || []).some(e => e.flee);
    if (m.raid) { out.push(['THE SIEGE', ['hold cover and let them come', 'DEAD EYE each wave as it bunches', 'flash the doorway, then push']]); return out; }
    const inn = []; if ((m.anchors || []).length) inn.push((m.anchors.length) + ' rope points off the roof edge'); inn.push('the doors, when the patrol has passed'); inn.push('a floor vent under the patrol line'); out.push(['WAY IN', inn]);
    if ((m.alarms || []).length) out.push(['THE ALARM', ['cut the ' + m.alarms.length + ' panels: no alarm, no kill squad', 'leave them and never be seen', 'let it ring and hold the squad from cover']]);
    out.push(['THE LIGHTS', ['pull the breaker: they are blind without a torch on you', 'tap lamps to shoot them out one room at a time', 'leave them on and use the furniture']]);
    out.push(['THE GUARDS', ['slip past: crouch, dark, behind their backs', 'takedown from behind, then locker, low cover or shadow', 'suppressed shots, one at a time, bodies hidden', 'flash the room, DEAD EYE, fight from cover']]);
    for (const o of objs) { if (o.kind === 'zone') continue; out.push([o.text.toUpperCase(), o.kind === 'kill' ? ['takedown from behind', 'one suppressed shot from the dark', 'DEAD EYE him and his escort together'].concat(flee ? ['a loud shot anywhere and he runs for his car'] : []) : ['walk in unseen while the room is empty', 'clear the room first, quietly', 'take it under fire and shoot your way out']]); }
    const z = objs.find(o => o.kind === 'zone'); if (z) out.push(['WAY OUT', [z.text, 'the way you came in, if it is still quiet', 'through the kill squad, if it is not']]);
    return out;
  }
  // what is physically on the map, for the in-play hint line
  function opps(m) {
    const o = [];
    for (const pn of G.panels) o.push({ k: 'ALARM PANEL', t: 'cut it: no alarm, no kill squad', at: pn, done: () => pn.dead });
    for (const bx of G.power.boxes) o.push({ k: 'BREAKER', t: 'kill the lights, they go blind', at: { x: bx.sx || bx.x, y: bx.sy || bx.y, level: bx.level }, done: () => !G.power.on });
    for (const v of (G.s2 && G.s2.vents) || []) o.push({ k: 'VENT', t: 'crawl under the patrols', at: v, done: () => false });
    for (const h of G.hides || []) o.push({ k: 'LOCKER', t: 'hide, or stash a body', at: { x: h.ex, y: h.ey, level: h.level }, done: () => false });
    if (m.reinforce && !m.raid) o.push({ k: 'KILL SQUAD ENTRY', t: 'take COVER facing it', at: m.reinforce, done: () => false, min: 3 });
    return o;
  }
  const guardsOf = () => G.enemies.filter(e => !e.reinforce && e.type !== 'dog' && !e.vip && !e.tag && !e.def.boss && e.weapon);

  const st0 = G.start; G.start = m => {
    st0(m); const on = active(m);
    G.rt = { on, tier: on && m.raid ? 3 : 0, key: on ? (m.raid ? 'loud' : 'ghost') : null, steps: [], i: 0, ko: 0, lethal: 0, fight: 0, t: 0, opps: on ? opps(m) : [], near: null, guards: on ? guardsOf() : [] };
    if (on && !m.raid) U.addFeed('You go in a GHOST. Touch a guard: KNOCKOUT. Kill one: HUNTER. Alarm: RAMPAGE. No way back', DEF.ghost.col);
  };
  const k0 = EP.kill; EP.kill = function (o) {
    const was = this.dead, R = G.rt, td = !!(o && o.takedown) && !!G.player.tdStealth; const r = k0.call(this, o);
    if (!was && R && R.on) { const target = this.tag || this.vip || this.def.boss; if (td) { R.ko++; this.gko = true; if (!target) F.text(this.x, this.y - 30, 'KNOCKED OUT', '#8fd0ff', this.level); } else if (!target && this.type !== 'dog') R.lethal++; }
    return r;
  };
  const want = R => { const S = G.stats; if (S.alarms || R.fight > 3) return [3, S.alarms ? 'the alarm is up' : 'open firefight']; if (R.lethal) return [2, 'a guard is dead']; if (R.ko) return [1, 'a guard was touched']; if (S.spotted) return [1, 'you were seen']; return [0, '']; };
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    us0(dt); const R = G.rt; if (!R || !R.on || G.done) return; if (G.alert === 3) R.fight += dt;
    R.t -= dt; if (R.t > 0) return; R.t = .25;
    const w = want(R); if (w[0] > R.tier) { const from = DEF[R.key]; R.tier = w[0]; R.key = ORDER[R.tier]; const D = DEF[R.key]; U.addFeed(from.name + ' > ' + D.name + '  ' + w[1] + '. No way back', D.col); HP.audio.play('ui', null, null, .6, .8); }
    const p = G.player; let b = null, bd = 300; for (const q of R.opps) { if (q.at.level != null && q.at.level !== p.level) continue; if ((q.min || 0) > R.tier) continue; let dn = false; try { dn = q.done(); } catch (e) { } if (dn) continue; const d = dist(q.at.x, q.at.y, p.x, p.y); if (d < bd) { bd = d; b = q; } } R.near = b;
  };

  // HUD: tier chip plus the nearest opportunity, and one marker on it
  const d0 = U.draw; U.draw = function (c, W, H, rdt) {
    const r = d0.apply(U, arguments); const R = G.rt; if (U.screen !== 'play' || !R || !R.on) return r;
    const k = I.uiScale || 1, D = DEF[R.key], y = 60 * k + (G.dir && G.dir.timer ? 24 * k : 0), q = R.near;
    const str = D.name + (q ? '   ' + q.k + ' nearby: ' + q.t : '');
    c.save(); c.font = `600 ${9.5 * k}px system-ui,-apple-system,Segoe UI,sans-serif`; c.textAlign = 'center'; const w = Math.min(W * .56, c.measureText(str).width + 16 * k);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(W / 2 - w / 2, y - 10 * k, w, 14 * k); c.fillStyle = D.col; c.fillRect(W / 2 - w / 2, y - 10 * k, 2, 14 * k); c.fillText(str, W / 2 + 1, y, W * .55); c.restore();
    return r;
  };
  const ds0 = G.drawSecurity; G.drawSecurity = (c, p, L, onS, t) => {
    ds0(c, p, L, onS, t); const R = G.rt, q = R && R.on && R.near; if (!q) return; const a = q.at, col = DEF[R.key].col, pl = .5 + Math.sin(t * 4) * .5, y = a.y - 30 - pl * 4;
    c.save(); c.strokeStyle = col; c.globalAlpha = .5 + pl * .3; c.lineWidth = 2; c.beginPath(); c.moveTo(a.x, y - 6); c.lineTo(a.x + 5, y); c.lineTo(a.x, y + 6); c.lineTo(a.x - 5, y); c.closePath(); c.stroke(); c.restore();
  };

  // results: the tier you finished on
  const res0 = U.results; U.results = function (win) {
    const r = res0.apply(this, arguments); const R = G.rt; let el = document.getElementById('res-route'); if (el) el.remove();
    if (!win || !R || !R.on) return r; const D = DEF[R.key], P = HP.profile, id = G.mission.id, gs = R.guards, dead = gs.filter(e => e.dead).length;
    const pay = Math.round(D.pay * (1 + (G.tier || 0) * .15)); P.gold = (P.gold || 0) + pay; P.routes = P.routes || {}; (P.routes[id] = P.routes[id] || {})[R.key] = 1; HP.saveProfile();
    el = document.createElement('p'); el.id = 'res-route'; el.style.cssText = 'margin:6px 0 0;font-size:12.5px;letter-spacing:.04em;color:' + D.col;
    el.textContent = 'FINISHED AS ' + D.name + '  +' + pay + ' gold   ' + R.ko + ' knocked out, ' + dead + ' of ' + gs.length + ' guards down';
    const sub = document.getElementById('res-hint') || document.getElementById('res-sub'); if (sub && sub.parentNode) sub.parentNode.insertBefore(el, sub.nextSibling);
    return r;
  };

  // briefing: the ladder, then every problem with its answers, then what fails the contract
  const css = document.createElement('style'); css.textContent = '#br-obj{max-height:88vh;overflow:auto}#br-plan{margin:8px 0;border-top:1px solid rgba(255,255,255,.12);border-bottom:1px solid rgba(255,255,255,.12);padding:7px 0}#br-obj li.bonus{font-size:11px;padding-top:1px;padding-bottom:1px}#br-plan .rt-h{font-size:10px;letter-spacing:.28em;color:#8b97a5;margin:0 0 5px}#br-plan .rt-lad{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:4px;font-size:10.5px;letter-spacing:.08em}#br-plan .rt-lad span{padding:3px 7px;border:1px solid currentColor;background:rgba(255,255,255,.05)}#br-plan .rt-lad i{color:#6d7885;font-style:normal}#br-plan .rt-rule{font-size:10.5px;color:#aeb8c4;line-height:1.4;margin-bottom:6px}#br-plan .rt-p{font-size:11px;line-height:1.4;color:#e3e8ee;margin:0 0 4px}#br-plan .rt-p b{display:block;font-size:9.5px;letter-spacing:.2em;color:#d9a441;font-weight:600}#br-plan .rt-p em{font-style:normal;color:#6d7885;padding:0 4px}#br-plan .rt-fail{font-size:10.5px;color:#ff9a80;margin-top:5px;line-height:1.4}';
  document.head.appendChild(css);
  function paint() {
    const box = document.getElementById('br-obj'), m = HP.mission && HP.mission(); if (!box || !m) return; const old = document.getElementById('br-plan'); if (old) old.remove();
    const ks = keysFor(m); if (!ks.length) return; const done = ((HP.profile.routes || {})[m.id]) || {}, f = fails(m), mul = 1 + Math.max(0, HP.CAMPAIGN.indexOf(m.id)) * .15;
    let h = '<div class="rt-h">APPROACH</div><div class="rt-lad">' + ks.map(k => `<span style="color:${DEF[k].col}">${done[k] ? '✓ ' : ''}${DEF[k].name} +${Math.round(DEF[k].pay * mul)}</span>`).join('<i>›</i>') + '</div>';
    h += '<div class="rt-rule">' + (m.raid ? 'A siege: there is no quiet way.' : 'You go in a GHOST. What you do moves you right, never back: touch a guard, kill a guard, raise the alarm. You are paid for where you finish.') + '</div><div class="rt-h">OPTIONS</div>';
    for (const [name, opts] of problems(m)) h += '<p class="rt-p"><b>' + name + '</b>' + opts.join('<em>or</em>') + '</p>';
    if (f.length) h += '<div class="rt-fail">Contract fails if ' + f.join(', or ') + '.</div>';
    const d = document.createElement('div'); d.id = 'br-plan'; d.innerHTML = h; const fb = box.querySelector('li.bonus'); if (fb) box.insertBefore(d, fb); else box.appendChild(d);
  }
  const go0 = HP.go; HP.go = function (w) { const r = go0.apply(this, arguments); if (w === 'brief') paint(); return r; };
  HP.routes = { DEF, ORDER, problems, keysFor };
})();
