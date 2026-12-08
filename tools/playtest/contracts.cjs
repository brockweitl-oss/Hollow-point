// A campaign fixture selects a contract in an isolated profile before deployment.
// From Deploy through debrief, the driver uses the same touchscreen as training.
const approaches = ['ghost', 'ko', 'hunter', 'loud'];
const galaRoute = [
  [20,34,'TAKE PASS'], [22,14], [25,9,'TAKE LOCKOUT KEY'], [32,7,'KILL EXTRACTOR'], [29,9,'PAGE DIRECTOR'],
  [47,11], [47,14], [51,16,'PULL SAFETY PIN'], [52,17,'SLIP HOIST BRAKE'], [47,14], [47,11], [37,11],
  [37,14], [30,28], [30,38],
];
// Wait for the final appointment within a short run of the west car.
const galaHunterRoute = [...galaRoute, [17, 40]];
const gridRoute = [
  [9, 16, 'STAIRS'],
  [18, 24, 'VENT', [38, 24]],
  [40, 22, 'PULL TOKEN'],
  [38, 24, 'VENT', [18, 24]],
  [18, 19], [16, 19], [12, 19], [12, 11],
  [11, 9, 'VENT', [36, 9]],
  [34, 11, 'PLANT TAP'],
  [36, 9, 'VENT', [11, 9]],
  [12, 15],
  [9, 16, 'STAIRS'],
  [13, 3, 'SLIP OUT'],
];
async function contractList(browser, base) {
  const page = await browser.newPage();
  try {
    await page.goto(base);
    await page.waitForFunction(() => window.HP?.CAMPAIGN);
    return await page.evaluate(() => HP.CAMPAIGN.map((id) => ({ id, raid: !!HP.missions[id].raid })));
  } finally {
    await page.close();
  }
}
async function deploy(page, id) {
  await page.evaluate((id) => {
    if (!HP.missions[id] || !HP.CAMPAIGN.includes(id)) throw Error('Unknown campaign contract ' + id);
    HP.profile.mission = id;
    HP.go('brief');
  }, id);
  await page.tap('#scr-brief [data-go="play"]');
  await page.waitForFunction((id) => HP.game.mission?.id === id && HP.ui.screen === 'play', {}, id);
}
async function observe(page) {
  return page.evaluate(() => {
    const G = HP.game,
      p = G.player,
      o = G.objective(),
      L = G.levels[p.level];
    const foes = G.enemies
      .map((e, id) => ({ e, id }))
      .filter(({ e }) => !e.dead && e.level === p.level)
      .map(({ e, id }, screenIndex) => ({
        id,
        screenIndex,
        type: e.type,
        tag: e.tag,
        at: [e.x / 48, e.y / 48],
        near: Math.hypot(e.x - p.x, e.y - p.y),
        visible: L.los(p.x, p.y, e.x, e.y),
        screen: HP.worldToScreen(e.x, e.y),
        behind: Math.cos(e.ang - Math.atan2(e.y - p.y, e.x - p.x)) > 0.35,
      }))
      .sort((a, b) => a.near - b.near);
    const desired =
      o?.below != null ? o.below - 1 : G.mission.id === 'grid' && o?.kind === 'enter' ? 1 : o?.level;
    const links = (G.mission.links || [])
      .flatMap((l) => [
        [l.a, l.b],
        [l.b, l.a],
      ])
      .filter(([a, b]) => a.level === p.level && Math.abs(b.level - desired) < Math.abs(p.level - desired))
      .sort(([a], [b]) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    const link = links[0]?.[0],
      target = G.enemies.find((e) => !e.dead && e.tag === o?.id);
    if (!window.__rec) {
      window.__rec = { log: [], st: new Map() };
      setInterval(() => {
        const G = HP.game, p = G.player, R = window.__rec;
        if (!p || G.done) return;
        for (const e of G.enemies) {
          if (e.dead) continue;
          const was = R.st.get(e), now = e.state + (e.sus > 0.3 ? '+' : '');
          if (was !== now) {
            R.st.set(e, now);
            if (was && (e.level === p.level || e.sus > 0.3))
              R.log.push([G.time.toFixed(1), e.name, was + '>' + now, 'sus ' + e.sus.toFixed(2), 'g ' + (e.x / 48).toFixed(1) + ',' + (e.y / 48).toFixed(1) + ' aim ' + (e.aim ?? e.ang).toFixed(2), 'me ' + (p.x / 48).toFixed(1) + ',' + (p.y / 48).toFixed(1) + ' L' + p.level + ' vis ' + p.vis.toFixed(2) + ' ' + p.stance + ' nz ' + p.noiseR + ' ' + p.state].join(' | '));
          }
        }
      }, 120);
    }
    const reclog = window.__rec.log.splice(0);
    const hot = G.enemies.filter((e) => !e.dead && e.level === p.level).sort((a, b) => b.sus - a.sus)[0];
    return {
      reclog,
      trace: hot && hot.sus > 0.12 && { t: +G.time.toFixed(1), who: hot.name, sus: +hot.sus.toFixed(2), st: hot.state, at: [+(hot.x / 48).toFixed(1), +(hot.y / 48).toFixed(1)], aim: +(hot.aim ?? hot.ang).toFixed(2), me: [+(p.x / 48).toFixed(1), +(p.y / 48).toFixed(1)], vis: +p.vis.toFixed(2), stance: p.stance, alert: G.alert },
      done: G.done,
      won: G.result,
      reason: G.failWhy,
      mode: G.rt?.key,
      level: p.level,
      pos: [p.x / 48, p.y / 48],
      hp: p.hp,
      ammo: p.w.ammo,
      focus: p.focus,
      act: p.ctx?.label,
      kind: p.ctx?.kind,
      foes,
      objective: o?.id,
      goal: o?.kind,
      goalLevel: desired,
      hasTape: !!G.obj.tape?.done,
      dest: target ? [target.x / 48, target.y / 48] : o && [o.x / 48, o.y / 48],
      link: link && [link.x / 48, link.y / 48],
    };
  });
}
async function debrief(page, style) {
  await page.waitForFunction(() => HP.ui.screen === 'result' && document.querySelector('#res-route')?.textContent, { timeout: 5000 });
  const mark = await page.evaluate(() => ({
    won: HP.game.result,
    key: HP.game.rt.key,
    text: document.querySelector('#res-route').textContent,
  }));
  if (!mark.won || mark.key !== style) throw Error('Requested ' + style + '; ' + mark.text);
  return mark.text;
}
async function playContract(page, c, id, style) {
  if (['tower', 'docks', 'tenement'].includes(id) && ['ghost', 'loud'].includes(style)) {
    await require('./' + id + '.cjs')(page, c, id, style, basePlay);
    return debrief(page, style);
  }
  return basePlay(page, c, id, style);
}
async function basePlay(page, c, id, style) {
  const limit = Number(process.env.HP_TEST_SECONDS || (id === 'gala' ? 420 : 300));
  if (!Number.isFinite(limit) || limit <= 0) throw Error('HP_TEST_SECONDS must be positive');
  const deadline = Date.now() + limit * 1000,
    move = style === 'loud' ? 'run' : 'sneak';
  // The loud route keeps the building quiet until the last leg, then starts the firefight
  // beside the way out: `plan` is the approach the controller follows before that point.
  const plan = style === 'loud' ? 'ghost' : style;
  let raises = 0;
  const raise = async (s) => {
    raises++;
    const foe = s.foes.find((f) => f.visible && f.near < 520);
    if (foe) await c.press('fire', 900);
    else if (s.foes[0]) {
      const [x,y] = s.foes[0].at;
      await c.walk(Math.floor(x), Math.floor(y), 'run', 2200);
    } else await c.wait(700);
    if (raises > 60) throw Error('Could not engage a guard near ' + s.pos.map(Math.floor).join(','));
  };
  const exterior = [
    [5, 11],
    [3, 29],
    [4, 31],
    [39, 30],
    [39, 3],
  ];
  // Enter dispatch through the north service door to avoid crossing Kessler's firing lane.
  const containerYard = [[7, 31], [8, 25], [8, 19], [12, 15], [13, 6], [10, 4]];
  const northQuay = [[14, 3], [22, 3], [28, 3], [34, 3], [39, 3]];
  const dispatch = [[40, 7], [40, 9], [43, 10], [47, 9]];
  const dockIngress = [...containerYard, ...northQuay, ...dispatch];
  let dockLeg = 0;
  let exteriorLeg = 0;
  let step = 0,
    last = '',
    stalled = 0;
  while (Date.now() < deadline) {
    const s = await observe(page);
    if (process.env.HP_TRACE) for (const l of s.reclog) console.log('  ~ ' + l);
    if (process.env.HP_TRACE > 1 && s.trace) console.log('  ' + JSON.stringify(s.trace) + ' obj ' + s.objective + ' L' + s.level);
    if (s.done) {
      if (!s.won) throw Error(s.reason || 'Contract failed');
      return debrief(page, style);
    }
    const key = [s.objective, s.level, ...s.pos.map(Math.floor)].join('/');
    stalled = key === last ? stalled + 1 : 0;
    last = key;
    if (stalled >= 12) throw Error('No progress at ' + key + ' (ACT ' + (s.act || 'empty') + ')');
    if (s.ammo === 0) {
      await c.press('reload');
      await c.wait(1300);
      continue;
    }
    if (id === 'docks' && style === 'ghost' && s.objective === 'manifest' && dockLeg < dockIngress.length) {
      const [x, y] = dockIngress[dockLeg];
      const atOffice = dockLeg >= containerYard.length + northQuay.length;
      const crossingPatrol = x === 34 && y === 3 && s.foes.some(f => f.visible && f.near < 420);
      const field = await page.evaluate(() => {
        const p = HP.game.player, sig = HP.ui.chips?.find(ch => ch.id === 'sig')?.r;
        return { pick:p.util.pick, selected:p.utilSel, hacking:!!HP.game.dir.hack,
          signature:sig && !(p.sigCd > 0 || p.sigT > 0) && [(sig[0]+sig[2])/2,(sig[1]+sig[3])/2] };
      });
      if (s.kind === 'power') await c.press('action');
      else if (atOffice && s.kind === 'roomControl') await c.press('action');
      else if (atOffice && field.pick && field.selected !== 'pick') await c.press('util',65);
      else if (s.kind === 'hack' && field.selected === 'pick' && field.pick) await c.press('util',475);
      else if (['unlock','hack','grab'].includes(s.kind)) await c.press('action');
      else if (field.hacking) await c.wait(300);
      else if (field.signature && (atOffice || crossingPatrol)) await page.touchscreen.tap(...field.signature);
      else if (Math.hypot(s.pos[0]-x-.5,s.pos[1]-y-.5)<.8) dockLeg++;
      else if (dockLeg >= containerYard.length && !atOffice) await c.walk(x,y,'sneak',1800);
      else await c.sneak(x,y,{limit:2500,patience:1.5});
      continue;
    }
    if (id === 'tenement' && s.goal === 'zone' && exteriorLeg < exterior.length) {
      const [x, y] = exterior[exteriorLeg];
      if (plan === 'ghost') await c.sneak(x, y, { limit: 4000 });
      else await c.walk(x, y, 'run', 4000);
      const state = await c.state();
      if (Math.hypot(state.at[0] - x - 0.5, state.at[1] - y - 0.5) < 1.1) exteriorLeg++;
      continue;
    }
    if (id === 'tenement' && ['ghost', 'ko'].includes(plan) && s.goal !== 'zone') {
      let station;
      if (s.level === 3) station = [37, 21, 'RAPPEL'];
      else if (s.level === 2) {
        if ((await c.state()).mode === 'hang') {
          await c.press('action');
          await c.wait(800);
          continue;
        }
        station = !s.hasTape ? [35, 22, 'TAKE'] : s.pos[0] > 27 ? [31, 26, 'VENT'] : [23, 9, 'STAIRS DOWN'];
      } else if (s.level === 1 && s.goal === 'pickup') station = [7, 6, ''];
      else if (s.level === 1) station = [10, 12, 'DUMBWAITER DOWN'];
      else if (s.level === 0 && s.hasTape) station = [14, 8, 'SEND EVIDENCE'];
      if (station) {
        const [x, y, action] = station;
        await c.sneak(x, y, { limit: 4500, act: action });
        const near = await c.state();
        if (style === 'loud' && s.mode !== 'loud' && action === 'SEND EVIDENCE' && near.act?.includes(action)) {
          await raise(s);
          stalled = 0;
          continue;
        }
        if (
          Math.hypot(near.at[0] - x - 0.5, near.at[1] - y - 0.5) < 1.7 &&
          (action ? near.act?.includes(action) : ['HACK', 'UNLOCK', 'GRAB'].includes(near.act))
        ) {
          await c.press('action');
          await c.wait(1100);
        }
        if (near.act === 'HACKING') await c.wait(1200);
        continue;
      }
    }
    if (id === 'grid' && step < gridRoute.length) {
      const [x, y, action, landing] = gridRoute[step];
      if (step === gridRoute.length - 1 && s.mode !== style && style !== 'ghost') {
        const guard = s.foes.find((f) => f.visible && f.near < 400);
        if (guard && style === 'hunter') await c.tag(guard.screenIndex);
        if (guard && style === 'ko') {
          if (guard.behind) await c.walk(guard.at[0] - 1, guard.at[1] - 1, 'sneak', 3200);
          if ((await c.state()).melee === 'TAKEDOWN') await c.press('melee');
        }
      }
      await c.walk(x, y, 'sneak', 6500, false, action);
      const reached = await c.state();
      if (!action) {
        if (Math.hypot(reached.at[0] - x - 0.5, reached.at[1] - y - 0.5) < 0.8) step++;
        continue;
      }
      if (style === 'loud' && s.mode !== 'loud' && step === gridRoute.length - 1 && reached.act?.includes(action)) {
        await raise(s);
        stalled = 0;
        continue;
      }
      if (
        reached.act?.includes(action) &&
        Math.hypot(reached.at[0] - x - 0.5, reached.at[1] - y - 0.5) < 1.8
      ) {
        // Shadow Step covers the exposed west grate as Wraith emerges beside the patrolling aisle guard.
        if (landing?.[0] === 18 && ['ghost', 'loud'].includes(style)) {
          const rect = await page.evaluate(() => HP.ui.chips.find(chip => chip.id === 'sig').r);
          await page.touchscreen.tap((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2);
        }
        await c.press('action');
        await c.wait(1300);
        if (landing) {
          const after = await c.state();
          if (Math.hypot(after.at[0] - landing[0] - 0.5, after.at[1] - landing[1] - 0.5) > 1.5) continue;
        }
        console.log('  ' + action);
        step++;
      }
      continue;
    }
    if (id === 'gala') {
      const route = style === 'hunter' ? galaHunterRoute : galaRoute;
      const atExitStage = s.goal === 'zone' && (style !== 'hunter' || step === route.length);
      if (atExitStage && style === 'loud' && s.mode !== 'loud') {
        const exitX = s.pos[0] < 30 ? 6 : 56;
        if (Math.abs(s.pos[0] - exitX) > 9) await c.walk(exitX + (exitX < 30 ? 7 : -7), 40, 'walk', 6000);
        else await raise(s);
        stalled = 0;
      } else if (atExitStage && (s.mode === style || style === 'ghost')) {
        const exitX = s.pos[0] < 30 ? 6 : 56;
        await c.walk(exitX, 40, s.mode === 'ghost' ? 'walk' : 'run', 6000);
      } else if (atExitStage) {
        const foe = s.foes.find(e => e.visible && !e.tag && (style === 'ko' ? e.near < 410 :
          e.near < 710 && e.screen.x > 0 && e.screen.x < 844 && e.screen.y > 0 && e.screen.y < 390));
        if (!foe) {
          const waitAt = style === 'hunter' ? [19,40] : [29,38];
          await c.walk(...waitAt, 'walk', 3500);
        }
        else if (style === 'ko') {
          await c.walk(...foe.at, 'sneak', 3000, true, null, foe.id);
          if ((await c.state()).melee === 'TAKEDOWN') { await c.press('melee'); await c.wait(1100); }
        } else await c.tag(foe.screenIndex, 3);
      } else if (step < route.length) {
        const [x, y, act] = route[step];
        await c.walk(x, y, 'walk', 5000, false, act);
        const near = await c.state();
        if (act && near.act === act) { await c.press('action'); step++; }
        else if (!act && Math.hypot(near.at[0]-x-.5, near.at[1]-y-.5) < .8) step++;
      } else {
        // Both targets have real appointments; waiting at the curb is progress.
        await c.wait(1200);
        stalled = 0;
      }
      continue;
    }
    const target = s.foes.find((e) => e.tag === s.objective && e.visible && e.near < 540);
    const loudNow = style === 'loud' && s.mode === 'loud';
    const lastLeg = s.goal === 'zone' && s.level === s.goalLevel && s.dest && Math.hypot(s.dest[0] - s.pos[0], s.dest[1] - s.pos[1]) < 9;
    if (style === 'loud' && !loudNow && lastLeg) {
      await raise(s);
      stalled = 0;
      continue;
    }
    const foe = target || s.foes.find((e) => e.visible && e.near < 400);
    if (foe && (target || loudNow || style === 'hunter')) {
      if ((await c.state()).melee === 'TAKEDOWN' && plan === 'ghost') await c.press('melee');
      else if (loudNow) {
        await c.press('fire', 1000);
      } else if (s.focus >= 30) await c.tag(foe.screenIndex);
      else await c.press('fire', 650);
    } else if (foe?.behind && foe.near < 70 && style === 'ko' && (await c.state()).melee === 'TAKEDOWN')
      await c.press('melee');
    if (
      s.kind &&
      ['unlock', 'hack', 'grab', 'stairs'].includes(s.kind) &&
      (s.kind !== 'stairs' || s.level !== s.goalLevel)
    ) {
      await c.press('action');
      await c.wait(s.kind === 'hack' ? 1600 : 700);
      continue;
    }
    let dest = s.level !== s.goalLevel ? s.link : s.dest;
    if (id === 'tenement' && s.level === 1 && s.goalLevel === 0) {
      dest = [10, 12];
      if (s.act?.includes('DUMBWAITER')) {
        await c.press('action');
        await c.wait(900);
        continue;
      }
    }
    if (s.level === s.goalLevel && s.goal === 'kill' && target) dest = target.at;
    if (!dest) throw Error('No route to ' + s.objective + ' from floor ' + s.level);
    if (plan === 'ghost' && !loudNow) await c.sneak(Math.floor(dest[0]), Math.floor(dest[1]), { limit: 3000 });
    else await c.walk(Math.floor(dest[0]), Math.floor(dest[1]), move, 3000);
    const a = (await c.state()).act;
    if (a && /DUMBWAITER|STAIR|LADDER|HATCH|SHAFT/.test(a) && s.level !== s.goalLevel) {
      await c.press('action');
      await c.wait(900);
    }
  }
  throw Error('Exceeded ' + limit + ' seconds without a matching debrief');
}
module.exports = { approaches, contractList, deploy, playContract };
