const fs = require('node:fs');

module.exports = async function effects(page) {
  const report = await page.evaluate((capture) => {
    const F = HP.fx, G = HP.game;
    const check = (v, m) => { if (!v) throw Error(m); };
    const canvas = document.createElement('canvas');
    canvas.width = 660; canvas.height = 420;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    const arrays = ['parts', 'tracers', 'rings', 'texts', 'flashes'];
    const clear = () => arrays.forEach(key => { F[key].length = 0; });
    const random = Math.random, decal = HP.decal, smoke = G.smokes, audio = HP.audio.play;
    let seed = 340, marks = 0;
    const canvasDecal = document.createElement('canvas').getContext('2d');
    const drawLayers = (level) => {
      F.draw(c, 0, level); F.draw(c, 1, level);
      c.save(); c.globalCompositeOperation = 'lighter'; F.draw(c, 2, level, 'E'); c.restore();
    };
    try {
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      HP.decal = (_, paint) => { marks++; paint(canvasDecal); };
      HP.audio.play = () => {};
      c.fillStyle = '#192128'; c.fillRect(0, 0, canvas.width, canvas.height);
      const samples = [
        ['Stone', (x,y) => F.impact(x,y,Math.PI,0,'stone')],
        ['Wood', (x,y) => F.impact(x,y,Math.PI,0,'wood')],
        ['Glass', (x,y) => F.glassBreak(x,y,0,0)],
        ['Muzzle residue', (x,y) => F.muzzle(x,y,0,0,{kind:'rifle'})],
        ['Electrical', (x,y) => F.sparks(x,y,0,0,12)],
        ['Melee contact', (x,y) => F.hitFx(x,y,0,0,1)],
        ['Dust', (x,y) => F.dust(x,y,0,12)],
        ['Smoke grenade', (x,y) => { G.smokes = [{x,y,r:44,level:0,life:8,t:2,seed:2}]; }],
        ['Glass in flight', (x,y) => F.glassBreak(x,y,Math.PI,0)]
      ];
      for (const [i, [label, spawn]] of samples.entries()) {
        clear(); G.smokes = []; seed = 340 + i;
        const x = i % 3 * 220, y = Math.floor(i / 3) * 140;
        c.save(); c.beginPath(); c.rect(x+1,y+1,218,138); c.clip();
        c.fillStyle = '#242e37'; c.fillRect(x+1,y+1,218,138);
        c.strokeStyle = '#293640'; c.lineWidth = 1; c.beginPath(); c.moveTo(x+10,y+70); c.lineTo(x+210,y+70); c.stroke();
        spawn(x+102, y+75);
        if (label === 'Wood') check(F.parts.every(p => p.kind !== 'spark'), 'Wood threw hot metal sparks');
        for (let n = 0; n < [9, 9, 8, 7, 7, 5, 24, 4, 22][i]; n++) F.update(1/120,1/120);
        drawLayers(0); G.drawTacAir(c,0,.5);
        c.fillStyle = '#c7d4de'; c.font = '13px system-ui'; c.fillText(label,x+12,y+20); c.restore();
      }
      const sheet = capture ? canvas.toDataURL('image/png').split(',')[1] : '';
      clear(); c.clearRect(0,0,660,420);
      F.dust(100,100,1,6); drawLayers(0);
      check(!c.getImageData(40,40,120,120).data.some(Boolean), 'Particle crossed floors');
      drawLayers(1);
      check(c.getImageData(40,40,120,120).data.some(Boolean), 'Dust invisible on its own floor');

      clear(); F.muzzle(140,120,.6,0,{kind:'rifle'});
      F.dropGun(140,120,0,0,true); F.glassBreak(140,120,0,0);
      F.blood(140,120,0,0,1); F.splash(140,120,0,0); F.hitFx(140,120,0,0,1);
      F.tracer(0,0,90,90,0); F.text(0,0,'test','#fff',0); F.addShake(6);
      check(F.parts.some(p=>p.pass==='L') && F.parts.some(p=>p.pass==='E'), 'Missing light or emission pass');
      for (let i=0; i<480; i++) F.update(1/120,1/120);
      check(arrays.every(key => !F[key].length) && F.shakeX === 0 && F.shakeY === 0, 'Transient effect did not clear');
      check(marks > 6, 'No settled debris');
      for (let i=0; i<1000; i++) F.p({kind:'chip',x:0,y:0,level:0});
      check(F.parts.length <= 900, 'Particle cap exceeded');
      return { sheet, marks, peak: F.parts.length };
    } finally {
      clear(); G.smokes = smoke; HP.decal = decal; HP.audio.play = audio; Math.random = random;
    }
  }, Boolean(process.env.HP_FX_SHEET));
  if (process.env.HP_FX_SHEET) fs.writeFileSync(process.env.HP_FX_SHEET,Buffer.from(report.sheet,'base64'));
  console.log('Effect layers, floor isolation, material response, settling and particle limit passed.');
};
