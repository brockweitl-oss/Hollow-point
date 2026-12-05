# Procedural floor textures and top-down props for the metro / clinic / casino / yacht contracts.
# numpy + PIL only, no paid generation.  usage: python gen_maps_art.py <game/assets/img dir>
# Prints the manifest entries to append to js/manifest.js.
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
rng = np.random.default_rng(7)
MAN = {}

def tnoise(n, octs=(4, 8, 16, 32, 64), seed=0):
    """tileable value noise 0..1"""
    r = np.random.default_rng(seed); out = np.zeros((n, n)); amp = 1.0; tot = 0
    for o in octs:
        g = r.random((o, o)); im = Image.fromarray((g * 255).astype(np.uint8)).resize((n * 3, n * 3), Image.BICUBIC) if False else None
        big = np.tile(g, (3, 3)); im = Image.fromarray((big * 255).astype(np.uint8)).resize((n * 3, n * 3), Image.BICUBIC)
        a = np.asarray(im).astype(float)[n:2 * n, n:2 * n] / 255; out += a * amp; tot += amp; amp *= .55
    return out / tot

def save_tex(name, rgb):
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB'); im.save(f'{OUT}/t_{name}.jpg', quality=88); MAN['t_' + name] = {'w': 512, 'h': 512, 'jpg': 1}

def col(c): return np.array(c, float)[None, None, :]

