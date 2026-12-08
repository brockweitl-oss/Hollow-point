"""Hollow Point top-down props for the club and the villa (run inside Blender):
   blender -b --factory-startup -P props.py -- [--only name,name] [--out DIR] [--px 96]
One unit = one map tile (48 world units). Each prop is modelled inside its tile footprint, lit from the upper left like the
existing p_ art, and shot straight down with an orthographic camera on a transparent film: art/props/<name>.png at 2x.
tools/b3d/props_conv.py downsizes them to game/assets/img/p_<name>.webp and prints the manifest entries art2.js registers."""
import bpy, bmesh, math, os, sys, random
from math import sin, cos, pi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
if '--' not in sys.argv: sys.argv.append('--')
if '--char' not in sys.argv: sys.argv += ['--char', 'guard']
import char as C
from mathutils import Vector as V, Matrix as M
argv = sys.argv[sys.argv.index('--') + 1:]
def arg(k, d=None): return argv[argv.index(k) + 1] if k in argv else d
ONLY = arg('--only'); PX = int(arg('--px', '96')); SS = 2
OUT = arg('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'props'))
random.seed(11)

mat = C.mat
def box(sx, sy, sz, m, at=(0, 0, 0), bev=None, rz=0, base=True):
    """box with its BASE centre at `at` (base=True) so heights stack naturally"""
    o = C.box('b', sx, sy, sz, m, bev=bev); o.matrix_world = M.Translation((at[0], at[1], at[2] + (sz / 2 if base else 0))) @ M.Rotation(rz, 4, 'Z'); return o
def cyl(r, h, m, at=(0, 0, 0), seg=28, r2=None, rot=None):
    o = C.cyl('c', r, h, m, axis='Z', seg=seg, r2=r2); o.matrix_world = M.Translation(at) @ (rot if rot is not None else M.Identity(4)); return o
def ball(rx, ry, rz_, m, at=(0, 0, 0)): return C.ball('s', rx, ry, rz_, m, at=at, seg=18)
def slab(pts, h, m, at=(0, 0, 0), bev=.02):
    """extruded polygon (pts counter-clockwise), base at z = at[2]"""
    bm = bmesh.new(); vs = [bm.verts.new((x, y, 0)) for x, y in pts]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in r['geom']:
        if isinstance(v, bmesh.types.BMVert): v.co.z = h
    if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6 and e.verts[0].co.z > h * .5], offset=bev, segments=2, affect='EDGES')
    o = C.finish('slab', bm, m, smooth=False, weighted=False); o.matrix_world = M.Translation(at); return o
def torus(R, r, m, at=(0, 0, 0), rot=None, seg=40):
    bm = bmesh.new()
    rows = [[bm.verts.new(((R + r * cos(b)) * cos(a), (R + r * cos(b)) * sin(a), r * sin(b))) for b in [j * 2 * pi / 12 for j in range(12)]] for a in [i * 2 * pi / seg for i in range(seg)]]
    for i in range(seg):
        for j in range(12): bm.faces.new((rows[i][j], rows[(i + 1) % seg][j], rows[(i + 1) % seg][(j + 1) % 12], rows[i][(j + 1) % 12]))
    o = C.finish('tor', bm, m); o.matrix_world = M.Translation(at) @ (rot if rot is not None else M.Identity(4)); return o
def emit(name, col, st): return mat(name, col, .3, emit=col, estr=st)

