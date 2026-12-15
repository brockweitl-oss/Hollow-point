// One tradeoff on top of class and equipment. A checkpoint retains its original kit.
'use strict';
(() => {
  const G = HP.game, U = HP.ui;
  const kits = {
    standard: { name:'Balanced', speed:1, hp:0, detail:'Normal speed and health.' },
    runner: { name:'Fast', speed:1.15, hp:-20, detail:'15% faster, 20 less health.' },
    anchor: { name:'Tough', speed:.87, hp:30, detail:'30 more health, 13% slower.' }
  };
  const valid = id => Object.hasOwn(kits,id) ? id : 'standard';
  const eligible = m => m && !m.roomPractice && !m.training && !m.tutorial &&
    (HP.CAMPAIGN.includes(m.id) || m.night || m.afterHours || HP.SIDEJOBS.some(job => job.id === m.id));
  const suits = HP.SUITS;
  suits.aurora = {
    name:'Aurora', cost:0, sw:'#407a85', stripe:1, mastery:true, unlock:'win with all three field kits',
    tint:[.58,1.34,1.48], gain:1.15, desc:'Seaglass wool with a silver pinstripe. Awarded for versatility.'
  };
  const marks = () => Object.keys(kits).filter(id => HP.profile.kitWins?.[id]);
  const panel = document.createElement('section');
  panel.id = 'field-kits';
  panel.setAttribute('aria-label','Field kit');
  panel.innerHTML = '<header>Play style <span></span></header><div>' +
    Object.entries(kits).map(([id,k]) => '<button type="button" data-kit="' + id +
      '" aria-label="' + k.name + '. ' + k.detail + '">' + k.name + '</button>').join('') +
    '</div><p aria-live="polite"></p>' +
    '<button id="sp-open" type="button" aria-haspopup="dialog"><span></span><b></b></button>';
  const spec = HP.specialties;
  const modal = document.createElement('dialog');
  modal.id = 'sp-modal';
  modal.setAttribute('aria-labelledby','sp-heading');
  modal.innerHTML = `
    <aside aria-hidden="true"><div><span>WRAITH</span><strong></strong></div></aside>
    <section>
      <header><div><div class="kicker">Play style</div><h2 id="sp-heading"></h2></div>
        <button id="sp-close" type="button" aria-label="Close specialties">×</button>
      </header>
      <div id="sp-rank"></div>
      <div id="sp-list"></div>
      <footer><button id="sp-none" type="button">Unequip</button><button type="button" class="primary" id="sp-apply">Equip</button></footer>
    </section>`;
  document.body.appendChild(modal);
  const openButton = panel.querySelector('#sp-open');
  const shortcut = document.createElement('button');
  shortcut.id = 'sp-followup'; shortcut.dataset.go='after-hours';
  shortcut.textContent='After Hours  ›';
  shortcut.hidden = true;
  document.querySelector('.brief-controls').before(shortcut);

  let selected;
  function preview() {
    const id = valid(HP.profile.fieldKit), count = spec.wins(id).length, rank = spec.rank(count);
    const active = spec.current(id);
    modal.dataset.kit = id;
    modal.querySelector('aside strong').textContent = kits[id].name;
    modal.querySelector('#sp-heading').textContent = kits[id].name + ' bonuses';
    modal.querySelector('#sp-rank').innerHTML =
      '<div><b>RANK '+(rank+1)+'</b>' + [0,1,2].map(i=>'<i class="'+(rank>=i?'lit':'')+'"></i>').join('') + '</div>' +
      '<p>' + (rank===2 ? 'Maximum rank · '+count+' missions completed' :
      rank===0 ? 'Finish a mission with this play style to reach rank 2.' :
      count+' / 3 different missions completed with this play style') + '</p>';
    const list = modal.querySelector('#sp-list');
    list.replaceChildren();
    for (const option of spec.options[id]) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.spec = option.id;
      b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+option.icon+'"/></svg>' +
        '<span><strong>'+option.name+'</strong>'+(active===option?' <em>Equipped</em>':'')+
        '<span>'+option.detail(option.values[rank])+'</span></span>';
      list.appendChild(b);
    }
    selected = active?.id || spec.options[id][0].id;
    choose(selected);
    modal.querySelector('#sp-none').hidden = !active;
    modal.showModal();
    list.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    modal.scrollTop = 0;
  }
  function choose(value) {
    selected = value;
    for (const b of modal.querySelectorAll('[data-spec]')) b.setAttribute('aria-pressed',b.dataset.spec===selected);
    const opt = spec.options[valid(HP.profile.fieldKit)].find(o=>o.id===value);
    modal.querySelector('#sp-apply').textContent = 'Equip '+opt.name;
  }
  openButton.addEventListener('click',preview);
  modal.addEventListener('click',event=>{
    const btn=event.target.closest('button');
    if (!btn) return;
    if (btn.dataset.spec) return choose(btn.dataset.spec);
    if (btn.id==='sp-apply' || btn.id==='sp-none') {
      const key=valid(HP.profile.fieldKit);
      (HP.profile.specialties ||= {})[key]=btn.id==='sp-none' ? '' : selected;
      HP.saveProfile();
      paint();
    }
    modal.close();
  });
  document.querySelector('.brief-controls').before(panel);
  function paint() {
    const mission = HP.mission();
    shortcut.hidden = !HP.profile.cleared?.tower || !HP.CAMPAIGN.includes(mission.id);
    panel.hidden = !eligible(mission);
    if (panel.hidden) return;
    const id = valid(HP.profile.fieldKit), earned = marks();
    for (const button of panel.querySelectorAll('button')) {
      button.setAttribute('aria-pressed',button.dataset.kit === id);
      button.classList.toggle('earned',earned.includes(button.dataset.kit));
    }
    panel.querySelector('span').textContent = earned.length === 3 ? 'Aurora suit earned' :
      '';
    const power = HP.wraith?.powers[id];
    panel.querySelector('p').textContent = kits[id].detail + (power ? ' During slow motion, '+({standard:'you’re harder to see',runner:'you move 35% faster',anchor:'you recover up to 24 health'})[id]+'.' : '');
    const active = spec.current(id), rank = spec.rank(spec.wins(id).length);
    openButton.querySelector('span').textContent = active ? active.name : 'Choose a bonus';
    openButton.querySelector('b').textContent = active ? 'Change  ›' : 'Optional  ›';
    openButton.title = active ? active.detail(active.values[rank]) : 'Choose a bonus that works automatically.';
  }
  panel.addEventListener('click', e => {
    const btn = e.target.closest('[data-kit]');
    if (!btn) return;
    HP.profile.fieldKit = valid(btn.dataset.kit);
    HP.saveProfile();
    paint();
  });
  const show = U.show;
  U.show = name => {
    if (modal.open && name !== 'brief') modal.close();
    show(name);
    if (name === 'brief') {
      paint();
      document.querySelector('.brief-copy').scrollTop = 0;
      document.getElementById('scr-brief').scrollTop = 0;
    }
  };

  function equip(id, saved) {
    if (!eligible(G.mission)) return;
    const p = G.player, key = valid(id), kit = kits[key];
    p.baseKitHp ??= p.maxHp;
    p.maxHp = Math.max(1,p.baseKitHp + kit.hp);
    p.hp = p.maxHp;
    p.kitSpeed = kit.speed;
    G.stats.fieldKit = key;
    HP.specialties.begin(key,saved);
  }
  HP.fieldKits = { equip };
  const start = G.start;
  G.start = function(m) {
    const result = start.apply(this,arguments);
    equip(HP.profile.fieldKit);
    return result;
  };
  const results = U.results;
  U.results = function(win) {
    const key = G.stats.fieldKit;
    const result = results.apply(this,arguments);
    if (!win || !eligible(G.mission) || !key) return result;
    HP.specialties.record(key,G.mission.id);
    if (HP.profile.kitWins?.[key]) return result;
    const p = HP.profile;
    (p.kitWins ||= {})[key] = G.mission.id;
    const count = marks().length;
    if (count === 3) {
      p.cos.owned.aurora = 1;
      HP.audio.play('loot_rare');
    }
    HP.saveProfile();
    const reward = document.createElement('div');
    reward.className = 'bonus';
    reward.innerHTML = '<span>' + kits[key].name + ' mastered</span><b>' +
      (count === 3 ? 'Aurora suit unlocked' : 'Aurora suit · ' + count + '/3') + '</b>';
    document.getElementById('res-stats').prepend(reward);
    return result;
  };
})();