def textures():
    N = 512; yy, xx = np.mgrid[0:N, 0:N]
    # --- lino: pale clinical vinyl, speckled, welded seams every tile ---
    n1 = tnoise(N, seed=1); n2 = tnoise(N, (64, 128), seed=2); sp = rng.random((N, N))
    a = col([150, 162, 156]) * (0.9 + 0.2 * n1[..., None]) + (n2[..., None] - .5) * 10
    a += ((sp > .93) * 16 - (sp < .06) * 18)[..., None]
    t = N / 5; seam = (np.minimum(xx % t, t - xx % t) < 1.2) | (np.minimum(yy % t, t - yy % t) < 1.2); a[seam] *= .8
    # scuffs
    sc = tnoise(N, (8, 16), seed=3); a *= (1 - .1 * np.clip((sc[..., None] - .5) * 4, 0, 1))
    save_tex('lino', a)
    # --- felt: casino carpet, oxblood with a gold lattice and medallions ---
    n1 = tnoise(N, seed=4); p = N / 10
    u = (xx + yy) % p; v = (xx - yy) % p
    lat = (np.minimum(u, p - u) < 1.6) | (np.minimum(v, p - v) < 1.6)
    cx = (xx % p) - p / 2; cy = (yy % p) - p / 2; rr = np.hypot(cx, cy)
    cx2 = ((xx + p / 2) % p) - p / 2; cy2 = ((yy + p / 2) % p) - p / 2; rr2 = np.hypot(cx2, cy2)
    a = col([96, 22, 30]) * (0.82 + 0.36 * n1[..., None])
    a[(rr < 9) & (rr > 6)] = [150, 112, 50]; a[rr < 3.2] = [160, 124, 60]
    a[lat] = a[lat] * .45 + np.array([150, 110, 48]) * .55
    dia = (np.abs(cx2) + np.abs(cy2)) < 7; a[dia] = a[dia] * .5 + np.array([40, 16, 44]) * .5
    a += (rng.random((N, N, 1)) - .5) * 14
    save_tex('felt', a)
    # --- teak: deck planks with dark caulking ---
    ph = N / 16; row = (yy // ph).astype(int); n1 = tnoise(N, (2, 64, 128), seed=5)
    grain = np.asarray(Image.fromarray((rng.random((N, N)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)).resize((N * 4, N)).crop((0, 0, N, N))).astype(float) / 255
    tone = (np.sin(row * 12.9898) * 43758.5453) % 1
    a = col([128, 96, 62]) * (0.8 + 0.25 * tone[..., None]) * (0.9 + 0.2 * grain[..., None]) * (0.92 + 0.16 * n1[..., None])
    caulk = (yy % ph) < 1.6; a[caulk] = [34, 26, 20]
    off = ((np.sin(row * 78.233) * 43758.5453) % 1) * N; butt = (np.abs(((xx + off) % (N / 2)) - 2) < 1.2); a[butt] = [40, 30, 22]
    save_tex('teak', a)
    # --- gravel: track ballast ---
    pts = rng.random((N, N)); b = np.asarray(Image.fromarray((pts * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(float)
    b = (b - b.min()) / (b.max() - b.min()); b = np.clip((b - .35) * 3.2, 0, 1); n1 = tnoise(N, seed=6)
    a = col([70, 64, 58]) * (0.45 + 0.9 * b[..., None]) * (0.85 + 0.3 * n1[..., None])
    rust = tnoise(N, (4, 8), seed=8); a[..., 0] += 14 * rust; a[..., 2] -= 6 * rust
    save_tex('gravel', a)
    # --- metal: dark tread plate, panel seams every tile ---
    n1 = tnoise(N, seed=9); a = col([78, 84, 90]) * (0.8 + 0.4 * n1[..., None])
    q = N / 20; ix = (xx // q).astype(int); iy = (yy // q).astype(int); lx = xx % q - q / 2; ly = yy % q - q / 2
    flip = ((ix + iy) % 2 == 0); d1 = np.abs(lx - ly) / 1.414; d2 = np.abs(lx + ly) / 1.414; l1 = np.abs(lx + ly) / 1.414; l2 = np.abs(lx - ly) / 1.414
    bar = np.where(flip, (d1 < 2.2) & (l1 < 8), (d2 < 2.2) & (l2 < 8)); a[bar] *= 1.32
    sh = np.where(flip, (np.abs(lx - ly - 3) / 1.414 < 1.2) & (l1 < 8), (np.abs(lx + ly - 3) / 1.414 < 1.2) & (l2 < 8)); a[sh & ~bar] *= .7
    t = N / 5; seam = (np.minimum(xx % t, t - xx % t) < 1.5) | (np.minimum(yy % t, t - yy % t) < 1.5); a[seam] *= .5
    a += (rng.random((N, N, 1)) - .5) * 8
    save_tex('metal', a)

# ---------------- props ----------------
S = 4; U = 96   # supersample, px per tile
class P:
    def __init__(s, w, h): s.w, s.h = w * U, h * U; s.im = Image.new('RGBA', (s.w * S, s.h * S), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def B(s, b): return [int(round(v * S)) for v in b]
    def rr(s, b, r, fill, outline=None, width=1): s.d.rounded_rectangle(s.B(b), int(r * S), fill=fill, outline=outline, width=int(width * S))
    def el(s, b, fill, outline=None, width=1): s.d.ellipse(s.B(b), fill=fill, outline=outline, width=int(width * S))
    def ln(s, pts, fill, width=1): s.d.line([int(round(v * S)) for v in pts], fill=fill, width=int(width * S))
    def poly(s, pts, fill): s.d.polygon([int(round(v * S)) for v in pts], fill=fill)
    def arc(s, b, a0, a1, fill, width=1): s.d.arc(s.B(b), a0, a1, fill=fill, width=int(width * S))
    def soft(s, b, r, fill, blur):
        l = Image.new('RGBA', s.im.size, (0, 0, 0, 0)); ImageDraw.Draw(l).rounded_rectangle(s.B(b), int(r * S), fill=fill); l = l.filter(ImageFilter.GaussianBlur(blur * S)); s.im.alpha_composite(l); s.d = ImageDraw.Draw(s.im)
    def glow(s, b, fill, blur):
        l = Image.new('RGBA', s.im.size, (0, 0, 0, 0)); ImageDraw.Draw(l).ellipse(s.B(b), fill=fill); l = l.filter(ImageFilter.GaussianBlur(blur * S)); a = s.im.split()[3]; s.im.alpha_composite(l); s.im.putalpha(a); s.d = ImageDraw.Draw(s.im)
    def save(s, name, grit=10):
        im = s.im.resize((s.w, s.h), Image.LANCZOS); a = np.asarray(im).astype(float)
        yy, xx = np.mgrid[0:s.h, 0:s.w]; shade = 1.08 - .2 * (xx / s.w * .4 + yy / s.h * .6)
        n = (np.random.default_rng(len(name)).random((s.h, s.w)) - .5) * grit
        a[..., :3] = np.clip(a[..., :3] * shade[..., None] + n[..., None], 0, 255)
        Image.fromarray(a.astype(np.uint8), 'RGBA').save(f'{OUT}/p_{name}.png', optimize=True)
        MAN['p_' + name] = {'w': s.w, 'h': s.h, 'cx': s.w / 2, 'cy': s.h / 2}

STEEL = (120, 128, 136, 255); DSTEEL = (58, 63, 70, 255); INK = (18, 20, 24, 255)

def props():
    # hospital bed 1x2: steel frame, white sheet, pillow, folded blanket
    p = P(1, 2); p.rr([10, 6, 86, 186], 7, DSTEEL); p.rr([13, 9, 83, 183], 5, (206, 212, 214, 255)); p.rr([13, 70, 83, 183], 5, (126, 164, 170, 255))
    p.rr([13, 70, 83, 84], 2, (176, 206, 208, 255)); p.rr([22, 16, 74, 52], 9, (236, 238, 238, 255), (170, 176, 180, 255)); p.soft([26, 22, 70, 34], 5, (255, 255, 255, 90), 3)
    for y in (100, 124, 150): p.ln([18, y, 78, y + 6], (100, 140, 148, 255), 1.5)
    p.rr([6, 3, 90, 9], 3, STEEL); p.rr([6, 183, 90, 189], 3, STEEL); p.rr([6, 60, 10, 130], 2, STEEL); p.rr([86, 60, 90, 130], 2, STEEL); p.save('hbed')
    # operating table 1x2: narrow steel table, green drape, arm boards, lamp ring
    p = P(1, 2); p.rr([40, 150, 56, 188], 3, DSTEEL); p.rr([24, 14, 72, 176], 10, STEEL); p.rr([27, 17, 69, 173], 8, (52, 110, 100, 255)); p.rr([27, 17, 69, 48], 8, (190, 200, 200, 255))
    p.rr([6, 62, 26, 76], 4, STEEL); p.rr([70, 62, 90, 76], 4, STEEL); p.rr([34, 84, 62, 128], 6, (40, 92, 84, 255)); p.el([42, 96, 54, 110], (120, 20, 26, 255))
    p.el([20, 60, 76, 116], None, (210, 220, 226, 150), 3); p.glow([24, 64, 72, 112], (220, 240, 255, 70), 6); p.save('optable')
    # instrument cart 1x1
    p = P(1, 1); p.rr([16, 22, 80, 74], 4, DSTEEL); p.rr([19, 25, 77, 71], 3, (150, 158, 164, 255)); p.rr([24, 30, 52, 50], 2, (60, 120, 112, 255))
    for i in range(5): p.ln([28 + i * 5, 33, 28 + i * 5, 47], (220, 226, 230, 255), 1.2)
    p.el([56, 30, 72, 46], (200, 206, 210, 255), INK); p.rr([24, 54, 72, 66], 2, (226, 230, 232, 255))
    for c in ((12, 18), (76, 18), (12, 70), (76, 70)): p.el([c[0], c[1], c[0] + 8, c[1] + 8], INK)
    p.save('cart')
    # shelving 2x1: steel rack seen from above, boxes and bottles
    p = P(2, 1); p.rr([4, 20, 188, 76], 3, DSTEEL); p.rr([7, 23, 185, 73], 2, (36, 40, 46, 255)); r = np.random.default_rng(3); x = 10
    pal = [(196, 200, 198), (150, 120, 84), (96, 130, 150), (188, 170, 110), (120, 60, 56), (210, 214, 216), (80, 110, 92)]
    while x < 176:
        w = int(r.integers(9, 22)); c = pal[int(r.integers(0, len(pal)))]
        if r.random() < .3:
            for yy in (27, 43, 59):
                for xx in range(x, min(x + w, 180), 8): p.el([xx, yy, xx + 7, yy + 7 + 4], c + (255,), INK)
        else:
            p.rr([x, 26, min(x + w, 182), 48], 1.5, c + (255,), INK); c2 = pal[int(r.integers(0, len(pal)))]; p.rr([x, 51, min(x + w, 182), 70], 1.5, c2 + (255,), INK)
        x += w + 2
    for x in (6, 66, 126, 184): p.rr([x - 2, 18, x + 2, 78], 1, STEEL)
    p.save('shelf')
    # morgue slab 1x2: steel tray, sheeted form, toe tag
    p = P(1, 2); p.rr([14, 8, 82, 184], 5, DSTEEL); p.rr([18, 12, 78, 180], 4, (140, 148, 154, 255)); p.rr([24, 20, 72, 172], 16, (198, 204, 206, 255)); p.soft([32, 30, 64, 150], 14, (240, 244, 246, 140), 6)
    p.el([36, 24, 60, 50], (214, 218, 220, 255)); p.ln([30, 90, 66, 96], (160, 168, 172, 255), 1.5); p.ln([30, 130, 66, 124], (160, 168, 172, 255), 1.5); p.rr([52, 160, 62, 168], 1, (220, 190, 110, 255)); p.save('slab')
    # slot machines 2x1: two cabinets side by side with lit screens and stools
    p = P(2, 1)
    for i, hue in enumerate([(255, 196, 60), (255, 70, 110)]):
        x = 6 + i * 94; p.rr([x, 8, x + 86, 58], 6, (30, 24, 34, 255), (150, 112, 50, 255), 1.5); p.rr([x + 8, 14, x + 78, 36], 3, (16, 16, 26, 255))
        for k in range(3): p.rr([x + 12 + k * 22, 17, x + 30 + k * 22, 33], 2, hue + (255,) if k != 1 else (240, 240, 250, 255))
        p.rr([x + 8, 40, x + 78, 52], 3, (120, 30, 40, 255));
        for k in range(4): p.el([x + 14 + k * 16, 42, x + 22 + k * 16, 50], hue + (255,))
        p.el([x + 28, 64, x + 58, 92], (52, 22, 28, 255), (150, 112, 50, 255), 1.5); p.el([x + 34, 69, x + 52, 86], (90, 30, 38, 255))
        p.glow([x + 4, 6, x + 82, 44], hue + (60,), 8)
    p.save('slots', 6)
    # roulette 3x2: long green table, wheel at one end, betting grid, chips
    p = P(3, 2); p.rr([6, 24, 282, 168], 26, (56, 34, 22, 255)); p.rr([13, 31, 275, 161], 20, (22, 92, 62, 255)); p.el([24, 44, 128, 148], (40, 26, 18, 255), (170, 130, 60, 255), 3)
    for k in range(24):
        a0 = k * 15; p.d.pieslice(p.B([34, 54, 118, 138]), a0, a0 + 15, fill=(150, 26, 30, 255) if k % 2 else (20, 20, 22, 255))
    p.el([56, 76, 96, 116], (60, 40, 26, 255), (190, 150, 70, 255), 2); p.el([70, 90, 82, 102], (210, 180, 100, 255))
    for i in range(7):
        for j in range(3):
            x = 142 + i * 18; y = 62 + j * 22; p.rr([x, y, x + 16, y + 20], 1, (150, 26, 30, 255) if (i + j) % 2 else (20, 20, 22, 255), (200, 190, 150, 255), .8)
    p.rr([142, 130, 268, 146], 1, None, (200, 190, 150, 255), .8)
    for (x, y, c) in [(150, 50, (230, 60, 60)), (182, 136, (240, 200, 70)), (236, 52, (70, 130, 230)), (256, 100, (240, 240, 240)), (200, 90, (230, 60, 60))]: p.el([x - 5, y - 5, x + 5, y + 5], c + (255,), INK)
    p.save('roulette')
    # card table 2x1: half-moon blackjack table, cards, chips, dealer shoe
    p = P(2, 1); p.d.pieslice(p.B([8, -72, 184, 90]), 0, 180, fill=(56, 34, 22, 255)); p.d.pieslice(p.B([15, -66, 177, 83]), 0, 180, fill=(22, 92, 62, 255)); p.rr([8, 4, 184, 14], 3, (56, 34, 22, 255))
    p.arc([40, -40, 152, 62], 10, 170, (200, 190, 150, 255), 1)
    for i, a in enumerate([25, 58, 90, 122, 155]):
        x = 96 + math.cos(math.radians(a)) * 62; y = 12 + math.sin(math.radians(a)) * 52; p.rr([x - 6, y - 8, x + 6, y + 8], 1.5, (240, 240, 236, 255), INK); p.rr([x - 2, y - 5, x + 9, y + 10], 1.5, (236, 236, 230, 255), INK)
        p.el([x - 16, y - 2, x - 8, y + 6], [(230, 60, 60, 255), (240, 200, 70, 255), (70, 130, 230, 255)][i % 3], INK)
    p.rr([84, 16, 110, 30], 2, (30, 30, 34, 255)); p.rr([120, 16, 132, 30], 1.5, (180, 30, 36, 255)); p.save('cardtable')
    # metro seats 2x1: four moulded shells on a steel beam
    p = P(2, 1); p.rr([6, 44, 186, 54], 3, DSTEEL)
    for i in range(4):
        x = 8 + i * 45; p.rr([x, 22, x + 40, 76], 8, (150, 96, 40, 255), (60, 40, 20, 255)); p.rr([x + 4, 26, x + 36, 42], 6, (176, 118, 52, 255)); p.soft([x + 6, 48, x + 34, 70], 6, (70, 40, 14, 120), 3)
    p.save('seats')
    # turnstile 1x1: steel housing with tripod arms and a red/green lamp
    p = P(1, 1); p.rr([8, 18, 40, 78], 5, DSTEEL, STEEL, 1.5); p.rr([56, 18, 88, 78], 5, DSTEEL, STEEL, 1.5); p.ln([40, 48, 58, 48], STEEL, 4); p.ln([44, 40, 54, 56], STEEL, 3)
    p.el([18, 26, 30, 38], (255, 70, 50, 255)); p.el([66, 26, 78, 38], (90, 230, 120, 255)); p.rr([14, 50, 34, 70], 2, (30, 34, 40, 255)); p.rr([62, 50, 82, 70], 2, (30, 34, 40, 255)); p.save('turnstile')
    # ticket machine 1x1: cabinet with a lit screen
    p = P(1, 1); p.rr([10, 14, 86, 82], 5, (40, 52, 70, 255), (90, 110, 140, 255), 1.5); p.rr([18, 22, 62, 52], 3, (120, 200, 240, 255)); p.rr([22, 26, 58, 34], 1, (230, 245, 255, 255)); p.rr([68, 22, 80, 52], 2, (20, 22, 28, 255))
    for i in range(3): p.el([69, 24 + i * 9, 79, 32 + i * 9], (240, 190, 60, 255))
    p.rr([18, 60, 78, 74], 2, (16, 18, 22, 255)); p.glow([10, 10, 70, 60], (120, 200, 255, 70), 8); p.save('tmachine', 6)
    # marine diesel 2x3
    p = P(2, 3); p.rr([10, 8, 182, 280], 10, (38, 44, 50, 255)); p.rr([20, 18, 172, 270], 6, (64, 96, 88, 255), INK)
    for i in range(6):
        y = 30 + i * 38; p.rr([34, y, 86, y + 28], 5, (90, 124, 114, 255), INK); p.rr([106, y, 158, y + 28], 5, (90, 124, 114, 255), INK); p.el([52, y + 6, 68, y + 22], (30, 34, 38, 255)); p.el([124, y + 6, 140, y + 22], (30, 34, 38, 255))
    p.rr([88, 22, 104, 266], 4, (150, 156, 160, 255), INK); p.rr([6, 60, 22, 120], 4, (170, 120, 50, 255), INK); p.rr([170, 150, 186, 230], 4, (150, 50, 44, 255), INK); p.el([70, 252, 122, 286], (44, 48, 54, 255), STEEL, 2); p.save('engine')
    # console 3x1: operator desk with screens and keys (bridge helm, security desks, signal board)
    p = P(3, 1); p.rr([4, 16, 284, 80], 6, (28, 32, 38, 255), (80, 88, 98, 255), 1.5)
    for i, c in enumerate([(70, 190, 230), (90, 220, 150), (70, 190, 230), (240, 170, 70)]):
        x = 14 + i * 68; p.rr([x, 22, x + 58, 48], 2, (10, 14, 20, 255)); p.rr([x + 3, 25, x + 55, 45], 1, (c[0] // 4, c[1] // 4, c[2] // 4, 255))
        for k in range(4): p.ln([x + 6, 29 + k * 4, x + 20 + (k * 13 + i * 7) % 30, 29 + k * 4], c + (255,), 1)
        p.glow([x, 18, x + 58, 52], c + (50,), 6)
        p.rr([x + 4, 56, x + 44, 72], 1.5, (48, 52, 60, 255)); p.el([x + 48, 58, x + 58, 68], (230, 60, 50, 255) if i % 2 else (230, 200, 80, 255))
    p.save('panel', 6)
    # sun lounger 1x2
    p = P(1, 2); p.rr([20, 8, 76, 184], 6, (120, 84, 48, 255), (60, 40, 22, 255)); p.rr([24, 12, 72, 180], 5, (226, 220, 204, 255)); p.rr([24, 12, 72, 56], 5, (240, 236, 224, 255), (190, 184, 168, 255))
    for y in (86, 116, 146): p.ln([24, y, 72, y], (196, 188, 170, 255), 1.5)
    p.rr([30, 20, 66, 44], 6, (70, 110, 150, 255)); p.save('lounger')
    # cash pallet 2x1: banded note bricks on a pallet
    p = P(2, 1); p.rr([6, 10, 186, 86], 3, (96, 72, 44, 255), INK)
    for i in range(6):
        for j in range(3):
            x = 12 + i * 29; y = 15 + j * 23; p.rr([x, y, x + 26, y + 20], 1.5, (108, 138, 100, 255) if (i * 3 + j) % 5 else (90, 120, 86, 255), (40, 56, 40, 255), .8); p.rr([x + 10, y, x + 16, y + 20], 0, (226, 220, 196, 255))
    p.save('cash')
    # filing cabinet / steel locker 1x1
    p = P(1, 1); p.rr([8, 12, 88, 84], 3, (84, 92, 98, 255), INK); p.rr([12, 16, 84, 80], 2, (108, 116, 122, 255))
    for x in (30, 48, 66): p.ln([x, 16, x, 80], (60, 66, 72, 255), 1.2)
    for x in (15, 33, 51, 69): p.rr([x + 3, 70, x + 12, 76], 1, (30, 34, 38, 255)); p.rr([x + 3, 22, x + 12, 28], 1, (226, 226, 214, 255))
    p.save('cabinet')
    # helicopter 3x5: nose up
    p = P(3, 5); cx = 144
    p.soft([84, 80, 204, 330], 50, (0, 0, 0, 120), 10)
    p.rr([cx - 60, 150, cx - 52, 300], 3, DSTEEL); p.rr([cx + 52, 150, cx + 60, 300], 3, DSTEEL)
    for y in (180, 270): p.ln([cx - 56, y, cx + 56, y], DSTEEL, 4)
    p.poly([cx - 9, 290, cx + 9, 290, cx + 5, 452, cx - 5, 452], (30, 34, 40, 255)); p.rr([cx - 34, 436, cx + 34, 448], 4, (30, 34, 40, 255)); p.rr([cx - 3, 420, cx + 22, 428], 2, (150, 30, 34, 255))
    p.el([cx - 46, 96, cx + 46, 330], (24, 28, 34, 255), (70, 78, 88, 255), 2); p.d.chord(p.B([cx - 38, 104, cx + 38, 240]), 180, 360, fill=(60, 110, 140, 255)); p.d.chord(p.B([cx - 30, 110, cx + 30, 220]), 190, 350, fill=(110, 170, 200, 255))
    p.ln([cx, 110, cx, 172], (24, 28, 34, 255), 3); p.rr([cx - 40, 236, cx + 40, 244], 0, (190, 150, 60, 255)); p.el([cx - 14, 200, cx + 14, 228], (50, 56, 64, 255), INK)
    l = Image.new('RGBA', p.im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(l)
    for a in (20, 110, 200, 290):
        x1 = cx + math.cos(math.radians(a)) * 140; y1 = 214 + math.sin(math.radians(a)) * 140; d.line([int(cx * S), int(214 * S), int(x1 * S), int(y1 * S)], fill=(14, 16, 20, 235), width=int(9 * S))
    p.im.alpha_composite(l); p.d = ImageDraw.Draw(p.im); p.el([cx - 8, 206, cx + 8, 222], STEEL, INK); p.save('heli')
    # train seats 2x1: bench pair, blue moquette
    p = P(2, 1); p.rr([6, 14, 186, 82], 6, (40, 46, 56, 255))
    for i in range(3):
        x = 10 + i * 59; p.rr([x, 18, x + 55, 78], 6, (44, 70, 110, 255), (22, 30, 44, 255)); p.rr([x + 3, 20, x + 52, 36], 4, (60, 92, 140, 255))
        for k in range(4): p.el([x + 8 + k * 11, 48 + (k % 2) * 10, x + 13 + k * 11, 53 + (k % 2) * 10], (200, 150, 60, 255))
    p.save('tseats')

textures(); props()
print(json.dumps(MAN))
