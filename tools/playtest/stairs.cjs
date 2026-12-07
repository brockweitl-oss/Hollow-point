// Every authored stair endpoint gets one continuous rendered flight and a landing fitting.
module.exports = async page => {
  const count = await page.evaluate(() => {
    const G = HP.game, R = HP.render, T = HP.T;
    let flights = 0, actions = 0;
    for (const m of Object.values(HP.missions)) {
      const links = (m.links || []).filter(k => !k.passage);
      if (!links.length) continue;
      G.start(m);
      for (const L of G.levels) {
        const edges = links.flatMap(k => [[k.a,k.b,k],[k.b,k.a,k]]).filter(([from]) => from.level === L.idx);
        R.buildLevel(L);
        const landings = L.waylights.filter(l => Number.isFinite(l.angle));
        const stairs = edges.filter(([, , k]) => !k.type || k.type === 'stairs');
        if (stairs.length !== landings.length) throw Error(m.id + ' floor ' + L.idx + ': missing or duplicate flights');
        for (const [from, to] of stairs) {
          const nearest = landings.filter(l => Math.hypot(l.x - from.x, l.y - from.y) < T * 1.25);
          if (nearest.length !== 1 || !L.at(nearest[0].x, nearest[0].y).stairs) throw Error(m.id + ': landing outside its stair footprint');
          flights++;
          const p = G.player;
          p.level = L.idx; p.x = from.x; p.y = from.y; p.state = 'normal'; p.ctx = null;
          p.context();
          if (p.ctx?.kind !== 'stairs' || p.ctx.to !== to || p.ctx.label !== (to.level > L.idx ? 'STAIRS UP' : 'STAIRS DOWN'))
            throw Error(m.id + ': wrong action or floor at ' + L.idx + '/' + from.x + '/' + from.y + ' ' + p.ctx?.label);
          p.doAction();
          if (p.state !== 'stairs') throw Error(m.id + ': ACT did not start stairs');
          p.st = .71; p.s_stairs(0);
          if (p.level !== to.level || !G.levels[p.level].walkable(Math.floor(p.x / T),Math.floor(p.y / T))) throw Error(m.id + ': obstructed arrival');
          p.state = 'normal'; p.stairsDone = false;
          actions++;
        }
      }
    }
    return { flights, actions };
  });
  console.log('Verified ' + count.flights + ' stair footprints and ' + count.actions + ' ACT transfers.');
};
