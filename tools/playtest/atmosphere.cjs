'use strict';
const assert = require('node:assert/strict');

module.exports = async function atmosphere(page) {
  const cases = [
    ['tower', 1, 'vent'], ['tower', 0, 'tape'], ['docks', 0, 'cargo'],
    ['hospital', 1, 'hbed'], ['club', 0, 'djbooth'], ['casino', 1, 'roulette'],
    ['grid', 0, 'server'], ['gala', 0, 'sculpture']
  ];
  try {
    for (const reduce of [false, true]) {
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }]);
      const checked = await page.evaluate((cases, reduce) => {
        const G=HP.game, R=HP.render, N=HP.noir;
        const original=[R.t,R.quality];
        const canvas=document.createElement('canvas');
        canvas.width=420; canvas.height=240;
        const c=canvas.getContext('2d',{willReadFrequently:true});
        const blank=canvas.toDataURL();
        function sample(t,draw) {
          R.t=t;
          c.clearRect(0,0,420,240);
          c.save(); draw(); c.restore();
          return canvas.toDataURL();
        }
        try {
          for(const [id,index,kind] of cases) {
            const check=(ok,label)=>{if(!ok)throw Error(id+' '+kind+' '+label);};
            G.start(HP.missions[id]);
            const L=R.ensureLevel(G.levels[index]), s=L.noir;
            const obj=[...s.low,...s.tall].find(a=>a.kind===kind);
            check(obj,'missing prop');
            const draw=()=>{
              c.translate(210-obj.x,120-obj.y);
              N.machines(c,L,(x,y)=>x===obj.x&&y===obj.y,s.tall.includes(obj));
            };
            const tiles=L.t.join(''), light=L.light.slice(), seen=L.seen[obj.tile];
            R.quality=true;
            L.seen[obj.tile]=0;
            check(sample(0,draw)===blank,'visible before discovery');
            L.seen[obj.tile]=1;
            const first=sample(0,draw);
            check(first!==blank,'empty art');
            check((first===sample(.73,draw))===reduce,'motion preference');
            R.quality=false;
            check(sample(0,draw)===blank,'low quality budget');
            L.seen[obj.tile]=seen;
            if(kind==='vent'||kind==='cargo') {
              R.quality=true;
              const offset=kind==='vent'?160-s.right:220-s.left;
              const exterior=()=>N.backdrop(c,L,offset,115-s.south,1,420,240);
              const a=sample(0,exterior);
              check(a!==blank && (a===sample(1.5,exterior))===reduce,'exterior motion');
              const inside=c.getImageData(kind==='vent'?0:221,0,150,110);
              check(!inside.data.some(Boolean),'backdrop crossed map edge');
            }
            check(tiles===L.t.join('')&&light.every((v,i)=>v===L.light[i]),'changed map or exposure');
          }
          return cases.length;
        } finally { [R.t,R.quality]=original; }
      },cases,reduce);
      assert.equal(checked,cases.length);
    }
  } finally { await page.emulateMediaFeatures([]); }
  console.log('Atmosphere passed for eight prop groups and both exteriors, including reduced motion and low quality.');
};
