module.exports = async function utilityFlight(page) {
  const results = await page.evaluate(() => {
    const G = HP.game, F = HP.fx, T = HP.T;
    G.start(HP.missions.tower);
    const p = G.player, level = G.levels[p.level], ox = 3, oy = 5;
    for (let y = oy - 1; y <= oy + 1; y++)
      for (let x = ox; x < ox + 11; x++) level.set(x, y, '.');
    p.x = (ox + .5) * T; p.y = (oy + .5) * T;
    const target = { kind: 'smoke', x: p.x + 220, y: p.y };
    const results = [];
    for (const wall of [false, true]) {
      if (wall) level.set(ox + 3, oy, '#');
      const preview = G.previewThrow(p, target);
      if (!!preview.bank !== wall || G.nades.length || G.smokes.length)
        throw Error('Preview collision or preview side effects');
      for (const hz of [30, 60, 90]) {
        G.throwUtil(p, target.kind, target.x, target.y);
        for (let frame = 0; G.nades.length && frame < 2 * hz; frame++) G.updateTactics(1 / hz);
        const smoke = G.smokes.pop();
        if (!smoke) throw Error('Smoke never deployed');
        const error = Math.hypot(smoke.x - preview.x, smoke.y - preview.y);
        if (error > 14 || (wall && smoke.x > (ox + 3) * T)) throw Error('Wrong landing site ' + error);
        results.push(Math.round(error));
      }
    }
    const flashAt = x => {
      G.throwUtil(p, 'flash', x, p.y);
      const n = G.nades[0];
      Object.assign(n, { x, y: p.y, vx: 0, vy: 0, fuse: 0 });
      F.flash = G.whiteout = 0;
      G.updateTactics(1 / 60);
      return [F.flash, G.whiteout];
    };
    if (flashAt(p.x + 190).some(Boolean)) throw Error('Screen flashed behind wall');
    level.set(ox + 3, oy, '.');
    if (flashAt(p.x + 430).some(Boolean)) throw Error('Distant flash washed out screen');
    if (!flashAt(p.x + 70).every(value => value > 0)) throw Error('Exposed flash lost its feedback');
    return results;
  });
  console.log('Open and banked smoke landing error at 30/60/90 Hz (px):', results.join(', '));
};
