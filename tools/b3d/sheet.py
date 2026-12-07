# Merge the per-animation atlases in game/assets/anim into a few sheets per character (game/assets/sheets)
# and write game/js/anim_sheets.js. Run after pack.py. The artifact host caps the file count, so 450 atlases cannot ship one by one.
import os, json, collections
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game')
SRC, DST = os.path.join(ROOT, 'assets', 'anim'), os.path.join(ROOT, 'assets', 'sheets')
MAXW, MAXH, GAP = 2048, 4095, 2
os.makedirs(DST, exist_ok=True)
for f in os.listdir(DST): os.remove(os.path.join(DST, f))
man = json.loads(open(os.path.join(ROOT, 'js', 'anim_manifest.js'), encoding='utf-8').read().split('HP.animData=', 1)[1].rstrip().rstrip(';'))
files, index = [], {}
for ch in sorted(man['chars']):
    items = []
    for k in man['chars'][ch]:
        p = os.path.join(SRC, ch + '_' + k + '.webp')
        if os.path.exists(p): items.append((ch + '_' + k, Image.open(p).convert('RGBA')))
        else: print('missing', ch, k)
    items.sort(key=lambda t: -t[1].height)
    sheets = []
    def new(): sheets.append({'x': 0, 'y': 0, 'rowh': 0, 'w': 0, 'put': []})
    new()
    for id, im in items:
        if max(im.size) > 4095: raise ValueError(f'{id} is too large: {im.size}')
        s = sheets[-1]
        if s['x'] + im.width > MAXW: s['y'] += s['rowh'] + GAP; s['x'] = 0; s['rowh'] = 0
        if s['y'] + im.height > MAXH: new(); s = sheets[-1]
        s['put'].append((id, im, s['x'], s['y'])); s['x'] += im.width + GAP; s['rowh'] = max(s['rowh'], im.height); s['w'] = max(s['w'], s['x'] - GAP)
    for n, s in enumerate(sheets):
        W, H = s['w'], s['y'] + s['rowh']; out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); name = '%s_%d.webp' % (ch, n)
        for id, im, x, y in s['put']: out.paste(im, (x, y)); index[id] = [len(files), x, y, im.width, im.height]
        out.save(os.path.join(DST, name), 'WEBP', quality=92, method=4); files.append(name); print(name, W, H, os.path.getsize(os.path.join(DST, name)) // 1024, 'KB')
open(os.path.join(ROOT, 'js', 'anim_sheets.js'), 'w', encoding='utf-8').write("'use strict';\nHP.animSheets=" + json.dumps({'files': files, 'at': index}, separators=(',', ':')) + ";\n")
print(len(files), 'sheets', len(index), 'atlases')
