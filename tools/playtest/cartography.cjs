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
};
