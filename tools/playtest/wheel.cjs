module.exports = async function wheel(page) {
  const result = await page.evaluate(async () => {
    const G = HP.game, I = HP.input, cv = document.querySelector('canvas');
    HP.go('play');
    const p = G.player;
    if (!p.weapons[1]) throw Error('fixture needs two carried guns');
    const frames = n => new Promise(r => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); });
    const roll = (dy, mod) => cv.dispatchEvent(new WheelEvent('wheel', Object.assign({ deltaY: dy, bubbles: true, cancelable: true }, mod)));
    await frames(5);
    if (HP.ui.blocking()) throw Error('screen ' + HP.ui.screen + ' is blocking play input');
    const z = I.zoom, a = p.wi;
    roll(100); await frames(4);
    if (p.wi === a) throw Error('wheel down did not swap guns');
    if (I.zoom !== z) throw Error('plain wheel still zooms');
    await new Promise(r => setTimeout(r, 260));
    roll(-100); await frames(4);
    if (p.wi !== a) throw Error('wheel up did not swap back');
    await new Promise(r => setTimeout(r, 260));
    roll(100); roll(100); roll(100); await frames(4);
    if (p.wi === a) throw Error('a burst of wheel ticks cancelled itself out');
    const b = p.wi;
    await new Promise(r => setTimeout(r, 260));
    roll(100, { ctrlKey: true }); await frames(4);
    if (p.wi !== b) throw Error('Ctrl+wheel swapped guns');
    if (!(I.zoom < z)) throw Error('Ctrl+wheel did not zoom');
    return 'wheel swaps guns both ways, one swap per flick, Ctrl+wheel zooms';
  });
  console.log(result);
};
