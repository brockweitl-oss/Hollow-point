const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

module.exports = async function weaponCards(page) {
  const out = path.join(process.env.HP_TEST_OUTPUT || path.join(os.tmpdir(), 'hollow-point-playtests'), 'weapon-cards');
  await fs.mkdir(out, { recursive: true });
  await page.setViewport({ width: 844, height: 390, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await page.waitForSelector('#scr-title.on [data-go="safe"]', { visible: true });
  await page.evaluate(() => {
    HP.profile.stash = ['veil', 'revolver', 'shotgun'].map((id, rar) => ({ id, rar, affix: null }));
    HP.profile.equip = [0, 1];
    HP.profile.rep = 6000;
  });
  await page.tap('#scr-title [data-go="safe"]');
  await page.waitForSelector('#scr-safe.on', { visible: true });
  await page.tap('[data-sf="group:armory"]');
  for (const [width, height] of [[844, 390], [390, 844]]) {
    await page.setViewport({ width, height, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    for (const tab of ['armory', 'market']) {
      await page.tap('[data-sf="tab:' + tab + '"]');
      const selector = '#sf-body[data-tab="' + tab + '"] .sf-arm .sf-card';
      const cards = await page.$$(selector);
      assert.ok(cards.length >= 3, 'Missing ' + tab + ' cards');
      if (tab === 'armory') {
        await cards[0].tap();
        await page.waitForSelector(selector + '.sel', { visible: true });
      }
      await page.evaluate(async () => {
        const nodes = [document.getElementById('scr-safe'), document.getElementById('sf-body')];
        await Promise.allSettled(nodes.flatMap(el => el.getAnimations().map(a => a.finished)));
      });
      for (const card of await page.$$(selector)) {
        const issues = await card.evaluate(card => {
          const issues = [], line = card.querySelector('.gf-hl');
          if (!line) return ['Missing handling line'];
          line.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
          const bounds = node => node.getBoundingClientRect();
          const check = (r, name) => {
            const clip = (left, right, top, bottom) => r.left < left - 1 || r.right > right + 1 || r.top < top - 1 || r.bottom > bottom + 1;
            if (!r.width || !r.height || clip(0, innerWidth, 0, innerHeight)) issues.push(name + ' outside viewport');
            for (let el = line; el; el = el.parentElement) {
              const b = bounds(el), css = getComputedStyle(el), edges = el === card || el === line;
              const x = edges || /hidden|clip|auto|scroll/.test(css.overflowX);
              const y = edges || /hidden|clip|auto|scroll/.test(css.overflowY);
              const left = b.left + el.clientLeft, top = b.top + el.clientTop;
              if (clip(x ? left : -Infinity, x ? left + el.clientWidth : Infinity, y ? top : -Infinity, y ? top + el.clientHeight : Infinity))
                issues.push(name + ' clipped by ' + (el.id || el.className));
            }
          };
          const rows = Array.from(line.children);
          if (rows.length !== 3) return ['Expected three handling rows'];
          ['CONTROL', 'RELOAD', 'NOISE'].forEach((name, index) => {
            const row = rows[index], text = row.firstChild, track = row.querySelector('.gf-b');
            if (text?.textContent !== name || !track) { issues.push('Missing ' + name); return; }
            const range = document.createRange();
            range.selectNodeContents(text);
            const label = range.getBoundingClientRect(), bar = bounds(track);
            check(label, name); check(bar, name + ' track');
            if (bar.width < 15 || bar.height < 4 || label.right > bar.left + 1) issues.push('Illegible ' + name);
            if (index === 1) {
              const tag = row.querySelector('.gf-t');
              if (!tag?.textContent) { issues.push('Missing reload type'); return; }
              range.selectNodeContents(tag);
              const type = range.getBoundingClientRect(); check(type, 'Reload type');
              if (bar.right > type.left + 1) issues.push('Reload type overlaps its bar');
            }
          });
          return issues;
        });
        assert.deepEqual(issues, [], tab + ' at ' + width + 'x' + height + ': ' + issues.join(', '));
      }
      if (tab === 'armory') {
        const details = await page.$eval('.pz-det', panel => {
          const stats = Array.from(panel.querySelectorAll('.pz-chips > span'));
          const clipped = [];
          for (const el of [...stats, ...panel.querySelectorAll('.pz-slot button')]) {
            const r = document.createRange(); r.selectNodeContents(el);
            const box = r.getBoundingClientRect();
            for (let parent = el; parent; parent = parent.parentElement) {
              const css = getComputedStyle(parent);
              if (parent !== el && !/hidden|clip|auto|scroll/.test(css.overflowX)) continue;
              const left = parent.getBoundingClientRect().left + parent.clientLeft;
              if (box.left < left - 1 || box.right > left + parent.clientWidth + 1)
                clipped.push(el.textContent.trim());
            }
            if (el.matches('button') && panel.clientWidth < 390 && el.clientWidth < 76)
              clipped.push('Narrow mod button: ' + el.textContent.trim());
          }
          return { labels: stats.map(el => el.querySelector('i').textContent), clipped };
        });
        assert.deepEqual(details.labels, ['DMG', 'ROF', 'MAG', 'RANGE', 'RELOAD', 'SOUND']);
        assert.deepEqual(details.clipped, [], 'Clipped armory details at ' + width + 'x' + height);
      }
      await page.$eval(selector + ' .gf-hl', el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.screenshot({ path: path.join(out, tab + '-' + width + 'x' + height + '.png') });
    }
  }
};
