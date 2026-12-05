"""art/props/<name>.png (2x) -> game/assets/img/p_<name>.webp at 96 px per tile; prints the manifest entries (js/art2.js registers them)."""
import os, glob, json
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); out = {}
for f in sorted(glob.glob(os.path.join(R, 'art', 'props', '*.png'))):
    n = os.path.splitext(os.path.basename(f))[0]; im = Image.open(f).convert('RGBA'); im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    im.save(os.path.join(R, 'game', 'assets', 'img', 'p_' + n + '.webp'), 'WEBP', quality=90, method=6); out[n] = [im.width, im.height]
print(json.dumps(out))
