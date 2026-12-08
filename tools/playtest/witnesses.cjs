// Drive the normal recognition, announcement, checkpoint and results paths in a controlled room.
module.exports = async (page) => {
  const result = await page.evaluate(() => {
    const G = HP.game, check = (pass, label) => { if (!pass) throw Error(label); };
    HP.profile.mission = 'tower';
    HP.go('play');
    const [observer, listener, isolated] = G.enemies.filter(e => e.weapon && !e.vip && !e.tag && !e.def.boss);
    const p = G.player, L = G.levels[p.level];
    for (const e of G.enemies) {
      e.level = 1 - p.level;
      e.def = {...e.def, radio:false};
    }
    observer.def.radio = true;
    for (const e of [observer,listener]) { e.level=p.level; e.x=p.x+18; e.y=p.y; }
    observer.gdCh = true;
    observer.spot();
    check(observer.gknow && observer.witnessVia === 'sight' && !listener.gknow, 'recognition spread before shout');
    const feedback = HP.contactFeedback;
    check(feedback.label(observer)==='SPOTTED', 'recognition missing from the silent HUD');
    observer.gdShout=.001; observer.react=0;
    observer.s_combat(.016,L);
    check(listener.witnessVia === 'shout' && !isolated.gknow, 'shout distribution');
    check(feedback.label(observer)==='CALLING' && feedback.label(listener)==='INFORMED', 'radio sender and shout recipient labels');
    observer.blind=1;
    check(feedback.label(observer)==='CALL PAUSED', 'stalled windup label');
    observer.blind=0;
    isolated.def.radio=true;
    const untouched = G.enemies.find(e => e !== isolated && e !== observer && e !== listener && !e.def.radio && e.weapon);
    observer.react=0; observer.callT=.001; observer.gdCall0=1;
    observer.s_combat(.016,L);
    check(isolated.witnessVia === 'radio' && !untouched.gknow, 'radio distribution');
    const radio = G.rt.history.find(h => h.kind === 'radio');
    check(radio && radio.recipients.length >= 2 && radio.place && radio.source, 'missing witness facts');
    check(feedback.label(observer)==='REPORT SENT', 'radio completion label');
    HP.snapshot();
    const saved = JSON.stringify(G.cp.contacts);
    G.rt.history.length = 0;
    HP.go('checkpoint');
    check(G.rt.history.some(h => h.kind === 'radio') && JSON.stringify(G.cp.contacts) === saved, 'checkpoint history');
    check(G.enemies.find(e => e.idx === observer.idx)?.witnessVia === 'sight', 'source lost on retry');
    check(G.enemies.find(e => e.idx === isolated.idx)?.witnessVia === 'radio', 'recipient lost on retry');

    // A fresh run with one interrupted witness. Hide his body and allow the full settle interval.
    G.start(HP.missions.tower);
    const g = G.enemies.find(e => e.weapon && !e.vip && !e.tag && !e.def.boss);
    G.enemies = [g]; g.gdCh=true; g.spot(); g.kill({ko:true,takedown:true,silent:true,ang:0});
    check(G.rt.history.some(h => h.kind === 'interrupt') && !G.rt.history.some(h => h.kind === 'radio'), 'radio interruption');
    check(HP.ui.feed.some(f=>f.s.includes('Radio interrupted')), 'interrupted report feedback');
    G.updateSecurity(.26); check(G.rt.tier>0, 'knockout did not change approach');
    const body=G.bodies.find(b=>b.e===g); body.found=true;
    check(feedback.recoveryStep().includes('bodies'), 'missing concealment instruction');
    HP.pause();
    check(document.getElementById('pz-rt').textContent.includes('Conceal the exposed bodies'), 'pause recovery status');
    HP.go('resume');
    body.tuck=true;
    G.cams=[]; G.lasers=[]; G.cautionT=0; G.alert=0;
    for (let i=0;i<60;i++) { G.time+=.25; G.updateSecurity(.25); }
    check(G.rt.key==='ghost' && G.rt.ko===1 && G.rt.history.some(h => h.kind === 'recovery'), 'Ghost recovery');
    check(!feedback.recoveryStep() && HP.ui.feed.some(f=>f.s.includes('> GHOST')), 'Ghost recovery feedback');
    HP.snapshot(); HP.go('checkpoint');
    check(G.bodies.some(b => b.e?.idx === g.idx && b.tuck && b.e.gko), 'hidden KO lost on retry');
    HP.ui.results(true);
    const debrief=document.getElementById('res-route').textContent;
    check(debrief.includes('FINISHED AS KNOCKOUT') && debrief.includes('1 guard knockout') && debrief.includes('subdued a guard'), 'debrief reason');
    HP.profile.mission = 'club'; G.start(HP.missions.club);
    const v=G.civs[0], cguard=G.enemies.find(e => e.weapon && !e.vip && !e.tag);
    check(v && cguard,'civilian test setup');
    G.civs=[v]; G.enemies=[cguard];
    cguard.x=v.x+12; cguard.y=v.y; cguard.level=v.level;
    G.player.x=v.x; G.player.y=v.y; G.player.level=v.level;
    G.noise(v.x,v.y,v.level,550,'shot',G.player);
    check(v.observation?.identified && HP.pendingWitnesses()===1,'civilian did not see shot');
    G.updateSecurity(.02);
    check(cguard.witnessVia==='civilian report' && v.reported && !HP.pendingWitnesses(),'civilian did not pass contact to guard');
    HP.snapshot(); HP.go('checkpoint');
    check(G.civs.find(w => w.witnessId===v.witnessId)?.reported && G.rt.history.some(h=>h.kind==='civilian'),'civilian report lost on retry');
    return 'recognition, shout, radio recipients, interruption, checkpoint, concealed body, civilian report, recovered Ghost and debrief passed';
  });
  console.log(result);
};
