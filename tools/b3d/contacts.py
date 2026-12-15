"""Run with Blender -b -P tools/b3d/contacts.py -- --res 312 --spp 12
Upper bodies for campaign contacts, using the civilian skeleton and common legs.
"""
from pathlib import Path
import sys, math
root = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'tools/b3d'))
import char as rig
from char import box, ball, mat, T, Rz, Rx, loft, pi, sin, cos, bpy

def pose(dim,i):
    p=rig.civ_idle(dim,0,1)
    a=i*pi/4
    gesture=(1-cos(a))*.5
    p['chest']=[.14*sin(a),.07+.12*gesture,0]
    p['head']=[-.19*sin(a),.09*sin(2*a),.07*cos(a)]
    p['hR']=(.23+.06*gesture,.15+.28*gesture,(1.03+.30*gesture)*dim.k)
    p['hL']=(-.16,.23,1.16*dim.k)
    p['eL']=(-.9,-.2,-.5)
    return p

def tailor(ch,name):
    brass=mat('brass',(.91,.53,.12),.37,metal=.52)
    silk=mat('silk',(.74,.68,.49) if name!='clerk' else (.88,.13,.05),.52)
    dark=mat('charcoal',(.021,.041,.052),.55)
    if name=='rosa':
        hair=mat('hair_bun',(.074,.025,.018),.64,bump=.38,bscale=83)
        ch.add(ball('knot',.081,.08,.079,hair,at=(0,-.128,.16)),'H','U')
        ch.add(ball('clasp',.058,.015,.022,brass,at=(0,-.137,.23)),'H','U')
    if name=='porter':
        for x in (-.15,.15):
            ch.add(box('welting',.042,.167,.023,silk,bev=.009),'C','U',T(x,0,.301))
            ch.add(box('hi_vis',.042,.028,.235,silk,bev=.008),'C','U',T(x,-.084,.19))
    else:
        ch.add(loft('scarf',[(0,0,.263,.16,.133),(0,0,.29,.133,.119),(0,0,.34,.096,.087)],silk,fold=.01,solid=.008),'C','U')
        ch.add(box('pin',.066,.032,.034,brass,bev=.01),'C','U',T(-.115,.087,.30))
    ch.add(box('folio',.22,.05,.285,dark,bev=.014),'C','U',T(-.07,.181,.07)@Rx(.19))
    ch.add(box('pages',.20,.034,.265,silk,bev=.005),'C','U',T(-.07,.181,.09)@Rx(.19))

def build(name,top,skin,extras):
    rig.MATS.clear()
    scene=rig.setup_scene()
    if not any(d.use and d.type=='OPTIX' for d in bpy.context.preferences.addons['cycles'].preferences.devices):
        scene.cycles.device='CPU'
    rig.CHAR=name
    spec=dict(rig.SPECS['civa'],weapons=[],hair='slick',**extras)
    spec['col']=dict(spec['col'],top=top,skin=skin,glove=skin)
    actor=rig.Char(spec)
    tailor(actor,name)
    dest=root/'art/contacts'/name
    dest.mkdir(parents=True,exist_ok=True)
    for d in range(8):
        for i in range(8):
            path=dest/f'{d}-{i}.png'
            if path.exists() and '--force' not in sys.argv: continue
            actor.apply(pose(actor.S,i),'U',Rz(-pi/2-d*pi/4))
            scene.render.filepath=str(path)
            bpy.ops.render.render(write_still=True)
    print('Finished',name,flush=True)

build('rosa',(.03,.28,.24),(.58,.34,.24),{})
build('porter',(.72,.20,.034),(.31,.17,.095),dict(cap=(.075,.121,.14)))
build('clerk',(.06,.16,.35),(.62,.43,.32),dict(earpiece=True))
