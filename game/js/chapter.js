// Original painted backplates. Ambient particles are composited independently of the artwork.
'use strict';
(() => {
  const G=HP.game, U=HP.ui, AU=HP.audio, S=HP.story;
  const cues={
 "tower": [
  0,
  "Voss Tower",
  "Someone paid twice for your funeral. Bring me the ledger.",
  "The office lights burn until dawn."
 ],
 "docks": [
  1,
  "Pier 9",
  "Twelve envelopes. Thirteen signatures. Find out who was paid.",
  "The night shift clocks out under a new name."
 ],
 "audit": [
  0,
  "The accounts floor",
  "Look for the courier. The money had to travel somehow.",
  "A ticket leads back to the old line."
 ],
 "metro": [
  4,
  "Halsted line",
  "A train is coming to a station that closed years ago.",
  "The last train leaves without its cargo."
 ],
 "club": [
  2,
  "The midnight room",
  "Keep the music playing. We need a name from the guest list.",
  "The house lights come up."
 ],
 "burn": [
  1,
  "Pier 9  /  Night watch",
  "The pier is closing. Leave before the last boat.",
  "A red sky settles over the harbor."
 ],
 "hospital": [
  6,
  "Calder General",
  "The records room is still lit. Someone is working late.",
  "The first morning shift arrives."
 ],
 "casino": [
  2,
  "The Meridian",
  "The house keeps two sets of books. Bring me the real one.",
  "The cash desk closes early."
 ],
 "villa": [
  0,
  "The hill estate",
  "The chairman is expecting company. Make it count.",
  "The windows go dark, one by one."
 ],
 "yacht": [
  5,
  "International waters",
  "That yacht is leaving port. Our last lead is on board.",
  "The harbor lights fall away."
 ],
 "raid": [
  1,
  "Harbor lockdown",
  "The pier is sealed. Stay with me.",
  "The ferry clears the breakwater."
 ],
 "gala": [
  2,
  "Private viewing",
  "The auction has begun. Watch the people behind the paintings.",
  "The gallery closes to the public."
 ],
 "grid": [
  7,
  "Cold storage",
  "The city forgot this building. The servers remember everything.",
  "A copy leaves the building."
 ],
 "tenement": [
  3,
  "Winter district",
  "One light is still on. Follow the story to its end.",
  "Snow covers the last set of tracks."
 ]
};
  for(const id of Object.keys(cues)) HP.audioFiles['vo_dispatch_'+id]=['dispatch_'+id+'.mp3'];
  const $=s=>document.querySelector(s);
  const chapter=document.createElement('dialog');
  chapter.id='chapter';chapter.setAttribute('aria-labelledby','chapter-name');
  chapter.innerHTML='<div class="hp-plate"></div><canvas aria-hidden="true"></canvas><div class="chapter-text"><div class="chapter-tag"></div><h2 id="chapter-name"></h2><div class="chapter-say"><i class="cast"></i><div><b>JUNO  /  RADIO</b><span></span></div></div></div><button type="button">Skip</button><div class="timer"></div>';
  document.body.append(chapter);
  function decorate(node,idx){
    node.style.setProperty('--place','url('+new URL('assets/img/'+(idx<4?'districts':'skyline')+'.webp',document.baseURI).href+')');
    node.style.setProperty('--frame',(idx%2?'100%':'0%')+' '+((idx%4)>=2?'100%':'0%'));
  }
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let finish;
  function play(m,go){
    if(chapter.open) return;
    const [idx,loc,quote]=cues[m.id];
    decorate(chapter,idx);
    $('#chapter-name').textContent=m.name;
    $('#chapter .chapter-tag').textContent='CALDER   /   '+loc;
    $('#chapter .chapter-say span').textContent=quote;
    $('#chapter .chapter-say').hidden=!HP.opt.subs;
    const cv=$('#chapter canvas'), c=cv.getContext('2d'),timer=$('#chapter .timer');
    const start=performance.now(), clip='vo_dispatch_'+m.id;
    let frame,voice,length=Math.max(3500,quote.length*66);
    chapter.showModal();
    // Warm moving characters during the shot, including a skipped first deployment.
    const cast=new Set(['hero']);
    for(const [,type,,,,opts] of m.enemies)cast.add(opts?.vip?'vip':(HP.ENEMY[type]?.spr||type));
    if(m.civs?.length||['metro','gala','tenement'].includes(m.id)){
      for(const ch of ['civa','civb','civc'])cast.add(ch);
    }
    HP.anim.prepareCast(cast,()=>chapter.open&&HP.mission().id===m.id);
    HP.input.cancelTouchControls();HP.input.clearDesktopControls();
    finish=()=>{
      if(!chapter.open) return;
      cancelAnimationFrame(frame);voice?.stop();chapter.close();
      finish=null; HP.input.cancelTouchControls();HP.input.clearDesktopControls();
      go();
      if (G.mission?.id===m.id && U.ban && !G.done) U.ban=null;
      if(document.hidden) HP.pause();
    };
    function draw(now){
      const t=Math.max(0,now-start);
      if(!voice && t<1300 && AU.on && AU.buf[clip]?.length){
        voice=AU.play(clip,null,null,.88);
        if(voice) length=Math.max(length,t+voice.buffer.duration*1000+340);
      }
      if(t>=length) return finish();
      timer.style.transform='scaleX('+Math.min(1,t/length)+')';
      if(cv.width!==innerWidth||cv.height!==innerHeight){cv.width=innerWidth;cv.height=innerHeight;}
      c.clearRect(0,0,cv.width,cv.height);
      if(!reduced.matches){
        const rain=idx<2||idx===5, snow=idx===3, n=rain?86:snow?105:36;
        for(let i=0;i<n;i++){
          const z=(i*31%97)/97, speed=.4+z;
          const y=(cv.height*(i*.618%1)+t*speed*(rain ? .67 : snow ? .055 : -.01)+cv.height)%cv.height;
          const x=((i*.733%1)*cv.width+(rain?-y*.16:Math.sin(i+t*.0008)*16)+cv.width)%cv.width;
          c.fillStyle=snow?'#dcedff':rain?'#a5d5ff':'#ffbf66';
          c.globalAlpha=(rain ? .27 : .53)*z;
          c.fillRect(Math.round(x),Math.round(y),1+z,rain?9*speed:1+z);
        }
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  $('#chapter button').onclick=()=>finish?.();
  chapter.oncancel=e=>{e.preventDefault();finish?.();};
  document.addEventListener('keydown',e=>{
    if(chapter.open){e.stopImmediatePropagation();if(['Enter','Escape','Space'].includes(e.code)){e.preventDefault();finish?.();}}
  },true);
  const go=HP.go;
  HP.go=function(where){
    const m=HP.mission();
    if(where==='play' && U.screen==='brief' && !S.skipAll && cues[m.id] && !m.roomPractice && !S.cs.open){
      AU.init();AU.prepare(m.id);return play(m,()=>go.call(this,where));
    }
    return go.apply(this,arguments);
  };
  const summary=document.createElement('div'), detail=document.createElement('p');
  summary.id='slip-note';detail.id='slip-detail';detail.hidden=true;
  document.body.append(summary);$('#facility-status').before(detail);
  const show=U.show;
  U.show=function(name){
    const result=show.apply(this,arguments);
    summary.classList.remove('show');
    out.classList.remove('leaving');
    if(name!=='play') $('#hp-sub').style.display='none';
    if(name==='pause'){
      const power=HP.wraith?.powers[G.stats?.fieldKit];
      const tip=HP.slip?.status()?.text||HP.slip?.preview(G.mission)||'';
      const risk=power&&HP.settlement?.risk?.();
      detail.textContent=[tip,risk&&!HP.slip?.status()?'At risk  ·  '+risk.gold+' gold including cargo. Owned gear protected.':'',power?'Wraith  /  '+power[0]+'  ·  '+power[1]+' for 6s. Travel unseen to charge. Tap WRAITH or press Y.':''].filter(Boolean).join('  ');
      detail.hidden=!detail.textContent;
    }
    if(name==='result') $('#arrival')?.remove();
    return result;
  };
  const draw=U.draw;
  let last=0,summaryKey='';
  U.draw=function(c,w,h){
    const result=draw.apply(this,arguments);
    if(U.screen!=='play')return result;
    if(G.mission.id==='tower' && G.obj.drive?.done && !G.done && !HP.bag?.open && !G.player.focusOn && !U.ban && !$('#hp-sub').offsetWidth){
      const s=HP.slip?.status();
      if(s){
        const k=s.signed+'-'+s.gold+'-'+!!G.stats.liftPass;
        if(k!==summaryKey||last>G.time){
          summaryKey=k;
          summary.innerHTML='<b>'+ (s.signed?'DRIVE + SLIP':'DRIVE')+'  /  '+Math.round(s.gold||0)+' GOLD</b><br>';
          summary.append(document.createTextNode(G.stats.liftPass?'Lift in north lobby or roof'+(s.signed?' · Slip carried':' · Slip in Payroll'):HP.profile.cleared?.tower?'Replay · Extract to keep cargo':s.signed?'Extract on the roof · Ida awaits in Dispatch':'Roof for public gate · Payroll NE for Ida'));
        }
        summary.classList.add('show');last=G.time;
      }
    } else if(summary.classList.contains('show')) summary.classList.remove('show');
    return result;
  };
  const results=U.results;
  U.results=function(win){
    const m=G.mission;
    const result=results.apply(this,arguments);
    if(win&&m&&cues[m.id]&&!m.roomPractice&&U.screen==='result'){
      const slip=HP.profile.slip||{},card=document.createElement('div');
      card.id='arrival';decorate(card,cues[m.id][0]);
      card.innerHTML='<div class="hp-plate"></div><i class="cast"></i><div><div class="arrival-tag"></div><p></p></div>';
      const ida=m.id==='docks'&&slip.signed;
      card.querySelector('.cast').style.backgroundPosition=ida?'100% 0':(G.player.hp<G.player.maxHp*.35?'100% 100%':'0 100%');
      card.querySelector('.arrival-tag').textContent=cues[m.id][1]+'   /   Extracted';
      card.querySelector('p').textContent=m.id==='tower'?(slip.signed?'Ida signed the slip. Your next shift starts inside Dispatch.':'The pier clerk has your name at the public gate.'):
        m.id==='docks'&&slip.pier==='evidence'?'Manifest filed. The pier accounts are frozen.':cues[m.id][3];
      $('#res-sub').after(card);
    }
    return result;
  };
  const out=document.createElement('div');
  out.id='extraction-shot';
  out.innerHTML='<div class="hp-plate"></div><div><small></small><strong></strong></div>';
  document.body.append(out);
  function depart(m){
    const cue=cues[m?.id];
    if(!cue || S.skipAll || m.roomPractice || G.raid) return;
    decorate(out,cue[0]);
    const state=HP.profile.slip;
    const signed=HP.profile.cleared?.tower?state?.signed:G.obj.slip?.done;
    const line=m.id==='tower'?(signed?'PIER 9   /   DISPATCH':'PIER 9   /   PUBLIC GATE'):
      m.id==='docks' && G.stats.pierEvidence?'MANIFEST FILED':
      m.id==='tenement' && G.te?.inCustody?'KELL IN CUSTODY':m.name;
    out.querySelector('small').textContent=G.stats.byLift?'Service lift   /   Ground floor':cue[1]+'   /   Extracted';
    out.querySelector('strong').textContent=G.stats.ride||line;
    out.classList.add('leaving');
    HP.buzz?.(25);
  }
  HP.chapter={cues,depart};
})();
