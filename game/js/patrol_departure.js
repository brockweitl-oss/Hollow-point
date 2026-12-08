'use strict';
(() => {
  const E = HP.Enemy.prototype, A = HP.anim;
  const guardClip = E.guardClip;
  const posts = new Set(['FLOOR CAPTAIN', 'RECORDS ORDERLY']);
  const lead = .8;

  E.guardClip = function (base) {
    const active = guardClip.call(this, base);
    if (active || base !== 'u_low' || this.state !== 'patrol' || !this.fixedDuty ||
        !(this.pause > 0 && this.pause <= lead) || !posts.has(this.name)) return active;
    // Countdown to the actual waypoint departure. Legs, body facing and sight remain with the AI.
    const key = 'u_idle_shift';
    if (!A.get(this.spr, key)) return active;
    const time = (1 - this.pause / lead) * A.dur(this.spr, key);
    return { key, frame: A.frame(this.spr, key, time), full: false };
  };
})();
