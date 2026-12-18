"""Create original tea counter albedo, microgeometry and rough-metal maps from designed swatches."""
from pathlib import Path
import sys, math
import numpy as np
from PIL import Image, ImageFilter
O=Path(sys.argv[1]);O.mkdir(parents=True,exist_ok=True)
R=np.random.default_rng(619637);N=120;D=4;P=N+2*D
Y,X=np.mgrid[:N,:N];u=X/(N-1);v=Y/(N-1)
atlas=[np.zeros((P*4,P*4,3),dtype=np.uint8)for i in range(3)]
names=['wood-gray','wood-brown','wood-old','split-bamboo','fiber-bamboo','brick','grout','burner','kettle-steel','tin','banana-gold','banana-green','plant-stalk','brass','tea','paint']
palette=[(98,82,64),(124,90,59),(86,67,50),(156,120,72),(132,102,57),(137,85,62),(127,121,94),(72,69,59),(153,154,143),(145,144,133),(177,151,48),(161,150,62),(104,78,49),(139,114,59),(148,99,64),(62,90,75)]
def noise(k,l=None):
 l=k if l is None else l
 return (np.asarray(Image.fromarray(R.integers(0,256,(l,k),dtype=np.uint8)).resize((N,N),Image.Resampling.BICUBIC)).astype(float)-128)/128
