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
      const b = HP.input.buttons.find((b) => b.id === id && !b.hidden);
      return b && { x: b.x, y: b.y };
    }, id);
    if (!button) throw Error('Missing touch control ' + id);
    await tap(button, duration);
  }
  const stick = await page.evaluate(() => ({
    x: innerWidth * 0.2,
    y: innerHeight * 0.71,
    r: 62 * HP.input.uiScale,
  }));
  async function steer(x, y) {
    if (!fingers.has(1)) await touch(1, stick);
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
        const m = mode === 'run' ? 1 : mode === 'sneak' ? 0.78 : 0.64;
        await steer(Math.cos(v.a) * m, Math.sin(v.a) * m);
        await wait(55);
      }
    } finally {
      await release();
      await wait(65);
    }
  }
  async function tag(index = 0, count = 1) {
    let s = await state();
    if (!s.focus) await press('focus');
    s = await state();
    const pos = s.targets[index]?.pos;
    if (pos && pos.x >= 0 && pos.y >= 0 && pos.x < 844 && pos.y < 390) for (let i = 0; i < count; i++) await tap(pos);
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
  return { wait, press, state, walk, tag, flashAt, nudge };
}
module.exports = { controls, wait };
