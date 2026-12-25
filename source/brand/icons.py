# Makes every icon file from one drawing: Android vector icons, web icons, opening-screen lettering.
import re,subprocess,os
from draw import *
STAGE,GOLD='#4d1861','#ffc247'; HUE=['#86bfff','#48dccb','#ffdc52','#ffa24d','#ff7373']; TOP=os.path.dirname(HERE); R=f'{TOP}/android/res'; W=f'{TOP}/web'
for d in ('drawable','mipmap-anydpi-v26'): os.makedirs(f'{R}/{d}',exist_ok=True)
os.makedirs(f'{W}/icons',exist_ok=True)
def rrect(x,y,w,h,r): return f'M{x+r} {y}h{w-2*r}a{r} {r} 0 0 1 {r} {r}v{h-2*r}a{r} {r} 0 0 1 -{r} {r}h-{w-2*r}a{r} {r} 0 0 1 -{r} -{r}v-{h-2*r}a{r} {r} 0 0 1 {r} -{r}z'
def head(cx,cy,rx,ry,deg):
    import math; a=math.radians(deg); dx,dy=rx*math.cos(a),rx*math.sin(a)
    return f'M{cx-dx:.2f} {cy-dy:.2f}A{rx} {ry} {deg} 1 1 {cx+dx:.2f} {cy+dy:.2f}A{rx} {ry} {deg} 1 1 {cx-dx:.2f} {cy-dy:.2f}z'
S0,GAP=45.2,4.4                                             # five staff lines are the crossbar of the H
LINES=[f'M39 {S0+i*GAP:.2f}C49 {S0+i*GAP-2.4:.2f} 59 {S0+i*GAP+2.4:.2f} 69 {S0+i*GAP:.2f}' for i in range(5)]
PIL=[rrect(30.5,30.5,9,47,2.4),rrect(68.5,30.5,9,47,2.4)]
NOTE=[rrect(59.6,37,3,21,1.5),head(55,58.2,8,5.9,-22)]
def svg(view='18 18 72 72',bg=True,clip='',lines=1,note=GOLD,fg='#fff'):
    b=(f'<rect width="108" height="108" fill="{STAGE}"/>' if bg else '')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}">{clip}'+b+''.join(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="2.1" stroke-linecap="round" stroke-opacity="{lines}"/>' for d,c in zip(LINES,HUE))+''.join(f'<path d="{d}" fill="{fg}"/>' for d in PIL)+''.join(f'<path d="{d}" fill="{note}"/>' for d in NOTE)+('</g>' if clip else '')+'</svg>'
