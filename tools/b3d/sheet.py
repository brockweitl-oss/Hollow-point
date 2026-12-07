# Merge the per-animation atlases in game/assets/anim into a few sheets per character (game/assets/sheets)
# and write game/js/anim_sheets.js. Run after pack.py. The artifact host caps the file count, so 450 atlases cannot ship one by one.
import os, json, collections
import numpy as np
from PIL import Image, ImageFilter

def finish_materials(source):
    """Grade the Blender render before packing. Preserve its authored alpha and facing light."""
    image = source.convert('RGBA')
    rgb = np.asarray(image, dtype=np.float32)[:, :, :3]
    luminance = image.convert('L')
    y = np.asarray(luminance, dtype=np.float32)
    # Separate dark fabric folds while keeping white helmets and medical gear under the key light.
    response = np.interp(y, [0, 16, 48, 82, 128, 180, 224, 255],
                          [0, 16, 55, 95, 141, 184, 219, 246]).astype(np.float32)
    # Add local material contrast only inside opaque surfaces; never outline the silhouette.
    interior = np.asarray(image.getchannel('A').filter(ImageFilter.MinFilter(3)), dtype=np.float32) / 255
    soft = np.asarray(luminance.filter(ImageFilter.GaussianBlur(1.25)), dtype=np.float32)
    detail = np.clip(y - soft, -18, 18) * .42 * interior
    result = np.clip((rgb - y[:, :, None]) * .92 + (response + detail)[:, :, None], 0, 255)
    finished = Image.fromarray(np.rint(result).astype(np.uint8))
    finished.putalpha(image.getchannel('A'))
    return finished
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game')
SRC, DST = os.path.join(ROOT, 'assets', 'anim'), os.path.join(ROOT, 'assets', 'sheets')
MAXW, MAXH, GAP = 2048, 4095, 2
os.makedirs(DST, exist_ok=True)

man = json.loads(open(os.path.join(ROOT, 'js', 'anim_manifest.js'), encoding='utf-8').read().split('HP.animData=', 1)[1].rstrip().rstrip(';'))
# Reuse a verified layout so a cached character sheet still addresses the same clip rectangles.
layout_path = os.path.join(ROOT, 'js', 'anim_sheets.js')
layout = json.loads(open(layout_path, encoding='utf-8').read().split('HP.animSheets=', 1)[1].strip().rstrip(';')) if os.path.isfile(layout_path) else None
files, index = [], {}
for ch in sorted(man['chars']):
    items = []
    for k in man['chars'][ch]:
        p = os.path.join(SRC, ch + '_' + k + '.webp')
        if os.path.exists(p): items.append((ch + '_' + k, finish_materials(Image.open(p))))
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
    previous = {}
    for id, im in items:
        at = layout and layout['at'].get(id)
        if not at or tuple(at[3:]) != im.size or at[1] + im.width > MAXW or at[2] + im.height > MAXH:
            break
        previous.setdefault(at[0], {'put': []})['put'].append((id, im, at[1], at[2]))
    else:
        sheets = [previous[i] for i in sorted(previous)]
    for n, s in enumerate(sheets):
        W = max(x + im.width for _, im, x, _ in s['put'])
        H = max(y + im.height for _, im, _, y in s['put'])
        if max(W, H) >= 4096: raise ValueError(f'{ch} sheet {n} exceeds the mobile budget: {W}x{H}')
        out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); name = '%s_%d.webp' % (ch, n)
        for id, im, x, y in s['put']: out.paste(im, (x, y)); index[id] = [len(files), x, y, im.width, im.height]
        out.save(os.path.join(DST, name), 'WEBP', quality=92, method=4); files.append(name); print(name, W, H, os.path.getsize(os.path.join(DST, name)) // 1024, 'KB')
open(os.path.join(ROOT, 'js', 'anim_sheets.js'), 'w', encoding='utf-8').write("'use strict';\nHP.animSheets=" + json.dumps({'files': files, 'at': index}, separators=(',', ':')) + ";\n")
print(len(files), 'sheets', len(index), 'atlases')
