// Security room (gated off, not built yet) + wall-mounted camera fix: a camera placed inside a wall tile is moved to the wall face it looks out of, so it can be shot.
'use strict';
(function () {
  const G = HP.game, T = HP.T;
  HP.secroom = { on: false, camFix: true, moved: 0 };
  const blocks = (L, x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= L.w || ty >= L.h) return true; return !!L.blocksSight(tx, ty, false); };
  HP.secroom.mountCams = () => {
    let n = 0;
    for (const c of G.cams || []) {
      const L = G.levels[c.level]; if (!L || !blocks(L, c.x, c.y)) continue;
      // try the way it looks first, then swing either side, stepping out until the housing is clear of the wall
      let done = false;
      for (const da of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.57, -1.57]) {
        const a = c.base + da, cx = Math.cos(a), cy = Math.sin(a);
        for (let d = 4; d <= T * 2 && !done; d += 4) {
          const x = c.x + cx * d, y = c.y + cy * d;
          if (!blocks(L, x, y) && !blocks(L, x + cx * 9, y + cy * 9)) { c.wallX = c.x; c.wallY = c.y; c.x = x + cx * 9; c.y = y + cy * 9; done = true; n++; }
        }
        if (done) break;
      }
    }
    HP.secroom.moved = n; return n;
  };
  const is0 = G.initSecurity; G.initSecurity = m => { is0(m); if (HP.secroom.camFix) { try { HP.secroom.mountCams(); } catch (e) { console.warn('secroom camFix', e); } } };
})();
