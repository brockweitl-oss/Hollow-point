// Contract "Do No Harm": the Halden Clinic after hours. Records in the basement, the Surgeon in his theatre.
// The Surgeon himself is spawned by the boss file from bossType / bossAt; campaign2.js closes the objective on his death and
// puts a stand-in in the theatre if no boss shows up.
'use strict';
(function () {
  const T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), PI = Math.PI, mk = HP.mapKit;

  // ================= level 1: the clinic =================
  const b = mk(56, 36);
  b.fill(2, 2, 53, 33, 'a').rect(2, 2, 53, 33, '#');
  b.fill(3, 26, 46, 32, 'G').fill(23, 26, 26, 32, 'a').fill(3, 29, 46, 32, 'a');                 // front lawn, path, the road
  b.fill(6, 5, 46, 25, '#');
  b.fill(7, 16, 41, 17, 'l');                                                                     // main corridor
  b.fill(7, 6, 17, 14, 'l').s(12, 15, 'D').s(16, 15, 'D');                                        // ward
  b.fill(19, 6, 25, 14, 't').s(23, 15, 'D').s(20, 15, 'g').s(21, 15, 'g');                        // pharmacy
  b.fill(27, 6, 29, 14, 't').s(28, 15, 'D').s(30, 10, 'D');                                       // scrub room
  b.fill(31, 6, 41, 14, 't').s(36, 15, 'D').s(37, 15, 'D').h(33, 34, 15, 'g').h(39, 40, 15, 'g');  // operating theatre
  b.fill(43, 6, 45, 24, '.').s(42, 16, 'D').s(42, 10, 'D').s(46, 20, 'D').s(44, 6, 'S').s(45, 6, 'S');   // service strip, bay door, service stairs
  b.fill(7, 19, 16, 24, 'w').s(12, 18, 'D').s(6, 21, 'D');                                        // staff room, side door
  b.fill(18, 19, 31, 24, 'm').s(24, 18, 'l').s(25, 18, 'l').s(24, 25, 'D').s(25, 25, 'D').h(19, 22, 25, 'g').h(27, 30, 25, 'g').s(30, 19, 'S').s(31, 19, 'S');   // lobby
  b.fill(33, 19, 41, 24, 'l').s(37, 18, 'D');                                                     // recovery
  b.s(6, 8, 'g').s(6, 12, 'g').h(9, 10, 5, 'g').h(14, 15, 5, 'g');                                // ward windows
  // ward: eight beds, curtains between them
  for (const y of [7, 9, 11, 13]) b.h(7, 8, y, '=').h(16, 17, y, '=');
  for (const y of [8, 10, 12]) b.h(7, 9, y, 'u').h(15, 17, y, 'u');
  b.s(12, 8, '=').s(11, 12, '=').h(12, 13, 10, '=');
  // pharmacy shelving, scrub sinks
  for (const y of [8, 10, 12]) b.h(20, 21, y, '=').h(23, 24, y, '=');
  b.s(25, 6, '=').v(27, 7, 8, '=').v(29, 12, 13, '=');
  // theatre: table under the lamp, trolleys, machines against the walls
  b.v(36, 9, 10, '=').s(34, 8, '=').s(38, 11, '=').s(33, 11, '=').s(39, 8, '=').h(31, 32, 6, '=').h(40, 41, 14, '=').s(31, 13, '=').s(41, 7, '=').s(34, 13, '=').s(38, 6, '=');
  // staff room, lobby, recovery
  b.h(8, 9, 22, '=').h(13, 14, 20, '=').s(16, 24, '=').s(7, 24, '=');
  b.h(23, 26, 21, '=').h(19, 20, 23, '=').h(28, 29, 23, '=').s(18, 20, '=');
  b.v(34, 20, 21, '=').v(40, 20, 21, '=').v(37, 22, 23, '=').h(33, 35, 22, 'u').h(39, 41, 22, 'u').s(33, 24, '=');
  b.s(44, 12, '=').s(45, 17, '=').s(43, 23, '=').s(10, 17, '=').s(31, 17, '=').s(20, 17, '=');   // trolleys in the corridors
  // Staff changing alcove off the break room, with a privacy partition.
  b.v(10, 19, 21, '#').s(10, 21, 'D').s(7, 19, '=');
  // grounds: hedges on the lawn, the bay, the yard
  b.h(8, 20, 27, 'h').h(29, 42, 27, 'h').v(21, 26, 27, 'h').v(28, 26, 27, 'h').h(5, 6, 28, 'h').h(44, 46, 28, 'h');
  b.fill(49, 12, 50, 15, '=').h(48, 49, 24, '=').s(52, 19, '=').v(4, 14, 15, '=').h(12, 13, 3, '=').h(30, 31, 3, '=').h(36, 37, 31, '=').h(12, 13, 31, '=').s(4, 6, '=').s(48, 4, '=').s(51, 29, '=');

  // ================= level 0: the basement =================
  const s = mk(44, 24);
  s.fill(3, 2, 40, 21, '#');
  s.fill(5, 11, 38, 12, '.');                                                                     // spine corridor
  s.fill(5, 4, 15, 9, 'w').s(10, 10, 'D');                                                        // records
  s.fill(17, 4, 28, 9, 't').s(22, 10, 'D');                                                       // morgue
  s.fill(30, 4, 38, 9, 'e').s(34, 10, 'D');                                                       // plant room
  s.fill(5, 14, 14, 19, 't').s(9, 13, 'D');                                                       // laundry
  s.fill(16, 14, 22, 19, '.').s(17, 13, 'D').s(20, 14, 'S').s(21, 14, 'S');                       // main stair hall
  s.fill(24, 14, 31, 19, '.').s(27, 13, 'D');                                                     // supply store
  s.fill(33, 14, 38, 19, '.').s(34, 13, 'D').s(36, 14, 'S').s(37, 14, 'S');                       // service stairs
  s.h(7, 8, 6, '=').h(11, 12, 6, '=').h(7, 8, 8, '=').h(11, 12, 8, '=').h(14, 15, 5, '=').s(15, 9, '=');                 // record stacks, desk
  // Returns uses a separate swing door and a rubber runner behind full-height archive shelving.
  s.s(5, 4, '=').v(7, 5, 8, '#').s(5, 8, '#').s(6, 8, 'D').v(6, 4, 7, 'r').h(6, 9, 9, 'r');
  s.v(19, 6, 7, '=').v(22, 6, 7, '=').v(25, 6, 7, '=').h(27, 28, 4, '=').s(17, 4, '=').s(28, 9, '=');                  // slabs, drawers
  s.fill(32, 5, 33, 6, '=').s(37, 4, '=').s(36, 8, '=').s(30, 9, '=');                                                 // boiler, tanks
  s.h(6, 7, 16, '=').h(11, 12, 18, '=').s(14, 14, '=').s(5, 19, '=');                                                  // laundry bins
  s.h(25, 26, 16, '=').h(29, 30, 16, '=').h(25, 26, 18, '=').s(31, 19, '=').s(24, 14, '=');                            // supply shelving
  s.s(18, 18, '=').s(22, 17, '=').s(33, 18, '=').s(38, 17, '=').s(14, 11, '=').s(29, 12, '=');

  const civ = (lv, x, y, f) => [lv, x * T, y * T, 'idle', f];
  HP.missions.hospital = {
    id: 'hospital', name: 'DO NO HARM', act: 'ACT II', type: 'ASSASSINATION', par: 600, art: 'c_tower', noSeal: true,
    brief: 'The Halden Clinic patches up the Table\'s people and makes its problems disappear. The man who runs it is called the Surgeon. The patient list is in Records, in the basement: every name he ever treated or buried. Take it, then go up to the theatre and finish him. The night staff are civilians. They are not on the list.',
    intro: 'Halden Clinic. 01:40 AM. Visiting hours are over.',
    rain: 0, ambient: [0.15, 0.18, 0.2], outMul: [.8, 1.3], visAdd: [.03, .05], base: ['#080b0d', '#11181c'], levelNames: ['BASEMENT', 'CLINIC'], grade: 'rgba(60,130,120,.14)',
    levels: [s.rows(), b.rows()], start: { level: 1, ...c(4, 31), ang: -PI / 2 }, floors: { 0: ['concrete', 'wood', 'tile', 'metal'], 1: ['lino', 'tile', 'marble', 'wood', 'concrete', 'asphalt', 'grass'] },
    links: [
      { type: 'stairs', a: { level: 1, x: 31 * T, y: 19.5 * T }, b: { level: 0, x: 21 * T, y: 14.5 * T } },
      { type: 'stairs', a: { level: 1, x: 45 * T, y: 6.5 * T }, b: { level: 0, x: 37 * T, y: 14.5 * T } },
    ],
    anchors: [],
    ventPairs: [[1, 7, 14, 32, 14]], // ward service duct to the operating theatre
    bossType: 'surgeon', bossAt: { level: 1, x: 36.5 * T, y: 12.5 * T }, bossName: 'THE SURGEON', bossObj: 'surgeon', bossFallback: { type: 'officer', hp: 3.2, face: PI / 2 },
    bossAdds: [c(28, 10), c(44, 10)],
    lights: [
      // clinic: corridor strips, the lobby, the theatre lamp. the ward is on night lights
      [1, 10, 16.9, 4.5, '#d8f0e8', .8, 1], [1, 19, 16.9, 4.5, '#d8f0e8', .8, 1, 1], [1, 28, 16.9, 4.5, '#d8f0e8', .8, 1], [1, 38, 16.9, 4.5, '#d8f0e8', .8, 1],
      [1, 24.5, 22, 6, '#ffe0b0', .9, 1], [1, 20, 20, 3, '#ffcf8a', .5, 1], [1, 36.5, 10, 5.5, '#f4fbff', 1, 1], [1, 32, 13, 3, '#9fe0d0', .45, 1], [1, 28, 10, 3.2, '#d8f0e8', .7, 1],
      [1, 22, 7, 4, '#cfe3ff', .6, 1, 1], [1, 12.5, 10.5, 5, '#9fc4ff', .6, 1], [1, 12.5, 6.6, 3, '#9fc4ff', .4, 1], [1, 11.5, 21.5, 4.5, '#ffcf8a', .75, 1], [1, 37.5, 21, 3.5, '#7fb0ff', .45, 1],
      [1, 44.5, 9, 3.5, '#ffb35c', .5, 1], [1, 44.5, 20, 3.5, '#ffb35c', .55, 1, 1],
      [1, 24.5, 27.5, 5, '#ffe6c0', .8, 1], [1, 49.5, 20, 5.5, '#ff5a40', .6, 1], [1, 50, 8, 4, '#ffa040', .45, 1], [1, 4.5, 21, 3.5, '#ffa040', .45, 1], [1, 10, 30.5, 5, '#ffa040', .6, 1], [1, 40, 30.5, 5, '#ffa040', .6, 1], [1, 22, 3.5, 3.5, '#ffa040', .35, 1, 1],
      // Direct file aisle beneath the task lamp; the returns runner is screened by the partition.
      [0, 10.6, 6.1, 3.2, '#ffe0aa', .85, 1], [0, 22.5, 6.5, 5, '#9fd0ff', .7, 1], [0, 34, 7, 4, '#ff8a3a', .55, 1, 1], [0, 21, 11.5, 4, '#d8f0e8', .6, 1, 1], [0, 8, 11.5, 3, '#d8f0e8', .45, 1],
      [0, 19, 16.5, 3.5, '#ffb35c', .6, 1], [0, 36, 16.5, 3, '#ff5a40', .45, 1], [0, 9.5, 16.5, 3.5, '#cfe3ff', .5, 1, 1],
    ],
    props: [
      ...[7, 9, 11, 13].flatMap(y => [[1, 'hbed', 7, y, 2, 1, 0], [1, 'hbed', 16, y, 2, 1, PI]]), [1, 'cart', 12, 8, 1, 1, 0], [1, 'cart', 11, 12, 1, 1, 0], [1, 'desk', 12, 10, 2, 1, 0],
      ...[8, 10, 12].flatMap(y => [[1, 'shelf', 20, y, 2, 1, 0], [1, 'shelf', 23, y, 2, 1, 0]]), [1, 'cabinet', 25, 6, 1, 1, 0], [1, 'cabinet', 27, 7, 1, 2, 0], [1, 'cart', 29, 12, 1, 1, 0], [1, 'cart', 29, 13, 1, 1, 0],
      [1, 'optable', 36, 9, 1, 2, 0], [1, 'cart', 34, 8, 1, 1, 0], [1, 'cart', 38, 11, 1, 1, 0], [1, 'cabinet', 33, 11, 1, 1, 0], [1, 'cabinet', 39, 8, 1, 1, 0], [1, 'shelf', 31, 6, 2, 1, 0], [1, 'shelf', 40, 14, 2, 1, 0], [1, 'cart', 31, 13, 1, 1, 0], [1, 'cabinet', 41, 7, 1, 1, 0], [1, 'cart', 34, 13, 1, 1, 0], [1, 'cabinet', 38, 6, 1, 1, 0],
      [1, 'sofa', 8, 22, 2, 1, 0], [1, 'dining', 13, 20, 2, 1, 0], [1, 'cabinet', 16, 24, 1, 1, 0], [1, 'cabinet', 7, 24, 1, 1, 0],
      [1, 'desk', 23, 21, 2, 1, 0], [1, 'desk', 25, 21, 2, 1, 0], [1, 'sofa', 19, 23, 2, 1, PI], [1, 'sofa', 28, 23, 2, 1, PI], [1, 'bonsai', 18, 20, 1, 1, 0],
      [1, 'hbed', 34, 20, 1, 2, 0], [1, 'hbed', 40, 20, 1, 2, 0], [1, 'cart', 37, 22, 1, 1, 0], [1, 'cart', 37, 23, 1, 1, 0], [1, 'cabinet', 33, 24, 1, 1, 0],
      [1, 'cart', 44, 12, 1, 1, 0], [1, 'boxes', 45, 17, 1, 1, 0], [1, 'cart', 43, 23, 1, 1, 0], [1, 'cart', 10, 17, 1, 1, 0], [1, 'cart', 31, 17, 1, 1, 0], [1, 'cart', 20, 17, 1, 1, 0],
      [1, 'container_c', 49, 12, 2, 4, 0], [1, 'crates', 48, 24, 2, 1, 0], [1, 'boxes', 52, 19, 1, 1, 0], [1, 'crates', 4, 14, 1, 2, 0], [1, 'crates', 12, 3, 2, 1, 0], [1, 'crates', 30, 3, 2, 1, 0], [1, 'bonsai', 36, 31, 2, 1, 0], [1, 'bonsai', 12, 31, 2, 1, 0], [1, 'boxes', 4, 6, 1, 1, 0], [1, 'boxes', 48, 4, 1, 1, 0], [1, 'boxes', 51, 29, 1, 1, 0],
      [0, 'cabinet', 5, 4, 1, 1, 0], [0, 'shelf', 8, 6, 1, 1, 0], [0, 'shelf', 11, 6, 2, 1, 0], [0, 'shelf', 8, 8, 1, 1, 0], [0, 'shelf', 11, 8, 2, 1, 0], [0, 'desk', 14, 5, 2, 1, 0], [0, 'cabinet', 15, 9, 1, 1, 0],
      [0, 'slab', 19, 6, 1, 2, 0], [0, 'slab', 22, 6, 1, 2, 0], [0, 'slab', 25, 6, 1, 2, 0], [0, 'cabinet', 27, 4, 1, 1, 0], [0, 'cabinet', 28, 4, 1, 1, 0], [0, 'cabinet', 17, 4, 1, 1, 0], [0, 'cart', 28, 9, 1, 1, 0],
      [0, 'generator', 32, 5, 2, 2, 0], [0, 'tank', 37, 4, 1, 1, 0], [0, 'toolbox', 36, 8, 1, 1, 0], [0, 'tank', 30, 9, 1, 1, 0],
      [0, 'crates', 6, 16, 2, 1, 0], [0, 'crates', 11, 18, 2, 1, 0], [0, 'cart', 14, 14, 1, 1, 0], [0, 'boxes', 5, 19, 1, 1, 0],
      [0, 'shelf', 25, 16, 2, 1, 0], [0, 'shelf', 29, 16, 2, 1, 0], [0, 'shelf', 25, 18, 2, 1, 0], [0, 'boxes', 31, 19, 1, 1, 0], [0, 'boxes', 24, 14, 1, 1, 0],
      [0, 'boxes', 18, 18, 1, 1, 0], [0, 'cart', 22, 17, 1, 1, 0], [0, 'boxes', 33, 18, 1, 1, 0], [0, 'toolbox', 38, 17, 1, 1, 0], [0, 'cart', 14, 11, 1, 1, 0], [0, 'cart', 29, 12, 1, 1, 0],
    ],
    decor: [[1, 'lampf', 31.4, 23.4], [1, 'bonsai', 18.6, 24.2]],
    paint(lv, d, T, L) {
      // curtains: a rail and a run of pleated cloth along every curtain tile
      for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { if (L.get(tx, ty) !== 'u') continue; const x = tx * T, y = ty * T + T / 2;
        d.fillStyle = 'rgba(0,0,0,.35)'; d.fillRect(x, y - 3, T, 12); d.fillStyle = '#7fb5b0'; d.fillRect(x, y - 6, T, 10);
        for (let i = 0; i < 6; i++) { d.fillStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,40,40,.3)'; d.fillRect(x + i * 8, y - 6, 4, 10); } d.fillStyle = '#c9d2d6'; d.fillRect(x, y - 7, T, 1.6); }
      if (lv === 1) {
        // reception cross, theatre scrub line, the ambulance bay
        d.fillStyle = 'rgba(40,150,120,.4)'; d.fillRect(24.5 * T - 9, 22.2 * T, 18, 54); d.fillRect(24.5 * T - 27, 22.2 * T + 18, 54, 18);
        d.strokeStyle = 'rgba(210,60,50,.55)'; d.lineWidth = 4; d.strokeRect(31 * T + 6, 6 * T + 6, 11 * T - 12, 9 * T - 12);
        d.strokeStyle = 'rgba(120,210,200,.35)'; d.lineWidth = 3; d.beginPath(); d.arc(36.5 * T, 10 * T, 2.2 * T, 0, 7); d.stroke();
        d.strokeStyle = 'rgba(235,225,190,.45)'; d.lineWidth = 4; for (let i = 0; i < 4; i++) { d.beginPath(); d.moveTo(47.2 * T, (7 + i * 4.4) * T); d.lineTo(52.8 * T, (7 + i * 4.4) * T); d.stroke(); }
        d.fillStyle = 'rgba(235,225,190,.5)'; d.font = '800 30px sans-serif'; d.textAlign = 'center'; d.save(); d.translate(50 * T, 22 * T); d.rotate(-PI / 2); d.fillText('AMBULANCE', 0, 0); d.restore();
        d.fillStyle = 'rgba(235,225,190,.35)'; for (let x = 4; x < 46; x += 3) { if (x >= 22 && x <= 27) continue; d.fillRect(x * T, 30.4 * T, 1.4 * T, 5); }
      } else {
        // Records floor markings follow the working routes even during a blackout.
        d.save();
        d.strokeStyle = 'rgba(161,207,192,.62)'; d.lineWidth = 3;
        d.beginPath(); d.moveTo(9.6*T,9.46*T); d.lineTo(6.5*T,9.46*T); d.lineTo(6.5*T,8.95*T); d.stroke();
        d.beginPath(); d.moveTo(6.36*T,9.1*T); d.lineTo(6.5*T,8.95*T); d.lineTo(6.64*T,9.1*T); d.stroke();
        d.fillStyle = '#c2e1d2'; d.font = 'bold 14px sans-serif'; d.textAlign = 'center'; d.fillText('RETURNS',7.95*T,9.38*T);
        // The cabinet's file-tab floor emblem marks the patient list from the end of the runner.
        d.fillStyle = '#28241d'; d.fillRect(5.94*T,4.5*T,21,16);
        d.fillStyle = '#e1ba71'; d.fillRect(5.94*T-1,4.5*T-2,20,15); d.fillRect(5.94*T+2,4.5*T-5,8,5);
        d.fillStyle = '#714438'; d.fillRect(5.94*T+12,4.5*T+1,3,8); d.fillRect(5.94*T+9.5,4.5*T+3.5,8,3);
        d.restore();
        // morgue: drain, tide marks. plant room: oil
        d.fillStyle = '#0b0d10'; d.beginPath(); d.arc(22.5 * T, 8.7 * T, 9, 0, 7); d.fill(); d.strokeStyle = 'rgba(160,170,180,.5)'; d.lineWidth = 1.5; d.stroke();
        d.fillStyle = 'rgba(70,10,14,.3)'; d.beginPath(); d.ellipse(21.6 * T, 8.5 * T, 60, 16, .2, 0, 7); d.fill();
        d.fillStyle = 'rgba(6,6,8,.45)'; d.beginPath(); d.ellipse(34.6 * T, 7.4 * T, 50, 22, .5, 0, 7); d.fill();
        d.fillStyle = 'rgba(235,225,190,.4)'; d.font = '700 16px sans-serif'; d.textAlign = 'center'; d.fillText('RECORDS', 10.5 * T, 11.2 * T); d.fillText('MORTUARY', 22.5 * T, 11.2 * T); d.fillText('PLANT', 34.5 * T, 11.2 * T);
      }
    },
    objectives: [
      { id: 'list', text: 'Take the patient list from Records', level: 0, x: 6 * T, y: 4.6 * T, kind: 'pickup', label: 'PATIENT LIST', lock: 1 },
      { id: 'surgeon', text: 'Finish the Surgeon in the operating theatre', level: 1, x: 36.5 * T, y: 12.5 * T, kind: 'kill', after: 'list' },
      { id: 'exfil', text: 'Leave through the ambulance bay', level: 1, ...c(50, 30), kind: 'zone', r: 2 * T, after: 'surgeon' },
    ],
    options: [
      ['WAY IN', ['Use the ward window to get behind the curtains.', 'Take the lobby stairs or the service stairs to opposite ends of the basement.']],
      ['RECORDS', ['Wait for the orderly to turn and the beam to go dark, then cross the short file aisle.', 'Follow the green RETURNS stripe through the swing door. The shelves screen the carpeted lane to the patient list.']],
      ['OPERATING THEATRE', ['Reach the corridor through the ward window.', 'Page the orderly before travelling from recovery to the theatre.']],
      ['AMBULANCE BAY', ['Return to the service strip.', 'Cross the main corridor behind the ward curtains.']],
    ],
    bonus: [{ id: 'drawer', text: 'Photograph the body in mortuary drawer nine', level: 0, x: 27.6 * T, y: 5.5 * T, label: 'EVIDENCE', verb: 'PHOTOGRAPH', reward: { gold: 300 } }],
    events: [
      { on: 'obj:list', banner: ['RECORDS PULLED', 'The Surgeon has been told. He is in the theatre and he is not alone.'], spawn: ['rifle', 'striker'], at: { level: 1, ...c(24.5, 28) }, to: { level: 1, ...c(36, 16.5) }, hostile: false },
    ],
    power: [{ level: 0, x: 35.5 * T, y: 4.14 * T, sx: 35.5 * T, sy: 5.3 * T, fix: 1 }, { level: 1, x: 44.5 * T, y: 24.86 * T, sx: 44.5 * T, sy: 23.7 * T }],
    emergency: [[1, 24.5, 18.6, 3], [1, 12, 15.6, 2.6], [1, 36.5, 14.4, 3], [1, 44, 16, 2.6], [1, 24.5, 24.3, 2.6], [0, 10, 10.4, 2.6], [0, 22, 10.4, 2.6], [0, 34, 10.4, 2.6], [0, 19, 15, 2.4]],
    generator: { level: 0, x: 31 * T, y: 7.6 * T },
    cameras: [[1, 18.5, 19.5, .9, .5], [1, 7.5, 16.3, .25, .45], [1, 41.4, 17.6, PI + .25, .45], [1, 31.3, 7.25, .9, .5], [0, 5.6, 11.3, .2, .4], [0, 38.4, 12.6, PI + .2, .4]],
    lasers: [[1, 19, 13.5, 26, 13.5, 4.2], [0, 16, 11, 16, 13, 3.6], [0, 9, 6.5, 11, 6.5, 5]],
    alarms: [{ level: 1, ...c(26.4, 19.2) }, { level: 1, ...c(41, 16.2) }, { level: 0, ...c(24, 11.2) }],
    reinforce: { level: 1, ...c(24.5, 28), squad: ['rifle', 'striker', 'shield', 'striker', 'officer'], banner: ['FRONT DOORS', 'Kill squad has arrived'] },
    civs: [civ(1, 24.5, 20.5, PI / 2), civ(1, 20, 22.4, -PI / 2), civ(1, 29, 22.4, -PI / 2), civ(1, 13.5, 11.2, PI), civ(1, 10.5, 9.5, PI), civ(1, 14.5, 13.5, 0), civ(1, 11, 21, PI / 2), civ(1, 22.5, 13.4, -PI / 2)],
    civExit: [{ level: 1, ...c(24.5, 31) }, { level: 1, ...c(4, 22) }],
    pickups: [['medkit', 1, 22, 9.5], ['medkit', 1, 25.5, 11.5], ['util', 1, 28.5, 7, 'smoke'], ['ammo', 1, 15.5, 22], ['util', 1, 8, 20, 'flash'], ['medkit', 1, 35.5, 23.5], ['ammo', 1, 44.5, 14], ['weapon', 1, 45.5, 22, ['pdw', 2]], ['ammo', 1, 32, 8], ['medkit', 1, 41, 12.5], ['util', 1, 51, 5, 'frag'],
      ['ammo', 0, 13, 9], ['medkit', 0, 18, 9], ['util', 0, 37.5, 7, 'flash'], ['weapon', 0, 30.5, 14.6, ['auto12', 2]], ['ammo', 0, 28, 19], ['medkit', 0, 13.5, 16], ['util', 0, 6, 14.6, 'smoke']],
    enemies: [
      // grounds
      [1, 'guard', 23, 26.4, null, { face: PI / 2 }], [1, 'guard', 26, 26.4, null, { face: PI / 2, smoke: 1 }],
      [1, 'rifle', 14, 30, [[14, 30], [40, 30.4], [48, 27], [40, 30.4], [14, 30], [4, 26]], { light: 1 }],
      [1, 'rifle', 50, 17, [[50, 17], [50, 6], [47, 4], [50, 6], [50, 26]], { light: 1 }],
      [1, 'guard', 47.6, 21.6, null, { face: 0, smoke: 1 }],
      [1, 'guard', 4, 10, [[4, 10], [4, 20], [4, 4], [18, 3.4]], { light: 1 }],
      // clinic
      [1, 'guard', 27.6, 20, null, { face: PI }],
      [1, 'officer', 16, 16.4, [[16, 16.4], [38, 16.4], [24.4, 17], [24.4, 20]], {}],
      [1, 'guard', 39, 17, [[39, 17], [8, 17], [8, 16]], {}],
      [1, 'heavy', 35, 16.4, null, { face: PI / 2 }], [1, 'shield', 38, 16.4, null, { face: PI / 2 }],
      [1, 'striker', 28, 12, null, { face: PI / 2 }],
      [1, 'rifle', 33, 7.6, [[33, 7.6], [40, 9.6], [39, 12.6], [32, 12]], {}],
      [1, 'guard', 44, 19, [[44, 19], [44, 8], [44, 22.6]], {}],
      [1, 'guard', 38, 20, null, { face: PI }],
      // basement
      [0, 'rifle', 12, 11.4, [[12, 11.4], [36, 11.4], [36, 12], [6, 12]], { light: 1 }],
      [0, 'guard', 10, 7, [[13, 7], [13, 5], [10, 5], [10, 7]], { name: 'RECORDS ORDERLY', fixedDuty: true, face: 0 }],
      [0, 'striker', 14, 7, null, { name: 'ARCHIVE WATCH', fixedDuty: true, face: -PI / 2 }],
      [0, 'guard', 20.6, 8.6, null, { face: -PI / 2, smoke: 1 }],
      [0, 'guard', 35, 6, [[35, 6], [31, 8], [37, 8.6]], {}],
      [0, 'rifle', 28, 15, null, { face: PI }],
    ],
    story: {
      pre: [
        { who: 'JUNO', text: 'Halden Clinic. Private, discreet, and owned by the Table.' },
        { who: 'JUNO', text: 'The Surgeon keeps a list. Everyone he fixed. Everyone he did not.' },
        { who: 'WRAITH', text: 'He stitched me up twice. He will know my face.' },
        { who: 'JUNO', text: 'Then do not let him see it until it is too late.' },
        { who: 'JUNO', text: 'Night staff are clean. Leave them breathing.' },
      ],
      post: [
        { who: 'JUNO', text: 'Forty names on the list. Six of them were yours, once.' },
        { who: 'WRAITH', text: 'Read me the ones still alive.' },
        { who: 'JUNO', text: 'One name appears every month. Cassius Vane. Regular checkups.' },
      ],
      radio: [
        { at: 'start', who: 'JUNO', text: 'Records are in the basement. Two stairs: lobby, or the bay side.' },
        { at: 'obj:list', who: 'JUNO', text: 'Got the list. Theatre is upstairs, east end. He is waiting.' },
        { at: 'obj:surgeon', who: 'JUNO', text: 'Flatline. Ambulance bay, before anyone calls it in.' },
        { at: 'alarm', who: 'JUNO', text: 'That is the panic line. Staff will run. Let them.' },
        { at: 'combat', who: 'JUNO', text: 'Curtains hide you. They stop nothing.' },
        { at: 'exfil', who: 'JUNO', text: 'First, do no harm. You were never a doctor.' },
      ],
    },
  };
})();
