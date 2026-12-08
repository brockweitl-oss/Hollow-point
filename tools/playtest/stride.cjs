// Replay identical stick inputs at several frame rates in the normal player update.
module.exports = async page => {
  const measured = await page.evaluate(() => {
    const G = HP.game, stick = HP.input.move, T = HP.T;
    G.start(HP.missions.gala);
    const p = G.player, rows = Array(28).fill('#' + '.'.repeat(26) + '#');
    rows[0] = rows[27] = '#'.repeat(28);
    const room = new HP.Level(rows, 0);
    const originalLevel = G.levels[0];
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
    G.levels[0] = originalLevel;
    return { travel, speeds };
  });
  console.log('  stride ' + JSON.stringify(measured));
  // Render through the actual player draw stack, including loaded hero atlases.
  await page.evaluate(() => HP.anim.preload('hero'));
  await page.waitForFunction(() => HP.anim.pending === 0);
  const samples = await page.evaluate(() => {
    const G = HP.game, I = HP.input, A = HP.anim, p = G.player;
    const canvas = document.createElement('canvas');
    canvas.width = 480; canvas.height = 100;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#48525c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const draw = A.draw, poses = [];
    let pose;
    A.draw = function(c, ch, clip, frame, angle, x, y, opts) {
      if (ch === 'hero' && !opts?.shadowOnly) {
        if (clip.startsWith('l_')) pose.legs = { angle, frame };
        else pose.upper = clip;
      }
      return draw.apply(A, arguments);
    };
    try {
      p.state = 'normal'; p.stance = 'stand'; p.target = null; p.reloadT = 0;
      p.firing = false; p.an.fireAt = -10; p.moveAng = 0; p.an.gait = .22; p.an.groundSpeed = 90;
      I.touchAimMode = false; I.mouse.used = true; I.aim.active = false;
      const angles = [100, 106, 102, 130, 105, 75];
      for (const [index, degrees] of angles.entries()) {
        p.ang = degrees * Math.PI / 180;
        if (index === 3) { I.mouse.used = false; I.mode = 'twin'; I.aim.active = true; }
        if (index === 5) { I.touchAimMode = true; I.aim.active = false; p.stance = 'crouch'; }
        pose = {};
        ctx.save(); ctx.translate(40 + index * 80, 47); ctx.scale(1.6, 1.6);
        ctx.translate(-p.x, -p.y); p.draw(ctx); ctx.restore(); poses.push(pose);
      }
    } finally { A.draw = draw; }
    return { poses, image: canvas.toDataURL('image/png').split(',')[1] };
  });
  if (process.env.HP_STRIDE_IMAGE) {
    require('node:fs').writeFileSync(process.env.HP_STRIDE_IMAGE, Buffer.from(samples.image, 'base64'));
  }
  const poses = samples.poses;
  if (!poses.slice(0, 5).every(p => p.upper.endsWith('_aim')) || !poses[5].upper.endsWith('_low'))
    throw Error('Weapon readiness did not follow manual aim: ' + JSON.stringify(poses));
  if (![0, 1, 2, 5].every(i => poses[i].legs.angle === 0) ||
      ![3, 4].every(i => Math.abs(poses[i].legs.angle) === Math.PI) ||
      poses[0].legs.frame === poses[3].legs.frame)
    throw Error('Unstable strafe/backstep transition: ' + JSON.stringify(poses));
};
