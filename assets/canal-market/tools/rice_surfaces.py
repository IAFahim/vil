"""Original metric atlas: jute, split cane, grain, worn tin and swept mortar. No photos."""
import numpy as np
from PIL import Image,ImageDraw
from pathlib import Path
import math,random
P=Path(__file__).resolve().parent.parent
def make(dest=P/'rice-corner-atlas.png'):
 r=np.random.default_rng(167);drawrng=random.Random(290);N=512
 y,x=np.mgrid[:N,:N];out=Image.new('RGBA',(1024,1024))
 rng=lambda s:r.normal(0,s,(N,N))
 def layer(rgb,alpha=255):
  rgb=np.uint8(np.clip(rgb,0,255));img=Image.fromarray(rgb,'RGB').convert('RGBA')
  if not isinstance(alpha,int):img.putalpha(Image.fromarray(np.uint8(np.clip(alpha,0,255))))
  return img
 def rgb(base,noise):return np.array(base)[None,None,:]+noise[:,:,None]
 # Real metric board of scoured mortar, with irregular chipped edge, damp pale salt and swept dust.
 U=x/N;V=y/N
 slow=np.sin(.044*x+np.cos(.025*y)*2.1)+.57*np.cos(.046*y+.03*x)+.26*np.sin(.083*x+.058*y)
 dist=np.sqrt(((U-.55)/.53)**2+((V-.59)/.48)**2)
 rub=np.exp(-((V-(.42+.24*U**1.5+.05*np.sin(U*7)))/.13)**2)
 dark=np.exp(-((U-.73)/.20)**2-((V-.73)/.09)**2)
 # Bare concrete stays the original hall material: only broom-flick arcs, rubbed chalk and
 # distinct chaff fragments have opacity. A filled ellipse would read as spilled oil.
 im=Image.new('RGBA',(N,N),(184,170,134,0));d=ImageDraw.Draw(im)
 for j in range(58):
  t=drawrng.random();xx=154+118*t;yy=242+44*t+drawrng.gauss(0,4.8)
  for k in range(drawrng.randint(1,4)):
   u=drawrng.uniform(.06,.94);L=drawrng.randint(5,19)
   xx1=int(xx+95*u);yy1=int(yy-34*u+13*u*u)
   d.line((xx1,yy1,xx1+L,yy1-int(L*(.32-.09*u))),fill=drawrng.choice([(148,144,119,255),(164,154,126,255),(151,146,125,255)]),width=1)
 for k in range(1750):
  X=int(drawrng.gauss(301,53));Y=int(drawrng.gauss(284-0.19*(X-301),28))
  if 0<=X<N-2 and 0<=Y<N-2:
   t=drawrng.choice([(175,157,110),(197,177,130),(158,144,107),(204,189,144)])
   d.line((X,Y,X+drawrng.choice([1,1,2]),Y+drawrng.choice([-1,0,1])),fill=(*t,255))
 out.paste(im,(0,0))
 # Mat, with an uneven bound selvage, alternating over/under split cattail strips, restrained red-green borders.
 sx=x+1.5*np.sin(.05*y)+.002*y;sy=y+1.18*np.sin(.044*x)
 flip=((np.floor(sx/7)+np.floor(sy/9))%2==0)
 rid=np.where(flip,((sx%7)/7),((sy%9)/9))
 mat=rgb([194,165,112],16*np.sin(np.pi*rid)-11*(rid<.16)+
         6*np.sin((np.where(flip,sx,sy))*1.83)+rng(3)+3*np.sin(.03*x))
 for pos,color in [(10,[107,68,49]),(19,[121,64,42]),(26,[80,91,64]),(479,[80,91,64]),(486,[121,64,42]),(501,[108,75,45])]:
  m=abs(sy-pos)<2.6;mat[m]=mat[m]*.20+np.array(color)*.80
 edge=((x>1+1.5*np.sin(y*.13))&(x<N-4+1.5*np.sin(y*.12))&(y>1+np.cos(x*.11))&(y<N-3+np.sin(x*.15)))*255
 out.paste(layer(mat,edge),(512,0))
 # Jute sack with two handloom blue bands, sparse seam stitches. Separate last half is measured-grain surface.
 burlap=rgb([186,165,127],9*np.sin(x*1.67)+8*np.sin(y*1.11)+4*slow+rng(5))
 for yi in (90,105,402):
  m=abs(y-yi-2.3*np.sin(x/45))<5;burlap[m]=burlap[m]*.29+[41,58,57]
 # An old blue block-printed diagonal sheaf motif on the front, distressed by the weave.
 im=layer(burlap);d=ImageDraw.Draw(im)
 for ox in (136,306,440):
  d.line((ox-27,332,ox+22,205),width=8,fill=(74,91,85,255))
  for jj in range(5):
   ax=ox-15+jj*6;ay=304-jj*19
   d.polygon([(ax,ay),(ax-21,ay-7),(ax-25,ay-26),(ax-11,ay-18)],fill=(72,95,89,255))
   d.polygon([(ax+2,ay-4),(ax+20,ay-9),(ax+31,ay-29),(ax+9,ay-18)],fill=(75,98,91,255))

 for t in range(10,503,10):d.line((4,t,10,t+4),fill=(201,178,137,255),width=2)
 out.paste(im,(0,512))
 # Top half of last tile grain; lower half tin. Grain directions vary naturally on the pile.
 im=Image.new('RGBA',(N,N),(181,162,118));d=ImageDraw.Draw(im)
 for j in range(12500):
  X=drawrng.randrange(-5,516);Y=drawrng.randrange(-3,260);v=drawrng.randrange(-20,20)
  dx,dy=drawrng.choice([(3,1),(1,3),(2,-2),(3,0),(-1,3)])
  d.line((X,Y,X+dx,Y+dy),fill=(223+v,207+v,161+v,255),width=1+(j%4==0))
 tin=rgb([103,121,118],4*slow+2.1*np.sin(x*.68)+rng(3.3));im.paste(layer(tin).crop((0,0,N,N//2)),(0,256))
 d=ImageDraw.Draw(im)
 for j in range(450):
  X=drawrng.randrange(-3,514);Y=drawrng.choice([drawrng.randrange(257,272),drawrng.randrange(481,511),drawrng.randrange(265,500)])
  d.line((X,Y,X+drawrng.randrange(1,8),Y+drawrng.randrange(0,3)),fill=drawrng.choice([(144,133,108),(105,88,70),(169,165,143)]))
 out.paste(im,(512,512));out.quantize(colors=192,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(dest,optimize=True)
if __name__=='__main__':make()
