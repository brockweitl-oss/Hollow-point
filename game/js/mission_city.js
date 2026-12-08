// Contracts on new ground: "Last Call" (nightclub) and "House of Glass" (hillside villa)
'use strict';
(function () {
  const T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), PI = Math.PI;
  const mk = (W, H) => { const g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill(' '));
    const b = { g, fill(x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; return b; }, rect(x0, y0, x1, y1, ch) { for (let x = x0; x <= x1; x++) { g[y0][x] = ch; g[y1][x] = ch; } for (let y = y0; y <= y1; y++) { g[y][x0] = ch; g[y][x1] = ch; } return b; },
      h(x0, x1, y, ch) { for (let x = x0; x <= x1; x++) g[y][x] = ch; return b; }, v(x, y0, y1, ch) { for (let y = y0; y <= y1; y++) g[y][x] = ch; return b; }, s(x, y, ch) { g[y][x] = ch; return b; }, rows() { return g.map(a => a.join('')); } }; return b; };

  // ================= LAST CALL: the Meridian club =================
  { const b = mk(52, 38);
    b.fill(2, 2, 49, 35, 'a').rect(2, 2, 49, 35, '#');                                   // streets and alleys
    b.fill(5, 6, 42, 30, '.').rect(5, 6, 42, 30, '#');                                   // the building
    b.fill(12, 7, 33, 24, 'w').fill(17, 13, 28, 22, 'd');                                // main hall and dance floor
    b.v(11, 6, 25, '#').v(34, 6, 30, '#').h(5, 34, 25, '#');                             // kitchen wall, VIP wall, hall south wall
    b.fill(6, 7, 10, 24, 't').s(11, 16, 'D').s(5, 10, 'D');                              // kitchen, service door to the west alley
    b.fill(35, 7, 41, 20, 'r').h(34, 42, 21, '#').s(34, 14, 'D').s(34, 17, 'g').s(34, 18, 'g');   // VIP lounge
    // Two entries into VIP. The short partition screens arrivals from the seated party.
    b.s(34, 10, 'D').v(36, 9, 12, '#').v(37, 12, 14, '#');
    b.fill(35, 22, 41, 29, 'w').s(38, 21, 'D').s(42, 26, 'D');                           // office, back door to the east alley
    b.fill(18, 26, 26, 29, 'm').v(17, 25, 30, '#').v(27, 25, 30, '#').s(22, 25, 'D').s(23, 25, 'D').s(22, 30, 'D').s(23, 30, 'D');   // lobby
    b.fill(28, 26, 33, 29, 't').s(27, 27, 'D');                                          // restrooms
    b.fill(6, 26, 16, 29, '.').s(9, 25, 'D').s(17, 28, 'D');                             // storage
    b.s(23, 6, 'D');                                                                     // stage door
    b.h(20, 25, 9, '=');                                                                 // DJ console
    b.v(14, 12, 20, '=');                                                                // bar
    for (const [x, y] of [[16, 12], [29, 12], [16, 23], [29, 23]]) b.s(x, y, '#');       // pillars
    b.v(32, 15, 16, '=').v(32, 20, 21, '=').h(18, 19, 24, '=').h(26, 27, 24, '=');       // booths
    b.h(37, 38, 10, '=').v(40, 15, 16, '=').h(37, 38, 18, '=');                          // VIP sofas and table
    // Short stall partitions keep the restroom entrance and sink aisle open.
    b.v(30, 28, 29, '#').v(32, 28, 29, '#').s(28, 29, '=');
    b.h(37, 39, 27, '=');                                                                // office desk
    b.v(8, 9, 12, '=').v(8, 18, 21, '=');                                                // kitchen counters
    b.h(8, 9, 28, '=').h(13, 14, 27, '=');                                               // storage crates
    b.h(8, 9, 33, '=').h(30, 31, 33, '=').v(46, 10, 11, '=').v(46, 22, 23, '=').h(14, 15, 4, '=').h(34, 35, 4, '=').v(3, 20, 21, '=');   // street and alley cover
    HP.missions.club = {
      id: 'club', name: 'LAST CALL', act: 'ACT II', type: 'MANHUNT', par: 480, art: 'c_tower', noSeal: true,
      brief: 'Anton Rusk launders for the syndicate out of the Meridian club. Find him in the VIP lounge. The floor captain walks the guest line. A striped service door leads behind the lounge screen. If Rusk hears gunfire, he runs for his car in the north alley. Take his keycard and empty the office safe.',
      intro: 'The Meridian. 11:52 PM. Doors closed for a private party.',
      rain: 1, ambient: [0.16, 0.14, 0.2], outMul: [1.3], visAdd: [.05], base: ['#150f1c'], levelNames: ['THE MERIDIAN'], grade: 'rgba(120,40,130,.16)',
      levels: [b.rows()], start: { level: 0, ...c(4, 33), ang: 0 }, floors: { 0: ['wood', 'concrete', 'marble', 'carpet', 'roof'] }, links: [], anchors: [],
      lights: [
        [0, 17.5, 12, 6.5, '#ff3ea5', .8, 1, 0, 1], [0, 28.5, 12, 6.5, '#3ec8ff', .8, 1, 0, 2], [0, 17.5, 22.5, 6, '#3ec8ff', .75, 1, 0, 2], [0, 28.5, 22.5, 6, '#ff3ea5', .75, 1, 0, 1], [0, 23, 17.5, 5, '#b070ff', .6, 1, 0, 3],
        [0, 33.65, 14.45, 2.8, '#ffe0ad', .78, 1], [0, 23, 7.6, 3.5, '#b070ff', .8, 1], [0, 12.6, 16, 3.5, '#ffb35c', .7, 1], [0, 38, 9, 4.5, '#ff5a70', .7, 1], [0, 38, 17.5, 4.5, '#ffb35c', .7, 1], [0, 38, 25.5, 4.5, '#ffe6c0', .85, 1],
        [0, 8, 10, 5, '#e8f4ff', .9, 1], [0, 8, 20, 5, '#e8f4ff', .85, 1, 1], [0, 11, 27.5, 4, '#ffb35c', .5, 1], [0, 22.5, 27.5, 4.5, '#ff3ea5', .7, 1], [0, 31, 27.5, 3.5, '#e8f4ff', .8, 1, 1],
        [0, 10, 33, 6, '#ffa040', .7, 1], [0, 36, 33, 6, '#ffa040', .7, 1], [0, 22.5, 31.6, 3.5, '#ff3ea5', .8, 1], [0, 46, 16, 5, '#cfe3ff', .5, 1, 1], [0, 23.5, 4.4, 3.5, '#ff5a40', .5, 1], [0, 3.5, 12, 3.5, '#cfe3ff', .4, 1, 1], [0, 46, 4, 4, '#ffa040', .55, 1],
      ],
      // Brass queue inlays end at the public door. A striped service mat identifies the quieter entry.
      paint(level, d, tile) {
        if (level !== 0) return;
        d.save();
        d.scale(tile, tile);
        d.fillStyle = '#40313a';
        d.fillRect(31.4, 13.9, 2.6, 1.2);
        d.lineWidth = .045;
        d.strokeStyle = '#b39877';
        for (const y of [14.0, 15.0]) {
          d.beginPath(); d.moveTo(31.45, y); d.lineTo(34, y); d.stroke();
        }
        d.fillStyle = '#373d3e';
        d.fillRect(32.2, 10.08, 1.8, .84);
        d.fillStyle = '#b4afa0';
        for (const x of [33.68, 33.82]) d.fillRect(x, 10.16, .055, .68);
        d.restore();
        d.save();
        d.textBaseline = 'middle'; d.textAlign = 'center';
        d.font = 'bold 15px sans-serif'; d.fillStyle = '#f0d9b0'; d.fillText('VIP', 32.6 * tile, 14.51 * tile);
        d.font = 'bold 12px sans-serif'; d.fillStyle = '#e8e8dd'; d.fillText('STAFF', 32.92 * tile, 10.51 * tile);
        d.restore();
      },
      props: [
        [0, 'clubbar', 14, 12, 1, 3, 0], [0, 'clubbar', 14, 15, 1, 3, 0], [0, 'clubbar', 14, 18, 1, 3, 0], [0, 'djbooth', 20, 9, 3, 1, 0], [0, 'djbooth', 23, 9, 3, 1, 0], [0, 'booth', 32, 15, 1, 2, 0], [0, 'booth', 32, 20, 1, 2, 0], [0, 'booth', 18, 24, 2, 1, PI], [0, 'booth', 26, 24, 2, 1, PI],
        [0, 'booth', 37, 10, 2, 1, 0], [0, 'booth', 40, 15, 1, 2, 0], [0, 'bartable', 37, 18, 2, 1, 0], [0, 'desk', 37, 27, 3, 1, 0], [0, 'crates', 8, 28, 2, 1, 0], [0, 'crates', 13, 27, 2, 1, 0],
        [0, 'crates', 8, 33, 2, 1, 0], [0, 'crates', 30, 33, 2, 1, 0], [0, 'boxes', 46, 10, 1, 1, 0], [0, 'boxes', 46, 11, 1, 1, 0], [0, 'crates', 46, 22, 1, 2, 0], [0, 'crates', 14, 4, 2, 1, 0], [0, 'crates', 34, 4, 2, 1, 0], [0, 'boxes', 3, 20, 1, 1, 0], [0, 'boxes', 3, 21, 1, 1, 0],
      ],
      decor: [[0, 'lampf', 35.6, 7.6], [0, 'bonsai', 19, 26.8], [0, 'bonsai', 26, 26.8], [0, 'sculpture', 41, 22.8]],
      objectives: [
        { id: 'rusk', text: 'Eliminate Anton Rusk', level: 0, ...c(38, 13), kind: 'kill' },
        { id: 'books', text: 'Empty the office safe', level: 0, x: 40.5 * T, y: 28.6 * T, kind: 'pickup', label: 'THE BOOKS', lock: 1, after: 'rusk' },
        { id: 'exfil', text: 'Walk out to the street', level: 0, ...c(46, 33), kind: 'zone', r: 2 * T, after: 'books' },
      ],
      bonus: [],
      events: [
        { on: 'alert', flee: 'rusk', to: c(46, 4), banner: ['RUSK IS RUNNING', 'He is going for the car in the north alley'], fail: 'Rusk reached his car. He will not surface again.' },
        { on: 'obj:rusk', banner: ['RUSK IS DOWN', 'The door staff are coming inside'], spawn: ['striker', 'rifle'], at: { level: 0, ...c(22, 33) }, to: { level: 0, ...c(38, 13) } },
      ],
      power: [{ level: 0, x: 8.5 * T, y: 7.14 * T, sx: 8.5 * T, sy: 8.3 * T, fix: 1 }, { level: 0, x: 12.5 * T, y: 26.14 * T, sx: 12.5 * T, sy: 27.3 * T }],
      emergency: [[0, 22.5, 24.3, 3], [0, 12.5, 8, 2.6], [0, 33, 8, 2.6], [0, 35.6, 20, 2.6], [0, 7, 24, 2.6], [0, 22.5, 29.3, 2.6]],
      generator: { level: 0, x: 15.5 * T, y: 28.6 * T },
      cameras: [[0, 26.4, 26.5, 2.5, .5], [0, 33.4, 7.6, 2.4, .6], [0, 41.4, 22.6, 2.4, .5], [0, 6.6, 23.4, -1, .5]],
      lasers: [[0, 35, 24, 42, 24, 4.2]],
      alarms: [{ level: 0, ...c(33, 23.6) }, { level: 0, ...c(19, 26.2) }],
      reinforce: { level: 0, ...c(22.5, 33), squad: ['striker', 'rifle', 'shield', 'striker', 'officer'], banner: ['FRONT DOOR', 'Kill squad has arrived'] },
      civs: (() => { const a = [], rnd = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < 26; i++) a.push([0, (17.6 + rnd(i) * 10.8) * T, (13.6 + rnd(i + 50) * 8.8) * T, 'dance']); for (const [x, y, f] of [[15.3, 13.5, PI], [15.3, 15.5, PI], [15.3, 18, PI], [29.8, 13.8, 0], [31.2, 14.0, PI], [30.8, 15.5, 0], [30.8, 20.5, 0], [20, 27.5, 0], [25, 28, PI], [19, 10.2, -PI / 2], [26, 10.2, -PI / 2]]) a.push([0, x * T, y * T, 'idle', f]); return a; })(),
      civExit: [{ level: 0, ...c(22.5, 34) }, { level: 0, ...c(3, 10) }, { level: 0, ...c(23, 4) }],
      pickups: [['medkit', 0, 7, 14], ['ammo', 0, 12.6, 8], ['util', 0, 7, 28, 'smoke'], ['util', 0, 32.5, 27.5, 'flash'], ['medkit', 0, 36, 28.6], ['ammo', 0, 40.6, 8], ['weapon', 0, 12.6, 21.5, ['shotgun', 2]], ['util', 0, 47, 26, 'frag'], ['ammo', 0, 24, 8]],
      enemies: [
        [0, 'heavy', 21, 31.6, null, { face: PI / 2 }], [0, 'guard', 24.4, 31.6, null, { face: PI / 2, smoke: 1 }],
        [0, 'guard', 20, 27.5, null, { face: 0 }],
        [0, 'guard', 20, 12, [[20, 11.5], [30.5, 11.5], [30.5, 23], [20, 23], [15.5, 18]], {}],
        [0, 'striker', 26, 17, [[26, 17], [19, 20], [19, 14], [27, 14]], { name: 'FLOOR WALKER', keep: 1, fixedDuty: true }],
        [0, 'guard', 12.6, 14, null, { face: 0 }],
        [0, 'guard', 22.5, 7.6, null, { face: PI / 2 }],
        [0, 'guard', 7, 16, [[7, 16], [7, 23], [9.6, 23], [9.6, 8], [7, 8]], {}],
        [0, 'rifle', 12, 28.6, null, { face: 0 }],
        [0, 'guard', 38, 13, null, { face: PI, name: 'ANTON RUSK', vip: 1, tag: 'rusk', hp: 1.5 }],
        [0, 'heavy', 33.2, 14, [[33.2, 14], [33.2, 18.5], [30.2, 18.5], [33.2, 18.5]], { face: PI, name: 'FLOOR CAPTAIN', keep: 1, fixedDuty: true }], [0, 'shield', 39.6, 12, null, { face: PI }],
        [0, 'officer', 38, 19.6, [[38, 19.6], [38, 23.4], [36, 26], [36, 19.6], [40, 8]], {}],
        [0, 'rifle', 40.6, 24, null, { face: PI }],
        [0, 'rifle', 46.6, 8, [[46.6, 8], [46.6, 30], [44, 33], [44, 14]], { light: 1 }],
        [0, 'guard', 28, 4, [[28, 4], [8, 4], [3.6, 8], [3.6, 28]], { light: 1 }],
      ],
    };
  }

  // ================= HOUSE OF GLASS: the Broker's villa =================
  { const b = mk(56, 40);
    b.fill(2, 2, 53, 37, 'G').rect(2, 2, 53, 37, '#');                                   // grounds and perimeter wall
    b.fill(26, 28, 29, 36, 'a').fill(21, 25, 34, 28, 'a').s(27, 37, 'D').s(28, 37, 'D'); // driveway, forecourt, gate
    b.fill(14, 8, 41, 24, 'm').rect(14, 8, 41, 24, '#');                                 // the house
    b.h(16, 39, 24, 'g').s(21, 24, '#').s(34, 24, '#').s(27, 24, 'D').s(28, 24, 'D');    // glass front
    b.h(14, 41, 14, '#').v(21, 14, 24, '#').v(34, 14, 24, '#').v(23, 8, 14, '#').v(32, 8, 14, '#');
    b.fill(22, 15, 33, 23, 'w').fill(25, 17, 30, 21, 'r');                               // living room
    b.fill(15, 15, 20, 23, 't').fill(35, 15, 40, 23, 'r');                               // kitchen, bedroom
    b.fill(15, 9, 22, 13, 'w').fill(33, 9, 40, 13, '.');                                 // study, garage
    b.s(18, 14, 'D').s(27, 14, 'D').s(37, 14, 'D').s(21, 19, 'D').s(34, 19, 'D').s(41, 11, 'D').s(14, 19, 'D');
    b.v(14, 10, 12, 'g');                                                                // study window
    b.fill(44, 11, 51, 21, 't').fill(45, 12, 50, 20, '~');                               // pool and deck
    b.fill(31, 31, 36, 35, '.').rect(31, 31, 36, 35, '#').s(31, 33, 'D');                // gatehouse
    b.v(8, 6, 19, 'h').h(4, 6, 23, 'h').h(16, 23, 31, 'h').v(10, 27, 34, 'h').h(39, 51, 26, 'h').v(44, 29, 34, 'h').h(18, 24, 5, 'h').h(31, 38, 5, 'h').v(48, 4, 8, 'h').v(12, 26, 27, 'h').h(4, 5, 12, 'h');   // hedges
    b.fill(27, 26, 28, 27, '=');                                                         // fountain
    b.h(25, 26, 19, '=').h(29, 30, 19, '=').v(23, 21, 22, '=');                          // living room sofas
    b.h(17, 18, 18, '=').h(18, 19, 21, '=');                                             // kitchen island, table
    b.h(15, 17, 20, '#').v(17, 21, 23, '#').s(17, 22, 'D').s(16, 24, '#').s(15, 21, '=');  // cloakroom WC by the side door
    b.h(36, 37, 21, '=').v(39, 16, 17, '=');                                             // bed, dresser
    b.h(17, 19, 11, '=');                                                                // study desk
    b.h(26, 27, 10, '=').h(29, 30, 12, '=');                                             // gallery plinths
    b.fill(35, 10, 36, 11, '=').s(39, 12, '=');                                          // car in the garage, tool chest
    b.h(33, 34, 34, '=');                                                                // gatehouse console
    b.v(52, 14, 15, '=').v(52, 18, 19, '=').h(12, 13, 30, '=').h(18, 19, 34, '=').h(40, 41, 30, '=').h(5, 6, 8, '=').v(47, 23, 24, '=').h(20, 21, 27, '=').h(34, 35, 27, '=');   // loungers, planters, statues
    HP.missions.villa = {
      id: 'villa', name: 'HOUSE OF GLASS', act: 'ACT III', type: 'GHOST', par: 600, art: 'c_tower', noSeal: true, maxAlarms: 0,
      alarmFail: 'The alarm reached the city. The Broker was in the air before you reached the house.',
      brief: 'The Broker sells the syndicate its judges. His villa is wired straight to a private response team: one alarm and he is gone. Cut the alarm line in the gatehouse first. After that nobody outside can hear the house. Crack the study vault, then finish him. Hedges hide you. They do not stop bullets.',
      intro: 'Cap Sauvage. 03:10 AM. Clear sky, no rain.',
      rain: 0, ambient: [0.2, 0.24, 0.34], outMul: [1.35], visAdd: [.05], base: ['#0d1420'], levelNames: ['THE VILLA'], grade: 'rgba(30,70,150,.2)',
      levels: [b.rows()], start: { level: 0, ...c(50, 35), ang: PI }, floors: { 0: ['wood', 'concrete', 'marble', 'carpet', 'roof'] }, links: [], anchors: [],
      lights: [
        [0, 28, 19, 6, '#ffd9a0', .85, 1], [0, 17.5, 19.5, 4.5, '#e8f4ff', .85, 1], [0, 37.5, 18, 4.5, '#ffb35c', .65, 1], [0, 18.5, 11, 4.5, '#ffcf8a', .8, 1], [0, 28, 11, 4.5, '#fff0d8', .8, 1], [0, 37, 11.6, 4, '#cfe3ff', .7, 1, 1],
        [0, 27.5, 26.4, 5, '#ffd9a0', .7, 1], [0, 47.5, 16, 6.5, '#40d0e0', .6, 0], [0, 33.5, 32.6, 3.5, '#ffe6c0', .85, 1], [0, 27.5, 35, 4.5, '#ffa040', .6, 1], [0, 12, 21, 3.5, '#ffa040', .45, 1], [0, 43, 9, 3.5, '#ffa040', .45, 1], [0, 6, 30, 3.5, '#ffa040', .4, 1], [0, 49, 30, 3.5, '#ffa040', .4, 1], [0, 27, 5, 3.5, '#ffa040', .4, 1],
      ],
      props: [
        [0, 'vsofa', 25, 19, 2, 1, 0], [0, 'vsofa', 29, 19, 2, 1, 0], [0, 'armchair', 23, 21, 1, 2, 0], [0, 'dtable', 18, 21, 2, 1, 0], [0, 'cabinet', 15, 21, 1, 1, 0], [0, 'winerack', 17, 18, 2, 1, 0], [0, 'fourposter', 36, 21, 2, 1, 0], [0, 'bookshelf', 39, 16, 1, 2, 0],
        [0, 'desk', 17, 11, 3, 1, 0], [0, 'statue', 26, 10, 2, 1, 0], [0, 'gpiano', 29, 12, 2, 1, 0], [0, 'container_b', 35, 10, 2, 2, 0], [0, 'toolbox', 39, 12, 1, 1, 0], [0, 'desk', 33, 34, 2, 1, 0],
        [0, 'bonsai', 12, 30, 2, 1, 0], [0, 'bonsai', 18, 34, 2, 1, 0], [0, 'bonsai', 40, 30, 2, 1, 0], [0, 'bonsai', 5, 8, 2, 1, 0], [0, 'statue', 20, 27, 2, 1, 0], [0, 'statue', 34, 27, 2, 1, 0], [0, 'fountain', 27, 26, 2, 2, 0],
      ],
      decor: [[0, 'lampf', 22.6, 15.6], [0, 'lampf', 40.4, 15.6], [0, 'bonsai', 33.4, 23.2]],
      objectives: [
        { id: 'line', text: 'Cut the alarm line in the gatehouse', level: 0, x: 33.5 * T, y: 33.2 * T, kind: 'pickup', label: 'ALARM LINE', verb: 'CUT' },
        { id: 'vault', text: 'Crack the study vault', level: 0, x: 16 * T, y: 9.6 * T, kind: 'pickup', label: 'BEARER BONDS', lock: 1, after: 'line' },
        { id: 'broker', text: 'Eliminate the Broker', level: 0, ...c(38, 18), kind: 'kill', after: 'vault' },
        { id: 'exfil', text: 'Leave by the cliff path', level: 0, ...c(4, 4), kind: 'zone', r: 2 * T, after: 'broker' },
      ],
      bonus: [],
      // the night cook, at the range in the far corner of the kitchen
      civs: [[0, 16.5 * T, 16.5 * T, 'idle', -PI / 2]],
      civExit: [{ level: 0, ...c(27.5, 36) }],
      intel: {
        rooms: [
          { name: 'STUDY', level: 0, x: 18.5, y: 12.2 }, { name: 'GALLERY', level: 0, x: 27.5, y: 8.9 }, { name: 'GARAGE + PLANT', level: 0, x: 36.5, y: 8.9 }, { name: 'KITCHEN', level: 0, x: 17.5, y: 16.2 }, { name: 'WC', level: 0, x: 15.5, y: 22 },
          { name: 'LIVING ROOM', level: 0, x: 27.5, y: 16 }, { name: 'BEDROOM', level: 0, x: 37.5, y: 19.3 }, { name: 'POOL', level: 0, x: 47.5, y: 16 }, { name: 'FORECOURT', level: 0, x: 27.5, y: 28.2 }, { name: 'GATEHOUSE', level: 0, x: 33.5, y: 31.6 },
          { name: 'MAIN GATE', level: 0, x: 27.5, y: 35.3 }, { name: 'NORTH LAWN', level: 0, x: 27, y: 6.6 }, { name: 'WEST GARDEN', level: 0, x: 5, y: 20 }, { name: 'CLIFF PATH', level: 0, x: 4.5, y: 4.4 },
        ],
      },
      events: [
        { on: 'obj:line', banner: ['LINE CUT', 'Nobody outside can hear the house now'], cutAlarms: true },
        { on: 'alert', flee: 'broker', to: c(27.5, 36), banner: ['THE BROKER IS RUNNING', 'He is going for the gate'], fail: 'The Broker made it through the gate.' },
      ],
      power: [{ level: 0, x: 35.5 * T, y: 32.14 * T, sx: 35.5 * T, sy: 33.3 * T, fix: 1 }, { level: 0, x: 39.5 * T, y: 9.14 * T, sx: 39.5 * T, sy: 10.3 * T }],
      emergency: [[0, 27.5, 15.4, 3], [0, 18, 15.4, 2.6], [0, 37, 15.4, 2.6], [0, 27.5, 23.3, 3], [0, 32.4, 33, 2.4]],
      generator: { level: 0, x: 33.6 * T, y: 12.6 * T },
      cameras: [[0, 27.5, 23.4, -PI / 2, .7], [0, 22.4, 9.5, 2.4, .5], [0, 24.6, 9.5, .8, .5], [0, 29.4, 29, PI / 2, .6]],
      lasers: [[0, 15, 13.4, 23, 13.4, 4.4], [0, 24, 13.4, 32, 13.4, 5]],
      alarms: [{ level: 0, ...c(31, 15.2) }, { level: 0, ...c(35.4, 34) }, { level: 0, ...c(33.4, 9.2) }],
      reinforce: { level: 0, ...c(27.5, 35), squad: ['rifle', 'striker', 'shield', 'striker', 'officer'], banner: ['GATE', 'The response team is inside'] },
      pickups: [['medkit', 0, 19.6, 16], ['ammo', 0, 39.6, 9.6], ['util', 0, 35, 34, 'smoke'], ['util', 0, 22, 12.6, 'flash'], ['medkit', 0, 40, 22.6], ['ammo', 0, 32.6, 22.6], ['weapon', 0, 34, 12.6, ['dmr', 2]], ['util', 0, 51, 22.6, 'frag'], ['ammo', 0, 5, 20]],
      enemies: [
        [0, 'guard', 33, 32.6, null, { face: PI }], [0, 'rifle', 25, 34, [[25, 34], [25, 29.6], [30, 29.6], [30, 34]], { light: 1 }],
        [0, 'rifle', 46, 30, [[46, 30], [52, 23], [52, 10], [43, 5], [43, 23]], { light: 1 }],
        [0, 'rifle', 6, 26, [[6, 26], [6, 35], [20, 35.6], [14, 28.6], [11, 22]], { light: 1 }],
        [0, 'guard', 10, 6, [[10, 6], [30, 6.4], [42, 6.4], [30, 6.4]], { light: 1 }],
        [0, 'guard', 43, 15, null, { face: 0, smoke: 1 }],
        [0, 'guard', 25, 26.4, null, { face: PI / 2 }], [0, 'guard', 31, 26.4, null, { face: PI / 2 }],
        [0, 'guard', 28, 22, [[28, 22], [23, 16], [32.6, 16], [32.6, 22.6]], {}],
        [0, 'striker', 31, 21, null, { face: PI }],
        [0, 'guard', 19.6, 20, null, { face: PI, smoke: 1 }],
        [0, 'officer', 20, 12.6, [[20, 12.6], [16, 12.6], [18, 15.4], [27, 15.4], [27.6, 12.6]], {}],
        [0, 'shield', 28, 9.6, null, { face: PI / 2 }],
        [0, 'striker', 37.6, 12.6, null, { face: PI }],
        [0, 'guard', 38, 18, null, { face: PI, name: 'THE BROKER', vip: 1, tag: 'broker', hp: 1.5 }],
        [0, 'heavy', 35.6, 19.6, null, { face: PI }],
      ],
    };
  }
})();
