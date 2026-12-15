// A single recommended action and a separate, non-destructive mission browser.
'use strict';
(() => {
  const $=s=>document.querySelector(s), U=HP.ui, P=HP.profile, G=HP.game;
  const hub=$('#scr-missions'), list=$('#mission-list'), more=$('#mission-more');
  const stories=$('#side-stories');
  const go=HP.go, brief=$('#scr-brief'), pause=$('#scr-pause');
  let listFrom='title', page='main', returnToList=false, inExtras=false, characterFrom='title';
  const select=(node,attr,value)=>node.querySelectorAll('[data-'+attr+']').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset[attr]===value));
  });
  const nextStory=()=>HP.pace?.on ? HP.pace.next() : HP.CAMPAIGN.find(id=>!P.cleared?.[id]);
  const label=s=>s.replace(/\bexfil(?:trate)?\b/gi,'Escape').replace(/\bintel\b/gi,'information');
  for(const node of [list,more]){
    node.setAttribute('role','region');
    node.tabIndex=0;
  }
  function showList(key) {
    (key==='extra'?more:list).setAttribute('aria-label',hub.querySelector('[data-list="'+key+'"]').textContent);
    page=key;select(hub,'list',key);
    more.hidden=key!=='extra';list.hidden=!more.hidden;
    list.replaceChildren();list.scrollTop=0;more.scrollTop=0;
    if(!more.hidden)return;
    if(key==='side'){
      const after=stories.querySelector('[data-go="after-hours"]');
      after.disabled=!P.cleared?.tower;
      after.querySelector('span').textContent=after.disabled?'Finish Glass Ceiling to unlock.':'Investigate two connected cases.';
      stories.hidden=false;list.append(stories);
    }
    const main=key==='main', next=nextStory(), open=new Set(HP.unlocked());
    const rows=main?HP.pace.story:HP.pace.extras;
    const available=rows.filter(s=>open.has(s.id)), locked=rows.filter(s=>!open.has(s.id));
    const cleared=rows.filter(s=>P.cleared?.[s.id]).length;
    const header=document.createElement('p');
    header.textContent=main ? cleared+' of '+rows.length+' missions complete' :
      'Optional missions earn extra rewards.';
    list.append(header);
    const resume=HP.load('resume',null);
    function add(s,container){
      const m=HP.missions[s.id], b=document.createElement('button'), done=P.cleared?.[s.id], current=next===s.id;
      const saved=resume?.mission===s.id, prev=HP.missions[s.requires];
      b.className='mission-item'; b.disabled=!open.has(s.id);
      if (saved) b.dataset.go='continue'; else b.dataset.sf='op:'+s.id;
      if(current||saved) b.classList.add('recommended');
      b.innerHTML='<small></small><b></b><span></span>';
      b.querySelector('small').textContent=saved?'Resume':done?'Replay':current?'Next':b.disabled?'Locked':'Play';
      b.querySelector('b').textContent=m.name;
      b.querySelector('span').textContent=b.disabled?(prev?'Finish '+prev.name+' to unlock.':'Keep playing the main story to unlock.'):
        saved?'Continue from your checkpoint.':label(m.objectives?.[0]?.text||m.type||'');
      container.append(b);
    }
    const order=s=>s.id===next?0:P.cleared?.[s.id]?2:1;
    available.sort((a,b)=>order(a)-order(b)).forEach(s=>add(s,list));
    if(locked.length){
      const rest=document.createElement('details');
      rest.innerHTML='<summary>Upcoming missions ('+locked.length+')</summary>';
      locked.forEach(s=>add(s,rest));list.append(rest);
    }
  }
  hub.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.list)showList(b.dataset.list);
    if(b.dataset.sf?.startsWith('op:')) returnToList=true;
    if(more.contains(b)||stories.contains(b))inExtras=true;
  });
  function missions(key){
    U.show('missions');showList(key);
    hub.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  function leaveList(){
    returnToList=false;inExtras=false;
    if(listFrom==='brief')HP.go('brief');else go('title');
  }
  // Mission instructions stay visible until the player requests the map or extras.
  const goals=$('#br-obj'), pane=document.createElement('section');
  pane.id='mission-info';
  pane.innerHTML='<nav aria-label="Mission details"><button data-info="goals">Goals</button><button data-info="map">Map</button><button data-info="extras">Extra goals</button></nav>';
  // Match the reading and tab order of the stacked phone layout.
  $('.brief-copy').before(pane);pane.append(goals);
  goals.tabIndex=0;
  brief.setAttribute('aria-labelledby','br-name');
  function info(key){
    goals.setAttribute('aria-label',pane.querySelector('[data-info="'+key+'"]').textContent);
    pane.dataset.page=key;select(pane,'info',key);goals.scrollTop=0;
    if(key==='map') requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
  }
  pane.addEventListener('click',e=>{
    const key=e.target.closest('[data-info]')?.dataset.info;
    if(key)info(key);
  });
  const options=document.createElement('details');
  options.id='mission-options';
  options.innerHTML='<summary>Mission options</summary><div></div>';
  $('.brief-controls').before(options);
  const actions=options.lastChild;
  // Bring the first expanded action above the pinned Start row in portrait.
  options.addEventListener('toggle',()=>{
    if(!options.open||U.screen!=='brief'||innerWidth>=innerHeight)return;
    const bottom=brief.querySelector(':scope > .row').getBoundingClientRect().top;
    const target=actions.querySelector('button:not([hidden])');
    if(target&&target.getBoundingClientRect().bottom>bottom-8){
      const y=options.getBoundingClientRect().top;
      brief.scrollTop+=Math.max(0,y-brief.getBoundingClientRect().top-18);
    }
  });
  for (const b of brief.querySelectorAll('#br-diff,[data-rehearse],[data-go="safe"],[data-go="after-hours"],[data-practice],[data-aisle]'))actions.append(b);
  function prepare(){
    const m=HP.mission(), s=HP.pace.step(m.id);
    if(s&&HP.pace.on)$('#br-act').textContent=(s.side?'Side mission ':'Mission ')+s.number+' of '+(s.side?HP.pace.extras:HP.pace.story).length;
    HP.letters?.brief(m,goals);
    for(const li of goals.querySelectorAll('li:not(.bonus)')){
      if(!li.children.length)li.textContent=label(li.textContent);
    }
    const line=document.createElement('li');
    line.className='choice';
    if(m.id==='tower'||m.id==='docks'){
      line.textContent=m.id==='tower'?P.cleared?.tower?'Replaying keeps your original choice.':
        'Take the signed slip from Payroll to start the next mission inside the office. Leave without it to start at the gate.':
        'You can finish this mission by filing the evidence at the west desk.';
      goals.append(line);
    }
    $('#br-diff').hidden=HP.pace.on&&!HP.pace.has('diff1');
    pane.querySelector('[data-info=map]').hidden=!$('#br-plan');
    pane.querySelector('[data-info=extras]').hidden=!goals.querySelector('li.bonus');
    info('goals');options.open=false;
    brief.scrollTop=0;$('.brief-copy').scrollTop=0;
  }
  const details=document.createElement('details');
  details.id='pause-details';details.innerHTML='<summary>Mission details</summary>';
  const rows=[...pause.querySelectorAll(':scope > .row')];
  const main=rows[0],exit=rows.at(-1);
  main.after(details);
  for(const id of ['pz-rt','slip-detail','facility-status']){
    const node=document.getElementById(id);if(node)details.append(node);
  }
  // Settings already provides audio, hints, aiming and display controls.
  rows.slice(1,-1).forEach(row=>row.hidden=true);
  exit.querySelector('[data-go="title"]').textContent='Main menu';
  const question=document.createElement('dialog');
  question.setAttribute('aria-describedby','leave-warning');
  question.id='confirm-leave';question.setAttribute('aria-labelledby','leave-title');
  question.innerHTML='<h2 id="leave-title"></h2><p id="leave-warning"></p><form method="dialog"><button value="cancel" autofocus>Cancel</button><button value="accept"></button></form>';
  document.body.append(question);
  let pending='';
  exit.addEventListener('click',e=>{
    const action=e.target.closest('[data-go]')?.dataset.go;
    if(!['play','title','checkpoint'].includes(action)||G.done||G.mission?.training||G.mission?.tutorial||G.mission?.roomPractice)return;
    e.stopPropagation();pending=action;
    const saved=HP.load('resume',null);
    const canReturn=action==='checkpoint'||(action==='title'&&saved?.mission===G.mission.id&&saved.cp);
    const title=action==='play'?'Restart mission':action==='checkpoint'?'Load checkpoint':'Leave mission';
    question.querySelector('h2').textContent=title+'?';
    question.querySelector('p').textContent=canReturn?'You’ll lose any progress since the last checkpoint.':'You’ll lose progress in this mission and anything you picked up.';
    question.querySelector('[value=accept]').textContent=title;
    question.returnValue='cancel';question.showModal();
  });
  question.onclose=()=>{if(question.returnValue==='accept'&&U.screen==='pause')HP.go(pending);};
  question.onkeydown=e=>e.stopPropagation();
  const current=document.createElement('p');current.id='current-goal';main.before(current);
  const show=U.show;
  // Wait for the destination to finish rebuilding its controls before focusing.
  const entry={
    title:'.title-lead:not([hidden])',brief:'[data-info=goals]',pause:'[data-go=resume]',
    opts:'[data-setting][aria-pressed=true]',layout:'[data-go=back]',career:'[data-go=back]',
    training:'#tr-exit',map:'[data-go=back]'
  };
  function focusMenu(name,from){
    const root=$('#scr-'+name);
    if(!root || U.screen!==name || $('#cs.on,dialog[open]') || root.contains(document.activeElement))return;
    const back=['title','pause','opts'].includes(name) && root.querySelector('[data-go="'+from+'"]');
    const target=back?.offsetWidth?back:root.querySelector(entry[name]);
    target?.focus({preventScroll:true});
    if(back?.offsetWidth)back.scrollIntoView({block:'nearest'});
  }
  U.show=function(name){
    const from=U.screen;
    const r=show.apply(this,arguments);
    if(from!==name && entry[name] && from!=='boot' && from)queueMicrotask(()=>focusMenu(name,from));
    if(name==='pause'){
      current.textContent=label(G.objective()?.text||'');
      const slip=HP.slip?.status();
      if(slip)current.textContent=slip.text;
      details.open=false;pause.scrollTop=0;
    }
    return r;
  };
  const safe=$('#scr-safe');
  const sections={class:'Play style',builds:'Saved sets',wardrobe:'Outfits',market:'Shop',fence:'Trade',board:'Daily missions',mastery:'Awards',story:'Story so far'};
  for(const [id,name] of Object.entries(sections)){
    const b=safe.querySelector('[data-sf="tab:'+id+'"]');if(b)b.textContent=name;
  }
  // Keep the player's previous screen when returning from gear or mission selection.
  $('#scr-title [data-go="brief"]').addEventListener('click',()=>{
    if(HP.pace.on){ P.mission=nextStory()||'tower';HP.run=null; }
  });
  HP.go=function(where){
    const from=U.screen;
    if(where==='missions'){
      characterFrom='title';
      listFrom=from==='brief'?'brief':'title';inExtras=false;returnToList=false;
      return missions(from==='brief'&&HP.pace.step(HP.mission().id)?.side?'side':'main');
    }
    if(where==='title'&&from==='missions')return leaveList();
    if(where==='all-records'){
      characterFrom='missions';go('safe');HP.sfTab('ops');HP.sfRender();return;
    }
    if(from==='missions'&&where==='brief')returnToList=true;
    if(where==='story'&&from==='night-shift')inExtras=false;
    if(where==='title'&&from==='brief'&&returnToList){returnToList=false;return missions(page);}
    if(inExtras&&((where==='title'&&['night-shift','circuit'].includes(from)) || (where==='storyback'&&from==='story'))){
      inExtras=false;return missions(page);
    }
    if(where==='title'&&from==='safe'){
      if(characterFrom==='missions') {characterFrom='title';return missions('extra');}
      if(characterFrom==='brief')return HP.go('brief');
    }

    if(where==='safe')characterFrom=arguments[1]==='records'?'title':from;
    if(where==='night-shift') characterFrom='title';
    if(where==='play'||where==='continue'||where==='title'||where==='storyback'){inExtras=false;returnToList=false;}
    const r=go.apply(this,arguments);
    if(where==='safe'&&arguments[1]!=='records'&&['title','brief','result'].includes(from)){
      HP.sfTab(from==='title' || HP.points()>0?'skills':'armory');HP.sfRender();
    }
    if(where==='brief'&&U.screen==='brief')prepare();
    if(inExtras&&['night-shift','circuit'].includes(where)){
      const link=$('#scr-'+where+' [data-go=title]');if(link)link.textContent='Back';
    }
    if(where==='safe')safe.querySelector('.pz-cta [data-go=title]').textContent=characterFrom==='brief'||characterFrom==='missions'?'Back':'Main menu';
    return r;
  };
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.repeat||e.defaultPrevented||$('#cs.on,dialog[open]'))return;
    if(U.screen==='brief'){
      e.stopImmediatePropagation();e.preventDefault();HP.go('title');
    }else if(U.screen==='missions'){
      e.stopImmediatePropagation();e.preventDefault();leaveList();
    }
  },true);
})();