const puppeteer = require('puppeteer-core');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { controls, wait } = require('./touch.cjs');
const lessons = require('./lessons.cjs');
const fixtures = {
  cargo:require('./cargo.cjs'),
  streaming:require('./streaming.cjs'),
  encore:require('./encore.cjs'),
  atmosphere:require('./atmosphere.cjs'),
  recovery:require('./recovery.cjs'),
  accessibility:require('./accessibility.cjs'),
  consequences:require('./consequences.cjs'),
  passages:require('./passages.cjs'),
  apartment:require('./apartment.cjs'),
  simple:require('./simple.cjs'),
  premium:require('./premium.cjs'),
  offline:require('./offline.cjs'),
  settlement: require('./settlement.cjs'),
  specialties: require('./specialties.cjs'),
  kinetics: require('./kinetics.cjs'),
  waypoints: require('./waypoints.cjs'),
  'field-kits': require('./field-kits.cjs'),
  'scene-art': require('./scene-art.cjs'),
  pace: require('./pace.cjs'), careers: require('./careers.cjs'),
  'utility-flight': require('./utility-flight.cjs'),
  wheel: require('./wheel.cjs'),
  nodogs: require('./nodogs.cjs'),
  jobs: require('./jobs.cjs'),
  feel: require('./feel.cjs'),
  'docks-room': require('./docks-room.cjs'),
  'decision-rooms': require('./decision-rooms.cjs'),
  'grid-aisle': require('./grid-aisle.cjs'),
  dispersion: require('./dispersion.cjs'),
  'touch-aim': require('./touch-aim.cjs'),
  'cover-transfer': require('./cover-transfer.cjs'),
  'portrait-editor': require('./portrait-editor.cjs'),
  'portrait-controls': require('./portrait-controls.cjs'),
  desktop: require('./desktop.cjs'),
  menus: require('./menus.cjs'),
  'campaign-board': require('./campaign-board.cjs'),
  'story-reader': require('./story-reader.cjs'),
  debrief: require('./debrief.cjs'),
  'challenge-rules': require('./challenge-rules.cjs'),
  'stealth-pay': require('./stealth-pay.cjs'),
  'body-report': require('./body-report.cjs'),
  concealment: require('./concealment.cjs'),
  facility: require('./facility.cjs'),
  cameras: require('./cameras.cjs'), 'carry-drop': require('./carry-drop.cjs'), layout: require('./layout.cjs'), 'weapon-cards': require('./weapon-cards.cjs'), weapons: require('./weapons.cjs'), economy: require('./economy.cjs'), stairs: require('./stairs.cjs'), cartography: require('./cartography.cjs'), visuals: require('./visuals.cjs'), effects: require('./effects.cjs'), stride: require('./stride.cjs'), traverse: require('./traverse.cjs'), patrol: require('./patrol.cjs'), device: require('./device.cjs'), materials: require('./materials.cjs'), auction: require('./auction.cjs'), witnesses: require('./witnesses.cjs'), motion: require('./motion.cjs'), poses: require('./poses.cjs'), gates: require('./gates.cjs'), range: require('./range.cjs'), secroom: require('./secroom.cjs'), gala_intel: require('./gala_intel.cjs'), gala_cover: require('./gala_cover.cjs'), gala_loud: require('./gala_loud.cjs'), gala_staff: require('./gala_staff.cjs'), gala_story: require('./gala_story.cjs') };
const contracts = require('./contracts.cjs');
const { serveGame } = require('./server.cjs');
const args = process.argv.slice(2);
const repetitions = Number(process.env.HP_TEST_REPEAT || 1);
if (!Number.isSafeInteger(repetitions) || repetitions < 1)
  throw Error('HP_TEST_REPEAT must be a positive integer');
