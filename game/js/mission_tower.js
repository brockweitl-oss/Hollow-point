// Prototype contract: "Glass Ceiling" - rain-soaked penthouse, roof insertion
'use strict';
(function () {
  const W = 46, H = 34;
  function grid() { const g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill(' ')); return g; }
  const B = g => ({
    fill(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; return this; },
    rect(x0, y0, x1, y1, c) { for (let x = x0; x <= x1; x++) { g[y0][x] = c; g[y1][x] = c; } for (let y = y0; y <= y1; y++) { g[y][x0] = c; g[y][x1] = c; } return this; },
    h(x0, x1, y, c) { for (let x = x0; x <= x1; x++) g[y][x] = c; return this; },
    v(x, y0, y1, c) { for (let y = y0; y <= y1; y++) g[y][x] = c; return this; },
    s(x, y, c) { g[y][x] = c; return this; },
  });
  function build() {
    // ---------- Level 0: penthouse ----------
    const g0 = grid(), b = B(g0);
    b.fill(3, 27, 42, 30, ',').fill(37, 10, 42, 30, ',');           // terraces
    b.fill(3, 3, 36, 26, '.').rect(3, 3, 36, 26, '#');               // shell
    b.h(4, 35, 26, 'g').s(10, 26, 'D').s(20, 26, 'D').s(30, 26, 'D').s(15, 26, '#').s(25, 26, '#');
    b.v(36, 10, 25, 'g').s(36, 18, 'D').s(36, 14, '#').s(36, 22, '#');
    b.v(3, 12, 18, 'g').s(3, 15, 'g');                               // office west glass (breach point)
    // stairwell NW
    b.v(10, 4, 9, '#').h(4, 10, 9, '#').s(8, 9, 'D').s(5, 5, 'S').s(6, 5, 'S');
    // elevator lobby
    b.v(13, 4, 8, '#').v(21, 4, 8, '#').h(13, 21, 8, '#').h(16, 18, 8, 'm').fill(14, 4, 20, 7, 'm').h(16, 18, 4, 'L');
    // security room NE
    b.v(27, 4, 10, '#').h(27, 35, 10, '#').s(27, 7, 'D');
    // office W
    b.h(4, 11, 11, '#').v(11, 11, 19, '#').s(11, 15, 'D').h(4, 11, 19, '#').s(7, 19, 'D').fill(4, 12, 10, 18, 'w');
    // dining SW
    b.fill(4, 20, 10, 25, 'm');
    // bedroom E
    b.v(31, 11, 25, '#').h(31, 35, 11, '#').s(31, 15, 'D').fill(32, 12, 35, 25, 'r');
    // living room
    b.fill(12, 11, 30, 25, 'w').fill(15, 15, 21, 20, 'r');
    b.fill(24, 20, 30, 25, '^').h(26, 27, 19, '/');                  // raised lounge + steps
    b.h(13, 19, 12, '=');                                             // bar counter
    b.s(16, 23, '#').s(22, 14, '#');                                  // pillars
    b.h(15, 18, 16, '=').h(15, 18, 20, '=').h(16, 17, 18, '=');       // sofas + coffee table
    b.s(28, 23, '=').s(29, 23, '=');                                  // piano
    b.h(6, 8, 15, '=');                                               // office desk
    b.fill(5, 22, 7, 23, '=');                                        // dining table (clear of the dining-room walk line)
    b.fill(33, 20, 34, 22, '=');                                      // bed
    b.h(30, 33, 5, '=');                                              // security console
    b.s(22, 6, '=').s(23, 6, '=');                                    // delivery crates by the lift wall
    // guest WC off the lift lobby: the old open alcove, closed with a door
    b.fill(11, 4, 12, 7, 't').s(11, 8, '#').s(12, 8, 'D').s(11, 4, '=');
    // service pantry: counter run on the north wall beside the lift core
    b.h(24, 26, 4, '=');
    // en suite at the north end of the bedroom
    b.fill(32, 12, 35, 13, 't').h(32, 35, 14, '#').s(33, 14, 'D').s(35, 12, '=');
    // terrace planters
    b.h(6, 7, 29, '=').h(16, 17, 28, '=').h(27, 28, 29, '=').v(40, 14, 15, '=').v(39, 22, 23, '=');

    // ---------- Level 1: roof ----------
    const g1 = grid(), r = B(g1);
    r.fill(3, 3, 36, 26, 'o').rect(3, 3, 36, 26, '=');
    r.s(3, 15, 'A').s(10, 26, 'A').s(20, 26, 'A').s(30, 26, 'A').s(36, 18, 'A');
    r.s(5, 5, 'H');
    r.fill(12, 8, 14, 9, '#').fill(24, 13, 26, 14, '#').fill(30, 6, 31, 7, '#');   // HVAC + tank
    r.fill(17, 17, 21, 21, 'X');                                                     // helipad
    r.s(8, 12, '=').s(9, 12, '=').s(28, 20, '=').s(15, 24, '=').s(33, 12, '=');      // crates / vents
    r.s(22, 5, '=').s(7, 20, '=');
    r.h(16, 18, 4, '#');                                                             // lift overrun, directly above the lift shaft
    return [g0.map(a => a.join('')), g1.map(a => a.join(''))];
  }
  const [L0, L1] = build();
  const T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T });
  HP.missions = HP.missions || {};
  HP.missions.tower = {
    id: 'tower', name: 'GLASS CEILING', act: 'PROLOGUE',
    brief: 'I found your funeral in the Table’s accounts. Same date, two payments. Marek Voss keeps the original ledger on a drive in his penthouse safe. Bring me that drive and I can tell you who paid twice.',
    rain: 1, ambient: [0.23, 0.25, 0.32],
    levels: [L0, L1],
    ventPairs: [[1, 13, 10, 27, 13]], // service duct between rooftop HVAC units
    start: { level: 1, ...c(33, 23), ang: -Math.PI / 2 },
    floors: { 0: ['wood', 'concrete', 'marble', 'carpet', 'roof'], 1: ['roof'] },
    // links between levels
    links: [
      { type: 'stairs', a: { level: 0, ...c(5, 5) }, b: { level: 1, ...c(5, 5) } },
    ],
    anchors: [ // roof anchor -> where the rope ends on level 0. hang:true means hang outside glass (breach)
      { tx: 3, ty: 15, dir: Math.PI, land: { ...c(1.6, 15) }, hang: true, breach: { ...c(4.6, 15) }, glass: [3, 15] },
      { tx: 10, ty: 26, dir: Math.PI / 2, land: { ...c(10, 27.6) } },
      { tx: 20, ty: 26, dir: Math.PI / 2, land: { ...c(20, 27.6) } },
      { tx: 30, ty: 26, dir: Math.PI / 2, land: { ...c(30, 27.6) } },
      { tx: 36, ty: 18, dir: 0, land: { ...c(37.6, 18) } },
    ],
    lights: [
      // level, tx, ty, radius(tiles), color, intensity, breakable, flicker
      [0, 16, 13.2, 5, '#ffb35c', 1.0, 1], [0, 18, 17.5, 6, '#ffcf8a', .85, 1], [0, 27, 22, 5, '#ff7a3d', .8, 1],
      [0, 7, 14.5, 4.5, '#cfe3ff', .9, 1], [0, 7, 22.5, 4, '#ffd59a', .8, 1], [0, 33.5, 17, 4, '#ff3f5a', .7, 1],
      [0, 31, 6.5, 4.5, '#7fd6ff', .9, 1, 1], [0, 17, 5.5, 4, '#ffe6c0', .9, 1], [0, 6.5, 6.5, 3, '#ff5040', .6, 1, 1],
      [0, 24, 8, 3.5, '#ffd59a', .6, 1], [0, 12.5, 24.5, 3, '#ffb35c', .7, 1],
      [0, 10, 28.5, 3.5, '#ffa040', .55, 1], [0, 30, 28.5, 3.5, '#ffa040', .55, 1], [0, 40, 20, 3.5, '#ffa040', .5, 1],
      [1, 19, 19, 5, '#ff8a3a', .6, 1], [1, 13, 10.5, 3, '#9fd0ff', .6, 1], [1, 25, 15.6, 3, '#9fd0ff', .5, 1],
      [1, 5, 6.6, 2.5, '#ff4030', .55, 1, 1], [1, 34, 24.5, 2.2, '#ff3030', .5, 0, 1],
    ],
    props: [
      // level, key, tx, ty, w, h (tiles), rot
      [0, 'bar', 13, 12, 7, 1, 0], [0, 'sofa', 15, 16, 4, 1, 0], [0, 'sofa', 15, 20, 4, 1, Math.PI], [0, 'coffee', 16, 18, 2, 1, 0],
      [0, 'piano', 28, 23, 2, 1, 0], [0, 'desk', 6, 15, 3, 1, Math.PI], [0, 'dining', 5, 22, 3, 2, 0], [0, 'bed', 33, 20, 2, 3, 0],
      [0, 'panel', 30, 5, 4, 1, 0], [0, 'crates', 22, 6, 2, 1, 0], [0, 'cabinet', 24, 4, 3, 1, 0], [0, 'cabinet', 11, 4, 1, 1, 0], [0, 'cabinet', 35, 12, 1, 1, 0], [0, 'bonsai', 6, 29, 2, 1, 0], [0, 'bonsai', 16, 28, 2, 1, 0],
      [0, 'bonsai', 27, 29, 2, 1, 0], [0, 'bonsai', 40, 14, 1, 2, 0], [0, 'bonsai', 39, 22, 1, 2, 0],
      [1, 'hvac', 12, 8, 3, 2, 0], [1, 'hvac', 24, 13, 3, 2, Math.PI / 2], [1, 'tank', 30, 6, 2, 2, 0], [1, 'crates', 8, 12, 2, 1, 0],
      [1, 'vent', 28, 20, 1, 1, 0], [1, 'vent', 15, 24, 1, 1, 0], [1, 'boxes', 33, 12, 1, 1, 0], [1, 'generator', 22, 5, 1, 1, 0], [1, 'toolbox', 7, 20, 1, 1, 0],
      [1, 'hatch', 5, 5, 1, 1, 0],
    ],
    // decor props that don't block (drawn on floor)
    decor: [[0, 'lampf', 12.2, 24.2], [0, 'sculpture', 22.4, 11.6], [0, 'bonsai', 29.6, 11.6]],
    objectives: [
      { id: 'drive', text: 'Steal the Ledger drive', level: 0, ...c(7, 14), kind: 'pickup', label: 'LEDGER DRIVE' },
      { id: 'exfil', text: 'Exfil from the helipad', level: 1, ...c(19, 19), kind: 'zone', r: 2.5 * T, after: 'drive' },
    ],
    bonus: [
      { id: 'ghost', text: 'Never be spotted' }, { id: 'nokill', text: 'No alarms raised' }, { id: 'voss', text: 'Eliminate Marek Voss' },
    ],
    // night staff: the housekeeper in the service pantry, the barman closing down the bar
    civs: [[0, 25.5 * T, 5.5 * T, 'idle', -Math.PI / 2], [0, 17.5 * T, 11.5 * T, 'idle', Math.PI / 2]],
    civExit: [{ level: 0, ...c(17, 5) }],
    intel: {
      rooms: [
        { name: 'STAIR CORE', level: 0, x: 6, y: 6.5 }, { name: 'WC', level: 0, x: 11.5, y: 5.5 }, { name: 'LIFT LOBBY', level: 0, x: 17, y: 6 }, { name: 'SERVICE PANTRY', level: 0, x: 24, y: 7 }, { name: 'SECURITY', level: 0, x: 31.5, y: 7 },
        { name: 'SERVICE CORRIDOR', level: 0, x: 17, y: 9.3 }, { name: 'OFFICE', level: 0, x: 7, y: 13 }, { name: 'DINING ROOM', level: 0, x: 7, y: 20.5 }, { name: 'BAR', level: 0, x: 16, y: 13.5 }, { name: 'LIVING ROOM', level: 0, x: 20, y: 22.5 },
        { name: 'LOUNGE', level: 0, x: 27, y: 21.5 }, { name: 'BEDROOM', level: 0, x: 33.5, y: 17 }, { name: 'EN SUITE', level: 0, x: 33.5, y: 12.3 }, { name: 'SOUTH TERRACE', level: 0, x: 20, y: 29.3 }, { name: 'EAST TERRACE', level: 0, x: 39.5, y: 17 },
        { name: 'ROOF HATCH', level: 1, x: 5.5, y: 6.5 }, { name: 'LIFT OVERRUN', level: 1, x: 17, y: 5.2 }, { name: 'ROOF PLANT', level: 1, x: 13, y: 10.3 }, { name: 'HELIPAD', level: 1, x: 19, y: 15.5 }, { name: 'WATER TANK', level: 1, x: 30.5, y: 8.3 },
      ],
    },
    // breaker boxes: x,y = the box on the wall, sx,sy = where a man stands to work it. fix: the one guards go to
    power: [{ level: 0, x: 9.5 * T, y: 4.14 * T, sx: 9.5 * T, sy: 5.3 * T, fix: 1 }, { level: 1, ...c(22.9, 5), sx: 24.2 * T, sy: 5.6 * T }],
    emergency: [[0, 17.5, 9.6, 3.2], [0, 6, 10.4, 2.6], [0, 30, 10.6, 2.6], [0, 22, 25.4, 3], [0, 33.5, 11.6, 2.4], [1, 5.6, 6.2, 2.4]],
    generator: { level: 1, x: 16.6 * T, y: 8.6 * T },
    cameras: [[0, 27.4, 9.55, Math.PI, .45], [0, 30.5, 11.6, 2.5, .55], [0, 5.6, 20.5, .8, .5], [0, 35.8, 24.5, -2.0, .5]],
    lasers: [[0, 33, 19.5, 37, 19.5, 4.6], [0, 29.5, 4, 29.5, 10, 5.2]],
    alarms: [{ level: 0, ...c(35.2, 7) }, { level: 0, ...c(12, 9.5) }],
    reinforce: { level: 0, ...c(17, 5), squad: ['rifle', 'heavy', 'shield', 'striker', 'officer'] },
    enemies: [
      // level, type, tx, ty, patrol [[tx,ty],...] or null, opts
      [1, 'rifle', 18, 10, [[18, 10], [30, 10], [30, 22], [18, 23], [8, 23], [8, 10]], {}],
      [1, 'guard', 22, 18, [[22, 18], [10, 16], [14, 6], [26, 6]], {}],
      [1, 'guard', 6, 8, null, { face: Math.PI / 2, smoke: 1 }],
      [0, 'rifle', 12, 28, [[5, 28.5], [24, 28.5], [34, 28.5]], { light: 1 }],
      [0, 'rifle', 39, 12, [[39, 12], [39, 26], [41, 29]], { light: 1 }],
      [0, 'guard', 14, 13.6, null, { face: Math.PI / 2 }],
      [0, 'guard', 20, 22, [[20, 22], [13, 22], [13, 14], [21, 14], [29, 17]], {}],
      [0, 'guard', 8, 17, null, { face: 0, name: 'MAREK VOSS', vip: 1, hp: 1.6 }],
      [0, 'heavy', 31, 8, null, { face: Math.PI }],
      [0, 'shield', 17, 7, null, { face: Math.PI / 2 }],
      [0, 'guard', 33.5, 15, [[33.5, 15], [33.5, 24]], {}],
      [0, 'guard', 24, 5.5, [[24, 5.5], [24, 9.5], [12, 9.5], [7, 6.5]], {}],
      [0, 'guard', 26, 9.5, [[26, 9.5], [11.5, 9.5]], {}],
      [0, 'rifle', 7, 23.5, null, { face: 0 }],
    ],
  };
})();
