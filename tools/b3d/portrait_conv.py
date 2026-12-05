"""art/port/<id>.png -> game/assets/img/port_<id>.webp (384x384); art/port/<id>_w.png -> game/assets/img/port_<id>_w.jpg (1280x853).
A light grade is applied: crushed blacks, a touch of film grain, vignette."""
import os, glob
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SRC = os.path.join(R, 'art', 'port'); OUT = os.path.join(R, 'game', 'assets', 'img')
def grade(im, grain=.035):
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255; h, w = a.shape[:2]
    a = np.clip((a - .012) * 1.06, 0, 1) ** 1.08
    g = a.mean(axis=2, keepdims=True); a = g + (a - g) * .72   # bleach: pull the colour back toward grey
    yy, xx = np.mgrid[0:h, 0:w]; r = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2)); a *= np.clip(1.08 - .38 * r ** 2.2, 0, 1)[:, :, None]
    rng = np.random.default_rng(7); a += (rng.standard_normal((h, w, 1)) * grain * (.35 + a.mean(axis=2, keepdims=True))).astype(np.float32)
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
for f in sorted(glob.glob(os.path.join(SRC, '*.png'))):
    n = os.path.splitext(os.path.basename(f))[0]; im = Image.open(f)
    if n.endswith('_w'): grade(im.resize((1280, 853), Image.LANCZOS), .02).save(os.path.join(OUT, 'port_' + n + '.jpg'), 'JPEG', quality=86)
    else: grade(im.resize((384, 384), Image.LANCZOS)).save(os.path.join(OUT, 'port_' + n + '.webp'), 'WEBP', quality=88, method=6)
    print('port_' + n)
