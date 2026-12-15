// The bag: gold and ammo drop and are picked up on their own, bodies are searched only when they carry something,
// loot containers in every map, a grid bag for the run, a loot panel, extraction (secured only on a win), and the Fence.
'use strict';
(function () {
  const G = HP.game, F = HP.fx, T = 48, I = HP.input, U = HP.ui, P = HP.profile, PP = HP.Player.prototype, $ = id => document.getElementById(id);
  const fen = () => { const f = P.fence || (P.fence = {}); for (const k of ['ext', 'val', 'gold', 'sold', 'safes', 'orders', 'tokens', 'kit', 'best']) if (f[k] == null) f[k] = 0; if (!f.goals) f.goals = {}; if (!f.od) f.od = { day: 0, done: {} }; if (!P.loot) P.loot = {}; if (!P.bagRows) P.bagRows = 4; return f; };
  fen();
  const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  const dayN = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const STASH_MAX = 24;

  // ---------- icons: tiny vector drawings in a unit box ----------
  const r = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x * c.W, y * c.H, w * c.W, h * c.H); };
  const o = (c, col, x, y, rd, line) => { const m = Math.min(c.W, c.H); c.beginPath(); c.arc(x * c.W, y * c.H, rd * m, 0, 7); if (line) { c.strokeStyle = col; c.lineWidth = line * m; c.stroke(); } else { c.fillStyle = col; c.fill(); } };
  const pg = (c, col, a) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < a.length; i += 2) c[i ? 'lineTo' : 'moveTo'](a[i] * c.W, a[i + 1] * c.H); c.closePath(); c.fill(); };
  const ln = (c, col, lw, a) => { c.strokeStyle = col; c.lineWidth = lw * Math.min(c.W, c.H); c.beginPath(); for (let i = 0; i < a.length; i += 2) c[i ? 'lineTo' : 'moveTo'](a[i] * c.W, a[i + 1] * c.H); c.stroke(); };
  const can = (c, body, band) => { r(c, '#16181b', .41, .1, .18, .14); r(c, '#8b97a5', .56, .12, .16, .05); r(c, body, .33, .22, .34, .66); r(c, band, .33, .46, .34, .1); };

  // ---------- the catalogue ----------
  const IT = HP.ITEMS = {};
  const CATS = HP.ITEM_CATS = { val: ['VALUABLES', '#ffcf70'], intel: ['INTEL', '#8fd0ff'], res: ['RESOURCES', '#7fd0a0'], use: ['CONSUMABLES', '#ff9a6a'], wpn: ['WEAPONS', '#cfd8e2'] };
  const def = (id, name, cat, w, h, val, rar, x, ic) => { IT[id] = Object.assign({ id, name, cat, w, h, val, rar, col: HP.RARITY[rar].c, ic }, x || {}); };
  // valuables
  def('cashroll', 'Cash Roll', 'val', 1, 1, 40, 0, null, c => { o(c, '#4f9a5c', .5, .5, .34); o(c, '#2f6b3c', .5, .5, .19); r(c, '#d9c58a', .14, .44, .72, .12); });
  def('cigars', 'Cuban Cigars', 'val', 1, 1, 30, 0, { only: ['club', 'casino', 'yacht', 'villa'] }, c => { for (let i = 0; i < 3; i++) { r(c, '#7a4a22', .2 + i * .22, .14, .16, .72); r(c, '#e3c463', .2 + i * .22, .3, .16, .09); } });
  def('watch', 'Wristwatch', 'val', 1, 1, 60, 1, null, c => { r(c, '#4a3a30', .39, .06, .22, .88); o(c, '#d8c48a', .5, .5, .3); o(c, '#12161c', .5, .5, .22); ln(c, '#e9edf2', .05, [.5, .36, .5, .5, .62, .5]); });
  def('ring', 'Signet Ring', 'val', 1, 1, 90, 1, null, c => { o(c, '#e3c463', .5, .6, .24, .09); pg(c, '#ff5a6a', [.5, .1, .66, .26, .5, .42, .34, .26]); });
  def('chips', 'Casino Chips', 'val', 1, 1, 110, 1, { only: ['casino', 'club', 'yacht'] }, c => { o(c, '#c8322a', .37, .62, .25); o(c, '#e9edf2', .37, .62, .12); o(c, '#2a6fc8', .64, .4, .23); o(c, '#e9edf2', .64, .4, .1); });
  def('silver', 'Silverware', 'val', 2, 1, 120, 1, { only: ['villa', 'yacht', 'tower'] }, c => { r(c, '#cfd6de', .08, .26, .6, .07); o(c, '#cfd6de', .76, .3, .14); r(c, '#cfd6de', .08, .5, .84, .06); r(c, '#cfd6de', .08, .7, .56, .07); for (let i = 0; i < 3; i++) r(c, '#cfd6de', .64, .64 + i * .07, .26, .035); });
  def('necklace', 'Pearl Necklace', 'val', 1, 2, 160, 2, null, c => { for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; o(c, '#eef0f2', .5 - Math.cos(a) * .32, .22 + Math.sin(a) * .5, .075); } o(c, '#7fd0ff', .5, .84, .12); });
  def('bonds', 'Bearer Bonds', 'val', 2, 1, 280, 2, { only: ['audit', 'tower', 'casino', 'metro'] }, c => { r(c, '#e6e0cf', .08, .14, .84, .72); r(c, '#9a8f6a', .12, .2, .76, .04); r(c, '#9a8f6a', .12, .76, .76, .04); for (let i = 0; i < 3; i++) r(c, '#8a8370', .16, .34 + i * .13, .42, .05); o(c, '#c8322a', .76, .56, .16); });
  def('goldbar', 'Gold Bar', 'val', 1, 2, 300, 3, { stk: 2 }, c => { pg(c, '#e3b83a', [.22, .1, .78, .1, .9, .9, .1, .9]); r(c, '#f6dc7a', .28, .15, .44, .06); r(c, '#b08a20', .34, .44, .32, .1); });
  def('arttube', 'Art Tube', 'val', 1, 2, 520, 3, { only: ['villa', 'tower', 'yacht', 'casino'] }, c => { r(c, '#6a5238', .33, .08, .34, .84); r(c, '#2a2018', .29, .05, .42, .08); r(c, '#2a2018', .29, .87, .42, .08); ln(c, '#c9a860', .05, [.33, .2, .14, .5, .33, .8]); });
  def('statuette', 'Jade Statuette', 'val', 2, 2, 700, 3, { only: ['villa', 'casino', 'yacht', 'club'] }, c => { o(c, '#4fae7a', .5, .26, .15); pg(c, '#4fae7a', [.36, .4, .64, .4, .74, .8, .26, .8]); pg(c, '#7fd9a6', [.42, .44, .5, .44, .46, .76, .34, .76]); r(c, '#2a2018', .2, .8, .6, .1); });
  def('diamonds', 'Uncut Diamonds', 'val', 1, 1, 650, 4, null, c => { pg(c, '#bfeaff', [.5, .12, .84, .42, .5, .9, .16, .42]); pg(c, '#7fc8ee', [.5, .12, .66, .42, .5, .9, .34, .42]); ln(c, '#eaf8ff', .04, [.16, .42, .84, .42]); });
  def('painting', 'Old Master', 'val', 2, 3, 1200, 4, { only: ['villa', 'yacht', 'tower'] }, c => { r(c, '#b08a3a', .06, .05, .88, .9); r(c, '#27384a', .14, .1, .72, .8); o(c, '#e8d9a0', .64, .3, .12); pg(c, '#1b2a22', [.14, .9, .14, .62, .4, .5, .62, .68, .86, .56, .86, .9]); });
  // intel
  def('phone', 'Burner Phone', 'intel', 1, 1, 35, 0, { rep: 8 }, c => { r(c, '#2b323b', .3, .1, .4, .8); r(c, '#58c8ff', .34, .18, .32, .5); o(c, '#8b97a5', .5, .8, .05); });
  def('keyblanks', 'Keycard Blanks', 'intel', 1, 1, 80, 1, { rep: 15 }, c => { r(c, '#e9edf2', .12, .22, .6, .4); r(c, '#8fd0ff', .28, .4, .6, .4); r(c, '#12161c', .28, .48, .6, .08); });
  def('tapes', 'Wiretap Tapes', 'intel', 1, 1, 100, 1, { rep: 25, only: ['metro', 'docks', 'club', 'burn'] }, c => { r(c, '#3a414a', .1, .24, .8, .52); r(c, '#d9c58a', .18, .3, .64, .1); o(c, '#e9edf2', .34, .56, .1); o(c, '#e9edf2', .66, .56, .1); });
  def('ledger', 'Ledger', 'intel', 1, 2, 120, 1, { rep: 30 }, c => { r(c, '#6a2a2a', .16, .06, .68, .88); r(c, '#3a1818', .16, .06, .12, .88); r(c, '#e6e0cf', .38, .18, .36, .12); });
  def('manifest', 'Shipping Manifest', 'intel', 2, 1, 140, 1, { rep: 30, only: ['docks', 'yacht', 'raid', 'burn'] }, c => { r(c, '#6a5238', .1, .1, .8, .8); r(c, '#e6e0cf', .15, .2, .7, .64); for (let i = 0; i < 3; i++) r(c, '#8a8370', .2, .34 + i * .15, .5, .05); r(c, '#9aa4ad', .44, .05, .12, .14); });
  def('hdd', 'Hard Drive', 'intel', 1, 1, 150, 2, { rep: 35 }, c => { r(c, '#59626e', .14, .2, .72, .6); o(c, '#aeb8c2', .42, .5, .2); o(c, '#3d454e', .42, .5, .06); r(c, '#58ff86', .72, .66, .08, .07); });
  def('medrec', 'Patient Records', 'intel', 2, 1, 160, 2, { rep: 35, only: ['hospital'] }, c => { r(c, '#dfe6ea', .08, .16, .84, .7); r(c, '#dfe6ea', .08, .08, .3, .12); r(c, '#d33', .66, .34, .08, .34); r(c, '#d33', .58, .46, .24, .1); for (let i = 0; i < 3; i++) r(c, '#8a96a0', .16, .34 + i * .14, .32, .05); });
  def('dossier', 'Dossier', 'intel', 2, 1, 200, 2, { rep: 50 }, c => { r(c, '#b89a5a', .08, .2, .84, .66); r(c, '#b89a5a', .08, .1, .3, .14); r(c, '#c8322a', .54, .4, .3, .18); for (let i = 0; i < 2; i++) r(c, '#6a5630', .16, .4 + i * .16, .28, .05); });
  def('server', 'Server Blade', 'intel', 2, 2, 450, 3, { rep: 90, only: ['audit', 'tower', 'metro', 'hospital', 'casino'] }, c => { r(c, '#39414a', .08, .2, .84, .6); for (let i = 0; i < 3; i++) { r(c, '#59626e', .14, .28 + i * .16, .5, .08); r(c, i === 1 ? '#ffcf70' : '#58ff86', .72, .29 + i * .16, .06, .06); } });
  // resources
  def('wire', 'Copper Wire', 'res', 1, 1, 15, 0, { salv: 3 }, c => { o(c, '#c87a3a', .5, .5, .32, .07); o(c, '#c87a3a', .5, .5, .21, .07); o(c, '#e09a5a', .5, .5, .1, .06); });
  def('parts', 'Gun Parts', 'res', 1, 1, 25, 0, { salv: 4 }, c => { o(c, '#9aa5b2', .38, .42, .22); o(c, '#12161c', .38, .42, .09); r(c, '#7c8794', .52, .58, .36, .12); r(c, '#7c8794', .76, .58, .12, .28); });
  def('powder', 'Gunpowder', 'res', 1, 1, 30, 0, { salv: 4 }, c => { r(c, '#12161c', .37, .1, .26, .12); r(c, '#59626e', .27, .2, .46, .68); r(c, '#c8322a', .27, .42, .46, .2); });
  def('circuit', 'Circuit Board', 'res', 1, 1, 40, 1, { salv: 5 }, c => { r(c, '#1f7a4c', .12, .18, .76, .64); r(c, '#12161c', .4, .38, .24, .24); ln(c, '#d9c58a', .04, [.2, .3, .4, .3, .4, .38]); ln(c, '#d9c58a', .04, [.64, .56, .8, .56, .8, .72]); });
  def('glass', 'Optics Glass', 'res', 1, 1, 45, 1, { salv: 5 }, c => { o(c, '#5a9ad0', .5, .5, .32); o(c, '#d6f0ff', .4, .4, .1); o(c, '#12161c', .5, .5, .34, .07); });
  def('chem', 'Chemicals', 'res', 1, 2, 45, 1, { salv: 5 }, c => { r(c, '#8b97a5', .4, .06, .2, .14); r(c, '#3f8f6a', .24, .2, .52, .72); r(c, '#f2c230', .24, .46, .52, .2); });
  def('kevlar', 'Kevlar Weave', 'res', 2, 1, 50, 1, { salv: 6 }, c => { r(c, '#c9a83a', .08, .2, .84, .6); for (let i = 0; i < 6; i++) ln(c, '#8a7220', .035, [.1 + i * .14, .8, .24 + i * .14, .2]); });
  def('titanium', 'Titanium Plate', 'res', 2, 2, 180, 2, { salv: 20 }, c => { pg(c, '#9aa4ad', [.12, .2, .88, .12, .88, .8, .12, .88]); pg(c, '#c4ccd4', [.18, .25, .82, .18, .82, .3, .18, .37]); for (const [x, y] of [[.2, .46], [.8, .4], [.2, .8], [.8, .73]]) o(c, '#59626e', x, y, .03); });
  def('toolkit', 'Armourer\'s Kit', 'res', 2, 3, 420, 3, { salv: 40, only: ['raid', 'docks', 'burn', 'metro', 'audit'] }, c => { r(c, '#12161c', .4, .03, .2, .06); r(c, '#8a3028', .08, .08, .84, .84); r(c, '#6a221c', .08, .46, .84, .04); r(c, '#d9c58a', .26, .44, .1, .08); r(c, '#d9c58a', .64, .44, .1, .08); r(c, '#e6e0cf', .3, .62, .4, .12); });
  // consumables: usable from the bag
  def('medkit', 'Medkit', 'use', 1, 2, 30, 0, { use: p => { if (p.hp >= p.maxHp) return false; p.hp = Math.min(p.maxHp, p.hp + 45 + HP.M.medBonus); F.text(p.x, p.y - 30, '+45', '#7fe0a0', p.level); return true; } }, c => { r(c, '#e8ecef', .14, .22, .72, .56); r(c, '#aeb8c2', .36, .16, .28, .07); r(c, '#d33', .43, .32, .14, .36); r(c, '#d33', .26, .44, .48, .12); });
  const grenade = id => p => { if (p.util[id] >= HP.M.utilCap) return false; p.util[id]++; if (p.util[p.utilSel] <= 0) p.utilSel = id; F.text(p.x, p.y - 30, '+' + HP.UTIL[id].name, '#ffd98a', p.level); return true; };
  def('frag', 'Frag Grenade', 'use', 1, 1, 20, 0, { util: 1, use: grenade('frag') }, c => { r(c, '#16181b', .42, .12, .16, .2); r(c, '#8b97a5', .56, .14, .16, .05); o(c, '#4a6340', .5, .6, .29); r(c, '#ff5a3c', .24, .56, .52, .08); });
  def('flash', 'Flashbang', 'use', 1, 1, 20, 0, { util: 1, use: grenade('flash') }, c => can(c, '#c9ced6', '#5a8aff'));
  def('smoke', 'Smoke Grenade', 'use', 1, 1, 20, 0, { util: 1, use: grenade('smoke') }, c => can(c, '#6d7680', '#cfd6de'));
  def('gas', 'Sleep Gas', 'use', 1, 1, 45, 1, { util: 1, use: grenade('gas') }, c => can(c, '#3f7a55', '#b9f0c8'));
  def('stim', 'Focus Stim', 'use', 1, 1, 50, 1, { use: p => { if (p.focus >= 100) return false; p.focus = Math.min(100, p.focus + 50); F.text(p.x, p.y - 30, '+50 DEAD EYE', '#8fd0ff', p.level); return true; } }, c => { r(c, '#8b97a5', .08, .36, .06, .28); r(c, '#dfe6ea', .14, .42, .54, .16); r(c, '#4a9ae0', .22, .45, .3, .1); r(c, '#aeb8c2', .68, .485, .24, .035); });
  def('plate', 'Armor Plate', 'use', 2, 1, 60, 1, { use: p => { const mx = Math.max(p.maxArmor || 0, 40); if (p.armor >= mx) return false; p.maxArmor = mx; p.armor = Math.min(mx, (p.armor || 0) + 40); F.text(p.x, p.y - 30, '+40 ARMOR', '#8fd0ff', p.level); return true; } }, c => { pg(c, '#3d5a78', [.12, .2, .88, .2, .8, .82, .2, .82]); r(c, '#6f93b8', .2, .26, .6, .07); r(c, '#2a3f55', .46, .34, .08, .4); });
  const longGun = d => !(d.kind === 'pistol' || d.kind === 'smg');
  const gunIc = (c, d) => { const col = HP.RARITY[Math.min(d.rar, HP.RARITY.length - 1)].c, lg = longGun(d), b = '#7c8794';
    if (lg) { r(c, b, .05, .38, .88, .15); r(c, b, .05, .38, .15, .34); r(c, b, .44, .5, .07, .3); r(c, '#aeb8c2', .3, .3, .2, .07); r(c, col, .05, .34, .88, .04); }
    else { r(c, b, .14, .3, .7, .2); r(c, b, .2, .46, .15, .36); if (d.kind === 'smg') r(c, b, .5, .46, .09, .34); r(c, col, .14, .26, .7, .045); } };
  const D = it => it.wd ? { name: it.wd.name, cat: 'wpn', val: HP.weaponPrices.resale(it.wd), col: HP.RARITY[Math.min(it.wd.rar, HP.RARITY.length - 1)].c, rar: it.wd.rar, w: longGun(it.wd) ? 3 : 2, h: 1 } : IT[it.id];
  const icache = {};
  const icon = (it, noRot) => { const d = it.wd, rot = it.r && !noRot, key = (d ? 'w' + d.kind + d.rar : it.id) + (rot ? 'r' : ''); if (icache[key]) return icache[key];
    const S = 44, q = D(it), cv = document.createElement('canvas'); cv.width = q.w * S; cv.height = q.h * S; const c = cv.getContext('2d'); c.W = cv.width; c.H = cv.height; if (d) gunIc(c, d); else q.ic(c);
    let out = cv; if (rot) { out = document.createElement('canvas'); out.width = cv.height; out.height = cv.width; const c2 = out.getContext('2d'); c2.translate(out.width, 0); c2.rotate(Math.PI / 2); c2.drawImage(cv, 0, 0); }
    return icache[key] = out.toDataURL(); };

  // ---------- loot tables ----------
  const RW = [10, 6, 3, 1.1, .35];
  const baseQ = () => (G.tier || 0) * .04 + (P.diff || 0) * .25;
  // no two of the same thing in one pocket or box, if the table allows it
  const pickNew = (have, cw, q, rnd, maxRarity = 4) => { let id = pickItem(cw, q, rnd, maxRarity); for (let i = 0; i < 4 && have.some(h => (h.id || h) === id); i++) id = pickItem(cw, q, rnd, maxRarity); return id; };
  const pickItem = (cw, q, rnd, maxRarity = 4) => { const mid = G.mission ? G.mission.id : '', a = []; let tot = 0;
    for (const id in IT) { const d = IT[id], k = cw[d.cat]; if (!k || d.rar > maxRarity || (d.only && d.only.indexOf(mid) < 0)) continue; const w = k * RW[d.rar] * Math.pow(1 + q, d.rar) * (d.only ? 1.8 : 1); a.push([id, w]); tot += w; }
    let v = rnd() * tot; for (const [id, w] of a) { v -= w; if (v <= 0) return id; } return a.length ? a[a.length - 1][0] : 'cashroll'; };
  const bodyItems = (e, lt) => { const d = e.def, rnd = Math.random, big = e.vip || d.boss || d.xp >= 400, elite = !big && (d.xp >= 45 || d.officer);
    if (!big && !elite && rnd() > HP.clamp(.45 + (G.tier || 0) * .008 + (P.diff || 0) * .03, .4, .55)) return null;
    const q = baseQ() + (big ? 1.5 : elite ? .45 : 0), out = [], cw = d.officer ? { intel: 1, val: .5 } : e.type === 'heavy' ? { res: 1, val: .4 } : { val: 1, intel: .45, res: .8, use: .1 };
    let n = big ? 3 + (rnd() < .5 ? 1 : 0) : 1 + (rnd() < (elite ? .6 : .22) ? 1 : 0);
    if (d.medic) { out.push('medkit'); n--; } if (d.officer) { out.push(pickItem({ intel: 1 }, q, rnd)); n--; } if (big) { out.push(pickItem({ val: 1 }, q + .6, rnd)); n--; }
    while (n-- > 0) out.push(pickNew(out, cw, q, rnd, big ? 4 : elite ? 2 : 1));
    if (lt.util) out.push(lt.util); else if (HP.M.pickpocket >= 2) out.push(HP.pick(['frag', 'flash', 'smoke'])); if (lt.med) out.push('medkit');
    return out.map(id => ({ id })); };
  const B = HP.bag = { open: false, src: null, sel: null, t: 0, pend: [], hp: 0, alert: 0, bad: -1, msg: null, secW: 0 };
  const TCH = 'ontouchstart' in window, siege = () => !!(G.raid && G.mission && G.mission.id === 'endless');
  // the drag in progress (grid item or list row); paint() waits for it to end
  let dg = null;
  // on a touch screen the panel takes the controls' place: the buttons are parked off screen while it is open
  const hideBtns = on => { if (!TCH) return; for (const b of I.buttons) { if (on) { if (b.x > -9000) { b.bx0 = b.x; b.x = -99999; } } else if (b.x < -9000 && b.bx0 != null) b.x = b.bx0; } };
  const spawn = (kind, level, x, y, data) => { const a = HP.rand(0, 6.283), s = HP.rand(70, 150); G.pickups.push({ kind, level, x, y, data, t: 0, bob: Math.random() * 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, auto: 1 }); };
  const popCoins = (level, x, y, coins) => { coins = Math.round(coins); if (coins <= 0) return; const n = coins >= 30 ? 3 : coins >= 12 ? 2 : 1; let left = coins; for (let i = 0; i < n; i++) { const v = i === n - 1 ? left : Math.floor(coins / n); left -= v; spawn('coin', level, x, y, v); } };
  // gold and ammunition never need a search: they pop out of the man as he drops (outermost wrap, after rpg.js and live.js have had their say)
  { const dl0 = G.dropLoot; G.dropLoot = (e) => {
      dl0(e); const lt = e.loot; if (!lt || lt.items) return;
      let coins = lt.coins || 0; if (HP.M.pickpocket) coins = (coins || 6) * 2;
      const items = bodyItems(e, lt);
      B.pend.push({ e, t: e.noBlood ? .75 : .14, coins, ammo: !!lt.ammo, util: items ? null : lt.util, med: items ? false : !!lt.med });
      if ((items && items.length) || (!G.player.keycard && HP.carriesKeycard(e))) { e.loot = { items: items || [] }; e.looted = false; } else { e.loot = null; e.looted = true; }
    }; }

  // ---------- the bag grid ----------
  const dims = it => { const d = D(it); return it.r ? [d.h, d.w] : [d.w, d.h]; };
  const free = (b, x, y, w, h, skip) => { if (x < 0 || y < 0 || x + w > b.cols || y + h > b.rows) return false; for (const q of b.items) { if (q === skip) continue; const [ow, oh] = dims(q); if (x < q.x + ow && q.x < x + w && y < q.y + oh && q.y < y + h) return false; } return true; };
  const fitR = (b, it, skip) => { const [w, h] = dims(it); for (let y = 0; y <= b.rows - h; y++) for (let x = 0; x <= b.cols - w; x++) if (free(b, x, y, w, h, skip)) { it.x = x; it.y = y; return true; } return false; };
  const fit = (b, it, skip) => { const r0 = it.r ? 1 : 0; if (fitR(b, it, skip)) return true; const d = D(it); if (d.w !== d.h) { it.r = 1 - r0; if (fitR(b, it, skip)) return true; } it.r = r0; return false; };
  // ---------- stacks: catalogue items of one kind share one footprint and carry a count `n` (absent means 1); weapons are rolled and never stack ----------
  const STK = { res: 10, val: 5, intel: 5, use: 3 };
  const cap = it => { const d = it.wd ? null : IT[it.id]; return !d ? 1 : d.stk || (d.w * d.h >= 4 ? 2 : d.rar >= 3 ? 3 : STK[d.cat] || 1); };
  const cnt = it => it.wd ? 1 : Math.max(1, Math.floor(+it.n) || 1);
  const setN = (it, n) => { if (n > 1) it.n = n; else delete it.n; };
  const same = (a, b) => a !== b && !a.wd && !b.wd && a.id === b.id && !a.sec === !b.sec;
  // pour `it` into the stacks of `list` (the preferred one first); returns how many are left over and leaves that count on `it`
  const merge = (list, it, pref) => { let n = cnt(it); if (it.wd) return n; const go = q => { if (n <= 0 || !q || !same(it, q)) return; const m = Math.min(cap(q) - cnt(q), n); if (m > 0) { setN(q, cnt(q) + m); n -= m; } }; go(pref); for (const q of list) go(q); if (n > 0) setN(it, n); return n; };
  // into a list that is not the bag (a pile, a box, the floor)
  const put = (list, items) => { for (const it of items) if (merge(list, it)) list.push(it); };
  const total = a => a.reduce((s, it) => s + cnt(it), 0);
  const nx = it => cnt(it) > 1 ? ' <small class="bg-x">×' + cnt(it) + '</small>' : '';
  const stow = it => { if (!G.bag) return false; if (!merge(G.bag.items, it)) return true; if (!fit(G.bag, it)) return false; G.bag.items.push(it); return true; };
  const used = () => G.bag ? G.bag.items.reduce((a, it) => a + D(it).w * D(it).h, 0) : 0;
  const worth = a => a.reduce((s, it) => s + D(it).val * cnt(it), 0);
  B.stow = stow; B.fit = fit; B.icon = icon; B.used = used; B.cnt = cnt; B.cap = cap;

  // ---------- containers: auto-placed against north walls, the way hide.js places lockers ----------
  const TITLE = { safe: 'SAFE', desk: 'DESK DRAWER', locker: 'FOOTLOCKER', duffel: 'DUFFEL BAG', crate: 'CRATE', pile: 'DROPPED' };
  const hs = (x, y, k) => { const v = Math.sin(x * 91.7 + y * 271.3 + k * 37.1) * 43758.5453; return v - Math.floor(v); };
  function place(m) {
    const keep = [], add = (q, lv) => { if (q && q.x != null) keep.push({ x: q.x, y: q.y, level: q.level != null ? q.level : lv }); };
    for (const q of m.objectives || []) add(q); for (const q of G.pickups || []) add(q); add(m.start); for (const q of G.hides || []) add(q); for (const q of G.panels || []) add(q);
    for (const k of m.links || []) { add(k.a); add(k.b); } if (G.power) { for (const q of G.power.boxes || []) add({ x: q.sx, y: q.sy, level: q.level }); add(G.power.gen); }
    let seed = 7; for (let i = 0; i < m.id.length; i++) seed = (seed * 31 + m.id.charCodeAt(i)) >>> 0; const sk = seed % 89, all = [];
    const scan = (out, cap) => G.levels.forEach((L, lv) => {
      const cand = [], mine = all.filter(q => q.level === lv);
      for (let y = 2; y < L.h - 2; y++) for (let x = 2; x < L.w - 2; x++) {
        const t = L.P(x, y); if (t.solid || t.door || t.void || t.stairs || t.exfil || t.plat || !!t.outside !== out || !L.walkable(x, y)) continue;
        if (L.get(x, y - 1) !== '#' || !L.walkable(x, y + 1) || (!L.walkable(x - 1, y) && !L.walkable(x + 1, y))) continue;
        let bad = false; for (let dy = -1; dy <= 2 && !bad; dy++) for (let dx = -1; dx <= 1; dx++) if (L.P(x + dx, y + dy).door) { bad = true; break; }
        if (bad) continue; const px = (x + .5) * T, py = (y + .5) * T;
        if (keep.some(k => (k.level == null || k.level === lv) && HP.dist(k.x, k.y, px, py) < 110)) continue;
        if ((L.props || []).some(q => Math.abs(q.x - px) < 52 && Math.abs(q.y - py) < 52)) continue;
        cand.push({ x: px, y: py, k: hs(x, y, sk) });
      }
      cand.sort((a, b) => a.k - b.k);
      for (const q of cand) { if (mine.length >= cap || all.length >= 9) break; if (mine.some(b => HP.dist(b.x, b.y, q.x, q.y) < 7 * T)) continue; const b = { level: lv, x: q.x, y: q.y - 12, ax: q.x, ay: q.y + 6, k: q.k, out, items: [], opened: false, prog: 0, coins: 0 }; mine.push(b); all.push(b); }
    });
    scan(false, 4); if (all.length < 4) scan(true, 3);
    const rnd = rng(seed ^ ((HP.career ? HP.career().runs : 0) * 2654435761) ^ 0x9e3779b9), q0 = baseQ(); let safes = 0;
    all.forEach((b, i) => {
      const h = hs(b.x / T, b.y / T, sk + 5); let ty = b.out ? (h < .5 ? 'crate' : 'duffel') : h < .16 ? 'safe' : h < .4 ? 'desk' : h < .6 ? 'locker' : h < .8 ? 'duffel' : 'crate';
      if (!b.out && i === 0 && all.length >= 3) ty = 'safe'; if (ty === 'safe' && safes >= 2) ty = 'desk'; if (ty === 'safe') safes++; b.type = ty;
      const tb = { safe: [2, .75, { val: 1, intel: .5 }, .8], desk: [1, .5, { intel: 1, val: .6 }, .25], locker: [1, .6, { use: 1, res: .8 }, .1], duffel: [2, .4, { val: .8, res: .6, use: .5, intel: .3 }, .3], crate: [2, .5, { res: 1, use: .15 }, .2] }[ty];
      let n = tb[0] + (rnd() < tb[1] ? 1 : 0); while (n-- > 0) b.items.push({ id: pickNew(b.items, tb[2], q0 + tb[3], rnd) });
      if (ty === 'safe') b.coins = Math.round(40 + rnd() * 60 + (G.tier || 0) * 8);
    });
    G.boxes = all;
  }
  { const st0 = G.start; G.start = (m) => {
      st0(m); closeP(); fen(); G.bag = { cols: 5, rows: HP.clamp(P.bagRows || 4, 4, 6), items: [] }; B.pend = []; B.secW = 0; G.boxes = []; try { place(m); } catch (e) { G.boxes = []; }
      if (P.fence.kit > 0 && !B.noKit) { P.fence.kit--; for (const id of ['medkit', 'stim', 'frag', 'flash', 'smoke']) stow({ id }); HP.saveProfile(); }
    }; }
  const drawBox = (c, b) => {
    const op = b.opened, R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); }, el = (col, x, y, rx, ry) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
    c.save(); c.translate(b.x, b.y);
    if (b.type === 'safe') { R('rgba(0,0,0,.45)', -11, -8, 28, 24); R('#2b3038', -14, -12, 28, 24); R('#4a525c', -14, -12, 28, 2); R('#15181d', -14, 10, 28, 2); R(op ? '#07090c' : '#39414a', -10, -8, 20, 16); if (op) R('#39414a', 10, -10, 5, 20); else { c.strokeStyle = '#c9a860'; c.lineWidth = 1.5; c.beginPath(); c.arc(-2, 0, 4.5, 0, 7); c.stroke(); R('#c9a860', 5, -1, 4, 2); } }
    else if (b.type === 'desk') { R('rgba(0,0,0,.4)', -15, -6, 34, 17); R('#4a3524', -17, -9, 34, 17); R('#6a4c32', -17, -9, 34, 3); R('#3a2a1c', -15, -4, 14, 10); R('#3a2a1c', 1, -4, 14, 10); R('#c9a860', -9.5, 0, 3, 1.5); R('#c9a860', 6.5, 0, 3, 1.5); if (op) { R('#241a12', 1, 6, 14, 6); R('#0e0a07', 2, 7, 12, 4); } }
    else if (b.type === 'locker') { R('rgba(0,0,0,.4)', -14, -5, 32, 16); R('#3f4a36', -16, -8, 32, 16); R('#566349', -16, -8, 32, 2.5); R('#2a3224', -16, 5, 32, 3); R('#c9a860', -2, -2, 4, 5); if (op) R('#0b0d0a', -13, -5, 26, 5); }
    else if (b.type === 'duffel') { el('rgba(0,0,0,.4)', 2, 4, 16, 8); el('#2f3540', 0, 0, 16, 8); R('#12161c', -8, -7, 2.5, 14); R('#12161c', 5.5, -7, 2.5, 14); R(op ? '#07090c' : '#59626e', -11, op ? -2 : -.6, 22, op ? 4 : 1.2); }
    else if (b.type === 'crate') { R('rgba(0,0,0,.4)', -11, -10, 26, 24); R('#6b5236', -13, -13, 26, 24); c.strokeStyle = '#3d2e1e'; c.lineWidth = 2; c.strokeRect(-12, -12, 24, 22); if (op) R('#1c140c', -9, -9, 18, 16); else { c.beginPath(); c.moveTo(-12, -12); c.lineTo(12, 10); c.moveTo(12, -12); c.lineTo(-12, 10); c.stroke(); } }
    else { el('rgba(0,0,0,.4)', 1.5, 3, 9, 5); el('#6a5c44', 0, 0, 8, 6); R('#3a3428', -2, -8, 4, 4); }
    c.restore();
  };
  { const dh0 = G.drawHides; G.drawHides = (c, level, t) => {
      if (dh0) dh0(c, level, t); for (const b of G.boxes || []) if (b.level === level) drawBox(c, b);
    };
    // the gold marker and the safe's progress ring go in the beacon pass, above the wall tops
    const ds0 = G.drawSecurity; G.drawSecurity = (c, p, L, onS, t) => {
      if (ds0) ds0(c, p, L, onS, t);
      for (const b of G.boxes || []) {
        if (b.level !== p.level || !onS(b.x, b.y)) continue;
        if (!b.items.length || (L.seen && !L.seen[Math.floor(b.ay / T) * L.w + Math.floor(b.ax / T)])) continue;
        const pl = .5 + Math.sin(t * 4 + b.x) * .5, y = b.y - (b.type === 'pile' ? 14 : 22) - pl * 3, a = (b.opened ? .3 : .55) + pl * .4; c.fillStyle = `rgba(255,207,112,${a})`; c.beginPath(); c.moveTo(b.x, y - 5); c.lineTo(b.x + 4, y); c.lineTo(b.x, y + 5); c.lineTo(b.x - 4, y); c.closePath(); c.fill();
        if (b.type === 'safe' && !b.opened && b.prog > 0) { c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(b.x, b.y, 24, 0, 7); c.stroke(); c.strokeStyle = '#ffcf70'; c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, 24, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, b.prog / 2.5)); c.stroke(); }
      }
    }; }

  // ---------- the loot panel ----------
  const css = document.createElement('style'); css.textContent = `
  #bag{position:fixed;left:50%;bottom:max(6px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(55vw,470px);min-width:min(96vw,400px);max-width:calc(100vw - 8px);box-sizing:border-box;z-index:7;display:none;background:rgba(6,9,13,.94);border:1px solid rgba(255,207,112,.55);box-shadow:0 6px 30px rgba(0,0,0,.6);padding:6px 8px 8px;text-align:left;font-size:11px;color:#b9c2cd}
  #bag.bad{border-color:#ff4a3a}
  #bag button{padding:5px 9px;min-height:32px;font-size:10px;letter-spacing:.1em}#bag button:disabled{opacity:.3}
  .bg-head{display:flex;align-items:center;gap:8px;margin-bottom:5px}.bg-head b{color:#ffcf70;letter-spacing:.2em;font-size:11px;white-space:nowrap}.bg-head span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10.5px;color:#9aa5b2}
  .bg-body{display:flex;gap:8px}.bg-left{flex:1;min-width:0;display:flex;flex-direction:column}.bg-right{flex:none}
  .bg-sub{font-size:9px;letter-spacing:.24em;color:#7c8794;font-weight:800;margin:0 0 3px;white-space:nowrap}
  #bg-list{overflow-y:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.02)}
  .bg-row{display:flex;align-items:center;gap:6px;padding:2px 6px;min-height:35px;border-bottom:1px solid rgba(255,255,255,.07);border-left:3px solid #888;cursor:pointer}.bg-row img{width:26px;height:26px;object-fit:contain;flex:none}.bg-row span{flex:1;min-width:0}
  .bg-row b{display:block;font-size:11px;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bg-row em{font-style:normal;font-size:9px;color:#7c8794;letter-spacing:.1em;display:block}.bg-row i{font-style:normal;color:#ffcf70;font-weight:800;font-size:10.5px;white-space:nowrap}
  .bg-row.bad{background:rgba(255,60,50,.4)}.bg-empty{padding:10px 8px;color:#7c8794;font-size:10.5px;line-height:1.45}
  #bg-grid{position:relative;background-color:rgba(255,255,255,.03);background-image:linear-gradient(rgba(255,255,255,.13) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.13) 1px,transparent 1px);border-right:1px solid rgba(255,255,255,.13);border-bottom:1px solid rgba(255,255,255,.13);touch-action:none}
  .bg-it{position:absolute;border:1px solid;background:rgba(22,28,36,.95);cursor:pointer}.bg-it img{width:100%;height:100%;display:block;pointer-events:none}.bg-it.sel{outline:2px solid #fff;z-index:2;background:rgba(64,74,88,.97)}.bg-it.drag{z-index:3;opacity:.85;pointer-events:none}
  .bg-btns{display:flex;gap:4px;margin-top:5px}.bg-btns button{flex:1;padding:5px 2px}
  .fn-ic{width:30px;height:30px;object-fit:contain;flex:none}.sf-card.fn-card{display:flex;align-items:center;gap:7px;padding:5px 7px}.fn-tx{flex:1;min-width:0}.fn-card em{margin:1px 0 0}.fn-card button{flex:none;width:auto;margin:0;padding:5px 8px;min-height:36px;font-size:10px}.fn-need{display:block;font-size:10.5px;line-height:1.5}.sf-card .row button{padding:6px 9px;min-height:34px;font-size:10px}
  #bag.tch{width:min(96vw,540px);min-width:0;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}#bag.tch button{min-height:40px}#bag.tch .bg-row{min-height:42px}#bag.tch .bg-head{margin-bottom:4px}
  #bg-list.drop{border-color:#ffcf70;background:rgba(255,207,112,.1)}.bg-row.drag{opacity:.35}.bg-it.drag{opacity:.3}
  .bg-it.sec::after{content:'';position:absolute;right:2px;bottom:2px;width:6px;height:6px;border-radius:50%;background:#7fe0a0;box-shadow:0 0 0 1px #06090d}
  .bg-n{position:absolute;right:1px;bottom:1px;padding:0 3px;font-size:10px;line-height:13px;font-weight:800;font-style:normal;color:#fff;background:rgba(6,9,13,.9);border-radius:2px;pointer-events:none;letter-spacing:0}.bg-x{font-size:inherit;color:#e9edf2}.bg-it.stk.sec::after{bottom:auto;top:2px}
  .bg-ghost{position:fixed;z-index:9;pointer-events:none;border:1px solid;background:rgba(40,48,60,.9);opacity:.92;box-shadow:0 4px 14px rgba(0,0,0,.6)}.bg-ghost img{width:100%;height:100%;display:block}
  .bg-mark{position:absolute;pointer-events:none;z-index:1;border:2px solid #7fe0a0;background:rgba(127,224,160,.16);box-sizing:border-box}.bg-mark.no{border-color:#ff5a4a;background:rgba(255,90,74,.16)}
  @media (orientation:portrait){#bag,#bag.tch{width:96vw;min-width:0}}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'bag';
  el.innerHTML = '<div class="bg-head"><b id="bg-title"></b><span id="bg-info"></span><button data-bag="close">Close</button></div><div class="bg-body"><div class="bg-left"><div class="bg-sub" id="bg-st"></div><div id="bg-list"></div><div class="bg-btns"><button data-bag="all">Take all</button></div></div><div class="bg-right"><div class="bg-sub" id="bg-cap"></div><div id="bg-grid"></div><div class="bg-btns"><button data-bag="drop">Drop</button><button data-bag="use">Use</button><button data-bag="quick" hidden>Quick slot</button><button data-bag="split">Split</button><button data-bag="rot">Rotate</button></div></div></div>';
  document.body.appendChild(el);
  // a cell is a finger wide on a touch screen (40 px and up where the screen allows it)
  const cell = () => { const b = G.bag; if (!TCH) return Math.min(36, Math.floor(172 / b.rows)); return HP.clamp(Math.min(Math.floor((innerHeight - 132) / b.rows), Math.floor((Math.min(innerWidth * .96, 540) - 170) / b.cols)), 30, 44); };
  // what the left column holds: the source's items, then any weapon lying within reach
  const entries = () => { const p = G.player, s = B.src, a = s ? s.items.map(it => ({ it })) : []; for (const pk of G.pickups) if (pk.kind === 'weapon' && pk.level === p.level && HP.dist(pk.x, pk.y, p.x, p.y) < 74) a.push({ pk, it: { id: '_w', wd: pk.data } }); return a; };
  const goldPerCell = it => D(it).val * cnt(it) / (D(it).w * D(it).h);
  function takePriority(it) {
    const p = G.player, d = D(it);
    if ((it.id === 'medkit' && p.hp < p.maxHp - 4) || (d.util && p.util[it.id] < HP.M.utilCap)) return 2;
    if (G.bag.items.some(q => same(q, it) && cnt(q) < cap(q))) return 1;
    return 0;
  }
  function paint() {
    if (!B.open || (dg && dg.on)) return; const b = G.bag, s = B.src, cs = cell(), en = entries(), sel = b.items.indexOf(B.sel) >= 0 ? B.sel : (B.sel = null), sg = siege(); el.classList.toggle('tch', TCH);
    $('bg-title').textContent = s.kind === 'ground' ? 'BAG' : 'SEARCH'; $('bg-st').textContent = s.title; $('bg-cap').textContent = 'BAG ' + used() + '/' + b.cols * b.rows;
    const msg = B.msg && B.msg.t > performance.now() ? B.msg.s : null; el.classList.toggle('bad', !!msg);
    $('bg-info').innerHTML = msg ? `<b style="color:#ff6a5a;letter-spacing:.16em">${msg}</b>` : sel ? `<span style="color:${D(sel).col}">${D(sel).name}</span>${cnt(sel) > 1 ? ' ×' + cnt(sel) : ''} · ${CATS[D(sel).cat][0].toLowerCase()} · ${D(sel).val * cnt(sel)} gold · ${Math.round(goldPerCell(sel))} per slot${sg ? sel.sec ? ' · <span style="color:#7fe0a0">secured</span>' : ' · not secured yet' : ''}` : sg ? (b.items.some(it => !it.sec) ? worth(b.items.filter(it => !it.sec)) + ' gold of goods at risk · secured when the wave is cleared' : b.items.length ? 'all secured · ' + worth(b.items) + ' gold of goods' : 'secured each time a wave is cleared') : b.items.length ? 'carrying ' + worth(b.items) + ' gold of goods · lost if you fall' : 'yours only if you get out';
    const L = $('bg-list'); L.style.height = b.rows * cs + 'px';
    L.innerHTML = en.length ? en.map((q, i) => { const d = D(q.it); return `<div class="bg-row${B.bad === i ? ' bad' : ''}" data-bi="${i}" style="border-left-color:${d.col}"><img src="${icon(q.it, 1)}" alt=""><span><b style="color:${d.col}">${d.name}${nx(q.it)}</b><em>${q.pk ? 'ON THE FLOOR' : CATS[d.cat][0]} · ${d.w}x${d.h}</em></span><i>${d.val * cnt(q.it)}g</i></div>`; }).join('') : `<div class="bg-empty">${s.kind === 'ground' ? 'Nothing at your feet. Tap an item in the bag, then DROP, USE or ROTATE.' : 'Empty.'}</div>`;
    L.style.touchAction = L.scrollHeight > L.clientHeight + 2 ? 'pan-y' : 'none';
    const g = $('bg-grid'); g.style.width = b.cols * cs + 'px'; g.style.height = b.rows * cs + 'px'; g.style.backgroundSize = cs + 'px ' + cs + 'px';
    g.innerHTML = b.items.map((it, i) => { const [w, h] = dims(it); return `<div class="bg-it${it === sel ? ' sel' : ''}${sg && it.sec ? ' sec' : ''}${cnt(it) > 1 ? ' stk' : ''}" data-gi="${i}" style="left:${it.x * cs + 1}px;top:${it.y * cs + 1}px;width:${w * cs - 1}px;height:${h * cs - 1}px;border-color:${D(it).col}"><img src="${icon(it)}" alt="">${cnt(it) > 1 ? '<span class="bg-n">×' + cnt(it) + '</span>' : ''}</div>`; }).join('');
    const bt = k => el.querySelector('[data-bag="' + k + '"]'); const quick = bt('quick'); quick.hidden = !sel || !!sel.wd || !IT[sel.id]?.use;
    if (!quick.hidden) quick.textContent = P.quickUse === sel.id ? 'Unslot' : 'Quick slot';
    bt('split').disabled = !sel || cnt(sel) < 2; bt('all').disabled = !en.length; bt('drop').disabled = !sel; bt('rot').disabled = !sel || D(sel).w === D(sel).h; bt('use').disabled = !sel || !(sel.wd || IT[sel.id].use); bt('use').textContent = sel && sel.wd ? 'Equip' : 'Use';
  }
  const flash = (s, i) => { B.msg = { s, t: performance.now() + 900 }; B.bad = i == null ? -1 : i; HP.audio.play('ui', null, null, .6); HP.buzz && HP.buzz(30); paint(); setTimeout(() => { B.bad = -1; paint(); }, 950); };
  const ground = () => { const p = G.player, pile = (G.boxes || []).find(b => b.type === 'pile' && b.level === p.level && HP.dist(b.x, b.y, p.x, p.y) < 56); return pile ? { kind: 'pile', items: pile.items, title: 'DROPPED HERE', x: pile.x, y: pile.y, c: pile } : { kind: 'ground', items: [], title: 'AT YOUR FEET', x: p.x, y: p.y, level: p.level }; };
  const mkPile = (level, x, y, items) => { const near = (G.boxes || []).find(b => b.type === 'pile' && b.level === level && HP.dist(b.x, b.y, x, y) < 30); if (near) put(near.items, items); else G.boxes.push({ level, x, y, ax: x, ay: y, type: 'pile', items, opened: true, prog: 0, seen: 1 }); };
  function openP(src) { const p = G.player; if (!p || p.dead || G.done || U.screen !== 'play' || !G.bag) return false; if (B.open) closeP(); I.clearDesktopControls(); I.cancelTouchControls(); B.src = src || ground(); if (!src) U.hintOnUse('bagOpen'); B.open = true; B.sel = null; B.t = 0; B.hp = p.hp; B.alert = G.alert; B.msg = null; B.bad = -1; endDrag(); hideBtns(true); el.style.display = 'block'; paint(); return true; }
  function closeP() {
    if (!B.open) return; B.open = false; el.style.display = 'none'; endDrag(); hideBtns(false); const s = B.src; B.src = null; B.sel = null; if (!s) return;
    if (s.kind === 'body') { const e = s.e; e.looted = true; if (s.items.length) { const p = G.player, d = HP.dist(e.x, e.y, p.x, p.y) || 1, k = Math.min(1, 26 / d); mkPile(e.level, e.x + (p.x - e.x) * k, e.y + (p.y - e.y) * k, s.items.splice(0)); } }
    else if (s.kind === 'ground') { if (s.items.length) mkPile(s.level, s.x, s.y, s.items); }
    else if (s.kind === 'pile' && !s.items.length) { const i = G.boxes.indexOf(s.c); if (i >= 0) G.boxes.splice(i, 1); }
  }
  B.openP = openP; B.close = closeP; B.paint = paint;
  function take(q) {
    const p = G.player, s = B.src, it = q.it, d = D(it);
    if (q.pk) { if (G.pickups.indexOf(q.pk) < 0) return true; if (!stow(it)) return false; G.pickups.splice(G.pickups.indexOf(q.pk), 1); return true; }
    // grenades go to the belt and a medkit is used on a wound, one at a time; whatever is left of the stack goes in the bag
    let n = cnt(it); while (n > 0 && (d.util ? p.util[it.id] < HP.M.utilCap : it.id === 'medkit' && p.hp < p.maxHp - 4) && d.use(p)) n--;
    if (n > 0) { setN(it, n); if (!stow(it)) return false; }
    const i = s.items.indexOf(it); if (i >= 0) s.items.splice(i, 1); return true;
  }
  function useConsumable(it) {
    if (!it || !IT[it.id]?.use?.(G.player)) return false;
    if (cnt(it) > 1) setN(it, cnt(it) - 1);
    else { G.bag.items.splice(G.bag.items.indexOf(it), 1); if (B.sel === it) B.sel = null; }
    HP.audio.play('pickup', null, null, .6); return true;
  }
  const act = {
    quick: () => {
      const it = B.sel; if (!it || it.wd || !IT[it.id]?.use) return;
      P.quickUse = P.quickUse === it.id ? null : it.id; HP.saveProfile(); paint();
      if (P.quickUse) U.addFeed('Hold BAG to use ' + IT[it.id].name + '.', '#bcd5e0');
    },
    close: () => closeP(),
    all: () => { let miss = 0, got = 0; for (const q of entries().sort((a, b) => takePriority(b.it) - takePriority(a.it) || goldPerCell(b.it) - goldPerCell(a.it))) { if (take(q)) got++; else miss++; } if (got) HP.audio.play('pickup', null, null, .6); if (miss) flash('NO ROOM'); else paint(); },
    drop: () => { const it = B.sel, b = G.bag, p = G.player; if (!it) return; b.items.splice(b.items.indexOf(it), 1); B.sel = null; if (it.wd) G.pickups.push({ kind: 'weapon', level: p.level, x: p.x, y: p.y, data: it.wd, t: 0, bob: 0, vx: HP.rand(-40, 40), vy: HP.rand(-40, 40) }); else { delete it.x; delete it.y; it.r = 0; put(B.src.items, [it]); } paint(); },
    use: () => { const it = B.sel, b = G.bag, p = G.player; if (!it) return;
      if (it.wd) { b.items.splice(b.items.indexOf(it), 1); B.sel = null; const pk = { kind: 'weapon', level: p.level, x: p.x, y: p.y, data: it.wd, t: 0, bob: 0, vx: 0, vy: 0 }; G.pickups.push(pk); p.takeWeapon(pk); paint(); return; }
      if (!useConsumable(it)) { flash(it.id === 'medkit' ? 'FULL HEALTH' : 'ALREADY FULL'); return; } paint(); },
    split: () => {
      const it = B.sel; if (!it || cnt(it) < 2) return;
      const other = Object.assign({}, it), n = Math.floor(cnt(it) / 2);
      if (!fit(G.bag, other)) { flash('NO ROOM'); return; }
      setN(other, n); setN(it, cnt(it) - n); G.bag.items.push(other);
      B.sel = other; paint();
    },
    rot: () => { const it = B.sel, b = G.bag; if (!it) return; const r0 = it.r ? 1 : 0, x0 = it.x, y0 = it.y; it.r = 1 - r0; const [w, h] = dims(it); if (!free(b, x0, y0, w, h, it) && !fitR(b, it, it)) { it.r = r0; it.x = x0; it.y = y0; flash('NO ROOM'); return; } paint(); },
  };
  let dragged = false;
  el.addEventListener('click', ev => {
    if (dragged) { dragged = false; return; } const t = ev.target, bb = t.closest('[data-bag]');
    if (bb) { if (!bb.disabled && act[bb.dataset.bag]) act[bb.dataset.bag](); return; }
    const row = t.closest('.bg-row'); if (row) { const i = +row.dataset.bi, q = entries()[i]; if (!q) return; if (take(q)) { HP.audio.play(D(q.it).rar >= 3 ? 'loot_rare' : 'pickup', null, null, .6); paint(); } else flash('NO ROOM', i); return; }
    const gi = t.closest('.bg-it'); if (gi) { const it = G.bag.items[+gi.dataset.gi]; B.sel = B.sel === it ? null : it; paint(); return; }
    if (t.closest('#bg-grid') && B.sel) { B.sel = null; paint(); }
  });
  // drag: a bag item to another cell or back onto the list (drops it), a list row onto the grid (stows it in that cell). Tapping still does everything.
  let ghost = null, mark = null;
  function endDrag() { dg = null; if (ghost) { ghost.remove(); ghost = null; } if (mark) { mark.remove(); mark = null; } $('bg-list').classList.remove('drop'); }
  const inR = (r, x, y, m) => x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m;
  // the cell the dragged thing would land in, or null when the finger is off the grid
  const cellAt = (q, x, y) => { const g = $('bg-grid').getBoundingClientRect(), cs = cell(), b = G.bag, [w, h] = dims(q.it); if (!inR(g, x, y, cs * .45)) return null; const gx = q.kind === 'g' ? q.it.x * cs + x - q.x0 : x - g.left - w * cs / 2, gy = q.kind === 'g' ? q.it.y * cs + y - q.y0 : y - g.top - h * cs / 2 - (q.touch ? 18 : 0); return { x: HP.clamp(Math.round(gx / cs), 0, Math.max(0, b.cols - w)), y: HP.clamp(Math.round(gy / cs), 0, Math.max(0, b.rows - h)) }; };
  // the stack a dragged thing would pour into at that cell: one of its own kind under the footprint, with room left
  const stackAt = (b, it, x, y, w, h) => { if (it.wd) return null; for (const q of b.items) { if (!same(it, q) || cnt(q) >= cap(q)) continue; const [ow, oh] = dims(q); if (x < q.x + ow && q.x < x + w && y < q.y + oh && q.y < y + h) return q; } return null; };
  const overList = (x, y) => inR(el.querySelector('.bg-left').getBoundingClientRect(), x, y, 0);
  const lift = q => { const cs = cell(), [w, h] = dims(q.it), d = D(q.it), r0 = q.n.getBoundingClientRect(); q.gx = r0.left; q.gy = r0.top; q.on = true; q.n.classList.add('drag'); ghost = document.createElement('div'); ghost.className = 'bg-ghost'; ghost.style.width = w * cs - 1 + 'px'; ghost.style.height = h * cs - 1 + 'px'; ghost.style.borderColor = d.col; ghost.innerHTML = `<img src="${icon(q.it)}" alt="">${cnt(q.it) > 1 ? '<span class="bg-n">×' + cnt(q.it) + '</span>' : ''}`; document.body.appendChild(ghost); mark = document.createElement('div'); mark.className = 'bg-mark'; mark.style.display = 'none'; $('bg-grid').appendChild(mark); };
  const track = (q, x, y) => { const cs = cell(), [w, h] = dims(q.it), c = cellAt(q, x, y); ghost.style.left = (q.kind === 'g' ? q.gx + x - q.x0 : x - w * cs / 2) + 'px'; ghost.style.top = (q.kind === 'g' ? q.gy + y - q.y0 : y - h * cs / 2 - (q.touch ? 18 : 0)) + 'px';
    if (c) { mark.style.display = 'block'; mark.style.left = c.x * cs + 'px'; mark.style.top = c.y * cs + 'px'; mark.style.width = w * cs + 1 + 'px'; mark.style.height = h * cs + 1 + 'px'; mark.classList.toggle('no', !free(G.bag, c.x, c.y, w, h, q.kind === 'g' ? q.it : null) && !stackAt(G.bag, q.it, c.x, c.y, w, h)); } else mark.style.display = 'none';
    $('bg-list').classList.toggle('drop', q.kind === 'g' && !c && overList(x, y)); };
  const land = (q, x, y) => { const b = G.bag, it = q.it, c = cellAt(q, x, y), [w, h] = dims(it);
    if (q.kind === 'g') { if (b.items.indexOf(it) < 0) return; if (c) { const tg = free(b, c.x, c.y, w, h, it) ? null : stackAt(b, it, c.x, c.y, w, h);
        if (tg) { const m = Math.min(cap(tg) - cnt(tg), cnt(it)); setN(tg, cnt(tg) + m); if (m >= cnt(it)) { b.items.splice(b.items.indexOf(it), 1); if (B.sel === it) B.sel = tg; } else setN(it, cnt(it) - m); HP.audio.play('pickup', null, null, .5); }
        else if (free(b, c.x, c.y, w, h, it)) { it.x = c.x; it.y = c.y; } else if (c.x !== it.x || c.y !== it.y) flash('NO ROOM'); } else if (overList(x, y)) { B.sel = it; act.drop(); } return; }
    const s = B.src; if (!c || !s || (q.pk ? G.pickups.indexOf(q.pk) < 0 : s.items.indexOf(it) < 0)) return;
    // stacks of its kind fill first (the one it was dropped on before the others); what is left over takes the cell
    if (merge(b.items, it, stackAt(b, it, c.x, c.y, w, h))) { if (free(b, c.x, c.y, w, h)) { it.x = c.x; it.y = c.y; b.items.push(it); } else if (!stow(it)) { flash('NO ROOM', q.i); return; } }
    if (q.pk) G.pickups.splice(G.pickups.indexOf(q.pk), 1); else s.items.splice(s.items.indexOf(it), 1); HP.audio.play(D(it).rar >= 3 ? 'loot_rare' : 'pickup', null, null, .6); };
  el.addEventListener('pointerdown', ev => { if (!B.open || dg || (ev.pointerType === 'mouse' && ev.button)) return; const n = ev.target.closest('.bg-it'), row = n ? null : ev.target.closest('.bg-row'), base = { x0: ev.clientX, y0: ev.clientY, on: false, id: ev.pointerId, touch: ev.pointerType !== 'mouse' };
    if (n) { const it = G.bag.items[+n.dataset.gi]; if (it) dg = Object.assign(base, { kind: 'g', it, n }); }
    else if (row) { const i = +row.dataset.bi, q = entries()[i]; if (q) dg = Object.assign(base, { kind: 'l', it: q.it, pk: q.pk, i, n: row }); } });
  addEventListener('pointermove', ev => { if (!dg || ev.pointerId !== dg.id) return; if (!dg.on) { if (Math.hypot(ev.clientX - dg.x0, ev.clientY - dg.y0) < 9) return; lift(dg); } track(dg, ev.clientX, ev.clientY); });
  { const end = ev => { if (!dg || ev.pointerId !== dg.id) return; const q = dg; endDrag(); if (!q.on) return; dragged = true; setTimeout(() => { dragged = false; }, 60); if (B.open && ev.type === 'pointerup') land(q, ev.clientX, ev.clientY); paint(); };
    addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('resize', () => { if (B.open) { endDrag(); paint(); } }); }
  document.body.addEventListener('click', ev => { const b = ev.target.closest('[data-bag="pause"]'); if (!b) return; HP.go('resume'); openP(); });
  { const row = document.querySelector('#scr-pause .row'); if (row) { const b = document.createElement('button'); b.dataset.bag = 'pause'; b.textContent = 'Bag'; row.appendChild(b); } }
  addEventListener('keydown', ev => { if (ev.code === 'KeyB' && U.screen === 'play' && !HP.story?.cs?.open && !ev.ctrlKey && !ev.metaKey && !ev.repeat) { if (B.open) closeP(); else openP(); } });

  // ---------- searching ----------
  const openBox = (b) => { const p = G.player; if (!b.seen) { b.seen = 1; G.stats.loot = (G.stats.loot || 0) + 1; } b.opened = true; if (!b.items.length) { F.text(b.x, b.y - 26, 'EMPTY', '#889', b.level); return; } if (b.type !== 'pile') { HP.audio.play('door', b.x, b.y, .35, 1.5); G.noise(b.x, b.y, b.level, 70, 'step', null); } openP({ kind: b.type === 'pile' ? 'pile' : 'box', items: b.items, title: TITLE[b.type], x: b.ax, y: b.ay, c: b }); HP.audio.play('pickup', null, null, .4); p.an.sq.x = .92; };
  const crack = (b) => { b.opened = true; b.prog = 0; fen().safes++; HP.audio.play('door', b.x, b.y, .7, .7); HP.audio.play('loot_rare', null, null, .7); F.ring(b.x, b.y, 70, '255,207,112', b.level, .6); F.text(b.x, b.y - 30, 'SAFE OPEN', '#ffcf70', b.level, true); G.noise(b.x, b.y, b.level, 190, 'step', null); popCoins(b.level, b.ax, b.ay, b.coins); b.coins = 0; if (b.items.length) openBox(b); else b.seen = 1; };
  PP.lootBody = function (e) {
    HP.collectKeycard(this, e);
    const lt = e.loot; if (!lt || !lt.items || !lt.items.length) { e.looted = true; return; }
    if (!e.bagSeen) { e.bagSeen = 1; G.stats.loot = (G.stats.loot || 0) + 1; if (HP.M.pickpocket >= 3) this.focus = Math.min(100, this.focus + 15); }
    this.an.sq.x = .9; HP.audio.play('pickup', null, null, .5); openP({ kind: 'body', items: lt.items, title: (e.name || 'BODY').toUpperCase(), x: e.x, y: e.y, e });
  };
  { const up0 = PP.update; PP.update = function (dt, rdt) {
      const cx = this.ctx, bx = cx && cx.kind === 'bagc' ? cx.c : null;
      if (B.open && I.pressed.action) { delete I.pressed.action; closeP(); }
      else if (I.pressed.action && bx) { delete I.pressed.action; if (bx.type === 'safe' && !bx.opened) F.text(bx.x, bx.y - 30, 'HOLD TO CRACK', '#ffcf70', this.level); else openBox(bx); }
      // a safe opens while ACT is held beside it
      if (bx && bx.type === 'safe' && !bx.opened && I.held.action && this.state === 'normal' && !this.dead) { const t0 = bx.prog; bx.prog += rdt || dt; if (Math.floor(t0 / .6) !== Math.floor(bx.prog / .6)) { G.noise(bx.x, bx.y, bx.level, 150, 'step', null); HP.audio.play('ui', bx.x, bx.y, .5, .7); F.p({ x: bx.x - 2, y: bx.y, vx: HP.rand(-20, 20), vy: HP.rand(-30, -10), life: .4, size: 1.4, color: '255,207,112', layer: 2, kind: 'spark', level: bx.level, drag: 3 }); } if (bx.prog >= 2.5) crack(bx); }
      else for (const b of G.boxes || []) if (b.prog > 0 && !b.opened) b.prog = Math.max(0, b.prog - (rdt || dt) * 2);
      up0.call(this, dt, rdt);
      if (this.state !== 'normal' || this.dead || this.hostage || this.hidden || this.drag || B.open) return; const c = this.ctx; if (c && c.kind !== 'vault' && c.kind !== 'drag') return;
      let best = null, bd = Infinity, bestScore = Infinity;
      for (const b of G.boxes || []) {
        if (b.level !== this.level || (!b.items.length && b.opened)) continue;
        const d = HP.dist(this.x, this.y, b.ax, b.ay);
        if (d >= 50) continue;
        // Keep the displayed box through small movements. A held safe stays selected while in reach.
        if (b === bx && b.type === 'safe' && !b.opened && I.held.action) { best = b; bd = d; break; }
        const score = d - (b === bx ? 8 : 0);
        if (score < bestScore) { best = b; bd = d; bestScore = score; }
      }
      if (!best || G.enemies.some(e => !e.dead && e.state === 'combat' && e.level === this.level && e.seen)) return;
      if (c && c.kind === 'drag' && HP.dist(this.x, this.y, c.e.x, c.e.y) < bd) return;
      this.ctx = { label: best.type === 'safe' && !best.opened ? 'CRACK' : 'SEARCH', kind: 'bagc', c: best };
    }; }

  // once the new pickups are secured they close up with the secured stacks of their kind
  const compact = () => { const a = G.bag.items; for (let i = a.length - 1; i > 0; i--) { const it = a[i]; if (!merge(a.slice(0, i), it)) { if (B.sel === it) B.sel = null; a.splice(i, 1); } } };
  // ---------- per-frame: drops, the long magnet, the open panel, checkpoints ----------
  { const us0 = G.updateSecurity; G.updateSecurity = (dt) => {
      us0(dt); const p = G.player; if (!p || !G.bag) return; const L = G.levels[p.level];
      for (let i = B.pend.length - 1; i >= 0; i--) { const q = B.pend[i]; q.t -= dt; if (q.t > 0) continue; B.pend.splice(i, 1); const e = q.e; popCoins(e.level, e.x, e.y, q.coins); if (q.ammo) spawn('ammo', e.level, e.x, e.y); if (q.util) spawn('util', e.level, e.x, e.y, q.util); if (q.med) spawn('medkit', e.level, e.x, e.y); }
      if (!p.dead) for (const pk of G.pickups) { if (!pk.auto || pk.level !== p.level || pk.t < .5 || (pk.kind === 'medkit' && p.hp >= p.maxHp)) continue; const d = HP.dist(pk.x, pk.y, p.x, p.y); if (d < 78 || d > 175 || !L.los(pk.x, pk.y, p.x, p.y)) continue; const k = Math.min(1, 330 * dt / d); pk.x += (p.x - pk.x) * k; pk.y += (p.y - pk.y) * k; }
      if (B.open) { B.t += dt / Math.max(.05, F.timeScale || 1); F.slowmo(.3, .15); const s = B.src;
        if (p.dead || G.done || U.screen !== 'play' || p.state !== 'normal' || p.hp < B.hp - .01 || (G.alert === 3 && B.alert < 3) || (I.move.mag > .35 && B.t > .3) || I.pressed.fire || I.pressed.roll || I.pressed.melee || HP.dist(p.x, p.y, s.x, s.y) > 100) { const hit = p.hp < B.hp - .01; closeP(); if (hit && !p.dead) F.text(p.x, p.y - 44, 'BAG CLOSED', '#ff9a6a', p.level); }
        else { B.hp = p.hp; B.alert = Math.min(B.alert, G.alert); } }
      // the siege has no exfil: the bag is secured each time a wave is cleared, and only what came after that is at risk
      if (siege() && !G.done && !p.dead) { const cl = G.raid.wave - (G.enemies.some(e => !e.dead && !e.gdSurr) ? 1 : 0); if (cl > B.secW) { B.secW = cl; HP.settlement?.secure(cl); let n = 0; for (const it of G.bag.items) if (!it.sec) { it.sec = 1; n += cnt(it); } if (n) { compact(); U.addFeed('BAG SECURED  ' + n + ' item' + (n > 1 ? 's' : ''), '#7fe0a0'); if (B.open) paint(); } } }
    }; }
  // Capture the pack and world in the same frame as cash, stats and position.
  // The first checkpoint write already contains everything needed to recover.
  B.snapshot = cp => {
    if (!G.bag) return null;
    const boxes = (G.boxes || []).map(b => ({
      level:b.level, x:b.x, y:b.y, ax:b.ax, ay:b.ay, k:b.k, out:b.out, type:b.type,
      items:b.items, opened:b.opened, seen:b.seen || 0, coins:b.coins || 0, prog:0
    }));
    const pile = (level, x, y, items, seen) => boxes.push({
      level, x, y, ax:x, ay:y, type:'pile', items, opened:true, seen:seen ? 1 : 0, coins:0, prog:0
    });
    // Only untracked bodies need a fallback pile. Tracked bodies keep their pockets.
    const tracked = new Set(cp.contacts?.bodies?.map(b => b.idx) || []);
    for (const e of G.enemies) {
      if (e.dead && !tracked.has(e.idx) && !e.gdStash && e.loot?.items?.length)
        pile(e.level, e.x, e.y, e.loot.items, e.bagSeen);
    }
    if (B.open && B.src?.kind === 'ground' && B.src.items.length)
      pile(B.src.level, B.src.x, B.src.y, B.src.items, 1);
    const pending = B.pend.map(q => ({ ...q, e:{level:q.e.level, x:q.e.x, y:q.e.y} }));
    return structuredClone({ items:G.bag.items, boxes, pending });
  };
  { const go0 = HP.go; HP.go = (w) => { closeP(); const cpGo = w === 'checkpoint' || w === 'continue'; B.noKit = cpGo; try { go0(w); } finally { B.noKit = false; } const cp = G.cp; if (cpGo && cp && cp.bag && G.bag && U.screen === 'play') { const q = JSON.parse(JSON.stringify(cp.bag)); G.bag.items = q.items; G.boxes = q.boxes; B.pend = q.pending || []; } };
    const pa0 = HP.pause; HP.pause = () => { closeP(); pa0(); }; }

  // ---------- HUD: tap the vitals to open the bag; a quiet count beneath them ----------
  {
    let pressing = null;
    function releaseBag(id, x, y, cancelled) {
      const q = pressing; if (!q || q.id !== id) return; pressing = null;
      if (cancelled || Math.hypot(q.x-x,q.y-y)>18 || U.screen !== 'play' || B.open || G.done || G.player !== q.player || q.player.dead) return;
      if (performance.now()-q.start < 450) { openP(); return; }
      const item = G.bag.items.find(it => it.id === P.quickUse && !it.wd);
      if (!item) U.addFeed('No ' + (IT[P.quickUse]?.name || 'item') + ' in bag.', '#c5cdd8');
      else if (!useConsumable(item)) U.addFeed('Already full.', '#c5cdd8');
    }
    addEventListener('mouseup', e => releaseBag(null,e.clientX,e.clientY,false));
    for (const name of ['touchend','touchcancel']) addEventListener(name,e=>{
      for (const t of e.changedTouches) releaseBag(t.identifier,t.clientX,t.clientY,name==='touchcancel');
    });
    addEventListener('blur', () => { pressing = null; });
    const tap0 = U.hudTap; U.hudTap = (x, y) => { if (U.screen === 'play' && B.open) { closeP(); return !(TCH && (I.lefty ? x > innerWidth * .55 : x < innerWidth * .45)); } const r = U.bagR; if (U.screen === 'play' && r && x > r[0] && x < r[2] && y >= r[1] && y < r[3]) {
      if (IT[P.quickUse]?.use) pressing = {id:I.hudContact ?? null, x, y, start:performance.now(), player:G.player};
      else openP(); return true; } return tap0(x, y); };
    const d0 = U.draw; U.draw = (c, W, H, rdt) => { hideBtns(B.open && U.screen === 'play'); d0(c, W, H, rdt); if (U.screen !== 'play' || !G.bag || !G.bag.items.length) return; const s = I.uiScale || 1, p = G.player, b = G.bag, n = used(), full = n >= b.cols * b.rows; c.font = `800 ${8 * s}px system-ui,-apple-system,Segoe UI,sans-serif`; c.textAlign = 'left'; c.fillStyle = full ? '#ff9a6a' : '#c9a860'; c.fillText('BAG ' + n + '/' + b.cols * b.rows + (IT[P.quickUse]?.use ? ' · HOLD ' + IT[P.quickUse].name.toUpperCase() : ''), (U.bagR?.[0] || 0) + 8 + (p.keycard ? 50 * s : 0), (U.bagR?.[3] || 80) - 6 * s, Math.max(32, (U.bagR?.[2] || 170) - (U.bagR?.[0] || 0) - (p.keycard ? 50 * s : 0) - 12)); }; }

  // ---------- extraction: the bag is yours only if you get out ----------
  const GOALS = [
    ['ext10', 'Light Fingers', 'Extract 10 items.', () => fen().ext >= 10, 150, 0, 0], ['ext50', 'Bagman', 'Extract 50 items.', () => fen().ext >= 50, 500, 20, 0], ['ext200', 'Clean Out', 'Extract 200 items.', () => fen().ext >= 200, 1500, 60, 1],
    ['mule', 'Pack Mule', 'Extract 10 items in one contract.', () => fen().best >= 10, 300, 10, 0], ['safe3', 'Tumblers', 'Crack 3 safes.', () => fen().safes >= 3, 200, 0, 0], ['safe15', 'Boxman', 'Crack 15 safes.', () => fen().safes >= 15, 600, 40, 2],
    ['val2k', 'Moving Goods', 'Fence 2,000 gold of goods.', () => fen().gold >= 2000, 0, 25, 0], ['val10k', 'Wholesale', 'Fence 10,000 gold of goods.', () => fen().gold >= 10000, 800, 0, 1], ['ord5', 'Reliable', 'Fill 5 fence orders.', () => fen().orders >= 5, 400, 0, 1],
  ];
  HP.LOOT_GOALS = GOALS;
  const goalTxt = g => [g[4] ? g[4] + ' gold' : '', g[5] ? g[5] + ' salvage' : '', g[6] ? g[6] + ' upgrade token' + (g[6] > 1 ? 's' : '') : ''].filter(Boolean).join(' · ');
  const checkGoals = () => { const f = fen(), got = []; for (const g of GOALS) if (!f.goals[g[0]] && g[3]()) { f.goals[g[0]] = 1; P.gold += g[4]; P.salv = (P.salv || 0) + g[5]; f.tokens += g[6]; got.push(g); } return got; };
  { const r0 = U.results; U.results = (win) => {
      closeP(); const f = fen(), b = G.bag, all = b ? b.items.filter(it => !it.wd?.stash) : [], sg = !win && siege(), items = win ? all : sg ? all.filter(it => it.sec) : [], n = total(items), lost = total(all) - n, val = worth(items), keep = win || n > 0; let extra = '';
      if (keep && n) { let sold = 0;
        for (const it of items) {
          if (!it.wd) { P.loot[it.id] = (P.loot[it.id] || 0) + cnt(it); continue; }
          if (!HP.storeFind(it.wd)) sold++;
        }
        f.ext += n; f.val += val; f.best = Math.max(f.best, n); const C = HP.career ? HP.career() : null; if (C) { C.loot = (C.loot || 0) + n; C.lootVal = (C.lootVal || 0) + val; } if (sold) extra = ' · stash full, ' + sold + ' weapon' + (sold > 1 ? 's' : '') + ' sold';
      }
      const goals = keep ? checkGoals() : []; if (b) b.items = [];
      r0(win);
      const rl = $('res-loot'), rs = $('res-stats');
      if (rl && n) rl.insertAdjacentHTML('beforeend', `<br>${sg ? 'SECURED' : 'EXTRACTED'}: <b style="color:#ffcf70">${n} item${n > 1 ? 's' : ''}</b> worth <b style="color:#ffcf70">${val} gold</b>${extra} · sell them at the Fence`);
      if (rl && lost) rl.insertAdjacentHTML('beforeend', `<br><b style="color:#ff6a5a">${G.cp ? 'AT FAILURE' : 'LOST IN THE FIELD'}: ${lost} item${lost > 1 ? 's' : ''}</b>${sg ? ' · picked up after the last cleared wave' : ''}`);
      if (rs) rs.insertAdjacentHTML('beforeend', (n ? `<div class="bonus"><span>${sg ? 'Loot secured' : 'Loot extracted'}</span><b>${n} · ${val} gold</b></div>` : '') + (lost ? `<div class="bonus"><span>${G.cp ? 'Bag at failure' : 'Loot lost'}</span><b>${lost}</b></div>` : '') + goals.map(g => `<div class="bonus"><span>LOOT GOAL · ${g[1]}</span><b>+${goalTxt(g)}</b></div>`).join(''));
      HP.saveProfile();
    }; }

  // ---------- the Fence ----------
  const have = id => (P.loot || {})[id] || 0;
  const addRep = n => { if (HP.addRep) HP.addRep(n); else P.rep = (P.rep || 0) + Math.round(n); };
  const sell = (id, n) => { const d = IT[id], f = fen(); n = Math.min(n, have(id)); if (!d || n <= 0) return 0; P.loot[id] -= n; if (P.loot[id] <= 0) delete P.loot[id]; P.gold += d.val * n; if (d.salv) P.salv = (P.salv || 0) + d.salv * n; if (d.rep) addRep(d.rep * n); f.gold += d.val * n; f.sold += n; return n; };
  const CH = { dmg: [4, 8], reload: [6, 12], hp: [12, 25], noise: [8, 14], speed: [4, 7], vis: [5, 10], focus: [10, 18], armor: [12, 25] };
  const mkCharm = (name, k) => { k = k || HP.pick(Object.keys(CH)); const v = HP.randi(CH[k][0], CH[k][1]); return { name, st: [[k, v]], rar: v > (CH[k][0] + CH[k][1]) / 2 ? 2 : 1 }; };
  const orders = () => {
    const rnd = rng(dayN() * 2749 + 71), un = HP.unlocked ? HP.unlocked() : [], pool = f => { const a = Object.keys(IT).map(k => IT[k]).filter(d => d.cat !== 'use' && (!d.only || d.only.some(m => un.indexOf(m) >= 0)) && f(d)); return a.length ? a : [IT.watch]; }, pk = a => a[Math.floor(rnd() * a.length)];
    const sum = need => need.reduce((s, q) => s + IT[q[0]].val * q[1], 0), rd = v => Math.round(v / 10) * 10, out = [];
    { const need = [[pk(pool(d => d.rar <= 1 && d.cat === 'val')).id, 2 + Math.floor(rnd() * 2)], [pk(pool(d => d.rar <= 1 && d.cat === 'res')).id, 1 + Math.floor(rnd() * 2)]]; out.push({ need, gold: rd(sum(need) * 1.6) + 60, salv: 10 }); }
    { const need = [[pk(pool(d => d.rar >= 1 && d.rar <= 2 && d.cat === 'val')).id, 2], [pk(pool(d => d.cat === 'intel' && d.rar <= 2)).id, 1]], ch = rnd() < .5; out.push({ need, gold: rd(sum(need) * 1.5), charm: ch ? 1 : 0, tok: ch ? 0 : 1 }); }
    { const need = [[pk(pool(d => d.rar <= 1 && d.cat === 'val')).id, 3], [pk(pool(d => d.rar >= 2 && d.rar <= 3)).id, 1]], wid = pk(['smg', 'rifle', 'shotgun', 'dmr', 'pdw', 'revolver', 'auto12'].filter(k => HP.WEAPONS[k])); out.push(Object.assign({ need, gold: rd(sum(need) * 1.4) }, (P.bagRows || 4) < 6 ? { row: 1 } : { wpn: wid })); }
    return out; };
  const odone = () => { const f = fen(); if (f.od.day !== dayN()) f.od = { day: dayN(), done: {} }; return f.od.done; };
  const rewTxt = q => [q.gold ? q.gold + ' gold' : '', q.salv ? q.salv + ' salvage' : '', q.charm ? 'a charm' : '', q.tok ? 'upgrade token' : '', q.row ? 'BAG +1 ROW' : '', q.wpn ? 'Black Label ' + HP.WEAPONS[q.wpn].name : ''].filter(Boolean).join(' + ');
  const needTxt = need => need.map(([id, n]) => `<span class="fn-need" style="color:${have(id) >= n ? '#7fd0a0' : '#c9d1db'}">${Math.min(have(id), n)}/${n} ${IT[id].name}</span>`).join('');
  const canFill = need => need.every(([id, n]) => have(id) >= n);
  const spend = need => { for (const [id, n] of need) { P.loot[id] -= n; if (P.loot[id] <= 0) delete P.loot[id]; } };
  const RECIPES = [
    { n: 'Upgrade Token', need: [['parts', 3], ['glass', 1]], d: 'Raises one stash weapon a tier, up to Black Label. Spend it in the Armory.', fn: () => { fen().tokens++; } },
    { n: 'Plated Charm', need: [['kevlar', 4]], d: 'A charm with 12 to 25 armor. Carry it from the Market tab.', ok: () => (P.charms || []).length < 8, fn: () => { (P.charms || (P.charms = [])).push(mkCharm('Kevlar Token', 'armor')); } },
    { n: 'Focus Charm', need: [['circuit', 2], ['wire', 3]], d: 'A charm that stretches DEAD EYE by 10 to 18%.', ok: () => (P.charms || []).length < 8, fn: () => { (P.charms || (P.charms = [])).push(mkCharm('Wired Token', 'focus')); } },
    { n: 'Field Kit', need: [['chem', 2], ['powder', 2]], d: 'Your next contract starts with a medkit, a stim and one of each grenade in the bag.', ok: () => fen().kit < 3, fn: () => { fen().kit++; } },
  ];
  function reservedForOrders() {
    const reserved = {}, done = odone();
    orders().forEach((order, i) => {
      if (!done[i]) for (const [id, units] of order.need) reserved[id] = (reserved[id] || 0) + units;
    });
    return reserved;
  }
  const surplus = (id, reserved) => Math.max(0, have(id) - (reserved[id] || 0));
  HP.addSfTab('fence', 'Fence', { html: () => {
    const f = fen(), od = orders(), dn = odone(), ids = Object.keys(P.loot).filter(id => IT[id] && P.loot[id] > 0), full = P.stash.length >= STASH_MAX; let total = 0; for (const id of ids) total += IT[id].val * P.loot[id];
    const oc = (q, i) => { const ok = canFill(q.need) && !dn[i] && !(q.wpn && full); return `<div class="sf-card${dn[i] ? ' lock' : ok ? ' can' : ''}" style="cursor:default"><b style="color:#ffcf70">ORDER ${i + 1}</b><em>${dn[i] ? 'delivered' : 'pays ' + rewTxt(q)}</em>${needTxt(q.need)}<div class="row" style="margin-top:5px"><button data-sf="fo:${i}"${ok ? '' : ' disabled'}>Deliver</button></div></div>`; };
    const ic = id => { const d = IT[id], n = P.loot[id]; return `<div class="sf-card fn-card" data-sf="fs:${id}" style="border-left:3px solid ${d.col}"><img class="fn-ic" src="${icon({ id })}" alt=""><div class="fn-tx"><b style="color:${d.col}">${d.name} <span style="color:#e9edf2">×${n}</span></b><em>${d.val} gold${d.salv ? ' · +' + d.salv + ' salv' : ''}${d.rep ? ' · +' + d.rep + ' rep' : ''}</em></div>${n > 1 ? `<button data-sf="fsx:${id}">All</button>` : ''}</div>`; };
    const reserved = reservedForOrders();
    const cat = k => { const a = ids.filter(id => IT[id].cat === k); if (!a.length) return ''; const v = a.reduce((s, id) => s + IT[id].val * surplus(id, reserved), 0), n = a.reduce((s, id) => s + P.loot[id], 0); return `<div class="sf-bar" style="margin:10px 0 5px"><span class="sf-h" style="margin:0;color:${CATS[k][1]}">${CATS[k][0]} · ${n}</span><button data-sf="fsa:${k}"${v ? '' : ' disabled'}>Sell surplus · ${v} gold</button></div><div class="sf-grid">${a.map(ic).join('')}</div>`; };
    const rc = (q, i) => { const ok = canFill(q.need) && (!q.ok || q.ok()); return `<div class="sf-card${ok ? ' can' : ''}" style="cursor:default"><b>${q.n}</b>${needTxt(q.need)}<span style="color:#7c8794">${q.d}</span><div class="row" style="margin-top:5px"><button data-sf="fc:${i}"${ok ? '' : ' disabled'}>Craft</button></div></div>`; };
    const gl = GOALS.map(g => `<div class="sf-card${f.goals[g[0]] ? ' on' : ' lock'}" style="cursor:default"><b>${g[1]}</b><em>${f.goals[g[0]] ? 'earned' : goalTxt(g)}</em>${g[2]}</div>`).join('');
    return `<div class="sf-bar"><span>${P.gold} gold · <b style="color:#8fd0ff">${P.salv || 0} salvage</b> · secured goods worth <b style="color:#ffcf70">${total} gold</b> · bag 5×${P.bagRows || 4} · ${f.tokens} upgrade token${f.tokens === 1 ? '' : 's'} · ${f.kit} field kit${f.kit === 1 ? '' : 's'}</span></div>
      <div class="sf-h" style="color:#ffcf70">FENCE ORDERS · TODAY</div><div class="sf-grid">${od.map(oc).join('')}</div><p style="max-width:none;font-size:11px;color:#7c8794">Sell surplus keeps the goods needed for today’s undelivered orders. Tap an individual item to sell it separately.</p>
      <div class="sf-h" style="margin-top:12px;color:#ffcf70">SECURED LOOT · TAP A CARD TO SELL ONE</div>${ids.length ? ['val', 'intel', 'res', 'use'].map(cat).join('') : '<p style="max-width:none;font-size:11.5px;margin:0">Nothing secured. What is in your bag when you reach the exfil lands here; if you fall, it stays in the field.</p>'}
      <div class="sf-h" style="margin-top:14px;color:#7fd0a0">WORKSHOP</div><div class="sf-grid" style="grid-template-columns:repeat(4,1fr)">${RECIPES.map(rc).join('')}</div>
      <div class="sf-h" style="margin-top:12px;color:#8fd0ff">LOOT GOALS · ${GOALS.filter(g => f.goals[g[0]]).length}/${GOALS.length}</div><div class="sf-grid" style="grid-template-columns:repeat(4,1fr)">${gl}</div><p style="max-width:none;font-size:11px;color:#7c8794">${f.ext} items extracted · ${f.gold} gold fenced · ${f.safes} safes cracked · ${f.orders} orders filled</p>`; } });
  { const a0 = HP.sfAct; HP.sfAct = (a, k, v) => {
      const f = fen();
      if (k === 'fs' || k === 'fsx') { if (sell(v, k === 'fs' ? 1 : have(v))) HP.audio.play('coin'); checkGoals(); return true; }
      if (k === 'fsa') { let n = 0; const reserved = reservedForOrders(); for (const id of Object.keys(P.loot)) if (IT[id] && IT[id].cat === v) n += sell(id, surplus(id, reserved)); if (n) HP.audio.play('coin'); checkGoals(); return true; }
      if (k === 'fo') { const q = orders()[+v], dn = odone(); if (!q || dn[v] || !canFill(q.need) || (q.wpn && P.stash.length >= STASH_MAX)) return true; spend(q.need); dn[v] = 1; f.orders++; f.gold += q.need.reduce((s, x) => s + IT[x[0]].val * x[1], 0);
        P.gold += q.gold || 0; P.salv = (P.salv || 0) + (q.salv || 0); f.tokens += q.tok || 0; if (q.charm) { if ((P.charms || (P.charms = [])).length < 8) P.charms.push(mkCharm('Fence\'s Favour')); else P.salv += 30; } if (q.row) P.bagRows = Math.min(6, (P.bagRows || 4) + 1); if (q.wpn) P.stash.push({ id: q.wpn, rar: 3, affix: HP.pick(Object.keys(HP.AFFIX)) });
        HP.audio.play('loot_rare'); checkGoals(); return true; }
      if (k === 'fc') { const q = RECIPES[+v]; if (!q || !canFill(q.need) || (q.ok && !q.ok())) return true; spend(q.need); q.fn(); HP.audio.play('loot_rare'); return true; }
      if (k === 'ftok') { const s = P.stash[HP.sfSel()]; if (s && !s.uniq && s.rar < 3 && f.tokens > 0) { f.tokens--; s.rar++; delete s.fieldGold; if (!s.affix) s.affix = HP.pick(Object.keys(HP.AFFIX)); HP.audio.play('loot_rare'); } return true; }
      return a0 ? a0(a, k, v) : false;
    };
    const x0 = HP.sfArmExtra; HP.sfArmExtra = (s, sel) => { const f = fen(), base = x0 ? x0(s, sel) : ''; if (!s || !f.tokens) return base; const ok = !s.uniq && s.rar < 3; return base + `<div class="sf-bar"><button data-sf="ftok"${ok ? '' : ' disabled'}>Use upgrade token · +1 tier</button><span>${f.tokens} token${f.tokens === 1 ? '' : 's'} from the Fence workshop. Works up to Black Label.</span></div>`; }; }
})();
