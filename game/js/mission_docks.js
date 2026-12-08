// Contract 2: "Dead Freight" - Pier 9 freight terminal, warehouse boss
'use strict';
(function () {
  const W = 56, H = 38, T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T });
  const g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill(' '));
  const fill = (x0, y0, x1, y1, ch) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; };
  const rect = (x0, y0, x1, y1, ch) => { for (let x = x0; x <= x1; x++) { g[y0][x] = ch; g[y1][x] = ch; } for (let y = y0; y <= y1; y++) { g[y][x0] = ch; g[y][x1] = ch; } };
  const s = (x, y, ch) => { g[y][x] = ch; };
  fill(2, 2, 53, 35, 'a'); rect(2, 2, 53, 35, '#');                                   // yard + perimeter wall
  // container stacks (tall, block sight)
  for (const [a, b, d, e] of [[6, 6, 7, 11], [10, 6, 11, 11], [14, 8, 15, 13], [6, 16, 11, 17], [14, 18, 15, 23], [6, 22, 7, 27], [10, 24, 11, 29], [16, 28, 21, 29], [26, 30, 31, 31], [36, 28, 37, 33], [42, 30, 47, 31]]) fill(a, b, d, e, '#');
  const CONT = [[6, 6, 7, 11], [10, 6, 11, 11], [14, 8, 15, 13], [6, 16, 11, 17], [14, 18, 15, 23], [6, 22, 7, 27], [10, 24, 11, 29], [16, 28, 21, 29], [26, 30, 31, 31], [36, 28, 37, 33], [42, 30, 47, 31]];
  // yard low cover
  for (const [a, b, d] of [[4, 5, 20], [17, 18, 15], [12, 13, 32], [22, 23, 33], [32, 33, 28], [40, 40, 33], [50, 50, 28], [18, 19, 9]]) fill(a, d, b, d, '=');
  // warehouse shell
  fill(22, 6, 50, 26, '.'); rect(22, 6, 50, 26, '#');
  s(22, 12, 'D'); s(22, 21, 'D'); s(34, 26, 'D'); s(35, 26, 'D'); s(40, 6, 'D');
  // office NE
  fill(43, 7, 49, 12, 'w'); fill(42, 7, 42, 13, '#'); fill(42, 13, 49, 13, '#'); s(42, 10, 'D'); s(46, 13, 'D'); fill(46, 8, 48, 8, '=');
  // Dispatch washroom and access aisle beside the manifest office.
  fill(44, 7, 44, 8, '#'); s(43, 9, 'D'); s(43, 7, '=');
  // A freight clerk can reach dispatch from the east apron without crossing the loading bay.
  s(50, 15, 'D'); s(50, 10, 'D');
  // A tall filing rack breaks the office sightline. Leave its north end open beside the safe.
  fill(48, 10, 48, 11, '#'); s(47, 10, '#');
  // storage aisles
  fill(26, 8, 26, 12, '#'); fill(30, 9, 30, 13, '#'); fill(34, 8, 34, 12, '#'); fill(38, 9, 38, 13, '#');
  fill(24, 15, 27, 15, '='); fill(31, 15, 33, 15, '=');
  // loading bay: pillars and cover
  for (const [x, y] of [[28, 19], [28, 23], [36, 18], [42, 22], [46, 18]]) s(x, y, '#');
  fill(31, 21, 32, 21, '='); fill(38, 24, 39, 24, '='); fill(44, 16, 45, 16, '='); fill(24, 24, 25, 24, '='); fill(47, 24, 48, 24, '=');
  HP.missions = HP.missions || {};
  HP.missions.docks = {
    id: 'docks', name: 'DEAD FREIGHT', act: 'ACT I',
    brief: 'Pier 9 moves the syndicate\'s guns. Take the shipping manifest from the warehouse office, then put down the man who runs the pier: Kessler. The dispatch officer walks out to inspect the bay. Slip in behind him or take the receiving doors on the east apron. Marksmen watch the yard.',
    intro: 'Insertion: by water. 03:40 AM. Pier 9.',
    rain: 1, ambient: [0.2, 0.25, 0.28], outMul: [1.25], visAdd: [.06], base: ['#1a222d'], levelNames: ['PIER 9'],
    levels: [g.map(a => a.join(''))],
    start: { level: 0, ...c(4, 33), ang: -Math.PI / 2 },
    floors: { 0: ['wood', 'concrete', 'marble', 'carpet', 'roof'] },
    links: [], anchors: [],
    lights: [
      [0, 9, 13, 6, '#cfe3ff', .8, 1], [0, 18, 25, 6, '#cfe3ff', .75, 1], [0, 30, 4, 5, '#cfe3ff', .6, 1, 1], [0, 40, 29, 6, '#cfe3ff', .8, 1], [0, 51.5, 18, 4, '#ffa040', .6, 1], [0, 13, 4, 4, '#ffa040', .5, 1], [0, 26, 33.5, 4, '#ffa040', .5, 1],
      [0, 28, 10, 4.5, '#ffb35c', .8, 1], [0, 36, 10, 4.5, '#ffb35c', .8, 1, 1], [0, 30, 20, 6, '#ffcf8a', .9, 1], [0, 40, 20, 6, '#ffcf8a', .9, 1], [0, 47, 21, 4, '#ff7a3d', .7, 1], [0, 24, 18, 3.5, '#ffb35c', .6, 1],
      [0, 46, 10, 4, '#ffe6c0', .9, 1],
    ],
    art: 'c_docks',
    props: [
      ...CONT.map((q, i) => [0, 'container_' + 'abcab'[i % 5], q[0], q[1], q[2] - q[0] + 1, q[3] - q[1] + 1, 0]),
      [0, 'crates', 4, 20, 2, 1, 0], [0, 'boxes', 17, 15, 1, 1, 0], [0, 'boxes', 18, 15, 1, 1, 0], [0, 'crates', 12, 32, 2, 1, 0], [0, 'crates', 22, 33, 2, 1, 0], [0, 'crates', 32, 28, 2, 1, 0],
      [0, 'toolbox', 40, 33, 1, 1, 0], [0, 'generator', 50, 28, 1, 1, 0], [0, 'crates', 18, 9, 2, 1, 0],
      [0, 'crates', 24, 15, 2, 1, 0], [0, 'crates', 26, 15, 2, 1, 0], [0, 'boxes', 31, 15, 1, 1, 0], [0, 'crates', 32, 15, 2, 1, 0], [0, 'crates', 31, 21, 2, 1, 0], [0, 'crates', 38, 24, 2, 1, 0],
      [0, 'crates', 44, 16, 2, 1, 0], [0, 'boxes', 24, 24, 1, 1, 0], [0, 'boxes', 25, 24, 1, 1, 0], [0, 'crates', 47, 24, 2, 1, 0], [0, 'desk', 46, 8, 3, 1, 0], [0, 'bookshelf', 48, 10, 1, 2, 0], [0, 'boxes', 47, 10, 1, 1, 0],
    ],
    decor: [],
    objectives: [
      { id: 'manifest', text: 'Take the shipping manifest', level: 0, x: 47.5 * T, y: 9.7 * T, kind: 'pickup', label: 'MANIFEST' },
      { id: 'kessler', text: 'Eliminate Kessler', level: 0, ...c(39, 20), kind: 'kill' },
      { id: 'exfil', text: 'Exfil at the water', level: 0, ...c(4, 33), kind: 'zone', r: 2 * T, after: 'kessler' },
    ],
    bonus: [{ id: 'ghost', text: 'Never be spotted' }, { id: 'nokill', text: 'No alarms raised' }],
    // night shift: a stevedore stacking in the lit south-east corner of the bay, a truck driver waiting on the apron
    civs: [[0, 46.5 * T, 22.5 * T, 'idle', Math.PI / 2], [0, 38.5 * T, 28.5 * T, 'idle', -Math.PI / 2]],
    civExit: [{ level: 0, ...c(51.5, 30) }],
    intel: {
      rooms: [
        { name: 'NORTH QUAY', level: 0, x: 30, y: 4 }, { name: 'CONTAINER YARD', level: 0, x: 8, y: 14 }, { name: 'FUEL STORE', level: 0, x: 17, y: 18 }, { name: 'WATERFRONT', level: 0, x: 8, y: 33.5 },
        { name: 'STORAGE AISLES', level: 0, x: 31, y: 10.5 }, { name: 'WASHROOM', level: 0, x: 43.5, y: 6.2 }, { name: 'DISPATCH OFFICE', level: 0, x: 46.5, y: 11 }, { name: 'LOADING BAY', level: 0, x: 34, y: 19.5 },
        { name: 'DISPATCH RECEIVING', level: 0, x: 51.5, y: 14 }, { name: 'TRUCK APRON', level: 0, x: 40, y: 27.1 }, { name: 'YARD GATE', level: 0, x: 49, y: 31.5 },
      ],
    },
    power: [{ level: 0, x: 30.5 * T, y: 7.14 * T, sx: 30.5 * T, sy: 8.3 * T, fix: 1 }, { level: 0, x: 10.5 * T, y: 3.14 * T, sx: 10.5 * T, sy: 4.3 * T }],
    emergency: [[0, 34.5, 25.3, 3], [0, 23.4, 12, 2.6], [0, 40, 7.4, 2.6], [0, 45, 14.4, 2.6], [0, 30, 16, 3]],
    generator: { level: 0, x: 24.5 * T, y: 5.4 * T },
    cameras: [[0, 21.5, 16.5, Math.PI, .7], [0, 47.4, 14.6, Math.PI, .55], [0, 33, 27.5, Math.PI / 2, .75], [0, 41.5, 7.5, .75, .4]],
    lasers: [[0, 45.2, 7, 45.2, 13, 4.4], [0, 31, 25.5, 35, 25.5, 0]],
    alarms: [{ level: 0, ...c(41, 7.2) }, { level: 0, ...c(23.2, 17) }],
    reinforce: { level: 0, ...c(51.5, 30), squad: ['rifle', 'shield', 'striker', 'striker', 'officer'], banner: ['GATE', 'Kill squad has arrived'] },
    bossAdds: [c(40, 7.6), c(23.6, 21)],
    pickups: [['medkit', 0, 24, 8], ['ammo', 0, 36, 7.4], ['util', 0, 45.5, 9.5, 'flash'], ['util', 0, 13, 21, 'smoke'], ['util', 0, 48, 25, 'frag'], ['medkit', 0, 48, 15], ['ammo', 0, 29, 25], ['medkit', 0, 23.5, 25], ['weapon', 0, 49, 11, ['dmr', 2]], ['weapon', 0, 20, 33, ['pdw', 1]], ['ammo', 0, 8, 20]],
    enemies: [
      [0, 'sniper', 4, 4, null, { face: Math.PI / 2 }],
      [0, 'sniper', 52, 34, null, { face: Math.PI }],
      [0, 'rifle', 9, 14, [[9, 14], [12.5, 14], [12.5, 21], [9, 20]], { light: 1 }],
      [0, 'guard', 17, 31, [[14, 31], [24, 31.6], [34, 34], [24, 34]], {}],
      [0, 'guard', 20, 4, [[20, 4], [36, 4], [48, 4]], { light: 1 }],
      [0, 'rifle', 51.5, 10, [[51.5, 10], [51.5, 24]], {}],
      [0, 'guard', 19, 19, null, { face: Math.PI, smoke: 1 }],
      [0, 'guard', 28, 8, [[28, 8], [28, 12], [32, 13.4], [32, 8], [36, 7.4], [36, 12]], {}],
      [0, 'rifle', 24, 10, null, { face: 0 }],
      [0, 'shield', 41, 10, null, { face: Math.PI }],
      [0, 'officer', 45, 9.6, [[45, 9.6], [46, 11], [46, 14], [43, 14], [46, 14], [46, 11]], { face: Math.PI / 2, fixedDuty: true, keep: true }],
      [0, 'striker', 30, 24, null, { face: 0 }],
      [0, 'heavy', 34, 24, null, { face: Math.PI / 2 }],
      [0, 'rifle', 26, 21, [[26, 21], [26, 17], [34, 17], [34, 22]], {}],
      [0, 'guard', 44, 20, [[44, 20], [48, 20], [48, 17.4], [44, 18]], {}],
      [0, 'boss', 39, 20, null, { face: Math.PI, name: 'KESSLER', tag: 'kessler', hp: .85 }],
    ],
  };
  // ---- raid on the same pier: hold the loading bay against six waves ----
  const D = HP.missions.docks;
  HP.missions.raid = Object.assign({}, D, {
    id: 'raid', name: 'LOCKDOWN', act: 'RAID',
    brief: 'The pier is sealed with you inside. Six waves come through the doors, each harder than the last, and the Warden comes with the sixth. Supplies drop in the bay between waves. Later waves drop better weapons.',
    intro: 'Pier 9 warehouse. Doors locked. They are coming.',
    start: { level: 0, ...c(36, 21), ang: Math.PI },
    objectives: [{ id: 'waves', text: 'Survive the lockdown', level: 0, ...c(36, 20), kind: 'raid' }, { id: 'exfil', text: 'Exfil at the water', level: 0, ...c(4, 33), kind: 'zone', r: 2 * T, after: 'waves' }],
    bonus: [], alarms: [], cameras: [], lasers: [], generator: null, enemies: [], civs: [], bossAdds: [c(40, 7.6), c(23.6, 21)],
    reinforce: { level: 0, ...c(51.5, 30), squad: ['guard', 'rifle', 'striker', 'shield', 'heavy', 'officer', 'boss'] },
    pickups: [['medkit', 0, 48, 15], ['ammo', 0, 29, 25], ['util', 0, 44, 8, 'flash'], ['util', 0, 48, 25, 'frag'], ['ammo', 0, 36, 7.4], ['weapon', 0, 33, 20, ['smg', 1]]],
    raid: { gap: 9, supply: c(36, 20), spawns: [c(20, 12), c(20, 21), c(34.5, 28.5), c(40, 4)],
      waves: [['guard', 'guard', 'rifle'], ['rifle', 'rifle', 'striker', 'guard'], ['shield', 'striker', 'striker', 'rifle'], ['heavy', 'rifle', 'rifle', 'officer', 'guard'], ['striker', 'striker', 'striker', 'shield', 'rifle', 'officer'], ['boss', 'rifle', 'rifle']] },
  });
})();
