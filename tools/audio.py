"""Trim/normalise raw audio into game/assets/audio and write audio_manifest.js"""
import os, subprocess, re, json, glob
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); RAW=os.path.join(R,'audio_raw'); OUT=os.path.join(R,'game','assets','audio'); os.makedirs(OUT,exist_ok=True)
MAX={'step':.35,'door':.9,'impact':.55,'shell':.9,'whoosh':.5,'hit_armor':.5,'shot_sup':.45,'shot':.7,'shot_smg':.35,'shot_shotgun':1.2,'shot_rifle':.6,'glass':1.0,'bodyfall':1.0,'punch':.5,'takedown':2.0,'reload':1.0,'rope':1.0,'alarm':1.0,'bark':1.0,'focus':2.2,'hit':.4,'vo_brief':8.0,'explosion':3.0,'flashbang':3.0,'power_down':2.6}
man={}
for f in sorted(glob.glob(os.path.join(RAW,'*.mp3'))):
    n=os.path.splitext(os.path.basename(f))[0]; base=re.sub(r'_\d+$','',n)
    music=base.startswith('mus_') or base.startswith('amb_')
    if music: af='loudnorm=I=-18:TP=-2'; br='128k'; ch='2'
    else:
        mx=MAX.get(base, 3.0 if base.startswith('vo_') else 1.5)
        pre='silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.01'
        if base.startswith('vo_'): pre+=',areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,areverse,highpass=f=300,lowpass=f=3400,acompressor'  # radio voice
        p=subprocess.run(['ffmpeg','-v','info','-i',f,'-af',pre+',volumedetect','-f','null','-'],capture_output=True,text=True)
        m=re.search(r'max_volume: (-?[\d.]+) dB',p.stderr); gain=min(18,-1.5-float(m.group(1))) if m else 0
        af=f'{pre},atrim=0:{mx},afade=t=out:st={mx*0.6:.2f}:d={mx*0.4:.2f},volume={gain:.1f}dB'; br='96k'; ch='1'
    o=os.path.join(OUT,n+'.mp3'); subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-af',af,'-ac',ch,'-b:a',br,o],check=True)
    man.setdefault(base,[]).append(n+'.mp3')
open(os.path.join(R,'game','js','audio_manifest.js'),'w').write("'use strict';\nwindow.HP=window.HP||{};HP.audioFiles="+json.dumps(man)+";\n")
print(man)
