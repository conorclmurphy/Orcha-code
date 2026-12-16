# Builds the knitted background behind the four service cards on the Orcha home page (same idea as the Wedding Day 2 one):
# a lime stitch pattern, knitted Orcha "O" logos pointing every way, and a slow wave. Writes the CSS into home-testimonials.html
# between the "knit:start" and "knit:end" marks.  Usage: python3 tools/build-knit-background.py [seed] [how many logos] [logo png]
import re, base64, io, random, math, sys
from PIL import Image, ImageChops
REPO='/home/claude/Orcha-code/'
CW,CH=8,7            # one stitch, in px (desktop)
NC,NR=104,96         # stitches per tile
TW,TH=NC*CW,NR*CH    # tile in px
src=sys.argv[3] if len(sys.argv)>3 else '/home/claude/ot/wm0.png'
logo=Image.open(src).convert('RGBA').split()[3]
logo=logo.crop(logo.point(lambda v:255 if v>128 else 0).getbbox())
random.seed(int(sys.argv[1]) if len(sys.argv)>1 else 7)
N=int(sys.argv[2]) if len(sys.argv)>2 else 9
HMIN,HMAX,GAP=float(sys.argv[4]) if len(sys.argv)>4 else 150,float(sys.argv[5]) if len(sys.argv)>5 else 180,float(sys.argv[6]) if len(sys.argv)>6 else 215
canvas=Image.new('L',(TW,TH),0)
pts=[]; tries=0
while len(pts)<N and tries<6000:
    tries+=1
    x=random.uniform(0,TW); y=random.uniform(0,TH)
    if all(math.hypot(min(abs(x-px),TW-abs(x-px)),min(abs(y-py),TH-abs(y-py)))>=GAP for (px,py) in pts): pts.append((x,y))
for (x,y) in pts:
    h=random.uniform(HMIN,HMAX); w=logo.size[0]*h/logo.size[1]
    t=logo.resize((round(w),round(h)),Image.LANCZOS).rotate(random.uniform(0,360),expand=True,resample=Image.BICUBIC)
    for ox in (-TW,0,TW):
        for oy in (-TH,0,TH):
            X=round(x-t.size[0]/2)+ox; Y=round(y-t.size[1]/2)+oy
            if X>TW or Y>TH or X+t.size[0]<0 or Y+t.size[1]<0: continue
            layer=Image.new('L',(TW,TH),0); layer.paste(t,(X,Y)); canvas=ImageChops.lighter(canvas,layer)
cells=canvas.resize((NC,NR),Image.BOX).point(lambda v:255 if v>=96 else 0)
big=cells.resize((NC*4,NR*4),Image.NEAREST)
pal=Image.new('P',big.size); pal.putpalette([255,255,255,255,255,255]); pal.putdata([1 if v else 0 for v in big.getdata()])
buf=io.BytesIO(); pal.save(buf,'PNG',transparency=0); b64=base64.b64encode(buf.getvalue()).decode()
print('logos',len(pts),'mask png',len(buf.getvalue()), file=sys.stderr)
def enc(x): return 'url("data:image/svg+xml,' + x.replace('#','%23').replace('<','%3C').replace('>','%3E').replace('"',"'") + '")'
def stitch(c1,c2):
    lobe='M.35 1.5Q.3 .1 1.9 .25 3.45 .7 3.85 3.4L3.95 7Q1.7 5.8 .7 3.4Z'
    return enc(f'<svg xmlns="http://www.w3.org/2000/svg" width="{CW}" height="{CH}" viewBox="0 0 {CW} {CH}"><defs><linearGradient id="a" x1="0" x2="1"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient><linearGradient id="b" x1="1" x2="0"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient></defs><path fill="url(#a)" d="{lobe}"/><path fill="url(#b)" transform="matrix(-1 0 0 1 {CW} 0)" d="{lobe}"/></svg>')
sel='section.page-section.orcha-knit>.section-border>.section-background'
BASE=stitch('#a3b244','#74812c'); LOGO=stitch('#ebfc72','#b4c44c')
V='7,12,7'
css=(
'/* knit:start (made by tools/build-knit-background.py) - the knitted background behind the four service cards */\n'
f'{sel}{{overflow:hidden!important;background-color:rgb({V})!important;background-image:{BASE};background-size:{CW}px {CH}px;background-position:0 0}}\n'
f'{sel}::before{{content:"";position:absolute;top:0;bottom:0;left:0;width:300%;background-image:linear-gradient(90deg,rgba({V},.86) 0,rgba({V},.86) 22%,rgba({V},.5) 50%,rgba({V},.86) 78%,rgba({V},.86) 100%);background-size:22.2222% 100%;animation:orchaKnit 26s linear infinite;will-change:transform;pointer-events:none}}\n'
f'{sel}{{--orcha-knit:url(data:image/png;base64,{b64})}}\n'
f'{sel}::after{{content:"";position:absolute;inset:0;opacity:.34;background-image:{LOGO};background-size:{CW}px {CH}px;-webkit-mask-image:var(--orcha-knit);mask-image:var(--orcha-knit);-webkit-mask-size:{TW}px {TH}px;mask-size:{TW}px {TH}px;-webkit-mask-repeat:repeat;mask-repeat:repeat;image-rendering:pixelated;pointer-events:none}}\n'
'@keyframes orchaKnit{from{transform:translate3d(0,0,0)}to{transform:translate3d(-22.2222%,0,0)}}\n'
'@keyframes orchaKnitM{from{transform:translate3d(0,0,0)}to{transform:translate3d(-33.3333%,0,0)}}\n'
f'@media (prefers-reduced-motion:reduce){{{sel}::before{{animation:none}}}}\n'
f'@media (max-width:767px){{{sel},{sel}::after{{background-size:{CW*.75:g}px {CH*.75:g}px}}{sel}::after{{-webkit-mask-size:{TW*.75:g}px {TH*.75:g}px;mask-size:{TW*.75:g}px {TH*.75:g}px}}{sel}::before{{background-size:33.3333% 100%;animation-name:orchaKnitM;animation-duration:20s}}}}\n'
'/* knit:end */\n')
p=REPO+'home-testimonials.html'; s=open(p,encoding='utf-8').read()
if 'knit:start' in s: s=s[:s.index('/* knit:start')]+css+s[s.index('/* knit:end */')+len('/* knit:end */\n'):]
else: i=s.index('</style>'); s=s[:i]+css+s[i:]
open(p,'w',encoding='utf-8').write(s)
page=f'''<!doctype html><meta charset=utf-8><style>body{{margin:0;background:#212e21}}section.page-section{{position:relative;height:460px}}.section-border{{position:absolute;inset:0}}.section-background{{position:absolute;inset:0}}{css}</style>
<section class="page-section orcha-knit"><div class="section-border"><div class="section-background"></div></div><div style="position:relative;display:grid;grid-template-columns:repeat(4,1fr);gap:11px;width:92%;margin:0 auto;padding-top:40px"><i style="height:340px;border-radius:20px;background:#2c3b2c;opacity:.0"></i></div></section>'''
open('/home/claude/st/knit.html','w').write(page)
