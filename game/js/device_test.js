// Opt-in device measurements. Exported locally from Pause on ?deviceTest runs.
'use strict';
(() => {
  const phases = new Map(), scenes = new Map(), events = [], failures = new Set(), heap = [];
  let transitionUntil = 0, nextCrowdCheck = 0, crowded = false;
  let previous = null, pendingTouch = null, floor = '', lastHeap = -Infinity;
  const mark = (event, detail) => {
    events.push({ atMs: Math.round(performance.now()), event, detail });
    if (events.length > 500) events.shift();
    if (['floor','resize','checkpoint','retry','visibility'].includes(event)) transitionUntil = performance.now() + 1000;
  };
  function record(values, ms) {
    const index = Math.min(1000, Math.max(0, Math.round(ms)));
    values[index]++;
  }
  function summarize(values) {
    const n = values.reduce((a,b) => a+b, 0);
    const percentile = pct => {
      let total = 0;
      for (let i = 0; i < values.length; i++) {
        total += values[i];
        if (n && total >= Math.ceil(pct*n)) return i;
      }
      return null;
    };
    return { n, p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99), atLeast1000Ms: values[1000] };
  }
  const touches = new Uint32Array(1001);
  document.addEventListener('touchstart', e => {
    if (e.target.id === 'game' && window.HP?.ui?.screen === 'play' && pendingTouch === null) pendingTouch = performance.now();
  }, { capture: true, passive: true });
  addEventListener('error', e => { if (e.target?.src) failures.add(e.target.src); }, true);
  if (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes?.includes('resource')) {
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) if (e.responseStatus >= 400) failures.add(e.name);
    }).observe({ type: 'resource', buffered: true });
  }
  addEventListener('resize', () => mark('resize', [innerWidth,innerHeight]));
  document.addEventListener('visibilitychange', () => { previous = pendingTouch = null; mark('visibility', document.visibilityState); });
  document.addEventListener('click', e => {
    const action = e.target.closest?.('[data-go]')?.dataset.go;
    if (action === 'checkpoint' || action === 'retry') mark(action, window.HP?.game?.mission?.id);
  }, true);
  function frame(t, playing, g) {
    if (!playing || document.hidden) { previous = pendingTouch = null; return; }
    const now = performance.now(), here = g.mission.id + '/' + g.player.level;
    if (floor !== here) { mark('floor', here); floor = here; }
    if (pendingTouch !== null) { record(touches, now-pendingTouch); pendingTouch = null; }
    const phase = g.alarm?.on ? 'alarm' : g.alert >= 2 ? 'search/combat' : 'quiet';
    if (!phases.has(phase)) phases.set(phase, new Uint32Array(1001));
    if (t >= nextCrowdCheck) {
      nextCrowdCheck = t + 500;
      let nearby = 0;
      for (const civilian of g.civs || []) {
        if (!civilian.dead && civilian.level === g.player.level &&
            Math.hypot(civilian.x-g.player.x,civilian.y-g.player.y) < 7*HP.T) nearby++;
      }
      crowded = nearby >= 3;
    }
    const scene = now < transitionUntil ? 'transition' : crowded ? 'crowded' : 'open';
    if (!scenes.has(scene)) scenes.set(scene, new Uint32Array(1001));
    if (previous !== null) {
      record(phases.get(phase), t-previous);
      record(scenes.get(scene), t-previous);
    }
    previous = t;
    if (performance.memory && now-lastHeap >= 10000) {
      heap.push([Math.round(now), performance.memory.usedJSHeapSize]); lastHeap = now;
      if (heap.length > 360) heap.shift();
    }
  }
  function report() {
    return { build: document.querySelector('#scr-title .kicker')?.textContent, browser: navigator.userAgent,
      viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, rendererDpr: window.HP?.render?.dpr,
      renderedFloors: (window.HP?.game?.levels || []).filter(l => l.floorC).length,
      scenes: Object.fromEntries([...scenes].map(([k,v]) => [k,summarize(v)])),
      frames: Object.fromEntries([...phases].map(([k,v]) => [k,summarize(v)])),
      failedSheets: Object.entries(window.HP?.anim?.sheet || {}).filter(([, image]) => image.complete && !image.naturalWidth).map(([name]) => name),
      touchToRenderedFrame: summarize(touches), jsHeapBytes: heap.slice(), events: events.slice(), failedResources: [...failures] };
  }
  function install() {
    const pause = document.getElementById('scr-pause'); if (!pause) return;
    const b = document.createElement('button'); b.id = 'hp-device-export'; b.textContent = 'Save device measurements';
    b.addEventListener('click', () => {
      const a = document.createElement('a'), blob = new Blob([JSON.stringify(report(), null, 2)], {type:'application/json'});
      a.href = URL.createObjectURL(blob); a.download = 'hollow-point-device.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    });
    pause.appendChild(b);
  }
  window.hpDeviceTest = { frame, report };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
