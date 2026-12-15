const assert=require('node:assert/strict');
module.exports=async function streaming(t) {
  t.setDefaultTimeout(25000);
  const measure=await t.evaluate(async()=>{
    const G=HP.game, R=HP.render;
    HP.profile.mission='tenement';
    HP.go('play');HP.pause();
    const samples=[], counts=[];
    const pixelBytes=()=>G.levels.reduce((total,l)=>total+['floorC','wallC','lowC','wallS','lowS']
      .reduce((sum,k)=>sum+(l[k]?l[k].height*l[k].width*4:0),0),0);
    const floors=G.levels.map((_,i)=>i);
    if(floors.length<3)throw Error('Expected several floors');
    const order=[...floors,...floors.slice(0,-1).reverse(),...floors], decal=G.decals[0].c;
    const first=G.levels[0], grid=first.t.join('');
    for(const i of order){
      G.player.level=i;
      const l=R.ensureLevel(G.levels[i]);
      if(!l.floorC?.width||!l.lowC?.width||!l.wallC?.height)throw Error('Missing layers at '+i);
      counts.push(G.levels.filter(q=>q.floorC).length);
      samples.push(Math.round(pixelBytes()/1048576));
      await new Promise(requestAnimationFrame);
    }
    const baseline=G.levels.reduce((s,l)=>s+l.pw*l.ph*14,0)/1048576;
    return {samples,counts,baseline:Math.round(baseline),same:decal===G.decals[0].c&&grid===first.t.join('')};
  });
  assert.ok(measure.same);
  assert.ok(Math.max(...measure.counts)===2);
  assert.ok(measure.baseline>Math.max(...measure.samples));
  console.log('Whiteout retained layer pixels in MiB',measure);
  for(const id of ['tower','docks','yacht','tenement']){
    await t.evaluate(id=>HP.audio.prepare(id),id);
    await t.waitForFunction(id=>HP.audio.buf['vo_dispatch_'+id]?.length,{},id);
    assert.ok(await t.evaluate(()=>Object.keys(HP.audio.buf).filter(k=>k.startsWith('vo_dispatch_')).length<=2));
  }
};