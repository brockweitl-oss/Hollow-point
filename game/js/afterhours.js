// A separate two-part case. The campaign order and existing chapter numbers stay intact.
'use strict';
(() => {
  const G = HP.game, P = HP.profile, U = HP.ui, T = HP.T;
  const first = 'ah_orchid', last = 'ah_edition';
  const $ = id => document.getElementById(id);
  const done = id => !!P.cleared?.[id];
  const point = (x,y,level=0) => ({level, x:(x+.5)*T, y:(y+.5)*T});
  const task = (id,text,label,verb,...xy) => ({id, kind:'pickup', text,label,verb, quiet:true, ...point(...xy)});
  const optional = (...args) => ({ ...task(...args), reward:{xp:85} });
  const leave = (x,y,text) => ({ id:'exfil', text, kind:'zone', ...point(x,y), r:T*1.5 });
  const sequence = (...tasks) => tasks.map((o,i) => i ? {...o,after:tasks[i-1].id} : o);
  const lamp = (x,y,r,color='#ffbc76',level=0) => [level,x+.5,y+.5,r,color,.82,1];
  const patrol = (level,...path) => [level,'guard',...path[0],path,{}];
  const room = (name,x,y,level=0) => ({name,x,y,level});
  const teal = '#89e9df', rose = '#ff758e';
  const cart = (name,step,art) => ({
    name, afterHours:step, art, act:'AFTER HOURS', side:1, tier:step, foeTier:0, nadeTier:0,
    ease:{see:.74 + step*.08,dmg:.62 + step*.1}, reserve:0,
    ambient:[.23,.27,.32], base:['#192332','#202535'], rain:1,
    anchors:[], links:[], alarms:[], cameras:[], power:[], lasers:[], events:[],
    reinforce:{...point(4,4),squad:[]}, par:step===1 ? 230 : 320
  });
  function furnish(levels,rows) {
    return rows.map(([lv,key,x,y,w=1,h=1,rotation=0,wall=false]) => {
      levels[lv].fill(x,y,x+w-1,y+h-1,wall?'#':'=');
      return [lv,key,x,y,w,h,rotation];
    });
  }
  function stamp(c,x,y,text,color) {
    c.save();
    c.translate((x+.5)*T,(y+.5)*T);
    c.globalAlpha=.65; c.fillStyle=color;
    c.textAlign='center'; c.font='900 22px system-ui';
    const w=c.measureText(text).width+24;
    c.fillText(text,0,7);
    c.fillRect(-w/2,-22,w,2); c.fillRect(-w/2,19,w,2);
    c.restore();
  }
  function garden() {
    const b=HP.mapKit(38,30);
    b.room(2,2,35,27,'G').fill(15,2,22,27,'m').fill(2,13,35,16,'m');
    b.room(4,3,12,10,'w').room(25,3,33,10,'r');
    b.s(13,7,'D').s(8,11,'D').s(24,7,'D').s(29,11,'D');
    b.h(5,7,11,'g').h(30,32,11,'g');
    b.fill(16,4,21,9,'r').fill(16,20,21,26,'w');
    for (const x of [4,25]) {
      b.h(x,x+7,18,'h').v(x,18,23,'h').h(x,x+7,23,'h').v(x+8,18,23,'h');
      b.s(x+3,18,'G').s(x+5,23,'G').s(x+8,21,'G');
      b.fill(x+2,20,x+6,21,'~');
    }
    const props=furnish([b],[
      [0,'desk',6,5,3],[0,'bookshelf',4,7,1,3],[0,'cabinet',10,3,2],
      [0,'piano',28,5,3],[0,'sofa',26,9,3],[0,'bonsai',32,8],
      [0,'dining',17,6,3,2],[0,'bonsai',15,5],[0,'bonsai',22,5],
      [0,'bonsai',6,14,2],[0,'bonsai',29,14,2],[0,'coffee',17,15,3],
      [0,'sofa',15,20,3],[0,'sofa',20,20,3],[0,'sofa',15,22,3],[0,'sofa',20,22,3],
      [0,'boxes',9,25,2],[0,'crates',28,25,2]
    ]);
    return {
      ...cart('PAPER ORCHIDS',1,'c_gala'), id:first, type:'Memorial garden', levels:[b.rows()], props,
      start:{...point(18,26),ang:-Math.PI/2}, levelNames:['ORCHID COURT'],
      intro:'Orchid Court  /  23:10',
      brief:'The undertaker on Kessler’s first cheque buried someone in your place. The gardener says a woman still leaves paper orchids for him. Find his entry in the register and the note on his wreath.',
      options:[['THE PIANO',['Take the photographer’s pass in the music room for a staff entrance at the paper.','Leave it and enter through Dispatch. The first clear decides.']]],
      intel:{rooms:[room('REGISTER',8,7),room('MEMORIAL',18,8),room('MUSIC ROOM',29,7),room('WEST POND',8,21),room('EAST POND',29,21),room('SOUTH DOORS',18,25)]},
      objectives:sequence(task('register','Read the register in the west office','REGISTER','READ',7,6),
        task('wreath','Read the note at the memorial','ORCHID','READ',18,8), leave(18,26,'Return to the south doors')),
      bonus:[optional('pass','Take the press pass beside the piano for a staff entrance next time','PRESS PASS','TAKE',29,6)],
      pickups:[['medkit',0,32.5,25.5]],
      lights:[lamp(6,6,5),lamp(29,6,5,rose),lamp(18,5,6,teal),lamp(11,14,6),lamp(26,14,6),lamp(8,20,6,teal),
        lamp(29,21,6,teal),lamp(16,25,4),lamp(21,25,4),lamp(18,13,5,rose),lamp(34,15,4)],
      enemies:[patrol(0,[5,8],[10,8],[10,4],[5,4]),patrol(0,[24,15],[15,15],[15,10],[23,10],[23,15]),
        patrol(0,[27,7],[31,7],[31,4],[26,4],[26,7]),patrol(0,[4,16],[14,16],[14,24],[6,24],[3,24],[3,16])],
      paint(lv,c) {
        stamp(c,18,24,'ORCHID   COURT','#ffe3ac');
        // Brass inlay around the memorial and fallen petals on the garden paths.
        c.save(); c.translate(19*T,7*T);
        for (let i=0;i<24;i++) {
          c.rotate(Math.PI/12); c.strokeStyle='rgba(238,191,115,.52)'; c.lineWidth=2;
          c.beginPath(); c.ellipse(0,101,11,46,0,0,Math.PI*2); c.stroke();
        }
        c.restore();
        for (let i=0;i<160;i++) {
          c.fillStyle=i%3?'#ef8da097':'#fff6d597';
          c.beginPath(); c.ellipse((3+(i*79%310)/10)*T,(13+(i*41%35)/10)*T,4,1.8,i,0,Math.PI*2); c.fill();
        }
      },
      story:{
        pre:[{a:'gala_hall',fx:'amber',cap:'Orchid Court. Visiting hours ended at six.'},['JUNO','The first cheque paid for a coffin. Full weight.'],['WRAITH','Then someone is missing a funeral.']],
        radio:{start:'West office for the register. The photographer left a pass by the piano.',
          'obj:register':'Number 618. Same grave, two names. Only yours made the stone.',
          'obj:wreath':['WRAITH','“For Eli. They still won’t print your last picture.” Signed Nell.']},
        post:[{a:'gala_gallery',fx:'ink',cap:'The petals are cut from a newspaper.'},['JUNO','Eli Moss. Staff photographer at the Calder Post. Nell is his sister.'],
          ['WRAITH','The Post kept his last roll. I want the negative.']]
      }
    };
  }

  function press(hasPass, printed) {
    const b=HP.mapKit(36,26), a=HP.mapKit(36,26);
    b.room(2,2,33,23,'.').fill(2,19,33,23,'e').h(4,31,17,'#').s(8,17,'D').s(27,17,'D');
    b.room(12,3,23,8,'t').s(11,5,'D').s(24,5,'D').h(15,20,9,'g').s(18,9,'D');
    a.room(2,2,33,23,'w').fill(13,2,22,23,'r');
    a.room(4,9,11,16,'t').room(24,9,31,16,'c');
    a.s(12,12,'D').s(7,17,'D').s(23,12,'D').s(28,17,'D');
    a.h(5,10,8,'g').h(25,30,8,'g');
    a.fill(13,19,22,22,'m');
    const stairs=[[5,4],[30,20]];
    for (const [x,y] of stairs) { b.s(x,y,'S'); a.s(x,y,'S'); }
    if (hasPass) a.h(15,20,18,'m');
    else a.h(15,20,18,'u');
    const props=furnish([b,a],[
      [0,'cabinet',13,3,3],[0,'desk',17,5,3],[0,'toolbox',22,7],
      [0,'crates',7,7,2],[0,'crates',27,6,2],[0,'boxes',3,13,2],[0,'boxes',31,10,2],
      [0,'panel',8,12,5,2],[0,'panel',22,12,5,2],
      [0,'crates',10,19,2],[0,'crates',23,19,2],[0,'boxes',6,21,2],
      [1,'panel',5,10,4],[1,'cabinet',10,14,1,2],[1,'desk',26,11,3],[1,'sofa',26,15,3],
      [1,'desk',13,6,3],[1,'desk',20,6,3],[1,'desk',13,10,3],[1,'desk',20,10,3],
      [1,'desk',13,14,3],[1,'desk',20,14,3],[1,'bonsai',10,20,2],[1,'bonsai',26,20,2]
    ]);
    const receipt=hasPass?'The pass still works. Start upstairs with a clear path into the newsroom.':'Start in Dispatch. Collect Eli’s assignment slip in the proof room to identify the right reel.';
    const ending=printed ?
      'The Post prints Eli’s name below his last photograph. Nell leaves a real orchid on the new stone.' :
      'Nell keeps the only print. She writes Eli’s name on the back in pencil, the way he taught her.';
    const proof=hasPass?[]:[task('slip','Collect the slip in the proof room','SLIP','TAKE',18,6)];
    return {
      ...cart('LATE EDITION',2,'c_grid'), id:last, type:'Newsroom', levelNames:['PRESS FLOOR','EDITORIAL'],
      levels:[b.rows(),a.rows()],props,links:stairs.map(([x,y])=>({type:'stairs',a:point(x,y),b:point(x,y,1)})),
      start:{...point(17,21,hasPass?1:0),ang:-Math.PI/2}, intro:'Calder Post  /  02:40',
      brief:receipt + ' Recover Eli’s last negative and make a print for Nell. Sign the release on the editor’s desk if you want his name in the paper.',
      intel:{rooms:[room('PROOF ROOM',17,6),room('PRESSES',17,12),room('DISPATCH',17,21),
        room('DARKROOM',7,12,1),room('EDITOR',27,13,1),room('NEWSROOM',17,8,1),room('STAFF ENTRY',17,21,1)]},
      options:[['BYLINE',['Sign the release upstairs to publish Eli’s name.','Take the only print home to Nell. The first clear decides.']]],
      objectives:sequence(...proof,task('film','Recover the negative in the upstairs darkroom','NEGATIVE','TAKE',7,11,1),
        task('print','Make a print at the west press downstairs','PRESS 1','PRINT',10,14),
        leave(17,22,'Meet Nell at Dispatch')),
      bonus:[optional('credit','Sign the release in the editor’s office upstairs to publish Eli’s name','BYLINE','SUBMIT',27,12,1)],
      lights:[lamp(5,6,5),lamp(17,7,6,teal),lamp(29,7,6),lamp(6,12,5,teal),lamp(18,12,6),lamp(29,13,5,teal),lamp(13,21,5),lamp(26,20,5),
        lamp(10,11,5,rose,1),lamp(27,13,5,teal,1),lamp(17,5,6,teal,1),lamp(17,13,6,'#ffcf91',1),lamp(20,21,5,'#ffcf91',1),lamp(5,5,4,teal,1),lamp(30,21,4,teal,1)],
      pickups:[['medkit',0,27.5,3.5],['medkit',1,4.5,19.5]],
      enemies:[patrol(0,[12,11],[21,11],[21,15],[13,15],[13,11]),patrol(0,[6,6],[6,15],[4,15],[4,6]),
        patrol(0,[27,14],[27,5],[31,5],[31,14]),patrol(1,[9,12],[9,15],[5,15],[5,12]),
        patrol(1,[19,7],[19,15],[16,15],[16,7]),patrol(1,[25,7],[30,7],[30,3],[25,3])],
      paint(lv,c) {
        stamp(c,17,20,lv?'CALDER   POST':'DISPATCH','#ffd6a0');
        if (lv) return;
        for (const [x,n] of [[10,'01'],[24,'02']]) {
          stamp(c,x,11,'PRESS   '+n,'#a6efe8');
          c.fillStyle='#f7bf7080';
          for (let i=0;i<30;i++) c.fillRect((x-2)*T+i*8,14*T+3,4,9);
        }
      },
      story:{
        pre:[{a:'grid_aisle',fx:'cold',cap:'Calder Post. The last edition goes to print at three.'},
          ['JUNO',hasPass?'Eli’s pass got you through the staff entrance. Nell says thank you.':'The proof room has the index. Look for assignment 618.'],
          ['WRAITH','My mother picked out that stone. I want to tell her who’s under it.']],
        radio:{start:'The darkroom is upstairs. Nell will wait at Dispatch.', 'obj:slip':'Harrow Street. That was the night they sent you in.',
          'obj:film':['WRAITH','He photographed the men who signed my order.'], 'obj:print':'Nell is waiting downstairs at Dispatch.'},
        post:[{a:'c_street',fx:'ink',cap:'In the reflection of a shop window, a camera and one last self-portrait.'},
          ['JUNO','Nell says he hated having his picture taken.'],{a:'k_city',fx:'amber',cap:ending}]
      }
    };
  }

  const ids=[first,last];
  const enabled = id => id===first ? done('tower') : id===last && done(first);
  const next = () => done(first) ? last : first;
  function register() {
    HP.missions[first]=garden();
    HP.missions[last]=press(!!P.afterHours?.pass,!!P.afterHours?.credit);
  }
  register();
  HP.afterHours = {ids};
  // An optional action may happen after the final required task. Bank it
  // through the same snapshot and resume path as an ordinary objective.
  const security = G.updateSecurity;
  G.updateSecurity = function(dt) {
    if (G.mission?.afterHours && G.dir && !G.done) {
      const id=G.mission.bonus[0].id;
      if (G.obj[id].done && !G.dir.seen[id]) {
        G.dir.seen[id]=1;
        G.dir.cpT=.12;
      }
    }
    return security.apply(this,arguments);
  };
  // The second cheque is still the main campaign’s lead. A player who followed
  // the first now knows where the photograph in Vane’s pay envelope was taken.
  const scene=HP.story.scene;
  HP.story.scene=function(kind,id) {
    const original=scene.apply(this,arguments);
    if (!done(last) || !original) return original;
    if (id==='metro' && kind==='post') {
      const location=P.afterHours?.credit ? 'in front of Eli’s new stone' : 'outside Nell’s flat';
      return {...original,panels:original.panels.map((q,i)=>i===0?
        {...q,cap:'Inside the case, a picture of me '+location+'. Taken yesterday.'}:q)};
    }
    if (id==='docks' && kind==='pre') {
      return {...original,panels:original.panels.map((q,i)=>i===2?
        {...q,cap:'I know that van. It’s in the corner of Eli’s last photograph. Kessler signed it out.'}:q)};
    }
    return original;
  };
  function panel() {
    const earned=done(first) ? done(last) ? 2 : 1 : 0;
    const note = !done('tower') ? 'Clear Glass Ceiling to open this case.' : !earned ?
      'The first cheque bought a funeral. Who was in your grave?' : earned===1 ?
      (P.afterHours?.pass ? 'Press pass recovered. Start upstairs in Editorial.' : 'No pass. Start in Dispatch and find the assignment slip.') :
      (P.afterHours?.credit ? 'Eli’s photograph ran under his own name.' : 'Nell kept the only print.');
    return `<section class="ah-case" aria-label="After Hours"><div><small>Side story  /  ${earned} of 2</small><h3>After Hours</h3>
      <p>${note}</p></div><div class="ah-parts">${ids.map((id,i)=>`<button data-go="after-${i}" ${enabled(id)?'':'disabled'}>
        <span>0${i+1}  /  ${done(id)?'Replay':enabled(id)?'Available':'Locked'}</span>${i?'Late Edition':'Paper Orchids'}</button>`).join('')}</div></section>`;
  }
  const ops=HP.opsHTML;
  HP.opsHTML=()=> {
    const html=ops(), idx=html.indexOf('</header>');
    return idx<0 ? panel()+html : html.slice(0,idx+9)+panel()+html.slice(idx+9);
  };
  const restore=()=> {
    if (!ids.includes(P.mission)) return;
    P.mission=HP.CAMPAIGN.includes(P.afterReturn) ? P.afterReturn : 'tower';
    HP.saveProfile();
  };
  const go=HP.go;
  function board() {
    restore();
    HP.sfTab('ops');
    HP.go('safe','records');
    $('sf-body').scrollTop=0;
  }
  HP.go=function(where) {
    if (where==='after-board') return board();
    if (['after-hours','after-0','after-1'].includes(where)) {
      const id=where==='after-hours'?next():ids[Number(where.slice(-1))];
      if (!enabled(id)) return board();
      if (!ids.includes(P.mission)) P.afterReturn=P.mission || 'tower';
      P.mission=id;
      HP.run=null;
      return HP.go('brief');
    }
    if (where==='safe' || where==='title' || where==='night-shift') restore();
    const r=go.apply(this,arguments);
    if (where==='brief' && HP.mission().afterHours) {
      const m=HP.mission();
      $('br-act').textContent='After Hours  /  0'+m.afterHours+'  /  '+m.type;
      const back=document.querySelector('#scr-brief [data-go="title"]');
      if (back) back.textContent='Cases';
      if (done(m.id)) $('br-text').textContent+=' Replay preserves your first decision.';
    }
    return r;
  };
  $('scr-brief').addEventListener('click',e=>{
    if (!HP.mission().afterHours || !e.target.closest('[data-go="title"]')) return;
    e.stopPropagation();
    board();
  },true);
  const results=U.results;
  U.results=function(win) {
    const m=G.mission;
    $('ah-invite')?.remove();
    const firstWin=win && m?.afterHours && !done(m.id);
    if (firstWin) {
      const key=m.id===first?'pass':'credit';
      (P.afterHours ||= {})[key]=!!G.obj[key].done;
      // Story and archive look up the freshly settled scene by mission ID.
      register();
    }
    const result=results.apply(this,arguments);
    if (win && m?.id==='tower' && !done(last)) {
      $('res-stats').insertAdjacentHTML('afterbegin','<button id="ah-invite" data-go="after-hours">After Hours  /  '+(done(first)?'Late Edition':'Paper Orchids')+'  ›</button>');
    }
    if (!m?.afterHours) return result;
    const forward=$('res-forward'), nextPart=win && m.id===first;
    forward.dataset.go=nextPart?'after-1':'after-board';
    forward.textContent=nextPart?'Late Edition':'Cases';
    forward.title=nextPart?'After Hours · Part two':'Contract board';
    if (win) {
      const note = m.id===first ? (P.afterHours?.pass?'Press pass recovered. Enter via Editorial.':'Start at Dispatch and collect the slip.') :
        HP.missions[last].story.post.at(-1).cap;
      $('res-sub').textContent='After Hours  /  '+note;
      $('res-replay').classList.remove('primary');
      forward.classList.add('primary');
      $('res-actions').prepend(forward);
      HP.saveProfile();
    }
    return result;
  };

})();
