"""Original, non-directional botanical surface colours. No external art. python make_texture.py atlas.png"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
rng=np.random.default_rng(928671)
n,pad=96,4;s=n+2*pad
y,x=np.mgrid[0:n,0:n];u=x/(n-1);v=1-y/(n-1)
def noise(w,h):
    src=Image.fromarray(rng.integers(0,256,(h,w),dtype=np.uint8))
    return (np.array(src.resize((n,n),Image.Resampling.BICUBIC)).astype(float)-128)/128
def mix(a,b,t):return np.asarray(a)*(1-t[:,:,None])+np.asarray(b)*t[:,:,None]
def clamp(x):return np.clip(x,0,1)
atlas=np.zeros((s*3,s*3,3),np.uint8)
# Swatches: banana leaf, younger leaf, aging leaf, pseudostem, dry sheath,
# areca trunk, narrow palm blade, reed, fruit/bract.
for k in range(9):
    tiny=noise(88,88);m=noise(21,18);big=noise(5,8)
    if k in (0,1,2):
        base=[(81,120,53),(122,149,65),(119,119,52)][k]
        C=np.broadcast_to(base,(n,n,3)).astype(float)
        across=np.abs(u*2-1)
        vein=np.cos((v*31+.82*across+.69*across**2+.09*m)*np.pi*2)
        primary=np.exp(-((u-.5)/.015)**2)*(1-.35*v)
        side=clamp((vein-.40)*1.42)
        C=C+(big*7+m*4+tiny*2+9*side+2*np.sin(u*11*np.pi))[...,None]
        cooked=clamp((across-.84)*2+.25*big+.15*m-(.25 if k!=2 else -.12))
        C=mix(C, (156,128,65) if k!=2 else (157,115,64),cooked*(.48 if k!=2 else .80))
        C=mix(C,(173,175,88),.62*primary)
    elif k in (3,4,5):
        base={3:(127,140,73),4:(155,129,77),5:(133,134,103)}[k]
        C=np.broadcast_to(base,(n,n,3)).astype(float)
        gro=min(2,k-3); grain=noise(58,3); fib=np.sin((u*(43+gro*7)+.13*big)*np.pi*2)
        C=C+(7*big+5*m+7*grain+3*tiny+4*fib)[...,None]
        if k==3:
            C=mix(C,(171,117,72),clamp(.35*big+.50*(1-v)+.22*grain-.1))
        elif k==5:
            ring=np.exp(-((v-.14)/.027)**2)+np.exp(-((v-.69)/.027)**2)
            C=C+(-24*ring+8*np.exp(-((v-.72)/.014)**2))[...,None]
        else:C=mix(C,(108,82,55),clamp(.32*grain+.26*m+.28*big))
    elif k in (6,7):
        base=(78,115,58) if k==6 else (111,130,65)
        C=np.broadcast_to(base,(n,n,3)).astype(float)
        vein=np.exp(-((u-.5)/.027)**2)
        C=C+(6*big+5*m+2*tiny+3*np.sin(u*37*np.pi)+14*vein)[...,None]
        C=mix(C,(159,152,81),clamp(v*.36+.19*big))
    else:
        C=np.broadcast_to((143,60,73),(n,n,3)).astype(float)+(6*big+5*m+3*tiny+6*np.cos(u*12*np.pi))[...,None]
    tile=np.uint8(np.clip(C,0,255));i,j=k%3,k//3
    atlas[j*s:(j+1)*s,i*s:(i+1)*s]=np.pad(tile,((pad,pad),(pad,pad),(0,0)),mode='edge')
out=Path(sys.argv[1]);out.parent.mkdir(parents=True,exist_ok=True)
Image.fromarray(atlas).quantize(colors=160,dither=Image.Dither.NONE).save(out,optimize=True)
