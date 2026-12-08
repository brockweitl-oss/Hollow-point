// Side jobs (game/js/jobs.js). Every entry of HP.SIDEJOBS is briefed, deployed and played to a win through the game's own objective logic:
// each objective point must be a walkable tile the player can reach from the start (stairs and passages included), each kill needs a live tagged man,
// the first objective's checkpoint is reloaded, timed jobs must start and stop their clocks, and the base contract must come out untouched.
const { wait } = require('./touch.cjs');
module.exports = async function jobs(page) {
  const list = await page.evaluate(() => {
    if (!Array.isArray(HP.SIDEJOBS) || !HP.SIDEJOBS.length) throw Error('HP.SIDEJOBS is missing');
    const snap = id => { const m = HP.missions[id]; return JSON.stringify([m.objectives, m.enemies, m.events, m.bonus, m.links, m.startTimer, m.maxAlarms, m.name, m.brief]); };
    window.__jobBase = {}; for (const j of HP.SIDEJOBS) window.__jobBase[j.base] = snap(j.base); window.__jobSnap = snap;
    for (const j of HP.SIDEJOBS) if (HP.CAMPAIGN.includes(j.id) && !HP.missions[j.id].side) throw Error(j.id + ' collides with a campaign contract');
    return HP.SIDEJOBS.map(j => Object.assign({}, j));
  });
  const ids = new Set(), perBase = {}, perType = {};
  for (const j of list) {
    if (ids.has(j.id)) throw Error('duplicate job id ' + j.id); ids.add(j.id);
    if (!(j.grade >= 1 && j.grade <= 5)) throw Error(j.id + ' has no grade from 1 to 5');
    perBase[j.base] = (perBase[j.base] || 0) + 1; perType[j.type] = (perType[j.type] || 0) + 1;
  }
  let n = 0;
  for (const j of list) {
    const line = await page.evaluate((j) => {
      const G = HP.game, T = HP.T, m = HP.missions[j.id], bad = [], note = [];
      const fail = s => { throw Error(j.id + ': ' + s); };
      if (!m) fail('not in HP.missions');
      if (m.id !== j.id || !m.side || m.baseId !== j.base || m.type !== j.type || m.act !== 'SIDE JOB' || !HP.missions[j.base]) fail('header fields are wrong');
      if (!m.name || m.name !== m.name.toUpperCase() || !m.brief || !m.intro || m.name === HP.missions[j.base].name) fail('name, brief or intro missing');
      if (/dog|hound|k9/i.test(JSON.stringify([m.name, m.brief, m.objectives, m.enemies, m.events]))) fail('mentions a dog');
      if (m.enemies === HP.missions[j.base].enemies || m.objectives === HP.missions[j.base].objectives) fail('shares an array it changes with the base contract');
      if ((m.bonus || []).length) fail('carries bonus objectives');
      const oid = new Set(m.objectives.map(o => o.id));
      for (const o of m.objectives) if (o.after && !oid.has(o.after)) fail('objective ' + o.id + ' waits on a missing objective');
      for (const ev of m.events || []) { const k = /^obj:(.+)$/.exec(ev.on || ''); if (k && !oid.has(k[1])) fail('event waits on a missing objective ' + k[1]); if (!k && ev.on !== 'alert') fail('unknown event trigger ' + ev.on); }
      if (m.startTimer && !oid.has(m.startTimer.until)) fail('opening clock waits on a missing objective');
      if (m.keyAlt || m.grants || m.bossType) fail('inherits scripting keyed on the base objectives');
      const tags = new Set(m.enemies.map(e => e[5] && e[5].tag).filter(Boolean));
      for (const ev of m.events || []) for (const k of ['flee', 'rally', 'alert']) if (ev[k] && !tags.has(ev[k])) fail('event names a missing man ' + ev[k]);
      // the real route in: briefing, then deploy
      HP.profile.mission = j.id; HP.go('brief');
      if (!document.getElementById('br-name').textContent.includes(m.name)) fail('briefing shows another contract');
      HP.go('play');
      if (G.mission !== m || HP.ui.screen !== 'play') fail('did not deploy (screen ' + HP.ui.screen + ')');
      const p = G.player, D = G.dir;
      // flood fill from the start over walkable tiles, crossing floors by the mission links
      const seen = G.levels.map(L => new Uint8Array(L.w * L.h)), q = [];
      const push = (lv, x, y) => { const L = G.levels[lv]; if (!L || !L.walkable(x, y)) return; const i = y * L.w + x; if (seen[lv][i]) return; seen[lv][i] = 1; q.push([lv, x, y]); };
      push(m.start.level, Math.floor(m.start.x / T), Math.floor(m.start.y / T));
      if (!q.length) fail('start is not on a walkable tile');
      while (q.length) { const [lv, x, y] = q.pop(); push(lv, x + 1, y); push(lv, x - 1, y); push(lv, x, y + 1); push(lv, x, y - 1);
        for (const k of m.links || []) for (const [s, d] of [[k.a, k.b], [k.b, k.a]]) if (s.level === lv && Math.abs(s.x / T - .5 - x) <= 1.5 && Math.abs(s.y / T - .5 - y) <= 1.5) { const dx = Math.floor(d.x / T), dy = Math.floor(d.y / T); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) push(d.level, dx + a, dy + b); } }
      const spot = (what, lv, x, y) => { const L = G.levels[lv], tx = Math.floor(x / T), ty = Math.floor(y / T); if (!L) { bad.push(what + ' is on a missing floor'); return; } if (!L.walkable(tx, ty)) bad.push(what + ' is on a solid tile ' + [lv, tx, ty] + ' "' + L.get(tx, ty) + '"'); else if (!seen[lv][ty * L.w + tx]) bad.push(what + ' cannot be reached from the start ' + [lv, tx, ty]); };
      for (const o of m.objectives) { spot('objective ' + o.id, o.level, o.x, o.y); if (o.kind === 'zone' && !(o.r > 0)) bad.push('exfil has no radius'); }
      for (const ev of m.events || []) { if (ev.at) spot('event spawn', ev.at.level, ev.at.x, ev.at.y); if (ev.to) spot('event destination', ev.to.level == null ? 0 : ev.to.level, ev.to.x, ev.to.y); if (ev.spawn) for (const t of ev.spawn) if (!HP.ENEMY[t]) bad.push('event spawns an unknown type ' + t); }
      for (const e of m.enemies) { if (!HP.ENEMY[e[1]]) bad.push('unknown enemy type ' + e[1]); if (!(e[5] && e[5].tag && oid.has(e[5].tag))) continue; spot('target post', e[0], (e[2] + .5) * T, (e[3] + .5) * T); for (const w of e[4] || []) spot('target patrol point', e[0], (w[0] + .5) * T, (w[1] + .5) * T); }
      for (const o of m.objectives) if (o.kind === 'kill') { const t = G.enemies.filter(e => !e.dead && e.tag === o.id); if (t.length !== 1) bad.push('kill objective ' + o.id + ' has ' + t.length + ' live tagged men'); else if (!t[0].name || /^(guard|officer)$/i.test(t[0].name)) bad.push('target ' + o.id + ' has no name'); }
      if (G.enemies.some(e => e.def && e.def.boss)) bad.push('a boss spawned');
      if (bad.length) fail(bad.join('; '));
      if (m.startTimer) { if (!D.timer || !D.timer.opening || Math.abs(D.timer.t - m.startTimer.t) > 1) fail('opening clock did not start'); note.push('window ' + m.startTimer.t + 's'); } else if (D.timer) fail('a clock is running at the start');
      // play it
      const tick = s => { for (let i = 0; i < s * 30 && !G.done; i++) { G.time += 1 / 30; G.updateSecurity(1 / 30); } };
      const stand = o => { p.x = o.x; p.y = o.y; p.level = o.level; p.vx = p.vy = 0; p.state = 'normal'; p.hidden = false; };
      const act = o => { stand(o); p.context(); const c = p.ctx; if (!c || c.o !== o) fail('standing on ' + o.id + ' offers ' + (c ? c.kind + ' / ' + c.label : 'nothing')); if ((o.verb || 'GRAB') !== c.label && c.kind === 'grab') fail(o.id + ' shows the wrong verb ' + c.label); return c; };
      const first = m.objectives[0]; let reloaded = false;
      tick(.5);
      for (const o of m.objectives) {
        if (G.done) fail('ended before ' + o.id + ': ' + (G.failWhy || 'no reason'));
        if (G.objective() !== o) fail('expected objective ' + o.id + ', game wants ' + ((G.objective() || {}).id));
        if (o.kind === 'pickup') {
          let c = act(o);
          if (o.lock) { if (c.kind !== 'hack') fail(o.id + ' should need a hack, offers ' + c.kind); p.doAction(); if (!D.hack) fail('hack did not start'); for (let i = 0; i < 40 && !D.unlocked[o.id]; i++) tick(.5); if (!D.unlocked[o.id]) fail('lock on ' + o.id + ' never opened'); c = act(o); note.push('hacked ' + o.id); }
          if (c.kind !== 'grab') fail(o.id + ' offers ' + c.kind); p.doAction();
          if (!G.obj[o.id].done) fail('action did not complete ' + o.id);
          tick(.2);
          if (o.quiet && D.resp) fail('a quiet objective still called the guards to it');
          if (!o.quiet && !D.timer && !D.resp) fail(o.id + ' did not send anyone to check the asset');
        } else if (o.kind === 'kill') {
          const e = G.enemies.find(q => !q.dead && q.tag === o.id); e.kill({}); if (!e.dead || !G.obj[o.id].done) fail('killing the target did not complete ' + o.id); stand(e); note.push('killed ' + e.name);
          tick(.2);
        } else if (o.kind === 'zone') {
          if (G.alarm.on && !m.noSeal) { for (let i = 0; i < 100 && G.alarm.on && G.alarm.t < 45; i++) tick(.5); }
          stand(o); p.objectives();
          if (!G.done || G.result !== true) fail('standing in the exfil did not win (alarm ' + G.alarm.on + ', sealed for ' + (45 - G.alarm.t).toFixed(0) + 's)');
          break;
        } else fail('objective kind ' + o.kind + ' is not one the engine runs');
        const evs = (m.events || []).filter(ev => ev.on === 'obj:' + o.id);
        for (const ev of evs) { if (!D.fired[ev.on]) fail('event for ' + o.id + ' did not fire'); if (ev.timer) { if (!D.timer || D.timer.t > ev.timer || D.timer.t < ev.timer - 2) fail('escape clock did not start'); if (ev.alarm && !G.alarm.on) fail('escape alarm did not sound'); note.push('escape ' + ev.timer + 's'); } if (ev.spawn && !G.enemies.some(e => e.reinforce)) fail('event spawned nobody'); }
        if (m.startTimer && m.startTimer.until === o.id && D.timer) fail('opening clock kept running after ' + o.id);
        // checkpoint and retry, once, after the first objective
        if (o === first && !reloaded) { reloaded = true; tick(1);
          if (!G.cp || !G.cp.done.includes(o.id)) fail('no checkpoint after ' + o.id);
          const escape = D.timer ? D.timer.t : null; HP.go('checkpoint');
          if (G.mission !== m || HP.ui.screen !== 'play') fail('checkpoint reload left the contract');
          if (!G.obj[o.id].done) fail('checkpoint lost ' + o.id);
          if (G.player === p) fail('checkpoint did not restart the contract');
          if (o.kind === 'kill' && G.enemies.some(e => !e.dead && e.tag === o.id)) fail('the target is alive again after the checkpoint');
          if ((escape == null) !== (G.dir.timer == null)) fail('checkpoint changed the clock');
          return { again: 1, note }; }
      }
      return { done: 1, note };
    }, j).then(async (r) => {
      if (!r.again) return r;
      // second half on the reloaded contract: G.player and G.dir are new objects after the checkpoint
      return page.evaluate((j) => {
        const G = HP.game, m = HP.missions[j.id], p = G.player, D = G.dir, note = ['checkpoint reloaded'];
        const fail = s => { throw Error(j.id + ' after checkpoint: ' + s); };
        const tick = s => { for (let i = 0; i < s * 30 && !G.done; i++) { G.time += 1 / 30; G.updateSecurity(1 / 30); } };
        const stand = o => { p.x = o.x; p.y = o.y; p.level = o.level; p.vx = p.vy = 0; p.state = 'normal'; p.hidden = false; };
        const act = o => { stand(o); p.context(); const c = p.ctx; if (!c || c.o !== o) fail('standing on ' + o.id + ' offers ' + (c ? c.kind + ' / ' + c.label : 'nothing')); return c; };
        for (const o of m.objectives) {
          if (G.obj[o.id].done) continue;
          if (G.done) fail('ended before ' + o.id + ': ' + (G.failWhy || 'no reason'));
          if (G.objective() !== o) fail('expected objective ' + o.id + ', game wants ' + ((G.objective() || {}).id));
          if (o.kind === 'pickup') {
            let c = act(o);
            if (o.lock) { if (c.kind !== 'hack') fail(o.id + ' should need a hack, offers ' + c.kind); p.doAction(); for (let i = 0; i < 40 && !D.unlocked[o.id]; i++) tick(.5); if (!D.unlocked[o.id]) fail('lock on ' + o.id + ' never opened'); c = act(o); note.push('hacked ' + o.id); }
            if (c.kind !== 'grab') fail(o.id + ' offers ' + c.kind); p.doAction(); if (!G.obj[o.id].done) fail('action did not complete ' + o.id);
            tick(.2); if (o.quiet && D.resp) fail('a quiet objective still called the guards to it');
          } else if (o.kind === 'kill') { const e = G.enemies.find(q => !q.dead && q.tag === o.id); if (!e) fail('no live target ' + o.id); e.kill({}); if (!G.obj[o.id].done) fail('killing the target did not complete ' + o.id); note.push('killed ' + e.name); tick(.2);
          } else if (o.kind === 'zone') {
            if (G.alarm.on && !m.noSeal) { for (let i = 0; i < 100 && G.alarm.on && G.alarm.t < 45; i++) tick(.5); }
            stand(o); p.objectives(); if (!G.done || G.result !== true) fail('standing in the exfil did not win (alarm ' + G.alarm.on + ')'); break;
          } else fail('objective kind ' + o.kind + ' is not one the engine runs');
          for (const ev of (m.events || []).filter(ev => ev.on === 'obj:' + o.id)) { if (!D.fired[ev.on]) fail('event for ' + o.id + ' did not fire'); if (ev.timer) { if (!D.timer || D.timer.t > ev.timer || D.timer.t < ev.timer - 2) fail('escape clock did not start'); if (ev.alarm && !G.alarm.on) fail('escape alarm did not sound'); note.push('escape ' + ev.timer + 's'); } }
          tick(1);
        }
        if (!G.done || G.result !== true) fail('did not end in a win');
        if (window.__jobSnap(j.base) !== window.__jobBase[j.base]) fail('the base contract ' + j.base + ' was changed');
        return { done: 1, note };
      }, j).then(r2 => ({ done: 1, note: r.note.concat(r2.note) }));
    });
    await wait(1150);
    const end = await page.evaluate(() => ({ screen: HP.ui.screen, win: HP.game.result, cleared: !!(HP.profile.cleared || {})[HP.game.mission.id], id: HP.game.mission.id }));
    if (end.id !== j.id || end.win !== true || end.screen !== 'result') throw Error(j.id + ': no debrief after the win ' + JSON.stringify(end));
    // a timed job must also be losable: run the clock out on a fresh start
    const clock = await page.evaluate((j) => {
      const G = HP.game, m = HP.missions[j.id]; if (!m.startTimer) return '';
      G.start(m); for (let i = 0; i < (m.startTimer.t + 2) * 30 && !G.done; i++) { G.time += 1 / 30; G.updateSecurity(1 / 30); }
      if (!G.done || G.result !== false || G.failWhy !== m.startTimer.fail) throw Error(j.id + ': the window did not close');
      return ', window closes';
    }, j);
    await wait(400);
    console.log('  ' + j.id.padEnd(15) + ' ' + j.base.padEnd(8) + ' ' + j.type.padEnd(12) + ' g' + j.grade + '  WIN  ' + line.note.join(', ') + clock);
    n++;
  }
  console.log(n + ' side jobs briefed, deployed, checkpointed and won. Per map: ' + Object.entries(perBase).map(([k, v]) => k + ' ' + v).join(', ') + '. Per type: ' + Object.entries(perType).map(([k, v]) => k + ' ' + v).join(', '));
};
