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
async function tr8(c) {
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
    if (++retries > (s.tier === 12 ? 12 : 6)) throw Error('Counter stalled in arena ' + s.tier);
    const e = s.targets.find((e) => e.type !== 'dog');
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
    } else if (s.tier === 2 || s.tier === 3 || s.tier === 12) {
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
    } else if (s.tier === 11 && retries < 3) {
      await c.walk(19, 10, 'sneak');
    } else {
      await approach();
      await c.tag();
      await c.press('fire', 1100);
    }
    if (retries > 1) await c.press('reload');
  }
}
module.exports = { tr1, tr4, tr7, tr8 };
