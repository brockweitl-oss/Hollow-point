// Isolated state-driven fixture for THE KILL HOUSE: every room's gate logic, locks, progress and restore.
// Real touchscreen replays live in lessons.cjs.
module.exports = async (page) => {
  await page.waitForFunction(() => window.HP && HP.training && HP.KILLHOUSE);
  const result = await page.evaluate(() => {
    const G = HP.game,
      t = HP.story.tut,
      K = HP.KILLHOUSE,
      done = [];
    const assert = (ok, why) => {
      if (!ok) throw new Error(why);
    };
    const go = (p, x, y) => {
      p.x = (x + 0.5) * 48;
      p.y = (y + 0.5) * 48;
    };
    const stored = () => JSON.parse(localStorage.getItem('hp_profile') || '{}').train || {};
    const shutAt = (g) => {
      const L = G.levels[g.lv],
        d = L.doors.get(g.ty * L.w + g.tx);
      return !!d && !!d.kh && !L.walkable(g.tx, g.ty) && d.open === 0;
    };
    assert(K.rooms.length === 31 && K.rooms.filter((r) => r.wing === 'basic').length === 10, 'room list');
    assert(!HP.missions.tr1 && !HP.missions.tr9 && HP.training.list.join() === 'killhouse', 'old lessons still registered');
    assert(!K.rooms.some((r) => /dog|handler/i.test(r.id + r.name + r.foe)), 'dogs');
    HP.profile.mission = 'tower';
    const oldResume = HP.load('resume', null);
    const gold = HP.profile.gold,
      xp = HP.profile.xp;
    const said = [],
      banner0 = HP.ui.banner;
    HP.ui.banner = function (title, sub) {
      said.push(title + ' / ' + sub);
      return banner0.apply(this, arguments);
    };

    // Play one visit from its first step to its end, solving each step by state.
    const play = (label) => {
      const steps = G.mission.tutorial.steps,
        p = G.player;
      assert(G.mission.id === 'killhouse' && G.mission.training && !HP.CAMPAIGN.includes('killhouse') && !G.rt?.on && !G.vary?.cond, label + ' isolation');
      assert(p.weapons.filter(Boolean).length === 1 && p.w.suppressed && !p.util.charge && !p.util.flash, label + ' kit');
      for (let i = 0; i < steps.length; i++) {
        const st = steps[i],
          S = t.S,
          r = st.room,
          id = r ? r.id : 'stairs',
          k = r ? r.steps.findIndex((q) => q.obj === st.obj) : 0,
          name = id + '/' + st.obj,
          f = r && r.f,
          tick = () => G.updateSecurity(0.05);
        assert(t.i === i, label + ' entered ' + name + ' got ' + t.i);
        assert(G.mission.objectives[0].level === st.lv, name + ' marker floor');
        const kill = (e, o = {}) => e.kill(Object.assign({ ang: 0 }, o));
        const at = () => go(p, ...st.at);
        const shoot = (e, sil = true) => kill(e, { head: true, silent: sil });
        const last = r && k === r.steps.length - 1;
        if (r && r.gate && !r.hall) assert(shutAt(r.gate), name + ' exit open before the room is done');
        if (r && r.hall) assert(shutAt(r.gate) === k > 0, name + ' hall door ' + (k ? 'open during the task' : 'shut before entry'));
        if (r) assert(p.level === r.lv, name + ' wrong floor ' + p.level);
        if (!r) {
          const link = G.mission.links[st.lv];
          go(p, ...st.at);
          p.y += 30;
          p.context();
          assert(p.ctx?.kind === 'stairs', name + ' stairs ACT ' + p.ctx?.kind);
          p.level = link.b.level;
          p.x = link.b.x;
          p.y = link.b.y + 44;
          assert(G.levels[p.level].walkable(Math.floor(p.x / 48), Math.floor(p.y / 48)), name + ' landing');
        } else if (r.hall && k === 0) {
          go(p, ...st.cp);
          assert(G.levels[p.level].walkable(...st.cp.slice(0, 2)), name + ' hall start');
          tick();
          assert(t.i === i, name + ' entered from the hall');
          go(p, ...steps[i + 1].cp);
        } else if (id === 'move') {
          if (k === 0) at();
          else HP.input.pan.x = 90;
        } else if (id === 'sneak') {
          p.stance = 'stand';
          at();
          tick();
          assert(t.i === i, name + ' passed standing');
          p.stance = 'crouch';
        } else if (id === 'takedown') {
          kill(S.g, { takedown: true, silent: true });
        } else if (id === 'body') {
          tick();
          assert(t.i === i, 'body hidden automatically');
          p.x = S.g.x - 20;
          p.y = S.g.y;
          p.stance = 'crouch';
          p.update(0.016, 0.016);
          assert(p.ctx?.kind === 'drag' && p.ctx.e === S.g, 'body room offered ' + p.ctx?.kind + ' instead of DRAG');
          p.doAction();
          assert(p.drag === S.g, 'ACT failed to pick up the training body');
          tick();
          p.dropDrag();
          G.bodies.find((b) => b.e === S.g || b.e0 === S.g).tuck = true;
          p.stance = 'stand';
          assert(G.hides.length === 1 && G.hides[0].level === 0, 'locker');
        } else if (id === 'shoot') {
          if (k === 0) shoot(S.g);
          else p.reloadT = 0.8;
        } else if (id === 'cover') {
          p.cover = {};
          if (k === 1) {
            G.stats.shots++;
            tick();
            shoot(S.g);
            p.cover = null;
          }
        } else if (id === 'roll' || id === 'dive') {
          p.cover = null;
          p.state = id;
          tick();
          p.state = 'normal';
        } else if (id === 'coin') {
          if (k === 0) {
            assert(p.util.coin > 0 && p.utilSel === 'coin', 'coin in hand');
            G.throwUtil(p, 'coin', p.x + 50, p.y);
          } else at();
        } else if (id === 'noticed') {
          assert(!G.levels[0].los(S.g.x, S.g.y, p.x, p.y), 'noticed: no wall between the door and the guard');
          S.g.sus = 0.5;
          tick();
          S.g.sus = 0;
          S.g.seen = false;
        } else if (id === 'doors') {
          if (k === 0 || k === 3) at();
          if (k === 1) {
            p.x = S.g.x - 20;
            p.y = S.g.y;
            p.stance = 'stand';
            p.context();
            assert(p.ctx?.kind === 'loot', 'keycard body offered ' + p.ctx?.kind);
            p.doAction();
            assert(p.keycard, 'no keycard from the search');
          }
          if (k === 2) {
            at();
            const g = { lv: 0, tx: st.at[0] - 1, ty: st.at[1] };
            assert(shutAt(g), 'keycard door open early');
            p.keycard = false;
            p.context();
            assert(p.ctx?.kind === 'khkey' && p.ctx.label === 'LOCKED', 'locked door ACT ' + p.ctx?.label);
            p.doAction();
            assert(shutAt(g), 'door opened without a keycard');
            p.keycard = true;
            p.context();
            assert(p.ctx?.label === 'UNLOCK', 'unlock ACT ' + p.ctx?.label);
            p.doAction();
            assert(!shutAt(g) && G.levels[0].walkable(g.tx, g.ty), 'keycard did not open the door');
          }
        } else if (id === 'focus') {
          if (k === 1) {
            p.focusOn = true;
            p.tags = S.es.slice(0, 2);
          } else {
            p.focusOn = false;
            p.tags = [];
            S.es.forEach((e) => kill(e));
          }
        } else if (id === 'flash' || id === 'smoke' || id === 'frag') {
          assert(p.util[id] > 0 && p.utilSel === id && S.es.length === 2, id + ' in hand');
          G.throwUtil(p, id, p.x, p.y - 150);
        } else if (id === 'nv') {
          if (k === 1) {
            assert(G.lightAt(1, p.x, p.y) < 0.3, 'nv room is lit ' + G.lightAt(1, p.x, p.y));
            p.toggleNV();
            assert(p.nv, 'goggles missing');
          } else kill(S.g, { takedown: true, silent: true });
        } else if (id === 'laser') {
          if (k === 1) {
            assert(p.w.laser && !p.laserOn, 'laser fitted and off');
            p.toggleLaser();
          } else shoot(S.g);
        } else if (id === 'grab') {
          if (k === 1) {
            p.x = S.g.x - Math.cos(S.g.ang) * 30;
            p.y = S.g.y - Math.sin(S.g.ang) * 30;
            p.ang = S.g.ang;
            p.context();
            p.context();
            assert(p.meleeCtx?.kind === 'takedown' && p.ctx?.kind === 'seize', 'grab ACT ' + p.ctx?.kind + ' / ' + p.meleeCtx?.kind);
            p.doAction();
            assert(p.hostage === S.g, 'no hostage');
          } else {
            p.context();
            assert(p.ctx?.kind === 'hostage', 'interrogate ACT ' + p.ctx?.kind);
            p.doAction();
            assert(S.g.talked, 'he did not talk');
          }
        } else if (id === 'second') {
          assert(p.weapons[1] && p.wi === (k === 1 ? 0 : 1), 'second gun');
          p.swap();
        } else if (id === 'disguise') {
          assert(G.mission.allowDisguise === true, 'disguise switched off');
          p.x = S.g.x - 20;
          p.y = S.g.y;
          p.stance = 'crouch';
          p.update(0.016, 0.016);
          assert(p.ctx?.kind === 's2disg', 'disguise ACT ' + p.ctx?.kind);
          HP.input.pressed.action = true;
          p.update(0.016, 0.016);
          delete HP.input.pressed.action;
          for (let j = 0; j < 200 && !p.disguised; j++) p.update(0.05, 0.05);
          assert(p.disguised, 'uniform never went on');
        } else if (r.foe) {
          const kind = r.foe,
            lv = G.levels[p.level];
          assert(S.g.type === kind && S.g.level === 2 && shutAt(r.gate), name + ' arena');
          if (kind === 'rifle' || kind === 'hunter') {
            go(p, ...f.t(15, 6));
            S.g.aim = S.g.ang = f.A(Math.PI);
            p.vis = 1;
            tick();
            go(p, ...f.t(7, 6));
            assert(!lv.los(S.g.x, S.g.y, p.x, p.y), name + ' missing blind corner');
            tick();
          }
          if (kind === 'sniper' || kind === 'striker' || kind === 'boss') {
            p.cover = {};
            tick();
          }
          if (kind === 'heavy' || kind === 'shield' || kind === 'boss') S.g.blind = 2;
          if (['rifle', 'hunter', 'sniper'].includes(kind)) go(p, ...f.t(19, 10));
          else if (kind === 'guard') kill(S.g, { takedown: true });
          else kill(S.g);
          p.cover = null;
        }
        for (let j = 0; j < 110 && t.i === i && !t.over; j++) tick();
        assert(t.i > i || t.over, label + ' blocked at ' + name);
        if (last) {
          assert(!r.gate || !shutAt(r.gate), name + ' door still shut after the room');
          assert(K.isCleared(id) && stored().kh?.[id] === 1, name + ' not saved');
          if (p.hostage) p.releaseHostage();
          p.grabE = null;
          p.disguised = false;
          done.push(id);
        }
      }
      assert(t.over, label + ' did not end');
      G.updateSecurity(0.05);
      assert(G.done && G.result === true, label + ' ended as a failure');
      const banner = said.join(' | ');
      said.length = 0;
      HP.ui.results(true);
      assert(HP.ui.screen === 'training', label + ' results screen ' + HP.ui.screen);
      return banner;
    };

    // 1. Nothing earned yet: only the basic wing runs, every other door is shut and labelled, and the visit ends cleanly.
    HP.pace = { has: () => false, met: () => false };
    assert(!K.start('focus') && !K.start('vs_guard') && !K.start('nope'), 'a locked room started');
    assert(HP.training.start('killhouse'), 'start');
    assert(G.mission.tutorial.steps.length === 18 && G.mission.tutorial.steps.every((s) => s.room && s.room.wing === 'basic'), 'basic course ' + G.mission.tutorial.steps.length);
    for (const lv of [1, 2]) for (const [i, d] of G.levels[lv].doors) assert(d.kh && !G.levels[lv].walkable(i % G.levels[lv].w, (i / G.levels[lv].w) | 0), 'locked room door open on floor ' + lv);
    let banner = play('basic');
    assert(/Come back when you have earned more/.test(banner), 'basic end banner ' + banner);
    assert(HP.profile.train.killhouse === 1 && Object.keys(HP.profile.train.kh).length === 10, 'basic wing not recorded');
    assert(done.length === 10, 'basic rooms ' + done.length);

    // 2. One key and one man: the visit is exactly those two rooms, reached by the stairs, the rest stay shut.
    HP.pace = { has: (k) => k === 'smoke', met: (k) => k === 'shield' };
    assert(HP.training.start('killhouse'), 'restart');
    const course = G.mission.tutorial.steps.map((s) => (s.room ? s.room.id : 'stairs')).join();
    assert(course === 'smoke,smoke,stairs,vs_shield,vs_shield', 'earned course ' + course);
    assert(G.player.level === 1, 'starts in the advanced hall');
    banner = play('earned');
    assert(/Come back when you have earned more/.test(banner), 'earned end banner ' + banner);

    // 3. Everything open (no pace module at all): one visit through every remaining room on all three floors.
    delete HP.pace;
    assert(K.rooms.every((r) => K.isOpen(r.id)), 'open without pace');
    assert(HP.training.start('killhouse'), 'full start');
    assert(G.mission.tutorial.steps[0].room.id === 'focus', 'first uncleared open room ' + G.mission.tutorial.steps[0].room.id);
    banner = play('full');
    assert(/KILL HOUSE CLEAR/.test(banner), 'full end banner ' + banner);
    assert(Object.keys(HP.profile.train.kh).length === 31, 'rooms recorded ' + Object.keys(HP.profile.train.kh).length);

    // 4. Jump to one cleared room: just that room, then out.
    assert(K.start('vs_medic') && G.mission.tutorial.steps.length === 2 && G.player.level === 2, 'jump');
    play('jump');
    HP.ui.banner = banner0;

    assert(
      gold === HP.profile.gold &&
        xp === HP.profile.xp &&
        HP.profile.mission === 'tower' &&
        JSON.stringify(oldResume) === JSON.stringify(HP.load('resume', null)),
      'rewards/restore',
    );
    return done;
  });
  console.log('T: gates passed ' + result.length + ' rooms: ' + result.join(', '));
};
