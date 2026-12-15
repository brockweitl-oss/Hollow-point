// A walkable apartment. Character and mission shortcuts remain available outside it.
'use strict';
(() => {
  const U=HP.ui,P=HP.profile,C=HP.letters;
  const $=s=>document.querySelector(s);
  const room=document.createElement('section');room.id='scr-apartment';room.className='screen';
  room.innerHTML='<header><div>Apartment<strong></strong></div><button id="home-back">Character</button></header><div id="loft"><canvas width="640" height="360" aria-hidden="true"></canvas><nav aria-label="Apartment"></nav></div>';
  document.body.append(room);
  const link=document.createElement('button');link.id='home-link';link.textContent='Apartment';
  $('.sf-top .row').append(link);
  const canvas=$('#loft canvas'),c=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const next=()=>C.ids.find(k=>!P.cleared[k]);
  const endings={
    hearing:['Twelve chairs','The clerk called my name. I stepped aside. One by one, the families took their seats. When the room fell quiet, the detective played Ada’s tape.','The court heard twelve families in private today. Kell will face trial. The city must return every home it seized.'],
    name:['The morning edition','I signed as myself. The city struck twelve names from its death register. Nell brought her daughter round on Sunday. We got through eight bars before someone laughed.','An inquiry into the registry opens Monday. Twelve families have come forward. Their addresses remain sealed.'],
    quiet:['A spare key','I let the city bury me. The families kept their new names. On the first day of every month I find a sheet of music under my door.','The registry has closed its inquiry. An anonymous fund paid for twelve families to move out of the district.'],
    reunion:['Bar nine','I called Nell before I signed. We submitted the certificates together, the names covered by Rosa’s order. My niece takes the wrong note on purpose now.','Testimony from two surviving siblings has put the registry under independent control. The witness fund stays open.']
  };
  const shelters={
    stealth:['Stealth · Stage door','The theatre will hide the families between touring companies. Moving unseen charges Wraith 50% faster.','Twelve new stagehands have joined the touring company. For their first performance, the cast took its bow in silence.'],
    precision:['Precision · Print shop','Ellis will trade the records for jobs at the paper. Finish an objective undetected for 20 extra Wraith charge.','The night edition carries twelve unsigned accounts of life under an assumed name. The editor has refused to identify the authors.'],
    survival:['Survival · Clinic','The clinic will house them under their old names. The first objective restores up to 15 health each mission.','The old clinic has reopened. Twelve former patients took the first shift on the front desk.']
  };
  function shelter(){
    const choices=Object.entries(shelters).map(([key,[title,text]])=>[title,()=>{
      C.ask('Permanent choice  /  Story missions',title,text,[['Send the families here',()=>{
        P.refuge=key;HP.saveProfile();HP.audio.play('radio');wall();
      }],['Other places',shelter]]);
    }]);
    C.ask('Ellis  /  The Witness','“Twelve people. One van.”','“We can be out of here before morning. I need an address.” Choose a place to see what changes before you commit.',choices);
  }
  const contacts=()=>HP.passages.sources.filter(id=>HP.passages.message(id));
  function updates(){
    return contacts().map(id=>HP.passages.points[id].name+' · '+HP.passages.message(id)).join('\n\n');
  }
  function epilogue(){
    const lines=contacts().map(id=>HP.passages.message(id).split('\n')[0]);
    if(P.brennerHeard)lines.push('Ada’s detective kept a copy of the tape. Kell is in custody.');
    if(shelters[P.refuge])lines.push(shelters[P.refuge][2]);
    return lines.join('\n\n');
  }
  function phone(){
    if(endings[P.finale])return C.ask('Last call',endings[P.finale][0],[endings[P.finale][1],P.afterword].filter(Boolean).join('\n\n'));
    if(C.complete()){
      const choose=k=>[({name:'Sign my real name',quiet:'Keep my new identity',reunion:'Call Nell and testify together',hearing:'Let the families testify'})[k],()=>{
        C.ask('Final decision',endings[k][0],'This ends the story for this save. You can still replay any mission.',
          [['Confirm',()=>{P.finale=k;P.afterword=epilogue();HP.saveProfile();HP.audio.reel(k==='reunion');phone();}]]);
      }];
      const together=P.letters?.tenement && P.letters?.tower && (P.rosa==='protected'||P.reel);
      const helped=contacts().some(id=>P.badges[id]==='family');
      const hearing=helped&&P.brennerHeard;
      const hint=hearing?'A family you helped has agreed to testify with Ada’s tape.':
        !helped&&contacts().length===HP.passages.sources.length?'The families have no one to speak for them.':
        'For a hearing, '+[!helped?'give a staff badge to a family':'',!P.brennerHeard?'send the ledger and tape from the laundry phone in Whiteout':''].filter(Boolean).join(' and ')+'.';
      return C.ask('Juno  /  The Last Contract','“What do I put on the form?”',
        'Sign to bring the families home, or keep your new identities and move them out of the city.'+
        (together?' You have a privacy order. You and Nell can testify together.':
        ' For another choice, recover the piano score, the studio recording and Nell’s number in Whiteout.')+'\n\n'+hint,
        [...(together?[choose('reunion')]:[]),choose('name'),choose('quiet'),...(hearing?[choose('hearing')]:[])]);
    }
    if(!P.cleared.tower)return C.ask('Juno  /  Unlisted','“I heard the piano.”','“A woman called asking for you. She played three bars of an old song, then hung up. The number belongs to the penthouse. Ask Rosa in the pantry.”');
    const protectedStaff=P.rosa==='protected';
    const voice=protectedStaff?'Rosa':'Juno';
    const call=P.rosa==='lost'&&!P.cleared.audit?'“Rosa didn’t make it. The union has her keys. I’ll stay on the line for you.”':P.cleared.yacht?'“I should have told you. I knew she was alive. I also knew the first person you’d tell was being paid to find her.”':
      P.cleared.hospital?'“Ellis needs room for twelve. I can give him the upstairs flat, but I’ll need the keys back by dawn.”':
      P.cleared.audit?'“Left luggage called about your bag. It’s been sitting there for three years. Someone paid the late fees yesterday.”':
      protectedStaff?'“They came looking for our addresses. All they found was a black line. I owe you. I can ask around the pier.”':
      P.rosa==='listed'?'“I’ve got the staff list. Rosa’s already gone. I can find the others, but it’ll take time.”':'“The pier still keeps paper time cards. Look on the north quay.”';
    const reward=protectedStaff?'Rosa helps you start story missions with 20% Wraith charge.':'Juno helps you recover 15 health the first time you escape danger each story mission.';
    C.ask((P.cleared.yacht?'Juno':voice)+'  /  Private line',P.contact?'Standing arrangement':'A favor',[call,reward,updates()].filter(Boolean).join('\n\n'),
      P.contact?[]:[['Accept help',()=>{P.contact=protectedStaff?'rosa':'juno';HP.saveProfile();HP.audio.play('radio');phone();}]]);
  }
  function tv(){
    const bulletin=endings[P.finale]?.[2]||(P.cleared.tenement?'Snow has closed Pruett Street. A statement is expected this evening.':
      P.cleared.gala?'Gallery trustees have cancelled tonight’s auction. Buyers are asking who supplied the photographs.':
      P.cleared.hospital?'The hospital is asking relatives to check the spelling on every discharge form issued since January.':
      P.slip?.pier==='evidence'?'Pier accounts frozen. Officials credit a filing at the union desk. The night shift will receive back pay.':
      P.cleared.docks?'Investigators have taken custody of cargo records from Pier 9.':
      P.rosa==='protected'?'Penthouse staff return to work. The workers’ union says no home addresses were released.':
      P.rosa==='lost'?'The night shift at Calder Tower observed a minute of silence for their housekeeper.':
      P.cleared.tower?'A missing ledger has left city workers fearing for their privacy.':
      'Rain through dawn. The city registry has issued its second apology this week for sending death notices to living residents.');
    HP.audio.play('radio');C.ask('Channel 8  /  Local news','Tonight in Calder',[bulletin,P.finale?P.afterword:epilogue()].filter(Boolean).join('\n\n'));
  }
  function wall(){
    const n=C.count(), missing=C.ids.find(k=>P.cleared[k]&&!P.letters?.[k])||next();
    const hint=missing?'\n\n'+HP.missions[missing].name+' · Look '+C.files[missing].place+'.':'';
    const items=C.ids.filter(k=>P.letters?.[k]).map(k=>[C.files[k].name+'  /  '+HP.missions[k].name,()=>{
      C.ask(C.chapter(k),C.files[k].name,C.files[k].story,[['Evidence wall',wall]]);
    }]);
    const favors=C.ids.filter(id=>P.passages?.[id]&&HP.passages.points[id]);
    if(favors.length)items.push(['People who helped · '+favors.length+' of 13',()=>{
      C.ask('Evidence wall','The way home',favors.map(id=>{
        const q=HP.passages.points[id];
        return HP.missions[id].name+' · '+q.name+' · '+q.ride;
      }).join('\n\n'),[['Evidence wall',wall]]);
    }]);
    if(P.reel)items.unshift(['Play recording  /  Glass Ceiling',()=>{
      HP.audio.reel();C.ask('Hidden studio','The missing bar','Nell reads the court order. The families can give evidence without revealing their home addresses.',[['Evidence wall',wall]]);
    }]);
    if(contacts().length||P.brennerHeard)items.unshift(['Staff contacts',()=>{
      C.ask('Evidence wall','Who made it home',[updates(),P.brennerHeard?'The detective has Ada’s tape. Kell is in custody.':''].filter(Boolean).join('\n\n'),[['Evidence wall',wall]]);
    }]);
    if(P.letters?.hospital&&!P.refuge)items.unshift(['Choose a home for the witnesses',shelter]);
    C.ask('Evidence wall  /  '+n+' of 14','Letters from the missing',
      (n<3?'Bring three letters home for the Harbor Blue outfit.':'Harbor Blue is in your wardrobe.')+hint+
      (shelters[P.refuge]?'\n\n'+shelters[P.refuge][1]:'')+
      (P.cleared.tower?'\n\n'+(P.rosa==='protected'?'Rosa’s list is safe.':P.rosa==='lost'?'Rosa’s name is on the memorial.':'Juno has the ledger.')+(P.slip?.signed?' Ida signed you into Dispatch.':' Pier 9 starts at the public gate.'):''),
      items);
  }
  function newGame(){
    if(!C.complete())return;
    C.ask('New Game Plus','Start a separate story?',
      'Keep your level, skills, gear, outfits, gold and any witness bonus. Reset missions, letters and relationships. Your current save stays here.',
      [['Make a new save',()=>{
        const clone={};
        for(const k of ['xp','level','gold','econ','cls','skills','stash','equip','granted','gear','owned','uniq','builds','salv','charms','charm','diff','cos','bagRows','gearGift','refuge'])clone[k]=P[k];
        clone.inherited=HP.pace.chain.filter(s=>s.pay&&HP.pace.has(s.pay)).map(s=>s.pay);
        Object.assign(clone,{story:{seen:{},pro:0},best:{},cleared:{},mission:'tower',pace:1,plus:(P.plus||0)+1});
        try{
          const data=JSON.stringify({hp_profile:JSON.stringify(clone)});
          const entry=HP.careers.importCode('HP1.'+btoa(unescape(encodeURIComponent(data))));
          HP.careers.rename(entry.id,'New Game +'+clone.plus+' · Lv '+clone.level);
          C.ask('Saved games','New story ready','Your finished campaign is still selected.',[['Play new story',()=>HP.careers.switchTo(entry.id)]]);
        }catch{C.ask('Saved games','Couldn’t create save','Check available storage on this device.');}
      }]]);
  }
  function desk(){
    const n=next(),resume=HP.load('resume',null);
    const buttons=[['Choose a mission',()=>HP.go('missions')]];
    if(n)buttons.unshift(['View '+HP.missions[n].name,()=>{P.mission=n;HP.run=null;HP.go('brief');}]);
    else buttons.unshift(['New Game Plus',newGame]);
    if(resume)buttons.unshift(['Resume saved mission',()=>HP.go('continue')]);
    C.ask('Desk',n?C.chapter(n):'Story complete',n?HP.missions[n].brief:P.finale?'Revisit any missing letters or begin another story.':'Answer the phone to make your final choice.',buttons);
  }
  function safe(tab){
    HP.audio.stopAmbience();HP.go('safe');HP.sfTab(tab);HP.sfRender();
  }
  function wardrobe(){
    if(HP.pace.has('wardrobe'))return safe('wardrobe');
    C.ask('Wardrobe','Charcoal suit','Unlock more outfits at level 3, or bring home three letters for Harbor Blue.');
  }
  const stations=[['Outfits',7,wardrobe],['Equipment',21,safe.bind(null,'armory')],['Evidence',35,wall],['Phone',54,phone],['TV',73,tv],['Desk',90,desk]];
  let pinned=0,finished=false,x=280,y=282,tx=x,ty=y,face=1,goal=-1,step=0,last=0,frame=0;
  const buttons=stations.map(([label,pos],i)=>{
    const b=document.createElement('button');b.textContent=label;b.style.setProperty('--x',pos+'%');
    b.onclick=()=>walk(pos*6.4,262,i);$('#loft nav').append(b);return b;
  });
  function walk(px,py,to=-1){
    tx=HP.clamp(px,21,619);ty=HP.clamp(py,246,310);goal=to;
    buttons.forEach((b,i)=>b.classList.toggle('chosen',to===i));
    if(reduced.matches){x=tx;y=ty;}
  }
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect(),px=(e.clientX-r.left)*640/r.width,py=(e.clientY-r.top)*360/r.height;
    const i=stations.findIndex(([,pos])=>Math.abs(pos*6.4-px)<43);
    if(py<236&&i>=0)buttons[i].click();else walk(px,py);
  };
  document.addEventListener('keydown',e=>{
    if(U.screen!=='apartment'||$('#story-choice').open)return;
    const m={ArrowLeft:-1,ArrowRight:1,a:-1,d:1}[e.key];
    if(m)walk(tx+32*m,ty);
    else if(e.key==='Escape')safe('skills');
    else if(e.key==='e')buttons[stations.reduce((a,b,i)=>Math.abs(b[1]*6.4-x)<Math.abs(stations[a][1]*6.4-x)?i:a,0)].click();
    else return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  const rect=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);};
  // Side-view pixel actor. Plant alternate feet, then swing the coat and opposite arm.
  function actor(t,moving){
    const swing=moving?Math.sin(step):0, rise=moving?Math.abs(Math.cos(step))*2:Math.sin(t*2)*.6;
    const cloth=HP.SUITS[P.cos.suit]?.sw||'#2c2f36',rim='#65909a';
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(face*(y/275),y/275);
    c.fillStyle='#080a0ebf';c.beginPath();c.ellipse(0,-1,26,4,0,0,7);c.fill();
    function leg(k,shade){
      const foot=k*swing*12,h=moving?Math.max(0,k*Math.cos(step))*6:0;
      c.save();c.translate(k*4,-36);c.rotate(foot*.027);
      rect('#060b12',-5,0,10,34-h);rect(shade,-4,0,6,31-h);rect('#3b4149',-3,16,6,2);
      rect('#070910',-5,30-h,14,6);rect('#65534a',3,31-h,6,1);c.restore();
    }
    leg(1,'#141c27');leg(-1,'#202531');
    c.translate(0,Math.round(rise));
    rect('#070b12',-10,-66,21,39);rect(cloth,-10,-66,18,32);
    rect('#171c26',-12,-63,6,25);rect('#0a121c',-7,-61,13,17);
    rect('#71523b',-10,-43,21,4);rect('#c3945a',6,-43,4,3);
    for(let i=0;i<16;i++){
      const edge=-10-i*(moving?.43:.15)+swing*i*.16;rect('#111724',edge,-39+i,15,1);rect(cloth,edge+1,-39+i,6,1);
    }
    // A turned collar, single-breasted lapel, leather seams and lit cheek in profile.
    rect('#211824',-5,-72,10,7);rect('#7d4837',0,-71,5,6);
    rect('#12131c',-6,-81,12,10);rect('#110f17',-4,-83,9,13);
    rect('#bf7950',2,-80,5,10);rect('#db9c68',5,-79,2,5);
    rect('#673a31',1,-77,5,2);rect('#f6bb7c',5,-76,1,1);
    rect('#e4a36e',6,-75,2,3);rect('#8f5239',6,-73,1,2);
    rect('#482b2a',2,-73,2,3);rect('#33202a',4,-71,3,2);
    rect('#694337',0,-77,2,5);rect('#b17551',0,-76,1,3);
    rect('#080e18',-7,-80,9,7);rect('#131524',-5,-82,9,4);
    rect('#181f29',-4,-84,8,2);rect('#313640',-2,-85,5,1);
    rect('#1d2934',3,-83,4,3);rect('#13202d',6,-82,2,2);
    rect('#80b3b7',-6,-81,2,1);rect('#50838e',-7,-80,1,6);
    rect('#2b5161',-6,-74,1,2);rect('#ebbc80',4,-83,2,1);
    rect('#101825',-11,-69,14,6);rect('#405664',-12,-70,12,2);
    rect('#89b2ae',-11,-70,7,1);rect('#171a22',-11,-68,17,4);
    rect('#b9a18b',5,-66,4,7);rect('#574338',6,-64,2,9);
    for(let i=0;i<13;i++){
      rect('#495263',2+i*.42,-64+i,2,1);
      rect('#aa7750',9+i*.09,-64+i,1,1);
    }
    rect('#0e1721',0,-46,11,4);rect('#ca945e',9,-45,1,1);
    c.save();c.translate(-4,-61);c.rotate(-swing*.54+.06);
    rect('#090f18',-5,-4,10,31);rect(cloth,-4,-3,8,24);
    rect('#263749',-4,-4,6,2);rect('#86a1a1',-4,-4,4,1);
    rect(rim,-5,-3,1,12);rect('#374757',-4,9,4,1);
    rect('#131e2c',-4,11,8,2);rect('#53566a',-1,13,5,1);
    rect('#0a1119',-4,20,9,4);rect('#bd875b',2,21,2,1);
    rect('#252334',-3,25,6,4);rect('#594134',2,25,2,3);
    rect('#805339',-2,28,5,1);c.restore();c.restore();
  }
  function loop(ms){
    if(U.screen!=='apartment')return;
    frame=requestAnimationFrame(loop);
    if(ms-last<30)return;
    const dt=Math.min(.065,(ms-last)/1000),t=reduced.matches?0:ms/1000;last=ms;
    const dist=Math.hypot(x-tx,y-ty),d=Math.min(dist,dt*Math.min(340,110+dist*3));
    if(dist>.01){
      if(Math.abs(tx-x)>1)face=tx>x?1:-1;
      x+=(tx-x)*d/dist;y+=(ty-y)*d/dist;
      const old=step;step+=d/11;
      if(Math.floor(step/Math.PI)!==Math.floor(old/Math.PI))HP.audio.play('step',null,null,.13);
    }else if(goal>=0){
      const i=goal;goal=-1;buttons[i].classList.remove('chosen');stations[i][2]();if(U.screen!=='apartment')return;
    }
    HP.audio.ambience(false,dt);
    c.clearRect(0,0,640,360);
    for(let i=0;i<90;i++){
      const u=260+(i*83)%176,v=(i*71+t*(39+i%8*10))%188;
      if(v<155||u<322||u>363)rect('#b1fafa42',u,v,1,3+i%8);
    }
    for(let i=0;i<45;i++)rect('#74edff20',260+(i*73)%211+Math.sin(i+t*2)*2,236+(i*71)%110,3+i%15,1);
    if(Math.sin(t*3)>.65)rect('#ff6969',390,48,2,3);
    rect('#77efff44',450,150+(t*28)%27,36,2);
    for(let i=0;i<pinned;i++){
      const u=195+i%4*13,v=94+Math.floor(i/4)*18;
      rect('#18131a',u,v,11,15);rect('#fff1c1',u,v,10,13);rect('#70402b',u+1,v+2,8,7);rect('#c84432',u+4,v-1,2,3);
    }
    if((!P.contact&&P.cleared.tower||finished&&!P.finale)&&Math.sin(t*4)>=0)rect('#ffcb86',342,165,5,3);
    actor(t,dist>1);
  }
  link.onclick=()=>{
    HP.audio.init();pinned=C.count();finished=C.complete();U.show('apartment');walk(x,y);cancelAnimationFrame(frame);
    $('#scr-apartment strong').textContent=C.chapter(next())||'After Whiteout';
    frame=requestAnimationFrame(loop);
  };
  $('#home-back').onclick=()=>safe('skills');
})();