'use strict';
// Render in the same browser as the production player. Assert the art layers are
// cosmetic and that they rebuild cleanly when the map is invalidated.
module.exports = async page => {
  const counts=await page.evaluate(async () => {
    const G=HP.game, R=HP.render, A=HP.anim;
    const check=(value,label)=>{ if(!value) throw Error(label); };
    const sampled=[];
    for(const id of ['prologue','tower','gala','grid','club']) {
      G.start(HP.missions[id]);
      const p=G.player,L=G.levels[p.level];
      const tiles=L.t.join(''), light=L.light.slice();
      R.cam.x=p.x; R.cam.y=p.y; R.cam.zoom=R.baseZoom; R.prevLevel=-1;
      R.ensureLevel(L);
      const shape=()=>[L.rimLights.length,L.wallEdges.length,L.puddles.length].join('/');
      const first=shape();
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
        R.frame(0,0);
        check(Number.isFinite(R.cam.zoom) && R.cam.zoom>0,'invalid zoom '+id);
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
  console.log('Exterior lamps / wall faces / puddles',counts.join(', '));
};
