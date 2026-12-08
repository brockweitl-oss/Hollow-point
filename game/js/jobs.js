// Side jobs: short contracts on maps the campaign has already been to, each with its own job to do. RECON photographs three rooms, SABOTAGE plants
// devices, RETRIEVAL lifts one item, CONTRACT HIT puts down one named man, DEAD DROP leaves a package inside a time window. Every job is a shallow copy of
// its base contract (the director.js pattern for `audit` and `burn`): the floor plan, lights, cameras, loot and garrison are shared, the story is not.
// HP.SIDEJOBS lists them with a grade from 1 (gentlest) to 5. Nothing here adds them to HP.CAMPAIGN: another module decides where they sit in the order.
// The base contract id is m.baseId (m.base is already the per-floor backdrop colour) and the grade is m.jobGrade (m.grade is already the colour wash).
'use strict';
(function () {
  const G = HP.game, T = HP.T, PI = Math.PI, M = HP.missions, LIST = [];
  const c = (tx, ty) => ({ x: (tx + .5) * T, y: (ty + .5) * T }), at = (level, tx, ty) => ({ level, ...c(tx, ty) });
  // ---------------- objectives ----------------
  const N = ['ONE', 'TWO', 'THREE'];
  const shot = (i, room, lv, tx, ty) => ({ id: 'p' + (i + 1), text: 'Photograph the ' + room, ...at(lv, tx, ty), kind: 'pickup', label: 'FRAME ' + N[i], verb: 'PHOTOGRAPH', quiet: 1 });
  const charge = (i, where, lv, tx, ty, label) => ({ id: 'c' + (i + 1), text: where, ...at(lv, tx, ty), kind: 'pickup', label: (label || 'CHARGE') + ' ' + N[i], verb: 'PLANT' });
  const take = (id, text, label, lv, tx, ty, lock) => Object.assign({ id, text, ...at(lv, tx, ty), kind: 'pickup', label }, lock ? { lock: 1 } : {});
  const drop = (text, lv, tx, ty) => ({ id: 'drop', text, ...at(lv, tx, ty), kind: 'pickup', label: 'DEAD DROP', verb: 'LEAVE IT', quiet: 1 });
  const mark = (tag, name, lv, tx, ty) => ({ id: tag, text: 'Eliminate ' + name, ...at(lv, tx, ty), kind: 'kill' });
  // the way out is the base contract's own exfil unless the job names another
  const out = (b, text, p) => { const e = b.objectives.find(o => o.kind === 'zone') || {}; return Object.assign({ id: 'exfil', text, level: e.level, x: e.x, y: e.y, kind: 'zone', r: e.r || 2 * T }, p || {}); };
  const chain = (...os) => os.map((o, i) => i ? Object.assign(o, { after: os[i - 1].id }) : o);
  // ---------------- garrison ----------------
  // the base garrison without its story principals: a boss becomes an officer on a short beat, a principal loses his name and tag. Rows are copied, never edited
  const crew = (b) => { const refs = b.objectives.map(o => o.id); for (const ev of b.events || []) for (const k of ['rally', 'alert', 'flee']) if (ev[k]) refs.push(ev[k]);
    return b.enemies.map(e => { const o = e[5] || {};
      if (e[1] === 'boss') return [e[0], 'officer', e[2], e[3], [[e[2], e[3]], [e[2] + 5, e[3]], [e[2] + 5, e[3] - 2.6]], {}];
      if (o.vip || (o.tag && refs.indexOf(o.tag) >= 0)) { const q = Object.assign({}, o); delete q.vip; delete q.tag; delete q.name; delete q.hp; return [e[0], e[1], e[2], e[3], e[4], q]; }
      return e; }); };
  const near = (lv, tx, ty) => e => e[0] === lv && Math.abs(e[2] - tx) < 1.1 && Math.abs(e[3] - ty) < 1.1;
  // put a row in place of the first one that matches (the man on that post tonight), or add it if the post has moved
  const swap = (en, find, row) => { const a = en.slice(), i = a.findIndex(find); if (i >= 0) a[i] = row; else a.push(row); return a; };
  const man = (lv, tx, ty, patrol, name, tag, o) => [lv, 'guard', tx, ty, patrol, Object.assign({ name, tag, vip: 1, hp: 1.5 }, o || {})];
  // ---------------- the shared shape ----------------
  // everything a base contract scripts against its own objective ids is switched off here, then each job turns back on what it wants
  const OFF = { story: null, startTimer: null, maxAlarms: null, alarmFail: null, keyAlt: null, grants: null, bossType: null, bossAt: null, bossName: null, bossObj: null, bossFallback: null, bossAdds: null, events: [], bonus: [] };
  const job = (id, baseId, type, grade, make) => { const b = M[baseId]; if (!b) return; const en = crew(b);
    M[id] = Object.assign({}, b, OFF, { enemies: en }, make(b, en), { id, side: 1, baseId, jobGrade: grade, act: 'SIDE JOB', type });
    LIST.push({ id, base: baseId, type, grade }); };
  const TWICE = 'The alarm went twice. Everything worth a photograph was moved before morning.';
  const recon = { maxAlarms: 1, alarmFail: TWICE };
  const windowT = (t, fail) => ({ startTimer: { t, text: 'WINDOW', fail, until: 'drop' } });
  const blast = (on, t, sub, spawn, fail) => ({ on, banner: ['CHARGES ARMED', sub], timer: t, text: 'DETONATION', fail: fail || 'Caught in the blast.', alarm: true, spawn, hostile: true });

  // ======================= GLASS CEILING: the penthouse =======================
  job('j_tower_drop', 'tower', 'DEAD DROP', 1, b => ({
    name: 'ROOM SERVICE', par: 240, ...windowT(240, 'The housekeeper locked the pantry. The drop is blown.'),
    brief: 'A man on the penthouse staff has agreed to carry something out for us. Leave the package in the service pantry before the housekeeper locks it for the night. Four minutes. Then go back the way you came.',
    intro: 'Insertion: rooftop. 00:55 AM. Four minutes.',
    objectives: chain(drop('Leave the package in the service pantry', 0, 24, 7), out(b, 'Exfil from the helipad')),
  }));
  job('j_tower_recon', 'tower', 'RECON', 2, b => ({
    name: 'LINE OF SIGHT', par: 360, ...recon,
    brief: 'Somebody is buying the penthouse and wants to know what they are buying. Photograph the office, the security room and the bedroom. Nobody should know the pictures exist. Raise the alarm twice and the job is void.',
    intro: 'Insertion: rooftop. 02:40 AM. Three rooms.',
    objectives: chain(shot(0, 'office', 0, 7, 13), shot(1, 'security room', 0, 32, 7), shot(2, 'bedroom', 0, 33, 17), out(b, 'Exfil from the helipad')),
  }));
  job('j_tower_hit', 'tower', 'CONTRACT HIT', 3, (b, en) => ({
    name: 'NIGHT AUDIT', par: 360, maxAlarms: 1, alarmFail: 'The alarm went twice. Adler left in the lift with four men around him.',
    brief: 'Nils Adler checks the books after Voss has gone to bed. He walks the living room while he thinks. One name tonight. Raise the alarm twice and he is taken out through the lobby.',
    intro: 'Insertion: rooftop. 01:50 AM. One name.',
    enemies: swap(en, e => e[0] === 0 && e[1] === 'guard' && e[4] && near(0, 20, 22)(e), man(0, 20, 22, [[20, 22], [13, 22], [13, 14], [21, 14], [29, 17]], 'NILS ADLER', 'adler')),
    objectives: chain(mark('adler', 'Nils Adler', 0, 20, 22), out(b, 'Exfil from the helipad')),
    events: [{ on: 'obj:adler', banner: ['ADLER IS DOWN', 'The roof detail has been told to hold the pad'], spawn: ['rifle', 'guard'], at: at(1, 5, 7), to: at(1, 19, 19), hostile: false }],
  }));
  job('j_tower_sab', 'tower', 'SABOTAGE', 3, b => ({
    name: 'DEAD SIGNAL', par: 420,
    brief: 'The penthouse talks to the syndicate over its own line. We want to listen. Plant a tap in the lift lobby, one on the security console and one in the roof plant. The second one will be noticed. Be quick with the third.',
    intro: 'Insertion: rooftop. 03:05 AM. Three taps.',
    objectives: chain(charge(0, 'Plant a tap in the lift lobby', 0, 17, 6, 'TAP'), charge(1, 'Plant a tap on the security console', 0, 32, 7, 'TAP'), charge(2, 'Plant a tap in the roof plant', 1, 13, 10, 'TAP'), out(b, 'Exfil from the helipad')),
    events: [{ on: 'obj:c2', banner: ['LINE FAULT', 'Somebody is coming up to look at the roof plant'], spawn: ['rifle', 'guard'], at: at(1, 5, 7), to: at(1, 13, 10), hostile: false }],
  }));

  // ======================= DEAD FREIGHT: Pier 9 =======================
  job('j_docks_drop', 'docks', 'DEAD DROP', 1, b => ({
    name: 'COLD STORAGE', par: 210, ...windowT(200, 'The crane shift came on. The yard is full of men and the drop is blown.'),
    brief: 'A container leaves Pier 9 at first light and one of ours is going with it. Leave the package in the container yard before the crane shift comes on. Then back into the water.',
    intro: 'Insertion: by water. 04:40 AM. Before the shift.',
    objectives: chain(drop('Leave the package in the container yard', 0, 8, 14), out(b, 'Exfil at the water')),
  }));
  job('j_docks_recon', 'docks', 'RECON', 2, b => ({
    name: 'BILL OF LADING', par: 420, ...recon,
    brief: 'The insurers think Pier 9 carries more than it declares. Photograph the fuel store, the storage aisles and the dispatch office. Leave no sign anyone was counting. Raise the alarm twice and the job is void.',
    intro: 'Insertion: by water. 03:10 AM. Three rooms.',
    objectives: chain(shot(0, 'fuel store', 0, 17, 18), shot(1, 'storage aisles', 0, 31, 10), shot(2, 'dispatch office', 0, 46, 11), out(b, 'Exfil at the water')),
  }));
  job('j_docks_lift', 'docks', 'RETRIEVAL', 2, b => ({
    name: 'SHRINKAGE', par: 360,
    brief: 'One crate in the storage aisles is marked machine parts and is not. Open it, take the sample case, and walk out through the yard gate like a man finishing his shift.',
    intro: 'Insertion: by water. 02:20 AM. One crate.',
    objectives: chain(take('sample', 'Open the crate in the storage aisles: take the sample case', 'SAMPLE CASE', 0, 36, 10, 1), out(b, 'Leave through the yard gate', { level: 0, ...c(51.5, 30) })),
    events: [{ on: 'obj:sample', banner: ['CRATE OPEN', 'The count is short and somebody is checking it'], spawn: ['rifle', 'guard'], to: at(0, 36, 10), hostile: false }],
  }));
  job('j_docks_hit', 'docks', 'CONTRACT HIT', 3, (b, en) => ({
    name: 'SHORT COUNT', par: 420,
    brief: 'Kessler is away. Harbourmaster Pell signs for the pier while he is gone, and Pell has been signing for too much. He works between the dispatch office and the loading bay. One name. Out by water.',
    intro: 'Insertion: by water. 03:55 AM. One name.',
    enemies: swap(en, e => e[1] === 'officer' && near(0, 45, 9.6)(e), [0, 'officer', 45, 9.6, [[45, 9.6], [46, 11.6], [46, 14], [39, 14.4], [46, 14]], { name: 'HARBOURMASTER PELL', tag: 'pell', hp: 1.5 }]),
    objectives: chain(mark('pell', 'Harbourmaster Pell', 0, 45, 10), out(b, 'Exfil at the water')),
    events: [{ on: 'obj:pell', banner: ['PELL IS DOWN', 'The gate crew is coming in to find out why he is not answering'], spawn: ['rifle', 'striker'], to: at(0, 46, 11), hostile: false }],
  }));

  // ======================= LAST TRAIN: Calder Street =======================
  job('j_metro_recon', 'metro', 'RECON', 2, b => ({
    name: 'GHOST STATION', par: 420, ...recon,
    brief: 'The city says Calder Street has been dark for nine years. Photograph the signal room, the relay room and the pump room, and the city will have to say something else. Raise the alarm twice and the job is void.',
    intro: 'Calder Street station. 01:30 AM. Three rooms.',
    objectives: chain(shot(0, 'signal room', 0, 49, 5), shot(1, 'relay room', 0, 30, 5), shot(2, 'pump room', 0, 14, 27), out(b, 'Walk out through the west tunnel')),
  }));
  job('j_metro_drop', 'metro', 'DEAD DROP', 2, b => ({
    name: 'LEFT LUGGAGE', par: 270, ...windowT(270, 'The pickup came and found an empty locker. He will not come twice.'),
    brief: 'There is a bank of lockers on the old concourse that still takes coins. Leave the package in it before the pickup arrives. He will not wait and he must not see you. Out through the west tunnel.',
    intro: 'Calder Street station. 03:20 AM. Before the pickup.',
    objectives: chain(drop('Leave the package in the left luggage lockers', 0, 41, 27), out(b, 'Walk out through the west tunnel')),
  }));
  job('j_metro_hit', 'metro', 'CONTRACT HIT', 3, (b, en) => ({
    name: 'END OF THE LINE', par: 420,
    brief: 'Ivo Kranz keeps the one train running. He drinks his tea in the crew room and walks platform A to check the doors. Without him the line stops for a month. One name. West tunnel.',
    intro: 'Calder Street station. 02:50 AM. One name.',
    enemies: swap(en, near(0, 20.5, 4), man(0, 20, 4, [[20, 4], [19, 6], [19, 9], [30, 9], [19, 9]], 'IVO KRANZ', 'kranz')),
    objectives: chain(mark('kranz', 'Ivo Kranz', 0, 20, 4), out(b, 'Walk out through the west tunnel')),
    events: [{ on: 'obj:kranz', banner: ['KRANZ IS DOWN', 'They are coming down the stairs to hold the platform'], spawn: ['striker', 'rifle'], to: at(0, 20, 9), hostile: false }],
  }));
  job('j_metro_sab', 'metro', 'SABOTAGE', 4, b => ({
    name: 'THIRD RAIL', par: 420,
    brief: 'The Table wants its train back in service. We do not. Set three charges: the pump room, the relay room, and the middle car. When the third is armed you have ninety seconds to reach the west tunnel.',
    intro: 'Calder Street station. 02:05 AM. Three charges.',
    objectives: chain(charge(0, 'Set a charge in the pump room', 0, 14, 27), charge(1, 'Set a charge in the relay room', 0, 30, 5), charge(2, 'Set a charge in the middle car', 0, 32, 14), out(b, 'Run for the west tunnel')),
    events: [{ on: 'obj:c2', banner: ['RELAY TRIPPED', 'The board upstairs shows a fault'], spawn: ['rifle', 'guard'], to: at(0, 30, 9), hostile: false }, blast('obj:c3', 90, 'Ninety seconds. West tunnel.', ['striker', 'rifle'])],
  }));

  // ======================= LAST CALL: the Meridian =======================
  job('j_club_recon', 'club', 'RECON', 2, b => ({
    name: 'GUEST LIST', par: 360, ...recon,
    brief: 'A magistrate drinks at the Meridian and somebody wants to know who with. Photograph the DJ booth, the VIP lounge and the back office. The floor is full. Use it. Raise the alarm twice and the job is void.',
    intro: 'The Meridian. 11:10 PM. Three rooms.',
    objectives: chain(shot(0, 'DJ booth', 0, 22, 8), shot(1, 'VIP lounge', 0, 37, 16), shot(2, 'back office', 0, 38, 24), out(b, 'Walk out to the street')),
  }));
  job('j_club_drop', 'club', 'DEAD DROP', 2, b => ({
    name: 'COAT CHECK', par: 210, ...windowT(210, 'Closing time. The attendant cleared the restrooms and found nothing.'),
    brief: 'The restroom attendant at the Meridian passes things along for a price. Leave the package in the restrooms before the last song. Walk in, walk out.',
    intro: 'The Meridian. 01:35 AM. Before the last song.',
    objectives: chain(drop('Leave the package in the restrooms', 0, 31, 27), out(b, 'Walk out to the street')),
  }));
  job('j_club_lift', 'club', 'RETRIEVAL', 2, b => ({
    name: 'BOTTLE SERVICE', par: 300,
    brief: 'The Meridian takes delivery of more than drink. There is a case in the storage room that came in with the bar stock and is not on the invoice. Take it and leave by the street.',
    intro: 'The Meridian. 10:40 PM. One case.',
    objectives: chain(take('case', 'Take the case from the storage room', 'THE CASE', 0, 11, 28), out(b, 'Walk out to the street')),
    events: [{ on: 'obj:case', banner: ['CASE TAKEN', 'The door staff are coming inside to count the stock'], spawn: ['striker', 'guard'], to: at(0, 11, 28), hostile: false }],
  }));
  job('j_club_hit', 'club', 'CONTRACT HIT', 4, (b, en) => ({
    name: 'CLOSING TIME', par: 420,
    brief: 'Tomas Rey manages the Meridian and knows which glass every guest drank from. He walks the floor all night. At the first shot he goes out through the stage door to the north alley and he does not stop. Put him down quietly, in a full room.',
    intro: 'The Meridian. 00:30 AM. One name.',
    enemies: swap(en, e => e[1] === 'guard' && e[4] && near(0, 20, 12)(e), man(0, 20, 12, [[20, 11.5], [30.5, 11.5], [30.5, 23], [20, 23], [15.5, 18]], 'TOMAS REY', 'rey')),
    objectives: chain(mark('rey', 'Tomas Rey', 0, 20, 12), out(b, 'Walk out to the street')),
    events: [{ on: 'alert', flee: 'rey', to: c(46, 4), banner: ['REY IS RUNNING', 'He is going for the north alley'], fail: 'Rey reached the alley. The Meridian has a new manager and he has a new name.' },
      { on: 'obj:rey', banner: ['REY IS DOWN', 'The door staff are coming inside'], spawn: ['striker', 'rifle'], to: at(0, 24, 18), hostile: false }],
  }));

  // ======================= DO NO HARM: the Halden Clinic =======================
  job('j_hosp_lift', 'hospital', 'RETRIEVAL', 2, b => ({
    name: 'COLD CHAIN', par: 420,
    brief: 'The Halden keeps a transport cooler in the basement supply store. What is in it was promised to somebody else first. Take it and leave through the ambulance bay. The night staff are civilians.',
    intro: 'Halden Clinic. 00:50 AM. One cooler.',
    objectives: chain(take('cooler', 'Take the cooler from the supply store', 'THE COOLER', 0, 27, 17), out(b, 'Leave through the ambulance bay')),
    events: [{ on: 'obj:cooler', banner: ['COOLER GONE', 'The porter has gone to find out who signed for it'], spawn: ['rifle', 'guard'], to: at(1, 44, 20), hostile: false }],
  }));
  job('j_hosp_recon', 'hospital', 'RECON', 3, b => ({
    name: 'SECOND OPINION', par: 480, ...recon,
    brief: 'A coroner wants proof of what the Halden does after hours. Photograph the pharmacy, the operating theatre and the mortuary. The theatre is empty tonight. The corridor outside it is not. Raise the alarm twice and the job is void.',
    intro: 'Halden Clinic. 02:25 AM. Three rooms.',
    objectives: chain(shot(0, 'pharmacy', 1, 22, 9), shot(1, 'operating theatre', 1, 36, 12), shot(2, 'mortuary', 0, 23, 8), out(b, 'Leave through the ambulance bay')),
  }));
  job('j_hosp_sab', 'hospital', 'SABOTAGE', 3, b => ({
    name: 'CODE RED', par: 480,
    brief: 'The clinic\'s paper is all in the basement. Set three incendiaries: the record stacks, the laundry, the plant room. When the third is lit the fire alarm clears the building and you have a little under two minutes to reach the ambulance bay.',
    intro: 'Halden Clinic. 03:00 AM. Three fires.',
    objectives: chain(charge(0, 'Set an incendiary in the record stacks', 0, 9, 7), charge(1, 'Set an incendiary in the laundry', 0, 9, 16), charge(2, 'Set an incendiary in the plant room', 0, 34, 7), out(b, 'Get out through the ambulance bay')),
    events: [blast('obj:c3', 110, 'The basement is burning. Ambulance bay.', ['striker', 'rifle'], 'The basement went up with you in it.')],
  }));
  job('j_hosp_hit', 'hospital', 'CONTRACT HIT', 4, (b, en) => ({
    name: 'BEDSIDE MANNER', par: 480, maxAlarms: 1, alarmFail: 'The alarm went twice. Kerr was driven out in the back of an ambulance.',
    brief: 'Dr. Ansel Kerr puts the Surgeon\'s patients under and decides which of them wake up. He does his rounds between recovery and the scrub room. One name. The staff are not on the list. Raise the alarm twice and he is driven out.',
    intro: 'Halden Clinic. 01:15 AM. One name.',
    enemies: swap(en, near(1, 38, 20), man(1, 37, 20, [[37, 20], [37, 16.6], [28, 16.6], [28, 12], [28, 16.6]], 'DR. ANSEL KERR', 'kerr')),
    objectives: chain(mark('kerr', 'Dr. Ansel Kerr', 1, 37, 20), out(b, 'Leave through the ambulance bay')),
    events: [{ on: 'obj:kerr', banner: ['KERR IS DOWN', 'Security is sweeping the main corridor'], spawn: ['rifle', 'striker'], to: at(1, 30, 16), hostile: false }],
  }));

  // ======================= HOUSE EDGE: the Solace =======================
  job('j_casino_drop', 'casino', 'DEAD DROP', 2, b => ({
    name: 'COMPED', par: 240, ...windowT(240, 'The count room changed shift. Your man went home with empty pockets.'),
    brief: 'A dealer at the Solace is ready to talk and needs paying first. Leave the package in the toilets off the gaming floor before his shift ends. Walk the floor like a guest and nobody looks twice. Leave by the valet stand.',
    intro: 'The Solace. 10:15 PM. Full house.',
    objectives: chain(drop('Leave the package in the toilets off the gaming floor', 1, 36, 29), out(b, 'Leave by the valet stand', { ...at(1, 21, 34), r: 2 * T })),
  }));
  job('j_casino_recon', 'casino', 'RECON', 3, b => ({
    name: 'CARD COUNTER', par: 540, ...recon,
    brief: 'The gaming board wants the Solace\'s licence and needs a reason. Photograph the cashier cage, the high limit room and the count room downstairs. The front of house is a full room. The back is cameras. Raise the alarm twice and the job is void.',
    intro: 'The Solace. 11:45 PM. Three rooms.',
    objectives: chain(shot(0, 'cashier cage', 1, 22, 9), shot(1, 'high limit room', 1, 33, 8), shot(2, 'count room', 0, 15, 6), out(b, 'Leave through the loading dock')),
  }));
  job('j_casino_hit', 'casino', 'CONTRACT HIT', 4, (b, en) => ({
    name: 'HIGH ROLLER', par: 480, maxAlarms: 1, alarmFail: 'The alarm went twice. Sable was walked out through the kitchen.',
    brief: 'Viktor Sable loses the Table\'s money at the Solace every Thursday so that it comes back clean. He plays in the high limit room with a man at the door. One name. Raise the alarm twice and the house gets him out.',
    intro: 'The Solace. 00:10 AM. One name.',
    enemies: en.concat([man(1, 31, 8, [[31, 8], [34, 11], [31, 11]], 'VIKTOR SABLE', 'sable')]),
    objectives: chain(mark('sable', 'Viktor Sable', 1, 31, 8), out(b, 'Leave through the loading dock')),
    events: [{ on: 'obj:sable', banner: ['SABLE IS DOWN', 'The floor is being cleared'], spawn: ['shield', 'rifle'], to: at(1, 28, 14), hostile: false }],
  }));
  job('j_casino_sab', 'casino', 'SABOTAGE', 5, b => ({
    name: 'BAD BEAT', par: 600,
    brief: 'One bad night will cost the Solace more than a year of good ones. Set three charges: the count room and the plant room below, then the security room upstairs. When the third is armed you have a hundred seconds to reach the loading dock.',
    intro: 'The Solace. 01:30 AM. Three charges.',
    objectives: chain(charge(0, 'Set a charge in the count room', 0, 13, 7), charge(1, 'Set a charge in the plant room', 0, 33, 7), charge(2, 'Set a charge in the security room', 1, 45, 8), out(b, 'Get out through the loading dock')),
    events: [{ on: 'obj:c2', banner: ['COUNT IS OFF', 'The cage has sent men below'], spawn: ['rifle', 'guard'], at: at(0, 6, 6), to: at(0, 25, 10), hostile: false }, blast('obj:c3', 100, 'A hundred seconds. Loading dock.', ['shield', 'striker', 'rifle'])],
  }));

  // ======================= HOUSE OF GLASS: Cap Sauvage =======================
  job('j_villa_recon', 'villa', 'RECON', 3, b => ({
    name: 'OPEN HOUSE', par: 480, ...recon,
    brief: 'The Broker is selling the villa and a buyer wants it surveyed without asking. Photograph the gallery, the garage and the pool terrace. Hedges hide you. They do not stop bullets. Raise the alarm twice and the job is void.',
    intro: 'Cap Sauvage. 02:30 AM. Three rooms.',
    objectives: chain(shot(0, 'gallery', 0, 27, 11), shot(1, 'garage', 0, 37, 10), shot(2, 'pool terrace', 0, 44, 16), out(b, 'Leave by the cliff path')),
  }));
  job('j_villa_drop', 'villa', 'DEAD DROP', 3, b => ({
    name: 'HOUSEWARMING', par: 300, ...windowT(300, 'The Broker came down to his study early. The drop is blown.'),
    brief: 'The Broker reads his post in the study at four. Tonight there is one more envelope and it did not come by post. Leave it on his desk before he comes down. Five minutes from the wall to the study. Out by the cliff path.',
    intro: 'Cap Sauvage. 03:55 AM. Five minutes.',
    objectives: chain(drop('Leave the envelope in the study', 0, 18, 12), out(b, 'Leave by the cliff path')),
  }));
  job('j_villa_lift', 'villa', 'RETRIEVAL', 4, b => ({
    name: 'PRIVATE VIEW', par: 480, maxAlarms: 1, alarmFail: 'The alarm went twice. The response team sealed the house with the canvas still in it.',
    brief: 'There is a small canvas in the Broker\'s gallery that belonged to somebody else until the war. Cut it from the frame and carry it down the cliff path. The house is wired to a response team. Raise the alarm twice and they seal it.',
    intro: 'Cap Sauvage. 01:45 AM. One painting.',
    objectives: chain(take('canvas', 'Cut the canvas from its frame in the gallery', 'THE CANVAS', 0, 26, 12), out(b, 'Leave by the cliff path')),
    events: [{ on: 'obj:canvas', banner: ['FRAME EMPTY', 'The gallery sensor has gone quiet and somebody has noticed'], spawn: ['rifle', 'striker'], to: at(0, 27, 11), hostile: false }],
  }));
  job('j_villa_hit', 'villa', 'CONTRACT HIT', 5, (b, en) => ({
    name: 'NIGHT SWIM', par: 540,
    brief: 'Claude Marchetti writes the Broker\'s contracts and is staying the week. He does not sleep. He walks the pool terrace until dawn. At the first sign of trouble he runs for the gate and the car behind it. One name, taken quietly, on open ground.',
    intro: 'Cap Sauvage. 03:25 AM. One name.',
    enemies: swap(en, near(0, 43, 15), man(0, 44, 12, [[44, 12], [44, 20], [51, 20], [51, 11]], 'CLAUDE MARCHETTI', 'marchetti')),
    objectives: chain(mark('marchetti', 'Claude Marchetti', 0, 44, 12), out(b, 'Leave by the cliff path')),
    events: [{ on: 'alert', flee: 'marchetti', to: { x: 28 * T, y: 36.5 * T }, banner: ['MARCHETTI IS RUNNING', 'He is going for the gate'], fail: 'Marchetti made it through the gate.' },
      { on: 'obj:marchetti', banner: ['MARCHETTI IS DOWN', 'The house is waking up'], spawn: ['rifle', 'striker'], to: at(0, 44, 16), hostile: false }],
  }));

  // ======================= DEEP WATER: M/Y Tableau =======================
  job('j_yacht_lift', 'yacht', 'RETRIEVAL', 3, b => ({
    name: 'PASSENGER LIST', par: 480,
    brief: 'The Tableau has guests this week and their names are worth more than the boat. The purser keeps the list locked in the main salon. Open it, take the list, and go back over the side.',
    intro: 'M/Y Tableau. 02:10 AM. One list.',
    objectives: chain(take('list', 'Open the purser\'s desk in the main salon: take the guest list', 'GUEST LIST', 1, 23, 10, 1), out(b, 'Dive from the swim deck')),
    events: [{ on: 'obj:list', banner: ['LIST TAKEN', 'The purser has called the bridge'], spawn: ['striker', 'rifle'], to: at(1, 23, 13), hostile: false }],
  }));
  job('j_yacht_recon', 'yacht', 'RECON', 4, b => ({
    name: 'SHIP\'S PAPERS', par: 600, ...recon,
    brief: 'A yard in Genoa wants to build the Tableau\'s sister and has not been asked. Photograph the engine room, the chairman\'s cabin and the bridge. Three decks, one way off. Raise the alarm twice and the job is void.',
    intro: 'M/Y Tableau. 03:00 AM. Three decks.',
    objectives: chain(shot(0, 'engine room', 0, 14, 13), shot(1, 'chairman\'s cabin', 0, 50, 15), shot(2, 'bridge', 2, 37, 13), out(b, 'Dive from the swim deck')),
  }));
  job('j_yacht_sab', 'yacht', 'SABOTAGE', 4, b => ({
    name: 'SCUTTLE', par: 540,
    brief: 'The Tableau is insured for more than she is worth and the Table would like her to stay afloat. Set three charges below the waterline: the engine room, the crew mess, the linen store. When the third is armed you have two minutes to reach the swim deck.',
    intro: 'M/Y Tableau. 04:00 AM. Three charges.',
    objectives: chain(charge(0, 'Set a charge in the engine room', 0, 15, 13), charge(1, 'Set a charge in the crew mess', 0, 24, 13), charge(2, 'Set a charge in the linen store', 0, 44, 16), out(b, 'Get to the swim deck')),
    events: [blast('obj:c3', 120, 'Two minutes. Swim deck.', ['striker', 'rifle', 'rifle'], 'She went down with you below decks.')],
  }));
  job('j_yacht_hit', 'yacht', 'CONTRACT HIT', 5, (b, en) => ({
    name: 'MAN OVERBOARD', par: 600, maxAlarms: 1, alarmFail: 'The alarm went twice. The tender took Hale ashore.',
    brief: 'Captain Hale knows every port the Tableau has called at and every man who came aboard there. He keeps the bridge at night and does not leave it for long. One name, on the top deck, with the whole boat under him. Raise the alarm twice and the tender takes him ashore.',
    intro: 'M/Y Tableau. 02:45 AM. One name.',
    enemies: swap(en, e => e[1] === 'officer' && near(2, 38, 14.6)(e), [2, 'officer', 38, 14.6, [[38, 14.6], [35, 12], [40, 16]], { name: 'CAPTAIN HALE', tag: 'hale', hp: 1.6 }]),
    objectives: chain(mark('hale', 'Captain Hale', 2, 38, 15), out(b, 'Dive from the swim deck')),
    events: [{ on: 'obj:hale', banner: ['HALE IS DOWN', 'Nobody is answering on the bridge and they know it'], spawn: ['striker', 'rifle'], at: at(2, 41, 11), to: at(2, 37, 13), hostile: false }],
  }));

  HP.SIDEJOBS = LIST;
  // a photograph or a package left behind takes nothing out of the room: no "check the asset" call follows it
  const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
    us0(dt); const m = G.mission, D = G.dir; if (!m || !m.side || !D || !D.resp) return; const q = D.resp.pos;
    if (m.objectives.some(o => o.quiet && o.level === q.level && o.x === q.x && o.y === q.y)) D.resp = null;
  };
})();
