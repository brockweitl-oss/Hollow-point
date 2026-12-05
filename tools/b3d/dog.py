"""Guard dog (doberman) for char.py: Dog(module) + anims(dog)."""
from math import sin, cos, pi
from mathutils import Vector as V, Matrix as M

class Dog:
    def __init__(s, c):
        s.c = c; s.parts = []; s.S = None
        fur = c.mat('dog_fur', (.02, .017, .015), .42, bump=.5, bscale=260, coat=.35); tan = c.mat('dog_tan', (.3, .14, .055), .5, bump=.4, bscale=260)
        red = c.mat('red', (.85, .05, .04), .5, emit=(1, .06, .04), estr=.6); steel = c.mat('steel', (.45, .47, .5), .3, metal=1); dark = c.mat('dog_nose', (.01, .01, .01), .3)
        def add(ob, fr, local=None): s.parts.append((ob, fr, local if local is not None else M.Identity(4)))
        up = c.Rx(-pi / 2)   # loft axis (Z) -> forward (Y)
        add(c.loft('body', [(0, 0, -.37, .05, .06), (0, 0, -.3, .1, .105), (0, .01, -.1, .085, .1), (0, .025, .12, .128, .155), (0, .02, .28, .115, .13), (0, 0, .36, .06, .075)], fur, n=2.1, fold=.006), 'B', up)
        add(c.loft('chesttan', [(0, .1, .2, .05, .05), (0, .12, .3, .055, .05), (0, .08, .37, .03, .03)], tan, n=2), 'B', up)
        add(c.capsule('neck', .07, .055, .2, fur), 'NK'); add(c.loft('collar', [(0, 0, .1, .068, .068), (0, 0, .135, .066, .066)], red, sub=0, n=2), 'NK')
        for i in range(6): add(c.ball('stud%d' % i, .008, .008, .008, steel, at=(.07 * cos(i * pi / 3 + .3), .07 * sin(i * pi / 3 + .3), .118)), 'NK')
        add(c.ball('skull', .068, .088, .06, fur), 'HD'); add(c.loft('snout', [(0, 0, .05, .04, .038), (0, 0, .11, .034, .032), (0, 0, .165, .028, .026)], fur, n=2), 'HD', up)
        add(c.loft('snoutt', [(0, -.012, .06, .043, .03), (0, -.012, .15, .032, .022)], tan, n=2), 'HD', up); add(c.ball('nose', .016, .014, .012, dark, at=(0, .172, .008)), 'HD')
        add(c.loft('jaw', [(0, 0, .0, .03, .012), (0, 0, .12, .02, .01)], tan, n=2), 'JAW', up)
        for sx in (1, -1):
            add(c.loft('ear%d' % sx, [(0, 0, 0, .03, .014), (0, 0, .06, .018, .009), (0, 0, .11, .004, .003)], fur, n=2, seg=8), 'HD', c.T(sx * .042, -.03, .04) @ c.Ry(sx * .25) @ c.Rx(.2))
            add(c.ball('brow%d' % sx, .012, .012, .01, tan, at=(sx * .028, .05, .045)), 'HD')
        add(c.capsule('tail', .02, .012, .08, fur), 'TL')
        for nm in ('FR', 'FL', 'RR', 'RL'):
            rear = nm[0] == 'R'
            add(c.capsule('lu' + nm, .05 if rear else .042, .03, .26, fur, fold=.004), 'lu' + nm); add(c.capsule('ll' + nm, .03, .022, .26, tan if not rear else fur), 'll' + nm); add(c.ball('paw' + nm, .03, .042, .022, tan, at=(0, .012, 0)), 'pw' + nm)
    def apply(s, p, layer, root):
        c = s.c; F = {}; b = p['body']; B = c.T(*b[:3]) @ c.rot(*b[3:6]); F['B'] = B
        h = p.get('head', [0, 0, 0]); nb = B @ V((0, .3, .07)); hp = B @ (c.rot(h[0] * .5, 0, 0) @ V((0, .47 + p.get('reach', 0), .2 + p.get('headz', 0))))
        F['NK'] = c.align(nb, hp, B.to_3x3() @ V((0, 0, 1))); HD = B.to_3x3().to_4x4() @ c.rot(*h); HD.translation = hp; F['HD'] = HD; F['JAW'] = HD @ c.T(0, .03, -.03) @ c.rot(0, p.get('jaw', 0), 0)
        tb = B @ V((0, -.36, .06)); F['TL'] = c.align(tb, tb + B.to_3x3() @ V((p.get('tail', 0), -.6, .5)))
        for nm in ('FR', 'FL', 'RR', 'RL'):
            sx = 1 if nm[1] == 'R' else -1; rear = nm[0] == 'R'; hip = B @ V((sx * .075, -.27 if rear else .25, -.06)); ft = V(p[nm]); pole = B.to_3x3() @ V((sx * .1, -1 if not rear else .6, -.2 if rear else .2))
            kn, an = c.ik(hip, ft, .26, .26, pole); F['lu' + nm] = c.align(hip, kn, pole); F['ll' + nm] = c.align(kn, an, pole); pm = c.rot(b[3], 0, 0); pm.translation = an; F['pw' + nm] = pm
        for ob, fr, local in s.parts: ob.matrix_world = root @ F[fr] @ local