def mats():
    m = {}
    m['walnut'] = mat('walnut', (.09, .045, .022), .42, bump=.5, bscale=38, wave=True, coat=.5)
    m['ebony'] = mat('ebony', (.012, .012, .014), .16, coat=1, bump=.05, bscale=30)
    m['black'] = mat('blackmatte', (.02, .02, .023), .55, bump=.3, bscale=160)
    m['marbleb'] = mat('marbleb', (.035, .035, .04), .12, bump=.25, bscale=5, coat=.8)
    m['marblew'] = mat('marblew', (.62, .6, .57), .22, bump=.3, bscale=5, coat=.5)
    m['stone'] = mat('stone', (.33, .32, .3), .8, bump=.9, bscale=40)
    m['brass'] = mat('brass', (.75, .5, .16), .25, metal=1)
    m['bronze'] = mat('bronze', (.42, .22, .08), .22, metal=1, bump=.15, bscale=18)
    m['chrome'] = mat('chrome', (.7, .72, .75), .08, metal=1)
    m['steel'] = mat('steelb', (.3, .31, .33), .35, metal=1, bump=.2, bscale=200)
    m['oxblood'] = mat('oxblood', (.2, .018, .022), .36, bump=.6, bscale=120, coat=.4)
    m['leather'] = mat('leatherb', (.03, .028, .03), .34, bump=.6, bscale=120, coat=.4)
    m['cream'] = mat('cream', (.58, .53, .44), .9, bump=.9, bscale=260)
    m['linen'] = mat('linen', (.72, .7, .66), .85, bump=.7, bscale=180, wave=True)
    m['teal'] = mat('tealv', (.03, .2, .22), .7, bump=.8, bscale=240)
    m['gold'] = mat('goldv', (.5, .33, .07), .7, bump=.8, bscale=240)
    m['wine'] = mat('winev', (.22, .02, .045), .75, bump=.8, bscale=200)
    m['gamber'] = mat('gamber', (.5, .2, .03), .05, coat=1, emit=(.9, .35, .05), estr=.5)
    m['ggreen'] = mat('ggreen', (.03, .2, .06), .05, coat=1, emit=(.1, .6, .15), estr=.25)
    m['gclear'] = mat('gclear', (.55, .65, .7), .03, coat=1, metal=.4)
    m['gdark'] = mat('gdark', (.015, .03, .02), .05, coat=1)
    m['gblue'] = mat('gblue', (.05, .15, .5), .05, coat=1, emit=(.1, .3, 1), estr=.4)
    m['foil'] = mat('foil', (.6, .1, .08), .3, metal=.8)
    m['white'] = mat('porcelain', (.8, .8, .78), .25, coat=.6)
    m['water'] = mat('water', (.012, .07, .09), .03, coat=1, bump=.7, bscale=22, wave=True, emit=(.02, .2, .26), estr=.1)
    m['gwine'] = mat('gwine', (.02, .06, .03), .05, coat=1)
    m['ledamber'] = emit('ledamber', (1, .55, .15), 5); m['ledmag'] = emit('ledmag', (1, .1, .7), 6); m['ledcyan'] = emit('ledcyan', (.1, .8, 1), 6); m['ledwhite'] = emit('ledwhite', (.9, .95, 1), 4)
    m['screen'] = emit('screen', (.15, .5, 1), 3); m['flame'] = emit('flame', (1, .6, .2), 9); m['vinyl'] = mat('vinyl', (.008, .008, .009), .22, bump=.6, bscale=420, wave=True, coat=.6)
    m['felt'] = mat('feltg', (.02, .02, .022), .95, bump=.5, bscale=300)
    return m

def bottle(m, x, y, z, kind=None, s=1.0):
    g = m[kind or random.choice(['gamber', 'gamber', 'ggreen', 'gclear', 'gdark', 'gblue'])]
    cyl(.042 * s, .2 * s, g, (x, y, z), seg=14); cyl(.042 * s, .08 * s, g, (x, y, z + .2 * s), seg=14, r2=.016 * s); cyl(.016 * s, .08 * s, g, (x, y, z + .28 * s), seg=10); cyl(.019 * s, .02 * s, m['brass'] if random.random() < .6 else m['foil'], (x, y, z + .36 * s), seg=10)
def glass(m, x, y, z): cyl(.03, .09, m['gclear'], (x, y, z), seg=12, r2=.036); cyl(.027, .004, m['gamber'], (x, y, z + .06), seg=12)
def lying(m, x, y, z, ang, kind='gdark'):
    R = M.Translation((x, y, z)) @ M.Rotation(ang, 4, 'Z') @ M.Rotation(pi / 2, 4, 'Y')
    for (r, h, off, mm, r2) in ((.045, .24, -.16, m[kind], None), (.045, .07, .08, m[kind], .018), (.018, .1, .15, m['foil'], None)): o = C.cyl('c', r, h, mm, axis='Z', seg=14, r2=r2); o.matrix_world = R @ M.Translation((0, 0, off))

