"""Hollow Point character portraits (run inside Blender):
   blender -b --factory-startup -P portrait.py -- --char hero [--id hero] [--res 768] [--wide 1] [--out DIR]
Builds the same 3D character as char.py, adds a few face planes that the top-down sprites never needed,
and shoots a low-key three-quarter bust: one hard warm key from high on the side, a cold rim from behind, almost no fill.
tools/b3d/portraits.sh renders the whole set and converts to game/assets/img/port_<id>.webp (+ wide jpgs for cutscenes)."""
import bpy, math, os, sys
from math import sin, cos, pi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char as C
from mathutils import Vector as V
argv = sys.argv[sys.argv.index('--') + 1:]
def arg(k, d=None): return argv[argv.index(k) + 1] if k in argv else d
CH = C.CHAR; ID = arg('--id', CH); RES = int(arg('--res', '768')); WIDE = arg('--wide') == '1'
OUT = arg('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'port'))

# per-portrait direction: cam azimuth (deg, + = his left), cam height offset, head turn, key side, pose, tint
P = dict(
    hero=dict(az=-28, up=.10, head=(.30, .10, .0), chest=(.12, .06, 0), key=1, rim=(.35, .6, 1.0), rimE=900, keyE=260, keyC=(1, .82, .66), pose='low', dist=2.5, tz=-.035),
    boss=dict(az=24, up=-.16, head=(-.18, .0, .0), chest=(-.1, .02, 0), key=-1, rim=(1.0, .32, .12), rimE=1000, keyE=520, keyC=(.75, .85, 1), pose='port', dist=2.9, tz=-.06, scale=1.0),
    surgeon=dict(az=-20, up=.02, head=(.26, .12, .06), chest=(.1, .05, 0), key=1, rim=(.25, 1.0, .8), rimE=900, keyE=240, keyC=(1, .9, .8), pose='blade', dist=2.5, tz=-.05),
    vane=dict(az=30, up=-.06, head=(-.34, .34, -.04), chest=(-.12, .04, 0), key=-1, rim=(1.0, .2, .16), rimE=900, keyE=230, keyC=(1, .86, .74), pose='low', dist=2.5, tz=-.02),
    guard=dict(az=-34, up=.035, head=(.023, -.045, .018), chest=(.11, .054, 0), key=1, rim=(.25, .60, .90), rimE=516, keyE=210, keyC=(1, .64, .43), pose='low', dist=2.84, tz=.017),
    officer=dict(az=26, up=.0, head=(-.24, .1, .03), chest=(-.14, .05, 0), key=-1, rim=(.45, .62, 1.0), rimE=800, keyE=250, keyC=(1, .8, .62), pose='low', dist=2.5, tz=-.04),
)[ID]

def face(ch):
    """brow, eye sockets, cheekbones, jaw and mouth so the head reads as a face from the front"""
    sp = ch.spec; hk = sp.get('hk', 1.0) * ch.S.k; mask = sp.get('balaclava'); c = sp['col']
    skin = C.mat(CH + '_skin', c['skin']); cloth = C.mat(CH + '_vest', c['vest']); base = cloth if mask else skin
    dark = C.mat('eyedark', (.004, .004, .005), .25); eye = C.mat('eyewet', (.02, .022, .026), .08, coat=1)
    add = lambda ob: ch.add(ob, 'H', 'U')
    add(C.ball('brow', .07 * hk, .03 * hk, .017 * hk, base, at=(0, .092 * hk, .148 * hk)))
    for sx in (1, -1):
        add(C.ball('sock%d' % sx, .023 * hk, .014 * hk, .013 * hk, dark, at=(sx * .034 * hk, .096 * hk, .128 * hk)))
        add(C.ball('eye%d' % sx, .011 * hk, .008 * hk, .008 * hk, eye, at=(sx * .034 * hk, .104 * hk, .127 * hk)))
        add(C.ball('cheek%d' % sx, .022 * hk, .022 * hk, .014 * hk, base, at=(sx * .054 * hk, .07 * hk, .1 * hk)))
    add(C.ball('nbridge', .011 * hk, .016 * hk, .034 * hk, base, at=(0, .104 * hk, .118 * hk)))
    if ID == 'guard':
        # A continuous jaw plane keeps the side-lit chin connected to the cheeks.
        add(C.loft('jaw',[(0,.032,-.005,.036,.062),(0,.031,.019,.062,.069),
                          (0,.026,.047,.079,.07),(0,.018,.088,.085,.079)],base,n=2.8))
        shade = C.mat('shade',(.009,.018,.026),.1,metal=.62,coat=1)
        rim = C.mat('shade_rim',(.27,.19,.11),.27,metal=.86)
        for sx in (-1,1):
            ch.add(C.ball('lens%d'%sx,.043,.013,.024,shade),'H','U',
                   C.T(sx*.042,.11,.128) @ C.Rz(-sx*.48))
            ch.add(C.box('temple%d'%sx,.005,.09,.005,rim),'H','U',
                   C.T(sx*.087,.045,.134) @ C.Rz(sx*.12))
        add(C.box('bridge',.025,.005,.005,rim,at=(0,.124,.135)))
    else:
        add(C.ball('chin', .034 * hk, .03 * hk, .026 * hk, base, at=(0, .082 * hk, .018 * hk)))
    if mask:   # eye slot of the balaclava shows a strip of skin
        add(C.ball('slot', .062 * hk, .018 * hk, .012 * hk, skin, at=(0, .09 * hk, .128 * hk)))
    else:
        add(C.box('mouth', .042 * hk, .012 * hk, .005 * hk, C.mat('lip', (c['skin'][0] * .35, c['skin'][1] * .28, c['skin'][2] * .28), .5), bev=.001, at=(0, .098 * hk, .052 * hk)))
        if ID in ('hero', 'officer', 'boss'):   # stubble / beard shadow
            add(C.ball('stub', .058 * hk, .05 * hk, .04 * hk, C.mat(CH + '_stub', (c['skin'][0] * .42, c['skin'][1] * .4, c['skin'][2] * .42), .8, bump=.6, bscale=400), at=(0, .058 * hk, .032 * hk)))
    if ID == 'surgeon':   # surgical mask + round lenses
        m = C.mat('smask', (.55, .7, .68), .8, bump=.5, bscale=120, wave=True)
        add(C.ball('smask', .064 * hk, .05 * hk, .05 * hk, m, at=(0, .078 * hk, .058 * hk)))
        lens = C.mat('slens', (.02, .03, .03), .03, metal=1, coat=1); rimm = C.mat('steel', (.45, .47, .5), .3, metal=1)
        for sx in (1, -1):
            add(C.cyl('lensr%d' % sx, .026 * hk, .006, rimm, axis='Y', at=(sx * .036 * hk, .112 * hk, .128 * hk), seg=20)); add(C.cyl('lens%d' % sx, .022 * hk, .004, lens, axis='Y', at=(sx * .036 * hk, .117 * hk, .128 * hk), seg=20))
        add(C.box('lbridge', .03 * hk, .004, .004, rimm, bev=0, at=(0, .116 * hk, .132 * hk)))
    if ID == 'vane':   # scar across the left brow, pale eyes
        add(C.box('scar', .006 * hk, .01 * hk, .07 * hk, C.mat('scar', (.5, .22, .2), .4), bev=.001, at=(-.04 * hk, .1 * hk, .13 * hk)))

def pose(ch):
    S = ch.S; sp = ch.spec; wc = sp['weapons'][0]; sh = bool(sp.get('shield')); m = P['pose']
    if m == 'radio': p = C.radio(S, wc, 0, 3, sh)
    elif m == 'port':   # weapon carried high across the chest
        p = C.upper(S, wc, 'low', 0, 3); p['wpn'] = [.02, .3, 1.3 * S.k, 1.05, -.5, -.3]; p['hL'] = ('fore', .34)
    elif m == 'blade':  # forearm blade raised across the body
        p = C.upper(S, wc, 'low', 0, 3); p['hL'] = (.02, .27, 1.4 * S.k); p['eL'] = (-.9, .2, -.5); p['wpn'][0] += .1
    else: p = C.upper(S, wc, 'low', 0, 3)
    q = C.legs(S, 'stand', 0, 1); p['fR'], p['fL'] = q['fR'], q['fL']
    p['chest'] = [P['chest'][0], .04 + P['chest'][1], P['chest'][2]]
    if m == 'radio': p['head'] = [P['head'][0] + .1, P['head'][1], -.14]
    else: p['head'] = list(P['head'])
    return p

def main():
    sc = C.setup_scene(); S0 = sc
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT' or o.type == 'CAMERA': bpy.data.objects.remove(o)
    ch = C.Char(C.SPECS[CH]); face(ch)
    for m in bpy.data.materials:
        if m.name.endswith('_skin') and m.use_nodes:
            b = m.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value = .15; b.inputs['Subsurface Radius'].default_value = (.03, .012, .008); b.inputs['Subsurface Scale'].default_value = .5; b.inputs['Roughness'].default_value = .42   # cloth grain was tuned for a camera twelve metres up: calm it for the close-up
        if m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == 'BUMP': n.inputs['Strength'].default_value *= .3
    for o in bpy.data.objects:
        for md in o.modifiers:
            if md.type == 'DISPLACE': md.strength *= .5
            if md.type == 'SUBSURF': md.levels = md.render_levels = md.levels + 1
    ch.apply(pose(ch), 'F', C.M.Identity(4))
    S = ch.S; k = S.k; hk = ch.spec.get('hk', 1) * k; hz = S.pz + S.spine + S.neck + .1 * hk   # head centre height
    sc.render.film_transparent = False; sc.cycles.samples = int(arg('--spp', '160')); sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6
    sc.render.resolution_x = int(RES * (1280 / 853)) if WIDE else RES; sc.render.resolution_y = RES
    try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception as e: print('view', e)
    w = sc.world; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.012, .016, .026, 1); bg.inputs[1].default_value = .04
    # camera
    cam = bpy.data.cameras.new('pc'); cam.lens = 100 if WIDE else 150; cam.sensor_width = 36; co = bpy.data.objects.new('pc', cam); sc.collection.objects.link(co); sc.camera = co
    az = math.radians(P['az']); d = P['dist'] * k; tgt = V((0, 0, hz + P['tz'] * k - .1 * k)); pos = V((sin(az) * d, cos(az) * d, hz + P['up'] * d))
    if WIDE: tgt = V((0, 0, tgt.z)) + V((cos(az), -sin(az), 0)) * (.15 * k)
    co.location = pos; co.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
    cam.dof.use_dof = True; cam.dof.focus_distance = (V((0, .08, hz)) - pos).length; cam.dof.aperture_fstop = 4
    def light(name, kind, loc, col, e, size=.4, spot=None, aim=None):
        l = bpy.data.lights.new(name, kind); l.energy = e; l.color = col
        if kind == 'AREA': l.size = size
        else: l.shadow_soft_size = size
        if spot: l.spot_size = math.radians(spot); l.spot_blend = .6
        o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc; a = V(aim) if aim else V((0, 0, hz)); o.rotation_euler = (a - V(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
    ks = P['key']; cs = 1 if az >= 0 else -1
    # key: hard, high, from the side the face is turned to; rim: cold, behind on the opposite side; kicker: faint, low, other side of the face
    light('key', 'SPOT', (ks * 2.3 * k, .05 * k, hz + 1.2 * k), P['keyC'], P['keyE'] * .8 * k * k, size=.1, spot=30)
    light('rim', 'SPOT', (-ks * 1.35 * k, -1.45 * k, hz + .6 * k), P['rim'], P['rimE'] * 1.5 * k * k, size=.2, spot=36)
    light('rim2', 'SPOT', (ks * 1.3 * k, -1.8 * k, hz + .2 * k), P['rim'], P['rimE'] * .6 * k * k, size=.3, spot=40)
    light('fill', 'AREA', (-ks * 1.6 * k, 1.6 * k, hz - .5 * k), (.3, .42, .7), 1.2 * k * k, size=2.0)
    if CH == 'guard':
        # Bounce from the warm shopfront below the cap brim.
        light('shopfront','AREA',(.82,1.5,hz-.09),(1,.59,.32),12,size=1.25)
    # backdrop: a dark wall a few metres back with a low pool of light behind the shoulders, plus haze
    wm = C.mat('wall', (.05, .055, .065), .85, bump=.6, bscale=7)
    fwd = (V((0, 0, hz)) - pos); fwd.z = 0; fwd.normalize(); wc = V((0, 0, hz)) + fwd * 2.4
    wall = C.box('wall', 12, .1, 8, wm, bev=0); wall.location = wc; wall.rotation_euler = (0, 0, math.atan2(fwd.y, fwd.x) - pi / 2)
    right = V((fwd.y, -fwd.x, 0)); glow = wc - fwd * .7 + right * (.5 if not WIDE else .2) * -cs
    light('wallglow', 'SPOT', (glow.x, glow.y, hz - 1.3 * k), P['rim'], 110 * k * k, size=.3, spot=60, aim=(wc.x, wc.y, hz + .25))
    os.makedirs(OUT, exist_ok=True); sc.render.image_settings.color_mode = 'RGB'; sc.render.filepath = os.path.join(OUT, ID + ('_w' if WIDE else '') + '.png'); bpy.ops.render.render(write_still=True); print('RENDERED', sc.render.filepath)
main()
