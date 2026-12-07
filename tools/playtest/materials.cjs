module.exports = async function materials(page) {
  await page.evaluate(() => {
    HP.game.start(HP.missions.gala);
    HP.ui.show('play');
    HP.audio.init();
  });
  await page.waitForFunction(() => ['door_latch','radio','power_up','step_wet','step'].every(id => HP.audio.buf[id]?.length));
  await page.evaluate(() => {
    const check = (v, m) => { if (!v) throw Error(m); };
    const g = HP.game, p = g.player, a = HP.audio;
    for (const [key, rain, expected] of [['r',true,'carpet'],['w',false,'wood'],['m',true,'marble'],['S',false,'metal'],['a',true,'wet'],['a',false,'concrete']]) {
      check(a.footSurface(HP.TILE[key], rain) === expected, 'Surface ' + key);
    }
    for (const id of ['door_latch','power_up','radio','step_wet']) check(a.play(id), 'Playback ' + id);
    for (const l of g.levels) HP.render.buildLevel(l);
    check(g.levels.some(l => l.waylights.some(q => q.exit) || l.waylights.length), 'Threshold lighting');
    g.bag = {rows:1,cols:1,items:[]};
    const source = {kind:'box',title:'Test case',items:[{id:'cashroll'},{id:'diamonds'}]};
    check(HP.bag.openP(source), 'Bag open');
    document.querySelector('[data-bag="all"]').click();
    check(g.bag.items[0]?.id === 'diamonds' && source.items[0]?.id === 'cashroll', 'Take all value ordering');
    HP.bag.close(); HP.bag.openP(source); HP.bag.sel = g.bag.items[0]; HP.bag.paint();
    check(document.getElementById('bg-info').textContent.includes('per slot'), 'Selected stack value');
    HP.bag.close();
    HP.profile.loot = Object.fromEntries(['cashroll','watch','diamonds'].map(id => [id,20]));
    const panel = document.createElement('section'); panel.innerHTML = HP.sfTabs.fence.html();
    const quoted = Number(panel.querySelector('[data-sf="fsa:val"]').textContent.match(/(\d+) gold/)[1]);
    const before = HP.profile.fence.gold;
    HP.sfAct('fsa:val','fsa','val');
    check(HP.profile.fence.gold - before === quoted, 'Fence payout differs from quote');
    const once = HP.profile.gold;
    HP.sfAct('fsa:val','fsa','val');
    check(HP.profile.gold === once, 'Reserved order items sold');
    const spawn = () => new HP.Enemy('guard', p.level, p.x + 70, p.y, null, {});
    const mast = HP.profile.mast, initial = mast.shotgun || 0;
    spawn().kill({silent:true,ko:true,force:0,ang:0});
    check((mast.shotgun || 0) === initial, 'KO awarded weapon mastery');
    const enemy = spawn();
    const weapon = HP.makeWeapon('shotgun',0,null);
    enemy.hit({owner:p,team:0,w:weapon,a:0,dmg:5000,crit:false},enemy.x,enemy.y);
    check(enemy.dead && mast.shotgun === initial + 1, 'Projectile weapon credit');
    console.log('T: surface mix, decoded cues, threshold lighting, one-slot bag and weapon attribution passed');
  });
};