# ------------------------------------------------------------------ club
def clubbar(m):      # 1 x 3, bartender on the west side, guests on the east
    box(.66, 2.92, .86, m['walnut'], (.12, 0, 0), bev=.03); box(.74, 2.96, .05, m['marbleb'], (.11, 0, .86), bev=.012)
    cyl(.016, 2.8, m['brass'], (.44, -1.4, .8), seg=10, rot=M.Rotation(-pi / 2, 4, 'X'))                       # foot / arm rail on the guest side
    box(.03, 2.9, .03, m['ledamber'], (.46, 0, .05), bev=0)                                                       # under-counter glow
    box(.2, 2.92, .6, m['black'], (-.38, 0, 0), bev=.01); box(.2, 2.92, .02, m['ledamber'], (-.38, 0, .6), bev=0); box(.19, 2.9, .012, m['gclear'], (-.38, 0, .62), bev=0)   # lit back shelf
    y = -1.36
    while y < 1.38:
        if abs(y - .35) > .2: bottle(m, -.42 + random.uniform(-.02, .02), y, .63, s=random.uniform(.85, 1.05))
        if random.random() < .7 and abs(y - .35) > .2: bottle(m, -.33, y + .05, .63, s=.8)
        y += random.uniform(.1, .15)
    box(.1, .16, .34, m['brass'], (-.14, .35, .91), bev=.02)                                                       # beer tower
    for dy in (-.05, .05): cyl(.012, .1, m['black'], (-.08, .35 + dy, 1.16), seg=8, rot=M.Rotation(.9, 4, 'Y'))
    box(.2, .3, .012, m['steel'], (-.02, .35, .911), bev=.004)
    for (x, y) in ((.2, -1.15), (.28, -1.02), (.1, -.5), (.3, -.1), (.22, .9), (.3, 1.02), (.12, 1.25)): glass(m, x, y, .91)
    bottle(m, .05, -1.05, .91, 'gamber'); bottle(m, .18, 1.1, .91, 'gclear', .9); bottle(m, .0, -.2, .91, 'ggreen', .9)
    cyl(.1, .1, m['steel'], (.12, .62, .91), seg=20, r2=.12); cyl(.1, .02, m['gclear'], (.12, .62, .99), seg=20)       # ice bucket
    box(.24, .16, .015, m['black'], (.2, -.72, .911), bev=.004); box(.1, .14, .006, m['white'], (.2, -.72, .926), bev=0)   # bar mat + napkins
def djbooth(m):      # 3 x 1, DJ stands on the north side
    box(2.9, .78, .8, m['black'], (0, -.04, 0), bev=.02); box(2.94, .86, .04, m['ebony'], (0, -.03, .8), bev=.01)
    box(2.9, .03, .05, m['ledmag'], (0, -.47, .36), bev=0); box(2.9, .03, .05, m['ledcyan'], (0, -.47, .62), bev=0)
    for sx in (-1, 1):   # turntables
        cx = sx * .92; box(.62, .56, .05, m['steel'], (cx, -.02, .84), bev=.012); cyl(.24, .02, m['chrome'], (cx - .03, -.02, .89), seg=40); cyl(.225, .012, m['vinyl'], (cx - .03, -.02, .91), seg=40)
        cyl(.075, .004, m['ledamber'] if sx < 0 else m['ledcyan'], (cx - .03, -.02, .923), seg=24); cyl(.012, .02, m['chrome'], (cx - .03, -.02, .92), seg=8)
        cyl(.03, .05, m['chrome'], (cx + .25, .18, .89), seg=12); o = box(.016, .34, .016, m['chrome'], (cx + .2, .03, .93), bev=.003, rz=.3); box(.03, .05, .02, m['black'], (cx + .15, -.12, .925), bev=.004, rz=.3)
        box(.03, .22, .012, m['black'], (cx + .26, -.14, .892), bev=.002); cyl(.02, .012, m['ledmag'], (cx - .26, -.24, .892), seg=10)
    box(.74, .6, .07, m['black'], (0, -.02, .84), bev=.012)   # mixer
    for i in range(4):
        x = -.27 + i * .18
        for j in range(3): cyl(.018, .03, m['chrome'] if j else m['ledcyan'], (x, .2 - j * .09, .91), seg=10)
        box(.016, .18, .006, m['steel'], (x, -.14, .91), bev=0); box(.034, .03, .02, m['white'], (x, -.14 + (i % 3 - 1) * .05, .915), bev=.003)
    for i in range(8): box(.03, .014, .008, m['ledmag'] if i < 5 else m['ledamber'], (-.3 + i * .03, .27, .91), bev=0)
    box(.36, .25, .014, m['steel'], (.2, .32, .845), bev=.004, rz=-.12); box(.33, .12, .004, m['black'], (.2, .3, .86), bev=0, rz=-.12)    # laptop base
    o = box(.36, .02, .22, m['screen'], (.215, .44, .85), bev=.004, rz=-.12)
    # headphones
    torus(.07, .012, m['black'], (-1.32, .3, .86)); cyl(.045, .03, m['black'], (-1.39, .3, .845), seg=14); cyl(.045, .03, m['black'], (-1.25, .3, .845), seg=14)
    glass(m, 1.36, .28, .84); bottle(m, 1.36, .12, .84, 'gblue', .8)
