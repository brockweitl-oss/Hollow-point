// Circuit is a self-contained courier race using the live maps, animation and input systems.
'use strict';
(() => {
  const G = HP.game, R = HP.render, I = HP.input, F = HP.fx, U = HP.ui, T = HP.T;
  const amber = '#ffba58', teal = '#89d3cb', ivory = '#f5efe1', red = '#ff775f', ink = '#081018';
  const step = 1 / 120, period = 12, radius = 39;
  const point = ([x, y]) => ({ x: (x + .5) * T, y: (y + .5) * T });
  const courses = [
    {
      name: 'Breakwater', area: 'Pier 9', art: 'docks', floor: 'a', time: 24, w: 27, h: 17,
      home: [13, 14], nodes: [[3, 6], [23, 6], [13, 2]],
      walls: [[6,3,2,6],[19,3,2,6],[10,6,7,2],[3,11,6,1],[18,11,6,1],[12,10,3,1]],
      arcs: [[2,9,11,9,3.7],[15,9,24,9,4.2],[8,4,18,4,3.1]]
    },
    {
      name: 'Lantern Court', area: 'The Gardens', art: 'gala', floor: 'G', time: 22, w: 25, h: 21,
      home: [3,17], nodes: [[4,3],[21,16],[21,3]],
      walls: [[2,7,5,1],[2,12,5,1],[8,2,1,5],[8,14,1,5],[11,5,5,1],[11,15,5,1],
        [11,9,3,3],[16,8,1,5],[18,5,1,3],[18,13,1,6],[20,10,4,1]],
      arcs: [[2,10,9,10,3.8],[9,17,16,17,3.5],[13,2,13,4,2.8],[21,2,21,9,3],[9,8,9,13,3.2]]
    },
    {
      name: 'Skybridge', area: 'South Tower', art: 'tower', floor: 'o', time: 20, w: 31, h: 19,
      home: [15,16], nodes: [[3,3],[27,3],[15,9]],
      walls: [[5,1,2,4],[5,7,2,6],[10,4,2,4],[10,11,2,6],[14,5,3,2],[14,12,3,2],
        [19,2,2,6],[19,11,2,5],[24,1,2,4],[24,7,2,6],[1,15,7,1],[23,15,7,1]],
      arcs: [[2,6,9,6,2.9],[21,6,28,6,3.1],[8,2,8,15,4.8],[22,2,22,15,5],
        [12,9,18,9,2.5],[12,15,12,17,2],[18,15,18,17,2.2]]
    }
  ];
  function build(course) {
    const { w, h, floor, area, name } = course;
    const rows = Array.from({length:h}, (_, y) => Array.from({length:w}, (_, x) =>
      !x || !y || x === w-1 || y === h-1 ? '#' : floor));
    const props = [];
    course.walls.forEach(([x,y,w,h],i) => {
      for (let j = y; j < y+h; j++) rows[j].fill(floor === 'G' ? 'h' : '#', x, x+w);
      if (floor === 'a') props.push([0, 'container_' + 'abc'[i%3], x, y, w, h, 0]);
    });
    if (floor === 'G') {
      for (let j=1; j<h-1; j++) for (let i=1; i<w-1; i++)
        if (rows[j][i] === 'G' && (i%5 < 2 || j%5 < 2)) rows[j][i] = 'm';
    }
    const start = { level:0, ang:-Math.PI/2, ...point(course.home) };
    return {
      id:'circuit', name, type:'CIRCUIT', circuit:true, start, props, links:[], anchors:[], events:[],
      ambient:floor==='G' ? [.47,.53,.56] : [.32,.37,.43], base:['#16212b'], levelNames:[area], rain: floor !== 'G',
      levels:[rows.map(row => row.join(''))], pickups:[], enemies:[], bonus:[], alarms:[],
      cameras:[], lasers:[], civs:[], generator:null, reinforce:{...start,squad:[]}, reserve:0,
      lights:[course.home, ...course.nodes].map(([x,y],i) =>
        [0, x+.5, y+(i===0 ? 1.85 : -.88), 6, i === 0 ? teal : amber, .86]),
      objectives:[{id:'circuit', kind:'mark', text:'Collect two relays and return', ...start}]
    };
  }
  const panel = document.createElement('section');
  panel.className = 'screen';
  panel.id = 'scr-circuit';
  panel.setAttribute('aria-label','Circuit');
  document.body.append(panel);
  const go = HP.go, pause = HP.pause, save = HP.save, draw = U.draw, tap = U.hudTap;
  const ground = G.drawSecurity, objective = G.objective;
  let selected = 0, race = null, showGhost = true;
  HP.circuitTicks=()=>race?.ticks;
  const clock = ticks => (ticks * step).toFixed(2);
  const saved = i => {
    const records = HP.load('circuit1_'+i, {});
    if (!Array.isArray(records?.list)) return {list:[]};
    const valid = row => Number.isInteger(row?.score) && Number.isInteger(row.ticks) &&
      Array.isArray(row.tags) && Array.isArray(row.splits) && row.tags.length === row.splits.length &&
      row.tags.every(tag => [0,1,2].includes(tag)) && row.splits.every(Number.isInteger);
    if (!records.list.every(valid) || !Array.isArray(records.trace) ||
      records.trace.length > 500 || !records.trace.every(Number.isInteger)) return {list:[]};
    return records;
  };
  // Coordinates below are in tiles. The identical drawing serves as pre-race plan
  // and live minimap, including the moving pulses and the best run's trace.
  function plan(c, a, width, height, live) {
    c.save();
    const k = Math.min(width/a.w, height/a.h);
    c.translate((width-a.w*k)/2, (height-a.h*k)/2);
    c.scale(k,k);
    c.fillStyle = '#0b1620'; c.fillRect(0,0,a.w,a.h);
    c.strokeStyle = '#20323c'; c.lineWidth = .04;
    for (let x = 0; x<a.w; x+=2) for (let y=0; y<a.h; y+=2) c.strokeRect(x,y,2,2);
    c.lineWidth = .25; c.strokeStyle = '#53646e'; c.strokeRect(.5,.5,a.w-1,a.h-1);
    c.fillStyle = '#455765';
    for (const [x,y,w,h] of a.walls) c.fillRect(x,y,w,h);
    c.lineWidth = .14; c.strokeStyle = red;
    for (const [x,y,X,Y] of a.arcs) {
      c.beginPath(); c.moveTo(x+.5,y+.5); c.lineTo(X+.5,Y+.5); c.stroke();
    }
    const trace = live ? race.ghost : showGhost && saved(selected).trace;
    if (trace?.length) {
      c.strokeStyle = '#8dcdf38c'; c.lineWidth=.17; c.beginPath();
      for (let i=0; i<trace.length; i+=2) c.lineTo(trace[i]/T,trace[i+1]/T);
      c.stroke();
    }
    function dot(x,y,r,color) {
      c.fillStyle = color; c.beginPath(); c.arc(x,y,r,0,HP.TAU); c.fill();
    }
    if (live) for (const arc of race.arcs) dot(arc.x/T,arc.y/T,.42,red);
    [...a.nodes, a.home].forEach(([x,y],i) => {
      const home = i === 3, done = live && race.tags.includes(i);
      const size = live ? 1.08 : .92;
      dot(x+.5,y+.5,size,done ? '#455765' : home ? teal : amber);
      c.fillStyle = done ? ivory : ink; c.font = '900 '+size*1.4+'px system-ui';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(done ? '✓' : home ? 'H' : 'ABC'[i],x+.5,y+.5);
    });
    if (live) {
      dot(G.player.x/T,G.player.y/T,.8,ink);
      dot(G.player.x/T,G.player.y/T,.56,ivory);
    }
    c.restore();
  }
  function menu(result) {
    const a = courses[selected], book = saved(selected), best = book.list[0];
    const coursesHTML = courses.map((q,i) => {
      const score = +saved(i).list[0]?.score;
      return `<button data-track="${i}" aria-pressed="${i===selected}"><small>0${i+1} / ${q.area}</small>${q.name}
        <span>${score ? score+' pts' : q.time+' seconds'}</span></button>`;
    }).join('');
    const records = book.list.map((row,i) =>
      `<div><b>0${i+1}</b> ${route(row)} <span>${clock(+row.ticks)}s</span><strong>${+row.score} pts</strong></div>`).join('');
    panel.style.setProperty('--track', 'url("../assets/img/c_'+a.art+'.jpg")');
    panel.innerHTML = `<div class="ct-layout">
      <header><div><small>Personal bests</small><h2>Time trials</h2></div>
        <button data-go="title">Main menu</button></header>
      <nav aria-label="Choose a course">${coursesHTML}</nav>
      <div class="ct-columns">
        <section class="ct-map"><canvas aria-label="${a.name} course map" width="620" height="392"></canvas>
          <div><b>●</b> Relay <b>H</b> Home <b>━</b> Pulse</div></section>
        <section class="ct-info">
          ${result || `<small>${a.time}s limit · Run in any order</small>
            <h3>Tag two. Get home.</h3>
            <p>Run through two amber rings for <strong>1,000 each</strong>, then home. Risk the third for <strong>+1,400</strong>. Each spare second earns <strong>100</strong>. Run out of time and lose the score.</p>
            <p>Move with WASD, arrows or the stick. Use <strong>Space</strong> or <strong>Burst</strong> to dash through a red pulse. A collision costs 2 seconds.</p>`}
          ${best ? `<div class="ct-board"><small>Top runs · ${a.name}</small>${records}</div>` : ''}
          <div class="ct-actions">
            <button class="primary" data-race="start">${result ? 'Rematch' : 'Run '+a.name}</button>
            ${best ? `<button data-race="ghost" aria-pressed="${showGhost}">Ghost ${showGhost ? 'on' : 'off'}</button>` : ''}
          </div>
        </section>
      </div>
    </div>`;
    U.show('circuit'); panel.scrollTop = 0;
    const canvas = panel.querySelector('canvas');
    plan(canvas.getContext('2d'), a, canvas.width, canvas.height, false);
  }
  const route = row => row.tags.map(i => 'ABC'[i|0] || '').join(' › ') + ' › H';
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.track) { selected = +b.dataset.track; menu(); }
    if (b.dataset.race === 'start') start();
    if (b.dataset.race === 'ghost') {
      showGhost = !showGhost; b.textContent = 'Ghost ' + (showGhost?'on':'off');
      b.setAttribute('aria-pressed', showGhost);
      const cv = panel.querySelector('canvas');
      plan(cv.getContext('2d'), courses[selected], cv.width, cv.height, false);
    }
  });
  // Campaign systems keep references to the profile and its nested objects.
  // Snapshot on entry, isolate deployment writes and restore on every exit.
  HP.save = function(key) {
    if (race && (key === 'profile' || key === 'resume' || key === 'zoom')) return;
    return save.apply(this, arguments);
  };
  G.objective = function() { return race ? null : objective.apply(this, arguments); };
  const updateSecurity = G.updateSecurity;
  G.updateSecurity = function() {
    if (!race) return updateSecurity.apply(this, arguments);
  };
  function leave() {
    if (!race) return;
    G.done = true;
    for (const key in HP.profile) if (!(key in race.profile)) delete HP.profile[key];
    for (const key in race.profile) {
      if (JSON.stringify(HP.profile[key]) !== JSON.stringify(race.profile[key])) HP.profile[key] = race.profile[key];
    }
    Object.assign(HP.vary, race.vary);
    I.zoom = race.zoom;
    race = null;
    go('title');
    HP.calcMods();
    I.layout(R.w, R.h, I.uiScale);
  }
  HP.clampCircuitCamera = (cam,view,level) => {
    const clamp = (v,max,half) => max<half*2 ? max/2 : HP.clamp(v,half,max-half);
    cam.x = clamp(cam.x,level.pw,view.w/(2*cam.zoom));
    cam.y = clamp(cam.y,level.ph,view.h/(2*cam.zoom));
  };
  function start() {
    if (race) leave();
    const a = courses[selected], record = saved(selected);
    race = {
      course:a, profile:JSON.parse(JSON.stringify(HP.profile)), vary:{...HP.vary}, zoom:I.zoom,
      home:point(a.home), nodes:a.nodes.map(point), arcs:a.arcs.map(([x,y,X,Y,span],i) =>
        ({a:point([x,y]), b:point([X,Y]), span, offset:i*.93})),
      tags:[], splits:[], ticks:0, limit:a.time*120, faults:0, remaining:a.time*120, trace:[],
      best:record.list[0], ghost:showGhost && record.trace, fractional:0, cooldown:0, immune:0, burst:0
    };
    try {
      HP.vary.forId = 'circuit'; HP.vary.next = null;
      G.start(build(a));
      G.boxes = []; G.bag = null; G.pickups = []; G.rad = null;
      const p = G.player;
      const level = G.levels[0];
      level.seen.fill(1);
      level.seenX.fillStyle = '#bababa';
      level.seenX.fillRect(0,0,level.w,level.h);
      p.update = update;
      p.torch = p.laserOn = p.nv = false;
      I.clearDesktopControls(); I.cancelTouchControls();
      I.pan.x = I.pan.y = 0; I.zoom = .82;
      R.cam.x = p.x; R.cam.y = p.y; R.cam.zoom = R.baseZoom * I.zoom;
      F.parts.length = F.texts.length = F.hitstop = F.slowT = 0;
      F.timeScale = F.slowTarget = 1;
      U.feed = []; U.tip = U.ban = null;
      recordPoint(race,p); moveArcs(race);
      go('resume');
      HP.audio.play('ui');
    } catch (err) { leave(); throw err; }
  }
  HP.go = function(where) {
    if (where === 'circuit') { leave(); menu(); return; }
    if (race && where === 'play') return start();
    if (race && where === 'map') return HP.pause();
    if (race && where === 'title') return leave();
    return go.apply(this, arguments);
  };
  HP.pause = function() {
    if (!race) return pause.apply(this, arguments);
    if (U.screen !== 'play' || race.finished) return;
    pause();
    const r = race;
    panel.innerHTML = `<div class="ct-break"><small>Clock paused · ${clock(r.remaining)}s left</small>
      <h2>${r.course.name}</h2><p>${r.tags.length >= 2 ? 'Return to H to bank your score.' : 'Tag two amber rings, then run home.'} Burst through red pulses with Space or the Burst button.</p>
      <div class="ct-actions"><button class="primary" data-go="resume">Resume</button>
      <button data-race="start">Restart</button><button data-go="circuit">Leave race</button></div></div>`;
    U.show('circuit');
  };
  addEventListener('keydown', e => {
    if (e.code === 'Escape' && U.screen === 'circuit' && !e.repeat) {
      e.stopImmediatePropagation(); e.preventDefault(); HP.go(race ? 'resume' : 'title');
    }
  }, true);
  const points = r => Math.round(100*r.remaining*step) + 1000*r.tags.length + (r.tags.length === 3 ? 400 : 0);
  function finish(r, win) {
    r.finished = true;
    // Let the current frame finish before tearing down world state.
    queueMicrotask(() => {
      if (r !== race) return;
      leave();
      const book = saved(selected), old = book.list[0];
      const ticks = r.limit-r.remaining;
      const score = points(r);
      const result = { score, ticks, tags:r.tags, splits:r.splits };
      let record = false, persisted = true;
      if (win) {
        book.list.push(result);
        book.list.sort((a,b) => b.score-a.score || a.ticks-b.ticks);
        book.list.length = Math.min(3,book.list.length);
        record = book.list[0] === result;
        if (record) book.trace = r.trace;
        HP.save('circuit1_'+selected, book);
        persisted = JSON.stringify(saved(selected)) === JSON.stringify(book);
      }
      const delta = old ? score-old.score : 0;
      const splits = r.tags.map((i,j) => 'ABC'[i]+' '+clock(r.splits[j])+'s').join(' · ');
      const detail = r.stalled ? 'Timing interrupted · Unranked' : win ? route(result)+' · '+clock(ticks)+'s' : 'Clock expired · '+r.tags.length+' of 3 relays';
      const advice = r.stalled ? 'A delay interrupted timing. Retry to record a fair result.' : !persisted ? 'Local storage unavailable. This run could not be saved.' :
        r.faults ? 'Burst through a red pulse to keep your time.' :
        !win ? 'Try banking the first two relays before pushing for three.' :
        r.tags.length === 2 ? 'The third relay is worth another 1,400 points.' :
        'Clean sweep. Try reversing your route.';
      HP.audio.play(win ? 'loot_rare' : 'alert');
      menu(`<small>${record ? 'New personal best' : detail}</small>
        <h3>${win ? score+' pts' : r.stalled ? 'Run interrupted' : 'Out of time'}</h3>
        <p>${record ? detail+'<br>' : ''}${splits ? 'Splits · '+splits+'<br>' : ''}
        ${r.faults ? 'Pulse penalties · +'+(r.faults*2)+'s' : 'No penalties'}
        ${old && win ? ' · '+(delta>0 ? '+' : '')+delta+' vs best' : ''}</p><p>${advice}</p>`);
    });
  }
  function moveArcs(r) {
    for (const a of r.arcs) {
      const k = .5 - .5*Math.cos(r.ticks*step*HP.TAU/a.span+a.offset);
      a.x = HP.lerp(a.a.x, a.b.x, k); a.y = HP.lerp(a.a.y, a.b.y, k);
    }
  }
  function recordPoint(r,p) { r.trace.push(Math.round(p.x), Math.round(p.y)); }
  function near(a,b) { return Math.hypot(a.x-b.x,a.y-b.y) < radius; }
  function popup(p,msg,color,audio) {
    F.text(p.x,p.y-30,msg,color,0,true); HP.audio.play(audio);
    for (let n=0; n<12; n++) {
      const a = n*HP.TAU/12;
      F.p({kind:'spark',x:p.x,y:p.y,vx:160*Math.cos(a),vy:160*Math.sin(a),life:.28,
        size:2.5,level:0,layer:2,color:color === red?'255,119,95':'255,186,88',drag:4});
    }
  }
  // Only movement, burst and pause apply. Fixed steps keep collisions, pulse
  // phases and ghost samples independent of refresh rate and campaign stats.
  function update(dt,rdt) {
    const r = race, p = this;
    if (!r || r.finished || U.screen !== 'play') return;
    I.mouse.used = I.aim.active = false;
    const m = I.move;
    if (!r.ticks && m.mag < .05) return;
    if ((I.pressed.roll || r.trigger) && !r.cooldown) {
      r.burst = 48; r.cooldown = 336;
      HP.audio.play('whoosh');
    }
    r.trigger = false;
    // Count dropped frame time once the race is underway, with a bounded catch-up.
    if (r.ticks && G.clockDebt > .5) { r.stalled = true; return finish(r,false); }
    r.fractional += rdt + (r.ticks ? G.clockDebt || 0 : 0);
    while (r.fractional + 1e-10 >= step && !r.finished) {
      r.fractional -= step; tick(r,p,m);
    }
  }
  function tick(r,p,m) {
    r.ticks++; r.remaining--;
    moveArcs(r);
    const x=p.x, y=p.y, L=G.levels[0], an=p.an;
    const speed = r.burst ? 440 : 244, scale = speed / Math.max(.68,m.mag);
    const blend = -Math.expm1(-(m.mag ? 21 : 32)*step);
    p.vx = HP.lerp(p.vx,m.x*scale,blend); p.vy = HP.lerp(p.vy,m.y*scale,blend);
    p.x += p.vx*step; p.y += p.vy*step; L.collide(p);
    const d = Math.hypot(p.x-x,p.y-y);
    an.groundSpeed = d/step; p.sprinting = an.runGait = an.groundSpeed > 170;
    p.light = G.lightAt(0,p.x,p.y);
    if (d > .025) {
      p.moveAng = Math.atan2(p.y-y,p.x-x); p.ang = HP.turnTo(p.ang,p.moveAng,17,step);
      const old = an.gait || 0; an.gait = (old+d/105)%1;
      if (Math.floor(old*2) !== Math.floor(an.gait*2)) { an.stepSide *= -1; p.footstep(L,an.groundSpeed); }
    }
    if (r.ticks%period === 0) recordPoint(r,p);
    if (r.burst && r.ticks%3 === 0 && d>1) {
      const side = r.ticks%6 ? 14 : -14;
      F.p({kind:'spark', x:p.x-Math.sin(p.moveAng)*side, y:p.y+Math.cos(p.moveAng)*side,
        vx:-.3*p.vx,vy:-.3*p.vy,life:.15,size:2,level:0,layer:2,color:'137,211,203',drag:3});
    }
    if (!r.immune && !r.burst && r.arcs.some(a => near(a,p))) {
      r.faults++; r.remaining = Math.max(0,r.remaining-240); r.immune=144;
      popup(p,'−2 SECONDS',red,'alert');
    }
    for (const key of ['burst','cooldown','immune']) if (r[key]) r[key]--;
    if (!r.remaining) return finish(r,false);
    for (let i=0;i<3;i++) if (!r.tags.includes(i) && near(p,r.nodes[i])) {
      r.tags.push(i); r.splits.push(r.limit-r.remaining);
      const leg = r.tags.length-1;
      if (r.best && r.tags.every((tag,j) => r.best.tags[j]===tag)) {
        const delta = r.splits[leg]-r.best.splits[leg];
        r.delta = { message:(delta > 0 ? '+' : '')+clock(delta)+'s vs best', color:delta>0?red:teal, until:r.ticks+240 };
      }
      popup(p,'ABC'[i]+(r.tags.length===3 ? '  +1400' : '  +1000'),amber,'coin');
    }
    if (r.tags.length >= 2 && near(p,r.home)) finish(r,true);
  }
  function ring(c,x,y,r,col,fill) {
    c.beginPath(); c.arc(x,y,r,0,HP.TAU);
    if (fill) { c.fillStyle=fill; c.fill(); }
    c.strokeStyle=col; c.stroke();
  }
  function label(c,msg,x,y,size,color,align='center') {
    c.font = '800 '+size+'px system-ui';
    c.textAlign=align; c.textBaseline='middle'; c.fillStyle=color; c.fillText(msg,x,y);
  }
  G.drawSecurity = function(c,p) {
    if (!race) return ground.apply(this,arguments);
    const r = race, t = r.ticks*step;
    c.save();
    if (r.course.floor==='G') {
      for (const [x,y,w,h] of r.course.walls) {
        c.lineWidth = 2; c.strokeStyle = '#b9de8f66';
        c.strokeRect(x*T+3,y*T+3,w*T-6,h*T-6);
        c.fillStyle='#ffba58bb';
        for (const x0 of [x*T+4,(x+w)*T-9]) for (const y0 of [y*T+4,(y+h)*T-9]) c.fillRect(x0,y0,5,5);
      }
    }
    for (const [i,q] of [...r.nodes,r.home].entries()) {
      const home = i === 3, done = r.tags.includes(i), locked = home && r.tags.length < 2;
      const col = done ? '#7a929c' : home ? teal : amber;
      c.lineWidth=3; c.setLineDash(locked ? [6,6] : []);
      ring(c,q.x,q.y,radius,col,col+'28'); c.setLineDash([]);
      if (!done && !locked) {
        c.beginPath(); c.arc(q.x,q.y,radius+6,t*3,t*3+2.1); c.stroke();
        c.beginPath(); c.arc(q.x,q.y,radius+6,t*3+Math.PI,t*3+5.24); c.stroke();
      }
      if (home) label(c,'HOME',q.x,q.y-52,16,teal);
      else if (!near(p,q)) {
        ring(c,q.x,q.y,18,col,'#081018ec');
        label(c,done ? '✓' : 'ABC'[i],q.x,q.y,20,col);
      }
    }
    for (const a of r.arcs) {
      c.lineWidth=2; c.strokeStyle='#ff775f99'; c.setLineDash([6,6]);
      c.beginPath(); c.moveTo(a.a.x,a.a.y); c.lineTo(a.b.x,a.b.y); c.stroke();
      c.setLineDash([]); c.lineWidth=3;
      ring(c,a.x,a.y,26,red,'#ff775f40'); ring(c,a.x,a.y,10,ivory,red);
      c.lineWidth=1; ring(c,a.x,a.y,26+6*(1+Math.sin(t*7)),'#ff775f90');
    }
    const trace=r.ghost, n=Math.floor(r.ticks/period)*2;
    if (trace && n+3<trace.length) {
      const k = r.ticks%period/period;
      const x=HP.lerp(trace[n],trace[n+2],k), y=HP.lerp(trace[n+1],trace[n+3],k);
      c.lineWidth=3; c.strokeStyle='#a1d8ff9c'; c.beginPath();
      for (let i=Math.max(0,n-12);i<=n;i+=2) c.lineTo(trace[i],trace[i+1]);
      c.lineTo(x,y); c.stroke();
      ring(c,x,y,14,'#b3daff','#66b8ff6b');
    }
    if (r.immune || r.burst) { c.lineWidth=3; ring(c,p.x,p.y,26,r.burst?teal:red); }
    c.restore();
  };
  U.hudTap = function(x,y) {
    if (!race) return tap.apply(this,arguments);
    const r=race;
    if (x < r.left+48 && y < r.top+48) { HP.pause(); return true; }
    if (Math.hypot(x-r.bx,y-r.by)<49) { r.trigger = true; return true; }
    return false;
  };
  U.draw = function(c,W,H) {
    if (!race) return draw.apply(this,arguments);
    if (U.screen !== 'play') return;
    const r = race, a = r.course, safe = I.safeArea || {};
    for (const b of I.buttons) b.hidden = true;
    r.left = (safe.left||0)+9; r.top = (safe.top||0)+8;
    const right=W-(safe.right||0)-9, bottom=H-(safe.bottom||0)-10;
    const mw = Math.min(205, W*.35, H*.43), mh=mw*a.h/a.w;
    const width = Math.min(248,right-mw-r.left-52);
    const cx=Math.min(W/2,right-mw-width/2-4);
    const col = r.remaining < 600 ? red : ivory;
    c.save();
    c.fillStyle='#081018e6';
    c.fillRect(r.left,r.top,44,44);
    c.fillRect(cx-width/2,r.top,width,44);
    label(c,'Ⅱ',r.left+22,r.top+21,19,ivory);
    label(c,clock(r.remaining)+'s',cx,r.top+13,18,col);
    const line=r.tags.length===3 ? '3/3  ·  HOME' : r.tags.length===2 ? 'HOME OR +1400' : r.tags.length+' / 2 RELAYS';
    label(c,line,cx,r.top+32,11,r.tags.length>=2 ? teal : amber);
    c.fillStyle = col; c.fillRect(cx-width/2,r.top+43,width*r.remaining/r.limit,2);
    if (r.tags.length>=2 && W>575) {
      c.fillStyle='#081018e6'; c.fillRect(r.left+48,r.top,94,44);
      label(c,'ON RETURN',r.left+95,r.top+12,10,teal);
      label(c,points(r)+' pts',r.left+95,r.top+29,14,ivory);
    }
    if (r.delta?.until > r.ticks) {
      c.fillStyle='#081018e6'; c.fillRect(cx-width/2,r.top+47,width,21);
      label(c,r.delta.message,cx,r.top+57,12,r.delta.color);
    }
    c.save(); c.translate(right-mw,r.top); plan(c,a,mw,mh,true); c.restore();
    if (!r.ticks) {
      const w = Math.min(302,W-30), y=H*.35;
      c.fillStyle='#081018eb'; c.fillRect((W-w)/2,y-18,w,36);
      label(c,'Move to start  /  Tag two amber rings',W/2,y,13,ivory);
    }
    const st = I.sticks.find(s => s.kind==='move'), pad = I.portraitMove;
    if (!I.desktop || st) {
      const rad=62*I.uiScale;
      const x=st?.ox ?? pad?.x ?? (I.lefty ? right-rad : r.left+rad);
      const y=st?.oy ?? pad?.y ?? bottom-rad;
      c.lineWidth=2;
      c.globalAlpha=st ? .84 : .55;
      ring(c,x,y,rad,'#f5efe199','#08101860');
      ring(c,st?.x??x,st?.y??y,20,ivory,'#f5efe150');
      c.globalAlpha=1;
    }
    r.bx = I.lefty ? r.left+57 : right-57; r.by=bottom-58;
    c.lineWidth=2;
    ring(c,r.bx,r.by,40,r.cooldown?'#526370':teal,'#081018df');
    c.beginPath(); c.arc(r.bx,r.by,40,-Math.PI/2,-Math.PI/2+HP.TAU*(1-r.cooldown/336));
    c.strokeStyle=teal; c.lineWidth=4; c.stroke();
    label(c,'BURST',r.bx,r.by-7,13,teal);
    label(c,r.cooldown ? (r.cooldown*step).toFixed(1)+'s' : I.desktop?'SPACE':'READY',r.bx,r.by+10,11,ivory);
    c.restore();
  };
})();
