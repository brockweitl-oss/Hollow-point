module.exports = async function auction(page) {
  const result = await page.evaluate(() => {
    const G = HP.game, T = HP.T;
    const check = (ok, why) => { if (!ok) throw Error(why); };
    G.start(HP.missions.gala);
    const S = G.gala, L = G.levels[0];
    const cycle = [];
    const reached = new Set();
    const cast = [S.porter, ...S.bidders];
    check(cast.length === 3 && cast.every(v => v?.state === 'calm'), 'Auction cast is missing');
    let aisleChecked = false;
    for (let tick = 0; tick < 18000; tick++) {
      const dt = 1 / 30;
      G.time += dt;
      G.updateDoors(dt);
      for (const e of Object.values(S.who)) if (e && !e.dead) e.update(dt);
      G.updateSecurity(dt);
      const phase = S.phase;
      if (cycle.at(-1) !== phase) cycle.push(phase);
      for (const v of cast) {
        check(L.walkable(Math.floor(v.x / T), Math.floor(v.y / T)), 'Civilian walked through an obstacle');
        if (!v.appointment) reached.add(phase + ':' + v.mode);
      }
      if (phase === 'hammer' && S.who.man.gs.stop?.x === 36.5 * T) aisleChecked = true;
      if (cycle.length >= 5 && phase === 'bids') break;
    }
    check(cycle.join(',') === 'bids,hammer,recess,private,bids', 'Unexpected auction cycle ' + cycle);
    for (const phase of ['bids','hammer','recess','private']) {
      for (const role of ['porter','bidder']) check(reached.has(phase + ':' + role), role + ' missed ' + phase);
    }
    check(aisleChecked, 'Bodyguard missed the final bid');
    G.stats.alarms++; G.updateSecurity(.05);
    check(S.phase === 'closed', 'Auction continued through lockdown');
    HP.profile.mission = 'gala';
    S.armed.hoist = true;
    HP.snapshot();
    HP.go('checkpoint');
    check(G.gala.lock && G.gala.armed.hoist && G.gala.who.corvin.gs.i === S.who.corvin.gs.i, 'Museum checkpoint lost its schedule or rig');
    G.start(HP.missions.grid);
    const cage = G.levels[1];
    check(!cage.walkable(33, 14), 'Cold Row test requires the locked gate');
    const vent = G.s2.vents.find(v => v.level === 1 && v.x === 36.5*T && v.y === 9.5*T);
    check(vent && vent.o.x === 11.5*T && cage.path(34.5*T, 10.5*T, vent.x, vent.y), 'Cage duct is unreachable');
    const paint = (id, level) => {
      const c = document.createElement('canvas').getContext('2d'), labels = [], draw = c.fillText.bind(c);
      c.fillText = (s, ...args) => { labels.push(s); draw(s, ...args); };
      HP.missions[id].paint(level, c, T, G.levels[level]);
      return labels;
    };
    check(paint('grid',1).includes('CAGE  ↔  PLANT'), 'Missing duct return sign');
    G.start(HP.missions.tenement);
    const names = ['G · LAUNDRY','1 · RENT OFFICE','2 · FLATS','R · ROOF'];
    names.forEach((name, level) => check(paint('tenement',level).includes(name), 'Missing landing ' + name));
    return cycle.join(' → ');
  });
  console.log('Auctions, walking cast, shutdown, locked-cage return and four landings passed:', result);
};