def booth(m):        # 2 x 1, back to the north; tufted banquette with a candle table
    box(1.94, .3, .82, m['oxblood'], (0, .33, 0), bev=.09)
    for sx in (-1, 1): box(.3, .92, .7, m['oxblood'], (sx * .82, .0, 0), bev=.09)
    box(1.4, .7, .42, m['oxblood'], (0, -.1, 0), bev=.06)
    for i in range(3): box(.44, .5, .1, m['leather'] if 0 else m['oxblood'], (-.46 + i * .46, .0, .4), bev=.045)
    for i in range(7): ball(.014, .014, .01, m['brass'], at=(-.75 + i * .25, .33, .83))
    for sx in (-1, 1):
        for j in range(3): ball(.014, .014, .01, m['brass'], at=(sx * .82, -.3 + j * .25, .71))
    cyl(.2, .03, m['marbleb'], (0, -.32, .55), seg=30); cyl(.03, .55, m['brass'], (0, -.32, 0), seg=12); cyl(.035, .06, m['gamber'], (0, -.32, .58), seg=12); ball(.012, .012, .02, m['flame'], at=(0, -.32, .66))
    glass(m, -.11, -.36, .58); glass(m, .1, -.27, .58)
def speaker(m):      # 1 x 1: sub cabinet, top cabinet, a moving-head light
    box(.92, .92, .7, m['black'], (0, 0, 0), bev=.02); box(.72, .72, .6, m['black'], (0, .04, .7), bev=.02)
    for sx in (-1, 1):
        for sy in (-1, 1): box(.08, .08, .03, m['steel'], (sx * .43, sy * .43, .69), bev=.008); box(.07, .07, .03, m['steel'], (sx * .33, .04 + sy * .33, 1.29), bev=.008)
    for i in range(9): box(.6, .012, .01, m['steel'], (0, -.2 + i * .06, 1.3), bev=0)
    box(.2, .05, .03, m['steel'], (0, -.41, .7), bev=.008); box(.86, .07, .03, m['ledmag'], (0, -.47, .3), bev=0)
    cyl(.13, .12, m['black'], (.12, .1, 1.31), seg=20); cyl(.1, .16, m['black'], (.12, .1, 1.43), seg=20, rot=M.Rotation(.5, 4, 'X')); o = cyl(.075, .01, m['ledcyan'], (.12, .02, 1.57), seg=20, rot=M.Rotation(.5, 4, 'X'))
