// Tile maps, collision, line of sight, A* pathfinding
'use strict';
(function () {
  const T = HP.T = 48;
  // tile properties
  // solid: blocks walking   sight: blocks vision   shot: blocks bullets   low: low cover (vaultable)
  const TILE = HP.TILE = {
    ' ': { name: 'void', solid: 1, void: 1 },
    '#': { name: 'wall', solid: 1, sight: 1, shot: 1, wall: 1 },
    'g': { name: 'glass', solid: 1, shot: 1, glass: 1 },
    'b': { name: 'broken', solid: 1, low: 1, broken: 1 },
    '=': { name: 'cover', solid: 1, low: 1 },
    '.': { name: 'concrete', floor: 'concrete' },
    'w': { name: 'wood', floor: 'wood' },
    'm': { name: 'marble', floor: 'marble' },
    'r': { name: 'rug', floor: 'carpet' },
    ',': { name: 'terrace', floor: 'roof', outside: 1 },
    'a': { name: 'asphalt', floor: 'asphalt', outside: 1 },
    'o': { name: 'roof', floor: 'roof', outside: 1 },
    '^': { name: 'platform', floor: 'marble', plat: 1 },
    '/': { name: 'steps', floor: 'marble', steps: 1 },
    'D': { name: 'door', door: 1, floor: 'concrete' },
    'S': { name: 'stairs', floor: 'concrete', stairs: 1 },
    'H': { name: 'hatch', floor: 'roof', outside: 1, stairs: 1 },
    'A': { name: 'anchor', solid: 1, low: 1, anchor: 1, outside: 1 },
    'L': { name: 'elevator', floor: 'concrete', elevator: 1 },
    'X': { name: 'exfil', floor: 'roof', outside: 1, exfil: 1 },
    'G': { name: 'grass', floor: 'grass', outside: 1 },
    't': { name: 'tile', floor: 'tile' },
    'd': { name: 'dance', floor: 'dance' },
    'h': { name: 'hedge', solid: 1, sight: 1, hedge: 1, outside: 1 },   // concealment, not cover: rounds go straight through
    '~': { name: 'water', solid: 1, water: 1, outside: 1 },
    'E': { name: 'gate', floor: 'asphalt', outside: 1, exfil: 1 },
  };
  const COVER_NORMALS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  class Level {
    constructor(rows, idx) {
      this.idx = idx; this.h = rows.length; this.w = Math.max(...rows.map(r => r.length));
      this.t = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.t.push(rows[y][x] || ' ');
      this.doors = new Map(); // idx -> {open 0..1, want}
      this.light = new Float32Array(this.w * this.h); // baked light level per tile 0..1
      this.props = []; this.lights = []; this.dirty = true;
      for (let i = 0; i < this.t.length; i++) if (this.t[i] === 'D') this.doors.set(i, { open: 0, hold: 0 });
      this.pw = this.w * T; this.ph = this.h * T;
    }
    get(tx, ty) { if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return ' '; return this.t[ty * this.w + tx]; }
    set(tx, ty, c) { if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return; this.t[ty * this.w + tx] = c; this.dirty = true; }
    P(tx, ty) { return TILE[this.get(tx, ty)] || TILE[' ']; }
    at(x, y) { return this.P(Math.floor(x / T), Math.floor(y / T)); }
    doorOpen(tx, ty) { const d = this.doors.get(ty * this.w + tx); return d ? d.open > .6 : true; }
    // can an actor stand in this tile?  elev: 0 floor, 1 platform
    walkable(tx, ty, who) {
      const c = this.get(tx, ty), p = TILE[c] || TILE[' '];
      if (p.solid) return false;
      if (p.door && who && who.noDoors) return this.doorOpen(tx, ty);
      return true;
    }
    blocksSight(tx, ty, low) {
      const c = this.get(tx, ty), p = TILE[c] || TILE[' '];
      if (p.sight) return true;
      if (p.door) return !this.doorOpen(tx, ty);
      if (low && p.low && !p.anchor) return true;
      return false;
    }
    blocksShot(tx, ty) {
      const c = this.get(tx, ty), p = TILE[c] || TILE[' '];
      if (p.shot) return true;
      if (p.door) return !this.doorOpen(tx, ty);
      return false;
    }
    // DDA ray through tiles. fn(tx,ty,dist) returns true to stop. returns end distance
    ray(x0, y0, ang, maxD, fn) {
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let tx = Math.floor(x0 / T), ty = Math.floor(y0 / T);
      const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
      const tdx = Math.abs(T / dx), tdy = Math.abs(T / dy);
      // A ray parallel to a grid line never crosses that axis.
      let mx = dx === 0 ? Infinity : ((tx + (dx > 0 ? 1 : 0)) * T - x0) / dx;
      let my = dy === 0 ? Infinity : ((ty + (dy > 0 ? 1 : 0)) * T - y0) / dy;
      let d = 0;
      for (let i = 0; i < 400; i++) {
        if (mx < my) { d = mx; mx += tdx; tx += sx; } else { d = my; my += tdy; ty += sy; }
        if (d > maxD) return maxD;
        if (fn(tx, ty, d)) return d;
      }
      return maxD;
    }
    // line of sight between two points. lowBlocks: low cover blocks (target crouched behind it)
    los(x0, y0, x1, y1, lowBlocks) {
      const D = Math.hypot(x1 - x0, y1 - y0); if (D < 1) return true;
      const a = Math.atan2(y1 - y0, x1 - x0);
      const ex = Math.floor(x1 / T), ey = Math.floor(y1 / T);
      const sx0 = Math.floor(x0 / T), sy0 = Math.floor(y0 / T);
      const d = this.ray(x0, y0, a, D, (tx, ty) => {
        if (tx === ex && ty === ey) return false;
        if (lowBlocks && this.P(tx, ty).low) {
          // low cover only counts if it is near the target (they are hugging it)
          const cx = (tx + .5) * T, cy = (ty + .5) * T;
          if (Math.hypot(cx - x1, cy - y1) < T * 1.6 && !(tx === sx0 && ty === sy0)) return true;
        }
        return this.blocksSight(tx, ty, false);
      });
      return d >= D - 0.5;
    }
    // straight walkable line (for path smoothing)
    clearWalk(x0, y0, x1, y1, r) {
      const D = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(D / (T * .25));
      for (let i = 0; i <= n; i++) {
        const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
        for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
          if (!this.walkable(Math.floor((x + ox) / T), Math.floor((y + oy) / T))) return false;
        }
      }
      return true;
    }
    // circle-vs-tile collision resolve. returns true if collided
    collide(e) {
      const r = e.r; let hit = false;
      const minx = Math.floor((e.x - r) / T), maxx = Math.floor((e.x + r) / T);
      const miny = Math.floor((e.y - r) / T), maxy = Math.floor((e.y + r) / T);
      for (let ty = miny; ty <= maxy; ty++) for (let tx = minx; tx <= maxx; tx++) {
        let solid = !this.walkable(tx, ty, e);
        const p = this.P(tx, ty);
        if (p.door && !this.doorOpen(tx, ty) && e.isEnemyDoorBlocked) solid = true;
        // platform: if on platform elevation, leaving is allowed (drop); if on floor, platform is solid unless via steps
        if (p.plat && !e.onPlat && !e.vaulting) solid = true;
        if (!solid) continue;
        const cx = HP.clamp(e.x, tx * T, tx * T + T), cy = HP.clamp(e.y, ty * T, ty * T + T);
        const dx = e.x - cx, dy = e.y - cy, d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          const d = Math.sqrt(d2) || .01;
          if (d2 === 0) { e.y -= r; continue; }
          e.x += dx / d * (r - d); e.y += dy / d * (r - d); hit = true;
        }
      }
      return hit;
    }
    // A* on tiles (8-way, no corner cutting). returns [{x,y}] world points
    path(x0, y0, x1, y1, who) {
      const W = this.w, H = this.h;
      const s = Math.floor(y0 / T) * W + Math.floor(x0 / T);
      let g = Math.floor(y1 / T) * W + Math.floor(x1 / T);
      const ok = i => { const tx = i % W, ty = (i / W) | 0; const p = this.P(tx, ty); if (p.plat && who && who.noPlat) return false; return this.walkable(tx, ty); };
      if (!ok(g)) { // nearest walkable to goal
        const gx = g % W, gy = (g / W) | 0; let best = -1, bd = 1e9;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const i = (gy + dy) * W + gx + dx; if (gx + dx >= 0 && gx + dx < W && gy + dy >= 0 && gy + dy < H && ok(i) && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = i; } }
        if (best < 0) return null; g = best;
      }
      const gs = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), closed = new Uint8Array(W * H);
      const heap = []; const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break;[heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (; ;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break;[heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      const gx = g % W, gy = (g / W) | 0;
      const hh = i => { const dx = Math.abs(i % W - gx), dy = Math.abs(((i / W) | 0) - gy); return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
      gs[s] = 0; push(s, hh(s)); let n = 0;
      while (heap.length && n++ < 6000) {
        const [, i] = pop(); if (closed[i]) continue; closed[i] = 1;
        if (i === g) break;
        const tx = i % W, ty = (i / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const nx = tx + dx, ny = ty + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx; if (closed[j] || !ok(j)) continue;
          if (dx && dy && (!ok(ty * W + nx) || !ok(ny * W + tx))) continue;
          let c = dx && dy ? 1.414 : 1;
          if (this.P(nx, ny).door) c += .5;
          if (who && who.avoid) c += who.avoid(nx, ny) || 0;
          const ng = gs[i] + c; if (ng < gs[j]) { gs[j] = ng; from[j] = i; push(j, ng + hh(j)); }
        }
      }
      if (from[g] < 0 && g !== s) return null;
      const pts = []; for (let i = g; i !== s && i >= 0; i = from[i]) pts.push({ x: (i % W + .5) * T, y: (((i / W) | 0) + .5) * T });
      pts.reverse();
      // smooth: skip points with clear straight walk
      const out = []; let cx = x0, cy = y0, k = 0;
      while (k < pts.length) {
        let far = k; for (let m = Math.min(pts.length - 1, k + 6); m > k; m--) if (this.clearWalk(cx, cy, pts[m].x, pts[m].y, 12)) { far = m; break; }
        out.push(pts[far]); cx = pts[far].x; cy = pts[far].y; k = far + 1;
      }
      if (out.length) { out[out.length - 1] = { x: x1, y: y1 }; if (!this.walkable(Math.floor(x1 / T), Math.floor(y1 / T))) out[out.length - 1] = pts[pts.length - 1]; }
      return out;
    }
    // Enumerate exposed tile faces; both sides of a corner must be considered independently.
    coverFaces(x, y, range, radius) {
      const faces = [], minX = Math.max(0, Math.floor((x - range - radius) / T));
      const maxX = Math.min(this.w - 1, Math.floor((x + range + radius) / T));
      const minY = Math.max(0, Math.floor((y - range - radius) / T));
      const maxY = Math.min(this.h - 1, Math.floor((y + range + radius) / T));
      for (let ty = minY; ty <= maxY; ty++) for (let tx = minX; tx <= maxX; tx++) {
        const tile = this.P(tx, ty);
        if (!(tile.wall || tile.low) || tile.void || tile.anchor) continue;
        for (const [nx, ny] of COVER_NORMALS) {
          if (!this.walkable(tx + nx, ty + ny)) continue;
          const wx = nx ? (tx + (nx > 0 ? 1 : 0)) * T : HP.clamp(x, tx * T + 4, (tx + 1) * T - 4);
          const wy = ny ? (ty + (ny > 0 ? 1 : 0)) * T : HP.clamp(y, ty * T + 4, (ty + 1) * T - 4);
          const go = { x: wx + nx * (radius + 1), y: wy + ny * (radius + 1) };
          if (Math.hypot(go.x - x, go.y - y) <= range) faces.push({ tx, ty, nx, ny, wx, wy, low: !!tile.low, go });
        }
      }
      return faces;
    }
    sameCoverRun(a, b) {
      if (a.nx !== b.nx || a.ny !== b.ny || (a.nx ? a.tx !== b.tx : a.ty !== b.ty)) return false;
      const dx = Math.sign(b.tx - a.tx), dy = Math.sign(b.ty - a.ty);
      for (let x = a.tx, y = a.ty; x !== b.tx || y !== b.ty; x += dx, y += dy) {
        const tile = this.P(x, y);
        if (!(tile.wall || tile.low) || tile.anchor || !this.walkable(x + a.nx, y + a.ny)) return false;
      }
      return true;
    }
    // nearest wall-adjacent cover spot data for a position: returns {nx,ny,low,wx,wy}
    coverNear(x, y, maxD) {
      const tx0 = Math.floor(x / T), ty0 = Math.floor(y / T); let best = null, bd = maxD;
      for (let ty = ty0 - 2; ty <= ty0 + 2; ty++) for (let tx = tx0 - 2; tx <= tx0 + 2; tx++) {
        const p = this.P(tx, ty); if (!(p.wall || p.low) || p.void || p.anchor) continue;
        const cx = HP.clamp(x, tx * T, tx * T + T), cy = HP.clamp(y, ty * T, ty * T + T);
        const d = Math.hypot(x - cx, y - cy);
        if (d < bd) {
          const ddx = x - cx, ddy = y - cy; let nx = 0, ny = 0;
          if (Math.abs(ddx) > Math.abs(ddy)) nx = Math.sign(ddx) || 1; else ny = Math.sign(ddy) || 1;
          // face must be exposed
          if (!this.walkable(tx + nx, ty + ny)) continue;
          bd = d; best = { nx, ny, low: !!p.low, tx, ty, wx: cx, wy: cy };
        }
      }
      return best;
    }
  }
  // Map keys are drawn in screen-space on all three maps; their shapes carry meaning in low light.
  const linksByMission = new WeakMap();
  const glyphs = Object.fromEntries(Object.entries({
    up: 'M-5 3h2v-3h2v-3h2 M3 3v-7 M1 -2l2 -2 2 2',
    down: 'M-5 -3h2v3h2v3h2 M3 -3v7 M1 2l2 2 2 -2',
    both: 'M-4 0l2 -3 2 3 M0 0l2 3 2 -3',
    passage: 'M-4 0h8 M1 -3l3 3 -3 3',
    objective: 'M0 -4l4 4 -4 4 -4 -4z',
    exit: 'M-1 -4h-3v8h3 M-1 0h6 M2 -3l3 3 -3 3',
    player: 'M4.5 0l-8 3 1.8 -3 -1.8 -3z'
  }).map(([name, path]) => [name, new Path2D(path)]));
  const devicePaths = {
    generator: new Path2D('M-6 -4h12v8H-6z M-3 -6v2 M3 -6v2 M-3 0h6'),
    panel: new Path2D('M-6 3h12 M-4 2v-3a4 4 0 0 1 8 0v3 M0 -7v-1 M-6 -5l-1 -1 M6 -5l1 -1'),
    breaker: new Path2D('M2 -7l-7 8h5l-2 6 7-9H0z'),
    switch: new Path2D('M-2 3v-2a4 4 0 1 1 4 0v2z M-2 6h4'),
  };
  const deviceInk = { panel: '#ff9b83', breaker: '#a9daff', generator: '#a9daff', switch: '#ffdf99' };
  const paper = '#101a23', linkInk = '#cec3ff';
  HP.cartography = {
    devicePaths,
    floorName(m, lv) { return m.levelNames?.[lv] || 'FLOOR ' + (lv + 1); },
    ink(t) {
      return t.wall ? '#637789' : t.glass ? '#6a9ba8' : t.door ? '#ad9369' : t.hedge ? '#354e44' :
        t.water ? '#1b394c' : t.low ? '#435463' : t.outside ? '#182936' : '#253745';
    },
    links(m, lv) {
      let plan = linksByMission.get(m);
      if (!plan || plan.source !== m.links) {
        plan = { source: m.links, floors: [] };
        for (const link of m.links || []) {
          for (const [end, dest] of [[link.a, link.b], [link.b, link.a]]) {
            const points = plan.floors[end.level] ||= [];
            const kind = link.passage || end.level === dest.level ? 'passage' : end.level < dest.level ? 'up' : 'down';
            const same = points.find(q => q.x === end.x && q.y === end.y);
            if (same && same.kind !== kind && same.kind !== 'passage' && kind !== 'passage') same.kind = 'both';
            else if (!same) points.push({ x: end.x, y: end.y, kind });
          }
        }
        linksByMission.set(m, plan);
      }
      return plan.floors[lv] || [];
    },
    legend(root) {
      for (const cv of root.querySelectorAll('canvas[data-map-symbol]')) {
        cv.width = cv.height = 28;
        cv.style.cssText = 'width:14px;height:14px;vertical-align:-3px;margin:0 2px 0 5px';
        this.glyph(cv.getContext('2d'), cv.dataset.mapSymbol, 14, 14, 27);
      }
    },
    glyph(c, kind, x, y, size, angle = 0) {
      const path = glyphs[kind] || devicePaths[kind]; if (!path || !Number.isFinite(x + y)) return;
      const col = kind === 'player' ? '#9af5ce' : kind === 'objective' ? '#ffd276' : kind === 'exit' ? '#85dfaa' : deviceInk[kind] || linkInk;
      c.save(); c.translate(x, y); c.scale(size / 12, size / 12);
      if (devicePaths[kind]) c.scale(.78, .78);
      if (kind === 'player') c.rotate(angle);
      c.lineJoin = 'round'; c.lineCap = 'round';
      if (kind === 'player' || kind === 'objective') {
        c.strokeStyle = paper; c.lineWidth = 2.8; c.stroke(path); c.fillStyle = col; c.fill(path);
      } else {
        c.fillStyle = paper; c.fillRect(-6, -6, 12, 12);
        c.strokeStyle = col; c.lineWidth = 1.6; c.stroke(path);
      }
      c.restore();
    }
  };
  HP.Level = Level;
})();
