// Campaign order and act labels, plus the small mission services the newer contracts use:
// floor paint (m.paint), side objectives with a reward (m.bonus entries that carry `reward`), alternative objective points (o.alt),
// keycard-as-objective (m.keyAlt), doors that open on an objective (m.gates), objective grants (m.grants), an opening countdown (m.startTimer)
// and boss contracts whose boss is spawned by another file (m.bossType / m.bossAt / m.bossName) with a fallback target.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, T = HP.T, $ = id => document.getElementById(id), PP = HP.Player.prototype, EP = HP.Enemy.prototype;
  // ---------------- campaign order ----------------
  const OLD = HP.CAMPAIGN.slice();
  const ACTS = [['ACT I', ['tower', 'docks', 'audit', 'metro']], ['ACT II', ['club', 'burn', 'hospital', 'casino']], ['ACT III', ['villa', 'yacht', 'raid']]];
  const order = []; for (const [act, ids] of ACTS) for (const id of ids) if (HP.missions[id]) { HP.missions[id].act = act; order.push(id); }
  // same array object: every file that captured HP.CAMPAIGN keeps seeing the live order
  HP.CAMPAIGN.splice(0, HP.CAMPAIGN.length, ...order);
  // a save made under the old seven-contract order keeps every contract it could already open
  const migrate = () => { const P = HP.profile; if (!P || P.c2) return; P.c2 = 1; P.legacy = {}; const cl = P.cleared || {}; OLD.forEach((id, i) => { if (i > 0 && cl[OLD[i - 1]] && !cl[id]) P.legacy[id] = 1; }); };
  HP.unlocked = () => { migrate(); const P = HP.profile, cl = P.cleared || {}, lg = P.legacy || {}; return HP.CAMPAIGN.filter((id, i) => i === 0 || cl[HP.CAMPAIGN[i - 1]] || cl[id] || lg[id]); };
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  HP.opsHTML = () => {
    const profile = HP.profile, cleared = profile.cleared || {}, unlocked = new Set(HP.unlocked());
    const story = order.filter(id => HP.missions[id]);
    const independent = HP.CAMPAIGN.filter(id => !story.includes(id));
    const complete = story.filter(id => cleared[id]).length;
    const next = story.find(id => !cleared[id] && unlocked.has(id));
    const card = (id, featured = false) => {
      const m = HP.missions[id], open = unlocked.has(id);
      const checks = HP.challenges(m), earned = checks.filter(q => profile.chal?.[id]?.[q.id]).length;
      const record = profile.best?.[id], selected = id === (profile.mission || story[0]);
      const previous = story[story.indexOf(id) - 1];
      const status = !open ? 'Locked' : cleared[id] ? 'Replay' : featured ? m.act + ' · Next contract' : 'Available';
      const summary = !open && previous ? 'Clear ' + HP.missions[previous].name + ' to unlock.'
        : (m.brief || '').split(/(?<=[.!?])\s/)[0];
      const objective = featured && m.objectives?.find(o => o.text)?.text;
      const side = open && (m.bonus || []).some(q => q.reward);
      return `<button type="button" class="sf-card campaign-card ${selected && open ? 'on' : open ? 'can' : 'lock'}${featured ? ' campaign-lead' : ''}" data-sf="op:${id}"${open ? '' : ' disabled'}>
        <span class="campaign-state">${status}</span><b>${m.name}</b><em>${m.type || ''}</em>
        <span class="campaign-copy">${summary}</span>
        ${objective ? `<span class="campaign-task"><span>First objective</span>${objective}</span>` : ''}
        ${open ? `<span class="campaign-record">${earned}/${checks.length} challenges${side ? ' · Side job' : ''}${record && Number.isFinite(record.time) ? ' · Best ' + (record.rating || '') + ' ' + fmt(record.time) : ''}</span>` : ''}
      </button>`;
    };
    const section = (title, ids) => ids.length ? `<section class="campaign-section"><h3>${title}</h3><div class="sf-grid">${ids.map(id => card(id)).join('')}</div></section>` : '';
    const progress = `<header class="campaign-progress"><div><h2>${complete === story.length ? 'Campaign complete' : 'Story campaign'}</h2><span>${complete} of ${story.length} cleared</span></div><progress aria-label="Story contracts cleared" max="${story.length}" value="${complete}"></progress></header>`;
    const acts = ACTS.map(([label, ids], i) => section(HP.story?.scene('act', 'act' + (i + 1))?.title || label, ids.filter(id => id !== next && story.includes(id)))).join('');
    return progress + (next ? card(next, true) : '') + acts + section('Independent contracts · Play in any order', independent);
  };
  // ---------------- side objectives ----------------
  const sides = () => (G.mission && G.mission.bonus || []).filter(b => b.reward && (!b.requires || G.obj[b.requires]?.done));
  const pay = (b) => { const p = G.player, r = b.reward || {}; if (G.obj[b.id]) G.obj[b.id].done = true; if (r.gold) p.coins += r.gold; HP.addXP(r.xp || 90, 'Side objective'); U.addFeed('SIDE OBJECTIVE: ' + (b.label || b.text).toUpperCase() + (r.gold ? '  +' + r.gold + ' GOLD' : ''), '#8fd0ff'); HP.audio.play('loot_rare'); };
  const k0 = EP.kill; EP.kill = function (o) { const was = this.dead, r = k0.call(this, o); if (!was && this.dead && this.tag) { const b = sides().find(q => q.id === this.tag); if (b) pay(b); } return r; };
  const up0 = PP.update; PP.update = function (dt, rdt) {
    const c0 = this.ctx;
    if (I.pressed.action && c0 && !this.hidden && !this.dead && (c0.kind === 'side' || c0.kind === 'alt')) {
      delete I.pressed.action; this.an.sq.x = .9;
      if (c0.kind === 'side') { const b = c0.b; if (!G.obj[b.id].done) { pay(b); F.text(b.x, b.y - 34, b.label || 'TAKEN', '#8fd0ff', this.level, true); F.ring(b.x, b.y, 80, '143,208,255', this.level, .6); } }
      else { const o = c0.o, a = c0.a; if (!G.obj[o.id].done) { G.obj[o.id].done = true; HP.audio.play('loot_rare'); U.banner(a.banner || (a.label + ' SECURED'), ((G.objective() || {}).text || ''), '#ffcf70'); HP.addXP(150, 'Objective'); F.ring(a.x, a.y, 90, '255,207,112', this.level, .6); } }
    }
    up0.call(this, dt, rdt);
    if ((this.ctx && !this.ctx.mv && !['vault', 'rappel', 'climb', 'stairs', 's2vent', 'switch', 'hide', 'panel'].includes(this.ctx.kind)) || this.state !== 'normal' || this.dead || this.hidden || this.hostage || !G.mission) return;
    const o = G.objective();
    if (o && o.alt) for (const a of o.alt) if (a.level === this.level && HP.dist(this.x, this.y, a.x, a.y) < 60) { this.ctx = { label: a.verb || 'GRAB', kind: 'alt', o, a }; return; }
    for (const b of sides()) if (b.x != null && b.level === this.level && !G.obj[b.id].done && HP.dist(this.x, this.y, b.x, b.y) < 58) { this.ctx = { label: b.verb || 'TAKE', kind: 'side', b }; return; }
  };
  // ---------------- guests ----------------
  // m.guest = { level, zones: [[tx0, ty0, tx1, ty1], ...] }: public rooms. A man who walks upright through them with his gun quiet is one more
  // customer and the house security does not look twice. Crouch, run, fire, drag a body or start a panic and he is a trespasser like anywhere else.
  const up1 = PP.update; PP.update = function (dt, rdt) {
    up1.call(this, dt, rdt); const gz = G.mission && G.mission.guest, S = G.c2; if (!gz || !S) { this.guest = false; return; }
    const tx = Math.floor(this.x / T), ty = Math.floor(this.y / T), inZ = this.level === gz.level && gz.zones.some(z => tx >= z[0] && ty >= z[1] && tx <= z[2] && ty <= z[3]);
    const calm = G.alert < 2 && !G.alarm.on && !G.panicAt, quiet = G.time - (this.an.fireAt == null ? -9 : this.an.fireAt) > 5 && this.stance === 'stand' && !this.sprinting && !this.drag && !this.hostage && this.state === 'normal' && !this.dead;
    const g = inZ && calm && quiet; if (g !== !!this.guest && G.time - (S.gT || -9) > 4 && inZ) { S.gT = G.time; U.addFeed(g ? 'BLENDING IN  walk, gun quiet' : 'COVER BLOWN', g ? '#7fd0a0' : '#ff9040'); }
    this.guest = g; if (g) this.vis = Math.min(this.vis, .15);
  };
  const guestHear = EP.hear;
  EP.hear = function (x, y, kind, strength, source) {
    if (kind === 'step' && source === G.player && source.guest && source.stance === 'stand' && !source.sprinting) return;
    return guestHear.apply(this, arguments);
  };
  const cs0 = EP.canSee; EP.canSee = function (p, L) { if (p === G.player && p.guest && this.state !== 'combat') return 0; return cs0.call(this, p, L); };
  // the current objective (or one of its alternatives) is on another floor: every stair, ladder or passage on this floor that leads towards it wears the objective ring
  const ways = (level) => { const o = G.mission && G.objective(), out = []; if (!o) return out; const goals = [o, ...(o.alt || [])].filter(q => q.level != null && q.level !== level).map(q => q.level); if (!goals.length || [o, ...(o.alt || [])].some(q => q.level === level && o.kind !== 'zone')) return out;
    for (const k of G.mission.links || []) for (const [from, to] of [[k.a, k.b], [k.b, k.a]]) if (from.level === level && to.level !== level && goals.some(g => Math.abs(to.level - g) < Math.abs(level - g))) out.push({ x: from.x, y: from.y, label: (to.level > level ? 'UP' : 'DOWN') + ' TO ' + (o.kind === 'zone' ? 'EXIT' : 'OBJECTIVE') });
    return out; };
  const dh0 = G.drawHides; G.drawHides = (c, level, t) => {
    if (dh0) dh0(c, level, t); if (!G.mission) return; const pl = .5 + Math.sin(t * 3) * .5;
    for (const b of sides()) { if (b.x == null || b.level !== level || G.obj[b.id].done) continue; c.save(); c.translate(b.x, b.y); c.rotate(Math.PI / 4); c.strokeStyle = `rgba(143,208,255,${.4 + pl * .4})`; c.lineWidth = 2; c.strokeRect(-7 - pl * 2, -7 - pl * 2, 14 + pl * 4, 14 + pl * 4); c.fillStyle = 'rgba(143,208,255,.8)'; c.fillRect(-2.5, -2.5, 5, 5); c.restore(); }
    for (const w of ways(level)) { c.strokeStyle = `rgba(255,200,100,${.3 + pl * .35})`; c.lineWidth = 2; c.setLineDash([5, 6]); c.lineDashOffset = -t * 20; c.beginPath(); c.arc(w.x, w.y, 22 + pl * 4, 0, 7); c.stroke(); c.setLineDash([]); }
    const o = G.objective(); if (o && o.alt) for (const a of o.alt) { if (a.level !== level) continue; c.strokeStyle = `rgba(255,200,100,${.35 + pl * .4})`; c.lineWidth = 2; c.setLineDash([8, 6]); c.lineDashOffset = -t * 20; c.beginPath(); c.arc(a.x, a.y, 26 + pl * 4, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffcf70'; c.beginPath(); c.arc(a.x, a.y, 4, 0, 7); c.fill(); }
  };
  const drawSec = G.drawSecurity;
  G.drawSecurity = (c, p, L, onScreen, t) => {
    drawSec(c, p, L, onScreen, t);
    c.save();
    c.font = 'bold 12px system-ui'; c.textAlign = 'center'; c.lineWidth = 3;
    for (const b of sides()) {
      if (b.level !== p.level || b.x == null || G.obj[b.id].done || !onScreen(b.x, b.y)) continue;
      c.strokeStyle = '#09131b'; c.fillStyle = '#a4daff';
      c.strokeText(b.label, b.x, b.y - 19); c.fillText(b.label, b.x, b.y - 19);
    }
    for (const w of ways(p.level)) { if (!onScreen(w.x, w.y)) continue; c.strokeStyle = '#151006'; c.fillStyle = '#ffcf70'; c.strokeText(w.label, w.x, w.y - 30); c.fillText(w.label, w.x, w.y - 30); }
    for (const a of G.objective()?.alt || []) {
      if (a.level !== p.level || !onScreen(a.x, a.y)) continue;
      c.strokeStyle = '#151006'; c.fillStyle = '#ffcf70';
      c.strokeText(a.label, a.x, a.y - 21); c.fillText(a.label, a.x, a.y - 21);
    }
    const h = G.dir && G.dir.hack;
    if (h && h.o.level === p.level) {
      const need = (HP.profile.cls === 'operator' ? 5 : 8) * HP.M.hack;
      c.fillStyle = '#071018'; c.fillRect(h.o.x - 25, h.o.y - 18, 50, 6);
      c.fillStyle = '#8fd0ff'; c.fillRect(h.o.x - 24, h.o.y - 17, 48 * Math.min(1, h.t / need), 4);
    }
    c.restore();
  };
  // ---------------- start: paint, state ----------------
  const st0 = G.start; G.start = (m) => {
    st0(m); G.c2 = { t: 0, fb: false };
    if (m.paint) G.levels.forEach((L, lv) => HP.decal(lv, d => { d.save(); try { m.paint(lv, d, T, L); } catch (e) { console.error('paint', e); } d.restore(); }));
    if (m.startTimer && G.dir) G.dir.timer = { t: m.startTimer.t, text: m.startTimer.text, fail: m.startTimer.fail, opening: 1 };
  };
  // ---------------- per-frame mission services ----------------
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    us0(dt); const m = G.mission, S = G.c2, D = G.dir, p = G.player; if (!m || !S || G.done) return; S.t += dt;
    // the opening clock stops with the objective it was waiting on
    if (m.startTimer && D && D.timer && D.timer.opening && G.obj[m.startTimer.until] && G.obj[m.startTimer.until].done) D.timer = null;
    // a keycard in the pocket is as good as the code
    if (m.keyAlt && p.keycard && G.obj[m.keyAlt] && !G.obj[m.keyAlt].done && G.objective() && G.objective().id === m.keyAlt) { G.obj[m.keyAlt].done = true; U.banner('KEYCARD TAKEN', ((G.objective() || {}).text || ''), '#ffcf70'); HP.addXP(150, 'Objective'); }
    if (m.grants && D) for (const k in m.grants) if (G.obj[k] && G.obj[k].done) D.unlocked[m.grants[k]] = 1;
    // doors that open when an objective is done (and stay open after a checkpoint reload)
    if (m.gates) for (const g of m.gates) { if (!G.obj[g.obj] || !G.obj[g.obj].done) continue; const L = G.levels[g.level]; for (const [x, y] of g.tiles) if (L.get(x, y) !== g.to) { L.set(x, y, g.to); G.onTileChange(L, x, y); if (S.t > 1) { HP.audio.play('door', (x + .5) * T, (y + .5) * T, .9, .6); F.dust((x + .5) * T, (y + .5) * T, g.level, 6); } } }
    // boss contracts: the boss belongs to another file. his death closes the objective, and if nobody showed up a stand-in does
    if (m.bossType && m.bossAt) { const id = m.bossObj || (m.objectives.find(o => o.kind === 'kill') || {}).id, st = id && G.obj[id];
      if (st && !st.done) { const lv = m.bossAt.level, bosses = G.enemies.filter(e => e.def && e.def.boss && e.level === lv);
        if (bosses.some(e => e.dead)) { st.done = true; U.banner((m.bossName || 'TARGET') + ' ELIMINATED', (G.objective() || {}).text || '', '#ffcf70', 3); }
        else if (!bosses.length && !S.fb && S.t > 2.2) { S.fb = true; const f = m.bossFallback || {}, e = new HP.Enemy(f.type || 'officer', lv, m.bossAt.x, m.bossAt.y, null, { name: m.bossName || 'TARGET', tag: id, hp: f.hp || 3, face: f.face == null ? Math.PI : f.face }); e.standIn = true; G.enemies.push(e); HP.anim.warm(e.spr); } } }
  };
  // ---------------- screens ----------------
  const go0 = HP.go; HP.go = (w) => {
    go0(w);
    if (w === 'brief') { const m = HP.mission(), a = $('br-act'), ul = $('br-obj'); if (a && m.act && a.textContent.indexOf(m.act) !== 0) a.textContent = m.act + ' · ' + a.textContent.replace(m.act + ' · CONTRACT', 'CONTRACT');
      if (ul && !ul.querySelector('.side')) for (const b of (m.bonus || [])) if (b.reward) ul.insertAdjacentHTML('beforeend', `<li class="bonus side" style="color:#8fd0ff">OPTIONAL: ${b.text}${b.reward.gold ? ' (+' + b.reward.gold + ' gold)' : ''}</li>`); }
  };
  const res0 = U.results; U.results = (win) => {
    res0(win); if (!win) return; const el = $('res-stats'), list = sides(); if (!el || !list.length) return;
    el.insertAdjacentHTML('beforeend', '<div style="text-align:left;font-size:12px;line-height:1.6">' + list.map(b => { const ok = G.obj[b.id] && G.obj[b.id].done; return `<div style="color:${ok ? '#8fd0ff' : '#6b7684'}">${ok ? '◆' : '◇'} SIDE JOB · ${b.text}${ok && b.reward.gold ? ' · +' + b.reward.gold + ' gold' : ''}</div>`; }).join('') + '</div>');
  };
})();
