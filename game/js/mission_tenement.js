// Contract "WHITEOUT": a condemned tenement in a blizzard, four floors of a crew that is hiding the man who shot a witness.
// Roof -> upper flats -> lower flats -> street. Every floor has a loud room and a quiet line (fire escape, air shaft, a hole in a
// party wall, a dumbwaiter). The police clock starts with the first loud shot anywhere in the building.
// This file also carries the small services only this contract needs (all gated on mission.te):
//   ropes off the roof that land on a level other than 0 (m.ropes), named links (link.name), an objective that closes when you
//   reach a floor (kind: 'reach'), the police clock (m.police), gas bottles (m.gas), boiler steam (m.steam), floor story beats
//   (m.beats), and falling snow (m.snow).
'use strict';
(function () {
  const T = 48, c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), PI = Math.PI;
  // the fire escape floor takes the first letter nobody else has claimed (other contracts add tiles of their own)
  const TL = HP.TILE; let FE = 'i'; for (const ch of 'iIjJqQyYzZ') if (!TL[ch] || TL[ch].name === 'fire escape') { FE = ch; break; }
  TL[FE] = { name: 'fire escape', floor: 'metal', outside: 1 };
  const mk = HP.mapKit;

  // ================= level 3: the roof =================
  const evidenceDesk = [{ level: 0, ...c(14, 8), label: 'LAUNDRY PHONE', verb: 'SEND EVIDENCE', banner: 'EVIDENCE RECEIVED' }];
  const r = mk(44, 34);
  r.fill(6, 5, 37, 28, 'o').rect(6, 5, 37, 28, '=');                                     // tar roof, knee-high parapet
  r.fill(19, 8, 24, 12, '#').fill(20, 9, 23, 11, '.').s(21, 9, 'S').s(22, 12, 'D');      // stair bulkhead
  r.fill(28, 8, 30, 10, '#');                                                           // water tank on its frame
  r.s(35, 7, 'H');                                                                      // air shaft grate
  r.h(9, 12, 8, '=').h(9, 12, 11, '=');                                                 // pigeon coops, two rows
  r.s(15, 7, '#').s(16, 7, '#').s(32, 14, '#').s(10, 24, '#').s(11, 24, '#');           // chimney stacks
  r.h(14, 15, 18, '=').h(26, 27, 20, '=').s(18, 23, '=').h(30, 31, 23, '=').s(9, 16, '=').s(33, 18, '=').s(24, 16, '=').h(14, 15, 25, '=').s(27, 26, '=');
  r.s(6, 12, 'A').s(6, 20, 'A').s(16, 28, 'A').s(37, 21, 'A');                          // rope points

  // ================= level 2: upper flats =================
  const u = mk(44, 34);
  u.fill(3, 8, 5, 26, FE);                                                             // fire escape
  u.fill(6, 5, 37, 28, '#');
  u.fill(7, 6, 18, 13, '.').s(12, 14, 'D');                                             // 2C, gutted by a fire
  u.fill(20, 9, 23, 13, '.').s(20, 9, 'S').s(23, 9, 'S').s(21, 14, 'D');                // stair core
  u.fill(25, 6, 28, 13, '.').fill(30, 6, 36, 13, 't').s(29, 11, 'D').s(26, 14, 'D').s(31, 14, 'D');   // store, washroom
  u.v(33, 6, 9, '#').h(33, 36, 9, '#').fill(34, 6, 36, 8, 'e').s(33, 7, 'D');           // air shaft landing
  u.fill(7, 15, 36, 17, 'l').s(6, 16, 'D').s(37, 16, 'g');                              // corridor
  u.fill(14, 19, 20, 27, 'w').fill(7, 19, 12, 22, 'r').fill(7, 24, 12, 27, 't').s(13, 20, 'D').s(13, 25, 'D').s(17, 18, 'D');   // flat 2A
  u.fill(22, 19, 29, 27, 'w').fill(31, 19, 36, 22, 'r').fill(31, 24, 36, 27, 't').s(30, 21, 'D').s(30, 25, 'D').s(26, 18, 'D'); // flat 2B
  u.s(21, 26, '.');                                                                     // the hole in the party wall
  u.s(6, 20, 'g').s(6, 21, 'g').s(6, 26, 'g').s(6, 9, 'D').s(6, 11, 'b').s(15, 28, 'g').s(16, 28, 'g').s(25, 28, 'g').s(26, 28, 'g').s(37, 20, 'g').s(37, 21, 'g').s(37, 25, 'g').s(37, 11, 'g');
  // furniture
  u.h(10, 11, 15, '=').h(28, 29, 17, '=').s(34, 15, '=').s(16, 15, '#');                // corridor: crates, a flipped table, boxes, a wardrobe somebody left
  u.s(14, 22, '=').v(17, 21, 23, '=').v(20, 22, 25, '=').s(20, 27, '#').h(18, 19, 20, '=');   // 2A: television, sofa, counter, fridge, flipped table
  u.fill(10, 19, 11, 20, '=').s(7, 22, '#').h(8, 9, 27, '=');                            // 2A bed, wardrobe, bath
  u.fill(24, 22, 26, 23, '=').h(23, 25, 26, '=').s(28, 20, '=').h(27, 28, 27, '#');     // 2B: table, sofa, armchair, bookcase
  u.fill(33, 19, 34, 20, '=').s(36, 19, '#').h(32, 35, 27, '=').s(36, 24, '#').s(33, 25, '=');   // 2B bed, wardrobe, counter, fridge, table
  u.h(9, 10, 8, '=').h(15, 16, 11, '=').s(11, 12, '=').s(17, 7, '=');                    // 2C rubble
  u.v(25, 6, 8, '=').s(28, 6, '=').h(27, 28, 13, '=').v(30, 6, 8, '=').h(34, 35, 13, '=');   // store shelves, sinks, bench

  // ================= level 1: lower flats =================
  const m = mk(44, 34);
  m.fill(3, 8, 5, 26, FE);
  m.fill(6, 5, 37, 28, '#');
  m.fill(7, 6, 11, 13, 'r').fill(13, 6, 18, 13, 'w').s(12, 10, 'D').s(15, 14, 'D');     // landlord: inner office, front office
  m.fill(20, 9, 23, 13, '.').s(20, 9, 'S').s(23, 9, 'S').s(21, 14, 'D');
  m.fill(25, 6, 36, 13, 'w').fill(27, 8, 30, 11, 'r').s(27, 14, 'D');                   // card room
  m.v(33, 6, 9, '#').h(33, 36, 9, '#').fill(34, 6, 36, 8, 'e').s(33, 7, 'D');
  m.fill(7, 15, 36, 17, 'l').s(6, 16, 'D').s(37, 16, 'g');
  m.fill(7, 19, 20, 27, 't').s(17, 18, 'D').s(9, 18, 'D');                              // the kitchen
  m.fill(22, 19, 29, 27, '.').fill(31, 19, 36, 27, 'w').s(30, 23, 'D').s(26, 18, 'D');  // stash, bunk room
  m.s(6, 9, 'D').s(6, 11, 'g').s(6, 21, 'g').s(6, 22, 'g').s(6, 25, 'g').s(15, 28, 'g').s(16, 28, 'g').s(37, 21, 'g').s(37, 11, 'g');
  m.h(8, 9, 9, '=').h(9, 10, 6, '#').s(11, 13, '=');                                    // desk, bookcase, coat stand
  m.h(14, 15, 6, '=').v(18, 6, 7, '#').h(13, 14, 11, '=');                              // waiting bench, filing cabinets, counter
  m.h(28, 29, 10, '=').h(25, 26, 6, '=').h(34, 35, 13, '=').s(31, 13, '=').s(25, 13, '#').s(32, 10, '=');   // card table, bar, couch, crate, cabinet, chair
  m.h(9, 11, 21, '=').h(14, 16, 21, '=').h(9, 11, 24, '=').h(14, 16, 24, '=').h(18, 19, 27, '#').s(20, 19, '#').s(7, 27, '=');   // benches, shelving, fridge, drum
  m.h(23, 24, 21, '=').h(27, 28, 25, '=').s(29, 19, '=').s(22, 27, '#').v(36, 19, 20, '=').v(36, 23, 24, '=').v(31, 26, 27, '=').s(33, 21, '=');
  m.h(11, 12, 15, '=').h(30, 31, 17, '=').s(24, 15, '=');                                // corridor: radiator, a table on its side, boxes

  // ================= level 0: street level =================
  const s = mk(44, 34);
  s.fill(2, 29, 41, 32, 'a').fill(2, 5, 5, 28, 'a').fill(38, 2, 41, 28, 'a');           // street, west alley, east alley
  s.h(1, 6, 4, '#').v(1, 4, 33, '#').h(1, 42, 33, '#').v(42, 1, 33, '#').h(37, 42, 1, '#').v(37, 1, 4, '#');
  s.h(39, 40, 2, 'E');                                                                  // the alley gate
  s.fill(6, 5, 37, 28, '#');
  s.fill(7, 6, 18, 13, 't').s(15, 14, 'D').s(6, 11, 'D');                               // laundry
  s.fill(20, 9, 23, 13, '.').s(20, 9, 'S').s(21, 14, 'D').s(22, 14, 'D');
  s.fill(7, 15, 11, 27, 'w').s(12, 22, 'D').s(6, 25, 'D');                              // the super's room
  s.fill(13, 15, 29, 27, 't').s(20, 28, 'D').s(21, 28, 'D').h(16, 18, 28, 'g').h(23, 25, 28, 'g');   // lobby
  s.fill(31, 15, 36, 27, '.').s(30, 21, 'D').s(37, 24, 'D');                            // coal store
  s.fill(25, 6, 36, 13, 'e').v(33, 6, 9, '#').h(33, 36, 9, '#').fill(34, 6, 36, 8, 'e').s(33, 7, 'D').h(33, 34, 14, 'D').s(37, 11, 'D');   // boiler room
  s.s(16, 19, '#').s(26, 19, '#').s(16, 24, '#').s(26, 24, '#').v(29, 16, 17, '#');     // lobby pillars, mailboxes
  s.h(24, 26, 16, '=').h(14, 15, 26, '=').h(27, 28, 26, '=').h(20, 21, 21, '=').s(18, 25, '=').s(23, 25, '=').s(13, 19, '=');
  s.h(8, 12, 6, '=').h(12, 13, 10, '=').s(17, 12, '=').s(7, 9, '=');                     // washers, folding table, baskets
  s.fill(7, 15, 8, 16, '=').h(9, 10, 20, '=').s(11, 15, '#').s(7, 27, '=');              // bed, desk, cabinet, boxes
  s.fill(35, 17, 36, 18, '=').h(31, 32, 25, '=').s(33, 20, '=').s(36, 27, '=');          // coal, crates
  s.fill(26, 6, 27, 8, '#').fill(30, 6, 31, 8, '#').h(28, 29, 11, '=').s(25, 12, '=').s(32, 12, '=').s(35, 12, '=').s(25, 6, '=');   // two boilers, pipes and crates
  s.v(33, 10, 11, '#');   // coal bunker wall: the east alley door opens on the door man, not on a straight shot at Kell
  s.h(2, 3, 18, '=').s(5, 7, '=').h(40, 41, 15, '=').s(38, 20, '=').s(41, 7, '=').h(8, 9, 30, '=').fill(27, 31, 29, 32, '=').h(34, 35, 30, '=').s(14, 32, '=');

  const LV = [s.rows(), m.rows(), u.rows(), r.rows()];

  HP.missions.tenement = {
    id: 'tenement', name: 'WHITEOUT', act: 'ACT II', type: 'GAUNTLET', par: 660, art: 'c_tenement', noSeal: true, reserve: 2, te: 1, snow: 1,
    brief: 'Ada Brenner kept a rent book and was going to read it to a grand jury. Tobias Kell shot her on her own stairs. Now Kell sits in the boiler room of the Larkin, a condemned tenement on Pruett Street, and the Tallow crew holds four floors over his head. Come in off the roof. Take the landlord\'s ledger on the way down: it says who paid for the building, and for her. Then Kell. If you find Brenner’s dictaphone in flat 2B, the laundry phone can put him in custody. Leave by the east alley. The first loud shot brings every squad car in the precinct, snow or no snow.',
    intro: 'The Larkin, Pruett Street. 03:40 AM. Snow.',
    rain: 0, ambient: [0.15, 0.17, 0.23], outMul: [1.15, .9, .9, 1.7], visAdd: [.04, .03, .03, .08], base: ['#0b0e13', '#0a0c11', '#0a0c11', '#151b25'],
    levelNames: ['STREET LEVEL', 'LOWER FLATS', 'UPPER FLATS', 'ROOF'], grade: 'rgba(70,100,150,.18)',
    levels: LV, start: { level: 3, ...c(35, 26), ang: PI },
    floors: { 0: ['tile', 'wood', 'concrete', 'metal', 'asphalt'], 1: ['lino', 'tile', 'wood', 'carpet', 'concrete', 'metal'], 2: ['lino', 'wood', 'carpet', 'tile', 'concrete', 'metal'], 3: ['roof', 'concrete'] },
    links: [
      { type: 'stairs', a: { level: 3, ...c(21, 9) }, b: { level: 2, ...c(20, 9) } },
      { type: 'stairs', a: { level: 2, ...c(23, 9) }, b: { level: 1, ...c(20, 9) } },
      { type: 'stairs', a: { level: 1, ...c(23, 9) }, b: { level: 0, ...c(20, 9) } },
      { type: 'ladder', name: 'LADDER', a: { level: 2, ...c(4, 24) }, b: { level: 1, ...c(4, 9) } },
      { type: 'ladder', name: 'LADDER', a: { level: 1, ...c(4, 24) }, b: { level: 0, ...c(4, 23) } },
      { type: 'shaft', name: 'AIR SHAFT', a: { level: 3, ...c(35, 7) }, b: { level: 2, ...c(34, 6) } },
      { type: 'shaft', name: 'AIR SHAFT', a: { level: 2, ...c(36, 6) }, b: { level: 1, ...c(34, 6) } },
      { type: 'shaft', name: 'AIR SHAFT', a: { level: 1, ...c(36, 6) }, b: { level: 0, ...c(34, 6) } },
      { type: 'hatch', name: 'DUMBWAITER', a: { level: 1, ...c(10, 12) }, b: { level: 0, ...c(10, 11) } },
    ],
    anchors: [],
    // ropes off the roof: same shape as an anchor, plus the level it is tied on and the level it lands on
    ropes: [
      { level: 3, to: 2, tx: 6, ty: 12, dir: PI, land: { ...c(4.4, 12) } },
      { level: 3, to: 2, tx: 6, ty: 20, dir: PI, land: { ...c(4.4, 20) } },
      { level: 3, to: 2, tx: 16, ty: 28, dir: PI / 2, land: { ...c(16, 29.6) }, hang: true, breach: { ...c(16, 26.5) }, glass: [16, 28] },
      { level: 3, to: 2, tx: 37, ty: 21, dir: 0, land: { ...c(38.6, 21) }, hang: true, breach: { ...c(35.5, 21) }, glass: [37, 21] },
    ],
    // floor vents, authored: [level, ax, ay, bx, by]. They replace the automatic pair on each floor.
    vents: [[3, 10, 9, 30, 11], [2, 18, 13, 31, 26], [1, 36, 12, 32, 19], [0, 18, 6, 31, 27]],
    police: { t: 330, text: 'POLICE', fail: 'Blue lights on the snow. Pruett Street is sealed at both ends.' },
    gas: [{ level: 1, x: 12.6 * T, y: 22.6 * T }, { level: 1, x: 13.5 * T, y: 25.5 * T }, { level: 1, x: 18.5 * T, y: 22.5 * T }, { level: 0, x: 34.5 * T, y: 16.5 * T }],
    steam: [{ level: 0, x: 28.5 * T, y: 9.5 * T }, { level: 0, x: 32.5 * T, y: 10.5 * T }, { level: 0, x: 26.5 * T, y: 12.5 * T }, { level: 0, x: 34.5 * T, y: 12.6 * T }],
    lights: [
      // roof: one bulb at the bulkhead door, a work lamp under the tank, the coop lantern, sodium glow from the street
      [3, 22.5, 13.6, 3.6, '#ffb35c', .7, 1], [3, 29.5, 11.6, 3, '#9fd0ff', .45, 1, 1], [3, 10.5, 9.9, 2.8, '#ffcf8a', .55, 1], [3, 22, 27.4, 5, '#ffa040', .3, 0], [3, 21.5, 10.5, 2.4, '#ff5a40', .5, 1],
      // upper flats
      [2, 10, 16.5, 4, '#ffe6c0', .65, 1], [2, 21.5, 16.5, 4.5, '#ffe6c0', .8, 1], [2, 32.5, 16.5, 4, '#ffe6c0', .6, 1, 1], [2, 21.5, 11.5, 3, '#ffb35c', .6, 1],
      [2, 15.2, 22.5, 3.6, '#7fb6ff', .7, 1, 1], [2, 18.5, 26, 3, '#ffcf8a', .5, 1], [2, 9.5, 25.5, 2.6, '#dfeaff', .4, 1],
      [2, 25.5, 21, 4, '#ffcf8a', .85, 1], [2, 33.5, 25.5, 3, '#dfeaff', .7, 1], [2, 31.5, 11, 3.6, '#cfe3ff', .7, 1, 1],
      // lower flats
      [1, 10, 16.5, 4, '#ffe6c0', .65, 1], [1, 21.5, 16.5, 4.5, '#ffe6c0', .8, 1], [1, 32.5, 16.5, 4, '#ffe6c0', .6, 1, 1], [1, 21.5, 11.5, 3, '#ffb35c', .6, 1],
      [1, 9, 8.2, 3, '#9fe0a0', .7, 1], [1, 15.5, 9.5, 3.6, '#ffcf8a', .7, 1], [1, 29, 9.4, 3.8, '#ffd28a', .95, 1],
      [1, 10.5, 22.6, 4.5, '#dfeaff', .85, 1], [1, 15.5, 25.6, 4.5, '#dfeaff', .85, 1, 1], [1, 25.5, 23, 3, '#ff9a4a', .45, 1],
      // street level
      [0, 21.5, 18.5, 5.5, '#ffe6c0', .85, 1], [0, 15, 23, 4, '#ffe6c0', .6, 1, 1], [0, 27.5, 23, 4, '#ffe6c0', .7, 1], [0, 21.5, 11.5, 3, '#ffb35c', .6, 1],
      [0, 10.5, 8.5, 4.5, '#dfeaff', .8, 1], [0, 16.5, 11, 3, '#dfeaff', .5, 1, 1], [0, 9.5, 22, 3, '#ffb35c', .5, 1], [0, 33.5, 22, 3.5, '#ff9a4a', .45, 1, 1],
      [0, 28.5, 9.4, 3.8, '#ff5a20', .8, 0, 1], [0, 32.4, 9.6, 3, '#ff5a20', .6, 0, 1], [0, 35.5, 11.5, 2.6, '#ff3020', .4, 1],
      [0, 12, 30.5, 5.5, '#ffa040', .75, 1], [0, 31, 30.5, 5.5, '#ffa040', .75, 1], [0, 21, 29.6, 3, '#ffe6c0', .6, 1], [0, 39.5, 13, 3.5, '#ffa040', .5, 1, 1], [0, 4, 20, 3, '#ffa040', .4, 1, 1],
    ],
    props: [
      // roof
      [3, 'tank', 28, 8, 3, 3, 0], [3, 'hatch', 35, 7, 1, 1, 0], [3, 'shelf', 9, 8, 2, 1, 0], [3, 'shelf', 11, 8, 2, 1, 0], [3, 'shelf', 9, 11, 2, 1, 0], [3, 'shelf', 11, 11, 2, 1, 0],
      [3, 'vent', 15, 7, 1, 1, 0], [3, 'vent', 16, 7, 1, 1, 0], [3, 'vent', 32, 14, 1, 1, 0], [3, 'vent', 10, 24, 1, 1, 0], [3, 'vent', 11, 24, 1, 1, 0],
      [3, 'crates', 14, 18, 2, 1, 0], [3, 'boxes', 26, 20, 1, 1, 0], [3, 'boxes', 27, 20, 1, 1, 0], [3, 'toolbox', 18, 23, 1, 1, 0], [3, 'crates', 30, 23, 2, 1, 0], [3, 'boxes', 9, 16, 1, 1, 0], [3, 'dish', 33, 18, 1, 1, 0], [3, 'boxes', 24, 16, 1, 1, 0], [3, 'crates', 14, 25, 2, 1, 0], [3, 'toolbox', 27, 26, 1, 1, 0],
      // upper flats
      [2, 'crates', 10, 15, 2, 1, 0], [2, 'dining', 28, 17, 2, 1, 0], [2, 'boxes', 34, 15, 1, 1, 0], [2, 'cabinet', 16, 15, 1, 1, 0, 'IN CLOSET'],
      [2, 'cabinet', 14, 22, 1, 1, 0], [2, 'sofa', 17, 21, 1, 3, 0], [2, 'bar', 20, 22, 1, 4, 0], [2, 'cabinet', 20, 27, 1, 1, 0], [2, 'dining', 18, 20, 2, 1, 0],
      [2, 'bed', 10, 19, 2, 2, 0], [2, 'cabinet', 7, 22, 1, 1, 0, 'IN CLOSET'], [2, 'slab', 8, 27, 2, 1, 0],
      [2, 'dining', 24, 22, 3, 2, 0], [2, 'sofa', 23, 26, 3, 1, PI], [2, 'armchair', 28, 20, 1, 1, 0], [2, 'bookshelf', 27, 27, 2, 1, 0],
      [2, 'bed', 33, 19, 2, 2, 0], [2, 'cabinet', 36, 19, 1, 1, 0, 'IN CLOSET'], [2, 'bar', 32, 27, 4, 1, 0], [2, 'cabinet', 36, 24, 1, 1, 0], [2, 'coffee', 33, 25, 1, 1, 0],
      [2, 'boxes', 9, 8, 1, 1, 0], [2, 'boxes', 10, 8, 1, 1, 0], [2, 'crates', 15, 11, 2, 1, 0], [2, 'boxes', 11, 12, 1, 1, 0], [2, 'toolbox', 17, 7, 1, 1, 0],
      [2, 'shelf', 25, 6, 1, 3, 0], [2, 'boxes', 28, 6, 1, 1, 0], [2, 'crates', 27, 13, 2, 1, 0], [2, 'cart', 30, 6, 1, 1, 0], [2, 'cart', 30, 7, 1, 1, 0], [2, 'cart', 30, 8, 1, 1, 0], [2, 'seats', 34, 13, 2, 1, 0],
      // lower flats
      [1, 'desk', 8, 9, 2, 1, 0], [1, 'bookshelf', 9, 6, 2, 1, 0], [1, 'lampf', 11, 13, 1, 1, 0], [1, 'seats', 14, 6, 2, 1, 0], [1, 'cabinet', 18, 6, 1, 1, 0], [1, 'cabinet', 18, 7, 1, 1, 0], [1, 'desk', 13, 11, 2, 1, 0],
      [1, 'cardtable', 28, 10, 2, 1, 0], [1, 'bar', 25, 6, 2, 1, 0], [1, 'sofa', 34, 13, 2, 1, PI], [1, 'crates', 31, 13, 1, 1, 0], [1, 'cabinet', 25, 13, 1, 1, 0], [1, 'armchair', 32, 10, 1, 1, 0],
      [1, 'panel', 9, 21, 3, 1, 0], [1, 'panel', 14, 21, 3, 1, 0], [1, 'panel', 9, 24, 3, 1, 0], [1, 'panel', 14, 24, 3, 1, 0], [1, 'shelf', 18, 27, 2, 1, 0], [1, 'cabinet', 20, 19, 1, 1, 0], [1, 'boxes', 7, 27, 1, 1, 0],
      [1, 'crates', 23, 21, 2, 1, 0], [1, 'crates', 27, 25, 2, 1, 0], [1, 'boxes', 29, 19, 1, 1, 0], [1, 'cabinet', 22, 27, 1, 1, 0], [1, 'hbed', 36, 19, 1, 2, 0], [1, 'hbed', 36, 23, 1, 2, 0], [1, 'hbed', 31, 26, 1, 2, 0], [1, 'boxes', 33, 21, 1, 1, 0],
      [1, 'crates', 11, 15, 2, 1, 0], [1, 'dining', 30, 17, 2, 1, 0], [1, 'boxes', 24, 15, 1, 1, 0],
      // street level
      [0, 'cabinet', 29, 16, 1, 1, 0], [0, 'cabinet', 29, 17, 1, 1, 0], [0, 'desk', 24, 16, 3, 1, 0], [0, 'seats', 14, 26, 2, 1, 0], [0, 'seats', 27, 26, 2, 1, 0], [0, 'dining', 20, 21, 2, 1, 0], [0, 'bonsai', 18, 25, 1, 1, 0], [0, 'bonsai', 23, 25, 1, 1, 0], [0, 'boxes', 13, 19, 1, 1, 0],
      [0, 'tmachine', 8, 6, 1, 1, 0], [0, 'tmachine', 9, 6, 1, 1, 0], [0, 'tmachine', 10, 6, 1, 1, 0], [0, 'tmachine', 11, 6, 1, 1, 0], [0, 'tmachine', 12, 6, 1, 1, 0], [0, 'dining', 12, 10, 2, 1, 0], [0, 'boxes', 17, 12, 1, 1, 0], [0, 'cart', 7, 9, 1, 1, 0],
      [0, 'bed', 7, 15, 2, 2, 0], [0, 'desk', 9, 20, 2, 1, 0], [0, 'cabinet', 11, 15, 1, 1, 0], [0, 'boxes', 7, 27, 1, 1, 0],
      [0, 'boxes', 35, 17, 2, 2, 0], [0, 'crates', 31, 25, 2, 1, 0], [0, 'toolbox', 33, 20, 1, 1, 0], [0, 'boxes', 36, 27, 1, 1, 0],
      [0, 'engine', 26, 6, 2, 3, 0], [0, 'engine', 30, 6, 2, 3, 0], [0, 'crates', 28, 11, 2, 1, 0], [0, 'toolbox', 25, 12, 1, 1, 0], [0, 'generator', 32, 12, 1, 1, 0], [0, 'boxes', 35, 12, 1, 1, 0], [0, 'toolbox', 25, 6, 1, 1, 0],
      [0, 'crates', 2, 18, 2, 1, 0], [0, 'boxes', 5, 7, 1, 1, 0], [0, 'crates', 40, 15, 2, 1, 0], [0, 'boxes', 38, 20, 1, 1, 0], [0, 'boxes', 41, 7, 1, 1, 0], [0, 'crates', 8, 30, 2, 1, 0], [0, 'container_b', 27, 31, 3, 2, 0], [0, 'crates', 34, 30, 2, 1, 0], [0, 'boxes', 14, 32, 1, 1, 0],
    ],
    decor: [],
    // snow where the sky can reach, soot where the fire was, coal dust, and the stain on the stairs
    paint(lv, d, T, L) {
      const hs = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + lv * 17.3) * 43758.5453; return v - Math.floor(v); };
      for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
        const p = L.P(tx, ty); if (!p.outside || p.void) continue; const x = tx * T, y = ty * T, k = hs(tx, ty);
        d.fillStyle = 'rgba(214,226,240,' + (lv === 3 ? .34 + k * .2 : lv === 0 ? .16 + k * .14 : .22 + k * .16) + ')'; d.fillRect(x, y, T, T);
        if (k > .45) { const g = d.createRadialGradient(x + 24, y + 24, 2, x + 24, y + 24, 30 + k * 26); g.addColorStop(0, 'rgba(238,244,255,' + (.1 + k * .2) + ')'); g.addColorStop(1, 'rgba(238,244,255,0)'); d.fillStyle = g; d.fillRect(x - 40, y - 40, T + 80, T + 80); }
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const q = L.P(tx + dx, ty + dy); if (!(q.wall || q.low)) continue; d.fillStyle = 'rgba(235,242,252,.5)'; if (dx) d.fillRect(dx < 0 ? x : x + T - 7, y, 7, T); else d.fillRect(x, dy < 0 ? y : y + T - 7, T, 7); }
      }
      // the iron rail on the open sides of the fire escape
      d.strokeStyle = 'rgba(150,160,176,.75)'; d.lineWidth = 3; d.beginPath(); for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) { if (L.P(tx, ty).name !== 'fire escape') continue; const x = tx * T, y = ty * T; if (L.P(tx - 1, ty).void) { d.moveTo(x + 2, y); d.lineTo(x + 2, y + T); } if (L.P(tx, ty - 1).void) { d.moveTo(x, y + 2); d.lineTo(x + T, y + 2); } if (L.P(tx, ty + 1).void) { d.moveTo(x, y + T - 2); d.lineTo(x + T, y + T - 2); } } d.stroke();
      // Enamel landing plaques and surviving laundry signs stay readable when the circuit goes dark.
      const sign = (x, y, text, edge, width) => {
        d.save(); d.translate(x*T, y*T); d.fillStyle = '#25282a';
        d.fillRect(-width/2, -10, width, 20); d.strokeStyle = edge;
        d.strokeRect(-width/2, -10, width, 20); d.fillStyle = edge;
        d.fillRect(-width/2 + 3, -7, 3, 14); d.font = 'bold 11px system-ui';
        d.textAlign = 'center'; d.fillText(text, 2, 4, width - 13); d.restore();
      };
      const floors = [['G · LAUNDRY', '#bddfcb'], ['1 · RENT OFFICE', '#e3bd88'], ['2 · FLATS', '#a9cfe2'], ['R · ROOF', '#ddd5c2']];
      sign(21.5, 10.65, floors[lv][0], floors[lv][1], 112);
      if (lv === 2) sign(26.5, 17.8, 'FLAT 2B', '#a9cfe2', 62);
      if (lv === 1) sign(15.5, 14.95, 'RENT OFFICE', '#e3bd88', 90);
      if (lv === 0) {
        sign(7.45, 11.25, 'WEST COURT', '#bddfcb', 86);
        sign(36.3, 30.1, 'EAST ALLEY →', '#ded4ac', 95);
        sign(39.7, 7.8, 'GATE ↑', '#ded4ac', 58);
      }
      if (lv === 3) { d.strokeStyle = 'rgba(30,40,56,.5)'; d.lineWidth = 5; d.setLineDash([7, 15]); d.beginPath(); d.moveTo(36.4 * T, 26.4 * T); d.lineTo(35.6 * T, 26.5 * T); d.stroke(); d.setLineDash([]); }
      if (lv === 2) { const g = d.createRadialGradient(12 * T, 9.5 * T, 20, 12 * T, 9.5 * T, 6.5 * T); g.addColorStop(0, 'rgba(6,5,4,.8)'); g.addColorStop(1, 'rgba(6,5,4,0)'); d.fillStyle = g; d.fillRect(7 * T, 6 * T, 12 * T, 8 * T); d.fillStyle = 'rgba(60,52,44,.7)'; for (let i = 0; i < 26; i++) d.fillRect(21 * T + hs(i, 3) * T, 25.7 * T + hs(i, 9) * 1.2 * T, 5 + hs(i, 1) * 9, 4 + hs(i, 2) * 6); }
      if (lv === 1) { d.fillStyle = 'rgba(74,4,10,.5)'; d.beginPath(); d.ellipse(22 * T, 11.6 * T, 30, 17, .3, 0, 7); d.fill(); d.fillStyle = 'rgba(74,4,10,.35)'; d.beginPath(); d.ellipse(21.3 * T, 12.5 * T, 13, 8, 1, 0, 7); d.fill(); }
      if (lv === 0) {
        const phone = evidenceDesk[0];
        d.save(); d.translate(phone.x, phone.y - 12);
        d.fillStyle = 'rgba(0,0,0,.45)'; d.fillRect(-8, -5, 20, 16);
        d.fillStyle = '#536163'; d.fillRect(-10, -8, 20, 16);
        d.fillStyle = '#17232a'; d.fillRect(-8, -6, 5, 12);
        d.fillStyle = '#8dc2aa'; d.fillRect(0, -5, 6, 2);
        d.fillStyle = '#a9b9ae'; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) d.fillRect(i * 2.5, j * 2.5, 1.5, 1.5);
        d.restore();
      }
      if (lv === 0) { const g = d.createRadialGradient(34 * T, 20 * T, 10, 34 * T, 20 * T, 5 * T); g.addColorStop(0, 'rgba(5,5,6,.7)'); g.addColorStop(1, 'rgba(5,5,6,0)'); d.fillStyle = g; d.fillRect(31 * T, 15 * T, 6 * T, 13 * T); }
    },
    objectives: [
      { id: 'down', text: 'Get down off the roof', level: 3, ...c(21, 10), kind: 'reach', below: 3 },
      { id: 'ledger', text: 'Take the ledger from the landlord\'s safe', level: 1, x: 7.5 * T, y: 6.5 * T, kind: 'pickup', label: 'THE LEDGER', lock: 1, after: 'down' },
      { id: 'kell', text: 'Stop Kell in the boiler room, or send the ledger and Brenner’s tape from the laundry phone', level: 0, ...c(29, 10), kind: 'kill', after: 'ledger',
        get alt() { return HP.game.mission?.id === 'tenement' && HP.game.obj?.tape?.done && HP.game.obj.ledger.done ? evidenceDesk : []; } },
      { id: 'exfil', text: 'Leave by the east alley', level: 0, ...c(39.5, 3.6), kind: 'zone', r: 1.8 * T, after: 'kell' },
    ],
    bonus: [
      { id: 'tape', text: 'Find Ada Brenner\'s dictaphone in flat 2B', level: 2, x: 35.5 * T, y: 22.4 * T, label: 'DICTAPHONE', verb: 'TAKE', reward: { gold: 200 } },
      { id: 'float', text: 'Lift the card game\'s float from behind the bar', level: 1, x: 25.6 * T, y: 7.6 * T, label: 'THE FLOAT', verb: 'LIFT', reward: { gold: 250 } },
      { id: 'cold', text: 'Reach the boiler room before the first loud shot', label: 'COLD ARRIVAL', reward: { gold: 300 } },
    ],
    events: [
      { on: 'obj:kell', banner: ['KELL IS DOWN', 'What is left of his crew is coming down the stairs.'], spawn: ['striker', 'rifle'], at: { level: 0, ...c(21.5, 11.5) }, hostile: true },
    ],
    bossAdds: [c(33.5, 16), c(34, 12.6)],
    power: [{ level: 0, x: 9.5 * T, y: 15.14 * T, sx: 9.5 * T, sy: 16.3 * T, fix: 1 }, { level: 1, x: 18.5 * T, y: 15.14 * T, sx: 18.5 * T, sy: 16.3 * T }, { level: 2, x: 27 * T, y: 6.14 * T, sx: 27 * T, sy: 7.3 * T }],
    emergency: [[0, 21.5, 12, 2.6], [0, 21, 26.5, 2.8], [0, 34, 13, 2.4], [1, 21.5, 12, 2.6], [1, 8, 16.5, 2.6], [1, 35, 16.5, 2.6], [2, 21.5, 12, 2.6], [2, 8, 16.5, 2.6], [2, 35, 16.5, 2.6]],
    generator: null, cameras: [], lasers: [], alarms: [],
    reinforce: { level: 1, ...c(21.5, 11.5), squad: ['rifle', 'striker', 'guard', 'guard'], banner: ['STAIRWELL', 'More of the Tallow crew'] },
    pickups: [
      ['ammo', 3, 21.5, 10.6], ['util', 3, 31.5, 11.5, 'flash'],
      ['medkit', 2, 9, 26], ['ammo', 2, 26.5, 8], ['weapon', 2, 27.5, 10.5, ['smg', 1]], ['util', 2, 14.5, 7.5, 'smoke'], ['ammo', 2, 35, 21.5], ['util', 2, 19.5, 26.4, 'flash'], ['ammo', 2, 4.5, 14],
      ['medkit', 1, 16.5, 12.5], ['ammo', 1, 24.5, 26], ['weapon', 1, 23.5, 26.4, ['shotgun', 2]], ['util', 1, 28.5, 20, 'frag'], ['medkit', 1, 34, 26], ['ammo', 1, 35.5, 12], ['util', 1, 8, 26, 'flash'], ['ammo', 1, 11, 7.5],
      ['medkit', 0, 9, 24.5], ['ammo', 0, 10.5, 16.5], ['util', 0, 17, 7.5, 'smoke'], ['ammo', 0, 28, 16], ['medkit', 0, 32, 26.5], ['ammo', 0, 35, 22], ['util', 0, 32, 16.5, 'frag'], ['medkit', 0, 35.6, 7.5], ['ammo', 0, 3, 12],
    ],
    enemies: [
      // ---- roof: three men who drew the short straw
      [3, 'guard', 22, 26.4, null, { face: PI / 2, smoke: 1 }],
      [3, 'guard', 13, 9.6, [[13, 9.6], [8, 9.6], [8, 13], [14, 13.5]], {}],
      [3, 'rifle', 22, 14.5, [[22, 14.5], [30, 13], [31, 17], [24, 20], [16, 16]], { light: 1 }],
      // ---- upper flats: the corridor choke, the television, the long table
      [2, 'guard', 9, 16, [[9, 16], [34, 16]], {}],
      [2, 'guard', 19, 16.5, null, { face: 0, smoke: 1 }],
      [2, 'guard', 15.5, 22.6, null, { face: PI }],
      [2, 'guard', 18.6, 22.6, null, { face: PI }],
      [2, 'rifle', 25.5, 24.6, null, { face: -PI / 2 }],
      [2, 'striker', 33, 25.6, [[33, 25.6], [28.5, 25], [28.5, 21.4], [32, 21.4]], {}],
      [2, 'guard', 31.5, 11.5, null, { face: PI / 2 }],
      // ---- lower flats: the smoker on the fire escape, the landlord and his door, the kitchen, the game
      [1, 'guard', 4, 15.5, null, { face: PI, smoke: 1 }],
      [1, 'guard', 7.6, 11, null, { face: 0, name: 'OSRIC PELL', vip: 1, hp: .9 }],
      [1, 'guard', 16, 9, null, { face: PI / 2 }],
      [1, 'rifle', 34, 16, [[34, 16], [9, 16]], {}],
      [1, 'guard', 10, 22.6, null, { face: -PI / 2 }],
      [1, 'rifle', 19, 23.5, null, { face: PI }],
      [1, 'officer', 28.5, 8.7, null, { face: PI / 2, name: 'THE BAGMAN' }],
      [1, 'guard', 27, 10.6, null, { face: 0 }],
      [1, 'striker', 30.6, 10.6, null, { face: PI }],
      [1, 'heavy', 25.6, 9.4, null, { face: 0 }],
      [1, 'striker', 26, 23, null, { face: -PI / 2 }],
      // ---- street level: lookouts, the lobby crossfire, the coal store, Kell and his two
      [0, 'guard', 19, 30, null, { face: PI / 2, smoke: 1 }],
      [0, 'rifle', 10, 30.6, [[10, 30.6], [36, 30.6]], {}],
      [0, 'guard', 39.5, 20, [[39.5, 26], [39.5, 8]], {}],
      [0, 'shield', 21.5, 23.6, null, { face: -PI / 2 }],
      [0, 'guard', 14.5, 20.5, null, { face: 0 }],
      [0, 'guard', 28, 22.5, null, { face: PI }],
      [0, 'rifle', 15, 16.5, [[15, 16.5], [27, 17.6], [27.6, 25], [15, 25]], {}],
      [0, 'guard', 10.5, 7.6, null, { face: -PI / 2 }],
      [0, 'heavy', 33.5, 19, null, { face: PI / 2 }],
      [0, 'rifle', 34, 10.6, null, { face: PI / 2 }],
      [0, 'striker', 25.6, 10.5, null, { face: 0 }],
      [0, 'boss', 29, 9.6, null, { face: PI / 2, name: 'TOBIAS KELL', tag: 'kell', hp: .7 }],
    ],
    // floor story beats: the first time you stand in a place. [level, tx0, ty0, tx1, ty1, who, text]
    beats: [
      [3, 6, 5, 37, 28, 'WRAITH', 'Snow covers a roof like a sheet covers a body.'],
      [2, 3, 8, 5, 26, 'WRAITH', 'Iron under my hands, cold enough to keep the skin.'],
      [2, 7, 6, 18, 13, 'WRAITH', 'Flat 2C burned in March. Nobody asked how.'],
      [2, 7, 15, 36, 17, 'WRAITH', 'One corridor, eight doors. Somebody dies in every one.'],
      [2, 31, 19, 36, 22, 'WRAITH', 'Her room. The bed is still made.'],
      [1, 20, 9, 23, 13, 'WRAITH', 'This is the stair. They never washed it.'],
      [1, 7, 6, 11, 13, 'WRAITH', 'Pell kept two books. The honest one is thin.'],
      [1, 7, 19, 20, 27, 'JUNO', 'Gas bottles on that floor. One round and the room is gone.'],
      [1, 25, 6, 32, 13, 'WRAITH', 'Four men, one lamp, a game nobody is winning.'],
      [0, 13, 15, 29, 27, 'WRAITH', 'Brass mailboxes. Half the names are dead.'],
      [0, 31, 15, 36, 27, 'JUNO', 'He is behind that door. He does not go down easy.'],
      [0, 25, 6, 36, 13, 'KELL', 'She begged, you know. You will not get the chance.'],
      [0, 38, 2, 41, 28, 'WRAITH', 'The alley. Snow already filling my tracks.'],
    ],
    story: {
      pre: [
        { who: 'JUNO', text: 'Ada Brenner. Bookkeeper. Shot on her own stairs, Tuesday.' },
        { who: 'JUNO', text: 'The shooter is Tobias Kell. The Tallow crew is hiding him.' },
        { who: 'WRAITH', text: 'Where?' },
        { who: 'JUNO', text: 'The Larkin. Condemned. Four floors, and Kell at the bottom.' },
        { who: 'JUNO', text: 'The landlord kept a ledger. It names who paid for her.' },
        { who: 'WRAITH', text: 'Then I start at the top and read on the way down.' },
      ],
      post: [
        { who: 'JUNO', text: 'The ledger has a column for the Table. Monthly. In ink.' },
        { who: 'WRAITH', text: 'She kept the same column. That is why she is dead.' },
        { who: 'JUNO', text: 'Snow will have the roof clean by morning.' },
        { who: 'WRAITH', text: 'Not the stairs.' },
      ],
      radio: [
        { at: 'start', who: 'JUNO', text: 'Three on the roof. Stairs, fire escape or the air shaft. Your pick.' },
        { at: 'obj:down', who: 'JUNO', text: 'You are inside. Ledger is one floor down, north-west office.' },
        { at: 'obj:ledger', who: 'JUNO', text: 'The office dumbwaiter drops to the laundry. Call in the tape and ledger there, or take Kell in the boiler room.' },
        { at: 'obj:kell', who: 'JUNO', text: 'Kell is done. East alley, the gate at the north end.' },
        { at: 'combat', who: 'JUNO', text: 'That was loud. The precinct heard it. Clock is running.' },
        { at: 'low', who: 'JUNO', text: 'You are leaking. Get behind something solid.' },
        { at: 'exfil', who: 'JUNO', text: 'Walk. Do not run. You are a man going home in the snow.' },
      ],
    },
    // ---- briefing data for the sandbox briefing ----
    intel: {
      rooms: [
        { name: 'ROOF: START', level: 3, x: 35, y: 26 }, { name: 'STAIR BULKHEAD', level: 3, x: 22, y: 10 }, { name: 'WATER TANK', level: 3, x: 29, y: 11 }, { name: 'PIGEON COOPS', level: 3, x: 10, y: 10 }, { name: 'AIR SHAFT', level: 3, x: 35, y: 7 },
        { name: 'FIRE ESCAPE', level: 2, x: 4, y: 17 }, { name: 'FLAT 2C (BURNED)', level: 2, x: 12, y: 10 }, { name: 'STAIRS', level: 2, x: 21, y: 11 }, { name: 'STORE', level: 2, x: 26, y: 10 }, { name: 'WASHROOM', level: 2, x: 31, y: 11 },
        { name: 'CORRIDOR', level: 2, x: 21, y: 16 }, { name: 'FLAT 2A', level: 2, x: 16, y: 24 }, { name: '2A BEDROOM', level: 2, x: 9, y: 21 }, { name: 'FLAT 2B', level: 2, x: 27, y: 24 }, { name: 'BRENNER\'S ROOM', level: 2, x: 33, y: 21 },
        { name: 'FIRE ESCAPE', level: 1, x: 4, y: 17 }, { name: 'LANDLORD\'S OFFICE', level: 1, x: 9, y: 10 }, { name: 'FRONT OFFICE', level: 1, x: 15, y: 10 }, { name: 'STAIRS', level: 1, x: 21, y: 11 }, { name: 'CARD ROOM', level: 1, x: 29, y: 9 },
        { name: 'CORRIDOR', level: 1, x: 21, y: 16 }, { name: 'THE KITCHEN', level: 1, x: 13, y: 23 }, { name: 'STASH', level: 1, x: 25, y: 23 }, { name: 'BUNK ROOM', level: 1, x: 33, y: 23 },
        { name: 'LAUNDRY', level: 0, x: 12, y: 9 }, { name: 'STAIRS', level: 0, x: 21, y: 11 }, { name: 'BOILER ROOM', level: 0, x: 29, y: 10 }, { name: 'SUPER\'S ROOM', level: 0, x: 9, y: 21 }, { name: 'LOBBY', level: 0, x: 21, y: 20 },
        { name: 'COAL STORE', level: 0, x: 33, y: 21 }, { name: 'WEST ALLEY', level: 0, x: 4, y: 17 }, { name: 'PRUETT STREET', level: 0, x: 21, y: 30 }, { name: 'EAST ALLEY: EXIT', level: 0, x: 39, y: 4 },
      ],
      notes: [
        'No alarm system. The crew shouts, and each floor only hears its own shooting.',
        'The first loud shot anywhere starts the police clock: five and a half minutes to be in the east alley. Suppressed rounds, hands and breaking glass do not start it.',
        'Four ropes off the roof: two drop to the fire escape, two hang you outside a window (flat 2A from the south, Brenner\'s room from the east).',
        'The air shaft runs roof to boiler room. It lets you out in the washroom, behind the card game, and behind Kell\'s boilers.',
        'The safe wants a key or eight noisy seconds. The landlord carries a key. So does the Bagman at the card table.',
        'The kitchen is cooking on bottled gas. So is the coal store heater.',
        'Kell wears a plate and charges. Walls and boilers stop him. Dead eye will not finish him in one breath.',
        'One breaker kills every lamp in the building: super\'s room, lower corridor, or the upper store.',
      ],
    },
    options: [
      ['OFF THE ROOF', ['the bulkhead stairs: straight into the corridor guard', 'rope to the fire escape, then a window or the corridor end door', 'rope and hang outside flat 2A: breach the glass onto the television', 'the air shaft: comes out in the upper washroom, one man in it']],
      ['THE POLICE CLOCK', ['there are no alarm panels: suppressed rounds, hands and breaking glass never start it', 'the first loud shot or gas blast anywhere gives five and a half minutes to reach the east alley', 'stay cold as far as the boiler room and the clock starts one door from the way out', 'start it on the roof and outrun it: each floor only hears its own shooting']],
      ['THE LIGHTS', ['breaker in the upper store, beside the stair core', 'breaker on the lower corridor wall, outside the rent office', 'breaker in the super\'s room off the lobby: guards go to whichever breaker you trip', 'shoot out the corridor bulbs one at a time', 'leave them on: the emergency lamps at the stairs and the corridor ends stay lit either way']],
      ['THE TALLOW CREW', ['the fire escape, the air shaft and the dumbwaiter pass every floor without opening a corridor door', 'take the lone men by hand: the washroom guard, the smoker on the fire escape landing, the man at the laundry washers', 'suppressed, a room at a time: floor vents run burned-out 2C to the 2B bathroom, the card room to the bunk room, the laundry to the coal store', 'hold the stair core door on each floor: their reinforcements come down the same stairs']],
      ['UPPER FLATS', ['hold the stair door and let the corridor come to you', 'fire escape ladder: never set foot inside', 'through 2A and the hole in the wall into 2B, skipping the corridor', 'air shaft again, straight down past the floor']],
      ['THE DICTAPHONE (BRENNER\'S ROOM, OPTIONAL)', ['rope off the east parapet and in through her window: you land beside the bed', 'through 2A and the hole in the party wall, then her door while the striker is on the far leg of his round', 'the floor vent from burned-out 2C comes up in the 2B bathroom, next door to her room', 'flash the long table from the corridor door and take flat 2B by force']],
      ['THE LEDGER', ['in by the fire escape window, behind the landlord: his key opens the safe', 'take the Bagman\'s key off him at the card game', 'hack the safe: eight seconds, and it ticks', 'kick the front office in and shoot your way to it']],
      ['THE FLOAT (CARD ROOM, OPTIONAL)', ['air shaft to the landing behind the game, then along the north wall to the bar: the heavy stands at the bar end, facing the table', 'the floor vent from the bunk room comes up in the corner by the couch', 'cut the lower corridor breaker and lift it while they are blind', 'a grenade onto the card table from the corridor door, then collect it from what is left']],
      ['LOWER FLATS', ['slip past the card game in the dark side of the room', 'put a round in a gas bottle and let the kitchen solve itself', 'cut the breaker in the corridor and walk through blind men', 'dumbwaiter from the inner office down to the laundry']],
      ['KELL', ['take Brenner’s dictaphone in flat 2B and the ledger, then call the evidence in from the ground-floor laundry', 'air shaft drops you behind his boilers: first shots are free', 'coal chute door from the east alley, at his flank', 'through the coal store past his heavy, front door of the fight', 'make him charge a wall, then empty the magazine into his back']],
      ['WAY OUT', ['coal chute to the east alley, gate at the north end', 'coal store side door, if the alley man is down', 'front doors and round by the street, if you like an audience', 'up the shaft and off the fire escape, if the lobby is a wall of guns']],
    ],
  };

  // ======================================================================================================================
  // services (only when the running contract carries te: 1)
  // ======================================================================================================================
  if (!HP.game || !HP.Player) return;
  const G = HP.game, F = HP.fx, U = HP.ui, PP = HP.Player.prototype;
  const on = () => !!(G.mission && G.mission.te && G.te);
  const say = (who, text) => { if (HP.story && HP.story.say) HP.story.say({ who, text, keep: 1 }); else if (HP.sub) HP.sub(who, text); };

  const st0 = G.start; G.start = (ms) => {
    st0(ms); G.te = null; if (!ms.te) return;
    G.te = { ropes: (ms.ropes || []).map(a => Object.assign({}, a, { x: (a.tx + .5) * T, y: (a.ty + .5) * T, used: false, te: 1 })), gas: (ms.gas || []).map(g => Object.assign({ live: true }, g)), beat: {}, loud: false, steamT: 2, gasTip: false, lv: -1, flakes: null };
    if (ms.vents && G.s2) { G.s2.vents = []; for (const [lv, ax, ay, bx, by] of ms.vents) { const va = { level: lv, ...c(ax, ay), use: 0 }, vb = { level: lv, ...c(bx, by), use: 0 }; va.o = vb; vb.o = va; G.s2.vents.push(va, vb); } }
  };

  // ---- ropes that land on any level, and links with a name ----
  const cx0 = PP.context; PP.context = function () {
    cx0.call(this); if (!on() || this.state !== 'normal') return;
    const c0 = this.ctx;
    if (c0 && c0.kind !== 'vault') return;
    for (const a of G.te.ropes) {
      if (this.level === a.level && HP.dist(this.x, this.y, a.x, a.y) < 78) { this.ctx = { label: 'RAPPEL', kind: 'rappel', a }; return; }
      if (this.level === a.to && a.used && !a.hang && HP.dist(this.x, this.y, a.land.x, a.land.y) < 50) { this.ctx = { label: 'CLIMB', kind: 'climb', a }; return; }
    }
  };
  const ra0 = PP.s_rappel; PP.s_rappel = function (dt) { const a = this.rap; ra0.call(this, dt); if (a && a.te && this.level === 0) this.level = a.to; };
  const cl0 = PP.s_climb; PP.s_climb = function (dt) { const a = this.rap; cl0.call(this, dt); if (a && a.te && this.level === 1) this.level = a.level; };
  const br0 = PP.s_breach; PP.s_breach = function (dt, rdt, L) {
    const a = this.rap, b = this.br, was = b && b.broke; br0.call(this, dt, rdt, L);
    if (a && a.te && b && b.broke && !was) { const gx = (a.glass[0] + .5) * T, gy = (a.glass[1] + .5) * T; for (const e of G.enemies) if (!e.dead && e.level === this.level && HP.dist(e.x, e.y, gx, gy) < 260 && L.los(gx, gy, e.x, e.y)) e.stagger(1.4, this.ang); G.noise(gx, gy, this.level, 420, 'glass', this); }
  };

  // ---- the police clock: the first loud shot or blast anywhere ----
  const nz0 = G.noise; G.noise = (x, y, level, radius, kind, src) => {
    if (on() && !G.te.loud && !G.done && ((kind === 'shot' && radius >= 400) || (kind === 'blast' && radius >= 900))) startClock();
    return nz0(x, y, level, radius, kind, src);
  };
  function startClock() {
    const S = G.te, pc = G.mission.police; if (S.loud || !pc || !G.dir) return; S.loud = true;
    if (!G.dir.timer) G.dir.timer = { t: pc.t, text: pc.text, fail: pc.fail };
    U.banner('SHOTS FIRED', 'Police in ' + Math.floor(pc.t / 60) + ':' + String(pc.t % 60).padStart(2, '0') + '. Be in the east alley before them.', '#ff5a40', 3.2); HP.audio.play('alert', null, null, .5);
  }

  function boom(g, by) {
    if (!g.live) return; g.live = false;
    G.nades.push({ kind: 'frag', level: g.level, x: g.x, y: g.y, vx: 0, vy: 0, z: 0, vz: 0, fuse: .05, owner: by || G.player, team: 0, t: 0, spin: 0 });
    HP.decal(g.level, d => { d.fillStyle = 'rgba(10,8,6,.85)'; d.beginPath(); d.arc(g.x, g.y, 16, 0, 7); d.fill(); });
    for (const o of G.te.gas) if (o.live && o.level === g.level && HP.dist(o.x, o.y, g.x, g.y) < 150) { const q = o; setTimeout(() => { if (G.te && G.te.gas.indexOf(q) >= 0) boom(q, by); }, 260); }
  }
  const segHit = (x0, y0, x1, y1, cx, cy, rr) => { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1; let t = ((cx - x0) * dx + (cy - y0) * dy) / l2; t = HP.clamp(t, 0, 1); return Math.hypot(x0 + dx * t - cx, y0 + dy * t - cy) < rr; };

  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    if (on() && !G.done && G.obj.kell.done && !G.te.inCustody) {
      const kell = G.enemies.find(e => e.tag === 'kell' && !e.dead);
      if (kell && G.obj.ledger.done && G.obj.tape.done) {
        G.te.inCustody = true;
        G.dir.fired['obj:kell'] = 1;
        G.enemies = G.enemies.filter(e => e !== kell);
        U.addFeed('JUNO  The tape and ledger are with Brenner’s detective. Kell is in custody.', '#8fd0ff');
      }
    }
    us0(dt); if (!on() || G.done) return; const S = G.te, p = G.player, ms = G.mission;
    // The director restores its timer when a checkpoint resumes.
    if (G.dir.timer && G.dir.timer.text === ms.police.text) S.loud = true;
    // objectives that close when you reach a floor
    for (const o of ms.objectives) if (o.kind === 'reach' && !G.obj[o.id].done && p.level < o.below && p.state === 'normal') { G.obj[o.id].done = true; U.banner('INSIDE', ((G.objective() || {}).text || ''), '#ffcf70'); HP.addXP(60, 'Objective'); }
    // ropes: only the ones that touch this floor are drawn
    G.ropes = S.ropes.filter(a => a.used && (p.level === a.level || p.level === a.to));
    // story beats
    const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
    if (p.state === 'normal' && G.time > 6) for (let i = 0; i < ms.beats.length; i++) { const b = ms.beats[i]; if (S.beat[i] || b[0] !== p.level || tx < b[1] || ty < b[2] || tx > b[3] || ty > b[4]) continue; S.beat[i] = 1; if (b[5] === 'KELL' && !G.enemies.some(e => e.tag === 'kell' && !e.dead)) break; say(b[5], b[6]); break; }
    // side job: in the boiler room before anything loud
    const cold = G.obj.cold; if (cold && !cold.done && !S.loud && p.level === 0 && tx >= 25 && tx <= 36 && ty >= 6 && ty <= 13) { cold.done = true; const b = cold.def, rw = b.reward || {}; if (rw.gold) p.coins += rw.gold; HP.addXP(90, 'Side objective'); U.addFeed('SIDE OBJECTIVE: ' + b.label + '  +' + rw.gold + ' GOLD', '#8fd0ff'); HP.audio.play('loot_rare'); }
    // gas bottles: any round that passes through one
    for (const g of S.gas) { if (!g.live) continue; for (const b of G.bullets) if (b.level === g.level && segHit(b.px, b.py, b.x, b.y, g.x, g.y, 13)) { boom(g, b.owner); break; } }
    if (!S.gasTip && p.level === 1 && S.gas.some(g => g.live && g.level === 1 && HP.dist(g.x, g.y, p.x, p.y) < 330 && G.levels[1].los(p.x, p.y, g.x, g.y))) { S.gasTip = true; U.addFeed('GAS BOTTLE: one round sets it off', '#ffb060'); }
    // steam in the boiler room: thin when it is quiet, thick when Kell is fighting
    S.steamT -= dt; if (S.steamT <= 0 && p.level === 0) { const kell = G.enemies.find(e => e.tag === 'kell'), hot = kell && !kell.dead && kell.state === 'combat'; S.steamT = hot ? HP.rand(2.2, 3.6) : HP.rand(5, 8);
      const v = HP.pick(ms.steam); if (HP.dist(v.x, v.y, p.x, p.y) < 900) { G.smokes.push({ x: v.x + HP.rand(-14, 14), y: v.y + HP.rand(-14, 14), level: v.level, r: 0, max: hot ? 84 : 62, t: 0, life: hot ? 5 : 3.6, seed: Math.random() * 100 }); HP.audio.play('whoosh', v.x, v.y, .5, .45); } }
  };

  // ---- world marks: bottles, rope rings, the quiet links ----
  const dh0 = G.drawHides; G.drawHides = (cv, level, t) => {
    if (dh0) dh0(cv, level, t); if (!on()) return; const S = G.te, pl = .5 + Math.sin(t * 4) * .5;
    for (const g of S.gas) { if (!g.live || g.level !== level) continue; cv.save(); cv.translate(g.x, g.y); cv.fillStyle = 'rgba(0,0,0,.45)'; cv.beginPath(); cv.ellipse(3, 4, 11, 10, 0, 0, 7); cv.fill(); cv.fillStyle = '#8c2f22'; cv.beginPath(); cv.arc(0, 0, 10, 0, 7); cv.fill(); cv.strokeStyle = '#c45a3a'; cv.lineWidth = 2; cv.beginPath(); cv.arc(0, 0, 7.5, 3.6, 5.6); cv.stroke(); cv.fillStyle = '#c9b06a'; cv.beginPath(); cv.arc(0, 0, 3.2, 0, 7); cv.fill(); cv.fillStyle = '#2a2622'; cv.fillRect(-1, -6, 2, 4); cv.restore(); }
    for (const a of S.ropes) if (a.level === level) { cv.strokeStyle = 'rgba(160,220,255,' + (.3 + pl * .4) + ')'; cv.lineWidth = 1.5; cv.beginPath(); cv.arc(a.x, a.y, 16 + pl * 5, 0, 7); cv.stroke(); }
    for (const k of G.mission.links) { if (!k.name) continue; for (const q of [k.a, k.b]) { if (q.level !== level) continue; const o = q === k.a ? k.b : k.a, dn = o.level < q.level; cv.save(); cv.translate(q.x, q.y);
      if (k.type === 'ladder') { cv.strokeStyle = 'rgba(20,24,30,.9)'; cv.lineWidth = 3; cv.beginPath(); cv.moveTo(-9, -18); cv.lineTo(-9, 18); cv.moveTo(9, -18); cv.lineTo(9, 18); for (let i = -14; i <= 14; i += 7) { cv.moveTo(-9, i); cv.lineTo(9, i); } cv.stroke(); cv.strokeStyle = 'rgba(190,200,214,.55)'; cv.lineWidth = 1; cv.stroke(); }
      else { cv.fillStyle = 'rgba(8,9,12,.9)'; cv.fillRect(-15, -15, 30, 30); cv.strokeStyle = 'rgba(150,160,175,.6)'; cv.lineWidth = 2; cv.strokeRect(-15, -15, 30, 30); cv.lineWidth = 1; cv.beginPath(); for (let i = -9; i <= 9; i += 6) { cv.moveTo(-13, i); cv.lineTo(13, i); } cv.stroke(); }
      cv.fillStyle = 'rgba(160,220,255,' + (.45 + pl * .35) + ')'; cv.beginPath(); if (dn) { cv.moveTo(-5, 21); cv.lineTo(5, 21); cv.lineTo(0, 27); } else { cv.moveTo(-5, -21); cv.lineTo(5, -21); cv.lineTo(0, -27); } cv.fill(); cv.restore(); } }
  };

  // ---- snow: drawn under the HUD, thick outside, a few flakes past the windows inside ----
  const ud0 = U.draw; U.draw = function (cv, W, H, rdt) {
    if (on() && G.mission.snow && G.player && !G.done) { const S = G.te, p = G.player, L = G.levels[p.level], R = HP.render;
      if (!S.flakes) { S.flakes = []; for (let i = 0; i < 170; i++) S.flakes.push({ x: Math.random(), y: Math.random(), s: HP.rand(.5, 1.5), ph: Math.random() * 7, z: Math.random() }); }
      const out = 1 - (R.inside || 0), ts = F.timeScale == null ? 1 : F.timeScale, al = out * .72;
      if (out > .03) { cv.save(); cv.fillStyle = '#eef4ff'; const n = Math.round(30 + out * 140);
        for (let i = 0; i < n; i++) { const f = S.flakes[i]; f.y += rdt * (.11 + f.z * .16) * f.s * ts; f.x += rdt * (.09 + f.z * .1) * ts + Math.sin(R.t * 1.3 + f.ph) * .0006; if (f.y > 1.04) { f.y = -.04; f.x = Math.random() * 1.2 - .2; } if (f.x > 1.04) f.x -= 1.08;
          cv.globalAlpha = al * (.35 + f.z * .65); const sz = (.7 + f.z * 1.3) * f.s; cv.beginPath(); cv.arc(f.x * W, f.y * H, sz, 0, 7); cv.fill(); }
        if (out > .3) { cv.globalAlpha = out * .07; cv.fillStyle = '#dfe9f6'; cv.fillRect(0, 0, W, H); }
        cv.restore(); }
    }
    return ud0.call(this, cv, W, H, rdt);
  };
})();
