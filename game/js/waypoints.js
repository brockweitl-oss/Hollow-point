// Freehand player notes, in world coordinates. Never query hidden map geometry.
'use strict';
(() => {
  const G = HP.game, T = HP.T, color = '#74e7ff';
  const enabled = m => m?.id && !m.tutorial && !m.training && !m.circuit && !m.roomPractice;
  const key = (m, floor) => m.id + '/' + floor;
  function stored(m,floor) {
    const a = HP.profile.mapNotes?.[key(m,floor)];
    return Array.isArray(a) ? a.slice(0,3).filter(q=>Number.isFinite(q?.x) && Number.isFinite(q?.y)) : [];
  }
  const route = (m,floor,live) => live ? G.notes?.[floor] || [] : stored(m,floor);
  function pin(c,x,y,r,n) {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
    c.fillStyle = '#05161f'; c.fill();
    c.lineWidth = Math.max(1,r*.18); c.strokeStyle = color; c.stroke();
    if (r < 5) return;
    c.fillStyle = color; c.font = '800 '+r*1.34+'px system-ui';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n,x,y);
  }
  function editor(cv,m,floor,w,h,live,redraw) {
    cv.onclick = null;
    cv.style.cursor = '';
    if (!enabled(m)) return;
    const notes = route(m,floor,live);
    const label = notes.length ? 'Tap a number to remove it' : 'Tap to mark up to 3 waypoints per floor';
    const helper = document.getElementById(live ? 'map-notes' : 'brief-notes');
    if (helper) helper.textContent = label;
    cv.style.cursor = 'crosshair';
    const c = cv.getContext('2d'), sx = cv.width / (w*T), sy = cv.height / (h*T);
    const px = cv.width / (cv.clientWidth || cv.width);
    c.save(); c.resetTransform(); c.strokeStyle = color; c.lineWidth = px;
    c.setLineDash([3*px,5*px]); c.beginPath();
    notes.forEach(q=>c.lineTo(q.x*sx,q.y*sy));
    c.stroke(); c.setLineDash([]);
    notes.forEach((q,i)=>pin(c,q.x*sx,q.y*sy,9*px,i+1));
    c.restore();
    cv.onclick = event => {
      const rect = cv.getBoundingClientRect();
      const nx = (event.clientX-rect.left)/rect.width, ny = (event.clientY-rect.top)/rect.height;
      const changed = notes.slice();
      const near = changed.findIndex(q=>Math.hypot((q.x/(w*T)-nx)*rect.width,(q.y/(h*T)-ny)*rect.height)<14);
      if (near >= 0) changed.splice(near,1);
      else if (notes.length < 3) changed.push({x:nx*w*T,y:ny*h*T});
      else return;
      if (live) G.notes[floor] = changed.slice();
      const plans = HP.profile.mapNotes ||= {};
      if (changed.length) plans[key(m,floor)] = changed;
      else delete plans[key(m,floor)];
      HP.saveProfile();
      HP.audio.play('ui');
      redraw();
    };
  }
  function draw(c,player,mx,my,k,W,H) {
    const notes = G.notes?.[player.level];
    if (!notes?.length) return;
    c.save();
    for (const q of notes) pin(c,mx+q.x*k,my+q.y*k,3);
    const target = notes[0], pos = HP.worldToScreen(target.x,target.y);
    const r = HP.input.uiScale || 1;
    if (pos.x>16 && pos.y>16 && pos.x<W-16 && pos.y<H-16) {
      c.globalAlpha = .85;
      pin(c,pos.x,pos.y,9*r,1);
    } else {
      const a = Math.atan2(target.y-player.y,target.x-player.x);
      const center = HP.worldToScreen(player.x,player.y);
      c.translate(center.x,center.y); c.rotate(a);
      c.strokeStyle=color; c.lineWidth=2*r;
      c.beginPath(); c.moveTo(34*r,-4*r); c.lineTo(39*r,0); c.lineTo(34*r,4*r); c.stroke();
    }
    c.restore();
  }
  function advance() {
    const p = G.player, list = G.notes?.[p.level];
    if (!list?.length || G.done || p.dead) return;
    if (Math.hypot(p.x-list[0].x,p.y-list[0].y) < T*.8) {
      list.shift();
      HP.ui.addFeed(list.length ? 'Waypoint reached  ·  '+list.length+' left' : 'Route complete',color);
    }
  }
  const start = G.start;
  G.start = function(m) {
    const result = start.apply(this,arguments);
    G.notes = enabled(m) ? m.levels.map((_,i)=>stored(m,i)) : null;
    return result;
  };
  HP.waypoints = { editor, draw, advance };
})();
