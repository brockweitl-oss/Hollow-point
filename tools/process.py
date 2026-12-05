"""Slice GPT sheets (magenta bg) into sprites + manifest. Usage: python tools/process.py"""
import os, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
J=os.path.join(R,'art','jobs'); OUT=os.path.join(R,'game','assets','img'); os.makedirs(OUT,exist_ok=True)
man={}
def bright(im,n):
    if n=='b_city': return im
    a=np.asarray(im).astype(np.float32)/255
    g={'t_wood':(0.66,1.35),'t_marble':(0.6,1.5),'t_roof':(0.7,1.3),'t_concrete':(0.8,1.15),'t_wall':(0.75,1.2),'t_carpet':(0.7,1.3)}.get(n,(1,1))
    return Image.fromarray((np.clip(a**g[0]*g[1],0,1)*255).astype(np.uint8))
def key(im):
    a=np.asarray(im.convert('RGB')).astype(np.float32)
    r,g,b=a[...,0],a[...,1],a[...,2]
    m=np.clip((np.minimum(r,b)-g)/215.0,0,1)          # magenta-ness
    m=np.where(m<0.10,0,m)
    alpha=1-m
    inv=np.maximum(alpha,0.08)
    fr=np.clip((r-m*255)/inv,0,255); fb=np.clip((b-m*255)/inv,0,255); fg=np.clip(g/inv,0,255)
    alpha=np.clip((alpha-0.25)/0.6,0,1)
    sp=np.clip(np.minimum(fr,fb)-fg,0,255)*0.7   # purple spill on dark bodies
    fr=fr-sp*(fr>=fb); fb=fb-sp; fr=np.where(fr>fg+60,fr,np.minimum(fr,fr-0))
    out=np.dstack([fr,fg,fb,alpha*255]).astype(np.uint8)
    return out
def slice_sheet(job,names,scale,target=None,dil=14,minarea=2500):
    p=os.path.join(J,job,'out.png')
    if not os.path.exists(p): print('missing',job); return
    rgba=key(Image.open(p)); mask=rgba[...,3]>128
    lab,n=ndi.label(ndi.binary_dilation(mask,iterations=dil))
    boxes=[]
    for i,sl in enumerate(ndi.find_objects(lab)):
        sub=mask[sl]&(lab[sl]==i+1)
        if sub.sum()<minarea: continue
        ys,xs=np.where(sub); y0=sl[0].start+ys.min(); y1=sl[0].start+ys.max()+1; x0=sl[1].start+xs.min(); x1=sl[1].start+xs.max()+1
        boxes.append([x0,y0,x1,y1,i+1])
    # row cluster
    boxes.sort(key=lambda b:(b[1]+b[3])/2); rows=[]; 
    for b in boxes:
        cy=(b[1]+b[3])/2
        if rows and abs(cy-rows[-1][0])<rgba.shape[0]*0.14: rows[-1][1].append(b); rows[-1][0]=np.mean([(q[1]+q[3])/2 for q in rows[-1][1]])
        else: rows.append([cy,[b]])
    ordered=[b for _,rb in rows for b in sorted(rb,key=lambda q:q[0])]
    if len(ordered)!=len(names): print('WARN',job,'found',len(ordered),'expected',len(names))
    for b,name in zip(ordered,names):
        if name is None: continue
        x0,y0,x1,y1,li=b; pad=3
        x0=max(0,x0-pad); y0=max(0,y0-pad); x1=min(rgba.shape[1],x1+pad); y1=min(rgba.shape[0],y1+pad)
        crop=rgba[y0:y1,x0:x1].copy(); keep=ndi.binary_dilation(lab[y0:y1,x0:x1]==li,iterations=2)
        crop[...,3]=np.where(keep,crop[...,3],0)
        cf=crop[...,:3].astype(np.float32)/255; crop[...,:3]=(np.clip(cf**0.8*1.12,0,1)*255).astype(np.uint8)
        im=Image.fromarray(crop,'RGBA'); w=max(1,round(im.width*scale)); h=max(1,round(im.height*scale))
        im=im.resize((w,h),Image.LANCZOS); im.save(os.path.join(OUT,name+'.png'),optimize=True)
        al=np.asarray(im)[...,3].astype(np.float32); ys,xs=np.mgrid[0:h,0:w]; s=al.sum() or 1
        man[name]={'w':w,'h':h,'cx':round(float((xs*al).sum()/s),1),'cy':round(float((ys*al).sum()/s),1)}
    print(job,len(ordered))
CH=0.5
slice_sheet('s_hero_poses',['hero_stand','hero_walk','hero_crouch','hero_prone','hero_roll','hero_dead'],CH)
slice_sheet('s_hero_parts',['heroB_pistol','heroB_smg','heroB_shotgun','hero_coat','hero_legL','hero_legR'],CH*1536/1254*0.62)
slice_sheet('s_hero_parts2',['hero_up_pistol','hero_up_smg','hero_up_shotgun','hero_up_rifle','hero_up_melee','hero_up_rope'],CH*1536/1254*0.62)
for t in ['guard','rifle','heavy','shield']:
    slice_sheet('s_en_'+t,[t+'_aim',t+'_walk',t+'_crouch',t+'_dead'],CH,dil=22)
slice_sheet('s_en_dog',['dog_stand','dog_run','dog_bite','dog_dead'],CH)
slice_sheet('p_interior',['p_sofa','p_armchair','p_coffee','p_bar','p_dining','p_bed','p_bonsai','p_lampf','p_desk','p_piano','p_sculpture','p_bookshelf'],0.5,dil=4)
slice_sheet('p_roof',['p_hvac','p_vent','p_hatch','p_tank','p_dish','p_crates','p_toolbox','p_boxes','p_generator','p_anchor'],0.5,dil=10)
for k,n,s in [('t_floor_wood','t_wood',512),('t_floor_concrete','t_concrete',512),('t_floor_marble','t_marble',512),('t_roof','t_roof',512),('t_wall','t_wall',512),('t_carpet','t_carpet',512),('b_city','b_city',1024)]:
    p=os.path.join(J,k,'out.png')
    if os.path.exists(p): bright(Image.open(p).convert('RGB').resize((s,s),Image.LANCZOS),n).save(os.path.join(OUT,n+'.jpg'),quality=82); man[n]={'w':s,'h':s,'jpg':1}
for k,n in [('c_keyart','c_keyart'),('c_loc_tower','c_tower'),('c_hero','c_hero'),('c_enemies','c_enemies')]:
    p=os.path.join(J,k,'out.png')
    if os.path.exists(p): im=Image.open(p).convert('RGB'); im.thumbnail((1280,1280)); im.save(os.path.join(OUT,n+'.jpg'),quality=80); man[n]={'w':im.width,'h':im.height,'jpg':1}
open(os.path.join(R,'game','js','manifest.js'),'w').write("'use strict';\nHP.manifest="+json.dumps(man)+";\n")
print(len(man),'sprites')
