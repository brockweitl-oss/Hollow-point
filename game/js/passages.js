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
  // One staff badge per household. Only an extraction commits the choice.
  const pairs={
    hospital:{next:'casino',role:'Orderly',line:'A father is waiting outside the ward. He can take his son out on my shift, or you can wear my badge.',
      family:'Father and son left together. Rafi found them a room above the casino.',
      safe:'May kept her shift. The boy still gets a visit every night.',
      lost:'May lost her shift. The boy now waits until Sunday to see his father.'},
    villa:{next:'yacht',role:'Gardener',line:'The girl in the kitchen needs her mother. Give her mother my pass and they can leave with the gardeners.',
      family:'Mother and daughter caught the ferry. Len kept their names off the list.',
      safe:'Miri kept her post and brings the girl a letter from her mother every week.',
      lost:'Miri had to leave the villa. The letters stopped coming.'},
    gala:{next:'grid',role:'Caterer',line:'A witness is stuck in the café with her baby. My badge gets her onto the catering bus. It fits you too.',
      family:'The bus took them to Dev’s flat. The baby slept the whole way.',
      safe:'Kit still runs the café. A cot stands behind the counter.',
      lost:'Kit was sent home. The witness spent the night in the cloakroom.'},
    grid:{next:'tenement',role:'Courier',line:'My sister and her boys need to get past the gate. They can ride in my van if she takes my badge.',
      family:'May met the van on Pruett Street. The boys saw snow for the first time.',
      safe:'Dev kept his job. His sister and the boys have keys to the yard now.',
      lost:'Dev had to hand back the van. His sister and the boys walked home in the snow.'}
  };
  const sources=Object.keys(pairs);
  const source=id=>sources.find(k=>pairs[k].next===id);
  const outcome=id=>P.badges?.[id];
  const incoming=id=>outcome(source(id));
  const available=id=>pairs[id]&&!outcome(id);
  const message=id=>{
    const pair=pairs[id],key=outcome(id);
    if(!pair?.[key])return '';
    const next=pair.next;
    const benefit=key==='safe'?points[next].name+' offers a ride without a document.':
      key==='family'?points[next].name+' gives you 45 seconds of staff cover at the start.':'Bring the document for a ride.';
    return pair[key]+'\n'+HP.missions[next].name+' · '+benefit;
  };
  function brief(id,extra){
    const q=points[id];
    if(q)extra('Finish your main goals'+(incoming(id)==='safe'?'':' with the document')+' to meet '+q.name+' at '+q.place+' for another way out.');
    if(available(id))extra('Before finishing your goals, talk to '+points[id].name+' at '+points[id].place+' about a staff badge.');
    if(incoming(id))extra(message(source(id)));
    if(id==='tenement')extra('To let the families testify, help a family with a badge and send the ledger and tape from the laundry phone.');
  }
  function meeting(){
    const id=G.mission.id;
    return HP.letters.eligible()&&!G.done&&available(id)&&!G.stats.badge&&G.objective()?.id!=='exfil'?points[id]:null;
  }
  const quiet=()=>G.alert<2&&!G.alarm.on;
  const trouble=s=>[s.shots,s.spotted,s.alarms,s.kills,s.takedowns,s.knockouts].join('/');
  function cover(role,seconds){
    const s=G.stats;
    s.staffRole=role;s.staffLeft=seconds;s.staffStart=trouble(s);
    U.addFeed(role+' · Walk to blend in for '+seconds+' seconds','#96edce');
  }
  function meet(){
    const q=meeting(),id=G.mission.id;
    if(!q)return;
    if(!quiet())return U.banner(q.name+' is waiting','Come back when it’s quiet.','#ffcc89');
    const {next,role,line}=pairs[id];
    const seconds=Math.max(30,Math.ceil(G.stats.staffLeft||0));
    HP.letters.ask(q.name+'  /  '+role,'Who gets the badge?',
      '“'+line+'”\nWalk to blend in. Fighting or an alert costs '+q.name+' the job and you the ride. Escape to save.\n'+HP.missions[next].name+' · Keep cover for a ride. Help the family for 45 seconds of cover.',
      [['Wear it · '+seconds+' seconds of cover now',()=>{
        G.stats.badge='safe';cover(role,seconds);
      }],['Give it to the family · Help later',()=>{
        G.stats.badge='family';
        U.addFeed(q.name+' sent word to '+points[next].name,'#96edce');
      }]]);
  }
  // Stats are copied shallowly into checkpoints. Keep the clock and promise scalar.
  function updateCover(p,dt){
    const s=G.stats,id=G.mission.id;
    if(!s.staffChecked){
      s.staffChecked=true;
      if(incoming(id)==='family')cover('Staff',45);
    }
    if(!(s.staffLeft>0))return;
    const broken=!quiet()||s.staffStart!==trouble(s)||p.hostage||p.drag;
    s.staffLeft=broken?0:Math.max(0,s.staffLeft-dt);
    if(!s.staffLeft){
      if(broken&&s.badge==='safe'){
        s.badge='lost';
        U.addFeed(points[id].name+' lost the job · Ride cancelled in '+HP.missions[pairs[id].next].name,'#ffb388');
      }else U.addFeed(broken?'Staff cover broken':'Staff shift over','#ffcf84');
      return;
    }
    s.blending=p.state==='normal'&&p.stance==='stand'&&!p.sprinting&&!p.firing&&!p.torch&&Math.hypot(p.vx,p.vy)<=130;
    if(s.blending)p.vis*=.45;
  }
  function settle(id){
    if(available(id)&&['safe','lost','family'].includes(G.stats.badge)){
      (P.badges||={})[id]=G.stats.badge;
      return message(id);
    }
    return '';
  }
  function ready(){
    const id=G.mission?.id, q=points[id];
    if(!q||G.done||G.mission.roomPractice||G.mission.training||G.mission.tutorial||G.practice||G.mission.circuit)return null;
    if(!(P.letters?.[id]||G.stats.letter||incoming(id)==='safe'))return null;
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
    const owed=incoming(id)==='safe';
    const message=owed?'“'+points[source(id)].name+' called. You got through without a fuss. Get in.”\n\nKeep everything you found.':
      archived?'“I remember what you brought back. Come on, I owe you a ride.”\n\nYour copy stays on the evidence wall.':
      '“'+q.line+'”\n\nHand over the '+item.toLowerCase()+' to leave here. Keep your other loot. Use the usual exit to keep everything, or replay to recover the document.';
    const prior=incoming(id);
    const reply=prior==='family'?'“Thanks for getting them out.” ':prior==='lost'?'“I heard about '+points[source(id)].name+'. I wish I could help.” ':'';
    HP.letters.ask(q.name+'  /  '+q.place,q.ride,reply+message,[[archived||owed?'Take the ride':'Give up the document and leave',()=>{
      if(ready()!==q)return;
      G.stats.ride=q.ride;
      if(!archived&&!owed){G.stats.letter=false;G.stats.givenAway=true;}
      G.obj.exfil.done=true;HP.endMission(true);
    }]]);
  }
  function draw(c,p,L,onS){
    const exit=ready(),q=exit||meeting();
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
    const tag=q.name.toUpperCase()+(exit?' · EXIT':' · TALK'),w=c.measureText(tag).width+14;
    c.fillStyle='#06141bf2';c.fillRect(-w/2,-54,w,20);
    c.fillStyle='#aaffdb';c.fillText(tag,0,-40);c.restore();
  }
  const show=U.show;
  U.show=function(screen){
    const out=show.apply(this,arguments);
    if(screen==='pause'){
      const q=ready(),el=document.getElementById('current-goal');
      const contact=meeting();
      if(q&&el)el.textContent+=' Or meet '+q.name+' at '+q.place+' for a ride.';
      if(contact&&el)el.textContent+=' Talk to '+contact.name+' at '+contact.place+' for a badge.';
    }
    return out;
  };
  HP.passages={points,ready,draw,tick,talk,meeting,meet,updateCover,brief,settle,sources,message};
})();