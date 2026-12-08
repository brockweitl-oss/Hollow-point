const assert = require('node:assert/strict');

module.exports = async function portraitEditor(page) {
  const viewport = (width, height) => page.setViewport({ width, height, hasTouch: true, deviceScaleFactor: 1 });
  async function openEditor() {
    await page.waitForSelector('#scr-title.on [data-go="opts"]', { visible: true });
    await page.tap('#scr-title [data-go="opts"]');
    await page.tap('#ox-body [data-go="layout"]');
    await page.waitForSelector('#scr-layout.on', { visible: true });
  }
  async function controls() {
    await page.waitForFunction(() => HP.render.w === innerWidth && HP.render.h === innerHeight);
    const buttons = await page.evaluate(async () => {
      await Promise.allSettled(document.querySelector('#scr-layout').getAnimations().map(a => a.finished));
      return HP.input.buttons.map(b => {
        const r = document.querySelector('#lay-stage [data-control="' + b.id + '"]').getBoundingClientRect();
        const error = Math.max(Math.abs(b.x - r.x - r.width / 2), Math.abs(b.y - r.y - r.height / 2),
          Math.abs(b.rr - r.width / 2), Math.abs(b.rr - r.height / 2));
        return { id: b.id, x: b.x, y: b.y, radius: b.rr, error };
      });
    });
    for (const b of buttons) assert.ok(b.error < 1, b.id + ' editor target differs from live target by ' + b.error + 'px');
    return buttons.find(b => b.id === 'fire');
  }
  await viewport(390, 844);
  // Model a pre-orientation-layout save with a custom reload button.
  await page.evaluate(() => {
    HP.save('opt', { ...HP.opt, text: 1.2, lefty: true, layout: { reload: { rx: 66, ry: 219, r: 21 } } });
  });
  await page.reload({ waitUntil: 'load' });
  await openEditor();
  const initial = await controls();
  await page.mouse.move(initial.x, initial.y);
  await page.mouse.down();
  await page.mouse.move(initial.x + 18, initial.y - 22, { steps: 4 });
  await page.mouse.up();
  const moved = await controls();
  assert.ok(Math.abs(moved.x - initial.x - 18) < 1 && Math.abs(moved.y - initial.y + 22) < 1,
    'Drag must start at the displayed position');
  await page.tap('[data-lay="plus"]');
  const bigger = await controls();
  assert.ok(bigger.radius > moved.radius + 1);
  await viewport(844, 390);
  await controls();
  assert.deepEqual(await page.evaluate(() => HP.input.custom), { reload: { rx: 66, ry: 219, r: 21 } });
  await viewport(390, 844);
  await page.reload({ waitUntil: 'load' });
  await openEditor();
  const restored = await controls();
  assert.ok(Math.abs(restored.x - bigger.x) < 1 && Math.abs(restored.y - bigger.y) < 1 &&
    Math.abs(restored.radius - bigger.radius) < 1, 'Portrait edit must persist after rotating and reloading');
  await page.tap('[data-lay="reset"]');
  await controls();
  assert.equal(await page.evaluate(() => HP.input.custom), null);
  await viewport(844, 390);
  await controls();
  assert.deepEqual(await page.evaluate(() => HP.input.custom), { reload: { rx: 66, ry: 219, r: 21 } });
};
