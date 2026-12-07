// Contract "Last Train": an abandoned metro line, the Table's courier and a train that leaves in five minutes.
// Also registers the extra floor tiles the metro / clinic / casino / yacht maps share (this file loads first of the four).
'use strict';
(function () {
  const T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), PI = Math.PI;
  // ---- shared tiles: new floors, and a curtain that hides you without stopping a bullet ----
  const TL = HP.TILE, add = (ch, o) => { if (!TL[ch]) TL[ch] = o; };
  add('l', { name: 'lino', floor: 'lino' }); add('c', { name: 'casino carpet', floor: 'felt' }); add('k', { name: 'deck', floor: 'teak', outside: 1 });
  add('x', { name: 'ballast', floor: 'gravel' }); add('e', { name: 'plate', floor: 'metal' }); add('u', { name: 'curtain', solid: 1, sight: 1, curtain: 1 });
  HP.FLOORS = (HP.FLOORS || []).concat(['lino', 'felt', 'teak', 'gravel', 'metal'].filter(n => (HP.FLOORS || []).indexOf(n) < 0));
  if (HP.SURF) Object.assign(HP.SURF, { lino: 1.15, felt: .5, teak: .95, gravel: 1.4, metal: 1.3 });
  HP.mapKit = (W, H, bg) => { const g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill(bg || ' '));
    const b = { g, fill(x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; return b; }, rect(x0, y0, x1, y1, ch) { for (let x = x0; x <= x1; x++) { g[y0][x] = ch; g[y1][x] = ch; } for (let y = y0; y <= y1; y++) { g[y][x0] = ch; g[y][x1] = ch; } return b; },
      h(x0, x1, y, ch) { for (let x = x0; x <= x1; x++) g[y][x] = ch; return b; }, v(x, y0, y1, ch) { for (let y = y0; y <= y1; y++) g[y][x] = ch; return b; }, s(x, y, ch) { g[y][x] = ch; return b; },
      room(x0, y0, x1, y1, ch) { b.fill(x0, y0, x1, y1, ch); return b.rect(x0 - 1, y0 - 1, x1 + 1, y1 + 1, '#'); }, rows() { return g.map(a => a.join('')); } }; return b; };
  const mk = HP.mapKit;

  // ================= level 0: the platforms =================
  const b = mk(60, 33);
  b.fill(2, 2, 57, 30, '#');
  b.fill(3, 12, 56, 20, 'x');                                                           // both track beds, tunnel to tunnel
  b.fill(10, 8, 51, 11, 't').fill(10, 21, 51, 24, 't');                                  // platform A (lit), platform B (dead)
  // north service band: stairs, crew room, relay room, store, signal room
  b.fill(10, 3, 14, 6, '.').h(11, 13, 7, 't').s(11, 6, 'S').s(12, 6, 'S');
  b.fill(16, 3, 23, 6, '.').s(19, 7, 'D');
  b.fill(25, 3, 33, 6, 'e').s(24, 5, 'D');
  b.fill(35, 3, 42, 6, '.').s(34, 4, 'D').s(38, 7, 'D');
  b.fill(44, 3, 55, 6, 'l').s(43, 5, 'D').s(46, 7, 'D').h(49, 51, 7, 'g');
  // The tiled passage at the west end of Platform A opens into the public toilets.
  b.fill(3, 3, 8, 7, 't').s(6, 8, 'D').fill(5, 9, 9, 10, 't');
  b.v(5, 3, 4, '#').h(3, 8, 5, '#').s(4, 5, 'D').s(7, 5, 'D');
  b.s(4, 3, '=').s(7, 3, '=').s(3, 6, '=').s(8, 6, '=');
  // south band: flooded pump room, the old concourse, the maintenance stairwell
  b.fill(12, 26, 26, 29, '.').fill(14, 28, 22, 29, '~').s(18, 25, 'D');
  b.fill(28, 26, 45, 29, 't').s(36, 25, 'D').s(27, 27, 'D').v(37, 27, 29, '#').s(37, 26, 'D');
  b.fill(47, 26, 55, 29, '.').s(49, 25, 'D').s(53, 26, 'S').s(54, 26, 'S').s(46, 28, 'D');
  // the train: three cars on track 1, doors to platform A, one emergency door to the dark side
  const CARS = [14, 26, 38];
  for (const s of CARS) {
    for (let x = s; x <= s + 12; x++) { const k = (x - s) % 3 === 0; b.s(x, 12, k ? '#' : 'g').s(x, 16, k ? '#' : 'g'); }
    b.fill(s + 1, 13, s + 11, 15, 'e').v(s, 13, 15, '#').v(s + 12, 13, 15, '#').s(s + 4, 12, 'D').s(s + 8, 12, 'D');
    b.h(s + 1, s + 2, 13, '=').h(s + 5, s + 6, 13, '=').h(s + 10, s + 11, 13, '=').h(s + 1, s + 2, 15, '=').h(s + 5, s + 6, 15, '=').h(s + 9, s + 10, 15, '=');
  }
  b.s(14, 14, 'D').s(26, 14, 'D').s(38, 14, 'D').s(50, 14, 'D').s(32, 16, 'D');
  b.h(43, 44, 13, 'e').h(43, 44, 15, 'e');                                               // the courier's car has had seats pulled
  // platform furniture
  for (const x of [17, 23, 29, 35, 41, 47]) b.s(x, 10, '#');                             // platform A columns
  for (const x of [14, 20, 26, 32, 38, 44, 50]) b.s(x, 22, '#');                         // platform B columns
  b.h(21, 22, 8, '=').h(27, 28, 8, '=').h(40, 41, 8, '=').s(31, 8, '=').s(32, 8, '=').h(25, 26, 11, '=').h(44, 45, 10, '=');
  b.h(16, 17, 24, '=').h(23, 24, 23, '=').h(29, 30, 24, '=').h(41, 42, 24, '=').h(34, 35, 21, '=').s(47, 23, '=');
  // rooms
  b.h(17, 18, 5, '=').s(23, 3, '=');                                                     // crew table, locker
  b.fill(27, 4, 28, 5, '=').s(32, 3, '=').s(31, 6, '=');                                 // relay cabinets
  b.h(36, 37, 5, '=').s(41, 3, '=').s(40, 6, '=');                                       // store crates
  b.h(46, 48, 3, '=').h(51, 53, 3, '=').h(52, 53, 5, '=');                               // signal desks
  b.h(30, 31, 28, '=').h(33, 34, 26, '=').s(41, 28, '=').s(42, 28, '=').h(39, 40, 26, '=').s(44, 26, '=').s(45, 26, '=');   // concourse kiosks and lockers
  b.h(50, 51, 28, '=').s(24, 26, '=').s(13, 26, '=');
  // tunnel clutter: something to stand behind in the dark
  b.s(6, 13, '=').s(7, 13, '=').s(5, 19, '=').h(53, 54, 19, '=').s(55, 15, '=').h(22, 23, 18, '=').h(40, 41, 19, '=').s(11, 15, '=').s(12, 15, '=');

  // ================= level 1: street and ticket hall =================
  const s = mk(59, 30);
  s.fill(2, 2, 41, 27, 'a').rect(2, 2, 41, 27, '#');
  s.fill(8, 5, 36, 19, '#');
  s.fill(9, 6, 24, 12, 't').fill(9, 13, 28, 18, 't');                                    // ticket hall
  s.fill(26, 6, 35, 12, 'w').s(25, 9, 'D');                                              // station office
  s.fill(30, 14, 35, 18, '.').s(36, 16, 'D').s(32, 13, 'D');                                         // maintenance hut opens onto the service alley
  s.s(17, 19, 'D').s(18, 19, 'D').h(13, 15, 19, 'g').h(20, 22, 19, 'g');                 // front doors, glass frontage
  s.s(11, 6, 'S').s(12, 6, 'S');                                                         // main stairs down
  s.h(9, 24, 11, '=').s(12, 11, 't').s(16, 11, 't').s(20, 11, 't').s(24, 11, 't');       // turnstile line, four gates
  s.h(9, 13, 13, '#').v(13, 13, 17, '#').s(13, 15, 'g').s(13, 16, 'g').s(13, 18, 'D').fill(9, 14, 12, 18, 'w');   // ticket booth
  s.v(28, 14, 16, '=').h(21, 22, 15, '=').h(16, 17, 16, '=').h(10, 11, 8, '=').s(23, 7, '=').s(14, 7, '=');       // machines, benches
  s.h(28, 30, 7, '=').h(32, 33, 10, '=').s(35, 11, '=').s(27, 12, '=');                  // office desk, table, cabinets
  s.s(35, 18, '=').s(30, 17, '=');
  s.fill(10, 23, 11, 24, '=').h(22, 23, 22, '=').h(30, 31, 25, '=').v(39, 9, 10, '=').v(38, 21, 22, '=').h(4, 5, 12, '=').h(20, 21, 3, '=').s(5, 20, '=').s(39, 4, '=');   // van, crates, dumpsters

  // Across the alley from the hut, a staff-only corridor serves the mess,
  // electrical plant and the east stair down to the dark platform.
  s.room(42, 9, 48, 13, 'w').room(50, 9, 55, 13, 'e');
  s.room(42, 15, 55, 17, 'l').s(41, 16, 'D').s(45, 14, 'D').s(53, 14, 'D');
  s.room(51, 19, 55, 28, '.').h(52, 54, 18, '.').s(53, 26, 'S').s(54, 26, 'S');
  s.h(43, 44, 9, '=').h(44, 45, 11, '=').h(44, 45, 12, '=');
  s.h(51, 53, 9, '=').fill(50, 11, 51, 12, '=').s(55, 12, '=');

  HP.missions.metro = {
    id: 'metro', name: 'LAST TRAIN', act: 'ACT I', type: 'INTERCEPT', par: 480, art: 'c_docks', noSeal: true,
    brief: 'Line 6 closed nine years ago. The Table still runs one train on it. Tonight it carries a courier and a case out of the city, and it leaves in five minutes. Throw the signal to red from the signal room and the train stays where it is. Take the case from the front car. Walk out through the west tunnel. The platform is lit. The tunnels are not.',
    intro: 'Calder Street station. 02:14 AM. Departure in five minutes.',
    rain: 0, ambient: [0.12, 0.13, 0.17], outMul: [.75, 1.5], visAdd: [.03, .05], base: ['#07090c', '#141a24'], levelNames: ['PLATFORMS', 'STREET'], grade: 'rgba(40,90,110,.15)',
    levels: [b.rows(), s.rows()], start: { level: 1, ...c(5, 25), ang: 0 }, floors: { 0: ['tile', 'gravel', 'metal', 'concrete', 'lino'], 1: ['asphalt', 'tile', 'wood', 'concrete', 'lino', 'metal'] },
    links: [
      { type: 'stairs', a: { level: 1, x: 12 * T, y: 6.5 * T }, b: { level: 0, x: 12 * T, y: 6.5 * T } },
      { type: 'stairs', a: { level: 1, x: 54 * T, y: 26.5 * T }, b: { level: 0, x: 54 * T, y: 26.5 * T } },
    ],
    anchors: [],
    startTimer: { t: 360, text: 'DEPARTURE', fail: 'The train left on time. The case went with it.', until: 'signal' },
    lights: [
      // platform A: tube lights down the whole length, one dying
      [0, 13, 9.5, 5, '#dfeaff', .85, 1], [0, 20, 9.5, 5, '#dfeaff', .85, 1], [0, 26, 9.5, 5, '#dfeaff', .8, 1, 1], [0, 32, 9.5, 5, '#dfeaff', .85, 1], [0, 38, 9.5, 5, '#dfeaff', .85, 1], [0, 44, 9.5, 5, '#dfeaff', .85, 1], [0, 50, 9.5, 4.5, '#dfeaff', .8, 1],
      // the train: car one is dark, the others are lit
      [0, 21, 14.5, 3, '#ffd9a0', .5, 1, 1], [0, 30, 14.5, 3.5, '#ffe9c4', .8, 1], [0, 35, 14.5, 3.5, '#ffe9c4', .8, 1], [0, 42, 14.5, 3.5, '#ffe9c4', .85, 1], [0, 47, 14.5, 3.5, '#ffe9c4', .85, 1],
      // rooms
      [0, 12.5, 5, 3.5, '#ffb35c', .7, 1], [0, 20, 4.6, 4, '#ffcf8a', .75, 1], [0, 29.5, 5.5, 3.5, '#ff9a4a', .5, 1, 1], [0, 49.5, 4.6, 5, '#9fe0c0', .85, 1], [0, 54, 5, 3, '#ffb35c', .6, 1],
      // platform B and the tunnels: one tube that will not die, two signal lamps, the stairwell
      [0, 31, 22.6, 4.5, '#cfe3ff', .55, 1, 1], [0, 55.5, 13, 3, '#ff3020', .65, 0], [0, 4, 13, 2.6, '#30ff70', .4, 0], [0, 53.5, 27.5, 3.2, '#ff5a40', .5, 1], [0, 33, 27.5, 3, '#ffb35c', .35, 1, 1],
      [0, 6, 6, 3, '#d3dedb', .55, 1],
      [1, 45.5, 11.5, 4, '#ffd49a', .65, 1], [1, 53, 11.5, 3, '#94b7ad', .55, 1], [1, 53.5, 24.5, 3, '#ff9a76', .5, 1],
      // street
      [1, 6, 22, 5.5, '#ffa040', .7, 1], [1, 17.5, 21.5, 5, '#ffe6c0', .8, 1], [1, 30, 22, 5.5, '#ffa040', .7, 1], [1, 39, 6, 4, '#ffa040', .45, 1, 1], [1, 12, 3.4, 3.5, '#ffa040', .4, 1],
      [1, 17, 15.5, 6, '#dfeaff', .9, 1], [1, 11, 16, 3, '#ffe6c0', .8, 1], [1, 14, 8, 5, '#dfeaff', .8, 1], [1, 22, 8, 4, '#dfeaff', .7, 1, 1], [1, 30.5, 9, 5, '#ffcf8a', .85, 1], [1, 32.5, 16.5, 3, '#ff9a4a', .45, 1],
    ],
    props: [
      [0, 'toilet', 4, 3, 1, 1, 0], [0, 'toilet', 7, 3, 1, 1, 0],
      [0, 'washbasin', 3, 6, 1, 1, 0], [0, 'washbasin', 8, 6, 1, 1, 0],
      [1, 'cabinet', 43, 9, 2, 1, 0], [1, 'dining', 44, 11, 2, 1, 0], [1, 'seats', 44, 12, 2, 1, PI],
      [1, 'panel', 51, 9, 3, 1, 0], [1, 'hvac', 50, 11, 2, 2, 0], [1, 'toolbox', 55, 12, 1, 1, 0],
      [0, 'seats', 21, 8, 2, 1, 0], [0, 'seats', 27, 8, 2, 1, 0], [0, 'seats', 40, 8, 2, 1, 0], [0, 'tmachine', 31, 8, 1, 1, 0], [0, 'tmachine', 32, 8, 1, 1, 0], [0, 'crates', 25, 11, 2, 1, 0], [0, 'crates', 44, 10, 2, 1, 0],
      [0, 'seats', 16, 24, 2, 1, 0], [0, 'seats', 29, 24, 2, 1, 0], [0, 'seats', 41, 24, 2, 1, 0], [0, 'boxes', 23, 23, 1, 1, 0], [0, 'boxes', 24, 23, 1, 1, 0], [0, 'crates', 34, 21, 2, 1, 0], [0, 'vent', 47, 23, 1, 1, 0],
      ...CARS.flatMap(q => [[q + 1, 13], [q + 5, 13], [q + 10, 13], [q + 1, 15], [q + 5, 15], [q + 9, 15]].filter(([x]) => !(q === 38 && x === q + 5)).map(([x, y]) => [0, 'tseats', x, y, 2, 1, y === 15 ? PI : 0])),
      [0, 'dining', 17, 5, 2, 1, 0], [0, 'cabinet', 23, 3, 1, 1, 0], [0, 'generator', 27, 4, 2, 2, 0], [0, 'cabinet', 32, 3, 1, 1, 0], [0, 'toolbox', 31, 6, 1, 1, 0],
      [0, 'crates', 36, 5, 2, 1, 0], [0, 'boxes', 41, 3, 1, 1, 0], [0, 'boxes', 40, 6, 1, 1, 0], [0, 'panel', 46, 3, 3, 1, 0], [0, 'panel', 51, 3, 3, 1, 0], [0, 'desk', 52, 5, 2, 1, 0],
      [0, 'shelf', 30, 28, 2, 1, 0], [0, 'shelf', 33, 26, 2, 1, 0], [0, 'cabinet', 41, 28, 1, 1, 0], [0, 'cabinet', 42, 28, 1, 1, 0], [0, 'shelf', 39, 26, 2, 1, 0], [0, 'cabinet', 44, 26, 1, 1, 0], [0, 'cabinet', 45, 26, 1, 1, 0],
      [0, 'crates', 50, 28, 2, 1, 0], [0, 'toolbox', 24, 26, 1, 1, 0], [0, 'boxes', 13, 26, 1, 1, 0],
      [0, 'boxes', 6, 13, 1, 1, 0], [0, 'boxes', 7, 13, 1, 1, 0], [0, 'toolbox', 5, 19, 1, 1, 0], [0, 'crates', 53, 19, 2, 1, 0], [0, 'boxes', 55, 15, 1, 1, 0], [0, 'crates', 22, 18, 2, 1, 0], [0, 'crates', 40, 19, 2, 1, 0], [0, 'boxes', 11, 15, 1, 1, 0], [0, 'boxes', 12, 15, 1, 1, 0],
      [1, 'turnstile', 9, 11, 1, 1, 0], [1, 'turnstile', 10, 11, 1, 1, 0], [1, 'turnstile', 11, 11, 1, 1, 0], [1, 'turnstile', 13, 11, 1, 1, 0], [1, 'turnstile', 14, 11, 1, 1, 0], [1, 'turnstile', 15, 11, 1, 1, 0], [1, 'turnstile', 17, 11, 1, 1, 0], [1, 'turnstile', 18, 11, 1, 1, 0], [1, 'turnstile', 19, 11, 1, 1, 0], [1, 'turnstile', 21, 11, 1, 1, 0], [1, 'turnstile', 22, 11, 1, 1, 0], [1, 'turnstile', 23, 11, 1, 1, 0],
      [1, 'tmachine', 28, 14, 1, 1, 0], [1, 'tmachine', 28, 15, 1, 1, 0], [1, 'tmachine', 28, 16, 1, 1, 0], [1, 'seats', 21, 15, 2, 1, 0], [1, 'seats', 16, 16, 2, 1, 0], [1, 'seats', 10, 8, 2, 1, 0], [1, 'cabinet', 23, 7, 1, 1, 0], [1, 'tmachine', 14, 7, 1, 1, 0],
      [1, 'panel', 28, 7, 3, 1, 0], [1, 'dining', 32, 10, 2, 1, 0], [1, 'cabinet', 35, 11, 1, 1, 0], [1, 'cabinet', 27, 12, 1, 1, 0], [1, 'toolbox', 35, 18, 1, 1, 0], [1, 'boxes', 30, 17, 1, 1, 0],
      [1, 'container_b', 10, 23, 2, 2, 0], [1, 'crates', 22, 22, 2, 1, 0], [1, 'crates', 30, 25, 2, 1, 0], [1, 'boxes', 39, 9, 1, 1, 0], [1, 'boxes', 39, 10, 1, 1, 0], [1, 'crates', 38, 21, 1, 2, 0], [1, 'crates', 4, 12, 2, 1, 0], [1, 'crates', 20, 3, 2, 1, 0], [1, 'boxes', 5, 20, 1, 1, 0], [1, 'boxes', 39, 4, 1, 1, 0],
    ],
    decor: [],
    // rails, sleepers, the yellow line, and the water stain under the pump room
    paint(lv, d, T, L) {
      if (lv !== 0) return;
      const track = (y0, y1) => { const ya = y0 * T + 46, yb = y1 * T - 46;
        for (let x = 3 * T; x < 57 * T; x += 26) { if (L.get(Math.floor(x / T), y0) !== 'x' && L.get(Math.floor(x / T), y0 + 1) !== 'x') continue; d.fillStyle = 'rgba(64,46,30,.9)'; d.fillRect(x, ya - 16, 9, yb - ya + 32); }
        for (const y of [ya, yb]) { d.fillStyle = 'rgba(0,0,0,.5)'; d.fillRect(3 * T, y + 2, 54 * T, 5); d.fillStyle = '#8e949c'; d.fillRect(3 * T, y - 3, 54 * T, 5); d.fillStyle = 'rgba(235,240,246,.75)'; d.fillRect(3 * T, y - 2, 54 * T, 1.5); } };
      track(17, 21);
      // track 1 only shows where the train is not standing on it
      d.save(); d.beginPath(); d.rect(3 * T, 12 * T, 11 * T, 5 * T); d.rect(51 * T, 12 * T, 6 * T, 5 * T); d.clip(); track(12, 17); d.restore();
      // Tactile paving and paired boarding gaps follow the actual carriage doors.
      for (const [edge, sign] of [[12 * T, -1], [21 * T, 1]]) {
        const band = edge + (sign < 0 ? -14 : 0);
        for (let x = 10; x <= 51; x++) {
          d.fillStyle = sign < 0 ? '#a18c55' : '#756f50'; d.fillRect(x * T + 1, band, T - 2, 14);
          d.fillStyle = '#554e40';
          for (let dx = 5; dx < T - 2; dx += 8) for (const dy of [3, 9]) d.fillRect(x * T + dx, band + dy, 3, 2.5);
          if (sign < 0 && L.P(x, 12).door) {
            d.fillStyle = '#c6b98d'; d.fillRect(x * T + 2, band - 12, 3, 11); d.fillRect((x + 1) * T - 5, band - 12, 3, 11);
          }
        }
      }
      d.fillStyle = 'rgba(255,255,255,.5)'; d.font = '700 15px sans-serif'; d.textAlign = 'center';
      for (const [x, t] of [[20, 'CAR 1'], [32, 'CAR 2'], [44, 'CAR 3']]) d.fillText(t, x * T + 24, 11.55 * T);
      d.fillStyle = 'rgba(8,14,18,.5)'; d.beginPath(); d.ellipse(18.5 * T, 27.6 * T, 5.5 * T, 1.2 * T, 0, 0, 7); d.fill();
    },
    objectives: [
      { id: 'signal', text: 'Throw the signal to red in the signal room', level: 0, x: 47.5 * T, y: 4.3 * T, kind: 'pickup', label: 'SIGNAL', verb: 'SET RED' },
      { id: 'case', text: 'Take the case from the front car', level: 0, x: 44 * T, y: 13.5 * T, kind: 'pickup', label: 'THE CASE', lock: 1, after: 'signal' },
      { id: 'exfil', text: 'Walk out through the west tunnel', level: 0, ...c(4, 18), kind: 'zone', r: 2 * T, after: 'case' },
    ],
    intel: {
      rooms: [
        { name: 'PUBLIC TOILETS', level: 0, x: 6, y: 6.5 }, { name: 'STAIRS', level: 0, x: 12, y: 5.4 }, { name: 'CREW ROOM', level: 0, x: 19.5, y: 3.6 }, { name: 'RELAY + GENERATOR', level: 0, x: 29, y: 6 }, { name: 'STORE', level: 0, x: 38.5, y: 3.6 }, { name: 'SIGNAL ROOM', level: 0, x: 49.5, y: 5.6 },
        { name: 'PLATFORM A', level: 0, x: 30, y: 9.2 }, { name: 'PLATFORM B', level: 0, x: 30, y: 22.6 }, { name: 'WEST TUNNEL', level: 0, x: 6, y: 16.2 }, { name: 'EAST TUNNEL', level: 0, x: 54, y: 17.2 },
        { name: 'PUMP ROOM', level: 0, x: 18.5, y: 26.6 }, { name: 'OLD CONCOURSE', level: 0, x: 32, y: 27.3 }, { name: 'LEFT LUGGAGE', level: 0, x: 41.5, y: 27.1 }, { name: 'MAINTENANCE STAIRS', level: 0, x: 51, y: 27.3 },
        { name: 'TICKET HALL', level: 1, x: 20, y: 13.4 }, { name: 'TICKET BOOTH', level: 1, x: 10.5, y: 14.2 }, { name: 'STATION OFFICE', level: 1, x: 30.5, y: 8.4 }, { name: 'MAINTENANCE HUT', level: 1, x: 33, y: 16.2 }, { name: 'STAFF ROOM', level: 1, x: 45, y: 11 }, { name: 'PLANT ROOM', level: 1, x: 53, y: 11 }, { name: 'SERVICE STAIRS', level: 1, x: 53, y: 22 }, { name: 'FORECOURT', level: 1, x: 20, y: 21 },
      ],
    },
    bonus: [{ id: 'deaddrop', text: 'Empty the dead-drop locker on the old concourse', level: 0, x: 42 * T, y: 27.6 * T, label: 'DEAD DROP', verb: 'LOOT LOCKER', reward: { gold: 250 } }],
    events: [
      { on: 'obj:signal', banner: ['SIGNAL RED', 'The train is held. His escort is closing in around him.'], rally: 'courier' },
      { on: 'obj:case', banner: ['CASE TAKEN', 'They are sealing the stairs. West tunnel.'], spawn: ['striker', 'rifle'], at: { level: 0, ...c(12, 5) }, to: { level: 0, ...c(10, 18) }, hostile: false },
    ],
    power: [{ level: 0, x: 30.5 * T, y: 3.14 * T, sx: 30.5 * T, sy: 4.3 * T, fix: 1 }, { level: 1, x: 34.5 * T, y: 14.14 * T, sx: 34.5 * T, sy: 15.3 * T },
      { level: 1, x: 53.5 * T, y: 10.14 * T, sx: 53.5 * T, sy: 10.7 * T }],
    emergency: [[0, 12, 6, 2.6], [0, 19, 8.3, 2.6], [0, 38, 8.3, 2.6], [0, 46, 8.3, 2.6], [0, 32, 14.5, 2.4], [0, 44, 14.5, 2.4], [0, 49, 5, 2.6], [1, 12, 7.4, 2.6], [1, 17.5, 18, 2.6]],
    generator: { level: 0, x: 26 * T, y: 6.4 * T },
    cameras: [[0, 47.6, 8.4, PI / 2, .7], [0, 15.6, 8.4, 1.1, .5], [0, 35.6, 3.5, 2.2, .45], [1, 9.6, 6.6, .8, .5], [1, 24.4, 13.6, 2.5, .5]],
    lasers: [[0, 42.4, 3, 42.4, 7, 4.4], [0, 28, 26.5, 36, 26.5, 5]],
    alarms: [{ level: 0, ...c(21.5, 3.2) }, { level: 0, ...c(55.2, 4) }, { level: 1, ...c(35.2, 8) }],
    reinforce: { level: 0, ...c(12, 5.5), squad: ['rifle', 'striker', 'shield', 'guard', 'officer'], banner: ['STAIRS', 'Kill squad has arrived'] },
    pickups: [['medkit', 1, 10.5, 16.5], ['ammo', 1, 34, 7], ['util', 1, 31, 18.5, 'smoke'], ['medkit', 0, 22.5, 5.5], ['ammo', 0, 41.5, 5], ['util', 0, 33, 4, 'flash'], ['weapon', 0, 38, 3.6, ['pdw', 1]], ['ammo', 0, 20, 14.5], ['medkit', 0, 54.5, 6],
      ['util', 0, 25, 27, 'frag'], ['ammo', 0, 44, 28.5], ['medkit', 0, 48, 29], ['weapon', 0, 29, 29, ['shotgun', 2]], ['util', 0, 8, 19.5, 'smoke'], ['ammo', 0, 54, 17.5]],
    enemies: [
      // street
      [1, 'guard', 16, 21, null, { face: PI / 2 }], [1, 'guard', 19.4, 21, null, { face: PI / 2, smoke: 1 }],
      [1, 'rifle', 27, 24, [[27, 24], [8, 24.4], [5, 16], [5, 6], [5, 16], [8, 24.4]], { light: 1 }],
      [1, 'guard', 38.6, 17, null, { face: PI / 2, smoke: 1 }],
      [1, 'guard', 11, 15.6, null, { face: 0 }],
      [1, 'rifle', 20, 9, [[20, 9], [11, 9.4], [11, 7], [22, 7.6]], {}],
      [1, 'guard', 31, 9, null, { face: PI }],
      // platform A
      [0, 'guard', 15, 9, [[15, 9], [30, 9], [30, 10.6], [15, 10.6]], {}],
      [0, 'rifle', 48, 9, [[48, 9], [33, 9], [33, 10.6], [48, 10.6]], {}],
      [0, 'heavy', 43, 10.6, null, { face: -PI / 2 }],
      [0, 'striker', 37, 8.6, null, { face: PI / 2 }],
      // the train
      [0, 'guard', 20, 14, null, { face: 0 }],
      [0, 'rifle', 28, 14, [[28, 14], [36, 14], [40, 14], [36, 14]], {}],
      [0, 'officer', 46, 14, null, { face: PI, name: 'THE COURIER', tag: 'courier', hp: 1.4 }],
      [0, 'shield', 41, 14, null, { face: PI }],
      // rooms
      [0, 'guard', 20.5, 4, null, { face: PI / 2, smoke: 1 }],
      [0, 'guard', 49, 5.4, null, { face: -PI / 2 }],
      [0, 'rifle', 54, 4.6, [[54, 4.6], [45, 5.6], [39, 4], [45, 5.6]], {}],
      // the dark side
      [0, 'rifle', 30, 22, [[30, 22.6], [48, 23], [48, 18.6], [30, 18.6], [12, 18.6], [12, 23]], { light: 1 }],
      [0, 'guard', 52.6, 28, null, { face: PI, smoke: 1 }],
      [0, 'striker', 8, 16, [[8, 16], [8, 19], [4, 18], [4, 14]], { light: 1 }],
    ],
    story: {
      pre: [
        { who: 'JUNO', text: 'Calder Street. Closed nine years. The Table kept one train.' },
        { who: 'JUNO', text: 'A courier, a case, five minutes. Then it is gone for good.' },
        { who: 'WRAITH', text: 'I used to ride that train. I know which car he sits in.' },
        { who: 'JUNO', text: 'Signal room first. Red light holds it. Then take the case.' },
      ],
      post: [
        { who: 'JUNO', text: 'The case is routing codes. Clinics, a casino, a boat.' },
        { who: 'WRAITH', text: 'Then that is the order we visit them in.' },
        { who: 'JUNO', text: 'Vane will have heard by morning. Act two starts loud.' },
      ],
      radio: [
        { at: 'start', who: 'JUNO', text: 'Clock is running. Front doors are watched. The alley is not.' },
        { at: 'obj:signal', who: 'JUNO', text: 'Signal is red. He is not going anywhere. Front car.' },
        { at: 'obj:case', who: 'JUNO', text: 'You have it. West tunnel. Stay off the platform.' },
        { at: 'alarm', who: 'JUNO', text: 'They are awake now. Use the dark side of the train.' },
        { at: 'combat', who: 'JUNO', text: 'Long car, one aisle. Do not stand in it.' },
        { at: 'exfil', who: 'JUNO', text: 'Out. Nine years late, the last train is cancelled.' },
      ],
    },
  };
})();
