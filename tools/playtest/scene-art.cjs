'use strict';
// Render in the same browser as the production player. Assert the art layers are
// cosmetic and that they rebuild cleanly when the map is invalidated.
module.exports = async page => {
  const counts=await page.evaluate(async () => {
    const G=HP.game, R=HP.render, A=HP.anim;
    const check=(value,label)=>{ if(!value) throw Error(label); };
    const sampled=[];
    for(const id of ['prologue','tower','docks','casino','yacht','hospital','tenement','gala','grid','club']) {
      G.start(HP.missions[id]);
      const p=G.player,L=G.levels[p.level];
      const tiles=L.t.join(''), light=L.light.slice();
      R.cam.x=p.x; R.cam.y=p.y; R.cam.zoom=R.baseZoom; R.prevLevel=-1;
      R.ensureLevel(L);
      const shape=()=>[L.rimLights.length,L.wallEdges.length,L.puddles.length,L.noir.glass.length,L.noir.lamps.length].join('/');
      const first=shape();
      if(['docks','yacht','club','casino','hospital','tenement','tower'].includes(id)) {
        const s=L.noir;
        check(s.view===(['docks','yacht'].includes(id)?'water':'city'),'wrong exterior '+id);
        check(p.x>=s.left&&p.x<s.right&&p.y>=s.north&&p.y<s.south,'backdrop covers spawn '+id);
        for(let y=0;y<L.h;y++)for(let x=0;x<L.w;x++) {
          const q=L.P(x,y); if(q.void||q.water)continue;
          check(x*HP.T>=s.left&&y*HP.T>=s.north&&(x+1)*HP.T<=s.right&&(y+1)*HP.T<=s.south,
            'backdrop covers playfield '+id+' '+x+','+y);
        }
        if(id==='casino'||id==='hospital')check(s.lamps.length>1,'missing light fixtures '+id);
        if(id==='club'||id==='casino'||id==='hospital')check(s.sign?.length===2,'missing marquee '+id);
      }
      for(const q of L.puddles) {
        check(q.near.length===L.lights.filter(l=>Math.hypot(q.x-l.x,q.y-l.y)<l.r).length,
          'stale reflection list '+id);
      }
      if(id==='tower'||id==='prologue'){
        check(L.rimLights.length>1 && L.puddles.length>0,'missing wet exterior '+id);
        check(L.puddles.every(q=>q.edge instanceof Path2D),'missing puddle boundary');
      }
      check(L.wallEdges.length>0,'missing architecture in '+id);
      L.dirty=true;
      R.ensureLevel(L);
      check(first===shape(),'geometry accumulated in '+id);
      for(const quality of [false,true]){
        R.quality=quality;
        if(!quality)R.bloomC=null;
        R.frame(0,0);
        check(Number.isFinite(R.cam.zoom) && R.cam.zoom>0,'invalid zoom '+id);
        check(!!R.bloomC===quality,'wrong bloom budget '+id);
      }
      if(id==='tower'){
        const suite=R.ensureLevel(G.levels[0]);
        check(suite.noir.glass.length>20,'missing glass façade');
        const cn=document.createElement('canvas');cn.width=cn.height=128;
        const ctx=cn.getContext('2d');
        ctx.translate(64-22.5*HP.T,64-14.5*HP.T);
        const visible=()=>true;
        const reveal=suite.seen.slice();
        suite.seen.fill(0);
        const dark=cn.toDataURL();
        HP.noir.rims(ctx,suite,visible,0,0,1);
        check(cn.toDataURL()===dark,'unexplored room leaks light');
        suite.seen[14*suite.w+22]=1;
        HP.noir.rims(ctx,suite,visible,0,0,1);
        check(cn.toDataURL()!==dark,'missing fireplace');
        suite.seen.set(reveal);
        const count=suite.noir.glass.length;
        suite.set(3,15,'b');
        R.ensureLevel(suite);
        check(suite.noir.glass.length===count-1,'broken pane retained its reflection');
        suite.set(3,15,'g');
        R.ensureLevel(suite);
        check(suite.noir.glass.length===count,'pane reflection failed to rebuild');
        const {splash}=HP.fx, screenToWorld=HP.screenToWorld;
        try {
          HP.screenToWorld=()=>p;
          for(const [quality,budget] of [[false,24],[true,84]])for(const hz of [30,120]) {
            let n=0; R.splashCredit=0; R.quality=quality;
            HP.fx.splash=()=>{ n++; };
            for(let frame=0;frame<hz/6;frame++)R.frame(0,1/hz);
            check(Math.abs(n-budget/6)<1.01,'rain density depends on refresh '+n+' @ '+hz);
          }
        } finally {
          HP.fx.splash=splash; HP.screenToWorld=screenToWorld; R.quality=true;
        }
      }
      check(tiles===L.t.join('') && light.every((v,i)=>v===L.light[i]),'art changed navigation or exposure '+id);
      sampled.push(id+' '+first);
    }
    A.preload('hero'); A.preload('guard');
    for(let n=0;A.pending && n<400;n++)await new Promise(r=>setTimeout(r,25));
    for(const rig of ['hero','guard']) for(const clip of Object.keys(A.chars[rig])) {
      check(A.get(rig,clip),rig+' animation '+clip);
    }
    const guard=new HP.Enemy('guard',G.player.level,64,64,null,{face:0});
    guard.state='patrol'; guard.shownA=1; guard.ang=0;
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d'), draw=A.draw;
    let poses={};
    A.draw=function(c,rig,clip,frame,angle,x,y,opts) {
      if(rig==='guard'&&!opts?.shadowOnly)poses[clip]=frame;
      return draw.apply(A,arguments);
    };
    try {
      for(const [speed,leg,torso] of [[72,'l_walk','u_stride'],[165,'l_run','u_sprint']]) {
        for(const back of [false,true])for(let i=0;i<8;i++){
          poses={};
          Object.assign(guard.an,{gait:i/8,travelSpeed:speed,travelAngle:back?Math.PI:0});
          guard.draw(ctx);
          check(poses[leg]===(back?7-i:i)&&poses[torso]===poses[leg],
            'guard torso desynchronized '+JSON.stringify(poses));
        }
      }
    } finally { A.draw=draw; }
    const portrait=new Image(); portrait.src=HP.portraitOf(guard); await portrait.decode();
    check(portrait.width===384&&portrait.height===384,'guard portrait crop');
    return sampled;
  });
  console.log('Exterior lamps / wall faces / puddles / panes / fixtures',counts.join(', '));
};
