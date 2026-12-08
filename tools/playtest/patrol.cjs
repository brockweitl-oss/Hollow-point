module.exports = async function patrol(page) {
  const result = await page.evaluate(() => {
    const G = HP.game;
    G.start(HP.missions.tower);
    const original = G.levels[0], T = HP.T;
    const room = new HP.Level(['############','#..........#','#..........#','############'], 0);
    const audio = HP.audio.play;
    let steps = 0;
    HP.audio.play = id => { if (id === 'step') steps++; };
    try {
      G.levels[0] = room; G.player.level = 0;
      for (const type of ['guard','officer','heavy','striker']) {
        const walk = (hz, v) => {
          const e = new HP.Enemy(type,0,2*T,1.5*T,null,{face:0});
          e.perceive = () => {};
          e.state = 'testWalk'; steps = 0;
          for (let n=0; n<hz; n++) { e.vx=v; e.vy=0; e.update(1/hz); }
          return {e, steps};
        };
        const a = walk(30,90), b = walk(120,90);
        if (!a.steps || a.steps !== b.steps || Math.abs(a.e.an.gait-b.e.an.gait) > .001)
          throw Error(type+' gait changes with refresh rate');
        const e = a.e; e.x = T+e.r; e.vx = -100; steps = 0;
        const phase = e.an.gait;
        for (let i=0; i<60; i++) e.update(1/60);
        if (steps || e.an.travelSpeed > .01 || Math.abs(e.an.gait-phase) > .001)
          throw Error(type+' stepped against a wall');
        e.vy=65; e.update(1/60);
        if (Math.abs(e.an.travelAngle-Math.PI/2) > .01) throw Error(type+' faces through a wall while sliding along it');
      }
      return '30/120 Hz cadence, planted feet at walls and tangent movement verified for four guard types';
    } finally { G.levels[0] = original; HP.audio.play = audio; }
  });
  console.log(result);
};