def png(s,size,out): open('/tmp/i.svg','w').write(s); subprocess.run(['rsvg-convert','-w',str(size),'-h',str(size),'/tmp/i.svg','-o',out],check=True)
rounded=svg(clip='<clipPath id="c"><rect x="18" y="18" width="72" height="72" rx="16.5"/></clipPath><g clip-path="url(#c)">')
open(f'{W}/icons/icon.svg','w').write(rounded)
for n in (192,512): png(rounded,n,f'{W}/icons/icon-{n}.png')
png(svg(view='9 9 90 90'),512,f'{W}/icons/maskable-512.png'); png(svg(view='15 15 78 78'),180,f'{W}/icons/apple-touch-icon.png'); png(rounded,48,f'{W}/icons/favicon-48.png')
# ---- Android vector drawables
def vec(paths,w,h,vw,vh): return f'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="{w}dp" android:height="{h}dp" android:viewportWidth="{vw}" android:viewportHeight="{vh}">\n'+''.join('  <path '+' '.join(f'android:{k}="{v}"' for k,v in p.items())+'/>\n' for p in paths)+'</vector>\n'
def icon(note,fg='#FFFFFFFF',la='1',hue=1): return [dict(pathData=d,strokeColor='#FF'+c[1:].upper() if hue else fg,strokeAlpha=la,strokeWidth='2.1',strokeLineCap='round') for d,c in zip(LINES,HUE)]+[dict(pathData=d,fillColor=fg) for d in PIL]+[dict(pathData=d,fillColor=note) for d in NOTE]
w=lambda f,s: open(f'{R}/{f}','w',encoding='utf8').write(s if s.startswith('<?xml') else '<?xml version="1.0" encoding="utf-8"?>\n'+s)
w('drawable/ic_fg.xml',vec(icon('#FFFFC247'),108,108,108,108)); w('drawable/ic_mono.xml',vec(icon('#FFFFFFFF',la='0.5',hue=0),108,108,108,108))
ad='<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@color/stage"/>\n  <foreground android:drawable="@drawable/ic_fg"/>\n  <monochrome android:drawable="@drawable/ic_mono"/>\n</adaptive-icon>\n'
w('mipmap-anydpi-v26/ic_launcher.xml',ad); w('mipmap-anydpi-v26/ic_launcher_round.xml',ad)
t1,_=text('Himno',24,100,34,800,'middle'); t2,_=text('SDA Hymnal by JC',15,100,60,600,'middle')
w('drawable/brand.xml',vec([dict(pathData=t1,fillColor='#FFFFFFFF'),dict(pathData=t2,fillColor='#FFF3DCF7')],200,80,200,80))
n1,_=text('Himno',34,120,150,800,'middle'); n2,_=text('SDA Hymnal by JC',17,120,178,600,'middle')
grp='<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="240dp" android:height="220dp" android:viewportWidth="240" android:viewportHeight="220">\n  <group android:translateX="39" android:translateY="-21" android:scaleX="1.5" android:scaleY="1.5">\n'+''.join('    <path '+' '.join(f'android:{k}="{v}"' for k,v in p.items())+'/>\n' for p in icon('#FFFFC247'))+'  </group>\n'+''.join(f'  <path android:pathData="{d}" android:fillColor="{c}"/>\n' for d,c in((n1,'#FFFFFFFF'),(n2,'#FFFFFFFF')))+'</vector>\n'
w('drawable/opening.xml',grp); w('drawable/start.xml','<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n  <item android:drawable="@color/stage"/>\n  <item android:drawable="@drawable/opening" android:gravity="center"/>\n</layer-list>\n')
# ---- iPhone and iPad: icon, opening picture and the stage color
import json
I=f'{TOP}/ios/Himno/Assets.xcassets'; info={'author':'xcode','version':1}
def js(p,d): os.makedirs(os.path.dirname(p),exist_ok=True); json.dump({**d,'info':info},open(p,'w'),indent=1)
js(f'{I}/Contents.json',{}); js(f'{I}/AppIcon.appiconset/Contents.json',{'images':[{'idiom':'universal','platform':'ios','size':'1024x1024','filename':'icon.png'}]})
png(svg(view='15 15 78 78'),1024,f'{I}/AppIcon.appiconset/icon.png'); subprocess.run(['convert',f'{I}/AppIcon.appiconset/icon.png','-background',STAGE,'-alpha','remove','-alpha','off',f'PNG24:{I}/AppIcon.appiconset/icon.png'],check=True)
js(f'{I}/Stage.colorset/Contents.json',{'colors':[{'idiom':'universal','color':{'color-space':'srgb','components':{'red':'0x4D','green':'0x18','blue':'0x61','alpha':'1.000'}}}]})
op=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 220"><g transform="translate(39 -21) scale(1.5)">'+svg(bg=False).split('>',1)[1].rsplit('</svg>',1)[0]+f'</g><path d="{n1}" fill="#fff"/><path d="{n2}" fill="#fff"/></svg>'
js(f'{I}/Opening.imageset/Contents.json',{'images':[{'idiom':'universal','scale':f'{k}x','filename':f'opening{k}.png'} for k in(1,2,3)]})
for k in(1,2,3): open('/tmp/o.svg','w').write(op); subprocess.run(['rsvg-convert','-w',str(240*k),'-h',str(220*k),'/tmp/o.svg','-o',f'{I}/Opening.imageset/opening{k}.png'],check=True)