def bartable(m):     # 2 x 1: round cocktail table, two stools
    cyl(.4, .035, m['marbleb'], (0, 0, .72), seg=44); torus(.4, .014, m['brass'], (0, 0, .74), seg=44); cyl(.05, .72, m['brass'], (0, 0, 0), seg=14); cyl(.22, .03, m['brass'], (0, 0, 0), seg=24)
    for sx in (-1, 1):
        cyl(.2, .08, m['oxblood'], (sx * .76, sx * .08, .5), seg=30); torus(.2, .018, m['brass'], (sx * .76, sx * .08, .5), seg=30); ball(.014, .014, .01, m['brass'], at=(sx * .76, sx * .08, .585)); torus(.15, .012, m['brass'], (sx * .76, sx * .08, .2), seg=24); cyl(.03, .5, m['brass'], (sx * .76, sx * .08, 0), seg=10)
    cyl(.1, .14, m['steel'], (.06, .1, .755), seg=20, r2=.12); bottle(m, .06, .1, .8, 'ggreen'); glass(m, -.18, -.08, .755); glass(m, .2, -.16, .755); glass(m, -.08, .22, .755)
    cyl(.035, .05, m['gamber'], (-.12, -.25, .755), seg=12); ball(.012, .012, .02, m['flame'], at=(-.12, -.25, .82))

# ------------------------------------------------------------------ villa
def dtable(m):       # 2 x 1: long dining table, six chairs
    for sy in (-1, 1):
        for i in range(3):
            x = -.58 + i * .58; box(.36, .34, .44, m['cream'], (x, sy * .3, 0), bev=.05); box(.38, .07, .86, m['walnut'], (x, sy * .455, 0), bev=.02)
    box(1.84, .56, .05, m['walnut'], (0, 0, .72), bev=.014)
    for sx in (-1, 1):
        for sy in (-1, 1): box(.06, .06, .72, m['walnut'], (sx * .84, sy * .22, 0), bev=.008)
    box(1.5, .2, .006, m['linen'], (0, 0, .771), bev=0)
    for sy in (-1, 1):
        for i in range(3):
            x = -.58 + i * .58; cyl(.1, .012, m['white'], (x, sy * .17, .771), seg=24); cyl(.07, .006, m['brass'] if 0 else m['white'], (x, sy * .17, .784), seg=20); glass(m, x + .15, sy * .1, .771); box(.012, .12, .005, m['chrome'], (x - .13, sy * .17, .771), bev=0)
    for x in (-.4, .4):
        cyl(.04, .02, m['brass'], (x, 0, .777), seg=14); cyl(.01, .2, m['brass'], (x, 0, .777), seg=8)
        for a in range(3): px, py = x + .05 * cos(a * 2.1), .05 * sin(a * 2.1); cyl(.01, .12, m['white'], (px, py, .9), seg=8); ball(.01, .01, .018, m['flame'], at=(px, py, 1.04))
    cyl(.09, .08, m['marbleb'], (0, 0, .777), seg=20, r2=.11)
    for i in range(9): a = i * 2.4; ball(.035, .035, .03, m['wine'], at=(.05 * cos(a) * (i % 3), .05 * sin(a) * (i % 3), .9 + .01 * (i % 2)))
def gpiano(m):       # 2 x 1: grand piano, keyboard on the west, bench beside it
    n = 14; curve = [(.92 * cos(t) * .5 + .44, -.2 + .28 * sin(t)) for t in [-pi / 2 + i * pi / n for i in range(n + 1)]]
    pts = [(-.46, -.46), (.1, -.46), (.3, -.47)] + [(x, y - .0) for x, y in curve if x > .3] + [(.52, .44), (-.46, .44)]
    pts = [(-.46, -.46), (.05, -.46), (.32, -.44), (.55, -.36), (.78, -.2), (.9, .0), (.93, .2), (.88, .36), (.76, .44), (-.46, .44)]
    slab(pts, .34, m['ebony'], (0, 0, .5), bev=.03); slab([(x * .97 - .01, y * .95) for x, y in pts[1:]] + [(-.3, .42 * .95), (-.3, -.46 * .95)], .025, m['ebony'], (.0, 0, .85), bev=.008)
    box(.2, .9, .2, m['ebony'], (-.55, -.01, .5), bev=.012)                                 # key bed
    box(.13, .84, .02, m['white'], (-.56, -.01, .7), bev=.003)
    for i in range(52): box(.132, .001, .022, m['black'], (-.56, -.425 + i * .01625, .7), bev=0)
    k = 0
    for i in range(51):
        if i % 7 in (0, 1, 3, 4, 5): box(.08, .0095, .016, m['black'], (-.535, -.417 + i * .01625, .72), bev=.001)
    box(.03, .5, .12, m['ebony'], (-.37, 0, .86), bev=.004); box(.004, .34, .1, m['white'], (-.39, 0, .88), bev=0)   # music desk + score
    for y in (-.3, 0, .3): box(.02, .05, .012, m['brass'], (-.3, y, .876), bev=.003)
    for (x, y) in ((-.4, -.4), (-.4, .38), (.74, .1)): cyl(.035, .5, m['ebony'], (x, y, 0), seg=10)
    box(.26, .62, .08, m['leather'], (-.84, 0, .46), bev=.03); box(.24, .58, .44, m['ebony'], (-.84, 0, 0), bev=.01)
    for j in range(2):
        for i in range(4): ball(.01, .01, .008, m['brass'], at=(-.9 + j * .12, -.21 + i * .14, .54))
