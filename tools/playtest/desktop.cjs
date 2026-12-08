const assert = require('node:assert/strict');

module.exports = async function desktop(page) {
  const viewport = { width: 1366, height: 768, deviceScaleFactor: 1, isMobile: false };
  const until = (condition, ...args) => page.waitForFunction(condition, { timeout: 5000 }, ...args);
  async function loadTitle(hasTouch) {
    await page.setViewport({ ...viewport, hasTouch });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#scr-title.on [data-go="brief"]', { visible: true });
    assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), hasTouch,
      'Expected the emulated primary pointing device');
  }
  async function deploy() {
    await page.click('#scr-title [data-go="brief"]');
    await page.waitForSelector('#scr-brief.on [data-go="play"]', { visible: true });
    await page.click('#scr-brief [data-go="play"]');
    await until(() => HP.ui.screen === 'play' && HP.game.player.state === 'normal');
  }
  async function aimAndShoot() {
    const point = await page.evaluate(() => {
      const p = HP.game.player;
      const here = HP.worldToScreen(p.x, p.y);
      // Point across the roof, away from Wraith's initial northward facing.
      return { x: Math.round(here.x - 160), y: Math.round(here.y + 35) };
    });
    await page.mouse.move(point.x, point.y);
    await until(() => {
      const i = HP.input, p = HP.game.player;
      const target = HP.screenToWorld(i.mouse.x, i.mouse.y);
      return i.desktop && i.mouse.used &&
        Math.abs(HP.angDiff(p.ang, Math.atan2(target.y - p.y, target.x - p.x))) < .09;
    });
    // Observe the real firing call before projectile spread is applied.
    await page.evaluate(() => {
      const original = HP.game.fire;
      window.desktopShot = null;
      HP.game.fire = function (owner, weapon, x, y, angle) {
        if (owner === HP.game.player) {
          const target = HP.screenToWorld(HP.input.mouse.x, HP.input.mouse.y);
          window.desktopShot = { angle, desired: Math.atan2(target.y - owner.y, target.x - owner.x) };
          HP.game.fire = original;
        }
        return original.apply(this, arguments);
      };
    });
    await page.mouse.down({ button: 'left' });
    try {
      await until(() => !!window.desktopShot);
      const error = await page.evaluate(() => Math.abs(HP.angDiff(desktopShot.angle, desktopShot.desired)));
      assert.ok(error < .12, 'Shot diverged from cursor by ' + error + ' rad');
      await page.mouse.down({ button: 'right' });
      await page.mouse.up({ button: 'right' });
      assert.ok(await page.evaluate(() => HP.input.held.fire > 0), 'Right release interrupted held left fire');
    } finally {
      await page.mouse.up({ button: 'left' });
    }
    await until(() => !HP.input.held.fire);
  }
  async function checkHud(desktop) {
    const state = await page.evaluate(async () => {
      const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
      const labels = new Set(), draw = ctx.fillText;
      ctx.fillText = function (text, ...args) {
        labels.add(String(text));
        return draw.call(this, text, ...args);
      };
      try {
        for (let n = 0; n < 6; n++) await new Promise(resolve => requestAnimationFrame(resolve));
      } finally {
        ctx.fillText = draw;
      }
      return { labels: [...labels], cursor: getComputedStyle(canvas).cursor };
    });
    assert.equal(state.labels.includes('AIM'), !desktop, 'Touch aim stick visibility');
    if (desktop) {
      assert.equal(state.cursor, 'crosshair');
      assert.ok(state.labels.some(label => label.includes('[G]')), 'Expected gadget keyboard hint');
    }
  }
  await loadTitle(false);
  await page.focus('#scr-title [data-go="brief"]');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.go), 'safe', 'Native Tab on title');
  await deploy();

  await page.keyboard.press('m');
  await until(() => HP.ui.screen === 'map');
  await page.keyboard.press('Escape');
  await until(() => HP.ui.screen === 'play');
  await page.keyboard.press('b');
  await until(() => HP.bag.open);
  await page.keyboard.press('Escape');
  await until(() => !HP.bag.open && HP.ui.screen === 'play');

  const start = await page.evaluate(() => ({ x: HP.game.player.x, y: HP.game.player.y }));
  await page.keyboard.down('w');
  await page.keyboard.down('a');
  await until(origin => HP.game.player.x < origin.x - 4 && HP.game.player.y < origin.y - 4, start);
  const diagonal = await page.evaluate(() => ({ ...HP.input.move }));
  assert.ok(Math.abs(diagonal.x - diagonal.y) < .01 && Math.abs(Math.hypot(diagonal.x, diagonal.y) - diagonal.mag) < .01,
    'Diagonal movement must be normalized');
  await page.keyboard.up('w');
  await page.keyboard.down('Shift');
  await until(ordinary => HP.input.move.mag > ordinary && HP.input.move.y === 0, diagonal.mag);
  await page.keyboard.up('Shift');
  await page.keyboard.down('Alt');
  await until(ordinary => HP.input.move.mag > 0 && HP.input.move.mag < ordinary, diagonal.mag);
  await page.keyboard.up('Alt');
  await page.keyboard.up('a');
  await until(() => HP.input.move.mag === 0);

  await aimAndShoot();
  await checkHud(true);
  await page.keyboard.down('d');
  await page.mouse.down({ button: 'left' });
  await until(() => HP.input.move.x > 0 && HP.input.held.fire);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await until(() => HP.input.move.mag === 0 && !HP.input.held.fire && !HP.input.mouse.down);
  await page.mouse.up({ button: 'left' });
  await page.keyboard.up('d');

  await loadTitle(false);
  await page.click('#scr-title [data-go="training"]');
  // tr3 is an unlisted drill kept for this check; the Training screen lists the Kill House.
  await page.evaluate(() => HP.training.start('tr3'));
  await until(() => HP.ui.screen === 'play' && HP.game.mission.id === 'tr3');
  await page.keyboard.down('Shift');
  await page.keyboard.down('d');
  try {
    await page.waitForFunction(() => HP.game.player.x / HP.T > 15, { timeout: 12000 });
  } finally {
    await page.keyboard.up('d');
    await page.keyboard.up('Shift');
  }
  async function clickGuard(options) {
    const handle = await until(() => {
      for (const enemy of HP.game.enemies) {
        const point = HP.worldToScreen(enemy.x, enemy.y);
        if (point.x < 60 || point.x > innerWidth - 60 || point.y < 115 || point.y > innerHeight - 95) continue;
        if (HP.ui.enemyAt(point.x, point.y) === enemy) return point;
      }
      return false;
    });
    const point = await handle.jsonValue();
    await handle.dispose();
    await page.mouse.click(point.x, point.y, options);
  }
  // First mark and cancel, then execute the same sequence with the fire command.
  await page.keyboard.press('f');
  await until(() => HP.game.player.focusOn);
  await clickGuard();
  await until(() => HP.game.player.tags.length === 1);
  await page.keyboard.press('Backspace');
  await until(() => !HP.game.player.focusOn && !HP.game.player.tags.length);
  assert.ok(await page.evaluate(() => !HP.game.player.execSeq && HP.game.stats.shots === 0),
    'Cancelling a marked target must leave the weapon unfired');
  await page.keyboard.press('f');
  await until(() => HP.game.player.focusOn);
  await clickGuard();
  await until(() => HP.game.player.tags.length === 1);
  await page.keyboard.press('f');
  await until(() => !HP.game.player.focusOn && !HP.game.player.execSeq && HP.game.stats.shots === 1);
  await clickGuard({ delay: 160 });
  await until(() => HP.game.stats.shots > 1);
  assert.equal(await page.evaluate(() => HP.game.player.focusOn), false, 'Ordinary guard click started Dead Eye');

  await loadTitle(true);
  await deploy();
  await aimAndShoot();
  await page.touchscreen.tap(235, 340);
  await until(() => !HP.input.desktop);
  await checkHud(false);
  console.log('  Desktop and hybrid cursor shots, independent mouse buttons, WASD gaits, menu Tab and lost focus passed');
};
