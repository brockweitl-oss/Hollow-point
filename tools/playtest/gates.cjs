// Isolated state-driven fixture. Real touchscreen replays live in lessons.cjs.
module.exports = async (page) => {
  await page.waitForFunction(() => window.HP && HP.training);
  const result = await page.evaluate(() => {
    const G = HP.game,
      t = HP.story.tut,
      done = [];
    const assert = (ok, why) => {
      if (!ok) throw new Error(why);
    };
    const go = (p, x, y) => {
      p.x = (x + 0.5) * 48;
      p.y = (y + 0.5) * 48;
    };
    HP.profile.mission = 'tower';
    const oldResume = HP.load('resume', null);
    for (const id of HP.training.list) {
      const gold = HP.profile.gold,
        xp = HP.profile.xp;
      HP.training.start(id);
      assert(
        G.mission.training && !HP.CAMPAIGN.includes(id) && !G.rt?.on && !G.vary?.cond,
        id + ' isolation',
      );
      const steps = G.mission.tutorial.steps,
        p = G.player;
      for (let i = 0; i < steps.length; i++) {
        const st = steps[i],
          S = t.S,
          name = st.obj,
          tick = () => G.updateSecurity(0.05);
        assert(t.i === i, id + ' entered ' + name + ' got ' + t.i);
        const kill = (e, o = {}) => e.kill(Object.assign({ ang: 0 }, o));
        const killAll = () => (S.es || [S.g]).forEach((e) => kill(e));
        const at = () => go(p, ...st.at);
        const shoot = (e, sil = true) => kill(e, { head: true, silent: sil });
        if (id === 'tr1') {
          if (i === 0) at();
          if (i === 1) {
            at();
            p.stance = 'crouch';
          }
          if (i === 2) kill(S.g, { takedown: true, silent: true });
          if (i === 3) {
            tick();
            assert(t.i === i, 'body hidden automatically');
            p.x = S.g.x - 20; p.y = S.g.y; p.stance = 'crouch';
            const loot = S.g.loot;
            for (const testLoot of [null, loot || {}]) {
              S.g.loot = testLoot;
              p.update(.016,.016);
              assert(p.ctx?.kind === 'drag' && p.ctx.e === S.g, 'First Steps offered ' + p.ctx?.kind + ' instead of the training body');
            }
            S.g.loot = loot;
            p.doAction();
            assert(p.drag === S.g, 'ACT failed to pick up the training body');
            tick();
            p.dropDrag();
            G.bodies.find((b) => b.e === S.g || b.e0 === S.g).tuck = true;
          }
        } else if (id === 'tr2') {
          if (i === 0) shoot(S.g);
          if (i === 1) p.cover = {};
          if (i === 2) {
            p.cover = null;
            p.state = 'roll';
          }
          if (i === 3) {
            p.state = 'normal';
            p.wi = 1;
            G.stats.shots++;
            tick();
            killAll();
          }
          if (i === 4) p.reloadT = 0.8;
        } else if (id === 'tr3') {
          if (i === 0) {
            p.focusOn = true;
            p.tags = S.es.slice(0, 2);
          }
          if (i === 1) {
            tick();
            p.focusOn = false;
            p.tags = [];
          }
          if (i === 2) killAll();
          if (i === 3) kill(S.g, { ko: true });
          if (i === 4) kill(S.g, { finisher: true });
          if (i === 5) {
            kill(S.a, { ko: true });
            shoot(S.b);
          }
        } else if (id === 'tr4') {
          if (i === 0) G.panels.forEach((b) => G.cutPanel(b, p));
          if (i === 1 || i === 2) at();
          if (i === 3) shoot(S.g);
          if (i === 4) {
            assert(G.alarm.on, 'seal missing');
            G.panels.filter((v) => !v.dead).forEach((v) => G.cutPanel(v, p));
            at();
          }
        } else if (id === 'tr5') {
          if (i === 0) G.levels[0].lights.find((l) => l.x === 8 * 48 && l.y === 4 * 48).on = false;
          if (i === 1) G.cutPower(p);
          if (i === 2) at();
          if (i === 3) G.killGen(p);
        } else if (id === 'tr6') {
          G.throwUtil(p, S.kind, p.x + 50, p.y);
        } else if (id === 'tr7') {
          if (name.includes('PERCH')) p.state = 'perch';
          if (name === 'Climb the rope') {
            p.level = 1;
            p.state = 'normal';
          }
          if (name.startsWith('Drop onto')) {
            p.state = 'mvdk';
            tick();
            kill(S.g, { takedown: true });
          }
          if (name.startsWith('Hang')) {
            p.state = 'ledge';
            p.mvm = { land: {}, sh: 54 };
          }
          if (name.includes('street')) {
            p.state = name.startsWith('Rappel') ? 'rappel' : 'mvdrop';
            tick();
            p.level = 0;
            p.state = 'normal';
          }
          if (name.includes('window')) p.state = 'mvthru';
          if (name.includes('vent')) {
            p.state = 'normal';
            const exit = G.s2.vents[1];
            p.s2vent = { to: exit };
            tick();
            p.s2vent = null;
            exit.use = 1;
            p.x = exit.x;
            p.y = exit.y;
          }
        } else if (id === 'tr8') {
          const k = Object.keys(HP.GTYPE)[i];
          if (k === 'rifle' || k === 'hunter') {
            const lv = G.levels[p.level];
            const wall = () => !lv.los(S.g.x, S.g.y, p.x, p.y);
            go(p, 15, 6);
            S.g.aim = Math.PI;
            S.g.ang = Math.PI;
            p.vis = 1;
            tick();
            go(p, 7, 6);
            if (!wall()) throw new Error('missing blind corner');
            tick();
          }
          if (k === 'sniper' || k === 'striker' || k === 'boss') {
            p.cover = {};
            tick();
          }
          if (k === 'heavy' || k === 'shield' || k === 'boss') S.g.blind = 2;
          if (['rifle', 'hunter', 'sniper'].includes(k)) go(p, 19, 10);
          else if (k === 'guard') kill(S.g, { takedown: true });
          else kill(S.g);
        } else if (id === 'tr9') {
          if (i === 0) at();
          if (i === 6) {
            at();
            p.context();
            p.doAction();
          }
          if (i === 1) kill(S.g, { takedown: true, silent: true });
          if (i === 2) shoot(S.g);
          if (i === 3) {
            G.bodies.forEach((b) => (b.tuck = true));
            G.enemies.forEach((e) => (e.gknow = false));
            G.alert = 0;
          }
          if (i === 4) p.disguised = true;
          if (i === 5) {
            p.disguised = false;
            go(p, 17, 8);
            p.context();
            assert(p.ctx?.kind === 'question', 'question ACT ' + p.ctx?.kind);
            p.doAction();
            assert(p.keycard && G.intelT > 0, 'no intel');
          }
          if (i === 7) shoot(S.g);
          if (i === 8) killAll();
        }
        for (let j = 0; j < 110 && t.i === i && !t.over; j++) tick();
        assert(t.i > i || t.over, id + ' blocked ' + i + ' ' + name);
      }
      HP.ui.results(true);
      assert(
        HP.profile.train[id] &&
          gold === HP.profile.gold &&
          xp === HP.profile.xp &&
          HP.profile.mission === 'tower' &&
          JSON.stringify(oldResume) === JSON.stringify(HP.load('resume', null)),
        id + ' rewards/restore',
      );
      done.push(id + ':' + steps.length);
    }
    return done;
  });
  console.log('T: gates passed ' + result.join(', '));
};
