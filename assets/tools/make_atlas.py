"""Generate original colour and material maps. Input: no external artwork."""
from pathlib import Path
import sys, numpy as np
from PIL import Image, ImageFilter
N=128; PAD=4; P=N+2*PAD
out=Path(sys.argv[1] if len(sys.argv)>1 else 'build/art'); out.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(238117)
y,x=np.mgrid[:N,:N]; xx=x/N; yy=y/N
a=np.zeros((P*4,P*4,3),np.uint8); b=a.copy(); c=a.copy()
def noise(k):
    return (np.array(Image.fromarray(rng.integers(0,256,size=(k,k),dtype=np.uint8)).resize((N,N),Image.Resampling.BICUBIC)).astype(float)-127)/64
def unit(v): return np.clip(v,0,1)
def blend(C,D,v): return C*(1-v[...,None])+np.asarray(D)*v[...,None]
for k,base in enumerate([(153,151,135),(145,75,56),(117,88,58),(59,105,96),(174,153,92),(161,132,80),(154,150,128),(152,92,65),(195,178,139),(196,180,145),(48,56,53),(127,137,135),(72,111,104),(178,148,95),(163,101,68),(141,137,121)]):
    g=rng.normal(0,1,(N,N)); n=noise(12); low=noise(5); mid=noise(26)
    C=np.broadcast_to(base,(N,N,3)).astype(float).copy()
    h=.025*g+.10*mid; rough=np.zeros_like(xx)+.8; metal=np.zeros_like(xx)
    if k in (0,1):
        zinc=4.8*g+6*n+6*low+6*(np.floor((mid+3)*4)/4)
        corr=np.cos((2*np.pi)*xx*9); h=.64*corr+.04*n+.018*g
        C+=zinc[...,None]
        oxide=unit((low+.65*n+ .45*np.sin(xx*16*np.pi+2.5*n) +2.7*(yy-.62)-.62)*.8)
        C=blend(C,(112,72,43),oxide*(.63 if k==0 else .58))
        C+=(-2*corr)[...,None]; rough=.53+.27*oxide+.05*mid; metal=.72-.65*oxide
    elif k in (2,3,4):
        grain=np.sin((yy*36+low*.47+x/340)*2*np.pi)
        hair=np.sin((yy*81+low*.87+np.sin(xx*7+low)*.27)*2*np.pi)
        body=unit((grain+.8*n+.55*mid-.5)*.42)
        val=10*low+6*n+4*g+3*hair-18*body
        if k==4:
            node=unit(1-np.minimum(abs(xx-.16),abs(xx-.75))/.018)
            val+=-22*node+11*grain*.27; h=.13*grain+.075*body+.34*node
        else: h=.11*grain+.09*body+.035*g
        C+=val[...,None]
        if k==3: C=blend(C,(133,109,75),unit((low+.65*n+.40*g+.8*body-.6)*.55))
        rough=.76+ .07*n
    elif k==5:
        u=(xx*17+yy*10);v=(xx*17-yy*10); warp=(u%1);weft=(v%1)
        hu=np.sin(warp*np.pi)**.5; hv=np.sin(weft*np.pi)**.5
        top=np.mod(np.floor(u)+np.floor(v),2)==0
        weave=np.where(top,hu+.28*hv,hv+.28*hu)
        C+=(35*(weave-.83)+8*n+4*g+4*np.sin((xx+yy)*50))[...,None];h=weave*.50+.025*g
    elif k in (6,8,15):
        C+=(8*n+8*low+6*g+2*mid)[...,None]
        damp=unit((yy-.62)*1.7+.25*low+.2*n-.25)
        C=blend(C, (83,91,58) if k!=8 else (145,123,89),damp*.6)
        pebbles=unit((mid+g*.32-1.5)*.47)
        C+=(-19*pebbles)[...,None];h=.10*g+.12*n-.15*pebbles
    elif k==7:
        row=np.floor(yy*8);u=(xx*4+.5*(row%2))%1;v=(yy*8)%1
        edge=unit(np.minimum.reduce([u,1-u,v*.48,(1-v)*.48])*32- .35)
        C+=(11*low+7*n+7*g+10*np.sin(x//32*5.7+row*18))[...,None]
        C=blend(np.broadcast_to([163,148,118],C.shape),C,edge)
        h=.46*edge+.065*g+.07*n
    elif k==9:
        stripes=(.25+.75*(np.cos(xx*6*np.pi)>.88))+(.45*(np.cos(xx*6*np.pi+1.3)>.96))
        C=blend(C,(142,60,51),unit(stripes*.9-.2)); C+=(6*g+3*n)[...,None]
        h=.045*np.sin(xx*2*np.pi*60)+.04*np.sin(yy*2*np.pi*61);rough=.94+.015*n
    elif k in (10,11,12,13,14):
        C+=(4*g+5*n+6*low+3*mid)[...,None]
        if k==11:
            metal=.8-.08*unit(n); rough=.38+.09*mid
            C+=(5*np.sin(yy*243+low))[...,None];h=.03*g+.04*mid
        elif k==12:
            metal=.24+.03*unit(n);rough=.28+.05*mid
        elif k==13: rough=.31+.04*n
        else: rough=.86+.04*mid
    else: h=.07*g
    C=np.uint8(np.clip(C,0,255)); dx=np.gradient(h,axis=1);dy=np.gradient(h,axis=0)
    normal=np.stack((-1.5*dx,1.5*dy,np.ones_like(xx)),axis=-1)
    normal/=np.sqrt(np.sum(normal**2,axis=-1,keepdims=True)); norm=np.uint8(np.clip(normal*127.5+127.5,0,255))
    orm=np.uint8(np.stack([np.ones_like(xx)*255,unit(rough)*255+xx*0,unit(metal)*255+xx*0],axis=-1))
    iy=k//4;ix=k%4
    for dest, tile in ((a,C),(b,orm),(c,norm)):
        dest[iy*P:(iy+1)*P,ix*P:(ix+1)*P]=np.pad(tile,((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
for key,arr in [('color',a),('orm',b),('normal',c)]:
    # Labelled material swatches have a 4 px gutter around every region.
    # Quantizing each swatch separately protects the small material types.
    for iy in range(4):
        for ix in range(4):
            t=np.s_[iy*P:(iy+1)*P,ix*P:(ix+1)*P]
            arr[t]=np.asarray(Image.fromarray(arr[t]).quantize(colors=40 if key=='color' else 24, dither=Image.Dither.NONE).convert('RGB'))
    Image.fromarray(arr).quantize(colors=256, dither=Image.Dither.NONE).save(out/(key+'.png'),optimize=True)
