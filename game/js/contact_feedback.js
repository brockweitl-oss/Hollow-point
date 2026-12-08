'use strict';
(() => {
  const G = HP.game, U = HP.ui;
  const sent = new WeakMap();
  const event = HP.witnessEvent;
  HP.witnessEvent = function (kind, message, at, source, listeners = []) {
    if (kind === 'body') G.stats.bodyDiscovered = true;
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
    if (kind === 'body' && !HP.secroom.down()) G.stats.bodyDiscovered = true;
    return route.apply(this, arguments);
  };

  function civilianSawBody(v) {
    // Guests retain the event kind. Other civilians record an unidentified location
    // when they find a body and an identified sighting when they see Wraith fire.
    return v.wit?.kind === 'body' || (v.observation && !v.observation.identified);
  }

  function contactLabel(e) {
    if (e.dead || e.gdSurr || e.type === 'dog') return '';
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
    const timer = calling || panel;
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
      const progress = HP.clamp(panel ? e.pressT / 1.1 : 1 - e.callT / (e.gdCall0 || 1.15), 0, 1);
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
    if (!G.stats.bodyDiscovered && G.bodies.length && G.civs?.some(civilianSawBody)) {
      G.stats.bodyDiscovered = true;
    }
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
