// Replay identical stick inputs at several frame rates in the normal player update.
module.exports = async page => {
  const measured = await page.evaluate(() => {
    const G = HP.game, stick = HP.input.move, T = HP.T;
    G.start(HP.missions.gala);
    const p = G.player, rows = Array(28).fill('#' + '.'.repeat(26) + '#');
    rows[0] = rows[27] = '#'.repeat(28);
    const room = new HP.Level(rows, 0);
    G.levels[0] = room;
    G.enemies = [];
    const origin = 8 * T;
    const check = (ok, label) => { if (!ok) throw Error(label); };
    function reset() {
      p.x = p.y = origin; p.vx = p.vy = 0; p.level = 0;
      p.stance = 'stand'; p.an.gait = 0; p.an.runGait = false;
    }
    function step(x, y, frames, hz = 60) {
      Object.assign(stick, {x, y, mag: Math.hypot(x, y)});
      for (let i = 0; i < frames; i++) p.s_normal(1 / hz, 1 / hz, room);
    }
    const travel = [30, 60, 120].map(hz => {
      reset(); step(1, 0, hz, hz);
      const release = p.x;
      step(0, 0, hz / 2, hz);
      check(p.vx === 0 && p.x - release < 14, 'sprint braking at ' + hz);
      return p.x - origin;
    });
    check(Math.max(...travel) - Math.min(...travel) < .03, 'frame-rate dependent travel ' + travel);
    const speeds = [.04, .08, .4, .54, .56, .7, .91, .93, 1].map(mag => {
      reset(); step(mag, 0, 45);
      if (mag === .08) check(p.an.gait > 0 && !p.an.runGait, 'slow stick should advance walk cycle');
      return p.vx;
    });
    check(speeds[0] === 0 && speeds.every((v, i) => !i || v > speeds[i - 1]), 'analog speeds ' + speeds);
    check(speeds[4] - speeds[3] < 8 && speeds[7] - speeds[6] < 8, 'old speed thresholds still jump');
    reset(); step(1, 0, 45);
    const turn = p.x;
    step(-1, 0, 3);
    check(p.vx < 0 && p.x - turn < 6, 'reverse took too long to bite');
    reset(); step(Math.SQRT1_2, Math.SQRT1_2, 45);
    check(Math.abs(Math.hypot(p.vx,p.vy) - speeds.at(-1)) < .01, 'diagonal speed');
    reset(); p.x = T + p.r; step(-1, 0, 20);
    check(p.vx === 0 && p.an.gait === 0 && p.an.groundSpeed < .01, 'wall push accumulated movement');
    step(1, 0, 1);
    check(p.x > T + p.r, 'wall release delayed');
    reset(); p.stance = 'crouch'; step(1, 0, 45); const crouch = p.vx;
    reset(); p.stance = 'prone'; step(1, 0, 45);
    check(p.vx > 0 && p.vx < crouch && crouch < speeds[5], 'stance caps');
    return { travel, speeds };
  });
  console.log('  stride ' + JSON.stringify(measured));
};
