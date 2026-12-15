// A contact can exchange an original document for a different way home.
// Optional routes never skip the mission objectives. An archived letter works as an introduction on replay.
'use strict';
(() => {
  const G=HP.game, P=HP.profile, U=HP.ui, A=HP.anim, T=HP.T;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const routes={
    docks:[0,49,31,'porter','Sal','the east yard gate','Night bus','My brother worked the shift they erased. Put his time card in my hands and the driver will make one more stop.'],
    audit:[0,17,6,'clerk','Miri','the lift lobby','Laundry lift','I set that table. Give me the place card and I can prove who was there. There’s room for one more downstairs.'],
    metro:[1,10,14,'clerk','Dev','the upstairs ticket booth','Last tram','Those returns belong to people the city says never travelled. I can stamp your ticket if you leave theirs.'],
    club:[0,7,32,'porter','Kit','the southwest entrance','Band van','The singer still gets calls for Nell. Leave that request with me. We’re packed and ready to roll.'],
    burn:[0,30,4,'porter','Sal','the north quay','Union launch','Give the union that carbon. The tide turns in a minute. I’ve kept the bow seat dry.'],
    hospital:[1,7,30,'clerk','May','the southwest entrance upstairs','Staff shuttle','We need that visitor book before the morning shift. Everyone on the shuttle knew Ellis. Nobody will ask your name.'],
    casino:[1,21,34,'porter','Rafi','the valet stand','Valet car','People tip with chips. Management pays us in promises. That bill puts a number on it. My car is out front.'],
    villa:[0,44,16,'clerk','Miri','the pool terrace','Garden lift','I know the little girl in that picture. Her mother wants the original. The garden lift runs down to the beach.'],
    yacht:[1,51,13,'porter','Len','the foredeck','Harbor tender','I ferried everyone on that list. Help me put names to faces and I’ll take you back to shore.'],
    raid:[0,49,31,'porter','Sal','the east yard gate','Union truck','That postcard belongs to somebody who never came home. Let me deliver it. The truck is running.'],
    gala:[0,11,33,'clerk','Kit','the ground-floor café','Catering van','I can get the right coat back to the right family. Leave me the ticket. We’re taking the china out now.'],
    grid:[0,6,19,'porter','Dev','the generator yard','Maintenance van','A dozen families are waiting for those papers. I can deliver them before dawn. Come with me.'],
    tenement:[0,21,30,'clerk','May','Pruett Street','Night ambulance','I can take that sleeve back to Nell. The snowplough has cleared a single lane. We have to go now.']
  };
  const points=Object.fromEntries(Object.entries(routes).map(([id,[level,x,y,rig,name,place,ride,line]])=>
    [id,{level,x:(x+.5)*T,y:(y+.5)*T,rig,name,place,ride,line}]));
  function ready(){
    const id=G.mission?.id, q=points[id];
    if(!q||G.done||G.mission.roomPractice||G.mission.training||G.mission.tutorial||G.practice||G.mission.circuit)return null;
    if(!(P.letters?.[id]||G.stats.letter))return null;
    const o=G.objective();
    return o?.id==='exfil'&&o.kind==='zone'?q:null;
  }
  function tick(){
    const q=ready();
    if(!q||G.stats.rideNotice)return;
    G.stats.rideNotice=true;
    A.get(q.rig,'u_greet');A.get('civa','l_stand');
    U.addFeed(q.name+' offers a ride at '+q.place,'#ffcf84');
  }
  function talk(){
    const q=ready(),id=G.mission.id;
    if(!q)return;
    if(G.alarm.on&&G.alarm.t<45&&!G.raid&&!G.mission.noSeal){
      U.banner('Departure delayed','Wait until the lockdown ends.','#ffb388');return;
    }
    const archived=!!P.letters?.[id],item=HP.letters.files[id].name;
    const message=archived?'“I remember what you brought back. Come on, I owe you a ride.”\n\nYour copy stays on the evidence wall.':
      '“'+q.line+'”\n\nHand over the '+item.toLowerCase()+' to leave here. Keep your other loot. Use the usual exit to keep everything, or replay to recover the document.';
    HP.letters.ask(q.name+'  /  '+q.place,q.ride,message,[[archived?'Take the ride':'Give up the document and leave',()=>{
      if(ready()!==q)return;
      G.stats.ride=q.ride;
      if(!archived){G.stats.letter=false;G.stats.givenAway=true;}
      G.obj.exfil.done=true;HP.endMission(true);
    }]]);
  }
  function draw(c,p,L,onS){
    const q=ready();
    if(!q||p.level!==q.level||!onS(q.x,q.y)||!L.los(p.x,p.y,q.x,q.y))return;
    const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy);
    if(d>8*T)return;
    const a=Math.atan2(dy,dx),x=q.x-Math.cos(a)*12,y=q.y-Math.sin(a)*12;
    const t=motion.matches?0:G.time;
    c.save();
    c.translate(x,y);
    c.fillStyle='#07151a96';c.beginPath();c.ellipse(0,1,22,15,0,0,Math.PI*2);c.fill();
    c.strokeStyle='#81e5c7';c.lineWidth=1.8;c.stroke();
    A.draw(c,'civa','l_stand',0,a,0,0,{sc:1.14});
    A.draw(c,q.rig,'u_greet',Math.floor(t*3)%8,a,0,0,{sc:1.14});
    c.font='bold 13px monospace';c.textAlign='center';
    const tag=q.name.toUpperCase()+' · EXIT',w=c.measureText(tag).width+14;
    c.fillStyle='#06141bf2';c.fillRect(-w/2,-54,w,20);
    c.fillStyle='#aaffdb';c.fillText(tag,0,-40);c.restore();
  }
  const show=U.show;
  U.show=function(screen){
    const out=show.apply(this,arguments);
    if(screen==='pause'){
      const q=ready(),el=document.getElementById('current-goal');
      if(q&&el)el.textContent+=' Or meet '+q.name+' at '+q.place+' for a ride.';
    }
    return out;
  };
  HP.passages={points,ready,draw,tick,talk};
})();