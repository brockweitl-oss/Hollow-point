const assert=require('node:assert/strict');
// Matched receipts from real settlement code, independent of path duration.
module.exports=async t=>{
  const rows=await t.evaluate(()=>{
    const p=HP.profile,g=HP.game,rows=[];
    for(const id of ['tower','docks','club','villa','grid']){
      for(const discovered of [false,true]){
        // Match the career too. First-clear rewards and achievements otherwise pay only in the first run.
        const pair=[], starting=JSON.stringify(p);
        for(const exchanges of [0,100]){
          for(const key of Object.keys(p))delete p[key];
          Object.assign(p,JSON.parse(starting));
          p.mission=id;HP.run=null;HP.go('play');
          p.stash=p.stash.slice(0,2);p.equip=[0,-1];
          while(p.stash.length<23)p.stash.push({id:'pistol',rar:0});
          g.stats.spotted=discovered?1:0;
          const items=Object.keys(HP.WEAPONS).map(k=>HP.makeWeapon(k,0));
          const [a,b,c]=[...new Map(items.map(w=>[w.id,w])).values()];
          g.player.weapons=[a,b].map(w=>Object.assign(w,{stash:true}));
          g.player.wi=0;
          g.pickups=[{kind:'weapon',data:c}];
          for(let n=0;n<exchanges;n++)g.player.takeWeapon(g.pickups[0]);
          g.bag.items=[{wd:Object.assign(HP.makeWeapon('pistol',0),{fieldGold:7}),x:0,y:0},
            {wd:Object.assign(HP.makeWeapon('pistol',0),{fieldGold:12}),x:2,y:0}];
          g.done=true;g.stats.time=60;HP.ui.results(true);
          const r=p.lastReceipt;
          pair.push({slots:p.stash.length,overflow:r.overflow.count,value:r.overflow.gold,salv:r.salvage,count:r.field.count});
          HP.go('title');
        }
        rows.push({id,discovered,pair});
      }
    }
    return rows;
  });
  for(const {id,pair} of rows){
    assert.deepEqual(pair[0],pair[1],id+' matched exchange rewards');
    assert.equal(pair[0].slots,24);assert.equal(pair[0].overflow,1);
    assert.equal(pair[0].count,2);assert.ok([7,12].includes(pair[0].value));
  }
  console.log('Twenty receipts, 23-slot overflow and matched zero/100 exchange salvage passed.');
};