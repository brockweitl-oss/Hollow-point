// Carried discoveries belong to the run until a successful extraction.
'use strict';
(() => {
  const G=HP.game, P=HP.profile, U=HP.ui, T=HP.T, PP=HP.Player.prototype;
  const acts=['Buried Alive','Paper Ghosts','The Witness','Betrayal','The Last Contract'];
  // chapter, level, tile, landmark, object, transcription
  const records={
    tower:[1,0,28,22,'by the lounge piano','Piano score','Someone circled the wrong note in bar nine. My sister Nell used to make that mistake. The dedication is dated two weeks after her funeral.'],
    docks:[1,0,30,4,'on the north quay','Time card','Nell Calder, night shift. Someone drew a little piano beside her name. The hours match the second payment for my burial.'],
    audit:[1,0,7,21,'beside the dining table','Place card','Two names on one folded card. Mine on the outside, Nell’s inside. Under the plate, a key for left luggage.'],
    metro:[2,0,39,28,'in left luggage','Return tickets','Twelve returns. All twelve passengers had death notices in the same edition of the paper. One ticket has been punched twice.'],
    club:[2,0,21,18,'on the dance floor','Request slip','“Play bar nine the way you taught me.” The DJ wrote a number on the back. I know it. It belonged to Ellis, my old partner.'],
    burn:[2,0,8,14,'in the west container yard','Carbon paper','Under the soot I can read the dents. Twelve new addresses. Ellis put his own flat down for all twelve.'],
    hospital:[3,0,24,17,'near the middle of the lower floor','Visitor book','Ellis, in green ink. “Give me a place to put these people and I’ll tell you what your sister bought.”'],
    casino:[3,1,11,10,'in the kitchen','Laundry bill','Twelve uniforms, one room. Ellis has been moving families between shifts. There’s a drawing of our kitchen on the back.'],
    villa:[3,0,26,13,'near the middle of the house','Polaroid','Nell at a breakfast table. A girl asleep against her shoulder. I’ve been calling her a witness. Somebody calls her Mum.'],
    yacht:[4,1,40,12,'in the galley','Passenger list','Juno vouched for Nell at the gangway. Three years of looking me in the eye and promising she’d find her.'],
    raid:[4,0,40,27,'on the truck apron','Unsent postcard','“He’d have gone looking. They’d have followed.” Juno wrote it to Nell. She never bought a stamp.'],
    gala:[4,0,18,35,'in the cloakroom','Coat ticket','My old coat. In the lining, a cheque from Nell for the price of the second funeral. She paid for a way out for me too.'],
    grid:[5,0,31,11,'in the staging room','Print queue','A dozen certificates waiting on one signature. If I sign with my old name, a dozen families can come home. So can I.'],
    tenement:[5,2,12,10,'in the burned flat 2C','Cassette sleeve','“Whichever name you keep, leave the kettle on.” A phone number in Nell’s hand. I put it in my pocket before the snow can take it.']
  };
  const files=Object.fromEntries(Object.entries(records).map(([id,[act,level,x,y,place,name,story]])=>
    [id,{act,level,x,y,place,name,story}]));
  const ids=Object.keys(files), count=()=>ids.filter(id=>P.letters?.[id]).length;
  const chapter=id=>files[id]?acts[files[id].act-1]:'';
  const complete=()=>ids.every(id=>P.cleared[id]);
  const eligible=()=>files[G.mission?.id]&&!G.mission.roomPractice&&!G.mission.training&&!G.practice&&!G.mission.tutorial&&!G.mission.circuit;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const popup=document.createElement('dialog');
  popup.id='story-choice';popup.setAttribute('aria-labelledby','story-question');
  document.body.append(popup);
  let resume=null;
  function close(){
    popup.close();
    if(resume && resume===G.player && U.screen==='pause'&&!G.done)HP.go('resume');
    resume=null;
  }
  popup.oncancel=e=>{e.preventDefault();close();};
  popup.onkeydown=e=>e.stopPropagation();
  function ask(kicker,title,body,buttons=[]){
    if(U.screen==='play'){HP.pause();resume=G.player;}
    popup.classList.toggle('in-world',!!resume);popup.replaceChildren();
    function add(tag,text){
      const n=document.createElement(tag);n.textContent=text;popup.append(n);return n;
    }
    add('small',kicker);add('h2',title).id='story-question';add('p',body);
    for(const [label,action] of buttons){
      const button=add('button',label);
      button.onclick=()=>{close();action();};
    }
    add('button',resume?'Keep moving':'Back').onclick=close;
    if(!popup.open)popup.showModal();
    popup.scrollTop=0;
  }
  function brief(m,goals){
    const f=files[m.id];if(!f)return;
    const heading=document.getElementById('br-act');
    heading.textContent='Chapter '+f.act+'  ·  '+chapter(m.id)+'  /  Mission '+(ids.indexOf(m.id)+1)+' of '+ids.length;
    const extra=text=>{const n=document.createElement('li');n.className='bonus';n.textContent=text;goals.append(n);};
    extra(P.letters?.[m.id]?f.name+' saved at home.':'Find the '+f.name.toLowerCase()+' '+f.place+'. Escape to keep it.');
    HP.passages.brief(m.id,extra);
    if(m.id==='tower')extra('Talk to Rosa in the pantry. She can open a second exit in the lift lobby.');
  }
  const rosa=()=>G.civs.find(v=>v.witnessId===0);
  const reel={level:0,x:39*T,y:6.5*T};
  const lift={level:0,x:17.5*T,y:5.5*T};
  function getFile(){
    const f=files[G.mission.id];
    return {level:f.level,x:(f.x+.5)*T,y:(f.y+.5)*T};
  }
  function offer(p){
    if(!eligible()||G.done||p.dead||p.hidden||p.hostage||p.state!=='normal')return;
    const near=q=>q?.level===p.level&&Math.hypot(p.x-q.x,p.y-q.y)<60&&G.levels[p.level].los(p.x,p.y,q.x,q.y);
    if(G.mission.id==='tower'){
      if(!G.stats.reel&&!P.reel&&near(reel))return 'Listen';
      const v=rosa();
      if(G.stats.liftPass&&G.obj.drive.done&&near(lift))return 'Leave';
      if(!G.stats.liftPass&&v?.state==='calm'&&near(v))return 'Talk';
    }
    if(near(HP.passages.ready()))return 'Ride';
    if(!G.stats.letter&&!P.letters?.[G.mission.id]&&near(getFile()))return 'Read';
    if(near(HP.passages.meeting()))return 'Talk';
  }
  const update=PP.update;
  PP.update=function(dt,real){
    if(this.ctx?.kind==='letter'){
      const label=this.ctx.label;
      this.ctx=null;
      if(HP.input.pressed.action&&label===offer(this)){
        delete HP.input.pressed.action;
        interact(label);return;
      }
    }
    update.call(this,dt,real);
    if(eligible()&&!G.done&&!this.dead)HP.passages.updateCover(this,dt);
    if(!this.ctx||['vault','switch','hide'].includes(this.ctx.kind)){
      const label=offer(this);
      if(label)this.ctx={kind:'letter',label};
    }
  };
  function interact(label){
    const s=G.stats,f=files[G.mission.id];
    if(label==='Ride')return HP.passages.talk();
    if(label==='Talk'&&G.mission.id!=='tower')return HP.passages.meet();
    if(label==='Listen'){
      s.reel=true;HP.audio.reel();
      ask('Hidden studio  /  Escape to keep it','The missing bar','The reel starts with Nell playing. She misses the same note twice. Then she reads a judge’s order sealing the staff records. Even if Rosa won’t help, this recording could protect the witnesses.');
    }else if(label==='Read'){
      s.letter=true;HP.audio.play('loot_rare');HP.buzz?.(16);
      ask('Carried  /  Escape to keep it',f.name,f.story+(G.mission.id==='tower'&&!s.liftPass?'\n\nRosa left a note. “Ask for me in the pantry. The recording is behind Payroll’s east door.”':''));
    }else if(label==='Talk'){
      const v=rosa();
      v.ang=Math.atan2(G.player.y-v.y,G.player.x-v.x);
      if(G.alert>=2||G.alarm.on)return U.banner('Rosa steps away','Come back when it’s quiet. The roof stays open.','#ffcc89');
      ask('Rosa  /  Housekeeper','“I know that face.”',
        '“Nell kept your picture by the piano. They put our home addresses in that ledger. Cross them out and I’ll call the lift.”\n\nProtect the staff to gain Rosa’s trust. Keep the complete list for Juno and you’ll have to leave by the roof.',
        [['Hide the addresses · Open the lift',()=>{
          s.liftPass=true;
          G.sendCivilian(v,18.5*T,6.5*T,-1.57);
          U.banner('Rosa called the lift',G.obj.drive.done?'North lobby or roof':'Get the drive, then leave via the north lobby or roof','#93ebd2',4);
        }]]);
    }else if(label==='Leave'){
      if(G.alarm.on&&G.alarm.t<45)return U.banner('Lift locked','Wait for the lockdown to end.','#ffae76');
      const cargo=[G.obj.slip.done?'signed slip':'',s.letter?'piano score':'',s.reel?'recording':''].filter(Boolean);
      const missing=[!s.letter&&!P.letters?.tower?'Nell’s score is still by the piano.':'',
        !G.obj.slip.done&&!P.cleared.tower?'Without Ida’s slip from Payroll, you’ll start at the public gate.':''].filter(Boolean);
      ask('Service lift  /  Ground floor','Leave now?', ['Taking home · '+['drive',...cargo].join(', ')+'.',...missing].join('\n'),
        [['Leave with what I have',()=>{s.byLift=true;G.obj.exfil.done=true;HP.endMission(true);}]]);
    }
  }
  const results=U.results;
  U.results=function(win){
    const id=G.mission?.id;
    const settle=win&&eligible()&&!G.delivery?.closed&&!G.delivery?.settling;
    const newFile=settle&&G.stats.letter&&!P.letters?.[id];
    const news=settle&&HP.passages.settle(id);
    const testimony=settle&&id==='tenement'&&G.te?.inCustody;
    if(testimony)P.brennerHeard=true;
    if(settle){
      if(G.stats.ride)(P.passages||={})[id]=G.stats.ride;
      if(id==='tower'&&!P.cleared.tower){
        P.rosa=rosa()?.state==='dead'?'lost':G.stats.liftPass?'protected':'listed';P.lift=!!G.stats.byLift;
      }
      if(id==='tower'&&G.stats.reel)P.reel=true;
      if(newFile){
        (P.letters||={})[id]=1;
        if(count()>=3)P.cos.owned.tide=1;
      }
    }
    const r=results.apply(this,arguments);
    if(settle){
      const n=document.querySelector('#arrival p');
      if(n&&G.stats.ride)n.textContent=G.stats.ride+' · '+HP.passages.points[id].name+' got you home.'+(G.stats.givenAway?' Document handed over. Replay to collect it again.':'');
      if(n&&newFile)n.textContent+=' '+files[id].name+' saved. '+(count()===3?'Harbor Blue outfit unlocked.':'');
      if(n&&id==='tower'&&!P.contact)n.textContent+=' Take the call in Character → Apartment.';
      if(n&&news)n.textContent+=' '+news;
      if(n&&testimony)n.textContent+=' Brenner’s tape reached the detective. Kell is in custody.';
      if(n&&newFile&&id==='hospital'&&!P.refuge)n.textContent+=' Choose a home for the witnesses at the evidence wall.';
      if(n&&complete()&&!P.finale)n.textContent+=' Choose your ending in Character → Apartment → Phone.';
    }
    return r;
  };
  function draw(c,p,L,onS){
    if(!eligible()||G.done)return;
    HP.passages.draw(c,p,L,onS);
    const t=reduced.matches?0:G.time;
    function mark(q,text,color,offset=47){
      if(q.level!==p.level||!onS(q.x,q.y)||Math.hypot(p.x-q.x,p.y-q.y)>T*8||!L.los(p.x,p.y,q.x,q.y))return;
      c.save();c.translate(q.x,q.y);
      if(text==='LETTER'){
        c.rotate(-.17);c.fillStyle='#342126';c.fillRect(-12,-8,25,18);c.fillStyle='#ffedbd';c.fillRect(-11,-8,22,15);
        c.strokeStyle='#985e33';c.beginPath();c.moveTo(-11,-7);c.lineTo(0,1);c.lineTo(11,-7);c.stroke();
        c.fillStyle='#ba4332';c.fillRect(-2,-2,5,5);c.rotate(.17);
      }
      c.translate(0,-offset+Math.sin(t*3)*2);
      c.font='bold 14px monospace';c.textAlign='center';c.fillStyle='#071017ec';
      const w=c.measureText(text).width+16;c.fillRect(-w/2,-14,w,22);c.fillStyle=color;c.fillText(text,0,2);
      c.beginPath();c.moveTo(-4,8);c.lineTo(4,8);c.lineTo(0,13);c.fill();c.restore();
    }
    const staff=G.stats.staffLeft>0?(G.stats.blending?G.stats.staffRole:'Walk upright')+' · '+Math.ceil(G.stats.staffLeft)+'s':'';
    if(staff)mark(p,staff,G.stats.blending?'#a3fff0':'#ffd08a',91);
    if(!G.stats.letter&&!P.letters?.[G.mission.id])mark(getFile(),'LETTER','#ffd08a');
    if(G.mission.id==='audit'&&p.level===0&&P.rosa&&onS(25*T,4.5*T,90)&&L.seen[4*L.w+25]){
      c.save();c.translate(25*T,4.5*T);
      if(P.rosa==='protected'){
        for(let i=0;i<5;i++){
          c.rotate(.09);c.fillStyle=i%2?'#b48050':'#f4dfac';c.fillRect(-32+i*14,-14,19,25);
          c.fillStyle='#604530';c.fillRect(-29+i*14,-8,12,2);
        }
      }else if(P.rosa==='lost'){
        for(let i=0;i<4;i++){
          c.fillStyle='#faecc9';c.fillRect(i*11,-6,5,12);
          c.fillStyle='#ffae50';c.fillRect(i*11+1,-11,3,3+Math.sin(t*6+i));
        }
      }else{
        c.fillStyle='#996342';c.fillRect(-26,-13,56,29);c.fillStyle='#eacb80';c.fillRect(-26,0,56,3);
      }
      c.restore();
    }
    if(G.mission.id!=='tower'||p.level!==0)return;
    if(!G.stats.reel&&!P.reel)mark(reel,'RECORDING','#ffd08a',82);
    const v=rosa();
    if(!G.stats.liftPass&&v?.state==='calm')mark(v,'ROSA','#a3fff0');
    if(G.stats.liftPass){
      if(G.obj.drive.done)mark(lift,'LIFT EXIT','#a3fff0');
      if(onS(lift.x,lift.y)&&L.los(p.x,p.y,lift.x,lift.y)){
        c.save();c.translate(lift.x,lift.y-T);
        const a=(reduced.matches?1:Math.min(1,(G.stats.liftT||0)*1.2));
        c.fillStyle='#f5c782';c.fillRect(-60*a,-16,120*a,29);
        c.fillStyle='#b6fff2';c.fillRect(-12,-22,24,4);
        c.fillStyle='#ffce762b';c.fillRect(-60*a,13,120*a,60);c.restore();
      }
    }
  }
  const tick=G.updateSecurity;
  G.updateSecurity=function(dt){
    const out=tick.apply(this,arguments);
    if(!G.done&&eligible())HP.passages.tick();
    if(!G.done&&eligible()&&G.mission.id==='tower'){
      const s=G.stats;
      if(s.liftPass)s.liftT=(s.liftT||0)+dt;
      const b=G.civs.find(v=>v.witnessId===1);
      if(b?.state==='calm'&&!b.appointment&&G.time>(b.nextRound||5)){
        b.nextRound=G.time+12;b.side=!b.side;G.sendCivilian(b,(b.side?14.5:18.5)*T,11.5*T,1.57);
      }
    }
    return out;
  };
  HP.letters={files,ids,chapter,count,complete,eligible,ask,brief,draw};
})();