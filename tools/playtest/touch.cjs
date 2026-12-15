const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Telemetry supplies destination and button geometry. All actions go through
// Chromium touch events on the game's canvas, including simultaneous stick/ACT.
async function controls(page) {
  const client = await page.createCDPSession();
  const fingers = new Map();
  const send = (type) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] });
  async function touch(id, point) {
    const type = !point ? 'touchEnd' : fingers.has(id) ? 'touchMove' : 'touchStart';
    if (point) fingers.set(id, { id, x: point.x, y: point.y });
    else fingers.delete(id);
    await send(type);
  }
  async function tap(point, duration = 85) {
    await touch(2, point);
    await wait(duration);
    await touch(2, null);
    await wait(100);
  }
  async function press(id, duration) {
    const button = await page.evaluate((id) => {
      const b = HP.input.buttons.find((b) => b.id === id && !b.hidden && !HP.wraith?.hideButton(b,HP.game.player));
      return b && { x: b.x, y: b.y };
    }, id);
    if (!button) throw Error('Missing touch control ' + id);
    if (id !== 'fire' || await page.evaluate(() => HP.game.player.focusOn)) {
      await tap(button, duration);
      return;
    }
    // Point the physical aiming stick at a guard and track the guard while the thumb is down.
    const until = Date.now() + (duration || 180);
    await touch(2, button);
    try {
      do {
        const point = await page.evaluate(button => {
          const g = HP.game, p = g.player, level = g.levels[p.level];
          const origin = p.cover?.peek || p;
          const guards = g.enemies.filter(e => !e.dead && !e.grabbed && !e.gdSurr && e.type !== 'dog' &&
            e.level === p.level && e.shownA > .3 && level.los(origin.x, origin.y, e.x, e.y));
          guards.sort((a,b) => HP.dist(p.x,p.y,a.x,a.y) - HP.dist(p.x,p.y,b.x,b.y));
          const target = guards[0];
          if (!target) return button;
          const angle = Math.atan2(target.y-p.y, target.x-p.x);
          const radius = HP.input.buttons.find(b => b.id === 'fire').rr * .86;
          return { x:button.x+Math.cos(angle)*radius, y:button.y+Math.sin(angle)*radius };
        }, button);
        await touch(2, point);
        await wait(55);
      } while (Date.now() < until);
    } finally {
      await touch(2, null);
    }
  }
  let stick;
  async function steer(x, y) {
    if (!fingers.has(1)) {
      stick = await page.evaluate(() => {
        const pad = HP.input.portraitMove;
        return { x: pad?.x ?? innerWidth * .2, y: pad?.y ?? innerHeight * .71, r: 62 * (HP.input.uiScale || 1) };
      });
      await touch(1, stick);
    }
    await touch(1, { x: stick.x + x * stick.r, y: stick.y + y * stick.r });
  }
  async function release() {
    if (fingers.has(1)) await touch(1, null);
  }
  async function nudge(x, y, ms, id) {
    await steer(x, y);
    if (id) await press(id);
    await wait(ms);
    await release();
    await wait(70);
  }
  async function state() {
    return page.evaluate(() => {
      const G = HP.game,
        p = G.player,
        t = HP.story.tut;
      return {
        screen: HP.ui.screen,
        done: G.done,
        won: G.result,
        phase: t.i,
        tier: p.level,
        mission: G.mission.id,
        at: [p.x / 48, p.y / 48],
        posture: p.stance,
        mode: p.state,
        act: p.ctx?.label,
        melee: p.meleeCtx?.label,
        focus: p.focusOn,
        cover: !!p.cover,
        dragging: !!p.drag,
        objective: G.objective()?.text,
        targets: G.enemies
          .filter((e) => !e.dead && p.level === e.level)
          .map((e) => ({ type: e.type, at: [e.x / 48, e.y / 48], pos: HP.worldToScreen(e.x, e.y) })),
      };
    });
  }
  async function posture(mode) {
    const s = await state();
    if ((mode === 'sneak' && s.posture === 'stand') || (mode !== 'sneak' && s.posture !== 'stand'))
      await press('stance');
  }
  async function walk(x, y, mode = 'walk', limit = 10000, stalk = false, act = null, stalkId = 0) {
    await posture(mode);
    const started = Date.now(),
      level = (await state()).tier;
    try {
      while (Date.now() - started < limit) {
        const v = await page.evaluate(
          ({ x, y, stalk, level, act, stalkId }) => {
            const G = HP.game,
              p = G.player,
              L = G.levels[p.level],
              e = G.enemies[stalkId];
            if (
              G.done ||
              p.level !== level ||
              (act &&
                p.ctx?.label?.includes(act) &&
                Math.hypot(p.x / 48 - x - 0.5, p.y / 48 - y - 0.5) < 1.8) ||
              (stalk && (!e || e.dead || (p.meleeCtx?.kind === 'takedown' && p.meleeCtx.e === e)))
            )
              return { stop: true };
            const dest = stalk
              ? { x: e.x - Math.cos(e.ang) * 30, y: e.y - Math.sin(e.ang) * 30 }
              : { x: (x + 0.5) * 48, y: (y + 0.5) * 48 };
            if (!stalk && Math.hypot(p.x - dest.x, p.y - dest.y) < 15) return { stop: true };
            const path = L.path(p.x, p.y, dest.x, dest.y, null);
            const next =
              (path || []).find((q, i) => i < path.length - 1 && Math.hypot(q.x - p.x, q.y - p.y) > 12) ||
              dest;
            return { a: Math.atan2(next.y - p.y, next.x - p.x) };
          },
          { x, y, stalk, level, act, stalkId },
        );
        if (v.stop) return;
        const m = mode === 'run' ? 1 : mode === 'sneak' ? 0.55 : 0.64;
        await steer(Math.cos(v.a) * m, Math.sin(v.a) * m);
        await wait(55);
      }
    } finally {
      await release();
      await wait(65);
    }
  }
  // Stealth walk: plans around what guards and cameras can see right now (the game's own
  // path search with a sight cost), holds in cover while the next tiles are watched, and
  // moves again when the watcher turns away. Reads state only; movement is the touch stick.
  async function sneak(x, y, opts = {}) {
    const { limit = 9000, act = null, mode = 'sneak', patience = 9 } = opts;
    await posture(mode);
    const started = Date.now(),
      level = (await state()).tier;
    let held = false;
    try {
      while (Date.now() - started < limit) {
        const v = await page.evaluate(
          ({ x, y, level, act, patience }) => {
            const G = HP.game,
              p = G.player,
              L = G.levels[p.level],
              now = performance.now();
            if (
              G.done ||
              p.level !== level ||
              (act && p.ctx?.label?.includes(act) && Math.hypot(p.x / 48 - x - 0.5, p.y / 48 - y - 0.5) < 1.8)
            )
              return { stop: true };
            const dest = { x: (x + 0.5) * 48, y: (y + 0.5) * 48 };
            if (Math.hypot(p.x - dest.x, p.y - dest.y) < 15) return { stop: true };
            const mul = (p.stance === 'prone' ? 0.3 : p.stance === 'crouch' ? 0.58 : 1) * (HP.M?.vis ?? 1);
            const watchers = G.enemies.filter((e) => !e.dead && e.level === p.level && !(e.blind > 0) && !e.gko);
            const cams = (G.cams || []).filter((c) => !c.dead && !c.off && c.level === p.level);
            const hot = G.alert >= 2 || watchers.some((e) => e.state === 'combat');
            const diff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
            const danger = (qx, qy) => {
              let worst = 0;
              const vis = Math.max(0.04, Math.min(1, G.lightAt(p.level, qx, qy) * 1.05 * mul));
              for (const e of watchers) {
                const d = Math.hypot(qx - e.x, qy - e.y),
                  R = e.def.vision * (0.2 + 0.8 * Math.max(e.def.scope || 0, vis)) * 1.1;
                if (d > R) continue;
                const da = diff(e.aim ?? e.ang, Math.atan2(qy - e.y, qx - e.x));
                if (da > e.def.fov * 1.25 + 0.12 && d > 64) continue;
                if (!L.los(e.x, e.y, qx, qy)) continue;
                worst = Math.max(worst, (0.55 + 2.4 * (1 - d / R)) * (vis * 1.25 + 0.15));
              }
              for (const c of cams) {
                const d = Math.hypot(qx - c.x, qy - c.y);
                if (d > 430 || diff(c.ang, Math.atan2(qy - c.y, qx - c.x)) > 0.6 || !L.los(c.x, c.y, qx, qy)) continue;
                worst = Math.max(worst, 2);
              }
              return worst;
            };
            const S = (window.__sneak ||= {});
            if (S.key !== x + ',' + y + ',' + level) Object.assign(S, { key: x + ',' + y + ',' + level, path: null, at: 0, hold: 0, push: 0, tick: now });
            const dt = Math.min(0.3, (now - S.tick) / 1000);
            S.tick = now;
            if (!S.path || now - S.at > 320) {
              const memo = new Map();
              const avoid = (tx, ty) => {
                const k = ty * 512 + tx;
                let c = memo.get(k);
                if (c == null) {
                  const s = danger((tx + 0.5) * 48, (ty + 0.5) * 48);
                  c = s > 0 ? 5 + s * 14 : 0;
                  memo.set(k, c);
                }
                return c;
              };
              S.path = L.path(p.x, p.y, dest.x, dest.y, { avoid }) || L.path(p.x, p.y, dest.x, dest.y, null);
              S.at = now;
            }
            const ahead = (S.path || []).filter((q, i) => i < S.path.length - 1 && Math.hypot(q.x - p.x, q.y - p.y) > 12);
            // drop waypoints already passed
            while (ahead.length > 1 && Math.hypot(ahead[1].x - p.x, ahead[1].y - p.y) < Math.hypot(ahead[1].x - ahead[0].x, ahead[1].y - ahead[0].y)) ahead.shift();
            const next = ahead[0] || dest,
              far = ahead[1] || next;
            const here = danger(p.x, p.y),
              front = Math.max(danger(next.x, next.y), danger(far.x, far.y));
            if (S.push > 0) S.push -= dt;
            const limitS = hot || S.push > 0 ? 9 : 0.1;
            if (front > limitS && here <= limitS) {
              S.hold += dt;
              if (S.hold > patience) { S.hold = 0; S.push = 2.5; }
              return { hold: true };
            }
            if (front <= limitS) S.hold = Math.max(0, S.hold - dt * 0.5);
            return { a: Math.atan2(next.y - p.y, next.x - p.x), fast: here > 0.1 && !hot };
          },
          { x, y, level, act, patience },
        );
        if (v.stop) return;
        if (v.hold) {
          if (!held) await release();
          held = true;
          await wait(90);
          continue;
        }
        held = false;
        const m = mode === 'run' ? 1 : mode === 'sneak' ? 0.55 : 0.64;
        await steer(Math.cos(v.a) * m, Math.sin(v.a) * m);
        await wait(55);
      }
    } finally {
      await release();
      await wait(65);
    }
  }
  async function tag(index = 0, count = 1) {
    const targetId = await page.evaluate(index => {
      const g = HP.game;
      const target = g.enemies.filter(e => !e.dead && e.level === g.player.level)[index];
      return g.enemies.indexOf(target);
    }, index);
    if (targetId < 0) return;
    if (!(await state()).focus) await press('focus');
    // The focus transition changes zoom, and a guard can move between marks.
    for (let i = 0; i < count; i++) {
      const point = await page.evaluate(id => {
        const g = HP.game, e = g.enemies[id];
        if (!g.player.focusOn || !e || e.dead || e.level !== g.player.level) return null;
        const pos = HP.worldToScreen(e.x, e.y);
        return pos.x >= 0 && pos.y >= 0 && pos.x < innerWidth && pos.y < innerHeight ? pos : null;
      }, targetId);
      if (!point) break;
      await tap(point);
    }
    await press('fire');
    await wait(350);
  }
  async function flashAt(index = 0) {
    const point = await page.evaluate((index) => {
      const p = HP.game.player,
        e = HP.game.enemies.filter((e) => !e.dead && e.level === p.level)[index],
        b = HP.input.buttons.find((b) => b.id === 'util');
      return e && { button: { x: b.x, y: b.y }, dx: e.x - p.x, dy: e.y - p.y, zoom: HP.render.cam.zoom };
    }, index);
    if (!point) return;
    await touch(2, point.button);
    await wait(300);
    const len = Math.max(1, Math.hypot(point.dx, point.dy)),
      travel = (Math.min(380, len) * point.zoom) / 4.4;
    await touch(2, {
      x: point.button.x + (point.dx / len) * travel,
      y: point.button.y + (point.dy / len) * travel,
    });
    await wait(220);
    await touch(2, null);
    await wait(1300);
  }
  return { wait, press, state, walk, sneak, tag, flashAt, nudge };
}
module.exports = { controls, wait };
