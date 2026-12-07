// Guard types at a glance: every type wears a small coloured badge over his head, is named the first time you see him
// with the one line on how to beat him, and is listed with that line in the briefing.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, U = HP.ui, EP = HP.Enemy.prototype, dist = HP.dist;
  const TY = HP.GTYPE = {
    guard: { n: 'BODYGUARD', col: '#c9d2dc', g: 'dot', how: 'Pistol, average eyes. Takedown from behind or one suppressed headshot.' },
    rifle: { n: 'RIFLEMAN', col: '#ff8a5a', g: 'bars', how: 'Long sight and a torch. Stay out of his lane; break line of sight before he settles his aim.' },
    heavy: { n: 'HEAVY', col: '#ff5a3a', g: 'hex', how: 'Armoured front, shotgun, slow. No takedown from the front: flash him or get behind, then shoot the back or FINISH.' },
    shield: { n: 'SHIELD', col: '#58a6ff', g: 'shield', how: 'Bullets stop on the shield. Melee breaks his guard, a flash turns him, or shoot from the side.' },
    striker: { n: 'STRIKER', col: '#ffd060', g: 'bolt', how: 'Fast, rushes you with an SMG. Hold cover and drop him as he comes; do not run.' },
    officer: { n: 'OFFICER', col: '#ffcf70', g: 'star', how: 'Reaches his radio fastest and steadies the others. Silence him first.' },
    sniper: { n: 'MARKSMAN', col: '#ff3a5a', g: 'cross', how: 'His laser shows where he looks. Cross behind cover or in the dark; he does not leave his post.' },
    medic: { n: 'MEDIC', col: '#6fe09a', g: 'plus', how: 'Gets downed men back up. Take him first or the fight never ends.' },
    hunter: { n: 'HUNTER', col: '#c08cff', g: 'eye', how: 'Sharp eyes, a torch, fast on his feet. He searches hiding places: move on after he has seen you.' },
    droneop: { n: 'DRONE OPERATOR', col: '#7fe0ff', g: 'diam', how: 'His drone lights and marks you. Shoot the drone or put him down and it falls.' },
    handler: { n: 'DOG HANDLER', col: '#d9a441', g: 'paw', how: 'The hound smells you through the dark. Drop the handler and the dog loses its lead.' },
    dog: { n: 'HOUND', col: '#d9a441', g: null, how: 'Cannot be killed and smells you in the dark. Stay away, throw a coin, or deal with the handler.' },
    boss: { n: 'TARGET', col: '#ff4040', g: 'skull', how: 'Heavy health. DEAD EYE him from cover, flash him, and work his blind side.' },
    operator: { n: 'SECURITY OPERATOR', col: '#8fd0ff', g: 'screen', post: 1, how: 'Watches every camera and sends the men. Drop him at his desk or KILL FEEDS on the console: cameras, tripwires, drones and radios die.' },
  };
  const key = e => e.secOp ? 'operator' : e.def.boss || e.tag ? 'boss' : TY[e.type] ? e.type : e.def.frontArmor ? 'heavy' : e.def.shield ? 'shield' : 'guard';
  HP.gtypeOf = key;
  function glyph(c, g, r) {
    c.beginPath();
    if (g === 'dot') c.arc(0, 0, r * .45, 0, 7);
    else if (g === 'bars') { for (const y of [-.5, 0, .5]) c.rect(-r * .6, y * r - r * .11, r * 1.2, r * .22); }
    else if (g === 'hex') { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * .8, Math.sin(a) * r * .8); } c.closePath(); }
    else if (g === 'shield') { c.moveTo(-r * .62, -r * .6); c.lineTo(r * .62, -r * .6); c.lineTo(r * .62, r * .05); c.quadraticCurveTo(r * .5, r * .65, 0, r * .85); c.quadraticCurveTo(-r * .5, r * .65, -r * .62, r * .05); c.closePath(); }
    else if (g === 'bolt') { c.moveTo(r * .25, -r * .85); c.lineTo(-r * .5, r * .1); c.lineTo(-r * .05, r * .1); c.lineTo(-r * .25, r * .85); c.lineTo(r * .5, -r * .15); c.lineTo(r * .05, -r * .15); c.closePath(); }
    else if (g === 'star') { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .38 : r * .88; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); }
    else if (g === 'cross') { c.rect(-r * .12, -r * .85, r * .24, r * 1.7); c.rect(-r * .85, -r * .12, r * 1.7, r * .24); c.moveTo(r * .55, 0); c.arc(0, 0, r * .55, 0, 7); c.arc(0, 0, r * .36, 0, 7, true); }
    else if (g === 'plus') { c.rect(-r * .22, -r * .75, r * .44, r * 1.5); c.rect(-r * .75, -r * .22, r * 1.5, r * .44); }
    else if (g === 'eye') { c.moveTo(-r * .85, 0); c.quadraticCurveTo(0, -r * .85, r * .85, 0); c.quadraticCurveTo(0, r * .85, -r * .85, 0); c.moveTo(r * .3, 0); c.arc(0, 0, r * .3, 0, 7, true); }
    else if (g === 'diam') { c.moveTo(0, -r * .85); c.lineTo(r * .7, 0); c.lineTo(0, r * .85); c.lineTo(-r * .7, 0); c.closePath(); }
    else if (g === 'paw') { c.arc(0, r * .25, r * .42, 0, 7); for (const [x, y] of [[-.55, -.25], [-.2, -.6], [.2, -.6], [.55, -.25]]) { c.moveTo(x * r + r * .2, y * r); c.arc(x * r, y * r, r * .2, 0, 7); } }
    else if (g === 'screen') { c.rect(-r * .85, -r * .75, r * 1.7, r * 1.1); c.rect(-r * .14, r * .35, r * .28, r * .3); c.rect(-r * .5, r * .62, r, r * .2); }
    else if (g === 'skull') { c.arc(0, -r * .15, r * .65, 0, 7); c.rect(-r * .35, r * .3, r * .7, r * .45); }
    c.fill(g === 'cross' || g === 'eye' ? 'evenodd' : 'nonzero');
  }
  HP.gtypeGlyph = glyph;
  const d0 = EP.draw; EP.draw = function (c) {
    const r = d0.call(this, c);
    const visibility = this.shownA * (this.exA == null ? 1 : this.exA);
    if (visibility < .03 || this.dead || this.gdStash || this.type === 'dog' || this.grabbed) return r; const k = key(this), t = TY[k]; if (!t || !t.g || (k === 'guard' && !this.trait)) return r;
    const x = this.x, y = this.y - 33 * (this.def.big || 1); c.save(); c.translate(x, y); c.globalAlpha *= .92 * visibility; c.fillStyle = 'rgba(8,11,15,.78)'; c.beginPath(); c.arc(0, 0, 7.5, 0, 7); c.fill(); c.strokeStyle = t.col; c.lineWidth = 1.2; c.stroke(); c.fillStyle = t.col; glyph(c, t.g, 5.2); c.restore(); return r;
  };
  // first quiet look at a new type: name him and say how he is beaten (once per profile; again from the briefing)
  const up0 = EP.update; EP.update = function (dt) {
    const r = up0.apply(this, arguments); if (this.dead || this.gtSeen) return r; const p = G.player; if (!p || p.level !== this.level || dist(p.x, p.y, this.x, this.y) > 420) return r; if (!G.levels[this.level].los(p.x, p.y, this.x, this.y)) return r;
    this.gtSeen = 1; const k = key(this), t = TY[k], P = HP.profile; if (!t || k === 'guard') return r; F.text(this.x, this.y - 50, t.n, t.col, this.level); P.seenTypes = P.seenTypes || {}; if (P.seenTypes[k] || (G.vary && G.vary.typeTip > G.time - 6)) return r; P.seenTypes[k] = 1; if (G.vary) G.vary.typeTip = G.time; U.addFeed(t.n + '  ' + t.how, t.col); return r;
  };
  // briefing rows: who is on site and how each is beaten
  HP.gtypeBrief = m => { const n = {}; for (const e of m.enemies || []) { const o = e[5] || {}, d = HP.ENEMY[e[1]] || {}; const k = o.tag || o.boss || d.boss ? 'boss' : TY[e[1]] ? e[1] : 'guard'; n[k] = (n[k] || 0) + 1; }
    if (m.secroom) { n.operator = 1; if (n.guard > 1) n.guard--; }
    const ks = Object.keys(TY).filter(k => n[k]); if (!ks.length) return ''; return '<div class="rt-h">OPPOSITION</div>' + ks.map(k => `<p class="rt-p"><b style="color:${TY[k].col}">${n[k]} × ${TY[k].n}</b>${TY[k].how}</p>`).join(''); };
})();
