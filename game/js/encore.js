// Optional single-attempt replays. The selected rules are fixed at deployment.
'use strict';
(() => {
  const P=HP.profile, G=HP.game, U=HP.ui, $=id=>document.getElementById(id);
  const board=document.createElement('dialog');
  board.id='challenge-board';
  board.setAttribute('aria-labelledby','challenge-title');
  document.body.append(board);
  const tab=document.createElement('button');
  tab.innerHTML='<b>Expert challenges</b><span>Replay a completed mission in one attempt.</span>';
  $('mission-more').append(tab);
  const rules={
    ride:['Use the alternative exit',s=>s.ride||s.byLift],
    quiet:['Finish without an alarm',s=>!s.alarms],
    alone:['Finish without using Wraith State',s=>!s.wsUses],
    unseen:['Stay unseen',s=>!s.spotted],
    hands:['Finish without firing',s=>!s.shots],
    file:['Bring the document home',s=>s.letter||(P.letters?.[G.mission.id]&&!s.ride&&!s.byLift)]
  };
  const routes={
    tower:['Last lift','ride','hands'], docks:['Off the clock','file','unseen'],
    audit:['Empty chair','ride','quiet'], metro:['Last train','file','alone'],
    club:['After the encore','ride','unseen'],burn:['Cold trail','file','quiet'],
    hospital:['Visiting hours','ride','hands'], casino:['House credit','file','alone'],
    villa:['Family portrait','ride','quiet'], yacht:['Low tide','file','unseen'],
    raid:['Return address','ride','alone'], gala:['Coat check','ride','hands'],
    grid:['Hard copy','file','quiet'],tenement:['Before the thaw','ride','alone']
  };
  const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+Math.floor(t*10)%10;
  const medals=()=>Object.keys(routes).filter(id=>P.encore?.archive?.[id]>0).length;
  const name=id=>HP.missions[id].name;
  const unlocked=()=>Object.keys(routes).filter(id=>P.cleared?.[id]&&HP.unlocked().includes(id));
  function daily(ids,day=Math.floor(Date.now()/86400000)){
    if(!ids.length)return null;
    const last=P.encore?.daily;
    const id=last?.day===day&&ids.includes(last.id)?last.id:ids[day%ids.length], goal=day%2?'ride':'file';
    const second=['quiet','alone','hands'][Math.floor(day/2)%3];
    return {id,day,title:'Daily challenge',goals:[goal,second]};
  }
  function archive(id){
    const [title,...goals]=routes[id];
    return {id,title,goals};
  }
  function describe(run,key){
    if(key==='file'){
      const f=HP.letters.files[run.id];
      return P.letters?.[run.id]?'Use the regular exit with your document already safe':'Bring home the '+f.name.toLowerCase()+' '+f.place;
    }
    if(key!=='ride')return rules[key][0];
    const q=HP.passages.points[run.id];
    return q?'Leave with '+q.name+' at '+q.place:'Ask Rosa in the pantry and leave by lift';
  }
  function line(parent,tag,content){
    const el=document.createElement(tag);el.textContent=content;parent.append(el);return el;
  }
  let pending;
  function open(){
    const ids=unlocked(), saved=HP.load('resume',null)?.cp;
    board.replaceChildren();
    const head=line(board,'header','');
    line(head,'h2','Expert challenges').id='challenge-title';
    line(head,'button','Close').onclick=()=>board.close();
    if(saved)line(board,'p','Finish your saved mission first. Your checkpoint stays safe.');
    else if(!ids.length)line(board,'p','Complete Glass Ceiling to unlock the first challenge.');
    else{
      line(board,'p','One attempt. No checkpoints. Finish both goals and escape. You can still keep your loot if you miss a goal.');
      function card(run){
        const d=run.day, last=P.encore?.daily;
        const best=d?(d===last?.day&&run.id===last.id?last.time:null):P.encore?.archive?.[run.id];
        const b=line(board,'button','');
        b.className=d?'today':'archive';
        b.dataset.case=run.id;
        line(b,'small',run.title+(best?'  ·  Best '+fmt(best):''));
        line(b,'strong',name(run.id));
        for(const k of run.goals)line(b,'span',describe(run,k));
        b.onclick=()=>{
          if(HP.load('resume',null)?.cp){open();return;}
          board.close();pending=run;HP.run=null;P.mission=run.id;HP.go('brief');
        };
      }
      card(daily(ids));
      line(board,'h3','Mission medals   '+medals()+' / '+Object.keys(routes).length);
      line(board,'p',P.cos.owned.ember?'Ember coat unlocked.':'Earn three different mission medals to unlock the Ember coat.');
      ids.forEach(id=>card(archive(id)));
    }
    if(!board.open)board.showModal();
    board.scrollTop=0;
  }
  board.onkeydown=e=>e.stopPropagation();
  tab.onclick=open;
  const go=HP.go;
  HP.go=function(where){
    if(pending&&(!['brief','play'].includes(where)||pending.id!==HP.mission().id))pending=null;
    const result=go.apply(this,arguments);
    if(where==='brief'&&U.screen==='brief'&&pending){
      const run=pending;
      $('challenge-brief')?.remove();
      const n=document.createElement('li');n.id='challenge-brief';
      line(n,'b',run.title+' · No checkpoints');
      for(const key of run.goals)line(n,'span',describe(run,key));
      const cancel=line(n,'button','Play normally');
      cancel.onclick=()=>{pending=null;n.remove();};
      $('br-obj').prepend(n);
    }
    return result;
  };
  const start=G.start;
  G.start=function(m){
    const run=pending;pending=null;
    const result=start.apply(this,arguments);
    if(run && run.id===m.id&&!m.roomPractice&&!m.training&&!G.practice&&G.delivery){
      G.stats.encore=run;
      run.started=performance.now();run.pauseTime=0;
    }
    return result;
  };
  const show=U.show;
  U.show=function(screen){
    const run=G.stats?.encore;
    if(run&&!G.done){
      if(screen!=='play')run.pauseStart??=performance.now();
      else if(run.pauseStart!=null){run.pauseTime+=performance.now()-run.pauseStart;delete run.pauseStart;}
    }
    const result=show.apply(this,arguments);
    $('challenge-pause')?.remove();
    if(run&&screen==='pause'){
      const n=document.createElement('div');n.id='challenge-pause';
      line(n,'b',run.title+' · No checkpoints');
      for(const key of run.goals){
        const permanent=!['file','ride'].includes(key);
        const missed=permanent&&!rules[key][1](G.stats);
        const row=line(n,'span',(missed?'Missed · ':'')+describe(run,key));
        if(missed)row.style.color='#ffb089';
      }
      $('pause-details').prepend(n);
    }
    return result;
  };
  // Tell players promptly when a rule breaks, and only once. They still
  // have the regular mission and anything they can carry out.
  const advance=G.updateSecurity;
  G.updateSecurity=function(dt){
    const result=advance.apply(this,arguments);
    const s=G.stats,run=s?.encore;
    if(run&&!G.done&&!run.missed){
      const key=run.goals.find(k=>k!=='file'&&k!=='ride'&&!rules[k][1](s));
      if(key){
        run.missed=key;
        U.addFeed('Challenge missed · Escape to keep your loot','#ffbc8a');
      }
    }
    return result;
  };
  const end=HP.endMission;
  HP.endMission=function(win){
    const run=G.stats?.encore;
    if(run&&!G.done)run.elapsed=Math.max(.01,(performance.now()-run.started-run.pauseTime)/1000);
    return end.apply(this,arguments);
  };
  const results=U.results;
  U.results=function(win){
    const s=G.stats, run=s?.encore;
    if(!run||run.finished||!G.delivery||G.delivery.closed)return results.apply(this,arguments);
    run.finished=true;
    const missed=run.goals.filter(k=>!rules[k][1](s));
    let text=win?'Missed goal · '+missed.map(k=>describe(run,k)).join(' · '):'Challenge ended · Try again from Missions → Extras.';
    if(win&&!missed.length){
      const e=P.encore??={archive:{}}, time=run.elapsed??Math.max(.01,G.time);
      const prev=run.day?(e.daily?.day===run.day&&e.daily.id===run.id?e.daily.time:null):e.archive[run.id];
      const best=prev?Math.min(prev,time):time;
      if(run.day)e.daily={day:run.day,id:run.id,time:best};
      else e.archive[run.id]=best;
      text=(run.day?'Daily complete':run.title+' · Medal earned')+' · '+fmt(time)+(prev?(time<prev?' · New best':' · Best '+fmt(prev)):'');
      if(medals()>=3&&!P.cos.owned.ember){P.cos.owned.ember=1;text+=' · Ember coat unlocked';}
    }
    const out=results.apply(this,arguments);
    $('challenge-receipt')?.remove();
    const note=line($('settlement-summary')||$('res-report'),'p',text);
    note.id='challenge-receipt';
    return out;
  };
  HP.encore={daily,archive,unlocked,medals};
})();
