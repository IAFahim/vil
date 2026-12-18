"""Original matt, weathered West Tidal material atlas; no photo pixels."""
from pathlib import Path
from PIL import Image
import numpy as np,sys,math
O=Path(sys.argv[1]);O.mkdir(parents=True,exist_ok=True)
N=120;P=128;G=4
y,x=np.mgrid[:N,:N];u=x/(N-1);v=y/(N-1)
R=np.random.default_rng(194293)
def noise(w,h=None):
 h=w if h is None else h
 return (np.asarray(Image.fromarray(R.integers(0,256,(h,w),dtype=np.uint8)).resize((N,N),Image.Resampling.BICUBIC)).astype(float)-127.5)/128
def tiled(w,h=None):
 h=w if h is None else h;P=R.uniform(-1,1,(h,w))
 X,Y=u*w,v*h;A=np.floor(X).astype(int);B=np.floor(Y).astype(int);f=X-A;g=Y-B
 f=f*f*(3-2*f);g=g*g*(3-2*g)
 return ((P[B%h,A%w]*(1-f)+P[B%h,(A+1)%w]*f)*(1-g)+(P[(B+1)%h,A%w]*(1-f)+P[(B+1)%h,(A+1)%w]*f)*g)
def clip(n):return np.clip(n,0,1)
def mix(a,b,t):return a*(1-t[...,None])+np.asarray(b)*t[...,None]
items=['silt','earth','brick','mortar','bamboo','woven','timber','bleached','lime','blue','rust','tin','reed','cloth','jute','leaf']
base=[(140,122,90),(145,126,91),(145,83,60),(157,149,125),(157,136,87),(155,121,73),(118,89,58),(132,119,91),(201,181,139),(72,109,106),(133,75,51),(145,148,137),(110,106,62),(184,158,119),(160,127,73),(92,121,60)]
A=[np.zeros((P*4,P*4,3),dtype=np.uint8)for i in range(3)]
for i,k in enumerate(items):
 a=noise(6,7);b=noise(14,22);c=noise(41,47);d=R.normal(0,1,(N,N));m=noise(96,97);grain=noise(60,10)
 col=np.array(base[i])[None,None,:]+(7*a+6*b+4*c+3*d)[...,None];rough=a*0+.86;metal=a*0;h=.065*c+.023*d
 if i==0:
  a=tiled(6,7);b=tiled(16,15);c=tiled(52,46);g=tiled(91,93);stone=clip((.37*g+.43*c-.40)*2.3)
  col=np.array(base[i])[None,None,:]+(6*a+9*b+12*c+9*g-12*stone)[...,None]
  h=.081*c+.15*g+.096*stone
 elif i in (1,3):
  stone=clip((.32*d+.40*c+.40*m-.5)*2.3);damp=clip((a*.66+.27*b+.32*v-.24)*1.1)
  col+=(12*a+8*b+5*m-14*stone)[...,None];col=mix(col,(97,94,53)if i==1 else (96,99,72),damp*.68)
  h=.13*m+.19*stone+.10*b
 elif i==2:
  # Six staggered rows follow the wall vertically; between-row joints stay in the UV tile.
  t=np.floor(v*7);du=(u*4+.5*(t%2))%1;dv=(v*7)%1
  face=clip(np.minimum.reduce([du,1-du,.62*dv,.62*(1-dv)])*24-.20)
  col+=(np.sin((u+t)*67)*8+12*a+5*d)[...,None]
  col=mix(np.broadcast_to([152,134,102],col.shape),col,face)
  col=mix(col,(89,94,54),clip((a*.6+.46*v-.27))*.53)
  h=.29*face+.08*m+.11*b
 elif i in (4,6,7,12,14):
  twist=(.20*a+.04*np.cos(v*12)+b*.021)
  lines=np.cos((u*(37 if i==4 else 51)+twist)*math.tau)
  fibers=clip((grain-.09)*.86)
  col+=(14*grain+8*lines-17*fibers+5*d)[...,None]
  if i in (4,12):
   ties=np.exp(-((v-.32)/.020)**2)+np.exp(-((v-.79)/.017)**2)
   col+=(-24*ties)[...,None];h+=.18*ties
  if i==7:col=mix(col,(174,144,100),clip(.45*grain+.42*b-.21))
  h+=.11*lines+.13*fibers
 elif i==5:
  p=u*16.8+v*14.4+ .08*b;q=u*16.8-v*14.4
  up=(p%1);dn=(q%1)
  twill=((np.floor(p)+np.floor(q))%4)<2
  hh=np.where(twill,np.sin(np.pi*up),np.sin(np.pi*dn))
  thread=np.sin((p*10+q*8)*math.tau)
  col+=(18*(hh-.61)+5*thread*.55+9*b+4*grain)[...,None]
  h=.37*hh+.048*thread+.035*d
 elif i==8:
  peel=clip((.39*a+.18*b+.43*v-.46)*2.2)
  dark=clip((v-.65)*2.65+.32*a)
  col=mix(col,(147,128,93),peel*.73)
  col=mix(col,(125,111,75),dark*.53);h+=.073*m+.11*peel
 elif i in (9,10,11):
  grit=np.sin((u*31+.08*b)*math.tau)*2.6
  rust=clip((.52*a+.39*b+.15*c+.55*(v-.53)-.20)*1.75)
  drain=clip((grain+.47*a-.5)*1.1)*(v+.2)*.68
  col+=(12*a+7*b+5*d+grit-23*drain)[...,None]
  col=mix(col,(104,63,39)if i==10 else (130,86,50),rust*(.64 if i==9 else .78))
  rough=(.72 if i==9 else .43)+.32*rust+.08*b;metal=(.31 if i==9 else .58)-.39*rust
  h=.09*m+.12*rust+.035*grit
 elif i==13:
  stripes=clip((np.sin(u*27)*2+.09)>.62)
  col=mix(col,(127,58,44),stripes*.53)+(2.9*np.sin(u*330+v*258))[...,None]
  rough=a*0+.97;h=.040*np.cos(u*377)+.04*np.sin(v*379)
 elif i==15:
  mid=np.exp(-((u-.5)/.018)**2);ch=np.cos((v*13+np.abs(u-.5)*1.4)*math.tau)
  col+=(7*a+8*ch+14*mid+5*b)[...,None];h=.08*ch+.08*mid
 dx=np.gradient(h,axis=1);dy=np.gradient(h,axis=0)
 if i==0:
  dx[:,0]=dx[:,-1]=(h[:,1]-h[:,-2])*.5
  dy[0,:]=dy[-1,:]=(h[1,:]-h[-2,:])*.5
 nm=np.stack((-1.31*dx,1.31*dy,np.ones_like(dx)),axis=2);nm/=np.sqrt(np.sum(nm*nm,axis=2,keepdims=True))
 channels=[col,np.stack([np.ones_like(u)*255,clip(rough)*255,clip(metal)*255],axis=2),(nm+.999999)*127.5]
 iy=i//4*128;ix=i%4*128
 for a,cs in zip(A,channels):a[iy:iy+128,ix:ix+128]=np.pad(np.uint8(np.clip(cs,0,255)),((4,4),(4,4),(0,0)),mode='edge')
for k,a,n in zip(('color','orm','normal'),A,(224,160,192)):
 Image.fromarray(a).quantize(colors=n,dither=Image.Dither.NONE).save(O/(k+'.png'),optimize=True)
