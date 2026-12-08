module.exports = async page => {
  await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true });
  await page.evaluate(() => {
    const G = HP.game, I = HP.input, T = HP.T, dt = 1 / 60;
    G.start(HP.missions.range);
    const p = G.player;
    const level = new HP.Level(['        ', ' ...... ', ' ..g... ', ' ..==#. ', ' ...... ', '        '], 0);
    level.props = [{ tx: 5, ty: 3, w: 1, h: 1 }];
    p.level = 0;
    G.levels[0] = level;
    G.enemies.length = 0;
    G.mvS.open = []; G.mvS.prop = [];
    const check = (ok, label) => { if (!ok) throw Error(label); };
    const close = (x, y) => Math.abs(x - y) < .001;
    const stick = (x, y) => Object.assign(I.move, { x, y, mag: Math.hypot(x, y) });
    const act = (x, y, ctx) => {
      Object.assign(p, { x, y, state: 'normal', ctx: { mv: 1, ...ctx }, vx: 0, vy: 0 });
      stick(0, 0);
      I.pressed.action = true;
      p.update(dt, dt);
      delete I.pressed.action;
    };
    for (const kind of ['mvglass','mvcut']) {
      level.set(3, 2, 'g');
      const lane = 2*T + p.r + 1;
      act(3*T - p.r - 1, lane, { kind, gx: 3, gy: 2, nx: 1, ny: 0 });
      check(p.state === (kind === 'mvglass' ? 'mvbreak' : 'mvcut'), 'start ' + kind);
      if (kind === 'mvglass') {
        for (let n = 1; n <= 62; n++) {
          p.st = n / 100;
          p.s_mvbreak(.01, .01, level);
          check(!!level.P(3, 2).glass === (p.x + p.r < 3.5*T), 'glass contact at ' + n);
        }
      } else {
        p.st = 2.5; p.s_mvcut(dt, dt, level);
        check(p.state === 'mvthru', 'quiet entry');
        p.st = .52; p.s_mvthru();
      }
      check(p.state === 'normal' && close(p.y, lane), 'window landing ' + kind);
    }
    act(3.5*T, T + 9, { kind: 'mvhang', e: { tx: 3, ty: 1, hx: 3, hy: 0, via: 0, nx: 0, ny: -1 } });
    p.st = .44; p.s_mvin(dt);
    check(p.state === 'ledge', 'caught lip');
    const gripX = p.x;
    stick(1, 0); p.s_ledge(.2, .2, level);
    check(p.x > gripX && p.mvm.gripPhase > 0, 'forward shimmy');
    stick(-1, 0); p.s_ledge(.2, .2, level);
    check(close(p.x, gripX) && close(p.mvm.gripPhase, 0) && p.mvm.sh > 20, 'reverse shimmy and lesson credit');
    stick(0, 0); p.st = 1; p.s_ledge(dt, dt, level);
    check(close(p.x, gripX), 'idle hand contact');
    I.pressed.action = true; p.s_ledge(dt, dt, level); delete I.pressed.action;
    p.st = .52 * .2199; p.s_mvup(dt); const z = p.z;
    p.st = .52 * .2201; p.s_mvup(dt);
    check(close(p.z, z), 'pull-up discontinuity');
    p.st = .52; p.s_mvup(dt);
    act(3.5*T, 3*T - p.r - 1, { kind: 'mvclimb', tx: 3, ty: 3 });
    p.st = .46; p.s_mvmount();
    check(p.state === 'perch', 'mounted cover');
    stick(1, 0); const start = p.x, cycle = p.an.gait || 0;
    for (let n = 0; n < 180; n++) p.s_perch(dt, dt, level);
    check(p.x > 4*T && p.x + 7 < 5*T && p.mvH === 34, 'height-change collision');
    check(close(p.an.gait, (cycle + (p.x - start)/52) % 1) && p.an.groundSpeed === 0, 'perch foot planting');
  });
  console.log('Verified window impact and exit lanes, reversible ledge travel, continuous pull-up and perch footing.');
};
