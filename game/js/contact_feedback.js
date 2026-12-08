'use strict';
(() => {
  const G = HP.game, U = HP.ui;
  const sent = new WeakMap();
  function recordDiscovery(body) {
    const guard = body?.e || body?.e0;
    // An authored accident can leave a visible victim while suppressing a murder investigation.
    if (!guard || (body.stash && !body.acc) || guard.gdStash || guard.hidden) return;
    G.stats.bodyDiscovered = true;
    G.stats[guard.gko ? 'foundKO' : 'foundDead'] = true;
    body.located = true;
  }
  function observedAt(at) {
    return at && G.bodies.find(b => b.level === at.level && HP.dist(b.x,b.y,at.x,at.y) < 2);
  }
  const event = HP.witnessEvent;
  HP.witnessEvent = function (kind, message, at, source, listeners = []) {
    if (kind === 'body') recordDiscovery(at);
    if (kind === 'civilian' && !at?.identified) {
      const b = observedAt(at);
      if (b) {
        recordDiscovery(b);
        if (listeners[0]) G.inspectBody(listeners[0], b);
      }
    }
    const before = G.rt?.history?.at(-1);
    event.apply(this, arguments);
    const logged = G.rt?.history?.at(-1);
    if (kind === 'radio' && source) sent.set(source, { time: G.time, reached: listeners.length });
    if (!logged || logged === before) return;
    if (kind === 'sight' && G.time >= (G.rt.nextSightNotice || 0)) {
      U.addFeed(logged.source + ' spotted you', '#ffb980');
      G.rt.nextSightNotice = G.time + 2;
    }
    if (kind === 'interrupt') U.addFeed('Radio interrupted · ' + logged.source, '#a9d7df');
    if (kind === 'recovery') U.addFeed('Ghost recovered · search clear', '#91dbad');
  };

  // A live camera has seen the body by the time it asks the desk to route a report.
  // Interrupting the report can still prevent dispatch.
  const route = HP.secroom.route;
  HP.secroom.route = function (kind, camera, subject, report) {
    if (kind !== 'body' || HP.secroom.down()) return route.apply(this, arguments);
    recordDiscovery(subject);
    if (subject.cameraSent) return true;
    const send = () => {
      if (!subject.e || subject.stash || subject.tuck || subject.reported) return;
      subject.cameraSent = true;
      report(); // Dispatch to the observed tile via the existing security desk.
      subject.found = false; // The all-guards alert still requires an on-site report.
      const guards = G.enemies.filter(g => g.level === subject.level && !g.dead)
        .sort((a,b) => HP.dist(a.x,a.y,subject.x,subject.y) - HP.dist(b.x,b.y,subject.x,subject.y));
      guards.some(g => G.inspectBody(g, subject));
    };
    if (!route.call(this, kind, camera, subject, send)) send();
    return true;
  };

  const civilianObservations = new WeakMap();
  function civilianEvidence(v) {
    const sighting = v.wit?.kind === 'body' ? v.wit : v.observation;
    if (!sighting || sighting.identified || civilianObservations.get(v) === sighting) return;
    civilianObservations.set(v, sighting);
    const b = sighting.body ? G.bodies.find(q => q.e === sighting.body) : observedAt(sighting.at || sighting);
    if (b) recordDiscovery(b);
  }

  // A sighting affects the debrief immediately. The wider team only receives
  // the evidence location once a guard finishes the on-site check and transmits.
  const available = g => !g.dead && !g.gdSurr && !g.grabbed && !g.held && g.weapon &&
    !g.fixedDuty && !g.vip && !g.tag && !g.def.boss && !(g.stag > 0) && !(g.blind > 0) &&
    ['idle','patrol','return','suspicious','investigate','search'].includes(g.state);
  G.inspectBody = (g,b) => {
    if (!available(g) || !b.e?.dead || b.stash || b.reported || b.level !== g.level || G.player.drag === b.e) return false;
    if (b.inspector?.state === 'inspectBody' && !b.inspector.dead && !b.inspector.grabbed && !b.inspector.gdSurr) return false;
    const L = G.levels[b.level], d = HP.dist(g.x,g.y,b.x,b.y);
    if (!(d < 40 && L.los(g.x,g.y,b.x,b.y)) && !L.path(g.x,g.y,b.x,b.y,g)?.length) return false;
    b.inspector = g;
    g.bodyCheck = { body:b, phase:'approach', elapsed:0 };
    g.setState('inspectBody');
    return true;
  };
  function wake(b) {
    const e = b.e, i = G.bodies.indexOf(b);
    if (i < 0 || !e.dead || !e.gko) return;
    // Start the assisted rise on the exact frame and facing that were on the floor.
    const fallen = e.dk || 'f_death';
    e.risePose = e.pose && HP.anim.has(e.spr,e.pose[0])
      ? {key:e.pose[0], frame:e.pose[1], angle:e.tdFace}
      : {key:fallen, frame:HP.anim.frame(e.spr,fallen,e.deadT), angle:e.deadAng + (fallen === 'f_death2' ? 0 : Math.PI)};
    G.bodies.splice(i,1);
    Object.assign(e,{dead:false, gko:false, hp:Math.max(20,e.maxHp*.5), pose:null, deadT:0, stag:1.6,
      sus:.8, hostileT:30, flash:true, dest:{x:e.x,y:e.y}, searchN:3});
    e.setState('search');
    U.addFeed('Guard awakened · checking for a threat', '#ffd060');
  }
  function threatReport(g,b) {
    b.found = b.reported = true;
    G.stats.threatReported = true;
    if (G.gd) G.gd.rattled = true;
    G.cautionT = Math.max(G.cautionT || 0,45);
    G.alert = Math.max(G.alert,2);
    const listeners = [];
    for (const e of G.enemies) {
      if (e.dead || e.gdSurr || e.type === 'dog') continue;
      if (e !== g) listeners.push(e);
      e.hostileT = Math.max(e.hostileT,30);
      e.flash = true;
      if (e.gh) e.gh.on = false;
    }
    HP.witnessEvent('body-report', g.name + ' warned all posts of a threat near the body', b, g, listeners);
    U.addFeed('RADIO · Man down. All posts on alert.', '#ffac78');
    HP.audio.play('radio',g.x,g.y,.9);
  }
  HP.Enemy.prototype.s_inspectBody = function(dt,L) {
    const job = this.bodyCheck, b = job?.body;
    const end = () => { if (b?.inspector === this) b.inspector=null; this.bodyCheck=null; this.setState('return'); };
    if (!b || this.dead || this.grabbed || this.gdSurr || b.level !== this.level || b.inspector !== this) return end();
    if (this.blind > 0 || this.stag > 0) return;
    if (job.phase === 'radio') {
      this.vx=this.vy=0;
      this.radioT=.4;
      if ((job.elapsed += dt) >= 1.6) { threatReport(this,b); end(); }
      return;
    }
    if (!b.e?.dead || b.stash || b.e.hidden || b.e.gdStash || G.player.drag === b.e) return end();
    if (HP.dist(this.x,this.y,b.x,b.y) >= 40 || !L.los(this.x,this.y,b.x,b.y)) {
      job.phase='approach'; job.elapsed=0;
      this.goTo(b,this.def.walk,dt,L);
      return;
    }
    this.vx=this.vy=0;
    this.look(Math.atan2(b.y-this.y,b.x-this.x),6,dt);
    if (job.phase === 'approach') job.phase=b.e.gko ? 'wake' : 'examine';
    if ((job.elapsed += dt) < (job.phase === 'wake' ? 5 : 1.2)) return;
    if (job.phase === 'wake') wake(b);
    job.phase='radio'; job.elapsed=0;
    this.radioT=1.6;
  };

  HP.saveBodyChecks = () => G.enemies.filter(g => !g.dead && g.state === 'inspectBody' && g.bodyCheck).map(g => {
    const {body:b, phase, elapsed} = g.bodyCheck;
    return { inspector:g.idx, type:g.type, x:g.x, y:g.y, level:g.level,
      victim:b.e?.idx, bx:b.x, by:b.y, phase, elapsed };
  });
  HP.restoreBodyChecks = checks => {
    for (const q of checks || []) {
      const same = (e,id) => id != null && e.idx === id;
      const g = G.enemies.find(e => !e.dead && e.level === q.level && (same(e,q.inspector) ||
        (q.inspector == null && e.idx == null && e.type === q.type && HP.dist(e.x,e.y,q.x,q.y)<2)));
      if (!g || g.gdSurr || g.grabbed) continue;
      let b = G.bodies.find(b => b.level === q.level && !b.stash && b.e && (same(b.e,q.victim) ||
        (q.victim == null && HP.dist(b.x,b.y,q.bx,q.by)<2)));
      // The unconscious guard may have stood up just before the checkpoint.
      if (!b && q.phase === 'radio') b={x:q.bx,y:q.by,level:q.level,located:true};
      if (!b || b.reported) continue;
      b.inspector=g;
      g.bodyCheck={body:b,phase:q.phase,elapsed:q.elapsed};
      g.setState('inspectBody');
    }
    if (G.stats.threatReported && G.gd) G.gd.rattled=true;
  };

  function contactLabel(e) {
    if (e.dead || e.gdSurr || e.type === 'dog') return '';
    if (e.state === 'inspectBody' && e.bodyCheck) {
      return {approach:'MAN DOWN',examine:'CHECKING BODY',wake:'WAKING GUARD',radio:'REPORTING THREAT'}[e.bodyCheck.phase];
    }
    if (e.state === 'alarmrun') return e.pressT > 0 ? 'AT PANEL' : 'TO PANEL';
    if (e.callT > 0 && (e.gdCall0 > 0 || e.state === 'combat')) {
      if (e.gdShout > 0) return 'SPOTTED';
      if (e.grabbed || e.blind > 0 || e.stag > 0) return 'CALL PAUSED';
      return e.fixedDuty && !e.def.radio ? 'CALLING OUT' : 'CALLING';
    }
    const report = sent.get(e);
    if (report && G.time - report.time < 3) return report.reached ? 'REPORT SENT' : 'NO REPLY';
    if (e.gknow) return e.witnessVia === 'sight' ? 'SAW YOU' : 'INFORMED';
    return '';
  }

  function drawLabel(c, e, label) {
    if (!label) return;
    const calling = label === 'CALLING' || label === 'CALLING OUT' || label === 'CALL PAUSED';
    const panel = label === 'AT PANEL';
    const bodyCall = label === 'REPORTING THREAT';
    const timer = calling || panel || bodyCall;
    const color = timer || label === 'TO PANEL' || label === 'REPORT SENT' ? '#ffb980' : '#f7dcac';
    c.save();
    c.translate(e.x, e.y - (e.def?.officer ? 77 : 61));
    const zoom = HP.render.cam.zoom || 1;
    c.scale(1 / zoom, 1 / zoom);
    c.font = '700 10px system-ui'; c.textAlign = 'center';
    const width = Math.ceil(c.measureText(label).width) + 8;
    c.fillStyle = 'rgba(12,16,20,.9)'; c.fillRect(-width/2, -11, width, timer ? 17 : 14);
    c.fillStyle = color; c.fillText(label, 0, 0);
    if (timer) {
      const progress = HP.clamp(bodyCall ? e.bodyCheck.elapsed / 1.6 : panel ? e.pressT / 1.1 : 1 - e.callT / (e.gdCall0 || 1.15), 0, 1);
      c.fillStyle = '#635956'; c.fillRect(3-width/2, 2, width-6, 2);
      c.fillStyle = color; c.fillRect(3-width/2, 2, (width-6)*progress, 2);
    }
    c.restore();
  }

  function recoveryStep() {
    const rt = G.rt;
    if (!rt?.on || !rt.tier || G.mission.raid) return '';
    if (G.alarm.on) return G.panels.some(p => !p.dead) ? 'Silence the alarm at any intact panel.' : 'Stay out of sight while the alarm is active.';
    if (G.enemies.some(e => !e.dead && !e.gdSurr && e.weapon && e.gknow))
      return 'Deal with the guards who can identify you.';
    if (HP.pendingWitnesses()) return 'A civilian is carrying a sighting. Track who hears it.';
    if (G.bodies.some(b => b.e && !b.stash && !b.tuck && (b.found || G.lightAt(b.level,b.x,b.y) > .3)))
      return 'Conceal the exposed bodies to recover Ghost.';
    if (G.alert || G.cautionT > 0 || HP.guardsKnow()) return 'Stay out of sight until the search clears.';
    return 'Stay quiet while the building settles.';
  }
  HP.contactFeedback = { label: contactLabel, draw: drawLabel, recoveryStep };

  // Use the existing feed once per recovery step. Full instructions remain available in Pause.
  const update = G.updateSecurity;
  G.updateSecurity = function (dt) {
    update.call(this, dt);
    if (G.bodies.length && !(G.stats.foundKO && G.stats.foundDead)) G.civs?.forEach(civilianEvidence);
    if (G.stats.threatReported && G.gd) G.gd.rattled = true;
    const rt = G.rt;
    if (!rt?.on || G.done || U.tipsOff || !rt.tier) return;
    if (G.time < (rt.nextContactHint || 0)) return;
    rt.nextContactHint = G.time + 1;
    const step = recoveryStep();
    if (step && step !== rt.lastContactHint && G.time >= (rt.contactHintAfter || 0)) {
      U.addFeed(step, '#adcbd4'); rt.lastContactHint = step; rt.contactHintAfter = G.time + 6;
    }
  };
  const pause = HP.pause;
  HP.pause = function () {
    const r = pause.apply(this, arguments), summary = document.querySelector('#pz-rt');
    const step = summary && recoveryStep();
    if (step && U.screen === 'pause') {
      const line = document.createElement('div'); line.textContent = 'Recover Ghost · ' + step;
      summary.insertBefore(line, summary.querySelector('details'));
    }
    return r;
  };
})();
