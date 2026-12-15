// Boot, loop, progression
'use strict';
(function () {
  const G = HP.game, F = HP.fx, I = HP.input, U = HP.ui, R = HP.render;
  HP.profile = HP.load('profile', { xp: 0, level: 1, gold: 0, econ: 2, best: {} });
  HP.mission = () => HP.missions[HP.profile.mission] || HP.missions.tower;
  HP.xpFor = l => 400 + (l - 1) * 250;
  HP.saveProfile = () => HP.save('profile', HP.profile);
  // Field XP is already scaled by the campaign. Credit it exactly once on return.
  HP.creditXP = (n, quiet) => {
    const P = HP.profile;
    P.xp += n;
    while (P.xp >= HP.xpFor(P.level)) {
      P.xp -= HP.xpFor(P.level); P.level++;
      if (!quiet) U.banner('LEVEL ' + P.level, 'Skill point earned', '#8fd0ff');
      HP.audio.play('loot_rare');
    }
  };
  HP.addXP = (n, why, quiet) => {
    n = Math.round(n);
    const pending = HP.settlement?.fieldXP(n);
    G.xp = (G.xp || 0) + n;
    if (why) U.addFeed('+' + n + (pending ? ' XP on return  ' : ' XP  ') + why, '#cfd6de');
    if (!pending) HP.creditXP(n, quiet);
  };
  let last = 0, running = false;
  HP.go = (where) => {
    HP.audio.init();
    if (where !== 'play' && where !== 'resume') HP.audio.stopAmbience();
    if (where === 'brief' || where === 'play') HP.audio.prepare(HP.mission().id);
    if (where === 'brief') { const m = HP.mission(); document.querySelector('#scr-brief .bg').style.backgroundImage = 'url(assets/img/' + (m.art || 'c_tower') + '.jpg)'; document.getElementById('br-name').textContent = m.name; document.getElementById('br-act').textContent = m.act + ' · CONTRACT'; document.getElementById('br-text').textContent = m.brief; document.getElementById('br-obj').innerHTML = m.objectives.map(o => `<li>${o.text}</li>`).join('') + m.bonus.map(o => `<li class="bonus">${o.text}</li>`).join(''); U.show('brief'); }
    else if (where === 'play') { G.start(HP.mission()); R.prevLevel = -1; R.cam.x = G.player.x; R.cam.y = G.player.y; R.cam.zoom = R.baseZoom * 1.5; I.pan.x = I.pan.y = 0; U.tipT = 2.5; U.tip = null; U.feed = []; U.ban = null; F.texts.length = F.parts.length = 0; F.timeScale = 1; G.tokens = 0; U.show('play'); running = true; if (!G.mission.roomPractice) U.banner(HP.mission().name, HP.mission().intro || 'Insertion: rooftop. 02:14 AM. Rain.', '#e9edf2', 3.2);  }
    else if (where === 'resume') { U.show('play'); running = true; }
    else if (where === 'title') { running = false; U.show('title'); }
    else if (where === 'full') { const el = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen).call(el).catch(() => { }); } catch (e) { } }
  };
  HP.pause = () => { if (U.screen !== 'play') return; running = false; U.show('pause'); };
  HP.endMission = (win) => { if (G.done) return; G.done = true; G.result = win; G.stats.time = G.time;
    // The extraction receipt settles coins and XP with the rest of the cargo.
    HP.settlement?.lock();
    if (win) HP.chapter?.depart(G.mission);
    const finishedPlayer = G.player;
    setTimeout(() => {
      if (G.player !== finishedPlayer || !G.done) return;
      running = false; U.results(win);
    }, win ? 900 : 300); if (win) { U.banner((G.mission && G.mission.name ? G.mission.name + ': ' : '') + 'EXFIL', 'Contract complete', '#7fe0a0'); F.slowmo(.3, 1); } };
  function update(rdt) {
    I.update(rdt); if (I.pressed.pause) { HP.pause(); return; }
    if (F.hitstop > 0) { F.hitstop -= rdt; F.update(0, rdt); return; }
    const dt = rdt * F.timeScale; G.time += dt; const p = G.player;
    p.update(dt, rdt); p.lowShown = !!p.lowCtx && p.state === 'normal' && !p.dead && !p.hidden && (!p.ctx || p.ctx.kind === 'vault'); if (p.lowShown) p.ctx = p.lowCtx;   // light switch: last in the ACT ranking
    if (G.done) return;
    HP.waypoints.advance();
    HP.specialties.tick(dt);
    HP.wraith?.tick(dt, rdt);
    for (const e of G.enemies) e.update(dt);
    G.updateBullets(dt); G.updateDoors(dt); G.updateAlarm(dt); G.updateTactics(dt); G.updateSecurity(dt);
    for (let i = G.noises.length - 1; i >= 0; i--) { G.noises[i].t += dt; if (G.noises[i].t > .5) G.noises.splice(i, 1); }
    // alert level
    let a = 0; for (const e of G.enemies) { if (e.dead) continue; if (e.state === 'combat' || e.state === 'alarmrun') a = 3; else if (e.state === 'search') a = Math.max(a, 2); else if (e.state === 'suspicious' || e.state === 'investigate' || e.state === 'challenge') a = Math.max(a, 1); }
    G.cautionT = (G.cautionT || 0) - dt; if (G.cautionT > 0) a = Math.max(a, 2); if (a === 3) G.cautionT = 25; G.alert = a; G.seenT += dt; G.combatT += dt;
    // debrief truth: a sustained exchange of fire is on the record even when nobody reached an alarm panel
    if (a === 3 && !G.done && G.time - (p.an.fireAt == null ? -99 : p.an.fireAt) < 3.5) { const S = G.stats; S.fightT = (S.fightT || 0) + dt; if (S.fightT > 3) S.fought = 1; }
    if (G.tokens < 0) G.tokens = 0;
    F.update(dt, rdt); HP.audio.update(rdt, a === 3 ? 1 : a === 2 ? .55 : a === 1 ? .25 : 0); { const tl = G.levels[p.level].at(p.x, p.y); HP.audio.ambience(!!(tl.outside || tl.void), rdt); }
  }
  function loop(t) {
    requestAnimationFrame(loop); if (HP.opt && HP.opt.fps === 30 && t - last < 29) return; const elapsed = (t - last) / 1000 || 0;
    const rdt = Math.min(.05,elapsed); G.clockDebt = Math.max(0,elapsed-rdt); last = t;
    if (running && G.done) F.update(rdt * F.timeScale,rdt);
    else if (running) update(rdt); else { I.update(rdt); if (U.screen === 'pause' && I.pressed.pause && !document.querySelector('dialog[open]')) HP.go('resume'); }
    if (G.player && (running || U.screen === 'play')) R.frame(running ? rdt * F.timeScale : 0, running ? rdt : 0);
    if (window.hpDeviceTest) window.hpDeviceTest.frame(t, running && U.screen === 'play', G);
    I.endFrame();
  }
  addEventListener('load', async () => {
    const cv = document.getElementById('game'); R.init(cv); addEventListener('resize', R.resize); addEventListener('orientationchange', () => setTimeout(R.resize, 200));
    cv.addEventListener('touchstart', I.onTouchStart, { passive: false }); cv.addEventListener('touchmove', I.onTouchMove, { passive: false }); cv.addEventListener('touchend', I.onTouchEnd, { passive: false }); cv.addEventListener('touchcancel', I.onTouchEnd, { passive: false });
    cv.addEventListener('mousemove', I.onMouseMove); cv.addEventListener('wheel', I.onWheel, { passive: false }); cv.addEventListener('mousedown', I.onMouseDown); addEventListener('mouseup', I.onMouseUp); cv.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden) HP.pause(); });
    U.bind(); const barEl = document.getElementById('load-bar');
    const hero=['l_stand','l_walk','l_run','l_cstand','l_cwalk','u_pistol_low','u_pistol_aim','uc_pistol_low'];
    const ready=hero.map(k=>{ HP.anim.get('hero',k); return HP.anim.img['hero_'+k].decode().catch(()=>{}); });
    await Promise.all([HP.assets.load(k => { barEl.style.width = (k * 100) + '%'; }), ...ready]);
    U.show('title'); requestAnimationFrame(loop);
  });
})();
