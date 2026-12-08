'use strict';
(() => {
  const G = HP.game;
  // Label only the winning ACT. Mission objectives and traversal keep their usual priority.
  HP.facilityAction = function (ctx) {
    if (!ctx) return ctx;
    switch (ctx.kind) {
      case 'switch':
        return { label: ctx.sw.off ? 'LIGHTS ON' : 'LIGHTS OFF', sub: 'This room only' };
      case 'power':
        return { label: 'CUT MAINS', sub: G.alarm.on && !G.power.backup ? 'Stops alarm · building goes dark' : 'Building lights and security off' };
      case 'gen':
        return { label: 'CUT BACKUP', sub: G.power.backup ? 'Security loses power' :
          G.power.on ? 'Mains stay on' : 'Prevents backup restart' };
      case 'panel': {
        const remaining = G.panels.reduce((n, panel) => n + (!panel.dead && panel !== ctx.pn ? 1 : 0), 0);
        return { label: G.alarm.on ? 'STOP ALARM' : 'CUT PANEL',
          sub: remaining ? remaining + (remaining === 1 ? ' other panel remains' : ' other panels remain') : 'Last panel · disables alarm line' };
      }
      case 'cam':
        return { label: 'PAUSE CAM', sub: 'Camera ' + ctx.cm.n + ' · 40 seconds' };
      case 'secroom':
        return { label: 'CUT FEEDS', sub: 'Hold to disable the camera network' };
      default:
        return ctx;
    }
  };

  // Mark the selected piece of equipment when two fixtures share a wall.
  const drawSecurity = G.drawSecurity;
  G.drawSecurity = function (c, p, L, onScreen, t) {
    drawSecurity.call(this, c, p, L, onScreen, t);
    const ctx = p.ctx;
    if (!ctx || p.dead || p.hidden || p.focusOn) return;
    let device;
    switch (ctx.kind) {
      case 'switch': device = ctx.sw; break;
      case 'power': device = ctx.b; break;
      case 'gen': device = G.power.gen; break;
      case 'panel': device = ctx.pn; break;
      case 'cam': device = ctx.cm; break;
      case 'secroom': device = G.sr?.con; break;
      default: return;
    }
    if (!device || !onScreen(device.x, device.y, 30)) return;
    c.save();
    c.translate(device.x, device.y);
    c.beginPath();
    c.moveTo(-9, -14); c.lineTo(-15, -14); c.lineTo(-15, -8);
    c.moveTo(9, 14); c.lineTo(15, 14); c.lineTo(15, 8);
    c.lineWidth = 3.5; c.strokeStyle = '#182028'; c.stroke();
    c.lineWidth = 1.75; c.strokeStyle = '#bdeaf2'; c.stroke();
    c.restore();
  };
})();
