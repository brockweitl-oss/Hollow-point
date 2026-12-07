module.exports = async (page) => {
  await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  for (const mission of ['tower', 'club', 'gala']) {
    await page.evaluate(id => HP.game.start(HP.missions[id]), mission);
    const result = await page.evaluate(async () => {
      const G = HP.game, A = HP.anim, p = G.player;
      const enemies = Object.keys(HP.ENEMY).map(type => new HP.Enemy(type, p.level, 64, 64, null, {}));
      for (const e of enemies) A.preload(e.spr);
      A.preload('hero');
      for (let i=0; A.pending && i<600; i++) await new Promise(r=>setTimeout(r,50));
      const c=document.createElement('canvas'); c.width=c.height=128;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      let count=0;
      const check=(e,label)=>{
        ctx.clearRect(0,0,128,128); e.draw(ctx);
        const rgba=ctx.getImageData(38,40,54,51).data;
        let n=0; for(let i=3;i<rgba.length;i+=4) if(rgba[i]>50)n++;
        if(n<16) throw Error(e.type+' '+label+' only '+n+' pixels'); count++;
      };
      for (const e of enemies) {
        e.shownA=1; e.noSh=true; check(e,'idle');
        if(e.type==='dog') continue;
        for(const key of ['radio','callout','pulled']){e.playAnim(key);check(e,key);}
        e.gdSurr=true; check(e,'surrender'); e.gdSurrAt=G.time-2;check(e,'handsup');
        e.grabbed=true; p.victim=e; p.state='takedown'; p.tdD=1;
        for (const v of ['knee','choke','shot','throw']) {
          p.tdVar=v;
          for (const t of [.12,.51,.88]) {
            p.st=t; const [h,,k]=p.tdFrame();
            if(!A.get(e.spr,k)||!A.get('hero',h)) throw Error('missing '+e.spr+' '+k+' '+h);
            check(e,v+' '+t);
          }
        }
      }
      // A layered scene can fade a model again. Nested opacity must affect the sprite and its shadow.
      ctx.clearRect(0,0,128,128); ctx.save(); ctx.globalAlpha = .4;
      A.draw(ctx,'hero','l_stand',0,0,64,64,{alpha:.5}); ctx.restore();
      const rgba = ctx.getImageData(0,0,128,128).data;
      let peak = 0; for (let i=3;i<rgba.length;i+=4) peak = Math.max(peak,rgba[i]);
      if (peak < 49 || peak > 52) throw Error('Nested character opacity: '+peak);
      return [enemies.length,count];
    });
    console.log(mission + ': checked ' + result[1] + ' rendered poses across ' + result[0] + ' enemy types');
  }
};