def fourposter(m):   # 2 x 1: headboard on the west
    box(1.78, .9, .3, m['walnut'], (.04, 0, .08), bev=.02); box(1.66, .84, .2, m['linen'], (.08, 0, .38), bev=.06)
    box(.1, .96, 1.0, m['walnut'], (-.9, 0, 0), bev=.02)
    for sy in (-1, 1): box(.3, .36, .1, m['white'], (-.66, sy * .21, .56), bev=.045, rz=sy * .06); box(.2, .26, .09, m['wine'], (-.5, sy * .2, .6), bev=.04, rz=-sy * .2)
    box(1.12, .9, .09, m['wine'], (.3, 0, .55), bev=.04); box(.14, .92, .1, m['linen'], (-.3, 0, .56), bev=.04)
    box(.34, .94, .05, m['gold'], (.66, 0, .63), bev=.02, rz=.05)
    for sx in (-1, 1):
        for sy in (-1, 1): box(.08, .08, 1.9, m['walnut'], (sx * .92, sy * .44, 0), bev=.012); ball(.055, .055, .06, m['brass'], at=(sx * .92, sy * .44, 1.94))
    for sy in (-1, 1): box(1.84, .04, .05, m['walnut'], (0, sy * .44, 1.82), bev=.006)
    for sx in (-1, 1): box(.04, .88, .05, m['walnut'], (sx * .92, 0, 1.82), bev=.006)
    sheer = bpy.data.materials.new('sheer'); sheer.use_nodes = True; nt = sheer.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.8, .78, .72, 1); b.inputs['Alpha'].default_value = .16; b.inputs['Roughness'].default_value = .9
    for sy in (-1, 1): o = box(.34, .05, 1.2, sheer, (-.74, sy * .44, .6), bev=.01); o.visible_shadow = False
    for sy in (-1, 1): o = box(.26, .05, 1.2, sheer, (.78, sy * .44, .6), bev=.01); o.visible_shadow = False
def vsofa(m):        # 2 x 1: back to the north
    box(1.92, .26, .74, m['cream'], (0, .34, 0), bev=.1)
    for sx in (-1, 1): box(.24, .9, .58, m['cream'], (sx * .84, 0, 0), bev=.1)
    box(1.5, .7, .36, m['cream'], (0, -.1, 0), bev=.05)
    for i in range(3): box(.48, .6, .12, m['cream'], (-.49 + i * .49, -.14, .34), bev=.055); box(.46, .16, .3, m['cream'], (-.49 + i * .49, .2, .42), bev=.07)
    box(.3, .28, .1, m['teal'], (-.56, -.02, .5), bev=.045, rz=.4); box(.26, .24, .1, m['gold'], (.6, .0, .5), bev=.045, rz=-.3); box(.2, .2, .08, m['teal'], (.44, -.06, .47), bev=.04, rz=.2)
    box(.4, .52, .03, m['wine'], (-.02, -.26, .47), bev=.014, rz=.12); box(.34, .1, .035, m['wine'], (.0, -.5, .2), bev=.014, rz=.12)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl(.03, .08, m['brass'], (sx * .9, sy * .4, -.04), seg=10)
