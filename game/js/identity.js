'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const paths = {
    continue: 'M6 3L20 12L6 21Z',
    brief: 'M3 6L9 3L15 6L21 3V18L15 21L9 18L3 21ZM9 3V18M15 6V21',
    'night-shift': 'M20.8 14.5A9 9 0 0 1 9.5 3.2A9 9 0 1 0 20.8 14.5ZM17 3V9M14 6H20',
    circuit: 'M20 14A8 8 0 1 1 4 14A8 8 0 0 1 20 14ZM12 6V3M9 2H15M18 8L20 6M12 14L15 11',
    safe: 'M3 10L12 3L21 10V21H15V14H9V21H3Z',
    training: 'M4 7L12 3L20 7L12 11ZM4 12L12 16L20 12M4 17L12 21L20 17',
    story: 'M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6V21',
    opts: 'M3 5H7M11 5H21M3 12H13M17 12H21M3 19H6M10 19H21M7 3H11V7H7ZM13 10H17V14H13ZM6 17H10V21H6Z'
  };
  for (const [key, d] of Object.entries(paths)) {
    const button = document.querySelector('#scr-title [data-go="' + key + '"]');
    button.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>');
  }

  // Simulate two depths of rainfall in the title art. Stop the animation in every other screen.
  const rain = $('rain'), ctx = rain.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const drops = Array.from({length:240}, () => ({
    x:Math.random(), y:Math.random(), depth:Math.random(), speed:.6 + Math.random() * .65
  }));
  let frame, last = 0;
  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (now - last < 32) return;
    if (rain.width !== innerWidth || rain.height !== innerHeight) {
      rain.width = innerWidth;
      rain.height = innerHeight;
    }
    const dt = Math.min((now - last) / 1000, .06);
    last = now;
    const {width:w, height:h} = rain;
    ctx.clearRect(0, 0, w, h);
    for (const d of drops) {
      const travel = (420 + d.depth * 460) * dt * d.speed;
      d.x = (1 + d.x + travel * .13 / w) % 1;
      d.y = (d.y + travel / (h + 40)) % 1;
      const x = d.x * w, y = d.y * (h + 40) - 40, len = 7 + d.depth ** 3 * 29;
      ctx.strokeStyle = 'rgba(186,226,234,' + (.035 + d.depth * .14) + ')';
      ctx.lineWidth = .55 + d.depth;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x + len * .13,y + len); ctx.stroke();
    }
  }
  function updateTitle() {
    cancelAnimationFrame(frame);
    if (HP.ui.screen !== 'title') return;
    $('current-op').textContent = HP.story.needsIntro() ? HP.missions.prologue.name : HP.mission().name;
    if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(paint);
    else ctx.clearRect(0,0,rain.width,rain.height);
  }
  const show = HP.ui.show;
  HP.ui.show = function(name) {
    const wasTitle = HP.ui.screen === 'title';
    show(name);
    if (wasTitle || name === 'title') updateTitle();
  };
  reduced.addEventListener('change', updateTitle);
  document.addEventListener('visibilitychange', updateTitle);
})();
