// Single-use room controls. Positions are tile centres on the authored floor plans.
'use strict';
(function () {
  const G = HP.game, PP = HP.Player.prototype, T = HP.T;
  const rooms = [
    ["tower","Elevator lobby","CALL LIFT",0,17,7,18,6,"The lift chimes in the lobby and draws the nearest patrol.","chime"],
    ["audit","Security room","RUN BADGE AUDIT",0,29,7,17,7,"The badge reader calls staff to the elevator for a roll check.","chime"],
    ["docks","Warehouse dispatch","RING BAY BELL",0,44,10,34,25,"Dispatch can call the loading crew to the truck doors.","chime"],
    ["burn","Fuel store","RUN BELT",0,25,17,37,24,"Start the empty conveyor to cover the sound of crossing the loading lane.","machinery"],
    ["club","DJ console","DROP LIGHTS",0,22,10,23,14,"The DJ console blacks out the dance floor for one lighting cue.","lights"],
    ["metro","Ticket hall","RING LAST CALL",1,12,17,18,8,"The station announcement pulls attention toward the turnstiles.","chime"],
    ["hospital","Recovery","PAGE ORDERLY",1,38,23,24,20,"The recovery call station pages an orderly to reception.","chime"],
    ["casino","Casino floor","TEST JACKPOT",1,9,20,11,20,"A machine's jackpot test floods the aisle with light and sound.","jackpot"],
    ["villa","Study","RING SERVICE",0,18,12,19,19,"The study bell draws the house staff into the kitchen.","chime"],
    ["yacht","Bridge","TEST FOGHORN",2,37,14,40,13,"A foghorn test masks movement across the sun deck.","machinery"]
  ];
  for (const [id, room, action, level, x, y, tx, ty, description, effect] of rooms) {
    HP.missions[id].roomControl = {room, action, level, x:(x+.5)*T, y:(y+.5)*T, tx:(tx+.5)*T, ty:(ty+.5)*T, description, effect};
  }
  const start = G.start;
  G.start = function(m) {
    start.call(this,m);
    G.roomControl = m.roomControl ? {...m.roomControl, time:0, used:false, lights:[]} : null;
  };
  const context = PP.context;
  PP.context = function() {
    context.call(this);
    const q = G.roomControl;
    if (!q || q.used || this.state !== 'normal' || this.drag || this.hidden || this.level !== q.level) return;
    if (this.ctx && !['vault','loot','drag'].includes(this.ctx.kind)) return;
    if (HP.dist(this.x,this.y,q.x,q.y)<46) this.ctx = {kind:'roomControl',label:q.action};
  };
  const action = PP.doAction;
  PP.doAction = function() {
    if (this.ctx?.kind !== 'roomControl') return action.call(this);
    const q = G.roomControl; if (!q || q.used) return;
    q.used = true; q.time = 9;
    const L = G.levels[q.level];
    if (q.effect === 'lights') {
      q.lights = L.lights.filter(l=>l.on && !l.emergency && HP.dist(l.x,l.y,q.tx,q.ty)<6*T);
      for (const l of q.lights) l.on = false;
      G.bakeLight(L);
    }
    G.noise(q.tx,q.ty,q.level,480,'impact',null);
    HP.audio.play(q.effect === 'machinery' ? 'door' : 'radio',q.tx,q.ty,.75);
    HP.fx.ring(q.tx,q.ty,100,'231,183,99',q.level,.6);
    HP.ui.addFeed(q.description,'#dcc18a');
    this.ctx = null;
  };
  const noise = G.noise;
  G.noise = function(x,y,level,radius,kind,source) {
    const q = G.roomControl;
    if (q?.effect === 'machinery' && q.time > 0 && level === q.level && kind === 'step' && source === G.player &&
        HP.dist(x,y,q.tx,q.ty)<12*T) radius *= .2;
    return noise.call(this,x,y,level,radius,kind,source);
  };
  const update = G.updateSecurity;
  G.updateSecurity = function(dt) {
    update.call(this,dt);
    const q = G.roomControl; if (!q || q.time<=0) return;
    q.time -= dt;
    if(q.time<=0 && q.lights.length) {
      for(const l of q.lights) if (!l.broken) { if(G.power.on) l.on=true; else l.cut=true; }
      G.bakeLight(G.levels[q.level]);
    }
  };
  const draw = G.drawSecurity;
  G.drawSecurity = function(c,p,L,onS,t) {
    draw.call(this,c,p,L,onS,t);
    const q=G.roomControl; if(!q || q.level!==p.level || !onS(q.x,q.y,30)) return;
    c.save(); c.translate(q.x,q.y);
    c.fillStyle='#151d23'; c.fillRect(-9,-6,18,12); c.fillStyle=q.used?'#697675':'#cea55e'; c.fillRect(-6,-3,7,3);
    c.restore();
    if(q.time>0 && q.effect==='jackpot') {
      c.save(); c.fillStyle='rgba(242,194,73,'+(.1+.08*Math.sin(t*12))+')';
      c.beginPath(); c.arc(q.tx,q.ty,65,0,Math.PI*2); c.fill(); c.restore();
    }
  };
})();