def anims(d):
    A = []
    def stand(i):
        s = sin(pi * i); return dict(body=[0, 0, .52, 0, .02 * s, 0], head=[.25 * (i * 2 - 1), .1, 0], FR=(.08, .27, .03), FL=(-.08, .23, .03), RR=(.09, -.3, .03), RL=(-.09, -.26, .03), tail=.1 * s)
    def run(i):
        ph = i / 6; a = 2 * pi * ph
        def ft(sx, hy, off, amp): return (sx * .075, hy + amp * cos(a + off), .03 + .12 * max(0, sin(a + off)))
        return dict(body=[0, 0, .5 + .035 * sin(2 * a + .5), 0, .13 * sin(a + .6), 0], head=[0, -.12 * sin(a + .6), 0], reach=.03 * cos(a), FR=ft(1, .3, 0, .26), FL=ft(-1, .3, .5, .26), RR=ft(1, -.3, pi - .2, .28), RL=ft(-1, -.3, pi + .3, .28), tail=.15 * sin(a), jaw=.25)
    def bite(i):
        q = [0, 1, .5][i]; return dict(body=[0, .12 * q, .5 - .04 * q, 0, .12 * q, 0], head=[.3 * (1 - q), -.1, .25 * q], reach=.1 * q, jaw=[.2, .75, .15][i], FR=(.09, .36 + .1 * q, .03 + .1 * (i == 0)), FL=(-.09, .3 + .1 * q, .03), RR=(.1, -.34, .03), RL=(-.1, -.28, .03), tail=-.2)
    def death(i):
        r = [.3, .9, 1.45, 1.55][i]; z = [.46, .3, .13, .12][i]; k = [0, .5, 1, 1][i]
        return dict(body=[.05 * k, 0, z, .1 * k, 0, r], head=[.2, .2 * k, .3 * k], headz=-.12 * k, jaw=.3, FR=(.1 + .32 * k, .34, .03 + .1 * k), FL=(-.05 + .4 * k, .2, .03 + .02 * k), RR=(.1 + .34 * k, -.3, .03 + .1 * k), RL=(-.06 + .42 * k, -.42, .03 + .02 * k), tail=.3)
    A.append(('f_stand', 'F', 2, stand, 1.5, True)); A.append(('f_run', 'F', 6, run, 14, True)); A.append(('f_bite', 'F', 3, bite, 10, False)); A.append(('f_death', 'F', 4, death, 9, False))
    return A
