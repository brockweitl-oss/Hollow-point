'use strict';
(() => {
  const G = HP.game, U = HP.ui, T = HP.T;
  const rooms = {
    club: { name: 'VIP rope', start: [30.5, 14.5, 0], bounds: [26, 8, 42, 21],
      task: 'Cross the rope into the VIP lounge', goal: [36.5, 13.5],
      opening: 'Wait with the guests until the captain leaves the rope, or use the striped staff door.',
      success: 'Inside the VIP lounge' },
    docks: { name: 'Pier 9 dispatch', start: [49.25, 15.5, Math.PI], bounds: [40, 6, 53, 17],
      task: 'Open the dispatch safe and take the manifest', pickup: 'manifest',
      opening: 'Watch the bay door, or follow the east apron to the receiving door behind the filing rack.',
      success: 'Shipping manifest secured' },
    hospital: { name: 'Hospital Records', start: [8.65, 9.5, -Math.PI / 2], bounds: [3, 2, 16, 12],
      task: 'Retrieve the patient list', pickup: 'list',
      opening: 'Watch the orderly cross the racks. The returns door gives you another way to the file.',
      success: 'Patient list secured' }
  };
  const practiceId = id => id + 'Room';
  const replay = {
    'civilian-sight':'Wait for witnesses to leave the sightline before firing.',
    body:'Move the body into concealment before the patrol returns.',
    sight:'Cross behind cover while the observer is looking away.',
    camera:'Watch the camera finish its sweep before crossing.',
    tripwire:'Cross during the dark interval or disable the beam first.',
    civilian:'Break sight and intercept the report before it reaches another guard.',
    radio:'Break sight during the shout and interrupt the radio before its ring fills.',
    alarm:'Disable the alarm line before committing to this route.'
  };
  const weight = { 'civilian-sight':1, body:2, sight:2, camera:2, tripwire:2, civilian:3, radio:4, alarm:5 };
  function lesson(event, room) {
    const time = Math.floor(event.time);
    return Math.floor(time/60) + ':' + String(time%60).padStart(2,'0') + ' · ' +
      (room?.name || event.place || 'Contact') + ' · ' + event.message.replace(/[.!?]$/, '') + '. ' +
      (room?.opening || replay[event.kind]);
  }
  const inRoom = (r, at) => at && at.level === 0 && at.x >= r.bounds[0]*T && at.x <= r.bounds[2]*T &&
    at.y >= r.bounds[1]*T && at.y <= r.bounds[3]*T;
  let witness = null, finished = false;
  const start = G.start;
  G.start = function (mission) {
    witness = null; finished = false;
    return start.apply(this, arguments);
  };
  const record = HP.witnessEvent;
  HP.witnessEvent = function (kind, message, at) {
    const previous = G.rt?.history?.at(-1);
    const result = record.apply(this, arguments);
    const m = G.mission, id = m?.returnBrief || m?.id, room = rooms[id];
    if (!room || !weight[kind] || !inRoom(room, at)) return result;
    const logged = G.rt?.history?.at(-1);
    if (logged && logged !== previous) logged.studyRoom = id;
    if (m.roomPractice && (!witness || weight[kind] > weight[witness.kind])) {
      witness = { kind, message, time:G.time };
      if (kind === 'sight') U.addFeed(message, '#ffb980');
    }
    return result;
  };

  function makePractice(id, source) {
    const r = rooms[id], [x, y, ang] = r.start;
    const start = { level: 0, x: x*T, y: y*T, ang };
    const objectives = [{ id:'tut', kind:'mark', text:r.task, ...start }];
    if (r.pickup) objectives.push({ ...source.objectives.find(o => o.id === r.pickup), after:'tut' });
    return { ...source, id:practiceId(id), name:r.name, type:'TRAINING', training:true, roomPractice:true,
      returnBrief:id, start, objectives, bonus:[], events:[], startTimer:null, intro:r.opening,
      tutorial:{ hides:source.hides || [], endCp:[x-.5,y-.5,ang], steps:[{
        cp:[x-.5,y-.5,ang], obj:r.task, tip:r.opening,
        enter() { G.obj.tut.done = true; },
        tick(step) {
          if (step.t > 4 && HP.story.tut.tip === r.opening) {
            HP.story.tut.tip = '';
            if (U.tip === r.opening) U.tip = null;
          }
          const p = G.player;
          const complete = r.pickup ? G.obj[r.pickup].done :
            p.level === 0 && Math.hypot(p.x-r.goal[0]*T,p.y-r.goal[1]*T) < 38;
          if (complete && !finished) { finished = true; HP.pause(); }
          return false;
        }
      }] }
    };
  }
  function rehearse(id) {
    const source = HP.pace?.paced(HP.missions[id]) || HP.missions[id];
    HP.missions[practiceId(id)] = makePractice(id, source);
    HP.training.start(practiceId(id));
  }

  const restart = document.querySelector('#scr-pause [data-go="play"]');
  const resume = document.querySelector('#scr-pause [data-go="resume"]');
  const retry = HP.story.tut.fail;
  HP.story.tut.fail = function () {
    if (G.mission?.roomPractice) {
      const why = witness?.message;
      HP.go('play');
      if (why) U.addFeed(why, '#ffb980');
      return;
    }
    return retry.apply(this, arguments);
  };
  const buttons = ['brief','result'].map(screen => {
    const button = document.createElement('button');
    button.type = 'button'; button.hidden = true; button.dataset.rehearse = screen;
    document.querySelector(screen === 'brief' ? '#scr-brief [data-go="play"]' : '#res-replay').after(button);
    button.onclick = () => rehearse(button.dataset.contract);
    return button;
  });
  const line = document.createElement('p'); line.hidden = true; line.className = 'small'; line.id = 'room-turning-point';
  document.querySelector('#res-report').append(line);
  const show = U.show;
  U.show = function (screen) {
    const result = show.apply(this, arguments);
    const id = screen === 'brief' ? HP.mission()?.id : G.mission?.id, r = rooms[id];
    for (const button of buttons) {
      button.hidden = !r || button.dataset.rehearse !== screen;
      button.style.display = button.hidden ? 'none' : '';
      if (!button.hidden) { button.dataset.contract = id; button.textContent = 'Rehearse ' + r.name; }
    }
    if (screen === 'result') {
      const event = (G.rt?.on ? G.rt.history : []).filter(e => weight[e.kind])
        .reduce((best,e) => !best || weight[e.kind] > weight[best.kind] ? e : best, null);
      line.hidden = !event;
      if (event) line.textContent = lesson(event, rooms[event.studyRoom]);
    }
    if (screen === 'pause' && G.mission?.roomPractice) {
      const room = rooms[G.mission.returnBrief];
      restart.textContent = 'Replay room';
      if (finished) {
        resume.style.display = 'none';
        document.getElementById('pause-contract').textContent = room.success;
      }
    }
    return result;
  };
  const review = document.createElement('p');
  review.id = 'room-review'; review.hidden = true;
  document.getElementById('facility-status').after(review);
  const pause = HP.pause;
  HP.pause = function () {
    const result = pause.apply(this, arguments);
    review.hidden = !G.mission?.roomPractice || U.screen !== 'pause';
    if (!review.hidden) {
      const room = rooms[G.mission.returnBrief];
      review.textContent = witness ? lesson(witness, room) : finished ? 'Room complete. No sighting recorded.' : room.opening;
      if (finished) document.getElementById('pause-contract').textContent = room.success;
    }
    return result;
  };
})();