def fountain(m):     # 2 x 2
    def ring(R0, R1, z0, h, mm, seg=56):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=R1, radius2=R1, depth=h); o = C.finish('ring', bm, mm, smooth=True, weighted=True); o.matrix_world = M.Translation((0, 0, z0 + h / 2)); return o
    ring(0, .97, 0, .34, m['stone']); cyl(.86, .05, m['water'], (0, 0, .3), seg=56)
    torus(.915, .06, m['marblew'], (0, 0, .34), seg=56)
    for i in range(8): a = i * pi / 4; box(.12, .16, .08, m['marblew'], (.915 * cos(a), .915 * sin(a), .33), bev=.02, rz=a)
    cyl(.2, .36, m['marblew'], (0, 0, .3), seg=24, r2=.12); cyl(.46, .1, m['marblew'], (0, 0, .62), seg=40, r2=.5); cyl(.43, .02, m['water'], (0, 0, .71), seg=40); torus(.47, .035, m['marblew'], (0, 0, .72), seg=40)
    cyl(.1, .3, m['marblew'], (0, 0, .7), seg=18, r2=.06); cyl(.2, .06, m['marblew'], (0, 0, .98), seg=28, r2=.23); cyl(.18, .015, m['water'], (0, 0, 1.035), seg=28); ball(.06, .06, .08, m['bronze'], at=(0, 0, 1.1))
    foam = mat('foam', (.5, .6, .62), .4)
    for i in range(6):
        a = i * pi / 3 + .3; torus(.07, .012, foam, (.56 * cos(a), .56 * sin(a), .352), seg=16); ball(.02, .02, .02, m['ledwhite'], at=(.72 * cos(a + .5), .72 * sin(a + .5), .33))
    for i in range(4): a = i * pi / 2 + .6; torus(.045, .01, foam, (.33 * cos(a), .33 * sin(a), .732), seg=14)
def statue(m):       # 2 x 1: marble plinth, bronze ring and a chrome sphere
    box(1.86, .86, .4, m['marbleb'], (0, 0, 0), bev=.02); box(1.7, .7, .06, m['marblew'], (0, 0, .4), bev=.012)
    torus(.3, .07, m['bronze'], (-.38, 0, .72), rot=M.Rotation(1.15, 4, 'X') @ M.Rotation(.35, 4, 'Y'), seg=48)
    torus(.19, .045, m['bronze'], (-.2, .06, .62), rot=M.Rotation(1.3, 4, 'Y') @ M.Rotation(.4, 4, 'X'), seg=40)
    ball(.2, .2, .2, m['chrome'], at=(.48, -.02, .66)); cyl(.1, .06, m['bronze'], (.48, -.02, .46), seg=20, r2=.07)
    box(.2, .1, .004, m['brass'], (.0, -.36, .462), bev=0)
    for sx in (-1, 1): ball(.016, .016, .012, m['ledwhite'], at=(sx * .78, -.28, .46)); ball(.016, .016, .012, m['ledwhite'], at=(sx * .78, .28, .46))
def winerack(m):     # 2 x 1: island with a bottle rack let into the top
    box(1.9, .9, .84, m['walnut'], (0, 0, 0), bev=.02); box(1.94, .94, .05, m['marblew'], (0, 0, .84), bev=.012)
    box(1.04, .72, .03, m['felt'], (-.38, 0, .875), bev=0)
    for i in range(6):
        x = -.82 + i * .176; box(.012, .72, .05, m['walnut'], (x - .088, 0, .89), bev=0)
        for j, y in enumerate((-.19, .19)): lying(m, x, y + (.0), .945, pi / 2 if j else -pi / 2, random.choice(['gdark', 'gdark', 'gwine']))
    box(.012, .72, .05, m['walnut'], (-.82 + 6 * .176 - .088, 0, .89), bev=0); box(1.06, .012, .05, m['walnut'], (-.38, 0, .89), bev=0)
    box(.42, .3, .02, m['walnut'], (.6, .2, .89), bev=.008, rz=.1)                           # board, cheese, knife
    slab([(0, 0), (.14, .02), (.02, .1)], .04, m['gold'], (.5, .14, .91), bev=0); cyl(.045, .03, m['white'], (.7, .26, .91), seg=16); box(.012, .16, .008, m['chrome'], (.66, .12, .91), bev=0, rz=.8)
    for i in range(5): ball(.016, .016, .016, m['wine'], at=(.56 + .02 * (i % 3), .3 - .018 * i, .925))
    bottle(m, .46, -.22, .89, 'gdark'); cyl(.07, .1, m['gclear'], (.74, -.22, .89), seg=18, r2=.03); cyl(.02, .1, m['gclear'], (.74, -.22, .99), seg=10); cyl(.05, .004, m['wine'], (.74, -.22, .93), seg=14)   # bottle + decanter
    glass(m, .58, -.1, .89); glass(m, .86, -.02, .89)

