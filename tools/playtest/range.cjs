// Isolated state-driven fixture. Real touchscreen replays live in lessons.cjs.
module.exports = async (page) => {
  await page.waitForFunction(() => HP.training);
  console.log(
    'T:',
    await page.evaluate(() => {
      const t = HP.story.tut,
        G = HP.game,
        check = (ok, s) => {
          if (!ok) throw Error(s);
        };
      HP.profile.mission = 'casino';
      HP.go('training');
      check(['killhouse','range',...HP.training.list].every(id => document.querySelector('#tr-body [data-train="' + id + '"]')), 'range/list');
      G.start(HP.missions.casino);HP.snapshot();
      check(G.cp&&HP.save('resume',{mission:'casino',cp:G.cp})!==false,'training checkpoint setup');
      const initial = JSON.stringify(HP.profile);
      document.querySelector('#tr-body [data-train="range"]').click();
      check(G.mission.id === 'range' && G.enemies.filter((e) => e.rangeTarget).length === 3, 'range start');
      const p = G.player;
      p.x = 21 * 48;
      p.y = 13 * 48;
      G.updateSecurity(0.05);
      G.enemies[0].kill({ takedown: true, silent: true, ang: 0 });
      p.focus = 5;
      p.w.ammo = 0;
      p.x = 5.5 * 48;
      p.y = 5.5 * 48;
      G.updateSecurity(0.05);
      check(
        p.focus === 100 &&
          p.w.ammo === p.w.mag &&
          G.enemies.filter((e) => e.rangeTarget && !e.dead).length === 3,
        'range reset',
      );
      HP.pause();
      document.querySelector('#ps-skiptut').click();
      check(
        HP.ui.screen === 'training' &&
          JSON.stringify(HP.profile) === initial &&
          HP.load('resume', {}).mission === 'casino',
        'exit or save',
      );
      t.finish(true);
      check(
        HP.ui.screen === 'brief' && HP.mission().id==='tower' && !t.on && !document.querySelector('#scr-training.on'),
        'onboarding',
      );
      return 'range reset, exit, campaign checkpoint, onboarding passed';
    }),
  );
};
