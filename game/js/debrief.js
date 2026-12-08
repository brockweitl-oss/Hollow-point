'use strict';
(() => {
  const ui = HP.ui;
  const report = document.getElementById('res-report');
  const forward = document.getElementById('res-forward');
  const replay = document.getElementById('res-replay');
  const results = ui.results;
  ui.results = function (win) {
    const result = results.apply(this, arguments);
    const mission = HP.game.mission;
    if (!mission || mission.tutorial || mission.training) return result;
    const index = HP.CAMPAIGN.indexOf(mission.id);
    const next = win && index >= 0 && HP.CAMPAIGN[index + 1];
    report.scrollTop = 0;
    if (win && document.querySelector('#res-route strong')) {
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
