const assert = require('node:assert/strict');
const { deploy } = require('./contracts.cjs');
const { controls } = require('./touch.cjs');

async function interrogatedSwitches(page) {
  await page.setViewport({width:390,height:844,hasTouch:true,isMobile:true,deviceScaleFactor:1});
  await page.reload({waitUntil:'load'});
  await page.waitForSelector('#scr-title.on');
  const touch = await controls(page);
  async function checkMap(revealed) {
    const floors = await page.evaluate(() => {
      const g = HP.game;
      g.levels.forEach(l => l.seen.fill(0));
      HP.go('map');
      const glyph = HP.cartography.glyph, draws = [];
      HP.cartography.glyph = function (ctx, kind, ...args) {
        if (ctx.canvas.id === 'map-cv' && ['switch','panel','breaker','generator'].includes(kind)) draws.push(kind);
        return glyph.call(this, ctx, kind, ...args);
      };
      try {
        return g.levels.map((level, i) => {
          draws.length = 0;
          document.querySelectorAll('#map-lv button')[i].click();
          const legend = Array.from(document.querySelectorAll('#map-intel [data-map-symbol]'), c => c.dataset.mapSymbol);
          const expected = [[g.roomSwitches,'switch'],[g.panels,'panel'],[g.power.boxes,'breaker'],[g.power.gen ? [g.power.gen] : [],'generator']]
            .flatMap(([devices,kind]) => devices.filter(q => q.level === i).map(() => kind));
          return { drawn:draws.slice().sort(), legend:legend.sort(), expected:expected.sort() };
        });
      } finally { HP.cartography.glyph = glyph; HP.go('back'); }
    });
    assert.ok(floors.filter(f => f.expected.length).length >= 2, 'Expected switches on multiple floors');
    for (const floor of floors) {
      const expected = revealed ? floor.expected : [];
      assert.deepEqual(floor.drawn, expected, 'Undiscovered-floor markers');
      assert.deepEqual(floor.legend, [...new Set(expected)], 'Floor intel legend');
    }
  }
  await deploy(page,'grid');
  await checkMap(false);
  async function holdGuard() {
    await page.evaluate(() => {
      const g = HP.game, p = g.player;
      const e = g.enemies.find(e => e.weapon && !e.dead && !e.talked && !e.vip && !e.def.boss);
      Object.assign(e,{level:p.level,x:p.x+16,y:p.y});
      g.intelTestGuard=e.idx;
      for (const other of g.enemies) if (other !== e) other.update=()=>{};
      p.grab(e);
      p.context();
    });
    await page.waitForFunction(() => HP.input.buttons.some(b => b.id === 'action' && !b.hidden));
    await touch.press('action');
    await page.waitForFunction(() => HP.game.player.hostage?.talked && HP.game.player.ctx?.label === 'RELEASE');
  }
  await holdGuard();
  await page.waitForFunction(() => HP.game.player.meleeCtx?.label === 'KNOCK OUT');
  await touch.press('melee');
  await page.waitForFunction(() => HP.game.enemies.find(e=>e.idx===HP.game.intelTestGuard).dead);
  const ko = await page.evaluate(() => {
    const g = HP.game;
    return { nonlethal:g.enemies.find(e=>e.idx===g.intelTestGuard).gko, lethal:g.rt.lethal, held:!!g.player.hostage, intel:g.stats.intel };
  });
  assert.deepEqual(ko, {nonlethal:true, lethal:0, held:false, intel:1});
  await page.evaluate(() => { HP.game.intelT=0; HP.snapshot(); HP.go('checkpoint'); });
  assert.ok(await page.evaluate(() => {
    const g=HP.game, guard=g.enemies.find(e=>e.idx===g.intelTestGuard);
    if (!guard?.talked) return false;
    g.player.interrogate(guard);
    return g.stats.intel === 1;
  }), 'Questioned guard lost his state on retry');
  await checkMap(true);
  await holdGuard();
  await touch.press('action');
  assert.ok(await page.evaluate(() => !HP.game.player.hostage && !HP.game.enemies.find(e=>e.idx===HP.game.intelTestGuard).dead), 'Release harmed the guard');
  const livingRetry = await page.evaluate(() => {
    const g=HP.game, idx=g.intelTestGuard, score=g.stats.intel;
    HP.snapshot(); HP.go('checkpoint');
    const guard=g.enemies.find(e=>e.idx===idx);
    if (!guard?.talked || guard.dead) return false;
    g.player.interrogate(guard);
    return g.stats.intel===score;
  });
  assert.ok(livingRetry, 'A previously released guard awarded duplicate intel on retry');
  await deploy(page,'grid');
  await checkMap(false);
  // A surrendered guard can also be questioned without placing him in a hold.
  await page.evaluate(() => {
    const g = HP.game, p = g.player;
    const e = new HP.Enemy('guard',p.level,p.x+12,p.y,null,{});
    e.gdSurr=true; e.update=()=>{}; g.enemies=[e]; p.context();
    if (p.ctx?.kind !== 'question') throw Error('Missing surrendered guard prompt');
    p.doAction();
  });
  assert.ok(await page.evaluate(() => HP.game.enemies[0].talked && !HP.game.player.hostage));
  await checkMap(true);
}

