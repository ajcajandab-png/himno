# Draws the Himno icon and lettering as vector shapes (needs fonttools and brotli).
import subprocess,sys,os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
HERE=os.path.dirname(os.path.abspath(__file__)); SRC=f'{HERE}/../web/fonts/latin.woff2'
for w in (600,800):
    p=f'{HERE}/ahn{w}.ttf'
    if not os.path.exists(p): f=instantiateVariableFont(TTFont(SRC),{'wght':w}); f.flavor=None; f.save(p)
def text(s,size,x,y,w=800,anchor='start',track=0):
    F=TTFont(f'{HERE}/ahn{w}.ttf'); gs=F.getGlyphSet(); cm=F.getBestCmap(); k=size/F['head'].unitsPerEm; t=0; adv=[]
    for c in s: g=cm[ord(c)]; adv.append((g,t)); t+=gs[g].width*k+track
    t-=track; x0=x-(t/2 if anchor=='middle' else t if anchor=='end' else 0); p=SVGPathPen(gs,lambda v:f"{v:.2f}".rstrip('0').rstrip('.'))
    for g,a in adv: gs[g].draw(TransformPen(p,(k,0,0,-k,x0+a,y)))
    return p.getCommands(),t
def strings(y0,gap,x0,x1,amp,n=5,w=1.8,c='#fff',op=1):
    return ''.join(f'<path d="M{x0} {y0+i*gap:.2f} C{x0+(x1-x0)*.33:.1f} {y0+i*gap-amp:.2f} {x0+(x1-x0)*.66:.1f} {y0+i*gap+amp:.2f} {x1} {y0+i*gap:.2f}" fill="none" stroke="{c}" stroke-opacity="{op}" stroke-width="{w}" stroke-linecap="round"/>' for i in range(n))
