// A real registered worker in a clean profile. Stop the server before reloading.
const assert=require('node:assert/strict');
module.exports=async function offline(page){
  const {serveGame}=require('./server.cjs');
  const server=await serveGame();
  let stopped=false;
  try {
    await page.goto(server.url+'?offlineTest&pace');
    await page.waitForSelector('#scr-title.on');
    await page.tap('#scr-title [data-go=opts]');
    await page.tap('[data-setting=Saves]');
    await page.waitForFunction(()=>document.querySelector('#offline-install')?.textContent.startsWith('Save game offline'));
    await page.tap('#offline-install');
    await page.waitForFunction(()=>document.querySelector('#offline-install')?.textContent==='Offline game ready',{timeout:90000});
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    await server.close();stopped=true;
    await page.setOfflineMode(true);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForSelector('#scr-title.on');
    await page.evaluate(()=>{HP.audio.init();HP.profile.mission='yacht';HP.go('play')});
    await page.waitForFunction(()=>HP.anim.pending===0&&HP.game.time>.4&&HP.audio.buf.vo_dispatch_yacht?.length);
    const state=await page.evaluate(()=>[HP.game.mission.id,HP.anim.img.hero_l_walk.ok,Object.values(HP.anim.sheet).every(i=>i.ok)&&Object.values(HP.anim.img).every(i=>i.ok)]);
    assert.deepEqual(state,['yacht',true,true]);
    console.log('Cold boot with server stopped, previously unseen yacht scene, actor sheets and radio passed.');
  }finally{await page.setOfflineMode(false);if(!stopped)await server.close();}
};
