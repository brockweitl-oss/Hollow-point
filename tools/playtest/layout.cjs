'use strict';

async function inspect(page, id) {
  return page.evaluate(id => {
    const g = HP.game, T = HP.T;
    const m = HP.missions[id];
    if (!m) throw Error('Unknown mission ' + id);
    g.start(m);
    const errors = [], counts = {}, graph = new Map(), reached = new Map();
    const pos = (lv, x, y) => ({ level: lv, x, y });
    const tile = p => [p.level, Math.floor(p.x / T), Math.floor(p.y / T)];
    const key = coords => coords.join('/');
    const describe = p => 'L' + key(tile(p));
    const inside = (l, x, y) => l && x >= 0 && y >= 0 && x < l.w && y < l.h;
    function walkable(p) {
      const [lv, x, y] = tile(p), l = g.levels[lv];
      return inside(l, x, y) && l.walkable(x, y, g.player);
    }
    function checkTile(kind, name, p) {
      counts[kind] = (counts[kind] || 0) + 1;
      if (!walkable(p)) errors.push(kind + ' ' + name + ' on blocked tile ' + describe(p));
    }
    function edge(from, to) {
      const k = key(tile(from));
      if (!graph.has(k)) graph.set(k, []);
      graph.get(k).push(tile(to));
    }
    checkTile('start', id, m.start);
    for (const [i, link] of m.links.entries()) {
      const { a, b } = link;
      if (link.type === 'stairs' && !link.passage && (a.x !== b.x || a.y !== b.y)) {
        errors.push('unaligned stairs ' + i + ': ' + describe(a) + ' -> ' + describe(b));
      }
      for (const [from, to] of [[a,b],[b,a]]) {
        checkTile('link', i, from);
        if (link.type === 'stairs' && !link.passage && !g.levels[from.level].at(from.x,from.y).stairs)
          errors.push('stair footprint '+i+' missing at '+describe(from));
        // Use the game's own transfer routine to include the physical landing offset.
        if (id === 'yacht' && !link.passage && link.type === 'stairs') {
          const probe = Object.assign(Object.create(g.player), from, { state: 'normal', ctx: null });
          probe.context();
          const direction = to.level > from.level ? 'STAIRS UP' : 'STAIRS DOWN';
          if (probe.ctx?.to !== to || probe.ctx.label !== direction)
            errors.push('incorrect stair ACT at '+describe(from)+' for '+describe(to));
        }
        const landing = { st: .71, stairsTo: to };
        HP.Player.prototype.s_stairs.call(landing, 0);
        checkTile('arrival', i, landing);
        edge(from, landing);
      }
    }
    // The endpoints are actual linked vent grates. No edge crosses a floor
    // except these authored links and traversable stair/passage transfers.
    for (const v of g.s2?.vents || []) if (v.o && walkable(v) && walkable(v.o)) edge(v, v.o);
    const queue = [];
    function add(coords, previous, transfer = false) {
      const [lv,x,y] = coords, l = g.levels[lv], k = key(coords);
      if (reached.has(k) || !inside(l,x,y) || !l.walkable(x,y,g.player)) return;
      // A raised platform can be followed from another platform or its steps.
      if (!transfer && previous && lv === previous[0] && l.P(x,y).plat && !l.P(previous[1],previous[2]).plat && !l.P(previous[1],previous[2]).steps) return;
      reached.set(k, previous ? key(previous) : null);
      queue.push(coords);
    }
    add(tile(m.start), null);
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i], [lv,x,y] = current;
      const l = g.levels[lv];
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        add([lv,x+dx,y+dy],current);
        const obstacle = l.P(x+dx,y+dy);
        if (!obstacle.low && !obstacle.plat) continue;
        const from = { level: lv, x: (x+.5)*T, y: (y+.5)*T, onPlat: !!l.P(x,y).plat };
        const vault = HP.Player.prototype.findVault.call(from,Math.atan2(dy,dx));
        if (vault) add(tile(pos(lv,vault.x,vault.y)),current,true);
      }
      for (const dest of graph.get(key(current)) || []) add(dest,current,true);
    }
    const requireRoute = (name, p) => {
      if (!reached.has(key(tile(p)))) errors.push(name + ' unreachable from start at ' + describe(p));
    };
    if (id === 'metro') {
      for (const name of ['PUBLIC TOILETS','STAFF ROOM','PLANT ROOM']) {
        const room = m.intel.rooms.find(r => r.name === name);
        if (!room) errors.push('missing room '+name);
        else if (!queue.some(([lv,x,y]) => lv === room.level &&
          Math.hypot(x+.5-room.x,y+.5-room.y) <= 1.5)) {
          errors.push('no reachable floor beside room label '+name);
        }
      }
    }
    if (id === 'yacht') {
      if (g.levels.length !== 3 || new Set(queue.map(([lv]) => lv)).size !== 3)
        errors.push('not all three decks are reachable');
      const midship = g.levels[1].w / 2;
      for (const otherDeck of [0,2]) {
        const shafts = m.links.filter(link => !link.passage && link.type === 'stairs' &&
          ((link.a.level === 1 && link.b.level === otherDeck) || (link.b.level === 1 && link.a.level === otherDeck)));
        const [aft,forward] = [shafts.some(k => k.a.x/T < midship), shafts.some(k => k.a.x/T > midship)];
        if (!aft || !forward) errors.push('missing aft or forward stair between main deck and L'+otherDeck);
      }
      const heads = m.intel.rooms.filter(room => /\b(?:HEADS?|TOILETS?|WC)\b/i.test(room.name));
      if (!heads.length) errors.push('missing head on deck plan');
      for (const head of heads) {
        const fixtures = m.props.filter(([lv,name,x,y]) => lv === head.level && name === 'toilet' &&
          Math.hypot(x+.5-head.x,y+.5-head.y) < 5);
        if (!fixtures.length) errors.push(head.name+' on L'+head.level+' has no toilet fixture');
      }
    }
    if (id === 'metro' || id === 'yacht') {
      const toilets = m.props.filter(([,name]) => name === 'toilet');
      if (!toilets.length) errors.push('no physical toilet fixtures');
      for (const [lv,,tx,ty] of toilets) {
        if (!queue.some(([z,x,y]) => z === lv && Math.abs(x-tx)+Math.abs(y-ty) <= 1))
          errors.push('toilet cubicle is inaccessible at '+key([lv,tx,ty]));
      }
    }
    for (const [i,[lv,type,x,y,patrol]] of m.enemies.entries()) {
      const point = (tx,ty) => pos(lv,(tx+.5)*T,(ty+.5)*T);
      checkTile('authored post', i+' '+type,point(x,y));
      for (const [j,[px,py]] of (patrol || []).entries()) checkTile('authored patrol',i+'.'+j,point(px,py));
    }
    for (const [i,e] of g.enemies.entries()) {
      checkTile('post', i+' '+e.name, pos(e.level, e.home.x, e.home.y));
      for (const [j,q] of (e.patrol || []).entries()) checkTile('patrol', i+'.'+j, pos(e.level,q.x,q.y));
    }
    for (const [i,c] of (g.cams || []).entries()) checkTile('camera', i,c);
    for (const [i,a] of (g.panels || []).entries()) checkTile('alarm', i,a);
    for (const [i,b] of (g.power?.boxes || []).entries()) {
      checkTile('power', i,b);
      const service = pos(b.level,b.sx,b.sy);
      checkTile('power service', i,service);
      requireRoute('breaker '+i,service);
    }
    for (const [i,event] of (m.events || []).entries()) {
      if (event.spawn && event.at) checkTile('reinforcement',event.on || i,event.at);
      if (event.to) checkTile('rally',event.on || i,event.to);
    }
    for (const [i,[lv,x,y]] of (m.civs || []).entries()) checkTile('authored civilian',i,pos(lv,x,y));
    for (const [i,c] of (g.civs || []).entries()) checkTile('civilian',i,c);
    for (const [i,c] of (m.civExit || []).entries()) checkTile('civilian exit',i,c);
    for (const [i,l] of m.links.entries()) {
      requireRoute('link '+i,l.a);
      requireRoute('link '+i,l.b);
    }
    // Reachable tile centres from which the live interaction radius can actually
    // be entered. A locked pickup supports hacking even without an officer's card.
    const objectives = [];
    for (const o of [...m.objectives,...(m.bonus || [])]) {
      const bonus = (m.bonus || []).includes(o);
      if (o.x == null && bonus) continue;
      for (const p of [o,...(o.alt || [])]) {
        const label = o.id + (p !== o ? ' / ' + p.label : '');
        const radius = p.kind === 'zone' ? p.r : bonus ? 58 : 60;
        checkTile('objective',label,p);
        requireRoute('objective '+label,p);
        const station = queue.find(([lv,x,y]) => lv === p.level &&
          Math.hypot((x+.5)*T-p.x,(y+.5)*T-p.y) < radius);
        if (!station) errors.push('no interaction approach for '+label+' at '+describe(p));
        objectives.push({ id:label, at:describe(p), station:station && key(station),
          action:p.kind === 'zone' ? 'exfil' : p.kind === 'kill' ? 'engage' : o.lock && p === o ? 'hack or unlock' : 'interact' });
      }
    }
    return { id, errors, counts, objectives, connectedTiles: reached.size };
  },id);
}

module.exports = async function layout(page) {
  const missions = process.env.HP_LAYOUT_MISSION ? [process.env.HP_LAYOUT_MISSION] : ['metro','yacht'];
  for (const id of missions) {
    const result = await inspect(page,id);
    console.log(id, result.connectedTiles, 'connected tiles;', JSON.stringify(result.counts));
    if (result.errors.length) throw Error(result.errors.join('\n'));
  }
};
module.exports.inspect = inspect;
