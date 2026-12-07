// Contract "House Edge": the Table's casino. A crowd to disappear into out front, cameras and tripwires in the back,
// a vault below. Vault access comes two ways: the pit boss's keycard (m.keyAlt) or the code from the security room.
'use strict';
(function () {
  const T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), PI = Math.PI, mk = HP.mapKit;

  // ================= level 1: the casino floor =================
  const b = mk(60, 40);
  b.fill(2, 2, 57, 37, 'a').rect(2, 2, 57, 37, '#');
  b.fill(6, 6, 50, 31, '#');
  b.fill(7, 13, 37, 30, 'c');                                                                      // gaming floor
  b.fill(7, 7, 15, 11, 't').s(11, 12, 'D').s(6, 9, 'D').s(7, 7, 'S').s(8, 7, 'S');                 // kitchen and bar store, service stairs
  b.fill(17, 7, 27, 11, 'm').h(18, 26, 12, 'g').s(22, 12, '#').s(28, 9, 'D');                      // cashier cage
  b.fill(29, 7, 37, 11, 'r').s(33, 12, 'D').s(38, 9, 'D');                                         // high-limit room
  b.fill(39, 7, 40, 30, '.').s(38, 16, 'D').s(38, 26, 'D');                                        // staff corridor
  b.fill(42, 7, 49, 12, '.').s(41, 10, 'D');                                                       // security room
  b.fill(42, 14, 49, 18, 'w').s(41, 16, 'D');                                                      // pit boss's office
  b.fill(42, 20, 49, 24, 't').s(41, 22, 'D');                                                      // break room
  b.fill(42, 26, 49, 30, '.').s(41, 28, 'D').s(48, 26, 'S').s(49, 26, 'S').s(50, 28, 'D');         // stair lobby, dock door
  b.s(21, 31, 'D').s(22, 31, 'D').h(16, 19, 31, 'g').h(24, 27, 31, 'g');                           // front doors
  b.h(51, 56, 32, '#').s(54, 32, 'a').s(55, 32, 'a');                                              // dock yard wall and gate
  // bar and lounge
  b.v(10, 15, 20, '=').v(7, 15, 20, '=').h(8, 9, 24, '=').h(8, 9, 26, '=').h(8, 9, 28, '=').s(13, 22, '#');
  // slot banks, pillars, tables
  for (const y of [15, 18, 23, 26]) b.h(15, 20, y, '=');
  b.h(8, 13, 30, '=').h(29, 32, 30, '=');
  // public toilets in the south-east corner of the floor, backing onto the staff corridor
  b.fill(35, 28, 37, 30, 't').h(34, 37, 27, '#').v(34, 28, 30, '#').s(34, 29, 'D').s(36, 30, '#').s(37, 28, '=');
  for (const [x, y] of [[22, 17], [22, 25], [35, 17], [35, 25]]) b.s(x, y, '#');
  b.fill(24, 14, 26, 15, '=').fill(30, 14, 32, 15, '=').fill(27, 27, 29, 28, '=');                 // roulette
  for (const [x, y] of [[24, 19], [28, 19], [32, 19], [24, 23], [28, 23], [32, 23]]) b.h(x, x + 1, y, '=');   // cards
  // cage, high-limit room, kitchen
  b.h(18, 21, 11, '=').h(23, 26, 11, '=').h(19, 20, 8, '=').h(24, 25, 8, '=').s(17, 7, '=').s(27, 7, '=');
  b.fill(32, 9, 34, 10, '=').h(30, 31, 7, '=').h(35, 36, 7, '=').s(29, 11, '=').s(37, 11, '=');
  b.h(10, 13, 9, '=').h(13, 15, 7, '=').s(15, 11, '=').s(7, 11, '=');
  // back of house
  b.h(44, 46, 7, '=').h(47, 48, 10, '=').s(42, 12, '=').s(49, 12, '=').s(43, 9, '=');
  b.h(45, 47, 16, '=').s(49, 14, '=').s(42, 18, '=').h(48, 49, 18, '=');
  b.h(44, 45, 22, '=').h(47, 48, 20, '=').s(42, 24, '=').s(49, 24, '=');
  b.h(43, 44, 29, '=').s(46, 27, '=').s(42, 26, '=');
  b.s(40, 13, '=').s(39, 20, '=').s(40, 24, '=').s(39, 30, '=');
  // outside: valet cars, planters, the dock
  b.fill(10, 34, 11, 35, '=').fill(30, 34, 31, 35, '=').h(16, 17, 33, '=').h(26, 27, 33, '=').v(4, 14, 15, '=').v(4, 24, 25, '=').h(12, 13, 4, '=').h(30, 31, 3, '=').h(44, 45, 4, '=');
  b.fill(52, 10, 53, 13, '=').h(55, 56, 18, '=').h(52, 53, 22, '=').s(56, 26, '=').h(52, 53, 30, '=').s(53, 5, '=');

  // ================= level 0: the vault level =================
  const s = mk(40, 24);
  s.fill(2, 2, 37, 21, '#');
  s.fill(4, 10, 36, 11, '.');                                                                      // spine
  s.fill(4, 4, 8, 8, '.').s(6, 9, 'D').s(5, 4, 'S').s(6, 4, 'S');                                  // service stair
  s.fill(11, 4, 20, 8, 'w').s(15, 9, 'D');                                                         // count room
  s.fill(23, 4, 28, 8, '.').s(25, 9, 'D').h(26, 27, 9, 'g');                                       // checkpoint
  s.fill(30, 4, 36, 8, 'e').s(33, 9, 'D');                                                         // plant
  s.fill(4, 13, 10, 19, '.').s(7, 12, 'D');                                                        // dead files
  s.fill(13, 14, 27, 20, 'e').h(12, 28, 13, '#').v(12, 13, 21, '#').v(28, 13, 21, '#');            // the vault
  s.fill(30, 13, 36, 19, '.').s(33, 12, 'D').s(34, 13, 'S').s(35, 13, 'S');                        // stair lobby
  s.fill(12, 5, 13, 6, '=').h(16, 17, 5, '=').h(16, 17, 7, '=').s(20, 4, '=').s(11, 8, '=');       // count tables, cash
  s.h(23, 25, 5, '=').s(28, 4, '=').s(23, 8, '=');
  s.fill(31, 5, 32, 6, '=').s(36, 4, '=').s(35, 8, '=');
  s.h(5, 6, 15, '=').h(8, 9, 17, '=').h(5, 6, 19, '=').s(10, 13, '=');
  s.h(13, 18, 14, '=').h(22, 27, 14, '=').v(13, 16, 19, '=').v(27, 16, 19, '=').h(19, 21, 18, '=').h(15, 16, 20, '=').h(24, 25, 20, '=').h(16, 17, 17, '=').h(23, 24, 17, '=');   // deposit walls, pallets, the table
  s.s(30, 19, '=').s(36, 16, '=').s(31, 16, '=').s(18, 11, '=').s(10, 10, '=').s(29, 10, '=');

  const civs = []; const civ = (x, y, f) => civs.push([1, x * T, y * T, 'idle', f]);
  for (const [x, y, f] of [[23.5, 14.6, 0], [27.6, 15, PI], [25, 16.6, -PI / 2], [26.3, 16.5, -PI / 2], [25, 13.5, PI / 2], [29.5, 15, 0], [33.6, 14.6, PI], [31, 16.6, -PI / 2], [32.2, 16.5, -PI / 2], [31.5, 13.5, PI / 2],
    [26.5, 27.6, 0], [30.6, 28, PI], [28, 26.5, PI / 2], [29, 29.6, -PI / 2], [24.6, 20.6, -PI / 2], [25.6, 20.5, -PI / 2], [28.6, 20.6, -PI / 2], [29.6, 20.5, -PI / 2], [33, 20.6, -PI / 2], [24.6, 24.6, -PI / 2], [25.6, 24.5, -PI / 2], [32.5, 24.6, -PI / 2], [33.5, 24.5, -PI / 2], [29, 24.6, -PI / 2],
    [15.5, 16.5, -PI / 2], [18.5, 16.5, -PI / 2], [17.5, 19.5, -PI / 2], [20.3, 19.5, -PI / 2], [16.5, 24.5, -PI / 2], [19.5, 27.5, -PI / 2], [11.5, 16, PI], [11.5, 18.5, PI]]) civ(x, y, f);

  HP.missions.casino = {
    id: 'casino', name: 'HOUSE EDGE', act: 'ACT II', type: 'HEIST', par: 660, art: 'c_tower', noSeal: true,
    brief: 'The Solace is where the Table washes what it earns. The ledgers that prove it sit in the vault under the floor. You need a way in: the pit boss carries a keycard, and the security room holds the code. Either will do. Open the vault, take the ledgers, leave through the loading dock. Out front it is a full house. Keep the gun down and nobody looks twice. Behind the staff doors it is cameras and tripwires.',
    intro: 'The Solace. 11:20 PM. Full house.',
    rain: 0, ambient: [0.17, 0.14, 0.14], outMul: [.8, 1.25], visAdd: [.03, .05], base: ['#0a0808', '#160f12'], levelNames: ['VAULT LEVEL', 'CASINO FLOOR'], grade: 'rgba(150,70,40,.14)',
    levels: [s.rows(), b.rows()], start: { level: 1, ...c(5, 35), ang: 0 }, floors: { 0: ['concrete', 'wood', 'metal'], 1: ['felt', 'tile', 'marble', 'carpet', 'wood', 'concrete', 'asphalt'] },
    links: [
      { type: 'stairs', a: { level: 1, x: 49 * T, y: 26.5 * T }, b: { level: 0, x: 35 * T, y: 13.5 * T } },
      { type: 'stairs', a: { level: 1, x: 8 * T, y: 7.5 * T }, b: { level: 0, x: 6 * T, y: 4.5 * T } },
    ],
    anchors: [],
    ventPairs: [[0, 7, 14, 34, 8]], // file room to plant, both outside the vault
    guest: { level: 1, zones: [[7, 13, 37, 30], [3, 32, 50, 36], [21, 31, 22, 31]] }, keyAlt: 'access', grants: { access: 'vault' }, gates: [{ obj: 'vault', level: 0, tiles: [[20, 12], [20, 13]], to: 'e' }],
    lights: [
      // the floor: a warm pool over every table, colour off the machines, the bar
      [1, 25.5, 15, 4.5, '#ffd9a0', .9, 1], [1, 31.5, 15, 4.5, '#ffd9a0', .9, 1], [1, 28.5, 27.5, 4.5, '#ffd9a0', .9, 1], [1, 25, 20, 3.2, '#ffe6c0', .8, 1], [1, 29, 20, 3.2, '#ffe6c0', .8, 1], [1, 33, 20, 3.2, '#ffe6c0', .8, 1], [1, 25, 24, 3.2, '#ffe6c0', .8, 1], [1, 29, 24, 3.2, '#ffe6c0', .8, 1], [1, 33, 24, 3.2, '#ffe6c0', .8, 1],
      [1, 17.5, 16.8, 4, '#ff5a90', .7, 1, 0, 1], [1, 17.5, 20, 3.6, '#ffc040', .65, 1, 0, 2], [1, 17.5, 24.6, 4, '#ff5a90', .7, 1, 0, 2], [1, 17.5, 28, 3.6, '#ffc040', .65, 1, 0, 1], [1, 11, 29, 3, '#ffc040', .5, 1], [1, 31.5, 29, 3, '#ff5a90', .5, 1],
      [1, 8.8, 17.5, 4.5, '#ffb35c', .8, 1], [1, 9, 26, 3.5, '#ff7a3d', .5, 1], [1, 21.5, 29.4, 3.5, '#fff0d8', .8, 1],
      // cage, high-limit room, kitchen
      [1, 22, 9, 5, '#fff0d8', .9, 1], [1, 33, 9.5, 4.5, '#ff5a70', .6, 1], [1, 11, 8, 4.5, '#e8f4ff', .85, 1, 1],
      // back of house: strip lights with gaps between them
      [1, 39.9, 9, 3.5, '#dfeaff', .7, 1], [1, 39.9, 18, 3, '#dfeaff', .6, 1, 1], [1, 39.9, 28, 3.5, '#dfeaff', .7, 1], [1, 45.5, 9.5, 4.5, '#7fd6ff', .8, 1], [1, 45.5, 16.5, 4, '#ffcf8a', .8, 1], [1, 45.5, 22, 4, '#e8f4ff', .7, 1, 1], [1, 45, 28, 3.5, '#ffb35c', .6, 1],
      // outside
      [1, 21.5, 33, 5.5, '#ffd9a0', .9, 1], [1, 9, 33.5, 4.5, '#ff5a90', .5, 1], [1, 34, 33.5, 4.5, '#ff5a90', .5, 1], [1, 54, 27, 5, '#cfe3ff', .7, 1], [1, 54, 12, 4.5, '#ffa040', .5, 1, 1], [1, 4.5, 9, 3.5, '#ffa040', .45, 1], [1, 28, 4, 3.5, '#ffa040', .35, 1], [1, 54.5, 34.5, 3.5, '#ffa040', .5, 1],
      // vault level
      [0, 8, 10.5, 3.5, '#dfeaff', .6, 1, 1], [0, 20.5, 10.5, 4.5, '#dfeaff', .85, 1], [0, 33, 10.5, 3.5, '#dfeaff', .6, 1], [0, 15.5, 6, 4.5, '#ffcf8a', .85, 1], [0, 25.5, 6.5, 3.5, '#7fd6ff', .7, 1], [0, 33.5, 6.5, 3.5, '#ff8a3a', .5, 1, 1],
      [0, 20.5, 16.5, 5.5, '#eaf2ff', .9, 0], [0, 6.5, 7, 3, '#ffb35c', .5, 1], [0, 33.5, 16.5, 3.5, '#ffb35c', .6, 1], [0, 7, 16.5, 3, '#cfe3ff', .35, 1, 1],
    ],
    props: [
      [1, 'bar', 10, 15, 1, 3, 0], [1, 'bar', 10, 18, 1, 3, 0], [1, 'shelf', 7, 15, 1, 2, 0], [1, 'shelf', 7, 17, 1, 2, 0], [1, 'shelf', 7, 19, 1, 2, 0], [1, 'sofa', 8, 24, 2, 1, 0], [1, 'coffee', 8, 26, 2, 1, 0], [1, 'sofa', 8, 28, 2, 1, PI],
      ...[15, 18, 23, 26].flatMap(y => [15, 17, 19].map(x => [1, 'slots', x, y, 2, 1, 0])), ...[8, 10, 12, 29, 31].map(x => [1, 'slots', x, 30, 2, 1, PI]), [1, 'cabinet', 37, 28, 1, 1, 0],
      [1, 'roulette', 24, 14, 3, 2, 0], [1, 'roulette', 30, 14, 3, 2, PI], [1, 'roulette', 27, 27, 3, 2, 0],
      ...[[24, 19], [28, 19], [32, 19], [24, 23], [28, 23], [32, 23]].map(([x, y]) => [1, 'cardtable', x, y, 2, 1, 0]),
      [1, 'desk', 18, 11, 2, 1, 0], [1, 'desk', 20, 11, 2, 1, 0], [1, 'desk', 23, 11, 2, 1, 0], [1, 'desk', 25, 11, 2, 1, 0], [1, 'cash', 19, 8, 2, 1, 0], [1, 'cash', 24, 8, 2, 1, 0], [1, 'cabinet', 17, 7, 1, 1, 0], [1, 'cabinet', 27, 7, 1, 1, 0],
      [1, 'roulette', 32, 9, 3, 2, 0], [1, 'sofa', 30, 7, 2, 1, 0], [1, 'sofa', 35, 7, 2, 1, 0], [1, 'bonsai', 29, 11, 1, 1, 0], [1, 'bonsai', 37, 11, 1, 1, 0],
      [1, 'dining', 10, 9, 2, 1, 0], [1, 'dining', 12, 9, 2, 1, 0], [1, 'shelf', 13, 7, 2, 1, 0], [1, 'cabinet', 15, 7, 1, 1, 0], [1, 'crates', 15, 11, 1, 1, 0], [1, 'boxes', 7, 11, 1, 1, 0],
      [1, 'panel', 44, 7, 3, 1, 0], [1, 'desk', 47, 10, 2, 1, 0], [1, 'cabinet', 42, 12, 1, 1, 0], [1, 'cabinet', 49, 12, 1, 1, 0], [1, 'cabinet', 43, 9, 1, 1, 0],
      [1, 'desk', 45, 16, 3, 1, 0], [1, 'bookshelf', 48, 18, 2, 1, 0], [1, 'lampf', 49, 14, 1, 1, 0], [1, 'armchair', 42, 18, 1, 1, 0],
      [1, 'dining', 44, 22, 2, 1, 0], [1, 'sofa', 47, 20, 2, 1, 0], [1, 'tmachine', 42, 24, 1, 1, 0], [1, 'cabinet', 49, 24, 1, 1, 0],
      [1, 'crates', 43, 29, 2, 1, 0], [1, 'boxes', 46, 27, 1, 1, 0], [1, 'cabinet', 42, 26, 1, 1, 0], [1, 'cart', 40, 13, 1, 1, 0], [1, 'boxes', 39, 20, 1, 1, 0], [1, 'cart', 40, 24, 1, 1, 0], [1, 'boxes', 39, 30, 1, 1, 0],
      [1, 'container_b', 10, 34, 2, 2, 0], [1, 'container_c', 30, 34, 2, 2, 0], [1, 'bonsai', 16, 33, 2, 1, 0], [1, 'bonsai', 26, 33, 2, 1, 0], [1, 'crates', 4, 14, 1, 2, 0], [1, 'crates', 4, 24, 1, 2, 0], [1, 'crates', 12, 4, 2, 1, 0], [1, 'crates', 30, 3, 2, 1, 0], [1, 'crates', 44, 4, 2, 1, 0],
      [1, 'container_a', 52, 10, 2, 4, 0], [1, 'crates', 55, 18, 2, 1, 0], [1, 'crates', 52, 22, 2, 1, 0], [1, 'boxes', 56, 26, 1, 1, 0], [1, 'crates', 52, 30, 2, 1, 0], [1, 'boxes', 53, 5, 1, 1, 0],
      [0, 'cash', 12, 5, 2, 2, 0], [0, 'dining', 16, 5, 2, 1, 0], [0, 'dining', 16, 7, 2, 1, 0], [0, 'cabinet', 20, 4, 1, 1, 0], [0, 'cabinet', 11, 8, 1, 1, 0],
      [0, 'panel', 23, 5, 3, 1, 0], [0, 'cabinet', 28, 4, 1, 1, 0], [0, 'cabinet', 23, 8, 1, 1, 0], [0, 'generator', 31, 5, 2, 2, 0], [0, 'tank', 36, 4, 1, 1, 0], [0, 'toolbox', 35, 8, 1, 1, 0],
      [0, 'shelf', 5, 15, 2, 1, 0], [0, 'shelf', 8, 17, 2, 1, 0], [0, 'shelf', 5, 19, 2, 1, 0], [0, 'boxes', 10, 13, 1, 1, 0],
      ...[13, 15, 17, 22, 24, 26].map(x => [0, 'cabinet', x, 14, 2, 1, 0]), [0, 'cabinet', 13, 16, 1, 2, 0], [0, 'cabinet', 13, 18, 1, 2, 0], [0, 'cabinet', 27, 16, 1, 2, 0], [0, 'cabinet', 27, 18, 1, 2, 0],
      [0, 'desk', 19, 18, 3, 1, 0], [0, 'cash', 15, 20, 2, 1, 0], [0, 'cash', 24, 20, 2, 1, 0], [0, 'cash', 16, 17, 2, 1, 0], [0, 'cash', 23, 17, 2, 1, 0],
      [0, 'boxes', 30, 19, 1, 1, 0], [0, 'cabinet', 36, 16, 1, 1, 0], [0, 'crates', 31, 16, 1, 1, 0], [0, 'cart', 18, 11, 1, 1, 0], [0, 'boxes', 10, 10, 1, 1, 0], [0, 'cart', 29, 10, 1, 1, 0],
    ],
    decor: [[1, 'lampf', 12.6, 23.4], [1, 'bonsai', 36.6, 13.6], [1, 'bonsai', 7.6, 13.6]],
    paint(lv, d, T, L) {
      if (lv === 1) {
        // red carpet up to the doors, valet bays, the dock apron
        d.fillStyle = 'rgba(120,16,24,.75)'; d.fillRect(20.4 * T, 31.9 * T, 3.2 * T, 3.6 * T); d.fillStyle = 'rgba(200,160,70,.6)'; d.fillRect(20.4 * T, 31.9 * T, 4, 3.6 * T); d.fillRect(23.6 * T - 4, 31.9 * T, 4, 3.6 * T);
        d.fillStyle = 'rgba(235,225,190,.35)'; for (const x of [8, 9.5, 12.5, 14, 28, 29.5, 32.5, 34]) d.fillRect(x * T, 33.6 * T, 4, 2.6 * T);
        d.save(); d.beginPath(); d.rect(51 * T, 26 * T, 2 * T, 4 * T); d.clip(); d.strokeStyle = 'rgba(225,185,60,.45)'; d.lineWidth = 7; for (let i = -6; i < 12; i++) { d.beginPath(); d.moveTo(51 * T + i * 22, 30 * T); d.lineTo(51 * T + i * 22 + 4 * T, 26 * T); d.stroke(); } d.restore();
        d.fillStyle = 'rgba(235,225,190,.4)'; d.font = '800 26px sans-serif'; d.textAlign = 'center'; d.save(); d.translate(55 * T, 24 * T); d.rotate(-PI / 2); d.fillText('LOADING', 0, 0); d.restore();
        // gold inlay ring in the middle of the floor
        d.strokeStyle = 'rgba(210,170,80,.35)'; d.lineWidth = 5; d.beginPath(); d.arc(28.5 * T, 21.9 * T, 1.1 * T, 0, 7); d.stroke();
        d.fillStyle = 'rgba(235,225,190,.3)'; d.font = '700 14px sans-serif'; d.fillText('STAFF ONLY', 39.9 * T, 12.3 * T);
      } else {
        // hazard box and swing arc at the vault door
        d.save(); d.beginPath(); d.rect(19 * T, 12 * T - 14, 3 * T, 14); d.clip(); d.strokeStyle = 'rgba(225,185,60,.55)'; d.lineWidth = 6; for (let i = -2; i < 16; i++) { d.beginPath(); d.moveTo(18.5 * T + i * 16, 12 * T); d.lineTo(18.5 * T + i * 16 + 20, 12 * T - 20); d.stroke(); } d.restore();
        d.strokeStyle = 'rgba(200,210,220,.3)'; d.lineWidth = 3; d.beginPath(); d.arc(20.5 * T, 14 * T, 1.6 * T, .25, PI - .25); d.stroke();
        d.strokeStyle = 'rgba(200,170,90,.3)'; d.lineWidth = 2; d.strokeRect(14.3 * T, 15.3 * T, 12.4 * T, 4.4 * T);
        d.fillStyle = 'rgba(235,225,190,.4)'; d.font = '700 15px sans-serif'; d.textAlign = 'center'; d.fillText('COUNT', 15.5 * T, 10.4 * T); d.fillText('VAULT', 22.6 * T, 11.9 * T);
      }
    },
    objectives: [
      { id: 'access', text: 'Vault access: the pit boss\'s keycard, or the security room code', level: 1, x: 45.5 * T, y: 8.2 * T, kind: 'pickup', label: 'VAULT CODE', verb: 'COPY CODE' },
      { id: 'vault', text: 'Open the vault', level: 0, x: 20.5 * T, y: 11.8 * T, kind: 'pickup', label: 'VAULT DOOR', verb: 'OPEN', lock: 1, after: 'access' },
      { id: 'ledgers', text: 'Take the ledgers', level: 0, x: 20.5 * T, y: 17.6 * T, kind: 'pickup', label: 'THE LEDGERS', after: 'vault' },
      { id: 'exfil', text: 'Leave through the loading dock', level: 1, ...c(54.5, 34), kind: 'zone', r: 1.8 * T, after: 'ledgers' },
    ],
    bonus: [{ id: 'cashbox', text: 'Clean out the high-roller cashbox in the cashier cage', level: 1, x: 26.4 * T, y: 7.8 * T, label: 'CASHBOX', verb: 'TAKE CASH', reward: { gold: 400 } }],
    events: [
      { on: 'obj:vault', banner: ['VAULT OPEN', 'The ledgers are on the centre table.'] },
      { on: 'obj:ledgers', banner: ['SILENT ALARM', 'The count room has seen the empty table. Loading dock, now.'], spawn: ['shield', 'striker', 'rifle'], at: { level: 1, ...c(21.5, 33) }, to: { level: 1, ...c(45, 28) }, hostile: false },
    ],
    power: [{ level: 0, x: 34.5 * T, y: 4.14 * T, sx: 34.5 * T, sy: 5.3 * T, fix: 1 }, { level: 1, x: 44.5 * T, y: 26.14 * T, sx: 44.5 * T, sy: 27.3 * T }],
    emergency: [[1, 21.5, 29.4, 3], [1, 22, 13.6, 3], [1, 36.5, 21.5, 3], [1, 39.9, 14, 2.6], [1, 39.9, 24, 2.6], [1, 45.5, 14.4, 2.4], [0, 20.5, 11.6, 3], [0, 6, 9.6, 2.4], [0, 33, 11.6, 2.4], [0, 20.5, 20.4, 3]],
    generator: { level: 0, x: 33.6 * T, y: 7.6 * T },
    cameras: [[1, 14.4, 7.6, 2.3, .5], [1, 39.5, 7.5, PI / 2, .45], [1, 40.4, 30.4, -PI / 2, .45], [1, 42.5, 12.4, -.8, .5], [1, 51.3, 25.6, PI / 2 - .3, .6], [1, 17.6, 7.6, .25, .3],
      [0, 4.6, 10.4, .2, .4], [0, 36.4, 11.6, PI + .2, .4], [0, 16.5, 10.2, PI / 2 - .5, .5]],
    lasers: [[1, 39, 12.5, 41, 12.5, 3.8], [1, 39, 19.5, 41, 19.5, 4.6], [1, 39, 25.4, 41, 25.4, 3.2], [1, 42.6, 9, 42.6, 12, 3.6], [0, 12, 10, 12, 12, 3.4], [0, 22.5, 10, 22.5, 12, 4.2], [0, 29.5, 10, 29.5, 12, 3]],
    alarms: [{ level: 1, ...c(36.4, 13.2) }, { level: 1, ...c(48.6, 7.2) }, { level: 1, ...c(39, 22) }, { level: 0, ...c(24, 4.2) }],
    reinforce: { level: 1, ...c(21.5, 33), squad: ['rifle', 'shield', 'striker', 'striker', 'heavy', 'officer'], banner: ['FRONT DOORS', 'Kill squad has arrived'] },
    civs, civExit: [{ level: 1, ...c(21.5, 35) }, { level: 1, ...c(4, 9) }],
    intel: {
      rooms: [
        { name: 'KITCHEN', level: 1, x: 11, y: 9.7 }, { name: 'CASHIER CAGE', level: 1, x: 22, y: 9.4 }, { name: 'HIGH LIMIT', level: 1, x: 33, y: 8.1 }, { name: 'BAR', level: 1, x: 8.5, y: 21.5 }, { name: 'GAMING FLOOR', level: 1, x: 28, y: 21.2 }, { name: 'TOILETS', level: 1, x: 36, y: 28.6 },
        { name: 'SECURITY', level: 1, x: 45.5, y: 8.4 }, { name: 'PIT BOSS', level: 1, x: 45.5, y: 14.6 }, { name: 'BREAK ROOM', level: 1, x: 45.5, y: 21 }, { name: 'STAIR LOBBY', level: 1, x: 45.5, y: 28 }, { name: 'LOADING DOCK', level: 1, x: 53.5, y: 28 }, { name: 'VALET', level: 1, x: 21.5, y: 34.3 },
        { name: 'SERVICE STAIR', level: 0, x: 6, y: 6.3 }, { name: 'COUNT ROOM', level: 0, x: 15.5, y: 6 }, { name: 'CHECKPOINT', level: 0, x: 25.5, y: 6.6 }, { name: 'PLANT ROOM', level: 0, x: 33, y: 7 }, { name: 'DEAD FILES', level: 0, x: 7, y: 16 }, { name: 'VAULT', level: 0, x: 20, y: 15.6 }, { name: 'STAIR LOBBY', level: 0, x: 33, y: 17 },
      ],
    },
    pickups: [['medkit', 1, 9, 10.6], ['ammo', 1, 14, 10.5], ['util', 1, 36.5, 10.4, 'smoke'], ['ammo', 1, 44, 11], ['util', 1, 48.5, 15, 'flash'], ['medkit', 1, 48.5, 22.5], ['weapon', 1, 43, 17.5, ['stiletto', 3]], ['ammo', 1, 47, 29.5], ['util', 1, 55.5, 6, 'frag'], ['medkit', 1, 9, 22], ['ammo', 1, 4, 20],
      ['medkit', 0, 5, 7.5], ['ammo', 0, 19.5, 8], ['util', 0, 27.5, 7.5, 'flash'], ['weapon', 0, 9.5, 14, ['rifle', 2]], ['ammo', 0, 31, 14.5], ['medkit', 0, 35.5, 18.5], ['util', 0, 31, 8, 'smoke']],
    enemies: [
      // out front and around the building
      [1, 'guard', 20, 32, null, { face: PI / 2 }], [1, 'guard', 23.4, 32, null, { face: PI / 2 }],
      [1, 'rifle', 4, 30, [[4, 30], [4, 6], [20, 4.4], [4, 6]], { light: 1 }],
      [1, 'rifle', 54.6, 20, [[54.6, 20], [54.6, 28], [54.6, 8], [48, 4]], { light: 1 }],
      [1, 'guard', 52, 27.6, null, { face: 0, smoke: 1 }],
      // the floor: house security in plain sight, and the pit boss doing his rounds
      [1, 'officer', 28, 17.6, [[28, 17.6], [33.6, 17.6], [33.6, 22], [27, 22], [23, 21.6], [23, 17.6], [33, 13.4]], { name: 'THE PIT BOSS', tag: 'pitboss', hp: 1.3 }],
      [1, 'guard', 21, 17.4, null, { face: 0 }], [1, 'guard', 36, 25.6, null, { face: PI }], [1, 'guard', 14, 21.4, null, { face: 0 }],
      [1, 'guard', 8.6, 17, null, { face: 0 }],
      // cage, high-limit room, kitchen
      [1, 'guard', 22, 9, [[22, 9], [18.6, 9.6], [26, 9.6]], {}],
      [1, 'heavy', 36, 9.6, null, { face: PI }],
      [1, 'guard', 13, 10.6, null, { face: PI, smoke: 1 }],
      // back of house
      [1, 'rifle', 39.4, 10, [[39.4, 10], [39.4, 29], [40, 29], [40, 8]], {}],
      [1, 'shield', 40, 15, null, { face: PI / 2 }],
      [1, 'guard', 45, 8.4, null, { face: -PI / 2 }],
      [1, 'striker', 46, 17.4, null, { face: -PI / 2 }],
      [1, 'guard', 46, 22.6, null, { face: PI, smoke: 1 }],
      [1, 'heavy', 45, 28, null, { face: PI }],
      // vault level
      [0, 'rifle', 8, 10.4, [[8, 10.4], [34, 10.4], [34, 11], [5, 11]], { light: 1 }],
      [0, 'guard', 24.4, 10.4, null, { face: PI }],
      [0, 'guard', 14.6, 7, null, { face: 0 }], [0, 'shield', 15, 8, null, { face: PI / 2 }],
      [0, 'guard', 25, 7, null, { face: PI / 2 }],
      [0, 'rifle', 33, 16, [[33, 16], [35, 18], [31, 18]], {}],
    ],
    story: {
      pre: [
        { who: 'JUNO', text: 'The Solace. Every dirty dollar the Table owns passes through it.' },
        { who: 'JUNO', text: 'Ledgers are in the vault. Paper. They do not trust machines.' },
        { who: 'WRAITH', text: 'Neither do I. Who has the way in?' },
        { who: 'JUNO', text: 'Pit boss wears a keycard. Security room has the code. Pick one.' },
        { who: 'JUNO', text: 'Three hundred witnesses on the floor. Blend. Do not start a stampede.' },
      ],
      post: [
        { who: 'JUNO', text: 'Eleven years of ledgers. The chairman signed every page.' },
        { who: 'WRAITH', text: 'There was a card on the vault floor. Initials C.V.' },
        { who: 'JUNO', text: 'Vane was there before you. He let you take them. Ask why.' },
      ],
      radio: [
        { at: 'start', who: 'JUNO', text: 'Walk in like you belong. Gun stays under the coat.' },
        { at: 'obj:access', who: 'JUNO', text: 'You have access. Vault is one level down. Two stairs.' },
        { at: 'obj:vault', who: 'JUNO', text: 'Door is open. Centre table. Do not touch the cash.' },
        { at: 'obj:ledgers', who: 'JUNO', text: 'They know. Loading dock, east side. Move.' },
        { at: 'alarm', who: 'JUNO', text: 'House lights are up. The crowd is your cover and your problem.' },
        { at: 'combat', who: 'JUNO', text: 'Civilians everywhere. Check your lanes.' },
        { at: 'exfil', who: 'JUNO', text: 'The house always wins. Not tonight.' },
      ],
    },
  };
})();
