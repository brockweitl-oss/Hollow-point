async function tr1(c) {
  await c.walk(12, 6, 'run');
  await c.walk(11, 10, 'sneak');
  await c.wait(1400);
  await c.walk(0, 0, 'sneak', 12000, true);
  await c.press('melee');
  // Slow motion and animation finish on game time; a fixed wall-clock sleep misses ACT under load.
  const deadline = Date.now() + 12000;
  let state = await c.state();
  while (state.mode !== 'normal' || state.phase < 3) {
    if (Date.now() >= deadline) throw Error('Rear takedown did not finish');
    await c.wait(100); state = await c.state();
  }
  if (state.posture === 'stand') await c.press('stance');
  while (!state.dragging) {
    if (Date.now() >= deadline) throw Error('Body pickup timed out at ' + state.posture + ' / ' + state.act);
    state = await c.state();
    if (state.act === 'DRAG' && !state.dragging) await c.press('action');
    else await c.wait(120);
    state = await c.state();
  }
  while (!state.act || state.act === 'DRAG') {
    if (Date.now() >= deadline) throw Error('Body has no drop destination');
    await c.wait(80); state = await c.state();
  }
  await c.press('action');
}
async function tr4(c) {
  await c.walk(3, 1);
  await c.press('action');
  await c.walk(8, 12);
  await c.press('action');
  for (let attempt = 0; attempt < 4 && (await c.state()).phase < 3; attempt++) {
    if ((await c.state()).phase === 1) await c.walk(15, 11, 'sneak');
    await c.walk(26, 6, 'run');
    await c.wait(120);
  }
  const until = Date.now() + 35000;
  while ((await c.state()).phase === 3) {
    if (Date.now() > until) throw Error('Radio guard did not go down during the drill');
    // After a radio reset the guard starts below the landscape viewport.
    // Advance into the lane and keep aiming until the drill confirms the kill.
    await c.walk(26, 9, 'run', 900);
    await c.press('fire', 720);
    if ((await c.state()).phase === 3) await c.tag(0, 2);
  }
  if ((await c.state()).phase !== 4) throw Error('Did not reach the exfil reset panel');
  await c.walk(27, 2, 'run');
  await c.press('action');
  await c.walk(27, 3);
}
async function tr7(c) {
  await c.walk(11, 5, 'sneak');
  await c.nudge(1, 0, 500);
  await c.press('action');
  await c.wait(1000);
  await c.press('melee');
  await c.wait(850);
  await c.walk(4, 7, 'sneak');
  await c.nudge(-1, 0, 700);
  await c.press('action');
  await c.wait(800);
  await c.nudge(0, 1, 1100);
  await c.press('action');
  await c.wait(1700);
  await c.press('action');
  await c.wait(2100);
  await c.walk(4, 5, 'sneak');
  await c.nudge(-1, 0, 650);
  await c.press('action');
  await c.wait(800);
  await c.nudge(-1, 0, 240, 'action');
  await c.wait(850);
  await c.walk(3, 7, 'sneak');
  await c.nudge(1, 0, 450);
  await c.press('action');
  await c.wait(3100);
  await c.walk(7, 7, 'sneak');
  await c.press('action');
  await c.wait(1700);
}
async function tr8(c, page) {
  let prev = -1,
    retries = 0;
  while (true) {
    const s = await c.state();
    if (s.done) return;
    if (s.tier !== prev) {
      console.log('  ' + s.objective);
      prev = s.tier;
      retries = 0;
    }
    if (++retries > (s.tier === 10 ? 12 : 6)) throw Error('Counter stalled in arena ' + s.tier);
    const e = s.targets[0];
    const approach = async () => {
      if (e) await c.walk(Math.floor(e.at[0]) - 1, Math.floor(e.at[1]) + 1, 'run', 4500);
    };
    if (s.tier === 0) {
      await c.walk(0, 0, 'sneak', 12000, true);
      await c.press('melee');
      await c.wait(850);
    } else if (s.tier === 1 || s.tier === 8) {
      await c.walk(15, 4, 'run');
      await c.wait(350);
      await c.walk(8, 7, 'run');
      await c.walk(19, 10, 'run');
    } else if (s.tier === 2) {
      // Throw from outside the shotgun's immediate reach and mark the heavy
      // only after the flash has actually landed. A frontal kill after he
      // recovers resets the drill, even if the flash hit him earlier.
      if (!e) continue;
      await c.walk(Math.floor(e.at[0]) - 4, Math.floor(e.at[1]), 'run', 3500);
      await c.flashAt();
      const blind = await page.waitForFunction(() => {
        const g = HP.game;
        return g.player.level !== 2 || g.enemies.some(enemy =>
          enemy.level === 2 && !enemy.dead && enemy.blind > .4);
      }, { timeout:2200 }).then(() => true, () => false);
      if (blind && (await c.state()).tier === 2) await c.tag(0, 3);
    } else if (s.tier === 3 || s.tier === 10) {
      await approach();
      await c.flashAt();
      await c.tag();
      await c.press('fire', 1200);
    } else if (s.tier === 4) {
      if (!s.cover) {
        await c.walk(6, 5, 'sneak');
        await c.nudge(0, -0.5, 450);
        await c.press('cover');
      }
      await c.press('fire', 1600);
    } else if (s.tier === 6) {
      await c.walk(6, 5, 'sneak');
      await c.nudge(0, -0.5, 450);
      await c.press('cover');
      await c.wait(300);
      if ((await c.state()).cover) await c.press('cover');
      await c.walk(19, 10, 'sneak');
    } else {
      await approach();
      await c.tag();
      await c.press('fire', 1100);
    }
    if (retries > 1) await c.press('reload');
  }
}
// THE KILL HOUSE. The BASIC WING is played room by room with real touch input (touch.cjs). The ADVANCED WING and the
// OPPOSITION GALLERY are then walked by touch (in through each door, out again) with each room's task completed by script.
async function killhouse(c, page) {
  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const info = () =>
    ev(() => {
      const t = HP.story.tut, G = HP.game, p = G.player, st = G.mission.tutorial.steps[t.i], next = G.mission.tutorial.steps[t.i + 1];
      const saved = (JSON.parse(localStorage.getItem('hp_profile') || '{}').train || {});
      return {
        i: t.i, over: t.over, done: G.done, screen: HP.ui.screen, room: st && st.room ? st.room.id : st ? 'stairs' : null, wing: st && st.room && st.room.wing,
        k: st && st.room ? st.room.steps.findIndex((q) => q.obj === st.obj) : 0, n: st && st.room ? st.room.steps.length : 1, obj: st && st.obj, at: st && st.at,
        nextCp: next && next.cp, level: p.level, pos: [p.x / 48, p.y / 48], act: p.ctx?.label, cover: !!p.cover, cleared: Object.keys(saved.kh || {}), flag: saved.killhouse,
        foes: G.enemies.map((e, i) => ({ i, dead: e.dead, state: e.state, sus: e.sus, at: [e.x / 48, e.y / 48] })).filter((e) => !e.dead),
      };
    });
  const local = (x, y) => ev((x, y) => HP.game.mission.tutorial.steps[HP.story.tut.i].room.f.t(x, y), x, y);
  const moved = async (i, ms = 6000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const s = await info();
      if (s.i !== i || s.over) return true;
      await c.wait(80);
    }
    return false;
  };
  const finger = (x, y) => page.touchscreen.touchStart(x, y);
  const button = (id) => ev((id) => { const b = HP.input.buttons.find((b) => b.id === id && !b.hidden); return b && { x: b.x, y: b.y }; }, id);
  const act = async (label, ms = 5000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if ((await info()).act?.includes(label)) return c.press('action');
      await c.wait(80);
    }
    throw Error('ACT never offered ' + label + ', showed ' + (await info()).act);
  };

  // ---------------- one handler per basic room step, all of it touch ----------------
  const basic = {
    move: async (s) => {
      if (s.k === 0) return c.walk(...s.at, 'run');
      const f = await finger(560, 140);
      for (const x of [530, 500, 470, 440]) { await f.move(x, 170); await c.wait(40); }
      await f.end();
    },
    sneak: async (s) => {
      await c.walk(...s.at, 'sneak');
      if (s.k === 0) await c.wait(1300);
    },
    takedown: async (s) => {
      await c.walk(0, 0, 'sneak', 12000, true, null, s.foes[0].i);
      await c.press('melee');
    },
    body: async (s) => {
      const body = await local(4, 6);
      await c.walk(...body, 'sneak', 7000, false, 'DRAG');
      await act('DRAG');
      await c.walk(...(await local(10, 10)), 'sneak', 15000);
      const end = Date.now() + 5000;
      let v = await info();
      while (!v.act || v.act === 'DRAG') {
        if (Date.now() > end) throw Error('Body has no drop destination');
        await c.wait(80);
        v = await info();
      }
      await c.press('action');
    },
    shoot: async (s) => {
      if (s.k === 1) return c.press('reload');
      await c.walk(...(await local(6, 4)), 'sneak');
      await c.press('fire', 1100);
    },
    cover: async (s) => {
      if (!(await info()).cover) {
        await c.walk(...s.at, 'sneak');
        const crate = await local(6, 6);
        await c.nudge(Math.sign(crate[0] - s.at[0]) * 0.5, 0, 450);
        await c.press('cover');
        await c.wait(250);
      }
      if (s.k === 1) await c.press('fire', 1600);
    },
    roll: async () => c.nudge(-1, 0, 500, 'roll'),
    coin: async (s) => {
      if (s.k === 1) return c.sneak(...s.at, { limit: 14000 });
      const q = await ev((t) => { const p = HP.game.player; return { dx: (t[0] + 0.5) * 48 - p.x, dy: (t[1] + 0.5) * 48 - p.y, zoom: HP.render.cam.zoom }; }, await local(5, 2));
      const b = await button('util'), len = Math.hypot(q.dx, q.dy), travel = (Math.min(380, len) * q.zoom) / 4.4;
      const f = await finger(b.x, b.y);
      await c.wait(320);
      await f.move(b.x + (q.dx / len) * travel, b.y + (q.dy / len) * travel);
      await c.wait(240);
      await f.end();
      await c.wait(900);
    },
    noticed: async (s) => {
      const noticed = () => ev(() => !!HP.story.tut.S.n);
      if (!(await noticed())) {
        // The guard cannot see the entrance. Round the top of the partition
        // and edge along its far face until suspicion registers.
        await c.walk(...(await local(4, 2)), 'walk', 6500);
        const peek = await local(7, 6);
        for (let n = 0; n < 14 && !(await noticed()); n++) await c.walk(...peek, 'walk', 400);
        if (!(await noticed())) return;
        await c.walk(...(await local(2, 2)), 'run', 5000);
      }
      await c.walk(...(await local(1, 6)), 'sneak', 6500);
      await moved(s.i, 15000);
    },
    doors: async (s) => {
      if (s.k === 0) {
        // Leave the Noticed room around the south end of its partition. The
        // guard can return along the central aisle after the drill clears.
        const exit = await ev(() => {
          const room = HP.game.mission.tutorial.steps.find(st => st.room?.id === 'noticed')?.room;
          return room && { gate: room.f.t(10, 6), south: room.f.t(1, 10),
            turn: room.f.t(5, 10), approach: room.f.t(9, 8) };
        });
        if (exit && s.pos[0] > exit.gate[0] + 1) {
          if (s.pos[0] > exit.turn[0] + 1) {
            await c.walk(...exit.south, 'sneak');
            await c.walk(...exit.turn, 'sneak');
          }
          await c.walk(...exit.approach, 'sneak');
          await c.walk(...exit.gate, 'sneak');
        }
        await c.walk(...(await local(4, 6)), 'walk');
        return c.walk(...s.at, 'walk');
      }
      if (s.k === 3) return c.walk(...s.at);
      if (s.k === 1) { await c.walk(...s.at, 'walk', 7000, false, 'SEARCH'); return act('SEARCH'); }
      if (await ev(() => HP.bag.open)) {
        await page.tap('[data-bag="close"]');
        await page.waitForFunction(() => !HP.bag.open);
      }
      await c.walk(...s.at, 'walk', 7000, false, 'UNLOCK');
      await act('UNLOCK');
    },
  };
  let s = await info(), tries = 0, at = -1;
  if (s.room !== 'move') throw Error('Kill House did not start at the first room: ' + s.room);
  while (s.wing === 'basic') {
    if (s.i !== at) { at = s.i; tries = 0; console.log('  touch  ' + s.room + ' · ' + s.obj); }
    if (++tries > 6) throw Error('Stalled in ' + s.room + ' at ' + s.obj);
    await basic[s.room](s);
    await moved(s.i, s.room === 'coin' && s.k === 0 ? 4000 : 2500);
    s = await info();
  }
  if (s.cleared.length !== 10 || s.flag !== 1) throw Error('Basic wing not saved: ' + s.cleared.join() + ' flag ' + s.flag);
  console.log('  basic wing clear by touch: ' + s.cleared.join(', '));

  // ---------------- every later room: in through its door by touch, task by script, out again by touch ----------------
  const solve = (step) =>
    ev((step) => {
      const G = HP.game, p = G.player, t = HP.story.tut, S = t.S, st = G.mission.tutorial.steps[t.i], r = st.room, f = r.f, id = r.id;
      const kill = (e, o = {}) => e.kill(Object.assign({ ang: 0 }, o));
      const go = (q) => { p.x = (q[0] + 0.5) * 48; p.y = (q[1] + 0.5) * 48; };
      const behind = (e, d) => { p.x = e.x - Math.cos(e.ang) * d; p.y = e.y - Math.sin(e.ang) * d; p.ang = e.ang; };
      if (id === 'focus') {
        if (step === 0) { p.focusOn = true; p.tags = S.es.slice(0, 2).map((e) => ({ e, ox: 0, oy: 0 })); }
        else { if (p.focusOn) p.endFocus(false); S.es.forEach((e) => kill(e, { head: true, silent: true })); }
      } else if (id === 'flash' || id === 'smoke' || id === 'frag') G.throwUtil(p, id, S.es[0].x, S.es[0].y + 60);
      else if (id === 'nv') { if (step === 0) p.toggleNV(); else kill(S.g, { takedown: true, silent: true }); }
      else if (id === 'laser') { if (step === 0) p.toggleLaser(); else kill(S.g, { head: true, silent: true }); }
      else if (id === 'grab') { if (step === 0) { p.stance = 'crouch'; behind(S.g, 30); } }
      else if (id === 'second') p.swap();
      else if (id === 'disguise') { p.x = S.g.x - 22; p.y = S.g.y; p.stance = 'crouch'; }
      else if (r.foe) {
        const k = r.foe;
        if (k === 'rifle' || k === 'hunter') { if (step === 0) go(f.t(15, 6)); else if (step === 1) go(f.t(7, 6)); else go(f.t(19, 10)); return; }
        if (k === 'sniper') return go(f.t(19, 10));
        if (k === 'heavy' || k === 'shield' || k === 'boss') S.g.blind = 2;
        if (k === 'striker') p.cover = {};
        kill(S.g, k === 'guard' ? { takedown: true, silent: true } : {});
        if (k === 'striker') p.cover = null;
      }
    }, step);
  const shut = (id) => ev((id) => { const r = HP.game.mission.tutorial.steps.find((q) => q.room && q.room.id === id).room, L = HP.game.levels[r.lv], d = L.doors.get(r.gate.ty * L.w + r.gate.tx); return !!d.kh && !L.walkable(r.gate.tx, r.gate.ty); }, id);
  const seen = [];
  while (!s.over && !s.done) {
    if (s.room === 'stairs') {
      console.log('  touch  ' + s.obj);
      await c.walk(...s.at, 'walk', 30000, false, 'STAIRS');
      await act('STAIRS');
      if (!(await moved(s.i, 5000))) throw Error('Stairs did not carry him up');
    } else if (s.k === 0) {
      if (await shut(s.room)) throw Error(s.room + ' is shut before entry');
      await c.walk(...s.nextCp.slice(0, 2), 'run', 30000);   // out of the last room, down the hall, in through this door
      if (!(await moved(s.i, 3000))) throw Error('Could not walk into ' + s.room + ' from ' + (seen[seen.length - 1] || 'the stairs') + ' at ' + (await info()).pos);
      if (!(await shut(s.room))) throw Error(s.room + ' door stayed open during its task');
      seen.push(s.room);
    } else {
      const id = s.room;
      if (id === 'dive') {
        const b = await button('roll'), st = await finger(169, 277);
        await st.move(169, 215);
        await c.wait(250);
        const rl = await finger(b.x, b.y);
        await c.wait(480);
        await rl.end();
        await st.end();
      } else if (id === 'grab') {
        await solve(s.k - 1);
        await act(s.k === 1 ? 'GRAB' : 'INTERROGATE');
      } else if (id === 'disguise') {
        await solve(0);
        await act('DISGUISE');
      } else if (/^vs_(rifle|hunter)$/.test(id)) {
        for (let n = 0; n < 3; n++) { await solve(n); await c.wait(450); }
      } else await solve(s.k - 1);
      if (!(await moved(s.i, id === 'disguise' ? 9000 : 6000))) throw Error('Scripted task did not complete in ' + id + ': ' + s.obj);
      if (s.k === s.n - 1) {
        const v = await info();
        if (!v.cleared.includes(id)) throw Error(id + ' not saved');
        if (await shut(id)) throw Error(id + ' door still shut after its task');
        await ev(() => { const p = HP.game.player; if (p.hostage) p.releaseHostage(); p.grabE = null; p.stance = 'stand'; });
      }
    }
    s = await info();
  }
  if (seen.length !== 21) throw Error('Rooms entered by touch: ' + seen.length + ' of 21: ' + seen.join());
  await page.waitForFunction(() => HP.ui.screen === 'training' && HP.profile.train?.killhouse === 1 && Object.keys(HP.profile.train.kh || {}).length === 31, { timeout: 8000 });
  const marks = await ev(() => [...document.querySelectorAll('#tr-body [data-kh]')].filter((e) => e.textContent.includes('Completed')).length);
  if (marks !== 31) throw Error('Room list shows ' + marks + ' of 31 cleared');
  return 'basic wing by touch (10 rooms), then 21 advanced and gallery rooms entered and left by touch with scripted tasks; 31 rooms saved.';
}
module.exports = { tr1, tr4, tr7, tr8, killhouse };