def inline(x):return np.clip(x,0,1)
def mix(a,b,t):return a*(1-t[...,None])+np.array(b)*t[...,None]
for i,kind in enumerate(names):
 broad=noise(6,8);median=noise(26,29);r=R.normal(0,1,(N,N));grain=noise(76,11);line=noise(10,96)
 c=np.broadcast_to(palette[i],(N,N,3)).astype(float).copy();h=.06*median+.025*r
 rough=np.zeros_like(u)+.84;metal=np.zeros_like(u)
 if i<=2:
  # Field orientation runs lengthwise; abrasive end grain, dark fissures and a small eye in each plank.
  bend=.12*broad+.09*np.sin(v*math.tau*.8+i)+.015*median
  kx=.19+.28*i;ky=.46+.12*np.sin(i*1.65)
  knot=np.exp(-((u-kx)/.21)**2-((v-ky)/.12)**2)
  bend+=.12*knot*np.sin((u-kx)*22)
  g1=np.cos((u*38+bend*7)*math.tau);g2=np.sin((u*63+.4*bend*5)*math.tau)
  seam=inline((g1-.55)*2)*(.42+.57*inline(grain+.45))
  splits=inline((grain-.31)*1.9)*inline((v-.31-.2*np.cos(u*9+i))*2.6+.17)
  stain=inline(.41*broad+.23*median+.21*(1-v)-.23)
  c+=((.22+.45*(i==1))*12*broad+9*grain+5*g2+9*median+4*r-26*seam-31*splits-32*knot)[...,None]
  c=mix(c,(102,81,55),stain);h=.19*g1+.165*grain-.45*seam-.50*splits-.31*knot
  rough=.86+.10*stain+.05*median
 elif i in (3,4):
  fiber=noise(40,7);ridge=np.cos((u*31+.17*broad)*math.tau)
  narrow=inline((ridge-.65)*2.1)
  heat=inline(.46*np.sin(v*11+2.2*broad)+.35*median-.20)
  c+=(12*fiber+5*line+3*r-13*narrow)[...,None]
  c=mix(c,(126,86,45),heat*.63)
  if i==4:
   node=np.exp(-((v-.29)/.018)**2)+np.exp(-((v-.73)/.021)**2)
   c+=(-27*node)[...,None];h=.15*narrow+.22*node+.11*fiber
  else:
   c+=(11*(.5-np.abs(u-.5)))[...,None];h=.14*ridge+.12*fiber
  rough=.85+.06*median
 elif i in (5,6):
  pit=noise(91,96);moss=inline((broad+.38*median)*.71-.18)
  c+=(18*broad+8*median+6*r+7*pit)[...,None]
  c=mix(c,(76,83,48)if i==5 else(95,102,73),(.55 if i==5 else .28)*moss)
  h=.24*pit+.12*r+.15*median;rough=.93+.06*median
 elif i==7:
  rust=inline((.53*broad+.30*median)*(1+.22*v)-.15)
  c+=(13*median+14*line+6*r)[...,None]
  c=mix(c,(117,71,38),rust*.68);metal=.39-.25*rust;rough=.57+.30*rust;h=.16*line+.12*r+.14*median
 elif i in (8,9,13):
  # Fine spun marks and handle dings; never paint a directional shadow into the steel.
  brushed=np.sin((v*86+.15*broad+.09*median)*math.tau)
  scorched=inline(.54*(v-.45)+.25*broad+.15*median-.20)
  soot=(inline((v-.52+.11*broad+.04*median)/.46)**1.5)*(.72+.28*inline(.55+.55*broad+.36*np.sin(u*math.tau*2.1))) if i==8 else np.zeros_like(v)
  scratches=inline((line-.52)*3.2)*inline(.43+.85*median)
  c+=(3.7*brushed+7*median+6*broad+12*scratches+2.5*r)[...,None]
  c=mix(c,(85,75,61),scorched*(.73 if i==8 else .47))
  c=mix(c,(58,48,37),soot*.94)
  metal=(.69 if i==8 else .56 if i==9 else .52)-.31*scorched-.40*soot
  rough=(.36 if i==8 else .46 if i==9 else .49)+.40*scorched+.34*soot+.07*median
  h=.07*brushed+.14*scratches+.055*median
 elif i in (10,11):
  # Uneven ripeness, lengthwise ridges and freckles near the tip.
  ridge=np.cos((u*5+.07*median)*math.tau);mottled=inline((median+.23*broad)*.52)
  freckles=inline((.41*r+.29*median+.26*broad-.57)*1.7)
  ends=inline((np.abs(v-.58)-.34)*3.6+.15*broad)
  c+=(12*broad+4*r+8*ridge)[...,None]
  c=mix(c,(122,122,46) if i==10 else (109,128,56),mottled*.78)
  c=mix(c,(93,64,40),inline(.79*ends+.63*freckles))
  h=.08*ridge+.16*freckles+.035*r;rough=.61+.15*v+.11*median
 elif i==12:
  c+=(16*grain+9*median+4*r)[...,None];c=mix(c,(109,120,55),inline(1-v-.23+.20*broad)*.57)
  h=.21*grain+.05*median;rough=.82+.08*median
 elif i==14:
  rings=np.exp(-((np.abs(u-.5)-.30)/.018)**2)
  c+=(7*broad+4*median+2*r+10*rings)[...,None];h=0.*u;rough=.32+.16*median
 elif i==15:
  peel=inline(.50*broad+.25*median+.27*grain-.20)
  c=mix(c,(129,108,79),peel*.81);c+=(11*grain+3*r)[...,None];h=.18*grain+.32*peel;rough=.83+.05*median
 dx=np.gradient(h,axis=1);dy=np.gradient(h,axis=0);nm=np.stack((-1.18*dx,1.18*dy,np.ones_like(u)),axis=-1)
 nm/=np.sqrt(np.sum(nm**2,axis=2,keepdims=True))
 values=[c,np.stack([np.ones_like(u)*255,inline(rough)*255,inline(metal)*255],axis=2),(nm*.5+.5)*255]
 gy=i//4*P;gx=i%4*P
 for dst,value in zip(atlas,values):dst[gy:gy+P,gx:gx+P]=np.pad(np.uint8(np.clip(value,0,255)),((D,D),(D,D),(0,0)),mode='edge')
for key,a in zip(['color','orm','normal'],atlas):Image.fromarray(a).quantize(colors={'color':208,'orm':144,'normal':176}[key],dither=Image.Dither.NONE).save(O/(key+'.png'),optimize=True)
# Tumbler material: alpha differences indicate optical path length at the rim, wall and foot.
# This is a core glTF tint/coverage approximation, not a transmission render pass.
thick=.66*np.exp(-((v-.141)/.024)**2)+.91*np.exp(-((v-.922)/.020)**2)+.50*np.exp(-((v-.953)/.013)**2)
band=.042+.275*thick+.011*np.cos(u*math.tau*10)*np.exp(-((v-.61)/.33)**2)
glints=.093*np.exp(-((u-.180)/.014)**2)+.064*np.exp(-((u-.642)/.022)**2)
A=inline(band+glints)
shade=42*inline(thick)+25*glints+.7*R.normal(size=u.shape)
rgb=np.array([201,208,204])+shade[...,None]
glass=Image.fromarray(np.uint8(np.clip(np.concatenate((rgb,(A*255)[...,None]),axis=2),0,255)),mode='RGBA')
glass.quantize(colors=120,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(O/'glass.png',optimize=True)
