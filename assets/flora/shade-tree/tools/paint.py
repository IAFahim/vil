"""Paint four original close-range mango leaf shoots, plus bark. No external pixels."""
import math,sys,random
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
N=224;S=2;pad=5;stride=N+2*pad
atlas=Image.new('RGBA',(stride*2,stride*2),(66,91,48,0))
rng=np.random.default_rng(16470)
for k in range(4):
    R=random.Random(2299+109*k);p=Image.new('RGBA',(N*S,N*S));d=ImageDraw.Draw(p)
    def xy(point):return tuple(round(a*N*S)for a in point)
    def line(ps,fill,w):d.line([xy(i)for i in ps],fill=fill,width=max(1,round(w*N*S)))
    def grow(a,b,t):return np.array(a)*(1-t)+np.array(b)*t
    def leaf(a,theta,length,width,col):
        f=np.array((math.cos(theta),math.sin(theta)));lat=np.array((-f[1],f[0]));a=np.array(a);sw=R.uniform(-.19,.18)*length
        def mid(t):return a+f*length*t+lat*sw*t*t
        def w(t):return width*max(math.sin(math.pi*(t**.91)),0)**.76*(1.1-.2*t)
        tt=np.linspace(0,1,11);le=[mid(t)+lat*w(t)for t in tt];ri=[mid(t)-lat*w(t)for t in tt]
        c=np.array(col);base=tuple(np.uint8(np.clip(c,0,255)))+(255,)
        d.polygon([xy(v)for v in le+ri[::-1]],fill=base)
        ll=[mid(t)for t in tt]
        d.polygon([xy(v)for v in ll+ri[::-1]],fill=tuple(np.uint8(np.clip(c+[3,4,0],0,255)))+(255,))
        line([mid(t)for t in (.0,.32,.56,.80,.92)],tuple(np.uint8(np.clip(c+[18,16,4],0,255)))+(255,),.0026)
        for t in (.27,.43,.59,.74):
            for side in (-1,1):
                line([mid(t),mid(t+.065)+side*lat*w(t+.065)*.70],tuple(np.uint8(np.clip(c+[6,8,0],0,255)))+(244,),.0015)
    def shoot(a,b,width,side,n):
        a,b=np.array(a),np.array(b);along=b-a;th=math.atan2(along[1],along[0])
        bend=np.array([-along[1],along[0]])*.11*side
        def at(t):return grow(a,b,t)+bend*(t*(1-t))
        for t in np.linspace(0,1,12)[:-1]:line([at(t),at(t+1/11)],(92,103,49,255),(1-.68*t)*.009)
        seq=[]
        for j in range(n):
            t=.08+.83*j/(n-1)+R.uniform(-.016,.016)
            for s in [side,-side]:
                az=th+s*R.uniform(.74,1.26);L=width*(.75+.23*math.sin(math.pi*t)+R.uniform(-.08,.1));ww=L*R.uniform(.125,.16)
                light=R.uniform(-12,16)
                if k==0:col=(64+light,95+light,50+light*.40)
                elif k==1:col=(81+light,110+light,58+light*.50)
                elif k==2:col=(94+light,118+light,55+light*.43)
                else:col=(74+light,98+light,50+light*.52)
                if k==3 and j>n-3 and s==-1:col=(145+light,113+light,70+light*.36)
                seq.append((at(t+R.uniform(-.02,.02)),az,L,ww,col))
        for spec in seq:leaf(*spec)
        leaf(at(.88),th+.15*side,width*.68,width*.068,(101,132,60))
    root=(.46,.97)
    shoot((.45,.90),(.22,.59),.246,-1,5);shoot((.47,.84),(.77,.54),.245,1,5)
    shoot((.45,.79),(.25,.30),.273,-1,6);shoot((.49,.72),(.76,.31),.270,1,6)
    shoot(root,(.52,.185),.307,1,8)
    a=np.asarray(p).copy().astype(float);grain=rng.normal(0,1.9,a.shape[:2])[...,None];a[:,:,:3]=np.clip(a[:,:,:3]+grain,0,255)
    p=Image.fromarray(np.uint8(a),'RGBA').resize((N,N),Image.Resampling.LANCZOS)
    atlas.paste(p,(k%2*stride+pad,k//2*stride+pad))
# Transparent texels keep plausible RGB to avoid a black fringe when minified.
a=np.array(atlas);low=a[:,:,3]<8;a[low,:3]=np.array([74,99,49],dtype=np.uint8);atlas=Image.fromarray(a,'RGBA')
atlas.save(out/'mango-sprays.png',optimize=True)
K=144;yy,xx=np.mgrid[:K,:K];A=np.array(Image.fromarray(rng.integers(0,256,(7,18),dtype=np.uint8)).resize((K,K),Image.Resampling.BICUBIC)).astype(float)/127-1
B=np.array(Image.fromarray(rng.integers(0,256,(39,27),dtype=np.uint8)).resize((K,K),Image.Resampling.BICUBIC)).astype(float)/127-1
v=12*A+6*B+3*rng.normal(size=(K,K));crack=np.maximum(0,np.sin((xx/K*27+.27*A+.15*B)*math.tau)-.54)*22
rgb=np.array([91,83,65])+v[...,None]-crack[...,None];lichen=np.clip((B+.5*A-.75)*.43,0,.35)[...,None];rgb=rgb*(1-lichen)+np.array([135,139,115])*lichen
Image.fromarray(np.uint8(np.clip(rgb,0,255))).quantize(80,dither=Image.Dither.NONE).save(out/'mango-bark.png',optimize=True)
