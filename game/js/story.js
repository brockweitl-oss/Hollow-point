// Story: the Wraith against the Table. Comic-panel cutscenes, Juno on the radio, the prologue tutorial runner, the Story list.
// A mission may carry its own  story: { pre, post, radio }  and that wins over the table below (formats: see norm* functions).
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, AU = HP.audio, PP = HP.Player.prototype, T = 48;
  const $ = id => document.getElementById(id);
  const el = (tag, attrs, html) => { const e = document.createElement(tag); for (const k in (attrs || {})) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const ST = () => { const p = HP.profile; if (!p.story) p.story = { seen: {}, pro: 0 }; if (!p.story.seen) p.story.seen = {}; return p.story; };
  // Automated browsers (the regression scenarios) get no first-time cutscenes or prologue unless they ask: set HP.story.skipAll = false.
  const S = HP.story = { skipAll: (!!navigator.webdriver && !/[?&]story\b/.test(location.search)) || /[?&]nostory\b/.test(location.search), gap: 1.6 };

  // ------------------------------------------------------------------ Juno's voiced lines (subtitle text is exactly what is spoken)
  const VO = {
    p1: 'Dispatch on the line. Service door, north end. Move.', p2: 'One inside. Stay low. Stay out of his eyes.', p3: 'Next one has his back to you. Hands, not the gun.',
    p4: 'Too much light. Put that lamp out.', p5: 'Patrol coming. Locker on the north wall. Now.', p6: 'They found the body. Get behind something solid and work.',
    p7: 'Reload while it\'s quiet.', p8: 'Door\'s covered. Roll through it.', p9: 'Three in the count room. Flash first.',
    p10: 'Wraith. The room\'s empty. That second team is here for you.', p11: 'East door. Run. I was never on this channel.', again: 'On your feet. Again.',
    act1: 'They buried you three weeks ago. Let\'s show them the grave is empty.', act2: 'Vane has your scent now. Stop being careful. Start being fast.',
    act3: 'The chairman\'s house. After tonight, there is no Table.', end: 'It\'s done. Go be nobody, Wraith.',
    alarm: 'Alarm\'s up. Every radio in the building just woke.', combat: 'You\'re loud. Finish it or break line of sight.', low: 'You\'re bleeding. Get behind something. Breathe.',
    obj: 'Good. That\'s one. Keep moving.', exfil: 'That\'s the job. Walk out. Don\'t run.',
  };
  const voId = k => 'vo_j_' + k;
  const GENERIC = { alarm: '@alarm', combat: '@combat', low: '@low', obj: '@obj', exfil: '@exfil' };

  // ------------------------------------------------------------------ art: crops of the concept paintings  [image, focus x, focus y, zoom]
  const IMG = { c_gala: [1440, 810], c_grid: [1440, 810], c_tenement: [1440, 810], c_keyart: [1280, 853, 1.25], c_hero: [1280, 853, .8], c_enemies: [1280, 853, .85], c_tower: [1280, 853, 1], c_docks: [1280, 720, 1.6], b_city: [1024, 1024, 1.3] };
  // treatments: the paintings are dark, so each is lifted before the ink goes on   [grayscale, brightness, contrast]
  const FX = { full: [0, 1.2, 1.12], ink: [1, 2, 1.5], red: [1, 2.3, 1.45], amber: [1, 2.1, 1.4], cold: [1, 2.2, 1.4], green: [1, 2.1, 1.4] };
  const ART = {
    gala_hall: ['c_gala', .52, .55, 1], gala_globe: ['c_gala', .94, .54, 1.8], gala_gallery: ['c_gala', .42, .23, 1.45],
    grid_gate: ['c_grid', .91, .52, 1.1], grid_aisle: ['c_grid', .62, .5, 1.45], grid_bench: ['c_grid', .43, .62, 1.7],
    ten_court: ['c_tenement', .53, .58, 1], ten_window: ['c_tenement', .66, .41, 1.75], ten_stairs: ['c_tenement', .84, .72, 1.5],
    k_face: ['c_keyart', .367, .15, 3], k_hero: ['c_keyart', .28, .5, 1.25], k_glass: ['c_keyart', .79, .47, 1.9], k_gun: ['c_keyart', .06, .76, 2.8], k_city: ['c_keyart', .13, .2, 2.4], k_ledge: ['c_keyart', .5, .86, 2],
    h_front: ['c_hero', .14, .24, 1.5], h_face: ['c_hero', .145, .09, 4.2], h_side: ['c_hero', .365, .1, 3.8], h_back: ['c_hero', .6, .24, 1.5], h_top: ['c_hero', .865, .47, 2.4],
    e_suit: ['c_enemies', .095, .22, 1.8], e_suitface: ['c_enemies', .098, .14, 4.2], e_rifle: ['c_enemies', .27, .24, 1.8], e_heavy: ['c_enemies', .465, .22, 1.7], e_hood: ['c_enemies', .68, .21, 3.2], e_shield: ['c_enemies', .9, .24, 1.7], e_line: ['c_enemies', .5, .27, 1],
    t_wide: ['c_tower', .5, .5, 1], t_pad: ['c_tower', .735, .22, 2.5], t_living: ['c_tower', .55, .64, 1.9], t_guard: ['c_tower', .31, .68, 3], t_paint: ['c_tower', .455, .47, 3], t_bed: ['c_tower', .59, .49, 3.2], t_glass: ['c_tower', .86, .47, 2], t_corr: ['c_tower', .075, .55, 3],
    d_wide: ['c_docks', .5, .5, 1], d_ship: ['c_docks', .23, .38, 3], d_tower: ['c_docks', .57, .2, 2.2], d_door: ['c_docks', .79, .31, 3], d_hero: ['c_docks', .875, .63, 1.9], d_water: ['c_docks', .35, .75, 2], d_sniper: ['c_docks', .57, .4, 4],
    c_down: ['b_city', .5, .4, 1.2], c_edge: ['b_city', .5, .8, 1.6], c_street: ['b_city', .59, .32, 2.6], c_neon: ['b_city', .88, .09, 3],
  };
  // panel shorthand: n = narration box, j = Juno on the radio, v = Vane
  const n = (a, fx, cap, o) => Object.assign({ a, fx, cap }, o || {});
  const j = (a, fx, say, o) => Object.assign({ a, fx, who: 'JUNO', say }, o || {});
  const sc = (title, panels, layout) => ({ title, panels, layout: layout || 0 });

  // ------------------------------------------------------------------ the story
  const ACTS = {
    act1: sc('ACT I · THE EMPTY GRAVE', [
      n('t_wide', 'full', 'Three weeks later. Marek Voss keeps the Table\'s books forty floors up.', { lb: 1 }),
      n('k_face', 'ink', 'A dead man has one advantage. Nobody is watching the door for him.'),
      j('e_hood', 'amber', VO.act1, { vo: 'act1' })], 1),
    act2: sc('ACT II · THE NEW MAN', [
      n('e_suit', 'red', 'Cassius Vane. Younger. Cleaner. He folds his jacket before he works.'),
      n('k_city', 'cold', 'He started at my grave and worked forward. He is two days behind me.'),
      j('e_hood', 'amber', VO.act2, { vo: 'act2' })], 2),
    act3: sc('ACT III · THE HEAD OF THE TABLE', [
      n('c_down', 'ink', 'Nine chairs. I have emptied six. The rest have gone to the chairman\'s house to feel safe.', { lb: 1 }),
      n('e_suit', 'red', 'Vane will be standing wherever the chairman is. That is the job. I should know.'),
      j('e_hood', 'amber', VO.act3, { vo: 'act3' })], 1),
  };
  const TABLE = {
    prologue: {
      pre: sc('PROLOGUE · THE BURN', [
        n('c_down', 'ink', 'The Table has nine chairs and one cleaner. For eleven years the cleaner was me.'),
        n('k_hero', 'cold', 'They never used my name. They said: send the Wraith.'),
        Object.assign(j('e_hood', 'amber', 'Counting house on Harrow Street. One man skimming. Routine.'), { who: 'DISPATCH' }),
        n('k_gun', 'red', 'Routine. That was her word. She believed it.')], 0),
      post: sc('BURNED', [
        n('d_water', 'cold', 'I went into the river with two holes in my coat and one in me.', { gain: 1.4 }),
        n('e_line', 'red', 'The Table poured a drink, gave my number to a new man, and closed the file.'),
        j('e_hood', 'amber', 'Your order was signed before you left the car. I pulled it off the board myself.'),
        n('h_back', 'cold', 'Juno walked out of dispatch that night. One voice on one radio. It is all I have. It is enough.')], 1),
    },
    tower: {
      pre: sc('GLASS CEILING', [
        n('k_glass', 'amber', 'Voss works late. The men around him are paid to look inward.'),
        j('t_pad', 'cold', 'Roof insertion. The drive is in his office safe. Voss himself is optional.'),
        n('k_ledge', 'ink', 'The ledger holds every name the Table ever paid. One of them signed for me.')], 0),
      post: sc('GLASS CEILING · AFTER', [
        n('t_guard', 'ink', 'Forty floors below Voss’s office, a red light blinks on the drive in my hand.'),
        j('e_hood', 'amber', 'Kessler signed both cheques at Pier 9. One went to the undertaker. The other went to a man still on his payroll.'),
        n('d_ship', 'cold', 'I know what a funeral costs. The second cheque is exactly one month of my old salary.')], 2),
      radio: { start: 'Roof\'s clear for now. Find your way down.', 'obj:drive': 'Drive\'s yours. Helipad. They know it\'s the only way out.' },
    },
    docks: {
      pre: sc('DEAD FREIGHT', [
        n('d_wide', 'full', 'Pier 9. Every rifle the Table owns has crossed this concrete.', { lb: 1 }),
        j('d_sniper', 'red', 'Marksmen on the long lanes. Their lasers tell you where not to stand.'),
        n('d_door', 'ink', 'Kessler loaded the van for the men who came to Harrow Street. I looked it up.')], 1),
      post: sc('DEAD FREIGHT · AFTER', [
        n('d_door', 'amber', 'Kessler ran his pier like a barracks. He died like a clerk.'),
        j('e_hood', 'amber', 'Found the second cheque on the manifest. Cassius Vane cashed it the morning of your funeral.'),
        n('e_suit', 'red', 'He was on the clock before they lowered the coffin.')], 0),
      radio: { start: 'Marksmen first. Their beams give them away.', 'obj:manifest': 'Manifest\'s in hand. Kessler is pulling men in.', 'obj:kessler': 'Kessler\'s down. The water is your way out.' },
    },
    audit: {
      pre: sc('CLOSING THE BOOKS', [
        n('t_living', 'amber', 'Voss is back at his desk with a new drive and a police chief for a shadow.'),
        j('e_shield', 'ink', 'Orlov runs the Table\'s badges. Two names tonight. Two alarms and they vanish.'),
        n('k_gun', 'red', 'Last time I came for the books. This time I came for the bookkeeper.')], 2),
      post: sc('CLOSING THE BOOKS · AFTER', [
        n('t_paint', 'red', 'Voss talked before the end. Bookkeepers always do the arithmetic.'),
        j('e_hood', 'amber', 'Vane isn\'t paid by wire. He\'s paid by courier. Cash, on the dead metro line.'),
        n('c_street', 'cold', 'Follow the money and you find the man. The last train carries it.')], 0),
      radio: { start: 'Two names. Voss, then Orlov. One alarm is all you get.', 'obj:voss': 'Voss is closed. Orlov heard it. He\'ll come armed.', 'obj:orlov': 'Both names closed. Helipad.' },
    },
    metro: {
      pre: sc('LAST TRAIN', [
        n('c_edge', 'cold', 'The Halsted line closed in \'09. The Table kept a key.'),
        j('e_rifle', 'ink', 'The courier rides the dead line with an escort. Take the case. Leave the rest.'),
        n('k_hero', 'red', 'Vane\'s wages are in that case. I want him to know who is holding them.')], 0),
      post: sc('LAST TRAIN · AFTER', [
        n('c_down', 'ink', 'The case held cash and one photograph. Mine. Taken yesterday.'),
        j('e_suitface', 'red', 'He isn\'t waiting to be found, Wraith. He\'s already looking.'),
        n('h_back', 'cold', 'Good. It saves me the walk.')], 2),
      radio: { start: 'Dead line, live rail. Watch where you step.' },
    },
    club: {
      pre: sc('LAST CALL', [
        n('c_neon', 'red', 'The Meridian. Anton Rusk washes the Table\'s money between the bass drops.'),
        j('e_line', 'ink', 'Private party. Rusk runs at the first loud noise. Keep it quiet until he can\'t.'),
        n('k_gun', 'cold', 'His keycard opens the office safe. He will not need it after.')], 0),
      post: sc('LAST CALL · AFTER', [
        n('t_bed', 'red', 'Rusk\'s books name the pier, the clinic, the casino. The whole body, organ by organ.'),
        j('e_suitface', 'ink', 'Door staff say a man in a grey suit asked for you. An hour before you arrived.'),
        n('h_side', 'cold', 'He left a drink on the bar. Paid for. I did not touch it.')], 2),
      radio: { start: 'Rusk is in the VIP lounge. Blend in while you can.', 'obj:rusk': 'Rusk is down. Office safe. His card opens it.', 'obj:books': 'You have the books. Walk out the front.' },
    },
    burn: {
      pre: sc('SCORCHED LEDGER', [
        n('d_wide', 'full', 'Pier 9 again. The last shipment cleared. Now the pier only moves money.', { lb: 1 }),
        j('d_door', 'red', 'Three charges. Fuel, bay, office. Eighty seconds from the third to the gate.'),
        n('d_tower', 'ink', 'The Table counts everything. Tonight it counts down.')], 1),
      post: sc('SCORCHED LEDGER · AFTER', [
        n('d_wide', 'red', 'Nine years of cash went up in ninety seconds. You could read by it across the bay.', { lb: 1 }),
        j('e_heavy', 'ink', 'Their wounded are going to a private clinic. So is anyone Vane hires.'),
        n('k_face', 'amber', 'An army that cannot be patched up stops volunteering.')], 1),
      radio: { start: 'Fuel store first. Stay off the lit lanes.', 'obj:c1': 'One set. Loading bay next.', 'obj:c2': 'Two. They found the first one. Move.', 'obj:c3': 'Armed. Eighty seconds. The gate. Run.' },
    },
    hospital: {
      pre: sc('DO NO HARM', [
        n('t_corr', 'cold', 'A private clinic with no sign on the door and a waiting list of gunmen.'),
        j('e_shield', 'ink', 'They call him the Surgeon. He has kept the Table\'s soldiers standing for ten years.'),
        n('k_gun', 'red', 'First, do no harm. He broke that one long before I did.')], 0),
      post: sc('DO NO HARM · AFTER', [
        n('t_bed', 'red', 'The Surgeon kept records. Blood types, calibres, who paid.'),
        j('e_hood', 'amber', 'Every bill was settled from one account. The casino. That\'s their bank.'),
        n('c_street', 'amber', 'Then the bank is where I make a withdrawal.')], 2),
      radio: { start: 'Patients are not targets. The Surgeon is.' },
    },
    casino: {
      pre: sc('HOUSE EDGE', [
        n('c_neon', 'amber', 'Nobody wins here. The Table only lets some people lose slower.'),
        j('e_line', 'ink', 'The vault is under the floor. Cameras on every table. Vane\'s people on the door.'),
        n('h_side', 'red', 'The house always has the edge. I brought my own.')], 2),
      post: sc('HOUSE EDGE · AFTER', [
        n('k_glass', 'amber', 'The vault was half empty. The rest left by car an hour before I came.'),
        { a: 'e_suit', fx: 'red', who: 'A CARD ON THE VAULT FLOOR', say: 'You are thorough. I was told you would be. See you at the house. C.V.', tone: 'vane' },
        j('e_hood', 'amber', 'The chairman is pulling everything to Cap Sauvage. Money, judges, Vane.')], 0),
      radio: { start: 'Cameras on every table. The dark is behind the machines.' },
    },
    villa: {
      pre: sc('HOUSE OF GLASS', [
        n('t_glass', 'cold', 'Cap Sauvage. Glass walls, a private response team, one wire to the city.'),
        j('e_rifle', 'ink', 'Cut the alarm line first. Then the vault. Then the Broker. In that order.'),
        n('k_hero', 'ink', 'The Broker buys the Table its judges. Tonight nobody is for sale.')], 0),
      post: sc('HOUSE OF GLASS · AFTER', [
        n('t_living', 'ink', 'The Broker died in the chairman\'s house. The chairman was not in it.'),
        j('d_ship', 'cold', 'A yacht just left the marina. Two passengers. One of them folds his jacket.'),
        n('k_face', 'red', 'Eleven years I cleaned for that man. He can spare me one more hour.')], 1),
      radio: { start: 'Gatehouse first. Nothing else until that line is cut.', 'obj:line': 'Line\'s dead. The house is deaf.', 'obj:vault': 'Bonds are yours. The Broker is in the east bedroom.', 'obj:broker': 'He\'s done. Cliff path, north-west.' },
    },
    yacht: {
      pre: sc('DEEP WATER', [
        n('d_ship', 'cold', 'Forty metres, no flag, running without lights.'),
        { a: 'e_suitface', fx: 'red', who: 'VANE', say: 'Come aboard, old man. I kept your chair warm.', tone: 'vane' },
        j('d_water', 'cold', 'No backup on the water. If you go in, you swim home.', { gain: 1.4 }),
        n('k_gun', 'red', 'I have been in this river before.')], 0),
      post: sc('DEEP WATER · AFTER', [
        n('d_water', 'red', 'Vane was good. Fast hands, clean work. He would have had a long career.'),
        n('e_suitface', 'ink', 'The chairman offered me my chair back. I answered in the usual way.'),
        j('e_hood', 'amber', 'It isn\'t finished. What\'s left of them knows where the safehouse is.')], 2),
      radio: { start: 'No backup on the water. Vane is aboard. So is the chairman.' },
    },
    grid: {
      pre: sc('COLD ROW', [
        n('grid_gate', 'cold', 'At the ring road the streetlights stop. Through the fence, Halden Vault is bright as a hospital.'),
        j('grid_bench', 'amber', 'The client wants a listening tap on rack C-14. The access token is upstairs in Network Operations.'),
        n('grid_aisle', 'ink', 'I can hear the fans from here. Somewhere in all that noise is a conversation worth buying.')], 0),
      post: sc('COLD ROW · OPEN LINE', [
        n('grid_bench', 'cold', 'In the car, Juno sets a cheap radio on the dash. One green number moves. Then another.'),
        j('grid_aisle', 'amber', 'That’s C-14. First packet came through before you cleared the building.'),
        n('grid_gate', 'ink', 'She writes down the time and turns the dial to a station that plays music.')], 1),
    },
    raid: {
      pre: sc('LOCKDOWN', [
        n('d_door', 'red', 'The safehouse was Pier 9 all along. The one place they had already burned.'),
        j('e_line', 'ink', 'Six cars. Everyone the Table has left. They have chained the doors from outside.'),
        n('k_hero', 'cold', 'They think they have locked me in with them. They have it backwards.')], 2),
      post: sc('PIER 9 · DAYBREAK', [
        n('d_wide', 'cold', 'By morning the pier was quiet. Nine empty chairs. A tenth place set for breakfast.', { lb: 1, gain: 1.3 }),
        j('e_hood', 'amber', 'The Table made one last payment. A charity auction at the Aldermoor. Lot nineteen.'),
        n('c_down', 'cold', 'Inside the envelope, two tickets. One is in the name they carved on my stone.'),
        n('k_face', 'ink', 'I put on my good suit.')], 3),
      radio: { start: 'They\'re at the doors. Hold the bay. Make them come to you.', 'obj:waves': 'That was the last of them. Go to the water.' },
    },
  };
  const ORDER = ['tower', 'docks', 'audit', 'metro', 'club', 'burn', 'hospital', 'casino', 'villa', 'yacht', 'raid'];
  const ACT_OF = { tower: 'act1', club: 'act2', villa: 'act3' };
  const NAMES = { metro: 'LAST TRAIN', hospital: 'DO NO HARM', casino: 'HOUSE EDGE', yacht: 'DEEP WATER' };
  S.table = TABLE; S.acts = ACTS; S.lines = VO;

  // ------------------------------------------------------------------ reading a mission's own story field
  // panel: 'narration' | ['WHO', 'line'] | { cap|caption|text, who, say|line, a|art (crop name) | img + x,y,z, fx, vo, lb }
  const SCEN = { c_gala: ['gala_hall','gala_globe','gala_gallery'], c_grid: ['grid_gate','grid_aisle','grid_bench'], c_tenement: ['ten_court','ten_window','ten_stairs'], c_docks: ['d_wide', 'd_tower', 'd_ship', 'd_water', 'd_door'], c_tower: ['t_corr', 't_glass', 't_living', 't_paint', 't_pad'], x: ['c_down', 'k_glass', 'c_edge', 'k_city', 'c_street'] }, SFX = ['cold', 'ink', 'red', 'cold', 'ink', 'amber'], HERO = [['k_face', 'ink'], ['h_side', 'cold'], ['k_hero', 'ink'], ['h_back', 'cold']];
  function normScene(s, title, hint) {
    if (!s) return null; const arr = Array.isArray(s) ? s : s.panels; if (!arr || !arr.length) return null;
    const scen = SCEN[hint] || SCEN.x; let seed = 0; for (const ch of String(title)) seed += ch.charCodeAt(0); let jn = 0, hn = 0, sn = seed;
    const panels = arr.map(p => {
      let o; if (typeof p === 'string') o = { cap: p }; else if (Array.isArray(p)) o = p.length > 1 ? { who: p[0], say: p[1] } : { cap: p[0] }; else o = Object.assign({}, p);
      if (o.cap == null) o.cap = o.caption != null ? o.caption : (!o.who && o.text != null ? o.text : undefined);
      if (o.say == null) o.say = o.line != null ? o.line : (o.who && o.text != null ? o.text : undefined);
      if (o.a == null && o.art != null) o.a = o.art;
      if (o.a == null && !o.img) {
        let pick;
        if (o.who && /juno/i.test(o.who) && !jn++) pick = ['e_hood', 'amber'];
        else if (o.who && /wraith/i.test(o.who)) pick = HERO[hn++ % HERO.length];
        else if (o.who && /vane/i.test(o.who)) pick = [hn++ % 2 ? 'e_suit' : 'e_suitface', 'red'];
        else { pick = [scen[sn % scen.length], SFX[sn % SFX.length]]; sn++; }
        o.a = pick[0]; if (!o.fx) o.fx = pick[1];
      }
      if (!o.fx) o.fx = 'ink'; if (o.who && /vane/i.test(o.who) && !o.tone) o.tone = 'vane';
      return o;
    });
    return { title: (!Array.isArray(s) && s.title) || title, layout: (!Array.isArray(s) && s.layout != null) ? s.layout : seed, panels };
  }
  // radio: { start: 'text' | ['WHO','text'] | {who,text,vo} , 'obj:<id>': ... }  or  [ {on|at|when, who, text, vo} | ['on','text'] | ['on','WHO','text'] ]
  function normLine(v) { if (v == null) return null; if (typeof v === 'string') { if (v[0] === '@' && VO[v.slice(1)]) return { who: 'JUNO', text: VO[v.slice(1)], vo: voId(v.slice(1)) }; return { who: 'JUNO', text: v }; } if (Array.isArray(v)) return v.length > 1 ? { who: v[0], text: v[1], vo: v[2] } : { who: 'JUNO', text: v[0] }; return { who: v.who || v.speaker || 'JUNO', text: v.text || v.line || '', vo: v.vo }; }
  function normRadio(r) { const m = {}; if (!r) return m; if (Array.isArray(r)) { for (const q of r) { if (Array.isArray(q)) { if (q.length >= 3) m[q[0]] = normLine([q[1], q[2], q[3]]); else if (q.length === 2) m[q[0]] = normLine(q[1]); } else if (q) { const k = q.on || q.at || q.when || q.trigger; if (k) m[k] = normLine(q); } } } else for (const k in r) m[k] = normLine(r[k]); return m; }
  S.scene = (kind, id) => { const m = HP.missions[id]; if (kind === 'act') return ACTS[id] || null; const own = m && m.story && normScene(m.story[kind], (m.name || id.toUpperCase()) + (kind === 'post' ? ' · AFTER' : ''), m.art); return own || (TABLE[id] && TABLE[id][kind]) || null; };
  S.line = (m, key) => { const own = m && m.story ? normRadio(m.story.radio) : {}; if (own[key]) return own[key]; const t = TABLE[m.id] && TABLE[m.id].radio ? TABLE[m.id].radio[key] : null; if (t) return normLine(t); return GENERIC[key] ? normLine(GENERIC[key]) : null; };

  // ------------------------------------------------------------------ cutscene screen: a comic page that fills one panel per tap
  document.head.appendChild(el('style', null, `
  #cs{position:fixed;inset:0;z-index:12;display:none;background:#07080b;color:#e9edf2;touch-action:none;cursor:pointer;overflow:hidden}
  #cs.on{display:grid;grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:minmax(0,1fr) auto;gap:6px 8px;padding:max(4px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(4px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));box-sizing:border-box}
  #cs::before{content:"";position:absolute;inset:0;background:radial-gradient(rgba(255,255,255,.045) 1px,transparent 1.3px) 0 0/5px 5px;pointer-events:none}
  #cs-bar{grid-area:1/1;align-self:center;color:#ffcf70;font-size:clamp(11px,1.7vw,15px);font-weight:750;letter-spacing:.08em;line-height:1.25}
  #cs-bar i{display:inline-block;white-space:nowrap;font-style:normal;color:#b3bfca;margin-left:8px;font-size:11px;font-variant-numeric:tabular-nums}
  #cs-btns{grid-area:1/2;align-self:center;display:flex;gap:4px;z-index:1}
  #cs-btns button{padding:4px 9px;min-height:40px;font-size:11px;background:#11181e}
  #cs-page{position:relative;grid-area:2/1/3/-1;min-height:0;min-width:0;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:repeat(6,minmax(0,1fr));gap:7px}
  .cs-p{position:relative;overflow:hidden;background:#000;border:2px solid #e8e2d2;box-shadow:0 0 0 2px #000,5px 6px 0 rgba(0,0,0,.7);opacity:0;transform:translateY(10px) scale(.98);transition:opacity .5s ease,transform .5s cubic-bezier(.2,.8,.2,1);min-width:0;min-height:0}
  .cs-p.on{opacity:1;transform:none}
  .cs-p.wait{border-color:rgba(232,226,210,.13);box-shadow:none;opacity:1;transform:none;background:transparent}.cs-p.wait>*{visibility:hidden}.cs-p.wait::after{display:none}
  .cs-a{position:absolute;background-size:100% 100%;background-repeat:no-repeat;will-change:transform;animation:cs-pan 16s ease-in-out infinite alternate}
  .cs-p:nth-child(even) .cs-a{animation-name:cs-pan2}
  @keyframes cs-pan{from{transform:scale(1.07) translate(-2%,-1%)}to{transform:scale(1.13) translate(2%,1%)}}
  @keyframes cs-pan2{from{transform:scale(1.13) translate(2%,-1.4%)}to{transform:scale(1.07) translate(-2%,1.4%)}}
  .cs-t{position:absolute;inset:0;mix-blend-mode:multiply;pointer-events:none}
  .cs-p.ink .cs-t{background:#d5dbe6}.cs-p.red .cs-t{background:#e8262e}.cs-p.amber .cs-t{background:#f2a53c}.cs-p.cold .cs-t{background:#58a8ee}.cs-p.green .cs-t{background:#4be07a}.cs-p.full .cs-t{display:none}
  .cs-p::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,transparent 48%,rgba(0,0,0,.62) 100%),radial-gradient(rgba(0,0,0,.42) 1px,transparent 1.5px) 0 0/4px 4px}
  .cs-lb{position:absolute;left:0;right:0;height:13%;background:#000;z-index:1}.cs-lb.b{bottom:0}.cs-lb.t{top:0}
  .cs-cap{position:absolute;left:7px;top:7px;max-width:min(84%,330px);z-index:2;background:#efe6c6;color:#12110d;font:700 9.6px/1.36 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.045em;text-transform:uppercase;padding:5px 8px 5px;box-shadow:3px 3px 0 #000;border:1px solid #12110d}
  .cs-p.cb .cs-cap{top:auto;bottom:7px}
  .cs-say{position:absolute;right:7px;bottom:7px;max-width:min(86%,340px);z-index:2;background:rgba(6,8,11,.93);color:#f3f3ee;font:500 11.5px/1.36 system-ui,-apple-system,"Segoe UI",sans-serif;padding:5px 9px 6px;border:1.5px solid #ffcf70;box-shadow:3px 3px 0 #000;text-align:left}
  .cs-say b{display:block;font-size:8.5px;letter-spacing:.3em;color:#ffcf70;margin-bottom:1px}
  .cs-say.vane{border-color:#ff5a50}.cs-say.vane b{color:#ff5a50}
  .cs-say::before{content:"";position:absolute;left:14px;top:-7px;border:6px solid transparent;border-bottom-color:#ffcf70;border-top:0}.cs-say.vane::before{border-bottom-color:#ff5a50}
  #cs .cs-cap{font:650 clamp(12px,1.5vw,15px)/1.32 system-ui,sans-serif;text-transform:none;letter-spacing:0;max-width:min(92%,36ch)}
  #cs .cs-say{font-size:clamp(12px,1.55vw,15px);line-height:1.35;max-width:min(92%,38ch)}
  #cs .cs-say b{font-size:10px;letter-spacing:.12em}
  #cs-hint{grid-area:3/1/4/-1;justify-self:end;z-index:1;min-height:40px;min-width:116px;background:#d2b273;color:#11171c;border-color:#d2b273;padding:6px 16px}
  #cs-spoken{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  #cs button:focus-visible,.st-group summary:focus-visible,.st-link:focus-visible{outline:2px solid #fff;outline-offset:1px}
  @media(orientation:portrait){
    #cs{touch-action:pan-y}
    #cs-page{display:flex;flex-direction:column;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;scroll-padding:2px}
    #cs-page .cs-p{flex:0 0 clamp(230px,42vh,420px);width:100%}
    #cs-page .cs-p.wait{visibility:hidden}
    #cs-page .cs-say{font-size:13px;line-height:1.4}
    #cs-page .cs-cap{font-size:11px}
  }
  @media(prefers-reduced-motion:reduce){
    .cs-a,.cs-p:nth-child(even) .cs-a,#cs-hint{animation:none}
    .cs-p{transition:none;transform:none}
  }
  #scr-story.on{display:flex;overflow:hidden}
  #scr-story .ox-top{flex:none}
  #st-body{overflow:auto;min-height:0;padding:2px 3px 12px;overscroll-behavior:contain}
  .st-group{padding:0 12px;border:1px solid #38434b;background:#10161b;margin:0 0 8px}
  .st-group summary{cursor:pointer;text-align:left;min-height:44px;padding:12px 0;color:#f2e8d2;font-weight:700;font-size:14px}
  .st-count{float:right;font:500 12px/20px system-ui;color:#acbcc8}
  .st-row{display:grid;grid-template-columns:minmax(90px,1fr) auto;align-items:center;gap:4px 10px;padding:5px 0;border-top:1px solid #30393e;text-align:left}
  .st-name{color:#dde5e9;font-size:13px;letter-spacing:.035em}.st-actions{display:flex;gap:4px;align-items:center}
  .st-actions .st-link{min-height:40px;min-width:56px;padding:4px 9px;font-size:11px;letter-spacing:.03em;color:#e2d4b2}
  .st-pending{font:12px/1.4 system-ui;color:#a5b1ba}
  @media(max-width:480px){.st-group{padding:0 7px}.st-row{grid-template-columns:1fr}.st-count{font-size:11px}.st-actions{flex-wrap:wrap}}
  `));
  const csEl = el('div', { id: 'cs', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cs-title' }, '<div id="cs-bar"><span id="cs-title"></span><i id="cs-n"></i></div><div id="cs-btns"><button id="cs-alt" style="display:none"></button><button id="cs-skip">Skip</button></div><div id="cs-page"></div><span id="cs-spoken" role="status" aria-live="polite"></span><button type="button" id="cs-hint">Next panel</button>');
  document.body.insertBefore(csEl, $('rot'));
  // grid areas per panel count: [col from, col to, row from, row to], several pages to choose from
  const LAY = {
    1: [[[1, 12, 1, 6]]],
    2: [[[1, 7, 1, 6], [8, 12, 1, 6]]],
    3: [[[1, 7, 1, 6], [8, 12, 1, 3], [8, 12, 4, 6]], [[1, 12, 1, 3], [1, 5, 4, 6], [6, 12, 4, 6]], [[1, 4, 1, 6], [5, 12, 1, 3], [5, 12, 4, 6]]],
    4: [[[1, 5, 1, 4], [6, 12, 1, 3], [1, 5, 5, 6], [6, 12, 4, 6]], [[1, 7, 1, 3], [8, 12, 1, 3], [1, 4, 4, 6], [5, 12, 4, 6]], [[1, 4, 1, 3], [5, 12, 1, 3], [1, 8, 4, 6], [9, 12, 4, 6]], [[1, 12, 1, 2], [1, 4, 3, 6], [5, 8, 3, 6], [9, 12, 3, 6]]],
    5: [[[1, 8, 1, 3], [9, 12, 1, 3], [1, 4, 4, 6], [5, 8, 4, 6], [9, 12, 4, 6]]],
    6: [[[1, 4, 1, 3], [5, 8, 1, 3], [9, 12, 1, 3], [1, 5, 4, 6], [6, 9, 4, 6], [10, 12, 4, 6]]],
  };
  const CS = S.cs = { open: false, q: [], si: 0, pi: -1, done: null, tRev: 0, src: null };
  function crop(pe, P) {
    const a = pe.firstChild, w = pe.clientWidth, h = pe.clientHeight; let img, fx, fy, z;
    if (P.a && ART[P.a]) [img, fx, fy, z] = ART[P.a]; else { img = P.img || 'c_keyart'; fx = P.x == null ? .5 : P.x; fy = P.y == null ? .5 : P.y; z = P.z || 1; }
    const d = IMG[img] || [1280, 853], k = Math.max(w / d[0], h / d[1]) * z, W = d[0] * k, H = d[1] * k;
    a.style.width = W + 'px'; a.style.height = H + 'px'; a.style.left = HP.clamp(w / 2 - fx * W, w - W, 0) + 'px'; a.style.top = HP.clamp(h / 2 - fy * H, h - H, 0) + 'px';
    a.style.backgroundImage = 'url(assets/img/' + img + '.jpg)'; const f = FX[P.fx] || FX.ink, gn = (d[2] || 1) * (P.gain || 1);
    a.style.filter = (f[0] ? 'grayscale(1) ' : 'saturate(1.15) ') + 'brightness(' + (f[1] * gn).toFixed(2) + ') contrast(' + f[2] + ')';
  }
  function build() {
    const s = CS.q[CS.si], pg = $('cs-page'), nP = Math.min(6, s.panels.length), opts = LAY[nP], lay = opts[(s.layout || 0) % opts.length]; pg.innerHTML = '';
    $('cs-title').textContent = s.title || '';
    s.panels.slice(0, 6).forEach((P, i) => {
      const g = lay[i], tall = g[3] - g[2] >= 3, pe = el('div', { class: 'cs-p wait ' + (P.fx || 'ink') + (!P.say && (P.cb || (i % 2 && tall)) ? ' cb' : '') });
      pe.setAttribute('aria-hidden', 'true'); pe.style.gridArea = g[2] + ' / ' + g[0] + ' / ' + (g[3] + 1) + ' / ' + (g[1] + 1);
      let h = '<div class="cs-a"></div><div class="cs-t"></div>'; if (P.lb) h += '<div class="cs-lb t"></div><div class="cs-lb b"></div>';
      if (P.cap) h += '<div class="cs-cap">' + esc(P.cap) + '</div>'; if (P.say) h += '<div class="cs-say' + (P.tone ? ' ' + P.tone : '') + '">' + (P.who ? '<b>' + esc(P.who) + '</b>' : '') + esc(P.say) + '</div>';
      pe.innerHTML = h; pg.appendChild(pe);
    });
    [...pg.children].forEach((pe, i) => crop(pe, s.panels[i]));
    CS.pi = -1; reveal();
  }
  function reveal() {
    const s = CS.q[CS.si], pg = $('cs-page'); CS.pi++; const pe = pg.children[CS.pi], P = s.panels[CS.pi]; if (!pe) return;
    pe.removeAttribute('aria-hidden'); pe.classList.remove('wait'); void pe.offsetWidth; pe.classList.add('on'); CS.tRev = performance.now();
    if (matchMedia('(orientation:portrait)').matches) pe.scrollIntoView({ block: 'nearest' });
    const total = CS.q.reduce((a, q) => a + Math.min(6, q.panels.length), 0), at = CS.q.slice(0, CS.si).reduce((a, q) => a + Math.min(6, q.panels.length), 0) + CS.pi + 1; $('cs-n').textContent = at + ' / ' + total;
    $('cs-spoken').textContent = [P.cap, P.who, P.say].filter(Boolean).join(' ');
    $('cs-hint').textContent = CS.pi < s.panels.length - 1 ? 'Next panel' : CS.si < CS.q.length - 1 ? 'Next scene' : 'Continue';
    try { AU.init(); if (P.vo) AU.play(VO[P.vo] ? voId(P.vo) : P.vo, null, null, 1); else AU.play('ui', null, null, .35, .7); } catch (e) { }
  }
  CS.advance = () => { if (!CS.open || performance.now() - CS.tRev < 260) return; const s = CS.q[CS.si]; if (CS.pi < Math.min(6, s.panels.length) - 1) reveal(); else if (CS.si < CS.q.length - 1) { CS.si++; build(); } else CS.finish(); };
  CS.all = () => { while (CS.pi < Math.min(6, CS.q[CS.si].panels.length) - 1) reveal(); };
  CS.close = () => { CS.open = false; csEl.classList.remove('on'); $('cs-page').innerHTML = ''; if (CS.src?.isConnected) CS.src.focus({ preventScroll: true }); CS.src = null; };
  CS.finish = () => { if (!CS.open) return; const d = CS.done; CS.done = null; CS.close(); if (d) d(); };
  CS.play = (scenes, done, opt) => {
    scenes = (scenes || []).filter(q => q && q.panels && q.panels.length); if (!scenes.length) { if (done) done(); return; }
    CS.src = document.activeElement;
    CS.q = scenes.flatMap(scene => {
      const pages = [];
      for (let i = 0; i < scene.panels.length; i += 6) pages.push({ ...scene, panels: scene.panels.slice(i, i + 6) });
      return pages;
    }); CS.si = 0; CS.done = done || null; CS.open = true; csEl.classList.add('on');
    const alt = $('cs-alt'); CS.alt = opt && opt.alt; alt.style.display = CS.alt ? '' : 'none'; if (CS.alt) alt.textContent = CS.alt.label;
    build(); $('cs-hint').focus({ preventScroll: true });
  };
  csEl.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && b.id === 'cs-skip') { e.stopPropagation(); CS.finish(); return; }
    if (b && b.id === 'cs-alt') { e.stopPropagation(); const f = CS.alt && CS.alt.fn; CS.done = null; CS.close(); if (f) f(); return; }
    CS.advance();
  });
  addEventListener('keydown', e => {
    if (!CS.open) return;
    if (e.key === 'Tab') {
      const buttons = [...csEl.querySelectorAll('button')].filter(b => b.offsetWidth);
      const next = (buttons.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      e.preventDefault(); e.stopPropagation(); buttons[next].focus();
    } else if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation(); CS.finish();
    } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (e.key !== 'ArrowRight' && csEl.contains(document.activeElement) && document.activeElement.matches('button')) document.activeElement.click();
      else CS.advance();
    }
  }, true);
  addEventListener('resize', () => { if (CS.open) [...$('cs-page').children].forEach((pe, i) => crop(pe, CS.q[CS.si].panels[i])); });

  // ------------------------------------------------------------------ what has been seen, what is owed
  const seen = k => !!ST().seen[k], mark = k => { ST().seen[k] = 1; };
  function pendingPre(m) { const q = [], a = ACT_OF[m.id]; if (a && !seen('act:' + a)) { q.push(ACTS[a]); mark('act:' + a); } if (!seen('pre:' + m.id)) { const s = S.scene('pre', m.id); if (s) { q.push(s); mark('pre:' + m.id); } } if (q.length) HP.saveProfile(); return q; }
  const fresh = () => ![...Object.keys(HP.profile.cleared || {}), ...Object.keys(HP.profile.best || {})].some(id => !id.startsWith('ns_'));
  { const P = HP.profile, st = ST(); if (!st.pro && !fresh()) st.pro = 1; if (P.mission === 'prologue') P.mission = 'tower'; }
  const needPrologue = () => !ST().pro && !!HP.missions.prologue && fresh();
  S.needsIntro = needPrologue;

  // ------------------------------------------------------------------ Story list: a title button and a safehouse tab
  const nameOf = id => (HP.missions[id] && HP.missions[id].name) || NAMES[id] || id.toUpperCase();
  function listHTML() {
    const cleared = HP.profile.cleared || {};
    const link = (key, label, name) => `<button type="button" class="st-link" data-story="${key}" aria-label="${esc(name + ' · ' + label)}">${label}</button>`;
    const group = (label, ids, act) => {
      let available = 0, total = 0;
      const rows = [];
      const row = (title, content) => `<div class="st-row"><span class="st-name">${esc(title)}</span><span class="st-actions">${content}</span></div>`;
      if (act) {
        const unlocked = seen('act:' + act) || ids.some(id => cleared[id] || seen('pre:' + id));
        total++; if (unlocked) available++;
        rows.push(row('Act opening', unlocked ? link('act:' + act, 'Read', label) : '<span class="st-pending">Start this act</span>'));
      }
      for (const id of ids) {
        const mission = HP.missions[id];
        if (!mission) continue;
        const buttons = [];
        const pro = id === 'prologue';
        if (pro) buttons.push(link('play:prologue', ST().pro ? 'Replay tutorial' : 'Play tutorial', 'The Burn'));
        for (const kind of ['pre', 'post']) {
          if (!S.scene(kind, id)) continue;
          total++;
          if (!(seen(kind + ':' + id) || cleared[id] || (pro && ST().pro))) continue;
          available++;
          buttons.push(link(kind + ':' + id, kind === 'pre' ? 'Opening' : 'Aftermath', nameOf(id)));
        }
        rows.push(row(pro ? 'The Burn' : nameOf(id), buttons.join('') || '<span class="st-pending">Play contract to unlock</span>'));
      }
      const expanded = ids.includes(HP.profile.mission || 'tower') || (ids.includes('prologue') && !ST().pro);
      return `<details class="st-group"${expanded ? ' open' : ''}><summary>${esc(label)}<span class="st-count">${available} / ${total} scenes</span></summary>${rows.join('')}</details>`;
    };
    const acts = [['act1', 0, 4], ['act2', 4, 8], ['act3', 8, 11]];
    let h = group('Prologue', ['prologue']);
    for (const [act, start, end] of acts) h += group(ACTS[act].title, ORDER.slice(start, end), act);
    const aftermath = ['gala','grid','tenement'].filter(id => HP.missions[id]);
    if (aftermath.length) h += group('Aftermath', aftermath);
    const sides = HP.CAMPAIGN.filter(id => !ORDER.includes(id) && !aftermath.includes(id) && (S.scene('pre', id) || S.scene('post', id)));
    if (sides.length) h += group('Side contracts', sides);
    const night = HP.nightShift?.chapters.flat().filter(id => cleared[id] || seen('pre:' + id));
    if (night?.length) h += group('Night Shift', night);
    if (HP.afterHours && cleared.tower) h += group('After Hours', HP.afterHours.ids);
    return h;
  }
  { const d = el('div', { id: 'scr-story', class: 'screen scr-x' }, '<div class="ox-top"><div><h2>Story archive</h2></div><button class="primary" data-go="storyback">Done</button></div><div id="st-body"></div>'); document.body.insertBefore(d, $('rot'));
    const ps = document.querySelector('#scr-pause .row'); if (ps) ps.appendChild(el('button', { 'data-go': 'skiptut', id: 'ps-skiptut', style: 'display:none' }, 'Skip tutorial'));
    if (HP.addSfTab) HP.addSfTab('story', 'Story', { html: listHTML }); }
  let listFrom = 'title';
  document.body.addEventListener('click', e => {
    const c = e.target.closest('[data-story]'); if (!c || !c.dataset.story) return; const [kind, id] = c.dataset.story.split(':'); try { AU.init(); AU.play('ui'); } catch (er) { }
    if (kind === 'play') { startPrologue(true); return; }
    CS.play([S.scene(kind, id)], null);
  });

  // ------------------------------------------------------------------ radio: one line at a time, queued, with a gap
  const RQ = { q: [], next: 0 };
  S.say = (line, front, cue) => { line = normLine(line); if (!line || !line.text) return; line.cue=cue; line.t = performance.now(); if (front) RQ.q.unshift(line); else RQ.q.push(line); if (RQ.q.length > 3) RQ.q.splice(front ? 3 : 0, 1); };
  function pump() {
    if (!RQ.q.length) return; const now = performance.now(); if (now < RQ.next || (U.ban && U.ban.t < 1.2) || G.time < 1) return;
    const l = RQ.q.shift();
    if (l.cue==='obj:drive' && G.obj.slip?.done || l.cue==='obj:manifest' && G.obj.kessler?.done) return;
    if (now - l.t > 14000 && !l.keep) return;
    const buf = l.vo && AU.buf && AU.buf[l.vo] && AU.buf[l.vo][0], dur = buf ? buf.duration : Math.max(2.4, l.text.length * .06);
    HP.sub(l.who, l.text, dur + .7); if (buf) AU.play(l.vo, null, null, 1); else AU.play('radio', null, null, .5);
    RQ.next = now + (dur + S.gap) * 1000; S.last = l; (S.log = S.log || []).push(l.text);
  }
  function fire(key, front) { const R0 = G.rad; if (!R0 || R0.fired[key]) return false; const l = S.line(G.mission, key); if (!l) return false; R0.fired[key] = 1; S.say(l, front, key); return true; }
  function radioTick() {
    const m = G.mission, p = G.player, R0 = G.rad; if (!R0 || G.done) return;
    if (G.obj.drive?.done || G.obj.manifest?.done) R0.fired.start=1;
    if (!R0.fired.start && G.time > (m.id === 'tower' ? 9 : 3.6)) fire('start');
    for (const o of m.objectives) { if (!G.obj[o.id].done || R0.seen[o.id]) continue; R0.seen[o.id] = 1; if (o.kind === 'zone') continue; const nx = G.objective(), ex = nx && nx.kind === 'zone'; if (fire('obj:' + o.id)) { if (ex && S.line(m, 'exfil') && S.line(m, 'exfil').text !== VO.exfil) fire('exfil'); continue; } if (ex) fire('exfil'); else fire('obj'); }
    if (!G.raid) { if (G.alarm.on) { if (fire('alarm')) R0.fired.combat = 1; } else if (G.alert === 3 && G.time > 2) fire('combat'); }
    if (!p.dead && p.hp > 0 && p.hp < p.maxHp * .3) fire('low', true);
  }

  // ------------------------------------------------------------------ the prologue: one lesson at a time
  const Tut = S.tut = { on: false, i: 0, S: null, tip: '', over: false, said: {}, replay: false, prev: null };
  // A replay may be launched while another contract has a resumable checkpoint.
  const save = HP.save;
  HP.save = function (key, value) {
    if (Tut.replay && key === 'resume') return;
    if (Tut.replay && key === 'profile' && value?.mission === 'prologue') {
      return save.call(this, key, { ...value, mission: Tut.prev || 'tower' });
    }
    return save.apply(this, arguments);
  };
  const api = { tip: t => { Tut.tip = t; }, say: k => S.say({ who: 'JUNO', text: VO[k], vo: voId(k), keep: 1 }) };
  const tsay = (k) => { if (Tut.said[k]) return; Tut.said[k] = 1; S.say({ who: k === 'p10' || k === 'p11' ? 'JUNO' : 'DISPATCH', text: VO[k], vo: voId(k), keep: 1 }); };
  const cpOf = () => { const t = G.mission.tutorial; return Tut.over ? t.endCp : t.steps[Tut.i].cp; };
  function enter(i) {
    const st = G.mission.tutorial.steps[i], o = G.mission.objectives[0]; Tut.S = { t: 0 }; o.text = st.obj; if (st.at) { o.x = (st.at[0] + .5) * T; o.y = (st.at[1] + .5) * T; } Tut.tip = st.tip || '';
    if (Tut.short && i === 2) {
      Object.assign(o,{x:9.5*T,y:6.5*T,text:'Read the time card by the crates'});
      Tut.tip = HP.input.desktop ? 'Press E beside the time card.' : 'Tap READ beside the time card.';
      return;
    }
    if (st.enter) st.enter(Tut.S, api); if (st.line) tsay(st.line);
  }
  function next() { const t = G.mission.tutorial; Tut.i++; if (Tut.i >= t.steps.length) { Tut.over = true; G.obj.tut.done = true; Tut.tip = t.endTip || ''; tsay('p11'); return; } enter(Tut.i); }
  Tut.begin = () => {
    const t = G.mission.tutorial; Tut.short = !Tut.replay && !ST().pro && G.mission.id === 'prologue'; Tut.on = true; Tut.i = -1; Tut.over = false; Tut.said = {}; Tut.hp = G.player.hp; if (G.dir) G.dir.seen.tut = 1; G.hides = (t.hides || []).map(h => Object.assign({}, h));
    U.tip = null; next();
  };
  Tut.fail = (why, died) => {
    const p = G.player, c = cpOf(), st = G.mission.tutorial.steps[Tut.i];
    G.enemies = G.enemies.filter(e => !(e.tut && !e.dead)); G.bullets.length = 0; if (G.nades) G.nades.length = 0; G.lkp = null; G.cautionT = 0; G.tokens = 0;
    if (p.hidden) p.hidden = null; if (p.leaveCover) p.leaveCover(); if (p.focusOn && p.endFocus) p.endFocus(true);
    p.dead = false; p.state = 'normal'; p.stance = 'stand'; p.hp = p.maxHp; p.lastStand = 0; p.invuln = 1.5; p.vx = p.vy = 0; p.x = (c[0] + .5) * T; p.y = (c[1] + .5) * T; p.ang = c[2] || 0; p.reloadT = 0; if (p.w && p.w.ammo < 4) p.w.ammo = p.w.mag; Tut.hp = p.hp;
    HP.render.cam.x = p.x; HP.render.cam.y = p.y; F.timeScale = 1;
    U.banner(why || 'AGAIN', 'From the last step', '#ffcf70', 1.8); if (died) S.say({ who: Tut.i >= 11 ? 'JUNO' : 'DISPATCH', text: VO.again, vo: voId('again') }, true);
    if (!Tut.over && st) enter(Tut.i);
  };
  function tutTick(dt) {
    if (!Tut.on || G.done) return; const p = G.player;
    if (Tut.tip) {
      const step = G.mission.tutorial.steps[Tut.i];
      U.tip = HP.input.desktop
        ? (step?.pcTip && Tut.tip === step.tip ? step.pcTip : Tut.tip)
        : Tut.tip.replace(/\s*\([^)]*\)/g, '');
      U.tipT = 4;
    }
    // hard to fail: he takes less than half of what lands
    if (!G.mission.roomPractice && p.hp < Tut.hp) p.hp = Tut.hp - (Tut.hp - p.hp) * .4; Tut.hp = p.hp;
    if (Tut.over) return; const st = G.mission.tutorial.steps[Tut.i]; Tut.S.t += dt;
    if (Tut.short && Tut.i === 2) {
      const card = G.mission.objectives[0];
      if (HP.dist(p.x,p.y,card.x,card.y)<85) {
        p.ctx={kind:'timecard',label:'READ',sub:'Time card'};
        if (HP.input.pressed.action) Tut.finish(false);
      }
      return;
    }
    const r = st.tick(Tut.S, api, dt); if (r === 'reset') { Tut.fail(st.fail); return; }
    if (r) { F.text(p.x, p.y - 48, 'GOOD', '#7fe0a0', p.level); AU.play('ui', null, null, .7, 1.4); next(); }
  }
  function startPrologue(replay) {
    if (!HP.missions.prologue) return; Tut.replay = !!replay; if (HP.profile.mission !== 'prologue') Tut.prev = HP.profile.mission || 'tower';
    const run = () => { CS.close(); HP.profile.mission = 'prologue'; HP.go('play'); };
    if (replay || seen('pre:prologue')) { run(); return; }
    mark('pre:prologue'); HP.saveProfile(); const intro=S.scene('pre','prologue');
    CS.play([{...intro,panels:[intro.panels[0],intro.panels[2]]}], run, { alt: { label: 'Skip tutorial', fn: () => Tut.finish(true) } });
  }
  S.startPrologue = startPrologue;
  // finished (walked out) or skipped: flag it, give the campaign its contract back, then Act I
  Tut.finish = (skipped) => {
    const first = !ST().pro, replay = Tut.replay; Tut.on = false; Tut.replay = false; U.tip = null; ST().pro = 1;
    HP.profile.mission = !first && Tut.prev && Tut.prev !== 'prologue' ? Tut.prev : 'tower';
    if (!replay) HP.save('resume', null);
    HP.saveProfile(); go0('title');
    const after = () => { if (first) HP.go('brief'); };
    if (skipped) {
      // Keep the opening pages in the archive without starting another reader.
      if (first) pendingPre(HP.mission());
      after(); return;
    }
    if (first && Tut.short) {
      pendingPre(HP.mission());
      mark('post:prologue'); HP.saveProfile();
      CS.play([sc('THE SECOND SLIP',[
        n('d_water','cold','My time card said I died at eleven. It was ten past ten when I crawled out of the river.'),
        j('e_hood','amber','They paid twice for your funeral. Get the drive from Voss. Then decide if a second slip is worth staying for.')
      ])],after);
      return;
    }
    const post = S.scene('post', 'prologue'); mark('post:prologue'); HP.saveProfile(); CS.play([post], after);
  };

  // ------------------------------------------------------------------ hooks
  const go0 = HP.go;
  HP.go = (w) => {
    if (w === 'story') {
      if (U.screen !== 'story') listFrom = U.screen;
      const body = $('st-body');
      body.innerHTML = listHTML(); U.show('story');
      const current = body.querySelector('.st-group[open]');
      if (current) body.scrollTop = current.offsetTop - body.firstElementChild.offsetTop;
      return;
    }
    if (w === 'storyback') { go0(listFrom === 'safe' ? 'safe' : 'title'); return; }
    if (w === 'skiptut') { if (Tut.on) Tut.finish(true); return; }
    if (CS.open) { CS.done = null; CS.close(); }
    if (w === 'brief' && !S.skipAll) {
      if (HP.profile.mission === 'prologue' && ST().pro) HP.profile.mission = Tut.prev && Tut.prev !== 'prologue' ? Tut.prev : 'tower';
      if (!HP.mission().night && needPrologue()) { if (U.screen !== 'title' && U.screen !== 'safe') go0('title'); startPrologue(false); return; }
      const q = pendingPre(HP.mission()); go0('brief'); if (q.length) CS.play(q, null); return;
    }
    if (w === 'title' && Tut.on) { Tut.on = false; U.tip = null; HP.profile.mission = Tut.prev && Tut.prev !== 'prologue' ? Tut.prev : 'tower'; if (!Tut.replay) HP.save('resume', null); Tut.replay = false; HP.saveProfile(); }
    go0(w);
  };
  { const sh0 = U.show; U.show = (name) => { sh0(name); const b = $('ps-skiptut'); if (b) b.style.display = name === 'pause' && Tut.on ? '' : 'none'; }; }
  { const st0 = G.start; G.start = (m) => { st0(m); RQ.q.length = 0; RQ.next = 0; G.rad = m.tutorial ? null : { fired: {}, seen: {} }; Tut.on = false; if (m.tutorial && !m.training) Tut.begin(); }; }
  { const us0 = G.updateSecurity; G.updateSecurity = (dt) => { us0(dt); if (Tut.on) tutTick(dt); else if (!S.muteRadio) radioTick(); pump(); }; }
  { const die0 = PP.die; PP.die = function (b) { if (Tut.on && !G.done) { Tut.fail('DOWN', true); return; } return die0.call(this, b); }; }
  { const res0 = U.results; U.results = (win) => {
      if (G.mission && G.mission.tutorial) { Tut.finish(false); return; }
      res0(win); if (!win || S.skipAll) return; const id = G.mission.id, s = S.scene('post', id); if (!s || seen('post:' + id)) return; mark('post:' + id); HP.saveProfile(); CS.play([s], null);
    }; }
})();
