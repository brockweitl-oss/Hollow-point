'use strict';
(() => {
  const ui = HP.ui;
  const report = document.getElementById('res-report');
  const forward = document.getElementById('res-forward');
  const replay = document.getElementById('res-replay');
  const results = ui.results;
  const approaches = HP.APPROACH;
  approaches.ko.pay = approaches.ghost.pay * .90;
  approaches.hunter.pay = approaches.ghost.pay * .75;

  function settle(win, args) {
    const game = HP.game, rt = game.rt;
    if (!win || !rt?.on) return results.apply(ui, args);
    const outcome = HP.ECON.stealth(game.stats, rt, game.mission.raid, game.alarm.on);
    rt.settlement = outcome;
    rt.key = outcome.key;
    rt.tier = ['ghost', 'ko', 'hunter', 'loud'].indexOf(outcome.key);
    rt.reason = outcome.reason + ' Contract gold, completion XP and reputation: ' + Math.round(outcome.rate * 100) + '% of Ghost.';
    // The existing route reward writer also records mastery. Give it this run's
    // bonus only for settlement, then restore the briefing's normal quote.
    const approach = approaches[outcome.key], quote = approach.pay;
    try {
      approach.pay = approaches.ghost.pay * outcome.rate;
      return results.apply(ui, args);
    } finally {
      approach.pay = quote;
    }
  }

  ui.results = function (win) {
    if (win && HP.game.rt?.paid && HP.game.rt.settlement) return;
    const result = settle(win, arguments);
    const mission = HP.game.mission;
    if (!mission || mission.tutorial || mission.training) return result;
    const index = HP.CAMPAIGN.indexOf(mission.id);
    const next = win && index >= 0 && (HP.pace?.on && HP.pace.next ? HP.pace.next() : HP.CAMPAIGN[index + 1]);
    report.scrollTop = 0;
    if (win && document.querySelector('#res-route strong')) {
      const { stats, rt } = HP.game;
      if (rt.settlement.rate > .5 && (stats.foundKO || stats.foundDead)) {
        const heading = document.querySelector('#res-route strong');
        heading.textContent = heading.textContent.replace('FINISHED AS RAMPAGE', 'BODY DISCOVERED');
      }
      // The route report already shows the paid grade and its reason.
      const title = document.getElementById('res-title');
      title.textContent = 'Contract complete';
      title.style.color = '';
    }
    forward.dataset.go = next ? 'brief' : 'title';
    forward.textContent = next ? 'Next briefing' : 'Main menu';
    forward.title = next ? HP.missions[next].name : '';
    forward.classList.toggle('primary', !!next);
    replay.textContent = win ? 'Replay contract' : 'Restart contract';
    replay.classList.toggle('primary', win ? !next : !HP.game.cp);
    const actions = document.getElementById('res-actions');
    const primary = !win && HP.game.cp ? document.getElementById('res-cp') : next ? forward : replay;
    actions.prepend(primary);
    actions.classList.toggle('with-checkpoint', !win && !!HP.game.cp);
    return result;
  };

  const go = HP.go;
  HP.go = function (where) {
    if (where === 'replay-contract' && ui.screen === 'result') {
      // Campaign progression has already selected the following mission.
      HP.profile.mission = HP.game.mission.id;
      HP.saveProfile();
      return go.call(this, 'play');
    }
    return go.apply(this, arguments);
  };
})();
