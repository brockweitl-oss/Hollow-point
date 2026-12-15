"""Hollow Point character renderer (run inside Blender):
   blender -b --factory-startup -P char.py -- --char hero [--only key,key] [--dirs 0,2] [--res 416] [--out DIR]
Builds a 3D character, poses it procedurally per animation frame, renders every frame from 8 facings
(top-down orthographic, world-fixed lighting) to PNGs + jobs.json for tools/b3d/pack.py."""
import bpy, bmesh, math, json, os, sys
from math import sin, cos, pi, sqrt
from mathutils import Vector as V, Matrix as M, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return argv[argv.index(k) + 1] if k in argv else d
CHAR = arg('--char', 'hero'); ONLY = arg('--only'); DIRS = [int(x) for x in arg('--dirs', '0,1,2,3,4,5,6,7').split(',')]
RES = int(arg('--res', '416')); SPAN = 3.25  # metres covered by the frame
OUT = arg('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'b3d', CHAR))
SPP = int(arg('--spp', '40'))

def Rz(a): return M.Rotation(a, 4, 'Z')
def Rx(a): return M.Rotation(a, 4, 'X')
def Ry(a): return M.Rotation(a, 4, 'Y')
def T(x, y, z): return M.Translation((x, y, z))
def rot(yaw=0, pitch=0, roll=0): return Rz(yaw) @ Rx(-pitch) @ Ry(roll)   # pitch+ = lean forward(+Y), roll+ = lean right(+X)
def lerp(a, b, t): return a + (b - a) * t
def ease(t): return t * t * (3 - 2 * t)
ZERO = M.Scale(0, 4)

# ------------------------------------------------------------------ scene
def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
        for d in pr.devices: d.use = d.type == 'OPTIX'
        sc.cycles.device = 'GPU'
    except Exception as e: print('GPU setup failed', e)
    sc.cycles.samples = SPP; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.cycles.use_adaptive_sampling = False
    sc.render.use_persistent_data = True; sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = RES; sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.compression = 10
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; sc.cycles.filter_width = 1.3
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = SPAN; co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co)
    co.location = (0, 0, 12); sc.camera = co
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.4, .5, .72, 1); bg.inputs[1].default_value = .22
    def sun(name, d, col, st, ang):
        l = bpy.data.lights.new(name, 'SUN'); l.energy = st; l.color = col; l.angle = math.radians(ang); o = bpy.data.objects.new(name, l); sc.collection.objects.link(o)
        o.rotation_euler = V(d).normalized().to_track_quat('Z', 'Y').to_euler()   # light shines along -Z of object => Z points to the light
    sun('key', (-.75, .65, .95), (.8, .9, 1.0), 5.2, 6)       # cool moon key from screen upper-left
    sun('rim', (.9, -.6, .4), (1.0, .4, .2), 4.6, 8)        # warm low rim from lower-right (concept art)
    sun('fill', (.3, .5, 1.6), (.7, .8, 1.0), .9, 40)
    return sc

