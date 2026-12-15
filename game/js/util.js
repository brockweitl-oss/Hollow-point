// Hollow Point - shared helpers
'use strict';
const HP = window.HP = {};
HP.TAU = Math.PI * 2;
HP.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
HP.lerp = (a, b, t) => a + (b - a) * t;
HP.rand = (a, b) => a + Math.random() * (b - a);
HP.randi = (a, b) => Math.floor(HP.rand(a, b + 1));
HP.pick = arr => arr[Math.floor(Math.random() * arr.length)];
HP.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
HP.angDiff = (a, b) => { let d = (b - a) % HP.TAU; if (d > Math.PI) d -= HP.TAU; if (d < -Math.PI) d += HP.TAU; return d; };
HP.turnTo = (a, b, maxStep) => { const d = HP.angDiff(a, b); return a + HP.clamp(d, -maxStep, maxStep); };
// easing (slow in / slow out)
HP.ease = {
  inQuad: t => t * t,
  outQuad: t => t * (2 - t),
  inOut: t => t < .5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  outBack: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  outElastic: t => t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (HP.TAU / 3)) + 1,
  outCubic: t => 1 - Math.pow(1 - t, 3),
};
// critically damped spring for follow-through / overlapping action
HP.spring = (s, target, k, damp, dt) => {
  const f = (target - s.x) * k - s.v * damp;
  s.v += f * dt; s.x += s.v * dt; return s.x;
};
HP.save = (k, v) => {
  if (HP.saveLock) return false;
  try { localStorage.setItem('hp_' + k, JSON.stringify(v)); return true; }
  catch (e) { return false; }
};
HP.load = (k, d) => { try { const v = localStorage.getItem('hp_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
