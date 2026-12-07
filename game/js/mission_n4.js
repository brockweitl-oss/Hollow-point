// Contract "Deep Water": the chairman's yacht at sea, three decks. Cut her off (engines or radio), search the chairman's cabin,
// then Cassius Vane on the helipad. Vane is spawned by the boss file from bossType / bossAt; campaign2.js keeps the objective completable.
'use strict';
(function () {
  const T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), PI = Math.PI, mk = HP.mapKit, W = 64, H = 28;
  // hull plan: for each x, the rows that are deck. stern is west, bow is east
  const plan = (b, spans, ch) => { for (const [x0, x1, y0, y1] of spans) b.fill(x0, y0, x1, y1, ch); return b; };
  const hull = (b) => { const g = b.g; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { if (g[y][x] !== '~') continue; let n = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = g[y + dy][x + dx]; if (q !== '~' && q !== '#') n = true; } if (n) g[y][x] = '#'; } return b; };

  // ================= level 1: main deck =================
  const m = mk(W, H, '~');
  plan(m, [[4, 7, 9, 18], [8, 47, 7, 20], [48, 50, 8, 19], [51, 53, 9, 18], [54, 55, 10, 17], [56, 57, 11, 16], [58, 58, 12, 15], [59, 59, 13, 14]], 'k');
  m.fill(17, 9, 44, 18, '#');
  m.fill(18, 10, 29, 17, 'w').fill(20, 12, 27, 15, 'r');                                           // main salon
  m.fill(31, 10, 36, 17, 'w').s(30, 13, 'D').s(30, 14, 'D');                                       // dining
  m.fill(38, 10, 43, 12, 't').s(37, 11, 'D');                                                      // galley
  m.fill(38, 14, 43, 17, 'm').s(37, 15, 'D').h(39, 40, 16, 'S').s(42, 14, 'S').s(44, 16, 'D');         // forward lobby: stairs down and up
  m.s(17, 13, 'D').s(17, 14, 'D').s(17, 11, 'g').s(17, 12, 'g').s(17, 15, 'g').s(17, 16, 'g');     // aft doors
  for (const y of [9, 18]) m.h(19, 22, y, 'g').h(32, 35, y, 'g'); m.h(26, 29, 18, 'g');
  m.s(24, 9, 'D').s(24, 18, 'D').s(42, 9, 'D').s(41, 18, 'D');                                     // side doors
  m.s(15, 9, 'H').s(16, 18, 'H');                                                                  // engine room hatch, sun deck stair
  m.fill(10, 12, 11, 15, '~');                                                                     // jacuzzi
  m.h(9, 10, 8, '=').h(9, 10, 19, '=').s(13, 10, '=').s(13, 17, '=').v(14, 13, 14, '=').h(12, 13, 20, '=').s(12, 7, '=');   // aft deck seating
  m.fill(6, 10, 7, 11, '=').h(6, 7, 17, '=');                                                      // tender and toys on the swim deck
  m.s(19, 11, '=').s(19, 16, '=').h(21, 22, 11, '=').h(21, 22, 16, '=').h(21, 22, 13, '=').h(26, 27, 16, '=').v(29, 10, 12, '=').s(28, 14, '=');   // salon
  m.fill(33, 12, 34, 15, '=').h(31, 32, 10, '=').s(36, 17, '=');                                   // dining
  m.h(39, 41, 11, '=').s(38, 10, '=').s(38, 17, '=').s(41, 17, '=');                               // galley island, lobby
  m.s(28, 7, '=').s(35, 8, '=').s(21, 20, '=').s(33, 19, '=').s(40, 20, '=').s(20, 7, '=');        // life rafts along the side decks
  m.v(47, 10, 11, '=').v(49, 10, 11, '=').fill(47, 15, 48, 16, '=').s(52, 11, '=').s(52, 16, '=').s(55, 13, '=').s(55, 14, '=').s(46, 19, '=');   // bow: sun pads, tender, winch

  // ================= level 2: upper deck =================
  const u = mk(W, H, '~');
  plan(u, [[16, 50, 8, 19], [51, 52, 9, 18], [53, 54, 10, 17], [55, 55, 11, 16]], 'k');
  u.fill(32, 9, 43, 18, '#').fill(33, 10, 42, 17, 'r');                                            // bridge
  u.v(43, 11, 15, 'g').s(43, 16, 'D').s(32, 13, 'D').s(32, 14, 'D').s(35, 9, 'D').s(35, 18, 'D').h(37, 38, 9, 'g').h(37, 38, 18, 'g').h(40, 41, 18, 'g').s(42, 14, 'S');
  u.v(41, 12, 14, '=').s(39, 13, '=').h(35, 36, 16, '=').s(33, 10, '=').s(33, 11, '=').h(37, 38, 10, '=').s(33, 17, '=');   // helm, chair, chart table, radio rack
  u.s(16, 18, 'H');
  for (const x of [20, 22, 24]) u.v(x, 9, 10, '=').v(x, 17, 18, '=');                              // sun loungers
  u.fill(27, 12, 28, 15, '~').h(18, 19, 13, '=').s(26, 10, '#').s(26, 17, '#').h(29, 30, 16, '=').s(30, 11, '=').s(17, 9, '=');   // plunge pool, bar, vents
  u.fill(45, 10, 51, 17, 'X').fill(47, 11, 49, 15, '=');                                           // helipad and the helicopter on it
  u.h(44, 45, 8, '=').h(44, 45, 19, '=').s(52, 10, '=').s(52, 17, '=').s(54, 13, '=').s(54, 14, '=').s(45, 13, '#').s(45, 14, '#').s(49, 9, '=').s(49, 18, '=');

  // ================= level 0: lower deck =================
  const l = mk(W, H, '~');
  plan(l, [[9, 45, 9, 18], [47, 50, 10, 17], [51, 52, 11, 16], [53, 54, 12, 15]], '#');
  l.fill(9, 9, 19, 18, 'e').s(15, 9, 'S');                                                         // engine room; its ladder stands directly under the main-deck hatch
  l.fill(21, 9, 27, 18, '.').s(20, 14, 'D');                                                       // crew mess
  l.fill(29, 13, 45, 14, 'r').s(28, 13, 'D');                                                      // cabin corridor
  for (const x of [29, 34, 39]) { l.fill(x, 9, x + 3, 11, 'w').fill(x, 16, x + 3, 18, 'w').s(x + 2, 12, 'D').s(x + 2, 15, 'D'); }
  l.fill(44, 9, 45, 11, 't').h(44, 45, 9, '=').s(45, 12, 'D').fill(44, 15, 45, 18, '.');          // private head and linen store
  plan(l, [[47, 50, 10, 17], [51, 52, 11, 16], [53, 54, 12, 15]], 'r'); l.v(46, 9, 18, '#').s(46, 13, 'D').s(46, 14, 'D');   // the chairman's cabin
  hull(l);
  l.fill(11, 10, 13, 11, '=').fill(11, 16, 13, 17, '=').fill(15, 16, 16, 17, '=').h(17, 18, 18, '=').v(9, 13, 14, '=').v(19, 10, 12, '=').s(17, 13, '=');   // engines, generator, bench, tanks, control board
  l.v(21, 9, 10, '=').v(23, 9, 10, '=').h(24, 25, 16, '=').v(27, 9, 10, '=').s(21, 18, '=').s(27, 17, '=').s(25, 12, '=');   // bunks, mess table, lockers
  for (const x of [34, 39]) l.fill(x, 9, x + 1, 10, '=').s(x + 3, 9, '=');
  for (const x of [29, 34]) l.fill(x, 17, x + 1, 18, '=').s(x + 3, 18, '=');
  l.fill(29, 9, 32, 11, 't').s(29, 9, '=').s(30, 9, '#').s(32, 9, '=');                           // shared guest head
  l.fill(39, 16, 42, 18, 'm').h(39, 40, 16, 'S');                                                  // forward stair landing
  l.h(44, 45, 18, '=').s(33, 14, '=').s(40, 13, '=');
  l.fill(47, 10, 48, 11, '=').v(52, 13, 14, '=').h(47, 48, 17, '=').s(50, 10, '=').s(50, 17, '=').s(49, 14, '=');   // bed, desk, sofa, cabinets, table

  HP.missions.yacht = {
    id: 'yacht', name: 'DEEP WATER', act: 'ACT III', type: 'DUEL', par: 720, art: 'c_yacht', noSeal: true,
    brief: 'The chairman of the Table lives on the Tableau, forty miles out, where nobody can reach him. You swim. First cut her off: wreck the engines below or smash the radio on the bridge, either one. Then find his cabin on the lower deck and take what is in the desk. Cassius Vane is aboard. He has the helipad, a rifle and all night. He will wait for you to come up.',
    intro: 'M/Y Tableau. 03:30 AM. Forty miles from shore.',
    rain: 0, ambient: [0.13, 0.17, 0.25], outMul: [.9, 1.3, 1.45], visAdd: [.03, .05, .06], base: ['#06080b', '#0b1220', '#0c1424'], levelNames: ['LOWER DECK', 'MAIN DECK', 'UPPER DECK'], grade: 'rgba(30,80,150,.2)',
    levels: [l.rows(), m.rows(), u.rows()], start: { level: 1, ...c(5, 13.5), ang: 0 }, floors: { 0: ['metal', 'concrete', 'carpet', 'wood', 'tile', 'marble'], 1: ['teak', 'wood', 'carpet', 'tile', 'marble'], 2: ['teak', 'carpet', 'roof'] },
    links: [
      { type: 'stairs', a: { level: 1, ...c(15, 9) }, b: { level: 0, ...c(15, 9) } },
      { type: 'stairs', a: { level: 1, ...c(39.5, 16) }, b: { level: 0, ...c(39.5, 16) } },
      { type: 'stairs', a: { level: 1, ...c(42, 14) }, b: { level: 2, ...c(42, 14) } },
      { type: 'stairs', a: { level: 1, ...c(16, 18) }, b: { level: 2, ...c(16, 18) } },
    ],
    anchors: [],
    // crew on watch: the steward at the dining-room sideboard, an off-watch deckhand at the mess table
    civs: [[1, 32.5 * T, 11.5 * T, 'idle', -PI / 2], [0, 26.5 * T, 17.5 * T, 'idle', PI]],
    intel: {
      rooms: [
        { name: 'ENGINE ROOM', level: 0, x: 14, y: 13.2 }, { name: 'CREW MESS', level: 0, x: 24, y: 13.2 }, { name: 'GUEST CABINS', level: 0, x: 36, y: 13.1 }, { name: 'GUEST HEAD', level: 0, x: 30.8, y: 10.6 }, { name: 'PRIVATE HEAD', level: 0, x: 45, y: 10.8 }, { name: 'FORWARD STAIR', level: 0, x: 40.5, y: 17.5 }, { name: 'LINEN STORE', level: 0, x: 44.5, y: 16.3 }, { name: "CHAIRMAN'S CABIN", level: 0, x: 50, y: 15.6 },
        { name: 'SWIM DECK', level: 1, x: 5.5, y: 15.3 }, { name: 'AFT DECK', level: 1, x: 12, y: 16.2 }, { name: 'MAIN SALON', level: 1, x: 23.5, y: 10 }, { name: 'DINING ROOM', level: 1, x: 33.5, y: 16.2 }, { name: 'GALLEY', level: 1, x: 40.5, y: 12 }, { name: 'FORWARD LOBBY', level: 1, x: 40.5, y: 16 }, { name: 'FOREDECK', level: 1, x: 51, y: 13.2 },
        { name: 'SUN DECK', level: 2, x: 22, y: 13.2 }, { name: 'BRIDGE', level: 2, x: 37.5, y: 13.2 }, { name: 'HELIPAD', level: 2, x: 48, y: 9 },
      ],
    },
    ventPairs: [[0, 14, 9, 44, 17], [1, 18, 17, 42, 12], [2, 21, 10, 35, 17]],
    bossType: 'vane', bossAt: { level: 2, x: 52.5 * T, y: 13.5 * T, face: PI }, bossName: 'CASSIUS VANE', bossObj: 'vane', bossFallback: { type: 'officer', hp: 3.6, face: PI },
    bossAdds: [c(44.5, 9), c(44.5, 18)],
    lights: [
      // main deck: the salon glows through its glass, the decks get what spills out
      [1, 23.5, 13.5, 6, '#ffd9a0', .9, 1], [1, 33.5, 13.5, 4.5, '#ffe6c0', .8, 1], [1, 40.5, 11, 3.2, '#e8f4ff', .8, 1, 1], [1, 41, 15.6, 3.5, '#ffcf8a', .7, 1],
      [1, 12.5, 13.5, 4.5, '#40d0e0', .55, 0], [1, 14, 9.2, 3, '#ffb35c', .45, 1], [1, 14, 18.8, 3, '#ffb35c', .45, 1], [1, 5.5, 13.5, 2.6, '#40d0e0', .3, 0],
      [1, 30, 7.6, 2.6, '#ffb35c', .4, 1], [1, 30, 20.4, 2.6, '#ffb35c', .4, 1], [1, 49.5, 13.5, 4.5, '#cfe3ff', .5, 1], [1, 58.5, 13.5, 2.2, '#30ff70', .4, 0],
      // upper deck: pool light, a dim bridge, pad floods and the nav lamps
      [2, 27.9, 13.5, 4, '#40d0e0', .55, 0], [2, 20, 13.5, 3.5, '#ffb35c', .4, 1], [2, 37.5, 13.5, 5, '#7fe0c0', .5, 1], [2, 40.5, 13, 2.5, '#ffb35c', .5, 1],
      [2, 44.6, 9.6, 4, '#eaf2ff', .7, 1], [2, 44.6, 17.4, 4, '#eaf2ff', .7, 1], [2, 51.4, 13.5, 4.5, '#eaf2ff', .65, 1], [2, 55.4, 11.6, 2, '#30ff70', .5, 0], [2, 55.4, 15.4, 2, '#ff3020', .5, 0], [2, 16.6, 13.5, 2.2, '#ffffff', .35, 0],
      // lower deck
      [0, 14.5, 13.5, 6, '#ffa050', .85, 1], [0, 17.5, 10.5, 3, '#7fe0c0', .6, 1], [0, 10.5, 16.5, 3, '#ff5a40', .4, 1, 1], [0, 24, 13, 4, '#e8f4ff', .7, 1, 1], [0, 31, 13.5, 2.8, '#ffcf8a', .6, 1], [0, 38.5, 13.5, 2.8, '#ffcf8a', .6, 1], [0, 44.5, 11, 2.6, '#ffb35c', .5, 1],
      [0, 36, 10.4, 2.6, '#ffcf8a', .5, 1], [0, 31, 17, 2.6, '#ffcf8a', .45, 1], [0, 49.5, 13.5, 5, '#ffd9a0', .85, 1],
    ],
    props: [
      [1, 'sofa', 9, 8, 2, 1, 0], [1, 'sofa', 9, 19, 2, 1, PI], [1, 'coffee', 13, 10, 1, 1, 0], [1, 'coffee', 13, 17, 1, 1, 0], [1, 'bar', 14, 13, 1, 2, 0], [1, 'lounger', 12, 20, 2, 1, 0], [1, 'boxes', 12, 7, 1, 1, 0],
      [1, 'container_b', 6, 10, 2, 2, 0], [1, 'crates', 6, 17, 2, 1, 0],
      [1, 'armchair', 19, 11, 1, 1, 0], [1, 'armchair', 19, 16, 1, 1, 0], [1, 'sofa', 21, 11, 2, 1, 0], [1, 'sofa', 21, 16, 2, 1, PI], [1, 'coffee', 21, 13, 2, 1, 0], [1, 'piano', 26, 16, 2, 1, 0], [1, 'bar', 29, 10, 1, 3, 0], [1, 'sculpture', 28, 14, 1, 1, 0],
      [1, 'dining', 33, 12, 2, 2, 0], [1, 'dining', 33, 14, 2, 2, 0], [1, 'bookshelf', 31, 10, 2, 1, 0], [1, 'bonsai', 36, 17, 1, 1, 0],
      [1, 'shelf', 39, 11, 2, 1, 0], [1, 'cart', 41, 11, 1, 1, 0], [1, 'cabinet', 38, 10, 1, 1, 0], [1, 'bonsai', 38, 17, 1, 1, 0], [1, 'cabinet', 41, 17, 1, 1, 0],
      [1, 'tank', 28, 7, 1, 1, 0], [1, 'tank', 35, 8, 1, 1, 0], [1, 'tank', 21, 20, 1, 1, 0], [1, 'tank', 33, 19, 1, 1, 0], [1, 'tank', 40, 20, 1, 1, 0], [1, 'tank', 20, 7, 1, 1, 0],
      [1, 'lounger', 47, 10, 1, 2, 0], [1, 'lounger', 49, 10, 1, 2, 0], [1, 'yacht_tender', 47, 15, 2, 2, 0], [1, 'crates', 52, 11, 1, 1, 0], [1, 'crates', 52, 16, 1, 1, 0], [1, 'generator', 55, 13, 1, 2, 0], [1, 'boxes', 46, 19, 1, 1, 0],
      [2, 'panel', 41, 12, 1, 3, 0], [2, 'armchair', 39, 13, 1, 1, -PI / 2], [2, 'desk', 35, 16, 2, 1, 0], [2, 'cabinet', 33, 10, 1, 1, 0], [2, 'cabinet', 33, 11, 1, 1, 0], [2, 'sofa', 37, 10, 2, 1, 0], [2, 'bonsai', 33, 17, 1, 1, 0],
      ...[20, 22, 24].flatMap(x => [[2, 'lounger', x, 9, 1, 2, 0], [2, 'lounger', x, 17, 1, 2, PI]]), [2, 'bar', 18, 13, 2, 1, 0], [2, 'vent', 26, 10, 1, 1, 0], [2, 'vent', 26, 17, 1, 1, 0], [2, 'sofa', 29, 16, 2, 1, 0], [2, 'coffee', 30, 11, 1, 1, 0], [2, 'boxes', 17, 9, 1, 1, 0],
      [2, 'heli', 47, 11, 3, 5, 0], [2, 'yacht_raft', 44, 8, 2, 1, 0], [2, 'crates', 44, 19, 2, 1, 0], [2, 'tank', 52, 10, 1, 1, 0], [2, 'yacht_capstan', 52, 17, 1, 1, 0], [2, 'yacht_helm', 54, 13, 1, 2, 0], [2, 'hvac', 45, 13, 1, 2, 0], [2, 'boxes', 49, 9, 1, 1, 0], [2, 'boxes', 49, 18, 1, 1, 0],
      [0, 'engine', 11, 10, 3, 2, 0], [0, 'engine', 11, 16, 3, 2, 0], [0, 'generator', 15, 16, 2, 2, 0], [0, 'toolbox', 17, 18, 2, 1, 0], [0, 'tank', 9, 13, 1, 1, 0], [0, 'tank', 9, 14, 1, 1, 0], [0, 'panel', 19, 10, 1, 3, 0], [0, 'crates', 17, 13, 1, 1, 0],
      [0, 'hbed', 21, 9, 1, 2, 0], [0, 'hbed', 23, 9, 1, 2, 0], [0, 'dining', 24, 16, 2, 1, 0], [0, 'cabinet', 27, 9, 1, 1, 0], [0, 'cabinet', 27, 10, 1, 1, 0], [0, 'boxes', 21, 18, 1, 1, 0], [0, 'cabinet', 27, 17, 1, 1, 0], [0, 'cart', 25, 12, 1, 1, 0],
      ...[34, 39].flatMap(x => [[0, 'bed', x, 9, 2, 2, 0], [0, 'cabinet', x + 3, 9, 1, 1, 0]]),
      ...[29, 34].flatMap(x => [[0, 'bed', x, 17, 2, 2, PI], [0, 'cabinet', x + 3, 18, 1, 1, 0]]),
      [0, 'toilet', 29, 9, 1, 1, 0], [0, 'washbasin', 32, 9, 1, 1, 0], [0, 'toilet', 44, 9, 1, 1, 0], [0, 'washbasin', 45, 9, 1, 1, 0],
      [0, 'shelf', 44, 18, 2, 1, 0], [0, 'bonsai', 33, 14, 1, 1, 0], [0, 'sculpture', 40, 13, 1, 1, 0],
      [0, 'bed', 47, 10, 2, 2, 0], [0, 'desk', 52, 13, 1, 2, 0], [0, 'sofa', 47, 17, 2, 1, PI], [0, 'bookshelf', 50, 10, 1, 1, 0], [0, 'cabinet', 50, 17, 1, 1, 0], [0, 'coffee', 49, 14, 1, 1, 0],
    ],
    decor: [[1, 'lampf', 18.5, 10.6], [1, 'lampf', 18.5, 17.4], [0, 'lampf', 47.6, 12.6]],
    paint(lv, d, T, L) {
      // a steel rail wherever deck meets open water, a tiled lip round the pools
      const out = lv > 0;
      for (let ty = 1; ty < L.h - 1; ty++) for (let tx = 1; tx < L.w - 1; tx++) { const p = L.P(tx, ty); if (!p.floor && !p.low) continue; const x = tx * T, y = ty * T;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (L.get(tx + dx, ty + dy) !== '~') continue; const pool = (lv === 1 && tx > 8 && tx < 14) || (lv === 2 && tx > 25 && tx < 31 && ty > 10 && ty < 17);
          d.fillStyle = pool ? 'rgba(210,225,230,.55)' : out ? 'rgba(215,222,230,.7)' : 'rgba(0,0,0,0)'; if (dx) d.fillRect(dx > 0 ? x + T - 4 : x, y, 4, T); else d.fillRect(x, dy > 0 ? y + T - 4 : y, T, 4); } }
      d.fillStyle = 'rgba(240,235,215,.55)'; d.font = '700 13px sans-serif'; d.textAlign = 'center';
      if (lv === 1) { d.fillText('DOWN', 40 * T, 17.7 * T); d.fillText('UP', 42.5 * T, 15.7 * T); d.fillText('ENGINE ROOM', 15.5 * T, 10.7 * T); d.fillText('SUN DECK', 16.5 * T, 19.7 * T);
        d.save(); d.translate(4.5 * T, 13.5 * T); d.rotate(-PI / 2); d.font = '800 22px serif'; d.fillStyle = 'rgba(240,235,215,.35)'; d.fillText('TABLEAU', 0, 0); d.restore();
        d.strokeStyle = 'rgba(240,235,215,.25)'; d.lineWidth = 3; for (let i = 0; i < 3; i++) { d.beginPath(); d.moveTo((7.3 + i * .25) * T, 9.2 * T); d.lineTo((7.3 + i * .25) * T, 18.8 * T); d.stroke(); }
        d.strokeStyle = 'rgba(210,170,80,.3)'; d.lineWidth = 3; d.strokeRect(20 * T + 6, 12 * T + 6, 8 * T - 12, 4 * T - 12); }
      if (lv === 2) { d.fillText('MAIN DECK', 16.8 * T, 17.9 * T); d.fillText('DOWN', 42.5 * T, 15.7 * T); d.fillStyle = 'rgba(240,235,215,.3)'; for (let x = 44.2; x < 52; x += .8) { d.fillRect(x * T, 8.9 * T, 14, 4); d.fillRect(x * T, 19 * T, 14, 4); } }
      if (lv === 0) { d.fillText('MAIN DECK', 16.6 * T, 9.7 * T); d.fillText('UP', 40 * T, 17.7 * T);
        d.save(); d.beginPath(); d.rect(14 * T, 12 * T, 5 * T, 3 * T); d.clip(); d.strokeStyle = 'rgba(225,185,60,.3)'; d.lineWidth = 6; for (let i = -4; i < 14; i++) { d.beginPath(); d.moveTo(14 * T + i * 22, 15 * T); d.lineTo(14 * T + i * 22 + 3 * T, 12 * T); d.stroke(); } d.restore();
        d.fillStyle = 'rgba(6,6,8,.45)'; d.beginPath(); d.ellipse(13.4 * T, 13.4 * T, 70, 30, .3, 0, 7); d.fill();
        d.strokeStyle = 'rgba(210,170,80,.35)'; d.lineWidth = 3; d.strokeRect(47 * T + 8, 12 * T + 8, 4 * T - 16, 4 * T - 16); }
    },
    objectives: [
      { id: 'cut', text: 'Cut her off: wreck the engines below, or smash the bridge radio', level: 0, ...c(18, 11), kind: 'pickup', label: 'ENGINES', verb: 'SABOTAGE',
        alt: [{ level: 2, ...c(34, 11), label: 'RADIO', verb: 'SMASH', banner: 'RADIO DEAD' }] },
      { id: 'cabin', text: 'Search the chairman\'s cabin on the lower deck', level: 0, ...c(51, 13), kind: 'pickup', label: 'THE CHAIRMAN\'S FILES', lock: 1, after: 'cut' },
      { id: 'vane', text: 'Face Cassius Vane on the helipad', level: 2, x: 51.5 * T, y: 13.5 * T, kind: 'kill', after: 'cabin' },
      { id: 'exfil', text: 'Dive from the swim deck', level: 1, ...c(5, 13.5), kind: 'zone', r: 2 * T, after: 'vane' },
    ],
    bonus: [{ id: 'bonds', text: 'Empty the wall safe in the main salon', level: 1, x: 28.6 * T, y: 16.6 * T, label: 'BEARER BONDS', verb: 'TAKE BONDS', reward: { gold: 400 } }],
    events: [
      { on: 'obj:cut', banner: ['DEAD IN THE WATER', 'Nobody is coming for them now. Find the chairman\'s cabin.'] },
      { on: 'obj:cabin', banner: ['VANE IS ABOARD', 'He is on the helipad. He wants you to come up.'], spawn: ['striker', 'rifle'], at: { level: 0, ...c(44.5, 11) }, to: { level: 0, ...c(49, 13) }, hostile: false },
      { on: 'obj:vane', banner: ['VANE IS DOWN', 'Swim deck. The water is the way home.'] },
    ],
    power: [{ level: 0, x: 14.5 * T, y: 9.14 * T, sx: 14.5 * T, sy: 10.3 * T, fix: 1 }, { level: 2, x: 40.5 * T, y: 17.86 * T, sx: 40.5 * T, sy: 16.7 * T }],
    emergency: [[1, 23.5, 10.4, 3], [1, 33.5, 17.4, 2.6], [1, 41, 16.6, 2.6], [1, 12, 10, 2.6], [0, 14.5, 17.6, 3], [0, 37, 13.5, 3], [0, 24, 17.6, 2.6], [0, 49, 16.4, 2.6], [2, 37.5, 10.6, 3], [2, 48.5, 17.6, 2.6]],
    generator: { level: 0, x: 17.4 * T, y: 16.6 * T },
    cameras: [[1, 18.5, 10.5, .7, .5], [1, 43.4, 17.4, -2.5, .5], [0, 45.5, 13.2, PI, .4], [0, 21.5, 17.5, -1, .5], [2, 34.5, 17.4, -.8, .5]],
    lasers: [[0, 43.5, 13, 43.5, 15, 3.6], [0, 47, 12.5, 51, 12.5, 4.6], [1, 31, 16.5, 37, 16.5, 5]],
    alarms: [{ level: 1, ...c(29.2, 15) }, { level: 0, ...c(28.8, 14) }, { level: 2, ...c(42.2, 16.6) }],
    reinforce: { level: 1, ...c(51, 13.5), squad: ['rifle', 'striker', 'shield', 'striker', 'heavy', 'officer'], banner: ['FOREDECK', 'Kill squad has arrived'] },
    pickups: [['medkit', 1, 8.6, 13.5], ['ammo', 1, 16, 16.5], ['util', 1, 25, 10.6, 'flash'], ['medkit', 1, 40, 10.5], ['ammo', 1, 42.5, 16.6], ['util', 1, 53.5, 13.5, 'smoke'], ['weapon', 1, 43, 12.4, ['auto12', 2]], ['ammo', 1, 31, 19.6],
      ['medkit', 0, 18.5, 17.5], ['ammo', 0, 10.5, 15.5], ['util', 0, 26.5, 12, 'frag'], ['medkit', 0, 22.5, 12.5], ['ammo', 0, 36.5, 9.6], ['weapon', 0, 41.5, 17.5, ['dmr', 3]], ['util', 0, 32.5, 17.6, 'smoke'], ['medkit', 0, 48.5, 15.5],
      ['medkit', 2, 31, 9], ['ammo', 2, 36, 11.5], ['util', 2, 22, 13.5, 'smoke'], ['ammo', 2, 46.5, 18.6], ['medkit', 2, 46.5, 9.4], ['util', 2, 40, 16.5, 'flash']],
    enemies: [
      // main deck
      [1, 'rifle', 12, 10, [[12, 10], [16, 10.4], [16, 17], [12.6, 17.6], [8.6, 16.6], [8.6, 10.6]], { light: 1 }],
      [1, 'guard', 16, 12, null, { face: PI, smoke: 1 }],
      [1, 'rifle', 22, 7.4, [[22, 7.4], [44, 7.4], [46, 13], [44, 7.4]], { light: 1 }],
      [1, 'guard', 43, 19.6, [[43, 19.6], [19, 19.6], [18, 20]], { light: 1 }],
      [1, 'heavy', 25, 13.4, null, { face: PI }], [1, 'guard', 27.6, 11, null, { face: PI }], [1, 'striker', 24, 15.6, [[24, 15.6], [19, 14], [24, 10.4], [28, 13]], {}],
      [1, 'guard', 35.6, 11, null, { face: PI }],
      [1, 'guard', 40, 12, null, { face: -PI / 2, smoke: 1 }],
      [1, 'shield', 41, 15.6, null, { face: PI }],
      [1, 'rifle', 50, 12, [[50, 12], [54, 15], [50, 17.4], [46, 13.4]], { light: 1 }],
      // lower deck
      [0, 'guard', 15, 14, null, { face: 0 }],
      [0, 'rifle', 17, 12, [[17, 12], [10, 12.6], [10, 15], [18, 15]], {}],
      [0, 'striker', 23, 14, null, { face: PI }], [0, 'guard', 25.6, 15, null, { face: -PI / 2, smoke: 1 }],
      [0, 'rifle', 30, 13, [[30, 13], [43, 13], [43, 14], [30, 14]], { light: 1 }],
      [0, 'heavy', 44.6, 14, null, { face: PI }],
      [0, 'officer', 50, 12, [[50, 12], [50, 15.6], [48.6, 13.4]], { name: 'CHIEF OF THE BOAT' }],
      [0, 'guard', 35.6, 17, null, { face: -PI / 2 }],
      // upper deck
      [2, 'guard', 19, 11, [[19, 11], [29, 11.4], [29, 15], [19, 16]], { light: 1 }],
      [2, 'sniper', 16.4, 15, null, { face: 0 }],
      [2, 'officer', 38, 14.6, null, { face: 0, name: 'THE CAPTAIN' }], [2, 'guard', 35, 12, null, { face: PI }],
      [2, 'rifle', 46, 8.4, [[46, 8.4], [36, 8.4], [30, 8.4], [36, 8.4]], {}],
      [2, 'sniper', 53.4, 16, null, { face: PI }],
    ],
    story: {
      pre: [
        { who: 'JUNO', text: 'The Tableau. Forty miles out. The chairman has not touched land in a year.' },
        { who: 'JUNO', text: 'Kill the engines or the radio first. Then nobody comes to help.' },
        { who: 'WRAITH', text: 'And Vane?' },
        { who: 'JUNO', text: 'Aboard. Top deck. He asked the crew to leave the helipad lights on.' },
        { who: 'WRAITH', text: 'He always liked an audience.' },
      ],
      post: [
        { who: 'WRAITH', text: 'He said the Table burned him too. Just slower.' },
        { who: 'JUNO', text: 'The chairman was not aboard. The files say where he sleeps.' },
        { who: 'JUNO', text: 'One door left. They will seal it behind you.' },
      ],
      radio: [
        { at: 'start', who: 'JUNO', text: 'You are on the swim deck. Hatch aft goes down. Stairs go up.' },
        { at: 'obj:cut', who: 'JUNO', text: 'She is deaf and drifting. Chairman\'s cabin, lower deck, forward.' },
        { at: 'obj:cabin', who: 'JUNO', text: 'Files are good. Vane is on the helipad. Long sightlines up there.' },
        { at: 'obj:vane', who: 'JUNO', text: 'Vane is down. Stern. Get in the water.' },
        { at: 'alarm', who: 'JUNO', text: 'Nowhere to run on a boat. For them either.' },
        { at: 'combat', who: 'JUNO', text: 'Glass walls. They see you through the salon.' },
        { at: 'exfil', who: 'JUNO', text: 'Boat is two hundred metres south. Start swimming.' },
      ],
    },
  };
})();
