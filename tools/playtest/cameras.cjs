'use strict';

const assert = require('node:assert/strict');

async function audit(page) {
  return page.evaluate(() => {
    // security.js uses a 400px full-visibility range and .4 radians on either
    // side of its moving heading. mountCams in secroom.js may move the hit point.
    const range = 400, halfAngle = .4, T = HP.T, g = HP.game;
    const counts = {}, failures = [], obstructed = [];
    let total = 0, remounted = 0;
    for (const [id, mission] of Object.entries(HP.missions)) {
      g.start(mission);
      counts[id] = g.cams.length;
      for (const camera of g.cams) {
        total++;
        if (Number.isFinite(camera.wallX)) remounted++;
        const L = g.levels[camera.level];
        const tx = Math.floor(camera.x / T), ty = Math.floor(camera.y / T);
        const reach = Math.ceil(range / T);
        let visible = false, shot = false, onMountTile = false;
        function inspectPoint(px, py, elevated) {
          const dx = px - camera.x, dy = py - camera.y, distance = Math.hypot(dx, dy);
          if (distance < .01 || distance > range) return;
          const bearing = Math.atan2(dy, dx);
          if (Math.abs(HP.angDiff(camera.base, bearing)) > Math.abs(camera.sweep) + halfAngle) return;
          const probe = { x: px, y: py, r: g.player.r, elev: elevated };
          L.collide(probe);
          if (Math.hypot(probe.x - px, probe.y - py) > .01) return;
          if (!L.los(camera.x, camera.y, px, py) || !L.los(px, py, camera.x, camera.y)) return;
          if (Math.floor(px/T) === tx && Math.floor(py/T) === ty) {
            onMountTile = true;
            return;
          }
          visible = true;
          const clear = L.ray(px, py, bearing + Math.PI, distance, (cx, cy) => L.blocksShot(cx, cy));
          // Projectiles hit within the game's 13px camera-housing radius.
          if (clear >= distance - 13) shot = true;
        }
        // Check tile centres first. Narrow angles beside solid corners can
        // still be usable from another collision-clear point in the same tile.
        const fine = Array.from({ length: T / 4 }, (_, i) => 2 + 4 * i);
        for (const offsets of [[T / 2], fine]) {
          for (let y = Math.max(0, ty - reach); y <= Math.min(L.h - 1, ty + reach) && !shot; y++) {
            for (let x = Math.max(0, tx - reach); x <= Math.min(L.w - 1, tx + reach) && !shot; x++) {
              if (!L.walkable(x, y, g.player) || L.blocksSight(x, y, false)) continue;
              for (const oy of offsets) for (const ox of offsets) {
                if (!shot) inspectPoint(x*T + ox, y*T + oy, !!L.P(x,y).plat);
              }
            }
          }
        }
        const entry = { mission: id, level: camera.level, camera: camera.n, tile: [tx, ty], material: L.get(tx, ty) };
        if (Number.isFinite(camera.wallX)) entry.mount = [Math.floor(camera.wallX / T), Math.floor(camera.wallY / T)];
        if (!visible) failures.push({ ...entry, onMountTile });
        else if (!shot) obstructed.push(entry);
      }
    }
    return { counts, total, remounted, failures, obstructed };
  });
}

module.exports = async function cameras(page) {
  const r = await audit(page);
  console.log('Audited ' + r.total + ' cameras on ' + Object.keys(r.counts).length +
    ' mission definitions, including ' + r.remounted + ' wall mounts repositioned at deployment.');
  for (const f of r.failures) console.log(f.onMountTile ? 'Mount tile only:' : 'No sight line:', JSON.stringify(f));
  for (const f of r.obstructed) console.log('Visible behind a shot obstruction:', JSON.stringify(f));
  assert.ok(r.total > 0 && r.counts.gala > 0 && r.counts.tr4 > 0, 'Missing campaign or training cameras');
  const issues = [
    ...r.failures.map(f => [f.onMountTile ? 'mount' : 'blind', f]),
    ...r.obstructed.map(f => ['shot', f]),
  ].map(([kind, f]) => [kind, f.mission, f.level, ...f.tile].join('/'));
  const known = ['mount/docks/0/21/16', 'mount/burn/0/21/16', 'shot/tower/0/36/24', 'shot/audit/0/36/24'];
  assert.deepEqual(issues.filter(id => process.env.HP_CAMERA_STRICT === '1' || !known.includes(id.replace(/\/j_(tower|docks)_[a-z]+\//, '/$1/'))), [],   // side jobs reuse their map's cameras
    'Camera placements require review');
};
module.exports.audit = audit;
