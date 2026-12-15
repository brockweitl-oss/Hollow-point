// Audio: file-based samples (ElevenLabs / Suno) with recorded cues, positional mix, adaptive music
'use strict';
(function () {
  const AU = HP.audio = { ctx: null, buf: {}, on: HP.load('snd', true), musicOn: HP.load('mus', true), tension: 0, lastPlay: {} };
  let ctx, master, sfxBus, musBus, voiceBus, scoreDuck, comp;
  // files: id -> [variants]; filled by audio_manifest.js when real assets exist
  HP.audioFiles = HP.audioFiles || {};
  AU.init = () => {
    if (ctx) { resumeAudio(); return; }
    try { ctx = AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = AU.on ? .9 : 0; master.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    // rooms answer back: one convolver, an impulse made of decaying noise, and a send whose level follows where you are standing
    { const sr = ctx.sampleRate, n = (sr * 1.5) | 0, ir = ctx.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n, w = (Math.random() * 2 - 1) * Math.pow(1 - k, 3.2); lp += (w - lp) * (.55 - k * .4); d[i] = lp * (i < sr * .012 ? i / (sr * .012) : 1); } }
      AU.rev = ctx.createConvolver(); AU.rev.buffer = ir; AU.revG = ctx.createGain(); AU.revG.gain.value = .5; AU.rev.connect(AU.revG); AU.revG.connect(sfxBus);
    }
    musBus = ctx.createGain(); musBus.gain.value = AU.musicOn ? .5 : 0; scoreDuck = ctx.createGain(); musBus.connect(scoreDuck); scoreDuck.connect(master);
    voiceBus = ctx.createGain(); voiceBus.connect(master);
    // processed variants made offline from the same recordings (pitch a few percent, EQ tilt, transient and tail). Listed here as well as in
    // the manifest so a regenerated manifest cannot drop them.
    { const X = { shot: ['shot_b.mp3', 'shot_c.mp3'], shot_rifle: ['shot_rifle_b.mp3', 'shot_rifle_c.mp3'], shot_shotgun: ['shot_shotgun_b.mp3', 'shot_shotgun_c.mp3'], shot_smg: ['shot_smg_b.mp3', 'shot_smg_c.mp3'], shot_sup: ['shot_sup_b.mp3', 'shot_sup_c.mp3'], hit: ['hit_b.mp3', 'hit_c.mp3'], impact: ['impact_3.mp3', 'impact_4.mp3'], step: ['step_3.mp3', 'step_4.mp3'] };
      for (const id in X) { const a = HP.audioFiles[id]; if (!a) continue; for (const f of X[id]) if (a.indexOf(f) < 0) a.push(f); } }
    // Avoid competing with actor art and the opening voice on a cold connection.
    AU.prepare(HP.profile?.mission || 'tower');
    const ids = Object.keys(HP.audioFiles).filter(id=>!id.startsWith('vo_dispatch_'));
    const urgent = ['ui','step','radio','door_latch','vo_j_p0','vo_j_p1','vo_j_p2','mus_stealth','mus_combat','amb_rain'];
    const queue = [...new Set([...urgent,...ids])].flatMap(id=>(HP.audioFiles[id]||[]).map((f,i)=>({id,f,i}))).sort((a,b)=>a.i-b.i);
    async function stream(){
      while(queue.length){
        const {id,f}=queue.shift();
        await loadFile(id,f);
      }
    }
    for(let i=0;i<4;i++) stream();
    AU.applyVol(); startMusic();
  };
  function resumeAudio(){
    if(ctx && !document.hidden && (ctx.state==='interrupted'||ctx.state==='suspended')) ctx.resume().catch(()=>{});
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){ if(ctx?.state==='running')ctx.suspend().catch(()=>{}); }
    else resumeAudio();
  });
  window.addEventListener('pageshow',resumeAudio);
  window.addEventListener('pointerdown',resumeAudio,{passive:true});
  const voices=new Set();
  AU.prepare = location=>{
    const id='vo_dispatch_'+location, file=HP.audioFiles[id]?.[0];
    if(!ctx||!file)return;
    // Keep one return trip warm. Older fetches cannot refill the cache out of order.
    if(voices.has(id)){voices.delete(id);voices.add(id);return;}
    voices.add(id);
    if(voices.size>2){const first=voices.values().next().value;voices.delete(first);delete AU.buf[first];}
    loadFile(id,file);
  };
  function loadFile(id, f) {
    return fetch('assets/audio/' + f).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => {
      if (id.startsWith('shot')) {
        // Decoded MP3 transients can exceed unity. Match variant peaks before the positional mix.
        let peak = 0;
        for (let ch = 0; ch < b.numberOfChannels; ch++) {
          const samples = b.getChannelData(ch);
          for (let i = 0; i < samples.length; i++) peak = Math.max(peak,Math.abs(samples[i]));
        }
        const gain = Math.min(1,(id === 'shot_sup' ? .48 : .83) / (peak || 1));
        for (let ch = 0; ch < b.numberOfChannels; ch++) {
          const samples = b.getChannelData(ch);
          for (let i = 0; i < samples.length; i++) samples[i] *= gain;
        }
      }
      if(id.startsWith('vo_dispatch_') && (!voices.has(id)||AU.buf[id])) return;
      (AU.buf[id] = AU.buf[id] || []).push(b); if (id.startsWith('mus_')) startMusic(); }).catch(() => {voices.delete(id);});
  }
  AU.applyVol = () => { const o = HP.opt || {}, f = (k) => o[k] == null ? 1 : o[k]; if (master) master.gain.value = AU.on ? .9 * f('vMaster') : 0; if (musBus) musBus.gain.value = AU.musicOn ? .5 * f('vMusic') : 0; if (voiceBus) voiceBus.gain.value = f('vVoice'); if (sfxBus) sfxBus.gain.value = f('vSfx'); };
  // what the three sliders currently come to on each bus (for tests)
  AU.speechLevel = () => voiceBus?.gain.value || 0;
  AU.levels = () => ctx ? { master: +master.gain.value.toFixed(3), music: +musBus.gain.value.toFixed(3), sfx: +sfxBus.gain.value.toFixed(3) } : null;
  AU.setOn = v => { AU.on = v; HP.save('snd', v); AU.applyVol(); };
  AU.setMusic = v => { AU.musicOn = v; HP.save('mus', v); AU.applyVol(); };
  // Reuse short transients from the recorded library for small equipment and interface sounds.
  const cue = {
    ui:['shell',.09], coin:['shell',.15], empty:['reload',.12], pickup:['reload',.16],
    loot_rare:['focus',.38], alert:['alarm',.3], suspicious:['focus',.2], nv:['power_down',.22],
    radio:['reload',.12], light:['glass',.22], step_wet:['step',.24], roll:['whoosh',.32],
    heartbeat:['bodyfall',.15], thunder:['explosion',1.2], vault:['rope',.28], hit_flesh:['hit',.28], explosion_small:['impact',.4]
  };
  const WET = { ui: 0, loot_rare: 0, pickup: 0, coin: .05, alert: 0, suspicious: 0, focus: 0, heartbeat: 0, nv: 0, radio: 0, explosion: .6, flashbang: .6, glass: .4, hit: .12, punch: .2, bodyfall: .3, door: .3, step: .22, step_wet: .1, shell: .3, impact: .35, thunder: 0, alarm: .3, reload: .2, empty: .2 };
  // Surface treatment changes what reaches the listener; guard hearing stays in the simulation.
  const footfalls = {
    carpet: [.53, .89, 1600, .04], grass: [.62, .88, 2100, .02],
    wood: [.88, .86, 4600, .18], marble: [1.06, 1.12, 14000, .38],
    tile: [1, 1.06, 11500, .32], metal: [1.05, 1.22, 15500, .28],
    wet: [.9, .92, 7200, .08], gravel: [.92, .78, 5900, .025], lino: [.76, 1.03, 4300, .11], concrete: [.94, 1, 9000, .14]
  };
  const floorMaterial = {teak:'wood', felt:'carpet', dance:'wood'};
  AU.footSurface = (tile, raining) => {
    if (tile.stairs || tile.elevator || tile.floor === 'grate') return 'metal';
    if (tile.outside && raining && tile.floor !== 'grass') return 'wet';
    const material = floorMaterial[tile.floor] || tile.floor;
    return Object.hasOwn(footfalls, material) ? material : 'concrete';
  };
  // play sound id at world position (volume by distance from listener)
  AU.play = (id, x, y, vol = 1, rate) => {
    if (!ctx || !AU.on) return;
    const pl = HP.game?.player;
    const tile = pl && x != null && (id === 'step' || id === 'step_wet') && HP.game.levels[pl.level].at(x, y);
    const surface = tile && AU.footSurface(tile, HP.game.mission?.rain);
    const foot = surface && footfalls[surface];
    if (foot) { id = surface === 'wet' && AU.buf.step_wet?.length ? 'step_wet' : 'step'; vol *= foot[0]; rate = (rate || 1) * foot[1]; }
    const alt = cue[id], clips = AU.buf[id] || (alt && AU.buf[alt[0]]);
    if (!clips || !clips.length) return;
    const now = ctx.currentTime; if (AU.lastPlay[id] && now - AU.lastPlay[id] < .02) return; AU.lastPlay[id] = now;
    let v = vol, pan = 0, cut = foot ? foot[2] : 20000;
    if (x != null && HP.game && HP.game.player) {
      const p = HP.game.player, dx = x - p.x, d = Math.hypot(dx, y - p.y);
      v *= Math.max(0, 1 - d / 950); v *= v > 0 ? 1 : 0; pan = HP.clamp(dx / 500, -1, 1); if (v <= .01) return;
      // air and walls take the top end off: far sounds are duller, and anything behind a wall is a thud
      const L = HP.game.levels[p.level], occ = d > 60 && L && !L.los(x, y, p.x, p.y); cut = Math.min(cut, Math.max(700, 17000 - d * 13) * (occ ? .09 : 1)); if (occ) v *= .62;
    }
    const speech = id.startsWith('vo_'), bus = speech ? voiceBus : sfxBus;
    const g = ctx.createGain(); g.gain.value = v; let out = g, tail = g;
    if (cut < 15000) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; g.connect(lp); tail = lp; }
    if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; tail.connect(pn); pn.connect(bus); } else tail.connect(bus);
    { const wet = foot ? foot[3] : WET[id] != null ? WET[id] : id.indexOf('shot') === 0 ? .5 : id.indexOf('vo_') === 0 || id.indexOf('mus') === 0 ? 0 : .16; if (wet > 0 && AU.rev) { const sg = ctx.createGain(); sg.gain.value = wet; tail.connect(sg); sg.connect(AU.rev); } }
    const s = ctx.createBufferSource(); s.buffer = HP.pick(clips);
    if (speech && voiceBus.gain.value>0) {
      const g = scoreDuck.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(.43, now, .055);
      g.setTargetAtTime(1, now+s.buffer.duration, .2);
      // Skipping a line should immediately release the music, unless another line took over.
      AU.currentVoice=s;
      s.addEventListener('ended',()=>{
        if(AU.currentVoice!==s)return;
        AU.currentVoice=null;
        g.cancelScheduledValues(ctx.currentTime);
        g.setTargetAtTime(1,ctx.currentTime,.12);
      },{once:true});
    }
    s.playbackRate.value = speech ? 1 : (rate || 1) * HP.rand(.96, 1.04) * (HP.fx.timeScale < .7 ? .7 : 1);
    s.connect(out);
    if (!AU.buf[id] && alt) s.start(0,0,Math.min(s.buffer.duration,alt[1])); else s.start();
    return s;
  };
  AU.say = (id,x,y,vol) => AU.play(AU.buf[id]?.length ? id : 'radio',x,y,vol || 1);
  // looping ambience (rain): louder outside, muffled inside
  let amb = null, rainLoop = null;
  // recorded rain: crossfade the tail into the head so the loop has no seam
  function realRain() {
    if(rainLoop)return rainLoop;
    const src = AU.buf.amb_rain && AU.buf.amb_rain[0]; if (!src) return null; const sr = src.sampleRate, xf = sr * 1.5 | 0, n = src.length - xf; if (n < sr * 4) return null;
    const b = ctx.createBuffer(src.numberOfChannels, n, sr);
    for (let c = 0; c < src.numberOfChannels; c++) { const s = src.getChannelData(c), d = b.getChannelData(c); for (let i = 0; i < n; i++) { if (i < xf) { const k = i / xf; d[i] = s[i] * Math.sqrt(k) + s[n + i] * Math.sqrt(1 - k); } else d[i] = s[i]; } }
    AU.buf.amb_rain[0]=rainLoop=b;
    return b;
  }
  AU.ambience = (outside, dt) => {
    if (!ctx) return;

    if (!amb) { const rain = realRain(); if (!rain) return; const src = ctx.createBufferSource(); src.buffer = rain; src.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 800; const g = ctx.createGain(); g.gain.value = 0; src.connect(lp); lp.connect(g); g.connect(sfxBus); src.start(); amb = { src, lp, g }; }
    const t = ctx.currentTime, wet = HP.ui?.screen === 'apartment' || HP.game.mission?.rain ? 1 : 0; if (AU.revG) AU.revG.gain.setTargetAtTime(outside ? .28 : .6, t, .5); amb.g.gain.setTargetAtTime((outside ? .8 : .3) * wet, t, .4); amb.lp.frequency.setTargetAtTime(outside ? 14000 : 900, t, .4);
  };
  // A six-note phrase heard on the reel and again on Nell’s last call.
  AU.reel = (resolved=false) => {
    if(!ctx||!sfxBus)return;
    const notes=[57,64,67,71,69,resolved?64:65];
    notes.forEach((n,i)=>{
      const start=ctx.currentTime+[0,.22,.44,.83,1.25,1.57][i];
      for(const part of [1,2,3]){
        const src=ctx.createOscillator(),env=ctx.createGain();
        src.frequency.value=440*2**((n-69)/12)*part;
        env.gain.setValueAtTime(.0001,start);
        env.gain.exponentialRampToValueAtTime(.074/(part*part),start+.009);
        env.gain.exponentialRampToValueAtTime(.0001,start+1.65/part);
        src.connect(env);env.connect(sfxBus);src.start(start);src.stop(start+1.7);
      }
    });
  };
  AU.stopAmbience = () => { if (amb) { try { amb.src.stop(); } catch (e) { } amb = null; } };
  // ---------- adaptive music: per-location treatment of two loops (stealth bed + combat layer) using the recorded stems ----------
  // Measured from the files: both loops are 90 BPM with the beat grid starting at 0, 16 bars from 5.3333s to 48s. The stealth loop is a
  // D drone with its fifth (peaks at 36.8/73.3/110/294/440/587 Hz), the combat loop adds D minor colours (Bb, C, C#).
  // A location moves both loops by whole semitones through playback rate (key and tempo move together, so the two stay locked),
  // filters them and sets how strongly the combat stem enters.
  const MUS = { bpm: 90, root: 73.416, loop0: 5.3333, loopLen: 42.6667 }, NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], sm = n => Math.pow(2, n / 12);
  // st semitones · lp/hp filter on the loops · stealth/combat layer gains
  const LOC = {
    menu: { st: 0, lp: 5200, hp: 20, stealth: .8, combat: 0 },
    def: { st: 0, lp: 20000, hp: 20, stealth: 1, combat: 1 },
    tower: { st: 0, lp: 20000, hp: 20, stealth: 1, combat: 1 },
    docks: { st: -2, lp: 5200, hp: 20, stealth: 1, combat: 1.05 },
    club: { st: -5, lp: 9000, hp: 130, stealth: .6, combat: .9 },
    villa: { st: -3, lp: 9000, hp: 20, stealth: .9, combat: .95 },
    audit: { st: 1, lp: 14000, hp: 40, stealth: 1, combat: 1 },
    burn: { st: -4, lp: 3800, hp: 20, stealth: 1, combat: 1.15 },
    raid: { st: 3, lp: 20000, hp: 30, stealth: .9, combat: 1.2 },
    metro: { st: -1, lp: 7000, hp: 20, stealth: 1, combat: 1.05 },
    hospital: { st: 5, lp: 12000, hp: 90, stealth: .85, combat: .9 },
    casino: { st: 2, lp: 16000, hp: 60, stealth: .95, combat: 1 },
    yacht: { st: 4, lp: 8000, hp: 30, stealth: .9, combat: 1 },
    gala: { st: 1, lp: 8400, hp: 45, stealth: .88, combat: .95 },
    grid: { st: -2, lp: 6100, hp: 55, stealth: .85, combat: 1 },
    tenement: { st: -4, lp: 4800, hp: 32, stealth: .9, combat: 1.05 },
    prologue: { st: -7, lp: 2600, hp: 20, stealth: .85, combat: .8 },
  };
  let mus = null; AU.loc = null; AU.LOC = LOC;
  // Each approach cue is an excerpt of the recorded score, routed through the music slider.
  AU.approachCue = key => {
    const cues = { ghost:['stealth',5.33], ko:['stealth',16], hunter:['combat',10.66], loud:['combat',32] };
    const cue = cues[key], buffer = cue && AU.buf['mus_' + cue[0]]?.[0];
    if (!ctx || !buffer || !AU.musicOn || !AU.on || buffer.duration < cue[1] + 1) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), now = ctx.currentTime;
    s.buffer = buffer; s.connect(g); g.connect(musBus);
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.55, now+.04);
    g.gain.exponentialRampToValueAtTime(.001, now+.95);
    s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(now,cue[1],1);
  };
  const haveLoops = () => !!(AU.buf.mus_stealth && AU.buf.mus_stealth.length && AU.buf.mus_combat && AU.buf.mus_combat.length);
  function killMusic(fade) {
    const m = mus; if (!m) return; mus = null; const t = ctx.currentTime;
    try { m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + fade); } catch (e) { }
    for (const s of m.srcs) try { s.stop(t + fade + .05); } catch (e) { }
    setTimeout(() => { try { m.out.disconnect(); } catch (e) { } }, (fade + .3) * 1000);
  }
  function buildMusic(id) {
    if (!ctx || !haveLoops()) return; killMusic(.5);
    const d = LOC[id] || LOC.def, rate = sm(d.st), t = ctx.currentTime, f0 = MUS.root * rate;
    const m = mus = { id, d, rate, f0, real: haveLoops(), t0: t + .06, step: 0, srcs: [], layers: {}, osc: 0 };
    const bq = (type, f) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = .5; return b; };
    m.out = ctx.createGain(); m.out.gain.setValueAtTime(0, t); m.out.gain.linearRampToValueAtTime(1, t + .7); m.out.connect(musBus);
    m.hp = bq('highpass', d.hp); m.lp = bq('lowpass', d.lp); m.hp.connect(m.lp); m.lp.connect(m.out);
    if (m.real) {
      for (const k of ['stealth', 'combat']) { const s = ctx.createBufferSource(); s.buffer = AU.buf['mus_' + k][0]; s.loop = true; if (s.buffer.duration > 52) { s.loopStart = MUS.loop0; s.loopEnd = MUS.loop0 + MUS.loopLen; } s.playbackRate.value = rate;
        const g = ctx.createGain(); g.gain.value = k === 'stealth' ? d.stealth * (1 - AU.tension * .85) : AU.tension * d.combat; s.connect(g); g.connect(m.hp); s.start(m.t0); m.srcs.push(s); m.layers[k] = { s, g }; }
    }
  }
  function startMusic() { if (ctx && haveLoops() && !mus) buildMusic(AU.loc || 'menu'); }
  function stopMusic() { if (ctx) killMusic(.2); }
  // switch the treatment: called with a contract id when one starts, and with 'menu' between contracts
  AU.setLocation = (id) => { id = id || 'menu'; if (AU.loc === id && (!ctx || mus)) return; AU.loc = id; if (id === 'menu') AU.tension = 0; if (ctx) buildMusic(id); };
  AU.musicInfo = () => { const m = mus; if (!m) return null; const d = m.d; return { loc: m.id, known: !!LOC[m.id], files: m.real, semis: d.st, rate: +m.rate.toFixed(4), bpm: +(MUS.bpm * m.rate).toFixed(1), key: NOTE[((2 + d.st) % 12 + 12) % 12] + ' minor', rootHz: +m.f0.toFixed(2), lp: d.lp, hp: d.hp, stealth: d.stealth, combat: d.combat, layer: 'recorded', layerLevel: d.combat, oscillators: 0, pattern: false, step: 0 }; };
  AU.update = (dt, tension) => {
    if (!ctx) return; AU.tension = HP.lerp(AU.tension, tension, Math.min(1, dt * 1.5));
    { const id = HP.game.mission && HP.game.mission.id; if (id && AU.loc !== id) AU.setLocation(id); }
    const t = ctx.currentTime, m = mus; if (!m) return; const d = m.d, k = AU.tension;
    if (m.real) { m.layers.stealth.g.gain.setTargetAtTime(d.stealth * (1 - k * .85), t, .3); m.layers.combat.g.gain.setTargetAtTime(k * d.combat, t, .3); }
    if (AU.loc === 'club' && HP.game.player) {
      const p = HP.game.player, L = HP.game.levels[p.level];
      const clear = L.los(23*HP.T,17.5*HP.T,p.x,p.y);
      m.lp.frequency.setTargetAtTime(HP.game.power.on ? (clear ? d.lp : 1100) : 520,t,.4);
    }
  };
})();
