// Night Shift is a parallel campaign. Each mutually exclusive route has a separate
// mission ID, so the existing career, checkpoint, mastery and replay systems agree.
'use strict';
(() => {
  const T = HP.T, P = HP.profile, G = HP.game, U = HP.ui;
  const at = (x, y) => ({ level: 0, x: (x + .5) * T, y: (y + .5) * T });
  const item = (id, x, y, label, verb, text) => ({ id, ...at(x, y), kind: 'pickup', label, verb, text, quiet: true });
  const exit = (x, y, text) => ({ id: 'exfil', ...at(x, y), kind: 'zone', text, r: 1.6 * T });
  const chapters = [
    ['ns_pay', 'ns_books'], ['ns_ferry', 'ns_tape'], ['ns_air', 'ns_trust']
  ];
  const clear = id => !!P.cleared?.[id];
  const history = () => chapters.map(pair => pair.find(clear));
  const allowed = id => {
    const i = chapters.findIndex(pair => pair.includes(id));
    return i >= 0 && (!i || chapters[i - 1].some(clear)) && (!chapters[i].some(clear) || clear(id));
  };
  const titles = ['The pay office', 'Last crossing', 'The morning edition'];
  const questions = [
    'Twelve dockhands died on the Maris. Someone still collects their pay. Ida wants the money back. Juno wants a signature that will stand up in court.',
    'Ida found the clerk who signed the cheques. He wants passage out of the city. The ferry leaves in three minutes, and the harbour office still has his recordings.',
    'The 6 a.m. bulletin goes live in minutes. Ida has a seat in the studio. A court courier waits in the lobby. Only one of them can take the original.'
  ];
  const cyan = '#8ce7ec', warm = '#ffbb76', red = '#ff6258';
  const sites = ['EAST BASIN', 'FERRY TERMINAL', 'RADIO CALDER'];
  const art = ['c_docks', 'c_tenement', 'c_grid'];

  // Tile coordinates are shared by the physical scene, floor plan and map labels.
  function site(i, w, h, floor) {
    const rows = Array.from({ length: h }, () => Array(w).fill(' '));
    const props = [], lights = [], enemies = [], rooms = [], signs = [];
    const fill = (x, y, a, b, tile) => {
      for (let j = y; j <= b; j++) rows[j].fill(tile, x, a + 1);
    };
    function room(x, y, a, b, tile, name) {
      fill(x, y, a, b, '#');
      fill(x + 1, y + 1, a - 1, b - 1, tile);
      if (name) label((x + a) / 2, (y + b) / 2, name);
    }
    const label = (x, y, name) => rooms.push({ level: 0, x, y, name });
    const door = (x, y) => { rows[y][x] = 'D'; };
    function prop(key, x, y, dx = 2, dy = 1, full = false) {
      props.push([0, key, x, y, dx, dy, 0]);
      fill(x, y, x + dx - 1, y + dy - 1, full ? '#' : '=');
    }
    const light = (x, y, r, c = warm, pulse = 0) => lights.push([0, x + .5, y + .5, r, c, .88, 1, pulse]);
    const guard = (...path) => enemies.push([0, 'guard', ...path[0], path, {}]);
    const sign = (x, y, caption, color = '#f6c17c') => signs.push([x, y, caption, color]);
    room(1, 1, w - 2, h - 2, floor);
    function build(start, end, medical) {
      const m = {
        night: i + 1, side: 1, tier: i, foeTier: 0, nadeTier: 0, reserve: 0,
        act: 'NIGHT SHIFT', levelNames: [sites[i]], art: art[i],
        levels: [rows.map(row => row.join(''))], props, lights, enemies, intel: { rooms },
        start: { ...at(...start), ang: -Math.PI / 2 },
        reinforce: { ...at(...end), squad: ['guard'] },
        pickups: [['medkit', 0, medical[0] + .5, medical[1] + .5]],
        bonus: [], links: [], anchors: [], alarms: [], cameras: [], lasers: [], power: [], events: [],
        rain: i === 2 ? 0 : 1, ambient: [.24, .28, .34], base: ['#132431'],
        ease: { see: .67 + i * .11, dmg: .61 + i * .13 },
        paint(level, ctx) {
          for (const [x, y, caption, color] of signs) {
            ctx.save();
            ctx.translate((x + .5) * T, (y + .5) * T);
            ctx.globalAlpha = .68;
            ctx.fillStyle = color;
            ctx.font = '900 20px system-ui';
            ctx.textAlign = 'center';
            ctx.fillText(caption, 0, 6);
            const width = ctx.measureText(caption).width / 2 + 8;
            for (const offset of [-17, 15]) ctx.fillRect(-width, offset, 2 * width, 2);
            for (let k = -2; k <= 2; k++) ctx.fillRect(width + k * 7 - 18, 20, 3, 5);
            ctx.restore();
          }
        }
      };
      return m;
    }
    return { fill, room, label, door, prop, light, guard, sign, build };
  }

  function depot() {
    const { fill, room, label, door, prop, light, guard, sign, build } = site(0, 32, 24, 'a');
    fill(1, 21, 30, 22, '~');
    fill(2, 21, 6, 21, 'o');
    fill(25, 21, 29, 21, 'o'); fill(11, 21, 15, 21, 'o');
    room(3, 3, 12, 10, 'w', 'PAY OFFICE');
    room(12, 3, 20, 10, '.', 'STAMP ROOM');
    room(20, 3, 28, 10, 't', 'RECORDS');
    door(8, 10); door(12, 6); door(16, 10); door(20, 8); door(26, 10);
    fill(4, 10, 6, 10, 'g'); fill(22, 10, 24, 10, 'g');
    prop('desk', 5, 5, 3); prop('cabinet', 9, 4); prop('coffee', 14, 6);
    prop('boxes', 17, 4); prop('desk', 23, 6, 3); prop('bookshelf', 27, 4, 1, 3);
    prop('container_a', 6, 14, 6, 2, true); prop('container_b', 19, 14, 6, 2, true);
    prop('boxes', 4, 12); prop('crates', 13, 16); prop('crates', 22, 18);
    prop('toolbox', 28, 13, 1); prop('crates', 9, 18);
    label(15, 12, 'LOADING YARD'); label(4, 20, 'WEST PIER'); label(27, 20, 'EAST PIER');
    sign(5, 19, 'BASIN   04'); sign(16, 12, 'PAY   •   01', '#9bffff'); sign(26, 18, 'PIER   02');
    light(3, 18, 5, cyan); light(10, 19, 4, cyan); light(16, 19, 6); light(28, 19, 5, cyan);
    light(8, 11, 5); light(21, 12, 5, red, 1); light(6, 6, 5);
    light(16, 6, 5, cyan); light(24, 7, 5); light(28, 12, 4);
    guard([12, 12], [24, 12], [26, 17], [15, 17], [15, 12]);
    guard([10, 6], [17, 6], [17, 8], [10, 8]);
    guard([26, 9], [26, 4], [22, 4], [22, 9]);
    sign(13, 19, 'MARIS');
    return build([13, 20], [29, 3], [14, 4]);
  }

  function terminal() {
    const { fill, room, door, label, prop, light, guard, sign, build } = site(1, 35, 26, 'm');
    fill(1, 1, 33, 3, '~'); fill(2, 4, 32, 7, 'o');
    fill(2, 8, 32, 8, '#'); fill(13, 8, 20, 8, 'g'); door(5, 8); door(17, 8); door(29, 8);
    room(2, 9, 11, 17, 't', 'TICKET OFFICE');
    room(23, 9, 32, 17, 'w', 'ARCHIVE');
    door(11, 13); door(6, 17); door(23, 13); door(27, 17);
    fill(2, 19, 9, 23, 'r'); fill(25, 19, 32, 23, 'r');
    prop('desk', 5, 12, 3); prop('cabinet', 3, 10);
    prop('bookshelf', 25, 10, 1, 3); prop('bookshelf', 28, 14, 1, 3);
    prop('panel', 29, 10, 3); prop('crates', 10, 5); prop('crates', 22, 6);
    for (const x of [13, 19]) for (const y of [11, 15, 19]) prop('sofa', x, y, 3);
    prop('bonsai', 9, 20, 1, 2); prop('bonsai', 24, 20, 1, 2);
    label(17, 13, 'WAITING HALL'); label(6, 5, 'CREW PIER'); label(29, 6, 'FERRY');
    sign(17, 21, 'CALDER   •   FERRIES'); sign(6, 7, 'CREW'); sign(28, 5, 'GATE   7', '#9bffff');
    light(3, 5, 5, cyan); light(14, 6, 5); light(24, 5, 6, cyan); light(30, 6, 4, red, 1);
    light(6, 14, 5); light(29, 12, 5, cyan); light(17, 12, 6); light(17, 18, 6, cyan);
    light(5, 21, 5, red); light(28, 20, 5); light(17, 23, 4);
    prop('boxes', 8, 5, 1, 2); guard([12, 7], [18, 7], [18, 5], [12, 5]);
    guard([30, 7], [21, 7], [21, 5], [30, 5]);
    guard([9, 14], [9, 10], [5, 10], [4, 14]);
    guard([24, 13], [12, 13], [12, 17], [22, 17], [22, 13]);
    guard([30, 15], [30, 12], [27, 12], [27, 15]);
    const crew = clear('ns_pay');
    return build(crew ? [6, 5] : [17, 22], [31, 22], [6, 20]);
  }

  function studio() {
    const { fill, room, door, label, prop, light, guard, sign, build } = site(2, 36, 28, 'w');
    room(3, 3, 13, 11, 'r', 'STUDIO A'); room(22, 3, 32, 11, 't', 'NEWSROOM');
    room(3, 16, 13, 24, 'm', 'POST ROOM'); room(22, 16, 32, 24, 'r', 'LEGAL');
    for (const y of [7, 20]) { door(13, y); door(22, y); }
    for (const y of [11, 16]) {
      fill(6, y, 10, y, 'g'); fill(25, y, 29, y, 'g');
      door(7, y); door(28, y);
    }
    fill(15, 4, 20, 22, 'm'); fill(15, 12, 20, 15, 'r');
    prop('coffee', 16, 13, 3, 2); prop('bonsai', 17, 7, 2); prop('bonsai', 17, 19, 2);
    prop('panel', 6, 6, 4); prop('sofa', 10, 9); prop('cabinet', 4, 4);
    prop('desk', 25, 6, 3); prop('desk', 26, 9, 3); prop('bookshelf', 31, 4, 1, 3);
    prop('crates', 5, 18); prop('crates', 5, 21); prop('cabinet', 10, 19);
    prop('desk', 25, 19, 3); prop('bookshelf', 30, 17, 1, 3); prop('sofa', 26, 22, 3);
    label(17, 16, 'ATRIUM'); label(17, 24, 'LOBBY'); label(17, 3, 'PRESS EXIT');
    sign(17, 23, '91.6    /    CALDER'); sign(8, 8, 'ON AIR', '#ff8a7d'); sign(17, 4, 'PRESS', '#9bffff');
    light(8, 6, 6, red, 1); light(27, 8, 6, cyan); light(8, 19, 6); light(27, 20, 6);
    light(17, 13, 7, cyan); light(17, 22, 5); light(17, 5, 5); light(4, 14, 4, red); light(31, 13, 5, cyan);
    guard([9, 12], [15, 12], [15, 5], [15, 15], [9, 15]);
    guard([28, 14], [20, 14], [20, 18], [28, 18]);
    guard([27, 7], [23, 7], [23, 4], [29, 4], [29, 7]);
    guard([5, 9], [5, 5], [11, 5], [11, 8]);
    guard([9, 18], [9, 22], [4, 22], [4, 19]);
    guard([24, 20], [29, 20], [29, 18], [24, 18]);
    return build([17, 24], [17, 2], [17, 9]);
  }

  function ending(broadcast) {
    const workers = clear('ns_pay'), witness = clear('ns_ferry');
    if (broadcast) {
      if (witness) return workers
        ? 'The clerk calls in from the ferry. By noon, every crane in the basin has stopped. Ida uses the first envelope to buy lunch for the picket.'
        : 'The clerk reads the signature aloud. A judge freezes the Table’s accounts before the weather report. Ida opens a relief fund while the families wait.';
      return workers
        ? 'The voice on tape denies ever meeting the crew. Twelve families read out their pay slips on air. Ida stays on the line until the last caller hangs up.'
        : 'The tape puts the chairman in the room. His signature puts him on the payroll. The station loses its licence on Friday. On Monday it buys a transmitter for the ferry.';
    }
    if (witness) return workers
      ? 'The clerk gives evidence under a new name. The families have rent money and a closed hearing. Ida still sets a place for him at the union dinner.'
      : 'The court matches the clerk’s statement to the ledger. Twelve cheques arrive, each with an apology signed by a machine. Ida sends hers back for a real signature.';
    return workers
      ? 'Without a witness the lawsuit stalls. The families pool their envelopes to buy the Maris. A year later Ida takes the first paying passenger across the basin.'
      : 'The ledger and the tape buy a private settlement. The families strip out one clause. Every winter the ferry will stop for twelve minutes over the wreck.';
  }

  // Refresh after settlement, never during a run. The earlier decisions of a
  // career are immutable, so a checkpoint always rebuilds the same layout.
  function register() {
    const crew = clear('ns_pay'), passage = clear('ns_ferry');
    function route(i, id, name, type, choice, consequence, brief, goals, line, reveal, after, extra = {}) {
      const m = [depot, terminal, studio][i]();
      const objectives = goals.map((q, j) => j ? { ...q, after: goals[j - 1].id } : q);
      const calls = {
        ns_pay: ['Look for a blue string round the envelopes. I tied it.', 'The union launch is at the east pier.'],
        ns_books: ['The paymaster writes in green ink. Even on birthday cards.', 'I can see your boat on the west side.'],
        ns_ferry: ['The ticket is in my name. He won’t need it until he boards.', 'That was his whistle. He made it.'],
        ns_tape: ['They numbered the reels after the boats. Twelve was ours.', 'The ferry log shows twelve men missing. Now we know why.'],
        ns_air: ['Can you hear me? I’m in the little room with the red light.', 'You’ve got ninety seconds. I’ll keep talking.'],
        ns_trust: ['I just saw the courier. She brought a briefcase and a thermos.', 'She’s waiting in the lobby. Let her take it from here.']
      };
      const radio = { start: ['IDA', calls[id][0]], ['obj:' + goals[0].id]: ['JUNO', reveal] };
      if (goals.length > 2) radio['obj:' + goals[goals.length - 2].id] = ['IDA', calls[id][1]];
      const opening = ['01:10  /  A cheque in a dead man’s name.', '03:42  /  One sailing left.', '05:56  /  Four minutes to the news.'][i];
      const pre = [{ a: ['d_wide','d_ship','c_neon'][i], fx: 'cold', cap: opening }, ['IDA', line], ['WRAITH', choice + '.']];
      const post = [{ a: ['d_water','d_door','c_edge'][i], fx: 'amber', who: 'IDA', say: after[0] },
        { a: i === 2 ? 'k_city' : 'h_back', fx: 'ink', cap: after[1] }];
      HP.missions[id] = {
        ...m, id, name, type, choice, consequence, brief, objectives, par: 150 + 45 * i,
        intro: sites[i] + '  /  ' + ['01:10', '03:42', '05:56'][i], story: { pre, post, radio }, ...extra
      };
    }
    route(0, 'ns_pay', 'BACK PAY', 'Restitution', 'Pay the families', 'Start chapter two on the crew pier.',
      'Ida’s brother died aboard the Maris. His pay envelope is still warm from the printer. Bring all twelve to the union boat before the office opens.',
      [item('pay', 6, 6, 'PAY PACKETS', 'COLLECT', 'Collect the envelopes in the pay office'),
       item('stamp', 16, 5, 'UNION SEAL', 'STAMP', 'Stamp the envelopes in the next room'),
       exit(27, 20, 'Meet the union boat at the east pier')],
      'I kept his boots by the door. The landlord won’t take boots.', 'Twelve packets. That union seal makes each one worth a month’s rent.',
      ['I’ll get you a ride on the crew boat.', 'The envelopes go under twelve doors. At the terminal a deckhand waves Wraith aboard.']);
    route(0, 'ns_books', 'BLACK INK', 'Evidence', 'Take the signed ledger', 'Earn 120 gold from the court. Enter through the ferry hall.',
      'The Table pays a dead crew every Friday. Get the original book and a sample of the paymaster’s handwriting. The court pays for both.',
      [item('book', 24, 5, 'LEDGER', 'TAKE', 'Take the payroll book from Records'),
       item('signature', 9, 5, 'SIGNATURE', 'COPY', 'Copy the signature in the pay office'),
       exit(4, 20, 'Return to the west pier')],
      'If I tell the court, I’m a grieving sister. Give them something they can weigh.', 'The paymaster signed for them every Friday. He even copied their initials.',
      ['The clerk wants to talk. He sounds terrified.', 'A clerk leaves a message on Ida’s phone. He wants a ticket on the last ferry.'], { fee: 120 });
    const arrival = crew ? 'The union boat left you at the crew pier.' : 'Your ride ends outside the waiting hall.';
    route(1, 'ns_ferry', 'ONE WAY', 'Deadline', 'Get him on the ferry', 'Three minutes to deliver the ticket. He can testify in chapter three.',
      arrival + ' Pick up the clerk’s ticket and deliver it to Gate 7 within three minutes. Get back to the waiting hall at your own pace.',
      [item('ticket', 6, 13, 'TICKET', 'COLLECT', 'Collect the last ticket at the ticket office'),
       item('seat', 29, 6, 'GATE 7', 'DELIVER', 'Leave it at Gate 7 before departure'),
       exit(17, 22, 'Leave via the south lobby')],
      'He asked for a window seat. Can you believe that?', 'I found him. Grey coat. Your ticket is his way out.',
      ['He’s on board. He’ll call from the other side.', 'The ferry slips its lines. One seat stays empty until the last possible second.'],
      { startTimer: { t: 180, until: 'seat', text: 'LAST FERRY', fail: 'The ferry has sailed. The clerk is still on the pier.' } });
    route(1, 'ns_tape', 'SPOOL 12', 'Archive', 'Take the recording', 'No deadline. Earn 8 salvage. You must verify the tape in chapter three.',
      arrival + ' The clerk recorded every call he took that night. Match the two reels in the archive to the ticket log. He’ll miss the ferry.',
      [item('reel', 30, 11, 'MASTER REEL', 'TAKE', 'Take the master reel in the archive'),
       item('backup', 26, 15, 'COPY', 'MATCH', 'Match the second spool by the shelves'),
       item('log', 7, 11, 'TICKET LOG', 'COPY', 'Copy the sailing log in the ticket office'),
       exit(5, 5, 'Leave via the crew pier')],
      'He let my brother go to sea. I need to hear why.', 'That hiss is the engine room. The Maris was taking water before she left.',
      ['I heard him. He begged them to turn back.', 'Ida rewinds the tape to the first voice. It is her brother asking for a cup of tea.'], { salvage: 8 });
    const verify = passage ? [] : [item('verify', 27, 7, 'TAPE DECK', 'VERIFY', 'Verify both reels in the newsroom')];
    const proof = passage ? 'The clerk is waiting on the line.' : 'The tape needs verification in the newsroom.';
    route(2, 'ns_air', 'OPEN FREQUENCY', 'Broadcast', 'Put it on the air', 'Leave within 90 seconds of airtime. Earn 200 gold.',
      proof + ' Take the release from Legal to Studio A. Once Ida goes live, the press van will wait ninety seconds.',
      [...verify, item('release', 26, 18, 'RELEASE', 'SIGN', 'Sign the release in Legal'),
       item('air', 8, 7, 'STUDIO A', 'GO LIVE', 'Put Ida on air in Studio A'),
       exit(17, 2, 'Reach the press van at the north exit')],
      'I practised this speech all night. I forgot it in the lift.', 'Tell them about the last time you saw him.',
      ['Good morning, Calder. My name is Ida Bell.', ending(true)],
      { fee: 200, events: [{ on: 'obj:air', banner: ['ON AIR', 'The press van leaves in 90 seconds'], timer: 90, text: 'PRESS VAN', fail: 'The press van left without you.' }] });
    route(2, 'ns_trust', 'IN CONFIDENCE', 'Testimony', 'Seal the testimony', 'Keep the families out of the press. Earn 15 salvage.',
      proof + ' Collect the court seal from the post room. File the statement with Legal and bring the original to the courier in the south lobby.',
      [...verify, item('seal', 8, 21, 'COURT SEAL', 'TAKE', 'Collect the court seal in the post room'),
       item('statement', 29, 21, 'TESTIMONY', 'FILE', 'File the statement in Legal'),
       exit(17, 24, 'Meet the courier in the south lobby')],
      'The youngest is seven. I don’t want a camera outside her school.', 'The court has agreed to a closed hearing.',
      ['I’ll tell the others. You can go home.', ending(false)], { salvage: 15 });
  }
  register();
  HP.nightShift = { chapters, history };

  const screen = document.createElement('section');
  screen.id = 'scr-night-shift';
  screen.className = 'screen';
  screen.setAttribute('aria-label', 'Night Shift campaign');
  document.body.append(screen);
  function board() {
    const past = history().filter(Boolean), i = past.length;
    const previous = past.map((id, j) => {
      const m = HP.missions[id];
      return '<button data-night="' + id + '"><small>0' + (j + 1) + ' &nbsp; / &nbsp; Replay</small>' + m.choice + '</button>';
    }).join('');
    const choices = (chapters[i] || []).map((id, j) => {
      const m = HP.missions[id];
      return `<button class="ns-route" data-night="${id}"><small>0${j + 1} &nbsp; / &nbsp; ${m.type}</small>
        <strong>${m.choice}</strong><span>${m.consequence}</span>
        <em>Review briefing &nbsp; ›</em></button>`;
    }).join('');
    const outcome = past.length && HP.missions[past[i - 1]].story.post[1].cap;
    screen.style.setProperty('--scene', 'url(../assets/img/' + art[Math.min(i, 2)] + '.jpg)');
    screen.innerHTML = `<div class="ns-file">
      <header><div><small>Independent campaign</small><h2>Night Shift</h2></div>
        <button data-go="title">Main menu</button></header>
      <div class="ns-body"><article>
        <div class="ns-progress" aria-label="${i} of 3 chapters completed">${titles.map((_, j) =>
          '<i class="' + (i > j ? 'complete' : i === j ? 'current' : '') + '"></i>').join('')}</div>
        <small>${i === 3 ? 'Case closed' : 'Chapter 0' + (i + 1) + ' &nbsp; / &nbsp; ' + sites[i]}</small>
        <h3>${titles[i] || (clear('ns_air') ? 'On the record' : 'Behind closed doors')}</h3>
        <p>${questions[i] || outcome}</p>
        ${i > 0 && i < 3 ? '<aside>' + outcome + '</aside>' : ''}
      </article><div class="ns-choices">${choices}
        <p>${i < 3 ? 'Your first successful extraction sets this choice for the career.' : 'Start another career to make different choices.'}</p>
        ${i === 3 ? '<button data-go="careers">Careers</button><button data-go="story">Story archive</button>' : ''}
      </div></div>
      ${previous ? '<nav aria-label="Completed chapters">' + previous + '</nav>' : ''}
    </div>`;
    U.show('night-shift');
    screen.scrollTop = 0;
  }

  const isNight = () => HP.missions[P.mission]?.night;
  const restoreCampaign = () => {
    if (isNight()) {
      P.mission = HP.missions[P.nightReturn] ? P.nightReturn : 'tower';
      HP.saveProfile();
    }
  };
  screen.addEventListener('click', e => {
    const id = e.target.closest('[data-night]')?.dataset.night;
    if (!id || !allowed(id)) return;
    if (!isNight()) P.nightReturn = P.mission || 'tower';
    P.mission = id;
    HP.run = null;
    HP.go('brief');
  });

  const ops = HP.opsHTML;
  HP.opsHTML = () => ops() + '<button class="ns-entry" data-go="night-shift">Night Shift &nbsp; / &nbsp; ' +
    history().filter(Boolean).length + ' of 3 chapters complete &nbsp; ›</button>';
  const go = HP.go;
  HP.go = function (where) {
    if (where === 'night-shift') { restoreCampaign(); board(); return; }
    if (where === 'title' || where === 'safe') restoreCampaign();
    const result = go.apply(this, arguments);
    if (where === 'brief') {
      const m = HP.mission();
      const back = document.querySelector('#scr-brief [data-go="title"]');
      if (back) back.textContent = m.night ? 'Choices' : 'Back';
      if (m.night) document.getElementById('br-act').textContent = 'Night Shift  /  0' + m.night + '  /  ' + m.type;
    }
    return result;
  };
  // Back from the briefing goes to the choice, not the title screen.
  document.getElementById('scr-brief').addEventListener('click', event => {
    if (!isNight() || !event.target.closest('[data-go="title"]')) return;
    event.stopPropagation();
    HP.go('night-shift');
  }, true);

  const results = U.results;
  U.results = function (win) {
    const m = G.mission;
    if (!m?.night) return results.apply(this, arguments);
    const first = win && !clear(m.id);
    const result = results.apply(this, arguments);
    if (first) {
      P.gold += m.fee || 0;
      P.salv = (P.salv || 0) + (m.salvage || 0);
      register();
      HP.saveProfile();
    }
    const next = document.getElementById('res-forward');
    next.dataset.go = 'night-shift';
    next.textContent = win && history().every(Boolean) ? 'Epilogue' : win ? 'Next choice' : 'Night Shift';
    next.title = 'Night Shift';
    if (win) {
      next.classList.add('primary');
      document.getElementById('res-replay').classList.remove('primary');
      document.getElementById('res-actions').prepend(next);
      const reward = !first ? '' : m.fee ? '  ·  +' + m.fee + ' gold' : m.salvage ? '  ·  +' + m.salvage + ' salvage' : '';
      document.getElementById('res-sub').textContent = m.choice + reward + '  /  ' + m.story.post[1].cap;
    }
    return result;
  };
})();
