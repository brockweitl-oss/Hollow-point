// The second slip. Mission variants are rebuilt only on a successful first extraction.
// Until then all choices live in G.obj/G.stats, including through checkpoint restores.
'use strict';
(function () {
  const G = HP.game, P = HP.profile, U = HP.ui, S = HP.story, T = HP.T;
  const { tower, docks, audit } = HP.missions;
  const at = (x, y) => ({ level: 0, x: (x + .5) * T, y: (y + .5) * T });
  const names = (m, key, name) => ({ ...m.intel,
    rooms: m.intel.rooms.map(r => r.name === key ? { ...r, name } : r) });
  const paint = (m, stamps) => (level, c, t, L) => {
    m.paint?.(level, c, t, L);
    if (level) return;
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 16px monospace';
    for (const [x, y, label] of stamps) {
      const w = c.measureText(label).width + 22;
      c.fillStyle = '#081018aa'; c.fillRect(x*t-w/2, y*t-14, w, 28);
      c.strokeStyle = '#89d3cb88'; c.strokeRect(x*t-w/2, y*t-14, w, 28);
      c.fillStyle = '#b5e5dc'; c.fillText(label, x*t, y*t);
    }
    c.restore();
  };
  const state = () => P.slip || {};
  const entry = () => state().signed ? 'Dispatch' : 'the public gate';
  function preview(m) {
    switch (typeof m === 'string' ? m : m?.id) {
      case 'tower': return P.cleared.tower ?
        'Replay · Pier 9 still starts at ' + entry() + '. Your first extraction stands.' :
        'After the drive, extract for the public gate or visit Payroll for Ida’s signed slip. It opens Dispatch at Pier 9. Your first extraction decides.';
      case 'docks': return state().signed ?
        'Ida’s signature · Start inside Dispatch. File the manifest at the west desk to expose Kessler.' :
        'Public gate · Find the optional cache by the west containers. File the manifest at the west desk to expose Kessler.';
      case 'audit': return record().lead;
      case 'grid': return state().photo ? 'Corvin’s photograph confirms the time of sale. Trace the buyer to C-14.' : '';
      case 'tenement': return 'Brenner’s tape in flat 2B opens an evidence route at the laundry phone.';
      default: return '';
    }
  }
  function status() {
    if (G.mission?.id !== 'tower' || !G.obj?.drive?.done) return null;
    const signed = !!G.obj.slip?.done, gold = HP.settlement?.risk()?.gold || 0;
    const cargo = 'Drive' + (signed ? ' + slip' : '') + (gold ? ' + ' + gold + ' gold' : '') + ' carried • Extract to keep. Owned gear protected. ';
    const text = cargo + (P.cleared.tower ? 'Replay • Pier 9 stays at ' + entry() + '.' :
      signed ? 'Roof exit • Ida will meet you in Dispatch.' :
      'Roof for public gate, or risk cargo for Ida’s signature in Payroll (NE).');
    return { drive: true, signed, text: G.stats.liftPass?text+' You can also take the lift in the north lobby.':text, gold };
  }
  HP.slip = { preview, status };
  // The private listening room belongs only to Glass Ceiling. Keep the shared tower layout intact.
  const studio=['#######','#wwwww#','#w==ww#','#wwwww#','#wwwww#','Dwwwww#','#r===r#','#######'];
  const studioFloor=tower.levels[0].map((row,y)=>studio[y-3]?row.slice(0,36)+studio[y-3]+row.slice(43):row);
  HP.missions.tower = {
    ...tower,
    levels:[studioFloor,tower.levels[1]],
    props:[...tower.props,[0,'desk',38,5,2,1,0],[0,'sofa',38,9,3,1,Math.PI]],
    lights:[...tower.lights,[0,39,6,4,'#ffa969',.98,1],[0,41,8,3,'#478de3',.78,1]],
    objectives: tower.objectives.map(o=>o.id==='exfil'?{...o,text:'Leave via the roof or ask Rosa in the pantry for the lift'}:o), intel: names(tower, 'SECURITY', 'PAYROLL OFFICE'),
    paint: paint(tower, [[31.5, 8.95, 'PAYROLL  /  13']]),
    bonus: [
      ...tower.bonus.map(b => b.id === 'voss' ? { ...b, text: 'Stop Marek Voss' } : b),
      { id: 'slip', ...at(31, 7), requires: 'drive', label: 'SIGNED SLIP', verb: 'TAKE',
        text: 'After the drive, collect Ida’s signed slip in the northeast Payroll office', reward: { xp: 100 } }
    ],
    options: [...HP.routes.problems(tower), ['SECOND SLIP', [
      'Leave by the roof with just the drive. Start at the public gate with a cache nearby.',
      'Take the blue slip in Payroll before you leave. Ida will let you into Dispatch. The first clear fixes this choice.'
    ]]],
    events: tower.events.map(ev => ev.on === 'obj:drive' ? { ...ev, banner:
      ['DRIVE CARRIED', 'Roof exit • Payroll for Ida’s slip • Pantry for the lift'] } : ev),
    story: { radio: { start: 'The ledger is in the west office. Payroll is across the hall.',
      'obj:drive': 'Ida signed the slip in Payroll. Rosa in the pantry can get you a lift.' } }
  };

  function pier(signed) {
    const cache = { id: 'pierCache', ...at(8, 30), label: 'QUAY CACHE', verb: 'TAKE',
      text: 'Collect the cache at the south end of the west containers', reward: { gold: 80, xp: 55 } };
    const wayIn = signed ? 'Ida signed you into Dispatch on the early shift.' :
      'Enter from the public gate on the southwest waterfront. A cache waits beside the west containers.';
    const lead = 'Kessler signed the manifest twice. File it at the west desk just inside the warehouse, or stop him in the bay. Leave by the water.';
    // Use existing actor slots so old saves still point to the same characters.
    const rows = docks.enemies.map(e => {
      if (!signed) return e;
      if (e[2] === 45 && e[3] === 9.6) return [0, e[1], 43, 14, [[43,14],[39,14],[39,16],[43,14]], e[5]];
      if (e[2] === 51.5 && e[3] === 10) return [0, e[1], 51.5, 20, [[51.5,20],[51.5,24],[51.5,14]], e[5]];
      return e;
    });
    return {
      ...docks, type: 'EXPOSURE', brief: wayIn + ' ' + lead,
      // The filing desk is exclusive to Dead Freight. Other Pier 9 visits keep their original floor.
      levels: [docks.levels[0].map((row,y) => y === 11 ? row.slice(0,23) + '==' + row.slice(25) : row)],
      props: [...docks.props, [0, 'desk', 23, 11, 2, 1, 0]],
      intro: '03:40 AM · Pier 9 · ' + (signed ? 'Ida’s Dispatch pass' : 'Public gate'),
      start: signed ? { ...at(45, 11), ang: -Math.PI/2 } : docks.start, enemies: rows,
      pickups: signed ? docks.pickups.map(q => q[2] === 49 && q[3] === 11 ? [q[0],0,44,12,q[4]] : q) : docks.pickups,
      intel: names(docks, 'WATERFRONT', 'PUBLIC GATE'),
      paint: paint(docks, [[6, 33, 'PUBLIC  /  09'], [46.5, 11.9, 'DISPATCH'], [24.5, 13.6, 'WEST DESK']]),
      objectives: [
        { ...docks.objectives[0], text: 'Take the manifest from the Dispatch safe' },
        { id: 'kessler', ...at(24, 12), kind: 'pickup', label: 'EVIDENCE', verb: 'FILE', after: 'manifest',
          text: 'File evidence at the west desk or stop Kessler in the bay' },
        { ...docks.objectives[2], text: 'Leave through the public gate on the southwest waterfront' }
      ],
      bonus: signed ? docks.bonus : [...docks.bonus, cache],
      events: docks.events.map(ev => ev.on === 'obj:manifest' ? { ...ev, banner:
        ['MANIFEST CARRIED', 'West desk for evidence • Kessler stays in the bay'] } : ev),
      options: [['PIER 9', [wayIn]], ['KESSLER', ['File the manifest at the west desk for a quiet arrest.', 'Confront him in the loading bay.']],
        ...HP.routes.problems(docks).filter(q => q[0] === 'WATERFRONT')],
      story: { radio: { start: signed ? ['IDA','I left the manifest under the green lamp. Count the signatures.'] :
        'My contact left a cache by the west containers. The manifest is in Dispatch.',
        'obj:manifest': signed ? ['IDA','West desk. File both copies and I’ll testify.'] : 'File that at the west desk. The union can freeze every account on the pier.',
        'obj:kessler': 'I have the name. Public gate, southwest waterfront.' } }
    };
  }

  // Unknown is intentional. Older dossiers recorded the clear, but no reliable fate.
  const records = {
    alive: { lead: 'Voss is still at work. His carbon copy sits beside the office safe.', label: 'CARBON COPY', x: 7, y: 14 },
    unconscious: { lead: 'When Voss came to, he ran. He left a statement in the east bedroom.', label: 'STATEMENT', x: 34, y: 17 },
    dead: { lead: 'Voss is dead. His last receipt is in the northeast archive.', label: 'LAST RECEIPT', x: 30, y: 7 },
    unknown: { lead: 'No record of Voss in the old file. The office still has a duplicate ledger.', label: 'DUPLICATE', x: 7, y: 14 }
  };
  const record = () => records[state().voss] || records.unknown;
  function closing() {
    const r = record(), here = state().voss === 'alive';
    const source = { id: 'voss', kind: 'pickup', ...at(r.x, r.y), verb: 'TAKE', label: r.label,
      text: 'Recover the ' + r.label.toLowerCase() + (here ? ' or stop Voss' : '') };
    const chief = { id: 'orlov', kind: 'pickup', ...at(17, 11), verb: 'COPY', label: 'ORLOV’S LOG', after: 'voss',
      text: 'Copy the chief’s log at the lounge bar or stop Orlov' };
    return {
      ...audit, type: 'INTERNAL AFFAIRS', intro: '01:20 AM · Back at the penthouse',
      ...(P.rosa==='protected'?{lights:[...audit.lights,[0,25,5.8,3,'#ffc37a',.78,1]]}:{}),
      alarmFail: 'The second call closed Orlov’s case file.',
      brief: r.lead + ' Match it to Chief Orlov’s log at the bar. A second alarm closes the case.',
      // Old checkpoints address actors by index. When the old save has no
      // fate, retain the slot as the archive clerk instead of reviving Voss.
      enemies: here ? audit.enemies : r === records.unknown ?
        audit.enemies.map(e => e[5]?.tag === 'voss' ? [0, 'guard', 8, 17, null, { keep: true, name: 'ARCHIVE CLERK' }] : e) :
        audit.enemies.filter(e => e[5]?.tag !== 'voss'),
      faces: here ? undefined : [['Chief Orlov',4]],
      intel: names(audit, 'SECURITY', 'ARCHIVE'),
      objectives: [source, chief, audit.objectives[2]], events: [],
      paint: paint(audit, [[17, 10.4, 'LOUNGE'], [31.5, 8.95, 'ARCHIVE'],
        ...(P.rosa?[[24.8,7.4,P.rosa==='protected'?'UNION OFFICE':P.rosa==='lost'?'IN MEMORY OF ROSA':'STAFF MOVED']]:[])]),
      options: [['PAPER TRAIL', [r.lead]], ['ORLOV', ['Copy his log by the bar.', 'Confront the chief.']],
        ...HP.routes.problems(audit).filter(q => q[0] === 'ROOF TERRACE')],
      story: { radio: { start: r.lead, 'obj:voss': 'Orlov billed the city for a night shift on a closed metro line.',
        'obj:orlov': 'I have his route. See you on the roof.' } }
    };
  }
  function register() {
    HP.missions.docks = pier(!!state().signed);
    HP.missions.audit = closing();
  }
  register();
  const security = G.updateSecurity;
  G.updateSecurity = function (dt) {
    const id = G.mission?.id, D = G.dir;
    if (!G.done && D && (id === 'tower' || id === 'docks')) {
      const key = id === 'tower' ? 'slip' : 'pierCache';
      if (G.obj[key]?.done && !D.seen[key]) {
        D.seen[key] = 1; D.cpT = .12;
        if (key==='slip' && S.last?.cue==='obj:drive') document.getElementById('hp-sub').style.display='none';
        if (key === 'slip') U.banner('SIGNED SLIP CARRIED', P.cleared.tower ? 'Roof exit • Replay' :
          G.stats.liftPass?'Roof or lift • Ida will meet you in Dispatch':'Extract on the roof to meet Ida in Dispatch', '#89d3cb', 4);
      }
    }
    return security.apply(this, arguments);
  };
  const kill = HP.Enemy.prototype.kill;
  HP.Enemy.prototype.kill = function () {
    const was = this.dead, out = kill.apply(this, arguments);
    if (!was && this.dead && G.mission?.id === 'tower' && this.vip) {
      G.stats.vossFate = this.gko ? 'unconscious' : 'dead';
    }
    if (!was && this.dead && G.mission?.id === 'docks' && this.tag === 'kessler') {
      G.stats.pierFate = this.gko ? 'captured' : 'dead';
    }
    return out;
  };
  const action = HP.Player.prototype.doAction;
  HP.Player.prototype.doAction = function () {
    const file = this.ctx?.kind === 'grab' && this.ctx.o?.id === 'kessler' && G.mission?.id === 'docks';
    const out = action.apply(this, arguments);
    if (file && G.obj.kessler?.done) {
      G.stats.pierEvidence = true;
      U.banner('EVIDENCE FILED', 'Kessler’s accounts frozen • Leave by the water', '#89d3cb');
    }
    return out;
  };
  const results = U.results;
  U.results = function (win) {
    const id = G.mission?.id;
    if (win && !P.cleared[id] && ['tower', 'docks', 'gala', 'tenement'].includes(id)) {
      const history = P.slip || (P.slip = {});
      if (id === 'tower') {
        const voss = G.enemies.find(e => e.vip);
        history.signed = !!G.obj.slip?.done;
        history.voss = G.stats.vossFate || (voss?.dead ? (voss.gko ? 'unconscious' : 'dead') :
          G.obj.voss?.done ? 'unknown' : 'alive');
        register();
      } else if (id === 'docks') {
        history.pier = G.stats.pierFate || (G.stats.pierEvidence ? 'evidence' : 'unknown');
      } else if (id === 'gala') {
        history.photo = !!G.obj.file?.done;
      } else history.witness = !!G.te?.inCustody;
    }
    return results.apply(this, arguments);
  };

  // Rebuild panels on demand. Archives and the first viewing use the same settled facts.
  const scene = S.scene;
  S.scene = function (kind, id) {
    const original = scene.apply(this, arguments);
    if (!original || !['tower','docks','audit','gala','tenement'].includes(id) || !['pre','post'].includes(kind)) return original;
    const panels = original.panels.map(q => ({ ...q })), h = state();
    const out = { ...original, panels };
    if (id === 'tower' && kind === 'post' && h.signed != null) {
      panels[0].cap = h.signed ? 'The slip is signed Ida Bell, Dispatch. On the back, a number and the words “Call before four.”' :
        'I left the second slip upstairs. I’ll have to ask my questions at the public gate.';
    }
    if (id === 'docks' && kind === 'pre') {
      panels[0].cap = h.signed ? 'Ida found a spare coat my size. At 03:40 I punched in for my first shift on Pier 9.' :
        'Pier 9. I give the clerk at the public gate my old name. He waves me through.';
      panels[1] = h.signed ? { a: 'd_ship', who: 'IDA', fx: 'amber', say: 'I signed for twelve envelopes. There were thirteen. File the manifest at the west desk.' } :
        { a: 'd_ship', who: 'JUNO', fx: 'amber', say: 'West containers. Look for my cache. You can put Kessler out of business with a single form.' };
    }
    if (id === 'docks' && kind === 'post') {
      panels[0].cap = h.pier === 'evidence' ? (h.signed ?
        'Ida is first to sign the affidavit. By dawn every hand on the pier has added a name.' :
        'A clerk files the manifest. Kessler learns his accounts are frozen when he tries to buy breakfast.') :
        h.pier === 'captured' ? 'Kessler wakes up in the union office. They have a few questions of their own.' :
        h.pier === 'dead' ? 'Kessler ran his pier like a barracks. He died like a clerk.' :
        'Kessler signed every page. He was careful that way.';
    }
    if (id === 'audit' && kind === 'pre') {
      panels[0].cap = record().lead;
      panels[1].say = 'Orlov put Vane on the city payroll. Get the matching page from the bar. Two alarms and we lose it.';
      panels[2].cap = 'A police chief, a month of my pay and a funeral. I want the hours he billed.';
    }
    if (id === 'audit' && kind === 'post') panels[0].cap = 'Eight hours a night, every night. The city paid Vane to ride a train that never ran.';
    if (id === 'gala' && kind === 'post') {
      panels[1].say = h.photo ? 'Enlarge the picture I took of Corvin’s file. Look at the time of sale.' :
        'Look at the receipt on the back of the ticket. The date is yesterday.';
      panels[2].say = 'Sold before the auction opened. The buyer’s name is on a server at Halden Vault, C-14.';
    }
    if (id === 'tenement' && kind === 'post') {
      out.title = 'EPILOGUE · HOLLOW POINT';
      panels[0].say = h.witness ? 'Kell is in custody. Brenner’s voice is on the record. They played the tape twice.' :
        'The rent book matches the vault. The families are taking the Table to court.';
      panels[1].say = 'Thirteen payments. The last one was my salary. Vane kept drawing it for a dead man.';
      panels[2].say = h.signed ? 'Ida brought the original slip to the hearing. She saved you a seat.' :
        'The clerk at Pier 9 found your old time card. The court wants a signature.';
      panels[3].say = 'For the first time since my funeral, I sign my own name.';
    }
    return out;
  };
})();
