'use strict';
(() => {
  const G = HP.game, T = HP.T;
  const symbols = {
    panel: new Path2D('M-6 3h12 M-4 2v-3a4 4 0 0 1 8 0v3 M0 -7v-1 M-6 -5l-1 -1 M6 -5l1 -1'),
    breaker: new Path2D('M2 -7l-7 8h5l-2 6 7-9H0z'),
    generator: new Path2D('M-6 -4h12v8H-6z M-3 -6v2 M3 -6v2 M-3 0h6'),
    switch: new Path2D('M-2 3v-2a4 4 0 1 1 4 0v2z M-2 6h4'),
    off: new Path2D('M-5 5l10 -10'),
    paused: new Path2D('M-2 -4v8 M2 -4v8'),
    broken: new Path2D('M-4 -4l8 8 M4 -4l-8 8')
  };

  // Overprint the device face with a symbol. Only the nearest readable device gets a caption.
  HP.drawFacilityMarkers = function (c, p, L, onScreen) {
    const zoom = HP.render.cam.zoom || 1;
    const context = p.ctx || {};
    const selected = context.pn || context.b || context.sw || context.cm || (context.kind === 'gen' && G.power.gen);
    let caption = null, nearest = Infinity;
    const visible = (d, x = d.x, y = d.y) => d.level === p.level && onScreen(d.x, d.y, 24) &&
      L.seen[Math.floor(y / T) * L.w + Math.floor(x / T)];
    const distance = d => Math.hypot(p.x - (d.sx ?? d.x), p.y - (d.sy ?? d.y));
    function mark(d, symbol, color) {
      c.save();
      c.translate(d.x, d.y);
      c.scale(1 / Math.max(.8, zoom), 1 / Math.max(.8, zoom));
      c.lineCap = c.lineJoin = 'round';
      c.strokeStyle = '#10171b'; c.lineWidth = 4; c.stroke(symbols[symbol]);
      c.strokeStyle = color; c.lineWidth = 1.7; c.stroke(symbols[symbol]);
      c.restore();
    }
    function identify(d, text, color, range) {
      const dist = distance(d);
      const score = d === selected ? -1 : dist;
      if (dist > range || score >= nearest || !L.los(p.x, p.y, d.sx ?? d.x, d.sy ?? d.y)) return;
      caption = { d, text, color }; nearest = score;
    }
    const muted = '#adb8bd', lineLive = G.secPower();
    for (const box of G.power.boxes) if (visible(box, box.sx, box.sy)) {
      const tripped = !G.power.on && box === G.power.cutBox;
      const ink = tripped ? '#ffdf99' : G.power.on ? '#a9daff' : muted;
      const label = tripped ? (G.power.fixer ? 'BREAKER UNDER REPAIR' : 'TRIPPED BREAKER') : G.power.on ? 'MAINS ON' : 'MAINS OFF';
      mark(box, 'breaker', ink); identify(box, label, ink, 3 * T);
    }
    const gen = G.power.gen;
    if (gen && visible(gen, gen.sx, gen.sy)) {
      const ink = gen.dead ? muted : G.power.backup ? '#ffdf99' : '#a9daff';
      mark(gen, 'generator', ink);
      identify(gen, gen.dead ? 'BACKUP DISABLED' : G.power.backup ? 'BACKUP RUNNING' :
        !G.power.on ? 'BACKUP IN ' + HP.facility.backupRemaining() + 's' : 'BACKUP READY', ink, 3 * T);
    }
    for (const panel of G.panels) if (visible(panel)) {
      const ink = !panel.dead && lineLive ? '#ff9b83' : muted;
      mark(panel, 'panel', ink);
      identify(panel, panel.dead ? 'PANEL CUT' : G.alarm.on && lineLive ? 'STOP SIREN HERE' : lineLive ? 'ALARM PANEL' : 'PANEL OFFLINE', ink, 3 * T);
    }
    for (const sw of G.roomSwitches) if (visible(sw) && distance(sw) <= 3 * T) {
      const lit = G.power.on && sw.lamps.some(lamp => lamp.on && !lamp.broken);
      const ink = lit ? '#ffdf99' : muted;
      mark(sw, 'switch', ink); identify(sw, !G.power.on ? 'ROOM WITHOUT POWER' : lit ? 'ROOM LIGHTS ON' : 'ROOM LIGHTS OFF', ink, 2 * T);
      if (sw === selected && G.power.on) {
        c.save(); c.strokeStyle = ink; c.lineWidth = 1.5 / zoom;
        for (const lamp of sw.lamps) {
          if (lamp.broken || !visible(sw, lamp.x, lamp.y) || !onScreen(lamp.x, lamp.y, 12) || !L.los(p.x, p.y, lamp.x, lamp.y)) continue;
          c.beginPath(); c.arc(lamp.x, lamp.y, 7 / zoom, 0, Math.PI * 2); c.stroke();
        }
        c.restore();
      }
    }
    for (const cam of G.cams) if (visible(cam)) {
      let label, symbol = 'off', ink = muted;
      if (cam.dead) { label = 'CAM DESTROYED'; symbol = 'broken'; }
      else if (!lineLive) label = 'CAM OFF · NO POWER';
      else if (HP.secroom?.down?.()) label = 'CAM OFF · DESK DOWN';
      else if (cam.loop > 0) {
        label = cam.loop > 1000 ? 'FEED DISABLED' : 'CAM PAUSED · ' + Math.ceil(cam.loop) + 's';
        symbol = 'paused'; ink = '#8bd6ef';
      } else {
        identify(cam, cam.sees ? 'CAM TRACKING' : 'CAM LIVE', cam.sees ? '#ff9b83' : '#ffdf99', 3 * T);
        continue;
      }
      if (distance(cam) <= 6 * T) {
        mark(cam, symbol, ink); identify(cam, label, ink, 4 * T);
      }
    }
    if (!caption) return;
    const { d, text, color } = caption;
    c.save();
    c.translate(d.x, d.y + 15);
    c.scale(1 / zoom, 1 / zoom);
    c.font = '700 9px system-ui'; c.textAlign = 'center'; c.textBaseline = 'top';
    const width = Math.ceil(c.measureText(text).width) + 8;
    c.fillStyle = 'rgba(11,18,23,.92)'; c.fillRect(-width / 2, 0, width, 14);
    c.fillStyle = color; c.fillText(text, 0, 1);
    c.restore();
  };
})();
