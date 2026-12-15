// Wraith State • per-run counters live in the checkpointed stats record.
'use strict';
(() => {
  const G=HP.game,U=HP.ui,I=HP.input,F=HP.fx;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const powers={
    standard:['Veil','Reduced visibility', '#79eee3'],
    runner:['Rush','Move 35% faster', '#ffcc70'],
    anchor:['Mend','Recover up to 24 health', '#9bbcff']
  };
  const valid=()=>G.stats?.fieldKit && !G.done && !G.player?.dead && !G.raid && !G.mission?.training && !G.mission?.roomPractice;
  const active=()=>valid() && G.stats.wsTime>0;
  const ability=()=>powers[G.stats?.fieldKit] || powers.standard;
  const elapsed=6;
  function activate(){
    const s=G.stats;
    if (!valid() || U.screen!=='play' || active() || G.player.focusOn || G.player.execSeq || HP.bag?.open) return false;
    if (!(s.wsCharge>=100)) {
      U.addFeed('Wraith  ·  Travel unseen and secure objectives',ability()[2]); return false;
    }
    s.wsCharge=0; s.wsTime=elapsed; s.wsUses=(s.wsUses||0)+1;
    HP.audio.play('focus',null,null,.6); HP.buzz?.(25);
    U.addFeed(ability()[0]+'  ·  '+ability()[1],ability()[2]);
    return true;
  }
  function tick(dt, real){
    if (!valid()) return;
    const s=G.stats,p=G.player;
    const story=HP.letters?.files[G.mission.id];
    const help=story&&HP.profile.contact, home=story&&HP.profile.refuge;
    s.wsCharge ??= help==='rosa'?20:0;
    const before=s.wsCharge;
    if (active()){
      const t=Math.min(real,s.wsTime);
      s.wsTime-=t;
      if (s.fieldKit==='anchor') p.hp=Math.min(p.maxHp,p.hp+4*t);
      if (s.fieldKit==='standard') p.vis*=.55;
      if (s.wsTime<=0) HP.audio.play('whoosh',null,null,.22);
    }
    // Reward travelling in quiet rooms, never standing at spawn. Cap each leg.
    const free=!G.alert && !G.alarm?.on && p.state==='normal' && !p.hidden;
    if (!active() && free && p.an.groundSpeed>12 && (s.wsTravel||0)<60){
      const add=Math.min(60-(s.wsTravel||0),dt*(home==='stealth'?6:4));
      s.wsTravel=(s.wsTravel||0)+add; s.wsCharge+=add;
    }
    if (G.alert>=2) s.wsEscaping=true;
    if (s.wsEscaping && free && !s.wsRecovered){
      s.wsRecovered=true; s.wsEscaping=false; s.wsCharge+=18;
      if(help==='juno')p.hp=Math.min(p.maxHp,p.hp+15);
      U.addFeed(help==='juno'?'Recovered  +18 Wraith · +15 health':'Recovered  +18 Wraith','#94e3da');
    }
    for (const o of G.mission.objectives){
      if (o.kind==='zone' || !G.obj[o.id]?.done || s['ws_'+o.id]) continue;
      s['ws_'+o.id]=true; s.wsTravel=0;
      const clean=!s.spotted&&!s.alarms;
      s.wsCharge+=clean?(home==='precision'?75:55):40;
      if(home==='survival'&&!s.clinicUsed){
        s.clinicUsed=true;p.hp=Math.min(p.maxHp,p.hp+15);
      }
    }
    if (G.mission.id==='tower' && !s.wsSigned && HP.slip?.status()?.signed){
      s.wsSigned=true; s.wsCharge+=45;
    }
    const finds=G.bag?.items || [];
    let volume=0;
    const rare=w=>w&&!w.stash&&(w.rar>=3||w.uniq);
    let valuable=!s.wsRare && p.weapons.some(rare);
    for(const item of finds){
      volume+=Math.max(1,item.n||1);
      if (!s.wsRare && rare(item.wd)) valuable=true;
    }
    if(valuable){
      s.wsRare=true; s.wsCharge+=30;
      U.banner('RARE FIND', 'Extract to keep it', '#ffce82',2);
      HP.audio.play('loot_rare',null,null,.58);
    }
    if(volume!==(p.packSize||0)){p.packSize=volume; p.packMoved=G.time;}
    s.wsCharge=Math.min(100,s.wsCharge);
    if (before<100 && s.wsCharge===100) {
      U.addFeed(I.desktop?'Wraith ready  ·  Y':'Tap WRAITH to activate',ability()[2]); HP.buzz?.(16);
    }
  }
  // All attachment points follow the animated upper rig, including turns and recoil.
  function garment(c,p,x,y,a,sp,b){
    if (!G.stats?.fieldKit || p.hidden || p.dead || p.stance==='prone') return;
    const heavy=G.stats.fieldKit==='anchor', slim=G.stats.fieldKit==='runner';
    const plate=!!p.armor, n=p.packSize||0, t=G.time;
    const sway=motion.matches?0:Math.min(1,sp/185)*Math.sin((p.an.gait||0)*HP.TAU);
    const lift=motion.matches?0:Math.max(0,1-(t-(p.packMoved??-1))/.36);
    const injured=p.hp < p.maxHp*.35;
    const w=slim?5:heavy?9:7;
    const color=active()?'#b8fff8':injured?'#f87669':ability()[2];
    c.save();c.translate(x+(b?.dx||0),y+(b?.dy||0));c.rotate(a+(b?.yaw||0)+sway*.05);
    c.imageSmoothingEnabled=false;
    // Split coat tails bend behind the pelvis, independent of the shoulder straps.
    for(const side of [-1,1]){
      c.save();c.translate(-5,side*3);
      const turn=motion.matches?0:HP.clamp((b?.yaw||0)*1.75,-.34,.34);
      c.rotate(-sway*(heavy ? .08 : .2)-side*.12-turn);
      c.scale(1+(motion.matches?0:(b?.brace||0)*.28),1);
      c.fillStyle='#101929'; c.fillRect(-6, -3,7,6);
      c.fillStyle=side<0?'#39526b':'#233440';c.fillRect(-6,-2,7,3);
      c.restore();
    }
    if (plate || heavy){
      c.fillStyle='#0b1420';c.fillRect(-8,-w-3,6,2*w+6);
      c.fillStyle='#47617a';c.fillRect(-6,-w-3,2,2*w+6);
    }
    for(const side of [-1,1]){
      c.fillStyle='#121a27';c.fillRect(-7,side*w-2,6,4);
      c.fillStyle=color;c.fillRect(-6,side*w-1,3,1);
    }
    if(n){
      const depth=3+Math.min(5,Math.ceil(n/2));
      c.translate(-Math.round(sway+3*Math.sin(lift*Math.PI)),injured?1:0);
      c.fillStyle='#09101b';c.fillRect(-5-depth,-w+2,depth+3,2*w-4);
      c.fillRect(-4-depth,-w+1,depth+1,2*w-2);
      c.fillStyle=heavy?'#41566b':slim?'#61442e':'#263e4c';c.fillRect(-4-depth,-w+2,depth+1,w*2-4);
      c.fillStyle='#698395';c.fillRect(-4-depth,-w+2,depth,1);
      c.fillStyle='#070e17';c.fillRect(-4-depth,-1,depth+1,3);
      c.fillStyle='#edd4aa';c.fillRect(-4-depth,-1,2,2);
    }
    if(active()&&!motion.matches){
      c.strokeStyle=ability()[2];c.globalAlpha*=.45+.2*Math.sin(t*5);
      c.beginPath(); c.arc(0,0,20,-1.5,-1.5+HP.TAU*G.stats.wsTime/elapsed);c.stroke();
    }
    c.restore();
  }
  function chip(){
    if (!valid()) return;
    const s=G.stats, ready=s.wsCharge>=100;
    return {id:'wraith',t:active()?ability()[0].toUpperCase()+' '+Math.ceil(s.wsTime):ready?'WRAITH':'W '+Math.floor(s.wsCharge||0)+'%',on:ready||active(),col:'127,237,225'};
  }
  const lessons={stance:1,melee:2,fire:3,cover:5,reload:6,roll:7,util:8,focus:12};
  function hideButton(b,p){
    if (!p || !HP.opt?.guidedHUD || I.held[b.id] || p.focusOn) return false;
    // Practice rooms share the tutorial controller but each starts at step zero.
    // Only the opening scene has the sequential movement lesson.
    if (HP.story?.tut.on) {
      if (G.mission?.id!=='prologue') return false;
      if (HP.story.tut.short && b.id==='melee') return true;
      if (HP.story.tut.i < (lessons[b.id]||0)) return true;
    }
    if (!G.stats?.fieldKit || I.custom) return false;
    return b.id==='reload' && (p.w.ammo>=p.w.mag || !p.w.reserve || p.reloadT>0)
      || b.id==='melee' && !p.meleeCtx && G.alert===0 && !p.hostage && !p.drag;
  }
  function grade(c,w,h){
    if(!active()) return;
    c.save();c.globalCompositeOperation='saturation';c.globalAlpha=.64;
    c.fillStyle='#808080'; c.fillRect(0,0,w,h);
    c.globalCompositeOperation='source-over'; c.globalAlpha=.34;
    const g=c.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,Math.max(w,h)*.58);
    g.addColorStop(0,'#07344a00');g.addColorStop(1,'#008ca5');
    c.fillStyle=g; c.fillRect(0,0,w,h);c.restore();
  }
  addEventListener('keydown',e=>{if(e.code==='KeyY'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey) activate();});
  HP.wraith={active,activate,tick,chip,hideButton,garment,grade,powers,
    speed:()=>active()&&G.stats.fieldKit==='runner'?1.35:1};
})();
