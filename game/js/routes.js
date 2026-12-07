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
    ko: { name: 'KNOCKOUT', col: '#8fd0ff', pay: 480, rule: 'hands only: takedowns and fists knock out, bullets and finishers kill' },
    hunter: { name: 'HUNTER', col: '#ffd060', pay: 380, rule: 'guards die quietly, one at a time, no alarm' },
    loud: { name: 'RAMPAGE', col: '#ff6a5a', pay: 300, rule: 'alarm up or open firefight: finish it standing' },
  };
  const active = m => !!m && m.id !== 'prologue' && !m.training;
  const keysFor = m => !active(m) ? [] : m.raid ? ['loud'] : ORDER.slice();
  const fails = m => { const o = []; if (m.maxAlarms === 0) o.push('the alarm sounds'); else if (m.maxAlarms === 1) o.push('the alarm sounds twice'); for (const ev of m.events || []) if (ev.flee) o.push('the target reaches his car (he runs when shooting starts)'); if (m.startTimer) o.push('the ' + Math.round(m.startTimer.t / 60) + ' minute timer runs out'); return o; };

  // the problems of a contract and the answers to each, for the briefing
  function problems(m) {
    if (m.options && m.options.length) return m.options;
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
    if (on && !m.raid) U.addFeed('You go in a GHOST. Touch a guard: KNOCKOUT. Kill one: HUNTER. Alarm: RAMPAGE. Leave no witness and no body in the light to go quiet again', DEF.ghost.col);
  };
  const k0 = EP.kill; EP.kill = function (o) {
    const was = this.dead, R = G.rt, td = !!(o && (o.takedown || o.ko)); const r = k0.call(this, o);
    if (!was && R && R.on) { const target = this.tag || this.vip || this.def.boss; if (td) { R.ko++; this.gko = true; if (!target) F.text(this.x, this.y - 30, 'KNOCKED OUT', '#8fd0ff', this.level); } else if (!target && this.type !== 'dog') R.lethal++; }
    return r;
  };
  const want = R => { const S = G.stats; if (G.alarm.on || R.fight > 3) return [3, G.alarm.on ? 'the alarm is up' : 'open firefight']; if (S.alarms) return [2, 'the alarm was raised']; if (R.lethal > (R.le0 || 0)) return [2, 'a guard is dead']; if (R.ko > (R.ko0 || 0)) return [1, 'a guard was touched']; if (S.spotted > (R.sp0 || 0)) return [1, 'you were seen']; return [0, '']; };
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    us0(dt); const R = G.rt; if (!R || !R.on || G.done) return; if (G.alert === 3) R.fight += dt; else if (G.alert === 0) R.fight = 0;
    R.t -= dt; if (R.t > 0) return; R.t = .25;
    // going quiet again: nobody alive who knows, nothing left lying in the light, and the building has settled
    if (R.tier > 0 && !G.mission.raid) { const floor = G.stats.alarms ? 2 : 0, quiet = G.alert === 0 && !G.alarm.on && !(G.cautionT > 0) && HP.guardsKnow() === 0 && !G.bodies.some(b => b.e && !b.stash && !b.tuck && (b.found || G.lightAt(b.level, b.x, b.y) > .3));
      R.calm = quiet && R.tier > floor ? (R.calm || 0) + .25 : 0;
      if (R.calm >= 12) { R.calm = 0; const from = DEF[R.key]; R.tier = floor; R.key = ORDER[floor]; R.ko0 = R.ko; R.le0 = R.lethal; R.sp0 = G.stats.spotted; R.fight = 0; HP.guardsCalm(); const D = DEF[R.key]; U.addFeed(from.name + ' > ' + D.name + '  nobody left who knows, nothing left to find', D.col); HP.audio.play('ui', null, null, .6, 1.4); } }
    const w = want(R); if (w[0] > R.tier) { const from = DEF[R.key]; R.tier = w[0]; R.key = ORDER[R.tier]; const D = DEF[R.key]; U.addFeed(from.name + ' > ' + D.name + '  ' + w[1], D.col); HP.audio.play('ui', null, null, .6, .8); }
    const p = G.player; let b = null, bd = 300; for (const q of R.opps) { if (q.at.level != null && q.at.level !== p.level) continue; if ((q.min || 0) > R.tier) continue; let dn = false; try { dn = q.done(); } catch (e) { } if (dn) continue; const d = dist(q.at.x, q.at.y, p.x, p.y); if (d < bd) { bd = d; b = q; } } R.near = b;
  };

  // HUD: tier chip plus the nearest opportunity, and one marker on it
  const d0 = U.draw; U.draw = function (c, W, H, rdt) {
    const r = d0.apply(U, arguments); const R = G.rt; if (U.screen !== 'play' || !R || !R.on) return r;
    const k = I.uiScale || 1, D = DEF[R.key], y = 60 * k + (G.dir && G.dir.timer ? 24 * k : 0) + (G.alarm.on ? 13 * k : 0), q = R.near;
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
  const css = document.createElement('style'); css.textContent = '#br-obj{max-height:88vh;overflow:auto}#br-plan{margin:8px 0;border-top:1px solid rgba(255,255,255,.12);border-bottom:1px solid rgba(255,255,255,.12);padding:7px 0}#br-obj li.bonus{font-size:11px;padding-top:1px;padding-bottom:1px}#br-plan .rt-h{font-size:10px;letter-spacing:.28em;color:#8b97a5;margin:0 0 5px}#br-plan .rt-lad{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:4px;font-size:10.5px;letter-spacing:.08em}#br-plan .rt-lad span{padding:3px 7px;border:1px solid currentColor;background:rgba(255,255,255,.05)}#br-plan .rt-lad i{color:#6d7885;font-style:normal}#br-plan .rt-rule{font-size:10.5px;color:#aeb8c4;line-height:1.4;margin-bottom:6px}#br-plan .rt-p{font-size:11px;line-height:1.4;color:#e3e8ee;margin:0 0 4px}#br-plan .rt-p b{display:block;font-size:9.5px;letter-spacing:.2em;color:#d9a441;font-weight:600}#br-plan .rt-p em{font-style:normal;color:#6d7885;padding:0 4px}#rt-map{display:block;width:100%;border:1px solid rgba(255,255,255,.14);margin:0 0 4px}#br-plan .rt-lv{display:flex;gap:4px;margin-bottom:4px}#br-plan .rt-lv button{font:inherit;font-size:10px;letter-spacing:.08em;padding:3px 7px;min-height:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.18);color:#cfd6de}#br-plan .rt-lv button.on{background:rgba(255,255,255,.16);color:#fff}#br-plan .rt-key{font-size:9.5px;color:#aeb8c4;line-height:1.7;margin-bottom:4px}#br-plan .rt-key i{display:inline-block;width:7px;height:7px;margin:0 3px 0 7px;vertical-align:middle}#br-plan .rt-fail{font-size:10.5px;color:#ff9a80;margin-top:5px;line-height:1.4}';
  document.head.appendChild(css);
  // intel map: the floor plan as the handler knows it, with posts, patrol lines, cameras, panels, breaker, targets, ways in and out
  let intelLv = 0;
  function drawIntel(cv, m, lv) {
    const rows = m.levels[lv] || m.levels[0], h = rows.length, w = Math.max(...rows.map(r => r.length)), T = HP.T, dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth || 300, s = cw / w;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(h * s * dpr); cv.style.height = Math.round(h * s) + 'px'; const c = cv.getContext('2d'); c.setTransform(dpr * s, 0, 0, dpr * s, 0, 0); c.fillStyle = '#06090d'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = HP.TILE[rows[y][x] || ' '] || HP.TILE[' ']; if (d.void) continue; c.fillStyle = d.wall ? '#5b6876' : d.glass ? '#4f8fb0' : d.low ? '#3a4552' : d.hedge ? '#2c4a36' : d.water ? '#12303f' : d.door ? '#b08a4a' : d.stairs || d.elevator ? '#7d6bb0' : d.outside ? '#151c24' : '#1d2630'; c.fillRect(x, y, 1.03, 1.03); }
    const px = v => v / T, dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, box = (x, y, r, col) => { c.fillStyle = col; c.fillRect(x - r, y - r, r * 2, r * 2); c.strokeStyle = '#000'; c.lineWidth = .12; c.strokeRect(x - r, y - r, r * 2, r * 2); };
    for (const e of m.enemies || []) { if (e[0] !== lv) continue; const o = e[5] || {}, tgt = o.tag || o.vip || o.boss; if (e[4] && e[4].length > 1) { c.strokeStyle = 'rgba(255,110,90,.45)'; c.lineWidth = .14; c.setLineDash([.4, .35]); c.beginPath(); e[4].forEach((q, i) => i ? c.lineTo(q[0] + .5, q[1] + .5) : c.moveTo(q[0] + .5, q[1] + .5)); c.closePath(); c.stroke(); c.setLineDash([]); } if (!tgt) dot(e[2] + .5, e[3] + .5, e[1] === 'heavy' || e[1] === 'shield' ? .62 : .46, e[1] === 'sniper' ? '#ff9a3a' : '#ff5a4a'); }
    for (const q of m.cameras || []) if (q[0] === lv) { c.save(); c.translate(q[1], q[2]); c.rotate(q[3] || 0); c.fillStyle = 'rgba(120,200,255,.22)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 4.2, -.42, .42); c.fill(); c.fillStyle = '#8fd0ff'; c.fillRect(-.45, -.3, .9, .6); c.restore(); }
    for (const q of m.lasers || []) if (q[0] === lv) { c.strokeStyle = '#ff3a5a'; c.lineWidth = .16; c.beginPath(); c.moveTo(q[1], q[2]); c.lineTo(q[3], q[4]); c.stroke(); }
    for (const q of m.alarms || []) if (q.level === lv) box(px(q.x), px(q.y), .62, '#ffb030');
    for (const q of m.power || []) if (q.level === lv) box(px(q.sx || q.x), px(q.sy || q.y), .62, '#58a6ff');
    for (const k of m.links || []) for (const q of [k.a, k.b]) if (q.level === lv) box(px(q.x), px(q.y), .5, '#a58cf0');
    for (const a of m.anchors || []) { if (lv !== 1) continue; c.strokeStyle = '#7fd0a0'; c.lineWidth = .2; c.beginPath(); c.arc(a.tx + .5, a.ty + .5, .6, 0, 7); c.stroke(); }
    let n = 0; c.font = '700 1.5px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const o of m.objectives || []) { n++; if (o.level !== lv) continue; const x = px(o.x), y = px(o.y), z = o.kind === 'zone'; c.fillStyle = z ? '#7fe0a0' : '#ffd060'; c.beginPath(); c.moveTo(x, y - 1.15); c.lineTo(x + 1.15, y); c.lineTo(x, y + 1.15); c.lineTo(x - 1.15, y); c.fill(); c.fillStyle = '#10151b'; c.fillText(z ? 'X' : String(n), x, y + .08); }
    if (m.start && m.start.level === lv) { const x = px(m.start.x), y = px(m.start.y); dot(x, y, .75, '#fff'); dot(x, y, .45, '#2f8f5a'); }
    c.font = '600 1.25px system-ui,sans-serif'; for (const r of (m.intel && m.intel.rooms) || []) if (r.level === lv) { c.fillStyle = 'rgba(0,0,0,.55)'; const tw = c.measureText(r.name).width; c.fillRect(r.x + .5 - tw / 2 - .3, r.y - .35, tw + .6, 1.7); c.fillStyle = '#dfe6ee'; c.fillText(r.name, r.x + .5, r.y + .55); }
  }
  function intelHTML(m) {
    const nl = m.levels.length, names = m.levelNames || [], cnt = k => (m[k] || []).length, g = (m.enemies || []).filter(e => !(e[5] && (e[5].tag || e[5].vip || e[5].boss))).length;
    let h = '<div class="rt-h">INTEL</div>'; if (nl > 1) h += '<div class="rt-lv">' + m.levels.map((_, i) => `<button data-lv="${i}" class="${i === intelLv ? 'on' : ''}">${names[i] || 'LEVEL ' + (i + 1)}</button>`).join('') + '</div>';
    h += '<canvas id="rt-map"></canvas><div class="rt-key"><i style="background:#fff;border-radius:50%"></i>you <i style="background:#ff5a4a;border-radius:50%"></i>guard post, dashes = patrol <i style="background:#ffd060;transform:rotate(45deg)"></i>objective <i style="background:#ffb030"></i>alarm panel <i style="background:#58a6ff"></i>breaker <i style="background:#8fd0ff"></i>camera <i style="background:#a58cf0"></i>stairs <i style="background:#7fe0a0;transform:rotate(45deg)"></i>exit' + (cnt('anchors') ? ' <i style="border:2px solid #7fd0a0;border-radius:50%;background:none"></i>rope point' : '') + '</div>';
    h += '<div class="rt-rule">' + g + ' guards on site, ' + cnt('cameras') + ' cameras, ' + cnt('lasers') + ' tripwires, ' + cnt('alarms') + ' alarm panels (all must be cut to silence the alarm), ' + (m.generator ? 'breaker with a backup generator' : 'breaker, no backup') + (m.reinforce ? '. Kill squad of ' + m.reinforce.squad.length + ' on any alarm.' : '.') + ((m.intel && m.intel.notes) || []).map(t => ' ' + t).join('') + '</div>' + (HP.vary ? '<div class="rt-rule" style="color:#d9a441">' + HP.vary.line() + '</div>' : '');
    return h;
  }
  function paint() {
    const box = document.getElementById('br-obj'), m = HP.mission && HP.mission(); if (!box || !m) return; if (intelLv >= m.levels.length || paint.m !== m.id) intelLv = m.start ? m.start.level : 0; paint.m = m.id; const old = document.getElementById('br-plan'); if (old) old.remove();
    const ks = keysFor(m); if (!ks.length) return; const done = ((HP.profile.routes || {})[m.id]) || {}, f = fails(m), mul = 1 + Math.max(0, HP.CAMPAIGN.indexOf(m.id)) * .15;
    let h = '<div class="rt-h">APPROACH</div><div class="rt-lad">' + ks.map(k => `<span style="color:${DEF[k].col}">${done[k] ? '✓ ' : ''}${DEF[k].name} +${Math.round(DEF[k].pay * mul)}</span>`).join('<i>›</i>') + '</div>';
    h += '<div class="rt-rule">' + (m.raid ? 'A siege: there is no quiet way.' : 'You go in a GHOST. What you do moves you right: touch a guard (fists and takedowns only knock out), kill a guard (bullets, finishers), raise the alarm. Silence everyone who knows before the radio call, hide the bodies, and you are a GHOST again. You are paid for where you finish.') + '</div>' + intelHTML(m) + (HP.gtypeBrief ? HP.gtypeBrief(m) : '') + '<div class="rt-h">OPTIONS</div>';
    for (const [name, opts] of problems(m)) h += '<p class="rt-p"><b>' + name + '</b>' + opts.join('<em>or</em>') + '</p>';
    if (f.length) h += '<div class="rt-fail">Contract fails if ' + f.join(', or ') + '.</div>';
    const d = document.createElement('div'); d.id = 'br-plan'; d.innerHTML = h; const fb = box.querySelector('li.bonus'); if (fb) box.insertBefore(d, fb); else box.appendChild(d);
    const cv = document.getElementById('rt-map'); if (cv) { try { drawIntel(cv, m, intelLv); } catch (e) { cv.remove(); } }
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#br-plan [data-lv]'); if (!b) return; intelLv = +b.dataset.lv; paint(); });
  const go0 = HP.go; HP.go = function (w) { const r = go0.apply(this, arguments); if (w === 'brief') paint(); return r; };
  // pause screen: where you stand and what ends the contract
  const pz0 = HP.pause; HP.pause = function () { const r = pz0.apply(this, arguments); const scr = document.getElementById('scr-pause'), R = G.rt; let el = document.getElementById('pz-rt'); if (el) el.remove(); if (!scr || !R || !R.on || U.screen !== 'pause') return r;
    const m = G.mission, D = DEF[R.key], f = fails(m), left = G.panels.filter(q => !q.dead).length, o = G.objective();
    el = document.createElement('div'); el.id = 'pz-rt'; el.style.cssText = 'max-width:520px;margin:6px auto 10px;font-size:12px;line-height:1.5;color:#cfd6de;text-align:center';
    el.innerHTML = '<div style="color:' + D.col + ';letter-spacing:.14em;font-weight:600">' + D.name + '</div>' + (o ? '<div>Now: ' + o.text + '</div>' : '') + '<div style="color:#aeb8c4">Alarm panels live: ' + left + ' of ' + G.panels.length + ' · alarms raised: ' + G.stats.alarms + (m.maxAlarms != null ? ' (limit ' + m.maxAlarms + ')' : '') + ' · guards who know: ' + (HP.guardsKnow ? HP.guardsKnow() : 0) + '</div>' + (f.length ? '<div style="color:#ff9a80">Fails if ' + f.join(', or ') + '.</div>' : '');
    const h = scr.querySelector('h2') || scr.firstElementChild; if (h && h.parentNode) h.parentNode.insertBefore(el, h.nextSibling); return r; };
  HP.routes = { DEF, ORDER, problems, keysFor };
})();
// the three stand-alone contracts: always open, listed after the campaign
(function () { const X = ['gala', 'grid', 'tenement'].filter(id => HP.missions[id]); for (const id of X) if (HP.CAMPAIGN.indexOf(id) < 0) HP.CAMPAIGN.push(id); const u0 = HP.unlocked; if (u0) HP.unlocked = function () { const r = u0.apply(this, arguments); for (const id of X) if (r.indexOf(id) < 0) r.push(id); return r; }; })();
