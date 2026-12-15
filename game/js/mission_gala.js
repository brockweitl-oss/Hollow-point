// Contract "Provenance": a charity auction at the Aldermoor Museum. A social-stealth sandbox on two levels.
// Two names on schedules (the director and his head of security), a public floor you can walk as a guest, staff-only rooms behind it,
// and a handful of authored opportunities per name: rigged hazards, a dosed drink, lures, and a ledge with no rail.
// Everything mission-specific (schedules, rigs, lures, overheard lines, extra exits, authored lockers / vents / radios) lives in this file
// and reaches the engine only through the usual wraps (G.start, G.updateSecurity, Player.update, G.drawHides, Enemy.alertTo, G.cutPower, G.killCam).
'use strict';
(function () {
  const T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), PI = Math.PI, mk = HP.mapKit;
  const props = [];
  // a prop always sits on solid tiles of its own: nothing floats, nothing can be walked through
  const put = (b, lv, key, x, y, w, h, rot, ch) => { b.fill(x, y, x + w - 1, y + h - 1, ch || '='); props.push([lv, key, x, y, w, h, rot || 0]); return b; };

  // ================= level 0: ground floor =================
  const g = mk(60, 44);
  g.fill(0, 0, 59, 43, 'a').rect(0, 0, 59, 43, '#');                                                // the block: street south, alleys west and north, yard east
  g.fill(6, 3, 53, 37, '#');                                                                        // the building
  // --- back of house, north band ---
  g.fill(7, 4, 17, 9, 't').s(12, 10, 'D').s(6, 8, 'D').s(6, 5, 'g').s(6, 6, 'g').s(18, 7, 'D');     // catering kitchen: corridor door, alley door, window, door to staff room
  g.fill(19, 4, 22, 9, '.').s(19, 4, 'S').s(20, 4, 'S').s(21, 10, 'D').s(23, 7, 'D');               // staff stairs and lockers
  g.fill(24, 4, 33, 9, 'w').s(26, 10, 'D').h(27, 31, 3, 'g');                                       // restoration workshop: north light
  g.fill(35, 4, 40, 9, 'e').s(37, 10, 'D').s(41, 7, 'D');                                           // plant and breaker room
  g.fill(42, 4, 45, 9, '.').s(43, 4, 'S').s(44, 4, 'S').s(44, 10, 'D');                             // east stair to the roof
  g.fill(47, 4, 52, 9, '.').s(49, 10, 'D').s(53, 5, 'g').s(53, 6, 'g');                             // security office
  g.fill(7, 11, 52, 12, '.').s(6, 11, 'D').s(53, 12, 'D');                                          // service corridor, staff entrance west, yard door east
  g.s(10, 13, 'D').s(22, 13, 'D').s(37, 13, 'D').s(47, 13, 'D');                                    // corridor to: west gallery, grand gallery (x2), receiving bay
  // --- the public floor ---
  g.fill(7, 14, 17, 29, 'w');                                                                       // west gallery
  g.fill(19, 14, 40, 29, 'm').fill(24, 18, 35, 27, 'r');                                            // grand gallery: the auction floor
  g.v(18, 17, 18, 'm').v(18, 25, 26, 'm').v(18, 20, 23, 'g');                                       // arches and a glazed screen to the west gallery
  g.fill(42, 14, 52, 18, '.').s(41, 16, 'D').s(53, 15, 'D').s(53, 16, 'D');                         // receiving bay and art store, dock doors
  g.fill(42, 20, 52, 29, 'w').v(41, 22, 23, 'm').s(41, 27, 'm').v(41, 24, 25, 'g');                 // east gallery
  g.fill(7, 31, 16, 36, 'w').h(11, 12, 30, 'w').h(9, 14, 37, 'g');                                  // cafe
  g.fill(18, 31, 22, 36, 'r').s(23, 34, 'D').s(20, 30, 'D');                                        // cloakroom
  g.fill(24, 31, 35, 36, 'm').h(29, 30, 30, 'm').h(29, 30, 37, 'D').h(25, 27, 37, 'g').h(32, 34, 37, 'g').h(25, 26, 31, 'S');   // entrance hall, front doors, grand stair
  g.fill(37, 31, 41, 36, 't').s(36, 33, 'D').s(39, 37, 'g').h(40, 41, 33, '#');                     // toilets
  g.fill(43, 31, 52, 36, 'r').h(47, 48, 30, 'w').h(45, 50, 37, 'g');                                // print room
  g.s(5, 24, 'S');                                                                                  // fire escape in the west alley
  // --- furniture ---
  put(g, 0, 'desk', 29, 16, 2, 1);                                                                  // the rostrum
  for (const y of [19, 21, 23, 25]) for (const x of [23, 25, 33, 35]) put(g, 0, 'seats', x, y, 2, 1);
  put(g, 0, 'sculpture', 20, 20, 1, 1); put(g, 0, 'sculpture', 39, 20, 1, 1); put(g, 0, 'sculpture', 20, 28, 1, 1); put(g, 0, 'sculpture', 39, 28, 1, 1);
  put(g, 0, 'cabinet', 25, 14, 1, 1); put(g, 0, 'cabinet', 34, 14, 1, 1); put(g, 0, 'bartable', 22, 28, 2, 1); put(g, 0, 'bartable', 36, 28, 2, 1);
  g.s(21, 17, '#').s(38, 17, '#').s(21, 26, '#').s(38, 26, '#');                                    // columns
  put(g, 0, 'sofa', 11, 17, 2, 1); put(g, 0, 'sofa', 11, 26, 2, 1, PI); g.h(11, 13, 21, 'g'); put(g, 0, 'statue', 11, 22, 2, 1);
  put(g, 0, 'cabinet', 7, 19, 1, 1); put(g, 0, 'cabinet', 7, 24, 1, 1); put(g, 0, 'sculpture', 16, 14, 1, 1); put(g, 0, 'sculpture', 8, 29, 1, 1); put(g, 0, 'sculpture', 16, 29, 1, 1);
  put(g, 0, 'sofa', 46, 24, 2, 1); put(g, 0, 'cabinet', 52, 22, 1, 1); put(g, 0, 'cabinet', 52, 27, 1, 1); put(g, 0, 'sculpture', 44, 28, 1, 1); put(g, 0, 'statue', 48, 20, 2, 1); put(g, 0, 'sculpture', 51, 29, 1, 1);
  put(g, 0, 'crates', 45, 15, 2, 1); put(g, 0, 'crates', 48, 14, 2, 1); put(g, 0, 'boxes', 52, 18, 1, 1); put(g, 0, 'cart', 43, 18, 1, 1); put(g, 0, 'shelf', 48, 18, 2, 1);
  put(g, 0, 'desk', 31, 32, 3, 1); put(g, 0, 'bonsai', 24, 36, 1, 1); put(g, 0, 'bonsai', 35, 36, 1, 1); put(g, 0, 'sofa', 32, 35, 2, 1, PI);
  put(g, 0, 'bar', 18, 33, 3, 1); put(g, 0, 'shelf', 18, 36, 2, 1); put(g, 0, 'shelf', 21, 36, 2, 1); put(g, 0, 'cabinet', 18, 31, 1, 1);
  put(g, 0, 'cabinet', 37, 36, 1, 1); put(g, 0, 'cabinet', 38, 36, 1, 1); put(g, 0, 'cabinet', 37, 31, 1, 1);
  put(g, 0, 'bar', 7, 33, 3, 1); put(g, 0, 'shelf', 7, 31, 2, 1); put(g, 0, 'coffee', 12, 34, 2, 1); put(g, 0, 'coffee', 15, 32, 1, 1); put(g, 0, 'sofa', 13, 36, 2, 1, PI); put(g, 0, 'bonsai', 16, 36, 1, 1);
  put(g, 0, 'cabinet', 45, 33, 1, 1); put(g, 0, 'cabinet', 50, 33, 1, 1); put(g, 0, 'bookshelf', 43, 31, 2, 1); put(g, 0, 'bookshelf', 51, 31, 2, 1); put(g, 0, 'sofa', 47, 35, 2, 1, PI);
  put(g, 0, 'dining', 10, 6, 2, 1); put(g, 0, 'dining', 12, 6, 2, 1); put(g, 0, 'shelf', 9, 4, 2, 1); put(g, 0, 'cabinet', 12, 4, 1, 1); put(g, 0, 'cabinet', 13, 4, 1, 1); put(g, 0, 'cart', 16, 6, 1, 1); put(g, 0, 'cart', 9, 9, 1, 1); put(g, 0, 'cabinet', 17, 9, 1, 1);
  put(g, 0, 'sofa', 19, 8, 1, 2); put(g, 0, 'tmachine', 22, 9, 1, 1);
  put(g, 0, 'desk', 27, 6, 3, 1); put(g, 0, 'shelf', 32, 4, 2, 1); put(g, 0, 'vent', 33, 7, 1, 1); put(g, 0, 'crates', 24, 4, 2, 1); put(g, 0, 'toolbox', 24, 9, 1, 1); put(g, 0, 'cart', 31, 8, 1, 1);
  put(g, 0, 'generator', 35, 4, 2, 2); put(g, 0, 'tank', 35, 8, 1, 2); put(g, 0, 'toolbox', 40, 4, 1, 1); put(g, 0, 'hvac', 39, 8, 2, 1);
  put(g, 0, 'boxes', 42, 9, 1, 1); put(g, 0, 'cabinet', 45, 6, 1, 1);
  put(g, 0, 'panel', 48, 4, 3, 1); put(g, 0, 'desk', 50, 7, 2, 1); put(g, 0, 'cabinet', 47, 9, 1, 1); put(g, 0, 'cabinet', 52, 4, 1, 1);
  put(g, 0, 'cart', 16, 12, 1, 1); put(g, 0, 'boxes', 32, 11, 1, 1); put(g, 0, 'cart', 42, 12, 1, 1);
  // outside
  put(g, 0, 'boxes', 1, 14, 1, 1); put(g, 0, 'crates', 1, 30, 2, 1); put(g, 0, 'crates', 4, 36, 2, 1); put(g, 0, 'boxes', 5, 2, 1, 1); put(g, 0, 'crates', 20, 1, 2, 1); put(g, 0, 'boxes', 40, 2, 1, 1);
  put(g, 0, 'container_a', 55, 15, 4, 2); put(g, 0, 'crates', 55, 20, 2, 1); put(g, 0, 'boxes', 58, 8, 1, 1); put(g, 0, 'crates', 57, 30, 2, 1); put(g, 0, 'boxes', 54, 36, 1, 1);
  put(g, 0, 'bonsai', 25, 38, 2, 1); put(g, 0, 'bonsai', 33, 38, 2, 1); put(g, 0, 'container_c', 14, 41, 4, 2); put(g, 0, 'container_b', 44, 41, 4, 2);

  // ================= level 1: mezzanine, offices, roofs =================
  const u = mk(60, 44);
  u.fill(6, 3, 17, 37, '=').fill(7, 4, 17, 36, ',');                                                // west roof: the sculpture terrace, parapet all round
  u.fill(42, 3, 53, 37, '=').fill(42, 4, 52, 36, 'o');                                              // east roof: plant
  u.fill(18, 3, 41, 37, '#');                                                                       // the upper storey of the central block
  u.fill(19, 4, 22, 9, '.').s(19, 4, 'S').s(20, 4, 'S').s(21, 10, 'D').s(23, 7, 'D');               // stair landing
  u.fill(24, 4, 33, 9, 'r').s(28, 10, 'D').h(26, 31, 3, 'g').s(34, 6, 'D');                         // director's office
  u.fill(35, 4, 40, 9, '.').s(37, 10, 'D');                                                         // lighting booth
  u.fill(19, 11, 40, 12, 'w').s(18, 11, 'D').s(41, 12, 'D').s(20, 13, 'D').s(39, 13, 'D');          // upper corridor: out to both roofs, down to the mezzanine
  u.fill(19, 14, 40, 29, 'w').rect(22, 17, 37, 26, 'g').fill(23, 18, 36, 25, ' ');                  // mezzanine ring round the atrium, glass balustrade
  u.s(18, 22, 'D').s(41, 22, 'D').s(20, 30, 'D').s(39, 30, 'D');
  u.fill(19, 31, 40, 36, 'r').h(25, 26, 31, 'S').h(23, 36, 37, 'g').s(18, 33, 'D').s(41, 33, 'D');  // members' lounge over the entrance hall
  // open ledges: no parapet here, the roof just stops
  u.h(10, 13, 3, ',').v(6, 9, 12, ',').v(53, 28, 31, 'o').h(46, 49, 37, 'o');
  u.s(6, 6, 'A').s(6, 18, 'A').s(53, 6, 'A').s(53, 22, 'A');                                        // rope anchors
  u.s(7, 24, 'H').h(43, 44, 4, 'H');                                                                // fire escape head, east stair hatch
  u.fill(10, 18, 13, 21, 'g').fill(45, 23, 49, 26, 'g');                                            // skylights over the side galleries
  // furniture
  put(u, 1, 'cabinet', 22, 9, 1, 1);
  put(u, 1, 'desk', 27, 6, 3, 1); put(u, 1, 'cabinet', 33, 5, 1, 1); put(u, 1, 'bookshelf', 32, 4, 2, 1); put(u, 1, 'sofa', 30, 9, 2, 1, PI); put(u, 1, 'armchair', 25, 8, 1, 1); put(u, 1, 'bonsai', 33, 9, 1, 1);
  put(u, 1, 'panel', 36, 4, 3, 1); put(u, 1, 'cabinet', 35, 9, 1, 1); put(u, 1, 'cabinet', 40, 9, 1, 1);
  put(u, 1, 'bonsai', 30, 12, 1, 1); put(u, 1, 'cabinet', 24, 12, 1, 1);
  put(u, 1, 'toolbox', 29, 16, 2, 1); put(u, 1, 'sofa', 19, 19, 1, 2); put(u, 1, 'sofa', 40, 18, 1, 2); put(u, 1, 'sculpture', 19, 29, 1, 1); put(u, 1, 'sculpture', 40, 14, 1, 1); put(u, 1, 'boxes', 33, 28, 1, 1);
  put(u, 1, 'bar', 20, 35, 3, 1); put(u, 1, 'sofa', 29, 33, 2, 1); put(u, 1, 'coffee', 29, 34, 2, 1); put(u, 1, 'sofa', 29, 35, 2, 1, PI); put(u, 1, 'armchair', 33, 32, 1, 1); put(u, 1, 'gpiano', 36, 35, 2, 1); put(u, 1, 'bonsai', 40, 36, 1, 1); put(u, 1, 'bonsai', 19, 36, 1, 1);
  put(u, 1, 'fountain', 11, 27, 2, 2); put(u, 1, 'sculpture', 9, 8, 1, 1); put(u, 1, 'sculpture', 15, 13, 1, 1); put(u, 1, 'sculpture', 9, 15, 1, 1); put(u, 1, 'sculpture', 15, 25, 1, 1); put(u, 1, 'statue', 11, 10, 2, 1);
  put(u, 1, 'sofa', 11, 32, 2, 1); put(u, 1, 'sofa', 14, 7, 2, 1); put(u, 1, 'bonsai', 7, 36, 1, 1); put(u, 1, 'bonsai', 17, 36, 1, 1); put(u, 1, 'bonsai', 17, 4, 1, 1); put(u, 1, 'bonsai', 7, 14, 1, 1); put(u, 1, 'bartable', 14, 34, 2, 1); put(u, 1, 'bonsai', 16, 18, 1, 1);
  put(u, 1, 'hvac', 46, 8, 3, 2, 0, '#'); put(u, 1, 'tank', 50, 18, 2, 2, 0, '#'); put(u, 1, 'vent', 44, 15, 1, 1); put(u, 1, 'vent', 50, 30, 1, 1); put(u, 1, 'dish', 51, 5, 1, 1); put(u, 1, 'crates', 45, 32, 2, 1); put(u, 1, 'boxes', 43, 28, 1, 1); put(u, 1, 'hvac', 43, 18, 2, 1); put(u, 1, 'toolbox', 51, 34, 1, 1);

  // ================= people =================
  const civs = []; const civ = (x, y, f) => civs.push([0, x * T, y * T, 'idle', f]);
  for (const y of [20.5, 22.5, 24.5, 26.5]) for (const x of [23.6, 24.6, 26, 33.4, 35, 36.4]) if ((x * 7 + y * 3 | 0) % 5) civ(x, y, -PI / 2);
  for (const [x, y, f] of [[28.2, 28.3, -PI / 2], [29.4, 28.6, -PI / 2], [31, 28.2, -PI / 2], [23.6, 29.4, 0], [24.8, 29.4, PI], [35.2, 29.4, 0], [36.4, 29.4, PI], [20.6, 22.5, 0], [39.4, 21.4, PI],
    [10, 18.6, -PI / 2], [13.6, 18.6, -PI / 2], [9.6, 24.5, 0], [14.5, 27.6, PI / 2], [12.5, 24.4, -PI / 2],
    [45.4, 22.5, -.4], [49.5, 22, -PI / 2], [50.5, 26.6, 0], [47, 26, -PI / 2],
    [9.6, 34.6, -PI / 2], [11, 35.5, PI], [14.4, 33.2, .4], [8.6, 35.4, -PI / 2],
    [27, 34.6, 0], [28.4, 34.8, PI], [33.5, 33.6, -PI / 2], [46.5, 32.6, -PI / 2], [49, 34.6, -.6]]) civ(x, y, f);

  // The porter and two bidders use the same collision, panic and witness rules as other guests.
  civs.push([0, 20.5 * T, 34.5 * T, 'porter', 0],
    [0, 28.5 * T, 33.5 * T, 'bidder', -PI / 2], [0, 31.5 * T, 33.5 * T, 'bidder', -PI / 2]);
  const publicRooms = [[19, 14, 40, 29], [7, 14, 18, 29], [41, 20, 52, 29], [24, 30, 35, 37], [18, 30, 23, 36], [7, 30, 16, 36], [36, 31, 41, 36], [43, 30, 52, 36], [1, 38, 58, 42]];
  const porterRooms = publicRooms.concat([[7, 11, 52, 13], [24, 4, 33, 10], [41, 14, 52, 19]]);
  const M = HP.missions.gala = {
    id: 'gala', name: 'PROVENANCE', act: 'ACT II', type: 'SANDBOX HIT', par: 720, art: 'c_gala', noSeal: true, maxAlarms: 1,
    alarmFail: 'The alarm went twice. The gala was cleared and both names left under escort.',
    brief: 'The Aldermoor Museum is holding its charity auction tonight. Ansel Corvin, the director, writes the paperwork that turns the Table\'s stolen pictures into clean ones. Viktor Hale, his head of security, buries whoever asks about it. Both are in the building until the last lot. Out front it is two hundred guests and champagne: walk, keep the gun quiet, and nobody looks twice. Take the auction porter’s pass at the cloakroom to walk the staff corridor, restoration workshop and receiving bay. Behind the other staff doors it is cameras and Hale\'s men. Each of them keeps a routine. Learn it. How they die is up to you.',
    intro: 'The Aldermoor Museum. 9:40 PM. Lot four of nineteen.',
    rain: 0, ambient: [0.15, 0.14, 0.17], outMul: [.9, 1.3], visAdd: [.03, .05], base: ['#08080b', '#0a0e17'], levelNames: ['GROUND FLOOR', 'MEZZANINE AND ROOF'], grade: 'rgba(170,120,60,.12)',
    levels: [g.rows(), u.rows()], start: { level: 0, ...c(42, 40), ang: PI }, floors: { 0: ['marble', 'wood', 'carpet', 'tile', 'concrete', 'metal', 'asphalt'], 1: ['wood', 'carpet', 'concrete', 'roof'] },
    links: [
      { type: 'stairs', a: { level: 0, x: 20 * T, y: 4.5 * T }, b: { level: 1, x: 20 * T, y: 4.5 * T } },       // staff stairs
      { type: 'stairs', a: { level: 0, x: 44 * T, y: 4.5 * T }, b: { level: 1, x: 44 * T, y: 4.5 * T } },       // east stair to the roof hatch
      { type: 'stairs', a: { level: 0, x: 26 * T, y: 31.5 * T }, b: { level: 1, x: 26 * T, y: 31.5 * T } },     // grand stair
      { type: 'stairs', a: { level: 0, ...c(5, 24) }, b: { level: 1, ...c(7, 24) } },                           // fire escape
    ],
    anchors: [
      { tx: 6, ty: 6, dir: PI, land: { ...c(4.6, 6) }, hang: true, breach: { ...c(7.6, 6) }, glass: [6, 6] },    // over the kitchen window
      { tx: 6, ty: 18, dir: PI, land: { ...c(4.4, 18) } },
      { tx: 53, ty: 6, dir: 0, land: { ...c(54.4, 6) }, hang: true, breach: { ...c(51.4, 6) }, glass: [53, 6] }, // over the security office window
      { tx: 53, ty: 22, dir: 0, land: { ...c(54.6, 22) } },
    ],
    guest: { level: 0, get zones() {
      return G.mission === M && G.obj?.porter?.done ? porterRooms : publicRooms;
    } },
    lights: [
      // the auction floor: house lights down, a hard pool on the rostrum, spots on the art, dark between the columns
      [0, 30, 15.2, 4.2, '#fff0d8', .95, 1], [0, 30, 23, 6.5, '#ffd9a0', .6, 1], [0, 30, 28.6, 3.6, '#ffd9a0', .6, 1], [0, 20.5, 20.6, 2.4, '#ffe6c0', .8, 1], [0, 39.5, 20.6, 2.4, '#ffe6c0', .8, 1], [0, 23, 28.4, 2.6, '#ffcf8a', .6, 1], [0, 37, 28.4, 2.6, '#ffcf8a', .6, 1],
      // side galleries: picture lights and whatever comes down through the skylights
      [0, 8.5, 16, 2.8, '#ffe6c0', .7, 1], [0, 12, 23.4, 3, '#ffe6c0', .75, 1], [0, 15.5, 27.6, 2.8, '#ffe6c0', .6, 1], [0, 12, 19.5, 3.4, '#cfe3ff', .3, 0],
      [0, 49, 21.4, 3, '#ffe6c0', .75, 1], [0, 44.5, 27.4, 2.6, '#ffe6c0', .6, 1], [0, 47.5, 25, 3.4, '#cfe3ff', .3, 0],
      // front of house
      [0, 30, 34, 5.5, '#fff0d8', .9, 1], [0, 20.5, 34.6, 2.8, '#ffcf8a', .55, 1], [0, 38.6, 34, 3, '#e8f4ff', .8, 1, 1], [0, 11.5, 34, 4.5, '#ffb35c', .7, 1], [0, 47.5, 33.5, 3.6, '#ffe6c0', .45, 1],
      // back of house: strip lights with gaps between them
      [0, 12, 7.6, 5, '#e8f4ff', .9, 1], [0, 21, 7, 3, '#dfeaff', .55, 1, 1], [0, 28.5, 7.4, 3.4, '#fff4e0', .95, 1], [0, 25, 8.6, 2.2, '#dfeaff', .35, 1], [0, 37.6, 6.6, 3, '#ff8a3a', .45, 1, 1], [0, 43.6, 7, 2.6, '#dfeaff', .5, 1], [0, 49.6, 6.2, 4, '#7fd6ff', .75, 1],
      [0, 10, 11.6, 3, '#dfeaff', .65, 1], [0, 24, 11.6, 3, '#dfeaff', .6, 1, 1], [0, 36, 11.6, 3, '#dfeaff', .65, 1], [0, 48.6, 11.6, 3, '#dfeaff', .6, 1],
      [0, 47.4, 16.4, 4.5, '#dfeaff', .7, 1], [0, 52, 15.6, 2.4, '#ffa040', .5, 1],
      // outside
      [0, 30, 39, 5.5, '#ffd9a0', .85, 1], [0, 10, 40.4, 4, '#ffa040', .5, 1], [0, 49, 39.6, 4, '#ffa040', .5, 1], [0, 3.4, 10.6, 3, '#ffa040', .45, 1, 1], [0, 3.4, 28, 3, '#ffa040', .35, 1], [0, 30, 1.6, 3.2, '#cfe3ff', .3, 1], [0, 56, 13.4, 4.5, '#cfe3ff', .65, 1], [0, 56.4, 32, 3.4, '#ffa040', .4, 1],
      // upstairs
      [1, 21, 7, 3, '#dfeaff', .55, 1], [1, 28.5, 7.4, 3.8, '#ffcf8a', .8, 1], [1, 25.4, 8.6, 2, '#ffb35c', .35, 1], [1, 37.6, 6.2, 3.4, '#7fe0c0', .6, 1], [1, 22.6, 11.6, 2.8, '#ffe6c0', .5, 1], [1, 36, 11.6, 2.8, '#ffe6c0', .5, 1],
      [1, 30, 21.5, 9.5, '#ffd9a0', .42, 0], [1, 19.6, 15, 2.2, '#ffe6c0', .45, 1], [1, 39.6, 28, 2.2, '#ffe6c0', .45, 1],
      [1, 21.6, 33.4, 3.8, '#ffb35c', .7, 1], [1, 31, 34, 4.4, '#ffd9a0', .55, 1], [1, 26, 32, 2.4, '#fff0d8', .55, 1], [1, 38, 33, 3, '#ffcf8a', .4, 1],
      // roofs: mostly dark. lanterns in the sculpture garden, the fountain, the glow that comes up through the skylights
      [1, 12, 13.6, 3.2, '#ffb35c', .5, 1], [1, 12, 28, 3.6, '#40d0e0', .45, 0], [1, 12, 20, 3.6, '#ffe6c0', .4, 0], [1, 16.4, 22.5, 2.2, '#ffa040', .45, 1], [1, 16.4, 33.5, 2.2, '#ffa040', .45, 1], [1, 12.6, 33.4, 2.6, '#ffb35c', .35, 1],
      [1, 44, 5.6, 2.4, '#ff4030', .5, 1, 1], [1, 47.5, 25, 3.6, '#ffe6c0', .38, 0], [1, 49.6, 12.6, 2.4, '#9fd0ff', .45, 1], [1, 43, 22.5, 2.2, '#ffa040', .4, 1], [1, 43, 33.5, 2.2, '#ffa040', .4, 1],
    ],
    props,
    decor: [[0, 'lampf', 30.4, 5.3], [1, 'lampf', 26.4, 5.4], [1, 'lampf', 39.4, 32.6], [0, 'bonsai', 19.6, 14.6], [0, 'bonsai', 40.4, 14.6]],
    paint(lv, d, T, L) {
      const lab = (s, x, y, a, size) => { d.save(); d.translate(x * T, y * T); if (a) d.rotate(a); d.fillStyle = 'rgba(235,225,190,.34)'; d.font = '700 ' + (size || 13) + 'px sans-serif'; d.textAlign = 'center'; d.fillText(s, 0, 0); d.restore(); };
      const hatch = (x, y, w, h, a) => { d.save(); d.beginPath(); d.rect(x * T, y * T, w * T, h * T); d.clip(); d.strokeStyle = 'rgba(225,185,60,' + (a || .4) + ')'; d.lineWidth = 6; for (let i = -h * T; i < w * T + h * T; i += 20) { d.beginPath(); d.moveTo(x * T + i, (y + h) * T); d.lineTo(x * T + i + h * T, y * T); d.stroke(); } d.restore(); };
      const sky = (x0, y0, w, h) => { d.fillStyle = 'rgba(16,22,30,.96)'; d.fillRect(x0 * T, y0 * T, w * T, h * T); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gx = (x0 + x) * T + 4, gy = (y0 + y) * T + 4, gr = d.createLinearGradient(gx, gy, gx + T, gy + T); gr.addColorStop(0, 'rgba(255,225,170,.34)'); gr.addColorStop(.5, 'rgba(150,190,220,.2)'); gr.addColorStop(1, 'rgba(255,225,170,.28)'); d.fillStyle = gr; d.fillRect(gx, gy, T - 8, T - 8); d.fillStyle = 'rgba(255,255,255,.2)'; d.fillRect(gx + 5, gy + 5, 12, 2); } d.strokeStyle = 'rgba(190,200,212,.5)'; d.lineWidth = 3; d.strokeRect(x0 * T + 2, y0 * T + 2, w * T - 4, h * T - 4); };
      if (lv === 0) {
        // red carpet from the kerb to the doors, the aisle up to the rostrum
        d.fillStyle = 'rgba(120,16,24,.7)'; d.fillRect(29 * T + 6, 37.9 * T, 2 * T - 12, 4.2 * T); d.fillRect(29 * T + 6, 30.6 * T, 2 * T - 12, 6.4 * T);
        d.fillStyle = 'rgba(200,160,70,.55)'; d.fillRect(29 * T + 6, 30.6 * T, 3, 11.5 * T); d.fillRect(31 * T - 9, 30.6 * T, 3, 11.5 * T);
        d.strokeStyle = 'rgba(210,170,80,.3)'; d.lineWidth = 3; d.strokeRect(24 * T + 8, 18 * T + 8, 12 * T - 16, 10 * T - 16);
        // what hangs over the rostrum throws a shadow on it
        const gr = d.createRadialGradient(30 * T, 15.1 * T, 6, 30 * T, 15.1 * T, 70); gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.fillRect(28 * T, 13.6 * T, 4 * T, 3 * T);
        d.strokeStyle = 'rgba(210,170,80,.45)'; d.lineWidth = 2; d.strokeRect(29.2 * T, 13.9 * T, 1.6 * T, 5);                                    // the star lot on the wall behind him
        // velvet rope across the grand stair
        d.strokeStyle = 'rgba(150,24,34,.9)'; d.lineWidth = 4; d.beginPath(); d.moveTo(24.2 * T, 32.3 * T); d.quadraticCurveTo(26 * T, 32.7 * T, 27.8 * T, 32.3 * T); d.stroke(); d.fillStyle = 'rgba(210,170,80,.9)'; d.fillRect(24.1 * T - 3, 32.2 * T - 3, 7, 7); d.fillRect(27.8 * T - 3, 32.2 * T - 3, 7, 7);
        lab('STAFF ONLY', 10.5, 14.5); lab('STAFF ONLY', 22.5, 14.5); lab('STAFF ONLY', 37.5, 14.5); lab('STAFF ONLY', 42.6, 17.4, -PI / 2, 11); lab('MEZZANINE CLOSED', 26, 33.2, 0, 10);
        lab('KITCHEN', 12.5, 9.7, 0, 11); lab('STAIRS', 21.5, 9.7, 0, 11); lab('RESTORATION', 26.5, 9.7, 0, 11); lab('PLANT', 37.5, 9.7, 0, 11); lab('ROOF', 44.5, 9.7, 0, 11); lab('SECURITY', 49.5, 9.7, 0, 11);
        lab('CLOAKROOM', 20.5, 32.4, 0, 10); lab('RECEIVING', 47.5, 17.6, 0, 12); lab('FIRE ESCAPE', 4.2, 25.6, 0, 9);
        // the hoist in the receiving bay: a rail on the ceiling, a load in the air, a painted keep-clear box under it
        hatch(45, 16, 2, 1.2, .5); d.strokeStyle = 'rgba(20,22,26,.8)'; d.lineWidth = 5; d.beginPath(); d.moveTo(43 * T, 16.6 * T); d.lineTo(52.8 * T, 16.6 * T); d.stroke(); d.fillStyle = 'rgba(0,0,0,.4)'; d.fillRect(45.2 * T, 16.1 * T, 1.6 * T, 1.1 * T);
        // dock apron, kerb marks, the cars that are yours
        hatch(54, 14.6, 1, 2.8, .4); lab('LOADING', 54.6, 19.4, -PI / 2, 15);
        d.fillStyle = 'rgba(235,225,190,.3)'; for (let x = 3; x < 57; x += 3) d.fillRect(x * T, 40.4 * T, 1.3 * T, 4);
        for (const [x, y, s] of [[6.5, 40.5, 'YOUR CAR'], [56.5, 40.2, 'SERVICE GATE'], [3.5, 1.8, 'ALLEY']]) { d.strokeStyle = 'rgba(127,224,160,.4)'; d.lineWidth = 3; d.setLineDash([10, 8]); d.strokeRect((x - 1.3) * T, (y - 1) * T, 2.6 * T, 2 * T); d.setLineDash([]); lab(s, x, y + .1, 0, 10); }
        // drains in the plant room floor, the bench lamp pool in restoration
        d.fillStyle = 'rgba(10,12,14,.7)'; d.fillRect(37.6 * T, 6.6 * T, 22, 22); d.strokeStyle = 'rgba(120,125,135,.4)'; d.lineWidth = 1; for (let i = 0; i < 4; i++) { d.beginPath(); d.moveTo(37.6 * T + 3 + i * 5.5, 6.6 * T + 2); d.lineTo(37.6 * T + 3 + i * 5.5, 6.6 * T + 20); d.stroke(); }
      } else {
        // the atrium: you are looking down at the auction floor
        const x0 = 23 * T, y0 = 18 * T, w = 14 * T, h = 8 * T; d.fillStyle = '#0c0b0c'; d.fillRect(x0, y0, w, h);
        const gr = d.createRadialGradient(30 * T, 22 * T, 10, 30 * T, 22 * T, 7 * T); gr.addColorStop(0, 'rgba(255,214,150,.3)'); gr.addColorStop(.6, 'rgba(160,110,60,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.fillRect(x0, y0, w, h);
        d.fillStyle = 'rgba(120,16,24,.28)'; d.fillRect(29.3 * T, y0, 1.4 * T, h); d.fillStyle = 'rgba(0,0,0,.4)'; for (const y of [19, 21, 23]) for (const x of [24, 26.4, 31.6, 34]) d.fillRect(x * T, y * T + 12, 1.8 * T, 14);
        // the mobile: bronze plates on a wire, hanging in the well from the winch on the north side
        d.strokeStyle = 'rgba(30,30,34,.9)'; d.lineWidth = 2; d.beginPath(); d.moveTo(30 * T, 17.2 * T); d.lineTo(30 * T, 19.4 * T); d.stroke();
        for (const [dx, dy, r, a] of [[0, 0, 26, .3], [-36, 18, 17, 1.1], [34, 22, 19, -.6], [-10, 44, 14, .2], [20, -20, 12, 2]]) { d.save(); d.translate(30 * T + dx, 19.6 * T + dy); d.rotate(a); d.fillStyle = 'rgba(150,104,52,.92)'; d.beginPath(); d.ellipse(0, 0, r, r * .46, 0, 0, 7); d.fill(); d.fillStyle = 'rgba(255,220,150,.3)'; d.beginPath(); d.ellipse(-r * .2, -r * .1, r * .5, r * .16, 0, 0, 7); d.fill(); d.restore(); }
        sky(10, 18, 4, 4); sky(45, 23, 5, 4);
        lab('SCULPTURE TERRACE', 12, 16.6, 0, 12); lab('NO RAIL', 11.9, 4.8, 0, 9); lab('NO RAIL', 52.2, 30.1, -PI / 2, 9); lab('FIRE ESCAPE', 8.6, 25.7, 0, 9); lab('ROOF ACCESS', 44, 6.2, 0, 9);
        lab('DIRECTOR', 28.5, 9.7, 0, 11); lab('LIGHTING', 37.5, 9.7, 0, 11); lab('MEMBERS', 22.5, 32.2, 0, 10);
        hatch(10, 3, 4, .5, .35); hatch(53, 28, .5, 4, .35);
      }
    },
    objectives: [
      { id: 'corvin', text: 'Eliminate Ansel Corvin, the director', level: 0, ...c(29.5, 14.5), kind: 'kill' },
      { id: 'hale', text: 'Eliminate Viktor Hale, head of security', level: 0, ...c(49.5, 5.5), kind: 'kill' },
      { id: 'exfil', text: 'Leave: your car on the corner, the service gate or the north alley', level: 0, ...c(6, 40), kind: 'zone', r: 2 * T, after: 'hale' },
    ],
    bonus: [
      { id: 'porter', text: 'Collect the auction porter’s pass in the cloakroom', level: 0, ...c(20, 34), label: 'PORTER PASS', verb: 'TAKE PASS', reward: { gold: 25 } },
      { id: 'file', text: 'Photograph the provenance file on the director\'s desk', level: 1, x: 28.5 * T, y: 5.4 * T, label: 'PROVENANCE FILE', verb: 'PHOTOGRAPH', reward: { gold: 400 } },
      { id: 'accidents', text: 'Both deaths look like accidents', reward: { gold: 350 } },
      { id: 'quiet', text: 'No panic on the auction floor', reward: { gold: 200 } },
    ],
    events: [
      { on: 'obj:corvin', banner: ['THE DIRECTOR IS DOWN', 'One name left, or the way out.'] },
      { on: 'obj:hale', banner: ['THE KEEPER IS DOWN', 'One name left, or the way out.'] },
    ],
    power: [{ level: 0, x: 38.5 * T, y: 4.14 * T, sx: 38.5 * T, sy: 5.3 * T, fix: 1 }, { level: 1, x: 39.5 * T, y: 4.14 * T, sx: 39.5 * T, sy: 5.3 * T }],
    emergency: [[0, 30, 29.4, 3], [0, 12, 13.6, 2.6], [0, 30, 11.5, 3], [0, 47, 13.6, 2.6], [0, 30, 36.4, 3], [0, 38, 9.4, 2.2], [1, 30, 11.5, 3], [1, 26, 32, 2.6], [1, 44, 5, 2.4], [1, 20, 22, 2.4]],
    generator: { level: 1, x: 49.6 * T, y: 13.6 * T },
    // the security room (secroom.js): the operator's console on the monitor wall, his chair, the corridor door and the man on it
    secroom: { level: 0, console: [48, 4], post: [48, 5], door: [49, 10], guard: [50, 11] },
    cameras: [[0, 7.4, 12.6, -.25, .3], [0, 30.5, 11.1, PI / 2, .95], [0, 52.6, 11.3, PI - .1, .3], [0, 42.4, 14.4, .55, .45], [0, 33.6, 9.6, -2.55, .4],
      [1, 19.4, 12.6, -.2, .35], [1, 24.4, 4.5, .75, .4], [1, 27.7, 31.4, PI / 2 + .25, .5], [1, 46, 4.4, 2.3, .4]],
    lasers: [[0, 42.7, 14, 42.7, 19, 3.8], [1, 27, 8.6, 30, 8.6, 4.6]],
    alarms: [{ level: 0, x: 47.5 * T, y: 4.3 * T }, { level: 0, x: 18.5 * T, y: 11.3 * T }, { level: 0, x: 24.4 * T, y: 33.5 * T }, { level: 1, x: 40.4 * T, y: 11.4 * T }],
    reinforce: { level: 0, ...c(30, 40), squad: ['rifle', 'shield', 'striker', 'striker', 'heavy', 'officer'], banner: ['FRONT STEPS', 'Kill squad has arrived'] },
    civs, civExit: [{ level: 0, ...c(30, 41) }, { level: 0, ...c(56, 40) }],
    pickups: [['medkit', 0, 8.5, 5.5], ['ammo', 0, 21.5, 6], ['util', 0, 39.5, 5.6, 'smoke'], ['medkit', 0, 43, 6], ['ammo', 0, 52.4, 8.5], ['util', 0, 51.5, 14.5, 'flash'], ['medkit', 0, 38.5, 35.4], ['ammo', 0, 3, 34], ['util', 0, 57.5, 21.6, 'frag'], ['weapon', 0, 50.6, 18.4, ['pdw', 2]], ['ammo', 0, 19.5, 35.4],
      ['medkit', 1, 22.4, 5.5], ['ammo', 1, 39.5, 8.4], ['util', 1, 25.5, 9.4, 'flash'], ['medkit', 1, 38.5, 36.2], ['ammo', 1, 51.5, 7.5], ['util', 1, 8.5, 35.4, 'smoke'], ['weapon', 1, 32.4, 8.4, ['stiletto', 3]], ['ammo', 1, 20, 28.5]],
    enemies: [
      // outside
      [0, 'guard', 27.8, 38.4, null, { face: PI / 2 }], [0, 'guard', 31.2, 38.4, null, { face: PI / 2 }],
      [0, 'rifle', 3, 6, [[3, 6], [3, 34], [3, 20]], { light: 1 }],
      [0, 'rifle', 12, 1.4, [[12, 1.4], [50, 1.4], [56, 5], [56, 28], [56, 5]], { light: 1 }],
      [0, 'guard', 54.4, 12.4, null, { face: PI / 2 }],
      // the public floor: house security in plain sight. they do not look twice at a guest
      [0, 'guard', 23.6, 14.6, null, { face: PI / 2 }], [0, 'guard', 38.6, 15.4, null, { face: PI / 2 + .3 }],
      [0, 'guard', 27.6, 32.6, null, { face: PI / 2 }],
      [0, 'guard', 13, 15.6, [[13, 15.6], [15, 24], [9, 28], [9, 20]], {}],
      [0, 'guard', 50, 24.6, null, { face: PI }],
      // back of house
      [0, 'guard', 9, 11.4, [[9, 11.4], [50, 11.4], [50, 12], [9, 12]], {}],
      [0, 'guard', 15, 8, null, { face: PI }],
      [0, 'guard', 21.4, 6.4, null, { face: PI / 2 }],
      [0, 'guard', 31.4, 5.4, [[31.4, 5.4], [25.4, 8], [22, 7.4], [25.4, 6]], {}],
      [0, 'guard', 47.6, 8, null, { face: -.9 }],
      [0, 'heavy', 49.5, 15.6, null, { face: PI }],
      [0, 'guard', 43.6, 14.6, [[43.6, 14.6], [47.4, 15.2], [47.4, 17.2], [44, 17.4]], {}],
      // upstairs
      [1, 'guard', 22, 11.4, [[22, 11.4], [39, 11.4], [39, 12], [22, 12]], {}],
      [1, 'guard', 37.5, 6.4, null, { face: -PI / 2 }],
      [1, 'guard', 20, 15, [[20, 15], [39, 15], [39, 28], [20, 28]], {}],
      [1, 'guard', 27.4, 33.6, null, { face: -PI / 2 }], [1, 'guard', 34.6, 34, null, { face: PI }],
      [1, 'rifle', 9, 6.6, [[9, 6.6], [15.6, 9], [16, 33], [9, 34], [8.4, 20]], { light: 1 }],
      [1, 'guard', 15.6, 30, null, { face: -PI / 2 }],
      [1, 'rifle', 45, 12, [[45, 12], [51, 12], [51, 33], [44, 34], [43.4, 20]], { light: 1 }],
      // the names, and the director's man
      [0, 'officer', 29.5, 14.5, null, { name: 'ANSEL CORVIN', tag: 'corvin', hp: .6, face: PI / 2 }],
      [0, 'officer', 49.5, 5.4, null, { name: 'VIKTOR HALE', tag: 'hale', hp: 1.5, face: -PI / 2 }],
      [0, 'striker', 33, 14.6, null, { name: 'CORVIN\'S MAN', face: PI / 2 }],
      [0, 'guard', 50, 11, null, { face: PI }],                                                       // the man on the security room door
    ],
    // ---- sandbox briefing data ----
    intel: {
      rooms: [
        { name: 'ENTRANCE HALL', level: 0, x: 30, y: 33.5 }, { name: 'CLOAKROOM', level: 0, x: 20, y: 34.5 }, { name: 'TOILETS', level: 0, x: 39, y: 34 }, { name: 'CAFE', level: 0, x: 11.5, y: 34 }, { name: 'PRINT ROOM', level: 0, x: 47.5, y: 34 },
        { name: 'GRAND GALLERY', level: 0, x: 30, y: 22 }, { name: 'WEST GALLERY', level: 0, x: 12, y: 24 }, { name: 'EAST GALLERY', level: 0, x: 47, y: 25 }, { name: 'RECEIVING BAY', level: 0, x: 47, y: 16 },
        { name: 'KITCHEN', level: 0, x: 12, y: 7 }, { name: 'STAFF STAIRS', level: 0, x: 20.5, y: 7 }, { name: 'RESTORATION', level: 0, x: 28.5, y: 7.5 }, { name: 'PLANT ROOM', level: 0, x: 37.5, y: 7 }, { name: 'ROOF STAIR', level: 0, x: 43.5, y: 7 }, { name: 'SECURITY ROOM', level: 0, x: 49.5, y: 8 },
        { name: 'SERVICE CORRIDOR', level: 0, x: 30, y: 11.5 }, { name: 'LOADING YARD', level: 0, x: 56, y: 24 }, { name: 'WEST ALLEY', level: 0, x: 3, y: 20 },
        { name: 'DIRECTOR\'S OFFICE', level: 1, x: 28.5, y: 7 }, { name: 'LIGHTING BOOTH', level: 1, x: 37.5, y: 7 }, { name: 'MEZZANINE', level: 1, x: 30, y: 15 }, { name: 'MEMBERS\' LOUNGE', level: 1, x: 32.5, y: 34 },
        { name: 'SCULPTURE TERRACE', level: 1, x: 12, y: 15 }, { name: 'EAST ROOF', level: 1, x: 47, y: 16 },
      ],
      notes: [
        'The gala floor is public: the entrance hall, the three galleries, the cafe, the print room. Walk, gun quiet, and house security ignores you.',
        'Everything north of the STAFF ONLY doors is Hale\'s: the service corridor, kitchen, restoration, plant room, security office. Upstairs is closed to guests.',
        'Corvin: rostrum in the grand gallery, then the restoration workshop, then a drink in his office, then a smoke on the sculpture terrace. One bodyguard, who waits at the door.',
        'Hale: security office, a walk across the gala floor, the crate in the receiving bay, then the east roof to check the skylight sensor. He goes alone.',
        'Raise the alarm and both are walked to the security office and stay there. Raise it twice and they are driven away.',
        'Four alarm panels: security office, service corridor, entrance hall, upper corridor. Mains breaker in the plant room, a second switch in the lighting booth, backup generator on the east roof.',
        'The security room is manned: an operator watches all nine cameras and sends the men. Camera sightings and site-wide radio calls go through him.',
        'A bottle of restoration solvent is on the shelf in the workshop. It does not taste of anything.',
      ],
    },
    options: [
      ['WAY IN', ['the cloakroom porter’s pass admits you to restoration, the service corridor and receiving while you walk', 'the front doors as a guest: nobody is searched', 'the kitchen door in the west alley', 'the fire escape in the west alley, up to the sculpture terrace', 'the toilets vent into the plant room', 'cut the restoration workshop window from the north alley', 'the loading yard and the dock doors']],
      ['THE ALARM', ['cut all four panels: no alarm, no kill squad, no lockdown', 'leave them and never be seen', 'one alarm sends both names to the security office: finish it there']],
      ['THE SECURITY ROOM', ['one operator at the monitor wall, one man on the corridor door, a check-in every two minutes', 'knock the operator out or kill him: cameras, tripwires, drones and radios go dead until someone finds him', 'KILL FEEDS at his console and nobody can bring them back', 'rope down to the office window from the east roof and come in behind the door man', 'with the room down a guard who sees you can only shout: nobody across the building hears it']],
      ['THE LIGHTS', ['breaker in the plant room: Hale comes to reset it himself', 'the switch in the lighting booth upstairs', 'kill the backup generator on the east roof first and the cameras stay dead', 'shoot out the rostrum spot and the picture lights one at a time']],
      ['THE GUARDS', ['stay a guest: they only watch the staff doors', 'a guard\'s jacket gets you through the back of house', 'radios in the corridor and the receiving bay pull the nearest men away', 'lockers in the staff room, restoration, the corridor and the bay', 'suppressed shots in the back rooms, never on the floor', 'if it goes loud, fight in the service corridor: the kill squad comes up the front steps into the entrance hall, and a second alarm voids the contract']],
      ['ANSEL CORVIN', ['the bronze mobile over the rostrum: loosen its winch on the mezzanine', 'restoration workshop: switch off the fume extractor before he leans over the bench', 'director\'s office: solvent in his decanter', 'sculpture terrace: he smokes at the north ledge, where there is no rail', 'page him from the workshop intercom and he comes down alone', 'a quiet shot from the mezzanine dark']],
      ['VIKTOR HALE', ['security office: solvent in his thermos', 'receiving bay: slip the hoist brake over the crate he checks', 'plant room: open the drain valve, then cut the power and let him reset the breaker', 'kill a camera and he walks out to look at it himself', 'east roof: he checks the sensor on the open ledge', 'rope down from the east roof and come through his office window']],
      ['THE PROVENANCE FILE (DIRECTOR\'S OFFICE, OPTIONAL)', ['go up while Corvin is on the rostrum: his man waits down there with him', 'staff stairs to the upper landing, then the lighting booth and its side door into the office: that way misses the tripwire in front of the desk', 'the floor vent in the north-west corner of the mezzanine comes up inside the office', 'the vent in the south-east corner of the members\' lounge comes up in the lighting booth', 'the upper corridor door, timing the tripwire just inside it and the camera in the corner', 'east roof generator first, then the lighting booth switch: camera and tripwire stay dead']],
      ['WAY OUT', ['the front doors, as a guest, to your car on the corner', 'the service gate past the loading yard', 'down the fire escape and out through the north alley', 'a rope off the roof into the yard or the alley']],
    ],
    story: {
      pre: [
        { who: 'JUNO', text: 'The Aldermoor. Charity auction. Every picture on the wall has a story and Corvin wrote most of them.' },
        { who: 'JUNO', text: 'He signs the provenance. Stolen goes in, clean comes out, the Table banks the difference.' },
        { who: 'WRAITH', text: 'And the second name?' },
        { who: 'JUNO', text: 'Viktor Hale. Head of security. Three curators asked questions. Hale answered them.' },
        { who: 'JUNO', text: 'Two hundred guests. Walk in the front. They both keep a routine. Use it.' },
      ],
      post: [
        { who: 'JUNO', text: 'Lot nineteen went unsold. The auctioneer had left the building.' },
        { who: 'WRAITH', text: 'The file in his office. Every sale, every buyer.' },
        { who: 'JUNO', text: 'All the buyer records point to Halden Vault. Cabinet C-14. Someone bought the lot before the auction opened.' },
      ],
      radio: [
        { at: 'start', who: 'JUNO', text: 'You are a guest. Walk in the front. Gun stays under the coat.' },
        { at: 'obj:corvin', who: 'JUNO', text: 'Corvin is done. Hale will tighten up. Find him.' },
        { at: 'obj:hale', who: 'JUNO', text: 'Hale is done. Nobody is running the cameras now.' },
        { at: 'alarm', who: 'JUNO', text: 'Alarm. They are walking both of them to the security office. One more and they are gone.' },
        { at: 'combat', who: 'JUNO', text: 'Guests everywhere. Check your lanes.' },
        { at: 'exfil', who: 'JUNO', text: 'Walk. Do not run. You were never there.' },
      ],
    },
  };

  // =====================================================================================================================
  //                                                mission-local logic
  // =====================================================================================================================
  const G = HP.game, F = HP.fx, U = HP.ui, I = HP.input, PP = HP.Player.prototype, EP = HP.Enemy.prototype, dist = HP.dist;
  const on = () => !!(G.gala && G.mission && G.mission.id === 'gala');
  const calm = e => e.state === 'idle' || e.state === 'patrol';
  const say = (e, s, col, life) => F.texts.push({ x: e.x, y: e.y - 42, s, color: col || '#c9d2dc', t: 0, life: life || 2.6, level: e.level, big: false });
  const AMB = '#ffcf70';

  // ---- schedules. each stop: where he stands, which way he looks, how long, the rig that works there, where the bodyguard waits ----
  const SCHED = {
    corvin: { via: 0, stops: [
      { n: 'podium', room: 'the rostrum', level: 0, ...c(29.5, 14.5), face: PI / 2, dwell: 50, rig: 'winch', bg: { level: 0, ...c(33, 14.6), face: PI / 2 } },
      { n: 'workshop', room: 'the restoration workshop', level: 0, ...c(28, 7.6), face: -PI / 2, dwell: 34, rig: 'extractor', fix: 1, bg: { level: 0, ...c(27.6, 11.1), face: 0 } },
      { n: 'office', room: 'his office', level: 1, ...c(32, 5), face: 0, dwell: 30, rig: 'decanter', fix: 1, bg: { level: 1, ...c(29.6, 11), face: PI } },
      { n: 'terrace', room: 'the sculpture terrace', level: 1, ...c(12, 3.05), face: -PI / 2, dwell: 34, ledge: -PI / 2, fix: 1, bg: { level: 1, ...c(21.4, 11.1), face: 0 } },
    ], safe: { n: 'safe', room: 'the security office', level: 0, ...c(48.4, 7.4), face: PI / 2, dwell: 1e9, bg: { level: 0, ...c(49, 8.6), face: PI / 2 } } },
    hale: { via: 1, stops: [
      { n: 'office', room: 'the security office', level: 0, ...c(49.5, 5.4), face: -PI / 2, dwell: 40, rig: 'thermos', fix: 1 },
      { n: 'floor', room: 'the grand gallery', level: 0, ...c(38.6, 23.6), face: PI, dwell: 22 },
      { n: 'dock', room: 'the receiving bay', level: 0, ...c(45.5, 16.5), face: -PI / 2, dwell: 26, rig: 'hoist', fix: 1 },
      { n: 'roof', room: 'the east roof', level: 1, ...c(53, 29), face: 0, dwell: 26, ledge: 0, fix: 1 },
    ], safe: { n: 'safe', room: 'the security office', level: 0, ...c(50.4, 5.6), face: PI, dwell: 1e9 } },
  };
  // The floor follows Corvin's actual appointment. A page or an alarm can cut a lot short.
  const AUCTION = {
    bids: { title: 'BIDDING OPEN', porter: [23, 15], guests: [[28, 23], [31, 23]], line: 'Bidders to the aisle. The director takes the rostrum.' },
    hammer: { title: 'FINAL CALL', porter: [26, 8], guests: [[28, 20], [31, 21]], line: 'Last bid. The porter is taking the catalogue to restoration.' },
    recess: { title: 'VIEWING BREAK', porter: [28, 8], guests: [[26, 32], [33, 33]], line: 'Viewing break. The director inspects the next lot in restoration.' },
    private: { title: 'PRIVATE VIEWING', porter: [45, 17], guests: [[19, 23], [39, 25]], line: 'Private viewing upstairs. Receiving is preparing the next case.' },
    closed: { title: 'AUCTION SUSPENDED', guests: [[27, 35], [32, 35]], line: 'The auction is suspended. Please leave the aisle.' }
  };
  const program = c(30, 31);
  const aislePost = { level: 0, ...c(36, 16), face: PI };
  function auctionFloor(S, director) {
    const gs = director?.gs;
    let phase = 'closed';
    if (director && !director.dead && !S.lock && !gs.spooked && !G.panicAt) {
      switch ((gs.lure || SCHED.corvin.stops[gs.i]).n) {
        case 'podium': phase = gs.phase === 'dwell' && gs.t >= 32 ? 'hammer' : 'bids'; break;
        case 'workshop': phase = 'recess'; break;
        default: phase = 'private';
      }
    }
    if (phase === S.phase) return;
    S.phase = phase;
    const cue = AUCTION[phase];
    const send = (v, tile, face) => {
      if (!tile) return;
      const point = c(...tile);
      G.sendCivilian(v, point.x, point.y, face);
    };
    send(S.porter, cue.porter || [20, 34], phase === 'private' ? PI : -PI / 2);
    S.bidders.forEach((v, i) => send(v, cue.guests[i], -PI / 2));
    const p = G.player;
    if (p.level === 0 && dist(program.x, program.y, p.x, p.y) < 12 * T && !G.panicAt) {
      U.addFeed('AUCTION  ' + cue.line, AMB);
    }
  }
  // ---- things you can put a hand on. rigs wait for the man to reach the matching stop ----
  const ITEMS = [
    { id: 'solvent', level: 0, x: 32.9 * T, y: 5.3 * T, label: 'TAKE SOLVENT', name: 'SOLVENT', hint: 'a bottle of restoration solvent on the shelf. It would go in a drink', done: 'SOLVENT TAKEN  two doses. A decanter upstairs, a thermos in security' },
    { id: 'extractor', level: 0, x: 32.5 * T, y: 7.5 * T, label: 'KILL EXTRACTOR', name: 'FUME EXTRACTOR', rig: 1, who: 'corvin', delay: 9, kind: 'fumes', hint: 'the fume extractor over the bench. Without it the solvent on that painting is poison', done: 'EXTRACTOR OFF  the next time Corvin leans over that bench' },
    { id: 'intercom', level: 0, x: 29.5 * T, y: 9.5 * T, label: 'PAGE DIRECTOR', name: 'INTERCOM', lure: 1, hint: 'the workshop intercom. The director comes when restoration calls', done: '' },
    { id: 'thermos', level: 0, x: 51.5 * T, y: 8.5 * T, label: 'DOSE THERMOS', name: 'HALE\'S THERMOS', rig: 1, who: 'hale', delay: 7, kind: 'poison', needs: 1, hint: 'Hale\'s thermos on the desk. Nobody else touches it', done: 'THERMOS DOSED  he drinks when he sits down at the monitors' },
    { id: 'hoist', level: 0, x: 52.5 * T, y: 17.5 * T, label: 'SLIP HOIST BRAKE', name: 'HOIST BRAKE', rig: 1, who: 'hale', delay: 6, kind: 'crush', hint: 'the hoist control. The load hangs over the crate Hale inspects', done: 'BRAKE SLIPPED  it holds until someone stands under it' },
    { id: 'valve', level: 0, x: 36.6 * T, y: 8.5 * T, label: 'OPEN DRAIN VALVE', name: 'DRAIN VALVE', rig: 1, who: 'hale', kind: 'shock', hint: 'the tank drain valve. Water on the floor under a breaker box', done: 'VALVE OPEN  water is running to the breaker. Now make Hale come and reset it' },
    { id: 'winch', level: 1, x: 30 * T, y: 15.5 * T, label: 'LOOSEN WINCH', name: 'WINCH', rig: 1, who: 'corvin', delay: 8, kind: 'crush', hint: 'the winch that holds the bronze mobile. The rostrum is right under it', done: 'WINCH LOOSENED  it lets go the next time he takes the rostrum' },
    { id: 'decanter', level: 1, x: 32.5 * T, y: 6.4 * T, label: 'DOSE DECANTER', name: 'DECANTER', rig: 1, who: 'corvin', delay: 7, kind: 'poison', needs: 1, hint: 'the director\'s decanter. He pours one between lots and drinks alone', done: 'DECANTER DOSED  he pours one when he comes up' },
  ];
  // ---- overheard: two lines over the heads of whoever is standing near, then one feed line ----
  const GOSSIP = [
    { level: 0, x: 27.6 * T, y: 33 * T, a: 'Director is up and down all night.', b: 'Rostrum, restoration, his office, a smoke on the roof. Like a clock.', feed: 'OVERHEARD  Corvin: rostrum, restoration workshop, his office, then the terrace. Every round' },
    { level: 0, x: 15 * T, y: 9 * T, a: 'He wants his decanter left alone.', b: 'Drinks by himself up there between lots.', feed: 'OVERHEARD  Corvin drinks alone in his office. The decanter is on the cabinet' },
    { level: 0, x: 22 * T, y: 7.4 * T, a: 'Extractor in restoration is on its last legs.', b: 'Switch that off and the solvent would drop a horse.', feed: 'OVERHEARD  the workshop fume extractor is all that makes that bench safe' },
    { level: 0, x: 47.5 * T, y: 16.5 * T, a: 'Chief checks that crate every round.', b: 'Stands right under the hoist. The brake slips.', feed: 'OVERHEARD  Hale stands under the receiving bay hoist. The brake is at the dock doors' },
    { level: 0, x: 48 * T, y: 8.5 * T, a: 'Nobody touches the chief\'s thermos.', b: 'He resets the breaker himself, too. Trusts no one.', feed: 'OVERHEARD  Hale drinks from his own thermos, and comes to the plant room himself when the power drops' },
    { level: 0, x: 54.9 * T, y: 12.9 * T, a: 'A camera goes dark, Hale goes himself.', b: 'Every time. Does not send a man.', feed: 'OVERHEARD  kill a camera on the ground floor and Hale walks out to look at it' },
    { level: 1, x: 30 * T, y: 15 * T, a: 'That mobile weighs half a ton.', b: 'One winch. Right over the rostrum.', feed: 'OVERHEARD  one winch on the north mezzanine holds the mobile over the rostrum' },
    { level: 1, x: 15.6 * T, y: 28 * T, a: 'Director smokes at the north ledge.', b: 'No rail there. Leans right out.', feed: 'OVERHEARD  Corvin smokes at the north ledge of the terrace. There is no rail' },
    { level: 1, x: 47 * T, y: 30 * T, a: 'Chief walks the east ledge for the sensor.', b: 'In this wind. Rather him than me.', feed: 'OVERHEARD  Hale checks a sensor on the open east ledge of the roof' },
  ];
  const EXITS = [{ level: 0, ...c(6, 40), r: 2 * T, n: 'your car' }, { level: 0, ...c(56, 39.8), r: 1.7 * T, n: 'the service gate' }, { level: 0, ...c(3, 1.6), r: 1.6 * T, n: 'the north alley' }];
  // authored hiding places: [level, tx, ty] tile under a north wall
  const LOCKERS = [[0, 22, 4], [0, 26, 4], [0, 28, 11], [0, 46, 11], [0, 50, 14], [0, 38, 31], [0, 22, 31], [0, 14, 11], [1, 22, 4], [1, 32, 11], [1, 38, 31], [1, 35, 4]];
  const VENTS = [[0, 41.5, 31.5, 39.5, 6.4], [0, 19.5, 31.5, 19.5, 6.5], [0, 52.5, 9.5, 52.5, 14.5], [0, 8.5, 9.5, 24.5, 5.5], [1, 24.5, 9.5, 19.5, 14.5], [1, 35.5, 7.6, 40.5, 35.5]];
  const RADIOS = [[0, 15, 4], [0, 39, 11], [0, 44, 14], [0, 20, 11], [1, 26, 11], [1, 31, 31], [1, 38, 14]];

  const st0 = G.start; G.start = (m) => {
    st0(m); G.gala = null; if (m.id !== 'gala') return;
    const S = G.gala = { t: 0, lock: false, solvent: 0, armed: {}, used: {}, hinted: {}, acc: {}, falls: [], gos: GOSSIP.map(q => ({ q, s: 0, t: 0 })), who: {}, told: {}, exits: 0 };
    S.porter = G.civs.find(v => v.mode === 'porter');
    S.bidders = G.civs.filter(v => v.mode === 'bidder');
    // the names: their own sprite for the director, no idle habits, a one-point patrol the schedule keeps moving
    for (const e of G.enemies) {
      if (e.tag !== 'corvin' && e.tag !== 'hale' && e.name !== 'CORVIN\'S MAN') continue; e.gh = null; e.galaT = true; e.flash = e.torch = false;
      const k = e.tag || 'man', st = k === 'man' ? SCHED.corvin.stops[0].bg : SCHED[k].stops[0]; S.who[k] = e; e.gs = { i: 0, phase: 'dwell', t: k === 'hale' ? 14 : 0, goT: 0, lure: null, stop: st }; e.home = { x: e.x, y: e.y, ang: st.face };
      e.patrol = [{ x: e.x, y: e.y }]; e.pi = 0; if (e.tag === 'corvin') { e.spr = 'vip'; HP.anim.warm('vip'); }
    }
    // authored lockers, vents and radios replace the scattered ones
    G.hides = LOCKERS.map(([lv, tx, ty]) => ({ level: lv, x: (tx + .5) * T, y: (ty + .5) * T - 12, ex: (tx + .5) * T, ey: (ty + .5) * T + 26, open: 0 }));
    if (G.s2) {
      G.s2.vents = []; for (const [lv, ax, ay, bx, by] of VENTS) { const a = { level: lv, x: ax * T, y: ay * T, use: 0 }, b = { level: lv, x: bx * T, y: by * T, use: 0 }; a.o = b; b.o = a; G.s2.vents.push(a, b); }
      G.s2.radios = RADIOS.map(([lv, tx, ty], i) => ({ level: lv, x: (tx + .5) * T, y: (ty + .5) * T - 15, ex: (tx + .5) * T, ey: (ty + .5) * T + 2, on: false, t: 0, pulse: 0, cd: 0, resp: [], ph: i * 1.7 }));
    }
    U.addFeed('GUEST  walk, gun quiet, and the floor is yours. STAFF ONLY doors are not', '#7fd0a0');
  };

  M.saveState = () => {
    const S = G.gala;
    const schedules = {};
    for (const [id, actor] of Object.entries(S.who)) {
      const {i, phase, t, goT, lure, spooked, tell, freed} = actor.gs;
      schedules[id] = {i, phase, t, goT, lure, spooked, tell, freed};
    }
    return structuredClone({ schedules, lock: S.lock, solvent: S.solvent, armed: S.armed, acc: S.acc,
      used: S.used, hinted: S.hinted, told: S.told, t: S.t, pageCd: S.pageCd });
  };
  M.restoreState = saved => {
    const S = G.gala;
    const {schedules, ...room} = structuredClone(saved);
    Object.assign(S, room);
    for (const [id, gs] of Object.entries(schedules)) {
      const e = S.who[id];
      if (!e || e.dead) continue;
      const plan = SCHED[id];
      if (plan) {
        gs.stop = S.lock || gs.spooked ? plan.safe : (gs.lure || plan.stops[gs.i]);
        if (e.level !== gs.stop.level || dist(e.x, e.y, gs.stop.x, gs.stop.y) > 60) gs.phase = 'go';
      }
      Object.assign(e.gs, gs);
    }
    // Allow the cast to choose paths from their restored positions.
    S.phase = null;
    S.porter = G.civs.find(v => v.mode === 'porter');
    S.bidders = G.civs.filter(v => v.mode === 'bidder');
  };

  // ---- accidents ----
  // a death nobody did: the body is not a murder scene. the men who watched it happen walk over; nobody hunts
  function accident(e, kind, text, o) {
    if (!e || e.dead) return; const S = G.gala, was = new Map(); for (const w of G.enemies) if (!w.dead && w !== e) was.set(w, [w.state, w.hostileT, w.sus]);
    const lv = e.level, x = e.x, y = e.y;
    e.kill(Object.assign({ silent: true, ang: e.ang + PI }, o || {}));
    const b = G.bodies.find(q => q.e === e); if (b) { b.found = true; b.stash = true; b.gd = 1; b.missed = true; b.acc = true; }
    for (const [w, st] of was) { if (w.dead || w.state === 'combat' || w.state === 'challenge' || w.state === st[0]) continue; w.hostileT = st[1]; w.sus = Math.min(.6, Math.max(st[2], .4)); w.setState('investigate'); w.dest = { x: x + HP.rand(-40, 40), y: y + HP.rand(-40, 40) }; w.searchN = 1; w.watch = null; w.alertPos = null; w.delayT = HP.rand(.4, 1.2); if (!w.galaT) say(w, HP.pick(['What happened?', 'Get a medic!', 'He just went down!', 'Nobody touch him.']), '#ffd98a', 2.2); }
    S.acc[e.tag] = kind; U.addFeed('ACCIDENT  ' + text, AMB); HP.addXP(120, 'Accident');
    return { lv, x, y };
  }
  const sparks = (x, y, lv, n, col) => { for (let i = 0; i < n; i++) { const a = HP.rand(0, 7), s = HP.rand(60, 320); F.p({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HP.rand(.2, .7), size: HP.rand(1.4, 2.4), color: col || '255,225,150', layer: 2, kind: 'spark', level: lv, drag: 4 }); } };
  function fireRig(e, it) {
    const S = G.gala, lv = e.level, x = e.x, y = e.y, here = G.player.level === lv; S.armed[it.id] = false; S.used[it.id] = true;
    if (it.kind === 'crush') {
      const hall = it.id === 'winch';
      accident(e, 'crush', hall ? 'the mobile came down on the rostrum' : 'the hoist let go over the crate', { force: 60 });
      HP.audio.play('impact', x, y, 1, .5); HP.audio.play('glass', x, y, .7, .7); F.dust(x, y, lv, 14); sparks(x, y, lv, 16, '255,200,120'); if (here) { F.addShake(hall ? 18 : 12); F.stop(.05); }
      HP.decal(lv, d => { d.save(); d.translate(x, y); for (const [dx, dy, r, a] of hall ? [[0, 0, 30, .4], [-30, 12, 18, 1.3], [26, -10, 20, -.5], [8, 30, 14, .9]] : [[0, 0, 34, 0]]) { d.save(); d.translate(dx, dy); d.rotate(a); d.fillStyle = hall ? 'rgba(128,88,44,.95)' : 'rgba(96,74,48,.96)'; if (hall) { d.beginPath(); d.ellipse(0, 0, r, r * .5, 0, 0, 7); d.fill(); } else { d.fillRect(-r, -r * .7, r * 2, r * 1.4); d.strokeStyle = 'rgba(30,22,14,.8)'; d.lineWidth = 3; d.strokeRect(-r, -r * .7, r * 2, r * 1.4); d.beginPath(); d.moveTo(-r, -r * .7); d.lineTo(r, r * .7); d.stroke(); } d.restore(); } d.restore(); });
      G.noise(x, y, lv, hall ? 620 : 380, 'impact', null); if (hall && G.panic) G.panic(x, y, lv, 460);
    } else if (it.kind === 'poison') {
      accident(e, 'poison', it.id === 'thermos' ? 'Hale finished his coffee' : 'Corvin poured himself a last drink');
    } else if (it.kind === 'fumes') {
      accident(e, 'fumes', 'Corvin breathed what was on the bench'); F.dust(x, y - 20, lv, 8, '170,190,150');
    } else if (it.kind === 'shock') {
      accident(e, 'shock', 'Hale reset the breaker with his feet in the water', { force: 200, ang: PI / 2 }); sparks(x, y - 30, lv, 26, '160,210,255'); HP.audio.play('light', x, y, 1, .6); if (here) { F.flash = Math.max(F.flash, .4); F.addShake(8); }
      G.noise(x, y, lv, 260, 'impact', null);
    }
  }
  function shove(p, e) {
    const S = G.gala, st = e.gs.stop, a = st.ledge; p.an.sq.x = 1.16; p.ang = a; HP.audio.play('whoosh', p.x, p.y, .8); HP.audio.play('punch', e.x, e.y, .8, .8);
    const r = accident(e, 'fall', (e.tag === 'hale' ? 'Hale' : 'Corvin') + ' went off the ledge. It is a long way down', { ang: a, force: 0 });
    e.vx = e.vy = 0; S.falls.push({ e, t: 0, a, x: r.x, y: r.y }); F.text(e.x, e.y - 56, 'OVER THE EDGE', '#ff9a60', e.level, true);
  }
  function useItem(p, it) {
    const S = G.gala;
    if (it.needs && S.solvent <= 0) { F.text(it.x, it.y - 26, 'NOTHING TO PUT IN IT', '#889', it.level); if (!S.told.need) { S.told.need = 1; U.addFeed('You need something to dose it with. Restoration keeps solvent on the shelf', '#c9d2dc'); } return; }
    HP.audio.play('ui', it.x, it.y, .7, it.rig ? .7 : 1.2); F.ring(it.x, it.y, 46, '255,207,112', it.level, .5);
    if (it.id === 'solvent') { S.solvent = 2; S.used.solvent = true; F.text(it.x, it.y - 26, 'SOLVENT x2', AMB, it.level, true); U.addFeed(it.done, AMB); return; }
    if (it.id === 'intercom') {
      const e = S.who.corvin; S.pageCd = G.time + 25;
      if (!e || e.dead || S.lock || !calm(e)) { F.text(it.x, it.y - 26, 'NO ANSWER', '#889', it.level); return; }
      const st = SCHED.corvin.stops[1]; e.gs.lure = Object.assign({}, st, { dwell: 30, lured: 1 }); e.gs.phase = 'go'; e.gs.goT = 0; if (e.state === 'idle') e.setState('patrol');
      F.text(it.x, it.y - 26, 'PAGED', AMB, it.level, true); U.addFeed('PAGED  "Director to restoration." He is on his way down. His man waits in the corridor', AMB); return;
    }
    if (it.needs) S.solvent--;
    S.armed[it.id] = true; F.text(it.x, it.y - 26, it.label.replace(/^(KILL|DOSE|SLIP|OPEN|LOOSEN) /, '') + ' RIGGED', AMB, it.level, true); U.addFeed(it.done, AMB); G.noise(it.x, it.y, it.level, 70, 'impact', p);
    if (it.id === 'valve') HP.decal(0, d => { const gr = d.createRadialGradient(37.6 * T, 6.2 * T, 8, 37.6 * T, 6.4 * T, 96); gr.addColorStop(0, 'rgba(70,110,140,.5)'); gr.addColorStop(.7, 'rgba(50,80,110,.34)'); gr.addColorStop(1, 'rgba(50,80,110,0)'); d.fillStyle = gr; d.beginPath(); d.ellipse(37.6 * T, 6.4 * T, 100, 64, .3, 0, 7); d.fill(); d.strokeStyle = 'rgba(190,220,240,.3)'; d.lineWidth = 1.5; d.beginPath(); d.ellipse(37.4 * T, 6.2 * T, 70, 40, .3, 3.6, 5.6); d.stroke(); });
  }

  // ---- player: the ACT contexts ----
  const up0 = PP.update; PP.update = function (dt, rdt) {
    if (!on()) return up0.call(this, dt, rdt);
    const S = G.gala, c0 = this.ctx;
    if (I.pressed.action && c0 && c0.kind === 'gala' && !this.hidden && !this.dead) { delete I.pressed.action; this.an.sq.x = .9; if (c0.shove) shove(this, c0.shove); else useItem(this, c0.it); }
    up0.call(this, dt, rdt);
    // A noise can send security to search a room without exposing the porter who reported it.
    if (!this.guest && G.alert === 2 && !G.alarm.on && !G.panicAt && !G.stats.spotted && !G.stats.shots && !G.stats.takedowns &&
        this.level === 0 && this.stance === 'stand' && this.state === 'normal' && !this.sprinting && !this.drag && !this.hostage && !this.dead) {
      const tx = Math.floor(this.x / T), ty = Math.floor(this.y / T);
      this.guest = M.guest.zones.some(([x0, y0, x1, y1]) => tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1);
      if (this.guest) this.vis = Math.min(this.vis, .15);
    }
    const ctx = this.ctx;
    if ((ctx && ctx.kind !== 'vault' && ctx.kind !== 'seize') || this.state !== 'normal' || this.dead || this.hidden || this.hostage || this.drag) return;
    for (const k of ['corvin', 'hale']) { const e = S.who[k]; if (!e || e.dead || e.level !== this.level || e.state !== 'idle' || !e.gs.stop || e.gs.stop.ledge == null || e.gs.phase !== 'dwell') continue;
      if (ctx && ctx.kind === 'seize' && ctx.e !== e) continue;
      if (dist(this.x, this.y, e.x, e.y) < 62 && Math.cos(HP.angDiff(e.ang, Math.atan2(e.y - this.y, e.x - this.x))) > .2 && !e.seen) { this.ctx = { label: 'SHOVE', kind: 'gala', shove: e }; return; } }
    if (ctx && ctx.kind === 'seize') return;
    for (const it of ITEMS) {
      if (it.level !== this.level || S.armed[it.id] || S.used[it.id] || dist(this.x, this.y, it.x, it.y) > 54) continue;
      if (it.id === 'intercom') { if (S.pageCd > G.time) continue; }
      if (it.who && (!S.who[it.who] || S.who[it.who].dead)) continue;
      this.ctx = { label: it.label, kind: 'gala', it }; return;
    }
  };

  // ---- the names do not hunt: a hostile call sends them to the safe room instead ----
  const at0 = EP.alertTo; EP.alertTo = function (pos, hostile) {
    if (this.galaT && this.tag && hostile && on() && !this.dead && this.state !== 'combat') { const S = G.gala; if (!this.gs.spooked) { this.gs.spooked = true; say(this, this.tag === 'hale' ? 'Lock it down. I am going to the office.' : 'Get me to the security office!', '#ffd060'); } this.sus = Math.max(this.sus, .5); return; }
    return at0.call(this, pos, hostile);
  };
  // hands that fix things are never the names' hands (Hale and the breaker is handled below)
  const sh0 = G.sendHand; G.sendHand = function (box, level, skip, dry) {
    if (!on()) return sh0.apply(this, arguments); const hold = []; for (const e of G.enemies) if (e.galaT && !e.held) { e.held = true; hold.push(e); }
    try { return sh0.apply(this, arguments); } finally { for (const e of hold) e.held = false; }
  };
  // the power drops: Hale resets the breaker himself, if he is on that floor and free
  const cp0 = G.cutPower; G.cutPower = function (by) {
    const was = G.power && G.power.on; cp0.apply(this, arguments); if (!on() || !was || G.power.on) return;
    const S = G.gala, e = S.who.hale, box = G.power.boxes.find(b => b.fix); if (!e || e.dead || !box || e.level !== box.level || !(calm(e) || e.state === 'return' || e.state === 'investigate') || S.lock || e.gs.spooked) return;
    e.setState('fixpower'); e.fixBox = box; e.fixProg = 0; e.flash = true; G.power.fixer = e; G.power.prog = 0; G.power.wait = 8; say(e, 'Breaker. I will do it myself.', '#ffd060');
    U.addFeed('HALE is walking to the plant room to reset the breaker himself', AMB);
  };
  // a camera dies: Hale goes to look at it himself
  const kc0 = G.killCam; G.killCam = function (cm, by) {
    const was = cm.dead; kc0.apply(this, arguments); if (!on() || was) return;
    const S = G.gala, e = S.who.hale; if (!e || e.dead || e.level !== cm.level || !calm(e) || S.lock || e.gs.spooked) return;
    const L = G.levels[cm.level]; let q = null, qd = 1e9; const tx = Math.floor(cm.x / T), ty = Math.floor(cm.y / T);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (!L.walkable(tx + dx, ty + dy)) continue; const x = (tx + dx + .5) * T, y = (ty + dy + .5) * T, d = dist(x, y, cm.x, cm.y); if (d > 40 && d < qd && L.los(x, y, cm.x, cm.y)) { qd = d; q = { x, y }; } }
    if (!q) return; cm.checkT = 0;
    e.gs.lure = { n: 'cam', room: 'camera ' + cm.n, level: cm.level, x: q.x, y: q.y, face: Math.atan2(cm.y - q.y, cm.x - q.x), dwell: 14, fix: 1, lured: 1 }; e.gs.phase = 'go'; e.gs.goT = 0; if (e.state === 'idle') e.setState('patrol');
    say(e, 'Camera ' + cm.n + ' is dark. I will look myself.', '#ffd060'); U.addFeed('HALE is walking out to look at camera ' + cm.n + ' himself', AMB);
  };

  // ---- per-frame: schedules, rigs, overheard lines, hints, exits, bonus goals ----
  const linkEnd = (i, level) => { const k = M.links[i]; return k.a.level === level ? [k.a, k.b] : [k.b, k.a]; };
  const hallClash = (e, stop) => { if (e.tag !== 'hale' || !stop || stop.n !== 'floor') return false; const cv = G.gala.who.corvin, g = cv && !cv.dead && cv.gs; return !!(g && g.stop && g.stop.n === 'podium'); };
  function drive(e, list, dt, follow) {
    const S = G.gala, s = e.gs; if (e.dead) return;
    let stop;
    if (follow) { const m = follow.gs; stop = follow.dead ? null : (m.stop?.n === 'podium' && m.phase === 'dwell' && m.t >= 32 ? aislePost : m.stop?.bg) || null; if (!stop) return; }
    else { stop = S.lock || s.spooked ? list.safe : (s.lure || list.stops[s.i]);
      // Hale never shares the grand gallery with the director's lot: one sight line must not hold both names. He skips that round, or cuts it short.
      if (hallClash(e, stop) && (s.phase === 'go' || s.t > 2)) { s.i = (s.i + 1) % list.stops.length; stop = list.stops[s.i]; } }
    if (s.stop !== stop) { s.stop = stop; s.phase = 'go'; s.goT = 0; s.t = 0; }
    const there = stop.level === e.level, ends = there ? null : linkEnd(list.via, e.level), wp = there ? stop : ends[0];
    e.patrol[0].x = wp.x; e.patrol[0].y = wp.y; e.pi = 0;
    if (!calm(e)) { s.goT = 0; return; }
    if (s.phase === 'go') {
      if (e.state === 'idle') e.setState('patrol'); s.goT += dt; e.pause = 0;
      const d = dist(e.x, e.y, wp.x, wp.y), unseen = e.level !== G.player.level || dist(e.x, e.y, G.player.x, G.player.y) > 900;
      if (d < 34 || (s.goT > 70 && unseen)) {
        if (!there) { e.level = ends[1].level; e.x = ends[1].x; e.y = ends[1].y + (ends[1].y < 6 * T ? 30 : 0); e.vx = e.vy = 0; e.path = null; e.pathT = 0; s.goT = 0; return; }
        if (d >= 34) { e.x = wp.x; e.y = wp.y; e.path = null; }
        s.phase = 'dwell'; s.t = 0; e.home = { x: wp.x, y: wp.y, ang: stop.face }; e.setState('idle');
      }
      return;
    }
    // dwelling
    if (e.state === 'patrol') { e.setState('idle'); }
    e.home.ang = stop.face; s.t += dt; if (stop.fix) e.aim = HP.turnTo(e.aim, stop.face + Math.sin(s.t * .5) * .12, 3 * dt);
    if (dist(e.x, e.y, stop.x, stop.y) > 60) { s.phase = 'go'; s.goT = 0; return; }
    if (follow) return;
    // a rig that works at this stop
    const it = stop.rig && ITEMS.find(q => q.id === stop.rig);
    if (it && S.armed[it.id] && !S.lock) {
      if (it.kind === 'poison' && !s.tell && s.t > it.delay - 4) { s.tell = 1; say(e, it.id === 'thermos' ? '*pours from the thermos*' : '*pours a drink*', '#ffd98a'); }
      if (it.kind === 'fumes' && !s.tell && s.t > it.delay - 4) { s.tell = 1; say(e, '*coughs*', '#ffd98a'); }
      if (it.kind === 'crush' && !s.tell && s.t > it.delay - 1.4) { s.tell = 1; HP.audio.play('rope', e.x, e.y, .9, .6); F.texts.push({ x: e.x, y: e.y - 70, s: '*a wire sings*', color: '#ffd98a', t: 0, life: 1.4, level: e.level }); }
      if (s.t > it.delay) { s.tell = 0; fireRig(e, it); return; }
    }
    if (s.t > stop.dwell) { s.tell = 0; if (s.lure) s.lure = null; else s.i = (s.i + 1) % list.stops.length; s.phase = 'go'; s.goT = 0; }
  }
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    // The museum expects guests at the auction and porters on the service floor.
    if (on() && G.player.guest) {
      for (const drone of G.drones || []) drone.see = 0;
      for (const camera of G.cams) if (camera.level === G.player.level) camera.det = 0;
      const p = G.player, level = G.levels[p.level];
      const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
      for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
        const door = level.doors.get(y * level.w + x);
        if (door?.s2 && Math.hypot((x + .5) * T - p.x, (y + .5) * T - p.y) < T * 1.25) door.s2.seen = true;
      }
    }
    us0(dt); if (!on() || G.done) return; const S = G.gala, p = G.player; S.t += dt;
    const cv = S.who.corvin, hl = S.who.hale, man = S.who.man;
    // lockdown on the first alarm
    if (!S.lock && G.stats.alarms >= 1) { S.lock = true; U.addFeed('LOCKDOWN  both names are being walked to the security office. One more alarm and they are gone', '#ff9040'); }
    if (cv) drive(cv, SCHED.corvin, dt); if (hl) drive(hl, SCHED.hale, dt); if (man && cv) { if (cv.dead) { if (!man.gs.freed) { man.gs.freed = 1; man.patrol = null; man.home = { x: man.x, y: man.y, ang: man.ang }; if (calm(man)) man.setState('idle'); } } else drive(man, SCHED.corvin, dt, cv); }
    auctionFloor(S, cv);
    // a shot on the auction floor is seen as well as heard: the room runs, suppressor or not
    { const n = G.stats.shots | 0; if (S.shots0 != null && n > S.shots0 && p.level === 0 && G.panic) { const tx = p.x / T, ty = p.y / T; if (tx >= 19 && tx < 41 && ty >= 14 && ty < 30) G.panic(p.x, p.y, 0, p.w && p.w.suppressed ? 340 : 640); } S.shots0 = n; }
    // objective markers follow the men
    for (const [k, e] of [['corvin', cv], ['hale', hl]]) if (e && !e.dead) { const o = G.obj[k].def; o.x = e.x; o.y = e.y; o.level = e.level; }
    // Hale at the breaker with his feet in the water
    if (hl && !hl.dead && hl.state === 'fixpower' && hl.fixBox && !hl.fixBox.gen && !hl.fixBox.panel && S.armed.valve && dist(hl.x, hl.y, hl.fixBox.sx, hl.fixBox.sy) < 36) { S.shockT = (S.shockT || 0) + dt; if (S.shockT > 1.3) fireRig(hl, ITEMS.find(q => q.id === 'valve')); } else S.shockT = 0;
    // bodies that went over the edge
    for (let i = S.falls.length - 1; i >= 0; i--) { const f = S.falls[i], e = f.e; f.t += dt; const k = Math.min(1, f.t / .55), d = HP.ease && HP.ease.inQuad ? HP.ease.inQuad(k) : k * k; e.x = f.x + Math.cos(f.a) * d * 64; e.y = f.y + Math.sin(f.a) * d * 64; e.vx = e.vy = 0; e.sq = 1 - k * .55; e.deadAng += dt * 5;
      const b = G.bodies.find(q => q.e === e || q.e0 === e); if (b) { b.x = e.x; b.y = e.y; }
      if (k >= 1) { e.gdStash = true; e.loot = null; if (b) { b.e0 = e; b.e = null; } S.falls.splice(i, 1); } }
    // discoverability: a feed line the first time you come near a thing you can use, and when a name changes room
    S.hT = (S.hT || 0) - dt; if (S.hT <= 0) { S.hT = .4;
      if (!S.told.program && p.level === 0 && dist(p.x, p.y, program.x, program.y) < 110 && G.levels[0].los(p.x, p.y, program.x, program.y)) {
        S.told.program = true;
        U.addFeed('PROGRAM  Final call sends the porter to restoration. Private viewing moves the director to his upstairs office, then the terrace.', AMB);
      }
      for (const it of ITEMS) if (!S.hinted[it.id] && it.level === p.level && dist(p.x, p.y, it.x, it.y) < 250 && G.levels[p.level].los(p.x, p.y, it.x, it.y)) { S.hinted[it.id] = 1; U.addFeed('OPPORTUNITY  ' + it.hint, AMB); break; }
      for (const [k, e] of [['corvin', cv], ['hale', hl]]) { if (!e || e.dead || !e.gs.stop) continue; const key = k + ':' + e.gs.stop.n + ':' + e.gs.phase; if (S.told[k] !== key) { S.told[k] = key; if (e.gs.phase === 'go' && S.t > 3 && !S.lock && !e.gs.spooked) U.addFeed((k === 'hale' ? 'HALE' : 'CORVIN') + ' is moving to ' + e.gs.stop.room, '#c9d2dc'); } }
      if (!S.told.ledge) for (const e of [cv, hl]) if (e && !e.dead && e.level === p.level && e.gs.phase === 'dwell' && e.gs.stop && e.gs.stop.ledge != null && dist(p.x, p.y, e.x, e.y) < 330) { S.told.ledge = 1; U.addFeed('OPPORTUNITY  he is standing at the open ledge with his back to the roof. Get behind him', AMB); }
    }
    // overheard
    for (const gq of S.gos) { if (gq.s >= 3) continue; const q = gq.q;
      if (gq.s === 0) { if (p.level !== q.level || dist(p.x, p.y, q.x, q.y) > 300 || G.alert >= 2) continue; const near = G.enemies.filter(e => !e.dead && !e.galaT && e.level === q.level && e.weapon && (calm(e) || e.state === 'return') && dist(e.x, e.y, q.x, q.y) < 330).sort((a, b) => dist(a.x, a.y, q.x, q.y) - dist(b.x, b.y, q.x, q.y)); if (!near.length) { if (dist(p.x, p.y, q.x, q.y) < 120) { gq.s = 3; U.addFeed(q.feed.replace('OVERHEARD', 'NOTED'), '#c9d2dc'); } continue; } gq.e = near; gq.s = 1; gq.t = 0; say(near[0], q.a, '#9fb0c2', 3); }
      else { gq.t += dt; if (gq.s === 1 && gq.t > 2.6) { gq.s = 2; const sp = gq.e[1] && !gq.e[1].dead ? gq.e[1] : gq.e[0]; if (!sp.dead) say(sp, q.b, '#9fb0c2', 3.2); } if (gq.s === 2 && gq.t > 4.4) { gq.s = 3; U.addFeed(q.feed, '#9fb0c2'); } } }
    // Point the objective at the nearest way out as the player moves between exits.
    const o = G.objective();
    if (o && o.id === 'exfil' && !p.dead) {
      const nearest = EXITS.reduce((near, x) => dist(p.x, p.y, x.x, x.y) < dist(p.x, p.y, near.x, near.y) ? x : near);
      o.x = nearest.x; o.y = nearest.y; o.r = nearest.r;
      if (p.level === nearest.level && dist(p.x, p.y, nearest.x, nearest.y) < nearest.r) {
        G.obj.exfil.done = true; HP.endMission(true);
      } else if (!S.told.out) {
        S.told.out = 1; U.addFeed('WAY OUT  Follow the marker to ' + nearest.n + ', or use either other exit.', '#7fe0a0');
      }
    }
  };
  // bonus goals are settled as you leave
  const em0 = HP.endMission; HP.endMission = function (win) {
    if (win && on() && !G.done) { const S = G.gala, p = G.player, pay = (id) => { const b = M.bonus.find(q => q.id === id), st = G.obj[id]; if (!b || !st || st.done) return; st.done = true; p.coins += b.reward.gold; U.addFeed('BONUS: ' + b.text.toUpperCase() + '  +' + b.reward.gold + ' GOLD', '#8fd0ff'); };
      if (S.acc.corvin && S.acc.hale) pay('accidents'); if (!G.panicAt) pay('quiet'); }
    return em0.apply(this, arguments);
  };

  // Auction paddles and the porter's catalogue stay with the actors as they cross the gallery.
  const drawCivs = G.drawCivs;
  G.drawCivs = (cx, level, dead) => {
    drawCivs(cx, level, dead);
    if (dead || level !== 0 || !on()) return;
    const S = G.gala;
    const prop = (v, bidder) => {
      if (!v || v.a < .03 || v.state !== 'calm' || !G.civs.includes(v)) return;
      cx.save(); cx.globalAlpha *= v.a; cx.translate(v.x, v.y); cx.rotate(v.ang);
      if (bidder) {
        cx.fillStyle = '#71492c'; cx.fillRect(6, 6, 9, 2.5);
        cx.fillStyle = '#ddc498'; cx.beginPath(); cx.ellipse(15, 7, 4, 5, 0, 0, PI * 2); cx.fill();
      } else {
        cx.fillStyle = '#5b3934'; cx.fillRect(3, 5, 10, 8);
        cx.fillStyle = '#bdab83'; cx.fillRect(4, 6, 8, 5);
        cx.fillStyle = '#795d45'; cx.fillRect(5, 7, 5, 1);
      }
      cx.restore();
    };
    prop(S.porter, false);
    if (S.phase === 'hammer') for (const guest of S.bidders) prop(guest, true);
  };
  // ---- drawing: small world markers for the things you can use, on the floor layer ----
  const dh0 = G.drawHides; G.drawHides = (cx, level, t) => {
    if (dh0) dh0(cx, level, t); if (!on()) return; const S = G.gala, p = G.player, pl = .5 + Math.sin(t * 3.2) * .5;
    if (level === 0 && S.phase && dist(p.x, p.y, program.x, program.y) < 460) {
      cx.save(); cx.translate(program.x, program.y);
      cx.fillStyle = '#302c29'; cx.fillRect(-37, -11, 74, 23);
      cx.strokeStyle = '#ae9964'; cx.strokeRect(-36, -10, 72, 21);
      cx.font = 'bold 8px system-ui'; cx.textAlign = 'center'; cx.fillStyle = '#f3e2ac';
      cx.fillText(AUCTION[S.phase].title, 0, 3, 66); cx.restore();
    }
    for (const it of ITEMS) {
      if (it.level !== level) continue; const d = dist(p.x, p.y, it.x, it.y); if (d > 520) continue; const armed = S.armed[it.id], used = S.used[it.id] && !armed;
      cx.save(); cx.translate(it.x, it.y);
      // the object itself
      if (it.id === 'solvent' || it.id === 'decanter' || it.id === 'thermos') { if (!(it.id === 'solvent' && used)) { cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(-3, 2, 9, 4); cx.fillStyle = it.id === 'thermos' ? '#6f7b86' : it.id === 'decanter' ? '#b8782e' : '#7aa0a8'; cx.fillRect(-4, -7, 8, 12); cx.fillStyle = it.id === 'thermos' ? '#2a2f36' : '#d8dde2'; cx.fillRect(-2.5, -11, 5, 4); cx.fillStyle = 'rgba(255,255,255,.3)'; cx.fillRect(-3, -6, 1.6, 9); } }
      else { cx.fillStyle = '#1b1f24'; cx.fillRect(-8, -9, 16, 18); cx.strokeStyle = '#59636d'; cx.lineWidth = 1.2; cx.strokeRect(-8, -9, 16, 18); cx.fillStyle = armed ? '#ff5a40' : used ? '#39414b' : '#e0b020'; cx.fillRect(-5, -6, 10, 4); cx.fillStyle = '#8a949e'; cx.beginPath(); cx.arc(0, 3, 3.2, 0, 7); cx.fill(); cx.strokeStyle = '#15171a'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(0, 3); cx.lineTo(armed ? 3 : -2, armed ? 5 : 0); cx.stroke(); }
      if (!used && (it.who ? S.who[it.who] && !S.who[it.who].dead : true)) {
        const col = armed ? '255,90,64' : '255,207,112'; cx.rotate(PI / 4); cx.strokeStyle = `rgba(${col},${.35 + pl * .4})`; cx.lineWidth = 1.6; cx.strokeRect(-12 - pl * 2, -12 - pl * 2, 24 + pl * 4, 24 + pl * 4); cx.rotate(-PI / 4);
        if (d < 230) { cx.font = '700 8px system-ui,sans-serif'; cx.textAlign = 'center'; cx.fillStyle = 'rgba(0,0,0,.6)'; const w = cx.measureText(it.name).width + 8; cx.fillRect(-w / 2, -30, w, 11); cx.fillStyle = `rgba(${col},.95)`; cx.fillText(armed ? it.name + '  RIGGED' : it.name, 0, -21.5); }
      }
      cx.restore();
    }
    for (const x of EXITS) { if (x.level !== level) continue; const o = G.objective(); if (!o || o.id !== 'exfil' || (x.x === o.x && x.y === o.y)) continue; cx.strokeStyle = `rgba(127,224,160,${.35 + pl * .35})`; cx.lineWidth = 2; cx.setLineDash([9, 7]); cx.lineDashOffset = -t * 18; cx.beginPath(); cx.arc(x.x, x.y, x.r * .8, 0, 7); cx.stroke(); cx.setLineDash([]); }
  };

  HP.gala = { SCHED, ITEMS, GOSSIP, EXITS, LOCKERS, VENTS, RADIOS, accident, fireRig };
})();
