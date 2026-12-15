// Sandbox approach ladder. Nothing is picked up front: every contract starts as GHOST and what you do moves you along
// GHOST > KNOCKOUT > HUNTER > RAMPAGE, with a return to Ghost once the building settles. The map is a set of problems (way in, alarm, lights, guards, each
// objective, way out), each with several answers built from what is really there. The briefing lists them; in play one
// line names your tier and the nearest opportunity.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, EP = HP.Enemy.prototype, dist = HP.dist;
  const ORDER = ['ghost', 'ko', 'hunter', 'loud'];
  const DEF = HP.APPROACH = {
    ghost: { name: 'GHOST', col: '#7fd0a0', pay: 600, rule: 'stay unseen, or clear every witness and conceal exposed bodies to recover Ghost' },
    ko: { name: 'KNOCKOUT', col: '#8fd0ff', pay: 480, rule: 'hands only: takedowns and fists knock out, bullets and finishers kill' },
    hunter: { name: 'HUNTER', col: '#ffd060', pay: 380, rule: 'guards die quietly, one at a time, no alarm' },
    loud: { name: 'RAMPAGE', col: '#ff6a5a', pay: 300, rule: 'alarm up or open firefight: finish it standing' },
  };
  const active = m => !!m && m.id !== 'prologue' && !m.training;
  const keysFor = m => !active(m) ? [] : m.raid ? ['loud'] : ORDER.slice();
  const fails = m => { const o = []; if (m.maxAlarms === 0) o.push('the alarm sounds'); else if (m.maxAlarms === 1) o.push('the alarm sounds twice'); for (const ev of m.events || []) if (ev.flee) o.push('the target reaches his car (he runs when shooting starts)'); if (m.startTimer) o.push('the ' + Math.round(m.startTimer.t / 60) + ' minute timer runs out'); return o; };

  const entrances = {
    tower: ["OFFICE SKYLIGHT",1,10,14,0,10,14,"The skylight opens over the office. The roof stairs lead to the security corridor."],
    audit: ["SERVICE HATCH",1,28,8,0,28,8,"Reach the east security room from the roof hatch or take the corridor from the stairwell."],
    docks: ["CULVERT GRATE",0,21,19,0,23,19,"The culvert passes under the warehouse wall. The truck doors open onto the loading bay."],
    burn: ["LOADING WINDOW",0,21,20,0,23,20,"Use the loading window to bypass the yard or take the double doors between the charge sites."],
    club: ["KITCHEN WINDOW",0,4,12,0,6,12,"Enter through the kitchen window or wait for a gap at the lobby. The office opens onto the east alley."],
    hospital: ["WARD WINDOW",1,5,12,1,10,12,"The west window opens behind the ward curtains. The service and reception stairs reach opposite ends of the basement."],
    metro: ["DRAIN GRATE",1,6,22,0,15,27,"The storm drain reaches the pump room below Platform B. The maintenance stairs lead onto the platform."],
    villa: ["STUDY WINDOW",0,13,11,0,15,11,"The west study window bypasses the central hall. The gatehouse line still needs to be cut."],
    yacht: ["GALLEY HATCH",1,42,8,1,42,10,"The service hatch leads from the starboard passage into the galley. The engine-room hatch is aft."],
    casino: ["LAUNDRY CHUTE",1,8,21,0,8,15,"Use the laundry chute for the vault level or take the staff stairs."]
  };
  const tilePoint = (level, tx, ty) => ({ level, x: (tx + .5) * HP.T, y: (ty + .5) * HP.T, passage: true });
  for (const [id, [name, a, x, y, b, u, v]] of Object.entries(entrances)) {
    const m = HP.missions[id];
    // Some contracts inherit a floor plan, including its link array.
    m.links = [...m.links.filter(k => !k.passage), { name, passage: true, a: tilePoint(a,x,y), b: tilePoint(b,u,v) }];
  }

  const roomOptions = {
    tower: [["PENTHOUSE OFFICE","Drop through the office skylight while the lobby patrol is away.","Take the stairs and call the lift in the lobby before opening the safe."],["HELIPAD","Return through the skylight.","Circle behind the rooftop machinery from the stairwell."]],
    docks: [["DISPATCH","Use the loading bell before opening the manifest safe.","Approach the office from the rear service door."],["LOADING BAY","Move between the loading pillars to face Kessler.","Work around the shelving to approach the bay from the office."],["WATERFRONT","Use the culvert to leave the warehouse.","Return through the yard behind the container stacks."]],
    audit: [["VOSS'S OFFICE","Watch Voss's circuit from the office doorway.","Use the elevator roll check to draw the corridor patrol away."],["SECURITY WING","Follow Orlov's corridor patrol.","Use the service hatch to reach the east wing from the roof."],["ROOF TERRACE","Use the hatch beside the security wing.","Return by the stairs and approach the pad behind the rooftop plant."]],
    metro: [["SIGNAL ROOM","Enter the platforms through the street maintenance hut.","Ring last call in the ticket hall before taking the public stairs."],["FRONT CAR","Move through the car from its open doors.","Cross the platform after shutting down its lights."],["WEST TUNNEL","Work back along the edge of the platform.","Use the cars to break sight on the way to the tunnel."]],
    club: [["VIP LOUNGE","Use the dance crowd to approach the lounge.","Drop the floor lights from the DJ console."],["BACK OFFICE","Take Rusk's card to the books.","Use the east alley to reach the office door and hack the safe."],["STREET","Exit through the back office to the east alley.","Cross the lobby after the floor clears."]],
    burn: [["FUEL STORE","Cross the yard between container stacks.","Come through the loading window and double back to the store."],["LOADING BAY","Start the belt before crossing the bay.","Wait for the heavy to clear the charge site."],["SITE OFFICE","Reach the office from the shelving aisles.","Work around the bay pillars to the other office door."],["YARD GATE","Cross the yard while the clock runs.","Use the loading window to bypass the warehouse doors."]],
    hospital: [["RECORDS","Take the service stairs to the basement.","Use the basement vent to cross toward Records."],["OPERATING THEATRE","Reach the corridor through the ward window.","Page the orderly before travelling from recovery to the theatre."],["AMBULANCE BAY","Return to the service strip.","Cross the main corridor behind the ward curtains."]],
    casino: [["SECURITY OFFICE","Search the pit boss for a card.","Read the security-room code."],["VAULT LEVEL","Enter from the staff stairs.","Use the laundry chute to enter the basement."],["LEDGER ROOM","Wait for the patrol before taking the ledgers.","Draw attention upstairs with the jackpot test before going below."],["LOADING DOCK","Return by the staff stairs.","Take the chute back to the gaming floor."]],
    villa: [["GATEHOUSE","Wait for the grounds patrol to pass before cutting the line.","Use the garden hedges to break sight on the way in."],["STUDY","Enter through the west window.","Take the hall and ring the service bell to draw attention away."],["EAST BEDROOM","Approach the Broker through the house.","Work around the garden to reach the east side."],["CLIFF PATH","Leave through the study window.","Follow the outer garden toward the northwest path."]],
    yacht: [["ENGINE ROOM OR BRIDGE","Go below from the aft hatch and disable the engines.","Climb to the bridge and disable the radio."],["CHAIRMAN'S CABIN","Take the forward lobby stairs to the lower corridor.","Enter through the engine room and cross the crew mess."],["HELIPAD","Reach the upper deck from the forward lobby.","Use the aft stairs and cross the sun deck under the foghorn."],["SWIM PLATFORM","Take the aft stairs back to the stern.","Use the forward lobby stairs, then the side deck."]],
    raid: [["THE YARD","Move to cover between waves while the surviving guards converge.","Tag the Warden when he crosses the loading bay."],["WATER EXIT","Check the remaining wave count before returning to the water.","Leave from cover once the last wave is clear."]]
  };

  // the problems of a contract and the answers to each, for the briefing
  function problems(m) {
    if (m.options && m.options.length) return m.options;
    const out = [], objs = m.objectives || [], flee = (m.events || []).some(e => e.flee);
    if (roomOptions[m.id]) {
      if (entrances[m.id]) out.push(['WAY IN', [entrances[m.id][7]]]);
      for (const [name, ...choices] of roomOptions[m.id]) out.push([name, choices]);
      return out;
    }
    if (m.raid) { out.push(['THE SIEGE', ['hold cover and let them come', 'DEAD EYE each wave as it bunches', 'flash the doorway, then push']]); return out; }
    if (m.roomControl) out.push([m.roomControl.room.toUpperCase(), [m.roomControl.description]]);
    const inn = []; if ((m.anchors || []).length) inn.push((m.anchors.length) + ' rope points off the roof edge'); inn.push('the doors, when the patrol has passed'); inn.push('a floor vent under the patrol line'); out.push(['WAY IN', entrances[m.id] ? [entrances[m.id][7], ...inn.slice(-1)] : inn]);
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
    for (const link of m.links || []) if (link.passage) for (const at of [link.a, link.b]) {
      o.push({ k: link.name, t: 'ACT to cross', at, done: () => false });
    }
    for (const pn of G.panels) o.push({ k: 'ALARM PANEL', t: 'cut it: no alarm, no kill squad', at: pn, done: () => pn.dead });
    for (const bx of G.power.boxes) o.push({ k: 'BREAKER', t: 'kill the lights, they go blind', at: { x: bx.sx || bx.x, y: bx.sy || bx.y, level: bx.level }, done: () => !G.power.on });
    for (const v of (G.s2 && G.s2.vents) || []) o.push({ k: 'VENT', t: 'crawl under the patrols', at: v, done: () => false });
    for (const h of G.hides || []) o.push({ k: 'LOCKER', t: 'hide, or stash a body', at: { x: h.ex, y: h.ey, level: h.level }, done: () => false });
    if (m.reinforce && !m.raid) o.push({ k: 'KILL SQUAD ENTRY', t: 'take COVER facing it', at: m.reinforce, done: () => false, min: 3 });
    return o;
  }
  const guardsOf = () => G.enemies.filter(e => !e.reinforce && !e.vip && !e.tag && !e.def.boss && e.weapon);

  const st0 = G.start; G.start = m => {
    st0(m); const on = active(m);
    G.rt = { on, mission: m.id, history: [], reason: m.raid ? 'This was a siege.' : 'Wraith entered undetected.', tier: on && m.raid ? 3 : 0, key: on ? (m.raid ? 'loud' : 'ghost') : null, steps: [], i: 0, ko: 0, lethal: 0, fight: 0, t: 0, opps: on ? opps(m) : [], near: null, guards: on ? guardsOf() : [] };
    if (on && !m.raid) U.addFeed('You go in a GHOST. Touch a guard: KNOCKOUT. Kill one: HUNTER. Alarm: RAMPAGE. Leave no witness and no body in the light to go quiet again', DEF.ghost.col);
  };
  const k0 = EP.kill; EP.kill = function (o) {
    const was = this.dead, pending = this.callT > 0 && this.gdCall0 > 0, R = G.rt, td = !!(o && (o.takedown || o.ko)); const r = k0.call(this, o);
    if (!was && this.dead && R && R.on) {
      if (pending) HP.witnessEvent('interrupt', this.name + ' went down before the radio report', this, this);
      HP.witnessEvent('down', this.name + (td ? ' was knocked unconscious' : ' died'), this, this);
      const target = this.tag || this.vip || this.def.boss; if (!td && o && (o.weaponKind || o.shot)) R.shot = (R.shot || 0) + 1; if (td) { if (!target) R.ko++; this.gko = true; if (!target) F.text(this.x, this.y - 30, 'KNOCKED OUT', '#8fd0ff', this.level); } else if (!target) R.lethal++; }
    return r;
  };
  const want = R => { const S = G.stats; if (G.alarm.on || R.fight > 3) return [3, G.alarm.on ? 'the alarm is up' : 'open firefight']; if (S.alarms > (R.alarm0 || 0)) return [2, 'the alarm was raised']; if (R.lethal > (R.le0 || 0)) return [2, 'a guard is dead']; if (R.ko > (R.ko0 || 0)) return [1, 'a guard was touched']; if (S.spotted > (R.sp0 || 0)) return [1, 'you were seen']; return [0, '']; };
  function escalate(R) {
    const [tier, reason] = want(R);
    if (tier <= R.tier) return;
    const from = DEF[R.key]; R.tier = tier; R.key = ORDER[tier]; R.reason = { 'the alarm is up':'A live alarm raised the approach to Rampage.',
      'open firefight':'A sustained firefight raised the approach to Rampage.',
      'the alarm was raised':'An earlier alarm remained on record.',
      'a guard is dead':'A guard died during this phase of the contract.',
      'a guard was touched':'A guard was knocked unconscious during this phase.',
      'you were seen':'Wraith was identified during this phase.' }[reason];
    const label = DEF[R.key].name;
    HP.witnessEvent('approach', label + ' after ' + reason, G.player);
    U.addFeed(from.name + ' > ' + label + '  ' + reason, DEF[R.key].col);
    HP.audio.approachCue(R.key);
  }
  const us0 = G.updateSecurity; G.updateSecurity = dt => {
    us0(dt); const R = G.rt; if (!R || !R.on || G.done) return; if (G.alert === 3 && G.time - (G.player.an.fireAt ?? -99) < 3.5) R.fight += dt; else if (G.alert === 0) R.fight = 0;
    R.t -= dt; if (R.t > 0) return; R.t = .25;
    // going quiet again: nobody alive who knows, nothing left lying in the light, and the building has settled
    if (R.tier > 0 && !G.mission.raid) { const floor = 0, quiet = G.alert === 0 && !G.alarm.on && !(G.cautionT > 0) && HP.guardsKnow() === 0 && !HP.pendingWitnesses() && !G.bodies.some(b => b.e && !b.stash && !b.tuck && (b.found || G.lightAt(b.level, b.x, b.y) > .3));
      R.calm = quiet && R.tier > floor ? (R.calm || 0) + .25 : 0;
      if (R.calm >= 12) { R.calm = 0;
        R.reason = 'The search settled, no active guard retained contact, and no exposed body remained.';
        HP.witnessEvent('recovery', 'Ghost recovered after the search settled', G.player);
         const from = DEF[R.key]; R.tier = floor; R.key = ORDER[floor]; R.alarm0 = G.stats.alarms; R.ko0 = R.ko; R.le0 = R.lethal; R.sp0 = G.stats.spotted; R.fight = 0; HP.guardsCalm(); const D = DEF[R.key]; U.addFeed(from.name + ' > ' + D.name + '  nobody left who knows, nothing left to find', D.col); HP.audio.approachCue(R.key); } }
    escalate(R);
    const p = G.player; let b = null, bd = 300; for (const q of R.opps) { if (q.at.level != null && q.at.level !== p.level) continue; if ((q.min || 0) > R.tier) continue; let dn = false; try { dn = q.done(); } catch (e) { } if (dn) continue; const d = dist(q.at.x, q.at.y, p.x, p.y); if (d < bd) { bd = d; b = q; } } R.near = b;
  };

  // HUD: tier chip plus the nearest opportunity, and one marker on it
  const d0 = U.draw; U.draw = function (c, W, H, rdt) {
    const r = d0.apply(U, arguments); const R = G.rt; if (U.screen !== 'play' || !R || !R.on || G.alert>=2 || HP.opt?.quietView && !R.near) return r;
    const k = I.uiScale || 1, D = DEF[R.key], y = U.hudNext != null ? U.hudNext + 4 * k : (W < H ? 188 : 60) * k + (G.dir && G.dir.timer ? 24 * k : 0) + (G.alarm.on ? 13 * k : 0), q = R.near;
    const str = D.name + (HP.secroom?.tag?.() || '') + (q ? '   ' + q.k + ' nearby: ' + q.t : '');
    c.save(); c.font = `600 ${9.5 * k}px system-ui,-apple-system,Segoe UI,sans-serif`; c.textAlign = 'center'; const w = Math.min(W * .56, c.measureText(str).width + 16 * k);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(W / 2 - w / 2, y - 10 * k, w, 14 * k); c.fillStyle = D.col; c.fillRect(W / 2 - w / 2, y - 10 * k, 2, 14 * k); c.fillText(str, W / 2 + 1, y, W * .55); c.restore();
    return r;
  };
  const ds0 = G.drawSecurity; G.drawSecurity = (c, p, L, onS, t) => {
    ds0(c, p, L, onS, t);
    for (const k of G.mission.links || []) if (k.passage) for (const at of [k.a, k.b]) {
      if (at.level !== p.level || !onS(at.x, at.y, 32)) continue;
      c.save(); c.translate(at.x, at.y); c.fillStyle = '#202b32'; c.strokeStyle = '#84979f';
      c.fillRect(-12,-8,24,16); c.strokeRect(-12,-8,24,16);
      for (let x = -8; x < 12; x += 5) c.strokeRect(x,-6,1,12);
      c.restore();
    }
    const R = G.rt, q = R && R.on && R.near; if (!q) return; const a = q.at, col = DEF[R.key].col, pl = .5 + Math.sin(t * 4) * .5, y = a.y - 30 - pl * 4;
    c.save(); c.strokeStyle = col; c.globalAlpha = .5 + pl * .3; c.lineWidth = 2; c.beginPath(); c.moveTo(a.x, y - 6); c.lineTo(a.x + 5, y); c.lineTo(a.x, y + 6); c.lineTo(a.x - 5, y); c.closePath(); c.stroke(); c.restore();
  };

  function addIntel(host, R, detailed) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = detailed ? 'Contact history' : 'Witnesses and recent events';
    details.appendChild(summary);
    details.style.cssText = 'max-width:34em;margin:5px auto;text-align:left;font-size:12px;color:#cbd2d8';
    if (!detailed) {
      const list = G.enemies.filter(e => e.gknow && !e.dead && !e.gdSurr && e.weapon);
      const seen = document.createElement('p');
      seen.textContent = list.length ? list.map(e => {
        const c = e.contact;
        return e.name + (c ? ' · ' + (c.channel === 'sight' ? 'saw Wraith' : 'heard from ' + c.source) + ' near ' + HP.witnessPlace(c) : ' · ' + (e.witnessVia || 'contact'));
      }).join(' / ') : 'No active guard has a confirmed identification.';
      if (HP.pendingWitnesses()) seen.textContent += ' Civilians still carrying a sighting: ' + HP.pendingWitnesses() + '.';
      details.appendChild(seen);
    }
    const entries = R.history.slice(detailed ? -5 : -8);
    if (!entries.length && detailed) return;
    for (const entry of entries) {
      const line = document.createElement('div');
      const clock = Math.floor(entry.time / 60) + ':' + String(entry.time % 60).padStart(2,'0');
      line.textContent = clock + '  ' + entry.message + ' · ' + entry.place;
      details.appendChild(line);
    }
    host.appendChild(details);
  }

  // results: the tier you finished on
  const res0 = U.results; U.results = function (win) {
    const r = res0.apply(this, arguments); const R = G.rt; let el = document.getElementById('res-route'); if (el) el.remove();
    if (!R?.on) return r;
    const sub = document.getElementById('res-hint') || document.getElementById('res-sub');
    el = document.createElement('div'); el.id = 'res-route';
    el.style.cssText = 'margin:6px auto;font-size:12.5px;max-width:38em;text-align:center';
    sub.after(el);
    if (!win) { addIntel(el,R,true); return r; }
    escalate(R);
    // debrief truth: going quiet again recovers the approach in play, but the record of the whole run decides the tier that is paid
    { const S = G.stats; let floor = 0, why = '';
      if (S.alarms > 0) { floor = 2; why = 'An alarm was raised during the contract.'; }
      else if (R.lethal > 0) { floor = 2; why = 'A guard was killed during the contract.'; }
      else if (S.fought) { floor = 2; why = 'An open firefight broke out during the contract.'; }
      else if (R.shot > 0 && R.tier === 1 && !R.ko) { floor = 2; why = 'A target was shot dead after Wraith was identified.'; }
      if (floor > R.tier) { R.tier = floor; R.key = ORDER[floor]; R.reason = why; } }
    const D = DEF[R.key], P = HP.profile, id = G.mission.id;
    const pay = Math.round(D.pay * (1 + (G.tier || 0) * .15)); if (!R.paid) { P.gold = (P.gold || 0) + pay; R.paid = true; } P.routes = P.routes || {}; (P.routes[id] = P.routes[id] || {})[R.key] = 1;
    const mastered = ORDER.every(k => P.routes[id][k]);
    if (mastered && P.cos) P.cos.owned.midnightMerit = 1;
    HP.saveProfile();
    const grade = document.createElement('strong');
    grade.style.color = D.col; grade.textContent = (mastered ? 'CONTRACT MASTERED  ·  ' : '') + 'FINISHED AS ' + D.name + '  +' + pay + ' gold';
    const reason = document.createElement('div');
    reason.textContent = R.reason || 'Approach held from the checkpoint.';
    const facts = document.createElement('div'), S = G.stats;
    const count = (n,label) => (n || 0) + ' ' + label + (n === 1 ? '' : 's');
    // counted from the men themselves, so the line always agrees with what is lying on the floor
    const men = G.enemies.filter(e => !e.reinforce), isT = e => e.tag || e.vip || e.def.boss, gd = men.filter(e => !isT(e)), dn = gd.filter(e => e.dead), koN = dn.filter(e => e.gko).length, tk = men.filter(e => isT(e) && e.dead).length, extra = G.enemies.filter(e => e.reinforce && e.dead).length;
    facts.textContent = [count(S.shots,'shot'),count(S.spotted,'sighting'),count(S.alarms,'alarm'),dn.length + ' of ' + gd.length + ' guards down',count(koN,'guard knockout'),count(dn.length - koN,'guard death')].concat(tk ? [count(tk,'target') + ' killed'] : [], extra ? [count(extra,'reinforcement') + ' down'] : []).join(' · ');
    el.append(grade,reason,facts); addIntel(el,R,true);
    return r;
  };

  HP.SUITS.midnightMerit = { name: 'Midnight Citation', cost: 0, mastery: true, sw: '#384949',
    tint: [.82, 1.05, 1.06], gain: 1.1, desc: 'Earn all four approach marks on one contract.' };
  HP.addSfTab('mastery', 'Mastery', { html: () => {
    const rows = Object.values(HP.missions).filter(m => active(m) && !m.raid && !m.endless);
    return '<p>Earn all four marks on one contract to unlock the Midnight Citation suit.</p>' +
      rows.map(m => '<div class="sf-card"><b>' + m.name + '</b>' +
        ORDER.map(k => ((HP.profile.routes || {})[m.id]?.[k] ? '✓ ' : '○ ') + DEF[k].name).join(' · ') + '</div>').join('');
  } });
  if (Object.values(HP.profile.routes || {}).some(row => ORDER.every(k => row[k]))) {
    HP.profile.cos.owned.midnightMerit = 1;
  }

  // briefing: the ladder, then every problem with its answers, then what fails the contract
  const css = document.createElement('style'); css.textContent = '.rt-face{display:inline-flex;align-items:center;gap:7px;margin:0 12px 8px 0;color:#d6d5cb;font-size:12px}.rt-face i{width:42px;height:42px;background-position:center;border:1px solid #55626d}#br-obj{max-height:88vh;overflow:auto}#br-plan{margin:8px 0;border-top:1px solid rgba(255,255,255,.12);border-bottom:1px solid rgba(255,255,255,.12);padding:7px 0}#br-obj li.bonus{font-size:11px;padding-top:1px;padding-bottom:1px}#br-plan .rt-h{font-size:10px;letter-spacing:.28em;color:#8b97a5;margin:0 0 5px}#br-plan .rt-lad{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:4px;font-size:10.5px;letter-spacing:.08em}#br-plan .rt-lad span{padding:3px 7px;border:1px solid currentColor;background:rgba(255,255,255,.05)}#br-plan .rt-lad i{color:#6d7885;font-style:normal}#br-plan .rt-rule{font-size:10.5px;color:#aeb8c4;line-height:1.4;margin-bottom:6px}#br-plan .rt-p{font-size:11px;line-height:1.4;color:#e3e8ee;margin:0 0 4px}#br-plan .rt-p b{display:block;font-size:9.5px;letter-spacing:.2em;color:#d9a441;font-weight:600}#br-plan .rt-p em{font-style:normal;color:#6d7885;padding:0 4px}#rt-map{display:block;width:100%;border:1px solid rgba(255,255,255,.14);margin:0 0 4px}#br-plan .rt-lv{display:flex;gap:4px;margin-bottom:4px}#br-plan .rt-lv button{font:inherit;font-size:10px;letter-spacing:.08em;padding:3px 7px;min-height:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.18);color:#cfd6de}#br-plan .rt-lv button.on{background:rgba(255,255,255,.16);color:#fff}#br-plan .rt-key{font-size:9.5px;color:#aeb8c4;line-height:1.7;margin-bottom:4px}#br-plan .rt-key i{display:inline-block;width:7px;height:7px;margin:0 3px 0 7px;vertical-align:middle}#br-plan .rt-fail{font-size:10.5px;color:#ff9a80;margin-top:5px;line-height:1.4}';
  document.head.appendChild(css);
  // intel map: the floor plan as the handler knows it, with posts, patrol lines, cameras, panels, breaker, targets, ways in and out
  let intelLv = 0;
  function drawIntel(cv, m, lv) {
    const rows = m.levels[lv] || m.levels[0], h = rows.length, w = Math.max(...rows.map(r => r.length)), T = HP.T, dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth || 300, s = cw / w;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(h * s * dpr); cv.style.height = Math.round(h * s) + 'px'; const c = cv.getContext('2d'); c.setTransform(dpr * s, 0, 0, dpr * s, 0, 0); c.fillStyle = '#06090d'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = HP.TILE[rows[y][x] || ' '] || HP.TILE[' ']; if (d.void) continue; c.fillStyle = HP.cartography.ink(d); c.fillRect(x, y, 1.03, 1.03); }
    const px = v => v / T, dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, box = (x, y, r, col) => { c.fillStyle = col; c.fillRect(x - r, y - r, r * 2, r * 2); c.strokeStyle = '#000'; c.lineWidth = .12; c.strokeRect(x - r, y - r, r * 2, r * 2); };
    for (const e of m.enemies || []) { if (e[0] !== lv) continue; const o = e[5] || {}, tgt = o.tag || o.vip || o.boss; if (e[4] && e[4].length > 1) { c.strokeStyle = 'rgba(255,110,90,.45)'; c.lineWidth = .14; c.setLineDash([.4, .35]); c.beginPath(); e[4].forEach((q, i) => i ? c.lineTo(q[0] + .5, q[1] + .5) : c.moveTo(q[0] + .5, q[1] + .5)); c.closePath(); c.stroke(); c.setLineDash([]); } if (!tgt) dot(e[2] + .5, e[3] + .5, e[1] === 'heavy' || e[1] === 'shield' ? .62 : .46, e[1] === 'sniper' ? '#ff9a3a' : '#ff5a4a'); }
    for (const q of m.cameras || []) if (q[0] === lv) { c.save(); c.translate(q[1], q[2]); c.rotate(q[3] || 0); c.fillStyle = 'rgba(120,200,255,.22)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 4.2, -.42, .42); c.fill(); c.fillStyle = '#8fd0ff'; c.fillRect(-.45, -.3, .9, .6); c.restore(); }
    for (const q of m.lasers || []) if (q[0] === lv) { c.strokeStyle = '#ff3a5a'; c.lineWidth = .16; c.beginPath(); c.moveTo(q[1], q[2]); c.lineTo(q[3], q[4]); c.stroke(); }
    for (const q of m.alarms || []) if (q.level === lv) box(px(q.x), px(q.y), .62, '#ffb030');
    for (const q of m.power || []) if (q.level === lv) box(px(q.sx || q.x), px(q.sy || q.y), .62, '#58a6ff');
    for (const q of HP.cartography.links(m, lv)) HP.cartography.glyph(c, q.kind, px(q.x), px(q.y), Math.max(1.9, 12 / s));
    for (const a of m.anchors || []) { if (lv !== 1) continue; c.strokeStyle = '#7fd0a0'; c.lineWidth = .2; c.beginPath(); c.arc(a.tx + .5, a.ty + .5, .6, 0, 7); c.stroke(); }
    let n = 0; c.font = '700 1.5px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const o of m.objectives || []) { n++; if (o.level !== lv) continue; const x = px(o.x), y = px(o.y), z = o.kind === 'zone'; c.fillStyle = z ? '#7fe0a0' : '#ffd060'; c.beginPath(); c.moveTo(x, y - 1.15); c.lineTo(x + 1.15, y); c.lineTo(x, y + 1.15); c.lineTo(x - 1.15, y); c.fill(); c.fillStyle = '#10151b'; c.fillText(z ? 'X' : String(n), x, y + .08); }
    for (const b of m.bonus || []) if (b.reward && b.level === lv && b.x != null) {
      box(px(b.x), px(b.y), .82, '#8fd0ff');
      c.fillStyle = '#10151b'; c.fillText('+', px(b.x), px(b.y) + .05);
    }
    if (m.start && m.start.level === lv) HP.cartography.glyph(c, 'player', px(m.start.x), px(m.start.y), Math.max(2, 14 / s), m.start.ang || 0);
    HP.secroom?.intelMark?.(c, m, lv);
    // The floor plan carries the names. Place secondary labels around navigational marks and keep them inside the crop.
    const occupied = [];
    const reserve = (x, y, r = 1.4) => { if (Number.isFinite(x + y)) occupied.push([x - r, y - r, x + r, y + r]); };
    for (const b of m.bonus || []) if (b.reward && b.level === lv && b.x != null) reserve(px(b.x), px(b.y));
    for (const o of m.objectives || []) if (o.level === lv) reserve(px(o.x), px(o.y));
    for (const q of HP.cartography.links(m, lv)) reserve(px(q.x), px(q.y));
    if (m.start?.level === lv) reserve(px(m.start.x), px(m.start.y));
    const font = Math.max(1.25, 9 / s), pad = .35, labelH = font + .5;
    c.font = '600 ' + font + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const r of m.intel?.rooms || []) {
      if (r.level !== lv) continue;
      const half = c.measureText(r.name).width / 2 + pad;
      const x = HP.clamp(r.x + .5, half + .1, w - half - .1);
      for (const offset of [0, -labelH, labelH, -2 * labelH, 2 * labelH]) {
        const y = HP.clamp(r.y + .5 + offset, labelH / 2, h - labelH / 2);
        const box = [x - half, y - labelH / 2, x + half, y + labelH / 2];
        if (occupied.some(b => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue;
        occupied.push(box); c.fillStyle = 'rgba(8,15,21,.88)'; c.fillRect(box[0], box[1], half * 2, labelH);
        c.fillStyle = '#e1e7e8'; c.fillText(r.name, x, y); break;
      }
    }
    HP.waypoints.editor(cv,m,lv,w,h,false,()=>drawIntel(cv,m,lv));
  }
  const faces = {
    gala: [['Ansel Corvin',0],['Viktor Hale',1]], club: [['Anton Rusk',2]],
    audit: [['Marek Voss',3],['Chief Orlov',4]], tenement: [['Tobias Kell',5]],
    docks: [['Kessler','boss']], hospital: [['The Surgeon','surgeon']], yacht: [['Cassius Vane','vane']]
  };
  function portraits(m) {
    return (m.faces || faces[m.id] || []).map(([name, tile]) => {
      const style = typeof tile === 'number' ? "background-image:url(assets/img/target_dossiers.webp);background-size:300% 200%;background-position:" +
        (tile % 3 * 50) + '% ' + (Math.floor(tile / 3) * 100) + '%' :
        "background-image:url(assets/img/port_" + tile + ".webp);background-size:cover";
      return '<span class="rt-face"><i style="' + style + '"></i>' + name + '</span>';
    }).join('');
  }
  function intelHTML(m) {
    const nl = m.levels.length, names = m.levelNames || [], cnt = k => (m[k] || []).length, g = (m.enemies || []).filter(e => !(e[5] && (e[5].tag || e[5].vip || e[5].boss))).length;
    let h = '<div class="rt-h">FLOOR PLAN</div>' + portraits(m); if (nl > 1) h += '<div class="rt-lv">' + m.levels.map((_, i) => `<button aria-pressed="${i === intelLv}" data-lv="${i}" class="${i === intelLv ? 'on' : ''}">${names[i] || 'FLOOR ' + (i + 1)}</button>`).join('') + '</div>';
    h += '<span id="brief-notes"></span><canvas id="rt-map" aria-label="Floor plan and contract intel"></canvas><div class="rt-key"><canvas data-map-symbol="player"></canvas>start <i style="background:#ff5a4a;border-radius:50%"></i>guard post, dashes = patrol <i style="background:#ffd060;transform:rotate(45deg)"></i>objective <i style="background:#ffb030"></i>alarm panel <i style="background:#58a6ff"></i>breaker <i style="background:#8fd0ff"></i>camera <canvas data-map-symbol="up"></canvas>stairs up <canvas data-map-symbol="down"></canvas>stairs down' + ((m.links || []).some(link => link.passage) ? ' <canvas data-map-symbol="passage"></canvas>passage' : '') + (m.secroom ? ' <i style="background:#0d1a24;border:2px solid #8fd0ff"></i>security room' : '') + ' <i style="background:#7fe0a0;transform:rotate(45deg)"></i>exit' + (cnt('anchors') ? ' <i style="border:2px solid #7fd0a0;border-radius:50%;background:none"></i>rope point' : '') + '</div>';
    const features = [g + ' guards on site'];
    if (cnt('cameras')) features.push(cnt('cameras') + (cnt('cameras') === 1 ? ' camera' : ' cameras'));
    if (cnt('lasers')) features.push(cnt('lasers') + (cnt('lasers') === 1 ? ' tripwire' : ' tripwires'));
    if (cnt('alarms')) features.push(cnt('alarms') === 1 ? '1 alarm panel' : cnt('alarms') + ' alarm panels (all must be cut to silence the alarm)');
    if (cnt('power')) features.push(m.generator ? 'breaker with a backup generator' : 'breaker, no backup');
    h += '<div class="rt-rule">' + features.join(', ') + (cnt('alarms') && m.reinforce && m.reserve !== 0 ? '. Kill squad of ' + m.reinforce.squad.length + ' on any alarm.' : '.') + ((m.intel && m.intel.notes) || []).map(t => ' ' + t).join('') + '</div>' + (HP.vary ? '<div class="rt-rule" style="color:#d9a441">' + HP.vary.line() + '</div>' : '');
    return h;
  }
  function paint() {
    const box = document.getElementById('br-obj'), m = HP.mission && HP.mission(); if (!box || !m) return; if (intelLv >= m.levels.length || paint.m !== m.id) intelLv = m.start ? m.start.level : 0; paint.m = m.id; const old = document.getElementById('br-plan'); if (old) old.remove();
    const ks = keysFor(m); if (!ks.length) return; const done = ((HP.profile.routes || {})[m.id]) || {}, f = fails(m), mul = 1 + (m.tier != null ? m.tier : Math.max(0, HP.CAMPAIGN.indexOf(m.id))) * .15;
    let h = intelHTML(m) + '<div class="rt-h">APPROACH</div><div class="rt-lad">' + ks.map(k => `<span style="color:${DEF[k].col}">${done[k] ? '✓ ' : ''}${DEF[k].name} +${Math.round(DEF[k].pay * mul)}</span>`).join('<i>›</i>') + '</div>';
    h += '<div class="rt-rule">' + (m.raid ? 'A siege: there is no quiet way.' : 'You go in a GHOST. What you do moves you right: touch a guard (fists and takedowns only knock out), kill a guard (bullets, finishers), raise the alarm. A completed report tells its recipients. Silence every guard who knows, conceal exposed bodies and let the search settle to recover GHOST. You are paid for where you finish.') + '</div>' + (HP.gtypeBrief ? HP.gtypeBrief(m) : '') + '<div class="rt-h">OPTIONS</div>';
    for (const [name, opts] of problems(m)) h += '<p class="rt-p"><b>' + name + '</b>' + opts.join('<em>or</em>') + '</p>';
    if (f.length) h += '<div class="rt-fail">Contract fails if ' + f.join(', or ') + '.</div>';
    const d = document.createElement('div'); d.id = 'br-plan'; d.innerHTML = h; const fb = box.querySelector('li.bonus'); if (fb) box.insertBefore(d, fb); else box.appendChild(d);
    const cv = document.getElementById('rt-map'); if (cv) { try { drawIntel(cv, m, intelLv); HP.cartography.legend(box); } catch (e) { cv.remove(); } }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#br-plan [data-lv]'); if (!b) return;
    intelLv = +b.dataset.lv;
    for (const other of b.parentNode.querySelectorAll('button')) {
      other.classList.toggle('on', other === b);
      other.setAttribute('aria-pressed', String(other === b));
    }
    drawIntel(document.getElementById('rt-map'), HP.mission(), intelLv);
  });
  window.addEventListener('resize', () => {
    const cv = document.getElementById('rt-map');
    if (cv && HP.ui.screen === 'brief' && cv.clientWidth) drawIntel(cv, HP.mission(), intelLv);
  });
  const go0 = HP.go; HP.go = function (w) { const r = go0.apply(this, arguments); if (w === 'brief') paint(); return r; };
  // pause screen: where you stand and what ends the contract
  const pz0 = HP.pause; HP.pause = function () { const r = pz0.apply(this, arguments); const scr = document.getElementById('scr-pause'), R = G.rt; let el = document.getElementById('pz-rt'); if (el) el.remove(); if (!scr || !R || !R.on || U.screen !== 'pause') return r;
    const m = G.mission, D = DEF[R.key], f = fails(m), left = G.panels.filter(q => !q.dead).length, o = G.objective();
    el = document.createElement('div'); el.id = 'pz-rt'; el.style.cssText = 'max-width:520px;margin:6px auto 10px;font-size:12px;line-height:1.5;color:#cfd6de;text-align:center';
    el.innerHTML = '<div style="color:' + D.col + ';letter-spacing:.14em;font-weight:600">' + D.name + '</div>' + (o ? '<div>Now: ' + o.text + '</div>' : '') + '<div style="color:#aeb8c4">Alarm panels live: ' + left + ' of ' + G.panels.length + ' · alarms raised: ' + G.stats.alarms + (m.maxAlarms != null ? ' (limit ' + m.maxAlarms + ')' : '') + (G.dir && G.dir.timer ? ' · time left: ' + Math.ceil(G.dir.timer.t) + 's' : '') + ' · guards who know: ' + (HP.guardsKnow ? HP.guardsKnow() : 0) + '</div>' + (f.length ? '<div style="color:#ff9a80">Fails if ' + f.join(', or ') + '.</div>' : '');
    addIntel(el,R,false); const section=document.getElementById('pause-details'); if(section){ section.querySelector('summary').after(el); return r; } const h = scr.querySelector('h2') || scr.firstElementChild; if (h && h.parentNode) h.parentNode.insertBefore(el, h.nextSibling); return r; };
  HP.routes = { DEF, ORDER, problems, keysFor };
})();
// the three stand-alone contracts: always open, listed after the campaign
(function () { const X = ['gala', 'grid', 'tenement'].filter(id => HP.missions[id]); for (const id of X) if (HP.CAMPAIGN.indexOf(id) < 0) HP.CAMPAIGN.push(id); const u0 = HP.unlocked; if (u0) HP.unlocked = function () { const r = u0.apply(this, arguments); for (const id of X) if (r.indexOf(id) < 0) r.push(id); return r; }; })();
