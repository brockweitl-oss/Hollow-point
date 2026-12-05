// Audio: file-based samples (ElevenLabs / Suno) with synthesized fallbacks, positional mix, adaptive music
'use strict';
(function () {
  const AU = HP.audio = { ctx: null, buf: {}, on: HP.load('snd', true), musicOn: HP.load('mus', true), tension: 0, lastPlay: {} };
  let ctx, master, sfxBus, musBus, noiseBuf, comp;
  // files: id -> [variants]; filled by audio_manifest.js when real assets exist
  HP.audioFiles = HP.audioFiles || {};
  AU.init = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = AU.on ? .9 : 0; master.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    // rooms answer back: one convolver, an impulse made of decaying noise, and a send whose level follows where you are standing
    { const sr = ctx.sampleRate, n = (sr * 1.5) | 0, ir = ctx.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n, w = (Math.random() * 2 - 1) * Math.pow(1 - k, 3.2); lp += (w - lp) * (.55 - k * .4); d[i] = lp * (i < sr * .012 ? i / (sr * .012) : 1); } }
      AU.rev = ctx.createConvolver(); AU.rev.buffer = ir; AU.revG = ctx.createGain(); AU.revG.gain.value = .5; AU.rev.connect(AU.revG); AU.revG.connect(master);
      AU.bedBus = ctx.createGain(); AU.bedBus.gain.value = 0; AU.bedLP = ctx.createBiquadFilter(); AU.bedLP.type = 'lowpass'; AU.bedLP.frequency.value = 240; AU.bedBus.connect(AU.bedLP); AU.bedLP.connect(master); }
    musBus = ctx.createGain(); musBus.gain.value = AU.musicOn ? .5 : 0; musBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // processed variants made offline from the same recordings (pitch a few percent, EQ tilt, transient and tail). Listed here as well as in
    // the manifest so a regenerated manifest cannot drop them.
    { const X = { shot: ['shot_b.mp3', 'shot_c.mp3'], shot_rifle: ['shot_rifle_b.mp3', 'shot_rifle_c.mp3'], shot_shotgun: ['shot_shotgun_b.mp3', 'shot_shotgun_c.mp3'], shot_smg: ['shot_smg_b.mp3', 'shot_smg_c.mp3'], shot_sup: ['shot_sup_b.mp3', 'shot_sup_c.mp3'], hit: ['hit_b.mp3', 'hit_c.mp3'], impact: ['impact_3.mp3', 'impact_4.mp3'], step: ['step_3.mp3', 'step_4.mp3'] };
      for (const id in X) { const a = HP.audioFiles[id]; if (!a) continue; for (const f of X[id]) if (a.indexOf(f) < 0) a.push(f); } }
    for (const id in HP.audioFiles) for (const f of HP.audioFiles[id]) loadFile(id, f);
    AU.applyVol(); startMusic();
  };
  function loadFile(id, f) {
    fetch('assets/audio/' + f).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => { (AU.buf[id] = AU.buf[id] || []).push(b); if (id.startsWith('mus_')) startMusic(); }).catch(() => { });
  }
  AU.applyVol = () => { const o = HP.opt || {}, f = (k) => o[k] == null ? 1 : o[k]; if (master) master.gain.value = AU.on ? .9 * f('vMaster') : 0; if (musBus) musBus.gain.value = AU.musicOn ? .5 * f('vMusic') : 0; if (sfxBus) sfxBus.gain.value = f('vSfx'); };
  // what the three sliders currently come to on each bus (for tests)
  AU.levels = () => ctx ? { master: +master.gain.value.toFixed(3), music: +musBus.gain.value.toFixed(3), sfx: +sfxBus.gain.value.toFixed(3) } : null;
  AU.setOn = v => { AU.on = v; HP.save('snd', v); AU.applyVol(); };
  AU.setMusic = v => { AU.musicOn = v; HP.save('mus', v); AU.applyVol(); };
  function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function noise(t, dur, freq, q, peak, type, out, sweepTo) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur); f.Q.value = q || 1;
    const g = ctx.createGain(); env(g, t, .002, dur, peak); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  function tone(t, dur, f0, f1, peak, type, out) {
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, .003, dur, peak); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05);
  }
  const SYN = {
    shot: (t, o) => { noise(t, .18, 1800, .6, .9, 'bandpass', o, 300); tone(t, .12, 160, 50, .9, 'triangle', o); noise(t, .5, 500, .4, .25, 'lowpass', o); },
    shot_sup: (t, o) => { noise(t, .07, 2600, 1.2, .5, 'bandpass', o, 900); tone(t, .05, 240, 90, .3, 'sine', o); noise(t + .01, .05, 6000, 3, .12, 'highpass', o); },
    shot_smg: (t, o) => { noise(t, .1, 2200, .8, .7, 'bandpass', o, 500); tone(t, .07, 200, 70, .6, 'triangle', o); },
    shot_shotgun: (t, o) => { noise(t, .3, 1200, .4, 1, 'bandpass', o, 180); tone(t, .22, 120, 35, 1, 'triangle', o); noise(t, .7, 400, .4, .35, 'lowpass', o); },
    shot_rifle: (t, o) => { noise(t, .16, 2400, .7, .85, 'bandpass', o, 400); tone(t, .1, 180, 60, .8, 'triangle', o); noise(t, .45, 600, .4, .22, 'lowpass', o); },
    shell: (t, o) => { tone(t, .05, 4200 + Math.random() * 1500, 3800, .12, 'sine', o); tone(t + .06, .04, 5200, 4600, .06, 'sine', o); },
    step: (t, o) => { noise(t, .05, 300 + Math.random() * 200, 1, .22, 'lowpass', o); },
    step_wet: (t, o) => { noise(t, .07, 1400, 1, .14, 'bandpass', o); noise(t, .05, 300, 1, .18, 'lowpass', o); },
    hit: (t, o) => { noise(t, .07, 900, 1, .5, 'bandpass', o); tone(t, .08, 180, 70, .5, 'sine', o); },
    hit_armor: (t, o) => { tone(t, .08, 1800, 900, .25, 'square', o); noise(t, .05, 3000, 2, .3, 'bandpass', o); },
    impact: (t, o) => { noise(t, .06, 2500 + Math.random() * 1500, 2, .22, 'bandpass', o); },
    glass: (t, o) => { for (let i = 0; i < 7; i++) tone(t + i * .025 + Math.random() * .03, .18, 2500 + Math.random() * 5000, 1800, .12, 'triangle', o); noise(t, .35, 6000, .8, .5, 'highpass', o); },
    light: (t, o) => { tone(t, .1, 3000, 800, .2, 'triangle', o); noise(t, .2, 5000, 1, .3, 'highpass', o); },
    roll: (t, o) => { noise(t, .22, 500, .6, .3, 'lowpass', o, 200); },
    vault: (t, o) => { noise(t, .12, 400, .8, .3, 'lowpass', o); noise(t + .22, .08, 250, .8, .35, 'lowpass', o); },
    takedown: (t, o) => { noise(t, .1, 500, 1, .5, 'lowpass', o); tone(t + .12, .12, 120, 50, .6, 'sine', o); noise(t + .3, .16, 300, .8, .4, 'lowpass', o); },
    punch: (t, o) => { noise(t, .06, 700, 1, .6, 'bandpass', o); tone(t, .09, 140, 55, .7, 'sine', o); },
    bodyfall: (t, o) => { tone(t, .16, 90, 40, .6, 'sine', o); noise(t, .14, 250, .7, .35, 'lowpass', o); },
    reload: (t, o) => { tone(t, .03, 1800, 1200, .15, 'square', o); noise(t + .25, .04, 2500, 3, .25, 'bandpass', o); tone(t + .5, .03, 2400, 1500, .2, 'square', o); },
    empty: (t, o) => { tone(t, .02, 2400, 1800, .12, 'square', o); },
    pickup: (t, o) => { tone(t, .08, 700, 1100, .2, 'sine', o); tone(t + .07, .12, 1100, 1500, .2, 'sine', o); },
    loot_rare: (t, o) => { [660, 880, 1320].forEach((f, i) => tone(t + i * .07, .25, f, f, .16, 'triangle', o)); },
    alert: (t, o) => { tone(t, .1, 880, 880, .25, 'square', o); tone(t + .12, .16, 1320, 1320, .25, 'square', o); },
    suspicious: (t, o) => { tone(t, .2, 520, 620, .14, 'sine', o); },
    alarm: (t, o) => { for (let i = 0; i < 3; i++) { tone(t + i * .4, .2, 700, 900, .2, 'sawtooth', o); tone(t + i * .4 + .2, .2, 900, 700, .2, 'sawtooth', o); } },
    radio: (t, o) => { noise(t, .06, 2600, 4, .2, 'bandpass', o); noise(t + .22, .05, 2600, 4, .16, 'bandpass', o); },
    bark: (t, o) => { tone(t, .1, 420, 180, .5, 'sawtooth', o); noise(t, .1, 900, 1, .4, 'bandpass', o); tone(t + .16, .1, 400, 170, .45, 'sawtooth', o); },
    rope: (t, o) => { noise(t, .9, 900, 1.5, .22, 'bandpass', o, 400); },
    nv: (t, o) => { tone(t, .5, 300, 4000, .08, 'sine', o); tone(t, .04, 1200, 1200, .12, 'square', o); },
    focus: (t, o) => { tone(t, .7, 600, 80, .3, 'sine', o); noise(t, .6, 1500, .5, .2, 'lowpass', o, 150); },
    door: (t, o) => { noise(t, .25, 700, .8, .14, 'bandpass', o, 300); },
    ui: (t, o) => { tone(t, .04, 1400, 1100, .12, 'sine', o); },
    whoosh: (t, o) => { noise(t, .25, 400, .7, .3, 'bandpass', o, 2200); },
    heartbeat: (t, o) => { tone(t, .1, 70, 45, .7, 'sine', o); tone(t + .2, .1, 65, 40, .5, 'sine', o); },
    coin: (t, o) => { tone(t, .3, 5200, 5000, .14, 'sine', o); tone(t + .1, .25, 6800, 6500, .08, 'sine', o); },
    thunder: (t, o) => { noise(t, 2.5, 120, .5, .5, 'lowpass', o, 50); noise(t + .1, 1.2, 400, .5, .2, 'lowpass', o, 80); },
  };
  const WET = { ui: 0, loot_rare: 0, pickup: 0, coin: .05, alert: 0, suspicious: 0, focus: 0, heartbeat: 0, nv: 0, radio: 0, explosion: .6, flashbang: .6, glass: .4, hit: .12, punch: .2, bodyfall: .3, door: .3, step: .22, step_wet: .1, shell: .3, impact: .35, thunder: 0, alarm: .3, reload: .2, empty: .2 };
  // play sound id at world position (volume by distance from listener)
  AU.play = (id, x, y, vol = 1, rate) => {
    if (!ctx || !AU.on) return;
    const now = ctx.currentTime; if (AU.lastPlay[id] && now - AU.lastPlay[id] < .02) return; AU.lastPlay[id] = now;
    let v = vol, pan = 0, cut = 20000;
    if (x != null && HP.game && HP.game.player) {
      const p = HP.game.player, dx = x - p.x, d = Math.hypot(dx, y - p.y);
      v *= Math.max(0, 1 - d / 950); v *= v > 0 ? 1 : 0; pan = HP.clamp(dx / 500, -1, 1); if (v <= .01) return;
      // air and walls take the top end off: far sounds are duller, and anything behind a wall is a thud
      const L = HP.game.levels[p.level], occ = d > 60 && L && !L.los(x, y, p.x, p.y); cut = Math.max(700, 17000 - d * 13) * (occ ? .09 : 1); if (occ) v *= .62;
    }
    const g = ctx.createGain(); g.gain.value = v; let out = g, tail = g;
    if (cut < 15000) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; g.connect(lp); tail = lp; }
    if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; tail.connect(pn); pn.connect(sfxBus); } else tail.connect(sfxBus);
    { const wet = WET[id] != null ? WET[id] : id.indexOf('shot') === 0 ? .5 : id.indexOf('vo_') === 0 || id.indexOf('mus') === 0 ? 0 : .16; if (wet > 0 && AU.rev) { const sg = ctx.createGain(); sg.gain.value = wet; tail.connect(sg); sg.connect(AU.rev); } }
    const bufs = AU.buf[id];
    if (bufs && bufs.length) { const s = ctx.createBufferSource(); s.buffer = HP.pick(bufs); s.playbackRate.value = (rate || 1) * HP.rand(.96, 1.04) * (HP.fx.timeScale < .7 ? .7 : 1); s.connect(out); s.start(); return s; }
    const fn = SYN[id]; if (fn) fn(now, out);
  };
  // enemy barks with no recording get a short radio blip shaped like the call (a question rises, a loss falls). It is a tone, not speech.
  const BLIP = { sus: [[.05, 620, 780, .12]], spot: [[.05, 880, 880, .06], [.13, 1320, 1320, .1]], lost: [[.05, 780, 560, .16]], body: [[.05, 440, 440, .09], [.17, 440, 400, .14]], alarm: [[.05, 1100, 1100, .05], [.12, 1100, 1100, .05], [.19, 1400, 1400, .09]], clear: [[.05, 700, 700, .07]], flank: [[.05, 900, 900, .05], [.12, 900, 900, .05]], reload: [[.05, 500, 500, .05]], frag: [[.05, 1500, 1500, .04], [.1, 1500, 1500, .04], [.15, 1500, 1500, .04]], power: [[.05, 900, 300, .25]] };
  SYN.vo_blip = (t, o) => { const b = BLIP[AU._blip] || BLIP.clear; let end = 0; noise(t, .035, 2600, 4, .2, 'bandpass', o); for (const [dt, f0, f1, d] of b) { tone(t + dt, d, f0, f1, .16, 'triangle', o); end = Math.max(end, dt + d); } noise(t + end + .03, .03, 2600, 4, .14, 'bandpass', o); };
  AU.BLIP = BLIP;
  AU.say = (id, x, y, vol) => { if (AU.buf[id] && AU.buf[id].length) return AU.play(id, x, y, vol || 1); const k = id.indexOf('vo_') === 0 ? id.slice(3) : ''; if (!BLIP[k]) return null; AU._blip = k; AU.blips = (AU.blips || 0) + 1; AU.play('vo_blip', x, y, (vol || 1) * .45); return true; };
  // looping ambience (rain): louder outside, muffled inside
  let amb = null;
  // 7s of rain: pinkish hiss bed + random droplet ticks, ends crossfaded so the loop is seamless
  function rainBuf() {
    const sr = ctx.sampleRate, n = sr * 7, xf = sr * .5 | 0, b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const raw = new Float32Array(n + xf); let b0 = 0, b1 = 0, b2 = 0, drop = 0, dph = 0, df = 0;
      for (let i = 0; i < raw.length; i++) {
        const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0526;
        if (Math.random() < .0009) { drop = .5 + Math.random() * .5; df = .25 + Math.random() * .5; dph = 0; }
        drop *= .9965; dph += df;
        raw[i] = (b0 + b1 + b2 + w * .18) * .11 + (w * .35 + Math.sin(dph) * .25) * drop * .16;
      }
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = i < xf ? raw[i] * (i / xf) + raw[n + i] * (1 - i / xf) : raw[i];
    }
    return b;
  }
  // recorded rain: crossfade the tail into the head so the loop has no seam
  function realRain() {
    const src = AU.buf.amb_rain && AU.buf.amb_rain[0]; if (!src) return null; const sr = src.sampleRate, xf = sr * 1.5 | 0, n = src.length - xf; if (n < sr * 4) return null;
    const b = ctx.createBuffer(src.numberOfChannels, n, sr);
    for (let c = 0; c < src.numberOfChannels; c++) { const s = src.getChannelData(c), d = b.getChannelData(c); for (let i = 0; i < n; i++) { if (i < xf) { const k = i / xf; d[i] = s[i] * Math.sqrt(k) + s[n + i] * Math.sqrt(1 - k); } else d[i] = s[i]; } }
    return b;
  }
  AU.ambience = (outside, dt) => {
    if (!ctx) return;
    if (amb && !amb.real && AU.buf.amb_rain && AU.buf.amb_rain[0]) AU.stopAmbience();
    if (!amb) { const src = ctx.createBufferSource(); src.buffer = realRain() || rainBuf(); src.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 800; const g = ctx.createGain(); g.gain.value = 0; src.connect(lp); lp.connect(g); g.connect(sfxBus); src.start(); amb = { src, lp, g, real: !!(AU.buf.amb_rain && AU.buf.amb_rain[0]) }; }
    const t = ctx.currentTime, wet = HP.game.mission && HP.game.mission.rain ? 1 : 0; if (AU.revG) AU.revG.gain.setTargetAtTime(outside ? .28 : .6, t, .5); amb.g.gain.setTargetAtTime((outside ? .8 : .3) * wet, t, .4); amb.lp.frequency.setTargetAtTime(outside ? 14000 : 900, t, .4);
  };
  AU.stopAmbience = () => { if (AU.bedBus && ctx) AU.bedBus.gain.setTargetAtTime(0, ctx.currentTime, .1); if (amb) { try { amb.src.stop(); } catch (e) { } amb = null; } };
  // ---------- adaptive music: per-location treatment of two loops (stealth bed + combat layer) plus one small synth layer ----------
  // Measured from the files: both loops are 90 BPM with the beat grid starting at 0, 16 bars from 5.3333s to 48s. The stealth loop is a
  // D drone with its fifth (peaks at 36.8/73.3/110/294/440/587 Hz), the combat loop adds D minor colours (Bb, C, C#).
  // A location moves both loops by whole semitones through playback rate (key and tempo move together, so the two stay locked),
  // filters them, sets how hard the combat layer comes in, and adds a drone, pulse or arpeggio built on the shifted root and beat.
  const MUS = { bpm: 90, root: 73.416, loop0: 5.3333, loopLen: 42.6667 }, NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], sm = n => Math.pow(2, n / 12);
  // st semitones · lp/hp filter on the loops · stealth/combat layer gains · layer name · lv layer level
  const LOC = {
    menu: { st: 0, lp: 5200, hp: 20, stealth: .8, combat: 0, layer: 'drone', lv: .5 },
    def: { st: 0, lp: 20000, hp: 20, stealth: 1, combat: 1, layer: 'drone', lv: .6 },
    tower: { st: 0, lp: 20000, hp: 20, stealth: 1, combat: 1, layer: 'glass', lv: .7 },
    docks: { st: -2, lp: 5200, hp: 20, stealth: 1, combat: 1.05, layer: 'horn', lv: .8 },
    club: { st: -5, lp: 9000, hp: 130, stealth: .6, combat: .9, layer: 'drone', lv: .35 },
    villa: { st: -3, lp: 9000, hp: 20, stealth: .9, combat: .95, layer: 'box', lv: .7 },
    audit: { st: 1, lp: 14000, hp: 40, stealth: 1, combat: 1, layer: 'tick', lv: .7 },
    burn: { st: -4, lp: 3800, hp: 20, stealth: 1, combat: 1.15, layer: 'growl', lv: .7 },
    raid: { st: 3, lp: 20000, hp: 30, stealth: .9, combat: 1.2, layer: 'drive', lv: .8 },
    metro: { st: -1, lp: 7000, hp: 20, stealth: 1, combat: 1.05, layer: 'rail', lv: .8 },
    hospital: { st: 5, lp: 12000, hp: 90, stealth: .85, combat: .9, layer: 'beep', lv: .6 },
    casino: { st: 2, lp: 16000, hp: 60, stealth: .95, combat: 1, layer: 'arp', lv: .7 },
    yacht: { st: 4, lp: 8000, hp: 30, stealth: .9, combat: 1, layer: 'swell', lv: .8 },
    prologue: { st: -7, lp: 2600, hp: 20, stealth: .85, combat: .8, layer: 'mem', lv: .6 },
  };
  // a slow note that fades in and out (the stock env() is all attack)
  function swell(t, dur, f, peak, type, out) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + dur * .45); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05); }
  // layers: `drone` is a list of [root multiple, wave, gain] oscillators that run all the time (never more than two);
  // `pat(i, t, B, f, o, k)` is called once per eighth note i at time t (B = one beat in seconds, f = root in Hz, k = tension) and may place short notes
  const LAYERS = {
    drone: { lp: 320, drone: [[1, 'sine', .09], [1.5, 'sine', .05]] },
    glass: { lp: 5000, drone: [[1, 'sine', .07], [8, 'sine', .008]], pat: (i, t, B, f, o) => { if (i % 16 === 4) tone(t, 1.8, f * 8 * sm([7, 3, 10, 7][(i >> 4) % 4]), 0, .03, 'sine', o); } },
    horn: { lp: 420, drone: [[1, 'sine', .07], [1.5, 'sine', .04]], pat: (i, t, B, f, o) => { if (i % 32 === 0) swell(t, B * 5, f, .16, 'triangle', o); } },
    box: { lp: 4200, drone: [[1, 'sine', .06]], pat: (i, t, B, f, o) => { const n = { 0: 0, 6: 7, 8: 3, 14: 10 }[i % 16]; if (n != null) tone(t, .6, f * 8 * sm(n), 0, .035, 'sine', o); } },
    tick: { lp: 9000, drone: [[1, 'sine', .07], [1.5, 'sine', .035]], pat: (i, t, B, f, o) => { noise(t, .014, 5200, 7, i % 2 ? .02 : .045, 'bandpass', o); } },
    growl: { lp: 240, drone: [[1, 'sawtooth', .11], [1.498, 'sawtooth', .06]] },
    drive: { lp: 760, tens: 1, drone: [[1, 'sine', .08]], pat: (i, t, B, f, o) => { tone(t, B * .36, f * 2, 0, i % 8 === 0 ? .2 : .13, 'sawtooth', o); } },
    rail: { lp: 1500, drone: [[1, 'sine', .08], [1.5, 'sine', .04]], pat: (i, t, B, f, o) => { const j = i % 8; if (j === 0 || j === 1) noise(t, .05, 820, 2.2, j ? .1 : .16, 'bandpass', o); } },
    beep: { lp: 6000, drone: [[1, 'sine', .06]], pat: (i, t, B, f, o) => { if (i % 4 === 0) tone(t, .09, f * 16, f * 16, .03, 'sine', o); } },
    arp: { lp: 3600, tens: 1, drone: [[1, 'sine', .06]], pat: (i, t, B, f, o) => { tone(t, .24, f * 4 * sm([0, 7, 12, 15, 12, 7, 3, 7][i % 8]), 0, .05, 'triangle', o); } },
    swell: { lp: 900, drone: [[1, 'sine', .06]], pat: (i, t, B, f, o) => { if (i % 16 === 0) { swell(t, B * 6, f * 2, .06, 'sine', o); swell(t + B, B * 5, f * 3, .035, 'sine', o); } } },
    mem: { lp: 2200, drone: [[1, 'sine', .08], [1.5, 'sine', .04]], pat: (i, t, B, f, o) => { if (i % 32 === 8) tone(t, 2.4, f * 8, 0, .03, 'sine', o); } },
  };
  let mus = null; AU.loc = null; AU.LOC = LOC;
  const haveLoops = () => !!(AU.buf.mus_stealth && AU.buf.mus_stealth.length && AU.buf.mus_combat && AU.buf.mus_combat.length);
  function killMusic(fade) {
    const m = mus; if (!m) return; mus = null; const t = ctx.currentTime;
    try { m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + fade); } catch (e) { }
    for (const s of m.srcs) try { s.stop(t + fade + .05); } catch (e) { }
    setTimeout(() => { try { m.out.disconnect(); } catch (e) { } }, (fade + .3) * 1000);
  }
  function buildMusic(id) {
    if (!ctx) return; killMusic(.5);
    const d = LOC[id] || LOC.def, ly = LAYERS[d.layer] || LAYERS.drone, rate = sm(d.st), t = ctx.currentTime, f0 = MUS.root * rate;
    const m = mus = { id, d, ly, rate, f0, real: haveLoops(), t0: t + .06, step: 0, srcs: [], layers: {}, osc: 0 };
    const bq = (type, f) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = .5; return b; };
    m.out = ctx.createGain(); m.out.gain.setValueAtTime(0, t); m.out.gain.linearRampToValueAtTime(1, t + .7); m.out.connect(musBus);
    m.hp = bq('highpass', d.hp); m.lp = bq('lowpass', d.lp); m.hp.connect(m.lp); m.lp.connect(m.out);
    if (m.real) {
      for (const k of ['stealth', 'combat']) { const s = ctx.createBufferSource(); s.buffer = AU.buf['mus_' + k][0]; s.loop = true; if (s.buffer.duration > 52) { s.loopStart = MUS.loop0; s.loopEnd = MUS.loop0 + MUS.loopLen; } s.playbackRate.value = rate;
        const g = ctx.createGain(); g.gain.value = k === 'stealth' ? d.stealth * (1 - AU.tension * .85) : AU.tension * d.combat; s.connect(g); g.connect(m.hp); s.start(m.t0); m.srcs.push(s); m.layers[k] = { s, g }; }
    } else {
      // no files: a low drone and a pulse on the same root, as before
      const mk = (f, type, vol) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = vol; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; o.connect(lp); lp.connect(g); g.connect(m.out); o.start(); m.srcs.push(o); m.osc++; return { s: o, g, lp }; };
      m.syn = { a: mk(f0 * .75, 'sawtooth', .12), b: mk(f0 * 1.122, 'sine', .1), c: mk(f0 * 1.5, 'sawtooth', 0) }; AU._beat = 0;
    }
    // the location's own layer: at most two oscillators running, everything else is short notes placed on the beat
    m.lb = ctx.createGain(); m.lb.gain.value = d.lv; m.llp = bq('lowpass', ly.lp || 1200); m.lb.connect(m.llp); m.llp.connect(m.out);
    if (m.real) for (const [mult, type, vol] of (ly.drone || [])) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f0 * mult; g.gain.value = vol; o.connect(g); g.connect(m.lb); o.start(m.t0); m.srcs.push(o); m.osc++; }
  }
  function startMusic() { if (!ctx) return; if (!mus || (!mus.real && haveLoops())) buildMusic(AU.loc || 'menu'); }
  function stopMusic() { if (ctx) killMusic(.2); }
  // switch the treatment: called with a contract id when one starts, and with 'menu' between contracts
  AU.setLocation = (id) => { id = id || 'menu'; if (AU.loc === id && (!ctx || mus)) return; AU.loc = id; if (id === 'menu') AU.tension = 0; if (ctx) buildMusic(id); };
  AU.musicInfo = () => { const m = mus; if (!m) return null; const d = m.d; return { loc: m.id, known: !!LOC[m.id], files: m.real, semis: d.st, rate: +m.rate.toFixed(4), bpm: +(MUS.bpm * m.rate).toFixed(1), key: NOTE[((2 + d.st) % 12 + 12) % 12] + ' minor', rootHz: +m.f0.toFixed(2), lp: d.lp, hp: d.hp, stealth: d.stealth, combat: d.combat, layer: d.layer, layerLevel: d.lv, oscillators: m.osc, pattern: !!m.ly.pat, step: m.step }; };
  // the place itself makes noise: a club kicks through the walls until someone cuts the power; a quiet hillside has crickets
  AU.bed = (dt) => {
    if (!ctx || !AU.bedBus) return; const G = HP.game, m = G.mission, p = G.player, t = ctx.currentTime; if (!m || !p) return;
    if (m.id === 'club') { const L = G.levels[0], cx = 23 * HP.T, cy = 17.5 * HP.T, d = Math.hypot(p.x - cx, p.y - cy), open = L.los(cx, cy, p.x, p.y), on = G.power.on ? 1 : 0;
      AU.bedBus.gain.setTargetAtTime(on * HP.clamp(1.15 - d / 1500, .16, 1) * (open ? .5 : .34), t, .25); AU.bedLP.frequency.setTargetAtTime(open ? 5200 : 170, t, .3);
      const step = 60 / 126; if (!AU.bedN || AU.bedN < t - 1) AU.bedN = t + .05; while (AU.bedN < t + .15) { const n = AU.bedN, i = AU.bedI = (AU.bedI || 0) + 1;
        tone(n, .2, 120, 40, .9, 'sine', AU.bedBus); noise(n, .03, 3000, 1, .1, 'highpass', AU.bedBus); noise(n + step / 2, .05, 8000, 2, .12, 'highpass', AU.bedBus); if (i % 2 === 0) noise(n, .12, 1800, .8, .22, 'bandpass', AU.bedBus);
        const f = 55 * [1, 1, 1.189, 1, 1.335, 1, 1.189, .891][i % 8]; tone(n + step / 2, .19, f, f, .32, 'sawtooth', AU.bedBus); if (i % 16 > 7) tone(n + step * .75, .1, f * 2, f * 2, .16, 'square', AU.bedBus); AU.bedN += step; } }
    else if (!m.rain) { const out = G.levels[p.level].at(p.x, p.y).outside; AU.bedBus.gain.setTargetAtTime(out ? .5 : .12, t, .5); AU.bedLP.frequency.setTargetAtTime(9000, t, .3);
      if (!AU.bedN || AU.bedN < t - 2) AU.bedN = t + .3; while (AU.bedN < t + .2) { const n = AU.bedN, f = 4100 + Math.random() * 700, k = 2 + (Math.random() * 3 | 0); for (let j = 0; j < k; j++) tone(n + j * .055, .035, f, f * .985, .05 + Math.random() * .03, 'sine', AU.bedBus); AU.bedN += .5 + Math.random() * 1.3; } }
    else AU.bedBus.gain.setTargetAtTime(0, t, .3);
  };
  AU.update = (dt, tension) => { AU.bed(dt);
    if (!ctx) return; AU.tension = HP.lerp(AU.tension, tension, Math.min(1, dt * 1.5));
    { const id = HP.game.mission && HP.game.mission.id; if (id && AU.loc !== id) AU.setLocation(id); }
    const t = ctx.currentTime, m = mus; if (!m) return; const d = m.d, k = AU.tension;
    if (m.real) { m.layers.stealth.g.gain.setTargetAtTime(d.stealth * (1 - k * .85), t, .3); m.layers.combat.g.gain.setTargetAtTime(k * d.combat, t, .3); }
    else if (m.syn) {
      m.syn.a.lp.frequency.setTargetAtTime(250 + k * 1400, t, .4); m.syn.c.g.gain.setTargetAtTime(k * .1, t, .4);
      AU._beat -= dt; if (AU._beat <= 0) { AU._beat = HP.lerp(1.1, .38, k); if (AU.musicOn && AU.on) { const o = ctx.createGain(); o.gain.value = .5 + k * .4; o.connect(m.out); tone(t, .14, m.f0 * .84, m.f0 * .52, .8, 'sine', o); if (k > .5) noise(t + AU._beat / 2, .04, 5000, 2, .2, 'highpass', o); } }
    }
    // the layer's notes sit on the loop's own eighth-note grid, a short way ahead of the clock
    m.lb.gain.setTargetAtTime(d.lv * (m.ly.tens ? .45 + .55 * k : 1), t, .4);
    if (m.ly.pat && m.real) { const sd = 30 / (MUS.bpm * m.rate); let i = m.step; if (m.t0 + i * sd < t - .03) i = Math.ceil((t + .02 - m.t0) / sd); while (m.t0 + i * sd < t + .18) { if (AU.musicOn && AU.on) m.ly.pat(i, m.t0 + i * sd, sd * 2, m.f0, m.lb, k); i++; } m.step = i; }
    // slow-mo pitches everything down a little via music filter feel
  };
})();
