'use strict';
(() => {
  const G = HP.game;

  const backupDelay = 60;
  const backupRemaining = () => Math.max(0, Math.ceil(backupDelay - G.power.t));

  // Only the tripped breaker and alarm panels require a guard. The generator has an automatic transfer switch.
  const sendHand = G.sendHand;
  G.sendHand = function (box) {
    if (box === G.power.gen) return null;
    return sendHand.apply(this, arguments);
  };
  const updateSecurity = G.updateSecurity;
  G.updateSecurity = function (dt) {
    const power = G.power;
    if (!power.on && !power.backup && power.gen && !power.gen.dead && power.t >= backupDelay) {
      power.backup = true;
      HP.audio.play('power_up', power.gen.x, power.gen.y, .6);
      HP.ui.banner('BACKUP GENERATOR', 'Security power restored. Main lights stay off.', '#ffd060', 2.8);
    }
    return updateSecurity.apply(this, arguments);
  };

  function status() {
    const power = G.power, panels = G.panels.filter(p => !p.dead).length;
    const cameras = G.cams.filter(c => !c.dead);
    const live = G.secPower() && !HP.secroom?.down?.() ? cameras.filter(c => !(c.loop > 0)).length : 0;
    let feeds = 'Live';
    if (!G.cams.length) feeds = 'None';
    else if (!cameras.length) feeds = 'Destroyed';
    else if (!G.secPower()) feeds = 'No power';
    else if (HP.secroom?.down?.()) feeds = 'Desk offline';
    else if (!live) feeds = cameras.every(c => c.loop > 1000) ? 'Disabled' : 'Looped';
    const alarm = G.alarm.on ? 'Sounding' : !G.panels.length ? 'None' : !panels ? 'Disabled' : G.secPower() ? 'Armed' : 'No power';
    const lights = power.on ? 'Powered' : 'Blackout';
    let detail;
    if (G.alarm.on && panels) detail = 'Use ACT at any intact alarm panel to silence the siren. Cut all panels to keep it disabled.';
    else if (!power.on && power.backup) detail = 'The generator powers security. Sabotage it to cut backup power.';
    else if (!power.on && power.fixer) detail = 'A guard is repairing the breaker you tripped.';
    else if (!power.on && power.gen && !power.gen.dead) detail = 'Backup security power starts in ' + backupRemaining() + 's. Sabotage the generator to keep it off.';
    else if (!power.on) detail = 'Main power is off. Guards can still see with torches.';
    else if (feeds === 'Desk offline' && panels) detail = 'The security desk is offline. Guards can still use an intact alarm panel.';
    else if (feeds === 'Disabled') detail = 'The camera network is disabled for this contract.';
    else if (feeds === 'Looped') detail = 'Camera feeds resume when their loop timers expire.';
    else if (G.sec.strikes && feeds === 'Live' && alarm === 'Armed') detail = 'Security has seen you on camera. Another detection can sound the alarm.';
    else detail = 'A wall switch controls nearby lights. The main breaker cuts building power.';
    const backup = !power.gen ? 'No generator' : power.gen.dead ? 'Backup disabled' :
      power.backup ? 'On backup' : !power.on ? 'In ' + backupRemaining() + 's' : 'Backup ready';
    const timed = cameras.filter(c => c.loop > 0 && c.loop <= 1000);
    const nextLoop = timed.length && G.secPower() && !HP.secroom?.down?.()
      ? Math.ceil(Math.min(...timed.map(c => c.loop))) : 0;
    return { lights, feeds, alarm, detail, live, panels, backup, nextLoop };
  }

  function stopSiren() {
    const alarm = G.alarm;
    const resetter = alarm.resetter;
    if (resetter?.fixBox?.panel && resetter.state === 'fixpower') {
      resetter.fixBox = null;
      resetter.setState('return');
    }
    alarm.on = false;
    alarm.resetter = alarm.runner = null;
    G.sec.calm = G.sec.sirT = 0;
  }
  const cutPanel = G.cutPanel;
  G.cutPanel = function (panel, by) {
    if (!panel || panel.dead) return;
    const sounding = G.alarm.on;
    const result = cutPanel.call(this, panel, by);
    if (sounding && panel.dead) {
      stopSiren();
      const armed = G.alarmLive();
      HP.ui.banner('ALARM SILENCED', armed ? 'Other panels can still raise the alarm.' : 'All panels are disabled.', '#8fd0ff', 2.4);
    }
    return result;
  };
  const killGen = G.killGen;
  G.killGen = function (by) {
    const hadBackup = G.power.backup;
    const result = killGen.call(this, by);
    if (hadBackup && G.alarm.on && !G.secPower()) {
      stopSiren();
      HP.ui.banner('BACKUP OFF', 'The alarm has lost power.', '#8fd0ff', 2.4);
    }
    return result;
  };
  HP.facility = { status, stopSiren, backupRemaining };

  // The contract briefing is assembled by the routes module before this hook runs.
  const go = HP.go;
  HP.go = function (screen) {
    const result = go.apply(this, arguments);
    if (screen === 'brief') {
      const approach = document.querySelector('#br-plan .rt-lad + .rt-rule');
      if (approach && !HP.mission().raid) {
        approach.textContent = 'Conceal exposed bodies and lose your pursuers to end a search. Ghost pays 100% for an unseen, combat-free run. Leave no body discovered to earn 90% with knockouts or 75% with kills. Being identified caps pay at 75%. A discovered unconscious guard pays 65%, a discovered dead guard 60%, and an alarm or open firefight 50%. The lowest percentage applies to contract gold, completion XP and reputation.';
      }
      const rule = document.querySelector('#br-plan .rt-key + .rt-rule');
      if (rule) {
        rule.textContent = rule.textContent.replace('all must be cut to silence the alarm',
          'cut one to silence the siren, cut all to prevent another alarm');
      }
    }
    return result;
  };

  const pause = HP.pause;
  HP.pause = function () {
    const result = pause.apply(this, arguments);
    if (HP.ui.screen !== 'pause' || !G.mission) return result;
    const s = status();
    const el = document.getElementById('facility-status');
    el.querySelector('[data-lights]').textContent = s.lights;
    el.querySelector('[data-cameras]').textContent = s.feeds === 'Live' ? s.live + '/' + G.cams.length + ' live' : s.feeds;
    el.querySelector('[data-alarm]').textContent = s.alarm;
    el.querySelector('[data-backup]').textContent = s.backup;
    el.querySelector('[data-loops]').textContent = s.nextLoop ? 'Feed resumes in ' + s.nextLoop + 's' : '';
    el.querySelector('[data-panels]').textContent = G.panels.length ? s.panels + '/' + G.panels.length + ' panels intact' : '';
    el.querySelector('[data-detail]').textContent = s.detail;
    return result;
  };
})();
