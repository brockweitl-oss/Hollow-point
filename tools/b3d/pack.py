"""Pack rendered frames (art/b3d/<char>/<key>.<dir>.<i>.png) into per-animation atlases:
   game/assets/anim/<char>_<key>.webp (cols = frames, rows = 8 facings) + game/js/anim_manifest.js"""
import os, sys, json, glob, math
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SRC = os.path.join(R, 'art', 'b3d'); OUT = os.path.join(R, 'game', 'assets', 'anim'); os.makedirs(OUT, exist_ok=True)
PXM = float(sys.argv[1]) if len(sys.argv) > 1 else 80   # output pixels per metre
SPAN = 3.25; UPM = 46                                   # metres covered by a rendered frame; world units per metre
GAIN = 1.12; GAMMA = .92                                # lift: the game multiplies a dark lightmap over everything
man = {}; total = 0
CF = os.path.join(SRC, 'pack_cache_%d.json' % PXM); cache = json.load(open(CF)) if os.path.exists(CF) else {}
for cdir in sorted(glob.glob(os.path.join(SRC, '*', ''))):
    ch = os.path.basename(os.path.dirname(cdir))
    if ch in ('dog', 'handler'): continue   # cut from the game: never pack these even if old renders are still on disk
    meta = json.load(open(os.path.join(cdir, 'meta.json'))); man[ch] = {}
    for key, m in meta.items():
        n = m['n']; fr = {}; ck = ch + '_' + key; of = os.path.join(OUT, ck + '.webp')
        if ck in cache and os.path.exists(of) and os.path.getmtime(of) >= max(os.path.getmtime(f) for f in glob.glob(os.path.join(cdir, key + '.*.png'))): man[ch][key] = cache[ck]; continue
        for d in range(8):
            for i in range(n):
                f = os.path.join(cdir, f'{key}.{d}.{i}.png')
                if not os.path.exists(f): fr = None; break
                fr[(d, i)] = Image.open(f).convert('RGBA')
            if fr is None: break
        if fr is None: print('missing', ch, key); continue
        res = fr[(0, 0)].width; c = res / 2; s = PXM * SPAN / res; W = int(round(res * s)); rows = []; y = 0
        small = {k: im.resize((W, W), Image.LANCZOS) for k, im in fr.items()}; pc = W / 2
        for d in range(8):   # one tight rectangle per facing, shared by all frames of that row
            x0 = y0 = W; x1 = y1 = 0
            for i in range(n):
                a = np.asarray(small[(d, i)])[:, :, 3]; ys, xs = np.nonzero(a > 5)
                if len(xs): x0 = min(x0, xs.min()); x1 = max(x1, xs.max() + 1); y0 = min(y0, ys.min()); y1 = max(y1, ys.max() + 1)
            if x1 <= x0: x0, y0, x1, y1 = int(pc) - 2, int(pc) - 2, int(pc) + 2, int(pc) + 2
            x0 = max(0, x0 - 1); y0 = max(0, y0 - 1); x1 = min(W, x1 + 1); y1 = min(W, y1 + 1)
            rows.append([int(x1 - x0), int(y1 - y0), round(float(x0 - pc), 2), round(float(y0 - pc), 2), y, int(x0), int(y0)]); y += int(y1 - y0)
        at = Image.new('RGBA', (max(r[0] for r in rows) * n, y), (0, 0, 0, 0))
        for (d, i), im in small.items():
            w, h, ox, oy, ry, x0, y0 = rows[d]; cr = im.crop((x0, y0, x0 + w, y0 + h))
            arr = np.asarray(cr).astype(np.float32) / 255; rgb = np.clip((arr[:, :, :3] ** GAMMA) * GAIN, 0, 1); arr = np.dstack([rgb, arr[:, :, 3:]])
            at.paste(Image.fromarray((arr * 255 + .5).astype(np.uint8), 'RGBA'), (i * w, ry))
        at.save(os.path.join(OUT, f'{ch}_{key}.webp'), 'WEBP', quality=88, method=6); total += at.width * at.height
        man[ch][key] = cache[ck] = dict(n=n, r=[r[:5] for r in rows], fps=m['fps'], loop=1 if m['loop'] else 0)
        if m.get('x2'): man[ch][key]['x2'] = 1
        if not key.startswith(('f_', 'u_', 'uc_', 'l_')): man[ch][key]['l'] = m['layer']   # clips named without a layer prefix carry their layer (F whole body, U upper body)
open(os.path.join(R, 'game', 'js', 'anim_manifest.js'), 'w').write("'use strict';\nHP.animData=" + json.dumps(dict(scale=round(UPM / PXM, 5), chars=man), separators=(',', ':')) + ";\n")
json.dump(cache, open(CF, 'w'))
print('atlases', sum(len(v) for v in man.values()), 'megapixels %.1f' % (total / 1e6), 'bytes %.1f MB' % (sum(os.path.getsize(f) for f in glob.glob(os.path.join(OUT, '*.webp'))) / 1e6))
