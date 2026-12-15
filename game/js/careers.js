// Careers: several independent saves on one device. The career being played lives in the ordinary hp_ keys, so every other
// module keeps reading and writing as before. The others wait in localStorage under hpcareer_<id>, as a copy of their hp_ keys.
// Switching banks the current career, lays out the chosen one and reloads. Device settings (controls, sound, layout) are shared.
'use strict';
(function () {
  const U = HP.ui, $ = id => document.getElementById(id);
  const recovery = HP.saveRecovery;
  let LS;
  try { LS = localStorage; } catch {}
  const INDEX = 'hpcareers', SLOT = id => 'hpcareer_' + id;
  const readJ = (k, d) => { try { const v = LS.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const writeJ = (k, v) => { LS.setItem(k, JSON.stringify(v)); };
  const snapshot = () => Object.fromEntries(Object.keys(LS).filter(recovery.careerKey).map(k => [k, LS.getItem(k)]));
  const newId = () => 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const now = () => Date.now();

  // ------------------------------------------------------------------ the index
  let ix = readJ(INDEX, null);
  if (!ix || !Array.isArray(ix.list) || !ix.list.length) {
    ix = { active: 'c1', list: [{ id: 'c1', name: 'Save 1', made: now(), played: now() }] };
    // the save that 0.40 set aside becomes a career of its own, so it can be played again
    const old = readJ('hp_profile_pre040', null);
    try {
      if (old && typeof old === 'object') {
        old.pace = 1;
        delete old.paceNote;
        writeJ(SLOT('c0'), { hp_profile: JSON.stringify(old) });
        ix.list.push({ id:'c0', name:'Before 0.40', made:now(), played:now()-1 });
      }
      writeJ(INDEX, ix);
      if (old) LS.removeItem('hp_profile_pre040');
    } catch { /* Keep the original until both writes succeed. */ }
  }
  if (!ix.list.some(c => c.id === ix.active)) ix.active = ix.list[0].id;
  const active = () => ix.list.find(c => c.id === ix.active);

  // ------------------------------------------------------------------ switching
  function failure() {
    msg('Could not save. Check device storage and try again.');
    return false;
  }
  function update(next) {
    if (HP.saveLock) return false;
    try { writeJ(INDEX, next); ix = next; return true; }
    catch { return failure(); }
  }
  function leave(target, data, creating = false) {
    if (HP.saveLock || HP.saveProfile() !== true) return failure();
    if (!creating) {
      try {
        const profile = JSON.parse(data.hp_profile);
        if (!profile || typeof profile !== 'object' || Array.isArray(profile)) throw Error();
      } catch { msg('Could not open this save. Your current game is unchanged.'); return false; }
    }
    const list = creating ? [...ix.list, target] : ix.list;
    const next = { active:target.id, list:list.map(c => c.id === target.id ? {...c, played:now()} : c) };
    try {
      writeJ(SLOT(ix.active), snapshot());
      LS.setItem(recovery.switchKey, ix.active);
      HP.saveLock = true;
      recovery.replaceCareer(data);
      writeJ(INDEX, next);
      ix = next;
    } catch {
      try {
        recovery.recoverSwitch();
        HP.saveLock = false;
      } catch {
        msg('Could not finish switching. Check storage and reload to restore your save.');
        return false;
      }
      return failure();
    }
    try { LS.removeItem(recovery.switchKey); LS.removeItem(SLOT(target.id)); } catch {}
    location.reload();
    return true;
  }
  function switchTo(id) {
    const c = ix.list.find(q => q.id === id);
    return !!c && id !== ix.active && leave(c, readJ(SLOT(id), null));
  }
  function create(name) {
    return leave({ id:newId(), name:name || 'Save ' + (ix.list.length+1), made:now() }, {}, true);
  }
  function remove(id) {
    if (id === ix.active || !ix.list.some(c => c.id === id)) return false;
    if (!update({...ix, list:ix.list.filter(c => c.id !== id)})) return false;
    try { LS.removeItem(SLOT(id)); } catch {}
    return true;
  }
  function rename(id, name) {
    return update({...ix, list:ix.list.map(c => c.id === id ? {...c, name:name.slice(0,28) || c.name} : c)});
  }
  // Imported careers stay isolated until explicitly selected. Keep device preferences
  // on this device, and never merge a foreign checkpoint into the live wallet.
  function importCode(s){
    if(HP.saveLock) throw Error('Reload to finish switching saves.');
    if(!s.startsWith('HP1.')) throw Error('Unknown save code.');
    const obj=JSON.parse(decodeURIComponent(escape(atob(s.slice(4)))));
    const data={};
    for(const [key,value] of Object.entries(obj)){
      if(!recovery.careerKey(key)) continue;
      if(typeof value!=='string')throw Error('Invalid career data.');
      JSON.parse(value); data[key]=value;
    }
    const p=JSON.parse(data.hp_profile);
    if(!p||!Number.isSafeInteger(p.level)||p.level<1||p.level>10000||!Number.isFinite(p.gold)||p.gold<0||
      !Number.isFinite(p.xp)||p.xp<0||(p.stash&&!Array.isArray(p.stash))||
      (p.mission&&!Object.hasOwn(HP.missions,p.mission))) throw Error('Invalid profile.');
    const resume=JSON.parse(data.hp_resume||'null');
    if(resume&&(!Object.hasOwn(HP.missions,resume.mission)||!resume.cp?.stats))throw Error('Invalid checkpoint.');
    const c={id:newId(),name:'Imported · Level '+p.level,made:now(),played:now()};
    try {
      writeJ(SLOT(c.id),data);
      const next={...ix,list:[...ix.list,c]};
      writeJ(INDEX,next);ix=next;
    }catch(err){ try { LS.removeItem(SLOT(c.id)); } catch {} throw Error('Not enough room for this career.'); }
    return c;
  }
  HP.careers = { importCode, list: () => ix.list.slice(), active: () => ix.active, switchTo, create, remove, rename };

  // ------------------------------------------------------------------ what each career holds
  const profileOf = c => c.id === ix.active ? HP.profile : (() => { const d = readJ(SLOT(c.id), {}); try { return d.hp_profile ? JSON.parse(d.hp_profile) : null; } catch (e) { return null; } })();
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const when = t => { const d = (now() - t) / 864e5; return d < 1 / 24 ? 'just now' : d < 1 ? Math.round(d * 24) + ' h ago' : d < 2 ? 'yesterday' : Math.round(d) + ' days ago'; };
  function summary(c) {
    const P = profileOf(c); if (!P) return 'New. Not played yet.';
    const story=HP.pace?.story.map(s=>s.id)||HP.CAMPAIGN;
    const all = story.length, done = story.filter(id => (P.cleared || {})[id]).length, cls = HP.CLASSES && HP.CLASSES[P.cls];
    return `Level ${P.level || 1}${cls ? ' · ' + cls.name : ''} · ${done} of ${all} story missions · ${P.gold || 0} gold`;
  }

  // ------------------------------------------------------------------ the screen
  const scr = document.createElement('div'); scr.id = 'scr-careers'; scr.className = 'screen scr-x';
  scr.innerHTML = '<div class="ox-top"><div><div class="kicker">SAVED GAMES</div><div class="small" style="margin:0">Each save keeps its own story, gear and progress.</div></div><button class="primary" data-go="title">Done</button></div><div id="cr-list" style="overflow:auto;min-height:0"></div><p class="small" id="cr-msg" style="margin:8px 0 0;min-height:1.2em;color:#ff9a6a;text-transform:none;letter-spacing:.04em"></p>';
  document.body.insertBefore(scr, $('rot') || null);
  const css = document.createElement('style');
  css.textContent = '#cr-list .cr-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 12px;margin:0 0 6px;border:1px solid #344650;background:rgba(10,16,22,.88)}#cr-list .cr-row.on{border-color:#7fd0a0;border-left:3px solid #7fd0a0}#cr-list .cr-main{flex:1 1 220px;min-width:0}#cr-list .cr-main b{display:block;font-size:15px;letter-spacing:.06em}#cr-list .cr-main em{display:block;font-style:normal;font-size:12px;color:#bdc9cf;text-transform:none;letter-spacing:.02em}#cr-list .cr-main i{display:block;font-style:normal;font-size:11px;color:#7c8794;text-transform:none}#cr-list .cr-row button{flex:none}#cr-list input{font:inherit;font-size:14px;padding:6px 8px;background:#0b1117;color:#e8ecf1;border:1px solid #4a5d69;width:min(100%,240px)}#cr-list .cr-new{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}#scr-title .title-links .cr-title{grid-column:1/-1}';
  document.head.appendChild(css);
  const msg = t => { const m = $('cr-msg'); if (m) m.textContent = t || ''; };
  let editing = null, arming = null;
  function draw() {
    const list = ix.list.slice().sort((a, b) => (b.id === ix.active) - (a.id === ix.active) || b.played - a.played);
    let h = '';
    for (const c of list) {
      const on = c.id === ix.active;
      const name = editing === c.id ? `<input id="cr-name" maxlength="28" value="${esc(c.name)}" aria-label="Save name">` : `<b>${esc(c.name)}${on ? ' <span style="color:#7fd0a0;font-size:11px;letter-spacing:.14em">· PLAYING</span>' : ''}</b>`;
      const acts = editing === c.id ? `<button class="primary" data-cr="save:${c.id}">Save</button><button data-cr="cancel">Cancel</button>`
        : (on ? '' : `<button class="primary" data-cr="play:${c.id}">Play</button>`) + `<button data-cr="ren:${c.id}">Rename</button>` + (on ? '' : `<button data-cr="del:${c.id}"${arming === c.id ? ' style="color:#ff6a5a;border-color:#ff6a5a"' : ''}>${arming === c.id ? 'Tap again to delete' : 'Delete'}</button>`);
      h += `<div class="cr-row${on ? ' on' : ''}"><div class="cr-main">${name}<em>${esc(summary(c))}</em><i>${on ? 'Started ' + when(c.made) : 'Last played ' + when(c.played)}</i></div>${acts}</div>`;
    }
    h += `<div class="cr-new"><input id="cr-new-name" maxlength="28" placeholder="Name this save" aria-label="New save name"><button class="primary" data-cr="new">New game</button></div>`;
    $('cr-list').innerHTML = h;
    const inp = $('cr-name'); if (inp) { inp.focus(); inp.select(); }
  }
  scr.addEventListener('click', e => {
    const b = e.target.closest('[data-cr]'); if (!b) return; const [k, id] = b.dataset.cr.split(':'); msg('');
    if (k !== 'del') arming = null;
    if (k === 'play') { msg('Loading ' + (ix.list.find(c => c.id === id) || {}).name + '…'); switchTo(id); return; }
    if (k === 'new') { const n = ($('cr-new-name').value || '').trim(); msg('Starting a new game…'); create(n); return; }
    if (k === 'ren') editing = id;
    if (k === 'cancel') editing = null;
    if (k === 'save') { rename(id, ($('cr-name').value || '').trim()); editing = null; paintTitle(); }
    if (k === 'del') { if (arming === id) { if (remove(id)) msg('Save deleted.'); arming = null; } else arming = id; }
    draw();
  });
  scr.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') e.stopPropagation(); if (e.key !== 'Enter') return; if (e.target.id === 'cr-name') { rename(editing, e.target.value.trim()); editing = null; paintTitle(); draw(); } else if (e.target.id === 'cr-new-name') { msg('Starting a new career…'); create(e.target.value.trim()); } });
  scr.addEventListener('keyup', e => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });

  // ------------------------------------------------------------------ the title menu shows which career is loaded
  const links = document.querySelector('#scr-title .title-links') || document.querySelectorAll('#scr-title .row')[1];
  let tb = null;
  if (links) { tb = document.createElement('button'); tb.className = 'cr-title'; tb.dataset.go = 'careers'; links.appendChild(tb); }
  function paintTitle() { if (!tb) return; tb.textContent = 'Saved games'+(ix.list.length>1?' · '+active().name:''); tb.title = active()?.name || 'Saved games'; }
  paintTitle();
  { const go0 = HP.go; HP.go = w => { if (w === 'careers') { editing = arming = null; msg(''); U.show('careers'); draw(); $('cr-list').scrollTop = 0; return; } go0(w); if (w === 'title') paintTitle(); }; }
  // keep the played date of the loaded career current
  { const sp = HP.saveProfile;
    HP.saveProfile = function () {
      if (HP.saveLock) return false;
      const result = sp.apply(this, arguments), c = active();
      if (result === true && c && now() - c.played > 6e4) {
        const played = now();
        try { writeJ(INDEX, {...ix, list:ix.list.map(q => q === c ? {...q, played} : q)}); c.played = played; } catch {}
      }
      return result;
    };
  }
})();