def ceramic_bowl(rx, ry, y, material):
    # Wheel-thrown profile, including the glazed rim and sloping inside wall.
    mesh = bmesh.new()
    rings = []
    for radius, z in [(.38, .12), (.75, .22), (1, .43), (.99, .46),
                      (.88, .48), (.80, .44), (.55, .29), (.18, .24)]:
        rings.append([mesh.verts.new((rx * radius * cos(i * pi / 24),
                                      y + ry * radius * sin(i * pi / 24), z)) for i in range(48)])
    for lower, upper in zip(rings, rings[1:]):
        for i in range(48):
            j = (i + 1) % 48
            mesh.faces.new((lower[i], lower[j], upper[j], upper[i]))
    mesh.faces.new(rings[-1])
    C.finish('Glazed bowl', mesh, material)

def toilet(m):
    glaze = mat('Porcelain', (.62, .69, .68), .22, coat=.6)
    box(.34, .45, .15, glaze, (0, -.05, 0), bev=.06)
    ceramic_bowl(.30, .35, -.09, glaze)
    water = mat('Bowl water', (.075, .14, .15), .15, coat=.8)
    ball(.11, .14, .015, water, (0, -.09, .26))
    box(.64, .21, .53, glaze, (0, .31, 0), bev=.035)
    box(.66, .23, .035, glaze, (0, .31, .53), bev=.015)
    cyl(.04, .012, m['chrome'], (.17, .31, .575))

def washbasin(m):
    glaze = mat('Enamel', (.57, .66, .65), .23, coat=.6)
    ceramic_bowl(.36, .28, -.035, glaze)
    box(.70, .14, .12, glaze, (0, .245, .32), bev=.025)
    cyl(.036, .09, m['chrome'], (0, .24, .48))
    box(.045, .15, .035, m['chrome'], (0, .185, .515), bev=.015)
    for x in [-.20, .20]:
        cyl(.035, .045, m['steel'], (x, .24, .48))
    cyl(.035, .01, m['steel'], (0, -.035, .246))

PROPS = dict(toilet=(1, 1, toilet), washbasin=(1, 1, washbasin), clubbar=(1, 3, clubbar), djbooth=(3, 1, djbooth), booth=(2, 1, booth), speaker=(1, 1, speaker), bartable=(2, 1, bartable),
             dtable=(2, 1, dtable), gpiano=(2, 1, gpiano), fourposter=(2, 1, fourposter), vsofa=(2, 1, vsofa), fountain=(2, 2, fountain), statue=(2, 1, statue), winerack=(2, 1, winerack))

def main():
    sc = C.setup_scene(); os.makedirs(OUT, exist_ok=True)
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT': bpy.data.objects.remove(o)
    sc.cycles.samples = int(arg('--spp', '96')); sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.cycles.filter_width = 1.5
    bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.75, .8, .9, 1); bg.inputs[1].default_value = .26
    def sun(name, d, col, st, ang):
        l = bpy.data.lights.new(name, 'SUN'); l.energy = st; l.color = col; l.angle = math.radians(ang); o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.rotation_euler = V(d).normalized().to_track_quat('Z', 'Y').to_euler()
    sun('key', (-.55, .5, 1.0), (1, .96, .9), 3.8, 14); sun('rim', (.8, -.5, .5), (1, .6, .35), 1.0, 20)
    m = mats(); cam = sc.camera
    for name, (w, h, fn) in PROPS.items():
        if ONLY and name not in ONLY.split(','): continue
        for o in list(bpy.data.objects):
            if o.type == 'MESH': bpy.data.objects.remove(o)
        fn(m); cam.data.ortho_scale = max(w, h); sc.render.resolution_x = w * PX * SS; sc.render.resolution_y = h * PX * SS
        sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True); print('RENDERED', name)
main()
