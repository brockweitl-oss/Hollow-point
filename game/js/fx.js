// Assets, particles, decals, camera shake, time dilation
'use strict';
(function () {
  // ---------- assets ----------
  const A = HP.assets = { img: {}, ready: 0, total: 0 };
  A.load = (onProgress) => new Promise(res => {
    const names = Object.keys(HP.manifest); A.total = names.length; if (!names.length) res();
    let done = 0;
    for (const n of names) {
      const im = new Image(); const m = HP.manifest[n];
      im.onload = im.onerror = () => { done++; A.ready = done; onProgress && onProgress(done / names.length); if (done === names.length) res(); };
      im.src = 'assets/img/' + n + (m.jpg ? '.jpg' : '.png'); A.img[n] = im;
    }
  });
  // draw a sprite that faces "up" in its file, rotated to world angle, pivoting on its centre of mass
  HP.spr = (ctx, name, x, y, ang, sc, sx = 1, sy = 1, alpha = 1) => {
    const im = A.img[name], m = HP.manifest[name]; if (!im || !im.width) return false;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2); ctx.scale(sc * sx, sc * sy);
    if (alpha !== 1) ctx.globalAlpha *= alpha;
    ctx.drawImage(im, -m.cx, -m.cy); ctx.restore(); return true;
  };

  // ---------- time / camera ----------
  const F = HP.fx = {
    parts: [], tracers: [], rings: [], texts: [], flashes: [],
    shake: 0, shakeX: 0, shakeY: 0, kick: { x: 0, y: 0 },
    timeScale: 1, slowT: 0, slowTarget: 1, hitstop: 0,
    zoomPunch: 0, vignette: 0, flash: 0, chroma: 0,
  };
  let shakeClock = 0;
  F.addShake = (a) => { F.shake = Math.min(18, F.shake + a); };
  F.slowmo = (scale, dur) => { F.slowTarget = Math.min(F.slowTarget, scale); F.slowT = Math.max(F.slowT, dur); };
  F.stop = (t) => { F.hitstop = Math.max(F.hitstop, t); };
  F.kickCam = (ang, amt) => { F.kick.x += Math.cos(ang) * amt; F.kick.y += Math.sin(ang) * amt; };

  // ---------- particles ----------
  // layers: 0 ground (under actors)  1 air (over actors)  2 glow (additive, also lights the scene)
  const MAXP = 900;
  F.p = (o) => {
    if (F.parts.length >= MAXP) F.parts.splice(0, 40);
    o.life = o.life || .5; o.t = 0; o.vx = o.vx || 0; o.vy = o.vy || 0; o.drag = o.drag == null ? 2 : o.drag;
    o.size = o.size || 3; o.layer = o.layer == null ? 1 : o.layer; o.z = o.z || 0; o.vz = o.vz || 0; o.rot = o.rot || 0; o.vr = o.vr || 0;
    if (o.kind === 'smoke') {
      // Stable per-puff orientation; drawing the light and colour passes never advances it.
      o.rot = (o.x * .17 + o.y * .23 + o.vx * .11) % HP.TAU;
      o.vr = .55 * Math.sin(o.rot);
    }
    F.parts.push(o); return o;
  };
  const burst = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
  // ---- layered effect recipes (each is several stacked layers) ----
  F.muzzle = (x, y, ang, level, w) => {
    const big = w.big || 1, sup = w.suppressed, kd = w.kind, cx = Math.cos(ang), cy = Math.sin(ang);
    // 1 shaped flash  2 hot core (screen only)  3 room light (light map only)  4 smoke  5 sparks  6 shell casing
    if (!sup) {
      const len = (kd === 'rifle' ? 30 : kd === 'shotgun' ? 26 : kd === 'smg' ? 19 : 17) * big * HP.rand(.8, 1.2);
      F.flashes.push({ x, y, ang: ang + HP.rand(-.06, .06), t: 0, life: kd === 'shotgun' ? .07 : .05, size: len, level, wide: kd === 'shotgun' ? 1.7 : 1, seed: Math.random() * 9, petals: kd === 'rifle' || kd === 'shotgun' || Math.random() < .5 });
      F.p({ x: x + cx * 5, y: y + cy * 5, life: .05, size: 11 * big, color: '255,238,196', layer: 2, kind: 'glow', level, pass: 'E' });
      F.p({ x: x + cx * 30, y: y + cy * 30, life: .075, size: 135 * big, color: '255,188,110', layer: 2, kind: 'glow', level, pass: 'L', a: .6 });
      burst(3 * big, () => { const a = ang + HP.rand(-.3, .3), s = HP.rand(250, 700); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.05, .13), size: 1.3, color: '255,220,140', layer: 2, kind: 'spark', level, drag: 6, pass: 'E' }); });
    } else {
      F.flashes.push({ x, y, ang, t: 0, life: .035, size: 7, level, wide: .8, seed: 0 });
      F.p({ x, y, life: .05, size: 42, color: '255,200,150', layer: 2, kind: 'glow', level, pass: 'L', a: .3 });
    }
    burst(sup ? 2 : 4, () => { const a = ang + HP.rand(-.5, .5), s = HP.rand(20, 90); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.4, .9), size: HP.rand(5, 9), color: '170,170,180', layer: 1, kind: 'smoke', level, grow: 22, alpha: sup ? .16 : .26 }); });
    // shell: arcs out to the right (arcs + secondary action), bounces, becomes a decal
    const sa = ang + Math.PI / 2 + HP.rand(-.3, .3), ss = HP.rand(70, 130);
    F.p({ x: x - Math.cos(ang) * 14, y: y - Math.sin(ang) * 14, vx: Math.cos(sa) * ss, vy: Math.sin(sa) * ss, z: 10, vz: HP.rand(90, 140), life: 1.1, size: w.shell || 2.2, color: w.shellColor || '214,170,80', layer: 1, kind: 'shell', level, rot: HP.rand(0, 6), vr: HP.rand(-20, 20), drag: 1.5 });
  };
  F.impact = (x, y, ang, level, kind) => {
    // 1 flash  2 sparks/chips  3 dust  4 scorch decal
    const back = ang + Math.PI;
    F.p({ x, y, life: .07, size: 22, color: kind === 'glass' ? '190,230,255' : '255,210,150', layer: 2, kind: 'glow', level });
    const col = kind === 'wood' ? '150,110,70' : kind === 'glass' ? '200,235,255' : '200,200,205';
    burst(kind === 'glass' ? 12 : 6, () => { const a = back + HP.rand(-.9, .9), s = HP.rand(60, 320); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.2, .55), size: HP.rand(1, 2.6), color: col, layer: 1, kind: kind === 'glass' ? 'shard' : 'chip', material: kind, level, z: 6, vz: HP.rand(40, 140), rot: a, vr: s * .07, drag: 2.5 }); });
    burst(3, () => { const a = back + HP.rand(-.6, .6), s = HP.rand(10, 50); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.4, .8), size: HP.rand(4, 8), color: kind === 'wood' ? '168,139,102' : '140,140,150', layer: 1, kind: 'smoke', level, grow: 18, alpha: .22 }); });
    if (kind !== 'glass' && kind !== 'wood') burst(3, () => { const a = back + HP.rand(-.5, .5), s = HP.rand(200, 500); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.08, .2), size: 1.5, color: '255,200,120', layer: 2, kind: 'spark', level, drag: 5 }); });
    HP.decal(level, d => { d.fillStyle = 'rgba(8,8,10,.55)'; d.beginPath(); d.arc(x, y, HP.rand(1.5, 3), 0, 7); d.fill(); });
  };
  F.blood = (x, y, ang, level, amt) => {
    // 1 mist  2 droplets that land as decals  3 spray decal cone  (clean, clinical: dark, desaturated)
    burst(3 * amt, () => { const a = ang + HP.rand(-.5, .5), s = HP.rand(30, 120); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.25, .5), size: HP.rand(5, 10), color: '120,10,16', layer: 1, kind: 'smoke', level, grow: 26, alpha: .35 }); });
    burst(7 * amt, () => { const a = ang + HP.rand(-.55, .55), s = HP.rand(120, 420); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.2, .5), size: HP.rand(1.4, 3.2), color: '110,6,12', layer: 1, kind: 'drop', level, z: 14, vz: HP.rand(20, 120), drag: 2 }); });
    HP.decal(level, d => {
      d.fillStyle = 'rgba(74,4,10,.5)';
      for (let i = 0; i < 6 * amt; i++) { const a = ang + HP.rand(-.4, .4), r = HP.rand(14, 80); d.beginPath(); d.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, HP.rand(1, 4.5), HP.rand(.8, 2.4), a, 0, 7); d.fill(); }
    });
  };
  F.glassBreak = (x, y, ang, level) => {
    burst(26, () => { const a = ang + HP.rand(-1.1, 1.1), s = HP.rand(60, 520); F.p({ x: x + HP.rand(-18, 18), y: y + HP.rand(-18, 18), vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.5, 1.1), size: HP.rand(1.5, 5), color: '190,225,245', layer: 1, kind: 'shard', level, z: 20, vz: HP.rand(40, 220), rot: HP.rand(0, 6), vr: HP.rand(-14, 14), drag: 1.6 }); });
    F.p({ x, y, life: .12, size: 70, color: '200,235,255', layer: 2, kind: 'glow', level });
    F.rings.push({ x, y, r: 6, max: 70, t: 0, life: .35, color: '200,235,255', level });
  };
  F.dust = (x, y, level, n, col) => burst(n || 5, () => { const a = HP.rand(0, 7), s = HP.rand(10, 60); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.3, .7), size: HP.rand(4, 8), color: col || '150,150,160', layer: 0, kind: 'smoke', level, grow: 20, alpha: .2 }); });
  F.splash = (x, y, level) => { F.rings.push({ x, y, r: 1, max: HP.rand(5, 10), t: 0, life: .4, color: '170,190,215', level, thin: 1 }); };
  // a blow landing, in layers: 1 white core  2 a pulse of light on the room  3 speed lines thrown along the blow  4 a ring  5 dust off the floor
  F.hitFx = (x, y, ang, level, big) => { const b = big || 1;
    F.p({ x, y, life: .07, size: 15 * b, color: '255,250,235', layer: 2, kind: 'glow', level, pass: 'E' });
    F.p({ x, y, life: .11, size: 120 * b, color: '235,225,205', layer: 2, kind: 'glow', level, pass: 'L', a: .55 });
    burst(Math.round(7 * b), () => { const a = ang + HP.rand(-1.1, 1.1), s = HP.rand(260, 620) * b; F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.07, .16), size: 1.5, color: '255,246,226', layer: 2, kind: 'spark', level, drag: 7, pass: 'E' }); });
    F.rings.push({ x, y, r: 4, max: 36 * b, t: 0, life: .2, color: '255,255,255', level }); F.dust(x, y, level, Math.round(3 * b)); };
  F.ring = (x, y, max, color, level, life) => F.rings.push({ x, y, r: 4, max, t: 0, life: life || .5, color, level });
  F.text = (x, y, s, color, level, big) => F.texts.push({ x, y, s, color: color || '#fff', t: 0, life: big ? 1.3 : .9, level, big });
  F.tracer = (x0, y0, x1, y1, level, color, width) => F.tracers.push({ x0, y0, x1, y1, t: 0, life: .09, level, color: color || '255,225,170', w: width || 1.6 });

  F.update = (dt, rdt) => {
    // time dilation eases in and out (slow in / slow out)
    if (F.slowT > 0) { F.slowT -= rdt; F.timeScale = HP.lerp(F.timeScale, F.slowTarget, Math.min(1, rdt * 14)); }
    else { F.slowTarget = 1; F.timeScale = HP.lerp(F.timeScale, 1, Math.min(1, rdt * 5)); }
    if (HP.wraith?.active()) F.timeScale = Math.min(F.timeScale, .60);
    F.shake *= Math.pow(.0015, rdt); if (F.shake < .05) F.shake = 0;
    if (F.shake) {
      // A continuous camera impulse also samples smoothly on high-refresh displays.
      shakeClock += rdt;
      F.shakeX = F.shake * (.63 * Math.sin(shakeClock * 72) + .37 * Math.sin(shakeClock * 113));
      F.shakeY = F.shake * (.62 * Math.cos(shakeClock * 69) + .38 * Math.sin(shakeClock * 107));
    } else { F.shakeX = F.shakeY = shakeClock = 0; }
    F.kick.x *= Math.pow(.0005, rdt); F.kick.y *= Math.pow(.0005, rdt);
    F.zoomPunch *= Math.pow(.01, rdt); F.flash *= Math.pow(.002, rdt); F.chroma *= Math.pow(.02, rdt);
    for (let i = F.parts.length - 1; i >= 0; i--) {
      const p = F.parts[i]; p.t += dt;
      if (p.t >= p.life) { F.parts[i] = F.parts[F.parts.length - 1]; F.parts.pop(); continue; }
      const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.kind === 'shell' || p.kind === 'chip' || p.kind === 'drop' || p.kind === 'shard' || p.kind === 'gun') {
        p.vz -= 520 * dt; p.z += p.vz * dt;
        if (p.z <= 0) {
          p.z = 0;
          if (p.kind === 'drop') { const x = p.x, y = p.y, s = p.size; HP.decal(p.level, d => { d.fillStyle = 'rgba(80,4,10,.6)'; d.beginPath(); d.arc(x, y, s * HP.rand(.8, 1.6), 0, 7); d.fill(); }); p.t = p.life; }
          else if (Math.abs(p.vz) > 50) { p.vz = -p.vz * .38; p.vx *= .6; p.vy *= .6; p.vr *= .5; if (p.kind === 'shell' && !p.tink) { p.tink = 1; HP.audio && HP.audio.play('shell', p.x, p.y, .25); } }
          else {
            p.vz = 0; p.vx = p.vy = 0; p.vr = 0;
            if (p.kind === 'gun') { const q = p; HP.decal(p.level, d => { d.save(); d.translate(q.x, q.y); d.rotate(q.rot); gunShape(d, q.size, 1); d.restore(); }); p.t = p.life; }
            else if (p.kind === 'shell' || p.kind === 'shard') { const q = p; HP.decal(p.level, d => { d.save(); d.translate(q.x, q.y); d.rotate(q.rot); d.fillStyle = q.kind === 'shell' ? 'rgba(190,150,70,.9)' : 'rgba(170,205,225,.5)'; if (q.kind === 'shell') d.fillRect(-q.size, -.8, q.size * 2, 1.6); else { d.beginPath(); d.moveTo(-q.size, 0); d.lineTo(q.size * .6, -q.size * .5); d.lineTo(q.size * .4, q.size * .6); d.fill(); } d.restore(); }); p.t = p.life; }
          }
        }
      }
    }
    for (const arr of [F.tracers, F.rings, F.texts, F.flashes]) for (let i = arr.length - 1; i >= 0; i--) { arr[i].t += dt; if (arr[i].t >= arr[i].life) arr.splice(i, 1); }
  };
  // a dropped weapon, seen from above: receiver, grip, and a barrel line on the long ones
  const gunShape = (d, n, al) => { d.fillStyle = `rgba(52,54,60,${al})`; d.fillRect(-n / 2, -1.6, n, 3.2); d.fillRect(-n / 2 + 1, 0, 3, 5); d.fillStyle = `rgba(120,124,134,${al * .8})`; d.fillRect(-n / 2 + 2, -1.6, n - 4, 1); if (n > 12) { d.fillStyle = `rgba(30,31,35,${al})`; d.fillRect(n / 2, -.8, 4, 1.6); } };
  F.sparks = (x, y, ang, level, n) => { F.p({ x, y, life: .06, size: 14, color: '255,225,170', layer: 2, kind: 'glow', level, pass: 'E' }); burst(n || 5, () => { const a = ang + HP.rand(-.8, .8), s = HP.rand(160, 460); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.08, .2), size: 1.4, color: '255,214,140', layer: 2, kind: 'spark', level, drag: 5, pass: 'E' }); }); };
  F.dropGun = (x, y, ang, level, long) => { const a = ang + HP.rand(-.9, .9), s = HP.rand(60, 130); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, z: 16, vz: HP.rand(60, 110), life: 2.5, size: long ? 17 : 9, layer: 1, kind: 'gun', level, rot: HP.rand(0, 6), vr: HP.rand(-9, 9), drag: 1.8 }); };
  // Bake the soft edges once per colour. The two rendering passes reuse the same small stamps.
  const stamps = new Map();
  let smokeDetail;
  function textureSmoke(c) {
    if (!smokeDetail) {
      // Seeded value noise. The mask is shared by dust, mist and smoke in every colour.
      const noise = (x, y, cell) => {
        const ix = Math.floor(x / cell), iy = Math.floor(y / cell);
        const sample = (a, b) => {
          let n = Math.imul(a + 71, 1597334677) ^ Math.imul(b + 193, 3812015801);
          n = Math.imul(n ^ (n >>> 16), 2246822519);
          return (n >>> 0) / 4294967296;
        };
        const fx = x / cell - ix, fy = y / cell - iy;
        const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        return HP.lerp(HP.lerp(sample(ix, iy), sample(ix+1, iy), u),
          HP.lerp(sample(ix, iy+1), sample(ix+1, iy+1), u), v);
      };
      smokeDetail = new Float32Array(96 * 96);
      for (let i = 0; i < smokeDetail.length; i++) {
        const x = i % 96, y = Math.floor(i / 96);
        smokeDetail[i] = .58 * noise(x, y, 21) + .30 * noise(x, y, 9) + .12 * noise(x, y, 4);
      }
    }
    const pixels = c.getImageData(0, 0, 96, 96), data = pixels.data;
    for (let i = 0; i < smokeDetail.length; i++) {
      const grain = smokeDetail[i], p = i * 4;
      const tone = .68 + grain * .54;
      data[p] *= tone; data[p+1] *= tone; data[p+2] *= tone;
      data[p+3] *= Math.max(.22, .38 + grain * 1.02);
    }
    c.putImageData(pixels, 0, 0);
  }
  function softStamp(color, smoke) {
    const key = (smoke ? 'smoke/' : 'light/') + color;
    let stamp = stamps.get(key);
    if (stamp) return stamp;
    stamp = document.createElement('canvas'); stamp.width = stamp.height = 96;
    const c = stamp.getContext('2d');
    const lobe = (x, y, r, alpha) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${color},${alpha})`);
      g.addColorStop(.45, `rgba(${color},${alpha * (smoke ? .76 : .41)})`);
      g.addColorStop(1, `rgba(${color},0)`);
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    if (smoke) {
      lobe(44, 46, 38, .84); lobe(61, 47, 32, .7);
      lobe(38, 32, 26, .62); lobe(37, 65, 26, .64);
      textureSmoke(c);
    } else lobe(48, 48, 48, 1);
    if (stamps.size >= 64) stamps.delete(stamps.keys().next().value);
    stamps.set(key, stamp);
    return stamp;
  }

  F.drawSmokePuff = (c, x, y, r, angle, color, alpha) => {
    c.save(); c.translate(x, y); c.rotate(angle); c.globalAlpha *= Math.min(1, alpha);
    c.drawImage(softStamp(color, true), -r, -r, r * 2, r * 2); c.restore();
  };

  // draw one layer of particles for a level
  F.draw = (ctx, layer, level, pass) => {
    for (const p of F.parts) {
      if (p.layer !== layer || p.level !== level || (p.pass && pass && p.pass !== pass)) continue;
      const k = p.t / p.life, y = p.y - p.z * .6;
      if (p.kind === 'smoke') {
        const s = p.size + (p.grow || 0) * HP.ease.outQuad(k);
        F.drawSmokePuff(ctx, p.x, y, s, p.rot, p.color, (p.alpha ?? .25) * 1.5 * (1 - k * k));
      } else if (p.kind === 'glow') {
        const s = p.size + (p.grow || 0) * k;
        ctx.save(); ctx.globalAlpha *= (p.a ?? p.alpha ?? .9) * (1 - k);
        ctx.drawImage(softStamp(p.color, false), p.x - s, y - s, s * 2, s * 2); ctx.restore();
      } else if (p.kind === 'spark') {
        const dx = p.vx * .032, dy = p.vy * .032, scale = p.size / Math.max(1, Math.hypot(dx, dy));
        const nx = -dy * scale, ny = dx * scale;
        ctx.fillStyle = `rgba(${p.color},${1 - k})`; ctx.beginPath();
        ctx.moveTo(p.x + nx, y + ny); ctx.lineTo(p.x - dx, y - dy); ctx.lineTo(p.x - nx, y - ny); ctx.fill();
        ctx.fillStyle = `rgba(255,248,222,${(1 - k) ** 2})`;
        ctx.fillRect(p.x - p.size * .5, y - p.size * .5, p.size, p.size);
      } else if (p.kind === 'shell') {
        ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(p.x - p.size + p.z * .08, p.y + 1, p.size * 2, 1.6);
        ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.rot); ctx.fillStyle = `rgb(${p.color})`;
        ctx.fillRect(-p.size, -1, p.size * 2, 2);
        ctx.fillStyle = '#fff1bb'; ctx.fillRect(-p.size, -1, p.size * 1.5, .7);
        ctx.fillStyle = '#52422e'; ctx.fillRect(p.size - .6, -.8, .65, 1.6); ctx.restore();
      } else if (p.kind === 'gun') {
        ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.rot); gunShape(ctx, p.size, 1); ctx.restore();
      } else if (p.kind === 'shard') {
        ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.rot); ctx.fillStyle = `rgba(${p.color},${.75 * (1 - k * .5)})`; ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(p.size * .6, -p.size * .5); ctx.lineTo(p.size * .4, p.size * .6); ctx.fill();
        ctx.strokeStyle = `rgba(239,249,255,${(.3 + .6 * Math.abs(Math.cos(p.rot))) * (1 - k)})`; ctx.lineWidth = .85;
        ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(p.size * .6, -p.size * .5); ctx.stroke(); ctx.restore();
      } else if (p.kind === 'chip' && p.material) {
        ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.rot); ctx.fillStyle = `rgba(${p.color},${1 - k * k})`;
        const len = p.size * (p.material === 'wood' ? 2.3 : 1.2);
        ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len, -p.size * .55); ctx.lineTo(len * .45, p.size * .72); ctx.fill(); ctx.restore();
      } else {
        ctx.fillStyle = `rgba(${p.color},${1 - k * k})`; ctx.fillRect(p.x - p.size / 2, y - p.size / 2, p.size, p.size);
      }
    }
  };
})();