function browserExecutable() {
  const programs = [
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
    process.env.LOCALAPPDATA,
  ].filter(Boolean);
  const defaults = [
    ...programs.map((p) => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe')),
    ...programs.map((p) => path.join(p, 'Microsoft', 'Edge', 'Application', 'msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ];
  const binary = process.env.HP_BROWSER || defaults.find((p) => fs.existsSync(p));
  if (!binary) throw Error('Set HP_BROWSER to the installed Chrome, Chromium or Edge executable.');
  return binary;
}
async function run(browser, id, base) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(r.status() + ' ' + r.url());
  });
  try {
    await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, hasTouch: true });
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForSelector('#scr-title.on [data-go="training"]', { visible: true, timeout: 15000 });
    let outcome;
    if (Object.hasOwn(fixtures, id)) {
      await fixtures[id](page);
      outcome = 'scripted fixture passed.';
    } else if (Object.hasOwn(lessons, id)) {
      await page.tap('#scr-title [data-go="training"]');
      const card = '#tr-body [data-train="' + id + '"]';
      await page.waitForSelector(card, { visible: true });
      await page.tap(card);
      await page.waitForFunction((id) => HP.game.mission?.id === id && HP.ui.screen === 'play', {}, id);
      const c = await controls(page);
      await wait(600);
      if (id === 'killhouse') {
        outcome = await lessons[id](c, page);
      } else {
        // Large arenas can finish midway through a held input. Observe the saved
        // tick immediately, before subsequent taps can select another lesson.
        const saved = (key) => HP.ui.screen === 'training' && !!HP.profile.train?.[key];
        const stop = new AbortController();
        try {
          await Promise.race([
            page.waitForFunction(saved, { polling: 'raf', timeout: 360000, signal: stop.signal }, id),
            lessons[id](c, page).then(() => page.waitForFunction(saved, { timeout: 4500, signal: stop.signal }, id)),
          ]);
        } finally {
          stop.abort();
        }
        outcome = 'reached the completion screen with its saved tick.';
      }
    } else {
      const [contract, style] = id.split('/');
      await contracts.deploy(page, contract);
      outcome = await contracts.playContract(page, await controls(page), contract, style);
    }
    if (errors.length) throw Error(errors.join('\n'));
    console.log('PASS ' + id + ' ' + outcome);
    return true;
  } catch (err) {
    const summary = await page
      .evaluate(() => ({
        screen: window.HP?.ui?.screen,
        mission: window.HP?.game?.mission?.id,
        objective: window.HP?.game?.objective?.()?.text,
        level: window.HP?.game?.player?.level,
        hp: window.HP?.game?.player?.hp,
        elapsed: window.HP?.game?.time,
        earnedApproach: window.HP?.game?.rt?.key,
        spotted: window.HP?.game?.stats?.spotted,
        alarms: window.HP?.game?.stats?.alarms,
        shots: window.HP?.game?.stats?.shots,
        terminalReason: window.HP?.game?.failWhy,
        state: window.HP?.game?.player?.state,
        act: window.HP?.game?.player?.ctx?.label,
        at: window.HP?.game?.player && [HP.game.player.x / 48, HP.game.player.y / 48],
      }))
      .catch(() => null);
    const out = process.env.HP_TEST_OUTPUT || path.join(os.tmpdir(), 'hollow-point-playtests');
    fs.mkdirSync(out, { recursive: true });
    const screen = path.join(out, id.replace(/[^a-z0-9_-]/gi, '_') + '-' + Date.now() + '.png');
    const saved = await page.screenshot({ path: screen }).then(() => true).catch(() => false);
    console.error('FAIL ' + id, err.message, JSON.stringify(summary), errors.join('\n'), saved ? screen : 'Screenshot unavailable');
    return false;
  } finally {
    await context.close();
  }
}
(async () => {
  const browser = await puppeteer.launch({
    executablePath: browserExecutable(),
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'],
  });
  let passed = 0,
    cases = [],
    local;
  try {
    if (!process.env.HP_BASE_URL) local = await serveGame();
    const base = process.env.HP_BASE_URL || local.url;
    const registry = await contracts.contractList(browser, base);
    const matrix = registry.flatMap((m) =>
      (m.raid ? ['loud'] : contracts.approaches).map((a) => m.id + '/' + a),
    );
    const training = [...Object.keys(fixtures), ...Object.keys(lessons)];
    const available = [...training, ...matrix];
    cases = [
      ...new Set(
        (args.length ? args : ['training']).flatMap((arg) =>
          arg === 'all' ? available :
          arg === 'contracts' ? matrix :
          arg === 'training' ? training :
          contracts.approaches.includes(arg) ? matrix.filter((id) => id.endsWith('/' + arg)) : [arg],
        ),
      ),
    ];
    for (const id of cases)
      if (!available.includes(id))
        throw Error(
          'Unknown scenario ' + id + '. Choose training, contracts, all, a lesson ID, or contract/approach.',
        );
    for (let attempt = 1; attempt <= repetitions; attempt++) {
      for (const id of cases) {
        console.log('RUN ' + id + (repetitions > 1 ? ' (' + attempt + '/' + repetitions + ')' : ''));
        if (await run(browser, id, base)) passed++;
      }
    }
  } finally {
    try {
      await browser.close();
    } finally {
      local?.close();
    }
  }
  console.log(passed + '/' + (cases.length * repetitions) + ' scenarios passed');
  if (passed !== cases.length * repetitions) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
