// Contract "Cold Row": a three-storey data centre in a rainstorm. Light is the whole job: pools and shadow, aisle strips on a timer,
// a breaker whose blackout only lasts if the generator in the yard died first. Ground / server floor / roof.
// Self-contained: two extra tiles (cage mesh, locked gate), procedural rack art, rope anchors that name their own levels,
// the cage lockdown, the aisle-light sweep, the second way out and the ghost bonus all live in this file.
'use strict';
(function () {
  const T = 48, PI = Math.PI, G = HP.game, F = HP.fx, U = HP.ui, PP = HP.Player.prototype;
  const c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const TL = HP.TILE; if (!TL.f) TL.f = { name: 'cage mesh', solid: 1, cage: 1 }; if (!TL.F) TL.F = { name: 'locked gate', solid: 1, cage: 1, gate: 1 };

  // ---------------- art made here: server cabinets, CRAC units, battery strings (drawn once, used as tall props) ----------------
  const mkArt = (key, w, h, fn) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const d = k.getContext('2d'); fn(d, w, h); HP.manifest['p_' + key] = { w, h, cx: w / 2, cy: h / 2 }; ART[key] = k; };
  const ART = {}, rnd = (i) => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
  const cab = (d, x, y, w, h, top, edge) => { const g = d.createLinearGradient(x, y, x, y + h); g.addColorStop(0, top[0]); g.addColorStop(1, top[1]); d.fillStyle = g; d.fillRect(x, y, w, h); d.strokeStyle = edge; d.lineWidth = 2; d.strokeRect(x + 1, y + 1, w - 2, h - 2); };
  function rackArt(seed, hot) {
    return (d, w, h) => {
      cab(d, 2, 4, w - 4, h - 8, ['#2a3038', '#14181d'], '#07090b');
      d.fillStyle = '#0b0d10'; d.fillRect(8, 12, w - 16, h - 40);                                                  // perforated top panel
      d.fillStyle = 'rgba(120,140,160,.16)'; for (let y = 16; y < h - 32; y += 6) for (let x = 12; x < w - 12; x += 6) d.fillRect(x, y, 2, 2);
      d.fillStyle = '#3a424c'; d.fillRect(6, 8, w - 12, 3); d.fillStyle = 'rgba(255,255,255,.12)'; d.fillRect(4, 5, w - 8, 1.5);
      d.fillStyle = '#05070a'; d.fillRect(6, h - 24, w - 12, 16);                                                  // the door face, with its lamps
      for (let i = 0; i < 11; i++) { const r = rnd(seed * 17 + i); d.fillStyle = hot ? (r < .6 ? '#ff7a30' : '#ffb040') : r < .62 ? '#3cff8a' : r < .85 ? '#48b4ff' : '#ffc030'; if (r > .12) d.fillRect(10 + i * 7, h - 20 + (i % 2) * 6, 3, 3); }
      d.fillStyle = hot ? 'rgba(255,120,40,.2)' : 'rgba(60,160,255,.22)'; d.fillRect(6, h - 8, w - 12, 3);
    };
  }
  function buildArt() {
    if (ART.done) return; ART.done = 1;
    for (let i = 0; i < 4; i++) mkArt('container_rack' + i, 96, 96, rackArt(i + 1, false));
    mkArt('container_rackh', 96, 96, rackArt(9, true));
    mkArt('container_ups', 96, 96, (d, w, h) => { cab(d, 2, 3, w - 4, h - 6, ['#39404a', '#1c2026'], '#090b0e'); d.fillStyle = '#101317'; for (let i = 0; i < 4; i++) d.fillRect(10, 12 + i * 19, w - 20, 13); d.fillStyle = '#e0b020'; d.fillRect(10, h - 14, 16, 5); d.fillStyle = '#58ff86'; d.fillRect(w - 20, h - 14, 5, 5); d.fillStyle = 'rgba(255,255,255,.1)'; d.fillRect(4, 4, w - 8, 1.5); });
    mkArt('container_crac', 192, 96, (d, w, h) => { cab(d, 2, 3, w - 4, h - 6, ['#5a646e', '#2b3138'], '#0b0d10'); for (const cx of [50, 142]) { d.fillStyle = '#0c0e11'; d.beginPath(); d.arc(cx, 46, 32, 0, 7); d.fill(); d.strokeStyle = '#778390'; d.lineWidth = 3; d.stroke(); d.strokeStyle = 'rgba(160,175,190,.5)'; d.lineWidth = 5; for (let i = 0; i < 5; i++) { const a = i * 1.257; d.beginPath(); d.moveTo(cx, 46); d.lineTo(cx + Math.cos(a) * 28, 46 + Math.sin(a) * 28); d.stroke(); } d.fillStyle = '#39414b'; d.beginPath(); d.arc(cx, 46, 6, 0, 7); d.fill(); } d.fillStyle = '#48b4ff'; d.fillRect(90, h - 14, 12, 4); });
    mkArt('container_gen', 192, 192, (d, w, h) => { cab(d, 4, 10, w - 8, h - 20, ['#4d5a3e', '#232a1c'], '#0a0d08'); d.fillStyle = '#12160e'; d.fillRect(16, 24, w - 32, 60); d.fillStyle = 'rgba(190,200,170,.18)'; for (let x = 20; x < w - 20; x += 9) d.fillRect(x, 28, 4, 52); d.fillStyle = '#0d100a'; d.beginPath(); d.arc(w / 2, 132, 30, 0, 7); d.fill(); d.strokeStyle = '#7d8a68'; d.lineWidth = 3; d.stroke(); d.fillStyle = '#e0b020'; for (let i = 0; i < 6; i++) d.fillRect(14 + i * 14, h - 22, 7, 7); d.fillStyle = '#1a1e14'; d.fillRect(w - 44, 96, 28, 70); d.fillStyle = '#58ff86'; d.fillRect(w - 38, 104, 6, 6); });
    for (const k in ART) if (k !== 'done') HP.assets.img['p_' + k] = ART[k];
  }
  // registered after the stock loader has taken its list (it would ask the server for a .png otherwise)
  { const A = HP.assets, ld0 = A.load; if (ld0) A.load = function () { const r = ld0.apply(this, arguments); buildArt(); return r; }; }

  const mk = HP.mapKit, props = [], RK = (lv, x, y0, y1, face, key) => { for (let y = y0; y <= y1; y++) props.push([lv, key || ('container_rack' + ((x * 3 + y) % 4)), x, y, 1, 1, face]); };
  const P = (lv, key, x, y, w, h, rot) => props.push([lv, key, x, y, w || 1, h || 1, rot || 0]);

  // =========================================================================== level 0: ground
  // site 1..54 x 1..38 inside the perimeter wall. building shell 10..45 x 8..29. street south, dock apron north, generator yard west, car park east.
  const g = mk(56, 40);
  g.fill(1, 1, 54, 38, 'a').rect(1, 1, 54, 38, '#');
  g.fill(10, 8, 45, 29, '#');
  g.fill(11, 9, 25, 13, '.');                                    // loading bay
  g.fill(27, 9, 35, 13, '.');                                    // staging / build room
  g.fill(37, 9, 44, 13, 'l');                                    // staff room and stair B
  g.fill(11, 15, 44, 17, 'l');                                   // spine corridor
  g.fill(11, 19, 17, 28, '.');                                   // UPS / battery room
  g.fill(19, 19, 23, 28, 'e');                                   // switch room
  g.fill(25, 19, 27, 21, 'l');                                   // badge office
  g.fill(29, 19, 31, 21, 'e');                                   // mantrap
  g.fill(33, 19, 36, 21, '.');                                   // riser closet
  g.fill(25, 23, 36, 28, 'm');                                   // lobby
  g.fill(38, 19, 44, 28, 'r');                                   // security control
  // doors
  for (const [x, y] of [[15, 8], [16, 8], [21, 8], [22, 8], [14, 14], [23, 14], [26, 11], [31, 14], [36, 11], [40, 14], [45, 11],
    [14, 18], [21, 18], [30, 18], [34, 18], [41, 18], [10, 24], [18, 23], [24, 20], [26, 22], [30, 22], [37, 25], [37, 20], [30, 29], [31, 29]]) g.s(x, y, 'D');
  g.h(26, 28, 29, 'g').h(33, 35, 29, 'g').v(37, 26, 27, 'g');     // lobby frontage, security hatch window
  g.s(11, 15, 'S').s(12, 15, 'S').s(43, 9, 'S').s(44, 9, 'S');    // stair A (west end of the spine), stair B (staff room)
  // generator yard: gravel behind chain link, two gates, the ladder up the west face
  g.fill(2, 14, 9, 27, 'x').h(2, 9, 13, 'f').h(2, 9, 28, 'f').s(6, 13, 'D').s(6, 28, 'D').s(9, 16, 'S');
  g.fill(3, 16, 4, 17, '#').fill(3, 20, 4, 21, '#').fill(3, 24, 4, 25, '#'); P(0, 'container_gen', 3, 16, 2, 2); P(0, 'container_gen', 3, 20, 2, 2); P(0, 'tank', 3, 24, 2, 2);
  g.h(7, 8, 26, '=').s(8, 19, '=').s(7, 15, '='); P(0, 'crates', 7, 26, 2, 1); P(0, 'toolbox', 8, 19); P(0, 'boxes', 7, 15);
  g.s(46, 15, 'S');                                               // fire escape, east face
  // dock apron
  g.fill(17, 3, 22, 4, '#'); P(0, 'container_b', 17, 3, 6, 2); g.fill(29, 2, 34, 3, '#'); P(0, 'container_a', 29, 2, 6, 2);
  g.h(11, 12, 6, '=').v(25, 5, 6, '=').h(38, 39, 5, '=').s(44, 3, '=').s(8, 4, '=').s(3, 9, '=');
  P(0, 'crates', 11, 6, 2, 1); P(0, 'crates', 25, 5, 1, 2); P(0, 'crates', 38, 5, 2, 1); P(0, 'boxes', 44, 3); P(0, 'boxes', 8, 4); P(0, 'boxes', 3, 9);
  // car park and street
  g.fill(49, 20, 50, 25, '#'); P(0, 'container_c', 49, 20, 2, 6); g.s(47, 9, '=').s(52, 30, '=').h(48, 49, 34, '=').s(47, 26, '=');
  P(0, 'boxes', 47, 9); P(0, 'boxes', 52, 30); P(0, 'crates', 48, 34, 2, 1); P(0, 'vent', 47, 26);
  g.h(22, 23, 31, '=').h(38, 39, 31, '=').h(14, 15, 33, '=').s(8, 32, '=').s(4, 31, '=').h(18, 19, 36, '=').h(42, 43, 36, '=');
  P(0, 'bonsai', 22, 31, 2, 1); P(0, 'bonsai', 38, 31, 2, 1); P(0, 'seats', 14, 33, 2, 1); P(0, 'boxes', 8, 32); P(0, 'vent', 4, 31); P(0, 'crates', 18, 36, 2, 1); P(0, 'crates', 42, 36, 2, 1);
  // loading bay
  g.h(12, 13, 10, '=').h(19, 20, 12, '=').h(17, 18, 10, '=').s(24, 9, '#').s(22, 11, '=').s(11, 13, '=');
  P(0, 'crates', 12, 10, 2, 1); P(0, 'boxes', 19, 12); P(0, 'boxes', 20, 12); P(0, 'crates', 17, 10, 2, 1); P(0, 'cabinet', 24, 9); P(0, 'cart', 22, 11); P(0, 'toolbox', 11, 13);
  // staging: benches, racks waiting to go upstairs
  g.h(28, 30, 9, '=').v(33, 10, 11, '#').h(29, 30, 12, '=').h(34, 35, 13, '=');
  P(0, 'desk', 28, 9, 3, 1); RK(0, 33, 10, 11, PI / 2); P(0, 'boxes', 29, 12); P(0, 'boxes', 30, 12); P(0, 'shelf', 34, 13, 2, 1);
  // staff room
  g.h(37, 38, 9, '#').h(38, 39, 11, '=').h(42, 43, 13, '=');
  P(0, 'tmachine', 37, 9); P(0, 'tmachine', 38, 9); P(0, 'dining', 38, 11, 2, 1); P(0, 'seats', 42, 13, 2, 1);
  // spine corridor
  g.h(17, 18, 15, '=').s(27, 17, '=').h(36, 37, 15, '=').s(19, 17, '=');
  P(0, 'crates', 17, 15, 2, 1); P(0, 'cart', 27, 17); P(0, 'seats', 36, 15, 2, 1); P(0, 'boxes', 19, 17);
  // UPS room: battery strings
  g.v(13, 20, 22, '#').v(13, 25, 27, '#').v(16, 20, 21, '#').v(16, 25, 27, '#');
  RK(0, 13, 20, 22, PI / 2, 'container_ups'); RK(0, 13, 25, 27, PI / 2, 'container_ups'); RK(0, 16, 20, 21, -PI / 2, 'container_ups'); RK(0, 16, 25, 27, -PI / 2, 'container_ups');
  // switch room
  g.h(20, 22, 28, '#').s(19, 26, '=').v(23, 24, 25, '#');
  P(0, 'panel', 20, 28, 3, 1); P(0, 'toolbox', 19, 26); P(0, 'cabinet', 23, 24); P(0, 'cabinet', 23, 25);
  // riser closet, lobby, security control
  g.s(36, 19, '#').s(33, 21, '='); P(0, 'cabinet', 36, 19); P(0, 'boxes', 33, 21);
  g.h(33, 35, 25, '=').s(29, 24, '=').s(31, 24, '=').h(26, 27, 26, '=').s(25, 28, '=').s(36, 28, '=');
  P(0, 'desk', 33, 25, 3, 1); P(0, 'turnstile', 29, 24); P(0, 'turnstile', 31, 24); P(0, 'seats', 26, 26, 2, 1); P(0, 'bonsai', 25, 28); P(0, 'bonsai', 36, 28);
  g.h(40, 42, 20, '=').v(44, 26, 27, '#').h(39, 40, 28, '=');
  P(0, 'panel', 40, 20, 3, 1); RK(0, 44, 26, 27, PI); P(0, 'desk', 39, 28, 2, 1);

  // =========================================================================== level 1: server floor
  // same shell. outside it a one-tile maintenance ledge on the west, north and east faces, nothing under your feet but the yard.
  const s = mk(56, 40);
  s.fill(10, 8, 45, 29, '#');
  s.v(9, 7, 27, ',').h(9, 46, 7, ',').v(46, 7, 27, ',').s(8, 16, ',').s(8, 17, ',').s(47, 15, ',').s(47, 16, ',').s(9, 16, 'S').s(46, 15, 'S');
  s.fill(11, 9, 16, 20, 'e');                                    // cooling plant
  s.fill(11, 22, 16, 24, '.');                                   // west landing: stair A down, roof stair up
  s.fill(18, 9, 36, 24, 't');                                    // data hall
  s.fill(38, 9, 44, 16, '.');                                    // east landing, stair B
  s.fill(38, 18, 44, 24, 'r');                                   // network operations room
  s.fill(11, 26, 44, 28, 'l');                                   // south corridor
  for (const [x, y] of [[17, 11], [17, 19], [10, 15], [14, 21], [14, 25], [20, 25], [28, 25], [37, 15], [40, 17], [37, 22], [41, 25], [45, 13]]) s.s(x, y, 'D');
  s.v(10, 18, 19, 'g').v(37, 19, 20, 'g').v(45, 20, 22, 'g');     // plant window, NOC glass wall, NOC east windows
  s.s(11, 22, 'S').s(12, 22, 'S').s(15, 22, 'S').s(16, 22, 'S').s(43, 9, 'S').s(44, 9, 'S');
  // the cage: mesh round the north-east corner of the hall, one gate
  s.h(30, 36, 14, 'f').v(30, 9, 14, 'f').s(33, 14, 'D');
  // rack rows run north-south: A, B, C (and D in the south block). cross aisle at y 14..16
  for (const x of [20, 23, 26]) { s.v(x, 10, 13, '#'); RK(1, x, 10, 13, x === 23 ? PI / 2 : -PI / 2, x === 23 ? 'container_rackh' : null); }
  for (const x of [20, 23, 26, 29]) { s.v(x, 17, 22, '#'); RK(1, x, 17, 22, x === 23 ? PI / 2 : x === 29 ? PI / 2 : -PI / 2, x === 23 ? 'container_rackh' : null); }
  s.v(32, 9, 11, '#').v(35, 10, 12, '#'); RK(1, 32, 9, 11, -PI / 2); RK(1, 35, 10, 12, PI / 2);
  s.s(33, 20, '#').h(31, 32, 23, '=').s(35, 17, '=').s(18, 16, '=').s(31, 17, '=');
  P(1, 'cabinet', 33, 20); P(1, 'cart', 31, 23); P(1, 'cart', 32, 23); P(1, 'boxes', 35, 17); P(1, 'cart', 18, 16); P(1, 'toolbox', 31, 17);
  // cooling plant
  s.h(13, 14, 10, '#').h(13, 14, 13, '#').h(13, 14, 17, '#').s(11, 12, '=').v(16, 14, 15, '=').s(11, 20, '=');
  P(1, 'container_crac', 13, 10, 2, 1); P(1, 'container_crac', 13, 13, 2, 1); P(1, 'container_crac', 13, 17, 2, 1); P(1, 'toolbox', 11, 12); P(1, 'tank', 16, 14, 1, 2); P(1, 'boxes', 11, 20);
  // landings
  s.s(14, 24, '=').h(38, 39, 12, '=').s(44, 15, '=').s(38, 9, '#');
  P(1, 'boxes', 14, 24); P(1, 'crates', 38, 12, 2, 1); P(1, 'boxes', 44, 15); P(1, 'cabinet', 38, 9);
  // NOC: console wall, the lead's desk
  s.h(41, 43, 19, '=').h(39, 40, 23, '=').s(44, 24, '=').s(38, 18, '#');
  P(1, 'panel', 41, 19, 3, 1); P(1, 'desk', 39, 23, 2, 1); P(1, 'bonsai', 44, 24); P(1, 'cabinet', 38, 18);
  // corridor
  s.h(22, 23, 28, '=').h(33, 34, 26, '=').s(44, 28, '=').s(16, 28, '=');
  P(1, 'seats', 22, 28, 2, 1); P(1, 'seats', 33, 26, 2, 1); P(1, 'tmachine', 44, 28); P(1, 'boxes', 16, 28);

  // =========================================================================== level 2: roof
  // parapet one tile in from the edge: the strip outside it is the roof-edge ledge.
  const r = mk(56, 40);
  r.fill(10, 8, 45, 29, 'o').rect(11, 9, 44, 28, '=');
  for (const [x, y] of [[20, 9], [44, 12], [25, 28], [11, 24], [38, 28]]) r.s(x, y, 'o');   // gaps in the parapet
  r.s(44, 21, 'A').s(30, 9, 'A').s(11, 17, 'A').s(25, 13, 'A').s(31, 18, 'A');
  r.h(14, 16, 20, '#').s(14, 21, '#').s(16, 21, '#').s(15, 21, 'H');                         // stair head
  r.fill(22, 13, 24, 14, 'g').fill(28, 18, 30, 19, 'g');                                     // skylights over the hall
  r.fill(13, 11, 15, 12, '#').fill(18, 11, 20, 12, '#').fill(13, 15, 15, 16, '#');           // chillers
  P(2, 'hvac', 13, 11, 3, 2); P(2, 'hvac', 18, 11, 3, 2); P(2, 'hvac', 13, 15, 3, 2);
  r.h(16, 17, 12, '=').v(17, 14, 17, '=').h(21, 23, 17, '=');                                // chilled water pipes
  r.fill(40, 12, 41, 13, '#'); P(2, 'dish', 40, 12, 2, 2); r.s(37, 11, '=').s(42, 17, '='); P(2, 'dish', 37, 11); P(2, 'dish', 42, 17);
  r.fill(35, 23, 36, 24, '#'); P(2, 'tank', 35, 23, 2, 2);
  r.s(27, 23, '=').s(33, 14, '=').s(19, 24, '=').s(26, 20, '=').s(38, 19, '=').h(29, 30, 26, '=').s(34, 26, '=').h(27, 28, 11, '=');
  P(2, 'vent', 27, 23); P(2, 'vent', 33, 14); P(2, 'vent', 19, 24); P(2, 'vent', 26, 20); P(2, 'vent', 38, 19); P(2, 'crates', 29, 26, 2, 1); P(2, 'toolbox', 34, 26); P(2, 'crates', 27, 11, 2, 1);

  const GATE = [33, 14], ALT = { level: 0, ...c(13, 3), verb: 'SLIP OUT', label: 'LOADING BAY', banner: 'OUT THROUGH THE BAY' };
  const SWEEP = [[[22, 11.5], [22, 19.5]], [[25, 15], [19.2, 15]], [[28, 11.5], [28, 19.5]], []], SWEEP_T = 6;   // hall aisle strips: A, cross, C, dark
  const FLOOD = [[[17, 13.6]], [[36, 15.5]]], FLOOD_T = 8;                                                        // roof floods: west bank, east bank

  const AISLE_START = [25, 18.5], AISLE_POST = [24, 14], RADIO_POST = [28, 17], RADIO_CROSS = [25, 15];
  const aislePair = [
    [1, 'rifle', ...AISLE_POST, null, { name: 'AISLE RIFLE', face: PI * .84, light: 1 }],
    [1, 'guard', ...RADIO_POST, null, { name: 'RADIO WATCH', face: PI / 2 }],
  ];
  HP.missions.grid = {
    id: 'grid', name: 'COLD ROW', act: 'SIDE CONTRACT', type: 'INFILTRATION', par: 600, art: 'c_grid', noSeal: true, maxAlarms: 1, reserve: 2,
    alarmFail: 'Second alarm. Halden Vault wiped the cage and called it in. Contract void.',
    brief: 'Halden Vault keeps other people\'s secrets on the second floor of a concrete box by the ring road. The client wants a tap on one cabinet: rack C-14, inside the secure cage. The cage opens to an access token and the token lives in the Network Operations Room. Twelve men on the night shift, cameras, and aisle lights that walk the hall on a timer. One alarm locks the cage for ninety seconds and brings the response team up stair B. A second alarm and the contract is void. Out over the roof, or out through the loading bay.',
    intro: 'Halden Vault, Ring Road East. 02:40 AM. Rain.',
    rain: 1, ambient: [0.105, 0.125, 0.175], outMul: [1.25, .85, 1.4], visAdd: [.03, .02, .05], base: ['#07090c', '#05070a', '#0a1018'], levelNames: ['GROUND', 'SERVER FLOOR', 'ROOF'], grade: 'rgba(40,90,150,.17)',
    levels: [g.rows(), s.rows(), r.rows()], start: { level: 0, ...c(4, 35), ang: -PI / 2 },
    floors: { 0: ['asphalt', 'concrete', 'lino', 'metal', 'marble', 'carpet', 'gravel'], 1: ['tile', 'metal', 'concrete', 'carpet', 'lino', 'roof'], 2: ['roof'] },
    links: [
      { type: 'stairs', a: { level: 0, x: 12 * T, y: 15.5 * T }, b: { level: 1, x: 12 * T, y: 22.5 * T } },       // stair A
      { type: 'stairs', a: { level: 0, x: 44 * T, y: 9.5 * T }, b: { level: 1, x: 44 * T, y: 9.5 * T } },          // stair B
      { type: 'stairs', a: { level: 1, x: 16 * T, y: 22.5 * T }, b: { level: 2, x: 15.5 * T, y: 21.5 * T } },      // roof stair
      { type: 'stairs', a: { level: 0, x: 9.5 * T, y: 16.5 * T }, b: { level: 1, x: 9.5 * T, y: 16.5 * T } },      // yard ladder, west face
      { type: 'stairs', a: { level: 0, x: 46.5 * T, y: 15.5 * T }, b: { level: 1, x: 46.5 * T, y: 15.5 * T } },    // fire escape, east face
    ],
    // rope points. level = the floor the anchor is on, to = the floor the rope reaches (this file teaches the player code to read them)
    anchors: [
      { tx: 44, ty: 21, dir: 0, level: 2, to: 1, land: { x: 46.7 * T, y: 21.5 * T }, hang: true, breach: { x: 43.9 * T, y: 21.5 * T }, glass: [45, 21], name: 'NOC windows' },
      { tx: 30, ty: 9, dir: -PI / 2, level: 2, to: 1, land: { ...c(30, 7) }, name: 'north ledge' },
      { tx: 11, ty: 17, dir: PI, level: 2, to: 1, land: { ...c(9, 19) }, name: 'west ledge' },
      { tx: 25, ty: 13, dir: PI, level: 2, to: 1, land: { ...c(24, 14.6) }, name: 'skylight one, cross aisle' },
      { tx: 31, ty: 18, dir: PI, level: 2, to: 1, land: { ...c(30.4, 18.6) }, name: 'skylight two, by the NOC glass' },
    ],
    lights: [
      // ---- ground, outside
      [0, 12, 33.5, 5, '#ffa040', .6, 1], [0, 30.5, 32.6, 5.5, '#ffe6c0', .8, 1], [0, 46, 34, 5, '#ffa040', .55, 1, 1],
      [0, 18.5, 6.6, 5, '#dfeaff', .8, 1], [0, 33, 5.4, 4, '#ffa040', .45, 1], [0, 6.5, 11.6, 3.2, '#ffa040', .5, 1], [0, 5.4, 19, 2.2, '#58ff86', .28, 0], [0, 50, 12, 4, '#ffa040', .5, 1],
      // ---- ground, inside
      [0, 15.5, 10.6, 4.5, '#dfeaff', .75, 1], [0, 22, 12, 3.5, '#dfeaff', .5, 1, 1], [0, 31, 11, 4, '#ffcf8a', .6, 1], [0, 40.5, 11.5, 4.5, '#ffcf8a', .8, 1],
      [0, 14, 16.5, 3.4, '#dfeaff', .7, 1], [0, 26, 16.5, 3.4, '#dfeaff', .7, 1], [0, 38, 16.5, 3.4, '#dfeaff', .7, 1],
      [0, 14.6, 23.5, 3.5, '#9fe0c0', .42, 1], [0, 21.5, 22, 3, '#ff9a4a', .5, 1, 1], [0, 30.5, 20.5, 2.2, '#dfeaff', .9, 1],
      [0, 30.5, 26, 6, '#fff0d8', .95, 1], [0, 34, 24.2, 3, '#fff0d8', .6, 1], [0, 41.5, 21.6, 3.5, '#7fd6ff', .7, 1], [0, 42, 26, 3, '#ffcf8a', .4, 1],
      // ---- server floor
      [1, 14, 12, 3.5, '#9fd0ff', .45, 1], [1, 14.5, 18.6, 3, '#9fd0ff', .35, 1, 1], [1, 13.6, 23.5, 3, '#ffcf8a', .7, 1],
      [1, 18, 27.5, 3.5, '#dfeaff', .7, 1], [1, 29, 27.5, 4, '#dfeaff', .8, 1], [1, 41, 27.5, 3.5, '#dfeaff', .7, 1],
      [1, 33.5, 15.7, 3.2, '#dfeaff', .85, 1], [1, 34, 12.6, 2.8, '#7fb0ff', .4, 1], [1, 25, 12, 6, '#3060ff', .1, 0], [1, 25, 20, 6, '#3060ff', .1, 0],
      [1, 41.5, 21.5, 5, '#cfe3ff', .95, 1], [1, 42.5, 20.4, 2.5, '#7fd6ff', .6, 1], [1, 41, 12.5, 4, '#ffcf8a', .75, 1], [1, 46.5, 14.4, 2.2, '#ff5040', .4, 1, 1],
      // hall aisle strips (walked by the sweep timer)
      [1, 22, 11.5, 3.6, '#cfe6ff', .8, 1], [1, 22, 19.5, 3.6, '#cfe6ff', .8, 1], [1, 25, 15, 4, '#cfe6ff', .75, 1], [1, 19.2, 15, 3, '#cfe6ff', .7, 1], [1, 28, 11.5, 3.6, '#cfe6ff', .8, 1], [1, 28, 19.5, 3.6, '#cfe6ff', .8, 1],
      // ---- roof
      [2, 15.5, 22.7, 3, '#ff5040', .55, 1, 1], [2, 17, 13.6, 5, '#dfeaff', .6, 1], [2, 36, 15.5, 5.5, '#dfeaff', .6, 1], [2, 41, 14.4, 3, '#ff3030', .5, 0, 1],
      [2, 23.5, 14, 2.6, '#7fb0ff', .3, 0], [2, 29.5, 19, 2.6, '#7fb0ff', .3, 0], [2, 34, 25.6, 3, '#ffa040', .42, 1],
    ],
    props, decor: [],
    paint(lv, d, T, L) {
      const line = (x0, y0, x1, y1, col, w, dash) => { d.strokeStyle = col; d.lineWidth = w || 2; d.setLineDash(dash || []); d.beginPath(); d.moveTo(x0 * T, y0 * T); d.lineTo(x1 * T, y1 * T); d.stroke(); d.setLineDash([]); };
      const mesh = (x0, y0, x1, y1) => { const hz = y0 === y1; d.fillStyle = 'rgba(8,10,13,.75)'; if (hz) d.fillRect(x0 * T, (y0 + .5) * T - 4, (x1 - x0 + 1) * T, 8); else d.fillRect((x0 + .5) * T - 4, y0 * T, 8, (y1 - y0 + 1) * T);
        d.strokeStyle = 'rgba(170,185,200,.55)'; d.lineWidth = 1; const n = ((hz ? x1 - x0 : y1 - y0) + 1) * T / 6; for (let i = 0; i < n; i++) { d.beginPath(); if (hz) { d.moveTo(x0 * T + i * 6, (y0 + .5) * T - 4); d.lineTo(x0 * T + i * 6 + 6, (y0 + .5) * T + 4); d.moveTo(x0 * T + i * 6 + 6, (y0 + .5) * T - 4); d.lineTo(x0 * T + i * 6, (y0 + .5) * T + 4); } else { d.moveTo((x0 + .5) * T - 4, y0 * T + i * 6); d.lineTo((x0 + .5) * T + 4, y0 * T + i * 6 + 6); d.moveTo((x0 + .5) * T + 4, y0 * T + i * 6); d.lineTo((x0 + .5) * T - 4, y0 * T + i * 6 + 6); } d.stroke(); }
        d.fillStyle = '#59636d'; for (let i = 0; i <= (hz ? x1 - x0 : y1 - y0) + 1; i++) { if (hz) d.fillRect((x0 + i) * T - 2, (y0 + .5) * T - 6, 4, 12); else d.fillRect((x0 + .5) * T - 6, (y0 + i) * T - 2, 12, 4); } };
      const label = (t, x, y, size, col, rot) => { d.save(); d.translate(x * T, y * T); d.rotate(rot || 0); d.fillStyle = col || 'rgba(255,255,255,.4)'; d.font = '700 ' + (size || 15) + 'px sans-serif'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText(t, 0, 0); d.restore(); };
      const hazard = (x0, y0, w, h) => { d.save(); d.beginPath(); d.rect(x0 * T, y0 * T, w * T, h * T); d.clip(); d.strokeStyle = 'rgba(226,186,60,.4)'; d.lineWidth = 6; for (let i = -h * T; i < w * T + h * T; i += 18) { d.beginPath(); d.moveTo(x0 * T + i, y0 * T); d.lineTo(x0 * T + i + h * T, (y0 + h) * T); d.stroke(); } d.restore(); };
      if (lv === 0) {
        mesh(2, 13, 5, 13); mesh(7, 13, 9, 13); mesh(2, 28, 5, 28); mesh(7, 28, 9, 28);
        hazard(14, 7, 4, .5); hazard(20, 7, 4, .5); label('BAY 1', 16, 5.6, 14); label('BAY 2', 22, 5.6, 14);
        for (let y = 4; y <= 32; y += 4) if (y < 19 || y > 26) line(47.2, y, 53, y, 'rgba(235,240,246,.22)', 3);
        label('HALDEN VAULT', 30.9, 30.6, 17, 'rgba(255,240,215,.5)'); line(29, 31.2, 32.9, 31.2, 'rgba(255,240,215,.25)', 2);
        label('HIGH VOLTAGE', 6, 22.6, 11, 'rgba(226,186,60,.55)'); label('UPS', 14.9, 19.6, 12); label('SWITCH', 21.4, 19.7, 11); label('SECURITY', 41.5, 24, 12, 'rgba(255,255,255,.22)');
        line(29, 22.9, 32, 22.9, 'rgba(226,186,60,.5)', 3); d.fillStyle = 'rgba(0,0,0,.35)'; d.fillRect(9 * T + 8, 16 * T, 32, T); d.fillStyle = 'rgba(190,200,210,.5)'; for (let i = 0; i < 6; i++) d.fillRect(9 * T + 10, 16 * T + 3 + i * 8, 28, 2);
        d.fillStyle = 'rgba(0,0,0,.35)'; d.fillRect(46 * T + 8, 15 * T, 32, T); d.fillStyle = 'rgba(190,200,210,.5)'; for (let i = 0; i < 6; i++) d.fillRect(46 * T + 10, 15 * T + 3 + i * 8, 28, 2);
      }
      if (lv === 1) {
        d.fillStyle = 'rgba(70,140,255,.07)'; d.fillRect(21 * T, 9 * T, 2 * T, 16 * T); d.fillRect(27 * T, 9 * T, 2 * T, 16 * T); d.fillStyle = 'rgba(255,110,40,.06)'; d.fillRect(24 * T, 9 * T, 2 * T, 16 * T);
        d.strokeStyle = 'rgba(0,0,0,.28)'; d.lineWidth = 1; for (let x = 18; x <= 37; x++) { d.beginPath(); d.moveTo(x * T, 9 * T); d.lineTo(x * T, 25 * T); d.stroke(); } for (let y = 9; y <= 25; y++) { d.beginPath(); d.moveTo(18 * T, y * T); d.lineTo(37 * T, y * T); d.stroke(); }
        label('A', 20.5, 15.5, 22); label('B', 23.5, 15.5, 22); label('C', 26.5, 15.5, 22); label('D', 29.5, 16.3, 18);
        label('COLD', 22, 9.5, 11, 'rgba(140,190,255,.5)'); label('HOT', 25, 9.5, 11, 'rgba(255,150,90,.5)'); label('COLD', 28, 9.5, 11, 'rgba(140,190,255,.5)');
        mesh(30, 14, 32, 14); mesh(34, 14, 36, 14); mesh(30, 9, 30, 14); label('SECURE CAGE', 33.5, 13.3, 11, 'rgba(255,200,100,.5)'); label('C-14', 34.5, 10.5, 10, 'rgba(255,200,100,.7)', 0);
        // The maintenance duct uses a double blue stripe on both sides, including during lockdown.
        const pipe = 'rgba(121,203,232,.78)';
        for (const y of [13.6, 13.74]) {
          line(33.5, y, 36.5, y, pipe, 2);
          line(36.5, y, 36.5, 9.65, pipe, 2);
        }
        label('B  /  CROSS AISLE', 24.9, 18.7, 10, 'rgba(202,215,225,.55)');
        label('C  ↑  CAGE', 28, 18.7, 11, 'rgba(185,216,224,.64)');
        label('COOLING DUCT ↑', 35.3, 13.25, 13, '#b3e2ec');
        label('CAGE  ↔  PLANT', 12.1, 9.55, 12, '#b3e2ec');
        label('STAIR A ↓', 12.05, 21.94, 12, '#e1d7a5');
        label('ROOF ↑', 15.85, 21.94, 12, '#e1d7a5');
        // the ledges: a wet lip and nothing past it
        d.strokeStyle = 'rgba(200,215,230,.35)'; d.lineWidth = 3; d.strokeRect(9 * T + 2, 7 * T + 2, 38 * T - 4, 21 * T - 4); d.fillStyle = 'rgba(0,0,0,.35)'; d.fillRect(9 * T + 8, 16 * T, 32, T); d.fillRect(46 * T + 8, 15 * T, 32, T); d.fillStyle = 'rgba(190,200,210,.5)'; for (let i = 0; i < 6; i++) { d.fillRect(9 * T + 10, 16 * T + 3 + i * 8, 28, 2); d.fillRect(46 * T + 10, 15 * T + 3 + i * 8, 28, 2); }
        label('NOC', 41.5, 22, 13, 'rgba(255,255,255,.2)'); label('PLANT', 12, 16, 11, 'rgba(255,255,255,.25)', -PI / 2);
      }
      if (lv === 2) {
        for (const [x, y] of [[22, 13], [28, 18]]) { d.fillStyle = 'rgba(90,150,255,.16)'; d.fillRect(x * T, y * T, 3 * T, 2 * T); d.strokeStyle = '#1b1e24'; d.lineWidth = 6; d.strokeRect(x * T + 3, y * T + 3, 3 * T - 6, 2 * T - 6); d.strokeStyle = 'rgba(200,225,255,.25)'; d.lineWidth = 1.5; d.strokeRect(x * T + 7, y * T + 7, 3 * T - 14, 2 * T - 14); }
        line(16, 12.5, 18, 12.5, 'rgba(120,135,150,.5)', 5); line(17.5, 14, 17.5, 18, 'rgba(120,135,150,.5)', 5); line(21, 17.5, 24, 17.5, 'rgba(120,135,150,.5)', 5);
        d.strokeStyle = 'rgba(127,224,160,.45)'; d.lineWidth = 3; d.setLineDash([10, 8]); d.beginPath(); d.arc(42.5 * T, 26.5 * T, 1.3 * T, 0, 7); d.stroke(); d.setLineDash([]); label('LINE OUT', 42.5, 26.5, 11, 'rgba(127,224,160,.6)');
        line(44.3, 28.3, 46.6, 30.4, 'rgba(10,10,12,.9)', 2.5);
      }
    },
    objectives: [
      { id: 'inside', text: 'Get inside Halden Vault', level: 0, ...c(11, 24), kind: 'enter' },
      { id: 'token', text: 'Pull the access token from the Network Operations Room', level: 1, x: 40 * T, y: 22.7 * T, kind: 'pickup', label: 'ACCESS TOKEN', verb: 'PULL TOKEN', after: 'inside' },
      { id: 'tap', text: 'Plant the tap on rack C-14 in the secure cage', level: 1, x: 34.7 * T, y: 11.1 * T, kind: 'pickup', label: 'TAP ON C-14', verb: 'PLANT TAP', after: 'token' },
      { id: 'exfil', text: 'Extract: the roof line, or the loading bay', level: 2, ...c(42, 26), kind: 'zone', r: 1.9 * T, after: 'tap', alt: [ALT] },
    ],
    bonus: [
      { id: 'archive', text: 'Wipe the camera archive in Security Control', level: 0, x: 43.4 * T, y: 27 * T, label: 'CAMERA ARCHIVE', verb: 'WIPE', reward: { gold: 300 } },
      { id: 'spectre', text: 'Ghost: never spotted, no alarm, nobody killed', label: 'GHOST OF COLD ROW', reward: { gold: 400 } },
    ],
    events: [
      { on: 'obj:token', banner: ['TOKEN PULLED', 'The cage gate will open for you now. The shift lead will miss it.'] },
      { on: 'obj:tap', banner: ['TAP IS LIVE', 'Out. The roof line, or the loading bay.'] },
    ],
    // mains breaker in the switch room, sub-panel in the cooling plant. the backup set is in the yard.
    power: [{ level: 0, x: 22.5 * T, y: 19.14 * T, sx: 22.5 * T, sy: 20.3 * T, fix: 1 }, { level: 1, x: 15.5 * T, y: 9.14 * T, sx: 15.5 * T, sy: 10.3 * T }],
    emergency: [[0, 12, 16.4, 2.4], [0, 30.5, 16.4, 2.4], [0, 43.5, 10.4, 2.4], [0, 30.5, 28, 2.6], [1, 12.5, 23, 2.4], [1, 43.5, 10.4, 2.4], [1, 28.5, 25.6, 2.4], [1, 33.5, 15, 2.2], [2, 15.5, 22.6, 2.2]],
    generator: { level: 0, x: 5.7 * T, y: 21 * T },
    cameras: [[0, 25.4, 23.4, .6, .5], [0, 44.6, 16.5, PI, .22], [0, 11.4, 9.4, .5, .5], [1, 33.6, 26.3, PI - .08, .3], [1, 38.4, 10.4, .9, .5], [1, 18.4, 15.4, 0, .16], [2, 39.6, 14.2, 2.5, .6]],
    lasers: [[1, 24.5, 26, 24.5, 29, 4.6], [1, 33, 13.3, 35, 13.3, 5]],   // cage wire sits just inside the gate, clear of the spot where the tap is planted
    alarms: [{ level: 0, x: 44.7 * T, y: 22.5 * T }, { level: 0, x: 25.7 * T, y: 9.5 * T }, { level: 1, x: 44.7 * T, y: 23.5 * T }],
    reinforce: { level: 1, ...c(42, 11), squad: ['rifle', 'striker', 'shield', 'officer'], banner: ['STAIR B', 'Response team is on the server floor'] },
    // crawlways under the raised floor (pairs, same level)
    crawl: [[2, 14, 13, 35, 22], [1, 11, 9, 36, 9], [1, 18, 24, 38, 24], [0, 11, 28, 35, 21]],
    // single-use room control (setpieces.js reads this field): the plant's fan purge, heard in the hall
    roomControl: { room: 'Cooling plant', action: 'PURGE FANS', level: 1, ...c(15, 16), tx: 24.5 * T, ty: 15.5 * T, effect: 'machinery', description: 'The fan purge roars under the hall floor for nine seconds: it covers your steps in the aisles and walks the cage post off his gate to the cross aisle.' },
    sweep: { level: 1, groups: SWEEP, every: SWEEP_T }, flood: { level: 2, groups: FLOOD, every: FLOOD_T }, gate: { level: 1, tile: GATE, lock: 90 },
    pickups: [['medkit', 0, 39, 12.6], ['ammo', 0, 22.5, 26.5], ['util', 0, 29, 10.6, 'smoke'], ['ammo', 0, 12.5, 12.5], ['util', 1, 12.4, 19.5, 'flash'], ['ammo', 1, 42.5, 14.5], ['medkit', 1, 24.5, 24.4], ['util', 1, 19, 9.6, 'smoke'], ['medkit', 2, 37.6, 22.5], ['ammo', 2, 21.5, 15.5]],
    enemies: [
      // ---- ground: desk, security operator, the rover with the torch, the smoker on the dock, the spine patrol
      [0, 'guard', 34, 24, null, { face: PI / 2 }],
      [0, 'guard', 41, 21.4, null, { face: -PI / 2 }],
      [0, 'rifle', 26, 34, [[26, 34], [50, 34.4], [50.6, 6], [36, 6.4], [12, 4.6], [5, 6], [5.6, 11], [6, 20], [5.6, 30], [8, 34.4]], { light: 1 }],
      [0, 'guard', 19, 6.4, null, { face: -PI / 2 }],
      [0, 'guard', 13, 16.4, [[13.5, 16.4], [28, 16], [43, 16.4], [40.5, 11.6], [43, 16.4], [28, 16]], {}],
      // ---- server floor: NOC operator, the shift lead on his round, the cage post, the covering rifle and the crossing radio guard
      [1, 'guard', 42, 20.4, null, { face: -PI / 2 }],
      [1, 'officer', 42.6, 22.4, [[42.6, 22.4], [35, 21.4], [33.6, 17.4], [35, 23.4], [42.6, 22.4], [41, 27], [31, 27.4], [41, 27]], { name: 'SHIFT LEAD' }],
      [1, 'guard', 33, 16.3, null, { face: PI / 2 }],
      ...aislePair,
      // ---- roof: one man walking the plant, one out of the rain by the tank
      [2, 'rifle', 19, 18, [[19, 18.6], [26, 23.6], [33, 21.4], [38.6, 16], [34, 11.4], [25, 11.6], [20, 15]], { light: 1 }],
      [2, 'guard', 38.4, 24.6, null, { face: PI }],
    ],
    // ---------------- briefing data (sandbox briefing reads these) ----------------
    intel: {
      rooms: [
        { name: 'Street / start', level: 0, x: 4, y: 35 }, { name: 'Lobby', level: 0, x: 30, y: 26 }, { name: 'Mantrap', level: 0, x: 30, y: 20 }, { name: 'Security Control (camera archive)', level: 0, x: 41, y: 24 },
        { name: 'Generator yard', level: 0, x: 6, y: 20 }, { name: 'UPS room', level: 0, x: 14, y: 24 }, { name: 'Switch room (mains breaker)', level: 0, x: 21, y: 23 }, { name: 'Spine corridor', level: 0, x: 28, y: 16 },
        { name: 'Loading bay', level: 0, x: 18, y: 11 }, { name: 'Staging', level: 0, x: 31, y: 11 }, { name: 'Staff room / stair B', level: 0, x: 41, y: 11 }, { name: 'Dock apron (way out)', level: 0, x: 13, y: 3 }, { name: 'Fire escape', level: 0, x: 46, y: 15 },
        { name: 'Data hall', level: 1, x: 24, y: 16 }, { name: 'Secure cage (rack C-14)', level: 1, x: 34, y: 11 }, { name: 'Network Operations Room', level: 1, x: 41, y: 21 }, { name: 'Cooling plant', level: 1, x: 14, y: 15 },
        { name: 'West landing / roof stair', level: 1, x: 14, y: 23 }, { name: 'East landing / stair B', level: 1, x: 41, y: 12 }, { name: 'South corridor', level: 1, x: 28, y: 27 }, { name: 'West ledge', level: 1, x: 9, y: 20 }, { name: 'North ledge', level: 1, x: 28, y: 7 }, { name: 'East ledge', level: 1, x: 46, y: 20 },
        { name: 'Roof stair head', level: 2, x: 15, y: 22 }, { name: 'Chillers', level: 2, x: 16, y: 13 }, { name: 'Skylights', level: 2, x: 26, y: 16 }, { name: 'Antenna mast', level: 2, x: 39, y: 13 }, { name: 'Line out (way out)', level: 2, x: 42, y: 26 },
      ],
      notes: [
        'Twelve on the night shift: five on the ground, five on the server floor, two on the roof. Four more come up stair B on an alarm.',
        'The rover walks the whole perimeter with a torch, through the generator yard, about two and a half minutes a lap.',
        'Hall aisle strips are on a timer: aisle A, the cross aisle, aisle C, then six seconds of dark. Aisle B, the hot aisle, never lights.',
        'Trip the switch-room breaker to cut the mains. The yard generator powers security after 60 seconds. Disable it first and security stays down until a guard reaches the breaker you tripped.',
        'The cage gate opens to the access token. On an alarm it locks for ninety seconds. The crawlway under the raised floor from the cooling plant comes up inside the cage either way.',
        'A second crawlway runs from the south-west corner of the hall to the back of the operations room.',
        'Tripwire across the south corridor (it cycles) and one inside the cage between the gate and C-14 (it cycles; the crawlway comes up behind it).',
        'Five rope points on the roof: both skylights, the north and west ledges, and one that hangs you outside the operations room windows.',
        'Wiping the camera archive in Security Control blinds every camera for the rest of the night.',
        'A purge panel on the east side of the cooling plant runs the hall fans flat out for nine seconds, once. Nobody hears a footstep in the aisles while it runs, and the cage post goes to the cross aisle to see why.',
      ],
    },
    options: [
      ['WAY IN', ['the yard gate, the ladder up the west face and the plant door on the ledge', 'the fire escape on the east face to the fire door on the east landing', 'the loading bay doors behind the dock man: he watches the apron, not the wall at his back', 'the lobby and the mantrap, past the desk and a camera', 'the badge office door beside the mantrap, into the switch room']],
      ['THE ALARM', ['cut all three panels: Security Control, the loading bay, the operations room', 'pull the mains with the yard generator dead: the alarm line dies with it', 'never be seen: one alarm costs ninety seconds and four men, two ends it']],
      ['THE LIGHTS', ['sabotage the generator in the yard, then pull the mains in the switch room', 'the sub-panel in the cooling plant does the same job from upstairs', 'walk the hall with the aisle timer: move in the six dark seconds', 'shoot out the cage lamp and the corridor lamps one at a time', 'stay in aisle B: the hot aisle is never lit']],
      ['THE GUARDS', ['wait out the rover: he is gone for two minutes at a time', 'the rifle holds aisle B while Radio Watch crosses from C: slip up C during the crossing, or switch rack ends for a shot at his radio', 'takedown the cage post from the cross aisle, hide him in aisle B', 'the shift lead leaves the operations room on his round: go in behind him', 'run the fan purge from the panel in the cooling plant: nine seconds of roar covers your steps in the aisles and walks the cage post off his gate', 'response team comes up stair B: hold the east landing door from the hall']],
      ['THE ACCESS TOKEN (NETWORK OPERATIONS ROOM)', ['hall door, while the shift lead is on his round and the operator watches the wall', 'the crawlway from the hall corner to the back of the room', 'south corridor door, timing the tripwire', 'rope off the east parapet and breach the window (loud)', 'kill the lights first: the room is glass on two sides']],
      ['THE TAP (SECURE CAGE, RACK C-14)', ['the gate with the token, behind the cage post\'s back', 'the crawlway from the cooling plant, straight in behind the tripwire', 'drop the post in the dark, then the gate', 'after an alarm: wait ninety seconds, or use the crawlway']],
      ['THE CAMERA ARCHIVE (SECURITY CONTROL, OPTIONAL)', ['the crawlway from the UPS room comes up in the riser closet: its side door opens at the operator\'s shoulder', 'the lobby door behind the desk man: the operator faces his console and the cabinet is on the south wall behind him', 'takedown at the console, then the cabinet', 'cut the alarm panel on the east wall while you are in there', 'put him down through the hatch window from the lobby, if quiet no longer matters']],
      ['WAY OUT', ['roof stair from the west landing, then across the roof between the flood sweeps to the line at the south-east corner', 'down the west ladder, out the yard\'s north gate to the dock apron', 'the fire escape, then round the north side to the apron', 'back up a rope you left hanging']],
    ],
    story: {
      pre: [
        { who: 'JUNO', text: 'Lot nineteen. A painting of a tenement. The buyer paid a million for it.' },
        { who: 'WRAITH', text: 'Where is it now?' },
        { who: 'JUNO', text: 'Still on the wall at the museum. Halden keeps the sales records on C-14. I need a line in.' },
      ],
      post: [
        { who: 'JUNO', text: 'Found the invoice. They bought the building in the picture. The Larkin, on Pruett Street.' },
        { who: 'WRAITH', text: 'Who signed for the tenants?' },
        { who: 'JUNO', text: 'Ada Brenner. I called her number. A detective picked up.' },
      ],
      radio: [
        { at: 'start', who: 'JUNO', text: 'Front is lit and watched. The yard on the west side is neither.' },
        { at: 'obj:token', who: 'JUNO', text: 'Token is good. Cage is the north-east corner of the hall.' },
        { at: 'obj:tap', who: 'JUNO', text: 'I have signal on C-14. Leave. Roof or the dock.' },
        { at: 'alarm', who: 'JUNO', text: 'That is your one. Cage is locked ninety seconds. Do not give them a second.' },
        { at: 'exfil', who: 'JUNO', text: 'Clean line. They will not know for weeks.' },
      ],
    },
  };

  // Regular perception, radios and combat still interrupt the pair's assigned duty.
  function installWatch() {
    const rifle = G.enemies.find(e => e.name === 'AISLE RIFLE');
    const radio = G.enemies.find(e => e.name === 'RADIO WATCH');
    if (!rifle || !radio) return;
    const watch = radio.aisleWatch = { phase: 'hold', remaining: 2.8, left: true };
    rifle.fixedDuty = radio.fixedDuty = true;
    rifle.gh = radio.gh = null;
    radio.gdRadK = .65;
    rifle.def = { ...rifle.def, radio: 0 };
    const spot = rifle.spot;
    rifle.spot = function () {
      const enteringCombat = this.state !== 'combat';
      spot.call(this);
      if (enteringCombat && this.state === 'combat') this.callT = 0; // the stock shout still reaches listeners
    };
    rifle.radio = function (pos, range) {
      for (const e of G.enemies) {
        if (e !== this && !e.dead && !e.gdSurr && e.level === this.level && dist(e, this) < Math.min(range, 340))
          e.alertTo(pos, true);
      }
    };
    const available = e => !e.dead && !e.grabbed && !e.gdSurr && !(e.stag > 0 || e.blind > 0);
    const idle = radio.s_idle, radioTactics = radio.b_tac, rifleTactics = rifle.b_tac;
    function cycle(dt, L) {
      if (G.player.level !== radio.level || dist(G.player, radio) > 11 * T || !available(radio) ||
          !available(rifle) || !G.enemies.includes(rifle) || !['idle', 'combat'].includes(rifle.state)) return false;
      if (watch.phase === 'hold') {
        watch.remaining -= dt;
        if (watch.remaining <= 0) {
          watch.phase = 'call'; watch.remaining = 1.15; radio.radioT = .8;
          const line = watch.left ? 'Crossing left. Hold B.' : 'Crossing right. Hold B.';
          const speaker = radio.shownA > .3 ? radio : rifle.shownA > .3 ? rifle : null;
          if (speaker) F.text(speaker.x, speaker.y - 50, line, '#b2dbea', speaker.level);
          HP.audio.play('radio', radio.x, radio.y, .48);
        }
      } else if (watch.phase === 'call') {
        watch.remaining -= dt;
        if (watch.remaining <= 0) { watch.phase = 'cross'; radio.path = null; }
      } else {
        const goal = c(...(watch.left ? RADIO_CROSS : RADIO_POST));
        if (radio.goTo(goal, radio.def.walk * 1.18, dt, L)) {
          watch.left = !watch.left; watch.phase = 'hold'; watch.remaining = 4.4;
          radio.home = { ...goal, ang: watch.left ? PI / 2 : PI };
        } else radio.look(radio.moveAng, 6, dt);
        return true;
      }
      return false;
    }
    radio.s_idle = function (dt, L) { if (!cycle(dt, L)) idle.call(this, dt, L); };
    radio.b_tac = function (dt, L, ...args) { if (!cycle(dt, L)) radioTactics.call(this, dt, L, ...args); };
    rifle.b_tac = function (dt, L, player, distance, visible, ...args) {
      if (G.enemies.includes(radio) && available(radio) && ['idle', 'combat'].includes(radio.state) && (watch.phase === 'cross' || watch.phase === 'call')) {
        this.steer(0, 0, dt); this.shootLogic(dt, L, player, distance, visible, this.weapon.range);
      } else rifleTactics.call(this, dt, L, player, distance, visible, ...args);
    };
  }

  // Practice reuses the contract floor and C-14 pickup inside training's save isolation.
  const grid = HP.missions.grid;
  const onServer = entries => entries.filter(a => a[0] === 1).map(a => [0, ...a.slice(1)]);
  const practice = HP.missions.gridAisle = {
    id: 'gridAisle', name: 'COLD ROW · CROSS AISLE', act: 'PRACTICE', type: 'TRAINING',
    art: grid.art, training: true, returnBrief: 'grid', noSeal: true, reserve: 0, par: 120,
    brief: 'Rehearse the server aisle and plant the tap on C-14.',
    intro: 'Access token loaded. Reach rack C-14.',
    levels: [grid.levels[1]], levelNames: ['SERVER FLOOR'], start: { level: 0, ...c(...AISLE_START), ang: -PI / 2 },
    ambient: grid.ambient, outMul: [grid.outMul[1]], visAdd: [grid.visAdd[1]], base: [grid.base[1]],
    grade: grid.grade, floors: { 0: grid.floors[1] }, props: onServer(grid.props), lights: onServer(grid.lights),
    paint(lv, ...args) { grid.paint(1, ...args); },
    enemies: onServer(aislePair), links: [], anchors: [], decor: [], bonus: [], events: [],
    power: [], emergency: [], cameras: [], alarms: [], lasers: onServer(grid.lasers), pickups: [],
    reinforce: { level: 0, ...c(...AISLE_POST), squad: [] },
    objectives: [{ id: 'tut', text: '', level: 0, ...c(...AISLE_START), kind: 'mark' },
      { ...grid.objectives.find(o => o.id === 'tap'), level: 0, after: 'tut' }],
    tutorial: { hides: [], endCp: [...AISLE_START, -PI / 2], steps: [{
      obj: 'Plant the tap on C-14', cp: [...AISLE_START, -PI / 2],
      tip: 'The rifle holds B. Watch the radio guard leave C, or switch rack ends to get a shot.',
      enter() { G.obj.tut.done = true; },
      tick(S) {
        if (G.obj.tap.done && !S.finished) {
          S.finished = true; HP.story.tut.tip = ''; HP.pause();
          document.getElementById('pause-contract').textContent = 'C-14 · TAP PLANTED';
        }
        return false;
      }
    }] }
  };
  grid.saveState = () => {
    const watch = G.enemies.find(e => e.name === 'RADIO WATCH')?.aisleWatch;
    return { watch: watch && { ...watch }, cageLock: G.grid.lockT, alarms: G.grid.alarms };
  };
  grid.restoreState = saved => {
    const radio = G.enemies.find(e => e.name === 'RADIO WATCH');
    if (radio && saved.watch) {
      Object.assign(radio.aisleWatch, saved.watch);
      radio.home = { ...c(...(saved.watch.left ? RADIO_POST : RADIO_CROSS)), ang: saved.watch.left ? PI / 2 : PI };
    }
    G.grid.lockT = saved.cageLock || 0; G.grid.alarms = saved.alarms || 0;
  };
  const tutorialFail = HP.story.tut.fail;
  HP.story.tut.fail = function () {
    if (G.mission === practice) { HP.go('play'); return; }
    return tutorialFail.apply(this, arguments);
  };
  const menus = [['brief', '#scr-brief [data-go="play"]'], ['result', '#res-replay']];
  const practiceButtons = menus.map(([name, selector]) => {
    const button = document.createElement('button');
    button.type = 'button'; button.hidden = true; button.textContent = 'Rehearse server aisle';
    button.dataset.aisle = name; button.onclick = () => HP.training.start(practice.id);
    document.querySelector(selector).after(button);
    return button;
  });
  const pauseRestart = document.querySelector('#scr-pause [data-go="play"]');
  const restartRow = pauseRestart.parentNode;
  const pauseResume = document.querySelector('#scr-pause [data-go="resume"]');
  const show = U.show;
  U.show = function (name) {
    show.apply(this, arguments);
    for (const button of practiceButtons) {
      const relevant = name === button.dataset.aisle && (name === 'brief' ? HP.mission() === grid : G.mission === grid);
      button.hidden = !relevant; button.style.display = relevant ? '' : 'none';
    }
    if (name === 'pause') {
      const rehearsing = G.mission === practice, finished = rehearsing && G.obj.tap.done;
      pauseRestart.textContent = rehearsing ? 'Replay aisle' : 'Restart';
      pauseRestart.classList.toggle('primary', finished);
      pauseResume.style.display = finished ? 'none' : '';
      if (finished) pauseResume.after(pauseRestart);
      else if (pauseRestart.parentNode !== restartRow) restartRow.prepend(pauseRestart);
    }
  };

  // =========================================================================== mission services
  const mine = () => G.mission && G.mission.id === 'grid' && G.grid;
  const feed = (t, col) => { if (U && U.addFeed) U.addFeed(t, col || '#8fd0ff'); };
  const findLight = (L, tx, ty) => L.lights.find(l => Math.abs(l.x - tx * T) < 2 && Math.abs(l.y - ty * T) < 2);
  const st0 = G.start; G.start = (m) => {
    buildArt(); st0(m); G.grid = null;
    if (m === grid || m === practice) installWatch();
    if (m === practice) {
      const level = G.levels[0];
      G.aisleSweep = SWEEP.map(group => group.map(([x, y]) => findLight(level, x, y)).filter(Boolean));
      G.aisleBank = 0; bank(G.aisleSweep, 0, level);
    }
    if (m.id !== 'grid') return;
    const S = G.grid = { lockT: 0, alarms: 0, told: {}, swI: -1, flI: -1, inside: false, wiped: false, gateT: 0, nag: 0 };
    // crawlways join the vents the engine already knows how to use
    if (G.s2 && G.s2.vents) { G.s2.vents.length = 0; if (G.rt && G.rt.opps) G.rt.opps = G.rt.opps.filter(q => q.k !== 'VENT'); } if (G.s2 && G.s2.vents) for (const [lv, ax, ay, bx, by] of m.crawl) { const a = { level: lv, ...c(ax, ay), use: 0, crawl: 1 }, b = { level: lv, ...c(bx, by), use: 0, crawl: 1 }; a.o = b; b.o = a; G.s2.vents.push(a, b); }
    S.sw = m.sweep.groups.map(gr => gr.map(([x, y]) => findLight(G.levels[m.sweep.level], x, y)).filter(Boolean));
    S.fl = m.flood.groups.map(gr => gr.map(([x, y]) => findLight(G.levels[m.flood.level], x, y)).filter(Boolean));
    const L = G.levels[m.gate.level]; L.set(GATE[0], GATE[1], 'F'); for (const l of L.lights) l.poly = null; G.bakeLight(L);
    tick(0, true);
  };
  // lights on a timer: only the lamps that still work and still have power
  function bank(groups, i, L) { let ch = false; groups.forEach((gr, k) => { for (const l of gr) { if (l.broken || l.cut || !G.power.on) continue; const on = k === i; if (l.on !== on) { l.on = on; ch = true; } } }); if (ch) G.bakeLight(L); }
  function tick(dt, force) {
    const S = G.grid, m = G.mission, p = G.player, St = G.stats;
    const si = Math.floor(G.time / m.sweep.every) % S.sw.length; if (si !== S.swI || force) { S.swI = si; bank(S.sw, si, G.levels[m.sweep.level]); }
    const fi = Math.floor(G.time / m.flood.every) % S.fl.length; if (fi !== S.flI || force) { S.flI = fi; bank(S.fl, fi, G.levels[m.flood.level]); }
    if (!p || force) return;
    // inside: any floor above the ground, or any room of the ground floor
    if (!G.obj.inside.done) { const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T); if (p.level > 0 || (tx >= 11 && tx <= 44 && ty >= 9 && ty <= 28 && p.state === 'normal')) { G.obj.inside.done = true; U.banner('INSIDE', (G.objective() || {}).text || '', '#ffcf70', 2.2); HP.addXP(60, 'Objective'); } }
    // first alarm: the cage locks
    if (St.alarms > S.alarms) { S.alarms = St.alarms; if (St.alarms === 1) { S.lockT = m.gate.lock; S.told.lock = G.time + 2.6; } }
    if (S.told.lock && G.time > S.told.lock) { S.told.lock = 0; U.banner('CAGE LOCKED DOWN', 'Ninety seconds. One more alarm voids the contract.', '#ff8040', 3); feed('CAGE LOCKED  the crawlway grate in the north-east corner of the cage is still the way in, and the way out', '#ffd060'); }
    if (S.lockT > 0) { S.lockT -= dt; if (S.lockT <= 0) { S.lockT = 0; feed('CAGE LOCKDOWN LIFTED', '#7fe0a0'); HP.audio.play('ui', null, null, .7); } }
    const L = G.levels[m.gate.level], want = !G.obj.token.done || S.lockT > 0 ? 'F' : 'D';
    if (L.get(GATE[0], GATE[1]) !== want) { const gc = c(GATE[0], GATE[1]); if (want === 'F' && p.level === L.idx && Math.abs(p.x - gc.x) < 30 && Math.abs(p.y - gc.y) < 30) { /* never close it on him */ } else { L.set(GATE[0], GATE[1], want); G.onTileChange(L, GATE[0], GATE[1]); if (G.time > 1) HP.audio.play('door', gc.x, gc.y, .8, want === 'D' ? 1.3 : .6); } }
    if (want === 'F' && p.level === L.idx && G.time > S.nag) {
      const gc = c(GATE[0], GATE[1]);
      if (dist(p, gc) < 90) {
        S.nag = G.time + 4;
        F.text(gc.x, gc.y - 26, S.lockT > 0 ? 'LOCKDOWN  ' + Math.ceil(S.lockT) + 's' : 'ACCESS TOKEN REQUIRED', '#ff9040', L.idx, true);
        if (p.y < gc.y && !S.told.insideGate) {
          S.told.insideGate = true;
          feed('Gate locked. The crawlway grate in the north-east corner of the cage is the way out: it comes up in the cooling plant.', '#8fd0ff');
        }
      }
    }
    // the archive: wiped, every camera records nothing
    if (!S.wiped && G.obj.archive.done) { S.wiped = true; for (const cm of G.cams) if (!cm.dead) { cm.loop = 1e6; cm.det = 0; } feed('ARCHIVE WIPED  every camera is recording nothing', '#8fd0ff'); }
    // the other way out: the alt point marks the objective done, the contract ends here
    if (G.obj.exfil.done && !G.done) HP.endMission(true);
  }
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    us0(dt);
    if (mine() && !G.done) tick(dt);
    if (G.mission === practice) {
      const i = Math.floor(G.time / SWEEP_T) % SWEEP.length;
      if (G.aisleBank !== i) { G.aisleBank = i; bank(G.aisleSweep, i, G.levels[0]); }
    }
  };
  // the ghost bonus is paid as he leaves
  const em0 = HP.endMission; HP.endMission = (win) => {
    if (win && mine() && !G.done) { const St = G.stats, R = G.rt, b = G.mission.bonus.find(q => q.id === 'spectre'), lethal = R ? R.lethal : St.kills - St.takedowns;
      if (b && !G.obj.spectre.done && St.spotted === 0 && St.alarms === 0 && lethal <= 0) { G.obj.spectre.done = true; G.player.coins += b.reward.gold; feed('GHOST OF COLD ROW  +' + b.reward.gold + ' GOLD', '#7fd0a0'); } }
    return em0(win);
  };

  // ---------------- rope anchors that say which floors they join (any contract may use level/to) ----------------
  const lvA = () => G.anchors && G.anchors.some(a => a.level != null);
  const ctx0 = PP.context; PP.context = function () {
    if (!lvA()) return ctx0.call(this);
    const keep = G.anchors; G.anchors = []; try { ctx0.call(this); } finally { G.anchors = keep; }
    if (this.state !== 'normal' || (this.ctx && this.ctx.kind !== 'vault') || this.hostage || this.drag) return;
    for (const a of keep) { const top = a.level == null ? 1 : a.level, bot = a.to == null ? 0 : a.to;
      if (this.level === top && dist(this, a) < 78) { this.ctx = { label: 'RAPPEL', kind: 'rappel', a }; break; }
      if (this.level === bot && a.used && !a.hang && dist(this, a.land) < 50) { this.ctx = { label: 'CLIMB', kind: 'climb', a }; break; } }
  };
  const rp0 = PP.s_rappel; PP.s_rappel = function (dt) { const a = this.rap, k = Math.min(1, this.st / 1.25); rp0.call(this, dt); if (a && a.level != null) this.level = k < .25 && this.state === 'rappel' ? a.level : a.to; };
  const cl0 = PP.s_climb; PP.s_climb = function (dt) { const a = this.rap; cl0.call(this, dt); if (a && a.level != null) { const k = Math.min(1, this.st / 1.5), e = HP.ease.inOut(Math.min(1, k / .7)); this.level = k >= .7 || e > .6 ? a.level : a.to; } };
  const br0 = PP.s_breach; PP.s_breach = function (dt, rdt, L) { const a = this.rap, b = this.br, was = b && b.broke; br0.call(this, dt, rdt, L); if (a && a.level != null && b && !was && b.broke && this.level !== 0) { const cx = (a.glass[0] + .5) * T, cy = (a.glass[1] + .5) * T; F.glassBreak(cx, cy, this.ang, this.level); G.noise(cx, cy, this.level, 420, 'glass', this); for (const en of G.enemies) if (!en.dead && en.level === this.level && Math.hypot(en.x - cx, en.y - cy) < 260 && L.los(cx, cy, en.x, en.y)) en.stagger(1.4, this.ang); } };

  // cabinet lamps: drawn after the lighting pass, so a dark aisle still glitters
  const ds0 = G.drawSecurity; G.drawSecurity = (cx, p, L, onS, t) => {
    ds0(cx, p, L, onS, t); if (!mine()) return;
    for (const q of L.props) { const ups = q.key === 'container_ups'; if (!ups && q.key.indexOf('container_rack') !== 0) continue; const x = (q.tx + .5) * T, y = (q.ty + .5) * T; if (!onS(x, y)) continue;
      const fx = -Math.round(Math.sin(q.rot)), fy = Math.round(Math.cos(q.rot)); if (!L.seen[(q.ty + fy) * L.w + q.tx + fx]) continue; const hot = q.key === 'container_rackh';
      for (let i = 0; i < (ups ? 1 : 3); i++) { const h = rnd(q.tx * 31 + q.ty * 7 + i * 13), ph = h * 40; if (Math.sin(t * (1.5 + h * 5) + ph) < -.55) continue; const o = (i - 1) * 13 + (h - .5) * 6;
        cx.fillStyle = ups ? 'rgba(88,255,134,.8)' : hot ? 'rgba(255,140,50,.85)' : h < .55 ? 'rgba(60,255,138,.9)' : h < .85 ? 'rgba(80,180,255,.9)' : 'rgba(255,190,50,.9)'; cx.fillRect(x + fx * 21 - fy * o - 1.2, y + fy * 21 + fx * o - 1.2, 2.4, 2.4); } }
  };

  // ---------------- drawing: ropes and rings for levelled anchors, the cage gate, crawlway grates ----------------
  const dh0 = G.drawHides; G.drawHides = (cx, level, t) => {
    if (dh0) dh0(cx, level, t);
    if (!mine()) return; const S = G.grid, m = G.mission;
    if (level === m.gate.level) { const L = G.levels[level], gc = c(GATE[0], GATE[1]), locked = L.get(GATE[0], GATE[1]) === 'F';
      cx.fillStyle = '#59636d'; cx.fillRect(gc.x - 26, gc.y - 7, 5, 14); cx.fillRect(gc.x + 21, gc.y - 7, 5, 14);
      if (locked) { cx.fillStyle = 'rgba(8,10,13,.8)'; cx.fillRect(gc.x - 22, gc.y - 4, 44, 8); cx.strokeStyle = 'rgba(170,185,200,.6)'; cx.lineWidth = 1; for (let i = -21; i < 21; i += 6) { cx.beginPath(); cx.moveTo(gc.x + i, gc.y - 4); cx.lineTo(gc.x + i + 6, gc.y + 4); cx.moveTo(gc.x + i + 6, gc.y - 4); cx.lineTo(gc.x + i, gc.y + 4); cx.stroke(); } }
      cx.fillStyle = locked ? (S.lockT > 0 && t % .6 < .3 ? '#ff3a30' : '#c22a22') : '#58ff86'; cx.fillRect(gc.x + 21, gc.y - 3, 5, 5);
      if (S.lockT > 0) { cx.fillStyle = '#ff9040'; cx.font = '700 10px system-ui'; cx.textAlign = 'center'; cx.fillText('LOCKED ' + Math.ceil(S.lockT) + 's', gc.x, gc.y + 22); } }
  };
})();