module.exports = async page => {
  const fs = require('node:fs');
  const path = require('node:path');
  const out = process.env.HP_MAP_SHOTS;
  if (out) fs.mkdirSync(out, { recursive: true });
  for (const [width, height] of [[390, 844], [844, 390]]) {
    await page.setViewport({ width, height, hasTouch: true, deviceScaleFactor: 2 });
    await page.evaluate(() => {
      HP.profile.mission = 'grid';
      HP.go('brief');
      const m = HP.missions.grid;
      if (!HP.cartography.links(m, 0).some(q => q.kind === 'up') ||
          !HP.cartography.links(m, 2).some(q => q.kind === 'down') ||
          !HP.cartography.links(HP.missions.club, 0).some(q => q.kind === 'passage'))
        throw Error('Missing floor direction or passage');
    });
    await page.waitForSelector('#rt-map');
    if (out) {
      const pixels = await page.$eval('#rt-map', cv => cv.toDataURL('image/png').split(',')[1]);
      fs.writeFileSync(path.join(out, width + '-intel.png'), Buffer.from(pixels, 'base64'));
    }
    await page.evaluate(() => {
      const G = HP.game;
      G.start(HP.missions.grid); G.player.level = 1;
      const stair = HP.cartography.links(G.mission, 1)[0];
      G.player.x = stair.x + HP.T; G.player.y = stair.y;
      G.levels.forEach(L => L.seen.fill(0));
      HP.ui.show('play'); HP.go('map');
      if (document.querySelector('#map-transit').childElementCount) throw Error('Map leaked undiscovered stairs');
      G.levels.forEach(L => L.seen.fill(1));
    });
    await page.click('#map-lv button:nth-child(2)');
    await page.evaluate(() => {
      const q = sel => document.querySelector(sel);
      if (!q('#map-transit [data-map-symbol="up"]') || !q('#map-transit [data-map-symbol="down"]')) throw Error('Missing stair direction in legend');
      if (!q('#map-k').textContent.includes('SERVER FLOOR')) throw Error('Active floor mismatch');
      const b = q('#map-cv').getBoundingClientRect();
      if (b.left < -1 || b.right > innerWidth + 1 || b.top < 0 || b.bottom > innerHeight + 1) throw Error('Tactical map outside viewport: ' + JSON.stringify(b));
      if (q('#map-cv').width < b.width * 1.9) throw Error('Low resolution map');
    });
    if (out) {
      await page.evaluate(() => Promise.all(document.querySelector('#scr-map').getAnimations().map(a => a.finished)));
      await page.screenshot({ path: path.join(out, width + '-tactical.png') });
    }
    await page.click('#map-lv button:nth-child(3)');
    await page.evaluate(() => {
      if (document.querySelector('#map-transit [data-map-symbol="up"]') || !document.querySelector('#map-k').textContent.includes('ROOF'))
        throw Error('Roof floor direction mismatch');
      HP.go('title');
    });
  }
  await interrogatedSwitches(page);
};