MATS = {}
def mat(name, col, rough=.6, metal=0, bump=0, bscale=60, coat=0, emit=None, estr=0, wave=False, spec=.5):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    try: b.inputs['Coat Weight'].default_value = coat * .45; b.inputs['Coat Roughness'].default_value = .2
    except KeyError: pass
    try: b.inputs['Specular IOR Level'].default_value = spec
    except KeyError: pass
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = estr
    if bump:
        tc = nt.nodes.new('ShaderNodeTexCoord'); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .006
        if wave:
            t = nt.nodes.new('ShaderNodeTexWave'); t.inputs['Scale'].default_value = bscale; t.inputs['Distortion'].default_value = 2.5; t.inputs['Detail'].default_value = 2
        else:
            t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = bscale; t.inputs['Detail'].default_value = 5
        nt.links.new(tc.outputs['Object'], t.inputs['Vector']); nt.links.new(t.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
        cv = nt.nodes.new('ShaderNodeTexNoise'); cv.inputs['Scale'].default_value = 9; cv.inputs['Detail'].default_value = 6; nt.links.new(tc.outputs['Object'], cv.inputs['Vector'])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (col[0] * .45, col[1] * .45, col[2] * .5, 1); mx.inputs[7].default_value = (min(1, col[0] * 1.7), min(1, col[1] * 1.7), min(1, col[2] * 1.75), 1)
        nt.links.new(cv.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
        if coat:   # rain droplets: fine voronoi bump chained after the main bump
            vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 170; nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
            mr2 = nt.nodes.new('ShaderNodeMapRange'); mr2.inputs['From Min'].default_value = 0; mr2.inputs['From Max'].default_value = .22; mr2.inputs['To Min'].default_value = 1; mr2.inputs['To Max'].default_value = 0
            b2 = nt.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .55; b2.inputs['Distance'].default_value = .003
            nt.links.new(vo.outputs['Distance'], mr2.inputs['Value']); nt.links.new(mr2.outputs[0], b2.inputs['Height']); nt.links.new(bp.outputs['Normal'], b2.inputs['Normal']); nt.links.new(b2.outputs['Normal'], b.inputs['Normal'])
        if coat:   # wet patches: noise drives roughness
            mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = max(.08, rough - .22); mr.inputs['To Max'].default_value = rough + .12
            nt.links.new(t.outputs[0], mr.inputs['Value']); nt.links.new(mr.outputs[0], b.inputs['Roughness'])
    MATS[name] = m; return m

# ------------------------------------------------------------------ mesh helpers
def finish(name, bm, material, smooth=True, sub=0, weighted=False, solid=0, fold=0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(material)
    if solid: s = ob.modifiers.new('so', 'SOLIDIFY'); s.thickness = solid; s.offset = 0
    if sub: s = ob.modifiers.new('ss', 'SUBSURF'); s.levels = s.render_levels = sub + (1 if fold else 0)
    if fold:
        tx = bpy.data.textures.get('folds')
        if not tx: tx = bpy.data.textures.new('folds', 'CLOUDS'); tx.noise_scale = .055; tx.noise_depth = 2
        dm = ob.modifiers.new('fold', 'DISPLACE'); dm.texture = tx; dm.strength = fold; dm.mid_level = .5; dm.texture_coords = 'LOCAL'
    if weighted: ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
    return ob
def sgn(x): return -1 if x < 0 else 1
def loft_bm(rings, seg=20, n=2.3, arc=None, cap=True):
    """rings: (cx, cy, z, rx, ry). angle 0 = +X(right), pi/2 = +Y(front)."""
    bm = bmesh.new(); rows = []
    for (cx, cy, z, rx, ry) in rings:
        row = []; cnt = seg if arc is None else seg + 1
        for i in range(cnt):
            a = (i / seg) * 2 * pi if arc is None else arc[0] + (arc[1] - arc[0]) * i / seg
            c, s = cos(a), sin(a); row.append(bm.verts.new((cx + rx * sgn(c) * abs(c) ** (2 / n), cy + ry * sgn(s) * abs(s) ** (2 / n), z)))
        rows.append(row)
    for r in range(len(rows) - 1):
        A, B = rows[r], rows[r + 1]; cnt = len(A)
        for i in range(cnt if arc is None else cnt - 1):
            j = (i + 1) % cnt; bm.faces.new((A[i], A[j], B[j], B[i]))
    if cap and arc is None: bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    return bm
def loft(name, rings, material, seg=20, n=2.3, arc=None, sub=1, solid=0, fold=0): return finish(name, loft_bm(rings, seg, n, arc), material, sub=sub, solid=solid, fold=fold)
def capsule(name, r0, r1, L, material, flat=1.0, seg=12, fold=0):
    return loft(name, [(0, 0, -r0 * .75, r0 * .55, r0 * .55 * flat), (0, 0, -r0 * .3, r0 * .95, r0 * .95 * flat), (0, 0, L * .35, lerp(r0, r1, .35) * 1.04, lerp(r0, r1, .35) * 1.04 * flat), (0, 0, L, r1, r1 * flat), (0, 0, L + r1 * .7, r1 * .5, r1 * .5 * flat)], material, seg=seg, n=2, fold=fold)
def box(name, sx, sy, sz, material, bev=None, at=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V((v.co.x * sx + at[0], v.co.y * sy + at[1], v.co.z * sz + at[2]))
    b = min(sx, sy, sz) * .22 if bev is None else bev
    if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=2, affect='EDGES', profile=.6)
    return finish(name, bm, material, weighted=True)
def cyl(name, r, L, material, axis='Y', at=(0, 0, 0), seg=14, r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=L)
    R = {'Y': Rx(-pi / 2), 'X': Ry(pi / 2), 'Z': M.Identity(4)}[axis]   # cone axis is Z, centred
    for v in bm.verts: v.co = (R @ V((v.co.x, v.co.y, v.co.z + L / 2))) + V(at)   # start at `at`, extend along +axis
    return finish(name, bm, material, weighted=True)
def ball(name, rx, ry, rz, material, at=(0, 0, 0), seg=14):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2 + 1), radius=1)
    for v in bm.verts: v.co = V((v.co.x * rx + at[0], v.co.y * ry + at[1], v.co.z * rz + at[2]))
    return finish(name, bm, material)

def align(A, B, hint=V((0, 0, 1))):
    """frame at A with +Z toward B, +Y toward hint (as far as possible)."""
    z = (B - A); z = z.normalized() if z.length > 1e-6 else V((0, 0, 1)); x = hint.cross(z)
    if x.length < 1e-4: x = V((1, 0, 0)).cross(z)
    if x.length < 1e-4: x = V((0, 1, 0)).cross(z)
    x.normalize(); y = z.cross(x); m = M((x, y, z)).transposed().to_4x4(); m.translation = A; return m
def ik(S, Tg, l1, l2, pole):
    d = Tg - S; L = d.length; mx = (l1 + l2) * .995
    if L > mx: Tg = S + d * (mx / L); d = Tg - S; L = mx
    if L < 1e-4: L = 1e-4; d = V((0, 0, -1e-4))
    L = max(L, abs(l1 - l2) + .01); u = d.normalized(); a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = sqrt(max(0, l1 * l1 - a * a))
    p = pole - u * pole.dot(u)
    if p.length < 1e-4: p = V((0, 1, 0)) - u * u.y
    return S + u * a + p.normalized() * h, S + u * L

# ------------------------------------------------------------------ character
class Dim:
    def __init__(s, k=1.0, w=1.0):
        s.k = k; s.w = w; s.spine = .25 * k; s.shw = .2 * w * k; s.shz = .27 * k; s.neck = .355 * k; s.hipw = .095 * w * k
        s.ua = .29 * k; s.fa = .265 * k; s.th = .45 * k; s.sh = .43 * k; s.ank = .09 * k; s.pz = .98 * k

class Char:
    def __init__(s, spec):
        s.spec = spec; s.S = Dim(spec.get('k', 1), spec.get('w', 1)); s.parts = []; s.skirt = None; s.weapons = {}; s.build()
    def add(s, ob, frame, layer, local=None, tag=None):
        s.parts.append((ob, frame, layer, local if local is not None else M.Identity(4), tag)); return ob

    # ---------------- build
    def build(s):
        sp = s.spec; S = s.S; k = S.k; w = S.w; c = sp['col']
        top = mat(CHAR + '_top', c['top'], sp.get('top_rough', .42), bump=.5, bscale=sp.get('top_bump', 90), coat=sp.get('wet', .5))
        pant = mat(CHAR + '_pant', c['pant'], .7, bump=.4, bscale=140, wave=True)
        vest = mat(CHAR + '_vest', c['vest'], .8, bump=.9, bscale=45, wave=True)
        skin = mat(CHAR + '_skin', c['skin'], .55, bump=.1, bscale=200)
        hair = mat(CHAR + '_hair', c['hair'], .38, bump=1.0 if sp.get('hair') == 'messy' else .25, bscale=30 if sp.get('hair') == 'messy' else 12, wave=True)
        boot = mat('boot', (.02, .02, .022), .3, bump=.2, bscale=120, coat=.6)
        glove = mat(CHAR + '_glove', c.get('glove', (.025, .025, .028)), .5, bump=.3, bscale=160)
        metal = mat('gunmetal', (.06, .065, .075), .34, metal=.9, bump=.15, bscale=220)
        steel = mat('steel', (.45, .47, .5), .3, metal=1)
        polymer = mat('polymer', (.03, .032, .036), .55, bump=.3, bscale=260)
        red = mat('red', (.85, .05, .04), .5, emit=(1, .06, .04), estr=.6)
        strap = mat('strap', (.035, .035, .04), .75, bump=.8, bscale=260, wave=True)
        # --- pelvis + legs (layer L)
        s.add(loft('pelvis', [(0, 0, -.13 * k, .14 * w * k, .1 * k), (0, 0, -.02 * k, .168 * w * k, .118 * k), (0, 0, .1 * k, .158 * w * k, .108 * k)], pant), 'P', 'L')
        s.add(loft('belt', [(0, 0, .055 * k, .172 * w * k, .121 * k), (0, 0, .1 * k, .17 * w * k, .119 * k)], strap, sub=0), 'P', 'L')
        s.add(box('buckle', .05 * k, .012, .035 * k, steel, at=(0, .121 * k, .078 * k)), 'P', 'L')
        for sd, sx in (('R', 1), ('L', -1)):
            s.add(capsule('th' + sd, .088 * w * k, .066 * w * k, S.th, pant, fold=.016), 'th' + sd, 'L')
            s.add(capsule('sh' + sd, .064 * w * k, .05 * w * k, S.sh, pant, fold=.014), 'sh' + sd, 'L')
            s.add(ball('knee' + sd, .068 * w * k, .068 * w * k, .068 * w * k, pant), 'sh' + sd, 'L')
            if sp.get('kneepad'): s.add(box('kpad' + sd, .1 * k, .035, .13 * k, polymer, at=(0, .06 * w * k, .01)), 'sh' + sd, 'L')
            b = s.add(loft('boot' + sd, [(0, .055, -.088, .05 * w, .13), (0, .06, -.05, .054 * w, .14), (0, .045, -.005, .05 * w, .115), (0, .0, .05, .052 * w, .062)], boot, n=2.8), 'f' + sd, 'L')
            s.add(box('sole' + sd, .105 * w, .285, .022, mat('sole', (.012, .012, .012), .9), at=(0, .058, -.088)), 'f' + sd, 'L')
        if sp.get('holster'):
            s.add(box('holster', .05, .09, .2, polymer, at=(.105 * w * k, .0, .2)), 'thR', 'L'); s.add(loft('hstrap', [(0, 0, .2, .095 * w * k, .095 * w * k), (0, 0, .235, .095 * w * k, .095 * w * k)], strap, sub=0), 'thR', 'L')
        # --- skirt (long coat tails / jacket hem), regenerated per frame
        if sp.get('skirt'):
            sk = sp['skirt']; s.skirt = dict(len=sk[0], flare=sk[1], obs=[], seg=9, rows=6)
            for side in (0, 1):
                g = .32; v = .05; arc = (pi / 2 + g, 3 * pi / 2 - v) if side == 0 else (3 * pi / 2 + v, 5 * pi / 2 - g)
                rings = [(0, 0, -i * .1, .2, .15) for i in range(s.skirt['rows'])]
                ob = loft('skirt%d' % side, rings, top, seg=s.skirt['seg'], arc=arc, sub=1, solid=.014, fold=.02); s.skirt['obs'].append((ob, arc))
                s.add(ob, 'ROOT', 'L', tag='skirt')
        # --- torso (layer U)
        tk = sp.get('tk', 1.0)   # torso bulk
        tr = [(0, 0, -.29 * k, .15, .1), (0, 0, -.13 * k, .168, .112), (0, .004, 0, .188, .128), (0, .008, .14 * k, .204, .134), (0, .002, .215 * k, .232, .12), (0, 0, .268 * k, .236, .1), (0, 0, .298 * k, .15, .085), (0, 0, .318 * k, .08, .066)]
        s.add(loft('torso', [(cx, cy, z, rx * w * k * tk, ry * k * tk) for cx, cy, z, rx, ry in tr], top, fold=.02), 'C', 'U')
        for sx in (1, -1): s.add(ball('delt%d' % sx, .074 * w * k * tk, .088 * k * tk, .06 * k, top, at=(sx * .212 * w * k, 0, .25 * k)), 'C', 'U'); s.add(box('epaul%d' % sx, .11 * k, .045, .012, strap, bev=.004), 'C', 'U', T(sx * .17 * w * k * tk, 0, .301 * k * tk))
        s.add(capsule('neck', .052 * k, .05 * k, .08 * k, skin if not sp.get('balaclava') else vest), 'C', 'U', T(0, .008, .3 * k))
        if sp.get('stealth_suit'):
            # Fitted collar and a shallow reinforced back yoke sit inside the shoulder line.
            s.add(loft('zip_neck', [(0, .006, .27 * k, .087 * k, .083 * k), (0, .006, .34 * k, .068 * k, .066 * k)], vest, seg=16, solid=.005), 'C', 'U')
            s.add(loft('back_yoke', [(0, -.095 * k, .1 * k, .10 * w * k, .044 * k), (0, -.087 * k, .22 * k, .156 * w * k, .059 * k), (0, -.054 * k, .276 * k, .134 * w * k, .052 * k)], vest, n=2.6), 'C', 'U')
            s.add(box('yoke_tab', .041 * k, .019 * k, .032 * k, polymer, at=(0, -.145 * k, .195 * k)), 'C', 'U')
            # Wraith's storm shell. Keep the head free to turn inside the crescent
            # collar. The broken shoulder chevron stays legible at phone scale.
            shell = mat('storm_shell', (.011, .024, .03), .49, bump=.32, bscale=94, coat=.56)
            welt = mat('storm_welt', (.066, .115, .123), .46, bump=.3, bscale=115, metal=.18)
            stripe = mat('harrow_copper', (.84, .25, .044), .46, metal=.14, emit=(.4, .08, .012), estr=.34)
            for sx in (-1, 1):
                at = T(sx * .207, .0, .273) @ Ry(sx * .19)
                s.add(loft('shell%d' % sx, [(0, 0, -.055, .092, .115), (0, 0, .04, .098, .117),
                         (0, -.002, .064, .078, .102), (0, -.004, .073, .06, .084)],
                         shell, n=3, solid=.006), 'C', 'U', at)
                s.add(box('welt%d' % sx, .022, .167, .014, welt, bev=.004), 'C', 'U', at @ T(sx*.046, -.004, .071))
                s.add(box('clasp%d' % sx, .056, .052, .02, polymer, bev=.006), 'C', 'U', at @ T(-sx*.038, -.055, .076))
                if sx < 0:
                    for j, y in enumerate((-.031,.038)):
                        s.add(box('chevron%d' % j, .038, .081, .011, stripe, bev=.003), 'C', 'U',
                              at @ T(.002, y, .085) @ Rz((1 - 2*j) * .43))
            arc = (pi/2 + .95, 5*pi/2 - .95)
            s.add(loft('storm_neck', [(0, -.026, .235, .12, .117), (0, -.035, .304, .155, .135),
                       (0, -.029, .356, .148, .128)], shell, seg=22, arc=arc, sub=1, solid=.014), 'C', 'U')
            s.add(loft('welt_neck', [(0, -.029, .342, .153, .132), (0, -.029, .356, .149, .129)],
                       welt, seg=22, arc=arc, sub=0, solid=.008), 'C', 'U')
            for sx in (-1, 1):
                s.add(ball('phones%d' % sx, .027, .046, .055, polymer, at=(sx*.104, -.009, .129)), 'H', 'U')
                s.add(box('band%d' % sx, .014, .065, .034, welt, bev=.006, at=(sx*.127, -.009, .134)), 'H', 'U')
        if sp.get('collar'):   # popped coat collar: open at the front
            s.add(loft('collar', [(0, -.005, .28 * k, .105 * k, .096 * k), (0, -.014, .33 * k, .125 * k, .108 * k), (0, -.026, .38 * k, .152 * k, .128 * k)], top, seg=14, arc=(pi / 2 + .75, 5 * pi / 2 - .75), sub=1, solid=.012), 'C', 'U')
            for sx in (1, -1):   # lapels
                s.add(box('lapel%d' % sx, .075 * k, .016, .2 * k, top, at=(0, 0, 0)), 'C', 'U', T(sx * .075 * w * k, .128 * k, .14 * k) @ Rz(-sx * .35) @ Ry(sx * .32))
            s.add(box('vfront', .13 * k, .03, .3 * k, vest, at=(0, .118 * k, .05 * k)), 'C', 'U')
        if sp.get('harness'):
            for sx in (1, -1):
                s.add(box('hs_top%d' % sx, .036, .19 * k, .012, strap, bev=.004, at=(0, 0, 0)), 'C', 'U', T(sx * .1 * w * k, -.005, .293 * k) @ Rz(sx * .12) @ Ry(sx * .32))
                s.add(box('hs_back%d' % sx, .036, .014, .22 * k, strap, bev=.004), 'C', 'U', T(sx * .062 * w * k, -.128 * k, .16 * k) @ Ry(-sx * .3))
                s.add(box('hs_frnt%d' % sx, .034, .014, .2 * k, strap, bev=.004), 'C', 'U', T(sx * .1 * w * k, .137 * k, .16 * k))
            s.add(box('hs_ring', .05, .02, .05, metal, at=(0, -.138 * k, .1 * k)), 'C', 'U')
        if sp.get('shirt'):   # suit: shirt V + tie + pocket square
            s.add(box('shirt', .09 * k, .02, .16 * k, mat('shirt', sp['shirt'], .6), at=(0, .128 * k, .2 * k)), 'C', 'U'); s.add(box('tie', .03, .02, .2 * k, mat('tie', (.02, .02, .024), .4), at=(0, .137 * k, .16 * k)), 'C', 'U')
            s.add(loft('scollar', [(0, 0, .29 * k, .07 * k, .064 * k), (0, 0, .325 * k, .074 * k, .068 * k)], mat('shirt', sp['shirt'], .6), seg=12, sub=1, solid=.008), 'C', 'U')
            for sx in (1, -1): s.add(box('slapel%d' % sx, .06 * k, .014, .19 * k, top), 'C', 'U', T(sx * .085 * w * k, .13 * k, .16 * k) @ Rz(-sx * .3) @ Ry(sx * .38))
            s.add(box('pocketsq', .035, .012, .014, mat('white', (.8, .8, .82), .7), at=(-.12 * w * k, .128 * k, .2 * k)), 'C', 'U')
        if sp.get('plate'):   # tactical vest: plate carrier, pouches, radio, back panel
            s.add(loft('carrier', [(0, .004, -.1 * k, .185 * w * k * tk, .14 * k * tk), (0, .008, .12 * k, .2 * w * k * tk, .148 * k * tk), (0, .004, .23 * k, .19 * w * k * tk, .13 * k * tk)], vest, n=3.2), 'C', 'U')
            for i, px in enumerate((-.1, 0, .1)): s.add(box('pouch%d' % i, .075 * k, .05, .12 * k, vest, at=(px * w * k * tk, .165 * k * tk, -.02 * k)), 'C', 'U'); s.add(box('pflap%d' % i, .078 * k, .054, .03 * k, strap, at=(px * w * k * tk, .167 * k * tk, .04 * k)), 'C', 'U')
            s.add(box('radio', .055, .04, .13, polymer, at=(-.12 * w * k * tk, -.15 * k * tk, .17 * k)), 'C', 'U'); s.add(cyl('antenna', .005, .22, polymer, axis='Z', at=(-.12 * w * k * tk, -.16 * k * tk, .23 * k), seg=6), 'C', 'U')
            s.add(box('backpanel', .2 * w * k, .04, .22 * k, vest, at=(.02, -.155 * k * tk, .08 * k)), 'C', 'U')
            for sx in (1, -1): s.add(box('vstrap%d' % sx, .05, .2 * k * tk, .014, strap, bev=.004), 'C', 'U', T(sx * .11 * w * k, 0, .298 * k * tk + (tk - 1) * .05) @ Ry(sx * .28))
        if sp.get('pauldron'):
            pm = mat(CHAR + '_armor', c.get('armor', (.045, .047, .052)), .36, metal=.5, bump=.25, bscale=40, coat=.4)
            for sx in (1, -1):
                s.add(loft('pauld%d' % sx, [(0, 0, -.05, .1 * k, .12 * k), (0, 0, .0, .125 * k, .14 * k), (0, 0, .05, .1 * k, .12 * k), (0, 0, .075, .04 * k, .05 * k)], pm, n=3), 'C', 'U', T(sx * .245 * w * k, 0, .29 * k) @ Ry(sx * .5))
            s.add(loft('chestplate', [(0, .1 * k, -.08 * k, .15 * w * k, .09 * k), (0, .1 * k, .1 * k, .17 * w * k, .1 * k), (0, .09 * k, .22 * k, .15 * w * k, .08 * k)], pm, n=3.5), 'C', 'U')
            s.add(loft('backplate', [(0, -.1 * k, -.08 * k, .15 * w * k, .08 * k), (0, -.1 * k, .1 * k, .17 * w * k, .09 * k), (0, -.09 * k, .22 * k, .15 * w * k, .07 * k)], pm, n=3.5), 'C', 'U')
            for i in range(5): s.add(cyl('shell%d' % i, .011, .05, mat('shellred', (.6, .06, .04), .4), axis='Z', at=(-.11 * k + i * .03, .2 * k, .0), seg=8), 'C', 'U')
            s.add(loft('gorget', [(0, 0, .29 * k, .1 * k, .1 * k), (0, 0, .36 * k, .12 * k, .115 * k)], pm, seg=14, sub=1, solid=.014), 'C', 'U')
        if sp.get('hood'):
            pass
        # --- arms
        for sd, sx in (('R', 1), ('L', -1)):
            s.add(capsule('ua' + sd, .068 * w * k * tk, .056 * w * k * tk, S.ua, top, fold=.022), 'ua' + sd, 'U')
            s.add(capsule('fa' + sd, .057 * w * k * tk, .045 * w * k * tk, S.fa, top, fold=.02), 'fa' + sd, 'U')
            s.add(ball('elb' + sd, .056 * w * k * tk, .056 * w * k * tk, .056 * w * k * tk, top), 'fa' + sd, 'U')
            s.add(loft('cuff' + sd, [(0, 0, S.fa - .05, .046 * w * k * tk, .046 * w * k * tk), (0, 0, S.fa, .047 * w * k * tk, .047 * w * k * tk)], strap if not sp.get('shirt') else mat('shirt', sp['shirt'], .6), sub=0, n=2), 'fa' + sd, 'U')
            s.add(loft('hand' + sd, [(0, -.012, -.002, .034, .02), (0, .03, -.004, .046, .045), (0, .062, -.004, .044, .042), (0, .09, -.006, .03, .022)], glove, seg=12, n=2.4), 'h' + sd, 'U', Ry(0) @ M.Diagonal((1, 1, .72, 1)))
            s.add(ball('thumb' + sd, .016, .03, .016, glove, at=(-sx * .04, .035, .0)), 'h' + sd, 'U')
            if sp.get('elbowpad'): s.add(box('epad' + sd, .08 * k, .03, .1 * k, polymer, at=(0, -.05 * w * k, .02)), 'fa' + sd, 'U')
        if sp.get('armband'): s.add(loft('armband', [(0, 0, .1, .066 * w * k * tk, .066 * w * k * tk), (0, 0, .15, .065 * w * k * tk, .065 * w * k * tk)], red, sub=0, n=2), 'uaL', 'U')
        if sp.get('watch'): s.add(loft('watch', [(0, 0, S.fa - .075, .048 * k, .048 * k), (0, 0, S.fa - .055, .048 * k, .048 * k)], steel, sub=0, n=2), 'faL', 'U')
        # --- head
        hk = sp.get('hk', 1.0) * k
        s.add(loft('head', [(0, .006, 0, .056 * hk, .062 * hk), (0, .012, .035 * hk, .076 * hk, .088 * hk), (0, .012, .09 * hk, .088 * hk, .103 * hk), (0, .008, .15 * hk, .09 * hk, .106 * hk), (0, .004, .2 * hk, .078 * hk, .094 * hk), (0, 0, .232 * hk, .045 * hk, .055 * hk)], skin if not sp.get('balaclava') else vest, n=2.2), 'H', 'U')
        s.add(ball('nose', .014 * hk, .022 * hk, .02 * hk, skin if not sp.get('balaclava') else vest, at=(0, .112 * hk, .095 * hk)), 'H', 'U')
        for sx in (1, -1): s.add(ball('ear%d' % sx, .012 * hk, .022 * hk, .03 * hk, skin if not sp.get('balaclava') else vest, at=(sx * .09 * hk, .0, .1 * hk)), 'H', 'U')
        hs = sp.get('hair')
        if hs:
            bm = loft_bm([(0, -.012, .1 * hk, .094 * hk, .112 * hk), (0, -.01, .15 * hk, .099 * hk, .117 * hk), (0, -.006, .205 * hk, .09 * hk, .106 * hk), (0, -.002, .242 * hk, .062 * hk, .072 * hk), (0, 0, .256 * hk, .02 * hk, .024 * hk)], seg=22, n=2.1)
            for v in bm.verts:
                if v.co.y > .03 and v.co.z < .15 * hk: v.co.z = lerp(v.co.z, .16 * hk, .85)   # hairline: lift the front edge off the face
                j = noise.noise(v.co * (38 if hs == 'messy' else 14)) * (.011 if hs == 'messy' else .003); v.co += V((v.co.x, v.co.y, .3 * v.co.z)).normalized() * j
            s.add(finish('hair', bm, hair, sub=1), 'H', 'U')
            if hs == 'messy':
                for i, (hx, hy, ya, ln) in enumerate([(-.05, .07, .5, .07), (-.015, .085, .15, .08), (.03, .08, -.3, .075), (.06, .05, -.7, .06), (-.07, .02, 1.0, .06), (.075, -.01, -1.2, .055), (0, -.07, 3.1, .07), (-.05, -.06, 2.5, .06), (.05, -.06, -2.6, .06)]):
                    s.add(ball('lock%d' % i, .02 * hk, ln * hk, .016 * hk, hair, at=(0, ln * .5 * hk, 0)), 'H', 'U', T(hx * hk, hy * hk, .215 * hk) @ Rz(-ya) @ Rx(-.45))
            else:   # slick parted hair: comb ridge
                s.add(ball('part', .03 * hk, .1 * hk, .012 * hk, hair, at=(.03 * hk, 0, .25 * hk)), 'H', 'U')
        if sp.get('nvg'):
            nv = mat('nvbody', (.03, .033, .036), .5, bump=.2, bscale=200); glow = mat('nvglow', (.1, 1, .25), .2, emit=(.12, 1, .3), estr=5)
            s.add(loft('nvband', [(0, -.008, .145 * hk, .099 * hk, .118 * hk), (0, -.008, .18 * hk, .096 * hk, .114 * hk)], strap, sub=0, solid=.008), 'H', 'U')
            s.add(box('nvstrap', .03, .23 * hk, .012, strap, at=(0, -.005, .255 * hk)), 'H', 'U')
            s.add(box('nvmount', .1 * hk, .05 * hk, .045 * hk, nv, at=(0, .105 * hk, .205 * hk)), 'H', 'U')
            for i, lx in enumerate((-.036, 0, .036)):
                Lm = T(lx * hk, .1 * hk, .215 * hk + (.012 if i == 1 else 0)) @ Rx(-.55)
                s.add(cyl('nvt%d' % i, .0165 * hk, .06 * hk, nv, axis='Z'), 'H', 'U', Lm); s.add(cyl('nvl%d' % i, .0125 * hk, .004, glow, axis='Z', at=(0, 0, .06 * hk)), 'H', 'U', Lm)
        if sp.get('earpiece'):
            s.add(ball('earpc', .01, .014, .014, polymer, at=(.098 * hk, .0, .11 * hk)), 'H', 'U'); s.add(cyl('epwire', .004, .12, mat('white', (.8, .8, .82), .7), axis='Z', at=(.1 * hk, -.02, -.0), seg=6), 'H', 'U')
        hm = sp.get('helmet')
        if hm:
            hmat = mat(CHAR + '_helm', c.get('helm', (.04, .042, .046)), .4, metal=.2, bump=.3, bscale=70, coat=.3)
            s.add(loft('helmet', [(0, -.006, .085 * hk, .108 * hk, .128 * hk), (0, -.006, .15 * hk, .114 * hk, .134 * hk), (0, -.004, .215 * hk, .1 * hk, .118 * hk), (0, 0, .258 * hk, .065 * hk, .078 * hk), (0, 0, .272 * hk, .02 * hk, .025 * hk)], hmat, n=2.3), 'H', 'U')
            for sx in (1, -1): s.add(box('rail%d' % sx, .014, .11 * hk, .03 * hk, polymer, at=(sx * .112 * hk, -.005, .14 * hk)), 'H', 'U'); s.add(ball('earcup%d' % sx, .022, .04 * hk, .045 * hk, polymer, at=(sx * .108 * hk, -.005, .1 * hk)), 'H', 'U')
            s.add(box('nvgshroud', .05 * hk, .03, .04 * hk, polymer, at=(0, .125 * hk, .19 * hk)), 'H', 'U')
            for i in range(3): s.add(box('velcro%d' % i, .05 * hk, .05 * hk, .008, strap, at=((i - 1) * .06 * hk, -.04 * hk if i != 1 else -.07 * hk, .262 * hk - abs(i - 1) * .022 * hk)), 'H', 'U')
            if hm == 'visor':
                s.add(loft('visor', [(0, .0, .07 * hk, .112 * hk, .14 * hk), (0, .0, .17 * hk, .116 * hk, .148 * hk)], mat('visor', (.02, .03, .04), .08, metal=.6, coat=1), seg=14, arc=(pi / 2 - 1.15, pi / 2 + 1.15), sub=1, solid=.006), 'H', 'U')
            if hm == 'clear':
                s.add(loft('visorc', [(0, .0, .05 * hk, .114 * hk, .15 * hk), (0, .0, .19 * hk, .118 * hk, .156 * hk)], mat('visorc', (.35, .45, .5), .05, metal=.3, coat=1), seg=14, arc=(pi / 2 - 1.2, pi / 2 + 1.2), sub=1, solid=.005), 'H', 'U')
        # --- specialist kit: cowl, cap, hat, backpack, crosses, arm bands, bite sleeve, blade
        if sp.get('livery'):
            # Table staff wear the same double bar on both shoulders. The offset
            # crown and elliptical peak follow the head, independent of the coat.
            braid = mat('house_braid', (.71, .50, .24), .39, metal=.28, bump=.12, bscale=96)
            cord = mat('house_cord', (.47, .012, .019), .62, bump=.15, bscale=84, emit=(.76,.018,.02), estr=.26)
            felt = mat('house_felt', (.022, .032, .057), .74, bump=.34, bscale=140)
            hide = mat('house_hide', (.012, .014, .021), .34, bump=.13, bscale=80, coat=.37)
            inset = mat('house_lining', (.112, .139, .175), .57, bump=.21, bscale=120)
            arc = (pi/2+.80, 5*pi/2-.80)
            s.add(loft('coat_collar', [(0,-.02,.20,.19,.135),(0,-.026,.268,.20,.14),
                       (0,-.025,.308,.151,.123),(0,-.027,.353,.11,.098)], inset,
                       seg=24, arc=arc, sub=1, solid=.01), 'C','U')
            for sx in (-1, 1):
                seam = T(sx*.205,-.008,.305) @ Rz(sx*.08) @ Ry(sx*.19)
                s.add(box('tab%d' % sx, .152,.096,.023,hide,bev=.009),'C','U', seam)
                s.add(box('house_bar%d' % sx, .061,.091,.009,cord,bev=.003),'C','U',
                      seam @ T(.03*sx,0,.015))
                s.add(box('braid%d' % sx, .017,.09,.008,braid,bev=.002),'C','U',
                      seam @ T(-.019*sx,0,.016))
                s.add(cyl('button%d' % sx,.012,.009,braid,axis='Z'),'C','U',
                      seam @ T(-.05*sx,0,.012))
            peak = T(0,.03,.141) @ Rx(.095)
            s.add(loft('crown',[(0,-.005,.155,.103,.12),(0,-.008,.199,.11,.126),
                       (0,.016,.255,.143,.143),(0,.019,.270,.139,.14),(0,.014,.277,.105,.119),
                       (0,0,.282,.047,.062)],felt,seg=32,n=2.15),'H','U')
            s.add(loft('cord',[(0,-.004,.163,.106,.122),(0,-.004,.199,.115,.129)],cord,sub=0,solid=.003),'H','U')
            s.add(loft('piping',[(0,.016,.251,.142,.144),(0,.019,.263,.142,.143)],cord,sub=0,solid=.004),'H','U')
            # A shallow top seam catches the overhead light as the head turns.
            for sx in (-1,1):
                s.add(box('seam%d' % sx,.008,.175,.008,inset,bev=.003),'H','U',
                      T(.047*sx,.01,.277) @ Rz(.19*sx))
            s.add(ball('peak',.112,.092,.011,hide,at=(0,.092,.004)),'H','U',peak)
            s.add(box('crest',.036,.008,.036,braid,bev=.003),'H','U',T(0,.144,.222) @ Rx(-.56) @ Ry(pi/4))
            s.add(box('crest_inset',.014,.009,.014,cord,bev=.002),'H','U',T(0,.149,.22) @ Rx(-.56) @ Ry(pi/4))
        if sp.get('cowl'):
            hd = mat(CHAR + '_hood', c.get('hood', c['top']), .85, bump=.8, bscale=60, wave=True)
            s.add(loft('cowl', [(0, -.02, .02 * hk, .1 * hk, .11 * hk), (0, -.012, .1 * hk, .118 * hk, .14 * hk), (0, -.008, .19 * hk, .112 * hk, .136 * hk), (0, -.012, .255 * hk, .075 * hk, .095 * hk), (0, -.03, .285 * hk, .02 * hk, .03 * hk)], hd, n=2.3), 'H', 'U')
            s.add(loft('cowlcape', [(0, -.012, .2 * k, .255 * w * k, .15 * k), (0, -.008, .29 * k, .21 * w * k, .13 * k), (0, 0, .335 * k, .1 * k, .09 * k)], hd, n=2.4), 'C', 'U')
        if sp.get('cap'):
            cm = mat(CHAR + '_cap', sp['cap'], .7, bump=.4, bscale=80)
            s.add(loft('cap', [(0, -.006, .13 * hk, .1 * hk, .118 * hk), (0, -.004, .21 * hk, .095 * hk, .112 * hk), (0, 0, .255 * hk, .06 * hk, .07 * hk), (0, 0, .268 * hk, .02 * hk, .02 * hk)], cm, n=2.2), 'H', 'U')
            if sp.get('capbrim', True): s.add(box('brim', .15 * hk, .12 * hk, .012, cm, bev=.004, at=(0, .15 * hk, .16 * hk)), 'H', 'U')
        if sp.get('hat'):
            hm2 = mat(CHAR + '_hat', sp['hat'], .75, bump=.3, bscale=90)
            s.add(cyl('hbrim', .205 * hk, .014, hm2, axis='Z', at=(0, 0, .195 * hk), seg=26), 'H', 'U')
            s.add(loft('hcrown', [(0, 0, .2 * hk, .106 * hk, .122 * hk), (0, 0, .275 * hk, .096 * hk, .112 * hk), (0, 0, .292 * hk, .06 * hk, .08 * hk)], hm2, n=2.2), 'H', 'U')
            s.add(loft('hband', [(0, 0, .212 * hk, .11 * hk, .126 * hk), (0, 0, .236 * hk, .108 * hk, .124 * hk)], mat(CHAR + '_hband', sp.get('hatband', (.5, .05, .05)), .5), sub=0, n=2.2), 'H', 'U')
        if sp.get('cross') and sp.get('helmet'):
            s.add(box('hcrossa', .13 * hk, .04 * hk, .012, red, at=(0, -.004, .268 * hk)), 'H', 'U'); s.add(box('hcrossb', .04 * hk, .13 * hk, .012, red, at=(0, -.004, .268 * hk)), 'H', 'U')
        if sp.get('pack'):
            pk = mat(CHAR + '_pack', sp['pack'], .7, bump=.5, bscale=60)
            s.add(box('pack', .27 * w * k, .14, .36 * k, pk, bev=.02, at=(0, -.21 * k * tk, .1 * k)), 'C', 'U')
            if sp.get('cross'): s.add(box('pcrossa', .17 * k, .045, .014, red, at=(0, -.21 * k * tk, .285 * k)), 'C', 'U'); s.add(box('pcrossb', .05, .125, .014, red, at=(0, -.21 * k * tk, .285 * k)), 'C', 'U')
            if sp.get('antenna'):
                s.add(cyl('pant', .006, .32, polymer, axis='Z', at=(.09, -.23 * k * tk, .28 * k), seg=6), 'C', 'U')
                s.add(ball('pled', .022, .022, .022, mat('led', (.1, 1, .4), .2, emit=(.1, 1, .4), estr=6), at=(-.07, -.2 * k * tk, .29 * k)), 'C', 'U')
                s.add(box('ppanel', .12 * k, .08, .012, mat('panel', (.02, .05, .12), .1, metal=.6, coat=1), at=(.02, -.21 * k * tk, .285 * k)), 'C', 'U')
        if sp.get('bands'):
            bnd = mat(CHAR + '_band', sp['bands'], .5)
            for sd in ('R', 'L'): s.add(loft('band' + sd, [(0, 0, .07, .071 * w * k * tk, .071 * w * k * tk), (0, 0, .17, .069 * w * k * tk, .069 * w * k * tk)], bnd, sub=0, n=2), 'ua' + sd, 'U')
        if sp.get('sleeve'): s.add(capsule('bsleeve', .088 * w * k, .078 * w * k, S.fa * .92, mat(CHAR + '_sleeve', sp['sleeve'], .95, bump=1, bscale=30, wave=True), fold=.02), 'faL', 'U')
        if sp.get('blade'): s.add(box('blade', .01, .04, .34, steel, bev=.003, at=(-.058 * w, 0, S.fa + .07)), 'faL', 'U')
        # --- weapons (all built, one shown)
        def gun(kind):
            g = []
            def p(ob, local=None): g.append(s.add(ob, 'W', 'U', local, tag='wpn:' + kind))
            if kind == 'pistol':
                p(box('psl', .03, .2, .034, metal, at=(0, .055, .028))); p(box('pfr', .028, .15, .026, polymer, at=(0, .04, .0))); p(box('pgrip', .028, .05, .11, polymer, at=(0, -.03, -.05)), Rx(.22))
                p(cyl('psup', .0185, .17, polymer, at=(0, .155, .028))); p(box('psight', .008, .012, .01, steel, at=(0, -.03, .05))); p(box('pport', .02, .04, .004, steel, at=(.004, .06, .046)))
            elif kind == 'smg':
                p(box('sbody', .05, .3, .075, polymer, at=(0, .09, .03))); p(box('smag', .03, .045, .2, metal, at=(0, .1, -.1))); p(cyl('ssup', .021, .2, metal, at=(0, .24, .035)))
                p(box('sstock', .036, .22, .05, polymer, at=(0, -.17, .025))); p(box('srail', .022, .2, .012, metal, at=(0, .09, .075))); p(box('soptic', .034, .06, .04, polymer, at=(0, .05, .1))); p(box('sgrip', .03, .045, .1, polymer, at=(0, -.02, -.05)), Rx(.2))
            elif kind == 'rifle':
                p(box('rrec', .05, .26, .075, metal, at=(0, .03, .03))); p(box('rhg', .048, .28, .055, polymer, at=(0, .29, .035))); p(cyl('rbar', .012, .22, metal, at=(0, .43, .035)))
                p(cyl('rmuz', .017, .07, metal, at=(0, .62, .035))); p(box('rstock', .04, .26, .065, polymer, at=(0, -.22, .02))); p(box('rmag', .03, .06, .18, metal, at=(0, .08, -.09)), Rx(-.15))
                p(box('rrail', .022, .46, .012, metal, at=(0, .2, .074))); p(cyl('ropt', .022, .13, polymer, at=(0, .0, .105))); p(cyl('rlens', .017, .004, mat('lens', (.4, .1, .1), .05, metal=1, emit=(1, .1, .05), estr=1.5), at=(0, .13, .105)))
                p(box('rgrip', .03, .045, .1, polymer, at=(0, -.03, -.05)), Rx(.2)); p(box('rlight', .03, .07, .03, polymer, at=(.04, .36, .035)))
            elif kind == 'shotgun':
                p(box('grec', .052, .28, .07, metal, at=(0, .04, .03))); p(cyl('gbar', .0165, .52, metal, at=(0, .18, .045))); p(cyl('gtube', .015, .4, metal, at=(0, .18, .012)))
                p(box('gpump', .054, .17, .055, polymer, at=(0, .4, .015))); p(box('gstock', .042, .28, .07, polymer, at=(0, -.24, .015))); p(box('ggrip', .03, .05, .09, polymer, at=(0, -.05, -.04)), Rx(.35))
                for i in range(5): p(cyl('gsh%d' % i, .01, .05, mat('shellred', (.6, .06, .04), .4), axis='Z', at=(.034, -.02 + i * .026, .0), seg=8))
                p(box('gsight', .01, .02, .016, steel, at=(0, .68, .066)))
            s.weapons[kind] = g
        for kind in sp.get('weapons', ['pistol']): gun(kind)
        if sp.get('shield'):
            sm = mat('shield', (.05, .055, .062), .32, metal=.6, bump=.3, bscale=30, coat=.5)
            s.add(loft('shieldp', [(0, -.42, -.5, .46, .46), (0, -.42, .0, .47, .47), (0, -.42, .5, .46, .46)], sm, seg=12, arc=(pi / 2 - .62, pi / 2 + .62), sub=1, solid=.03), 'SH', 'U')
            s.add(loft('shieldw', [(0, -.415, .22, .47, .47), (0, -.415, .4, .47, .47)], mat('visorc', (.35, .45, .5), .05, metal=.3, coat=1), seg=8, arc=(pi / 2 - .32, pi / 2 + .32), sub=1, solid=.034), 'SH', 'U')
            s.add(box('shieldh', .03, .05, .2, polymer, at=(0, -.01, 0)), 'SH', 'U')

        if sp.get('props'):
            s.add(cyl('cutter', .011, .15, steel, axis='Y', seg=8), 'TR', 'U'); s.add(box('cuthead', .03, .02, .03, polymer, at=(0, .15, 0)), 'TR', 'U')
            s.add(cyl('sucker', .055, .03, polymer, axis='Y', at=(0, .03, 0), seg=14), 'TL', 'U'); s.add(box('suckgrip', .025, .05, .09, steel, at=(0, .0, 0)), 'TL', 'U')
            suit = mat('cb_suit', (.036, .038, .046), .5, bump=.5, bscale=200, coat=.3); FL = Rx(pi)
            s.add(ball('cb_hip', .155, .17, .11, suit), 'B0', 'U'); s.add(loft('cb_belt', [(0, 0, -.03, .16, .175), (0, 0, .03, .16, .175)], strap, sub=0), 'B0', 'U', Rx(pi / 2))
            s.add(capsule('cb_torso', .125, .15, .44, suit, flat=.7, fold=.016), 'B1', 'U', FL); s.add(ball('cb_head', .088, .1, .11, skin, at=(0, .012, -.63)), 'B1', 'U'); s.add(ball('cb_hair', .092, .1, .1, hair, at=(0, -.02, -.645)), 'B1', 'U')
            for sx in (1, -1):
                s.add(capsule('cb_arm%d' % sx, .055, .044, .5, suit, fold=.014), 'B1', 'U', T(sx * .2, 0, -.4) @ FL); s.add(ball('cb_hand%d' % sx, .036, .045, .05, skin, at=(sx * .2, 0, -.96)), 'B1', 'U')
                s.add(capsule('cb_leg%d' % sx, .088, .056, .8, suit, fold=.014), 'B2', 'U', T(sx * .088, 0, 0) @ FL); s.add(box('cb_boot%d' % sx, .1, .25, .1, boot, at=(sx * .088, .05, -.88)), 'B2', 'U')

    # ---------------- pose
        if CHAR != 'hero' and not sp.get('civ'):
            # the 'carried' clip is drawn over the hero's carry_e clip: holdout stand-ins for his head and left arm cut the body where he covers it
            hm = bpy.data.materials.new('holdout'); hm.use_nodes = True; nt = hm.node_tree; nt.nodes.clear(); hn = nt.nodes.new('ShaderNodeHoldout'); on = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(hn.outputs[0], on.inputs[0])
            s.add(ball('ho_head', .1, .118, .135, hm, at=(0, .012, .115)), 'HH', 'U'); s.add(capsule('ho_ua', .07, .058, HS.ua, hm), 'HUA', 'U'); s.add(capsule('ho_fa', .058, .047, HS.fa, hm), 'HFA', 'U'); s.add(ball('ho_hand', .05, .05, .05, hm), 'HHD', 'U')

    def apply(s, p, layer, root):
        S = s.S; F = {}
        def frame_of(tag): return F.get(tag, M.Identity(4))
        def pt(spec, default_frame=None):
            if isinstance(spec[0], str): return frame_of(spec[0]) @ V(spec[1:4])
            return V(spec[:3])
        pe = p['pel']; P = p['Pm'] if 'Pm' in p else T(*pe[:3]) @ rot(*pe[3:6]); F['P'] = P
        C = P @ T(0, 0, S.spine) @ rot(*p['chest']); F['C'] = C
        F['H'] = C @ T(0, .01, S.neck) @ rot(*p['head'])
        W = None
        if p.get('wpn'):
            w = p['wpn']
            W = (frame_of(w[0]) @ T(*w[1:4]) @ rot(*w[4:7])) if isinstance(w[0], str) else T(*w[:3]) @ rot(*w[3:6])
        F['W'] = W if W is not None else ZERO
        if p.get('shield'): sh = p['shield']; F['SH'] = C @ T(*sh[:3]) @ rot(*sh[3:6])
        Wr = W.to_3x3().to_4x4() if W is not None else None
        def xframes():
            for nm, (par, m) in (p.get('xf') or {}).items():
                if nm not in F and par in F: F[nm] = F[par] @ m
        xframes()
        for sd, sx in (('R', 1), ('L', -1)):
            sh = C @ V((sx * S.shw, 0, S.shz)); tg = p.get('h' + sd); hrot = None
            if tg is None and W is not None and sd == 'R': wr = W @ V((0, -.05, .0)); hrot = Wr
            elif tg == 'sup' and W is not None: wr = W @ V((-.045, -.035, -.03)); hrot = Wr @ Rz(-.55)
            elif isinstance(tg, tuple) and tg[0] == 'fore' and W is not None: wr = W @ V((-.075, tg[1], -.03)); hrot = Wr @ Rz(-pi / 2 + .35)
            elif tg == 'shield': wr = F['SH'] @ V((.04, -.06, 0)); hrot = F['SH'].to_3x3().to_4x4() @ Rz(-.3)
            elif tg is None: wr = C @ V((sx * (S.shw + .06), .06, -.27))
            else: wr = pt(tg); hrot = None if len(tg) < 5 or not isinstance(tg[-1], M) else tg[-1]
            pole = p.get('e' + sd); pole = (C.to_3x3() @ V(pole)) if pole else (C.to_3x3() @ V((sx * .8, -.35, -.55)))
            el, wr = ik(sh, wr, S.ua, S.fa, pole)
            F['ua' + sd] = align(sh, el, V((0, 0, 1))); F['fa' + sd] = align(el, wr, pole)
            if hrot is None: hm = align(wr, wr + (wr - el), V((0, 0, 1))) @ Rx(pi / 2)   # local +Y along the forearm
            else: hm = hrot.copy()
            hm.translation = wr; F['h' + sd] = hm
        for sd, sx in (('R', 1), ('L', -1)):
            hip = P @ V((sx * S.hipw, 0, -.04)); f = p['f' + sd]
            fm = (frame_of(f[0]) @ T(*f[1:4]) @ rot(f[4], f[5])) if isinstance(f[0], str) else T(*f[:3]) @ rot(f[3], f[4])
            pole = p.get('k' + sd); pole = (P.to_3x3() @ V(pole)) if pole else (P.to_3x3() @ V((sx * .18, 1, .12)))
            kn, an = ik(hip, fm.translation.copy(), S.th, S.sh, pole); fm.translation = an
            F['th' + sd] = align(hip, kn, pole); F['sh' + sd] = align(kn, an, pole); F['f' + sd] = fm
        F['ROOT'] = M.Identity(4); xframes()
        wk = p.get('wkind')
        for ob, fr, ly, local, tag in s.parts:
            vis = layer == 'F' or ly == layer
            if tag and tag.startswith('wpn:'): vis = vis and W is not None and tag[4:] == wk
            if fr not in F or fr in p.get('hide', ()): vis = False
            if tag == 'skirt': vis = vis and not p.get('noskirt')
            ob.matrix_world = (root @ F[fr] @ local) if vis else ZERO
        if s.skirt and (layer in ('F', 'L')) and not p.get('noskirt'):
            sk = s.skirt; k = S.k; sw = p.get('sway', (0, 0)); spread = p.get('spread', 0); Pr = P.to_3x3(); rows = sk['rows']; n = 2.3
            for ob, arc in sk['obs']:
                vs = ob.data.vertices; idx = 0
                for r in range(rows):
                    t = r / (rows - 1); z = .07 - t * sk['len']; fl = 1 + (sk['flare'] - 1) * t ** .8
                    for i in range(sk['seg'] + 1):
                        a = arc[0] + (arc[1] - arc[0]) * i / sk['seg']; c_, s_ = cos(a), sin(a)
                        pl = 1 + .075 * t * sin(a * 9 + 1.3) + .04 * t * sin(a * 4 + sw[0] * 30); rx = .176 * s.S.w * k * fl * pl; ry = ((.128 * k * fl) + spread * t * (.5 if s_ < 0 else .35)) * pl
                        loc = V((rx * sgn(c_) * abs(c_) ** (2 / n), ry * sgn(s_) * abs(s_) ** (2 / n), z))
                        wv = P @ loc; wv.x += sw[0] * t * t; wv.y += sw[1] * t * t
                        wv.z = max(wv.z, .012 + .01 * t)
                        vs[idx].co = wv; idx += 1
                ob.data.update(); ob.matrix_world = root

# ------------------------------------------------------------------ poses
def base(S):
    return dict(pel=[0, 0, S.pz, 0, 0, 0], chest=[0, .05, 0], head=[0, 0, 0], wpn=None, hR=None, hL=None,
                fR=[.105 * S.w, 0, S.ank, -.14, 0], fL=[-.105 * S.w, 0, S.ank, .14, 0], sway=(0, -.01), spread=0)
WA = {'pistol': dict(pos=(.02, .5, 1.47), cy=0., two='sup'), 'smg': dict(pos=(.09, .36, 1.44), cy=-.26, two=('fore', .2)),
      'rifle': dict(pos=(.12, .25, 1.46), cy=-.4, two=('fore', .31)), 'shotgun': dict(pos=(.12, .25, 1.45), cy=-.4, two=('fore', .4))}
def crouch_pel(S): return [0, -.06, .62 * S.k, 0, .2, 0]

def upper(S, wc, mode, i, n, crouch=False, shield=False):
    p = base(S); a = WA[wc]; k = S.k; x, y, z = a['pos']; z *= k; cy = a['cy']; hL = a['two']; wy = wp = wr = 0
    p['chest'] = [cy, .1, 0]; p['head'] = [-cy * .9, .04, 0]; p['wkind'] = wc
    if shield: x, y, cy = .27, .4, .0; p['chest'] = [.12, .12, 0]; p['head'] = [-.1, .04, 0]; p['shield'] = [-.07, .33, .0, .1, -.2, 0]; hL = 'shield'
    if crouch: p['pel'] = crouch_pel(S); p['chest'][1] = .36; p['head'][1] = -.34; z -= .3 * k; y += .08
    if mode == 'aim':
        ph = 2 * pi * i / n; x += .007 * sin(ph); z += .006 * cos(ph); p['chest'][1] += .014 * cos(ph); p['head'][0] += .035 * sin(ph); wy = .012 * sin(ph)
    elif mode == 'fire':
        q = [1, .5, .15][i]; y -= .06 * q; wp = -.15 * q; p['chest'][1] -= .05 * q; p['chest'][0] -= .06 * q; p['head'][1] -= .04 * q; z += .012 * q
    elif mode == 'low':
        ph = 2 * pi * i / n; p['head'][0] += .3 * sin(ph); p['chest'][0] += .05 * sin(ph)
        if wc == 'pistol': x, y, z, wp, wy = (.25 if shield else .03), .3, (1.08 * k if not crouch else .8 * k), .95, .0
        else: x, y, z, wp, wy = .07, .3, (1.14 * k if not crouch else .84 * k), .7, .4; hL = ('fore', a['two'][1] - .04)
    elif mode == 'reload':
        if wc == 'pistol':
            x, y, z, wy, wr, wp = x + .06, y - .15, z - .13, .35, -.5, -.2
            hL = [('P', -.17, .09, .06), ('C', -.08, .24, .0), ('W', 0, -.02, -.13), 'sup'][i]
            if i == 3: x, y, z, wy, wr, wp = x - .03, y + .08, z + .07, .15, -.2, -.1
        else:
            y, z, wr, wp = y - .02, z - .06, -.38, -.18
            hL = [('C', -.13, .17, -.06), ('W', -.03, .1, -.22), ('W', -.01, .09, -.13), ('fore', a['two'][1])][i]
            if i == 3: wr, wp = -.15, -.05
        p['head'][1] += .18
        if shield and i < 3: hL = 'shield'
    p['wpn'] = [x, y, z, wy, wp, wr]; p['hL'] = hL
    return p

def guard_torso(S, wc, i, run=False, idle=False):
    """Follow the same eight contacts as legs(). The head counterbalances
    the shoulder turn. Lateral shift is applied once, by the runtime."""
    p = upper(S, wc, 'low', 0, 3)
    a = 2*pi*i/8
    if idle:
        # One slow breath, followed by a shorter pause with weight on the left.
        breath = sin(a) + .17*sin(2*a+.32)
        p['pel'][0] -= .012*cos(a)
        p['chest'][0] += .046*cos(a-.33)
        p['chest'][1] -= .037*breath
        p['chest'][2] = -.023*cos(a-.75)
        p['head'][0] += .17*sin(a+.4)
        p['head'][1] += .028*sin(a-.6)
        return p
    strength = 1 if run else .58
    p['pel'][2] -= (.046 if run else .014) + strength*.032*cos(2*a)
    p['chest'][0] -= strength*.265*cos(a-.14)
    p['chest'][1] += (.212 if run else .042) + strength*.039*cos(2*a-.35)
    p['chest'][2] = -.075*strength*sin(a-.28)
    p['head'][0] += .228*strength*cos(a-.37)
    p['head'][1] -= (.18 if run else .04) + .035*strength*cos(2*a-.68)
    p['head'][2] = .056*strength*sin(a-.62)
    # The trailing shoulder opens farther as the stride lengthens.
    for side,sign in [('R',1),('L',-1)]:
        swing = sign*cos(a-.31)
        p['e'+side] = (sign*(.73+.15*swing),-.31-.34*strength*swing,-.6-.08*swing)
    return p

def step(u, stride, lift):
    if u < .5: return stride * (.5 - 2 * u), 0, -.32 * max(0, 1 - u / .12) + .6 * max(0, (u - .36) / .14)
    v = (u - .5) * 2; return stride * (-.5 + ease(v)), lift * sin(pi * v) ** .85, .6 * (1 - v) ** 1.5 - .32 * v ** 4
def legs(S, mode, i, n, crouch=False):
    p = base(S); k = S.k; w = S.w; wide = .105 * w
    if crouch: p['pel'] = crouch_pel(S)
    if mode == 'stand':
        if crouch: p['fL'] = [-.17, .2, S.ank, .28, 0]; p['fR'] = [.16, -.26, S.ank + .075, -.25, .8]; p['kL'] = (-.5, 1, .2); p['kR'] = (.55, 1, -.5); p['spread'] = .1
        else: p['fR'] = [wide + .01, -.04, S.ank, -.22, 0]; p['fL'] = [-wide, .05, S.ank, .12, 0]
        return p
    run = mode == 'run'; ph = i / n; stride = (.62 if run else .36 if not crouch else .27) * k; lift = (.24 if run else .1) * k; wd = wide if not crouch else .17
    if run: p['pel'][2] -= .05 * k; p['pel'][4] = .16; wd *= .8
    yR, zR, pR = step(ph % 1, stride, lift); yL, zL, pL = step((ph + .5) % 1, stride, lift)
    p['fR'] = [wd, yR + (-.06 if crouch else 0), S.ank + zR + max(0, pR) * .09, -.12 if not crouch else -.3, pR]
    p['fL'] = [-wd, yL + (-.06 if crouch else 0), S.ank + zL + max(0, pL) * .09, .12 if not crouch else .3, pL]
    p['pel'][0] += .016 * sin(2 * pi * ph); p['pel'][3] = .13 * cos(2 * pi * ph); p['pel'][2] -= (.05 if run else .025) * k * cos(4 * pi * ph)
    if crouch: p['kR'] = (.6, 1, .0); p['kL'] = (-.6, 1, .0)
    p['sway'] = (.02 * sin(2 * pi * ph + 1), -.05); p['spread'] = abs(yR - yL) * .4
    return p

def prone(S, wc, mode, i, n):
    p = base(S); k = S.k; p['wkind'] = wc
    p['pel'] = [0, -.28, .13, 0, pi / 2 - .04, 0]; p['chest'] = [0, -.2, 0]; p['head'] = [0, -.75, 0]
    p['fR'] = [.17, -1.14 * k, .085, -.3, 2.7]; p['fL'] = [-.17, -1.14 * k, .085, .3, 2.7]; p['eR'] = (.9, .4, -.4); p['eL'] = (-.9, .4, -.4); p['spread'] = .06
    pist = wc == 'pistol'; gy = .76 if pist else .5
    if mode == 'aim': p['wpn'] = [.02 if pist else .1, gy, .2, 0, 0, 0]; p['hL'] = WA[wc]['two']
    elif mode == 'fire': q = [1, .4][i]; p['wpn'] = [.02 if pist else .1, gy - .05 * q, .2 + .01 * q, 0, -.1 * q, 0]; p['hL'] = WA[wc]['two']; p['chest'][1] -= .03 * q
    else:
        s = sin(2 * pi * i / n); up = max(0, s); un = max(0, -s)
        p['pel'][3] = .1 * s; p['pel'][5] = .1 * s; p['chest'][0] = -.14 * s; p['head'][0] = .06 * s
        p['wpn'] = [.2, .52 + .17 * s, .13, 0, 0, -.9] if pist else [.14, .42 + .12 * s, .16, .75, 0, -.3]
        p['hL'] = (-.26, .58 - .17 * s, .04)
        p['fL'] = [-.17 - .2 * up, (-1.14 + .44 * up) * k, .085, .3 + .9 * up, 2.7]; p['fR'] = [.17 + .2 * un, (-1.14 + .44 * un) * k, .085, -.3 - .9 * un, 2.7]
        if up > .05: p['kL'] = (-1, .45, 0)
        if un > .05: p['kR'] = (1, .45, 0)
    return p

def tuck(S, pz, pitch, curl, wc='pistol'):
    p = base(S); p['wkind'] = wc; p['pel'] = [0, 0, pz, 0, pitch, 0]; p['chest'] = [0, curl, 0]; p['head'] = [0, curl * .8, 0]
    p['fR'] = ('P', .12, .3, -.3, -.1, .3); p['fL'] = ('P', -.12, .34, -.24, .1, .3); p['hL'] = ('C', -.19, .36, -.18); p['wpn'] = ('C', .21, .34, -.12, 0, .2, 0); p['noskirt'] = False; p['spread'] = .05
    return p
def roll(S, i, n):
    fr = [(.52, .95, .5), (.34, 2.2, .78), (.3, 3.5, .82), (.33, 4.75, .75), (.48, 5.9, .45)]
    if i < 5:
        p = tuck(S, *fr[i])
        if i == 0: p['hL'] = (-.16, .55, .06); p['fR'] = [.13, -.3, S.ank + .06, -.1, .7]; p['fL'] = [-.12, .05, S.ank, .1, 0]
        if i == 4: p['fR'] = [.14, .12, S.ank, -.2, 0]; p['fL'] = [-.14, -.12, S.ank + .05, .2, .5]
        return p
    p = upper(S, 'pistol', 'aim', 0, 3, crouch=True); q = legs(S, 'stand', 0, 1, crouch=True); p['fR'], p['fL'] = q['fR'], q['fL']; p['kL'], p['kR'] = q['kL'], q['kR']; return p

def dive(S, wc, i, n):
    p = base(S); p['wkind'] = wc; pist = wc == 'pistol'; gy = .8 if pist else .58; two = WA[wc]['two']; p['hL'] = two; gx = .06 if pist else .12
    if i == 0:
        p['pel'] = [0, -.1, .72, 0, .75, 0]; p['chest'] = [0, .25, 0]; p['head'] = [0, -.55, 0]; p['fR'] = [.12, -.45, S.ank + .07, -.1, .7]; p['fL'] = [-.12, -.18, S.ank, .1, .2]; p['wpn'] = [gx, gy - .12, 1.0, 0, 0, 0]
    elif i < 4:
        z = [.82, .66, .36][i - 1]; rl = [.4, .6, .5][i - 1]
        p['pel'] = [0, -.15 - .04 * i, z, 0, 1.3 + .08 * i, rl]; p['chest'] = [-.15, .12, 0]; p['head'] = [.2, -.7, -.2]
        p['fR'] = ('P', .14, .02, -.86, 0, 2.5); p['fL'] = ('P', -.1, .24 - .05 * i, -.68, 0, 2.3); p['wpn'] = [gx, gy, z + .03, 0, 0, rl]; p['spread'] = .12; p['sway'] = (0, -.12)
    else:
        p = prone(S, wc, 'aim', 0, 1); p['pel'][5] = .3; p['chest'][2] = -.15; p['fL'] = [-.3, -.95, .085, 1.0, 2.7]; p['kL'] = (-1, .4, 0)
    return p

def slide(S, i, n):
    p = base(S); p['wkind'] = 'pistol'
    if i == 0: p['pel'] = [0, -.05, .48, 0, -.45, 0]; p['chest'] = [0, .3, 0]; p['fR'] = [.1, .6, .14, -.1, -.5]; p['fL'] = [-.14, .2, S.ank, .3, 0]; p['wpn'] = [.12, .5, .9, 0, 0, 0]; p['hL'] = (-.3, -.25, .25)
    elif i == 1: p['pel'] = [0, -.12, .2, 0, -1.0, .15]; p['chest'] = [0, .5, 0]; p['head'] = [0, .3, 0]; p['fR'] = [.1, .85, .12, -.1, -1.25]; p['fL'] = [-.22, .38, S.ank, .9, 0]; p['kL'] = (-1, .5, .3); p['wpn'] = [.15, .42, .62, 0, 0, 0]; p['hL'] = (-.32, -.45, .04)
    else: p['pel'] = [0, 0, .52, 0, .12, 0]; p['fR'] = [.13, .34, S.ank, -.1, 0]; p['fL'] = [-.14, -.2, S.ank + .05, .1, .6]; p['wpn'] = [.06, .5, 1.02, 0, 0, 0]; p['hL'] = 'sup'
    p['sway'] = (0, .15); p['spread'] = .1
    return p

def vault(S, i, n):
    p = base(S); p['wkind'] = 'pistol'
    if i == 0: p['pel'] = [0, -.1, .9, 0, .3, 0]; p['hL'] = (-.14, .42, 1.0); p['wpn'] = [.22, .36, 1.06, -.3, .3, 0]; p['fR'] = [.11, .15, S.ank, -.1, 0]; p['fL'] = [-.11, -.3, S.ank + .06, .1, .6]
    elif i == 1: p['pel'] = [0, 0, 1.15, 0, .55, -.5]; p['hL'] = (-.16, .35, 1.0); p['wpn'] = [.26, .3, 1.1, -.5, .3, 0]; p['fR'] = ('P', .36, .1, -.6, 0, .4); p['fL'] = ('P', .2, .26, -.45, 0, .4)
    elif i == 2: p['pel'] = [.05, .15, 1.3, 0, .5, -1.1]; p['chest'] = [0, .2, .3]; p['hL'] = (-.2, .1, 1.0); p['wpn'] = [.2, .35, 1.3, -.4, 0, 0]; p['fR'] = ('P', .1, .2, -.78, 0, .6); p['fL'] = ('P', -.06, .36, -.6, 0, .6)
    elif i == 3: p['pel'] = [0, .3, 1.05, 0, .2, -.4]; p['hL'] = (-.2, -.1, 1.0); p['wpn'] = [.2, .55, 1.2, -.2, 0, 0]; p['fR'] = [.12, .58, .5, 0, .3]; p['fL'] = [-.1, .48, .36, 0, .3]
    else: p['pel'] = [0, .1, .66, 0, .35, 0]; p['fR'] = [.15, .24, S.ank, -.2, 0]; p['fL'] = [-.15, -.08, S.ank + .05, .2, .5]; p['wpn'] = [.05, .52, 1.0, 0, .2, 0]; p['hL'] = 'sup'; p['kR'] = (.5, 1, 0); p['kL'] = (-.5, 1, 0)
    p['spread'] = .1; return p

def rappel(S, i, n, hang=False):
    p = base(S); b = .5 + .5 * sin(2 * pi * i / n); k = S.k
    p['pel'] = [.03 * sin(2 * pi * i / n), -.3 + .1 * b, .95, 0, -.5, 0]; p['chest'] = [0, .28, 0]; p['head'] = [0, .15, 0]
    p['fR'] = [.17, .5, .95, -.15, -1.45]; p['fL'] = [-.17, .5, .86, .15, -1.45]; p['kR'] = (.25, .2, 1); p['kL'] = (-.25, .2, 1)
    p['hL'] = (-.02, .1, 1.58); p['hR'] = (.27, -.24 + .1 * b, .88); p['sway'] = (0, -.1); p['spread'] = .08
    if hang: p['wkind'] = 'pistol'; p['hR'] = None; p['wpn'] = [.16, .46, 1.34, .05 * sin(2 * pi * i / n), 0, 0]
    return p
def climb(S, i, n):
    p = base(S); s = sin(2 * pi * i / n); p['pel'] = [0, .08, .95, 0, .12, .06 * s]; p['chest'] = [.12 * s, .05, 0]; p['head'] = [0, -.3, 0]
    p['hR'] = (.19, .4, 1.78 + .2 * s); p['hL'] = (-.19, .4, 1.78 - .2 * s); p['fR'] = [.13, .3, .35 - .2 * s, -.1, .3]; p['fL'] = [-.13, .3, .35 + .2 * s, .1, .3]; p['kR'] = (.5, 1, .2); p['kL'] = (-.5, 1, .2); return p

def takedown(S, i, n):
    p = base(S)
    F = [dict(pel=[0, 0, .95, 0, .15, 0], hR=(.17, .46, 1.5), hL=(-.17, .46, 1.5), fR=[.12, .2, S.ank, -.1, 0], fL=[-.12, -.2, S.ank + .04, .1, .4]),
         dict(pel=[0, .05, .93, 0, .2, 0], chest=[-.25, .12, 0], hR=(-.1, .4, 1.46), hL=(.02, .32, 1.56), fR=[.12, .22, S.ank, -.1, 0], fL=[-.13, -.2, S.ank, .1, 0]),
         dict(pel=[0, -.08, .9, 0, -.12, 0], chest=[-.35, -.08, 0], hR=(-.12, .3, 1.5), hL=(.04, .24, 1.58), fR=[.13, .12, S.ank, -.1, 0], fL=[-.14, -.3, S.ank, .2, 0]),
         dict(pel=[0, -.12, .84, .25, -.1, 0], chest=[.3, -.05, .1], hR=(-.08, .28, 1.4), hL=(.1, .2, 1.5), fR=[.14, .05, S.ank, -.2, 0], fL=[-.15, -.34, S.ank, .3, 0]),
         dict(pel=[0, -.1, .7, .15, .3, 0], chest=[.1, .3, 0], hR=(.02, .4, .85), hL=(-.14, .34, .9), fR=[.16, .12, S.ank, -.2, 0], fL=[-.16, -.3, S.ank + .06, .3, .6], kR=(.5, 1, 0)),
         dict(pel=[0, -.05, .78, 0, .25, 0], chest=[0, .2, 0], hR=(.2, .3, .8), hL=(-.2, .3, .8), fR=[.14, .1, S.ank, -.2, 0], fL=[-.14, -.2, S.ank + .04, .2, .4])]
    p.update(F[i]); p['spread'] = .08; return p
def choked(S, i, n):
    p = base(S)
    F = [dict(pel=[0, 0, .97, 0, -.08, 0], chest=[0, -.1, 0], head=[0, -.3, 0], hR=(.42, .2, 1.5), hL=(-.42, .2, 1.5)),
         dict(pel=[0, -.03, .95, 0, -.12, 0], chest=[.1, -.18, 0], head=[.2, -.4, 0], hR=(.09, .14, 1.56), hL=(-.09, .14, 1.56)),
         dict(pel=[0, -.1, .9, .1, -.3, 0], chest=[-.15, -.15, 0], head=[-.2, -.4, 0], hR=(.08, .1, 1.5), hL=(-.4, .3, 1.3), fR=[.12, .15, S.ank, -.1, -.3], fL=[-.13, .05, S.ank, .1, 0]),
         dict(pel=[0, -.14, .86, -.1, -.35, 0], chest=[.2, -.1, 0], head=[.3, -.2, 0], hR=(.3, -.2, 1.5), hL=(-.1, .1, 1.5), fR=[.14, .25, S.ank + .1, -.1, -.3], fL=[-.14, .1, S.ank, .1, 0]),
         dict(pel=[0, -.12, .6, 0, .1, .1], chest=[0, .35, .1], head=[0, .5, .2], hR=(.3, .1, .5), hL=(-.3, .15, .45), fR=[.18, .22, S.ank, -.3, 0], fL=[-.18, .12, S.ank, .3, 0], kR=(.7, 1, 0), kL=(-.7, 1, 0)),
         dict(pel=[.05, -.05, .16, 0, pi / 2 + .1, .9], chest=[.2, .25, .3], head=[.4, .3, 0], hR=(.45, .2, .08), hL=(-.1, .5, .1), fR=('P', .1, .35, -.6, 0, 1.5), fL=('P', -.12, .15, -.8, 0, 2.0))]
    p.update(F[i]); p['spread'] = .1; return p

def melee(S, i, n):
    p = base(S); p['wkind'] = 'pistol'
    F = [dict(pel=[0, -.03, .93, .2, .1, 0], chest=[.5, .1, 0], head=[-.6, 0, 0], wpn=[.3, .05, 1.42, -.3, 0, -.6], hL=(-.2, .34, 1.4), fR=[.14, -.18, S.ank, -.3, 0], fL=[-.12, .16, S.ank, .1, 0]),
         dict(pel=[0, .1, .9, -.25, .22, 0], chest=[-.6, .18, 0], head=[.7, 0, 0], wpn=[-.04, .68, 1.45, .5, 0, -1.2], hL=(-.2, .1, 1.3), fR=[.13, -.22, S.ank + .05, -.2, .5], fL=[-.12, .32, S.ank, .1, 0]),
         dict(pel=[0, .12, .88, -.35, .25, 0], chest=[-.8, .2, 0], head=[.9, .1, 0], wpn=[-.22, .5, 1.36, .9, .1, -1.2], hL=(-.22, .0, 1.25), fR=[.13, -.2, S.ank + .05, -.2, .5], fL=[-.12, .34, S.ank, .1, 0]),
         dict(pel=[0, .08, .9, .2, .15, 0], chest=[.5, .12, 0], head=[-.5, 0, 0], wpn=[.26, .12, 1.36, -.2, 0, 0], hL=(-.02, .62, 1.42), eL=(-.6, -.2, -.9), fR=[.14, -.12, S.ank, -.2, 0], fL=[-.12, .3, S.ank, .1, 0]),
         dict(pel=[0, .02, .95, 0, .1, 0], chest=[.1, .1, 0], wpn=[.04, .46, 1.45, 0, 0, 0], hL='sup', fR=[.12, -.05, S.ank, -.2, 0], fL=[-.11, .1, S.ank, .1, 0])]
    p.update(F[i]); p['spread'] = .1; p['sway'] = (.06 * (1 if i % 2 else -1), -.04); return p

# ---- melee combo: left hook, then a push kick ----
def melee2(S, i, n):
    p = base(S); p['wkind'] = 'pistol'; A = S.ank
    F = [dict(pel=[0, -.02, .93, .25, .1, 0], chest=[.55, .1, 0], head=[-.5, 0, 0], wpn=[.2, .28, 1.38, 0, .3, 0], hL=(-.34, -.05, 1.38), fR=[.13, .14, A, -.1, 0], fL=[-.13, -.18, A, .3, 0]),
         dict(pel=[0, .1, .9, -.3, .2, 0], chest=[-.65, .18, 0], head=[.7, 0, 0], wpn=[.26, .1, 1.32, -.3, .3, 0], hL=(.03, .72, 1.5), eL=(-.9, .1, .25), fR=[.14, -.2, A + .04, -.3, .4], fL=[-.12, .3, A, .1, 0]),
         dict(pel=[0, .12, .89, -.4, .22, 0], chest=[-.9, .2, 0], head=[1.0, .05, 0], wpn=[.28, .0, 1.3, -.4, .3, 0], hL=(.26, .5, 1.46), eL=(-.7, .3, .25), fR=[.14, -.2, A + .04, -.3, .4], fL=[-.12, .32, A, .1, 0]),
         dict(pel=[0, .06, .92, -.1, .14, 0], chest=[-.25, .12, 0], head=[.25, 0, 0], wpn=[.12, .38, 1.42, 0, 0, 0], hL=(-.1, .4, 1.4), fR=[.13, -.1, A, -.2, 0], fL=[-.12, .2, A, .1, 0]),
         dict(pel=[0, .02, .95, 0, .1, 0], chest=[.1, .1, 0], wpn=[.04, .46, 1.45, 0, 0, 0], hL='sup', fR=[.12, -.05, A, -.2, 0], fL=[-.11, .1, A, .1, 0])]
    p.update(F[i]); p['spread'] = .1; p['sway'] = (.06 * (-1 if i % 2 else 1), -.04); return p
def kick(S, i, n):
    p = base(S); p['wkind'] = 'pistol'; A = S.ank
    F = [dict(pel=[0, -.04, .97, .1, -.05, 0], chest=[.1, .15, 0], wpn=[.16, .3, 1.4, 0, .2, 0], hL=(-.22, .3, 1.35), fR=[.1, .28, .62, 0, -.3], kR=(.1, 1, .7), fL=[-.1, -.02, A, .3, 0]),
         dict(pel=[0, .08, .96, .15, -.3, 0], chest=[.05, .32, 0], head=[0, .1, 0], wpn=[.32, .12, 1.35, -.3, .2, 0], hL=(-.4, .08, 1.3), fR=[.06, 1.0, .82, 0, -.95], kR=(.1, 1, .5), fL=[-.1, .0, A, .35, 0]),
         dict(pel=[0, .1, .96, .15, -.26, 0], chest=[.05, .3, 0], head=[0, .1, 0], wpn=[.32, .12, 1.35, -.3, .2, 0], hL=(-.4, .08, 1.3), fR=[.06, .92, .78, 0, -.85], kR=(.1, 1, .5), fL=[-.1, .02, A, .35, 0]),
         dict(pel=[0, .04, .96, .05, -.05, 0], chest=[.05, .15, 0], wpn=[.18, .3, 1.4, 0, .1, 0], hL=(-.24, .28, 1.35), fR=[.1, .36, .5, 0, -.2], kR=(.1, 1, .6), fL=[-.1, .0, A, .3, 0]),
         dict(pel=[0, .02, .95, 0, .1, 0], chest=[.1, .1, 0], wpn=[.04, .46, 1.45, 0, 0, 0], hL='sup', fR=[.12, .12, A, -.2, 0], fL=[-.11, -.08, A, .1, 0])]
    p.update(F[i]); p['spread'] = .12; p['sway'] = (0, -.08); return p
# ---- paired takedown 2: stamp the back of the knee, haul him down by the collar, hammer the neck ----
def td_knee(S, i, n):
    p = base(S); A = S.ank
    F = [dict(pel=[0, -.02, .95, 0, -.1, 0], chest=[0, .1, 0], hR=(.2, .3, 1.4), hL=(-.2, .35, 1.4), fR=[.08, .52, .36, 0, -.3], kR=(.1, 1, .5), fL=[-.12, -.1, A, .2, 0]),
         dict(pel=[0, .05, .93, 0, .15, 0], chest=[0, .12, 0], hR=(.1, .52, 1.42), hL=(-.1, .52, 1.48), fR=[.12, .22, A, -.1, 0], fL=[-.12, -.2, A, .1, 0]),
         dict(pel=[0, .05, .84, 0, .3, 0], chest=[0, .25, 0], head=[0, .2, 0], hR=(.1, .5, 1.02), hL=(-.1, .52, 1.08), fR=[.13, .22, A, -.1, 0], fL=[-.13, -.22, A, .1, 0]),
         dict(pel=[0, .03, .86, .2, .2, 0], chest=[.35, .15, 0], head=[-.3, .25, 0], hR=(.3, .12, 1.78), eR=(.9, -.3, .2), hL=(-.08, .5, .92), fR=[.13, .22, A, -.1, 0], fL=[-.13, -.22, A, .1, 0]),
         dict(pel=[0, .08, .76, -.15, .4, 0], chest=[-.35, .45, 0], head=[.3, .3, 0], hR=(.04, .58, .72), hL=(-.14, .42, .8), fR=[.14, .24, A, -.1, 0], fL=[-.14, -.26, A, .1, 0]),
         dict(pel=[0, -.05, .8, 0, .25, 0], chest=[0, .2, 0], hR=(.2, .3, .82), hL=(-.2, .3, .82), fR=[.14, .1, A, -.2, 0], fL=[-.14, -.2, A + .04, .2, .4])]
    p.update(F[i]); p['spread'] = .08; return p
def kneel(S, i, n):
    p = base(S); A = S.ank; k = S.k
    F = [dict(pel=[0, -.02, .8 * k, 0, -.12, .1], chest=[0, -.15, 0], head=[0, -.3, 0], hR=(.42, .2, 1.3 * k), hL=(-.42, .2, 1.36 * k), fR=[.12, .05, A, -.1, 0], fL=[-.12, -.1, A, .1, 0]),
         dict(pel=[0, 0, .5 * k, 0, -.05, 0], chest=[0, -.1, 0], head=[0, -.25, 0], hR=(.1, .14, 1.16 * k), hL=(-.1, .14, 1.16 * k), fR=[.13, -.44, .08, 0, 1.4], fL=[-.13, -.44, .08, 0, 1.4], kR=(.2, 1, 0), kL=(-.2, 1, 0)),
         dict(pel=[0, 0, .49 * k, 0, .4, 0], chest=[0, .4, 0], head=[0, .3, 0], hR=(.32, .4, .4), hL=(-.32, .4, .4), fR=[.13, -.44, .08, 0, 1.4], fL=[-.13, -.44, .08, 0, 1.4], kR=(.2, 1, 0), kL=(-.2, 1, 0)),
         dict(pel=[0, 0, .47 * k, 0, .6, 0], chest=[0, .5, 0], head=[0, .35, 0], hR=(.32, .55, .14), hL=(-.32, .55, .14), fR=[.13, -.44, .08, 0, 1.4], fL=[-.13, -.44, .08, 0, 1.4], kR=(.2, 1, 0), kL=(-.2, 1, 0)),
         dict(pel=[0, .15, .24, 0, 1.3, 0], chest=[.1, .2, 0], head=[.3, .1, 0], hR=(.36, .75, .06), hL=(-.3, .62, .06), fR=('P', .13, .05, -.8, 0, 1.5), fL=('P', -.13, .05, -.82, 0, 1.5)),
         dict(pel=[0, .25, .14, 0, pi / 2, 0], chest=[.15, .05, 0], head=[.55, 0, 0], hR=(.42, .9, .06), hL=(-.36, .6, .06), fR=('P', .15, .04, -.86, 0, 1.5), fL=('P', -.12, .04, -.84, 0, 1.5))]
    p.update(F[i]); p['spread'] = .1; return p
# ---- paired finisher: hip throw, then a round into the floor ----
def throw(S, i, n):
    p = base(S); A = S.ank
    F = [dict(pel=[0, .05, .93, 0, .15, 0], chest=[0, .12, 0], hR=(.12, .56, 1.45), hL=(-.15, .5, 1.4), fR=[.12, .2, A, -.1, 0], fL=[-.12, -.15, A, .1, 0]),
         dict(pel=[0, .02, .8, .3, .2, 0], chest=[.4, .2, 0], head=[-.4, .1, 0], hR=(.2, .36, 1.32), hL=(-.1, .3, 1.28), fR=[.22, .1, A, -.3, 0], fL=[-.22, -.1, A, .3, 0]),
         dict(pel=[0, 0, .78, -.3, .3, 0], chest=[-.6, .3, 0], head=[.5, .2, 0], hR=(-.1, .5, 1.18), hL=(-.3, .4, 1.0), fR=[.22, .12, A, -.3, 0], fL=[-.22, -.12, A, .3, 0]),
         dict(pel=[0, .05, .7, 0, .42, 0], chest=[0, .42, 0], head=[0, .3, 0], hR=(.1, .58, .58), hL=(-.1, .56, .58), fR=[.2, .2, A, -.2, 0], fL=[-.2, -.18, A, .2, 0]),
         dict(pel=[0, .02, .84, 0, .25, 0], chest=[.05, .28, 0], head=[0, .35, 0], wpn=[.04, .5, 1.02, 0, .95, 0], hL='sup', wkind='pistol', fR=[.16, .14, A, -.2, 0], fL=[-.16, -.14, A, .2, 0]),
         dict(pel=[0, .0, .86, 0, .2, 0], chest=[.05, .22, 0], head=[0, .35, 0], wpn=[.04, .45, 1.08, 0, .78, 0], hL='sup', wkind='pistol', fR=[.16, .14, A, -.2, 0], fL=[-.16, -.14, A, .2, 0])]
    p.update(F[i]); p['spread'] = .1; p['sway'] = ([0, .1, -.12, 0, 0, 0][i], -.02); return p
def thrown(S, i, n):
    p = base(S); A = S.ank; k = S.k
    F = [dict(pel=[0, .08, .9 * k, 0, .3, 0], chest=[0, .3, 0], head=[0, .2, 0], hR=(.32, .4, 1.2 * k), hL=(-.32, .4, 1.2 * k), fR=[.12, -.05, A, -.1, .3], fL=[-.12, -.2, A, .1, .5]),
         dict(pel=[0, .12, .98 * k, 0, .95, .3], chest=[0, .4, 0], head=[0, .3, 0], hR=(.42, .5, .9), hL=(-.42, .45, .8), fR=('P', .12, .1, -.72, 0, .8), fL=('P', -.12, -.12, -.78, 0, .8)),
         dict(pel=[0, 0, .62, 0, -pi / 2 + .25, .3], chest=[.2, -.1, 0], head=[0, -.2, 0], hR=(.62, -.3, .72), hL=(-.6, -.5, .6), fR=('P', .16, .5, -.6, 0, -.5), fL=('P', -.16, .3, -.72, 0, -.5)),
         dict(pel=[0, -.2, .15, 0, -pi / 2 + .1, .05], chest=[.1, .12, 0], head=[.2, .25, 0], hR=(.62, -.7, .1), hL=(-.58, -.55, .1), fR=[.3, .5, .34, -.6, -.9], fL=[-.24, .52, .26, .5, -1.0], kR=(.5, 0, 1), kL=(-.4, 0, 1)),
         dict(pel=[0, -.2, .12, 0, -pi / 2 + .03, .04], chest=[.1, .1, 0], head=[.4, .12, .2], hR=(.55, -.85, .05), hL=(-.55, -.5, .05), fR=[.34, .6, .09, -1.1, -1.2], fL=[-.2, .64, .09, .6, -1.3], kR=(1, 0, .6), kL=(-.4, 0, 1))]
    p.update(F[i]); p['spread'] = .12; p['sway'] = (0, .1); return p
def reel(S, i, n):
    # winded by a kick: folded over the gut, stumbling backwards
    p = base(S); A = S.ank; k = S.k; q = [1, .8, .45][i]
    p.update(pel=[0, -.1 * q, (.95 - .1 * q) * k, 0, .38 * q, 0], chest=[.1 * q, .55 * q, 0], head=[0, .35 * q, 0], hR=(.12, .16, (1.45 - .42 * q) * k), hL=(-.12, .2, (1.45 - .45 * q) * k),
             fR=[.14, [-.2, .1, -.05][i], A + (.05 if i == 1 else 0), -.2, 0], fL=[-.14, [.12, -.24, -.1][i], A + (.05 if i == 0 else 0), .2, 0]); p['spread'] = .1; return p

# ---- human shield: hooked arm round his neck, pistol over his shoulder ----
def hold(S, i, n):
    p = base(S); p['wkind'] = 'pistol'; q = [0, 1, .3][i]
    p['chest'] = [-.18, .12 - .04 * q, 0]; p['head'] = [.18, .05, 0]; p['wpn'] = [.25, .66 - .07 * q, 1.5 + .012 * q, .0, -.16 * q, 0]
    p['hL'] = (.04, .36, 1.5); p['eL'] = (-1, .25, -.1); return p
def held(S, i, n):
    p = base(S); A = S.ank; k = S.k; ph = 2 * pi * i / n; st = .1 * sin(ph)
    p.update(pel=[.01 * sin(ph), -.04, .93 * k, .06 * sin(ph), -.16, 0], chest=[.08 * sin(ph), -.14, 0], head=[.12 * cos(ph), -.34, 0], hR=(.08, .15, 1.55 * k), hL=(-.09, .15, 1.55 * k), eR=(.9, -.2, -.4), eL=(-.9, -.2, -.4),
             fR=[.13, .1 + st, A + max(0, .04 * cos(ph)), -.15, 0], fL=[-.13, .08 - st, A + max(0, -.04 * cos(ph)), .15, 0]); p['spread'] = .08; return p
def death2(S, i, n):
    # shot from behind: pitched forward onto his face
    return [reel(S, 0, 3), kneel(S, 2, 6), kneel(S, 4, 6), kneel(S, 5, 6), kneel(S, 5, 6)][i]
def run_arms(S, wc, i, n):
    # sprint: weapon pulled in across the chest, shoulders driving
    p = upper(S, wc, 'low', 0, 3); ph = 2 * pi * i / n; q = sin(ph)
    p['chest'] = [.3 * q, .3, 0]; p['head'] = [-.26 * q, -.12, 0]; w = p['wpn']; w[0] += .05 * q; w[1] += .07 * q; w[2] += .1 + .03 * cos(2 * ph)
    return p

def radio(S, wc, i, n, shield=False):
    # weapon dropped to the low ready, free hand pressed to the ear, head cocked to listen
    p = upper(S, wc, 'low', 0, 3, shield=shield); ph = 2 * pi * i / n
    p['head'] = [.35 + .08 * sin(ph), .16, -.18]; p['chest'][0] += .12; p['chest'][1] += .04 + .02 * cos(ph)
    if not shield: p['hL'] = (-.115 * S.w + .01 * sin(ph), .07, 1.63 * S.k)
    return p
def scan(S, wc, i, n, shield=False):
    # searching: weapon up at the high ready, head and shoulders sweeping well past the muzzle
    p = upper(S, wc, 'aim', 0, 3, shield=shield); ph = 2 * pi * i / n; q = sin(ph)
    p['chest'][0] += .22 * q; p['chest'][1] += .06; p['head'][0] += .62 * q; p['head'][1] += .1; w = p['wpn']; w[3] += .2 * q; w[0] += .05 * q
    return p
def butt(S, wc, i, n):
    # enemy close strike: wind back, drive the weapon through, recover
    p = melee(S, [0, 1, 2, 4][i], 5); p['wkind'] = wc; return p

def death(S, i, n, var=0, wc='pistol'):
    p = base(S); m = -1 if var % 2 else 1; yw = .25 * m * (1 + var // 2)
    F = [dict(pel=[0, -.05, .94, yw * .4, -.15, 0], chest=[yw, -.3, .1 * m], head=[0, -.4, 0], hR=(.45, .1, 1.5), hL=(-.4, .25, 1.35), fR=[.13, -.15, S.ank, -.2, 0], fL=[-.12, .05, S.ank, .1, 0]),
         dict(pel=[0, -.15, .66, yw * .7, -.4, .1 * m], chest=[yw, -.25, .15 * m], head=[.2 * m, -.3, 0], hR=(.55, -.1, 1.1), hL=(-.5, .05, 1.0), fR=[.16, .05, S.ank, -.3, 0], fL=[-.15, .2, S.ank, .2, 0], kR=(.6, 1, 0), kL=(-.6, 1, 0)),
         dict(pel=[0, -.3, .34, yw, -1.05, .12 * m], chest=[yw * .6, -.2, .1 * m], head=[.2 * m, -.1, 0], hR=(.6, -.5, .6), hL=(-.55, -.4, .5), fR=[.18, .3, S.ank + .1, -.4, -.4], fL=[-.16, .38, S.ank, .3, -.3], kR=(.4, .3, 1), kL=(-.4, .3, 1)),
         dict(pel=[0, -.4, .13, yw, -pi / 2 + .08, .06 * m], chest=[yw * .4, .08, 0], head=[.35 * m, .1, .2 * m], hR=(.55, -.95, .06), hL=(-.5, -.6, .06), fR=[.3, .42, .1, -.9, -.9], fL=[-.2, .46, .1, .5, -1.2], kR=(.8, 0, 1), kL=(-.3, 0, 1)),
         dict(pel=[0, -.4, .12, yw, -pi / 2 + .03, .04 * m], chest=[yw * .4, .1, 0], head=[.45 * m, .12, .25 * m], hR=(.5, -1.0, .05), hL=(-.55, -.55, .05), fR=[.34, .44, .09, -1.1, -1.2], fL=[-.2, .47, .09, .6, -1.3], kR=(1, 0, .6), kL=(-.4, 0, 1))]
    p.update(F[i]); p['spread'] = .12; p['sway'] = (0, .1)
    if m < 0: p['hR'], p['hL'] = (-p['hL'][0], p['hL'][1], p['hL'][2]), (-p['hR'][0], p['hR'][1], p['hR'][2])
    return p
def hit(S, wc, i, n, shield=False):
    p = upper(S, wc, 'aim', 0, 3, shield=shield); q = [1, .5][i]; p['chest'][1] -= .3 * q; p['chest'][0] += .35 * q; p['head'][1] -= .3 * q; p['pel'][1] -= .06 * q
    w = p['wpn']; w[0] += .12 * q; w[1] -= .15 * q; w[3] -= .5 * q; w[4] -= .3 * q; p['fR'] = [.14, -.14 * q, S.ank, -.2, 0]; return p

def flinch(S, wc, i, n, shield=False):
    # a round lands: shoulders snap back and round, head ducks, muzzle thrown off line, then he fights back to the sights
    p = upper(S, wc, 'aim', 0, 3, shield=shield); q = [1, .62, .25][i]
    p['chest'][1] -= .26 * q; p['chest'][0] += .42 * q; p['chest'][2] = .16 * q; p['head'][1] += .3 * q; p['head'][0] -= .3 * q
    w = p['wpn']; w[0] += .1 * q; w[1] -= .12 * q; w[2] -= .07 * q; w[3] -= .55 * q; w[4] += .25 * q; return p
def hurt(S, wc, i, n, shield=False):
    # wounded: hunched over the hit, free hand clamped to the gut, weapon carried one-handed
    p = upper(S, wc, 'low', 0, 3, shield=shield); ph = 2 * pi * i / n; k = S.k
    p['chest'] = [-.18 + .04 * sin(ph), .42 + .03 * cos(ph), -.1]; p['head'] = [.2 + .1 * sin(ph), .1, 0]
    if not shield: p['hL'] = (.03 + .01 * sin(ph), .17, 1.1 * k)
    w = p['wpn']; w[0] += .1; w[2] -= .04 * k; return p
def limp(S, i, n):
    # wounded walk: the right leg barely leaves the floor and takes a short step, the body drops onto it each time
    p = legs(S, 'walk', i, n); ph = i / n; k = S.k; f = p['fR']
    f[1] *= .45; f[1] -= .05 * k; f[2] = S.ank + (f[2] - S.ank) * .25; f[4] *= .4; f[3] = -.5
    dip = max(0, sin(2 * pi * ph)); p['pel'][2] -= .06 * k * dip; p['pel'][5] = .14 * dip; p['pel'][0] += .03 * dip; p['pel'][4] = .1
    return p

# ---- idle clips (played once now and then while a guard stands at his post) ----
def idle_look(S, wc, i, n, shield=False):
    # slow look over each shoulder: a small counter-move first, the head leads, the chest follows a beat later, eases into each hold
    p = upper(S, wc, 'low', 0, 3, shield=shield)
    H = [-.08, .30, .58, .62, .10, -.50, -.60, -.14][i]; C = [0, .04, .14, .20, .13, -.07, -.18, -.11][i]; D = [.04, 0, -.03, -.03, .06, -.02, -.03, 0][i]
    p['head'][0] += H; p['head'][1] += D; p['head'][2] = -.06 * H; p['chest'][0] += C; p['chest'][2] = .05 * C; p['pel'][0] = -.02 * C
    w = p['wpn']; w[3] -= .45 * C; w[2] -= .015 * abs(C) / .2
    return p
def idle_shift(S, wc, i, n, shield=False):
    # settles his weight onto the other leg, rolls the shoulders back, lifts the weapon to check it, lets it drop again; the head is last to come back
    p = upper(S, wc, 'low', 0, 3, shield=shield)
    Q = [0, 0, .25, .8, 1, .78, .22, 0][i]; R = [-.03, .06, .10, .09, .08, .05, -.02, 0][i]; P = [.03, -.05, -.06, -.02, 0, .01, .02, 0][i]
    Hd = [0, -.04, .05, .2, .3, .27, .1, 0][i]; Hy = [0, .06, -.04, -.16, -.22, -.2, -.07, 0][i]
    p['pel'][0] = .2 * R; p['pel'][5] = .3 * R; p['chest'][2] = R; p['chest'][1] += P; p['chest'][0] += .4 * Hy; p['head'][0] += Hy; p['head'][1] += Hd; p['head'][2] = -.5 * R
    w = p['wpn']
    if wc == 'pistol': w[2] += .17 * Q * S.k; w[4] -= .5 * Q; w[5] += .7 * Q; w[1] -= .04 * Q
    else: w[2] += .1 * Q * S.k; w[4] -= .3 * Q; w[5] += .45 * Q; w[3] += .1 * Q
    return p
def hero_idle(S, wc, i, n):
    # standing still: one slow breath and a drift of weight per loop, hands and head trailing the chest
    p = upper(S, wc, 'low', 0, 3); ph = 2 * pi * i / n; b = sin(ph); b2 = sin(ph - .9); s2 = sin(ph + .6)
    p['pel'][0] = .012 * s2; p['pel'][5] = .02 * s2; p['chest'][1] -= .03 * b; p['chest'][2] = -.015 * s2; p['head'][1] += .02 * b2; p['head'][0] += .05 * sin(ph - 1.4)
    p['wpn'][2] += .012 * b2; return p

# ------------------------------------------------------------------ traversal set (hero) and surrender / alert set (guards)
# Every clip is keyed for the twelve principles: a counter-move before the action, a stretched pose on the travel, a squashed one on the catch,
# limbs and cloth arriving a beat after the hips (the "lag" phases below), and a settle past the final pose before it rests.
def hang_ledge(S, i, n):
    # both hands on the edge, body hung below it: the hips swing like a pendulum, the legs and head trail them
    p = base(S); ph = 2 * pi * i / n; s = sin(ph); lag = sin(ph - 1.1); lag2 = sin(ph - 1.9)
    p['pel'] = [.045 * s, -.22, 1.0, .05 * lag, .3, -.1 * s]; p['chest'] = [.04 * lag, .1, .05 * s]; p['head'] = [.1 * lag2, -.5, 0]
    p['hR'] = (.2, .38, 1.72); p['hL'] = (-.2, .38, 1.72)
    p['fR'] = ('P', .1 + .07 * lag, -.06 + .03 * lag2, -.84, -.1, .55); p['fL'] = ('P', -.1 + .07 * lag, -.1 - .03 * lag2, -.8, .1, .6)
    p['sway'] = (.06 * lag2, -.08); p['spread'] = .04; return p
def shimmy(S, i, n):
    # hand over hand to the right: the lead hand lifts and arcs out (wide = stretch), the body swings across under it, the trail hand closes up (narrow = squash)
    RX = [.14, .30, .42, .35, .28, .21][i]; LX = [-.21, -.28, -.35, -.42, -.28, -.14][i]; ar = i == 1; al = i == 4
    p = base(S); ph = 2 * pi * i / n; s = sin(ph - .6); lag = sin(ph - 1.7); wide = (RX - LX - .35) / .42
    p['pel'] = [.05 * s, -.22, 1.0 - .05 * wide, .08 * lag, .3, -.12 * s]; p['chest'] = [[-.05, -.2, -.12, 0, .12, .05][i], .1, .06 * s]; p['head'] = [-.5 + .08 * lag, -.4, 0]
    p['hR'] = (RX, .38 - (.08 if ar else 0), 1.72 + (.1 if ar else 0)); p['hL'] = (LX, .38 - (.08 if al else 0), 1.72 + (.1 if al else 0))
    p['fR'] = ('P', .1 + .11 * lag, -.06, -.84, -.1, .55); p['fL'] = ('P', -.1 + .11 * lag, -.1, -.8, .1, .6)
    p['sway'] = (.08 * lag, -.08); p['spread'] = .05; return p
def climbup(S, i, n):
    # sink (anticipation) -> pull -> hook the right heel on the edge -> roll the hips over it -> land low on top (squash) -> settle in a crouch
    p = base(S); A = S.ank; Z = 1.72
    F = [dict(pel=[0, -.24, .9, 0, .28, 0], chest=[0, .08, 0], head=[0, -.55, 0], hR=(.2, .38, Z), hL=(-.2, .38, Z), fR=[.1, -.55, .14, -.1, .6], fL=[-.1, -.58, .18, .1, .6]),
         dict(pel=[0, -.1, 1.32, 0, .3, 0], chest=[0, .1, 0], head=[0, -.2, 0], hR=(.2, .38, Z), hL=(-.2, .38, Z), eR=(.9, -.2, -.3), eL=(-.9, -.2, -.3), fR=[.1, -.38, .5, -.1, .5], fL=[-.12, .1, .7, .1, -.3]),
         dict(pel=[-.05, -.02, 1.55, .3, .55, -.25], chest=[-.2, .2, .1], head=[.1, -.1, 0], hR=(.22, .36, Z + .02), hL=(-.24, .4, Z + .02), eR=(1, -.2, .2), eL=(-1, -.2, .2), fR=[.52, .34, 1.8, -1.2, 0], kR=(1, .3, .4), fL=[-.14, -.3, .75, .1, .5]),
         dict(pel=[.1, .22, 1.95, .25, .85, -.3], chest=[-.15, .25, .1], head=[0, -.3, 0], hR=(.34, .46, Z + .02), hL=(-.18, .3, Z + .02), eR=(1, -.2, .3), eL=(-1, -.2, .2), fR=[.46, .5, 1.8, -.7, 0], kR=(1, .4, .3), fL=[-.2, -.25, 1.5, .2, .9]),
         dict(pel=[0, .3, Z + .42, 0, .5, 0], chest=[0, .5, 0], head=[0, -.35, 0], hR=(.24, .68, Z + .04), hL=(-.24, .64, Z + .04), fR=[.2, .42, Z + A, -.4, 0], kR=(.7, 1, 0), fL=[-.18, .02, Z + A + .06, .3, .7], kL=(-.6, 1, -.2)),
         dict(pel=[0, .3, Z + .6, 0, .25, 0], chest=[0, .3, 0], head=[0, -.3, 0], hR=(.22, .55, Z + .34), hL=(-.22, .5, Z + .3), fR=[.2, .42, Z + A, -.4, 0], kR=(.7, 1, 0), fL=[-.18, .02, Z + A + .06, .3, .7], kL=(-.6, 1, -.2))]
    p.update(F[i]); p['spread'] = .08; p['sway'] = (0, [-.08, -.02, .04, .08, -.06, -.02][i]); return p
def perch(S, i, n):
    # gargoyle crouch on top of something: heels up, knees wide, one hand down on the edge, the head slowly scanning
    p = base(S); A = S.ank; ph = 2 * pi * i / n; b = sin(ph); b2 = sin(ph - .9)
    p['pel'] = [.008 * b2, -.02, .5 + .008 * b, 0, .35, 0]; p['chest'] = [.05 * b2, .5 - .025 * b, 0]; p['head'] = [.3 * sin(ph - 1.5), -.45 + .02 * b2, 0]
    p['fR'] = [.21, .08, A + .05, -.5, .55]; p['fL'] = [-.21, .08, A + .05, .5, .55]; p['kR'] = (.75, 1, 0); p['kL'] = (-.75, 1, 0)
    p['hR'] = (.19, .52, .05); p['eR'] = (.9, -.2, -.2); p['hL'] = (-.37, .25, .44 + .008 * b); p['eL'] = (-.7, -.7, .3); p['sway'] = (.015 * b2, -.1); p['spread'] = .14; return p
def dropkill(S, i, n):
    # coil on the ledge -> stretched in the air, arms high -> knees drive him down -> crushed low, arm drawn back -> the blow -> up into a crouch
    p = base(S); A = S.ank
    F = [dict(pel=[0, -.3, .75, 0, .55, 0], chest=[0, .3, 0], head=[0, -.5, 0], hR=(.38, -.6, .95), hL=(-.38, -.6, .95), fR=[.14, -.2, A + .02, -.2, .3], fL=[-.14, -.35, A + .06, .2, .6], kR=(.5, 1, 0), kL=(-.5, 1, 0)),
         dict(pel=[0, -.05, 1.5, 0, .3, 0], chest=[0, -.15, 0], head=[0, .3, 0], hR=(.5, .1, 2.15), hL=(-.5, .05, 2.1), fR=[.16, .2, 1.15, -.2, .4], fL=[-.16, .1, 1.05, .2, .6]),
         dict(pel=[0, .12, .72, 0, .5, 0], chest=[0, .35, 0], head=[0, 0, 0], hR=(.2, .5, .95), hL=(-.2, .5, 1.0), fR=[.2, -.1, .16, -.2, 1.0], fL=[-.2, -.14, .2, .2, 1.1], kR=(.4, 1, -.2), kL=(-.4, 1, -.2)),
         dict(pel=[0, .15, .4, -.15, .6, 0], chest=[-.55, .25, 0], head=[.45, .15, 0], hR=(.55, -.3, 1.1), eR=(.9, -.6, .3), hL=(-.1, .58, .3), fR=[.22, -.22, .09, -.2, 1.3], fL=[-.2, -.28, .09, .2, 1.3], kR=(.4, 1, -.2), kL=(-.4, 1, -.2)),
         dict(pel=[0, .22, .38, .18, .75, 0], chest=[.5, .5, 0], head=[-.4, .15, 0], hR=(-.02, .74, .26), hL=(-.3, .3, .5), fR=[.22, -.22, .09, -.2, 1.3], fL=[-.2, -.28, .09, .2, 1.3], kR=(.4, 1, -.2), kL=(-.4, 1, -.2)),
         dict(pel=[0, .12, .56, 0, .3, 0], chest=[0, .28, 0], head=[0, -.25, 0], hR=(.24, .4, .7), hL=(-.22, .4, .66), fR=[.2, .12, A, -.3, 0], fL=[-.2, -.24, .09, .2, 1.3], kR=(.6, 1, 0), kL=(-.4, 1, -.2))]
    p.update(F[i]); p['spread'] = .1; p['sway'] = (0, [-.05, -.2, .12, .06, .04, -.02][i]); return p
def breach(S, i, n):
    # coil back -> launch, right shoulder leading and both forearms across the face -> balled up through the glass -> opening for the floor -> deep landing, hand down -> crouch
    p = base(S); A = S.ank; grd = dict(hR=('H', -.05, .15, .16), hL=('H', .05, .17, .08), eR=(.5, .9, -.2), eL=(-.5, .9, -.2))
    F = [dict(pel=[0, -.25, .78, .5, .3, -.15], chest=[.3, .25, 0], head=[-.5, .1, 0], hR=('H', .2, .15, -.15), hL=('H', -.2, .2, -.2), fR=[.16, -.1, A, .3, 0], fL=[-.14, -.4, A + .05, .5, .5]),
         dict(grd, pel=[0, .0, 1.02, 1.1, .15, .6], chest=[.1, .3, .15], head=[-.6, .15, 0], fR=('P', .12, .1, -.5, 0, .4), fL=('P', -.1, -.25, -.8, 0, .9)),
         dict(grd, pel=[0, .2, 1.12, 1.25, .3, .85], chest=[.1, .55, .1], head=[-.5, .2, 0], fR=('P', .13, .3, -.38, 0, .3), fL=('P', -.12, .2, -.45, 0, .5)),
         dict(grd, pel=[0, .3, .9, .8, .35, .35], chest=[0, .4, 0], head=[-.4, .1, 0], fR=('P', .14, .3, -.6, 0, -.2), fL=('P', -.12, .05, -.6, 0, .3)),
         dict(pel=[0, .3, .4, .25, .55, 0], chest=[-.1, .5, 0], head=[0, .2, 0], hR=(.34, .3, .55), hL=(-.26, .72, .06), fR=[.22, .5, A, -.4, 0], kR=(.7, 1, 0), fL=[-.2, .02, A + .06, .4, .8], kL=(-.5, 1, -.3)),
         dict(pel=[0, .28, .6, 0, .25, 0], chest=[0, .3, 0], head=[0, -.3, 0], hR=(.26, .55, .75), hL=(-.24, .55, .7), fR=[.2, .48, A, -.3, 0], kR=(.7, 1, 0), fL=[-.2, .02, A + .06, .4, .8], kL=(-.5, 1, -.3))]
    p.update(F[i]); p['spread'] = .1; p['sway'] = ([0, -.08, -.1, -.06, .05, 0][i], [-.04, -.2, -.22, -.14, .1, -.02][i]); return p
def cutglass(S, i, n):
    # one knee down at a pane: the left hand holds the suction cup still, the right walks the cutter round it; head and shoulders follow the tool
    p = base(S); ph = 2 * pi * i / n; c1, s1 = cos(ph), sin(ph); q = legs(S, 'stand', 0, 1, True)
    for k_ in ('fR', 'fL', 'kR', 'kL', 'spread'): p[k_] = q[k_]
    p['pel'] = crouch_pel(S); p['pel'][1] = -.1; p['pel'][0] = .012 * c1; p['chest'] = [-.1 - .07 * c1, .34, .03 * s1]; p['head'] = [.12 + .12 * cos(ph - .5), -.1, 0]
    p['hR'] = (.1 + .12 * c1, .5 + .012 * sin(2 * ph), 1.0 + .12 * s1); p['eR'] = (.8, -.3, -.3 - .25 * s1); p['hL'] = (-.13, .5, 1.02); p['eL'] = (-.9, -.2, -.2)
    p['xf'] = {'TR': ('hR', T(0, .07, 0)), 'TL': ('hL', T(0, .07, 0))}; return p
def ropeclimb(S, i, n):
    # hand over hand up a rope: reach long with one arm (stretch), haul so that elbow flares out as the knees pump up (squash), clamp the feet, swap sides
    p = base(S); h = i % 3; sd = 1 if i < 3 else -1; q = [0, .6, 1][h]
    p['pel'] = [.03 * sd * (1 - q), -.1, .95, .16 * sd * (1 - q), -.05, .09 * sd * (1 - q)]; p['chest'] = [.3 * sd * (1 - q), .12, 0]; p['head'] = [-.14 * sd * (1 - q), -.22, .06 * sd * q]
    hi = (.03 * sd, .38, 1.9 - .2 * q); lo = (-.03 * sd, .36, 1.45 - .1 * q) if h < 2 else (-.22 * sd, .3, 1.68)
    p['hR' if sd > 0 else 'hL'] = hi; p['hL' if sd > 0 else 'hR'] = lo; p['eL' if sd > 0 else 'eR'] = (-sd * 1., -.15, 0); p['eR' if sd > 0 else 'eL'] = (sd * .4, -.3, -.8)
    fz = [.2, .42, .56][h]; kw = [.5, 1, 1][h]
    p['fR'] = [.07, .24, fz, -.6, .5]; p['fL'] = [-.07, .22, fz + .08, .6, .5]; p['kR'] = (kw, .5, .1); p['kL'] = (-kw, .5, .1); p['sway'] = (.04 * sd * (1 - q), -.06); p['spread'] = .05 + .06 * q; return p
def carry(S, i, n):
    # a man over the left shoulder: short heavy steps, the hips sink on each one, the dead weight (his arms, head, legs) swings a beat behind
    p = legs(S, 'walk', i, n); ph = 2 * pi * i / n; b = cos(2 * ph)
    for f in ('fR', 'fL'): p[f][1] *= .8
    p['pel'][2] -= .05 + .02 * b; p['pel'][4] = .12; p['pel'][5] = .05 + .03 * sin(ph); p['chest'] = [-.5 * p['pel'][3], .2, .08]; p['head'] = [.12, .06, .14]
    p['xf'] = {'B0': ('C', T(-.2, 0, .34)), 'B1': ('C', T(-.2, -.1, .33) @ rot(0, .6 + .09 * sin(2 * ph - 1.0), .07 * sin(ph - .8))), 'B2': ('C', T(-.2, .13, .3) @ rot(0, -.55 + .07 * sin(2 * ph - 1.4), .06 * sin(ph - 1.2)))}
    p['hL'] = ('B2', 0, .1, -.3); p['eL'] = (-.6, .3, -.8); p['hR'] = (.27 * S.w, .1 - .45 * p['fR'][1], .98 + .03 * b); p['spread'] = p.get('spread', 0) + .04; return p
HS = Dim()   # the hero's proportions: carried bodies are posed on his shoulder
def carried(S, i, n):
    # a guard folded over the hero's left shoulder (drawn over hero carry_e): hips on the shoulder, torso, head and arms hang down his back, legs down his front, all swinging a beat behind his steps
    hp = carry(HS, i, n); ph = 2 * pi * i / n; pe = hp['pel']; Ph = T(*pe[:3]) @ rot(*pe[3:6]); Ch = Ph @ T(0, 0, HS.spine) @ rot(*hp['chest']); Hh = Ch @ T(0, .01, HS.neck) @ rot(*hp['head'])
    s1 = .09 * sin(2 * ph - 1.0); r1 = .07 * sin(ph - .8); s2 = .07 * sin(2 * ph - 1.4); r2 = .06 * sin(ph - 1.2)
    p = base(S); p['noskirt'] = True
    Pg = Ch @ T(-.2, -.03, .385 + .02 * (S.w - 1)) @ rot(0, .62 + s1, r1) @ Ry(pi); p['Pm'] = Pg; p['chest'] = [.05 * sin(ph - 1.5), .2 + .5 * s1, .06 + r1]; p['head'] = [.3 + .12 * sin(ph - 2.0), .3 + .8 * s2, .12]
    Cg = Pg @ T(0, 0, S.spine) @ rot(*p['chest']); B2 = Ch @ T(-.2, .12, .34) @ rot(0, -.6 + s2, r2); L = S.th + S.sh
    for sd, sx in (('R', 1), ('L', -1)):
        ft = B2 @ V((-sx * .085 * S.w, .02 * sx, -L * (.97 if sx > 0 else .93))); p['f' + sd] = [ft.x, ft.y, ft.z, pi + .15 * sx, 1.2 + s2]
        sh = Cg @ V((sx * S.shw, 0, S.shz)); sw = sin(2 * ph - 1.9 + .7 * sx)
        p['h' + sd] = (sh.x - sx * (.07 + .02 * sw), sh.y - .1 + .07 * sw, sh.z - (S.ua + S.fa) * (.95 if sx > 0 else .9))
    # where the hero's head and left arm are (same pose as carry): holdouts
    B2h = Ch @ T(-.2, .13, .3) @ rot(0, -.55 + s2, r2); sh = Ch @ V((-HS.shw, 0, HS.shz)); pole = Ch.to_3x3() @ V((-.6, .3, -.8)); el, wr = ik(sh, B2h @ V((0, .1, -.3)), HS.ua, HS.fa, pole)
    p['xf'] = {'HH': ('ROOT', Hh), 'HUA': ('ROOT', align(sh, el, V((0, 0, 1)))), 'HFA': ('ROOT', align(el, wr, pole)), 'HHD': ('ROOT', T(*wr))}
    return p

def kneel_legs(p, S):
    p['fR'] = [.14 * S.w, -.44 * S.k, .08, 0, 1.4]; p['fL'] = [-.14 * S.w, -.44 * S.k, .08, 0, 1.4]; p['kR'] = (.25, 1, 0); p['kL'] = (-.25, 1, 0)
def handsup(S, wc, i, n):
    # on his knees, fingers laced behind the head, weapon on the floor in front of him: breathing hard, elbows and head trailing the chest
    p = base(S); k = S.k; ph = 2 * pi * i / n; b = sin(ph); b2 = sin(ph - .9)
    p['pel'] = [0, 0, (.5 + .008 * b) * k, 0, -.04, 0]; p['chest'] = [0, -.06 - .03 * b, 0]; p['head'] = [.07 * sin(ph - 1.6), .28 + .03 * b2, 0]
    p['hR'] = ('H', .075, -.105, .13); p['hL'] = ('H', -.075, -.105, .13); p['eR'] = (1, -.05, .25 + .08 * b2); p['eL'] = (-1, -.05, .25 + .08 * b2)
    kneel_legs(p, S); p['wkind'] = wc; p['wpn'] = [.3, .52, .035, .7, 0, pi / 2]; p['spread'] = .1; return p
def handsup_in(S, wc, i, n):
    # the give-up: flinch back and let go of the weapon -> hands shoot straight up as the knees buckle -> knees hit, he folds forward -> rocks back upright
    p = base(S); k = S.k; A = S.ank; w = S.w; p['wkind'] = wc
    if i == 0: p.update(pel=[0, -.05, .94 * k, 0, -.1, 0], chest=[0, -.14, 0], head=[0, -.1, 0], hR=('C', .4, .22, 0), hL=('C', -.4, .22, .02), eR=(.9, -.3, -.5), eL=(-.9, -.3, -.5), wpn=[.3, .42, .55, .3, .5, .6], fR=[.13 * w, -.08, A, -.2, 0], fL=[-.13 * w, .04, A, .2, 0])
    elif i == 1: p.update(pel=[0, -.02, .76 * k, 0, .05, 0], chest=[0, -.05, 0], head=[0, .05, 0], hR=('C', .36, .12, .58), hL=('C', -.36, .12, .58), eR=(1, -.2, 0), eL=(-1, -.2, 0), wpn=[.3, .5, .08, .6, 0, 1.2], fR=[.14 * w, -.22, A + .04, -.1, .7], fL=[-.14 * w, -.2, A + .04, .1, .7])
    elif i == 2: p.update(pel=[0, .02, .46 * k, 0, .22, 0], chest=[0, .2, 0], head=[0, .4, 0], hR=('H', .14, -.02, .2), hL=('H', -.14, -.02, .2), eR=(1, .3, .3), eL=(-1, .3, .3), wpn=[.3, .52, .035, .7, 0, pi / 2]); kneel_legs(p, S)
    else: p = handsup(S, wc, 0, 4); p['chest'][1] = -.11; p['head'][1] = .2
    p['spread'] = .1; return p
def callout(S, wc, i, n, shield=False):
    # breath in and rock back (anticipation) -> hand cupped to the mouth, chest and head thrown forward on the shout -> holds, settling -> hand drops
    p = upper(S, wc, 'low', 0, 3, shield=shield)
    p['chest'][1] += [-.08, -.14, .2, .15, .14, .05][i]; p['chest'][0] += [0, .05, -.1, -.08, -.08, -.02][i]; p['head'][1] += [-.08, -.16, .12, .06, .05, 0][i]; p['head'][0] += [0, -.04, .06, .05, .05, 0][i]
    p['pel'][1] = [-.01, -.03, .05, .04, .04, .01][i]; p['wpn'][2] -= [0, 0, .05, .04, .04, .01][i]
    if not shield:
        p['hL'] = [('C', -.16, .24, .08), ('H', -.1, .1, .06), ('H', -.09, .115, .07), ('H', -.09, .11, .07), ('H', -.09, .11, .07), ('C', -.17, .22, 0)][i]
        if 0 < i < 5: p['eL'] = (-1, .25, .1)
    return p
def radio2(S, wc, i, n, shield=False):
    # weapon low, free hand squeezing the handset on the left shoulder, head turned and tipped down to it; nods as he talks
    p = upper(S, wc, 'low', 0, 3, shield=shield); ph = 2 * pi * i / n
    p['head'] = [.5 + .05 * sin(ph - .7), .22 + .04 * sin(2 * ph), -.3]; p['chest'][0] += .1; p['chest'][1] += .05 + .02 * sin(ph); p['chest'][2] = -.06
    if not shield: p['hL'] = ('C', -.15 * S.w + .006 * sin(2 * ph), .105, .285); p['eL'] = (-1, .15, .05 + .05 * sin(ph))
    return p
def pulled(S, wc, i, n):
    # hauled over an edge from below: jolts upright, arms thrown wide -> jack-knifes over it -> the legs come up behind -> head first, kicking -> gone
    p = base(S); k = S.k; A = S.ank; p['wkind'] = wc
    F = [dict(pel=[0, .05, .95 * k, 0, .1, 0], chest=[.1, -.25, 0], head=[0, -.35, 0], wpn=('C', .42, .12, .2, -.6, -.5, .3), hL=(-.46, .1, 1.55 * k), fR=[.13, -.02, A, -.15, 0], fL=[-.13, -.1, A + .03, .15, .3]),
         dict(pel=[0, .24, .93 * k, 0, .7, 0], chest=[-.1, .5, 0], head=[0, -.3, 0], wpn=('C', .36, .4, .1, .2, .5, 0), hL=(-.34, .85, .75), fR=[.14, -.06, A + .06, -.1, .7], fL=[-.14, -.14, A + .1, .1, .9]),
         dict(pel=[.03, .36, 1.02 * k, .08, 1.45, .1], chest=[.1, .6, 0], head=[.1, -.25, 0], wpn=('C', .45, .25, .2, .5, .3, .4), hL=(-.42, .9, .4), fR=('P', .15, -.12, -.8, -.2, 1.0), fL=('P', -.13, -.3, -.68, .2, 1.1)),
         dict(pel=[.05, .5, .85, .14, 2.2, .16], chest=[.15, .3, 0], head=[.2, -.3, 0], wpn=('C', .5, .05, .3, .9, 0, .6), hL=('C', -.5, .1, .35), fR=('P', .2, -.25, -.74, -.3, 1.2), fL=('P', -.14, .1, -.8, .2, .6)),
         dict(pel=[.06, .6, .45, .2, 2.75, .2], chest=[.2, .1, 0], head=[.25, -.35, 0], wpn=('C', .52, -.1, .3, 1.2, 0, .8), hL=('C', -.52, -.05, .4), fR=('P', .24, .1, -.8, -.4, .8), fL=('P', -.2, -.3, -.7, .3, 1.2))]
    p.update(F[i]); p['spread'] = .1; p['sway'] = (0, -.1); return p

# ------------------------------------------------------------------ civilians (unarmed)
def civ_idle(S, i, n):
    p = base(S); ph = 2 * pi * i / n; p['chest'] = [.06 * sin(ph), .06, 0]; p['head'] = [.22 * sin(ph), .03, 0]; p['hR'] = (.2, .2, 1.02 * S.k); p['eR'] = (.9, -.3, -.5); return p
def civ_dance(S, i, n):
    p = base(S); k = S.k; ph = 2 * pi * i / n; s1 = sin(ph); c1 = cos(ph)
    p['pel'] = [.04 * s1, 0, S.pz - .03 * abs(c1), .18 * s1, .04, 0]; p['chest'] = [.3 * s1, .1 + .05 * abs(c1), .08 * s1]; p['head'] = [-.2 * s1, .1 * abs(c1), 0]
    p['hR'] = (.3 + .06 * c1, .22 + .1 * s1, (1.38 + .22 * s1) * k); p['hL'] = (-.3 + .06 * c1, .22 - .1 * s1, (1.38 - .22 * s1) * k); p['eR'] = (.9, -.2, -.3); p['eL'] = (-.9, -.2, -.3); return p
def civ_dlegs(S, i, n):
    p = base(S); ph = 2 * pi * i / n; s1 = sin(ph); p['pel'] = [.04 * s1, 0, S.pz - .03 * abs(cos(ph)), .18 * s1, 0, 0]
    p['fR'] = [.13 * S.w, .05 * s1, S.ank + max(0, .06 * s1), -.25, .3 * max(0, s1)]; p['fL'] = [-.13 * S.w, -.05 * s1, S.ank + max(0, -.06 * s1), .25, .3 * max(0, -s1)]; return p
def civ_panic(S, i, n):
    p = base(S); k = S.k; ph = 2 * pi * i / n; q = sin(ph)
    p['chest'] = [.2 * q, .34, 0]; p['head'] = [-.15 * q, .2, 0]; p['hR'] = (.13, .16 + .03 * q, 1.5 * k); p['hL'] = (-.13, .16 - .03 * q, 1.5 * k); p['eR'] = (.9, .3, -.2); p['eL'] = (-.9, .3, -.2); return p
def civ_cower(S, i, n):
    p = base(S); k = S.k; q = [0, 1][i % 2] * .02
    p['pel'] = [0, -.1, .46 * k, 0, .5, 0]; p['chest'] = [0, .55 + q, 0]; p['head'] = [0, .35, 0]; p['hR'] = ('C', .1, .2, .42); p['hL'] = ('C', -.1, .2, .42); p['eR'] = (.9, .4, -.2); p['eL'] = (-.9, .4, -.2)
    p['fL'] = [-.17, .2, S.ank, .28, 0]; p['fR'] = [.16, -.2, S.ank + .06, -.25, .7]; p['kL'] = (-.5, 1, .2); p['kR'] = (.55, 1, -.4); p['spread'] = .1; return p

# ------------------------------------------------------------------ specs
SPECS = {
 'hero': dict(col=dict(top=(.026, .034, .037), pant=(.018, .022, .024), vest=(.022, .030, .032), skin=(.62, .42, .33), hair=(.018, .016, .016)),
              stealth_suit=True, harness=True, hair='cropped', nvg=True, holster=True, watch=True, earpiece=True,
              kneepad=True, elbowpad=True, top_rough=.7, top_bump=145, wet=.16,
              weapons=['pistol', 'smg', 'shotgun', 'rifle'], props=True),
 'guard': dict(col=dict(top=(.024, .044, .076), pant=(.018, .025, .038), vest=(.03, .03, .034), skin=(.6, .42, .34), hair=(.025, .02, .018), glove=(.5, .36, .3)),
               skirt=(.27, 1.18), shirt=(.55, .56, .6), livery=True, earpiece=True, armband=True,
               wet=.29, top_bump=168, top_rough=.54, weapons=['pistol']),
 'vip': dict(col=dict(top=(.3, .29, .27), pant=(.28, .27, .25), vest=(.3, .3, .3), skin=(.6, .42, .34), hair=(.45, .45, .46), glove=(.6, .42, .34)),
             skirt=(.2, 1.12), shirt=(.05, .05, .06), hair='slick', wet=.3, top_bump=220, weapons=['pistol'], w=1.06),
 'rifle': dict(col=dict(top=(.045, .05, .052), pant=(.042, .046, .048), vest=(.05, .052, .05), skin=(.5, .36, .3), hair=(.02, .02, .02), helm=(.05, .055, .055)),
               plate=True, helmet='open', balaclava=True, armband=True, kneepad=True, elbowpad=True, holster=True, wet=.3, top_bump=160, weapons=['rifle'], tk=1.04),
 'heavy': dict(col=dict(top=(.04, .042, .046), pant=(.038, .04, .044), vest=(.045, .046, .05), skin=(.5, .36, .3), hair=(.02, .02, .02), helm=(.035, .037, .04), armor=(.05, .052, .058)),
               plate=True, pauldron=True, helmet='visor', balaclava=True, armband=True, kneepad=True, elbowpad=True, wet=.4, weapons=['shotgun'], k=1.08, w=1.22, tk=1.16, hk=.96),
 'striker': dict(col=dict(top=(.13, .035, .03), pant=(.03, .03, .034), vest=(.04, .04, .044), skin=(.5, .36, .3), hair=(.02, .02, .02), glove=(.03, .03, .03)),
                 skirt=(.2, 1.12), hood=True, balaclava=True, kneepad=True, holster=True, wet=.45, top_bump=200, weapons=['smg'], w=.97),
 'officer': dict(col=dict(top=(.17, .16, .13), pant=(.03, .03, .034), vest=(.1, .1, .09), skin=(.6, .42, .34), hair=(.32, .32, .33), glove=(.02, .02, .02)),
                 skirt=(.62, 1.5), collar=True, shirt=(.4, .05, .05), hair='slick', earpiece=True, armband=True, wet=.5, top_bump=200, weapons=['pistol'], w=1.05),
 'shield': dict(col=dict(top=(.04, .044, .05), pant=(.038, .042, .046), vest=(.045, .048, .05), skin=(.55, .4, .32), hair=(.02, .02, .02), helm=(.04, .044, .05)),
                plate=True, helmet='clear', armband=True, kneepad=True, elbowpad=True, holster=True, shield=True, wet=.3, weapons=['pistol'], tk=1.05, w=1.05),
 'civa': dict(col=dict(top=(.3, .3, .29), pant=(.03, .03, .035), vest=(.3, .3, .3), skin=(.62, .44, .35), hair=(.03, .02, .015), glove=(.62, .44, .35)),
              skirt=(.2, 1.1), hair='messy', wet=.2, top_bump=220, weapons=['pistol'], w=.96, civ=True),
 'civb': dict(col=dict(top=(.42, .03, .05), pant=(.4, .03, .05), vest=(.4, .03, .05), skin=(.55, .38, .3), hair=(.1, .05, .02), glove=(.55, .38, .3)),
              skirt=(.5, 1.35), hair='messy', wet=.25, top_bump=260, weapons=['pistol'], w=.9, k=.95, civ=True),
 'civc': dict(col=dict(top=(.04, .12, .3), pant=(.08, .08, .09), vest=(.04, .1, .25), skin=(.36, .24, .18), hair=(.015, .015, .015), glove=(.36, .24, .18)),
              skirt=(.2, 1.1), hair='slick', wet=.25, top_bump=220, weapons=['pistol'], civ=True),
 'medic': dict(col=dict(top=(.5, .51, .53), pant=(.05, .05, .055), vest=(.7, .7, .72), skin=(.6, .42, .34), hair=(.03, .02, .02), helm=(.75, .75, .77), glove=(.25, .45, .7)),
               plate=True, helmet='open', kneepad=True, holster=True, bands=(.85, .04, .04), pack=(.72, .72, .74), cross=True, wet=.3, top_bump=160, weapons=['pistol']),
 'hunter': dict(col=dict(top=(.075, .1, .04), pant=(.05, .06, .035), vest=(.06, .075, .035), skin=(.5, .36, .3), hair=(.02, .02, .02), glove=(.03, .03, .03), hood=(.09, .125, .045)),
                skirt=(.42, 1.35), cowl=True, balaclava=True, kneepad=True, holster=True, wet=.25, top_bump=120, weapons=['smg'], w=.98),
 'droneop': dict(col=dict(top=(.06, .1, .2), pant=(.04, .045, .055), vest=(.05, .06, .08), skin=(.6, .42, .34), hair=(.03, .02, .02), glove=(.03, .03, .03)),
                 skirt=(.2, 1.12), cap=(.9, .5, .04), pack=(.1, .11, .13), antenna=True, earpiece=True, wet=.3, top_bump=200, weapons=['pistol']),
 'surgeon': dict(col=dict(top=(.03, .26, .24), pant=(.02, .1, .1), vest=(.02, .02, .024), skin=(.6, .45, .38), hair=(.02, .02, .02), glove=(.45, .02, .02)),
                 skirt=(.5, 1.3), cap=(.7, .78, .78), capbrim=False, bands=(.02, .02, .024), blade=True, harness=True, wet=.4, top_bump=200, weapons=['smg'], w=1.02),
 'vane': dict(col=dict(top=(.075, .016, .022), pant=(.02, .02, .024), vest=(.3, .3, .32), skin=(.62, .46, .38), hair=(.6, .6, .62), glove=(.5, .5, .52)),
              skirt=(.72, 1.6), collar=True, hat=(.03, .012, .016), hatband=(.6, .6, .62), hair='slick', wet=.6, weapons=['rifle']),
}

def anims(ch):
    S = ch.S; A = []; sp = ch.spec; sh = bool(sp.get('shield'))
    def add(key, layer, n, fn, fps=10, loop=True): A.append((key, layer, n, fn, fps, loop))
    if CHAR == 'hero':
        for wc in sp['weapons']:
            for cr, pre in ((False, 'u'), (True, 'uc')):
                add(f'{pre}_{wc}_aim', 'U', 3, lambda i, wc=wc, cr=cr: upper(S, wc, 'aim', i, 3, cr), 3)
                add(f'{pre}_{wc}_fire', 'U', 3, lambda i, wc=wc, cr=cr: upper(S, wc, 'fire', i, 3, cr), 24, False)
                add(f'{pre}_{wc}_reload', 'U', 4, lambda i, wc=wc, cr=cr: upper(S, wc, 'reload', i, 4, cr), 4, False)
                add(f'{pre}_{wc}_low', 'U', 3, lambda i, wc=wc, cr=cr: upper(S, wc, 'low', i, 3, cr), 2)
            add(f'f_{wc}_prone', 'F', 1, lambda i, wc=wc: prone(S, wc, 'aim', i, 1), 1)
            add(f'f_{wc}_pfire', 'F', 2, lambda i, wc=wc: prone(S, wc, 'fire', i, 2), 20, False)
            add(f'f_{wc}_crawl', 'F', 6, lambda i, wc=wc: prone(S, wc, 'crawl', i, 6), 8)
            add(f'f_{wc}_dive', 'F', 5, lambda i, wc=wc: dive(S, wc, i, 5), 10, False)
        add('f_roll', 'F', 6, lambda i: roll(S, i, 6), 16, False); add('f_slide', 'F', 3, lambda i: slide(S, i, 3), 8, False); add('f_vault', 'F', 5, lambda i: vault(S, i, 5), 12, False)
        add('f_rappel', 'F', 4, lambda i: rappel(S, i, 4), 6); add('f_hang', 'F', 2, lambda i: rappel(S, i, 2, True), 2); add('f_climb', 'F', 4, lambda i: climb(S, i, 4), 7)
        add('f_takedown', 'F', 6, lambda i: takedown(S, i, 6), 9, False); add('f_melee', 'F', 5, lambda i: melee(S, i, 5), 14, False); add('f_death', 'F', 5, lambda i: death(S, i, 5), 9, False)
        add('u_hold', 'U', 3, lambda i: hold(S, i, 3), 3)
        for wc in sp['weapons']: add(f'u_{wc}_run', 'U', 4, lambda i, wc=wc: run_arms(S, wc, i, 4), 8)
        for wc in sp['weapons']: add(f'u_{wc}_idle', 'U', 8, lambda i, wc=wc: hero_idle(S, wc, i, 8), 2.5)
        add('f_melee2', 'F', 5, lambda i: melee2(S, i, 5), 14, False); add('f_kick', 'F', 5, lambda i: kick(S, i, 5), 12, False); add('f_tdknee', 'F', 6, lambda i: td_knee(S, i, 6), 9, False); add('f_throw', 'F', 6, lambda i: throw(S, i, 6), 9, False)
        # traversal set, played by name from game/js/moves.js (no layer prefix: these are whole-body clips with their own names)
        add('hang', 'F', 6, lambda i: hang_ledge(S, i, 6), 5); add('shimmy', 'F', 6, lambda i: shimmy(S, i, 6), 8); add('climbup', 'F', 6, lambda i: climbup(S, i, 6), 9, False); add('perch', 'F', 4, lambda i: perch(S, i, 4), 3)
        add('dropkill', 'F', 6, lambda i: dropkill(S, i, 6), 10, False); add('breach', 'F', 6, lambda i: breach(S, i, 6), 12, False); add('cutglass', 'F', 6, lambda i: cutglass(S, i, 6), 8)
        add('ropeclimb', 'F', 6, lambda i: ropeclimb(S, i, 6), 8); add('carry', 'F', 8, lambda i: carry(S, i, 8), 10)
        add('carry_e', 'F', 8, lambda i: dict(carry(S, i, 8), hide=('B0', 'B1', 'B2')), 10)   # the same walk with nobody on the shoulder: a guard's own 'carried' clip is drawn over it
    elif sp.get('civ'):
        add('u_idle', 'U', 3, lambda i: civ_idle(S, i, 3), 2); add('u_dance', 'U', 6, lambda i: civ_dance(S, i, 6), 9); add('u_panic', 'U', 4, lambda i: civ_panic(S, i, 4), 10)
        add('l_dance', 'L', 6, lambda i: civ_dlegs(S, i, 6), 9); add('f_cower', 'F', 2, lambda i: civ_cower(S, i, 2), 3)
        var = list(SPECS).index(CHAR); add('f_death', 'F', 5, lambda i: death(S, i, 5, var), 9, False)
    else:
        wc = sp['weapons'][0]
        add('u_aim', 'U', 3, lambda i: upper(S, wc, 'aim', i, 3, shield=sh), 3); add('u_fire', 'U', 2, lambda i: upper(S, wc, 'fire', i, 3, shield=sh), 20, False)
        if sp.get('livery'):
            add('u_low', 'U', 8, lambda i: guard_torso(S, wc, i, idle=True), 2.5)
            add('u_stride', 'U', 8, lambda i: guard_torso(S, wc, i), 12)
            add('u_sprint', 'U', 8, lambda i: guard_torso(S, wc, i, run=True), 14)
        else:
            add('u_low', 'U', 3, lambda i: upper(S, wc, 'low', i, 3, shield=sh), 2)
        add('u_reload', 'U', 4, lambda i: upper(S, wc, 'reload', i, 4, shield=sh), 4, False)
        add('uc_aim', 'U', 2, lambda i: upper(S, wc, 'aim', i * 2, 4, True, shield=sh), 2); add('uc_fire', 'U', 2, lambda i: upper(S, wc, 'fire', i, 3, True, shield=sh), 20, False)
        add('f_hit', 'F', 2, lambda i: hit(S, wc, i, 2, sh), 10, False); add('f_choked', 'F', 6, lambda i: choked(S, i, 6), 9, False)
        add('u_radio', 'U', 3, lambda i: radio(S, wc, i, 3, sh), 3); add('u_scan', 'U', 4, lambda i: scan(S, wc, i, 4, sh), 3); add('f_melee', 'F', 4, lambda i: butt(S, wc, i, 4), 14, False)
        add('f_held', 'F', 4, lambda i: held(S, i, 4), 6); add('f_death2', 'F', 5, lambda i: death2(S, i, 5), 9, False)
        add('u_flinch', 'U', 3, lambda i: flinch(S, wc, i, 3, sh), 14, False); add('u_hurt', 'U', 3, lambda i: hurt(S, wc, i, 3, sh), 3); add('l_limp', 'L', 8, lambda i: limp(S, i, 8), 9)
        add('f_kneel', 'F', 6, lambda i: kneel(S, i, 6), 9, False); add('f_thrown', 'F', 5, lambda i: thrown(S, i, 5), 9, False); add('f_reel', 'F', 3, lambda i: reel(S, i, 3), 8, False)
        add('u_idle_look', 'U', 8, lambda i: idle_look(S, wc, i, 8, sh), 4, False); add('u_idle_shift', 'U', 8, lambda i: idle_shift(S, wc, i, 8, sh), 5, False)
        var = list(SPECS).index(CHAR); add('f_death', 'F', 5, lambda i: death(S, i, 5, var), 9, False)
        # surrender / alert set: handsup + pulled are whole-body, radio + callout are upper-body (they play over the walking legs)
        add('handsup', 'F', 4, lambda i: handsup(S, wc, i, 4), 3); add('handsup_in', 'F', 4, lambda i: handsup_in(S, wc, i, 4), 8, False)
        add('callout', 'U', 6, lambda i: callout(S, wc, i, 6, sh), 8, False); add('radio', 'U', 4, lambda i: radio2(S, wc, i, 4, sh), 3); add('pulled', 'F', 5, lambda i: pulled(S, wc, i, 5), 9, False)
        add('carried', 'F', 8, lambda i: carried(S, i, 8), 10)
    add('l_stand', 'L', 1, lambda i: legs(S, 'stand', i, 1), 1); add('l_walk', 'L', 8, lambda i: legs(S, 'walk', i, 8), 12)
    add('l_cstand', 'L', 1, lambda i: legs(S, 'stand', i, 1, True), 1); add('l_run', 'L', 8, lambda i: legs(S, 'run', i, 8), 14)
    if CHAR == 'hero': add('l_cwalk', 'L', 8, lambda i: legs(S, 'walk', i, 8, True), 10)
    return A

def tw(fn):
    # in-betweens: frame j of 2n-1. even frames are the keyed poses, odd ones the midpoint of their neighbours
    def mix(a, b):
        if isinstance(a, bool) or isinstance(b, bool): return a
        if isinstance(a, (int, float)) and isinstance(b, (int, float)): return (a + b) / 2
        if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)) and len(a) == len(b): return type(a)(mix(x, y) for x, y in zip(a, b))
        return a
    def g(j):
        if j % 2 == 0: return fn(j // 2)
        a, b = fn(j // 2), fn(j // 2 + 1); return {k: (mix(a[k], b[k]) if k in b else a[k]) for k in a}
    return g
X2 = ('f_takedown', 'f_tdknee', 'f_throw', 'f_melee', 'f_melee2', 'f_kick', 'f_choked', 'f_kneel', 'f_thrown', 'f_death', 'f_death2', 'f_vault', 'f_slide', 'climbup', 'dropkill', 'breach', 'pulled')
def main():
    sc = setup_scene(); os.makedirs(OUT, exist_ok=True)
    ch = Char(SPECS[CHAR]); A = anims(ch)
    meta = {}; cnt = 0
    for key, layer, n, fn, fps, loop in A:
        x2 = not SPECS[CHAR].get('civ') and key in X2 and n > 1
        if x2: fn = tw(fn); n = 2 * n - 1
        meta[key] = dict(layer=layer, n=n, fps=fps, loop=loop, x2=1 if x2 else 0)
        if ONLY and not any(key == o or key.startswith(o + '_') or (o.endswith('*') and key.startswith(o[:-1])) for o in ONLY.split(',')): continue
        for d in DIRS:
            root = Rz(-pi / 2 - d * pi / 4)
            for i in range(n):
                path = os.path.join(OUT, f'{key}.{d}.{i}.png')
                if os.path.exists(path) and '--force' not in argv: continue
                ch.apply(fn(i), layer, root); sc.render.filepath = path; bpy.ops.render.render(write_still=True); cnt += 1
    json.dump(meta, open(os.path.join(OUT, 'meta.json'), 'w'))
    print('RENDERED', cnt)
if __name__ == '__main__': main()
