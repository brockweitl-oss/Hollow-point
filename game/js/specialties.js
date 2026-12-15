// Field kit progression. One specialty per kit, independently saved per career.
'use strict';
(() => {
  const G = HP.game, U = HP.ui;
  const $ = id => document.getElementById(id);
  const kitLabel = {standard:'Balanced',runner:'Runner',anchor:'Anchor'};
  const options = {
    standard:[
      {id:'relay', name:'Relay', values:[15,22,30], icon:'M3 12H7L10 3L14 21L17 12H21',
       detail:n=>'Gain 10 focus and take '+n+'s off your signature cooldown when you complete an objective before extraction.'},
      {id:'patch', name:'Patchwork', values:[16,22,30], icon:'M9 3H15V9H21V15H15V21H9V15H3V9H9Z',
       detail:n=>'Recover '+n+' health for every objective you complete before extraction.'}
    ],
    runner:[
      {id:'tailwind', name:'Tailwind', values:[2,3,4], icon:'M2 7H16L12 3M2 12H22L18 8M2 17H15L11 21',
       detail:n=>'Move 12% faster for '+n+'s after a roll. Ready again 10s after the boost starts.'},
      {id:'flow', name:'Flow', values:[6,9,12], icon:'M2 12Q7 1 12 12T22 12M2 12Q7 23 12 12T22 12',
       detail:n=>'Regain '+n+' focus for every 15 tiles you travel on foot.'}
    ],
    anchor:[
      {id:'shelter', name:'Shelter', values:[15,20,25], icon:'M2 12L12 3L22 12M5 10V21H19V10M9 14H15M12 11V17',
       detail:n=>'Stand still for 2s while hurt to recover '+n+' health. Move to rearm. Two uses per contract.'},
      {id:'rebound', name:'Rebound', values:[12,18,24], icon:'M4 4L12 2L20 4V13Q19 18 12 22Q5 18 4 13ZM8 13L12 9L16 13M12 9V17',
       detail:n=>'Regain '+n+' focus when you lose health. Ready again after 9s.'}
    ]
  };
  // Carry over the first mastery mark stored by 0.41. Replays never add ranks.
  function wins(key) {
    const list = HP.profile.kitClears?.[key];
    return [...new Set([HP.profile.kitWins?.[key],...(Array.isArray(list) ? list : [])]
      .filter(id=>typeof id==='string' && id))];
  }
  const rank = n => n >= 3 ? 2 : n >= 1 ? 1 : 0;
  const find = (key,id) => options[key]?.find(opt=>opt.id===id);
  const current = key => find(key,HP.profile.specialties?.[key]);
  function record(key,id) {
    const before = wins(key);
    if (before.includes(id)) return;
    const list = [...before,id];
    (HP.profile.kitClears ||= {})[key] = list;
    const tier = rank(list.length);
    if (tier !== rank(before.length)) {
      const row = document.createElement('div');
      row.className = 'bonus';
      row.innerHTML = '<span>'+kitLabel[key]+' specialties</span><b>Rank '+(tier+1)+' unlocked</b>';
      $('res-stats').prepend(row);
    }
    HP.saveProfile();
  }

  // Counters are scalar fields so the existing shallow checkpoint snapshot is independent.
  function begin(key,saved) {
    const s = G.stats, p = G.player;
    const opt = saved ? find(key,saved.specialty) : current(key);
    Object.assign(s,{
      specialty: opt?.id || '', specialtyRank:rank(wins(key).length),
      specTime:0, specUntil:0, specUses:0, specProgress:0, specGoals:0, specWait:false
    });
    p.specBaseSpeed = p.kitSpeed;
    p.specPrevious = null;
  }

  const color = '#93e2db', reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function cue(p,label) {
    U.addFeed(label,color);
    if (!reduced.matches) HP.fx.ring(p.x,p.y,36,'118,221,210',p.level,.32);
    HP.audio.play('ui',null,null,.38,1.2);
  }
  function tick(dt) {
    const s=G.stats, p=G.player;
    if (!s.specialty || p.dead || G.done || dt<=0) return;
    const opt=find(s.fieldKit,s.specialty);
    if (!opt) return;
    const n=opt.values[s.specialtyRank] ?? opt.values[0];
    const last=p.specPrevious;
    const distance=last && last.level===p.level ? Math.hypot(p.x-last.x,p.y-last.y) : 0;
    const tookHit = last && last.hp > p.hp;
    const focus = amount => {
      const add = Math.max(0,Math.min(amount,100-p.focus));
      if (add > 0) { p.focus += add; cue(p,opt.name+'  +'+Math.round(add)+' focus'); }
    };
    const heal = () => {
      const add = Math.min(n,p.maxHp-p.hp);
      if (add > 0) { p.hp += add; cue(p,opt.name+'  +'+Math.round(add)+' health'); }
    };
    switch (opt.id) {
      case 'relay':
      case 'patch': {
        let done = 0;
        for (const o of G.mission.objectives) if (o.kind!=='zone' && G.obj[o.id]?.done) done++;
        while (done > s.specGoals) {
          s.specGoals++;
          if (opt.id==='patch') heal();
          else {
            const prior = p.sigCd || 0;
            p.sigCd = Math.max(0,prior-n);
            if (prior>0) U.addFeed('Relay  −'+Math.ceil(prior-p.sigCd)+'s signature',color);
            focus(10);
          }
        }
        break;
      }
      case 'tailwind':
        if (p.state==='roll' && last?.state!=='roll' && G.time>=s.specTime) {
          s.specUntil=G.time+n; s.specTime=G.time+10;
          cue(p,'Tailwind  ·  '+n+'s');
        }
        p.kitSpeed=p.specBaseSpeed*(G.time<s.specUntil ? 1.12 : 1);
        break;
      case 'flow':
        if (p.state==='normal' && distance<HP.T && !p.hidden) {
          s.specProgress+=distance;
          if (s.specProgress>=15*HP.T) { s.specProgress-=15*HP.T; focus(n); }
        }
        break;
      case 'shelter':
        if (distance>.1) s.specWait=false;
        if (distance>.1 || tookHit || p.state!=='normal' || p.hp>=p.maxHp) s.specProgress=0;
        else if (s.specUses<2 && !s.specWait && (s.specProgress+=dt)>=2) {
          s.specProgress=0; s.specWait=true; s.specUses++; heal();
        }
        break;
      case 'rebound':
        if (tookHit && p.focus<100 && G.time>=s.specTime) { s.specTime=G.time+9; focus(n); }
        break;
    }
    const prev = p.specPrevious ||= {};
    prev.x=p.x; prev.y=p.y; prev.hp=p.hp; prev.level=p.level; prev.state=p.state;
  }

  function hud(c,x,y,scale) {
    const s=G.stats;
    if (!s.specialty || G.player.keycard || G.done) return;
    const opt=find(s.fieldKit,s.specialty);
    if (!opt) return;
    const left = Math.max(0,Math.ceil(s.specTime-G.time));
    const active = G.time<s.specUntil;
    const suffix = opt.id==='shelter' ? ' '+(2-s.specUses)+'/2' : active ? ' '+Math.ceil(s.specUntil-G.time)+'s' : left ? ' '+left+'s' : '';
    c.save();
    c.font='700 '+8*scale+'px Bahnschrift,system-ui';
    c.textAlign='left'; c.fillStyle=left&&!active ? '#afbdc9' : color;
    c.fillText(opt.name.toUpperCase()+suffix,x,y,78*scale);
    const progress = opt.id==='flow' ? s.specProgress/(15*HP.T) : opt.id==='shelter' ? s.specProgress/2 : 0;
    if (progress>0) c.fillRect(x,y+2*scale,50*scale*progress,1.5*scale);
    c.restore();
  }
  HP.specialties = {begin,tick,hud,record,options,current,wins,rank};
})();
