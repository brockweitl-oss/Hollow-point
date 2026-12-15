// Renderer: layered world -> lighting -> emissive -> weather -> screen FX
'use strict';
(function () {
  const T = HP.T, G = HP.game, F = HP.fx, Art = HP.sceneArt;
  const HC = 1050, WALLH = 108, LOWH = 34;
  const R = HP.render = { cam: { x: 0, y: 0, zoom: 1 }, w: 0, h: 0, dpr: 1, blend: 0, prevLevel: -1, rain: [], t: 0, bolt: HP.rand(8, 16), inside: 0, quality: HP.load('q', 1) };
  let cv, c, lightC, lc;
  R.init = (canvas) => { cv = canvas; c = cv.getContext('2d', { alpha: false }); lightC = document.createElement('canvas'); lc = lightC.getContext('2d'); R.resize(); for (let i = 0; i < 150; i++) R.rain.push({ x: Math.random(), y: Math.random(), l: HP.rand(.5, 1.3), s: HP.rand(.8, 1.4) }); };
  R.resize = () => {
    const mobile = Math.min(innerWidth, innerHeight) < 600; R.dpr = Math.min(window.devicePixelRatio || 1, R.quality ? (mobile ? 2 : 1.5) : 1); { const q = HP.opt && HP.opt.quality; if (q === 'low') R.dpr = Math.min(R.dpr, 1); else if (q === 'med') R.dpr = Math.min(R.dpr, 1.5); }
    R.w = innerWidth; R.h = innerHeight; cv.width = Math.round(R.w * R.dpr); cv.height = Math.round(R.h * R.dpr); cv.style.width = R.w + 'px'; cv.style.height = R.h + 'px';
    lightC.width = Math.ceil(R.w / 3); lightC.height = Math.ceil(R.h / 3);
    R.baseZoom = HP.clamp(R.h / (11 * T), .45, 1.25); if (R.w / R.h < 1.2) R.baseZoom = HP.clamp(R.w / (9.5 * T), .4, 1.1); R.baseZoom *= 1.13;
    HP.input.layout(R.w, R.h, HP.clamp(Math.min(R.w, R.h) / 400, .8, 1.5));
  };
  HP.screenToWorld = (sx, sy) => ({ x: (sx - R.w / 2) / R.cam.zoom + R.cam.x, y: (sy - R.h / 2) / R.cam.zoom + R.cam.y });
  HP.worldToScreen = (x, y) => ({ x: (x - R.cam.x) * R.cam.zoom + R.w / 2, y: (y - R.cam.y) * R.cam.zoom + R.h / 2 });
  // ---------- static level art (floor canvas + wall canvas) ----------
  // Venue finishes are baked into the floor and wall layers alongside the textures.
  const finishes = {
    brass: { trim: '#b49a65', crown: '#665c49', face: '#39342d' },
    steel: { trim: '#8fa2a5', crown: '#47545b', face: '#252e33' },
    cobalt: { trim: '#668f9f', crown: '#495e66', face: '#283c42' },
    timber: { trim: '#ab8064', crown: '#655448', face: '#382c28' },
  };
  const venues = { gala: 'brass', casino: 'brass', villa: 'brass', club: 'timber', tenement: 'timber', yacht: 'brass', hospital: 'cobalt', grid: 'cobalt' };
  // One flight per marked footprint. Most authored landings use two adjoining S tiles for one link.
  function drawStairs(f, L, flights, finish) {
    const marked = new Map(), openHatches = new Set();
    const links = (G.mission.links || []).filter(k => !k.passage).flatMap(k =>
      [[k.a, k.b], [k.b, k.a]].filter(([a]) => a.level === L.idx).map(([a, b]) => ({ a, up: b.level > a.level, type: k.type })));
    for (const id of flights) {
      const x = (id % L.w + .5) * T, y = (Math.floor(id / L.w) + .5) * T;
      let nearest = null, reach = T * 1.1;
      for (const link of links) {
        const d = Math.hypot(x - link.a.x, y - link.a.y);
        if (d < reach) { nearest = link; reach = d; }
      }
      marked.set(id, nearest);
    }
    for (const id of flights) {
      if (!marked.has(id)) continue;
      const tx = id % L.w, ty = Math.floor(id / L.w), link = marked.get(id), hatch = !!L.P(tx, ty).outside;
      const matches = (x, y) => x < L.w && y < L.h && marked.has(y * L.w + x) && marked.get(y * L.w + x) === link && !!L.P(x, y).outside === hatch;
      let w = 1, h = 1;
      while (matches(tx + w, ty)) w++;
      for (; ty + h < L.h; h++) {
        let complete = true;
        for (let i = 0; i < w; i++) if (!matches(tx + i, ty + h)) complete = false;
        if (!complete) break;
      }
      for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) marked.delete(y * L.w + x);
      if (link && link.type && link.type !== 'stairs') continue; // The tenement draws its own shaft and fire escape fittings.
      const cx = (tx + w / 2) * T, cy = (ty + h / 2) * T;
      // Prefer the long axis. At a wall, give the landing and rail opening to a walkable side.
      const options = [[0, -1], [0, 1], [-1, 0], [1, 0]];
      let best = -Infinity, dir = options[0];
      for (const [dx, dy] of options) {
        const x = dx > 0 ? tx : dx < 0 ? tx + w - 1 : Math.floor(tx + w / 2);
        const y = dy > 0 ? ty : dy < 0 ? ty + h - 1 : Math.floor(ty + h / 2);
        const approach = L.P(x - dx, y - dy), farther = L.P(x - 2 * dx, y - 2 * dy);
        const open = !!approach.floor && !approach.solid;
        const score = (open ? 12 : 0) + (dx ? w : h) * 3 + (farther.floor && !farther.solid ? 1 : 0);
        if (score > best) { best = score; dir = [dx, dy]; }
      }
      const [dx, dy] = dir, angle = Math.atan2(dy, dx), length = (dx ? w : h) * T, breadth = (dx ? h : w) * T;
      const up = !!link?.up, landing = length > T ? 16 : 10;
      f.save(); f.translate(cx, cy); f.rotate(angle); f.translate(-length / 2, -breadth / 2);
      f.fillStyle = hatch ? '#526171' : finish.face; f.fillRect(1, 1, length - 2, breadth - 2);
      f.fillStyle = '#10161c'; f.fillRect(3, 3, length - 6, breadth - 6);
      // The upper entrance looks over a dark well; the lower entrance faces lit risers.
      const end = length - (hatch ? 8 : 5), steps = Math.max(4, Math.round((end - landing) / 10));
      // Progressively foreshorten the run into its well. Each nosing caps a visible vertical face.
      const edgeAt = q => landing + (end - landing) * (1.36 * q - .36 * q * q);
      const insetAt = q => 5 + q * (up ? 2 : 6);
      f.fillStyle = up ? '#45484b' : '#222d37';
      f.fillRect(landing, 4, end - landing, breadth - 8);
      for (let i = 0; i < steps; i++) {
        const t = i / steps, u = (i + 1) / steps, x = edgeAt(t), next = edgeAt(u);
        const inset = insetAt(t), farInset = insetAt(u), face = Math.max(2, (next - x) * .29);
        const shade = up ? 73 + 68 * t : 145 - 90 * t;
        f.fillStyle = 'rgb(' + shade + ' ' + (shade + (hatch ? 8 : 3)) + ' ' + (shade + (hatch ? 12 : 1)) + ')';
        f.beginPath(); f.moveTo(x, inset); f.lineTo(next, farInset);
        f.lineTo(next, breadth - farInset); f.lineTo(x, breadth - inset); f.fill();
        const front = up ? x : next - face;
        f.fillStyle = up ? '#393936' : '#293039'; f.fillRect(front, farInset, face, breadth - 2 * farInset);
        f.fillStyle = up ? '#cfc6af' : 'rgba(223,229,222,' + (.9 - t * .43) + ')';
        f.fillRect(up ? front + face : front - 1.6, farInset, 1.6, breadth - 2 * farInset);
        // Scuff in the centre, grit in the corners. Aligned with each tread instead of the tile grid.
        f.fillStyle = 'rgba(237,224,196,.13)'; f.fillRect(x + face + 1, breadth * .28, Math.max(1, next - x - face - 3), breadth * .42);
      }
      // Landing slab, safety nosing and the hinged perimeter on exposed rooftop hatches.
      f.fillStyle = hatch ? '#586168' : finish.crown; f.fillRect(1, 3, landing - 1, breadth - 6);
      f.fillStyle = '#c4ac72'; f.fillRect(landing - 3, 5, 2, breadth - 10);
      if (hatch) {
        for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) openHatches.add(y * L.w + x);
        f.fillStyle = '#4b5760'; f.fillRect(end, 4, length - end - 2, breadth - 8);
        f.fillStyle = '#a3acac'; f.fillRect(end + 1, 6, 1.5, breadth - 12);
        for (const y of [9, breadth - 12]) { f.fillStyle = '#888f8c'; f.fillRect(end - 2, y, 5, 3); }
      }
      for (const y of [4, breadth - 5]) {
        f.fillStyle = 'rgba(7,12,17,.7)'; f.fillRect(landing + 2, y + (y < 5 ? 3 : -3), end - landing, 3);
        for (const x of [landing + 1, (landing + end) / 2, end - 2]) {
          f.fillStyle = '#293239'; f.fillRect(x - 1, y - 2, 3, 5);
        }
        f.fillStyle = hatch ? '#84959e' : finish.trim; f.fillRect(landing, y - 1, end - landing, 2.6);
        f.fillStyle = '#d6d8cc'; f.fillRect(landing, y - 1, end - landing, .9);
      }
      f.restore();
      // Paint a conventional side-profile stair sign flush with the approach floor.
      // The trip direction stays legible when a horizontal flight is foreshortened at phone zoom.
      if (link) {
        const sx = cx - dx * (length / 2 + 13), sy = cy - dy * (length / 2 + 13);
        const surface = L.at(sx, sy);
        if (surface.floor && !surface.solid && !surface.stairs && !surface.door) {
          f.save(); f.translate(Math.round(sx), Math.round(sy));
          f.fillStyle = '#26363b'; f.fillRect(-11, -9, 22, 18);
          f.strokeStyle = '#819296'; f.lineWidth = 1; f.strokeRect(-10.5, -8.5, 21, 17);
          f.strokeStyle = '#e1d9c2'; f.lineWidth = 1.8; f.lineJoin = 'miter';
          f.beginPath(); f.moveTo(-7, 6); f.lineTo(-3, 6); f.lineTo(-3, 3); f.lineTo(1, 3);
          f.lineTo(1, 0); f.lineTo(5, 0); f.lineTo(5, -3); f.lineTo(8, -3); f.stroke();
          f.beginPath(); f.moveTo(-7, 1); f.lineTo(0, -6);
          if (up) { f.lineTo(-4, -6); f.moveTo(0, -6); f.lineTo(0, -2); }
          else { f.moveTo(-7, -3); f.lineTo(-7, 1); f.lineTo(-3, 1); }
          f.stroke(); f.restore();
        }
      }
      // Battery nosing stays on the first step through a blackout, with the same orientation as the art.
      const lx = cx + dx * (landing - length / 2 - 2), ly = cy + dy * (landing - length / 2 - 2);
      L.waylights.push({ x: lx, y: ly, angle: angle + Math.PI / 2, tile: Math.floor(ly / T) * L.w + Math.floor(lx / T) });
    }
    return openHatches;
  }
  function finishEdges(ctx, L, tx, ty, surface, finish) {
    const soft = surface === 'carpet' || surface === 'felt';
    const formal = soft || surface === 'wood' || surface === 'marble' || surface === 'teak';
    if (!formal && surface !== 'lino' && surface !== 'tile') return;
    const sides = [L.P(tx, ty - 1), L.P(tx + 1, ty), L.P(tx, ty + 1), L.P(tx - 1, ty)];
    for (let i = 0; i < 4; i++) {
      const q = sides[i];
      if (!q.wall && !(formal && q.floor && q.floor !== surface && !q.door && !q.solid && !q.stairs && !q.plat && !q.steps)) continue;
      ctx.save(); ctx.translate((tx + .5) * T, (ty + .5) * T); ctx.rotate(i * Math.PI / 2); ctx.translate(-T / 2, -T / 2);
      ctx.fillStyle = soft ? 'rgba(26,15,19,.65)' : 'rgba(13,20,24,.42)'; ctx.fillRect(0, 0, T, formal ? 8 : 6);
      ctx.globalAlpha = soft ? .68 : .58; ctx.fillStyle = finish.trim; ctx.fillRect(0, formal ? 7 : 5, T, 1.5);
      if (soft) { ctx.fillRect(0, 11, T, 1); for (let k = 4; k < T; k += 8) ctx.fillRect(k, 3, 3, 1); }
      ctx.restore();
    }
  }
  function coverTop(ctx, x, y, texture, finish) {
    ctx.fillStyle = texture; ctx.fillRect(x, y, T, T);
    ctx.fillStyle = finish.face; ctx.globalAlpha = .72; ctx.fillRect(x, y, T, T); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(5,9,12,.75)'; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, T - 6, T - 6);
    ctx.fillStyle = finish.trim; ctx.globalAlpha = .7; ctx.fillRect(x + 4, y + 4, T - 8, 1.5);
    ctx.fillRect(x + 4, y + 5, 1, T - 10);
    for (const dx of [6, T - 8]) for (const dy of [7, T - 9]) ctx.fillRect(x + dx, y + dy, 2, 2);
    ctx.globalAlpha = 1;
  }
  function paintExitMarkings(ctx, L) {
    let cx = 0, cy = 0, count = 0;
    for (let i = 0; i < L.t.length; i++) {
      const ch = L.t[i];
      if (!HP.TILE[ch].exfil) continue;
      const tx = i % L.w, ty = Math.floor(i / L.w), x = tx * T, y = ty * T;
      if (ch === 'X') {
        cx += x + T / 2; cy += y + T / 2; count++; continue;
      }
      // Street and quay exits have a threshold channel with inset reflectors.
      // Adjacent gate tiles share the channel, including north/south gates.
      const vertical = L.P(tx, ty - 1).exfil || L.P(tx, ty + 1).exfil;
      ctx.save(); ctx.translate(x + T / 2, y + T / 2); if (vertical) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#373b3c'; ctx.fillRect(-T / 2, -7, T, 14);
      ctx.fillStyle = '#151a1c'; for (let u = -23; u < 24; u += 6) ctx.fillRect(u, -4, 3, 8);
      ctx.fillStyle = '#918574'; ctx.fillRect(-T / 2, -8, T, 2);
      ctx.fillStyle = '#c7b383'; ctx.fillRect(-11, 7, 22, 3); ctx.restore();
    }
    if (!count) return;
    cx /= count; cy /= count;
    ctx.save(); ctx.translate(cx, cy); ctx.strokeStyle = '#bec1a6'; ctx.globalAlpha = .78;
    ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, T * 2.2, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-30, -44); ctx.lineTo(-30, 44); ctx.moveTo(30, -44); ctx.lineTo(30, 44); ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.stroke(); ctx.restore();
  }

  function paintEquipmentBay(ctx, L, p) {
    const exhibit = /^(statue|sculpture|fountain|gpiano|roulette|cardtable)$/.test(p.key);
    const clinical = /^(hbed|optable|slab)$/.test(p.key);
    const plant = /^(engine|generator|container_ups|container_crac)$/.test(p.key);
    if (!(exhibit || clinical || plant)) return;
    // Only the item's footprint and bare floor can receive its surround. A bay
    // next to stairs, glass or another piece of furniture stops at that edge.
    ctx.save(); ctx.beginPath();
    ctx.rect(p.tx * T, p.ty * T, p.w * T, p.h * T);
    for (let ty = p.ty - 1; ty <= p.ty + p.h; ty++) for (let tx = p.tx - 1; tx <= p.tx + p.w; tx++) {
      const tile = L.P(tx, ty);
      if (tile.floor && !tile.solid && !tile.stairs && !tile.steps && !tile.door && !tile.elevator && !tile.exfil && !tile.plat && !tile.water) ctx.rect(tx * T, ty * T, T, T);
    }
    ctx.clip(); ctx.translate((p.tx + p.w / 2) * T, (p.ty + p.h / 2) * T);
    if (p.w < p.h) ctx.rotate(Math.PI / 2);
    const w = Math.max(p.w, p.h) * T, h = Math.min(p.w, p.h) * T;
    if (exhibit) {
      const a = w / 2 + 24, b = h / 2 + 20;
      // Woven octagonal surround with a double brass keyline and corner motifs.
      const border = new Path2D(); border.moveTo(-a + 14, -b); border.lineTo(a - 14, -b); border.lineTo(a, -b + 14);
      border.lineTo(a, b - 14); border.lineTo(a - 14, b); border.lineTo(-a + 14, b); border.lineTo(-a, b - 14); border.lineTo(-a, -b + 14); border.closePath();
      const gaming = p.key === 'roulette' || p.key === 'cardtable';
      ctx.fillStyle = gaming ? '#433037' : '#46403b'; ctx.fill(border);
      ctx.strokeStyle = '#a38b64'; ctx.lineWidth = 2.5; ctx.stroke(border);
      ctx.save(); ctx.scale((a - 5) / a, (b - 5) / b); ctx.strokeStyle = '#766b57'; ctx.lineWidth = 1; ctx.stroke(border); ctx.restore();
      for (const sign of [-1, 1]) {
        ctx.save(); ctx.translate(0, sign * (b - 7)); ctx.scale(1.8, 1); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#b39c70'; ctx.fillRect(-2.7, -2.7, 5.4, 5.4); ctx.restore();
      }
    } else if (clinical) {
      const x = -w / 2 - 13, y = -h / 2 - 13;
      ctx.fillStyle = 'rgba(84,133,126,.44)'; ctx.fillRect(x, y, w + 26, h + 26);
      ctx.strokeStyle = 'rgba(168,196,181,.78)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w + 26, h + 26);
      // Flush headwall service strip and a ribbed foot-end wheel stop marking.
      ctx.fillStyle = '#647f7c'; ctx.fillRect(x + 3, -h / 2, 5, h);
      ctx.fillStyle = '#b5beb0'; for (let j = -h / 2 + 4; j < h / 2; j += 9) ctx.fillRect(-x - 8, j, 4, 4);
    } else {
      const x = -w / 2 - 12, y = -h / 2 - 13;
      ctx.fillStyle = '#434744'; ctx.fillRect(x, y, w + 24, h + 26);
      ctx.strokeStyle = '#73766c'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w + 24, h + 26);
      ctx.fillStyle = '#242b2d'; ctx.fillRect(x + 3, y + 3, w + 18, 7);
      for (let j = x + 6; j < -x - 8; j += 13) {
        ctx.fillStyle = '#a58c51'; ctx.beginPath(); ctx.moveTo(j, y + 3); ctx.lineTo(j + 7, y + 3); ctx.lineTo(j + 3, y + 10); ctx.lineTo(j - 4, y + 10); ctx.fill();
      }
      ctx.fillStyle = '#242b2d'; for (let j = x + 5; j < -x - 5; j += 6) ctx.fillRect(j, -y - 8, 3, 5);
    }
    ctx.restore();
  }
  function pattern(ctx, name) { const im = HP.assets.img['t_' + name]; if (!im || !im.width) return '#222'; const p = ctx.createPattern(im, 'repeat'); const s = (T * 5) / im.width; if (p.setTransform) p.setTransform(new DOMMatrix().scale(s)); return p; }
  R.buildLevel = (L) => {
    const mk = () => { const k = document.createElement('canvas'); k.width = L.pw; k.height = L.ph; return k; };
    L.floorC = L.floorC || mk(); L.wallC = L.wallC || mk(); L.lowC = L.lowC || mk(); const f = L.floorC.getContext('2d',{willReadFrequently:true}), w = L.wallC.getContext('2d',{willReadFrequently:true}), lw = L.lowC.getContext('2d',{willReadFrequently:true}); f.clearRect(0, 0, L.pw, L.ph); w.clearRect(0, 0, L.pw, L.ph); lw.clearRect(0, 0, L.pw, L.ph);
    const fl = {}; for (const n of ['wood', 'concrete', 'marble', 'carpet', 'roof', 'wall', 'asphalt', 'grass', 'tile', 'dance', 'hedge', 'water'].concat(HP.FLOORS || [])) fl[n] = pattern(f, n);
    const hs = (a, b, k) => { let h = (a * 374761393 + b * 668265263 + k * 2246822519 + L.idx * 97) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }; L.puddles = []; L.water = []; L.waylights = [];
    const finish = finishes[venues[G.mission.id] || 'steel'];
    const stairTiles = [];
    const propAt = new Set(); for (const p of L.props) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) propAt.add((p.ty + y) * L.w + p.tx + x);
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const ch = L.get(tx, ty), p = HP.TILE[ch]; if (p.void) continue; const x = tx * T, y = ty * T;
      let floor = p.floor; if (!floor) { // floor under cover/glass: take a neighbour's
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const q = L.P(tx + dx, ty + dy); if (q.floor && !q.plat) { floor = q.floor; break; } }
        if (!floor && propAt.has(ty * L.w + tx)) {
          for (let reach = 2; reach <= 4 && !floor; reach++) for (const [dx, dy] of [[0, reach], [0, -reach], [-reach, 0], [reach, 0]]) {
            const q = L.P(tx + dx, ty + dy); if (q.floor && !q.plat) { floor = q.floor; break; }
          }
        }
        floor = floor || 'concrete'; }
      if (p.water) { f.fillStyle = fl.water; f.fillRect(x, y, T, T); f.fillStyle = 'rgba(190,200,205,.5)'; if (!L.P(tx, ty - 1).water) f.fillRect(x, y, T, 5); if (!L.P(tx, ty + 1).water) f.fillRect(x, y + T - 5, T, 5); if (!L.P(tx - 1, ty).water) f.fillRect(x, y, 5, T); if (!L.P(tx + 1, ty).water) f.fillRect(x + T - 5, y, 5, T); L.water.push(x, y); continue; }
      if (p.hedge) floor = 'grass';
      if (!p.wall || propAt.has(ty * L.w + tx)) { f.fillStyle = fl[floor]; f.fillRect(x, y, T, T); if (p.outside && floor !== 'grass') { f.fillStyle = 'rgba(20,34,52,.28)'; f.fillRect(x, y, T, T); } }
      if (p.plat || p.steps) { f.fillStyle = 'rgba(255,240,210,.07)'; f.fillRect(x, y, T, T); }
      if (p.steps) {
        // Shallow dais steps meet the raised surface along its full width.
        const face = [[0,1], [-1,0], [0,-1], [1,0]].find(([dx,dy]) => L.P(tx + dx, ty + dy).plat) || [0,1];
        f.save(); f.translate(x + T / 2, y + T / 2); f.rotate(Math.atan2(face[1], face[0]) - Math.PI / 2);
        for (let i = 0; i < 3; i++) {
          const edge = -T / 2 + i * 16;
          f.fillStyle = 'rgba(14,17,21,.62)'; f.fillRect(-T / 2, edge, T, 4);
          f.fillStyle = 'rgba(234,224,201,.65)'; f.fillRect(-T / 2, edge + 4, T, 2);
        }
        f.restore();
      }
      if (p.stairs) stairTiles.push(ty * L.w + tx);
      // Corner lights outline the entire landing field.
      const padCorner = ch==='X' && (!L.P(tx-1,ty).exfil || !L.P(tx+1,ty).exfil) &&
                        (!L.P(tx,ty-1).exfil || !L.P(tx,ty+1).exfil);
      if ((p.exfil && (ch !== 'X' || padCorner)) || p.elevator) {
        // A little battery-backed fitting and non-slip edge mark the threshold even during a blackout.
        const sx = x + 9, sy = y + T - 7;
        f.fillStyle = '#0d1517'; f.fillRect(sx - 3, sy - 3, 18, 7);
        f.fillStyle = '#9ca990'; f.fillRect(sx, sy, 11, 2);
        L.waylights.push({ x: sx + 5, y: sy + 1, tile: ty * L.w + tx, exit: !!p.exfil });
      }
      if (p.elevator) { f.fillStyle = '#16181d'; f.fillRect(x, y, T, T); f.fillStyle = '#3a3f48'; f.fillRect(x + T / 2 - 1, y, 2, T); f.fillStyle = 'rgba(255,170,60,.5)'; f.fillRect(x + 4, y + T - 5, T - 8, 2); }
      if (p.exfil) { f.fillStyle = 'rgba(255,150,50,.05)'; f.fillRect(x, y, T, T); }
    }
    // surface detail: every tile gets a little history. grime, cracks, standing water, worn paint at the doors
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const p = L.P(tx, ty); if (!p.floor || p.stairs || p.elevator) continue; const x = tx * T, y = ty * T, fk = p.floor, r1 = hs(tx, ty, 1), r2 = hs(tx, ty, 2), r3 = hs(tx, ty, 3), hard = fk === 'concrete' || fk === 'asphalt' || fk === 'roof';
      if (r1 < .3 && fk !== 'dance') { const gx = x + r2 * T, gy = y + r3 * T, gr = 16 + r1 * 150, g = f.createRadialGradient(gx, gy, 0, gx, gy, gr); g.addColorStop(0, `rgba(0,0,0,${fk === 'grass' ? .22 : .16})`); g.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = g; f.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); }
      if (r2 > .9 && fk !== 'dance' && fk !== 'grass') { const gx = x + r1 * 3 * T, gy = y + r3 * T, gr = 14 + r3 * 30, g = f.createRadialGradient(gx, gy, 0, gx, gy, gr); g.addColorStop(0, 'rgba(255,250,235,.06)'); g.addColorStop(1, 'rgba(255,250,235,0)'); f.fillStyle = g; f.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); }
      if (hard && r3 < .07) { f.strokeStyle = 'rgba(0,0,0,.42)'; f.lineWidth = 1; f.beginPath(); let cx = x + r1 * 3 * T % T, cy = y + r2 * T, a = r1 * 40; f.moveTo(cx, cy); for (let i = 0; i < 6; i++) { a += (hs(tx, ty, 10 + i) - .5) * 1.5; cx += Math.cos(a) * 9; cy += Math.sin(a) * 9; f.lineTo(cx, cy); } f.stroke(); }
      if (hard && p.outside && G.mission.rain && r2 < .12) {
        const rw = 14 + (r3 * 300) % 20;
        Art.puddle(f, L, x + T/2, y + T/2, rw, rw * (.36 + r1*.35), r3 * 6);
      }
      if (hard && p.outside && r1 > .99 && !p.exfil && !L.P(tx,ty-1).door && hs(tx,ty-1,1)<=.99 &&
          ![L.P(tx-1,ty), L.P(tx+1,ty), L.P(tx,ty-1), L.P(tx,ty+1)].some(n => n.wall || n.low))
        Art.drain(f,x+T/2,y+T/2);
      if (p.outside && r3 > .8) { f.fillStyle = fk === 'grass' ? 'rgba(120,150,80,.3)' : 'rgba(150,140,120,.22)'; for (let i = 0; i < 3; i++) f.fillRect(x + hs(tx, ty, 20 + i) * T, y + hs(tx, ty, 30 + i) * T, 2, 1.4); }
      if (!p.door && !p.plat && !p.steps) finishEdges(f, L, tx, ty, fk, finish);
      // Access plate seams and concrete expansion cuts repeat at construction scale.
      if (fk === 'metal' || (fk === 'concrete' && !p.door && !p.exfil)) {
        const plate = fk === 'metal', spacing = plate ? 2 : 4;
        f.fillStyle = plate ? 'rgba(8,16,20,.55)' : 'rgba(14,17,18,.23)';
        if (tx % spacing === 0) f.fillRect(x, y, 1.5, T);
        if (ty % spacing === 0) f.fillRect(x, y, T, 1.5);
        if (plate && tx % spacing === 0 && ty % spacing === 0) {
          f.fillStyle = '#828783'; f.fillRect(x + 4, y + 4, 2, 2); f.fillStyle = '#272d30'; f.fillRect(x + 4, y + 5, 2, 1);
        }
      }
      if (p.door) { const horiz = !L.walkable(tx - 1, ty) || !L.walkable(tx + 1, ty); f.fillStyle = 'rgba(190,180,150,.2)'; if (horiz) f.fillRect(x, y + T / 2 - 9, T, 18); else f.fillRect(x + T / 2 - 9, y, 18, T);
        for (const [dx, dy] of horiz ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]) { const q = L.P(tx + dx, ty + dy); if (!q.floor || !(q.floor === 'concrete' || q.floor === 'asphalt')) continue; f.save(); f.beginPath(); f.rect((tx + dx) * T + (dx > 0 ? 0 : dx < 0 ? T - 10 : 0), (ty + dy) * T + (dy > 0 ? 0 : dy < 0 ? T - 10 : 0), dx ? 10 : T, dy ? 10 : T); f.clip(); f.strokeStyle = 'rgba(225,185,60,.36)'; f.lineWidth = 5; for (let i = -T; i < T * 2; i += 14) { f.beginPath(); f.moveTo((tx + dx) * T + i, (ty + dy) * T); f.lineTo((tx + dx) * T + i + T, (ty + dy) * T + T); f.stroke(); } f.restore(); } }
    }
    Art.bake(L,f,hs,propAt);
    paintExitMarkings(f, L);
    for (const prop of L.props) paintEquipmentBay(f, L, prop);
    const openHatches = drawStairs(f, L, stairTiles, finish);
    // contact shadows: darken floor next to anything tall (ambient occlusion)
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const p = L.P(tx, ty); if (!(p.wall || p.low || p.glass || p.plat || p.hedge) || propAt.has(ty * L.w + tx)) continue; const x = tx * T, y = ty * T; const hgt = p.wall || p.hedge ? 26 : p.plat ? 12 : 14;
      const sh = (dx, dy, x0, y0, x1, y1) => { const q = L.P(tx + dx, ty + dy); if (q.wall || q.void || q.water || (p.hedge && q.hedge) || (p.plat && q.plat) || (p.low && q.low)) return; const g = f.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(0,0,0,${p.wall || p.hedge ? .6 : .45})`); g.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = g; f.fillRect(Math.min(x0, x1), Math.min(y0, y1), dx ? hgt : T, dy ? hgt : T); };
      sh(0, 1, x, y + T, x, y + T + hgt); sh(1, 0, x + T, y, x + T + hgt, y); sh(0, -1, x, y, x, y - hgt * .5); sh(-1, 0, x, y, x - hgt * .5, y);
    }
    // decor (non blocking) + props (shadow, then sprite)
    const drawProp = (ctx, key, cx, cy, pw, ph, rot) => {
      const im = HP.assets.img['p_' + key], m = HP.manifest['p_' + key]; if (!im || !im.width) { ctx.fillStyle = '#2a2d33'; ctx.fillRect(cx - pw / 2 + 3, cy - ph / 2 + 3, pw - 6, ph - 6); return; }
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0); const vert = (pw < ph) !== (m.w < m.h); if (vert) ctx.rotate(Math.PI / 2); const bw = vert ? ph : pw, bh = vert ? pw : ph; const s = Math.min(bw / m.w, bh / m.h) * 1.04;
      ctx.fillStyle = 'rgba(4,6,9,.32)'; ctx.beginPath();
      ctx.ellipse(2, 4, m.w * s * .43, m.h * s * .42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 9; ctx.shadowOffsetX = 5; ctx.shadowOffsetY = 7; ctx.drawImage(im, -m.w * s / 2, -m.h * s / 2, m.w * s, m.h * s); ctx.restore();
    };
    for (const d of G.decor) if (d[0] === L.idx) { const m = HP.manifest['p_' + d[1]]; if (m) drawProp(f, d[1], d[2] * T, d[3] * T, m.w * .42, m.h * .42, 0); }
    // generic low cover blocks (no prop art)
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const p = L.P(tx, ty), x = tx * T, y = ty * T; if (p.low && !p.anchor && !p.broken && !propAt.has(ty * L.w + tx)) { coverTop(lw, x, y, fl.wall, finish); }
      if (p.anchor) { lw.fillStyle = fl.wall; lw.fillRect(x, y, T, T); lw.fillStyle = 'rgba(0,0,0,.25)'; lw.fillRect(x, y, T, T); drawProp(lw, 'anchor', x + T / 2, y + T / 2, T * 1.3, T * .8, 0); }
    }
    for (const p of L.props) {
      if (p.key === 'hatch' && openHatches.has(p.ty * L.w + p.tx)) continue; // The hinged lid is drawn standing open at the far end.
      drawProp(p.key.indexOf('container') === 0 ? w : lw, p.key, (p.tx + p.w / 2) * T, (p.ty + p.h / 2) * T, p.w * T, p.h * T, p.rot);
    }
    // walls: textured tops with a bevel; glass panes
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const p = L.P(tx, ty), x = tx * T, y = ty * T;
      if (p.hedge) { w.fillStyle = fl.hedge; w.fillRect(x, y, T, T); w.fillStyle = 'rgba(160,220,140,.08)'; if (!L.P(tx, ty - 1).hedge) w.fillRect(x, y, T, 4); if (!L.P(tx - 1, ty).hedge) w.fillRect(x, y, 4, T); w.fillStyle = 'rgba(0,0,0,.45)'; if (!L.P(tx, ty + 1).hedge) w.fillRect(x, y + T - 5, T, 5); if (!L.P(tx + 1, ty).hedge) w.fillRect(x + T - 5, y, 5, T); }
      if (p.wall && !propAt.has(ty * L.w + tx)) { w.fillStyle = fl.wall; w.fillRect(x, y, T, T); w.fillStyle = `rgba(0,0,0,${.36 + hs(tx, ty, 5) * .14})`; w.fillRect(x, y, T, T); w.fillStyle = 'rgba(0,0,0,.3)'; if (hs(tx, ty, 6) < .5) w.fillRect(x, y + T - 1, T, 1); else w.fillRect(x + T - 1, y, 1, T);
        // A continuous fascia makes exposed wall faces read above nearby cover.
        w.fillStyle = finish.crown;
        if (!L.P(tx, ty - 1).wall) w.fillRect(x, y, T, 7); if (!L.P(tx - 1, ty).wall) w.fillRect(x, y, 6, T);
        if (!L.P(tx, ty + 1).wall) w.fillRect(x, y + T - 7, T, 7); if (!L.P(tx + 1, ty).wall) w.fillRect(x + T - 6, y, 6, T);
        w.fillStyle = 'rgba(232,226,206,.23)'; if (!L.P(tx, ty - 1).wall) w.fillRect(x, y, T, 3); if (!L.P(tx - 1, ty).wall) w.fillRect(x, y, 3, T); w.fillStyle = 'rgba(0,0,0,.55)'; if (!L.P(tx, ty + 1).wall) w.fillRect(x, y + T - 4, T, 4); if (!L.P(tx + 1, ty).wall) w.fillRect(x + T - 4, y, 4, T); }
      if (p.glass || p.broken) {
        const horiz = L.P(tx - 1, ty).glass || L.P(tx + 1, ty).glass || L.P(tx - 1, ty).wall || L.P(tx + 1, ty).wall || L.P(tx - 1, ty).broken || L.P(tx + 1, ty).broken || L.P(tx - 1, ty).door || L.P(tx + 1, ty).door;
        f.fillStyle = '#0c0e12'; if (horiz) f.fillRect(x, y + T / 2 - 5, T, 10); else f.fillRect(x + T / 2 - 5, y, 10, T);
        if (p.glass) {
          // Paired safety decals distinguish intact panes from an open frame on a dim screen.
          f.save(); f.translate(x + T / 2, y + T / 2); if (!horiz) f.rotate(Math.PI / 2);
          f.strokeStyle = 'rgba(202,227,232,.72)'; f.lineWidth = 1.6; f.beginPath();
          for (const dx of [-6, 0]) { f.moveTo(dx - 2, 3); f.lineTo(dx + 2, -3); }
          f.stroke(); f.restore();
          f.fillStyle = 'rgba(150,200,235,.3)'; if (horiz) f.fillRect(x, y + T / 2 - 3, T, 6); else f.fillRect(x + T / 2 - 3, y, 6, T); f.fillStyle = 'rgba(220,240,255,.5)'; if (horiz) f.fillRect(x + 6, y + T / 2 - 1, T * .4, 1.5); else f.fillRect(x + T / 2 - 1, y + 6, 1.5, T * .4); f.fillStyle = '#1b1e24'; if (horiz) f.fillRect(x - 1, y + T / 2 - 6, 3, 12); else f.fillRect(x + T / 2 - 6, y - 1, 12, 3); }
        else { f.fillStyle = 'rgba(170,215,240,.5)'; for (let i = 0; i < 5; i++) { if (horiz) f.fillRect(x + i * 10 + 2, y + T / 2 - 4 + (i % 2) * 5, 4, 3); else f.fillRect(x + T / 2 - 4 + (i % 2) * 5, y + i * 10 + 2, 3, 4); } }
      }
    }
    const side = (src, name, a) => { const k = L[name] = L[name] || document.createElement('canvas'); k.width = Math.ceil(L.pw / 2); k.height = Math.ceil(L.ph / 2); const x = k.getContext('2d'); x.clearRect(0, 0, k.width, k.height); x.drawImage(src, 0, 0, k.width, k.height); x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(5,6,9,${a})`; x.fillRect(0, 0, k.width, k.height); x.globalCompositeOperation = 'source-over'; };
    Art.wall(L,w,lw,finish);
    side(L.wallC, 'wallS', .7); side(L.lowC, 'lowS', .5);
    // tiny map for the HUD
    L.mini = L.mini || document.createElement('canvas'); L.mini.width = L.w * 3; L.mini.height = L.h * 3; const m = L.mini.getContext('2d'); m.clearRect(0, 0, L.mini.width, L.mini.height);
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { const p = L.P(tx, ty); if (p.void) continue; m.fillStyle = p.wall ? 'rgba(210,220,235,.9)' : p.hedge ? 'rgba(90,140,90,.8)' : p.water ? 'rgba(60,130,160,.7)' : p.glass ? 'rgba(120,190,230,.8)' : p.low ? 'rgba(150,160,175,.55)' : p.exfil ? 'rgba(255,170,70,.45)' : p.outside ? 'rgba(60,72,90,.5)' : 'rgba(40,46,56,.7)'; m.fillRect(tx * 3, ty * 3, 3, 3); }
    L.dirty = false;
  };
  // Keep the two most recently visited raster sets for the stair transition.
  // Level tiles, changed props, independent decals and the small map stay intact.
  let visit=0;
  const layers=['floorC','wallC','lowC','wallS','lowS'];
  R.releaseFloor = L=>{
    for(const key of layers)if(L[key]){L[key].width=0;L[key]=null;}
  };
  R.ensureLevel = L => {
    L.lastDraw=++visit;
    if(!L.floorC&&G.levels.includes(L)){
      const built=G.levels.filter(q=>q.floorC&&q!==L);
      if(built.length>=2){
        const candidates=built.filter(q=>q!==G.levels[G.player?.level]);
        const oldest=candidates.sort((a,b)=>(a.lastDraw||0)-(b.lastDraw||0))[0];
        if(oldest)R.releaseFloor(oldest);
      }
    }
    if (L.dirty || !L.floorC) R.buildLevel(L);
    return L;
  };
  // Draw in CSS pixels after world effects. Only the projectile spread scales with distance and zoom.
  function drawTouchSight(c, p, zoom, ox, oy) {
    const target = p.touchTarget;
    const locked = !!target && !target.dead && target.level === p.level;
    const origin = p.shotOrigin(locked && target);
    const along = locked ? (target.x - origin.x) * Math.cos(p.ang) + (target.y - origin.y) * Math.sin(p.ang) : 105;
    const distance = Math.max(4, along) * zoom;
    const angles = HP.gunfeel.sightAngles(p, p.w);
    c.save();
    c.translate(origin.x * zoom + ox, origin.y * zoom + oy);
    c.rotate(p.ang);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    for (const side of [-1, 1]) {
      const angle = side < 0 ? angles.left : angles.right;
      const x = Math.cos(angle) * distance, y = Math.sin(angle) * distance;
      if (locked) {
        // Inward chevrons point to the actual edges of the shot pattern.
        c.moveTo(x - 4.5, y + side * 8); c.lineTo(x, y); c.lineTo(x + 4.5, y + side * 8);
      } else {
        c.moveTo(x - 5, y + side * 7); c.lineTo(x, y + side * 7); c.lineTo(x, y);
      }
    }
    if (distance > 45) {
      c.moveTo(distance - 18, 0); c.lineTo(distance - 11, 0);
    }
    c.strokeStyle = '#101419'; c.lineWidth = 5; c.stroke();
    c.strokeStyle = locked ? '#ffdb89' : '#f3fbff'; c.lineWidth = 2.25; c.stroke();
    c.beginPath(); c.arc(distance, 0, 1.8, 0, HP.TAU);
    c.strokeStyle = '#101419'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff'; c.fill();
    c.restore();
  }
  // ---------- frame ----------
  function visPoly(L, x, y, ang, half, range, n, lowAsWall) { const pts = [[x, y]]; for (let i = 0; i <= n; i++) { const a = ang - half + (2 * half) * i / n; const d = L.ray(x, y, a, range, (tx, ty) => L.blocksSight(tx, ty, false)); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); } return pts; }
  // Read travel after collision has resolved. Several passes draw the same actor
  // (floor, silhouette, rim), so they must all consume the same sample.
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  R.stepMotion = (actor, L) => {
    const an = actor.an, t = G.time, hero = actor === G.player;
    if (!an) return;
    const gait = an.gait || 0;
    const free = hero ? actor.state === 'normal' && !actor.drag && !actor.hostage &&
      !actor.cover && actor.stance !== 'prone' && !actor.hidden : !actor.dead &&
      !actor.held && !actor.grabbed && !actor.gdSurr && !actor.clip && !(actor.stag > 0);
    if (!free) { an.balance = null; return; }
    const b = an.balance, dt = b && t-b.t;
    if (!b || b.level !== actor.level || dt < 0 || dt > .1 ||
        Math.hypot(actor.x-b.x,actor.y-b.y) > 36) {
      an.balance = { x:actor.x, y:actor.y, t, level:actor.level, gait,
        seed:hero ? 0 : (actor.x+actor.y*1.33)*.01, feet:actor.ang, pivot:false,
        dx:0, dy:0, yaw:0, vx:0, vy:0, effort:0, idle:0, wet:0 };
      return;
    }
    if (!dt) return;
    const dx = actor.x-b.x, dy = actor.y-b.y;
    const speed = Math.min(360, Math.hypot(dx,dy)/dt);
    const moving = speed > (hero ? 2 : 18);
    const angle = actor.ang, cos = Math.cos(angle), sin = Math.sin(angle);
    // Let the planted feet hold through small glances. For larger rotations
    // the pelvis catches up in a single pivot under the turning shoulders.
    const gap = HP.angDiff(b.feet,angle);
    if (moving) { b.feet=angle; b.pivot=false; }
    else {
      if (Math.abs(gap) > .48) b.pivot=true;
      if (b.pivot) {
        b.feet = angle - HP.clamp(gap,-.85,.85)*Math.exp(-dt*16);
        if (Math.abs(gap)<.04) { b.feet=angle; b.pivot=false; }
      }
    }
    const effort = HP.clamp(speed/240,0,1);
    const travel = Math.atan2(dy,dx);
    const vx = effort*Math.cos(travel), vy = effort*Math.sin(travel);
    const settle = -Math.expm1(-dt*12);
    b.vx += (vx-b.vx)*settle; b.vy += (vy-b.vy)*settle;
    b.effort += (effort-b.effort)*(-Math.expm1(-dt*(effort>b.effort?6:1.8)));
    b.idle += ((moving?0:1)-b.idle)*settle;
    const wave = Math.sin(t*2.05+b.seed);
    const breath = b.idle * (.7*wave + .35*Math.sin(t*4.1+b.seed) + b.effort*Math.sin(t*6.1));
    const weight = Math.sin(gait*HP.TAU);
    const hurt = hero && actor.hp < actor.maxHp*.35;
    const load = hero && G.stats?.fieldKit==='anchor' ? .68 : hero && G.stats?.fieldKit==='runner' ? 1.18 : 1;
    const lift = (1-Math.cos(gait*HP.TAU*2))*.65*effort*load + (hurt ? Math.max(0,weight)*effort*1.7 : 0);
    const land = hero ? (an.land || 0) : 0;
    const strength = reducedMotion.matches ? .28 : 1;
    // Follow-through on braking, compression on landing and a subtle inward
    // bank on corners. Only the upper rig moves relative to the planted foot.
    // A planted half-step settles the shoulders after a stop. Favor the healthy side at low health.
    const decel=Math.max(0,(b.lastSpeed||0)-speed);
    b.lastSpeed=speed;
    b.brace=HP.clamp((b.brace||0)*Math.exp(-dt*10)+decel/250,0,1);
    const shift=hero&&hurt?Math.max(0,weight)*effort*1.55:0;
    const settleStep=(hero?1.6:1)*b.brace*(2-load);
    b.dx = strength*(-sin*shift+cos*settleStep+1.8*b.vx + (b.vx-vx)*1.15 + cos*(breath+land));
    b.dy = strength*(cos*shift+sin*settleStep+1.8*b.vy + (b.vy-vy)*1.15 + sin*(breath+land) - lift - breath*.48 + land*1.4);
    b.yaw = strength*(HP.clamp(b.vx*vy-b.vy*vx,-.6,.6)*.23 +
      weight*effort*(hero ? .08*load : .023) + (hurt ? .06*effort : 0) + b.idle*.033*Math.sin(t*1.39+b.seed));

    if (hero && moving && Math.floor(gait*2)!==Math.floor(b.gait*2)) {
      // Each sole leaves a temporary wet impression, fading within a few
      // strides after coming indoors. Never mark a hidden actor's route.
      const wet = G.mission.rain && L.at(actor.x,actor.y).outside;
      b.wet = wet ? 1 : b.wet*.58;
      if (b.wet>.12) {
        const side = gait<.5 ? 6 : -6;
        const x=actor.x-Math.sin(travel)*side, y=actor.y+Math.cos(travel)*side;
        if (!L.at(x,y).solid) {
          const prints = L.soleMarks || (L.soleMarks=[]);
          if (prints.length===22) prints.shift();
          prints.push({ x,y,t,wet:!!wet, amount:b.wet, angle:travel+side*.019, force:effort });
        }
      }
    }
    b.t=t; b.x=actor.x; b.y=actor.y; b.gait=gait;
  };
  function drawSoles(c,L) {
    const prints=L.soleMarks;
    if (!prints?.length) return;
    while (prints.length && G.time-prints[0].t>2.6) prints.shift();
    c.save();
    for (const q of prints) {
      const age=G.time-q.t, fade=q.amount*(1-age/2.6);
      c.save(); c.translate(q.x,q.y);
      if (q.wet && age<.45 && R.quality && !reducedMotion.matches) {
        const k=age/.45, r=4+(11+10*q.force)*HP.ease.outQuad(k);
        c.strokeStyle='rgba(182,220,244,'+(.58*(1-k))+')'; c.lineWidth=1.2;
        c.beginPath(); c.ellipse(0,0,r,r*.76,0,.6,3.5); c.stroke();
        c.beginPath(); c.ellipse(0,0,r*.84,r*.62,0,3.8,6.3); c.stroke();
      }
      c.rotate(q.angle);
      c.fillStyle='rgba(3,13,19,'+(.63*fade)+')';
      c.beginPath(); c.ellipse(2,0,4.6,3.3,0,0,HP.TAU); c.fill();
      c.fillRect(-6,-2.6,3,5.2);
      c.fillStyle='rgba(158,203,215,'+(.6*fade)+')';
      for (const x of [-5,0,2,4]) c.fillRect(x,-2.3,1,4.6);
      c.restore();
    }
    c.restore();
  }
  R.frame = (dt, rdt) => {
    const p = G.player, cam = R.cam; R.t += rdt; const L = G.levels[p.level];
    R.ensureLevel(L);
    if (R.prevLevel !== p.level) { if (R.prevLevel >= 0) { R.blend = 1; R.blendLevel = R.prevLevel; } R.prevLevel = p.level; }
    R.blend = Math.max(0, R.blend - rdt * 2.2);
    // camera: leads toward the fight (staging), eased follow
    const tg = p.target; let lx = Math.cos(p.ang) * 46, ly = Math.sin(p.ang) * 46; if (tg && !tg.dead && !HP.input.touchAimMode) { lx = (tg.x - p.x) * .3; ly = (tg.y - p.y) * .3; }
    // Blend the view toward travel while running. Manual camera input always takes precedence.
    if (!reducedMotion.matches && !tg && !p.cover && p.sprinting && p.state==='normal' && !p.firing) {
      const amount=HP.clamp(((p.an.groundSpeed||0)-120)/170,0,1);
      lx=HP.lerp(lx,Math.cos(p.moveAng)*73,amount);
      ly=HP.lerp(ly,Math.sin(p.moveAng)*73,amount);
    }
    const I = HP.input, panned = Math.hypot(I.pan.x, I.pan.y) > 6, pz = cam.zoom || 1, pnx = HP.clamp(I.pan.x / pz, -1300, 1300), pny = HP.clamp(I.pan.y / pz, -1300, 1300); I.pan.x = pnx * pz; I.pan.y = pny * pz; if (panned) { lx = ly = 0; }
    // showcase: a takedown, finisher or strike takes the camera and the light. it eases in fast, and holds a beat after so the fall is seen
    const S = R.show || (R.show = { k: 0, v: null, hold: 0, w: 0 }); { const td = p.state === 'takedown' && p.victim, on = td || (p.state === 'melee' && p.victim);
      if (on) { S.v = p.victim; S.hold = td ? .65 : .22; S.w += ((td ? 1 : .4) - S.w) * Math.min(1, rdt * 10); } else S.hold -= rdt;
      const tg2 = on || S.hold > 0 ? 1 : 0; S.k += (tg2 - S.k) * Math.min(1, rdt * (tg2 ? 9 : 3.2)); if (!tg2 && S.k < .01) { S.k = 0; S.v = null; } }
    const sk = S.v ? S.k * S.w : 0; let ctx2 = p.x + lx + pnx, cty2 = p.y + ly + pny; if (sk > 0 && !panned) { ctx2 = HP.lerp(ctx2, (p.x + S.v.x) / 2, Math.min(1, sk * 1.4)); cty2 = HP.lerp(cty2, (p.y + S.v.y) / 2, Math.min(1, sk * 1.4)); }
    const k = -Math.expm1(-rdt * (panned ? 18 : 5.8 + sk * 5)); cam.x += (ctx2 - cam.x) * k; cam.y += (cty2 - cam.y) * k;
    const zt = R.baseZoom * I.zoom * (1 + (p.focusOn ? .06 : 0) + F.zoomPunch + sk * (HP.opt && HP.opt.tdcam === false ? .12 : .58) + (p.stance === 'prone' ? .04 : 0) + (p.state === 'hang' ? -.06 : 0)); cam.zoom += (zt - cam.zoom) * Math.min(1, rdt * 6);
    if (G.mission.circuit) HP.clampCircuitCamera?.(cam,R,L);
    const Z = cam.zoom * R.dpr, ox = (R.w / 2) * R.dpr - (cam.x + F.shakeX + F.kick.x) * Z, oy = (R.h / 2) * R.dpr - (cam.y + F.shakeY + F.kick.y) * Z;
    const vx0 = cam.x - R.w / 2 / cam.zoom - 60, vy0 = cam.y - R.h / 2 / cam.zoom - 60, vx1 = cam.x + R.w / 2 / cam.zoom + 60, vy1 = cam.y + R.h / 2 / cam.zoom + 60;
    const onS = (x, y, m = 0) => x > vx0 - m && x < vx1 + m && y > vy0 - m && y < vy1 + m;
    // what the Wraith can see right now: fog of war, hidden enemies, light-cast shadow direction
    G.updateFog(p);
    const shOff = (o) => { let vx = 5 * .25, vy = 7 * .25, ws = .25; for (const l of L.lights) { if (!l.on) continue; const dx = o.x - l.x, dy = o.y - l.y, d = Math.hypot(dx, dy); if (d >= l.r || d < 1) continue; const w = l.int * (1 - d / l.r), len = 7 + 17 * d / l.r; vx += dx / d * len * w; vy += dy / d * len * w; ws += w; } o.shOff = [vx / ws, vy / ws]; };
    shOff(p);
    for (const e of G.enemies) {
      if (e.level !== p.level) { e.shownA = 0; continue; }
      const vis = (p.state === 'takedown' && p.victim === e) || (e.dead ? (e.deadSeen || (e.deadSeen = e.shownA > .5 || G.canSeePoint(p, e.x, e.y))) : (e.marked || G.canSeePoint(p, e.x, e.y)));
      e.shownA = HP.clamp(e.shownA + (vis ? 8 : -2.5) * (rdt || .016), 0, 1); if (e.shownA > 0 && onS(e.x, e.y, 80)) shOff(e);
    }
    // 1. the city far below (parallax)
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = '#05070a'; c.fillRect(0, 0, cv.width, cv.height);
    const city = HP.assets.img.b_city; if (city && city.width) { const s = 1.7 * R.dpr * cam.zoom, px = -cam.x * .18 * s - 200 * s, py = -cam.y * .18 * s - 200 * s; c.globalAlpha = .75; c.drawImage(city, px + cv.width / 2 - city.width * s / 2 + 300 * s, py + cv.height / 2 - city.height * s / 2 + 300 * s, city.width * s, city.height * s); c.globalAlpha = 1; }
    // 2. lower floor seen from the roof (darker, slight parallax)
    const drawLevelBase = (lv, alpha, par) => { const l = R.ensureLevel(G.levels[lv]); c.globalAlpha = alpha; const z2 = Z * par; c.setTransform(z2, 0, 0, z2, (R.w / 2) * R.dpr - (cam.x + F.shakeX) * z2, (R.h / 2) * R.dpr - (cam.y + F.shakeY) * z2); c.drawImage(l.floorC, 0, 0); c.drawImage(l.lowC, 0, 0); c.drawImage(l.wallC, 0, 0); c.globalAlpha = 1; };
    if (p.level === 1 && G.mission.id !== 'tower' && !(R.blend>0 && R.blendLevel>1)) { drawLevelBase(0, 1, .93); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(3,5,9,.72)'; c.fillRect(0, 0, cv.width, cv.height); }
    c.setTransform(Z, 0, 0, Z, ox, oy);
    // 3. floor + decals
    const sx = Math.max(0, vx0), sy = Math.max(0, vy0), sw = Math.min(L.pw, vx1) - sx, sh = Math.min(L.ph, vy1) - sy;
    if (sw > 0 && sh > 0) { c.drawImage(L.floorC, sx, sy, sw, sh, sx, sy, sw, sh); c.drawImage(G.decals[p.level].c, sx, sy, sw, sh, sx, sy, sw, sh); }
    const sceneTime=HP.noir.time();
    Art.gloss(c,L,onS,sceneTime,R.quality);
    R.stepMotion(p,L);
    drawSoles(c,L);
    if (G.mission.afterHours) HP.drawCaseArt(c,onS,R.t,R.quality,'floor');
    // The small caged diffuser gives a shootable lamp a physical target and leaves a socket after it breaks.
    for (const lamp of L.lights) {
      if (!lamp.breakable || !onS(lamp.x, lamp.y, 15)) continue;
      c.save(); c.translate(lamp.x, lamp.y);
      c.fillStyle = '#151b1f'; c.fillRect(-11, -5, 22, 10);
      c.fillStyle = '#687076'; c.fillRect(-10, -5, 20, 1);
      c.fillStyle = lamp.on ? lamp.color : '#32393a'; c.fillRect(-8, -3, 16, 5);
      c.fillStyle = '#3e4548'; c.fillRect(-5, -4, 1.5, 8); c.fillRect(4, -4, 1.5, 8);
      if (lamp.broken) { c.fillStyle = '#101315'; c.fillRect(-2, -3, 5, 2); c.fillRect(0, -1, 5, 3); }
      c.restore();
    }
    // doors (sliding)
    for (const [i, d] of L.doors) {
      const tx = i % L.w, ty = (i / L.w) | 0, x = tx*T, y = ty*T;
      if(!onS(x,y,T))continue;
      const horiz = !L.walkable(tx-1,ty) || !L.walkable(tx+1,ty);
      const glass = L.P(tx-1,ty).glass || L.P(tx+1,ty).glass || L.P(tx,ty-1).glass || L.P(tx,ty+1).glass;
      Art.door(c,x,y,horiz,HP.ease.inOut(d.open)*(T-6),glass);
    }
    // 4. ground layer: rings, objective, pickups, ropes, particles
    for (const n of G.noises) { if (n.level !== p.level) continue; const kk = n.t / .5; c.strokeStyle = `rgba(${n.mine ? '200,220,255' : '255,160,120'},${(1 - kk) * (n.mine ? .22 : .3)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(n.x, n.y, n.r * HP.ease.outQuad(kk), 0, 7); c.stroke(); }
    for (const r of F.rings) { if (r.level !== p.level) continue; const kk = r.t / r.life; c.strokeStyle = `rgba(${r.color},${(1 - kk) * (r.thin ? .35 : .7)})`; c.lineWidth = r.thin ? .8 : 2.5 * (1 - kk) + .5; c.beginPath(); c.ellipse(r.x, r.y, r.r + (r.max - r.r) * HP.ease.outQuad(kk), (r.r + (r.max - r.r) * HP.ease.outQuad(kk)) * (r.thin ? .7 : 1), 0, 0, 7); c.stroke(); }
    const obj = G.objective(); if (obj && obj.level === p.level) { const pl = .5 + Math.sin(R.t * 3) * .5; c.strokeStyle = `rgba(255,200,100,${.35 + pl * .4})`; c.lineWidth = 2; c.setLineDash([8, 6]); c.lineDashOffset = -R.t * 20; c.beginPath(); c.arc(obj.x, obj.y, obj.kind === 'zone' ? obj.r : 26 + pl * 4, 0, 7); c.stroke(); c.setLineDash([]); if (obj.kind === 'pickup') { c.fillStyle = '#ffcf70'; c.fillRect(obj.x - 6, obj.y - 4, 12, 8); c.fillStyle = '#3a2a10'; c.fillRect(obj.x - 4, obj.y - 2, 8, 2); } }
    for (const a of G.ropes) { if (p.level === (a.level == null ? 1 : a.level)) { c.strokeStyle = '#0a0a0c'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + Math.cos(a.dir) * 34, a.y + Math.sin(a.dir) * 34); c.stroke(); } else if (!a.hang && p.level === (a.to == null ? 0 : a.to)) { c.strokeStyle = '#0a0a0c'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.land.x, a.land.y); c.stroke(); c.fillStyle = '#0a0a0c'; c.beginPath(); c.arc(a.land.x, a.land.y, 5, 0, 7); c.fill(); } }
    for (const pk of G.pickups) { if (pk.level !== p.level || !onS(pk.x, pk.y)) continue; const bob = Math.sin(R.t * 3 + pk.bob) * 2; const col = pk.kind === 'weapon' ? HP.RARITY[pk.data.rar].c : pk.kind === 'medkit' ? '#6fe09a' : pk.kind === 'coin' ? '#ffcf40' : '#ffd98a';
      c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(pk.x + 2, pk.y + 4, 9, 6, 0, 0, 7); c.fill(); c.save(); c.translate(pk.x, pk.y + bob); c.fillStyle = col;
      if (pk.kind === 'weapon') { c.rotate(.5); c.fillStyle = '#15171b'; c.fillRect(-13, -3, 26, 6); c.fillRect(-11, 0, 5, 9); c.fillStyle = col; c.fillRect(-13, -4, 26, 1.5); }
      else if (pk.kind === 'medkit') { c.fillStyle = '#e8ecef'; c.fillRect(-7, -6, 14, 12); c.fillStyle = '#d33'; c.fillRect(-1.5, -4, 3, 8); c.fillRect(-4, -1.5, 8, 3); }
      else if (pk.kind === 'util') { const u = HP.UTIL[pk.data]; c.fillStyle = pk.data === 'frag' ? '#2c3a26' : pk.data === 'flash' ? '#c9ced6' : '#5d6670'; c.fillRect(-4.5, -6, 9, 12); c.fillStyle = '#16181b'; c.fillRect(-3, -8.5, 6, 2.6); c.fillStyle = `rgb(${u.col})`; c.fillRect(-4.5, -1, 9, 2); }
      else if (pk.kind === 'coin') { c.beginPath(); c.ellipse(0, 0, 4 * Math.abs(Math.cos(R.t * 4 + pk.bob)) + 1, 4.5, 0, 0, 7); c.fill(); }
      else { c.fillStyle = '#4a4030'; c.fillRect(-7, -5, 14, 10); c.fillStyle = col; for (let i = 0; i < 3; i++) c.fillRect(-5 + i * 4, -3, 2.4, 6); } c.restore(); }
    G.drawTacGround(c, p.level, R.t);
    F.draw(c, 0, p.level);
    // last known position ghost (where they think you are)
    if (G.lkp && G.lkp.level === p.level && G.alert >= 2 && G.seenT > .4 && HP.dist(G.lkp.x, G.lkp.y, p.x, p.y) > 50) { c.save(); c.globalAlpha = .28 + Math.sin(R.t * 4) * .08; HP.anim.draw(c, 'hero', 'l_stand', 0, 0, G.lkp.x, G.lkp.y); HP.anim.draw(c, 'hero', 'u_pistol_low', 0, 0, G.lkp.x, G.lkp.y); c.restore(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.arc(G.lkp.x, G.lkp.y, 30, 0, 7); c.stroke(); c.setLineDash([]); }
    // 5. vision cones: layered. filled = where he sees you as you are now (light + stance), dashed arc = instant-notice range,
    //    faint outer line = how far he would see you if you stood in the light. red = hunting you.
    for (const e of G.enemies) {
      if (e.dead || e.level !== p.level || e.stag > 0 || e.blind > 0 || e.shownA < .05 || !onS(e.x, e.y, 700)) continue;
      const cmb = e.state === 'combat', visK = cmb ? Math.max(.55, p.vis) : p.vis, boost = G.alert >= 2 ? 1.12 : 1;
      const range = HP.coneRange ? HP.coneRange(e, p, visK, boost) : e.def.vision * HP.lerp(.2, 1, visK) * boost, fov = Math.min(3.1, e.def.fov * (cmb ? 1.5 : 1)); const pts = visPoly(L, e.x, e.y, e.aim, fov, range, 22);
      const col = cmb ? '255,84,66' : e.state === 'suspicious' || e.state === 'investigate' ? '255,205,90' : e.state === 'search' || e.state === 'fixpower' ? '255,130,70' : '205,225,255'; const al = (cmb ? .028 : .1 + e.sus * .16) * e.shownA;
      const g = c.createRadialGradient(e.x, e.y, 10, e.x, e.y, range); g.addColorStop(0, `rgba(${col},${al * 1.9})`); g.addColorStop(.5, `rgba(${col},${al * 1.1})`); g.addColorStop(1, `rgba(${col},${al * .3})`); c.fillStyle = g; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill();
      c.strokeStyle = `rgba(${col},${al * 1.7})`; c.lineWidth = 1.2; c.stroke();
      c.save(); c.clip(); c.strokeStyle = `rgba(${col},${al * 2.2})`; c.lineWidth = 1.2; c.setLineDash([5, 7]); c.beginPath(); c.arc(e.x, e.y, range * .45, e.aim - fov, e.aim + fov); c.stroke(); c.setLineDash([]); c.restore();
      if (!cmb && visK < .7) { const far = visPoly(L, e.x, e.y, e.aim, fov, e.def.vision * boost, 14); c.strokeStyle = `rgba(${col},${.07 * e.shownA})`; c.lineWidth = 1; c.beginPath(); far.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.stroke(); }
    }
    // 6. actors (bodies first, then by depth)
    const list = []; for (const e of G.enemies) if (!e.gdStash && e.level === p.level && onS(e.x, e.y, 80)) list.push(e);
    for (const e of list) if (e.shownA>.03) R.stepMotion(e,L);
    list.sort((a, b) => (a.dead ? -1e6 : a.y) - (b.dead ? -1e6 : b.y)); let drawnP = false;
    if (G.drawHides) G.drawHides(c, p.level, R.t); if (G.drawS2) G.drawS2(c, p.level, R.t);
    if (G.drawCivs) { G.drawCivs(c, p.level, true); G.drawCivs(c, p.level, false); }
    for (const e of list) { if (!e.dead && !drawnP && e.y > p.y) { p.draw(c); drawnP = true; } e.draw(c); } if (!drawnP) p.draw(c);
    // 7. walls and furniture on top (so bodies tuck under edges)
    // Depth: furniture and walls are extruded toward the camera in perspective (stacked slices scaled about the view centre),
    // so tops lean away from the middle of the screen and slide against the floor as the camera moves.
    if (sw > 0 && sh > 0) {
      const cxw = cam.x + F.shakeX + F.kick.x, cyw = cam.y + F.shakeY + F.kick.y;
      const slice = (cvs, h, half) => { const k = HC / (HC - h); c.save(); c.translate(cxw, cyw); c.scale(k, k); c.translate(-cxw, -cyw); if (half) c.drawImage(cvs, sx / 2, sy / 2, sw / 2, sh / 2, sx, sy, sw, sh); else c.drawImage(cvs, sx, sy, sw, sh, sx, sy, sw, sh);
        if (cvs===L.lowC || cvs===L.wallC) HP.noir.machines(c,L,onS,cvs===L.wallC);
        if (G.mission.afterHours && cvs===L.lowC) HP.drawCaseArt(c,onS,R.t,R.quality,'furniture');
        c.restore(); };
      const nw = R.quality ? 9 : 5;
      for (let i = 0; i < 3; i++) slice(L.lowS, LOWH * i / 3, true); slice(L.lowC, LOWH);
      for (let i = 0; i < nw; i++) slice(L.wallS, WALLH * i / nw, true);
      // glass: the pane stays see-through; only its top rail and posts are raised
      { const k = HC / (HC - WALLH); c.save(); c.translate(cxw, cyw); c.scale(k, k); c.translate(-cxw, -cyw);
        for (let ty = Math.max(0, (sy / T) | 0); ty <= Math.min(L.h - 1, ((sy + sh) / T) | 0); ty++) for (let tx = Math.max(0, (sx / T) | 0); tx <= Math.min(L.w - 1, ((sx + sw) / T) | 0); tx++) {
          const q = L.P(tx, ty); if (!q.glass && !q.broken) continue; const x = tx * T, y = ty * T; const horiz = L.P(tx - 1, ty).glass || L.P(tx + 1, ty).glass || L.P(tx - 1, ty).wall || L.P(tx + 1, ty).wall || L.P(tx - 1, ty).broken || L.P(tx + 1, ty).broken || L.P(tx - 1, ty).door || L.P(tx + 1, ty).door;
          c.fillStyle = 'rgba(14,16,20,.92)'; if (horiz) c.fillRect(x, y + T / 2 - 3, T, 6); else c.fillRect(x + T / 2 - 3, y, 6, T);
          if (q.glass) { c.fillStyle = 'rgba(190,225,250,.72)'; if (horiz) c.fillRect(x + 4, y + T / 2 - 1, T - 8, 1.5); else c.fillRect(x + T / 2 - 1, y + 4, 1.5, T - 8); }
        }
        c.restore(); }
      slice(L.wallC, WALLH);
    }
    if (R.blend > 0 && G.levels[R.blendLevel]) { const l2 = R.ensureLevel(G.levels[R.blendLevel]); c.globalAlpha = HP.ease.inOut(R.blend); c.drawImage(l2.floorC, 0, 0); c.drawImage(l2.lowC, 0, 0); c.drawImage(l2.wallC, 0, 0); c.globalAlpha = 1; }
    // 8. air particles, smoke, bullets
    F.draw(c, 1, p.level); G.drawTacAir(c, p.level, R.t);
    // (bullets are drawn in the emissive pass: tracers carry their own light)
    // ---------- 9. lighting ----------
    const LW = lightC.width, LH = lightC.height, lz = cam.zoom / 3, lox = LW / 2 - (cam.x + F.shakeX + F.kick.x) * lz, loy = LH / 2 - (cam.y + F.shakeY + F.kick.y) * lz;
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'source-over'; lc.fillStyle = (G.mission.base || ['#000', '#2a3140'])[p.level] || '#000'; lc.fillRect(0, 0, LW, LH);
    lc.setTransform(lz, 0, 0, lz, lox, loy); lc.imageSmoothingEnabled = true; lc.drawImage(L.lightC, 0, 0, L.pw, L.ph);
    lc.globalCompositeOperation = 'lighten'; lc.fillStyle = '#303e54'; lc.fillRect(0, 0, L.pw, L.ph);   // dark-adapted eyes: black is never quite black, but nothing glows
    lc.globalCompositeOperation = 'lighter';
    Art.bounce(lc,L,onS);
    for (const l of L.lights) {
      if (!l.on || !l.flicker || !l.poly || !onS(l.x, l.y, l.r) || Math.sin(R.t * 31 + l.x) * Math.sin(R.t * 7.3) <= .55) continue;
      // Follow the lamp's baked visibility polygon, including closed doors.
      lc.save(); lc.globalCompositeOperation = 'source-over'; lc.beginPath();
      for (let i = 0; i < l.poly.length; i += 2) {
        const x = l.x + l.poly[i], y = l.y + l.poly[i + 1]; if (i) lc.lineTo(x, y); else lc.moveTo(x, y);
      }
      lc.closePath();
      const falloff = lc.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      falloff.addColorStop(0, 'rgba(0,0,0,.29)'); falloff.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = falloff; lc.fill(); lc.restore();
    }
    // club lighting rides the beat: each rig throbs on its own count, clipped to what it can actually reach
    for (const l of L.lights) { if (!l.on || !l.beat || !l.poly || !onS(l.x, l.y, l.r)) continue; const k = Math.pow(Math.max(0, Math.sin(R.t * 6.6 + l.beat * 2.1)), 4); if (k < .03) continue; lc.save(); lc.beginPath(); for (let i = 0; i < l.poly.length; i += 2) { const x = l.x + l.poly[i], y = l.y + l.poly[i + 1]; i ? lc.lineTo(x, y) : lc.moveTo(x, y); } lc.closePath(); lc.clip(); const g = lc.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); g.addColorStop(0, HP.hexA(l.color, .5 * k)); g.addColorStop(1, HP.hexA(l.color, 0)); lc.fillStyle = g; lc.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); lc.restore(); }
    // enemy flashlights (shadow-casting cones)
    for (const e of G.enemies) { if (e.dead || !e.flash || e.level !== p.level || !onS(e.x, e.y, 500)) continue; const pts = visPoly(L, e.x, e.y, e.aim, HP.TORCH_A, HP.TORCH_R, 14); const g = lc.createRadialGradient(e.x, e.y, 6, e.x, e.y, HP.TORCH_R); g.addColorStop(0, 'rgba(215,230,255,.95)'); g.addColorStop(1, 'rgba(215,230,255,0)'); lc.fillStyle = g; lc.beginPath(); pts.forEach((q, i) => i ? lc.lineTo(q[0], q[1]) : lc.moveTo(q[0], q[1])); lc.closePath(); lc.fill(); }
    // the Wraith's own flashlight: a hard shadow-casting beam with a hot centre, and a little spill at his feet
    if (p.torch && p.state !== 'dead') { const R0 = 560; for (const [half, al] of [[HP.TORCH_A + .05, .7], [.17, .55]]) { const pts = visPoly(L, p.x, p.y, p.ang, half, R0, 18); const g = lc.createRadialGradient(p.x, p.y, 10, p.x, p.y, R0); g.addColorStop(0, `rgba(238,243,255,${al})`); g.addColorStop(.55, `rgba(226,234,255,${al * .6})`); g.addColorStop(1, 'rgba(226,234,255,0)'); lc.fillStyle = g; lc.beginPath(); pts.forEach((q, i) => i ? lc.lineTo(q[0], q[1]) : lc.moveTo(q[0], q[1])); lc.closePath(); lc.fill(); }
      const g = lc.createRadialGradient(p.x, p.y, 0, p.x, p.y, 42); g.addColorStop(0, 'rgba(200,210,235,.3)'); g.addColorStop(1, 'rgba(200,210,235,0)'); lc.fillStyle = g; lc.fillRect(p.x - 42, p.y - 42, 84, 84); }
    F.draw(lc, 2, p.level, 'L'); // muzzle flashes and sparks light the room
    if (F.flash > .02) { lc.setTransform(1, 0, 0, 1, 0, 0); lc.fillStyle = `rgba(190,210,255,${Math.min(.8, F.flash)})`; lc.fillRect(0, 0, LW, LH); }
    if (p.nv) { // goggles amplify the light that is there (lamps blow out) and add a short infrared throw of their own; thermal just lifts the gloom
      lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'lighter';
      if (HP.M.eyes === 'thermal') { lc.fillStyle = 'rgba(70,78,100,.6)'; lc.fillRect(0, 0, LW, LH); }
      else { lc.drawImage(lightC, 0, 0); lc.drawImage(lightC, 0, 0); lc.setTransform(lz, 0, 0, lz, lox, loy); const g = lc.createRadialGradient(p.x, p.y, 40, p.x, p.y, 680); g.addColorStop(0, 'rgba(150,165,150,.6)'); g.addColorStop(.55, 'rgba(120,135,120,.42)'); g.addColorStop(1, 'rgba(60,70,60,.14)'); lc.fillStyle = g; lc.fillRect(p.x - 1200, p.y - 1200, 2400, 2400); } }
    { // fog of war: never seen = black, seen before = dim memory, in sight = full
      const fgC = R.fogC || (R.fogC = document.createElement('canvas')); if (fgC.width !== LW || fgC.height !== LH) { fgC.width = LW; fgC.height = LH; } const fc = fgC.getContext('2d'), fg = G.fog;
      fc.setTransform(1, 0, 0, 1, 0, 0); fc.globalCompositeOperation = 'source-over'; fc.fillStyle = '#000'; fc.fillRect(0, 0, LW, LH);
      fc.setTransform(lz, 0, 0, lz, lox, loy); fc.imageSmoothingEnabled = true; fc.filter = 'blur(3px)'; fc.drawImage(L.seenC, 0, 0, L.pw, L.ph); fc.filter = 'none';
      const g = fc.createRadialGradient(fg.x, fg.y, 0, fg.x, fg.y, fg.range); g.addColorStop(0, '#fff'); g.addColorStop(.72, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); fc.fillStyle = g;
      fc.beginPath(); for (let i = 0; i < fg.poly.length; i += 2) i ? fc.lineTo(fg.poly[i], fg.poly[i + 1]) : fc.moveTo(fg.poly[i], fg.poly[i + 1]); fc.closePath(); fc.fill();
      lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'multiply'; lc.drawImage(fgC, 0, 0); lc.globalCompositeOperation = 'source-over';
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.imageSmoothingEnabled = true; c.drawImage(lightC, 0, 0, cv.width, cv.height); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .13; c.drawImage(lightC, 0, 0, cv.width, cv.height); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    // A cool black point gives the fog a film base without revealing unseen geometry.
    c.globalCompositeOperation='lighten'; c.fillStyle='#070d15'; c.fillRect(0,0,cv.width,cv.height);
    c.globalCompositeOperation='source-over'; Art.backdrop(c,L,ox,oy,Z,cv.width,cv.height);
    // the Wraith must always read: a floor of exposure on his own sprite and a thin cold rim along his edges. light on him, not a pool around him
    { const hC = R.heroC || (R.heroC = document.createElement('canvas')); if (hC.width !== 260) hC.width = hC.height = 260; const hx = hC.getContext('2d'), OFF = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      // silhouette of one actor, tinted: stamped around him as a thin rim so his edges read against a dark floor
      const sil = (ent, col) => { hx.setTransform(1, 0, 0, 1, 0, 0); hx.globalCompositeOperation = 'source-over'; hx.clearRect(0, 0, 260, 260); hx.setTransform(2, 0, 0, 2, 130 - ent.x * 2, 130 - ent.y * 2); ent.noSh = true; ent.draw(hx); hx.setTransform(1, 0, 0, 1, 0, 0); hx.globalCompositeOperation = 'source-in'; hx.fillStyle = col; hx.fillRect(0, 0, 260, 260); };
      const rim = (ent, a) => { c.globalAlpha = a; for (const [dx, dy] of OFF) c.drawImage(hC, ent.x - 65 + dx, ent.y - 65 + dy, 130, 130); c.globalAlpha = 1; };
      // the showcase dims the room a stop, then the two fighters are lit on top of it
      if (sk > .02) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(3,5,9,${.36 * sk})`; c.fillRect(0, 0, cv.width, cv.height); }
      c.setTransform(Z, 0, 0, Z, ox, oy);
      // every man you can see keeps a floor of exposure, so a fight in the dark still reads. the man in your hands gets the key light
      for (const e of list) { const star = e === S.v ? sk : 0, a0 = Math.max(star * .92, e.dead ? 0 : .44) * (e.shownA > .5 ? 1 : 0); if (a0 < .03) continue;
        const hit = Math.min(1, Math.max(0, e.an.hurt * 7));
        if (star > .05 || hit > .05) { sil(e, hit > .05 ? '#ffb085' : '#e9c7a0'); rim(e, Math.max(.55 * star, .65 * hit)); } e.noSh = true; e.exA = a0; e.draw(c); e.exA = null; e.noSh = false; }
      // Lift only the current pose above the dark lightmap so the silhouette stays readable in motion.
      if (p.state !== 'dead') { const k = Math.max(sk, HP.clamp(1 - p.light * 1.3, .3, 1));
        if (R.quality && !p.hidden && !['hang','climb','rappel'].includes(p.state)) {
          // Subtract the inner pose before stamping it, preserving the material
          // contrast of the shoulders and face. The key opposes the cast shadow.
          const [dx,dy] = p.shOff, d = Math.hypot(dx,dy) || 1;
          sil(p, '#9fd9f6');
          hx.globalCompositeOperation = 'destination-out';
          hx.drawImage(hC, 2*dx/d, 2*dy/d);
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = .23 + k*.14;
          c.drawImage(hC,p.x-65-.8*dx/d,p.y-65-.8*dy/d,130,130);
          c.globalCompositeOperation = 'source-over';
        }
        p.noSh = true; c.globalAlpha = .74 + .22*k; p.draw(c);
        c.globalAlpha = 1; p.noSh = false; }
    }
    // ---------- 10. emissive (unlit) ----------
    c.setTransform(Z, 0, 0, Z, ox, oy); c.globalCompositeOperation = 'lighter';
    Art.rims(c,L,onS,cam.x+F.shakeX+F.kick.x,cam.y+F.shakeY+F.kick.y,HC/(HC-WALLH),sceneTime);
    for (const lamp of L.waylights) {
      if (!onS(lamp.x, lamp.y, 28) || !L.seen[lamp.tile]) continue;
      c.save(); c.translate(lamp.x, lamp.y); if (lamp.angle) c.rotate(lamp.angle);
      c.fillStyle = lamp.exit ? 'rgba(120,192,157,.13)' : 'rgba(240,193,112,.12)';
      c.beginPath(); c.ellipse(0, -3, 14, 7, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = lamp.exit ? '#97d5b0' : '#dbb977'; c.fillRect(-5, -1, 10, 2); c.restore();
    }
    for (const l of L.lights) {
      if (l.on && onS(l.x,l.y,80) && L.seen[Math.floor(l.y/T)*L.w+Math.floor(l.x/T)]) Art.lamp(c,l,sceneTime,R.quality);
    }
    // pool water moves
    if (L.water && L.water.length) { c.strokeStyle = 'rgba(150,225,235,.16)'; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < L.water.length; i += 2) { const x = L.water[i], y = L.water[i + 1]; if (!onS(x, y, 50)) continue; const ph = sceneTime * .8 + x * .013 + y * .021; for (let j = 0; j < 2; j++) { const yy = y + 10 + j * 24 + Math.sin(ph + j * 2) * 5; c.moveTo(x + 6, yy); c.quadraticCurveTo(x + 24, yy + Math.sin(ph * 1.3 + j) * 6, x + 42, yy + Math.cos(ph) * 2); } } c.stroke(); }
    // dust hangs in every pool of lamplight indoors
    for (const l of L.lights) { if (!l.on || !onS(l.x, l.y, l.r) || L.at(l.x, l.y).outside || !L.seen[Math.floor(l.y / T) * L.w + Math.floor(l.x / T)]) continue; c.fillStyle = HP.hexA(l.color, .3); for (let i = 0; i < (R.quality ? 9 : 3); i++) { const a = i * 2.399 + sceneTime * .035 * (1 + i % 3), rr = l.r * (.1 + ((i * 37) % 50) / 100), mx = l.x + Math.cos(a) * rr + Math.sin(sceneTime * .4 + i) * 9, my = l.y + Math.sin(a) * rr * .8 + Math.cos(sceneTime * .31 + i * 2) * 9; if (L.at(mx, my).floor) c.fillRect(mx, my, 1.3, 1.3); } }
    // tracers: a hot core inside a soft streak
    c.lineCap = 'round'; for (const b of G.bullets) { if (b.level !== p.level) continue; const col = b.team === 0 ? (b.w && b.w.tcol || '255,232,180') : '255,120,90', k = b.w && b.w.suppressed ? .012 : .02; c.strokeStyle = `rgba(${col},.22)`; c.lineWidth = b.team === 0 ? 4.5 : 5.5; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * k * 1.5, b.y - b.vy * k * 1.5); c.stroke(); c.strokeStyle = `rgba(${col},.95)`; c.lineWidth = b.team === 0 ? 1.5 : 2; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * k, b.y - b.vy * k); c.stroke(); } c.lineCap = 'butt';
    F.draw(c, 2, p.level, 'E'); G.drawTacGlow(c, p.level, R.t); if (G.drawFoes) G.drawFoes(c, p.level, R.t);
    for (const f of F.flashes) { if (f.level !== p.level) continue; const kk = 1 - f.t / f.life, sz = f.size * (.65 + .35 * kk), wd = sz * .3 * f.wide; c.save(); c.translate(f.x, f.y); c.rotate(f.ang);
      const g = c.createLinearGradient(0, 0, sz, 0); g.addColorStop(0, `rgba(255,250,228,${kk})`); g.addColorStop(.35, `rgba(${f.col || '255,208,118'},${kk * .9})`); g.addColorStop(1, `rgba(${f.col || '255,120,30'},0)`); c.fillStyle = g;
      c.beginPath(); c.moveTo(-2, 0); c.quadraticCurveTo(sz * .28, -wd, sz, 0); c.quadraticCurveTo(sz * .28, wd, -2, 0); c.fill();
      if (f.petals) for (const sg of [-1, 1]) { const pa = sg * (.85 + (f.seed % 1) * .5), pl = sz * (.42 + ((f.seed * 3.7) % 1) * .25); c.rotate(pa); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(pl * .4, -wd * .4, pl, 0); c.quadraticCurveTo(pl * .4, wd * .4, 0, 0); c.fill(); c.rotate(-pa); }
      c.restore(); }
    for (const t of F.tracers) { if (t.level !== p.level) continue; const kk = 1 - t.t / t.life; c.strokeStyle = `rgba(${t.color},${kk * .7})`; c.lineWidth = t.w; c.beginPath(); c.moveTo(HP.lerp(t.x1, t.x0, kk * .6), HP.lerp(t.y1, t.y0, kk * .6)); c.lineTo(t.x1, t.y1); c.stroke(); }
    // enemy aim lasers: the tell before they fire
    for (const e of G.enemies) { if (e.dead || e.level !== p.level || !e.weapon || e.state !== 'combat' || e.shownA < .3 || !(e.aimT > 0 || e.burstN > 0)) continue; const d = L.ray(e.x, e.y, e.aim, 620, (tx, ty) => L.blocksShot(tx, ty)); const al = e.burstN > 0 ? .9 : .35 + (1 - e.aimT / (e.def.aim || .42)) * .5; c.strokeStyle = `rgba(255,40,40,${al})`; c.lineWidth = e.burstN > 0 ? 1.6 : 1; c.beginPath(); c.moveTo(e.x + Math.cos(e.aim) * 26, e.y + Math.sin(e.aim) * 26); c.lineTo(e.x + Math.cos(e.aim) * d, e.y + Math.sin(e.aim) * d); c.stroke(); }
    // marksmen sweep a visible laser; a boss telegraphs his charge lane
    for (const e of G.enemies) { if (e.dead || e.level !== p.level) continue;
      if (e.def.beh === 'sniper' && e.state !== 'combat' && !(e.stag > 0)) { const d = L.ray(e.x, e.y, e.ang, 780, (tx, ty) => L.blocksShot(tx, ty)); c.strokeStyle = 'rgba(255,50,50,.42)'; c.lineWidth = 1; c.beginPath(); c.moveTo(e.x + Math.cos(e.ang) * 26, e.y + Math.sin(e.ang) * 26); c.lineTo(e.x + Math.cos(e.ang) * d, e.y + Math.sin(e.ang) * d); c.stroke(); c.fillStyle = 'rgba(255,60,60,.7)'; c.beginPath(); c.arc(e.x + Math.cos(e.ang) * d, e.y + Math.sin(e.ang) * d, 2.2, 0, 7); c.fill(); }
      if (e.boss && e.boss.st === 'wind') { const k = 1 - e.boss.t / .85, d = L.ray(e.x, e.y, e.boss.dir, 460, (tx, ty) => !L.walkable(tx, ty)); c.strokeStyle = `rgba(255,60,40,${.12 + k * .3})`; c.lineWidth = 34; c.lineCap = 'butt'; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + Math.cos(e.boss.dir) * d, e.y + Math.sin(e.boss.dir) * d); c.stroke(); }
    }
    // goggle lenses light up only while they are switched on
    if (p.nv && p.state !== 'dead' && p.state !== 'roll') { const hx = p.x + Math.cos(p.ang) * 5, hy = p.y + Math.sin(p.ang) * 5 - p.z * .7; for (const s of [-1, 0, 1]) { const gx = hx + Math.cos(p.ang + Math.PI / 2) * s * 4, gy = hy + Math.sin(p.ang + Math.PI / 2) * s * 4; c.fillStyle = 'rgba(90,255,120,.95)'; c.beginPath(); c.arc(gx, gy, 2, 0, 7); c.fill(); } }
    // weapon laser: a visible red line, or an infrared one only the goggles can see
    if (p.laserLive() && (p.w.laser === 'laser' || p.nv)) { const m = p.muzzlePos(), ca = Math.cos(p.ang), sa = Math.sin(p.ang); let d = L.ray(m.x, m.y, p.ang, 620, (tx, ty) => L.blocksShot(tx, ty));
      for (const e of G.enemies) { if (e.dead || e.level !== p.level) continue; const ex = e.x - m.x, ey = e.y - m.y, al = ex * ca + ey * sa; if (al > 0 && al < d && Math.abs(ey * ca - ex * sa) < e.r) d = al - 2; }
      const ex = m.x + ca * d, ey = m.y + sa * d, col = p.w.laser === 'ir' ? '190,255,200' : '255,45,40', fl = .85 + Math.sin(R.t * 40) * .15;
      const g = c.createLinearGradient(m.x, m.y, ex, ey); g.addColorStop(0, `rgba(${col},.5)`); g.addColorStop(1, `rgba(${col},.22)`); c.strokeStyle = g; c.lineWidth = 1; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(ex, ey); c.stroke();
      c.fillStyle = `rgba(${col},${.3 * fl})`; c.beginPath(); c.arc(ex, ey, 6, 0, 7); c.fill(); c.fillStyle = `rgba(255,235,230,${fl})`; c.beginPath(); c.arc(ex, ey, 1.8, 0, 7); c.fill(); }
    // light has body: flashlight beams hang in the wet air
    { const beam = (x, y, ang, half, range, al) => { const pts = visPoly(L, x, y, ang, half, range, 10), g = c.createRadialGradient(x, y, 8, x, y, range); g.addColorStop(0, `rgba(205,222,255,${al})`); g.addColorStop(1, 'rgba(205,222,255,0)'); c.fillStyle = g; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); };
      if (p.torch && p.state !== 'dead') beam(p.x, p.y, p.ang, .2, 420, .075);
      for (const e of G.enemies) { if (e.dead || !e.flash || e.level !== p.level || e.shownA < .2 || !onS(e.x, e.y, 400)) continue; beam(e.x, e.y, e.aim, .2, 360, .07 * e.shownA); c.fillStyle = `rgba(235,242,255,${.8 * e.shownA})`; c.beginPath(); c.arc(e.x + Math.cos(e.aim) * 15, e.y + Math.sin(e.aim) * 15, 1.8, 0, 7); c.fill(); } }
    if (G.intelT > 0) {
      c.save(); c.strokeStyle = 'rgba(255,208,96,.42)'; c.lineWidth = 1.5; c.setLineDash([5, 8]);
      for (const e of G.enemies) {
        if (e.dead || e.level !== p.level || !e.patrol || e.patrol.length < 2) continue;
        c.beginPath(); c.moveTo(e.patrol[0].x, e.patrol[0].y);
        for (let i = 1; i < e.patrol.length; i++) c.lineTo(e.patrol[i].x, e.patrol[i].y);
        c.closePath(); c.stroke();
      }
      c.restore();
    }
    // interrogation intel: every guard on the floor, wherever he is
    if (G.intelT > 0) for (const e of G.enemies) { if (e.dead || e.level !== p.level || e.shownA > .6 || e.held) continue; const k = Math.min(1, G.intelT / 3) * (.55 + Math.sin(R.t * 5 + e.x) * .15); c.strokeStyle = `rgba(255,208,96,${k})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(e.x, e.y - 8); c.lineTo(e.x + 8, e.y); c.lineTo(e.x, e.y + 8); c.lineTo(e.x - 8, e.y); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + Math.cos(e.aim) * 16, e.y + Math.sin(e.aim) * 16); c.stroke(); }
    // thermal monocle: body heat, through smoke, fog and thin cover
    if (p.nv && HP.M.eyes === 'thermal') for (const e of G.enemies) { if (e.gdStash || e.dead && e.deadT > 25 || e.level !== p.level) continue; const d = HP.dist(e.x, e.y, p.x, p.y); if (d > 330) continue; const k = (e.dead ? .35 : 1) * HP.clamp((330 - d) / 80, 0, 1), g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, 17); g.addColorStop(0, `rgba(255,240,200,${.95 * k})`); g.addColorStop(.45, `rgba(255,140,40,${.75 * k})`); g.addColorStop(1, 'rgba(200,40,20,0)'); c.fillStyle = g; c.fillRect(e.x - 17, e.y - 17, 34, 34); }
    c.globalCompositeOperation = 'source-over';
    // (the old locator ring is gone: the rim light below keeps him readable)
    if (!p.nv && !p.torch && p.state !== 'dead') { const k = HP.clamp((.6 - p.light) / .4, .35, 1); c.strokeStyle = `rgba(205,218,235,${.34 * k})`; c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y, 17, p.ang + .5, p.ang + HP.TAU - .5); c.stroke(); c.beginPath(); c.moveTo(p.x + Math.cos(p.ang) * 17, p.y + Math.sin(p.ang) * 17); c.lineTo(p.x + Math.cos(p.ang) * 23, p.y + Math.sin(p.ang) * 23); c.stroke(); }
    // night vision: enemies pop, everything goes green
    if (p.nv && HP.M.eyes !== 'thermal') { for (const e of G.enemies) { if (e.dead || e.level !== p.level || e.shownA < .3 || !onS(e.x, e.y)) continue; c.strokeStyle = 'rgba(190,255,200,.8)'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, e.r + 6, 0, 7); c.stroke(); } }
    // Reserve a single stack per speaker, independent of map zoom.
    const labels=[];
    // overheads: detection meters, health, marks, names
    for (const e of G.enemies) {
      if (e.dead || e.level !== p.level || e.shownA < .4 || !onS(e.x, e.y, 40)) continue; const hx = e.x, hy = e.y - 34;
      if (e.def.officer) { c.strokeStyle = '#ffcf70'; c.lineWidth = 2; for (const o2 of [0, 5]) { c.beginPath(); c.moveTo(hx - 6, hy - 20 - o2); c.lineTo(hx, hy - 25 - o2); c.lineTo(hx + 6, hy - 20 - o2); c.stroke(); } }
      if (e.state === 'combat') { if (e.an.bang > 0) { const s = HP.ease.outElastic(Math.min(1, (.9 - e.an.bang) * 2.5)); c.fillStyle = '#ff4a3a'; c.font = `900 ${22 * s}px system-ui`; c.textAlign = 'center'; c.fillText('!', hx, hy); } }
      else if (e.sus > .05) { const col = e.sus > .7 ? '#ff8040' : e.sus > .38 ? '#ffd060' : '#e8eef5'; c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(hx, hy - 4, 8, 0, 7); c.stroke(); c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(hx, hy - 4, 8, -Math.PI / 2, -Math.PI / 2 + Math.min(1, e.sus) * HP.TAU); c.stroke(); c.fillStyle = col; c.font = '900 11px system-ui'; c.textAlign = 'center'; c.fillText('?', hx, hy); }
      const message=HP.contactFeedback.label(e);
      if(message){
        const pos=HP.worldToScreen(e.x,e.y-(e.def.officer?77:61));
        if(!labels.some(q=>Math.abs(q.x-pos.x)<87&&Math.abs(q.y-pos.y)<17)){
          labels.push(pos);
          HP.contactFeedback.draw(c,e,message);
        }
      }
      if (e.state === 'fixpower') { c.fillStyle = '#8fd0ff'; c.font = '700 8px system-ui'; c.textAlign = 'center'; c.fillText(e.fixBox && e.fixBox.gen ? 'GENERATOR' : e.fixBox && e.fixBox.panel ? 'ALARM RESET' : 'BREAKER', hx, hy - 12); if (e.fixBox && (e.fixBox.gen || e.fixBox.panel) && e.fixProg > 0) { c.strokeStyle = '#8fd0ff'; c.lineWidth = 2.5; c.beginPath(); c.arc(e.fixBox.x, e.fixBox.y, 15, -Math.PI / 2, -Math.PI / 2 + e.fixProg * HP.TAU); c.stroke(); } }
      if (e.throwT > 0) { c.fillStyle = '#ff5a40'; c.font = '900 10px system-ui'; c.textAlign = 'center'; c.fillText(e.throwKind === 'frag' ? 'FRAG!' : 'FLASH!', hx, hy - 12); }
      if (e.stag > 0 || e.blind > 0) { c.fillStyle = e.blind > 0 ? '#fff' : '#ffd070'; for (let i = 0; i < 3; i++) { const a = R.t * 6 + i * 2.1; c.fillRect(hx + Math.cos(a) * 10 - 1.5, hy + 6 + Math.sin(a) * 4 - 1.5, 3, 3); } }
      if (e.hp < e.maxHp || e.vip) { const w = e.vip ? 40 : 28; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(hx - w / 2, e.y + e.r + 12, w, 3.5); c.fillStyle = e.vip ? '#ffcf70' : '#e24a3a'; c.fillRect(hx - w / 2, e.y + e.r + 12, w * Math.max(0, e.hp / e.maxHp), 3.5); }
      if (e.vip) { c.fillStyle = '#ffcf70'; c.font = '700 9px system-ui'; c.textAlign = 'center'; c.fillText(e.name, hx, e.y + e.r + 26); }
    }
    for (const v of G.civs || []) {
      if (v.level === p.level && v.a >= .4 && (v.state === 'scared' || v.state === 'flee') &&
          v.observation?.identified && !v.reported && onS(v.x, v.y, 40))
        HP.contactFeedback.draw(c, v, 'WITNESS');
    }
    // Preserve the last visible position when a marked opponent moves behind cover.
    const marks = p.execSeq ? p.execSeq.list : p.tags;
    if (marks?.length) {
      c.save(); c.lineCap = 'round'; c.font = '800 10px system-ui'; c.textAlign = 'left';
      for (let i = p.execSeq?.i || 0; i < marks.length; i++) {
        const q = marks[i];
        if (q.e.dead || q.e.level !== p.level) continue;
        const clear = p.clearMark(q.e);
        if (clear) { q.lastX = q.e.x; q.lastY = q.e.y; }
        const x = (q.lastX ?? q.e.x) + q.ox, y = (q.lastY ?? q.e.y) + q.oy;
        c.beginPath();
        if (clear) {
          c.moveTo(x-6,y-6); c.lineTo(x+6,y+6); c.moveTo(x+6,y-6); c.lineTo(x-6,y+6);
        } else {
          c.arc(x,y,6,0,Math.PI*2); c.moveTo(x-4,y+4); c.lineTo(x+4,y-4);
        }
        c.strokeStyle = '#17171b'; c.lineWidth = 4.5; c.stroke();
        c.strokeStyle = clear ? '#ff5845' : '#f6ce87'; c.lineWidth = 2; c.stroke();
        const label = (i+1) + (clear ? '' : ' BLOCKED');
        c.lineWidth = 3; c.strokeStyle = '#10151a'; c.strokeText(label,x+9,y-6);
        c.fillStyle = '#fff'; c.fillText(label,x+9,y-6);
      }
      c.restore();
    }
    // The brackets mark both angular extremes of the next round at the aimed distance.
    const touchSight = I.touchAimMode && I.aim.active;
    const mouseSight = !I.touchAimMode && I.mouse.used;
    if (mouseSight && !p.focusOn && !p.execSeq && p.state === 'normal' && !p.hidden) {
      const linedUp = tg && !tg.dead && tg.level === p.level;
      const origin = p.shotOrigin(false);
      const point = HP.screenToWorld(I.mouse.x, I.mouse.y);
      const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
      const range = HP.clamp((point.x - origin.x) * ca + (point.y - origin.y) * sa, 4, p.w.range);
      const angles = HP.gunfeel.sightAngles(p, p.w);
      c.save(); c.translate(origin.x, origin.y); c.rotate(p.ang);
      c.beginPath();
      for (const side of [-1, 1]) {
        const angle = side < 0 ? angles.left : angles.right;
        c.save(); c.rotate(angle);
        c.moveTo(range - 3, 0); c.lineTo(range, 0); c.lineTo(range, side * 4);
        c.restore();
      }
      c.strokeStyle = 'rgba(10,17,20,.85)'; c.lineWidth = 3.8; c.stroke();
      c.strokeStyle = linedUp ? '#ffaf82' : '#d6eaef'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = c.strokeStyle; c.fillRect(range - .75, -.75, 1.5, 1.5);
      c.restore();
    } else if (!I.touchAimMode && !mouseSight && tg && !tg.dead && tg.level === p.level) { const s = 17 + Math.sin(R.t * 8) * 1.5 + (p.bloom || 0) * 11; c.strokeStyle = tg.state === 'combat' ? 'rgba(255,90,70,.9)' : 'rgba(235,240,250,.7)'; c.lineWidth = 1.6; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + R.t * 1.2; c.beginPath(); c.arc(tg.x, tg.y, s, a + .25, a + Math.PI / 2 - .25); c.stroke(); } }
    // popup text
    for (let i=F.texts.length-1;i>=0;i--) {
      const t=F.texts[i];
      if (t.level !== p.level) continue;
      const kk=t.t/t.life, at=HP.worldToScreen(t.x,t.y-kk*26);
      if (labels.some(q=>Math.abs(q.x-at.x)<84&&Math.abs(q.y-at.y)<21))continue;
      if (Math.abs(at.x-R.w/2)<115 && at.y<(R.h>R.w?155:86))continue;
      labels.push(at);
      const pop = reducedMotion.matches?1:HP.ease.outBack(Math.min(1, kk * 5)); c.globalAlpha = 1 - kk * kk; c.font = `${t.big ? 900 : 700} ${(t.big ? 15 : 11) * pop}px system-ui`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(t.s, t.x, t.y - kk * 26); c.fillStyle = t.color; c.fillText(t.s, t.x, t.y - kk * 26); } c.globalAlpha = 1;
    // interact prompt beacons: breaker boxes, bodies worth searching, usable cover, throw preview
    G.drawSecurity(c, p, L, onS, R.t);
    for (const b of G.power.boxes) { if (b.level !== p.level || !onS(b.x, b.y) || !L.seen[Math.floor(b.sy / T) * L.w + Math.floor(b.sx / T)]) continue; const on = G.power.on, tripped = !on && b === G.power.cutBox, pl = .5 + Math.sin(R.t * 4) * .5;
      c.fillStyle = '#1c2026'; c.fillRect(b.x - 9, b.y - 7, 18, 14); c.strokeStyle = '#59626e'; c.lineWidth = 1; c.strokeRect(b.x - 9, b.y - 7, 18, 14); c.fillStyle = '#f2c230'; c.fillRect(b.x - 6, b.y + (tripped ? 0 : -4), 5, 4); c.fillStyle = on ? '#58ff86' : tripped ? '#ff4a3a' : '#4a5058'; c.fillRect(b.x + 2, b.y - 4, 4, 3);
      if (on) { c.strokeStyle = `rgba(143,208,255,${.25 + pl * .4})`; c.lineWidth = 1.5; c.beginPath(); c.arc(b.x, b.y, 15 + pl * 5, 0, 7); c.stroke(); } else if (tripped && G.power.fixer) { c.strokeStyle = '#8fd0ff'; c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, 16, -Math.PI / 2, -Math.PI / 2 + G.power.prog * HP.TAU); c.stroke(); } }
    const tut=HP.story?.tut;
    if (tut?.on && tut.short && tut.i===2) {
      const card=G.mission.objectives[0];
      c.save(); c.translate(card.x,card.y); c.rotate(-.2);
      c.fillStyle='#17101d'; c.fillRect(-11,-7,26,20);
      c.fillStyle='#ffe6af';c.fillRect(-12,-10,25,19);
      c.fillStyle='#942d20';c.fillRect(-12,-10,25,4);c.fillRect(4,1,6,5);
      c.fillStyle='#624535';for(let i=-3;i<6;i+=3)c.fillRect(-9,i,11,1);
      c.restore();
    }
    HP.drawFacilityMarkers?.(c, p, L, onS);
    HP.letters?.draw(c,p,L,onS);
    for (const b of G.bodies) { const e = b.e; if (!e || e.looted || !e.loot || e.level !== p.level || e.shownA < .5 || !onS(e.x, e.y)) continue; const pl = .5 + Math.sin(R.t * 4 + e.x) * .5, y = e.y - 20 - pl * 3; c.fillStyle = `rgba(255,217,138,${.55 + pl * .4})`; c.beginPath(); c.moveTo(e.x, y - 5); c.lineTo(e.x + 4, y); c.lineTo(e.x, y + 5); c.lineTo(e.x - 4, y); c.closePath(); c.fill(); }
    if (p.state === 'normal' && !p.hidden && !p.cover?.go) {
      const spot = p.coverChoice(L);
      if (spot) {
        // During a transfer, trace the collision-checked route and mark its exact landing.
        if (p.cover) {
          const end = spot.go;
          c.save();
          c.setLineDash([4, 6]);
          c.lineWidth = 2;
          c.strokeStyle = 'rgba(255,220,148,.8)';
          c.beginPath(); c.moveTo(p.x, p.y);
          if (spot.bend) c.lineTo(spot.bend.x, spot.bend.y);
          c.lineTo(end.x, end.y); c.stroke();
          c.setLineDash([]);
          c.beginPath(); c.arc(end.x, end.y, 6, 0, HP.TAU);
          c.fillStyle = 'rgba(14,19,23,.85)'; c.fill();
          c.strokeStyle = '#ffe4ac'; c.stroke();
          // Low cover allows a shot over the top. Tall cover permits a lean only at an open end.
          const peeks = spot.low ? [{ x: spot.wx, y: spot.wy }] : p.coverPeeks(L, end.x, end.y, spot);
          for (const peek of peeks) {
            c.save(); c.translate(peek.x, peek.y); c.rotate(Math.atan2(-spot.ny, -spot.nx));
            c.beginPath(); c.moveTo(2, -4); c.lineTo(8, 0); c.lineTo(2, 4);
            c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#161d23'; c.stroke();
            c.lineWidth = 2; c.strokeStyle = '#fff0c6'; c.stroke(); c.restore();
          }
          c.restore();
        }
        // End caps show the protected side of the selected face.
        c.save();
        c.translate(spot.wx, spot.wy);
        c.rotate(Math.atan2(spot.ny, spot.nx));
        c.beginPath(); c.moveTo(6, -15); c.lineTo(2, -15); c.lineTo(2, 15); c.lineTo(6, 15);
        c.lineJoin = 'round'; c.lineCap = 'round';
        c.lineWidth = 4; c.strokeStyle = 'rgba(8,16,21,.8)'; c.stroke();
        c.lineWidth = 2; c.strokeStyle = p.cover ? '#ffcf70' : 'rgba(159,217,206,.85)'; c.stroke();
        c.restore();
      }
    }
    if (p.aimUtil) {
      const a = p.aimUtil, u = HP.UTIL[a.kind], flight = G.previewThrow(p, a);
      const target = flight || a;
      c.strokeStyle = `rgba(${u.col},.85)`; c.lineWidth = 1.6;
      c.setLineDash([6, 5]); c.lineDashOffset = -R.t * 30;
      c.beginPath(); c.moveTo(p.x, p.y - 14);
      if (flight) for (const point of flight.points) c.lineTo(point.x, point.y);
      c.lineTo(target.x, target.y); c.stroke();
      c.beginPath(); c.arc(target.x, target.y, u.r, 0, 7); c.stroke(); c.setLineDash([]);
      c.fillStyle = `rgba(${u.col},.08)`; c.fill();
      c.fillStyle = `rgb(${u.col})`; c.beginPath(); c.arc(target.x, target.y, 3, 0, 7); c.fill();
      if (flight?.bank) {
        const { x, y } = flight.bank;
        c.strokeStyle = '#171b21'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 4, y); c.lineTo(x, y + 4); c.lineTo(x - 4, y); c.closePath(); c.stroke();
        c.fill();
      }
    }
    for (const a of G.anchors) if (p.level === (a.level == null ? 1 : a.level) && onS(a.x, a.y)) { const pl = .5 + Math.sin(R.t * 4) * .5; c.strokeStyle = `rgba(160,220,255,${.3 + pl * .4})`; c.lineWidth = 1.5; c.beginPath(); c.arc(a.x, a.y, 16 + pl * 5, 0, 7); c.stroke(); }
    // ---------- 11. weather + screen FX ----------
    c.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    const outside = L.at(p.x, p.y).outside || L.at(p.x, p.y).void ? 1 : 0; R.inside = HP.lerp(R.inside, 1 - outside, Math.min(1, rdt * 3));
    if (G.mission.rain && outside && rdt > 0) {
      const al = (1 - R.inside) * .24; c.strokeStyle = `rgba(170,195,225,${al})`; c.lineWidth = 1; c.beginPath(); const ts = F.timeScale;
      for (let i = 0, n = R.quality ? R.rain.length : 68; i < n; i++) { const r = R.rain[i]; r.y += rdt * 1.9 * r.s * ts; r.x -= rdt * .28 * r.s * ts; if (r.y > 1.05) { r.y = -.05; r.x = Math.random() * 1.2; } const x = r.x * R.w, y = r.y * R.h; c.moveTo(x, y); c.lineTo(x - 4 * r.l * (ts < .6 ? .4 : 1), y + 26 * r.l * (ts < .6 ? .35 : 1)); } c.stroke();
      // Spend particles per second so a 120 Hz panel doesn't get twice the rain.
      R.splashCredit = (R.splashCredit || 0) + Math.min(.05, rdt) * (R.quality ? 84 : 24);
      while (R.splashCredit >= 1) {
        R.splashCredit--;
        const w = HP.screenToWorld(Math.random() * R.w, Math.random() * R.h);
        if (L.at(w.x, w.y).outside) F.splash(w.x, w.y, p.level);
      }
    }
    if (G.mission.rain) {
      R.bolt -= rdt; if (R.bolt <= 0) { R.bolt = HP.rand(14, 32); F.flash = .7; HP.audio.play('thunder', null, null, .5); G.thunderT = 2.2; }
    }
    if (R.quality) { // bloom: the brightest parts of the frame bleed a little
      const bC = R.bloomC || (R.bloomC = document.createElement('canvas')), bw = Math.ceil(cv.width / 7), bh = Math.ceil(cv.height / 7); if (bC.width !== bw || bC.height !== bh) { bC.width = bw; bC.height = bh; } const bc = bC.getContext('2d');
      bc.globalCompositeOperation = 'copy'; bc.imageSmoothingEnabled = true; bc.drawImage(cv, 0, 0, bw, bh); bc.globalCompositeOperation = 'multiply'; bc.drawImage(bC, 0, 0); bc.drawImage(bC, 0, 0);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .55; c.imageSmoothingEnabled = true; c.drawImage(bC, 0, 0, cv.width, cv.height); c.restore(); }
    if (p.nv) { const th = HP.M.eyes === 'thermal'; c.globalCompositeOperation = 'multiply'; c.fillStyle = th ? '#8f9cc4' : '#4dff7a'; c.fillRect(0, 0, R.w, R.h); c.globalCompositeOperation = 'source-over';
      if (!th) { c.fillStyle = 'rgba(0,0,0,.12)'; for (let y = (R.t * 40) % 4; y < R.h; y += 4) c.fillRect(0, y, R.w, 1); c.fillStyle = 'rgba(190,255,200,.1)'; for (let i = 0; i < 110; i++) c.fillRect(Math.random() * R.w, Math.random() * R.h, 2, 2); }
      const tg = c.createRadialGradient(R.w / 2, R.h / 2, R.h * .46, R.w / 2, R.h / 2, Math.max(R.w, R.h) * .6); tg.addColorStop(0, 'rgba(0,0,0,0)'); tg.addColorStop(1, 'rgba(0,0,0,.82)'); c.fillStyle = tg; c.fillRect(0, 0, R.w, R.h); }
    if (F.timeScale < .85) { const k2 = 1 - F.timeScale; c.fillStyle = `rgba(30,60,110,${k2 * .22})`; c.fillRect(0, 0, R.w, R.h); const bar = k2 * R.h * .07; c.fillStyle = '#000'; c.fillRect(0, 0, R.w, bar); c.fillRect(0, R.h - bar, R.w, bar); }
    { // grade and grain: cool shadows, a mission tint, and a little film noise so flat darks have texture
      c.globalCompositeOperation = 'soft-light'; c.fillStyle = G.mission.grade || 'rgba(40,80,130,.16)'; c.fillRect(0, 0, R.w, R.h);
      if (R.quality) { let gC = R.grainC; if (!gC) { gC = R.grainC = document.createElement('canvas'); gC.width = gC.height = 128; const gx = gC.getContext('2d'), id = gx.createImageData(128, 128); for (let i = 0; i < id.data.length; i += 4) { const v = 96 + Math.random() * 64; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } gx.putImageData(id, 0, 0); R.grainP = c.createPattern(gC, 'repeat'); }
        c.globalCompositeOperation = 'overlay'; c.globalAlpha = .1; c.save(); c.translate(-((Math.random() * 128) | 0), -((Math.random() * 128) | 0)); c.fillStyle = R.grainP; c.fillRect(0, 0, R.w + 128, R.h + 128); c.restore(); c.globalAlpha = 1; }
      c.globalCompositeOperation = 'source-over'; }
    const vg = c.createRadialGradient(R.w / 2, R.h / 2, R.h * .35, R.w / 2, R.h / 2, Math.max(R.w, R.h) * .72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = vg; c.fillRect(0, 0, R.w, R.h);
    const hurt = Math.max(F.vignette, p.hp < 35 && !p.dead ? .35 + Math.sin(R.t * 5) * .15 : 0); F.vignette *= Math.pow(.2, rdt);
    if (hurt > .02) { const g = c.createRadialGradient(R.w / 2, R.h / 2, R.h * .3, R.w / 2, R.h / 2, Math.max(R.w, R.h) * .65); g.addColorStop(0, 'rgba(150,0,0,0)'); g.addColorStop(1, `rgba(150,0,0,${hurt * .6})`); c.fillStyle = g; c.fillRect(0, 0, R.w, R.h); }
    if (touchSight && !p.focusOn && !p.execSeq && p.state === 'normal' && !p.hidden) {
      drawTouchSight(c, p, cam.zoom, ox / R.dpr, oy / R.dpr);
    }
    if (G.whiteout > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(1, G.whiteout * .9)})`; c.fillRect(0, 0, R.w, R.h); }
    if (p.lastStand > 0) { c.fillStyle = 'rgba(120,0,0,.2)'; c.fillRect(0, 0, R.w, R.h); }
    HP.wraith?.grade(c,R.w,R.h);
    HP.ui.draw(c, R.w, R.h, rdt);
  };
})();
